/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Plus, Settings, Users, Percent, ShieldCheck, ShieldAlert } from "lucide-react";
import { Organization, User } from "../types.ts";

interface SettingsViewProps {
  token: string;
  userRole: string;
}

export function SettingsView({ token, userRole }: SettingsViewProps) {
  const [org, setOrg] = useState<Organization | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState<"org" | "users" | "danger">("org");

  // Form states
  const [orgForm, setOrgForm] = useState({
    legalName: "",
    registeredAddress: "",
    primaryContactEmail: "",
    gstin: "",
    pan: "",
    baseCurrency: "INR",
    timezone: "Asia/Kolkata",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [orgRes, userRes] = await Promise.all([
        fetch("/api/Organization", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/User", { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (orgRes.ok && userRes.ok) {
        const orgData = await orgRes.json();
        const firstOrg = orgData[0] || null;
        setOrg(firstOrg);
        if (firstOrg) {
          setOrgForm({
            legalName: firstOrg.legalName,
            registeredAddress: firstOrg.registeredAddress || "",
            primaryContactEmail: firstOrg.primaryContactEmail || "",
            gstin: firstOrg.gstin || "",
            pan: firstOrg.pan || "",
            baseCurrency: firstOrg.baseCurrency || "INR",
            timezone: firstOrg.timezone || "Asia/Kolkata",
          });
        }
        setUsers(await userRes.json());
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

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    try {
      const res = await fetch(`/api/Organization/${org._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(orgForm),
      });

      if (!res.ok) throw new Error("Failed to save organization changes.");
      fetchData();
      alert("Organization details updated successfully.");
    } catch (err: any) {
      alert(err.message);
    }
  };

  const isSuperAdmin = userRole === "SUPER_ADMIN";

  const handleResetDatabase = async () => {
    const confirmText = prompt("WARNING: You are about to wipe all transactions (Employees, Projects, Expenses, Invoices, Receipts). To proceed, please type 'CONFIRM WIPE' below:");
    if (confirmText !== "CONFIRM WIPE") {
      alert("Database reset cancelled (verification word did not match).");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/reset-database", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) {
        throw new Error("Failed to clear database.");
      }
      const json = await res.json();
      alert(json.message || "Database reset completed successfully!");
      window.location.reload();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold font-sans text-slate-800">Settings & Control Desk</h2>
          <p className="text-xs text-slate-500 mt-1 font-sans">Configure base currencies, establish Indian tax parameters (PAN/GSTIN), and delegate role-based access controls.</p>
        </div>
      </div>

      {/* FILTER BUTTON TABS */}
      <div className="flex gap-2">
        <button 
          onClick={() => setActiveTab("org")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all ${
            activeTab === "org" ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Settings className="h-4 w-4" /> Company Master Profile
        </button>
        <button 
          onClick={() => setActiveTab("users")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all ${
            activeTab === "users" ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Users className="h-4 w-4" /> Role Delegation directory
        </button>
        {isSuperAdmin && (
          <button 
            onClick={() => setActiveTab("danger")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all ${
              activeTab === "danger" ? "bg-red-600 text-white shadow-md shadow-red-100" : "bg-white text-red-600 border border-red-200 hover:bg-red-50"
            }`}
          >
            <ShieldAlert className="h-4 w-4" /> System Danger Zone
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-center py-10 text-slate-400 font-mono text-xs">Loading preferences...</p>
      ) : (
        <>
          {activeTab === "org" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-2xl">
              <form onSubmit={handleSaveOrg} className="space-y-5 text-xs font-sans">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1">Legal Company Name</label>
                    <input 
                      type="text" 
                      value={orgForm.legalName}
                      onChange={(e) => setOrgForm({ ...orgForm, legalName: e.target.value })}
                      required
                      disabled={!isSuperAdmin}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Tax Contact Email</label>
                    <input 
                      type="email" 
                      value={orgForm.primaryContactEmail}
                      onChange={(e) => setOrgForm({ ...orgForm, primaryContactEmail: e.target.value })}
                      required
                      disabled={!isSuperAdmin}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-mono">GSTIN (Indian Tax ID)</label>
                    <input 
                      type="text" 
                      value={orgForm.gstin}
                      onChange={(e) => setOrgForm({ ...orgForm, gstin: e.target.value })}
                      placeholder="e.g. 27AAAAA0000A1Z5"
                      disabled={!isSuperAdmin}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-mono">PAN (Corporate Account Number)</label>
                    <input 
                      type="text" 
                      value={orgForm.pan}
                      onChange={(e) => setOrgForm({ ...orgForm, pan: e.target.value })}
                      placeholder="e.g. ABCDE1234F"
                      disabled={!isSuperAdmin}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Timezone Location</label>
                    <input 
                      type="text" 
                      value={orgForm.timezone}
                      disabled
                      className="w-full px-3 py-2 bg-slate-100 border border-slate-100 rounded-lg text-slate-400 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Base Currency</label>
                    <input 
                      type="text" 
                      value={orgForm.baseCurrency}
                      disabled
                      className="w-full px-3 py-2 bg-slate-100 border border-slate-100 rounded-lg text-slate-400 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Registered Address</label>
                  <textarea 
                    value={orgForm.registeredAddress}
                    onChange={(e) => setOrgForm({ ...orgForm, registeredAddress: e.target.value })}
                    required
                    disabled={!isSuperAdmin}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-lg focus:outline-none"
                  />
                </div>

                {isSuperAdmin && (
                  <button type="submit" className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold transition">
                    Commit Company Profile Updates
                  </button>
                )}
              </form>
            </div>
          )}

          {activeTab === "users" && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-mono">
                      <th className="py-4 px-4">Full Username</th>
                      <th className="py-4 px-4">Registered Email Address</th>
                      <th className="py-4 px-4">Role Privileges</th>
                      <th className="py-4 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-sans">
                    {users.map((u) => (
                      <tr key={u._id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-4 px-4 font-semibold text-slate-800">{u.name}</td>
                        <td className="py-4 px-4 font-mono">{u.email}</td>
                        <td className="py-4 px-4 font-mono font-bold text-slate-700">{u.role}</td>
                        <td className="py-4 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-600 border border-emerald-100">
                            VERIFIED_PASS
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "danger" && (
            <div className="bg-white border border-red-200 rounded-2xl p-6 shadow-sm max-w-xl space-y-6">
              <div>
                <h3 className="text-sm font-bold font-sans text-red-700">Database & Ledger Deletion Tool</h3>
                <p className="text-xs text-slate-500 font-sans mt-1">
                  Permanently clear all historical transactions, projects, timesheets, employees, and invoices. This action keeps your company configuration (departments, users, tax profile) but leaves the ledger completely blank for new production entries.
                </p>
              </div>

              <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-xs font-sans text-red-800 space-y-2">
                <p className="font-bold">⚠️ Warning: This action is destructive and cannot be undone.</p>
                <p className="text-[11px]">
                  All projects, expenses, payments, client profiles, and employee allocations will be deleted immediately from persistent storage.
                </p>
              </div>

              <button
                onClick={handleResetDatabase}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition text-xs"
              >
                Reset Database to Fresh Slate
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
