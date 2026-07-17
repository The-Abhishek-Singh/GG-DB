/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import mongoose, { Schema, Document } from "mongoose";

// Helpers for model registration to prevent recompilation in Next/Vite hot-reloading
function getModel<T>(name: string, schema: Schema): mongoose.Model<T> {
  return (mongoose.models && mongoose.models[name]) 
    ? (mongoose.models[name] as mongoose.Model<T>) 
    : mongoose.model<T>(name, schema);
}

// 1. Organization Schema
const OrganizationSchema = new Schema({
  legalName: { type: String, required: true },
  displayName: { type: String, required: true },
  gstin: { type: String },
  pan: { type: String },
  billingAddress: { type: String },
  email: { type: String },
  phone: { type: String },
  currency: { type: String, default: "INR" },
  timezone: { type: String, default: "Asia/Kolkata" },
  financialYearStartMonth: { type: Number, default: 4 }, // April
  logoUrl: { type: String },
  active: { type: Boolean, default: true },
}, { timestamps: true });

// 2. User Schema
const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, required: true },
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  active: { type: Boolean, default: true },
  emailVerified: { type: Boolean, default: false },
  lastLoginAt: { type: Date },
  failedLoginCount: { type: Number, default: 0 },
  lockedUntil: { type: Date },
  passwordChangedAt: { type: Date },
  permissionsOverride: [{ type: String }],
}, { timestamps: true });

UserSchema.index({ organizationId: 1, email: 1 }, { unique: true });

// 3. Department Schema
const DepartmentSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  departmentCode: { type: String, required: true },
  departmentName: { type: String, required: true },
  departmentHeadEmployeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
  description: { type: String },
  active: { type: Boolean, default: true },
  colorLabel: { type: String },
  sortOrder: { type: Number, default: 0 },
}, { timestamps: true });

DepartmentSchema.index({ organizationId: 1, departmentCode: 1 }, { unique: true });

// 4. Employee Schema
const EmployeeSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  employeeCode: { type: String, required: true },
  fullName: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String },
  employmentType: { type: String, required: true },
  joiningDate: { type: String, required: true }, // YYYY-MM-DD
  exitDate: { type: String }, // YYYY-MM-DD
  monthlyBaseSalary: { type: Number, default: 0 },
  employerPfCost: { type: Number, default: 0 },
  employerEsiCost: { type: Number, default: 0 },
  monthlyBonus: { type: Number, default: 0 },
  monthlyAllowances: { type: Number, default: 0 },
  otherMonthlyEmploymentCost: { type: Number, default: 0 },
  totalMonthlyEmploymentCost: { type: Number, default: 0 },
  standardHoursPerDay: { type: Number, default: 8 },
  standardDaysPerWeek: { type: Number, default: 5 },
  status: { type: String, required: true },
  reportingManagerId: { type: Schema.Types.ObjectId, ref: "Employee" },
  notes: { type: String },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

EmployeeSchema.index({ organizationId: 1, employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ organizationId: 1, status: 1 });
EmployeeSchema.index({ organizationId: 1, email: 1 });

// 5. Employee Compensation Schema (Historical changes)
const EmployeeCompensationSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  effectiveFrom: { type: String, required: true }, // YYYY-MM-DD
  effectiveTo: { type: String }, // YYYY-MM-DD
  monthlyBaseSalary: { type: Number, default: 0 },
  employerPfCost: { type: Number, default: 0 },
  employerEsiCost: { type: Number, default: 0 },
  monthlyBonus: { type: Number, default: 0 },
  monthlyAllowances: { type: Number, default: 0 },
  otherMonthlyEmploymentCost: { type: Number, default: 0 },
  totalMonthlyEmploymentCost: { type: Number, default: 0 },
  changeReason: { type: String },
  approvedBy: { type: String },
  notes: { type: String },
}, { timestamps: true });

EmployeeCompensationSchema.index({ employeeId: 1, effectiveFrom: 1, effectiveTo: 1 });

