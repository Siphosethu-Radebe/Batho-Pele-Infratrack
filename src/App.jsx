import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  RotateCcw,
  PhoneCall,
  UserCheck,
  ChevronRight,
  Search,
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

  const activeRole = OFFICIAL_ROLES.find((r) => r.id === activeRoleId) || OFFICIAL_ROLES[0];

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
      if (res?.token) setAuthSession({ token: res.token, role: nextRoleId });
    } catch {
      // Fallback to demo session header if offline
    }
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
    <div className="gov-portal-shell min-h-screen flex flex-col bg-[#F4F6F8] text-[#1A1F2B]">
      {/* SANRAL Signature Orange + Asphalt + SA Green Ribbon */}
      <div className="sa-flag-ribbon" />

      {/* 1. SANRAL-Style Top Utility & Accessibility Strip */}
      <div className="bg-[#1A1F2B] text-[#D8DFE6] text-[11px]">
        <div className="max-w-[1260px] mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <a href="#main-content" className="underline hover:text-[#F26522] font-medium">
              Skip to main content
            </a>
            <span className="text-[#4B5568]">|</span>
            <span className="font-bold text-white">South African National Infrastructure Portal</span>
            <span className="text-[#4B5568] hidden sm:inline">|</span>
            <span className="hidden sm:inline text-[#9AA5B4]">
              Building South Africa Through Verified Infrastructure • Data-Free Ready
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1" aria-label="Text size">
              <span className="text-[#9AA5B4] mr-0.5">Text size:</span>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(90, s - 8))}
                className="px-1.5 py-0.5 border border-[#3E4758] bg-[#2B3242] hover:bg-[#F26522] text-white font-bold text-[10px] cursor-pointer"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale(100)}
                className="px-1.5 py-0.5 border border-[#3E4758] bg-[#2B3242] hover:bg-[#F26522] text-white font-bold text-[10px] cursor-pointer"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(116, s + 8))}
                className="px-1.5 py-0.5 border border-[#3E4758] bg-[#2B3242] hover:bg-[#F26522] text-white font-bold text-[10px] cursor-pointer"
              >
                A+
              </button>
            </div>
            <span className="text-[#4B5568] hidden md:inline">|</span>
            <span className="hidden md:inline-flex items-center gap-1 font-bold text-[#F26522]">
              <PhoneCall className="w-3 h-3" />
              Anti-Corruption Hotline: 0800 701 701
            </span>
          </div>
        </div>
      </div>

      {/* 2. Clean White SANRAL Corporate Masthead */}
      <header className="bg-white border-b border-[#D8DFE6] shadow-2xs">
        <div className="max-w-[1260px] mx-auto px-4 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo.svg"
              alt="Batho Pele InfraTrack — South African Infrastructure Mark"
              className="w-15 h-15 sm:w-16 sm:h-16 object-contain shrink-0"
            />
            <div className="border-l-2 border-[#F26522] pl-3.5">
              <div className="font-gov-serif text-lg sm:text-xl font-black tracking-tight text-[#1A1F2B] leading-none">
                BATHO PELE <span className="text-[#F26522]">INFRATRACK</span>
              </div>
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#525D6E] mt-1">
                Municipal &amp; SOE Infrastructure Verification Agency
              </div>
              <div className="text-[11px] text-[#007A4D] font-bold mt-0.5">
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
                className="border border-[#C5CFD9] bg-white px-2.5 py-1.5 text-xs w-48 sm:w-56 focus:outline-none focus:border-[#F26522]"
              />
              <button
                type="submit"
                className="bg-[#F26522] hover:bg-[#D45012] text-white px-3.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Search className="w-3.5 h-3.5" />
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 bg-[#F4F6F8] border border-[#D8DFE6] px-2.5 py-1.5 text-xs">
              <UserCheck className="w-3.5 h-3.5 text-[#F26522] shrink-0" />
              <span className="font-bold text-[#1A1F2B] text-[11px]">Official Role:</span>
              <select
                value={activeRoleId}
                onChange={(e) => handleRoleSwitch(e.target.value)}
                className="bg-white border border-[#C5CFD9] px-2 py-0.5 text-xs font-bold text-[#1A1F2B] focus:outline-none focus:border-[#F26522]"
              >
                {OFFICIAL_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.title})
                  </option>
                ))}
              </select>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-[#FFF3EC] text-[#D45012] border border-[#FBC9B0]">
                {activeRole.badge}
              </span>
            </div>
          </div>
        </div>

        {/* 3. SANRAL Asphalt Dark Navigation Bar with Signature Orange Active Highlight */}
        <nav className="bg-[#1A1F2B] text-white border-b-4 border-b-[#F26522]">
          <div className="max-w-[1260px] mx-auto px-4 flex flex-wrap items-center justify-between">
            <div className="flex items-stretch overflow-x-auto divide-x divide-[#2E3647]">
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
                        ? 'bg-[#F26522] text-white'
                        : 'text-[#E5EAF0] hover:bg-[#2B3242] hover:text-white'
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
                onClick={() => loadAll(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2B3242] hover:bg-[#F26522] text-white border border-[#3E4758] text-[11px] font-bold cursor-pointer transition"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2B3242] hover:bg-[#F26522] text-white border border-[#3E4758] text-[11px] font-bold cursor-pointer transition"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Demo
              </button>
            </div>
          </div>
        </nav>

        {/* 4. Crisp Breadcrumb Strip */}
        <div className="bg-white border-b border-[#E5EAF0]">
          <div className="max-w-[1260px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525D6E]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode('DASHBOARD')}
                className="text-[#F26522] underline font-bold cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#9AA5B4]" />
              <span>Contractor Proof-of-Work &amp; SLA</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#9AA5B4]" />
              <span className="font-bold text-[#1A1F2B]">{currentBreadcrumb}</span>
            </div>
            <div className="text-[11px] font-bold text-[#007A4D] hidden md:block">
              MFMA Sec. 65 • National Treasury CSD • POPIA Compliant
            </div>
          </div>
        </div>
      </header>

      {/* 5. Live SANRAL-Style Operations Ticker */}
      <div className="max-w-[1260px] w-full mx-auto px-4 pt-4">
        <div className="bg-white border border-[#D8DFE6] border-l-4 border-l-[#F26522] text-xs text-[#1A1F2B] flex items-center overflow-hidden">
          <div className="bg-[#F26522] text-white px-3 py-2 font-extrabold uppercase tracking-wider text-[10px] flex items-center gap-1.5 shrink-0 z-10">
            <span className="keep-circle w-2 h-2 rounded-full bg-white animate-ping" />
            <span>LIVE OPS</span>
          </div>
          <div className="flex-1 overflow-hidden py-2">
            <div className="gov-ticker-track gap-10 px-4 text-xs font-semibold">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-10 shrink-0">
                  <span className="text-[#C81E1E] font-bold">
                    ● GHOST-BILLING BLOCKED: R {(summary?.kpis?.blocked_fraud_zar || 82700).toLocaleString('en-ZA')} frozen by 20m GPS &amp; SHA-256 Gate
                  </span>
                  <span className="text-[#1A1F2B]">
                    ● 20m STRICT GEOFENCE ACTIVE across {summary?.wards?.length || 8} Wards &amp; SANRAL / SOE Corridors
                  </span>
                  <span className="text-[#007A4D] font-bold">
                    ● MFMA SEC. 65: {certificates.length} Completion Certificates issued with 10% Defects Retention
                  </span>
                  <span className="text-[#D45012] font-bold">
                    ● WHATSAPP BRIDGE: {whatsappNotifications.length} Verified Before/After Proof Cards sent to Ward Councillors
                  </span>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMode('RESIDENT')}
            className="bg-[#FFF3EC] hover:bg-[#FFE4D4] border-l border-[#D8DFE6] px-3 py-2 text-[#D45012] font-extrabold cursor-pointer shrink-0 text-[11px]"
          >
            Report / Track Case →
          </button>
        </div>
      </div>

      {/* 6. Clean White Institutional Content Sheet */}
      <main id="main-content" className="flex-1 max-w-[1260px] w-full mx-auto px-4 py-4">
        <div className="bg-white border border-[#D8DFE6] p-4 sm:p-6 shadow-xs">
          {error && (
            <div className="mb-4 p-3.5 bg-[#FEF2F2] border border-[#FECACA] border-l-4 border-l-[#C81E1E] text-[#991B1B] text-xs flex items-center justify-between">
              <span className="font-semibold">{error}</span>
              <button
                type="button"
                onClick={() => loadAll(false)}
                className="px-3 py-1 bg-[#C81E1E] text-white text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-[#F26522] animate-spin mx-auto" />
              <p className="text-sm font-semibold text-[#525D6E]">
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
            />
          ) : mode === 'FIELD' ? (
            <FieldCrewMobile
              workOrders={workOrders}
              crews={crews}
              onRefresh={() => loadAll(false)}
            />
          ) : (
            <ResidentPortal
              initialTrackQuery={globalSearch.toUpperCase().startsWith('BP-') ? globalSearch : ''}
              onGlobalRefresh={() => loadAll(false)}
            />
          )}
        </div>
      </main>

      {/* 7. SANRAL Asphalt & Orange Institutional Footer */}
      <footer className="mt-8">
        <div className="sa-flag-ribbon" />
        <div className="bg-[#1A1F2B] text-[#E5EAF0] border-t-4 border-[#F26522]">
          <div className="max-w-[1260px] mx-auto px-4 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#2E3647] pb-1.5 mb-2.5">
                Batho Pele InfraTrack
              </h4>
              <p className="text-[#9AA5B4] leading-relaxed">
                External contractor proof-of-work and SLA enforcement platform designed for South African District/Local Municipalities, SANRAL corridors, Rand Water, and Eskom subcontractors.
              </p>
            </div>

            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#2E3647] pb-1.5 mb-2.5">
                Services for Residents
              </h4>
              <ul className="space-y-1.5 text-[#9AA5B4]">
                <li>
                  <button type="button" onClick={() => setMode('RESIDENT')} className="hover:text-[#F26522] underline cursor-pointer">
                    Report a Pothole, Burst Pipe or Streetlight
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setMode('RESIDENT')} className="hover:text-[#F26522] underline cursor-pointer">
                    Track My Case Number (BP-2026)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setMode('RESIDENT')} className="hover:text-[#F26522] underline cursor-pointer">
                    Crowd-Verify Contractor Repair Quality
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#2E3647] pb-1.5 mb-2.5">
                Statutory Compliance
              </h4>
              <ul className="space-y-1.5 text-[#9AA5B4]">
                <li>• MFMA Act 56 of 2003 (Section 65 Payouts)</li>
                <li>• National Treasury CSD &amp; SARS Tax Pin Gate</li>
                <li>• mSCOA Financial Segment Mapping</li>
                <li>• POPIA Act 4 of 2013 Data Protection</li>
              </ul>
            </div>

            <div>
              <h4 className="font-gov-serif font-bold text-white uppercase tracking-wider text-[11px] border-b border-[#2E3647] pb-1.5 mb-2.5">
                National Hotlines
              </h4>
              <ul className="space-y-1.5 text-[#9AA5B4]">
                <li>
                  Anti-Corruption Hotline: <b className="text-[#F26522]">0800 701 701</b>
                </li>
                <li>
                  Presidential Hotline: <b className="text-white">17737</b>
                </li>
                <li>
                  SIU Whistleblower Desk: <b className="text-white">0800 037 774</b>
                </li>
                <li className="text-[11px] text-[#788496] pt-1">
                  POPIA SA Data Residency (af-south-1)
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-[#11151E] border-t border-[#262D3D] py-3 px-4">
            <div className="max-w-[1260px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8B97A8]">
              <span>© {new Date().getFullYear()} Batho Pele InfraTrack • Republic of South Africa Infrastructure Verification Portal</span>
              <span>Building South Africa Through Verified Roads, Water &amp; Public Lighting</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
