/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Repository } from "../../db/repository.ts";
import { calculateEmployeeCostAllocation } from "../calculations/costingEngine.ts";
import { 
  Project, Department, Employee, Client, Expense, Invoice, PaymentReceipt, 
  RevenueRecognition, CapitalAsset, OverheadAllocationRule, OverheadAllocationMethod,
  Timesheet
} from "../../types.ts";

export interface ProjectReport {
  project: Project;
  clientName: string;
  recognizedRevenue: number;
  allocatedEmployeeCost: number;
  directExpenseCost: number;
  directExpensesByCategory: Record<string, number>;
  depreciationCost: number;
  contributionProfit: number;
  contributionMargin: number;
  sharedOverheadCost: number;
  operatingProfit: number;
  operatingMargin: number;
  
  // Extra Details
  contractValueBeforeTax: number;
  invoicedAmount: number;
  cashReceived: number;
  outstandingReceivables: number;
  approvedBudget: number;
  contingencyReserve: number;
  actualCost: number;
  forecastFinalCost: number;
  forecastProfit: number;
}

export interface DepartmentReport {
  department: Department;
  revenue: number;
  directEmployeeCost: number;
  nonProjectEmployeeCost: number;
  directDepartmentExpenses: number;
  overheadCost: number;
  depreciationCost: number;
  totalCost: number;
  operatingProfit: number;
  margin: number;
  employeeHeadcount: number;
  activeProjectsCount: number;
}

export interface ClientReport {
  client: Client;
  recognizedRevenue: number;
  invoicedAmount: number;
  cashReceived: number;
  outstandingAmount: number;
  directProjectCost: number;
  sharedOverhead: number;
  operatingProfit: number;
  operatingMargin: number;
  projectCount: number;
  overdueAmount: number;
}

export interface CompanyReport {
  recognizedRevenue: number;
  directEmployeeCost: number;
  directNonEmployeeCost: number;
  grossContribution: number;
  departmentOperatingExpenses: number;
  sharedOverhead: number;
  depreciation: number;
  operatingProfit: number;
  contingencyReserve: number;
  forecastProfit: number;
  amountInvoiced: number;
  gstOnInvoices: number;
  cashReceived: number;
  accountsReceivable: number;
  overdueReceivables: number;
  unallocatedCost: number;
}