// 6. Employee Department Allocation Schema
const EmployeeDepartmentAllocationSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
  startDate: { type: String, required: true }, // YYYY-MM-DD
  endDate: { type: String }, // YYYY-MM-DD
  allocationPercentage: { type: Number, required: true },
  notes: { type: String },
}, { timestamps: true });

EmployeeDepartmentAllocationSchema.index({ employeeId: 1, startDate: 1, endDate: 1 });
EmployeeDepartmentAllocationSchema.index({ departmentId: 1, startDate: 1, endDate: 1 });

// 7. Client Schema
const ClientSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  clientCode: { type: String, required: true },
  clientName: { type: String, required: true },
  legalName: { type: String },
  gstin: { type: String },
  billingAddress: { type: String },
  contactPerson: { type: String },
  email: { type: String },
  phone: { type: String },
  paymentTermsDays: { type: Number, default: 30 },
  status: { type: String, required: true },
  notes: { type: String },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

ClientSchema.index({ organizationId: 1, clientCode: 1 }, { unique: true });

// 8. Project Schema
const ProjectSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  projectCode: { type: String, required: true },
  projectName: { type: String, required: true },
  clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
  projectManagerId: { type: Schema.Types.ObjectId, ref: "Employee" },
  startDate: { type: String, required: true }, // YYYY-MM-DD
  endDate: { type: String }, // YYYY-MM-DD
  actualCompletionDate: { type: String }, // YYYY-MM-DD
  status: { type: String, required: true },
  billingType: { type: String, required: true },
  contractValueBeforeTax: { type: Number, default: 0 },
  gstRate: { type: Number, default: 18 },
  contractValueIncludingTax: { type: Number, default: 0 },
  approvedBudget: { type: Number, default: 0 },
  contingencyPercentage: { type: Number, default: 15 },
  completionPercentage: { type: Number, default: 0 },
  recognizedRevenueOverride: { type: Number },
  description: { type: String },
  notes: { type: String },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

ProjectSchema.index({ organizationId: 1, projectCode: 1 }, { unique: true });

// 9. Project Department Allocation Schema
const ProjectDepartmentAllocationSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
  revenueAllocationPercentage: { type: Number, default: 100 },
  budgetAllocationPercentage: { type: Number, default: 100 },
  startDate: { type: String, required: true },
  endDate: { type: String },
  notes: { type: String },
  isDraft: { type: Boolean, default: false },
}, { timestamps: true });

// 10. Employee Project Allocation Schema
const EmployeeProjectAllocationSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
  startDate: { type: String, required: true },
  endDate: { type: String },
  allocationPercentage: { type: Number, required: true },
  plannedHours: { type: Number, default: 0 },
  billableStatus: { type: String, required: true },
  hourlyBillingRate: { type: Number, default: 0 },
  status: { type: String, default: "ACTIVE" },
  notes: { type: String },
}, { timestamps: true });

EmployeeProjectAllocationSchema.index({ employeeId: 1, startDate: 1, endDate: 1 });

// 11. Timesheet Schema
const TimesheetSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
  taskDescription: { type: String, required: true },
  billableHours: { type: Number, default: 0 },
  nonBillableHours: { type: Number, default: 0 },
  totalHours: { type: Number, default: 0 },
  approvalStatus: { type: String, required: true },
  approvedBy: { type: String },
  approvedAt: { type: String },
  rejectionReason: { type: String },
  notes: { type: String },
}, { timestamps: true });

TimesheetSchema.index({ employeeId: 1, date: 1 });

// 12. Expense Category Schema
const ExpenseCategorySchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  categoryCode: { type: String, required: true },
  categoryName: { type: String, required: true },
  categoryType: { type: String, required: true },
  defaultAllocationType: { type: String, required: true },
  gstInputClaimableDefault: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}, { timestamps: true });

// 13. Vendor Schema
const VendorSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  vendorCode: { type: String, required: true },
  vendorName: { type: String, required: true },
  gstin: { type: String },
  contactPerson: { type: String },
  email: { type: String },
  phone: { type: String },
  address: { type: String },
  active: { type: Boolean, default: true },
  notes: { type: String },
}, { timestamps: true });

