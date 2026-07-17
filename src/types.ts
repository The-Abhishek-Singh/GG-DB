/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum Role {
  SUPER_ADMIN = "SUPER_ADMIN",
  ADMIN = "ADMIN",
  FINANCE = "FINANCE",
  PROJECT_MANAGER = "PROJECT_MANAGER",
  DEPARTMENT_HEAD = "DEPARTMENT_HEAD",
  EMPLOYEE = "EMPLOYEE",
  VIEWER = "VIEWER"
}

export enum EmploymentType {
  FULL_TIME = "FULL_TIME",
  PART_TIME = "PART_TIME",
  FREELANCER = "FREELANCER",
  CONSULTANT = "CONSULTANT",
  INTERN = "INTERN"
}

export enum EmployeeStatus {
  ACTIVE = "ACTIVE",
  NOTICE_PERIOD = "NOTICE_PERIOD",
  EXITED = "EXITED",
  INACTIVE = "INACTIVE"
}

export enum ClientStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  PROSPECT = "PROSPECT",
  BLOCKED = "BLOCKED"
}

export enum ProjectStatus {
  LEAD = "LEAD",
  QUOTED = "QUOTED",
  WON = "WON",
  IN_PROGRESS = "IN_PROGRESS",
  ON_HOLD = "ON_HOLD",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  ARCHIVED = "ARCHIVED"
}

export enum BillingType {
  FIXED_FEE = "FIXED_FEE",
  RETAINER = "RETAINER",
  TIME_AND_MATERIAL = "TIME_AND_MATERIAL",
  INTERNAL = "INTERNAL",
  NON_BILLABLE = "NON_BILLABLE"
}

export enum BillableStatus {
  BILLABLE = "BILLABLE",
  NON_BILLABLE = "NON_BILLABLE",
  PARTIALLY_BILLABLE = "PARTIALLY_BILLABLE"
}

export enum TimesheetApprovalStatus {
  DRAFT = "DRAFT",
  SUBMITTED = "SUBMITTED",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  LOCKED = "LOCKED"
}

export enum ExpenseCategoryType {
  SALARY = "Salary",
  OPERATING = "Operating",
  CAPITAL = "Capital"
}

export enum AllocationType {
  DIRECT_PROJECT = "DIRECT_PROJECT",
  DIRECT_DEPARTMENT = "DIRECT_DEPARTMENT",
  SHARED_OVERHEAD = "SHARED_OVERHEAD",
  EMPLOYEE_REIMBURSEMENT = "EMPLOYEE_REIMBURSEMENT",
  CAPITAL_ASSET = "CAPITAL_ASSET"
}

export enum PaymentStatus {
  UNPAID = "UNPAID",
  PARTIALLY_PAID = "PARTIALLY_PAID",
  PAID = "PAID",
  CANCELLED = "CANCELLED"
}

export enum ExpenseApprovalStatus {
  DRAFT = "DRAFT",
  SUBMITTED = "SUBMITTED",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED"
}

export enum DepreciationMethod {
  STRAIGHT_LINE = "STRAIGHT_LINE"
}

export enum OverheadAllocationMethod {
  REVENUE_PERCENTAGE = "REVENUE_PERCENTAGE",
  EMPLOYEE_HEADCOUNT = "EMPLOYEE_HEADCOUNT",
  EMPLOYEE_COST = "EMPLOYEE_COST",
  MANUAL_PERCENTAGE = "MANUAL_PERCENTAGE",
  EQUAL_ALLOCATION = "EQUAL_ALLOCATION"
}

export enum InvoiceStatus {
  DRAFT = "DRAFT",
  RAISED = "RAISED",
  PARTIALLY_PAID = "PARTIALLY_PAID",
  PAID = "PAID",
  OVERDUE = "OVERDUE",
  CANCELLED = "CANCELLED"
}

export enum RevenueRecognitionMethod {
  COMPLETION_PERCENTAGE = "COMPLETION_PERCENTAGE",
  MILESTONE = "MILESTONE",
  MANUAL = "MANUAL",
  EQUAL_OVER_PROJECT_DURATION = "EQUAL_OVER_PROJECT_DURATION"
}

export enum RevenueRecognitionStatus {
  DRAFT = "DRAFT",
  APPROVED = "APPROVED",
  LOCKED = "LOCKED"
}

