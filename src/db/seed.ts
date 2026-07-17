/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import dotenv from "dotenv";
dotenv.config();
import { connectToDatabase } from "./connection.ts";
import { Repository } from "./repository.ts";
import bcrypt from "bcryptjs";
import { Role, EmploymentType, EmployeeStatus, ClientStatus, ProjectStatus, BillingType, BillableStatus } from "../types.ts";

async function seed() {
  if (process.env.NODE_ENV === "production" && !process.env.SEED_OVERRIDE) {
    console.error("[SEED] Error: Seeding is disabled in production unless SEED_OVERRIDE=true is set.");
    process.exit(1);
  }

  console.log("[SEED] Initializing seed script...");
  const { isFallback } = await connectToDatabase();
  
  if (isFallback) {
    console.log("[SEED] Running in Local JSON fallback mode. Data will persist in data/db.json.");
  } else {
    console.log("[SEED] Running in MongoDB Atlas mode.");
  }

  // 1. Create default Organization
  let org = await Repository.findOne("Organization", { displayName: "Gomu Gomu" });
  if (!org) {
    org = await Repository.create("Organization", {
      legalName: "Gomu Gomu Creative & Tech Services Private Limited",
      displayName: "Gomu Gomu",
      gstin: "27AAAAA1111A1Z1",
      pan: "AAAAA1111A",
      billingAddress: "Mumbai, Maharashtra, India",
      email: "finance@gomugomu.com",
      phone: "+91-9876543210",
      currency: "INR",
      timezone: "Asia/Kolkata",
      financialYearStartMonth: 4, // April
      active: true,
    });
  }

  const orgId = org._id;

  // 2. Create standard system settings
  let settings = await Repository.findOne("SystemSettings", { organizationId: orgId });
  if (!settings) {
    await Repository.create("SystemSettings", {
      organizationId: orgId,
      defaultContingencyPercentage: 15,
      standardHoursPerDay: 8,
      standardDaysPerWeek: 5,
      standardMonthlyHours: 160,
      financialYearStartMonth: 4,
      salaryProrationMethod: "CALENDAR_DAYS",
      revenueReportingBasis: "RECOGNIZED_REVENUE",
      gstInputClaimableDefault: false,
      defaultOverheadAllocationMethod: "REVENUE_PERCENTAGE",
      allocationWarningThreshold: 100,
      lockClosedPeriods: true,
      active: true,
    });
  }

  // 3. Create default Departments
  const deptSeeds = [
    { code: "DES", name: "Designing", color: "#EC4899" },
    { code: "ANI", name: "Animation", color: "#8B5CF6" },
    { code: "VED", name: "Video Editing", color: "#3B82F6" },
    { code: "SMM", name: "Social Media Marketing", color: "#10B981" },
    { code: "AIV", name: "AI Video Generation", color: "#F59E0B" },
    { code: "ITS", name: "IT Services", color: "#6B7280" },
    { code: "ADM", name: "Administration", color: "#EF4444" },
    { code: "SBD", name: "Sales and Business Development", color: "#14B8A6" },
  ];

  const departmentMap: Record<string, string> = {};
  for (const d of deptSeeds) {
    let dept = await Repository.findOne("Department", { organizationId: orgId, departmentCode: d.code });
    if (!dept) {
      dept = await Repository.create("Department", {
        organizationId: orgId,
        departmentCode: d.code,
        departmentName: d.name,
        active: true,
        colorLabel: d.color,
        sortOrder: 0,
      });
    }
    departmentMap[d.code] = dept._id;
  }

  // 4. Create default Employees
  // Mihir
  let mihir = await Repository.findOne("Employee", { organizationId: orgId, employeeCode: "EMP-0001" });
  if (!mihir) {
    mihir = await Repository.create("Employee", {
      organizationId: orgId,
      employeeCode: "EMP-0001",
      fullName: "Mihir",
      email: "mihir@gomugomu.com",
      employmentType: EmploymentType.FULL_TIME,
      joiningDate: "2026-01-01",
      monthlyBaseSalary: 70000,
      employerPfCost: 0,
      employerEsiCost: 0,
      monthlyBonus: 0,
      monthlyAllowances: 0,
      otherMonthlyEmploymentCost: 0,
      totalMonthlyEmploymentCost: 70000,
      standardHoursPerDay: 8,
      standardDaysPerWeek: 5,
      status: EmployeeStatus.ACTIVE,
    });

    // Add compensation history
    await Repository.create("EmployeeCompensation", {
      organizationId: orgId,
      employeeId: mihir._id,
      effectiveFrom: "2026-01-01",
      monthlyBaseSalary: 70000,
      totalMonthlyEmploymentCost: 70000,
      changeReason: "Initial Joining Salary",
    });

    // Allocate Mihir: 50% Animation, 50% AI Video Generation
    await Repository.create("EmployeeDepartmentAllocation", {
      organizationId: orgId,
      employeeId: mihir._id,
      departmentId: departmentMap["ANI"],
      startDate: "2026-01-01",
      allocationPercentage: 50,
    });

    await Repository.create("EmployeeDepartmentAllocation", {
      organizationId: orgId,
      employeeId: mihir._id,
      departmentId: departmentMap["AIV"],
      startDate: "2026-01-01",
      allocationPercentage: 50,
    });
  }

  // Radhika
  let radhika = await Repository.findOne("Employee", { organizationId: orgId, employeeCode: "EMP-0002" });
  if (!radhika) {
    radhika = await Repository.create("Employee", {
      organizationId: orgId,
      employeeCode: "EMP-0002",
      fullName: "Radhika",
      email: "radhika@gomugomu.com",
      employmentType: EmploymentType.FULL_TIME,
      joiningDate: "2026-01-01",
      monthlyBaseSalary: 12000,
      employerPfCost: 0,
      employerEsiCost: 0,
      monthlyBonus: 0,
      monthlyAllowances: 0,
      otherMonthlyEmploymentCost: 0,
      totalMonthlyEmploymentCost: 12000,
      standardHoursPerDay: 8,
      standardDaysPerWeek: 5,
      status: EmployeeStatus.ACTIVE,
    });

    await Repository.create("EmployeeCompensation", {
      organizationId: orgId,
      employeeId: radhika._id,
      effectiveFrom: "2026-01-01",
      monthlyBaseSalary: 12000,
      totalMonthlyEmploymentCost: 12000,
      changeReason: "Initial Joining Salary",
    });

    await Repository.create("EmployeeDepartmentAllocation", {
      organizationId: orgId,
      employeeId: radhika._id,
      departmentId: departmentMap["AIV"],
      startDate: "2026-01-01",
      allocationPercentage: 100,
    });
  }

  // 5. Create default Client (Chrome)
  let chrome = await Repository.findOne("Client", { organizationId: orgId, clientCode: "CLI-0001" });
  if (!chrome) {
    chrome = await Repository.create("Client", {
      organizationId: orgId,
      clientCode: "CLI-0001",
      clientName: "Chrome",
      legalName: "Google LLC - Chrome Division",
      gstin: "27GGGGG2222G2Z2",
      billingAddress: "Mountain View, California, USA",
      contactPerson: "Chrome Marketing Lead",
      email: "chrome-billing@google.com",
      paymentTermsDays: 30,
      status: ClientStatus.ACTIVE,
    });
  }

  // 6. Create default Project (Chrome AI Videos)
  let project = await Repository.findOne("Project", { organizationId: orgId, projectCode: "PRJ-0001" });
  if (!project) {
    project = await Repository.create("Project", {
      organizationId: orgId,
      projectCode: "PRJ-0001",
      projectName: "Chrome AI Videos",
      clientId: chrome._id,
      startDate: "2026-05-11",
      endDate: "2026-07-01",
      status: ProjectStatus.IN_PROGRESS,
      billingType: BillingType.FIXED_FEE,
      contractValueBeforeTax: 230000,
      gstRate: 18,
      contractValueIncludingTax: 271400,
      approvedBudget: 150000,
      contingencyPercentage: 15,
      completionPercentage: 50,
    });

    // Department Project Revenue Allocation (AIV owns 100%)
    await Repository.create("ProjectDepartmentAllocation", {
      organizationId: orgId,
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      revenueAllocationPercentage: 100,
      budgetAllocationPercentage: 100,
      startDate: "2026-05-11",
      isDraft: false,
    });

    // Employee Project Allocation
    // Mihir works 100% of his AI capacity (which is 50% of his total capacity) on Chrome AI Videos
    await Repository.create("EmployeeProjectAllocation", {
      organizationId: orgId,
      employeeId: mihir._id,
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      startDate: "2026-05-11",
      endDate: "2026-07-01",
      allocationPercentage: 50, // 50% of total capacity
      plannedHours: 80,
      billableStatus: BillableStatus.BILLABLE,
      status: "ACTIVE",
    });

    // Radhika works 100% on Chrome AI Videos
    await Repository.create("EmployeeProjectAllocation", {
      organizationId: orgId,
      employeeId: radhika._id,
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      startDate: "2026-05-11",
      endDate: "2026-07-01",
      allocationPercentage: 100,
      plannedHours: 160,
      billableStatus: BillableStatus.BILLABLE,
      status: "ACTIVE",
    });
  }

  // 7. Seed standard financial categories
  const catSeeds = [
    { code: "SAL", name: "Salary", type: "Salary", alloc: "DIRECT_DEPARTMENT" },
    { code: "FRE", name: "Freelancer", type: "Operating", alloc: "DIRECT_PROJECT" },
    { code: "COM", name: "Commission", type: "Operating", alloc: "DIRECT_PROJECT" },
    { code: "AIA", name: "AI API", type: "Operating", alloc: "DIRECT_PROJECT" },
    { code: "AIC", name: "AI Credits", type: "Operating", alloc: "DIRECT_PROJECT" },
    { code: "GPU", name: "Cloud GPU", type: "Operating", alloc: "DIRECT_PROJECT" },
    { code: "SFT", name: "Software Subscription", type: "Operating", alloc: "SHARED_OVERHEAD" },
    { code: "RNT", name: "Rent", type: "Operating", alloc: "SHARED_OVERHEAD" },
  ];

  const categoryMap: Record<string, string> = {};
  for (const c of catSeeds) {
    let cat = await Repository.findOne("ExpenseCategory", { organizationId: orgId, categoryCode: c.code });
    if (!cat) {
      cat = await Repository.create("ExpenseCategory", {
        organizationId: orgId,
        categoryCode: c.code,
        categoryName: c.name,
        categoryType: c.type,
        defaultAllocationType: c.alloc,
        gstInputClaimableDefault: false,
        active: true,
      });
    }
    categoryMap[c.code] = cat._id;
  }

  // 8. Seed Direct project expenses
  // AI Expense
  let exp1 = await Repository.findOne("Expense", { organizationId: orgId, expenseCode: "EXP-0001" });
  if (!exp1) {
    await Repository.create("Expense", {
      organizationId: orgId,
      expenseCode: "EXP-0001",
      expenseDate: "2026-06-01",
      categoryId: categoryMap["AIA"],
      description: "AI API Credit allocation for Chrome AI project",
      amountBeforeTax: 28503,
      gstAmount: 0,
      totalAmount: 28503,
      operatingExpenseAmount: 28503,
      paymentStatus: "PAID",
      amountPaid: 28503,
      paymentDate: "2026-06-01",
      allocationType: "DIRECT_PROJECT",
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      approvalStatus: "APPROVED",
    });
  }

  // Radhika Commission
  let exp2 = await Repository.findOne("Expense", { organizationId: orgId, expenseCode: "EXP-0002" });
  if (!exp2) {
    await Repository.create("Expense", {
      organizationId: orgId,
      expenseCode: "EXP-0002",
      expenseDate: "2026-06-15",
      categoryId: categoryMap["COM"],
      description: "Radhika special project performance commission",
      amountBeforeTax: 20700,
      gstAmount: 0,
      totalAmount: 20700,
      operatingExpenseAmount: 20700,
      paymentStatus: "PAID",
      amountPaid: 20700,
      paymentDate: "2026-06-15",
      allocationType: "DIRECT_PROJECT",
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      approvalStatus: "APPROVED",
    });
  }

  // Contractor Utkarsh
  let exp3 = await Repository.findOne("Expense", { organizationId: orgId, expenseCode: "EXP-0003" });
  if (!exp3) {
    await Repository.create("Expense", {
      organizationId: orgId,
      expenseCode: "EXP-0003",
      expenseDate: "2026-06-18",
      categoryId: categoryMap["FRE"],
      description: "Contractor Utkarsh Video Production Service",
      amountBeforeTax: 10000,
      gstAmount: 0,
      totalAmount: 10000,
      operatingExpenseAmount: 10000,
      paymentStatus: "PAID",
      amountPaid: 10000,
      paymentDate: "2026-06-18",
      allocationType: "DIRECT_PROJECT",
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      approvalStatus: "APPROVED",
    });
  }

  // Contractor Harshita
  let exp4 = await Repository.findOne("Expense", { organizationId: orgId, expenseCode: "EXP-0004" });
  if (!exp4) {
    await Repository.create("Expense", {
      organizationId: orgId,
      expenseCode: "EXP-0004",
      expenseDate: "2026-06-20",
      categoryId: categoryMap["FRE"],
      description: "Contractor Harshita Styling Advice",
      amountBeforeTax: 9000,
      gstAmount: 0,
      totalAmount: 9000,
      operatingExpenseAmount: 9000,
      paymentStatus: "PAID",
      amountPaid: 9000,
      paymentDate: "2026-06-20",
      allocationType: "DIRECT_PROJECT",
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      approvalStatus: "APPROVED",
    });
  }

  // Other general project expense
  let exp5 = await Repository.findOne("Expense", { organizationId: orgId, expenseCode: "EXP-0005" });
  if (!exp5) {
    await Repository.create("Expense", {
      organizationId: orgId,
      expenseCode: "EXP-0005",
      expenseDate: "2026-06-22",
      categoryId: categoryMap["AIC"],
      description: "AI Video Server Cloud GPU Credits",
      amountBeforeTax: 16000,
      gstAmount: 0,
      totalAmount: 16000,
      operatingExpenseAmount: 16000,
      paymentStatus: "PAID",
      amountPaid: 16000,
      paymentDate: "2026-06-22",
      allocationType: "DIRECT_PROJECT",
      projectId: project._id,
      departmentId: departmentMap["AIV"],
      approvalStatus: "APPROVED",
    });
  }

  // Seed direct revenue recognition
  let revRec = await Repository.findOne("RevenueRecognition", { organizationId: orgId, projectId: project._id });
  if (!revRec) {
    await Repository.create("RevenueRecognition", {
      organizationId: orgId,
      projectId: project._id,
      recognitionPeriodStart: "2026-05-11",
      recognitionPeriodEnd: "2026-07-01",
      recognitionMethod: "COMPLETION_PERCENTAGE",
      recognizedRevenue: 115000, // 50% of 2,30,000
      status: "APPROVED",
    });
  }

  // Create default Users (Super Admin, Finance, PM, Team Resource) so shortcuts work out-of-the-box
  const defaultUsers = [
    { email: "superadmin@gomugomu.com", name: "Super Admin", role: Role.SUPER_ADMIN },
    { email: "finance@gomugomu.com", name: "Finance Controller", role: Role.FINANCE },
    { email: "pm@gomugomu.com", name: "Project Manager", role: Role.PROJECT_MANAGER },
    { email: "member@gomugomu.com", name: "Team Resource", role: Role.EMPLOYEE },
  ];

  const passwordHash = await bcrypt.hash("password123", 10);
  for (const u of defaultUsers) {
    const existingUser = await Repository.findOne("User", { email: u.email });
    if (!existingUser) {
      await Repository.create("User", {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        organizationId: orgId,
        active: true,
      });
      console.log(`[SEED] Pre-seeded user: ${u.email}`);
    }
  }

  console.log("[SEED] Database seeding completed successfully!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("[SEED] Unhandled seed error:", err);
  process.exit(1);
});