// 14. Expense Schema
const ExpenseSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  expenseCode: { type: String, required: true },
  expenseDate: { type: String, required: true }, // YYYY-MM-DD
  vendorId: { type: Schema.Types.ObjectId, ref: "Vendor" },
  categoryId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory", required: true },
  description: { type: String, required: true },
  amountBeforeTax: { type: Number, required: true },
  gstAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  gstInputClaimable: { type: Boolean, default: false },
  operatingExpenseAmount: { type: Number, required: true },
  paymentStatus: { type: String, required: true },
  amountPaid: { type: Number, default: 0 },
  paymentDate: { type: String },
  allocationType: { type: String, required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project" },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
  employeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
  recurring: { type: Boolean, default: false },
  recurrenceFrequency: { type: String },
  attachmentMetadata: {
    fileName: { type: String },
    fileSize: { type: Number },
    mimeType: { type: String },
    url: { type: String }
  },
  approvalStatus: { type: String, required: true },
  approvedBy: { type: String },
  approvedAt: { type: String },
  notes: { type: String },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

ExpenseSchema.index({ organizationId: 1, expenseDate: 1 });

// 15. Capital Asset Schema
const CapitalAssetSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  assetCode: { type: String, required: true },
  assetName: { type: String, required: true },
  purchaseExpenseId: { type: Schema.Types.ObjectId, ref: "Expense" },
  purchaseDate: { type: String, required: true },
  purchaseCost: { type: Number, required: true },
  salvageValue: { type: Number, default: 0 },
  usefulLifeMonths: { type: Number, required: true },
  depreciationMethod: { type: String, default: "STRAIGHT_LINE" },
  departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project" },
  active: { type: Boolean, default: true },
  disposedAt: { type: String },
  disposalValue: { type: Number },
  notes: { type: String },
}, { timestamps: true });

// 16. Overhead Allocation Rule Schema
const OverheadAllocationRuleSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  ruleName: { type: String, required: true },
  expenseCategoryId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory", required: true },
  allocationMethod: { type: String, required: true },
  effectiveStartDate: { type: String, required: true },
  effectiveEndDate: { type: String },
  finalized: { type: Boolean, default: false },
  allocationLines: [{
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
    allocationPercentage: { type: Number, required: true }
  }],
  notes: { type: String },
}, { timestamps: true });

// 17. Invoice Schema
const InvoiceSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  invoiceCode: { type: String, required: true },
  invoiceNumber: { type: String, required: true },
  clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  invoiceDate: { type: String, required: true },
  dueDate: { type: String, required: true },
  amountBeforeTax: { type: Number, required: true },
  gstRate: { type: Number, default: 18 },
  gstAmount: { type: Number, default: 0 },
  invoiceTotal: { type: Number, required: true },
  amountReceived: { type: Number, default: 0 },
  outstandingAmount: { type: Number, required: true },
  status: { type: String, required: true },
  notes: { type: String },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// 18. Payment Receipt Schema
const PaymentReceiptSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  receiptCode: { type: String, required: true },
  invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
  receiptDate: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, required: true },
  referenceNumber: { type: String },
  notes: { type: String },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// 19. Revenue Recognition Schema
const RevenueRecognitionSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  recognitionPeriodStart: { type: String, required: true },
  recognitionPeriodEnd: { type: String, required: true },
  recognitionMethod: { type: String, required: true },
  recognizedRevenue: { type: Number, required: true },
  milestoneName: { type: String },
  completionPercentage: { type: Number },
  approvedBy: { type: String },
  notes: { type: String },
  status: { type: String, required: true },
}, { timestamps: true });

