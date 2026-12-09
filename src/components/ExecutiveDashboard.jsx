import React, { useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  Plus,
  Download,
  Search,
  MapPin,
  Eye,
  Users,
  Award,
  MessageCircle,
  Printer,
  Zap,
  FileWarning,
  ShieldCheck,
  ShieldOff,
  X,
  Gavel,
  ChevronDown,
  Settings,
  Play,
} from 'lucide-react';
import {
  api,
  CATEGORY_META,
  STATUS_META,
  formatZar,
  formatDateTime,
} from '../api.js';
import MunicipalMap from './MunicipalMap.jsx';
import VerificationModal from './VerificationModal.jsx';
import NewDispatchModal from './NewDispatchModal.jsx';
import CertificateModal from './CertificateModal.jsx';
import WhatsAppCardModal from './WhatsAppCardModal.jsx';
import IntegrationsConsole from './IntegrationsConsole.jsx';
import MayCoBriefModal from './MayCoBriefModal.jsx';
import ForensicDossierModal from './ForensicDossierModal.jsx';
import PenaltyBlacklistModal from './PenaltyBlacklistModal.jsx';
import NationalRollupPanel from './NationalRollupPanel.jsx';
import AdminGovernancePanel from './AdminGovernancePanel.jsx';
import ExecutivePitchTour, { PITCH_STEPS } from './ExecutivePitchTour.jsx';

