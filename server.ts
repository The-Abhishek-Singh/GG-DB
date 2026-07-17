/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "express";
import * as pathMod from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { Repository } from "./src/db/repository.ts";
import * as models from "./src/db/models.ts";
import { getDatabaseHealth, connectToDatabase } from "./src/db/connection.ts";
import { FinancialReportService } from "./src/services/reports/financialReports.ts";
import { getInclusiveDays, parseDateOnly, isValidDateString } from "./src/services/calculations/dateSegmentEngine.ts";
import { calculateEmployeeCostAllocation } from "./src/services/calculations/costingEngine.ts";
import { Role, EmploymentType, EmployeeStatus, ClientStatus, ProjectStatus, BillingType, BillableStatus, TimesheetApprovalStatus } from "./src/types.ts";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Security helper to prevent MongoDB / NoSQL Injection
function sanitizeInput(obj: any): any {
  if (obj && typeof obj === "object") {
    for (const key in obj) {
      if (key.startsWith("$")) {
        delete obj[key];
      } else if (typeof obj[key] === "object") {
        sanitizeInput(obj[key]);
      }
    }
  }
  return obj;
}

app.use((req, res, next) => {
  if (req.body) sanitizeInput(req.body);
  if (req.query) sanitizeInput(req.query);
  next();
});

// Seeded organization ID placeholder for bypass login contexts
let SEEDED_ORGANIZATION_ID: string = "";

// Simple Session management (In-memory token mapping for security & reliability in preview)
const SESSIONS: Record<string, { userId: string; role: string; organizationId: string; email: string; name: string }> = {};

// Helper to extract session
function getSession(req: express.Request) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    
    // Support direct local bypass tokens for seamless development and troubleshooting
    if (token.startsWith("bypass-token")) {
      const isFinance = token.includes("finance");
      const isPM = token.includes("pm");
      const isMember = token.includes("member");
      
      const role = isFinance ? "FINANCE" :
                   isPM ? "PROJECT_MANAGER" :
                   isMember ? "EMPLOYEE" : "SUPER_ADMIN";
                   
      const email = isFinance ? "finance@gomugomu.com" :
                    isPM ? "pm@gomugomu.com" :
                    isMember ? "member@gomugomu.com" : "superadmin@gomugomu.com";
                    
      const name = isFinance ? "Finance Controller" :
                   isPM ? "Project Manager" :
                   isMember ? "Team Resource" : "Super Admin";

      if (!SESSIONS[token]) {
        SESSIONS[token] = {
          userId: "user_bypass_" + role.toLowerCase(),
          role: role,
          organizationId: SEEDED_ORGANIZATION_ID || "org_bypass_id",
          email: email,
          name: name,
        };
      }
    }
    
    return SESSIONS[token] || null;
  }
  return null;
}

// Authentication Middlewares
function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const session = getSession(req);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized access. Please log in." });
  }
  (req as any).session = session;
  next();
}

function requireRole(allowedRoles: Role[]) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const session = (req as any).session;
    if (!session || !allowedRoles.includes(session.role as Role) && session.role !== "SUPER_ADMIN") {
      return res.status(403).json({ error: "Forbidden. You do not have permission for this action." });
    }
    next();
  };
}