// 20. Project Budget Schema
const ProjectBudgetSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
  versionNumber: { type: Number, required: true },
  status: { type: String, required: true },
  effectiveDate: { type: String, required: true },
  budgetLines: [{
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
    expenseCategoryId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
    description: { type: String, required: true },
    quantity: { type: Number, default: 1 },
    unitCost: { type: Number, default: 0 },
    totalBudget: { type: Number, required: true },
    contingencyEligible: { type: Boolean, default: true }
  }],
  approvedBy: { type: String },
  approvedAt: { type: String },
  notes: { type: String },
}, { timestamps: true });

// 21. Audit Log Schema
const AuditLogSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  userId: { type: String },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String },
  before: { type: Schema.Types.Mixed },
  after: { type: Schema.Types.Mixed },
  metadata: { type: Schema.Types.Mixed },
  ipAddress: { type: String },
  userAgent: { type: String },
}, { timestamps: true });

// 22. System Settings Schema
const SystemSettingsSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  defaultContingencyPercentage: { type: Number, default: 15 },
  standardHoursPerDay: { type: Number, default: 8 },
  standardDaysPerWeek: { type: Number, default: 5 },
  standardMonthlyHours: { type: Number, default: 160 },
  financialYearStartMonth: { type: Number, default: 4 },
  salaryProrationMethod: { type: String, default: "CALENDAR_DAYS" },
  revenueReportingBasis: { type: String, default: "RECOGNIZED_REVENUE" },
  gstInputClaimableDefault: { type: Boolean, default: false },
  defaultOverheadAllocationMethod: { type: String, default: "REVENUE_PERCENTAGE" },
  allocationWarningThreshold: { type: Number, default: 100 },
  lockClosedPeriods: { type: Boolean, default: true },
  active: { type: Boolean, default: true },
}, { timestamps: true });

// 23. Financial Period Schema
const FinancialPeriodSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  periodName: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  status: { type: String, required: true },
  closedBy: { type: String },
  closedAt: { type: String },
  notes: { type: String },
}, { timestamps: true });

// Exports
export const OrganizationModel = getModel<any>("Organization", OrganizationSchema);
export const UserModel = getModel<any>("User", UserSchema);
export const DepartmentModel = getModel<any>("Department", DepartmentSchema);
export const EmployeeModel = getModel<any>("Employee", EmployeeSchema);
export const EmployeeCompensationModel = getModel<any>("EmployeeCompensation", EmployeeCompensationSchema);
export const EmployeeDepartmentAllocationModel = getModel<any>("EmployeeDepartmentAllocation", EmployeeDepartmentAllocationSchema);
export const ClientModel = getModel<any>("Client", ClientSchema);
export const ProjectModel = getModel<any>("Project", ProjectSchema);
export const ProjectDepartmentAllocationModel = getModel<any>("ProjectDepartmentAllocation", ProjectDepartmentAllocationSchema);
export const EmployeeProjectAllocationModel = getModel<any>("EmployeeProjectAllocation", EmployeeProjectAllocationSchema);
export const TimesheetModel = getModel<any>("Timesheet", TimesheetSchema);
export const ExpenseCategoryModel = getModel<any>("ExpenseCategory", ExpenseCategorySchema);
export const VendorModel = getModel<any>("Vendor", VendorSchema);
export const ExpenseModel = getModel<any>("Expense", ExpenseSchema);
export const CapitalAssetModel = getModel<any>("CapitalAsset", CapitalAssetSchema);
export const OverheadAllocationRuleModel = getModel<any>("OverheadAllocationRule", OverheadAllocationRuleSchema);
export const InvoiceModel = getModel<any>("Invoice", InvoiceSchema);
export const PaymentReceiptModel = getModel<any>("PaymentReceipt", PaymentReceiptSchema);
export const RevenueRecognitionModel = getModel<any>("RevenueRecognition", RevenueRecognitionSchema);
export const ProjectBudgetModel = getModel<any>("ProjectBudget", ProjectBudgetSchema);
export const AuditLogModel = getModel<any>("AuditLog", AuditLogSchema);
export const SystemSettingsModel = getModel<any>("SystemSettings", SystemSettingsSchema);
export const FinancialPeriodModel = getModel<any>("FinancialPeriod", FinancialPeriodSchema);