export class FinancialReportService {
  /**
   * Generates P&L reports for all projects within a specified date range.
   */
  static async getProjectReports(startDate: string, endDate: string, costingMethod: "ALLOCATION_BASED" | "TIMESHEET_BASED"): Promise<ProjectReport[]> {
    const projects: Project[] = await Repository.find("Project", { isDeleted: { $ne: true } });
    const departments: Department[] = await Repository.find("Department");
    const employees: Employee[] = await Repository.find("Employee", { isDeleted: { $ne: true } });
    const clients: Client[] = await Repository.find("Client", { isDeleted: { $ne: true } });
    const compensations = await Repository.find("EmployeeCompensation");
    const deptAllocations = await Repository.find("EmployeeDepartmentAllocation");
    const projAllocations = await Repository.find("EmployeeProjectAllocation");
    const timesheets: Timesheet[] = await Repository.find("Timesheet");
    const expenses: Expense[] = await Repository.find("Expense", { isDeleted: { $ne: true } });
    const categories = await Repository.find("ExpenseCategory");
    const assets: CapitalAsset[] = await Repository.find("CapitalAsset");
    const invoices: Invoice[] = await Repository.find("Invoice", { isDeleted: { $ne: true } });
    const receipts: PaymentReceipt[] = await Repository.find("PaymentReceipt", { isDeleted: { $ne: true } });
    const revRecs: RevenueRecognition[] = await Repository.find("RevenueRecognition", { status: "APPROVED" });
    const overheadRules: OverheadAllocationRule[] = await Repository.find("OverheadAllocationRule");

    // 1. Calculate Employee Costs per Project
    const employeeAllocationsMap: Record<string, number> = {}; // projectId -> cost
    for (const emp of employees) {
      const empComp = compensations.filter((c) => c.employeeId === emp._id);
      const empDA = deptAllocations.filter((da) => da.employeeId === emp._id);
      const empPA = projAllocations.filter((pa) => pa.employeeId === emp._id);
      const empTS = timesheets.filter((ts) => ts.employeeId === emp._id);

      const allocationResult = calculateEmployeeCostAllocation(
        emp, startDate, endDate, empComp, empDA, empPA, costingMethod, empTS
      );

      for (const det of allocationResult.allocatedToProjectsDetails) {
        employeeAllocationsMap[det.projectId] = (employeeAllocationsMap[det.projectId] || 0) + det.amount;
      }
    }

    // 2. Fetch Shared Overheads in period to allocate
    const sharedOverheadExpenses = expenses.filter((e) => {
      const inDate = e.expenseDate >= startDate && e.expenseDate <= endDate;
      const approved = e.approvalStatus === "APPROVED";
      const isShared = e.allocationType === "SHARED_OVERHEAD";
      return inDate && approved && isShared;
    });

    const totalSharedOverhead = sharedOverheadExpenses.reduce((sum, e) => sum + e.operatingExpenseAmount, 0);

    // Calculate project revenue share for overhead allocation
    const projectRevenueMap: Record<string, number> = {};
    let totalCompanyRevenue = 0;
    for (const prj of projects) {
      const prjRecs = revRecs.filter((r) => r.projectId === prj._id && r.recognitionPeriodStart >= startDate && r.recognitionPeriodEnd <= endDate);
      const rev = prj.recognizedRevenueOverride !== undefined && prj.recognizedRevenueOverride !== null
        ? prj.recognizedRevenueOverride 
        : prjRecs.reduce((sum, r) => sum + r.recognizedRevenue, 0);
      projectRevenueMap[prj._id] = rev;
      totalCompanyRevenue += rev;
    }

    const reports: ProjectReport[] = [];

    for (const prj of projects) {
      const client = clients.find((c) => c._id === prj.clientId);
      const clientName = client ? client.clientName : "Unknown Client";

      // Recognized Revenue
      const recognizedRevenue = projectRevenueMap[prj._id] || 0;

      // Employee Cost
      const allocatedEmployeeCost = employeeAllocationsMap[prj._id] || 0;

      // Direct Project Expenses
      const prjExpenses = expenses.filter((e) => {
        const isPrj = e.projectId === prj._id;
        const inPeriod = e.expenseDate >= startDate && e.expenseDate <= endDate;
        const approved = e.approvalStatus === "APPROVED";
        const isDirect = e.allocationType === "DIRECT_PROJECT";
        return isPrj && inPeriod && approved && isDirect;
      });

      let directExpenseCost = 0;
      const directExpensesByCategory: Record<string, number> = {};
      for (const exp of prjExpenses) {
        directExpenseCost += exp.operatingExpenseAmount;
        const cat = categories.find((c) => c._id === exp.categoryId);
        const catName = cat ? cat.categoryName : "Other";
        directExpensesByCategory[catName] = (directExpensesByCategory[catName] || 0) + exp.operatingExpenseAmount;
      }

      // Project-specific Depreciation
      const prjAssets = assets.filter((a) => a.projectId === prj._id && a.active);
      let depreciationCost = 0;
      for (const asset of prjAssets) {
        // Calculate monthly depreciation
        const monthlyDep = (asset.purchaseCost - asset.salvageValue) / asset.usefulLifeMonths;
        // Calculate days purchase vs start/end
        const pDate = asset.purchaseDate;
        const depStart = pDate > startDate ? pDate : startDate;
        if (depStart <= endDate) {
          const depDays = getInclusiveDays(depStart, endDate);
          // Rough monthly division for simplicity
          const assetDep = (monthlyDep / 30.4) * depDays;
          depreciationCost += Math.min(assetDep, asset.purchaseCost - asset.salvageValue);
        }
      }

      // Calculations
      const contributionProfit = recognizedRevenue - allocatedEmployeeCost - directExpenseCost - depreciationCost;
      const contributionMargin = recognizedRevenue > 0 ? (contributionProfit / recognizedRevenue) * 100 : 0;

      // Allocated Shared Overhead (allocate pro-rata by revenue share by default)
      const revenueShare = totalCompanyRevenue > 0 ? recognizedRevenue / totalCompanyRevenue : 0;
      const sharedOverheadCost = totalSharedOverhead * revenueShare;

      const operatingProfit = contributionProfit - sharedOverheadCost;
      const operatingMargin = recognizedRevenue > 0 ? (operatingProfit / recognizedRevenue) * 100 : 0;

      // Outstanding invoice amounts, receipts
      const prjInvoices = invoices.filter((inv) => inv.projectId === prj._id && inv.invoiceDate >= startDate && inv.invoiceDate <= endDate);
      const invoicedAmount = prjInvoices.reduce((sum, inv) => sum + inv.amountBeforeTax, 0);

      const prjReceipts = receipts.filter((rec) => rec.projectId === prj._id && rec.receiptDate >= startDate && rec.receiptDate <= endDate);
      const cashReceived = prjReceipts.reduce((sum, rec) => sum + rec.amount, 0);

      const outstandingReceivables = prjInvoices.reduce((sum, inv) => sum + inv.outstandingAmount, 0);

      // Budgets and contingency
      const approvedBudget = prj.approvedBudget || 0;
      const contingencyReserve = (approvedBudget * (prj.contingencyPercentage || 15)) / 100;
      const actualCost = allocatedEmployeeCost + directExpenseCost + depreciationCost;
      const forecastFinalCost = actualCost + (approvedBudget * (1 - prj.completionPercentage / 100));
      const forecastProfit = recognizedRevenue - forecastFinalCost;

      reports.push({
        project: prj,
        clientName,
        recognizedRevenue: parseFloat(recognizedRevenue.toFixed(2)),
        allocatedEmployeeCost: parseFloat(allocatedEmployeeCost.toFixed(2)),
        directExpenseCost: parseFloat(directExpenseCost.toFixed(2)),
        directExpensesByCategory,
        depreciationCost: parseFloat(depreciationCost.toFixed(2)),
        contributionProfit: parseFloat(contributionProfit.toFixed(2)),
        contributionMargin: parseFloat(contributionMargin.toFixed(2)),
        sharedOverheadCost: parseFloat(sharedOverheadCost.toFixed(2)),
        operatingProfit: parseFloat(operatingProfit.toFixed(2)),
        operatingMargin: parseFloat(operatingMargin.toFixed(2)),
        contractValueBeforeTax: prj.contractValueBeforeTax,
        invoicedAmount: parseFloat(invoicedAmount.toFixed(2)),
        cashReceived: parseFloat(cashReceived.toFixed(2)),
        outstandingReceivables: parseFloat(outstandingReceivables.toFixed(2)),
        approvedBudget,
        contingencyPercentage: prj.contingencyPercentage,
        contingencyReserve: parseFloat(contingencyReserve.toFixed(2)),
        actualCost: parseFloat(actualCost.toFixed(2)),
        forecastFinalCost: parseFloat(forecastFinalCost.toFixed(2)),
        forecastProfit: parseFloat(forecastProfit.toFixed(2))
      });
    }

    return reports;
  }

