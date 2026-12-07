import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Smartphone,
  Users,
  RefreshCw,
  RotateCcw,
  PhoneCall,
  UserCheck,
  ShieldCheck,
} from 'lucide-react';
import { api, setAuthSession } from './api.js';
import ExecutiveDashboard from './components/ExecutiveDashboard.jsx';
import FieldCrewMobile from './components/FieldCrewMobile.jsx';
import ResidentPortal from './components/ResidentPortal.jsx';

export const OFFICIAL_ROLES = [
  {
    id: 'CFO_GATEKEEPER',
    email: 'cfo@sedibeng.gov.za',
    name: 'M. Nkomo',
    title: 'CFO / MFMA Payment Gatekeeper',
    canApprovePayment: true,
    canDispatch: false,
    badge: 'MFMA Sec. 65 Signatory',
  },
  {
    id: 'PMU_ENGINEER',
    email: 'pmu@sedibeng.gov.za',
    name: 'Eng. T. Dlamini',
    title: 'PMU Technical Verification Engineer',
    canApprovePayment: true,
    canDispatch: true,
    badge: 'Technical QA & Dispatch',
  },
  {
    id: 'DISPATCH_OFFICER',
    email: 'dispatch@sedibeng.gov.za',
    name: 'L. Maseko',
    title: 'District Dispatch Officer',
    canApprovePayment: false,
    canDispatch: true,
    badge: 'Dispatch Only (Segregated)',
  },
  {
    id: 'EXEC_MAYOR',
    email: 'mayor@sedibeng.gov.za',
    name: 'Cllr. S. Mahlangu',
    title: 'Executive Mayor (Oversight)',
    canApprovePayment: false,
    canDispatch: false,
    badge: 'Read-Only Oversight',
  },
];

function SouthAfricanGovEmblem() {
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-label="Republic of South Africa Municipal Emblem">
      {/* Heraldic Shield & Rising Sun inspired institutional mark */}
      <circle cx="32" cy="14" r="7" fill="#FFB81C" />
      <path d="M18 14h28" stroke="#C59B27" strokeWidth="1.5" />
      <path
        d="M14 20h36v18c0 12-18 22-18 22S14 50 14 38V20z"
        fill="#005A32"
        stroke="#C59B27"
        strokeWidth="2.5"
      />
      {/* Stylized National Y-band inside shield */}
      <path d="M16 24l16 12 16-12" fill="none" stroke="#FFB81C" strokeWidth="3.5" />
      <path d="M32 36v20" stroke="#FFB81C" strokeWidth="3.5" />
      {/* Protea crown motif */}
      <path d="M24 31l8-6 8 6-8 4-8-4z" fill="#ffffff" />
    </svg>
  );
}

