/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from "recharts";
import { 
  DollarSign, TrendingUp, AlertTriangle, CheckCircle2, ShieldAlert, Users, 
  Briefcase, ArrowUpRight, ArrowDownRight, Clock
} from "lucide-react";

interface DashboardViewProps {
  startDate: string;
  endDate: string;
  costingMethod: string;
  onNavigate: (view: string) => void;
  token: string;
}

export function DashboardView({ startDate, endDate, costingMethod, onNavigate, token }: DashboardViewProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/reports/dashboard?startDate=${startDate}&endDate=${endDate}&costingMethod=${costingMethod}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch dashboard reports.");
      const json = await res.json();
      setData(json);
      setError("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchDashboardData();
  }, [startDate, endDate, costingMethod, token]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(val);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-slate-900"></div>
        <p className="text-sm text-slate-500 font-mono">Calculating exact date-segment allocations...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 rounded-xl border border-red-200 text-red-700 flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <p className="font-medium font-sans">Failed to load system reports</p>
          <p className="text-xs font-mono mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const { company, projects, departments, clients } = data || {};

  // Financial Chart preparations
  const monthlyTimelineData = [
    { name: "Prior Period", Revenue: 0, Cost: 0, Profit: 0 },
    { name: "Current Segment", Revenue: company?.recognizedRevenue || 0, Cost: (company?.directEmployeeCost || 0) + (company?.directNonEmployeeCost || 0) + (company?.departmentOperatingExpenses || 0), Profit: company?.operatingProfit || 0 }
  ];

  const deptChartData = departments?.map((d: any) => ({
    name: d.department.departmentName,
    value: d.totalCost,
    profit: d.operatingProfit,
  })) || [];

  const prjChartData = projects?.map((p: any) => ({
    name: p.project.projectName,
    Revenue: p.recognizedRevenue,
    Cost: p.actualCost,
    Profit: p.operatingProfit,
  })) || [];

  const COLORS = ["#EC4899", "#8B5CF6", "#3B82F6", "#10B981", "#F59E0B", "#6B7280", "#EF4444", "#14B8A6"];

  return (
    <div className="space-y-8">
      {/* 1. KEY KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* KPI 1 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 font-sans tracking-wider uppercase">Recognized Revenue</p>
              <h3 className="text-2xl font-bold font-sans text-slate-800 mt-2">{formatCurrency(company?.recognizedRevenue || 0)}</h3>
            </div>
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Invoiced: {formatCurrency(company?.amountInvoiced || 0)}</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 font-sans tracking-wider uppercase">Total Cost</p>
              <h3 className="text-2xl font-bold font-sans text-slate-800 mt-2">
                {formatCurrency((company?.directEmployeeCost || 0) + (company?.directNonEmployeeCost || 0) + (company?.departmentOperatingExpenses || 0))}
              </h3>
            </div>
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Employee Base: {formatCurrency(company?.directEmployeeCost || 0)}</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className={`p-6 rounded-2xl border shadow-sm flex flex-col justify-between ${
          (company?.operatingProfit || 0) >= 0 ? "bg-white border-slate-200" : "bg-red-50/50 border-red-200"
        }`}>
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 font-sans tracking-wider uppercase">Operating Profit</p>
              <h3 className={`text-2xl font-bold font-sans mt-2 ${
                (company?.operatingProfit || 0) >= 0 ? "text-emerald-600" : "text-red-600"
              }`}>{formatCurrency(company?.operatingProfit || 0)}</h3>
            </div>
            <div className={`p-3 rounded-lg ${
              (company?.operatingProfit || 0) >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-red-100 text-red-600"
            }`}>
              {(company?.operatingProfit || 0) >= 0 ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Margin: {company?.recognizedRevenue > 0 ? ((company?.operatingProfit / company?.recognizedRevenue) * 100).toFixed(1) : 0}%</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 font-sans tracking-wider uppercase">Accounts Receivable</p>
              <h3 className="text-2xl font-bold font-sans text-slate-800 mt-2">{formatCurrency(company?.accountsReceivable || 0)}</h3>
            </div>
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-red-500 font-mono">
            <span>Overdue: {formatCurrency(company?.overdueReceivables || 0)}</span>
          </div>
        </div>
      </div>

      {/* 2. UNALLOCATED LEAKAGE WARNER */}
      {((company?.unallocatedCost || 0) > 0) && (
        <div className="bg-amber-50 p-5 rounded-2xl border border-amber-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0" />
            <div>
              <h4 className="font-semibold text-amber-900 font-sans">Traceability Warning: Unallocated Expenses Found</h4>
              <p className="text-xs text-amber-700 font-mono mt-0.5">
                There are {formatCurrency(company.unallocatedCost)} in overheads or direct transactions missing valid project/department allocation rules.
              </p>
            </div>
          </div>
          <button 
            onClick={() => onNavigate("Reconciliation")}
            className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-medium font-sans shrink-0 transition"
          >
            Trace Exceptions
          </button>
        </div>
      )}

      {/* 3. CHARTS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Project Profitability */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm lg:col-span-2">
          <h4 className="text-sm font-semibold text-slate-800 font-sans mb-6">Project Direct P&L Performance</h4>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={prjChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} />
                <Tooltip formatter={(value) => formatCurrency(value as number)} />
                <Legend iconSize={10} iconType="circle" />
                <Bar dataKey="Revenue" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Cost" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Profit" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department Cost Distribution */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h4 className="text-sm font-semibold text-slate-800 font-sans mb-6">Department Resource Costs</h4>
          <div className="h-80 flex flex-col justify-between">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {deptChartData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-500 overflow-y-auto max-h-20">
              {deptChartData.map((d: any, i: number) => (
                <div key={d.name} className="flex items-center gap-1">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }}></div>
                  <span className="truncate">{d.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. PERFORMANCE DRILL DOWNS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Project Profitability Table */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h4 className="text-sm font-semibold text-slate-800 font-sans mb-4">Direct Project Margins</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-mono">
                  <th className="py-3 px-2">Project</th>
                  <th className="py-3 px-2 text-right">Revenue</th>
                  <th className="py-3 px-2 text-right">Cost</th>
                  <th className="py-3 px-2 text-right">Net Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                {projects?.map((p: any) => {
                  const isPositive = p.operatingProfit >= 0;
                  return (
                    <tr key={p.project._id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-2 font-medium text-slate-800">{p.project.projectName}</td>
                      <td className="py-3 px-2 text-right">{formatCurrency(p.recognizedRevenue)}</td>
                      <td className="py-3 px-2 text-right text-slate-500">{formatCurrency(p.actualCost)}</td>
                      <td className={`py-3 px-2 text-right font-semibold ${isPositive ? "text-emerald-600" : "text-red-600"}`}>
                        {formatCurrency(p.operatingProfit)} ({p.operatingMargin.toFixed(1)}%)
                      </td>
                    </tr>
                  );
                })}
                {(!projects || projects.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center font-mono text-slate-400">No active project transactions recorded.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Client Receivables Overview */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h4 className="text-sm font-semibold text-slate-800 font-sans mb-4">Client Receivables & Revenue Share</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-mono">
                  <th className="py-3 px-2">Client</th>
                  <th className="py-3 px-2 text-right">Recognized Revenue</th>
                  <th className="py-3 px-2 text-right">Invoiced</th>
                  <th className="py-3 px-2 text-right">Receivables</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                {clients?.map((c: any) => {
                  const isOverdue = c.overdueAmount > 0;
                  return (
                    <tr key={c.client._id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-2 font-medium text-slate-800">{c.client.clientName}</td>
                      <td className="py-3 px-2 text-right">{formatCurrency(c.recognizedRevenue)}</td>
                      <td className="py-3 px-2 text-right text-slate-500">{formatCurrency(c.invoicedAmount)}</td>
                      <td className={`py-3 px-2 text-right font-medium ${isOverdue ? "text-red-500" : "text-slate-800"}`}>
                        {formatCurrency(c.outstandingAmount)}
                        {isOverdue && <span className="block text-[10px] text-red-400 font-mono">Overdue: {formatCurrency(c.overdueAmount)}</span>}
                      </td>
                    </tr>
                  );
                })}
                {(!clients || clients.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center font-mono text-slate-400">No active clients found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