const SIMPLE_STATUS = {
  FLAGGED_FRAUD: { label: 'Blocked (Fake Claim)', cls: 'bg-red-50 text-[#C81E1E] border-red-200 font-bold' },
  PENDING_VERIFICATION: { label: 'Needs Check', cls: 'bg-amber-50 text-amber-900 border-amber-300 font-bold' },
  PMU_TECH_APPROVED: { label: 'Ready for CFO Pay', cls: 'bg-[#EDF4FA] text-[#003A70] border-[#0066B3] font-bold' },
  REPORTED: { label: 'Unassigned', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  DISPATCHED: { label: 'Assigned', cls: 'bg-blue-50 text-[#0066B3] border-blue-200' },
  IN_PROGRESS: { label: 'Crew On-Site', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  VERIFIED: { label: 'Approved & Paid', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 font-bold' },
  REJECTED: { label: 'Sent Back', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

export default function ExecutiveDashboard({
  summary,
  workOrders,
  crews,
  certificates = [],
  whatsappNotifications = [],
  auditLogs,
  activeRole,
  initialSearch = '',
  onRefresh,
  onOpenVerifier,
  onCloseVerifier,
}) {
  // ONLY 4 clear top-level sections: JOBS | PAYMENTS | CONTRACTORS | ADMIN
  const [subTab, setSubTab] = useState('JOBS');
  const [adminView, setAdminView] = useState('GOVERNANCE'); // GOVERNANCE | SECURITY_ERP | AUDIT | NATIONAL
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [verifyModalOrderId, setVerifyModalOrderId] = useState(null);
  const [dossierOrderId, setDossierOrderId] = useState(null);
  const [penaltyCrewId, setPenaltyCrewId] = useState(null);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [activeWhatsAppItem, setActiveWhatsAppItem] = useState(null);
  const [mayCoBriefOpen, setMayCoBriefOpen] = useState(false);
  const [pitchStepIdx, setPitchStepIdx] = useState(null);

  const [search, setSearch] = useState(initialSearch);
  React.useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [autoDispatchingId, setAutoDispatchingId] = useState(null);
  const [retentionBusyCert, setRetentionBusyCert] = useState(null);
  const [crewStatusBusyId, setCrewStatusBusyId] = useState(null);
  const [actionBanner, setActionBanner] = useState(null);
  const [auditChainReport, setAuditChainReport] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);

  const kpis = summary?.kpis || {};
  const wards = summary?.wards || [];

  const filteredOrders = workOrders.filter((wo) => {
    if (statusFilter !== 'ALL' && wo.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [wo.id, wo.case_number, wo.title, wo.suburb, wo.street_address, wo.crew_name, wo.client_entity]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    }
    return true;
  });

  const actionQueue = workOrders.filter((w) =>
    ['FLAGGED_FRAUD', 'PENDING_VERIFICATION', 'PMU_TECH_APPROVED', 'REPORTED'].includes(w.status)
  );

  const certifiedNetPayableZar = certificates.reduce(
    (s, c) => s + (c.net_payable_zar || c.verified_amount_zar || 0),
    0
  );
  const canDispatch = activeRole ? activeRole.canDispatch : true;
  const canApprovePayment = activeRole ? activeRole.canApprovePayment : true;

  const showBanner = (type, text) => setActionBanner({ type, text });

  const handleAutoDispatch = async (woId) => {
    setAutoDispatchingId(woId);
    setActionBanner(null);
    try {
      const res = await api.autoDispatchCrew(woId);
      const r = res.recommendation;
      showBanner('success', `Assigned ${r?.crew?.name || 'nearest compliant crew'} (${r?.distance_km ?? '?'} km away) to ${woId}.`);
      await onRefresh();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setAutoDispatchingId(null);
    }
  };

  const handleRetentionAction = async (certNumber, action) => {
    setRetentionBusyCert(certNumber);
    setActionBanner(null);
    try {
      await api.updateRetentionStatus(certNumber, {
        action,
        notes:
          action === 'RELEASE'
            ? 'Defects period passed with zero disputes — 10% hold released.'
            : 'Repair defect unresolved — 10% hold forfeited.',
      });
      showBanner(
        action === 'RELEASE' ? 'success' : 'error',
        action === 'RELEASE'
          ? `10% hold released for final payment on ${certNumber}.`
          : `10% hold forfeited due to defect on ${certNumber}.`
      );
      await onRefresh();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setRetentionBusyCert(null);
    }
  };

  const handleCrewStatusToggle = async (crew) => {
    const nextStatus = crew.status === 'SUSPENDED' ? 'IDLE' : 'SUSPENDED';
    setCrewStatusBusyId(crew.id);
    setActionBanner(null);
    try {
      await api.updateCrewStatus(crew.id, {
        status: nextStatus,
        reason: nextStatus === 'SUSPENDED' ? 'Suspended pending compliance audit.' : 'Reinstated to active panel.',
      });
      showBanner(
        nextStatus === 'SUSPENDED' ? 'error' : 'success',
        nextStatus === 'SUSPENDED' ? `${crew.name} has been suspended.` : `${crew.name} is active again.`
      );
      await onRefresh();
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setCrewStatusBusyId(null);
    }
  };

  const handleVerifyAuditChain = async () => {
    setVerifyingChain(true);
    try {
      const res = await api.verifyAuditChain();
      setAuditChainReport(res.chain);
    } catch (err) {
      showBanner('error', err.message);
    } finally {
      setVerifyingChain(false);
    }
  };

  const applyPitchStep = (idx) => {
    setToolsMenuOpen(false);
    setPitchStepIdx(idx);
    setVerifyModalOrderId(null);
    setDossierOrderId(null);
    setPenaltyCrewId(null);
    onCloseVerifier?.();

    const step = PITCH_STEPS[idx];
    if (!step) return;
    if (step.id === 'VISUAL_FRAUD') {
      setSubTab('JOBS');
      setVerifyModalOrderId('WO-2026-1005');
    } else if (step.id === 'SIU_DOSSIER') {
      setSubTab('JOBS');
      setDossierOrderId('WO-2026-1005');
    } else if (step.id === 'CERT_VERIFIER') {
      setSubTab('PAYMENTS');
      onOpenVerifier?.('CERT-MFMA-2026-0101');
    } else if (step.id === 'ERP_GATE') {
      setSubTab('ADMIN');
      setAdminView('SECURITY_ERP');
    } else if (step.id === 'AGSA_CHAIN') {
      setSubTab('ADMIN');
      setAdminView('AUDIT');
      handleVerifyAuditChain();
    } else if (step.id === 'NATIONAL_ROLLUP') {
      setSubTab('ADMIN');
      setAdminView('NATIONAL');
    }
  };

  const closePitchTour = () => {
    setPitchStepIdx(null);
    setVerifyModalOrderId(null);
    setDossierOrderId(null);
    onCloseVerifier?.();
  };

  return (
    <div className="space-y-6">
      {/* Simple Page Header — Plain English + 2 Clean Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-gov-serif text-2xl font-black text-[#003A70]">
            Municipal Repair &amp; Payment Control
          </h1>
          <p className="text-sm text-[#525866] mt-0.5">
            Check contractor Before &amp; After photos before approving payment.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Clean Tools Dropdown (keeps all advanced tools tidy & out of the way) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setToolsMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#EDF4FA] text-[#003A70] border border-[#CBD5E1] text-xs font-bold rounded-[3px] cursor-pointer"
            >
              More Tools
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {toolsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white border border-[#DCE3EC] shadow-xl z-40 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => applyPitchStep(0)}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-[#003A70] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Guided 60-Sec Tour
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    onOpenVerifier?.('');
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0066B3]" /> Verify Certificate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    setMayCoBriefOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Executive Summary
                </button>
                <a
                  href="/api/certificates/export-batch"
                  download
                  onClick={() => setToolsMenuOpen(false)}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#EDF4FA] flex items-center gap-2 font-semibold text-slate-700"
                >
                  <Download className="w-3.5 h-3.5" /> Download Payout CSV
                </a>
                <a
                  href="/api/reports/fraud-export"
                  download
                  onClick={() => setToolsMenuOpen(false)}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#FEF2F2] flex items-center gap-2 font-semibold text-[#991B1B]"
                >
                  <FileWarning className="w-3.5 h-3.5" /> Download Fraud Report CSV
                </a>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!canDispatch}
            title={!canDispatch ? `Your current role (${activeRole?.title}) cannot assign new jobs` : 'Create and assign a repair job'}
            onClick={() => setDispatchModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white text-xs font-bold rounded-[3px] cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            New Repair Job
          </button>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {actionBanner && (
        <div
          className={`p-3 rounded-[3px] border text-xs font-semibold flex items-center justify-between gap-3 ${
            actionBanner.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#EDF4FA] border-[#C8DDF0] text-[#003A70]'
          }`}
        >
          <span>{actionBanner.text}</span>
          <button type="button" onClick={() => setActionBanner(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3 Simple, Calm Headline Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE3EC] border-t-4 border-t-[#C81E1E] p-4 rounded-[3px]">
          <div className="text-xs font-bold text-[#C81E1E] uppercase tracking-wide">Fake Claims Blocked</div>
          <div className="font-mono text-2xl font-black text-[#0F172A] mt-1">
            {formatZar(kpis.blocked_fraud_zar || 0)}
          </div>
          <div className="text-xs text-[#64748B] mt-1">
            {kpis.flagged_fraud_count || 0} suspicious claims stopped before payment
          </div>
        </div>

        <div className="bg-white border border-[#DCE3EC] border-t-4 border-t-[#003A70] p-4 rounded-[3px]">
          <div className="text-xs font-bold text-[#003A70] uppercase tracking-wide">Approved to Pay</div>
          <div className="font-mono text-2xl font-black text-[#0F172A] mt-1">
            {formatZar(certifiedNetPayableZar)}
          </div>
          <div className="text-xs text-[#64748B] mt-1">
            {certificates.length} repairs verified with live GPS &amp; photos
          </div>
        </div>

        <div className="bg-white border border-[#DCE3EC] border-t-4 border-t-[#0066B3] p-4 rounded-[3px]">
          <div className="text-xs font-bold text-[#0066B3] uppercase tracking-wide">Waiting for Review</div>
          <div className="font-mono text-2xl font-black text-[#0F172A] mt-1">
            {actionQueue.length} Jobs
          </div>
          <div className="text-xs text-[#64748B] mt-1">
            Payment locked until checked &amp; approved
          </div>
        </div>
      </div>

      {/* ONLY 4 Simple Tabs */}
      <div className="bg-white border border-[#DCE3EC] rounded-[3px] px-2 flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'JOBS', label: 'Jobs & Map', icon: MapPin },
          { id: 'PAYMENTS', label: `Payments (${certificates.length})`, icon: Award },
          { id: 'CONTRACTORS', label: `Contractors (${crews.length})`, icon: Users },
          { id: 'ADMIN', label: 'Admin & Security', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-3 transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#003A70] text-[#003A70] bg-[#EDF4FA]/60'
                  : 'border-transparent text-[#525866] hover:text-[#0F172A] hover:bg-[#F5F7FA]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: JOBS & MAP */}
      {subTab === 'JOBS' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8">
              <MunicipalMap
                workOrders={workOrders}
                crews={crews}
                selectedOrder={selectedOrder}
                onSelectOrder={(wo) => setSelectedOrder(wo)}
                onOpenVerify={(wo) => setVerifyModalOrderId(wo.id)}
              />
            </div>

            {/* Clean "Needs Your Attention" Sidebar */}
            <div className="xl:col-span-4 bg-white border border-[#DCE3EC] rounded-[3px] flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#F8FAFC] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#003A70]">Needs Your Attention</h2>
                <span className="text-xs font-mono font-bold text-[#64748B]">{actionQueue.length}</span>
              </div>

              <div className="divide-y divide-slate-100 overflow-y-auto max-h-[430px] flex-1">
                {actionQueue.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">All jobs are up to date!</div>
                ) : (
                  actionQueue.map((wo) => {
                    const st = SIMPLE_STATUS[wo.status] || { label: wo.status, cls: 'bg-slate-100 text-slate-700' };
                    const isFraud = wo.status === 'FLAGGED_FRAUD';
                    return (
                      <div
                        key={wo.id}
                        onClick={() => setSelectedOrder(wo)}
                        className={`p-4 cursor-pointer hover:bg-[#F8FAFC] transition ${
                          selectedOrder?.id === wo.id ? 'bg-[#EDF4FA]/60' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-[11px] px-2 py-0.5 border rounded-[2px] ${st.cls}`}>
                            {st.label}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#0F172A]">
                            {formatZar(wo.claimed_cost_zar || wo.estimated_cost_zar)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-[#0F172A] leading-snug">{wo.title}</div>
                        <div className="text-xs text-[#64748B] mt-0.5">
                          Ward {wo.ward_number} • {wo.street_address}
                        </div>

                        <div className="mt-3 flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          {wo.status === 'REPORTED' ? (
                            <button
                              type="button"
                              disabled={!canDispatch || autoDispatchingId === wo.id}
                              onClick={() => handleAutoDispatch(wo.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0066B3] hover:bg-[#003A70] disabled:opacity-40 text-white text-xs font-bold rounded-[2px] cursor-pointer"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              {autoDispatchingId === wo.id ? 'Assigning…' : 'Auto-Assign Crew'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setVerifyModalOrderId(wo.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-white text-xs font-bold rounded-[2px] cursor-pointer ${
                                isFraud ? 'bg-[#C81E1E] hover:bg-[#991B1B]' : 'bg-[#003A70] hover:bg-[#0066B3]'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {isFraud ? 'See Why Blocked' : 'Review Proof'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Simple 5-Column All Jobs Table */}
          <div className="bg-white border border-[#DCE3EC] rounded-[3px] overflow-hidden">
            <div className="p-4 border-b border-[#DCE3EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#003A70]">All Repair Jobs ({filteredOrders.length})</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by street, job #..."
                    className="pl-8 pr-3 py-1.5 border border-[#CBD5E1] text-xs w-48 focus:outline-none focus:border-[#0066B3]"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="FLAGGED_FRAUD">Blocked (Fake Claim)</option>
                  <option value="PENDING_VERIFICATION">Needs Check</option>
                  <option value="PMU_TECH_APPROVED">Ready for CFO Pay</option>
                  <option value="REPORTED">Unassigned</option>
                  <option value="DISPATCHED">Assigned</option>
                  <option value="IN_PROGRESS">Crew On-Site</option>
                  <option value="VERIFIED">Approved &amp; Paid</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#475569] border-b border-[#DCE3EC] text-[11px] font-bold uppercase">
                    <th className="py-3 px-4">Job &amp; Location</th>
                    <th className="py-3 px-3">Contractor</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredOrders.map((wo) => {
                    const st = SIMPLE_STATUS[wo.status] || { label: wo.status, cls: 'bg-slate-100 text-slate-700' };
                    return (
                      <tr
                        key={wo.id}
                        onClick={() => setSelectedOrder(wo)}
                        className="hover:bg-[#F8FAFC] cursor-pointer transition"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-[#0F172A]">{wo.title}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            <span className="font-mono">{wo.id}</span> • Ward {wo.ward_number}, {wo.street_address}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-[#334155]">
                          {wo.crew_name || <span className="text-slate-400 italic">Not assigned yet</span>}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`inline-block text-[11px] px-2.5 py-0.5 border rounded-[2px] ${st.cls}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold text-[#0F172A]">
                          {formatZar(wo.claimed_cost_zar || wo.estimated_cost_zar)}
                        </td>
                        <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          {wo.status === 'REPORTED' ? (
                            <button
                              type="button"
                              disabled={!canDispatch || autoDispatchingId === wo.id}
                              onClick={() => handleAutoDispatch(wo.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0066B3] hover:bg-[#003A70] disabled:opacity-40 text-white text-xs font-bold rounded-[2px] cursor-pointer"
                            >
                              Auto-Assign
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setVerifyModalOrderId(wo.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Review
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PAYMENTS & APPROVED CERTIFICATES */}
      {subTab === 'PAYMENTS' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#DCE3EC] p-4 rounded-[3px] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#003A70]">Approved Payments &amp; 10% Warranty Hold</h2>
              <p className="text-xs text-[#64748B]">
                Each approved job pays 90% now and holds 10% until we are sure the repair lasts.
              </p>
            </div>
            <a
              href="/api/certificates/export-batch"
              download
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[3px]"
            >
              <Download className="w-4 h-4" />
              Download Bank Payout CSV
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {certificates.map((cert) => {
              const retStatus = cert.retention_status || 'HELD_DEFECTS_PERIOD';
              const isHeld = retStatus === 'HELD_DEFECTS_PERIOD';
              const isReleased = retStatus === 'RELEASED_PAID';
              const retBusy = retentionBusyCert === cert.cert_number;
              return (
                <div key={cert.cert_number} className="bg-white border border-[#DCE3EC] rounded-[3px] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#DCE3EC] flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#003A70]">{cert.cert_number}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[2px] ${isReleased ? 'bg-emerald-100 text-emerald-800' : 'bg-[#EDF4FA] text-[#003A70]'}`}>
                        {isReleased ? '10% Paid ✓' : '10% Held'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-2 bg-slate-100">
                      <img src={cert.before_photo_url} alt="Before" className="w-full aspect-[16/10] object-cover" />
                      <img src={cert.after_photo_url} alt="After" className="w-full aspect-[16/10] object-cover" />
                    </div>
                    <div className="p-4 space-y-1.5 text-xs">
                      <h3 className="font-bold text-[#0F172A]">{cert.title}</h3>
                      <div className="text-[#64748B]">{cert.contractor_name} • Ward {cert.ward_number}</div>
                      <div className="pt-2 border-t border-slate-100 flex justify-between font-mono font-bold text-[#003A70]">
                        <span>Pay Now (90%):</span>
                        <span>{formatZar(cert.net_payable_zar || cert.verified_amount_zar)}</span>
                      </div>
                      {isHeld && (
                        <button
                          type="button"
                          disabled={!canApprovePayment || retBusy}
                          onClick={() => handleRetentionAction(cert.cert_number, 'RELEASE')}
                          className="mt-2 w-full py-1.5 bg-[#EDF4FA] hover:bg-[#DCEBFA] disabled:opacity-40 text-[#003A70] border border-[#C8DDF0] text-xs font-bold rounded-[2px] cursor-pointer"
                        >
                          {retBusy ? 'Releasing…' : `Release Final 10% (${formatZar(cert.retention_held_zar)})`}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#DCE3EC] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveCertificate(cert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Certificate
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveWhatsAppItem(cert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 text-xs font-bold rounded-[2px] cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Proof
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CONTRACTORS */}
      {subTab === 'CONTRACTORS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {crews.map((crew) => {
            const isSuspended = crew.status === 'SUSPENDED';
            const badTax = crew.csd_tax_status === 'NON_COMPLIANT';
            return (
              <div
                key={crew.id}
                className={`bg-white border rounded-[3px] p-4 flex flex-col justify-between space-y-4 ${
                  isSuspended ? 'border-red-300 bg-red-50/20' : 'border-[#DCE3EC]'
                }`}
              >
                <div className="space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">{crew.name}</h3>
                      <div className="text-[#64748B]">Foreman: {crew.lead_name}</div>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[2px] ${isSuspended ? 'bg-[#C81E1E] text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                      {isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Tax Status (CSD)</span>
                      <span className={`font-bold ${badTax ? 'text-[#C81E1E]' : 'text-emerald-700'}`}>
                        {badTax ? 'Non-Compliant ✕' : 'Tax Compliant ✓'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Trust Score</span>
                      <span className="font-mono font-bold text-[#003A70]">{crew.trust_score} / 100</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${crew.trust_score >= 80 ? 'bg-[#003A70]' : 'bg-[#C81E1E]'}`}
                        style={{ width: `${crew.trust_score}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={!canApprovePayment || crewStatusBusyId === crew.id}
                    onClick={() => handleCrewStatusToggle(crew)}
                    className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-bold rounded-[2px] cursor-pointer disabled:opacity-40 ${
                      isSuspended
                        ? 'bg-[#003A70] hover:bg-[#0066B3] text-white'
                        : 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]'
                    }`}
                  >
                    {isSuspended ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                    {isSuspended ? 'Reinstate' : 'Suspend'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenaltyCrewId(crew.id)}
                    className="inline-flex items-center gap-1 py-1.5 px-2.5 bg-[#F8FAFC] hover:bg-[#EDF4FA] text-[#003A70] border border-[#CBD5E1] text-xs font-bold rounded-[2px] cursor-pointer"
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    Penalty Notice
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: ADMIN, SECURITY, ERP, AUDIT & NATIONAL ROLL-UP (Neatly Organized!) */}
      {subTab === 'ADMIN' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 bg-white border border-[#DCE3EC] p-2.5 rounded-[3px]">
            {[
              { id: 'GOVERNANCE', label: 'Manage Officials, Contractors & Wards' },
              { id: 'SECURITY_ERP', label: 'ERP Payments, Backups & Security Score' },
              { id: 'AUDIT', label: 'Audit Trail (Tamper Check)' },
              { id: 'NATIONAL', label: 'National Roll-Up (All Provinces)' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAdminView(item.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-[2px] cursor-pointer border ${
                  adminView === item.id
                    ? 'bg-[#003A70] text-white border-[#003A70]'
                    : 'bg-[#F8FAFC] text-[#334155] hover:bg-[#EDF4FA] border-[#DCE3EC]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {adminView === 'GOVERNANCE' && (
            <AdminGovernancePanel activeRole={activeRole} wards={wards} crews={crews} onRefresh={onRefresh} />
          )}

          {adminView === 'SECURITY_ERP' && <IntegrationsConsole onRefresh={onRefresh} />}

          {adminView === 'AUDIT' && (
            <div className="bg-white border border-[#DCE3EC] rounded-[3px] overflow-hidden">
              <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#DCE3EC] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#003A70]">Tamper-Proof Audit Trail ({auditLogs.length} events)</h2>
                <button
                  type="button"
                  disabled={verifyingChain}
                  onClick={handleVerifyAuditChain}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {verifyingChain ? 'Checking…' : 'Verify Zero Tampering'}
                </button>
              </div>
              {auditChainReport && (
                <div className={`px-4 py-2.5 border-b text-xs font-bold ${auditChainReport.intact ? 'bg-emerald-50 text-emerald-900 border-emerald-200' : 'bg-red-50 text-red-900 border-red-200'}`}>
                  {auditChainReport.intact
                    ? `✓ Verified: All ${auditChainReport.verified_entries} audit entries are intact with zero tampering.`
                    : `Warning: Tampering detected at entry #${auditChainReport.broken_at_id}.`}
                </div>
              )}
              <div className="divide-y divide-slate-100 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#003A70] mr-2">{log.actor}</span>
                      <span className="text-slate-600">{log.details}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">{formatDateTime(log.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminView === 'NATIONAL' && <NationalRollupPanel />}
        </div>
      )}

      {/* Modals */}
      <VerificationModal
        workOrderId={verifyModalOrderId}
        activeRole={activeRole}
        onClose={() => setVerifyModalOrderId(null)}
        onUpdated={() => onRefresh()}
        onOpenCertificate={(cert) => setActiveCertificate(cert)}
        onOpenWhatsApp={(wo) => setActiveWhatsAppItem(wo)}
        onOpenDossier={(woId) => {
          setVerifyModalOrderId(null);
          setDossierOrderId(woId);
        }}
      />

      <ForensicDossierModal workOrderId={dossierOrderId} onClose={() => setDossierOrderId(null)} />
      <NewDispatchModal open={dispatchModalOpen} onClose={() => setDispatchModalOpen(false)} wards={wards} crews={crews} onCreated={() => onRefresh()} />
      <CertificateModal
        certificate={activeCertificate}
        onClose={() => setActiveCertificate(null)}
        onVerifyCertificate={
          onOpenVerifier
            ? (certNumber) => {
                setActiveCertificate(null);
                onOpenVerifier(certNumber);
              }
            : undefined
        }
      />
      <WhatsAppCardModal item={activeWhatsAppItem} onClose={() => setActiveWhatsAppItem(null)} onSent={() => onRefresh()} />
      <MayCoBriefModal open={mayCoBriefOpen} onClose={() => setMayCoBriefOpen(false)} summary={summary} crews={crews} certificates={certificates} />
      <PenaltyBlacklistModal crewId={penaltyCrewId} activeRole={activeRole} onClose={() => setPenaltyCrewId(null)} onFiled={() => onRefresh()} />
      <ExecutivePitchTour activeStepIndex={pitchStepIdx} onSelectStep={applyPitchStep} onClose={closePitchTour} />
    </div>
  );
}
