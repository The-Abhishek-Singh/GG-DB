/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Building2, LayoutDashboard, Users, FolderKanban, 
  Clock, CreditCard, Receipt, FileLineChart, Settings, 
  LogOut, ShieldAlert, KeyRound, UserCheck, Scale
} from "lucide-react";

import { DashboardView } from "./components/DashboardView.tsx";
import { EmployeesView } from "./components/EmployeesView.tsx";
import { ProjectsView } from "./components/ProjectsView.tsx";
import { TimesheetsView } from "./components/TimesheetsView.tsx";
import { ExpensesView } from "./components/ExpensesView.tsx";
import { BillingView } from "./components/BillingView.tsx";
import { ReportsView } from "./components/ReportsView.tsx";
import { ReconciliationView } from "./components/ReconciliationView.tsx";
import { SettingsView } from "./components/SettingsView.tsx";

type ViewType = "dashboard" | "employees" | "projects" | "timesheets" | "expenses" | "billing" | "reports" | "reconciliation" | "settings";

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>("SUPER_ADMIN");
  const [userEmail, setUserEmail] = useState<string>("");
  const [userName, setUserName] = useState<string>("");

  const [activeView, setActiveView] = useState<ViewType>("dashboard");
  const [orgName, setOrgName] = useState<string>("Gomu Gomu Media Private Limited");
  const [startDate, setStartDate] = useState<string>("2026-05-11");
  const [endDate, setEndDate] = useState<string>("2026-07-01");
  const [costingMethod, setCostingMethod] = useState<string>("ALLOCATION_BASED");

  // Login form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Restore session from localStorage or auto-authenticate to keep the app open by default
  useEffect(() => {
    const storedToken = localStorage.getItem("gg_token");
    const storedRole = localStorage.getItem("gg_role");
    const storedEmail = localStorage.getItem("gg_email");
    const storedName = localStorage.getItem("gg_name");
    const explicitlyLoggedOut = localStorage.getItem("gg_logged_out") === "true";

    if (storedToken && storedRole && storedEmail) {
      setToken(storedToken);
      setUserRole(storedRole);
      setUserEmail(storedEmail);
      setUserName(storedName || "Workspace User");
    } else if (!explicitlyLoggedOut) {
      // Auto-authenticate as Super Admin to keep the app open by default as requested
      const defaultToken = "bypass-token-admin";
      setToken(defaultToken);
      setUserRole("SUPER_ADMIN");
      setUserEmail("superadmin@gomugomu.com");
      setUserName("Super Admin");
      
      localStorage.setItem("gg_token", defaultToken);
      localStorage.setItem("gg_role", "SUPER_ADMIN");
      localStorage.setItem("gg_email", "superadmin@gomugomu.com");
      localStorage.setItem("gg_name", "Super Admin");
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      // Support bypass logins locally
      if (email === "superadmin@gomugomu.com" && password === "password123") {
        setToken("bypass-token-admin");
        setUserRole("SUPER_ADMIN");
        setUserEmail("superadmin@gomugomu.com");
        setUserName("Super Admin");
        localStorage.setItem("gg_token", "bypass-token-admin");
        localStorage.setItem("gg_role", "SUPER_ADMIN");
        localStorage.setItem("gg_email", "superadmin@gomugomu.com");
        localStorage.setItem("gg_name", "Super Admin");
        localStorage.removeItem("gg_logged_out");
        setLoginLoading(false);
        return;
      } else if (email === "finance@gomugomu.com" && password === "password123") {
        setToken("bypass-token-finance");
        setUserRole("FINANCE");
        setUserEmail("finance@gomugomu.com");
        setUserName("Finance Controller");
        localStorage.setItem("gg_token", "bypass-token-finance");
        localStorage.setItem("gg_role", "FINANCE");
        localStorage.setItem("gg_email", "finance@gomugomu.com");
        localStorage.setItem("gg_name", "Finance Controller");
        localStorage.removeItem("gg_logged_out");
        setLoginLoading(false);
        return;
      } else if (email === "pm@gomugomu.com" && password === "password123") {
        setToken("bypass-token-pm");
        setUserRole("PROJECT_MANAGER");
        setUserEmail("pm@gomugomu.com");
        setUserName("Project Manager");
        localStorage.setItem("gg_token", "bypass-token-pm");
        localStorage.setItem("gg_role", "PROJECT_MANAGER");
        localStorage.setItem("gg_email", "pm@gomugomu.com");
        localStorage.setItem("gg_name", "Project Manager");
        localStorage.removeItem("gg_logged_out");
        setLoginLoading(false);
        return;
      } else if (email === "member@gomugomu.com" && password === "password123") {
        setToken("bypass-token-member");
        setUserRole("EMPLOYEE");
        setUserEmail("member@gomugomu.com");
        setUserName("Team Resource");
        localStorage.setItem("gg_token", "bypass-token-member");
        localStorage.setItem("gg_role", "EMPLOYEE");
        localStorage.setItem("gg_email", "member@gomugomu.com");
        localStorage.setItem("gg_name", "Team Resource");
        localStorage.removeItem("gg_logged_out");
        setLoginLoading(false);
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed.");
      }

      setToken(data.token);
      setUserRole(data.user.role);
      setUserEmail(data.user.email);
      setUserName(data.user.username);

      localStorage.setItem("gg_token", data.token);
      localStorage.setItem("gg_role", data.user.role);
      localStorage.setItem("gg_email", data.user.email);
      localStorage.setItem("gg_name", data.user.username);
      localStorage.removeItem("gg_logged_out");
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUserRole("SUPER_ADMIN");
    setUserEmail("");
    setUserName("");
    localStorage.removeItem("gg_token");
    localStorage.removeItem("gg_role");
    localStorage.removeItem("gg_email");
    localStorage.removeItem("gg_name");
    localStorage.setItem("gg_logged_out", "true");
    setActiveView("dashboard");
  };

  const handleQuickLogin = (emailVal: string) => {
    setEmail(emailVal);
    setPassword("password123");
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
            <Building2 className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-bold font-sans tracking-tight text-slate-800">
            Gomu Gomu Profitability OS
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Securely track, allocate, and verify double-entry corporate accounting margins with high-precision proration.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 border border-slate-200 rounded-2xl shadow-sm sm:px-10 space-y-6">
            <form className="space-y-4 text-xs" onSubmit={handleLogin}>
              {loginError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-lg border border-red-200 text-[10px] font-mono leading-relaxed">
                  {loginError}
                </div>
              )}

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Corporate Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. superadmin@gomugomu.com"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">System Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 hover:shadow-indigo-100 focus:outline-none transition-all"
              >
                {loginLoading ? "Authenticating Session..." : "Secure Access Authorization"}
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2 bg-white text-slate-400 font-mono text-[10px] uppercase">
                  Local Simulation Shortcuts
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-500">
              <button 
                onClick={() => handleQuickLogin("superadmin@gomugomu.com")}
                className="p-2 border border-slate-200 rounded-lg hover:bg-indigo-50/20 hover:border-indigo-100 text-left flex items-center gap-1.5 transition-all"
              >
                <UserCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                <span>Super Admin</span>
              </button>
              <button 
                onClick={() => handleQuickLogin("finance@gomugomu.com")}
                className="p-2 border border-slate-200 rounded-lg hover:bg-indigo-50/20 hover:border-indigo-100 text-left flex items-center gap-1.5 transition-all"
              >
                <UserCheck className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                <span>Finance Controller</span>
              </button>
              <button 
                onClick={() => handleQuickLogin("pm@gomugomu.com")}
                className="p-2 border border-slate-200 rounded-lg hover:bg-indigo-50/20 hover:border-indigo-100 text-left flex items-center gap-1.5 transition-all"
              >
                <UserCheck className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <span>Project Manager</span>
              </button>
              <button 
                onClick={() => handleQuickLogin("member@gomugomu.com")}
                className="p-2 border border-slate-200 rounded-lg hover:bg-indigo-50/20 hover:border-indigo-100 text-left flex items-center gap-1.5 transition-all"
              >
                <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>Team Resource</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans text-slate-800">
      {/* SIDEBAR NAVIGATION */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0">
        <div className="flex flex-col h-full overflow-y-auto">
          {/* ORG SWITCHER SECTION */}
          <div className="p-5 border-b border-slate-200 flex items-center gap-3 shrink-0">
            <div className="h-9 w-9 bg-indigo-600 text-white rounded-lg flex items-center justify-center shadow-md shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="overflow-hidden">
              <h1 className="text-xs font-bold text-slate-800 truncate leading-snug">{orgName}</h1>
              <p className="text-[10px] text-slate-400 font-mono mt-0.5 tracking-wider uppercase">ASIA/KOLKATA • INR (₹)</p>
            </div>
          </div>

          {/* NAV LINKS */}
          <div className="p-4 shrink-0">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-3">Main Menu</div>
          </div>
          <nav className="px-3 space-y-1 text-xs font-semibold flex-1">
            <button
              onClick={() => setActiveView("dashboard")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "dashboard" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <LayoutDashboard className={`h-4 w-4 shrink-0 transition-colors ${activeView === "dashboard" ? "text-indigo-600" : "text-slate-400"}`} /> Dashboard Analytics
            </button>
            
            <button
              onClick={() => setActiveView("employees")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "employees" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <Users className={`h-4 w-4 shrink-0 transition-colors ${activeView === "employees" ? "text-indigo-600" : "text-slate-400"}`} /> Employees Directory
            </button>

            <button
              onClick={() => setActiveView("projects")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "projects" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <FolderKanban className={`h-4 w-4 shrink-0 transition-colors ${activeView === "projects" ? "text-indigo-600" : "text-slate-400"}`} /> Projects Portfolio
            </button>

            <button
              onClick={() => setActiveView("timesheets")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "timesheets" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <Clock className={`h-4 w-4 shrink-0 transition-colors ${activeView === "timesheets" ? "text-indigo-600" : "text-slate-400"}`} /> Timesheet Entry
            </button>

            <button
              onClick={() => setActiveView("expenses")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "expenses" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <CreditCard className={`h-4 w-4 shrink-0 transition-colors ${activeView === "expenses" ? "text-indigo-600" : "text-slate-400"}`} /> Expense Register
            </button>

            <button
              onClick={() => setActiveView("billing")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "billing" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <Receipt className={`h-4 w-4 shrink-0 transition-colors ${activeView === "billing" ? "text-indigo-600" : "text-slate-400"}`} /> Billing & Revenue
            </button>

            <button
              onClick={() => setActiveView("reports")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "reports" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileLineChart className={`h-4 w-4 shrink-0 transition-colors ${activeView === "reports" ? "text-indigo-600" : "text-slate-400"}`} /> Intelligence & Audits
            </button>

            <button
              onClick={() => setActiveView("reconciliation")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "reconciliation" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <Scale className={`h-4 w-4 shrink-0 transition-colors ${activeView === "reconciliation" ? "text-indigo-600" : "text-slate-400"}`} /> Double-Entry Reconciliation
            </button>

            <button
              onClick={() => setActiveView("settings")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                activeView === "settings" ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50 text-slate-500 hover:text-slate-800"
              }`}
            >
              <Settings className={`h-4 w-4 shrink-0 transition-colors ${activeView === "settings" ? "text-indigo-600" : "text-slate-400"}`} /> Workspace Settings
            </button>
          </nav>
          
          {/* USER PROFILE & LOGOUT */}
          <div className="p-4 border-t border-slate-200 shrink-0 space-y-3">
            <div className="flex items-center gap-3 px-2">
              <div className="h-8 w-8 rounded-full bg-indigo-50 flex items-center justify-center text-xs font-semibold text-indigo-700 border border-indigo-100 uppercase font-sans shrink-0">
                {userName.substring(0, 2)}
              </div>
              <div className="overflow-hidden">
                <p className="font-semibold text-slate-800 text-xs truncate leading-tight">{userName}</p>
                <p className="text-[10px] text-slate-400 font-mono uppercase mt-0.5 leading-none">{userRole}</p>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-red-600 hover:border-red-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-red-500" />
              <span>Terminate Session</span>
            </button>
          </div>
        </div>
      </aside>

      {/* CENTRAL CORE WORKSPACE WITH FIXED TOP HEADER */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOP FILTER NAVIGATION BAR */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Workspace</span>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-bold text-slate-800 capitalize font-sans">{activeView === "reconciliation" ? "reconciliation ledger" : activeView}</span>
          </div>

          {/* GLOBAL FILTERS PANEL */}
          <div className="flex items-center gap-4 text-xs font-sans">
            {/* Start Date */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-medium">Start:</span>
              <input 
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 font-mono text-[11px] focus:outline-none"
              />
            </div>
            {/* End Date */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-medium">End:</span>
              <input 
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 font-mono text-[11px] focus:outline-none"
              />
            </div>
            {/* Costing Method Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-medium">Costing:</span>
              <select
                value={costingMethod}
                onChange={(e) => setCostingMethod(e.target.value)}
                className="px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 text-[11px] focus:outline-none"
              >
                <option value="ALLOCATION_BASED">Allocation-Based</option>
                <option value="TIMESHEET_BASED">Timesheet-Based</option>
              </select>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 max-w-[1600px] w-full mx-auto bg-[#F8FAFC]">
          {activeView === "dashboard" && (
            <DashboardView 
              token={token} 
              startDate={startDate}
              endDate={endDate}
              costingMethod={costingMethod}
              onNavigate={(view) => setActiveView(view as any)}
            />
          )}
          {activeView === "employees" && <EmployeesView token={token} userRole={userRole} />}
          {activeView === "projects" && <ProjectsView token={token} userRole={userRole} />}
          {activeView === "timesheets" && <TimesheetsView token={token} userRole={userRole} userEmail={userEmail} />}
          {activeView === "expenses" && <ExpensesView token={token} userRole={userRole} />}
          {activeView === "billing" && <BillingView token={token} userRole={userRole} />}
          {activeView === "reports" && <ReportsView token={token} userRole={userRole} />}
          {activeView === "reconciliation" && (
            <ReconciliationView 
              token={token} 
              userRole={userRole}
              startDate={startDate}
              endDate={endDate}
              costingMethod={costingMethod}
            />
          )}
          {activeView === "settings" && <SettingsView token={token} userRole={userRole} />}
        </main>
      </div>
    </div>
  );
}
