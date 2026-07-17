/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Plus, Edit2, Landmark, Coins, FileSpreadsheet, Percent, BadgeCheck } from "lucide-react";
import { Invoice, PaymentReceipt, RevenueRecognition, Project, Client } from "../types.ts";

interface BillingViewProps {
  token: string;
  userRole: string;
}

export function BillingView({ token, userRole }: BillingViewProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [recognitions, setRecognitions] = useState<RevenueRecognition[]>([]);
  
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"invoices" | "receipts" | "revenue">("invoices");

  // Form triggers
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [showRevRecForm, setShowRevRecForm] = useState(false);

  // Forms
  const [invForm, setInvForm] = useState({
    invoiceCode: "",
    invoiceNumber: "",
    clientId: "",
    projectId: "",
    invoiceDate: new Date().toISOString().split("T")[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    amountBeforeTax: 0,
    gstRate: 18,
    status: "RAISED",
    notes: "",
  });

  const [recForm, setRecForm] = useState({
    receiptCode: "",
    invoiceId: "",
    receiptDate: new Date().toISOString().split("T")[0],
    amount: 0,
    paymentMethod: "BANK_TRANSFER",
    referenceNumber: "",
    notes: "",
  });

  const [revForm, setRevForm] = useState({
    projectId: "",
    recognitionPeriodStart: new Date().toISOString().split("T")[0],
    recognitionPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    recognitionMethod: "COMPLETION_PERCENTAGE",
    recognizedRevenue: 0,
    milestoneName: "",
    completionPercentage: 50,
    status: "APPROVED",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [invRes, recRes, revRes, prjRes, cliRes] = await Promise.all([
        fetch("/api/Invoice", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/PaymentReceipt", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/RevenueRecognition", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Project", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/Client", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (invRes.ok && recRes.ok && revRes.ok && prjRes.ok && cliRes.ok) {
        setInvoices(await invRes.json());
        setReceipts(await recRes.json());
        setRecognitions(await revRes.json());
        setProjects(await prjRes.json());
        setClients(await cliRes.json());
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

  const handleOpenInvoiceForm = () => {
    setInvForm({
      invoiceCode: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      invoiceNumber: `GG-${Math.floor(2026000 + Math.random() * 999)}`,
      clientId: clients[0]?._id || "",
      projectId: projects[0]?._id || "",
      invoiceDate: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      amountBeforeTax: 0,
      gstRate: 18,
      status: "RAISED",
      notes: "Deliverable completion invoice",
    });
    setShowInvoiceForm(true);
  };

  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/Invoice", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(invForm),
      });

      if (!res.ok) throw new Error("Failed to raise invoice.");
      setShowInvoiceForm(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenReceiptForm = () => {
    const activeInvs = invoices.filter((i) => i.outstandingAmount > 0);
    setRecForm({
      receiptCode: `RCP-${Math.floor(1000 + Math.random() * 9000)}`,
      invoiceId: activeInvs[0]?._id || (invoices[0]?._id || ""),
      receiptDate: new Date().toISOString().split("T")[0],
      amount: 0,
      paymentMethod: "BANK_TRANSFER",
      referenceNumber: "TXN123456789",
      notes: "Cleared partial invoice milestone",
    });
    setShowReceiptForm(true);
  };

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const inv = invoices.find((i) => i._id === recForm.invoiceId);
      if (!inv) return;

      // 1. Save Receipt
      const res = await fetch("/api/PaymentReceipt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...recForm,
          projectId: inv.projectId,
          clientId: inv.clientId,
        }),
      });

      if (!res.ok) throw new Error("Failed to record transaction.");

      // 2. Adjust invoice outstanding balances on the server
      const updatedReceived = (inv.amountReceived || 0) + Number(recForm.amount);
      const isPaid = updatedReceived >= inv.invoiceTotal;
      await fetch(`/api/Invoice/${inv._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          amountReceived: updatedReceived,
          status: isPaid ? "PAID" : "PARTIALLY_PAID",
        }),
      });

      setShowReceiptForm(false);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenRevRecForm = () => {
    setRevForm({
      projectId: projects[0]?._id || "",
      recognitionPeriodStart: new Date().toISOString().split("T")[0],
      recognitionPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      recognitionMethod: "COMPLETION_PERCENTAGE",
      recognizedRevenue: 0,
      milestoneName: "Video Delivery Completed",
      completionPercentage: 50,
      status: "APPROVED",
    });
    setShowRevRecForm(true);
  };

  const handleSaveRevRec = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/RevenueRecognition", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(revForm),
      });

      if (!res.ok) throw new Error("Failed to record revenue recognition.");
      setShowRevRecForm(false);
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
      {/* TABS SWITCHER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-200 gap-4">
        <div className="flex gap-4">
          <button 
            onClick={() => setActiveTab("invoices")}
            className={`pb-3 text-xs font-semibold font-sans border-b-2 transition ${
              activeTab === "invoices" ? "border-indigo-600 text-indigo-600 font-bold" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Raised Invoices
          </button>
          <button 
            onClick={() => setActiveTab("receipts")}
            className={`pb-3 text-xs font-semibold font-sans border-b-2 transition ${
              activeTab === "receipts" ? "border-indigo-600 text-indigo-600 font-bold" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Payment Receipts
          </button>
          <button 
            onClick={() => setActiveTab("revenue")}
            className={`pb-3 text-xs font-semibold font-sans border-b-2 transition ${
              activeTab === "revenue" ? "border-indigo-600 text-indigo-600 font-bold" : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Revenue Recognition
          </button>
        </div>

        {isFinance && (
          <div>
            {activeTab === "invoices" && (
              <button 
                onClick={handleOpenInvoiceForm}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
              >
                <Plus className="h-4 w-4" /> Raise Invoice
              </button>
            )}
            {activeTab === "receipts" && (
              <button 
                onClick={handleOpenReceiptForm}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
              >
                <Plus className="h-4 w-4" /> Record Payment
              </button>
            )}
            {activeTab === "revenue" && (
              <button 
                onClick={handleOpenRevRecForm}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold font-sans transition shadow-sm shadow-indigo-100"
              >
                <Plus className="h-4 w-4" /> Recognize Revenue
              </button>
            )}
          </div>
        )}
      </div>

      {/* ERROR LIST */}
      {error && <p className="p-4 bg-red-50 text-red-700 text-xs rounded-xl border border-red-100">{error}</p>}

      {/* RENDER GRID TABLES */}
      {loading ? (
        <p className="text-center py-10 text-slate-400 font-mono text-xs">Loading accounts ledger...</p>
      ) : (
        <>
          {activeTab === "invoices" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Invoice #</th>
                      <th className="py-4 px-4">Project</th>
                      <th className="py-4 px-4">Invoice Date</th>
                      <th className="py-4 px-4">Due Date</th>
                      <th className="py-4 px-4 text-right font-mono">Invoice Total</th>
                      <th className="py-4 px-4 text-right font-mono">Collected</th>
                      <th className="py-4 px-4 text-right font-mono">Outstanding</th>
                      <th className="py-4 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {invoices.map((i) => {
                      const prj = projects.find((p) => p._id === i.projectId);
                      return (
                        <tr key={i._id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-4 px-4 font-mono font-bold text-slate-800">{i.invoiceNumber}</td>
                          <td className="py-4 px-4 font-semibold text-slate-700">{prj ? prj.projectName : "Unknown"}</td>
                          <td className="py-4 px-4 font-mono">{i.invoiceDate}</td>
                          <td className="py-4 px-4 font-mono">{i.dueDate}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{formatCurrency(i.invoiceTotal)}</td>
                          <td className="py-4 px-4 text-right font-mono text-emerald-600">{formatCurrency(i.amountReceived)}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-red-500">{formatCurrency(i.outstandingAmount)}</td>
                          <td className="py-4 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                              i.status === "PAID" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                            }`}>
                              {i.status}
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

          {activeTab === "receipts" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Receipt Code</th>
                      <th className="py-4 px-4">Invoice #</th>
                      <th className="py-4 px-4">Date Collected</th>
                      <th className="py-4 px-4">Payment Method</th>
                      <th className="py-4 px-4">Reference txn #</th>
                      <th className="py-4 px-4 text-right font-mono">Amount Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {receipts.map((r) => {
                      const inv = invoices.find((i) => i._id === r.invoiceId);
                      return (
                        <tr key={r._id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-4 px-4 font-mono font-semibold text-slate-900">{r.receiptCode}</td>
                          <td className="py-4 px-4 font-mono font-medium text-slate-700">{inv ? inv.invoiceNumber : "Unknown"}</td>
                          <td className="py-4 px-4 font-mono">{r.receiptDate}</td>
                          <td className="py-4 px-4">{r.paymentMethod}</td>
                          <td className="py-4 px-4 font-mono text-slate-400">{r.referenceNumber || "N/A"}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{formatCurrency(r.amount)}</td>
                        </tr>
                      );
                    })}
                    {receipts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center font-mono text-slate-400">No receipt transactions recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "revenue" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Project</th>
                      <th className="py-4 px-4">Period start</th>
                      <th className="py-4 px-4">Period end</th>
                      <th className="py-4 px-4 font-mono">Completion (%)</th>
                      <th className="py-4 px-4">Recognition Method</th>
                      <th className="py-4 px-4 text-right font-mono">Recognized Revenue</th>
                      <th className="py-4 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {recognitions.map((rev) => {
                      const prj = projects.find((p) => p._id === rev.projectId);
                      return (
                        <tr key={rev._id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-4 px-4 font-semibold text-slate-800">{prj ? prj.projectName : "Unknown"}</td>
                          <td className="py-4 px-4 font-mono">{rev.recognitionPeriodStart}</td>
                          <td className="py-4 px-4 font-mono">{rev.recognitionPeriodEnd}</td>
                          <td className="py-4 px-4 font-mono">{rev.completionPercentage || 100}%</td>
                          <td className="py-4 px-4 font-mono uppercase text-[10px] text-slate-400">{rev.recognitionMethod}</td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{formatCurrency(rev.recognizedRevenue)}</td>
                          <td className="py-4 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-600 border border-emerald-100">
                              {rev.status}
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
        </>
      )}

      {/* RAISE INVOICE FORM */}
      {showInvoiceForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">Raise Client Invoice</h3>
            <form onSubmit={handleSaveInvoice} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Invoice Number</label>
                  <input 
                    type="text" 
                    value={invForm.invoiceNumber}
                    onChange={(e) => setInvForm({ ...invForm, invoiceNumber: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Invoice Code</label>
                  <input 
                    type="text" 
                    value={invForm.invoiceCode}
                    onChange={(e) => setInvForm({ ...invForm, invoiceCode: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Project</label>
                  <select 
                    value={invForm.projectId}
                    onChange={(e) => setInvForm({ ...invForm, projectId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>{p.projectName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Associated Client</label>
                  <select 
                    value={invForm.clientId}
                    onChange={(e) => setInvForm({ ...invForm, clientId: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>{c.clientName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Pre-Tax Amount (₹)</label>
                  <input 
                    type="number" 
                    value={invForm.amountBeforeTax}
                    onChange={(e) => setInvForm({ ...invForm, amountBeforeTax: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">GST Tax Rate (%)</label>
                  <input 
                    type="number" 
                    value={invForm.gstRate}
                    onChange={(e) => setInvForm({ ...invForm, gstRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Invoice Date</label>
                  <input 
                    type="date" 
                    value={invForm.invoiceDate}
                    onChange={(e) => setInvForm({ ...invForm, invoiceDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Due Date</label>
                  <input 
                    type="date" 
                    value={invForm.dueDate}
                    onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowInvoiceForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Raise Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT FORM */}
      {showReceiptForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">Record Customer Payment</h3>
            <form onSubmit={handleSaveReceipt} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-slate-400 mb-1">Target Customer Invoice</label>
                <select 
                  value={recForm.invoiceId}
                  onChange={(e) => setRecForm({ ...recForm, invoiceId: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                >
                  {invoices.filter((i) => i.outstandingAmount > 0).map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.invoiceNumber} (Outstanding: {formatCurrency(i.outstandingAmount)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Date Received</label>
                  <input 
                    type="date" 
                    value={recForm.receiptDate}
                    onChange={(e) => setRecForm({ ...recForm, receiptDate: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Amount Collected (₹)</label>
                  <input 
                    type="number" 
                    value={recForm.amount}
                    onChange={(e) => setRecForm({ ...recForm, amount: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Payment Method</label>
                  <select 
                    value={recForm.paymentMethod}
                    onChange={(e) => setRecForm({ ...recForm, paymentMethod: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    <option value="BANK_TRANSFER">Direct IMPS/NEFT Bank Transfer</option>
                    <option value="UPI">UPI Payment</option>
                    <option value="CHEQUE">Cheque Clearance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Reference Txn ID</label>
                  <input 
                    type="text" 
                    value={recForm.referenceNumber}
                    onChange={(e) => setRecForm({ ...recForm, referenceNumber: e.target.value })}
                    placeholder="TXN1234..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowReceiptForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVENUE RECOGNITION FORM */}
      {showRevRecForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full p-6 space-y-6">
            <h3 className="text-base font-bold font-sans text-slate-800">Recognize Eligible Revenue</h3>
            <form onSubmit={handleSaveRevRec} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-slate-400 mb-1">Project</label>
                <select 
                  value={revForm.projectId}
                  onChange={(e) => setRevForm({ ...revForm, projectId: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                >
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>{p.projectName}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Period Start</label>
                  <input 
                    type="date" 
                    value={revForm.recognitionPeriodStart}
                    onChange={(e) => setRevForm({ ...revForm, recognitionPeriodStart: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">Period End</label>
                  <input 
                    type="date" 
                    value={revForm.recognitionPeriodEnd}
                    onChange={(e) => setRevForm({ ...revForm, recognitionPeriodEnd: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Method</label>
                  <select 
                    value={revForm.recognitionMethod}
                    onChange={(e) => setRevForm({ ...revForm, recognitionMethod: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  >
                    <option value="COMPLETION_PERCENTAGE">Completion percentage</option>
                    <option value="MILESTONE">Milestone Deliverable</option>
                    <option value="MANUAL">Authorized Manual override</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Recognized Revenue (₹)</label>
                  <input 
                    type="number" 
                    value={revForm.recognizedRevenue}
                    onChange={(e) => setRevForm({ ...revForm, recognizedRevenue: Number(e.target.value) })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowRevRecForm(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium"
                >
                  Recognize Revenue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
