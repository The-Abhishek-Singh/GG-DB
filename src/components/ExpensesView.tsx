/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Plus, Edit2, ShoppingBag, Landmark, Percent, Receipt, Trash2 } from "lucide-react";
import { Expense, ExpenseCategory, Vendor, CapitalAsset, OverheadAllocationRule, Project, Department } from "../types.ts";

interface ExpensesViewProps {
  token: string;
  userRole: string;
}

export function ExpensesView({ token, userRole }: ExpensesViewProps) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [assets, setAssets] = useState<CapitalAsset[]>([]);
  const [overheadRules, setOverheadRules] = useState<OverheadAllocationRule[]>([]);
  
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"register" | "assets" | "rules">("register");

  // Modals / Form Triggers
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showAssetForm, setShowAssetForm] = useState(false);
  const [showRuleForm, setShowRuleForm] = useState(false);

  // Forms
  const [expForm, setExpForm] = useState({
    expenseCode: "",
    expenseDate: new Date().toISOString().split("T")[0],
    vendorId: "",
    categoryId: "",
    description: "",
    amountBeforeTax: 0,
    gstAmount: 0,
    gstInputClaimable: false,
    paymentStatus: "UNPAID",
    allocationType: "DIRECT_PROJECT",
    projectId: "",
    departmentId: "",
    approvalStatus: "APPROVED",
  });

  const [assetForm, setAssetForm] = useState({
    assetCode: "",
    assetName: "",
    purchaseDate: new Date().toISOString().split("T")[0],
    purchaseCost: 0,
    salvageValue: 0,
    usefulLifeMonths: 36,
    departmentId: "",
    projectId: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [expRes, catRes, venRes, astRes, ruleRes, prjRes, deptRes] = await Promise.all([
        fetch("/api/Expense", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/ExpenseCategory", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Vendor", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/CapitalAsset", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/OverheadAllocationRule", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Project", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Department", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (expRes.ok && catRes.ok && venRes.ok && astRes.ok && ruleRes.ok && prjRes.ok && deptRes.ok) {
        setExpenses(await expRes.json());
        setCategories(await catRes.json());
        setVendors(await venRes.json());
        setAssets(await astRes.json());
        setOverheadRules(await ruleRes.json());
        setProjects(await prjRes.json());
        setDepartments(await deptRes.json());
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

  const handleOpenExpenseForm = () => {
    setExpForm({
      expenseCode: `EXP-${Math.floor(1000 + Math.random() * 9000)}`,
      expenseDate: new Date().toISOString().split("T")[0],
      vendorId: vendors[0]?._id || "",
      categoryId: categories[0]?._id || "",
      description: "Direct media delivery invoice",
      amountBeforeTax: 0,
      gstAmount: 0,
      gstInputClaimable: false,
      paymentStatus: "PAID",
      allocationType: "DIRECT_PROJECT",
      projectId: projects[0]?._id || "",
      departmentId: departments[0]?._id || "",
      approvalStatus: "APPROVED",
    });
    setShowExpenseForm(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const totalAmount = Number(expForm.amountBeforeTax) + Number(expForm.gstAmount);
      const operatingAmount = expForm.gstInputClaimable ? Number(expForm.amountBeforeTax) : totalAmount;

      const res = await fetch("/api/Expense", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...expForm,
          totalAmount,
          operatingExpenseAmount: operatingAmount,
        }),
      });

      if (!res.ok) throw new Error("Failed to save expense.");
      setShowExpenseForm(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenAssetForm = () => {
    setAssetForm({
      assetCode: `AST-${Math.floor(1000 + Math.random() * 9000)}`,
      assetName: "MacBook Pro M3 Max (Designing)",
      purchaseDate: new Date().toISOString().split("T")[0],
      purchaseCost: 0,
      salvageValue: 0,
      usefulLifeMonths: 36,
      departmentId: departments[0]?._id || "",
      projectId: "",
    });
    setShowAssetForm(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/CapitalAsset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(assetForm),
      });

      if (!res.ok) throw new Error("Failed to record capital asset.");
      setShowAssetForm(false);
      fetchData();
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

  const isFinance = userRole === "SUPER_ADMIN" || userRole === "FINANCE";

  return (
    <div className="space-y-6">
      {/* SECTION TABS */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-200 gap-4">
        <div className="flex gap-4">
          <button 
            onClick={() => setActiveTab("register")}
            className={`pb-3 text-xs font-semibold font-sans border-b-2 transition ${
              activeTab === "register" ? "border-indigo-600 text-indigo-600 font-bold" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Expense Register
          </button>
          <button 
            onClick={() => setActiveTab("assets")}
            className={`pb-3 text-xs font-semibold font-sans border-b-2 transition ${
              activeTab === "assets" ? "border-indigo-600 text-indigo-600 font-bold" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Capital Assets
          </button>
        </div>

        {isFinance && (
          <div>
            {activeTab === "register" && (
              <button 
                onClick={handleOpenExpenseForm}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
              >
                <Plus className="h-4 w-4" /> Log Expense
              </button>
            )}
            {activeTab === "assets" && (
              <button 
                onClick={handleOpenAssetForm}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
              >
                <Plus className="h-4 w-4" /> Capitalize Asset
              </button>
            )}
          </div>
        )}
      </div>

      {/* ERROR FEEDBACK */}
      {error && <p className="p-4 bg-red-50 text-red-700 text-xs rounded-xl border border-red-100">{error}</p>}

      {/* CONTENT SWITCHER */}
      {loading ? (
        <p className="text-center py-10 text-slate-400 font-mono text-xs">Loading ledger...</p>
      ) : (
        <>
          {activeTab === "register" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Code</th>
                      <th className="py-4 px-4">Date</th>
                      <th className="py-4 px-4">Description</th>
                      <th className="py-4 px-4">Category</th>
                      <th className="py-4 px-4">Allocation Style</th>
                      <th className="py-4 px-4 text-right font-mono">Pre-Tax Cost</th>
                      <th className="py-4 px-4 text-right font-mono">Operating Expense</th>
                      <th className="py-4 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {expenses.map((e) => {
                      const cat = categories.find((c) => c._id === e.categoryId);
                      return (
                        <tr key={e._id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-4 px-4 font-mono font-medium text-slate-900">{e.expenseCode}</td>
                          <td className="py-4 px-4 font-mono">{e.expenseDate}</td>
                          <td className="py-4 px-4 font-medium text-slate-800">{e.description}</td>
                          <td className="py-4 px-4 font-mono text-slate-400">{cat ? cat.categoryName : "Other"}</td>
                          <td className="py-4 px-4 font-mono text-[10px] text-slate-400 uppercase">{e.allocationType}</td>
                          <td className="py-4 px-4 text-right font-mono text-slate-500">{formatCurrency(e.amountBeforeTax)}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{formatCurrency(e.operatingExpenseAmount)}</td>
                          <td className="py-4 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-600 border border-emerald-100">
                              {e.paymentStatus}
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

          {activeTab === "assets" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Code</th>
                      <th className="py-4 px-4">Asset Name</th>
                      <th className="py-4 px-4">Department</th>
                      <th className="py-4 px-4">Purchase Date</th>
                      <th className="py-4 px-4 text-right font-mono">Purchase Cost</th>
                      <th className="py-4 px-4 text-right font-mono">Salvage Value</th>
                      <th className="py-4 px-4 text-center font-mono">Life Months</th>
                      <th className="py-4 px-4 text-right font-mono">Est Monthly Dep</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {assets.map((a) => {
                      const dept = departments.find((d) => d._id === a.departmentId);
                      const monthlyDep = (a.purchaseCost - a.salvageValue) / a.usefulLifeMonths;
                      return (
                        <tr key={a._id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-4 px-4 font-mono font-medium text-slate-900">{a.assetCode}</td>
                          <td className="py-4 px-4 font-semibold text-slate-800">{a.assetName}</td>
                          <td className="py-4 px-4 font-medium text-slate-600">{dept ? dept.departmentName : "Global"}</td>
                          <td className="py-4 px-4 font-mono">{a.purchaseDate}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{formatCurrency(a.purchaseCost)}</td>
                          <td className="py-4 px-4 text-right font-mono text-slate-400">{formatCurrency(a.salvageValue)}</td>
                          <td className="py-4 px-4 text-center font-mono">{a.usefulLifeMonths} mos</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-red-500">{formatCurrency(monthlyDep)}</td>
                        </tr>
                      );
                    })}
                    {assets.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center font-mono text-slate-400">No capitalized equipment recorded.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* LOG EXPENSE FORM */}
      {showExpenseForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-xl w-full max-h-[95vh] overflow-y-auto p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">Log Operating Expenditure</h3>
            <form onSubmit={handleSaveExpense} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Code</label>
                  <input 
                    type="text" 
                    value={expForm.expenseCode}
                    onChange={(e) => setExpForm({ ...expForm, expenseCode: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Date</label>
                  <input 
                    type="date" 
                    value={expForm.expenseDate}
                    onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Description</label>
                <input 
                  type="text" 
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Expense Category</label>
                  <select 
                    value={expForm.categoryId}
                    onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>{c.categoryName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Allocation Type</label>
                  <select 
                    value={expForm.allocationType}
                    onChange={(e) => setExpForm({ ...expForm, allocationType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    <option value="DIRECT_PROJECT">Direct Project Expense</option>
                    <option value="DIRECT_DEPARTMENT">Direct Department Overhead</option>
                    <option value="SHARED_OVERHEAD">Shared Indirect Overhead</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Amount (₹ Pre-Tax)</label>
                  <input 
                    type="number" 
                    value={expForm.amountBeforeTax}
                    onChange={(e) => setExpForm({ ...expForm, amountBeforeTax: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">GST Surcharge Amount (₹)</label>
                  <input 
                    type="number" 
                    value={expForm.gstAmount}
                    onChange={(e) => setExpForm({ ...expForm, gstAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  checked={expForm.gstInputClaimable}
                  onChange={(e) => setExpForm({ ...expForm, gstInputClaimable: e.target.checked })}
                  id="gstClaim"
                />
                <label htmlFor="gstClaim" className="text-slate-500 font-sans cursor-pointer">
                  GST Input Claimable (excludes tax surcharge from operating P&L cost)
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {expForm.allocationType === "DIRECT_PROJECT" && (
                  <div>
                    <label className="block text-slate-400 mb-1">Allocated Project</label>
                    <select 
                      value={expForm.projectId}
                      onChange={(e) => setExpForm({ ...expForm, projectId: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                    >
                      {projects.map((p) => (
                        <option key={p._id} value={p._id}>{p.projectName}</option>
                      ))}
                    </select>
                  </div>
                )}
                {(expForm.allocationType === "DIRECT_PROJECT" || expForm.allocationType === "DIRECT_DEPARTMENT") && (
                  <div>
                    <label className="block text-slate-400 mb-1">Beneficiary Department</label>
                    <select 
                      value={expForm.departmentId}
                      onChange={(e) => setExpForm({ ...expForm, departmentId: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                    >
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>{d.departmentName}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowExpenseForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Log Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CAPITALIZE ASSET FORM */}
      {showAssetForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">Capitalize & Depreciate Equipment</h3>
            <form onSubmit={handleSaveAsset} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Asset Code</label>
                  <input 
                    type="text" 
                    value={assetForm.assetCode}
                    onChange={(e) => setAssetForm({ ...assetForm, assetCode: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Purchase Date</label>
                  <input 
                    type="date" 
                    value={assetForm.purchaseDate}
                    onChange={(e) => setAssetForm({ ...assetForm, purchaseDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Asset Name</label>
                <input 
                  type="text" 
                  value={assetForm.assetName}
                  onChange={(e) => setAssetForm({ ...assetForm, assetName: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Purchase Cost (₹)</label>
                  <input 
                    type="number" 
                    value={assetForm.purchaseCost}
                    onChange={(e) => setAssetForm({ ...assetForm, purchaseCost: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Residual Salvage Value (₹)</label>
                  <input 
                    type="number" 
                    value={assetForm.salvageValue}
                    onChange={(e) => setAssetForm({ ...assetForm, salvageValue: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Useful Life (Months)</label>
                  <input 
                    type="number" 
                    value={assetForm.usefulLifeMonths}
                    onChange={(e) => setAssetForm({ ...assetForm, usefulLifeMonths: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Owner Cost-Center</label>
                  <select 
                    value={assetForm.departmentId}
                    onChange={(e) => setAssetForm({ ...assetForm, departmentId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>{d.departmentName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowAssetForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Capitalize
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
