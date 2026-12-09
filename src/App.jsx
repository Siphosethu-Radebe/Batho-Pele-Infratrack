import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  RotateCcw,
  PhoneCall,
  UserCheck,
  ChevronRight,
  Search,
  ShieldCheck,
  Radio,
  X,
  Lock,
  LogOut,
} from 'lucide-react';
import { api, setAuthSession } from './api.js';
import ExecutiveDashboard from './components/ExecutiveDashboard.jsx';
import FieldCrewMobile from './components/FieldCrewMobile.jsx';
import ResidentPortal from './components/ResidentPortal.jsx';
import CertificateVerifierModal from './components/CertificateVerifierModal.jsx';
import OfficialLoginModal from './components/OfficialLoginModal.jsx';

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

export default function App() {
  const [mode, setMode] = useState('DASHBOARD');
  const [activeRoleId, setActiveRoleId] = useState('CFO_GATEKEEPER');
  const [fontScale, setFontScale] = useState(100);
  const [globalSearch, setGlobalSearch] = useState('');
  const [summary, setSummary] = useState(null);
  const [workOrders, setWorkOrders] = useState([]);
  const [crews, setCrews] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [whatsappNotifications, setWhatsappNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [verifierOpen, setVerifierOpen] = useState(false);
  const [verifierQuery, setVerifierQuery] = useState('');
  const [sseConnected, setSseConnected] = useState(false);
  const [liveToast, setLiveToast] = useState(null);
  const [runtimeConfig, setRuntimeConfig] = useState(null);
  const [lockoutPreview, setLockoutPreview] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [signedInUser, setSignedInUser] = useState(null);
  const toastTimerRef = useRef(null);
  const refreshDebounceRef = useRef(null);

  const serverLockout = Boolean(runtimeConfig?.production_lockout);
  const effectiveLockout = serverLockout || lockoutPreview;
  const activeRole =
    signedInUser
      ? OFFICIAL_ROLES.find((r) => r.id === signedInUser.role) || {
          id: signedInUser.role,
          name: signedInUser.name,
          title: signedInUser.title,
          badge: signedInUser.badge,
          canApprovePayment: signedInUser.canApprovePayment,
          canDispatch: signedInUser.canDispatch,
        }
      : OFFICIAL_ROLES.find((r) => r.id === activeRoleId) || OFFICIAL_ROLES[0];

  useEffect(() => {
    api
      .getRuntimeConfig()
      .then((cfg) => {
        setRuntimeConfig(cfg);
        if (cfg?.production_lockout) {
          api
            .getAuthMe()
            .then((me) => {
              if (me?.user) setSignedInUser(me.user);
              else setLoginModalOpen(true);
            })
            .catch(() => setLoginModalOpen(true));
        }
      })
      .catch(() => {});
  }, []);

  const openCertificateVerifier = useCallback((certNumber = '') => {
    setVerifierQuery(certNumber || '');
    setVerifierOpen(true);
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const verifyParam = params.get('verify');
      if (verifyParam) {
        setVerifierQuery(verifyParam);
        setVerifierOpen(true);
      }
    } catch {
      // Ignore malformed URL params
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
  }, [fontScale]);

  const handleRoleSwitch = async (nextRoleId) => {
    setActiveRoleId(nextRoleId);
    const chosen = OFFICIAL_ROLES.find((r) => r.id === nextRoleId);
    if (!chosen) return;
    setAuthSession({ role: nextRoleId });
    try {
      const res = await api.login(chosen.email, 'Password123!');
      if (res?.token) {
        setAuthSession({ token: res.token, role: nextRoleId });
        if (res.user) setSignedInUser(res.user);
      }
    } catch {
      // Fallback to demo session header if offline
    }
  };

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore offline logout error
    }
    setAuthSession({ token: '' });
    setSignedInUser(null);
    if (effectiveLockout) setLoginModalOpen(true);
  };

  useEffect(() => {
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

  // Real-time Server-Sent Events stream across PMU, Field App, and Resident Portal
  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const es = new EventSource('/api/events');

    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    const EVENT_LABELS = {
      RESIDENT_FAULT_REPORTED: (p) => `New resident fault logged: ${p?.case_number || p?.work_order_id || 'Update'}`,
      WORK_ORDER_CREATED: (p) => `Work order created: ${p?.work_order_id || ''}`,
      CONTRACTOR_DISPATCHED: (p) => `Contractor dispatched to ${p?.work_order_id || 'job'} (${p?.crew_name || 'Crew'})`,
      EVIDENCE_SUBMITTED: (p) =>
        p?.fraud_detected
          ? `Fraud Gate BLOCKED ${p?.work_order_id}: Ghost-billing violation detected`
          : `Live GPS proof submitted for ${p?.work_order_id || 'work order'}`,
      CERTIFICATE_ISSUED: (p) => `MFMA Certificate ${p?.cert_number || ''} issued & Councillor WhatsApp sent`,
      FRAUD_ESCALATED_SIU: (p) => `SIU Escalation triggered on ${p?.work_order_id || 'claim'}`,
      RETENTION_UPDATED: (p) => `10% Retention updated (${p?.retention_status || ''}) on ${p?.cert_number || ''}`,
      RESIDENT_QA_VERDICT: (p) => `Resident Crowd-QA (${p?.verdict || ''}) recorded on ${p?.work_order_id || ''}`,
      CREW_STATUS_UPDATED: (p) => `Contractor ${p?.crew_name || ''} status updated to ${p?.status || ''}`,
    };

    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (!msg || msg.type === 'CONNECTED') {
          setSseConnected(true);
          return;
        }
        const formatter = EVENT_LABELS[msg.type];
        const summaryText =
          msg.payload?.summary ||
          (formatter ? formatter(msg.payload) : `Live registry update: ${msg.type}`);
        const isAlert =
          msg.type === 'FRAUD_ESCALATED_SIU' ||
          msg.type === 'CONTRACTOR_STATUS_CHANGED' ||
          (msg.type === 'EVIDENCE_SUBMITTED' && msg.payload?.fraud_detected) ||
          (msg.type === 'RESIDENT_QA_VERDICT' && msg.payload?.verdict === 'DISPUTE_QUALITY');

        setLiveToast({ text: summaryText, isAlert, at: new Date().toLocaleTimeString('en-ZA') });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setLiveToast(null), 6500);

        if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
        refreshDebounceRef.current = setTimeout(() => {
          loadAll(false);
        }, 350);
      } catch {
        // Ignore malformed SSE payload
      }
    };

    return () => {
      es.close();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
    };
  }, [loadAll]);

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all work orders, certificates, WhatsApp logs, and fraud holds to the official demonstration dataset?')) {
      return;
    }
    await api.resetDemo();
    await loadAll(false);
  };

  const handleQuickPortalSearch = (e) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    if (globalSearch.trim().toUpperCase().startsWith('BP-')) {
      setMode('RESIDENT');
    } else {
      setMode('DASHBOARD');
    }
  };

  const currentBreadcrumb =
    mode === 'DASHBOARD'
      ? 'PMU & Finance Gate (Contractor Proof-of-Work)'
      : mode === 'FIELD'
      ? 'Contractor Field Application (20m GPS & Live Camera)'
      : 'Services for Residents (Report Faults & Track Case Numbers)';

  return (
    <div className="gov-portal-shell min-h-screen flex flex-col bg-[#F5F7FA] text-[#0F172A]">
      {/* 1. Clean SANRAL Corporate Navy Top Utility Bar */}
      <div className="bg-[#00284E] text-[#CBD5E1] text-[11px]">
        <div className="max-w-[1260px] mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <a href="#main-content" className="underline hover:text-white font-medium">
              Skip to main content
            </a>
            <span className="text-[#3B628A]">|</span>
            <span className="font-semibold text-white">South African National Infrastructure Portal</span>
            <span className="text-[#3B628A] hidden sm:inline">|</span>
            <span className="hidden sm:inline text-[#94B3D3]">
              Building South Africa Through Verified Infrastructure • Data-Free Ready
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1" aria-label="Text size">
              <span className="text-[#94B3D3] mr-0.5">Text size:</span>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(90, s - 8))}
                className="px-1.5 py-0.5 border border-[#2B547E] bg-[#003A70] hover:bg-[#0066B3] text-white font-bold text-[10px] cursor-pointer"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale(100)}
                className="px-1.5 py-0.5 border border-[#2B547E] bg-[#003A70] hover:bg-[#0066B3] text-white font-bold text-[10px] cursor-pointer"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(116, s + 8))}
                className="px-1.5 py-0.5 border border-[#2B547E] bg-[#003A70] hover:bg-[#0066B3] text-white font-bold text-[10px] cursor-pointer"
              >
                A+
              </button>
            </div>
            <span className="text-[#3B628A] hidden md:inline">|</span>
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 border text-[10px] font-mono font-bold ${
                sseConnected
                  ? 'bg-[#003A70] border-[#245C91] text-[#93C5FD]'
                  : 'bg-[#1E293B] border-[#334155] text-[#94A3B8]'
              }`}
              title="Real-time Server-Sent Events live stream"
            >
              <Radio className={`w-3 h-3 ${sseConnected ? 'text-[#38BDF8]' : 'text-[#64748B]'}`} />
              {sseConnected ? 'LIVE SSE' : 'SYNCING'}
            </span>
            {!serverLockout && (
              <button
                type="button"
                onClick={() => setLockoutPreview((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 border text-[10px] font-mono font-bold cursor-pointer transition ${
                  lockoutPreview
                    ? 'bg-[#C81E1E] border-[#FCA5A5] text-white'
                    : 'bg-[#003A70] border-[#245C91] text-[#E2EDF7] hover:bg-[#0066B3]'
                }`}
                title="Toggle Production Lockout Mode (hides Demo Role switcher, Reset Demo & Field fraud-bypass switches)"
              >
                <Lock className="w-2.5 h-2.5" />
                {lockoutPreview ? 'PROD LOCKOUT ON' : 'DEMO MODE'}
              </button>
            )}
            <span className="text-[#3B628A] hidden md:inline">|</span>
            <span className="hidden md:inline-flex items-center gap-1 font-semibold text-white">
              <PhoneCall className="w-3 h-3 text-[#60A5FA]" />
              Anti-Corruption Hotline: 0800 701 701
            </span>
          </div>
        </div>
      </div>

      {/* 2. Pure White SANRAL Corporate Masthead */}
      <header className="bg-white border-b border-[#DCE3EC] shadow-2xs">
        <div className="max-w-[1260px] mx-auto px-4 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo.svg"
              alt="Batho Pele InfraTrack Logo"
              className="w-14 h-14 object-contain shrink-0"
            />
            <div className="border-l-2 border-[#003A70] pl-3.5">
              <div className="font-gov-serif text-lg sm:text-xl font-extrabold tracking-tight text-[#003A70] leading-none">
                BATHO PELE <span className="text-[#0066B3]">INFRATRACK</span>
              </div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#475569] mt-1">
                Municipal &amp; SOE Infrastructure Verification Portal
              </div>
              <div className="text-[11px] text-[#64748B] font-medium mt-0.5">
                Building South Africa Through Verified Roads, Water &amp; Public Lighting
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <form onSubmit={handleQuickPortalSearch} className="flex items-stretch">
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search Case # or Work Order..."
                className="border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs w-48 sm:w-56 focus:outline-none focus:border-[#0066B3]"
              />
              <button
                type="submit"
                className="bg-[#003A70] hover:bg-[#0066B3] text-white px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Search className="w-3.5 h-3.5" />
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 bg-[#F8FAFC] border border-[#DCE3EC] px-2.5 py-1.5 text-xs">
              <UserCheck className="w-3.5 h-3.5 text-[#0066B3] shrink-0" />
              {effectiveLockout ? (
                <>
                  <span className="font-bold text-[#0F172A] text-xs">
                    {signedInUser ? `${signedInUser.name} (${signedInUser.title})` : 'Not Signed In'}
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 bg-[#EDF4FA] text-[#003A70] border border-[#C8DDF0]">
                    {signedInUser ? 'SIGNED JWT ✓' : 'LOCKED'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-[10px] font-bold cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    Official Sign-In
                  </button>
                  {signedInUser && (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-[10px] font-bold cursor-pointer"
                      title="Sign out"
                    >
                      <LogOut className="w-3 h-3" />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <span className="font-semibold text-[#334155] text-[11px]">Official Role:</span>
                  <select
                    value={activeRoleId}
                    onChange={(e) => handleRoleSwitch(e.target.value)}
                    className="bg-white border border-[#CBD5E1] px-2 py-0.5 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0066B3]"
                  >
                    {OFFICIAL_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.title})
                      </option>
                    ))}
                  </select>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 bg-[#EDF4FA] text-[#003A70] border border-[#C8DDF0]">
                    {activeRole.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-[10px] font-bold cursor-pointer"
                    title="Open Official gov.za JWT & Microsoft Entra ID Sign-In Gate"
                  >
                    <Lock className="w-3 h-3" />
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 3. Classic SANRAL Corporate Blue Navigation Bar */}
        <nav className="bg-[#003A70] text-white border-b-3 border-b-[#0066B3]">
          <div className="max-w-[1260px] mx-auto px-4 flex flex-wrap items-center justify-between">
            <div className="flex items-stretch overflow-x-auto divide-x divide-[#144E85]">
              {[
                { id: 'DASHBOARD', label: 'PMU & Finance Gate' },
                { id: 'FIELD', label: 'Contractor Field App (PWA)' },
                { id: 'RESIDENT', label: 'Services for Residents (Report & Track)' },
              ].map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`px-4 sm:px-5 py-3 text-xs sm:text-[13px] font-bold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0066B3] text-white'
                        : 'text-[#E2EDF7] hover:bg-[#004C8C] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 py-1.5">
              <button
                type="button"
                onClick={() => openCertificateVerifier('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0066B3] hover:bg-[#0284C7] text-white border border-[#38BDF8]/40 text-[11px] font-bold cursor-pointer transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Verify Certificate
              </button>
              <button
                type="button"
                onClick={() => loadAll(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#00284E] hover:bg-[#0066B3] text-white border border-[#245C91] text-[11px] font-semibold cursor-pointer transition"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              {!effectiveLockout && (
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#00284E] hover:bg-[#0066B3] text-white border border-[#245C91] text-[11px] font-semibold cursor-pointer transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Demo
                </button>
              )}
            </div>
          </div>
        </nav>

        {/* 4. Clean Breadcrumb Strip */}
        <div className="bg-white border-b border-[#E2E8F0]">
          <div className="max-w-[1260px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode('DASHBOARD')}
                className="text-[#0066B3] hover:underline font-semibold cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span>Contractor Proof-of-Work &amp; SLA</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span className="font-bold text-[#0F172A]">{currentBreadcrumb}</span>
            </div>
            <div className="text-[11px] font-semibold text-[#003A70] hidden md:block">
              MFMA Sec. 65 • National Treasury CSD • POPIA Compliant
            </div>
          </div>
        </div>
      </header>

      {/* 5. Calm Corporate Live Operations Ticker */}
      <div className="max-w-[1260px] w-full mx-auto px-4 pt-4">
        <div className="bg-white border border-[#DCE3EC] border-l-4 border-l-[#0066B3] text-xs text-[#1E293B] flex items-center overflow-hidden">
          <div className="bg-[#003A70] text-white px-3 py-2 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5 shrink-0 z-10">
            <span className="keep-circle w-2 h-2 rounded-full bg-[#38BDF8] animate-ping" />
            <span>LIVE FEED</span>
          </div>
          <div className="flex-1 overflow-hidden py-2">
            <div className="gov-ticker-track gap-10 px-4 text-xs font-medium">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-10 shrink-0">
                  <span className="text-[#B91C1C] font-semibold">
                    ● Ghost-Billing Blocked: R {(summary?.kpis?.blocked_fraud_zar || 82700).toLocaleString('en-ZA')} frozen by 20m GPS &amp; SHA-256 Gate
                  </span>
                  <span className="text-[#003A70] font-semibold">
                    ● 20m Strict Geofence Active across {summary?.wards?.length || 8} Wards &amp; SANRAL / SOE Corridors
                  </span>
                  <span className="text-[#15803D] font-semibold">
                    ● MFMA Sec. 65: {certificates.length} Completion Certificates issued with 10% Defects Retention
                  </span>
                  <span className="text-[#0066B3] font-semibold">
                    ● WhatsApp Bridge: {whatsappNotifications.length} Verified Proof Cards dispatched to Ward Councillors
                  </span>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMode('RESIDENT')}
            className="bg-[#EDF4FA] hover:bg-[#DCEBFA] border-l border-[#DCE3EC] px-3 py-2 text-[#003A70] font-bold cursor-pointer shrink-0 text-[11px]"
          >
            Report / Track Case →
          </button>
        </div>
      </div>

      {/* 6. Clean White Corporate Content Sheet */}
      <main id="main-content" className="flex-1 max-w-[1260px] w-full mx-auto px-4 py-4">
        <div className="bg-white border border-[#DCE3EC] p-4 sm:p-6 shadow-2xs">
          {error && (
            <div className="mb-4 p-3.5 bg-[#FEF2F2] border border-[#FECACA] border-l-4 border-l-[#B91C1C] text-[#991B1B] text-xs flex items-center justify-between">
              <span className="font-semibold">{error}</span>
              <button
                type="button"
                onClick={() => loadAll(false)}
                className="px-3 py-1 bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-[#0066B3] animate-spin mx-auto" />
              <p className="text-sm font-semibold text-[#475569]">
                Loading South African Infrastructure Verification Registry...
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
              initialSearch={globalSearch}
              onRefresh={() => loadAll(false)}
              onOpenVerifier={openCertificateVerifier}
              onCloseVerifier={() => setVerifierOpen(false)}
            />
          ) : mode === 'FIELD' ? (
            <FieldCrewMobile
              workOrders={workOrders}
              crews={crews}
              productionLockout={effectiveLockout}
              onRefresh={() => loadAll(false)}
            />
          ) : (
            <ResidentPortal
              initialTrackQuery={globalSearch.toUpperCase().startsWith('BP-') ? globalSearch : ''}
              onGlobalRefresh={() => loadAll(false)}
              onOpenVerifier={openCertificateVerifier}
            />
          )}
        </div>
      </main>

      {/* 7. Clean SANRAL Corporate Navy Footer */}
      <footer className="mt-8">
        <div className="sa-flag-ribbon" />
        <div className="bg-[#003A70] text-[#E2EDF7]">
          <div className="max-w-[1260px] mx-auto px-4 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#1A548A] pb-1.5 mb-2.5">
                Batho Pele InfraTrack
              </h4>
              <p className="text-[#BFD6EC] leading-relaxed">
                External contractor proof-of-work and SLA enforcement platform for South African Municipalities, SANRAL corridors, Rand Water, and Eskom subcontractors.
              </p>
            </div>

            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#1A548A] pb-1.5 mb-2.5">
                Services for Residents
              </h4>
              <ul className="space-y-1.5 text-[#BFD6EC]">
                <li>
                  <button type="button" onClick={() => setMode('RESIDENT')} className="hover:text-white underline cursor-pointer">
                    Report a Pothole, Burst Pipe or Streetlight
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setMode('RESIDENT')} className="hover:text-white underline cursor-pointer">
                    Track My Case Number (BP-2026)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setMode('RESIDENT')} className="hover:text-white underline cursor-pointer">
                    Crowd-Verify Contractor Repair Quality
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#1A548A] pb-1.5 mb-2.5">
                Statutory Compliance
              </h4>
              <ul className="space-y-1.5 text-[#BFD6EC]">
                <li>• MFMA Act 56 of 2003 (Section 65 Payouts)</li>
                <li>• National Treasury CSD &amp; SARS Tax Pin Gate</li>
                <li>• mSCOA Financial Segment Mapping</li>
                <li>• POPIA Act 4 of 2013 Data Protection</li>
              </ul>
            </div>

            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#1A548A] pb-1.5 mb-2.5">
                National Hotlines
              </h4>
              <ul className="space-y-1.5 text-[#BFD6EC]">
                <li>
                  Anti-Corruption Hotline: <b className="text-white">0800 701 701</b>
                </li>
                <li>
                  Presidential Hotline: <b className="text-white">17737</b>
                </li>
                <li>
                  SIU Whistleblower Desk: <b className="text-white">0800 037 774</b>
                </li>
                <li className="text-[11px] text-[#94B3D3] pt-1">
                  POPIA SA Data Residency (af-south-1)
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-[#00284E] border-t border-[#144675] py-3 px-4">
            <div className="max-w-[1260px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94B3D3]">
              <span>© {new Date().getFullYear()} Batho Pele InfraTrack • Republic of South Africa Infrastructure Verification Portal</span>
              <span>Building South Africa Through Verified Roads, Water &amp; Public Lighting</span>
            </div>
          </div>
        </div>
      </footer>
      {/* Public Cryptographic Certificate Verifier Modal */}
      <CertificateVerifierModal
        open={verifierOpen}
        initialQuery={verifierQuery}
        onClose={() => setVerifierOpen(false)}
      />

      {/* Official gov.za JWT & Microsoft Entra ID Sign-In Gate */}
      <OfficialLoginModal
        open={loginModalOpen}
        productionLockout={effectiveLockout && !signedInUser}
        ssoStatus={runtimeConfig?.sso}
        onClose={() => setLoginModalOpen(false)}
        onAuthenticated={(user) => {
          setSignedInUser(user);
          if (user?.role) setActiveRoleId(user.role);
          loadAll(false);
        }}
      />

      {/* Real-Time Live SSE Toast Banner */}
      {liveToast && (
        <div
          className={`fixed bottom-4 right-4 z-[1200] max-w-md bg-white border-2 shadow-xl px-4 py-3 flex items-start gap-3 text-xs ${
            liveToast.isAlert
              ? 'border-[#C81E1E] border-l-6 border-l-[#C81E1E]'
              : 'border-[#003A70] border-l-6 border-l-[#0066B3]'
          }`}
        >
          <Radio
            className={`w-4 h-4 shrink-0 mt-0.5 ${liveToast.isAlert ? 'text-[#C81E1E]' : 'text-[#0066B3]'}`}
          />
          <div className="flex-1">
            <div className="font-bold uppercase tracking-wider text-[10px] text-[#475569]">
              Live Registry Event • {liveToast.at}
            </div>
            <div className="font-semibold text-[#0F172A] mt-0.5">{liveToast.text}</div>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
