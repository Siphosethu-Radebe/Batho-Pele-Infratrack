import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  LayoutDashboard,
  Smartphone,
  Users,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { api } from './api.js';
import ExecutiveDashboard from './components/ExecutiveDashboard.jsx';
import FieldCrewMobile from './components/FieldCrewMobile.jsx';
import ResidentPortal from './components/ResidentPortal.jsx';

export default function App() {
  const [mode, setMode] = useState('DASHBOARD');
  const [summary, setSummary] = useState(null);
  const [workOrders, setWorkOrders] = useState([]);
  const [crews, setCrews] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [whatsappNotifications, setWhatsappNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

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
      setError(err.message || 'Unable to connect to Contractor Verification API');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all work orders, certificates, WhatsApp logs, and fraud blocks to the initial demo dataset?')) {
      return;
    }
    await api.resetDemo();
    await loadAll(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <div className="sa-flag-ribbon sticky top-0 z-50" />

      <header className="sticky top-[4px] z-40 bg-slate-900 text-white border-b border-slate-800 shadow-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-700 flex items-center justify-center shadow-inner border border-emerald-500/40 shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight">
                  Batho Pele InfraTrack
                </span>
                <span className="hidden md:inline-block text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-900/80 text-emerald-300 border border-emerald-700/60">
                  DISTRICT & SOE EDITION
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                External Contractor Proof-of-Work • 20m GPS Lock • MFMA Certificate Gate • Councillor WhatsApp
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl border border-slate-700">
            <button
              type="button"
              onClick={() => setMode('DASHBOARD')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'DASHBOARD'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">PMU & Finance Gate</span>
              <span className="sm:hidden">Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('FIELD')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'FIELD'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Contractor Field PWA</span>
              <span className="sm:hidden">Field</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('RESIDENT')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'RESIDENT'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Resident Portal</span>
              <span className="sm:hidden">Residents</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadAll(false)}
              title="Refresh live telemetry"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset demo dataset"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        {error && (
          <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadAll(false)}
              className="px-3 py-1 rounded-lg bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-24 text-center space-y-2">
            <RefreshCw className="w-7 h-7 text-emerald-700 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              Loading District & SOE Contractor Verification Engine...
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

      <footer className="border-t border-slate-200 bg-white py-3 px-4 text-center text-[11px] text-slate-500">
        Batho Pele InfraTrack • External Contractor Proof-of-Work & SLA Enforcement for SA District/Local Municipalities & SOEs (SANRAL / Rand Water / Eskom) • 20m GPS Geofence • Live Camera Lock • MFMA Completion Certificates
      </footer>
    </div>
  );
}