export enum BudgetStatus {
  DRAFT = "DRAFT",
  APPROVED = "APPROVED",
  SUPERSEDED = "SUPERSEDED"
}

export enum FinancialPeriodStatus {
  OPEN = "OPEN",
  CLOSED = "CLOSED",
  LOCKED = "LOCKED"
}

// Interfaces
export interface Organization {
  _id: string;
  legalName: string;
  displayName: string;
  gstin?: string;
  pan?: string;
  billingAddress?: string;
  email?: string;
  phone?: string;
  currency: string;
  timezone: string;
  financialYearStartMonth: number; // e.g. 4 for April
  logoUrl?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  employeeId?: string;
  organizationId: string;
  active: boolean;
  emailVerified?: boolean;
  lastLoginAt?: string;
  failedLoginCount: number;
  lockedUntil?: string;
  passwordChangedAt?: string;
  permissionsOverride?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  _id: string;
  organizationId: string;
  departmentCode: string;
  departmentName: string;
  departmentHeadEmployeeId?: string;
  description?: string;
  active: boolean;
  colorLabel?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  _id: string;
  organizationId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone?: string;
  employmentType: EmploymentType;
  joiningDate: string; // YYYY-MM-DD
  exitDate?: string; // YYYY-MM-DD
  monthlyBaseSalary: number;
  employerPfCost: number;
  employerEsiCost: number;
  monthlyBonus: number;
  monthlyAllowances: number;
  otherMonthlyEmploymentCost: number;
  totalMonthlyEmploymentCost: number; // calculated server-side
  standardHoursPerDay: number;
  standardDaysPerWeek: number;
  status: EmployeeStatus;
  reportingManagerId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeCompensation {
  _id: string;
  organizationId: string;
  employeeId: string;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo?: string; // YYYY-MM-DD
  monthlyBaseSalary: number;
  employerPfCost: number;
  employerEsiCost: number;
  monthlyBonus: number;
  monthlyAllowances: number;
  otherMonthlyEmploymentCost: number;
  totalMonthlyEmploymentCost: number;
  changeReason?: string;
  approvedBy?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeDepartmentAllocation {
  _id: string;
  organizationId: string;
  employeeId: string;
  departmentId: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  allocationPercentage: number; // 0 to 100
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Client {
  _id: string;
  organizationId: string;
  clientCode: string;
  clientName: string;
  legalName?: string;
  gstin?: string;
  billingAddress?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  paymentTermsDays: number;
  status: ClientStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  _id: string;
  organizationId: string;
  projectCode: string;
  projectName: string;
  clientId: string;
  projectManagerId?: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  actualCompletionDate?: string; // YYYY-MM-DD
  status: ProjectStatus;
  billingType: BillingType;
  contractValueBeforeTax: number;
  gstRate: number; // e.g. 18
  contractValueIncludingTax: number; // calculated
  approvedBudget: number;
  contingencyPercentage: number; // default 15
  completionPercentage: number; // 0 to 100
  recognizedRevenueOverride?: number;
  description?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDepartmentAllocation {
  _id: string;
  organizationId: string;
  projectId: string;
  departmentId: string;
  revenueAllocationPercentage: number;
  budgetAllocationPercentage: number;
  startDate: string;
  endDate?: string;
  notes?: string;
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeProjectAllocation {
  _id: string;
  organizationId: string;
  employeeId: string;
  projectId: string;
  departmentId: string;
  startDate: string;
  endDate?: string;
  allocationPercentage: number; // percentage of employee's total capacity
  plannedHours: number;
  billableStatus: BillableStatus;
  hourlyBillingRate: number;
  notes?: string;
  status: string; // e.g. ACTIVE, DRAFT
  createdAt: string;
  updatedAt: string;
}

export interface Timesheet {
  _id: string;
  organizationId: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  projectId: string;
  departmentId: string;
  taskDescription: string;
  billableHours: number;
  nonBillableHours: number;
  totalHours: number; // calculated
  approvalStatus: TimesheetApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseCategory {
  _id: string;
  organizationId: string;
  categoryCode: string;
  categoryName: string;
  categoryType: ExpenseCategoryType;
  defaultAllocationType: AllocationType;
  gstInputClaimableDefault: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Vendor {
  _id: string;
  organizationId: string;
  vendorCode: string;
  vendorName: string;
  gstin?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  active: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  _id: string;
  organizationId: string;
  expenseCode: string;
  expenseDate: string; // YYYY-MM-DD
  vendorId?: string;
  categoryId: string;
  description: string;
  amountBeforeTax: number;
  gstAmount: number;
  totalAmount: number; // calculated
  gstInputClaimable: boolean;
  operatingExpenseAmount: number; // total amount minus claimable GST
  paymentStatus: PaymentStatus;
  amountPaid: number;
  paymentDate?: string;
  allocationType: AllocationType;
  projectId?: string;
  departmentId?: string;
  employeeId?: string;
  recurring: boolean;
  recurrenceFrequency?: string; // MONTHLY, QUARTERLY, ANNUALLY
  attachmentMetadata?: {
    fileName: string;
    fileSize: number;
    mimeType: string;
    url?: string;
  };
  approvalStatus: ExpenseApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CapitalAsset {
  _id: string;
  organizationId: string;
  assetCode: string;
  assetName: string;
  purchaseExpenseId?: string;
  purchaseDate: string;
  purchaseCost: number;
  salvageValue: number;
  usefulLifeMonths: number;
  depreciationMethod: DepreciationMethod;
  departmentId: string;
  projectId?: string;
  active: boolean;
  disposedAt?: string;
  disposalValue?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OverheadAllocationLine {
  departmentId: string;
  allocationPercentage: number;
}

export interface OverheadAllocationRule {
  _id: string;
  organizationId: string;
  ruleName: string;
  expenseCategoryId: string;
  allocationMethod: OverheadAllocationMethod;
  effectiveStartDate: string;
  effectiveEndDate?: string;
  finalized: boolean;
  allocationLines: OverheadAllocationLine[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  _id: string;
  organizationId: string;
  invoiceCode: string;
  invoiceNumber: string;
  clientId: string;
  projectId: string;
  invoiceDate: string;
  dueDate: string;
  amountBeforeTax: number;
  gstRate: number;
  gstAmount: number;
  invoiceTotal: number;
  amountReceived: number;
  outstandingAmount: number;
  status: InvoiceStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentReceipt {
  _id: string;
  organizationId: string;
  receiptCode: string;
  invoiceId: string;
  projectId: string;
  clientId: string;
  receiptDate: string;
  amount: number;
  paymentMethod: string;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RevenueRecognition {
  _id: string;
  organizationId: string;
  projectId: string;
  recognitionPeriodStart: string;
  recognitionPeriodEnd: string;
  recognitionMethod: RevenueRecognitionMethod;
  recognizedRevenue: number;
  milestoneName?: string;
  completionPercentage?: number;
  approvedBy?: string;
  notes?: string;
  status: RevenueRecognitionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetLine {
  departmentId: string;
  expenseCategoryId: string;
  employeeId?: string;
  description: string;
  quantity: number;
  unitCost: number;
  totalBudget: number;
  contingencyEligible: boolean;
}

export interface ProjectBudget {
  _id: string;
  organizationId: string;
  projectId: string;
  versionNumber: number;
  status: BudgetStatus;
  effectiveDate: string;
  budgetLines: BudgetLine[];
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  _id: string;
  organizationId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  before?: any;
  after?: any;
  metadata?: any;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
}

export interface SystemSettings {
  _id: string;
  organizationId: string;
  defaultContingencyPercentage: number;
  standardHoursPerDay: number;
  standardDaysPerWeek: number;
  standardMonthlyHours: number;
  financialYearStartMonth: number;
  salaryProrationMethod: string; // CALENDAR_DAYS, FIXED_30_DAYS
  revenueReportingBasis: string; // RECOGNIZED_REVENUE, INVOICED_AMOUNT, CASH_RECEIVED
  gstInputClaimableDefault: boolean;
  defaultOverheadAllocationMethod: OverheadAllocationMethod;
  allocationWarningThreshold: number;
  lockClosedPeriods: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FinancialPeriod {
  _id: string;
  organizationId: string;
  periodName: string; // e.g. "April 2026"
  startDate: string;
  endDate: string;
  status: FinancialPeriodStatus;
  closedBy?: string;
  closedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
