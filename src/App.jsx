import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Menu,
  X,
  RefreshCw,
  Search,
  ShieldCheck,
  Lock,
  LogOut,
  Bell,
  RotateCcw,
  LayoutDashboard,
  Award,
  Users,
  Smartphone,
  MessageSquare,
  Settings,
  Download,
  Printer,
  Play,
  ChevronDown,
} from 'lucide-react';
import { api, setAuthSession } from './api.js';
import ExecutiveDashboard from './components/ExecutiveDashboard.jsx';
import FieldCrewMobile from './components/FieldCrewMobile.jsx';
import ResidentPortal from './components/ResidentPortal.jsx';
import CertificateVerifierModal from './components/CertificateVerifierModal.jsx';
import OfficialLoginModal from './components/OfficialLoginModal.jsx';
import MayCoBriefModal from './components/MayCoBriefModal.jsx';

export const OFFICIAL_ROLES = [
  {
    id: 'PMU_ENGINEER',
    email: 'pmu@sedibeng.gov.za',
    name: 'Eng. T. Dlamini',
    title: 'Engineer',
    canApprovePayment: true,
    canDispatch: true,
    badge: 'Engineering',
  },
  {
    id: 'CFO_GATEKEEPER',
    email: 'cfo@sedibeng.gov.za',
    name: 'M. Nkomo',
    title: 'CFO',
    canApprovePayment: true,
    canDispatch: false,
    badge: 'Finance',
  },
  {
    id: 'DISPATCH_OFFICER',
    email: 'dispatch@sedibeng.gov.za',
    name: 'L. Maseko',
    title: 'Dispatcher',
    canApprovePayment: false,
    canDispatch: true,
    badge: 'Dispatch',
  },
  {
    id: 'EXEC_MAYOR',
    email: 'mayor@sedibeng.gov.za',
    name: 'Cllr. S. Mahlangu',
    title: 'Mayor',
    canApprovePayment: false,
    canDispatch: false,
    badge: 'Oversight',
  },
];

