/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Plus, Edit2, Wallet, Users, Target, Trash2, ShieldAlert, BadgeCheck } from "lucide-react";
import { Project, Client, Employee, Department, ProjectBudget, EmployeeProjectAllocation, ProjectDepartmentAllocation } from "../types.ts";

interface ProjectsViewProps {
  token: string;
  userRole: string;
}

export function ProjectsView({ token, userRole }: ProjectsViewProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [selectedPrj, setSelectedPrj] = useState<Project | null>(null);

  // Modals / forms
  const [showForm, setShowForm] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showAllocModal, setShowAllocModal] = useState(false);

  // Form states
  const [prjForm, setPrjForm] = useState({
    _id: "",
    projectCode: "",
    projectName: "",
    clientId: "",
    projectManagerId: "",
    startDate: "",
    endDate: "",
    status: "IN_PROGRESS",
    billingType: "FIXED_FEE",
    contractValueBeforeTax: 0,
    gstRate: 18,
    approvedBudget: 0,
    contingencyPercentage: 15,
    completionPercentage: 0,
    description: "",
  });

  const [budgetLines, setBudgetLines] = useState<any[]>([]);
  const [newBudgetLine, setNewBudgetLine] = useState({
    departmentId: "",
    expenseCategoryId: "",
    employeeId: "",
    description: "",
    quantity: 1,
    unitCost: 0,
    contingencyEligible: true,
  });

  const [allocations, setAllocations] = useState<EmployeeProjectAllocation[]>([]);
  const [newAlloc, setNewAlloc] = useState({
    employeeId: "",
    departmentId: "",
    startDate: "",
    endDate: "",
    allocationPercentage: 50,
    plannedHours: 80,
    billableStatus: "BILLABLE",
    hourlyBillingRate: 0,
    notes: "",
  });

  const [deptAllocations, setDeptAllocations] = useState<ProjectDepartmentAllocation[]>([]);
  const [newDeptAlloc, setNewDeptAlloc] = useState({
    departmentId: "",
    revenueAllocationPercentage: 100,
    budgetAllocationPercentage: 100,
    startDate: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [prjRes, cliRes, empRes, deptRes] = await Promise.all([
        fetch("/api/Project", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Client", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Employee", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Department", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (prjRes.ok && cliRes.ok && empRes.ok && deptRes.ok) {
        setProjects(await prjRes.json());
        setClients(await cliRes.json());
        setEmployees(await empRes.json());
        setDepartments(await deptRes.json());
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjectSubRecords = async (prjId: string) => {
    try {
      const [allocRes, deptAllocRes] = await Promise.all([
        fetch("/api/EmployeeProjectAllocation", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/ProjectDepartmentAllocation", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (allocRes.ok && deptAllocRes.ok) {
        const allAlloc: EmployeeProjectAllocation[] = await allocRes.json();
        const allDeptAlloc: ProjectDepartmentAllocation[] = await deptAllocRes.json();

        setAllocations(allAlloc.filter((a) => a.projectId === prjId));
        setDeptAllocations(allDeptAlloc.filter((da) => da.projectId === prjId));
      }
    } catch {}
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleOpenForm = (prj: Project | null = null) => {
    if (prj) {
      setPrjForm({
        _id: prj._id,
        projectCode: prj.projectCode,
        projectName: prj.projectName,
        clientId: prj.clientId,
        projectManagerId: prj.projectManagerId || "",
        startDate: prj.startDate,
        endDate: prj.endDate || "",
        status: prj.status,
        billingType: prj.billingType,
        contractValueBeforeTax: prj.contractValueBeforeTax,
        gstRate: prj.gstRate,
        approvedBudget: prj.approvedBudget,
        contingencyPercentage: prj.contingencyPercentage,
        completionPercentage: prj.completionPercentage,
        description: prj.description || "",
      });
    } else {
      setPrjForm({
        _id: "",
        projectCode: `PRJ-${Math.floor(1000 + Math.random() * 9000)}`,
        projectName: "",
        clientId: clients[0]?._id || "",
        projectManagerId: "",
        startDate: new Date().toISOString().split("T")[0],
        endDate: "",
        status: "IN_PROGRESS",
        billingType: "FIXED_FEE",
        contractValueBeforeTax: 0,
        gstRate: 18,
        approvedBudget: 0,
        contingencyPercentage: 15,
        completionPercentage: 0,
        description: "",
      });
    }
    setShowForm(true);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isEdit = !!prjForm._id;
      const url = isEdit ? `/api/Project/${prjForm._id}` : "/api/Project";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(prjForm),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save project.");
      }

      setShowForm(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenAlloc = (prj: Project) => {
    setSelectedPrj(prj);
    fetchProjectSubRecords(prj._id);
    setNewAlloc({
      employeeId: employees[0]?._id || "",
      departmentId: departments[0]?._id || "",
      startDate: prj.startDate,
      endDate: prj.endDate || "",
      allocationPercentage: 50,
      plannedHours: 80,
      billableStatus: "BILLABLE",
      hourlyBillingRate: 0,
      notes: "",
    });
    setNewDeptAlloc({
      departmentId: departments[0]?._id || "",
      revenueAllocationPercentage: 100,
      budgetAllocationPercentage: 100,
      startDate: prj.startDate,
    });
    setShowAllocModal(true);
  };

  const handleSaveEmployeeAlloc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrj) return;

    // Strict overlapping validation (Max 100% project allocation across overlapping dates)
    const newPct = Number(newAlloc.allocationPercentage);
    try {
      // Fetch all project allocations for this employee to check totals
      const resAll = await fetch("/api/EmployeeProjectAllocation", { headers: { Authorization: `Bearer ${token}` } });
      const allPA: EmployeeProjectAllocation[] = await resAll.json();
      
      const empAllocs = allPA.filter((pa) => pa.employeeId === newAlloc.employeeId);
      const overlapping = empAllocs.filter((a) => {
        const startOverlap = !newAlloc.endDate || a.startDate <= newAlloc.endDate;
        const endOverlap = !a.endDate || a.startDate >= newAlloc.startDate;
        return startOverlap && endOverlap;
      });

      const totalOverlapPct = overlapping.reduce((sum, a) => sum + a.allocationPercentage, 0) + newPct;
      if (totalOverlapPct > 100) {
        const emp = employees.find((em) => em._id === newAlloc.employeeId);
        alert(`Cannot save allocation. ${emp ? emp.fullName : "Employee"} would be allocated at ${totalOverlapPct}% across overlapping projects. Maximum capacity is 100%.`);
        return;
      }

      const saveRes = await fetch("/api/EmployeeProjectAllocation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...newAlloc,
          projectId: selectedPrj._id,
        }),
      });

      if (!saveRes.ok) throw new Error("Failed to allocate resource.");
      fetchProjectSubRecords(selectedPrj._id);
      alert("Resource allocated to project successfully.");
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSaveDeptAlloc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrj) return;

    // Check sum constraints
    const currentSumRev = deptAllocations.reduce((sum, da) => sum + da.revenueAllocationPercentage, 0) + Number(newDeptAlloc.revenueAllocationPercentage);
    if (currentSumRev > 100) {
      alert(`Revenue allocation sum cannot exceed 100%. Current draft sum is ${currentSumRev}%.`);
      return;
    }

    try {
      const res = await fetch("/api/ProjectDepartmentAllocation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...newDeptAlloc,
          projectId: selectedPrj._id,
          isDraft: false,
        }),
      });

      if (!res.ok) throw new Error("Failed to allocate department.");
      fetchProjectSubRecords(selectedPrj._id);
      alert("Project department allocation saved.");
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

  const filteredProjects = projects.filter((prj) => 
    prj.projectName.toLowerCase().includes(search.toLowerCase()) || 
    prj.projectCode.toLowerCase().includes(search.toLowerCase())
  );

  const canEdit = userRole === "SUPER_ADMIN" || userRole === "ADMIN" || userRole === "PROJECT_MANAGER";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-sans text-slate-800">Project Master</h2>
          <p className="text-xs text-slate-500 font-sans mt-1">Configure project billing types, track delivery schedules, and manage resource capacities.</p>
        </div>
        {canEdit && (
          <button 
            onClick={() => handleOpenForm(null)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
          >
            <Plus className="h-4 w-4" /> Add Project
          </button>
        )}
      </div>

      <div className="flex gap-4">
        <input 
          type="text" 
          placeholder="Search projects by name or code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-xs font-sans focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-sm transition-all"
        />
      </div>

      {loading ? (
        <div className="text-center py-10 font-mono text-slate-400 text-xs">Loading projects portfolio...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-400 font-mono">
                  <th className="py-4 px-4">Code</th>
                  <th className="py-4 px-4">Project Name</th>
                  <th className="py-4 px-4">Client</th>
                  <th className="py-4 px-4">Billing Type</th>
                  <th className="py-4 px-4 text-right font-mono">Contract Value (Tax Excl)</th>
                  <th className="py-4 px-4">Timeline</th>
                  <th className="py-4 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                {filteredProjects.map((prj) => {
                  const client = clients.find((c) => c._id === prj.clientId);
                  return (
                    <tr key={prj._id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-4 px-4 font-mono font-medium text-slate-900">{prj.projectCode}</td>
                      <td className="py-4 px-4 font-semibold text-slate-800">{prj.projectName}</td>
                      <td className="py-4 px-4 font-medium text-slate-600">{client ? client.clientName : "Unknown Client"}</td>
                      <td className="py-4 px-4 font-mono text-[10px] uppercase bg-slate-50 px-2 py-0.5 rounded border border-slate-100 w-max">{prj.billingType}</td>
                      <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{formatCurrency(prj.contractValueBeforeTax)}</td>
                      <td className="py-4 px-4 font-mono text-slate-400">{prj.startDate} to {prj.endDate || "Ongoing"}</td>
                      <td className="py-4 px-4 text-right space-x-2">
                        <button 
                          onClick={() => handleOpenAlloc(prj)}
                          title="Resources & Dept Allocations"
                          className="inline-flex p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                        >
                          <Users className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <button 
                            onClick={() => handleOpenForm(prj)}
                            title="Edit"
                            className="inline-flex p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredProjects.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center font-mono text-slate-400">No projects found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PROJECT ADD/EDIT FORM */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">
              {prjForm._id ? "Edit Project Master" : "Initialize New Project"}
            </h3>
            <form onSubmit={handleSaveProject} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Project Code</label>
                  <input 
                    type="text" 
                    value={prjForm.projectCode}
                    onChange={(e) => setPrjForm({ ...prjForm, projectCode: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Project Name</label>
                  <input 
                    type="text" 
                    value={prjForm.projectName}
                    onChange={(e) => setPrjForm({ ...prjForm, projectName: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Associated Client</label>
                  <select 
                    value={prjForm.clientId}
                    onChange={(e) => setPrjForm({ ...prjForm, clientId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  >
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>{c.clientName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Billing Type</label>
                  <select 
                    value={prjForm.billingType}
                    onChange={(e) => setPrjForm({ ...prjForm, billingType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    <option value="FIXED_FEE">Fixed Fee Project</option>
                    <option value="RETAINER">Retainer Project</option>
                    <option value="TIME_AND_MATERIAL">Time & Materials</option>
                    <option value="INTERNAL">Internal R&D</option>
                    <option value="NON_BILLABLE">Non-Billable Work</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Start Date (inclusive)</label>
                  <input 
                    type="date" 
                    value={prjForm.startDate}
                    onChange={(e) => setPrjForm({ ...prjForm, startDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">End Date (inclusive)</label>
                  <input 
                    type="date" 
                    value={prjForm.endDate}
                    onChange={(e) => setPrjForm({ ...prjForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Contract Value (₹ Before Tax)</label>
                  <input 
                    type="number" 
                    value={prjForm.contractValueBeforeTax}
                    onChange={(e) => setPrjForm({ ...prjForm, contractValueBeforeTax: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">GST Output Rate (%)</label>
                  <input 
                    type="number" 
                    value={prjForm.gstRate}
                    onChange={(e) => setPrjForm({ ...prjForm, gstRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Approved Project Budget (₹)</label>
                  <input 
                    type="number" 
                    value={prjForm.approvedBudget}
                    onChange={(e) => setPrjForm({ ...prjForm, approvedBudget: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Completion Percentage (%)</label>
                  <input 
                    type="number" 
                    min={0}
                    max={100}
                    value={prjForm.completionPercentage}
                    onChange={(e) => setPrjForm({ ...prjForm, completionPercentage: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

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

      {/* ALLOCATIONS MODAL (RESOURCES & DEPT REVENUE MATRIX) */}
      {showAllocModal && selectedPrj && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800 flex items-center gap-2">
              <Users className="h-5 w-5" /> Resource allocations and Revenues: {selectedPrj.projectName}
            </h3>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-xs font-sans">
              {/* Left Column: Department Revenue split */}
              <div className="space-y-4">
                <h4 className="font-bold text-slate-700 border-b pb-2">Department Revenue & Cost Allocations</h4>
                <div className="space-y-2">
                  {deptAllocations.map((da) => {
                    const dept = departments.find((d) => d._id === da.departmentId);
                    return (
                      <div key={da._id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex justify-between items-center">
                        <span className="font-semibold">{dept ? dept.departmentName : "Unknown"}</span>
                        <span className="font-mono bg-slate-900 text-white px-2.5 py-0.5 rounded text-[10px]">
                          {da.revenueAllocationPercentage}% Rev Split
                        </span>
                      </div>
                    );
                  })}
                  {deptAllocations.length === 0 && (
                    <p className="p-3 text-amber-500 bg-amber-50 rounded-xl border border-amber-100 font-mono text-[10px]">
                      No department allocations finalized. 100% of P&L will reside in Unallocated Revenue buckets.
                    </p>
                  )}
                </div>

                <form onSubmit={handleSaveDeptAlloc} className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                  <h5 className="font-bold text-slate-800">Add Department Rev Split</h5>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Department</label>
                      <select 
                        value={newDeptAlloc.departmentId}
                        onChange={(e) => setNewDeptAlloc({ ...newDeptAlloc, departmentId: e.target.value })}
                        required
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      >
                        {departments.map((d) => (
                          <option key={d._id} value={d._id}>{d.departmentName}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Revenue Percentage (%)</label>
                      <input 
                        type="number" 
                        min={1}
                        max={100}
                        value={newDeptAlloc.revenueAllocationPercentage}
                        onChange={(e) => setNewDeptAlloc({ ...newDeptAlloc, revenueAllocationPercentage: Number(e.target.value) })}
                        required
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <button type="submit" className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition">
                    Save Rev split
                  </button>
                </form>
              </div>

              {/* Right Column: Employee Resource mappings */}
              <div className="space-y-4">
                <h4 className="font-bold text-slate-700 border-b pb-2">Allocated Personnel</h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {allocations.map((a) => {
                    const emp = employees.find((e) => e._id === a.employeeId);
                    return (
                      <div key={a._id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex justify-between items-center font-sans">
                        <div>
                          <p className="font-semibold text-slate-700">{emp ? emp.fullName : "Unknown"}</p>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">Timeline: {a.startDate} to {a.endDate || "Present"}</p>
                        </div>
                        <span className="font-mono bg-indigo-50 text-indigo-700 border border-indigo-100 px-2.5 py-0.5 rounded text-[10px]">
                          {a.allocationPercentage}% Capacity
                        </span>
                      </div>
                    );
                  })}
                  {allocations.length === 0 && (
                    <p className="p-3 text-amber-500 bg-amber-50 rounded-xl border border-amber-100 font-mono text-[10px]">
                      No direct personnel allocated to this project. Salary costs are unlinked from this deliverable.
                    </p>
                  )}
                </div>

                <form onSubmit={handleSaveEmployeeAlloc} className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                  <h5 className="font-bold text-slate-800">Map Employee Resource</h5>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Employee</label>
                      <select 
                        value={newAlloc.employeeId}
                        onChange={(e) => setNewAlloc({ ...newAlloc, employeeId: e.target.value })}
                        required
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      >
                        {employees.map((e) => (
                          <option key={e._id} value={e._id}>{e.fullName}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Capacity percentage (%)</label>
                      <input 
                        type="number" 
                        min={1}
                        max={100}
                        value={newAlloc.allocationPercentage}
                        onChange={(e) => setNewAlloc({ ...newAlloc, allocationPercentage: Number(e.target.value) })}
                        required
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-mono">Start Date</label>
                      <input 
                        type="date" 
                        value={newAlloc.startDate}
                        onChange={(e) => setNewAlloc({ ...newAlloc, startDate: e.target.value })}
                        required
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-mono">End Date</label>
                      <input 
                        type="date" 
                        value={newAlloc.endDate}
                        onChange={(e) => setNewAlloc({ ...newAlloc, endDate: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <button type="submit" className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition">
                    Map Resource
                  </button>
                </form>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button 
                type="button" 
                onClick={() => setShowAllocModal(false)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-semibold"
              >
                Close Allocations
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