  /**
   * Generates P&L reports for all departments.
   */
  static async getDepartmentReports(startDate: string, endDate: string, costingMethod: "ALLOCATION_BASED" | "TIMESHEET_BASED"): Promise<DepartmentReport[]> {
    const departments: Department[] = await Repository.find("Department");
    const employees: Employee[] = await Repository.find("Employee", { isDeleted: { $ne: true } });
    const compensations = await Repository.find("EmployeeCompensation");
    const deptAllocations = await Repository.find("EmployeeDepartmentAllocation");
    const projAllocations = await Repository.find("EmployeeProjectAllocation");
    const timesheets: Timesheet[] = await Repository.find("Timesheet");
    const expenses: Expense[] = await Repository.find("Expense", { isDeleted: { $ne: true } });
    const assets: CapitalAsset[] = await Repository.find("CapitalAsset");
    const prjReports = await this.getProjectReports(startDate, endDate, costingMethod);
    const prjDeptAllocations = await Repository.find("ProjectDepartmentAllocation", { isDraft: false });

    // Pre-calculate company-wide shared overheads
    const sharedOverheadExpenses = expenses.filter((e) => {
      return e.expenseDate >= startDate && e.expenseDate <= endDate &&
        e.approvalStatus === "APPROVED" && e.allocationType === "SHARED_OVERHEAD";
    });
    const totalSharedOverhead = sharedOverheadExpenses.reduce((sum, e) => sum + e.operatingExpenseAmount, 0);

    const reports: DepartmentReport[] = [];

    for (const dept of departments) {
      // 1. Employee headcount and active projects count
      const activeAllocations = deptAllocations.filter((da) => {
        return da.departmentId === dept._id && da.startDate <= endDate && (!da.endDate || da.endDate >= startDate);
      });
      const employeeHeadcount = Array.from(new Set(activeAllocations.map((da) => da.employeeId))).length;

      // Active projects allocated to department
      const deptPrjs = prjDeptAllocations.filter((pda) => pda.departmentId === dept._id);
      const activeProjectsCount = Array.from(new Set(deptPrjs.map((pda) => pda.projectId))).length;

      // 2. Department Recognized Revenue: allocated from the project reports based on ProjectDepartmentAllocation
      let revenue = 0;
      for (const prjRep of prjReports) {
        const alloc = prjDeptAllocations.find((pda) => pda.projectId === prjRep.project._id && pda.departmentId === dept._id);
        const factor = alloc ? (alloc.revenueAllocationPercentage / 100) : 0;
        revenue += prjRep.recognizedRevenue * factor;
      }

      // 3. Department Employee costs
      let directEmployeeCost = 0;
      let nonProjectEmployeeCost = 0;

      for (const emp of employees) {
        const empComp = compensations.filter((c) => c.employeeId === emp._id);
        const empDA = deptAllocations.filter((da) => da.employeeId === emp._id);
        const empPA = projAllocations.filter((pa) => pa.employeeId === emp._id);
        const empTS = timesheets.filter((ts) => ts.employeeId === emp._id);

        const allocationResult = calculateEmployeeCostAllocation(
          emp, startDate, endDate, empComp, empDA, empPA, costingMethod, empTS
        );

        // Sum up project-direct costs belonging to this department
        const deptPrjCosts = allocationResult.allocatedToProjectsDetails
          .filter((d) => d.departmentId === dept._id)
          .reduce((sum, d) => sum + d.amount, 0);

        directEmployeeCost += deptPrjCosts;
        nonProjectEmployeeCost += allocationResult.nonProjectCostByDepartment[dept._id] || 0;
      }

      // 4. Direct Department Expenses
      const deptExpenses = expenses.filter((e) => {
        return e.departmentId === dept._id && e.expenseDate >= startDate && e.expenseDate <= endDate &&
          e.approvalStatus === "APPROVED" && e.allocationType === "DIRECT_DEPARTMENT";
      });
      const directDepartmentExpenses = deptExpenses.reduce((sum, e) => sum + e.operatingExpenseAmount, 0);

      // 5. Shared Overhead allocated to department (equally or headcount based)
      // Defaulting to equal allocation across all departments for simplicity
      const overheadCost = totalSharedOverhead / (departments.length || 1);

      // 6. Department Depreciation
      const deptAssets = assets.filter((a) => a.departmentId === dept._id && a.active);
      let depreciationCost = 0;
      for (const asset of deptAssets) {
        const monthlyDep = (asset.purchaseCost - asset.salvageValue) / asset.usefulLifeMonths;
        const pDate = asset.purchaseDate;
        const depStart = pDate > startDate ? pDate : startDate;
        if (depStart <= endDate) {
          const depDays = getInclusiveDays(depStart, endDate);
          const assetDep = (monthlyDep / 30.4) * depDays;
          depreciationCost += Math.min(assetDep, asset.purchaseCost - asset.salvageValue);
        }
      }

      const totalCost = directEmployeeCost + nonProjectEmployeeCost + directDepartmentExpenses + overheadCost + depreciationCost;
      const operatingProfit = revenue - totalCost;
      const margin = revenue > 0 ? (operatingProfit / revenue) * 100 : 0;

      reports.push({
        department: dept,
        revenue: parseFloat(revenue.toFixed(2)),
        directEmployeeCost: parseFloat(directEmployeeCost.toFixed(2)),
        nonProjectEmployeeCost: parseFloat(nonProjectEmployeeCost.toFixed(2)),
        directDepartmentExpenses: parseFloat(directDepartmentExpenses.toFixed(2)),
        overheadCost: parseFloat(overheadCost.toFixed(2)),
        depreciationCost: parseFloat(depreciationCost.toFixed(2)),
        totalCost: parseFloat(totalCost.toFixed(2)),
        operatingProfit: parseFloat(operatingProfit.toFixed(2)),
        margin: parseFloat(margin.toFixed(2)),
        employeeHeadcount,
        activeProjectsCount
      });
    }

    return reports;
  }

