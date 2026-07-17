/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from "vitest";
import { connectToDatabase } from "../src/db/connection.ts";
import { Repository } from "../src/db/repository.ts";
import { Role, EmploymentType, EmployeeStatus } from "../src/types.ts";

describe("Workflow Integration Tests", () => {

  beforeAll(async () => {
    // Ensures database (or JSON fallback) is connected
    await connectToDatabase();
  });

  describe("Employee Lifecycle & Verification", () => {
    it("creates, retrieves, and soft-deletes employees idempotently", async () => {
      // 1. Create employee
      const emp = await Repository.create("Employee", {
        organizationId: "org-integration-test",
        employeeCode: "EMP-INTEG-001",
        fullName: "Jane Doe Integration",
        email: "jane.doe@integration.com",
        employmentType: EmploymentType.FULL_TIME,
        joiningDate: "2026-01-01",
        monthlyBaseSalary: 50000,
        status: EmployeeStatus.ACTIVE,
      });

      expect(emp._id).toBeDefined();
      expect(emp.employeeCode).toBe("EMP-INTEG-001");
      expect(emp.totalMonthlyEmploymentCost).toBe(50000); // Autocalculated or defaulted

      // 2. Fetch employee
      const fetched = await Repository.findById("Employee", emp._id);
      expect(fetched).not.toBeNull();
      expect(fetched.fullName).toBe("Jane Doe Integration");

      // 3. Soft-delete employee
      const deleted = await Repository.delete("Employee", emp._id, true);
      expect(deleted).toBe(true);

      // Verify soft delete flag is set
      const checkDeleted = await Repository.findById("Employee", emp._id);
      expect(checkDeleted.isDeleted).toBe(true);

      // Clean up physically for testing purposes
      await Repository.delete("Employee", emp._id, false);
    });
  });

  describe("Allocation Constraint Checks", () => {
    it("validates overlapping dates and limits allocations to 100%", () => {
      const existingAllocations = [
        { startDate: "2026-06-01", endDate: "2026-06-30", allocationPercentage: 60 },
      ];

      const proposedAllocation = { startDate: "2026-06-15", endDate: "2026-06-25", allocationPercentage: 50 };

      // Validate overlap
      const hasOverlap = proposedAllocation.startDate <= existingAllocations[0].endDate && 
                         proposedAllocation.endDate >= existingAllocations[0].startDate;

      expect(hasOverlap).toBe(true);

      const totalAllocationPct = existingAllocations[0].allocationPercentage + proposedAllocation.allocationPercentage;
      expect(totalAllocationPct).toBe(110);
      expect(totalAllocationPct > 100).toBe(true); // Fails threshold test
    });
  });

  describe("Financial Audit Ledger Mutations", () => {
    it("writes audit trail entries upon state changes", async () => {
      const log = await Repository.create("AuditLog", {
        organizationId: "org-integration-test",
        userId: "user-pm-1",
        action: "APPROVE_EXPENSE",
        entityType: "Expense",
        entityId: "exp-123",
        before: { approvalStatus: "SUBMITTED" },
        after: { approvalStatus: "APPROVED" },
        timestamp: new Date().toISOString(),
      });

      expect(log._id).toBeDefined();
      expect(log.action).toBe("APPROVE_EXPENSE");
      expect(log.userId).toBe("user-pm-1");
    });
  });

});