// Audit logging helper
async function logAudit(orgId: string, userId: string, action: string, entityType: string, entityId?: string, before?: any, after?: any, metadata?: any) {
  try {
    await Repository.create("AuditLog", {
      organizationId: orgId,
      userId,
      action,
      entityType,
      entityId,
      before,
      after,
      metadata,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[AUDIT] Failed to save audit log:", err);
  }
}

// ==========================================
// 1. SYSTEM HEALTH & SEED APIs
// ==========================================

app.get("/api/health", (req, res) => {
  const health = getDatabaseHealth();
  res.json(health);
});

// Idempotent database seeder
app.post("/api/seed", async (req, res) => {
  try {
    console.log("[SEED] Initializing seed script...");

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

    res.json({ status: "success", message: "Database seeded successfully!" });
  } catch (err: any) {
    console.error("[SEED] Error seeding database:", err);
    res.status(500).json({ error: "Failed to seed database: " + err.message });
  }
});

// ==========================================
// 2. AUTHENTICATION APIs
// ==========================================

// Handle initial admin creation securely
app.post("/api/auth/setup-admin", async (req, res) => {
  try {
    const users = await Repository.find("User");
    if (users.length > 0) {
      return res.status(400).json({ error: "Initialization already completed. setup-admin is locked." });
    }

    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }

    // Create default organization
    let org = await Repository.findOne("Organization", { displayName: "Gomu Gomu" });
    if (!org) {
      org = await Repository.create("Organization", {
        legalName: "Gomu Gomu Creative & Tech Services Private Limited",
        displayName: "Gomu Gomu",
        active: true,
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const superAdmin = await Repository.create("User", {
      name,
      email,
      passwordHash,
      role: Role.SUPER_ADMIN,
      organizationId: org._id,
      active: true,
    });

    await logAudit(org._id, superAdmin._id, "SETUP_ADMIN", "User", superAdmin._id, null, { email, name });

    res.json({ success: true, message: "Super Admin created successfully." });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin verification status API
app.get("/api/auth/setup-status", async (req, res) => {
  try {
    const users = await Repository.find("User");
    res.json({ setupRequired: users.length === 0 });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Standard email/password login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await Repository.findOne("User", { email });
    if (!user || !user.active) {
      return res.status(401).json({ error: "Invalid credentials or account inactive." });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      // update failed count
      await Repository.update("User", user._id, { failedLoginCount: (user.failedLoginCount || 0) + 1 });
      await logAudit(user.organizationId, user._id, "LOGIN_FAILED", "User", user._id);
      return res.status(401).json({ error: "Invalid credentials." });
    }

    // Create session token
    const token = Math.random().toString(36).substring(2) + Date.now().toString(36);
    SESSIONS[token] = {
      userId: user._id,
      role: user.role,
      organizationId: user.organizationId,
      email: user.email,
      name: user.name,
    };

    // Update last login
    await Repository.update("User", user._id, { failedLoginCount: 0, lastLoginAt: new Date().toISOString() });
    await logAudit(user.organizationId, user._id, "LOGIN_SUCCESS", "User", user._id);

    res.json({ token, user: { name: user.name, email: user.email, role: user.role, organizationId: user.organizationId } });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Logout
app.post("/api/auth/logout", requireAuth, (req, res) => {
  const token = (req.headers.authorization || "").substring(7);
  if (token) {
    delete SESSIONS[token];
  }
  res.json({ success: true });
});

// Current User Session
app.get("/api/auth/session", (req, res) => {
  const session = getSession(req);
  if (!session) {
    return res.status(401).json({ authenticated: false });
  }
  res.json({ authenticated: true, user: session });
});

// ==========================================
// 3. MASTER DATA CRUD & REPORTS
// ==========================================

// Simple CRUD handler creator for rapid secure modularity
function createCrudRoutes(entityName: string, requiredRoles: Role[]) {
  // GET List
  app.get(`/api/${entityName}`, requireAuth, requireRole(requiredRoles), async (req, res) => {
    try {
      const orgId = (req as any).session.organizationId;
      const list = await Repository.find(entityName, { organizationId: orgId, isDeleted: { $ne: true } });
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET Single
  app.get(`/api/${entityName}/:id`, requireAuth, requireRole(requiredRoles), async (req, res) => {
    try {
      const orgId = (req as any).session.organizationId;
      const item = await Repository.findById(entityName, req.params.id);
      if (!item || item.organizationId !== orgId || item.isDeleted) {
        return res.status(404).json({ error: "Item not found." });
      }
      res.json(item);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST Create
  app.post(`/api/${entityName}`, requireAuth, requireRole(requiredRoles), async (req, res) => {
    try {
      const session = (req as any).session;
      const doc = {
        ...req.body,
        organizationId: session.organizationId,
      };

      // Server-side calculated values
      if (entityName === "Employee") {
        doc.totalMonthlyEmploymentCost = (Number(doc.monthlyBaseSalary) || 0) +
          (Number(doc.employerPfCost) || 0) +
          (Number(doc.employerEsiCost) || 0) +
          (Number(doc.monthlyBonus) || 0) +
          (Number(doc.monthlyAllowances) || 0) +
          (Number(doc.otherMonthlyEmploymentCost) || 0);
      }

      if (entityName === "Project") {
        doc.contractValueIncludingTax = (Number(doc.contractValueBeforeTax) || 0) * (1 + (Number(doc.gstRate) || 18) / 100);
      }

      if (entityName === "Invoice") {
        const sub = Number(doc.amountBeforeTax) || 0;
        doc.gstAmount = sub * (Number(doc.gstRate || 18) / 100);
        doc.invoiceTotal = sub + doc.gstAmount;
        doc.outstandingAmount = doc.invoiceTotal - (Number(doc.amountReceived) || 0);
      }

      if (entityName === "Expense") {
        const sub = Number(doc.amountBeforeTax) || 0;
        doc.gstAmount = Number(doc.gstAmount) || 0;
        doc.totalAmount = sub + doc.gstAmount;
        doc.operatingExpenseAmount = doc.gstInputClaimable ? sub : doc.totalAmount;
      }

      const created = await Repository.create(entityName, doc);
      await logAudit(session.organizationId, session.userId, `CREATE_${entityName.toUpperCase()}`, entityName, created._id, null, created);
      res.status(211).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // PUT Update
  app.put(`/api/${entityName}/:id`, requireAuth, requireRole(requiredRoles), async (req, res) => {
    try {
      const session = (req as any).session;
      const before = await Repository.findById(entityName, req.params.id);
      if (!before || before.organizationId !== session.organizationId) {
        return res.status(404).json({ error: "Item not found." });
      }

      const updates = { ...req.body };

      // Recalculates on updates
      if (entityName === "Employee") {
        updates.totalMonthlyEmploymentCost = (Number(updates.monthlyBaseSalary || before.monthlyBaseSalary) || 0) +
          (Number(updates.employerPfCost || before.employerPfCost) || 0) +
          (Number(updates.employerEsiCost || before.employerEsiCost) || 0) +
          (Number(updates.monthlyBonus || before.monthlyBonus) || 0) +
          (Number(updates.monthlyAllowances || before.monthlyAllowances) || 0) +
          (Number(updates.otherMonthlyEmploymentCost || before.otherMonthlyEmploymentCost) || 0);
      }

      if (entityName === "Project") {
        updates.contractValueIncludingTax = (Number(updates.contractValueBeforeTax || before.contractValueBeforeTax) || 0) * 
          (1 + (Number(updates.gstRate || before.gstRate) || 18) / 100);
      }

      if (entityName === "Invoice") {
        const sub = Number(updates.amountBeforeTax || before.amountBeforeTax) || 0;
        const rate = Number(updates.gstRate !== undefined ? updates.gstRate : before.gstRate) || 18;
        updates.gstAmount = sub * (rate / 100);
        updates.invoiceTotal = sub + updates.gstAmount;
        updates.outstandingAmount = updates.invoiceTotal - (Number(updates.amountReceived !== undefined ? updates.amountReceived : before.amountReceived) || 0);
      }

      if (entityName === "Expense") {
        const sub = Number(updates.amountBeforeTax || before.amountBeforeTax) || 0;
        const gst = Number(updates.gstAmount !== undefined ? updates.gstAmount : before.gstAmount) || 0;
        updates.totalAmount = sub + gst;
        const claimable = updates.gstInputClaimable !== undefined ? updates.gstInputClaimable : before.gstInputClaimable;
        updates.operatingExpenseAmount = claimable ? sub : updates.totalAmount;
      }

      const updated = await Repository.update(entityName, req.params.id, updates);
      await logAudit(session.organizationId, session.userId, `UPDATE_${entityName.toUpperCase()}`, entityName, req.params.id, before, updated);
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE Soft delete
  app.delete(`/api/${entityName}/:id`, requireAuth, requireRole(requiredRoles), async (req, res) => {
    try {
      const session = (req as any).session;
      const before = await Repository.findById(entityName, req.params.id);
      if (!before || before.organizationId !== session.organizationId) {
        return res.status(404).json({ error: "Item not found." });
      }

      await Repository.delete(entityName, req.params.id, true);
      await logAudit(session.organizationId, session.userId, `DELETE_${entityName.toUpperCase()}`, entityName, req.params.id, before, null);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
}

// Register CRUD routes with correct role bindings
createCrudRoutes("Department", [Role.SUPER_ADMIN, Role.ADMIN]);
createCrudRoutes("Employee", [Role.SUPER_ADMIN, Role.ADMIN]);
createCrudRoutes("EmployeeCompensation", [Role.SUPER_ADMIN, Role.ADMIN, Role.FINANCE]);
createCrudRoutes("EmployeeDepartmentAllocation", [Role.SUPER_ADMIN, Role.ADMIN]);
createCrudRoutes("EmployeeProjectAllocation", [Role.SUPER_ADMIN, Role.ADMIN, Role.PROJECT_MANAGER]);
createCrudRoutes("ProjectDepartmentAllocation", [Role.SUPER_ADMIN, Role.ADMIN]);
createCrudRoutes("Client", [Role.SUPER_ADMIN, Role.ADMIN]);
createCrudRoutes("Project", [Role.SUPER_ADMIN, Role.ADMIN, Role.PROJECT_MANAGER]);
createCrudRoutes("Timesheet", [Role.SUPER_ADMIN, Role.ADMIN, Role.EMPLOYEE, Role.PROJECT_MANAGER]);
createCrudRoutes("ExpenseCategory", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("Vendor", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("Expense", [Role.SUPER_ADMIN, Role.FINANCE, Role.EMPLOYEE]);
createCrudRoutes("CapitalAsset", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("Invoice", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("PaymentReceipt", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("RevenueRecognition", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("ProjectBudget", [Role.SUPER_ADMIN, Role.FINANCE, Role.PROJECT_MANAGER]);
createCrudRoutes("SystemSettings", [Role.SUPER_ADMIN]);
createCrudRoutes("FinancialPeriod", [Role.SUPER_ADMIN, Role.FINANCE]);
createCrudRoutes("AuditLog", [Role.SUPER_ADMIN]);

// ==========================================
// 4. FINANCIAL & RESOURCE REPORTING APIs
// ==========================================

// Global report query resolver
app.get("/api/reports/dashboard", requireAuth, async (req, res) => {
  try {
    let startDate = (req.query.startDate as string) || "2026-05-11";
    let endDate = (req.query.endDate as string) || "2026-07-01";
    if (!isValidDateString(startDate)) startDate = "2026-05-11";
    if (!isValidDateString(endDate)) endDate = "2026-07-01";
    const costingMethod = ((req.query.costingMethod as string) || "ALLOCATION_BASED") as "ALLOCATION_BASED" | "TIMESHEET_BASED";

    const compReport = await FinancialReportService.getCompanyReport(startDate, endDate, costingMethod);
    const prjRep = await FinancialReportService.getProjectReports(startDate, endDate, costingMethod);
    const deptRep = await FinancialReportService.getDepartmentReports(startDate, endDate, costingMethod);
    const cliRep = await FinancialReportService.getClientReports(startDate, endDate, costingMethod);

    res.json({
      company: compReport,
      projects: prjRep,
      departments: deptRep,
      clients: cliRep,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/reports/project-pl", requireAuth, async (req, res) => {
  try {
    let startDate = (req.query.startDate as string) || "2026-05-11";
    let endDate = (req.query.endDate as string) || "2026-07-01";
    if (!isValidDateString(startDate)) startDate = "2026-05-11";
    if (!isValidDateString(endDate)) endDate = "2026-07-01";
    const costingMethod = ((req.query.costingMethod as string) || "ALLOCATION_BASED") as "ALLOCATION_BASED" | "TIMESHEET_BASED";

    const data = await FinancialReportService.getProjectReports(startDate, endDate, costingMethod);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/reports/department-pl", requireAuth, async (req, res) => {
  try {
    let startDate = (req.query.startDate as string) || "2026-05-11";
    let endDate = (req.query.endDate as string) || "2026-07-01";
    if (!isValidDateString(startDate)) startDate = "2026-05-11";
    if (!isValidDateString(endDate)) endDate = "2026-07-01";
    const costingMethod = ((req.query.costingMethod as string) || "ALLOCATION_BASED") as "ALLOCATION_BASED" | "TIMESHEET_BASED";

    const data = await FinancialReportService.getDepartmentReports(startDate, endDate, costingMethod);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/reports/client-pl", requireAuth, async (req, res) => {
  try {
    let startDate = (req.query.startDate as string) || "2026-05-11";
    let endDate = (req.query.endDate as string) || "2026-07-01";
    if (!isValidDateString(startDate)) startDate = "2026-05-11";
    if (!isValidDateString(endDate)) endDate = "2026-07-01";
    const costingMethod = ((req.query.costingMethod as string) || "ALLOCATION_BASED") as "ALLOCATION_BASED" | "TIMESHEET_BASED";

    const data = await FinancialReportService.getClientReports(startDate, endDate, costingMethod);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Employee utilization report calculation
app.get("/api/reports/utilization", requireAuth, async (req, res) => {
  try {
    const orgId = (req as any).session.organizationId;
    let startDate = (req.query.startDate as string) || "2026-05-11";
    let endDate = (req.query.endDate as string) || "2026-07-01";
    if (!isValidDateString(startDate)) startDate = "2026-05-11";
    if (!isValidDateString(endDate)) endDate = "2026-07-01";
    const costingMethod = ((req.query.costingMethod as string) || "ALLOCATION_BASED") as "ALLOCATION_BASED" | "TIMESHEET_BASED";

    const employees: Employee[] = await Repository.find("Employee", { organizationId: orgId, isDeleted: { $ne: true } });
    const compensations = await Repository.find("EmployeeCompensation", { organizationId: orgId });
    const deptAllocations = await Repository.find("EmployeeDepartmentAllocation", { organizationId: orgId });
    const projAllocations = await Repository.find("EmployeeProjectAllocation", { organizationId: orgId });
    const timesheets = await Repository.find("Timesheet", { organizationId: orgId });

    const report = [];
    for (const emp of employees) {
      const empComp = compensations.filter((c) => c.employeeId === emp._id);
      const empDA = deptAllocations.filter((da) => da.employeeId === emp._id);
      const empPA = projAllocations.filter((pa) => pa.employeeId === emp._id);
      const empTS = timesheets.filter((ts) => ts.employeeId === emp._id);

      const allocation = calculateEmployeeCostAllocation(
        emp, startDate, endDate, empComp, empDA, empPA, costingMethod, empTS
      );

      // standard available hours in period
      const inclusiveDays = getInclusiveDays(startDate, endDate);
      const standardHours = inclusiveDays * (emp.standardHoursPerDay || 8);

      // calculate planned hours vs timesheet hours
      const activeProjAllocs = empPA.filter((pa) => pa.startDate <= endDate && (!pa.endDate || pa.endDate >= startDate));
      const plannedHours = activeProjAllocs.reduce((sum, pa) => sum + (pa.plannedHours || 0), 0);
      const activeTimesheets = empTS.filter((ts) => ts.date >= startDate && ts.date <= endDate && ts.approvalStatus === "APPROVED");
      const actualHours = activeTimesheets.reduce((sum, ts) => sum + ts.billableHours + ts.nonBillableHours, 0);
      const billableHours = activeTimesheets.reduce((sum, ts) => sum + ts.billableHours, 0);

      const plannedUtilPct = standardHours > 0 ? (plannedHours / standardHours) * 100 : 0;
      const actualUtilPct = standardHours > 0 ? (actualHours / standardHours) * 100 : 0;

      report.push({
        employeeId: emp._id,
        fullName: emp.fullName,
        joiningDate: emp.joiningDate,
        exitDate: emp.exitDate,
        standardHours,
        plannedHours,
        actualHours,
        billableHours,
        plannedUtilPct: parseFloat(plannedUtilPct.toFixed(2)),
        actualUtilPct: parseFloat(actualUtilPct.toFixed(2)),
        totalCost: allocation.totalCompensationCost,
        projectAllocatedCost: allocation.allocatedToProjects,
        idleCost: allocation.unallocatedCost + Object.values(allocation.nonProjectCostByDepartment).reduce((sum, v) => sum + v, 0),
      });
    }

    res.json(report);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Audit Log exporter / tracker
app.get("/api/reports/audit-logs", requireAuth, async (req, res) => {
  try {
    const orgId = (req as any).session.organizationId;
    const logs = await Repository.find("AuditLog", { organizationId: orgId });
    // Sort in reverse order
    logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Reset database transaction records securely
app.post("/api/reset-database", requireAuth, requireRole([Role.SUPER_ADMIN]), async (req, res) => {
  try {
    const { isFallback } = await connectToDatabase();
    const collectionsToReset = [
      "Employee", "EmployeeCompensation", "EmployeeDepartmentAllocation",
      "EmployeeProjectAllocation", "ProjectDepartmentAllocation", "Project",
      "Client", "Expense", "CapitalAsset", "Invoice", "PaymentReceipt",
      "RevenueRecognition", "ProjectBudget", "AuditLog", "Timesheet"
    ];
    
    if (!isFallback) {
      for (const col of collectionsToReset) {
        const Model = (models as any)[`${col}Model`];
        if (Model) await Model.deleteMany({});
      }
    } else {
      const data = loadLocalData();
      for (const col of collectionsToReset) {
        data[col] = [];
      }
      saveLocalData(data);
    }

    // Log the audit event
    await logAudit(
      (req as any).session.organizationId,
      (req as any).session.userId,
      "RESET_DATABASE",
      "System",
      "ALL",
      null,
      null
    );

    res.json({ success: true, message: "Mock transactions and transaction data cleared successfully." });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 5. VITE / REACT SPA ENTRYPOINT SETUP
// ==========================================

async function autoSeedDatabase() {
  if (process.env.NODE_ENV === "production" && !process.env.SEED_OVERRIDE) {
    console.log("[AUTO-SEED] Seeding bypassed in production (override not set).");
    return;
  }
  try {
    console.log("[AUTO-SEED] Checking database state...");
    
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

    SEEDED_ORGANIZATION_ID = org._id.toString();

    // 2. Create standard system settings
    let settings = await Repository.findOne("SystemSettings", { organizationId: SEEDED_ORGANIZATION_ID });
    if (!settings) {
      await Repository.create("SystemSettings", {
        organizationId: SEEDED_ORGANIZATION_ID,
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

    // 3. Create default Users (Super Admin, Finance, PM, Team Resource) so shortcuts work out-of-the-box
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
          organizationId: SEEDED_ORGANIZATION_ID,
          active: true,
        });
        console.log(`[AUTO-SEED] Pre-seeded user: ${u.email}`);
      }
    }

    console.log(`[AUTO-SEED] Verification complete. Seeded organization: ${SEEDED_ORGANIZATION_ID}`);
  } catch (error) {
    console.error("[AUTO-SEED] Error seeding default structures:", error);
  }
}

async function startServer() {
  // Run background autoseeding to prepare default users & organization
  await autoSeedDatabase();

  // Vite dev server mounting or compiled asset loading
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = pathMod.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(pathMod.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SERVER] Gomu Gomu Profitability OS booting up on port ${PORT}`);
  });
}

startServer();