  /**
   * Generates Company-wide financial summary.
   */
  static async getCompanyReport(startDate: string, endDate: string, costingMethod: "ALLOCATION_BASED" | "TIMESHEET_BASED"): Promise<CompanyReport> {
    const prjReports = await this.getProjectReports(startDate, endDate, costingMethod);
    const deptReports = await this.getDepartmentReports(startDate, endDate, costingMethod);
    const expenses: Expense[] = await Repository.find("Expense", { isDeleted: { $ne: true } });
    const invoices: Invoice[] = await Repository.find("Invoice", { isDeleted: { $ne: true } });
    const receipts: PaymentReceipt[] = await Repository.find("PaymentReceipt", { isDeleted: { $ne: true } });

    const recognizedRevenue = prjReports.reduce((sum, r) => sum + r.recognizedRevenue, 0);
    const directEmployeeCost = prjReports.reduce((sum, r) => sum + r.allocatedEmployeeCost, 0);
    const directNonEmployeeCost = prjReports.reduce((sum, r) => sum + r.directExpenseCost, 0);
    const grossContribution = recognizedRevenue - directEmployeeCost - directNonEmployeeCost;

    const departmentOperatingExpenses = deptReports.reduce((sum, r) => sum + r.nonProjectEmployeeCost + r.directDepartmentExpenses, 0);
    const sharedOverhead = deptReports.reduce((sum, r) => sum + r.overheadCost, 0);
    const depreciation = deptReports.reduce((sum, r) => sum + r.depreciationCost, 0);

    const operatingProfit = grossContribution - departmentOperatingExpenses - sharedOverhead - depreciation;

    const contingencyReserve = prjReports.reduce((sum, r) => sum + r.contingencyReserve, 0);
    const forecastProfit = recognizedRevenue - prjReports.reduce((sum, r) => sum + r.forecastFinalCost, 0);

    const activeInvoices = invoices.filter((i) => i.invoiceDate >= startDate && i.invoiceDate <= endDate && i.status !== "CANCELLED" && i.status !== "DRAFT");
    const amountInvoiced = activeInvoices.reduce((sum, i) => sum + i.amountBeforeTax, 0);
    const gstOnInvoices = activeInvoices.reduce((sum, i) => sum + i.gstAmount, 0);

    const activeReceipts = receipts.filter((r) => r.receiptDate >= startDate && r.receiptDate <= endDate);
    const cashReceived = activeReceipts.reduce((sum, r) => sum + r.amount, 0);

    const accountsReceivable = activeInvoices.reduce((sum, i) => sum + i.outstandingAmount, 0);
    
    // overdue invoices (outstanding and current date is past dueDate)
    const today = new Date().toISOString().split("T")[0];
    const overdueInvoices = activeInvoices.filter((i) => i.outstandingAmount > 0 && i.dueDate < today);
    const overdueReceivables = overdueInvoices.reduce((sum, i) => sum + i.outstandingAmount, 0);

    // Track any unallocated expenses
    const unallocatedExpenses = expenses.filter((e) => {
      const inDate = e.expenseDate >= startDate && e.expenseDate <= endDate;
      const approved = e.approvalStatus === "APPROVED";
      const noProjNoDept = !e.projectId && !e.departmentId && e.allocationType !== "SHARED_OVERHEAD";
      return inDate && approved && noProjNoDept;
    });
    const unallocatedCost = unallocatedExpenses.reduce((sum, e) => sum + e.operatingExpenseAmount, 0);

    return {
      recognizedRevenue: parseFloat(recognizedRevenue.toFixed(2)),
      directEmployeeCost: parseFloat(directEmployeeCost.toFixed(2)),
      directNonEmployeeCost: parseFloat(directNonEmployeeCost.toFixed(2)),
      grossContribution: parseFloat(grossContribution.toFixed(2)),
      departmentOperatingExpenses: parseFloat(departmentOperatingExpenses.toFixed(2)),
      sharedOverhead: parseFloat(sharedOverhead.toFixed(2)),
      depreciation: parseFloat(depreciation.toFixed(2)),
      operatingProfit: parseFloat(operatingProfit.toFixed(2)),
      contingencyReserve: parseFloat(contingencyReserve.toFixed(2)),
      forecastProfit: parseFloat(forecastProfit.toFixed(2)),
      amountInvoiced: parseFloat(amountInvoiced.toFixed(2)),
      gstOnInvoices: parseFloat(gstOnInvoices.toFixed(2)),
      cashReceived: parseFloat(cashReceived.toFixed(2)),
      accountsReceivable: parseFloat(accountsReceivable.toFixed(2)),
      overdueReceivables: parseFloat(overdueReceivables.toFixed(2)),
      unallocatedCost: parseFloat(unallocatedCost.toFixed(2))
    };
  }

