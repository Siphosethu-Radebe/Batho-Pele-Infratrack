import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  UserCheck,
  Search,
  ShieldCheck,
  X,
  Lock,
  LogOut,
  Bell,
  ChevronDown,
  RotateCcw,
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
    title: 'CFO (Approves Payments)',
    canApprovePayment: true,
    canDispatch: false,
    badge: 'Finance',
  },
  {
    id: 'PMU_ENGINEER',
    email: 'pmu@sedibeng.gov.za',
    name: 'Eng. T. Dlamini',
    title: 'Engineer (Assigns & Verifies)',
    canApprovePayment: true,
    canDispatch: true,
    badge: 'Engineering',
  },
  {
    id: 'DISPATCH_OFFICER',
    email: 'dispatch@sedibeng.gov.za',
    name: 'L. Maseko',
    title: 'Dispatcher (Assigns Jobs Only)',
    canApprovePayment: false,
    canDispatch: true,
    badge: 'Dispatch',
  },
  {
    id: 'EXEC_MAYOR',
    email: 'mayor@sedibeng.gov.za',
    name: 'Cllr. S. Mahlangu',
    title: 'Mayor (View Only)',
    canApprovePayment: false,
    canDispatch: false,
    badge: 'Oversight',
  },
];

export default function App() {
  const [mode, setMode] = useState('DASHBOARD'); // DASHBOARD | FIELD | RESIDENT
  const [activeRoleId, setActiveRoleId] = useState('PMU_ENGINEER');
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
  const [runtimeConfig, setRuntimeConfig] = useState(null);
  const [lockoutPreview, setLockoutPreview] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [signedInUser, setSignedInUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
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
      : OFFICIAL_ROLES.find((r) => r.id === activeRoleId) || OFFICIAL_ROLES[1];

  const openCertificateVerifier = useCallback((certNumber = '') => {
    setVerifierQuery(certNumber || '');
    setVerifierOpen(true);
    setMenuOpen(false);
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
      // Ignore malformed query string
    }
  }, []);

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
      // Demo header fallback
    }
  };

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setAuthSession({ token: '' });
    setSignedInUser(null);
    setMenuOpen(false);
    if (effectiveLockout) setLoginModalOpen(true);
  };

  useEffect(() => {
    handleRoleSwitch('PMU_ENGINEER');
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
        api.getAuditLogs(50),
      ]);
      setSummary(sumRes);
      setWorkOrders(woRes.work_orders || []);
      setCrews(crewRes.crews || []);
      setCertificates(certRes.certificates || []);
      setWhatsappNotifications(waRes.notifications || []);
      setAuditLogs(auditRes.audit_logs || []);
    } catch (err) {
      setError(err.message || 'Could not reach the InfraTrack server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  // Quiet background live-sync via SSE (updates data & Notification Bell without noisy popups)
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
    setMenuOpen(false);
    if (!window.confirm('Reset all demo jobs, payments, and alerts back to the starting state?')) {
      return;
    }
    await api.resetDemo();
    await loadAll(false);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    if (globalSearch.trim().toUpperCase().startsWith('BP-')) {
      setMode('RESIDENT');
    } else {
      setMode('DASHBOARD');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#0F172A]">
      {/* Clean Single Corporate Header */}
      <header className="bg-white border-b border-[#DCE3EC] sticky top-0 z-40">
        <div className="max-w-[1200px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setMode('DASHBOARD')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <img src="/logo.svg" alt="Batho Pele InfraTrack" className="w-10 h-10 object-contain shrink-0" />
            <div>
              <div className="font-gov-serif text-lg font-extrabold tracking-tight text-[#003A70] leading-none">
                BATHO PELE <span className="text-[#0066B3]">INFRATRACK</span>
              </div>
              <div className="text-[11px] text-[#64748B] font-medium mt-0.5">
                Verify Municipal Repairs Before Paying Contractors
              </div>
            </div>
          </button>

          {/* Right Controls: Search + Role + Bell + Menu */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleSearch} className="hidden md:flex items-stretch">
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search case or job #..."
                className="border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs w-44 focus:outline-none focus:bg-white focus:border-[#0066B3]"
              />
              <button
                type="submit"
                aria-label="Search"
                className="bg-[#003A70] hover:bg-[#0066B3] text-white px-2.5 py-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Role Switcher (Demo) or Signed-In User (Production) */}
            {effectiveLockout ? (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EDF4FA] border border-[#C8DDF0] text-[#003A70] text-xs font-bold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                {signedInUser ? signedInUser.name : 'Sign In'}
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-[#F8FAFC] border border-[#DCE3EC] px-2 py-1 text-xs">
                <UserCheck className="w-3.5 h-3.5 text-[#0066B3] shrink-0 hidden sm:block" />
                <select
                  aria-label="Active Role"
                  value={activeRoleId}
                  onChange={(e) => handleRoleSwitch(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  {OFFICIAL_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setMenuOpen(false);
                  setUnreadCount(0);
                }}
                aria-label="Live Activity Notifications"
                className="relative p-2 bg-[#F8FAFC] hover:bg-[#EDF4FA] border border-[#DCE3EC] text-[#003A70] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C81E1E] text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 bg-white border border-[#DCE3EC] shadow-xl z-50 text-xs">
                  <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#DCE3EC] flex items-center justify-between font-bold text-[#003A70]">
                    <span>Recent Activity</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="cursor-pointer text-slate-400 hover:text-slate-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-slate-500">No new activity yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3">
                          <div className="font-medium text-slate-800">{n.text}</div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">{n.at}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clean More Menu (Sign In, Verify Certificate, Refresh, Production Mode, Reset) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F8FAFC] hover:bg-[#EDF4FA] border border-[#DCE3EC] text-[#003A70] text-xs font-bold cursor-pointer"
              >
                Menu
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white border border-[#DCE3EC] shadow-xl z-50 py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => openCertificateVerifier('')}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-[#003A70] cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" /> Verify a Certificate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setLoginModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" /> Official Sign-In / SSO
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      loadAll(false);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh Data
                  </button>
                  {!serverLockout && (
                    <button
                      type="button"
                      onClick={() => {
                        setLockoutPreview((v) => !v);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-slate-700 cursor-pointer border-t border-slate-100"
                    >
                      <Lock className="w-4 h-4 text-[#C81E1E]" />
                      {lockoutPreview ? 'Exit Production Lockout' : 'Test Production Lockout'}
                    </button>
                  )}
                  {!effectiveLockout && (
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#FEF2F2] flex items-center gap-2 font-semibold text-[#991B1B] cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" /> Reset Demo Data
                    </button>
                  )}
                  {signedInUser && (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#FEF2F2] flex items-center gap-2 font-semibold text-[#991B1B] cursor-pointer border-t border-slate-100"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean 3-Portal Navigation Bar */}
        <nav className="bg-[#003A70] text-white">
          <div className="max-w-[1200px] mx-auto px-4 flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-stretch">
              {[
                { id: 'DASHBOARD', label: '1. Municipal Office', sub: 'Verify & Pay' },
                { id: 'FIELD', label: '2. Contractor App', sub: 'Take Live Proof' },
                { id: 'RESIDENT', label: '3. Citizens', sub: 'Report & Track' },
              ].map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`px-4 sm:px-6 py-3 text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap border-b-3 ${
                      active
                        ? 'bg-[#0066B3] text-white border-white'
                        : 'text-[#D6E6F5] border-transparent hover:bg-[#004C8C] hover:text-white'
                    }`}
                  >
                    {item.label}
                    <span className="hidden sm:inline font-normal text-[11px] opacity-80 ml-1.5">
                      ({item.sub})
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="hidden lg:inline text-[11px] text-[#B8D4EE] font-medium whitespace-nowrap">
              Anti-Corruption Hotline: <b className="text-white">0800 701 701</b>
            </span>
          </div>
        </nav>
      </header>

      {/* Main Content Container */}
      <main id="main-content" className="flex-1 max-w-[1200px] w-full mx-auto px-4 py-6">
        {error && (
          <div className="mb-4 p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs flex items-center justify-between">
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
          <div className="py-24 text-center space-y-2 bg-white border border-[#DCE3EC]">
            <RefreshCw className="w-6 h-6 text-[#0066B3] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#475569]">Loading Batho Pele InfraTrack...</p>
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
      </main>

      {/* Simple, Calm Footer */}
      <footer className="mt-10 bg-[#003A70] text-[#BFD6EC] text-xs">
        <div className="sa-flag-ribbon" />
        <div className="max-w-[1200px] mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            <b className="text-white">Batho Pele InfraTrack</b> • Verified Municipal &amp; SOE Infrastructure Delivery
          </div>
          <div className="text-[11px]">
            MFMA Compliant • POPIA Protected • Anti-Corruption Hotline: <b className="text-white">0800 701 701</b>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <CertificateVerifierModal
        open={verifierOpen}
        initialQuery={verifierQuery}
        onClose={() => setVerifierOpen(false)}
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
