/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Plus, Edit2, History, GitBranch, Trash2, Calendar, AlertTriangle, ShieldCheck } from "lucide-react";
import { Employee, EmployeeCompensation, EmployeeDepartmentAllocation, Department } from "../types.ts";

interface EmployeesViewProps {
  token: string;
  userRole: string;
}

export function EmployeesView({ token, userRole }: EmployeesViewProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  
  // Modals / Tabs
  const [showForm, setShowForm] = useState(false);
  const [showCompModal, setShowCompModal] = useState(false);
  const [showAllocModal, setShowAllocModal] = useState(false);
  
  // List/Search state
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Sub-items
  const [compensations, setCompensations] = useState<EmployeeCompensation[]>([]);
  const [allocations, setAllocations] = useState<EmployeeDepartmentAllocation[]>([]);

  // Form states
  const [empForm, setEmpForm] = useState({
    _id: "",
    employeeCode: "",
    fullName: "",
    email: "",
    phone: "",
    employmentType: "FULL_TIME",
    joiningDate: "",
    exitDate: "",
    monthlyBaseSalary: 0,
    employerPfCost: 0,
    employerEsiCost: 0,
    monthlyBonus: 0,
    monthlyAllowances: 0,
    otherMonthlyEmploymentCost: 0,
    status: "ACTIVE",
    notes: "",
  });

  const [compForm, setCompForm] = useState({
    effectiveFrom: "",
    effectiveTo: "",
    monthlyBaseSalary: 0,
    employerPfCost: 0,
    employerEsiCost: 0,
    monthlyBonus: 0,
    monthlyAllowances: 0,
    otherMonthlyEmploymentCost: 0,
    changeReason: "",
    notes: "",
  });

  const [allocForm, setAllocForm] = useState({
    departmentId: "",
    startDate: "",
    endDate: "",
    allocationPercentage: 100,
    notes: "",
  });

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/Employee", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error("Failed to load employees.");
      const data = await res.json();
      setEmployees(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await fetch("/api/Department", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDepartments(data);
      }
    } catch {}
  };

  const fetchSubRecords = async (empId: string) => {
    try {
      const [compRes, allocRes] = await Promise.all([
        fetch("/api/EmployeeCompensation", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/EmployeeDepartmentAllocation", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (compRes.ok && allocRes.ok) {
        const compData: EmployeeCompensation[] = await compRes.json();
        const allocData: EmployeeDepartmentAllocation[] = await allocRes.json();

        setCompensations(compData.filter((c) => c.employeeId === empId));
        setAllocations(allocData.filter((a) => a.employeeId === empId));
      }
    } catch {}
  };

  useEffect(() => {
    fetchEmployees();
    fetchDepartments();
  }, [token]);

  const handleOpenForm = (emp: Employee | null = null) => {
    if (emp) {
      setEmpForm({
        _id: emp._id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.email,
        phone: emp.phone || "",
        employmentType: emp.employmentType,
        joiningDate: emp.joiningDate,
        exitDate: emp.exitDate || "",
        monthlyBaseSalary: emp.monthlyBaseSalary,
        employerPfCost: emp.employerPfCost,
        employerEsiCost: emp.employerEsiCost,
        monthlyBonus: emp.monthlyBonus,
        monthlyAllowances: emp.monthlyAllowances,
        otherMonthlyEmploymentCost: emp.otherMonthlyEmploymentCost,
        status: emp.status,
        notes: emp.notes || "",
      });
    } else {
      setEmpForm({
        _id: "",
        employeeCode: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
        fullName: "",
        email: "",
        phone: "",
        employmentType: "FULL_TIME",
        joiningDate: new Date().toISOString().split("T")[0],
        exitDate: "",
        monthlyBaseSalary: 0,
        employerPfCost: 0,
        employerEsiCost: 0,
        monthlyBonus: 0,
        monthlyAllowances: 0,
        otherMonthlyEmploymentCost: 0,
        status: "ACTIVE",
        notes: "",
      });
    }
    setShowForm(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isEdit = !!empForm._id;
      const url = isEdit ? `/api/Employee/${empForm._id}` : "/api/Employee";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(empForm),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save employee.");
      }

      setShowForm(false);
      fetchEmployees();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    if (!window.confirm("Are you sure you want to soft delete this employee? All financial records will remain reproducible.")) return;
    try {
      const res = await fetch(`/api/Employee/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchEmployees();
      }
    } catch {}
  };

  const handleOpenComp = (emp: Employee) => {
    setSelectedEmp(emp);
    fetchSubRecords(emp._id);
    setCompForm({
      effectiveFrom: new Date().toISOString().split("T")[0],
      effectiveTo: "",
      monthlyBaseSalary: emp.monthlyBaseSalary,
      employerPfCost: emp.employerPfCost,
      employerEsiCost: emp.employerEsiCost,
      monthlyBonus: emp.monthlyBonus,
      monthlyAllowances: emp.monthlyAllowances,
      otherMonthlyEmploymentCost: emp.otherMonthlyEmploymentCost,
      changeReason: "Market Alignment",
      notes: "",
    });
    setShowCompModal(true);
  };

  const handleSaveComp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;
    try {
      const totalCost = Number(compForm.monthlyBaseSalary) + Number(compForm.employerPfCost) + 
                        Number(compForm.employerEsiCost) + Number(compForm.monthlyBonus) + 
                        Number(compForm.monthlyAllowances) + Number(compForm.otherMonthlyEmploymentCost);

      const res = await fetch("/api/EmployeeCompensation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...compForm,
          employeeId: selectedEmp._id,
          totalMonthlyEmploymentCost: totalCost,
        }),
      });

      if (!res.ok) throw new Error("Failed to add compensation timeline.");
      
      // Update the main Employee total cost
      await fetch(`/api/Employee/${selectedEmp._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          monthlyBaseSalary: compForm.monthlyBaseSalary,
          employerPfCost: compForm.employerPfCost,
          employerEsiCost: compForm.employerEsiCost,
          monthlyBonus: compForm.monthlyBonus,
          monthlyAllowances: compForm.monthlyAllowances,
          otherMonthlyEmploymentCost: compForm.otherMonthlyEmploymentCost,
        })
      });

      fetchSubRecords(selectedEmp._id);
      fetchEmployees();
      alert("Compensation timeline updated successfully.");
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenAlloc = (emp: Employee) => {
    setSelectedEmp(emp);
    fetchSubRecords(emp._id);
    setAllocForm({
      departmentId: departments[0]?._id || "",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      allocationPercentage: 100,
      notes: "",
    });
    setShowAllocModal(true);
  };

  const handleSaveAlloc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;

    // Strict overlapping validation check
    const newPct = Number(allocForm.allocationPercentage);
    const overlapping = allocations.filter((a) => {
      const startOverlap = !allocForm.endDate || a.startDate <= allocForm.endDate;
      const endOverlap = !a.endDate || a.startDate >= allocForm.startDate;
      return startOverlap && endOverlap;
    });

    const totalOverlapPct = overlapping.reduce((sum, a) => sum + a.allocationPercentage, 0) + newPct;
    if (totalOverlapPct > 100) {
      alert(`Cannot save allocation. Employee would be allocated at ${totalOverlapPct}% during overlapping dates. Maximum allowed is 100%.`);
      return;
    }

    try {
      const res = await fetch("/api/EmployeeDepartmentAllocation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...allocForm,
          employeeId: selectedEmp._id,
        }),
      });

      if (!res.ok) throw new Error("Failed to allocate department.");
      fetchSubRecords(selectedEmp._id);
      alert("Department allocation saved successfully.");
    } catch (err: any) {
      alert(err.message);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(val);
  };

  const filteredEmployees = employees.filter((emp) => 
    emp.fullName.toLowerCase().includes(search.toLowerCase()) || 
    emp.employeeCode.toLowerCase().includes(search.toLowerCase())
  );

  const canEdit = userRole === "SUPER_ADMIN" || userRole === "ADMIN";
  const isFinance = userRole === "SUPER_ADMIN" || userRole === "ADMIN" || userRole === "FINANCE";

  return (
    <div className="space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-sans text-slate-800">Employee Directory</h2>
          <p className="text-xs text-slate-500 font-sans mt-1">Manage personnel, trace compensation curves, and verify department allocations.</p>
        </div>
        {canEdit && (
          <button 
            onClick={() => handleOpenForm(null)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
          >
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        )}
      </div>

      {/* FILTER SEARCH BAR */}
      <div className="flex gap-4">
        <input 
          type="text" 
          placeholder="Search employees by name or code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-xs font-sans focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-sm transition-all"
        />
      </div>

      {/* ERROR DISPLAY */}
      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-lg border border-red-200 text-xs font-mono">{error}</div>
      )}

      {/* EMPLOYEES TABLE */}
      {loading ? (
        <div className="text-center py-10 font-mono text-slate-400 text-xs">Loading employee rosters...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                  <th className="py-4 px-4">Code</th>
                  <th className="py-4 px-4">Full Name</th>
                  <th className="py-4 px-4">Type</th>
                  <th className="py-4 px-4">Joining Date</th>
                  {isFinance && <th className="py-4 px-4 text-right">Compensation / Mo</th>}
                  <th className="py-4 px-4">Status</th>
                  <th className="py-4 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                {filteredEmployees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-4 px-4 font-mono font-medium text-slate-900">{emp.employeeCode}</td>
                    <td className="py-4 px-4 font-semibold text-slate-800">{emp.fullName}</td>
                    <td className="py-4 px-4">{emp.employmentType}</td>
                    <td className="py-4 px-4 font-mono">{emp.joiningDate}</td>
                    {isFinance && (
                      <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">
                        {formatCurrency(emp.totalMonthlyEmploymentCost)}
                      </td>
                    )}
                    <td className="py-4 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                        emp.status === "ACTIVE" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                      }`}>
                        {emp.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right space-x-2">
                      <button 
                        onClick={() => handleOpenAlloc(emp)}
                        title="Allocations"
                        className="inline-flex p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                      </button>
                      {isFinance && (
                        <button 
                          onClick={() => handleOpenComp(emp)}
                          title="Compensation History"
                          className="inline-flex p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canEdit && (
                        <>
                          <button 
                            onClick={() => handleOpenForm(emp)}
                            title="Edit"
                            className="inline-flex p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button 
                            onClick={() => handleDeleteEmployee(emp._id)}
                            title="Delete"
                            className="inline-flex p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center font-mono text-slate-400">No personnel registered in selected filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EMPLOYEE ADD/EDIT FORM (SLIDE OVER / DIALOG) */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">
              {empForm._id ? "Edit Employee Record" : "Add New Employee"}
            </h3>
            <form onSubmit={handleSaveEmployee} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Employee Code</label>
                  <input 
                    type="text" 
                    value={empForm.employeeCode}
                    onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    value={empForm.fullName}
                    onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Email Address</label>
                  <input 
                    type="email" 
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Employment Type</label>
                  <select 
                    value={empForm.employmentType}
                    onChange={(e) => setEmpForm({ ...empForm, employmentType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400"
                  >
                    <option value="FULL_TIME">Full-Time Employee</option>
                    <option value="PART_TIME">Part-Time Employee</option>
                    <option value="FREELANCER">Contractor/Freelancer</option>
                    <option value="CONSULTANT">Outside Consultant</option>
                    <option value="INTERN">Intern</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Joining Date (inclusive)</label>
                  <input 
                    type="date" 
                    value={empForm.joiningDate}
                    onChange={(e) => setEmpForm({ ...empForm, joiningDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Exit Date (optional)</label>
                  <input 
                    type="date" 
                    value={empForm.exitDate}
                    onChange={(e) => setEmpForm({ ...empForm, exitDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              {isFinance && (
                <div className="pt-4 border-t border-slate-100">
                  <h4 className="font-semibold text-slate-700 mb-3">Salary & Monthly Cost Structure (₹)</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-slate-400 mb-1">Base Monthly Salary</label>
                      <input 
                        type="number" 
                        value={empForm.monthlyBaseSalary}
                        onChange={(e) => setEmpForm({ ...empForm, monthlyBaseSalary: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Employer PF Contribution</label>
                      <input 
                        type="number" 
                        value={empForm.employerPfCost}
                        onChange={(e) => setEmpForm({ ...empForm, employerPfCost: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Employer ESI Contribution</label>
                      <input 
                        type="number" 
                        value={empForm.employerEsiCost}
                        onChange={(e) => setEmpForm({ ...empForm, employerEsiCost: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Monthly Target Bonus</label>
                      <input 
                        type="number" 
                        value={empForm.monthlyBonus}
                        onChange={(e) => setEmpForm({ ...empForm, monthlyBonus: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Allowances</label>
                      <input 
                        type="number" 
                        value={empForm.monthlyAllowances}
                        onChange={(e) => setEmpForm({ ...empForm, monthlyAllowances: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Other Employment Cost</label>
                      <input 
                        type="number" 
                        value={empForm.otherMonthlyEmploymentCost}
                        onChange={(e) => setEmpForm({ ...empForm, otherMonthlyEmploymentCost: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMPENSATION HISTORY MODAL */}
      {showCompModal && selectedEmp && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800 flex items-center gap-2">
              <History className="h-5 w-5" /> Wage Revisions: {selectedEmp.fullName}
            </h3>

            {/* Compensation timeline chart/list */}
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {compensations.map((c) => (
                <div key={c._id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-start text-xs">
                  <div>
                    <p className="font-semibold text-slate-700">{c.changeReason || "Salary Revision"}</p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">Effective: {c.effectiveFrom} to {c.effectiveTo || "Present"}</p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-bold text-slate-800">{formatCurrency(c.totalMonthlyEmploymentCost)}</p>
                    <p className="text-[10px] text-slate-400">Base: {formatCurrency(c.monthlyBaseSalary)}</p>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSaveComp} className="space-y-4 pt-4 border-t border-slate-100 text-xs font-sans">
              <h4 className="font-bold text-slate-700">Log Salary Revision</h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Effective From</label>
                  <input 
                    type="date" 
                    value={compForm.effectiveFrom}
                    onChange={(e) => setCompForm({ ...compForm, effectiveFrom: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Effective To</label>
                  <input 
                    type="date" 
                    value={compForm.effectiveTo}
                    onChange={(e) => setCompForm({ ...compForm, effectiveTo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Revision Reason</label>
                  <input 
                    type="text" 
                    value={compForm.changeReason}
                    onChange={(e) => setCompForm({ ...compForm, changeReason: e.target.value })}
                    required
                    placeholder="Market adjustment, Promotion..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">New Base Salary</label>
                  <input 
                    type="number" 
                    value={compForm.monthlyBaseSalary}
                    onChange={(e) => setCompForm({ ...compForm, monthlyBaseSalary: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Allowances</label>
                  <input 
                    type="number" 
                    value={compForm.monthlyAllowances}
                    onChange={(e) => setCompForm({ ...compForm, monthlyAllowances: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Other costs</label>
                  <input 
                    type="number" 
                    value={compForm.otherMonthlyEmploymentCost}
                    onChange={(e) => setCompForm({ ...compForm, otherMonthlyEmploymentCost: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowCompModal(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Close
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Log Revision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEPARTMENT ALLOCATIONS MODAL */}
      {showAllocModal && selectedEmp && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800 flex items-center gap-2">
              <GitBranch className="h-5 w-5" /> Cost-Center Allocations: {selectedEmp.fullName}
            </h3>

            {/* Existing Timeline Allocations */}
            <div className="space-y-3">
              <h4 className="font-semibold text-slate-700 text-xs">Active Department Ownership Timeline</h4>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {allocations.map((a) => {
                  const dept = departments.find((d) => d._id === a.departmentId);
                  const deptName = dept ? dept.departmentName : "Unknown Department";
                  return (
                    <div key={a._id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: dept?.colorLabel || "#94A3B8" }}></div>
                        <div>
                          <p className="font-semibold text-slate-700">{deptName}</p>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">Timeline: {a.startDate} to {a.endDate || "Present"}</p>
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold text-slate-800">
                        {a.allocationPercentage}% Ownership
                      </div>
                    </div>
                  );
                })}
                {allocations.length === 0 && (
                  <p className="text-xs font-mono text-amber-500 text-center py-4 bg-amber-50 rounded-xl border border-amber-200">
                    Warning: This employee has no department ownership and is currently unallocated (100% Leakage cost).
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveAlloc} className="space-y-4 pt-4 border-t border-slate-100 text-xs font-sans">
              <h4 className="font-bold text-slate-700">Allocate to Department</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Target Department</label>
                  <select 
                    value={allocForm.departmentId}
                    onChange={(e) => setAllocForm({ ...allocForm, departmentId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>{d.departmentName} ({d.departmentCode})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Allocation Percentage (%)</label>
                  <input 
                    type="number" 
                    min={1}
                    max={100}
                    value={allocForm.allocationPercentage}
                    onChange={(e) => setAllocForm({ ...allocForm, allocationPercentage: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Start Date (inclusive)</label>
                  <input 
                    type="date" 
                    value={allocForm.startDate}
                    onChange={(e) => setAllocForm({ ...allocForm, startDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">End Date (inclusive)</label>
                  <input 
                    type="date" 
                    value={allocForm.endDate}
                    onChange={(e) => setAllocForm({ ...allocForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowAllocModal(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Close
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Save Allocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