  /**
   * Generates Client profitability reports.
   */
  static async getClientReports(startDate: string, endDate: string, costingMethod: "ALLOCATION_BASED" | "TIMESHEET_BASED"): Promise<ClientReport[]> {
    const clients: Client[] = await Repository.find("Client", { isDeleted: { $ne: true } });
    const prjReports = await this.getProjectReports(startDate, endDate, costingMethod);
    const invoices: Invoice[] = await Repository.find("Invoice", { isDeleted: { $ne: true } });

    const reports: ClientReport[] = [];
    const today = new Date().toISOString().split("T")[0];

    for (const cli of clients) {
      const cliPrjs = prjReports.filter((r) => r.project.clientId === cli._id);
      
      const recognizedRevenue = cliPrjs.reduce((sum, r) => sum + r.recognizedRevenue, 0);
      const invoicedAmount = cliPrjs.reduce((sum, r) => sum + r.invoicedAmount, 0);
      const cashReceived = cliPrjs.reduce((sum, r) => sum + r.cashReceived, 0);
      const outstandingAmount = cliPrjs.reduce((sum, r) => sum + r.outstandingReceivables, 0);

      const directProjectCost = cliPrjs.reduce((sum, r) => sum + r.allocatedEmployeeCost + r.directExpenseCost + r.depreciationCost, 0);
      const sharedOverhead = cliPrjs.reduce((sum, r) => sum + r.sharedOverheadCost, 0);

      const operatingProfit = recognizedRevenue - directProjectCost - sharedOverhead;
      const operatingMargin = recognizedRevenue > 0 ? (operatingProfit / recognizedRevenue) * 100 : 0;

      const projectCount = cliPrjs.length;

      // Overdue receivables for client
      const cliInvoices = invoices.filter((i) => i.clientId === cli._id && i.outstandingAmount > 0 && i.dueDate < today);
      const overdueAmount = cliInvoices.reduce((sum, i) => sum + i.outstandingAmount, 0);

      reports.push({
        client: cli,
        recognizedRevenue: parseFloat(recognizedRevenue.toFixed(2)),
        invoicedAmount: parseFloat(invoicedAmount.toFixed(2)),
        cashReceived: parseFloat(cashReceived.toFixed(2)),
        outstandingAmount: parseFloat(outstandingAmount.toFixed(2)),
        directProjectCost: parseFloat(directProjectCost.toFixed(2)),
        sharedOverhead: parseFloat(sharedOverhead.toFixed(2)),
        operatingProfit: parseFloat(operatingProfit.toFixed(2)),
        operatingMargin: parseFloat(operatingMargin.toFixed(2)),
        projectCount,
        overdueAmount: parseFloat(overdueAmount.toFixed(2))
      });
    }

    return reports;
  }
}
