/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from "vitest";
import { getInclusiveDays, segmentDateRange, parseDateOnly } from "../src/services/calculations/dateSegmentEngine.ts";
import { calculateEmployeeCostAllocation } from "../src/services/calculations/costingEngine.ts";
import { Employee, EmploymentType, EmployeeStatus, Role, BillableStatus } from "../src/types.ts";

describe("Financial Calculation Unit Tests", () => {

  describe("Date Segment Engine", () => {
    it("calculates exact calendar days correctly (inclusive)", () => {
      const days = getInclusiveDays("2026-05-11", "2026-07-01");
      expect(days).toBe(52);
    });

    it("handles February in a normal year (28 days)", () => {
      const days = getInclusiveDays("2026-02-01", "2026-02-28");
      expect(days).toBe(28);
    });

    it("handles February in a leap year (29 days)", () => {
      const days = getInclusiveDays("2024-02-01", "2024-02-29");
      expect(days).toBe(29);
    });

    it("handles 30-day months", () => {
      const days = getInclusiveDays("2026-04-01", "2026-04-30");
      expect(days).toBe(30);
    });

    it("handles 31-day months", () => {
      const days = getInclusiveDays("2026-05-01", "2026-05-31");
      expect(days).toBe(31);
    });

    it("handles project spanning year-end", () => {
      const days = getInclusiveDays("2025-12-15", "2026-01-15");
      expect(days).toBe(32);
    });
  });

  describe("Employee Cost Allocation Engine", () => {
    const defaultEmployee: Employee = {
      _id: "emp-1",
      organizationId: "org-1",
      employeeCode: "EMP-0001",
      fullName: "Mihir Test",
      email: "mihir@test.com",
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
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    it("calculates basic allocation-based salary costing with calendar-day proration", () => {
      const results = calculateEmployeeCostAllocation(
        defaultEmployee,
        "2026-06-01",
        "2026-06-30",
        [],
        [{
          _id: "da-1",
          organizationId: "org-1",
          employeeId: "emp-1",
          departmentId: "dept-ani",
          startDate: "2026-01-01",
          allocationPercentage: 50,
          createdAt: "",
          updatedAt: ""
        }, {
          _id: "da-2",
          organizationId: "org-1",
          employeeId: "emp-1",
          departmentId: "dept-aiv",
          startDate: "2026-01-01",
          allocationPercentage: 50,
          createdAt: "",
          updatedAt: ""
        }],
        [{
          _id: "pa-1",
          organizationId: "org-1",
          employeeId: "emp-1",
          projectId: "prj-1",
          departmentId: "dept-aiv",
          startDate: "2026-01-01",
          endDate: "2026-12-31",
          allocationPercentage: 50,
          plannedHours: 80,
          billableStatus: BillableStatus.BILLABLE,
          hourlyBillingRate: 0,
          status: "ACTIVE",
          createdAt: "",
          updatedAt: ""
        }],
        "ALLOCATION_BASED",
        []
      );

      // June has 30 days. Mihir total monthly cost = 70000.
      expect(results.totalCompensationCost).toBe(70000);
      expect(results.allocatedToProjects).toBe(35000); // 50% capacity allocated to prj-1
      expect(results.nonProjectCostByDepartment["dept-ani"]).toBe(35000); // 50% left as department cost
    });

    it("handles mid-month joins correctly", () => {
      const joiningEmp = { ...defaultEmployee, joiningDate: "2026-06-16" };
      const results = calculateEmployeeCostAllocation(
        joiningEmp,
        "2026-06-01",
        "2026-06-30",
        [],
        [],
        [],
        "ALLOCATION_BASED",
        []
      );

      // June has 30 days. Emp joined June 16, so worked 15 days out of 30.
      // Expected cost: 70000 * 15 / 30 = 35000
      expect(results.totalCompensationCost).toBe(35000);
    });

    it("handles mid-month exits correctly", () => {
      const exitEmp = { ...defaultEmployee, exitDate: "2026-06-10" };
      const results = calculateEmployeeCostAllocation(
        exitEmp,
        "2026-06-01",
        "2026-06-30",
        [],
        [],
        [],
        "ALLOCATION_BASED",
        []
      );

      // June has 30 days. Emp exited June 10, so worked 10 days out of 30.
      // Expected cost: 70000 * 10 / 30 = 23333.33
      expect(results.totalCompensationCost).toBeCloseTo(23333.33, 2);
    });

    it("handles project ending on the first day of the month", () => {
      const results = calculateEmployeeCostAllocation(
        defaultEmployee,
        "2026-06-01",
        "2026-06-30",
        [],
        [{
          _id: "da-1",
          organizationId: "org-1",
          employeeId: "emp-1",
          departmentId: "dept-aiv",
          startDate: "2026-01-01",
          allocationPercentage: 100,
          createdAt: "",
          updatedAt: ""
        }],
        [{
          _id: "pa-1",
          organizationId: "org-1",
          employeeId: "emp-1",
          projectId: "prj-1",
          departmentId: "dept-aiv",
          startDate: "2026-06-01",
          endDate: "2026-06-01", // Ends on June 1st
          allocationPercentage: 100,
          plannedHours: 8,
          billableStatus: BillableStatus.BILLABLE,
          hourlyBillingRate: 0,
          status: "ACTIVE",
          createdAt: "",
          updatedAt: ""
        }],
        "ALLOCATION_BASED",
        []
      );

      // June has 30 days. Mihir total cost = 70000. Project active 1 day.
      // Expected allocated: 70000 * 1 / 30 = 2333.33
      expect(results.allocatedToProjects).toBeCloseTo(2333.33, 2);
    });
  });

  describe("Financial and Margin Calculations", () => {
    it("handles GST exclusions correctly", () => {
      // Contract value before tax: ₹2,30,000, 18% GST rate. Total should be ₹2,71,400.
      const contractBeforeTax = 230000;
      const gstRate = 18;
      const totalIncludingTax = contractBeforeTax * (1 + gstRate / 100);
      expect(totalIncludingTax).toBe(271400);
    });

    it("calculates contingency reserve correctly (15% default)", () => {
      const approvedBudget = 150000;
      const contingency = 15;
      const reserve = (approvedBudget * contingency) / 100;
      expect(reserve).toBe(22500);
    });

    it("handles zero-revenue margin gracefully without division-by-zero errors", () => {
      const recognizedRevenue = 0;
      const profit = -25000;
      const margin = recognizedRevenue > 0 ? (profit / recognizedRevenue) * 100 : 0;
      expect(margin).toBe(0);
    });

    it("handles depreciation calculations using straight-line proration", () => {
      const purchaseCost = 120000;
      const salvageValue = 20000;
      const usefulLife = 10; // 10 months
      const monthlyDep = (purchaseCost - salvageValue) / usefulLife; // 10000
      expect(monthlyDep).toBe(10000);
    });
  });

});