export default function App() {
  // Clean single-level view controlled from the top-left 3-dash menu
  const [activeView, setActiveView] = useState('DASHBOARD'); // DASHBOARD | PAYMENTS | CONTRACTORS | FIELD | RESIDENT | ADMIN
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [activeRoleId, setActiveRoleId] = useState('PMU_ENGINEER');
  const [globalSearch, setGlobalSearch] = useState('');
  const [summary, setSummary] = useState(null);
  const [workOrders, setWorkOrders] = useState([]);
  const [crews, setCrews] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [whatsappNotifications, setWhatsappNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [verifierOpen, setVerifierOpen] = useState(false);
  const [verifierQuery, setVerifierQuery] = useState('');
  const [mayCoBriefOpen, setMayCoBriefOpen] = useState(false);
  const [startTourSignal, setStartTourSignal] = useState(0);
  const [runtimeConfig, setRuntimeConfig] = useState(null);
  const [lockoutPreview, setLockoutPreview] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [signedInUser, setSignedInUser] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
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

  const openCertificateVerifier = useCallback((certNumber = '') => {
    setVerifierQuery(certNumber || '');
    setVerifierOpen(true);
    setDrawerOpen(false);
  }, []);

  const navigate = (viewId) => {
    setActiveView(viewId);
    setDrawerOpen(false);
  };

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const verifyParam = params.get('verify');
      if (verifyParam) {
        setVerifierQuery(verifyParam);
        setVerifierOpen(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleRoleSwitch = useCallback(async (nextRoleId) => {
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
      // fallback
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cfg = await api.getRuntimeConfig();
        if (!active) return;
        setRuntimeConfig(cfg);
        try {
          const me = await api.getAuthMe();
          if (active && me?.user && me.user.role !== 'FIELD_FOREMAN') {
            setSignedInUser(me.user);
            if (OFFICIAL_ROLES.some((r) => r.id === me.user.role)) {
              setActiveRoleId(me.user.role);
            }
            return;
          }
        } catch {
          // no existing valid session
        }
        if (cfg?.production_lockout) {
          if (active) setLoginModalOpen(true);
        } else if (active) {
          await handleRoleSwitch('PMU_ENGINEER');
        }
      } catch {
        if (active) await handleRoleSwitch('PMU_ENGINEER');
      }
    })();
    return () => {
      active = false;
    };
  }, [handleRoleSwitch]);

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setAuthSession({ token: '' });
    setSignedInUser(null);
    setDrawerOpen(false);
    if (effectiveLockout) setLoginModalOpen(true);
  };

  const loadAll = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    setError('');
    try {
      const [sumRes, woRes, crewRes, certRes, waRes, auditRes] = await Promise.all([
        api.getSummary(),
        api.getWorkOrders(),
        api.getCrews(),
        api.getCertificates(),
        api.getWhatsAppNotifications(),
        api.getAuditLogs(50),
      ]);
      setSummary(sumRes);
      setWorkOrders(woRes.work_orders || []);
      setCrews(crewRes.crews || []);
      setCertificates(certRes.certificates || []);
      setWhatsappNotifications(waRes.notifications || []);
      setAuditLogs(auditRes.audit_logs || []);
    } catch (err) {
      setError(err.message || 'Could not connect to server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;
    const es = new EventSource('/api/events');
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (!msg || msg.type === 'CONNECTED') return;
        const summaryText = msg.payload?.summary || `Update: ${msg.type}`;
        setNotifications((prev) => [
          { id: Date.now() + Math.random(), text: summaryText, at: new Date().toLocaleTimeString('en-ZA') },
          ...prev.slice(0, 14),
        ]);
        setUnreadCount((c) => c + 1);
        if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
        refreshDebounceRef.current = setTimeout(() => loadAll(false), 400);
      } catch {
        // ignore
      }
    };
    return () => {
      es.close();
      if (refreshDebounceRef.current) clearTimeout(refreshDebounceRef.current);
    };
  }, [loadAll]);

  const handleResetDemo = async () => {
    setDrawerOpen(false);
    if (!window.confirm('Reset all demo jobs and payments back to the starting state?')) return;
    await api.resetDemo();
    await loadAll(false);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    if (globalSearch.trim().toUpperCase().startsWith('BP-')) {
      setActiveView('RESIDENT');
    } else {
      setActiveView('DASHBOARD');
    }
  };

  const isDashboardFamily = ['DASHBOARD', 'PAYMENTS', 'CONTRACTORS', 'ADMIN'].includes(activeView);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0F172A]">
      {/* Ultra-Clean Single Top Bar with Top-Left 3-Dash Menu */}
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-40">
        <div className="max-w-[1160px] mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Left: 3-Dash Hamburger Menu + Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-1 rounded-[4px] text-[#003A70] hover:bg-[#EDF4FA] cursor-pointer transition"
            >
              <Menu className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => navigate('DASHBOARD')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <img src="/logo.svg" alt="Batho Pele InfraTrack" className="w-8 h-8 object-contain shrink-0" />
              <span className="font-gov-serif text-base sm:text-lg font-extrabold tracking-tight text-[#003A70]">
                Batho Pele <span className="text-[#0066B3]">InfraTrack</span>
              </span>
            </button>
          </div>

          {/* Right: Quiet Search + Bell + Role */}
          <div className="flex items-center gap-2.5">
            <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search job or case..."
                className="pl-8 pr-3 py-1.5 rounded-[4px] border border-[#DCE3EC] bg-[#F8FAFC] text-xs w-44 focus:outline-none focus:bg-white focus:border-[#0066B3]"
              />
            </form>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setUnreadCount(0);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-[4px] text-[#475569] hover:text-[#003A70] hover:bg-[#EDF4FA] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#C81E1E]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#DCE3EC] rounded-[4px] shadow-xl z-50 text-xs">
                  <div className="px-3 py-2 border-b border-[#E2E8F0] flex items-center justify-between font-bold text-[#003A70]">
                    <span>Activity</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="cursor-pointer text-slate-400">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-slate-400">All quiet for now.</div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3">
                          <div className="text-slate-700">{n.text}</div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">{n.at}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clean Role Pill + Visible Sign In Button */}
            {effectiveLockout ? (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-semibold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                {signedInUser ? signedInUser.name : 'Sign In'}
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden sm:inline-flex items-center relative shrink-0">
                  <select
                    aria-label="Active Role"
                    value={activeRoleId}
                    onChange={(e) => handleRoleSwitch(e.target.value)}
                    className="appearance-none h-8 rounded-[4px] border border-[#DCE3EC] bg-[#F8FAFC] pl-2.5 pr-7 text-xs font-semibold text-[#0F172A] whitespace-nowrap focus:outline-none focus:border-[#0066B3] cursor-pointer"
                  >
                    {OFFICIAL_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.title})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#64748B] absolute right-2 pointer-events-none" />
                </div>
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Sign In
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Slide-Out Left Drawer (Triggered by Top-Left 3-Dash Button) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full shadow-2xl border-r border-[#DCE3EC] flex flex-col">
            <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/logo.svg" alt="Logo" className="w-7 h-7 object-contain" />
                <span className="font-gov-serif text-sm font-extrabold text-[#003A70]">
                  Batho Pele InfraTrack
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-[4px] text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-5 text-sm">
              {/* Section 1: Municipal Office */}
              <div className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Municipal Office
                </div>
                {[
                  { id: 'DASHBOARD', label: 'Dashboard & Jobs', icon: LayoutDashboard },
                  { id: 'PAYMENTS', label: `Payments (${certificates.length})`, icon: Award },
                  { id: 'CONTRACTORS', label: `Contractors (${crews.length})`, icon: Users },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[4px] text-xs font-bold cursor-pointer transition ${
                        active
                          ? 'bg-[#003A70] text-white'
                          : 'text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Section 2: Field & Public Apps */}
              <div className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Field &amp; Citizens
                </div>
                {[
                  { id: 'FIELD', label: 'Contractor Field App', icon: Smartphone },
                  { id: 'RESIDENT', label: 'Citizen Portal', icon: MessageSquare },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[4px] text-xs font-bold cursor-pointer transition ${
                        active
                          ? 'bg-[#003A70] text-white'
                          : 'text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Section 3: Tools & Admin */}
              <div className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Tools &amp; Admin
                </div>
                <button
                  type="button"
                  onClick={() => navigate('ADMIN')}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[4px] text-xs font-bold cursor-pointer transition ${
                    activeView === 'ADMIN'
                      ? 'bg-[#003A70] text-white'
                      : 'text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70]'
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  Admin, Security &amp; ERP
                </button>
                <button
                  type="button"
                  onClick={() => openCertificateVerifier('')}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-[4px] text-xs font-semibold text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70] cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Verify a Certificate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setActiveView('DASHBOARD');
                    setStartTourSignal((n) => n + 1);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-[4px] text-xs font-semibold text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70] cursor-pointer"
                >
                  <Play className="w-4 h-4 shrink-0" />
                  Guided 60-Sec Tour
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setMayCoBriefOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-[4px] text-xs font-semibold text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70] cursor-pointer"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  Print Executive Brief
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setDrawerOpen(false);
                    try {
                      await api.downloadCsv('/certificates/export-batch', 'batho-pele-payout-batch.csv');
                    } catch (err) {
                      setError(err.message || 'Could not export CSV.');
                    }
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-[4px] text-xs font-semibold text-[#334155] hover:bg-[#EDF4FA] hover:text-[#003A70] cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  Download Payout CSV
                </button>
              </div>
            </div>

            {/* Bottom Account & System Controls */}
            <div className="p-3 border-t border-[#E2E8F0] space-y-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setLoginModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] font-semibold text-[#003A70] hover:bg-[#EDF4FA] cursor-pointer"
              >
                <Lock className="w-4 h-4" /> Official Sign-In / SSO
              </button>
              {!serverLockout && (
                <button
                  type="button"
                  onClick={() => {
                    setLockoutPreview((v) => !v);
                    setDrawerOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] font-semibold text-[#475569] hover:bg-slate-100 cursor-pointer"
                >
                  <Lock className="w-4 h-4 text-[#C81E1E]" />
                  {lockoutPreview ? 'Exit Production Lockout' : 'Test Production Lockout'}
                </button>
              )}
              {!effectiveLockout && (
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> Reset Demo Data
                </button>
              )}
              {signedInUser && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Clean Spacious Main Area */}
      <main id="main-content" className="flex-1 max-w-[1160px] w-full mx-auto px-4 py-7">
        {error && (
          <div className="mb-5 p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs flex items-center justify-between rounded-[4px]">
            <span className="font-semibold">{error}</span>
            <button
              type="button"
              onClick={() => loadAll(false)}
              className="px-3 py-1 bg-[#B91C1C] text-white text-xs font-bold cursor-pointer rounded-[2px]"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-28 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#0066B3] animate-spin mx-auto" />
            <p className="text-sm text-[#64748B]">Loading...</p>
          </div>
        ) : isDashboardFamily ? (
          <ExecutiveDashboard
            activeSection={activeView}
            onChangeSection={setActiveView}
            startTourSignal={startTourSignal}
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
        ) : activeView === 'FIELD' ? (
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
      </main>

      {/* Modals */}
      <CertificateVerifierModal
        open={verifierOpen}
        initialQuery={verifierQuery}
        onClose={() => setVerifierOpen(false)}
      />

      <MayCoBriefModal
        open={mayCoBriefOpen}
        onClose={() => setMayCoBriefOpen(false)}
        summary={summary}
        crews={crews}
        certificates={certificates}
      />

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
    </div>
  );
}