export default function App() {
  const [mode, setMode] = useState('DASHBOARD');
  const [activeRoleId, setActiveRoleId] = useState('CFO_GATEKEEPER');
  const [summary, setSummary] = useState(null);
  const [workOrders, setWorkOrders] = useState([]);
  const [crews, setCrews] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [whatsappNotifications, setWhatsappNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const activeRole = OFFICIAL_ROLES.find((r) => r.id === activeRoleId) || OFFICIAL_ROLES[0];

  const handleRoleSwitch = async (nextRoleId) => {
    setActiveRoleId(nextRoleId);
    const chosen = OFFICIAL_ROLES.find((r) => r.id === nextRoleId);
    if (!chosen) return;
    setAuthSession({ role: nextRoleId });
    try {
      const res = await api.login(chosen.email, 'Password123!');
      if (res?.token) setAuthSession({ token: res.token, role: nextRoleId });
    } catch {
      // Fallback to demo session header if offline
    }
  };

  useEffect(() => {
    // Issue a real signed HS256 JWT on initial load for the default CFO signatory
    handleRoleSwitch('CFO_GATEKEEPER');
  }, []);

  const loadAll = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const [sumRes, woRes, crewRes, certRes, waRes, auditRes] = await Promise.all([
        api.getSummary(),
        api.getWorkOrders(),
        api.getCrews(),
        api.getCertificates(),
        api.getWhatsAppNotifications(),
        api.getAuditLogs(60),
      ]);
      setSummary(sumRes);
      setWorkOrders(woRes.work_orders || []);
      setCrews(crewRes.crews || []);
      setCertificates(certRes.certificates || []);
      setWhatsappNotifications(waRes.notifications || []);
      setAuditLogs(auditRes.audit_logs || []);
    } catch (err) {
      setError(err.message || 'Unable to connect to Municipal Infrastructure Verification API');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all work orders, certificates, WhatsApp logs, and fraud holds to the official demonstration dataset?')) {
      return;
    }
    await api.resetDemo();
    await loadAll(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F4EF] text-[#1A1D1A]">
      {/* 1. Official South African Government Top Utility Strip (gov.za pattern) */}
      <div className="bg-[#1A1D1A] text-[#E5E5DF] text-[11px] border-b border-[#333633]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 bg-[#FFB81C]" />
            <span className="font-semibold tracking-wide uppercase">
              Official Local Government Service Delivery & Contractor Audit System
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#FFB81C] font-semibold">
              <PhoneCall className="w-3 h-3" />
              National Anti-Corruption Hotline: 0800 701 701
            </span>
            <span className="hidden sm:inline text-[#B8B8B0]">|</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[#D4D2C7]">
              <ShieldCheck className="w-3 h-3 text-[#4ADE80]" />
              MFMA Sec. 65 & POPIA Compliant
            </span>
          </div>
        </div>
      </div>

      {/* Thin Official Flag Rule */}
      <div className="sa-flag-ribbon" />

      {/* 2. Authentic White South African Departmental Masthead (CoGTA / National Treasury / gov.za style) */}
      <header className="bg-white border-b-2 border-[#C59B27]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Heraldic Emblem + Department Lockup */}
          <div className="flex items-center gap-3.5">
            <SouthAfricanGovEmblem />
            <div className="border-l-2 border-[#C59B27] pl-3.5">
              <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#005A32]">
                Republic of South Africa • Cooperative Governance & Traditional Affairs
              </div>
              <div className="font-gov-serif text-lg sm:text-xl font-black text-[#1A1D1A] leading-tight mt-0.5">
                Batho Pele InfraTrack
              </div>
              <div className="text-xs text-[#4B524D] font-medium">
                Municipal Infrastructure Support Agent (MISA) — External Contractor Proof-of-Work & SLA Portal
              </div>
            </div>
          </div>

          {/* MFMA Segregation-of-Duties Official Role Selector */}
          <div className="flex flex-wrap items-center gap-2.5 bg-[#F4F4EF] border border-[#D4D2C7] px-3 py-2 rounded-[3px]">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#005A32]">
              <UserCheck className="w-4 h-4" />
              <span>Signed-In Official:</span>
            </div>
            <select
              value={activeRoleId}
              onChange={(e) => handleRoleSwitch(e.target.value)}
              className="bg-white border border-[#B8B6AA] rounded-[2px] px-2.5 py-1 text-xs font-bold text-[#1A1D1A] focus:outline-none focus:border-[#005A32]"
            >
              {OFFICIAL_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.title}
                </option>
              ))}
            </select>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 bg-[#E8F2EC] text-[#005A32] border border-[#B7D6C4] rounded-[2px]">
              {activeRole.badge}
            </span>
          </div>
        </div>

        {/* 3. Solid SA Heritage Green Horizontal Navigation Bar (gov.za primary nav) */}
        <nav className="bg-[#005A32] text-white">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center overflow-x-auto">
              {[
                { id: 'DASHBOARD', label: 'PMU & Finance Gate', icon: LayoutDashboard },
                { id: 'FIELD', label: 'Contractor Field App (PWA)', icon: Smartphone },
                { id: 'RESIDENT', label: 'Resident Portal & Crowd-QA', icon: Users },
              ].map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`inline-flex items-center gap-2 px-4 sm:px-5 py-3 text-xs sm:text-sm font-bold tracking-wide transition cursor-pointer whitespace-nowrap border-b-4 ${
                      active
                        ? 'bg-[#003D22] text-white border-[#FFB81C]'
                        : 'text-[#DCECE3] border-transparent hover:bg-[#004A29] hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 py-1.5">
              <button
                type="button"
                onClick={() => loadAll(false)}
                title="Refresh live municipal data"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#004A29] hover:bg-[#003D22] text-white border border-[#2C7A56] rounded-[2px] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                title="Reset demonstration dataset"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#004A29] hover:bg-[#003D22] text-white border border-[#2C7A56] rounded-[2px] text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset Demo</span>
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-5">
        {error && (
          <div className="mb-4 p-4 bg-[#FDF2F2] border-l-4 border-[#A61C1C] border border-[#E5B4B4] text-[#7F1D1D] text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadAll(false)}
              className="px-3 py-1 bg-[#A61C1C] text-white text-xs font-bold rounded-[2px] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-24 text-center space-y-2">
            <RefreshCw className="w-7 h-7 text-[#005A32] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#3D423E]">
              Connecting to Municipal Infrastructure Verification Registry...
            </p>
          </div>
        ) : mode === 'DASHBOARD' ? (
          <ExecutiveDashboard
            summary={summary}
            workOrders={workOrders}
            crews={crews}
            certificates={certificates}
            whatsappNotifications={whatsappNotifications}
            auditLogs={auditLogs}
            activeRole={activeRole}
            onRefresh={() => loadAll(false)}
          />
        ) : mode === 'FIELD' ? (
          <FieldCrewMobile
            workOrders={workOrders}
            crews={crews}
            onRefresh={() => loadAll(false)}
          />
        ) : (
          <ResidentPortal onGlobalRefresh={() => loadAll(false)} />
        )}
      </main>

      {/* 4. Official gov.za Government Institutional Footer */}
      <footer className="bg-[#003D22] text-[#DCECE3] border-t-4 border-[#C59B27] mt-8">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <div className="font-gov-serif font-bold text-white text-sm mb-1.5">
              Batho Pele Principles — People First
            </div>
            <p className="text-[#B7D6C4] leading-relaxed">
              Consultation • Service Standards • Access • Courtesy • Information • Openness & Transparency • Redress • Value for Money.
            </p>
          </div>
          <div>
            <div className="font-gov-serif font-bold text-white text-sm mb-1.5">
              Statutory & Audit Compliance
            </div>
            <p className="text-[#B7D6C4] leading-relaxed">
              Aligned with MFMA Section 65 (30-Day Verified Payouts), National Treasury CSD Tax Pin Checks, mSCOA Vote Mapping, CIDB Grading, and POPIA Act 4 of 2013.
            </p>
          </div>
          <div>
            <div className="font-gov-serif font-bold text-white text-sm mb-1.5">
              Report Fraud & Ghost Contracting
            </div>
            <p className="text-[#B7D6C4] leading-relaxed">
              National Anti-Corruption Hotline: <b className="text-[#FFB81C]">0800 701 701</b> (Toll-Free)
              <br />
              Special Investigating Unit (SIU) & Auditor-General South Africa (AGSA) Audit Pack Ready.
            </p>
          </div>
        </div>
        <div className="bg-[#002B18] border-t border-[#1A593C] py-2.5 px-4 text-center text-[11px] text-[#9BC4AE]">
          © {new Date().getFullYear()} Republic of South Africa • Municipal Infrastructure Proof-of-Work & Contractor Accountability Portal
        </div>
      </footer>
    </div>
  );
}
