/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Plus, Check, X, ShieldAlert, BadgeCheck, AlertCircle } from "lucide-react";
import { Timesheet, Project, Department, Employee } from "../types.ts";

interface TimesheetsViewProps {
  token: string;
  userRole: string;
  userEmail: string;
}

export function TimesheetsView({ token, userRole, userEmail }: TimesheetsViewProps) {
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showLogForm, setShowLogForm] = useState(false);

  const [form, setForm] = useState({
    employeeId: "",
    date: new Date().toISOString().split("T")[0],
    projectId: "",
    departmentId: "",
    taskDescription: "",
    billableHours: 8,
    nonBillableHours: 0,
    notes: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [tsRes, prjRes, deptRes, empRes] = await Promise.all([
        fetch("/api/Timesheet", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Project", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Department", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Employee", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (tsRes.ok && prjRes.ok && deptRes.ok && empRes.ok) {
        setTimesheets(await tsRes.json());
        setProjects(await prjRes.json());
        setDepartments(await deptRes.json());
        setEmployees(await empRes.json());
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleOpenForm = () => {
    // Attempt to auto-detect current logged-in employee matching userEmail
    const curEmp = employees.find((e) => e.email.toLowerCase() === userEmail.toLowerCase());
    setForm({
      employeeId: curEmp ? curEmp._id : (employees[0]?._id || ""),
      date: new Date().toISOString().split("T")[0],
      projectId: projects[0]?._id || "",
      departmentId: departments[0]?._id || "",
      taskDescription: "Completed core visual assets production",
      billableHours: 8,
      nonBillableHours: 0,
      notes: "",
    });
    setShowLogForm(true);
  };

  const handleSaveTimesheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(form.billableHours) + Number(form.nonBillableHours);
    if (total > 24) {
      alert("Error: Total daily logged hours cannot exceed 24 hours.");
      return;
    }

    try {
      const res = await fetch("/api/Timesheet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...form,
          totalHours: total,
          approvalStatus: "SUBMITTED",
        }),
      });

      if (!res.ok) throw new Error("Failed to submit timesheet.");
      setShowLogForm(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleApprove = async (id: string, approve: boolean) => {
    try {
      const res = await fetch(`/api/Timesheet/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          approvalStatus: approve ? "APPROVED" : "REJECTED",
          approvedBy: userEmail,
          approvedAt: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        fetchData();
      }
    } catch {}
  };

  const canApprove = userRole === "SUPER_ADMIN" || userRole === "ADMIN" || userRole === "PROJECT_MANAGER" || userRole === "FINANCE";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-sans text-slate-800">Timesheet Entries</h2>
          <p className="text-xs text-slate-500 font-sans mt-1">Submit productive hours, track project delivery progress, and verify timesheet authorizations.</p>
        </div>
        <button 
          onClick={handleOpenForm}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
        >
          <Plus className="h-4 w-4" /> Log Day Hours
        </button>
      </div>

      {loading ? (
        <div className="text-center py-10 font-mono text-slate-400 text-xs">Loading logs...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-400 font-mono">
                  <th className="py-4 px-4">Date</th>
                  <th className="py-4 px-4">Employee</th>
                  <th className="py-4 px-4">Project</th>
                  <th className="py-4 px-4">Task Description</th>
                  <th className="py-4 px-4 text-center font-mono">Billable Hrs</th>
                  <th className="py-4 px-4 text-center font-mono">Non-Billable Hrs</th>
                  <th className="py-4 px-4">Status</th>
                  {canApprove && <th className="py-4 px-4 text-right">Approval Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                {timesheets.map((ts) => {
                  const emp = employees.find((e) => e._id === ts.employeeId);
                  const prj = projects.find((p) => p._id === ts.projectId);
                  return (
                    <tr key={ts._id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-4 px-4 font-mono">{ts.date}</td>
                      <td className="py-4 px-4 font-semibold text-slate-800">{emp ? emp.fullName : "Unknown Employee"}</td>
                      <td className="py-4 px-4 font-medium text-slate-700">{prj ? prj.projectName : "Unknown Project"}</td>
                      <td className="py-4 px-4 truncate max-w-xs">{ts.taskDescription}</td>
                      <td className="py-4 px-4 text-center font-mono font-semibold text-emerald-600">{ts.billableHours} hrs</td>
                      <td className="py-4 px-4 text-center font-mono text-slate-400">{ts.nonBillableHours} hrs</td>
                      <td className="py-4 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                          ts.approvalStatus === "APPROVED" 
                            ? "bg-emerald-50 text-emerald-600" 
                            : ts.approvalStatus === "REJECTED" 
                            ? "bg-red-50 text-red-600" 
                            : "bg-amber-50 text-amber-600"
                        }`}>
                          {ts.approvalStatus}
                        </span>
                      </td>
                      {canApprove && (
                        <td className="py-4 px-4 text-right space-x-2">
                          {ts.approvalStatus === "SUBMITTED" && (
                            <>
                              <button 
                                onClick={() => handleApprove(ts._id, true)}
                                className="inline-flex p-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded transition"
                              >
                                <Check className="h-3 w-3" />
                              </button>
                              <button 
                                onClick={() => handleApprove(ts._id, false)}
                                className="inline-flex p-1 bg-red-50 text-red-600 hover:bg-red-100 rounded transition"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {timesheets.length === 0 && (
                  <tr>
                    <td colSpan={canApprove ? 8 : 7} className="py-10 text-center font-mono text-slate-400">No timesheet recordslogged.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LOG HOURS FORM */}
      {showLogForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">Log Daily Productive Hours</h3>
            <form onSubmit={handleSaveTimesheet} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-slate-400 mb-1">Employee</label>
                <select 
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                >
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>{e.fullName}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Date</label>
                  <input 
                    type="date" 
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Project</label>
                  <select 
                    value={form.projectId}
                    onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  >
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>{p.projectName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Billable Hours</label>
                  <input 
                    type="number" 
                    min={0}
                    max={24}
                    value={form.billableHours}
                    onChange={(e) => setForm({ ...form, billableHours: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Non-Billable Hours</label>
                  <input 
                    type="number" 
                    min={0}
                    max={24}
                    value={form.nonBillableHours}
                    onChange={(e) => setForm({ ...form, nonBillableHours: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Task Description</label>
                <textarea 
                  value={form.taskDescription}
                  onChange={(e) => setForm({ ...form, taskDescription: e.target.value })}
                  required
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowLogForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Submit Hours
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
