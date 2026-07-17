/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { addDays, format } from "date-fns";
import { segmentDateRange, getInclusiveDays, parseDateOnly } from "./dateSegmentEngine.ts";
import { Employee, EmployeeCompensation, EmployeeDepartmentAllocation, EmployeeProjectAllocation, Timesheet } from "../../types.ts";

export interface CostAllocationResult {
  employeeId: string;
  fullName: string;
  totalCompensationCost: number;
  allocatedToProjects: number;
  nonProjectCostByDepartment: Record<string, number>; // departmentId -> amount
  allocatedToProjectsDetails: {
    projectId: string;
    departmentId: string;
    amount: number;
    hours?: number;
  }[];
  unallocatedCost: number; // Idle / unassigned cost
}

/**
 * Calculates and distributes employee compensation cost for a selected period.
 */
export function calculateEmployeeCostAllocation(
  employee: Employee,
  startDateStr: string,
  endDateStr: string,
  compensations: EmployeeCompensation[],
  deptAllocations: EmployeeDepartmentAllocation[],
  projAllocations: EmployeeProjectAllocation[],
  costingMethod: "ALLOCATION_BASED" | "TIMESHEET_BASED",
  timesheets: Timesheet[],
  standardMonthlyHours = 160
): CostAllocationResult {
  const result: CostAllocationResult = {
    employeeId: employee._id,
    fullName: employee.fullName,
    totalCompensationCost: 0,
    allocatedToProjects: 0,
    nonProjectCostByDepartment: {},
    allocatedToProjectsDetails: [],
    unallocatedCost: 0,
  };

  // Gather boundary dates for segmentation
  const boundaries: string[] = [];
  
  // Compensation change dates
  compensations.forEach((c) => {
    boundaries.push(c.effectiveFrom);
    if (c.effectiveTo) {
      try {
        boundaries.push(format(addDays(parseDateOnly(c.effectiveTo), 1), "yyyy-MM-dd"));
      } catch {}
    }
  });

  // Department allocation change dates
  deptAllocations.forEach((da) => {
    boundaries.push(da.startDate);
    if (da.endDate) {
      try {
        boundaries.push(format(addDays(parseDateOnly(da.endDate), 1), "yyyy-MM-dd"));
      } catch {}
    }
  });

  // Project allocation change dates
  projAllocations.forEach((pa) => {
    boundaries.push(pa.startDate);
    if (pa.endDate) {
      try {
        boundaries.push(format(addDays(parseDateOnly(pa.endDate), 1), "yyyy-MM-dd"));
      } catch {}
    }
  });

  // Employee join/exit
  boundaries.push(employee.joiningDate);
  if (employee.exitDate) {
    try {
      boundaries.push(format(addDays(parseDateOnly(employee.exitDate), 1), "yyyy-MM-dd"));
    } catch {}
  }

  // Filter boundaries to ensure unique sorted set
  const uniqueBoundaries = Array.from(new Set(boundaries)).filter(Boolean);

  // Segment the period
  const segments = segmentDateRange(startDateStr, endDateStr, uniqueBoundaries);

  for (const seg of segments) {
    // 1. Check if employee was employed during this segment
    if (seg.startDate < employee.joiningDate) continue;
    if (employee.exitDate && seg.endDate > employee.exitDate) continue;

    // 2. Find compensation for this segment
    const comp = compensations.find((c) => {
      const fromOk = seg.startDate >= c.effectiveFrom;
      const toOk = !c.effectiveTo || seg.endDate <= c.effectiveTo;
      return fromOk && toOk;
    }) || {
      totalMonthlyEmploymentCost: employee.totalMonthlyEmploymentCost || 
        (employee.monthlyBaseSalary + employee.employerPfCost + employee.employerEsiCost + employee.monthlyBonus + employee.monthlyAllowances + employee.otherMonthlyEmploymentCost)
    };

    const monthlyCost = comp.totalMonthlyEmploymentCost || 0;
    const segmentCost = (monthlyCost * seg.days) / seg.totalDaysInMonth;
    result.totalCompensationCost += segmentCost;

    // 3. Find active department allocations for this segment
    const activeDepts = deptAllocations.filter((da) => {
      const startOk = seg.startDate >= da.startDate;
      const endOk = !da.endDate || seg.endDate <= da.endDate;
      return startOk && endOk;
    });

    const totalDeptPct = activeDepts.reduce((sum, da) => sum + da.allocationPercentage, 0);

    // Track segment cost owned by each department
    const deptSegmentCost: Record<string, number> = {};
    for (const da of activeDepts) {
      // Direct division based on total allocation
      const allocationFactor = totalDeptPct > 0 ? (da.allocationPercentage / 100) : 0;
      deptSegmentCost[da.departmentId] = segmentCost * allocationFactor;
    }

    // Leftover cost if department allocation is below 100%
    if (totalDeptPct < 100) {
      const unassignedDeptPct = 100 - totalDeptPct;
      result.unallocatedCost += segmentCost * (unassignedDeptPct / 100);
    }

    if (costingMethod === "ALLOCATION_BASED") {
      // Find active project allocations for this segment
      const activeProjs = projAllocations.filter((pa) => {
        const startOk = seg.startDate >= pa.startDate;
        const endOk = !pa.endDate || seg.endDate <= pa.endDate;
        return startOk && endOk;
      });

      // Distribute segment cost to projects
      let totalProjAllocatedCost = 0;
      for (const pa of activeProjs) {
        // pa.allocationPercentage is the percentage of employee's total capacity
        const projCost = segmentCost * (pa.allocationPercentage / 100);
        totalProjAllocatedCost += projCost;

        // Check details to merge
        const existing = result.allocatedToProjectsDetails.find(
          (d) => d.projectId === pa.projectId && d.departmentId === pa.departmentId
        );
        if (existing) {
          existing.amount += projCost;
        } else {
          result.allocatedToProjectsDetails.push({
            projectId: pa.projectId,
            departmentId: pa.departmentId,
            amount: projCost,
          });
        }
      }

      result.allocatedToProjects += totalProjAllocatedCost;

      // The remaining department-owned cost not spent on projects goes to non-project department cost
      for (const deptId in deptSegmentCost) {
        const deptOwned = deptSegmentCost[deptId];
        const deptAllocatedToProjects = activeProjs
          .filter((pa) => pa.departmentId === deptId)
          .reduce((sum, pa) => sum + (segmentCost * (pa.allocationPercentage / 100)), 0);

        const leftover = Math.max(0, deptOwned - deptAllocatedToProjects);
        if (leftover > 0) {
          result.nonProjectCostByDepartment[deptId] = (result.nonProjectCostByDepartment[deptId] || 0) + leftover;
        }
      }

    } else {
      // TIMESHEET-BASED COSTING
      // Hourly rate for this segment
      const hourlyRate = monthlyCost / standardMonthlyHours;

      // Filter approved/locked timesheets that belong in this segment
      const activeTimesheets = timesheets.filter((ts) => {
        return ts.date >= seg.startDate && ts.date <= seg.endDate && 
          (ts.approvalStatus === "APPROVED" || ts.approvalStatus === "LOCKED");
      });

      let totalTimesheetCost = 0;
      for (const ts of activeTimesheets) {
        const hours = ts.billableHours + ts.nonBillableHours;
        const tsCost = hours * hourlyRate;
        totalTimesheetCost += tsCost;

        const existing = result.allocatedToProjectsDetails.find(
          (d) => d.projectId === ts.projectId && d.departmentId === ts.departmentId
        );
        if (existing) {
          existing.amount += tsCost;
          existing.hours = (existing.hours || 0) + hours;
        } else {
          result.allocatedToProjectsDetails.push({
            projectId: ts.projectId,
            departmentId: ts.departmentId,
            amount: tsCost,
            hours,
          });
        }
      }

      result.allocatedToProjects += totalTimesheetCost;

      // In Timesheet mode, the remainder of the department-owned segment cost is considered non-project department cost
      for (const deptId in deptSegmentCost) {
        const deptOwned = deptSegmentCost[deptId];
        const deptTimesheetCost = activeTimesheets
          .filter((ts) => ts.departmentId === deptId)
          .reduce((sum, ts) => sum + ((ts.billableHours + ts.nonBillableHours) * hourlyRate), 0);

        const leftover = Math.max(0, deptOwned - deptTimesheetCost);
        if (leftover > 0) {
          result.nonProjectCostByDepartment[deptId] = (result.nonProjectCostByDepartment[deptId] || 0) + leftover;
        }
      }
    }
  }

  // Float point precision safe formatting
  result.totalCompensationCost = parseFloat(result.totalCompensationCost.toFixed(2));
  result.allocatedToProjects = parseFloat(result.allocatedToProjects.toFixed(2));
  result.unallocatedCost = parseFloat(result.unallocatedCost.toFixed(2));
  for (const deptId in result.nonProjectCostByDepartment) {
    result.nonProjectCostByDepartment[deptId] = parseFloat(result.nonProjectCostByDepartment[deptId].toFixed(2));
  }
  result.allocatedToProjectsDetails = result.allocatedToProjectsDetails.map(d => ({
    ...d,
    amount: parseFloat(d.amount.toFixed(2))
  }));

  return result;
}
