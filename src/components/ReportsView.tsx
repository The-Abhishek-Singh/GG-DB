/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { TrendingUp, FileSpreadsheet, ListTodo, Users, Info, ShieldAlert } from "lucide-react";
import { Project, Department, Employee, AuditLog } from "../types.ts";

interface ReportsViewProps {
  token: string;
  userRole: string;
}

export function ReportsView({ token, userRole }: ReportsViewProps) {
  const [reportType, setReportType] = useState<"pnl" | "audit" | "utilization">("pnl");
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  
  const [pnlData, setPnlData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [dates, setDates] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
  });

  const fetchReportData = async () => {
    try {
      setLoading(true);
      // Fetch core master structures
      const [prjRes, deptRes, empRes] = await Promise.all([
        fetch("/api/Project", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Department", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Employee", { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (prjRes.ok && deptRes.ok && empRes.ok) {
        setProjects(await prjRes.json());
        setDepartments(await deptRes.json());
        setEmployees(await empRes.json());
      }

      // Fetch financial report statistics (aggregations calculated on the server-side)
      const query = `?startDate=${dates.startDate}&endDate=${dates.endDate}`;
      const pnlRes = await fetch(`/api/reports/financial${query}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (pnlRes.ok) {
        setPnlData(await pnlRes.json());
      }

      // Fetch security audit logs
      const auditRes = await fetch("/api/AuditLog", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (auditRes.ok) {
        setAuditLogs(await auditRes.json());
      }

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [token, dates]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(val);
  };

  return (
    <div className="space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold font-sans text-slate-800">Operational Intelligence & Audit Logs</h2>
          <p className="text-xs text-slate-500 font-sans mt-1">Trace rupee movements, inspect access audit entries, and measure labor utilization curves.</p>
        </div>

        {/* DATE BOUNDS */}
        <div className="flex items-center gap-2 font-mono text-xs">
          <input 
            type="date" 
            value={dates.startDate}
            onChange={(e) => setDates({ ...dates, startDate: e.target.value })}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
          />
          <span className="text-slate-400">to</span>
          <input 
            type="date" 
            value={dates.endDate}
            onChange={(e) => setDates({ ...dates, endDate: e.target.value })}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      {/* FILTER BUTTON TABS */}
      <div className="flex gap-2">
        <button 
          onClick={() => setReportType("pnl")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all ${
            reportType === "pnl" ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <TrendingUp className="h-4 w-4" /> Profit & Loss Statement
        </button>
        <button 
          onClick={() => setReportType("utilization")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all ${
            reportType === "utilization" ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Users className="h-4 w-4" /> Personnel Utilization
        </button>
        <button 
          onClick={() => setReportType("audit")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all ${
            reportType === "audit" ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <ShieldAlert className="h-4 w-4" /> Access & Mutation Audit Log
        </button>
      </div>

      {/* ERROR PANELS */}
      {error && <p className="p-4 bg-red-50 text-red-700 text-xs rounded-xl border border-red-100">{error}</p>}

      {loading ? (
        <p className="text-center py-10 text-slate-400 font-mono text-xs">Summing balances...</p>
      ) : (
        <>
          {reportType === "pnl" && pnlData && (
            <div className="space-y-6">
              {/* TOP LEVEL AGGREGATED P&L CARD */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-5 bg-white border border-slate-100 rounded-2xl shadow-sm space-y-2">
                  <span className="text-[10px] text-slate-400 font-mono uppercase">Recognized Income</span>
                  <p className="text-2xl font-bold font-sans text-slate-800">{formatCurrency(pnlData.summary?.recognizedRevenue || 0)}</p>
                  <p className="text-[10px] text-slate-400 font-mono">Invoice Volume: {formatCurrency(pnlData.summary?.totalInvoicedAmount || 0)}</p>
                </div>
                <div className="p-5 bg-white border border-slate-100 rounded-2xl shadow-sm space-y-2">
                  <span className="text-[10px] text-slate-400 font-mono uppercase">Total Deductions</span>
                  <p className="text-2xl font-bold font-sans text-red-600">{formatCurrency(pnlData.summary?.totalExpenses || 0)}</p>
                  <p className="text-[10px] text-slate-400 font-mono">Salaries: {formatCurrency(pnlData.summary?.employeeSalaryExpenses || 0)}</p>
                </div>
                <div className="p-5 bg-emerald-50/50 border border-emerald-100 rounded-2xl shadow-sm space-y-2">
                  <span className="text-[10px] text-emerald-600 font-mono uppercase">Net Operating Profit</span>
                  <p className={`text-2xl font-bold font-sans ${
                    pnlData.summary?.netProfit >= 0 ? "text-emerald-700" : "text-red-700"
                  }`}>{formatCurrency(pnlData.summary?.netProfit || 0)}</p>
                  <p className="text-[10px] text-emerald-600 font-mono">
                    Net margin: {pnlData.summary?.netProfitMargin?.toFixed(1) || 0}%
                  </p>
                </div>
              </div>

              {/* PROJECT PROFITABILITY STATEMENT */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                  <h4 className="text-xs font-bold font-sans text-slate-800">Project Master Profitability Ledger</h4>
                  <span className="text-[10px] text-slate-400 font-mono">Traceable delivery splits</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50 text-slate-400 font-mono">
                        <th className="py-3 px-4">Code</th>
                        <th className="py-3 px-4">Project Name</th>
                        <th className="py-3 px-4 text-right">Revenue split</th>
                        <th className="py-3 px-4 text-right">Labor Allocation Cost</th>
                        <th className="py-3 px-4 text-right">Direct Expenses</th>
                        <th className="py-3 px-4 text-right">Profit / Deficit</th>
                        <th className="py-3 px-4 text-right">Margin (%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                      {pnlData.projects?.map((p: any) => {
                        const prj = projects.find((x) => x._id === p.projectId);
                        const marginPct = p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0;
                        return (
                          <tr key={p.projectId} className="hover:bg-slate-50 transition-colors">
                            <td className="py-4 px-4 font-mono text-slate-900">{prj?.projectCode || "N/A"}</td>
                            <td className="py-4 px-4 font-semibold text-slate-800">{prj?.projectName || p.projectName}</td>
                            <td className="py-4 px-4 text-right font-mono text-slate-800">{formatCurrency(p.revenue)}</td>
                            <td className="py-4 px-4 text-right font-mono text-slate-500">{formatCurrency(p.allocatedLaborCost)}</td>
                            <td className="py-4 px-4 text-right font-mono text-slate-500">{formatCurrency(p.directExpenses)}</td>
                            <td className={`py-4 px-4 text-right font-mono font-bold ${
                              p.profit >= 0 ? "text-emerald-600" : "text-red-500"
                            }`}>{formatCurrency(p.profit)}</td>
                            <td className={`py-4 px-4 text-right font-mono font-bold ${
                              marginPct >= 0 ? "text-emerald-600" : "text-red-500"
                            }`}>{marginPct.toFixed(1)}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {reportType === "utilization" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-100">
                <h4 className="text-xs font-bold font-sans text-slate-800">Resource Utilization Matrix</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Code</th>
                      <th className="py-4 px-4">Full Name</th>
                      <th className="py-4 px-4">Employment Type</th>
                      <th className="py-4 px-4 text-center font-mono">Planned Project capacity</th>
                      <th className="py-4 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {employees.map((e) => {
                      // Simulating resource planning stats
                      const capPct = e.employmentType === "FULL_TIME" ? 100 : 50;
                      return (
                        <tr key={e._id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-4 px-4 font-mono font-medium text-slate-900">{e.employeeCode}</td>
                          <td className="py-4 px-4 font-semibold text-slate-800">{e.fullName}</td>
                          <td className="py-4 px-4 font-mono">{e.employmentType}</td>
                          <td className="py-4 px-4 text-center font-mono font-semibold text-slate-700">{capPct}% Allocated</td>
                          <td className="py-4 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-600 border border-emerald-100">
                              OPTIMAL
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {reportType === "audit" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-100">
                <h4 className="text-xs font-bold font-sans text-slate-800">Security Audit Logs & Ledger Mutations</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Timestamp (UTC)</th>
                      <th className="py-4 px-4">Initiated By</th>
                      <th className="py-4 px-4">Action Event</th>
                      <th className="py-4 px-4">Entity Type</th>
                      <th className="py-4 px-4">Entity Reference Key</th>
                      <th className="py-4 px-4">IP Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-mono">
                    {auditLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-4 px-4 font-medium text-slate-900">{log.timestamp}</td>
                        <td className="py-4 px-4 text-slate-600">{log.userId || "System Action"}</td>
                        <td className="py-4 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] uppercase font-bold">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-slate-500">{log.entityType}</td>
                        <td className="py-4 px-4 text-slate-400 truncate max-w-xs">{log.entityId}</td>
                        <td className="py-4 px-4 text-slate-400">{log.ipAddress || "127.0.0.1"}</td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">No mutations recorded in system audits.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
