import React, { useEffect, useState } from 'react';
import {
  Plus,
  Download,
  Eye,
  MessageCircle,
  Printer,
  Zap,
  ShieldCheck,
  ShieldOff,
  X,
  Gavel,
  Map,
} from 'lucide-react';
import { api, formatZar, formatDateTime } from '../api.js';
import MunicipalMap from './MunicipalMap.jsx';
import VerificationModal from './VerificationModal.jsx';
import NewDispatchModal from './NewDispatchModal.jsx';
import CertificateModal from './CertificateModal.jsx';
import WhatsAppCardModal from './WhatsAppCardModal.jsx';
import IntegrationsConsole from './IntegrationsConsole.jsx';
import ForensicDossierModal from './ForensicDossierModal.jsx';
import PenaltyBlacklistModal from './PenaltyBlacklistModal.jsx';
import NationalRollupPanel from './NationalRollupPanel.jsx';
import AdminGovernancePanel from './AdminGovernancePanel.jsx';
import ExecutivePitchTour, { PITCH_STEPS } from './ExecutivePitchTour.jsx';

const SIMPLE_STATUS = {
  FLAGGED_FRAUD: { label: 'Blocked', cls: 'bg-red-50 text-[#C81E1E] border-red-200 font-bold' },
  PENDING_VERIFICATION: { label: 'Needs Review', cls: 'bg-amber-50 text-amber-900 border-amber-300 font-bold' },
  PMU_TECH_APPROVED: { label: 'Ready to Pay', cls: 'bg-[#EDF4FA] text-[#003A70] border-[#0066B3] font-bold' },
  REPORTED: { label: 'Unassigned', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  DISPATCHED: { label: 'Assigned', cls: 'bg-blue-50 text-[#0066B3] border-blue-200' },
  IN_PROGRESS: { label: 'On-Site', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  VERIFIED: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 font-bold' },
  REJECTED: { label: 'Sent Back', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

export default function ExecutiveDashboard({
  activeSection = 'DASHBOARD',
  onChangeSection,
  startTourSignal = 0,
  summary,
  workOrders,
  crews,
  certificates = [],
  auditLogs,
  activeRole,
  initialSearch = '',
  onRefresh,
  onOpenVerifier,
  onCloseVerifier,
}) {
  const [adminView, setAdminView] = useState('GOVERNANCE'); // GOVERNANCE | SECURITY_ERP | AUDIT | NATIONAL
  const [showMap, setShowMap] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | NEEDS_ACTION | FLAGGED_FRAUD | VERIFIED

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [verifyModalOrderId, setVerifyModalOrderId] = useState(null);
  const [dossierOrderId, setDossierOrderId] = useState(null);
  const [penaltyCrewId, setPenaltyCrewId] = useState(null);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [activeWhatsAppItem, setActiveWhatsAppItem] = useState(null);
  const [pitchStepIdx, setPitchStepIdx] = useState(null);

  const [autoDispatchingId, setAutoDispatchingId] = useState(null);
  const [retentionBusyCert, setRetentionBusyCert] = useState(null);
  const [crewStatusBusyId, setCrewStatusBusyId] = useState(null);
  const [actionBanner, setActionBanner] = useState(null);
  const [auditChainReport, setAuditChainReport] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);

  const kpis = summary?.kpis || {};
  const wards = summary?.wards || [];

  const canDispatch = activeRole ? activeRole.canDispatch : true;
  const canApprovePayment = activeRole ? activeRole.canApprovePayment : true;

  const actionQueue = workOrders.filter((w) =>
    ['FLAGGED_FRAUD', 'PENDING_VERIFICATION', 'PMU_TECH_APPROVED', 'REPORTED'].includes(w.status)
  );

  const filteredOrders = workOrders.filter((wo) => {
    if (statusFilter === 'NEEDS_ACTION') {
      if (!['FLAGGED_FRAUD', 'PENDING_VERIFICATION', 'PMU_TECH_APPROVED', 'REPORTED'].includes(wo.status)) return false;
    } else if (statusFilter !== 'ALL' && wo.status !== statusFilter) {
      return false;
    }
    if (initialSearch?.trim()) {
      const q = initialSearch.trim().toLowerCase();
      return [wo.id, wo.case_number, wo.title, wo.suburb, wo.street_address, wo.crew_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    }
    return true;
  });

  const certifiedNetPayableZar = certificates.reduce(
    (s, c) => s + (c.net_payable_zar || c.verified_amount_zar || 0),
    0
  );

  const showBanner = (type, text) => setActionBanner({ type, text });

  const handleAutoDispatch = async (woId) => {
    setAutoDispatchingId(woId);
    setActionBanner(null);
    try {
      const res = await api.autoDispatchCrew(woId);
      showBanner('success', `Assigned ${res.recommendation?.crew?.name || 'nearest crew'} to ${woId}.`);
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
        notes: 'Defects check passed — 10% hold released.',
      });
      showBanner('success', `Final 10% released for payment on ${certNumber}.`);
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
      await api.updateCrewStatus(crew.id, { status: nextStatus });
      showBanner(
        nextStatus === 'SUSPENDED' ? 'error' : 'success',
        nextStatus === 'SUSPENDED' ? `${crew.name} suspended.` : `${crew.name} reinstated.`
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
    setPitchStepIdx(idx);
    setVerifyModalOrderId(null);
    setDossierOrderId(null);
    setPenaltyCrewId(null);
    onCloseVerifier?.();

    const step = PITCH_STEPS[idx];
    if (!step) return;
    if (step.id === 'VISUAL_FRAUD') {
      onChangeSection?.('DASHBOARD');
      setVerifyModalOrderId('WO-2026-1005');
    } else if (step.id === 'SIU_DOSSIER') {
      onChangeSection?.('DASHBOARD');
      setDossierOrderId('WO-2026-1005');
    } else if (step.id === 'CERT_VERIFIER') {
      onChangeSection?.('PAYMENTS');
      onOpenVerifier?.('CERT-MFMA-2026-0101');
    } else if (step.id === 'ERP_GATE') {
      onChangeSection?.('ADMIN');
      setAdminView('SECURITY_ERP');
    } else if (step.id === 'AGSA_CHAIN') {
      onChangeSection?.('ADMIN');
      setAdminView('AUDIT');
      handleVerifyAuditChain();
    } else if (step.id === 'NATIONAL_ROLLUP') {
      onChangeSection?.('ADMIN');
      setAdminView('NATIONAL');
    }
  };

  useEffect(() => {
    if (startTourSignal > 0) {
      applyPitchStep(0);
    }
  }, [startTourSignal]);

  const closePitchTour = () => {
    setPitchStepIdx(null);
    setVerifyModalOrderId(null);
    setDossierOrderId(null);
    onCloseVerifier?.();
  };

  return (
    <div className="space-y-6">
      {actionBanner && (
        <div
          className={`p-3 rounded-[4px] border text-xs font-semibold flex items-center justify-between gap-3 ${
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

      {/* VIEW 1: ULTRA-CLEAN DASHBOARD */}
      {activeSection === 'DASHBOARD' && (
        <div className="space-y-6">
          {/* Calm Page Heading + 1 Primary Button */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-gov-serif text-2xl font-black text-[#003A70]">Dashboard</h1>
              <p className="text-sm text-[#64748B] mt-0.5">
                Verify contractor repairs before approving payment.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] border text-xs font-bold cursor-pointer transition ${
                  showMap
                    ? 'bg-[#EDF4FA] text-[#003A70] border-[#0066B3]'
                    : 'bg-white text-[#334155] border-[#DCE3EC] hover:bg-[#F8FAFC]'
                }`}
              >
                <Map className="w-4 h-4" />
                {showMap ? 'Hide Map' : 'Show Map'}
              </button>
              <button
                type="button"
                disabled={!canDispatch}
                onClick={() => setDispatchModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Job
              </button>
            </div>
          </div>

          {/* 3 Spacious, Quiet Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setStatusFilter('FLAGGED_FRAUD')}
              className="text-left bg-white border border-[#E2E8F0] hover:border-[#C81E1E] rounded-[6px] p-5 cursor-pointer transition"
            >
              <div className="text-xs font-semibold text-[#64748B]">Blocked Fake Claims</div>
              <div className="font-mono text-2xl font-black text-[#C81E1E] mt-1">
                {formatZar(kpis.blocked_fraud_zar || 0)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('VERIFIED')}
              className="text-left bg-white border border-[#E2E8F0] hover:border-[#003A70] rounded-[6px] p-5 cursor-pointer transition"
            >
              <div className="text-xs font-semibold text-[#64748B]">Approved to Pay</div>
              <div className="font-mono text-2xl font-black text-[#003A70] mt-1">
                {formatZar(certifiedNetPayableZar)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('NEEDS_ACTION')}
              className="text-left bg-white border border-[#E2E8F0] hover:border-[#0066B3] rounded-[6px] p-5 cursor-pointer transition"
            >
              <div className="text-xs font-semibold text-[#64748B]">Needs Your Review</div>
              <div className="font-mono text-2xl font-black text-[#0F172A] mt-1">
                {actionQueue.length} Jobs
              </div>
            </button>
          </div>

          {/* Optional Clean Map (Collapsed by default so screen stays calm & uncluttered!) */}
          {showMap && (
            <MunicipalMap
              workOrders={workOrders}
              crews={crews}
              selectedOrder={selectedOrder}
              onSelectOrder={(wo) => setSelectedOrder(wo)}
              onOpenVerify={(wo) => setVerifyModalOrderId(wo.id)}
            />
          )}

          {/* Clean Repair Jobs List */}
          <div className="bg-white border border-[#E2E8F0] rounded-[6px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Repair Jobs</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: `All (${workOrders.length})` },
                  { id: 'NEEDS_ACTION', label: `Needs Review (${actionQueue.length})` },
                  { id: 'FLAGGED_FRAUD', label: 'Blocked' },
                  { id: 'VERIFIED', label: 'Approved' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-3 py-1 rounded-[4px] text-xs font-semibold cursor-pointer transition ${
                      statusFilter === f.id
                        ? 'bg-[#003A70] text-white'
                        : 'text-[#475569] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#F1F5F9]">
              {filteredOrders.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-3">
                  <div className="text-sm font-bold text-[#0F172A]">
                    {workOrders.length === 0 ? 'Ready for Municipal Onboarding' : 'No jobs match this filter.'}
                  </div>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto">
                    {workOrders.length === 0
                      ? 'Start by registering your wards, CSD contractors, and municipal officials in Admin, then log your first repair job.'
                      : 'Try selecting "All" above or clearing your search query.'}
                  </p>
                  {workOrders.length === 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onChangeSection?.('ADMIN')}
                        className="px-4 py-2 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold cursor-pointer"
                      >
                        1. Onboard Wards &amp; Contractors
                      </button>
                      {canDispatch && (
                        <button
                          type="button"
                          onClick={() => setDispatchModalOpen(true)}
                          className="px-4 py-2 rounded-[4px] bg-white hover:bg-[#EDF4FA] text-[#003A70] border border-[#DCE3EC] text-xs font-bold cursor-pointer"
                        >
                          2. Log First Repair Job
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                filteredOrders.map((wo) => {
                  const st = SIMPLE_STATUS[wo.status] || { label: wo.status, cls: 'bg-slate-100 text-slate-700' };
                  const isFraud = wo.status === 'FLAGGED_FRAUD';
                  return (
                    <div
                      key={wo.id}
                      onClick={() => {
                        setSelectedOrder(wo);
                        if (wo.status !== 'REPORTED') setVerifyModalOrderId(wo.id);
                      }}
                      className="px-5 py-4 hover:bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#0F172A]">{wo.title}</span>
                          <span className={`text-[11px] px-2 py-0.5 border rounded-[4px] ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <div className="text-xs text-[#64748B] mt-1">
                          Ward {wo.ward_number} • {wo.street_address}
                          {wo.crew_name ? ` • ${wo.crew_name}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <span className="font-mono text-sm font-bold text-[#0F172A]">
                          {formatZar(wo.claimed_cost_zar || wo.estimated_cost_zar)}
                        </span>
                        {wo.status === 'REPORTED' ? (
                          <button
                            type="button"
                            disabled={!canDispatch || autoDispatchingId === wo.id}
                            onClick={() => handleAutoDispatch(wo.id)}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-[4px] bg-[#0066B3] hover:bg-[#003A70] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {autoDispatchingId === wo.id ? 'Assigning…' : 'Auto-Assign'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setVerifyModalOrderId(wo.id)}
                            className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-[4px] text-white text-xs font-bold cursor-pointer ${
                              isFraud ? 'bg-[#C81E1E] hover:bg-[#991B1B]' : 'bg-[#003A70] hover:bg-[#0066B3]'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {isFraud ? 'Inspect' : 'Review'}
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
      )}

      {/* VIEW 2: PAYMENTS */}
      {activeSection === 'PAYMENTS' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-gov-serif text-2xl font-black text-[#003A70]">Payments</h1>
              <p className="text-sm text-[#64748B]">Approved jobs ready for payout (90% now, 10% warranty hold).</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.downloadCsv('/certificates/export-batch', 'batho-pele-payout-batch.csv');
                } catch (err) {
                  showBanner('error', err.message || 'Could not export payout CSV.');
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export Payout CSV
            </button>
          </div>

          {certificates.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-[6px] py-14 px-6 text-center space-y-2">
              <div className="text-sm font-bold text-[#0F172A]">No Approved Payment Certificates Yet</div>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                Once a contractor repair passes 20m GPS, AI visual verification, and two-stage MFMA sign-off, its sealed payment certificate appears here ready for EFT export.
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {certificates.map((cert) => {
              const isHeld = (cert.retention_status || 'HELD_DEFECTS_PERIOD') === 'HELD_DEFECTS_PERIOD';
              const retBusy = retentionBusyCert === cert.cert_number;
              return (
                <div key={cert.cert_number} className="bg-white border border-[#E2E8F0] rounded-[6px] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="grid grid-cols-2 gap-0.5 bg-slate-100">
                      <img src={cert.before_photo_url} alt="Before" className="w-full aspect-[16/10] object-cover" />
                      <img src={cert.after_photo_url} alt="After" className="w-full aspect-[16/10] object-cover" />
                    </div>
                    <div className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#003A70]">{cert.cert_number}</span>
                        <span className="font-mono font-bold text-[#0F172A]">
                          {formatZar(cert.net_payable_zar || cert.verified_amount_zar)}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-[#0F172A]">{cert.title}</h3>
                      <div className="text-[#64748B]">{cert.contractor_name} • Ward {cert.ward_number}</div>
                      {isHeld && (
                        <button
                          type="button"
                          disabled={!canApprovePayment || retBusy}
                          onClick={() => handleRetentionAction(cert.cert_number, 'RELEASE')}
                          className="mt-2 w-full py-1.5 rounded-[4px] bg-[#EDF4FA] hover:bg-[#DCEBFA] disabled:opacity-40 text-[#003A70] text-xs font-bold cursor-pointer"
                        >
                          {retBusy ? 'Releasing…' : `Release 10% Hold (${formatZar(cert.retention_held_zar)})`}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="px-4 py-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveCertificate(cert)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#003A70] hover:underline cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> View Certificate
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveWhatsAppItem(cert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#25D366] text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* VIEW 3: CONTRACTORS */}
      {activeSection === 'CONTRACTORS' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-gov-serif text-2xl font-black text-[#003A70]">Contractors</h1>
            <p className="text-sm text-[#64748B]">Tax standing, trust score, and suspension controls.</p>
          </div>

          {crews.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-[6px] py-14 px-6 text-center space-y-3">
              <div className="text-sm font-bold text-[#0F172A]">No Contractors Onboarded Yet</div>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                Add your municipality&apos;s approved CSD contractors in Admin to issue 6-digit Foreman PINs and enable smart auto-dispatch.
              </p>
              <button
                type="button"
                onClick={() => onChangeSection?.('ADMIN')}
                className="px-4 py-2 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold cursor-pointer"
              >
                Onboard Contractors in Admin
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {crews.map((crew) => {
              const isSuspended = crew.status === 'SUSPENDED';
              const badTax = crew.csd_tax_status === 'NON_COMPLIANT';
              return (
                <div
                  key={crew.id}
                  className={`bg-white border rounded-[6px] p-5 flex flex-col justify-between space-y-4 ${
                    isSuspended ? 'border-red-300 bg-red-50/20' : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#0F172A]">{crew.name}</h3>
                        <div className="text-[#64748B]">{crew.lead_name}</div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[4px] ${isSuspended ? 'bg-[#C81E1E] text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                        {isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#F1F5F9] flex justify-between">
                      <span className="text-[#64748B]">Tax Status</span>
                      <span className={`font-bold ${badTax ? 'text-[#C81E1E]' : 'text-emerald-700'}`}>
                        {badTax ? 'Non-Compliant' : 'Compliant ✓'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Trust Score</span>
                      <span className="font-mono font-bold text-[#003A70]">{crew.trust_score} / 100</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#F1F5F9]">
                    <button
                      type="button"
                      disabled={!canApprovePayment || crewStatusBusyId === crew.id}
                      onClick={() => handleCrewStatusToggle(crew)}
                      className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-bold rounded-[4px] cursor-pointer disabled:opacity-40 ${
                        isSuspended
                          ? 'bg-[#003A70] text-white'
                          : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                      }`}
                    >
                      {isSuspended ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                      {isSuspended ? 'Reinstate' : 'Suspend'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPenaltyCrewId(crew.id)}
                      className="inline-flex items-center gap-1 py-1.5 px-3 bg-[#F8FAFC] hover:bg-[#EDF4FA] text-[#003A70] border border-[#DCE3EC] text-xs font-bold rounded-[4px] cursor-pointer"
                    >
                      <Gavel className="w-3.5 h-3.5" /> Penalty
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* VIEW 4: ADMIN, SECURITY & ERP */}
      {activeSection === 'ADMIN' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'GOVERNANCE', label: 'Officials, Contractors & Wards' },
              { id: 'SECURITY_ERP', label: 'Security, ERP & Backups' },
              { id: 'AUDIT', label: 'Audit Trail' },
              { id: 'NATIONAL', label: 'National Roll-Up' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAdminView(item.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-[4px] cursor-pointer border ${
                  adminView === item.id
                    ? 'bg-[#003A70] text-white border-[#003A70]'
                    : 'bg-white text-[#334155] hover:bg-[#EDF4FA] border-[#DCE3EC]'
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
            <div className="bg-white border border-[#E2E8F0] rounded-[6px] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#003A70]">Audit Trail ({auditLogs.length})</h2>
                <button
                  type="button"
                  disabled={verifyingChain}
                  onClick={handleVerifyAuditChain}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#003A70] text-white text-xs font-bold rounded-[4px] cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {verifyingChain ? 'Checking…' : 'Verify Zero Tampering'}
                </button>
              </div>
              {auditChainReport && (
                <div className={`px-5 py-2.5 border-b text-xs font-bold ${auditChainReport.intact ? 'bg-emerald-50 text-emerald-900 border-emerald-200' : 'bg-red-50 text-red-900 border-red-200'}`}>
                  {auditChainReport.intact
                    ? `✓ All ${auditChainReport.verified_entries} audit entries verified with zero tampering.`
                    : `Tampering detected at entry #${auditChainReport.broken_at_id}.`}
                </div>
              )}
              <div className="divide-y divide-[#F1F5F9] text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
      <PenaltyBlacklistModal crewId={penaltyCrewId} activeRole={activeRole} onClose={() => setPenaltyCrewId(null)} onFiled={() => onRefresh()} />
      <ExecutivePitchTour activeStepIndex={pitchStepIdx} onSelectStep={applyPitchStep} onClose={closePitchTour} />
    </div>
  );
}
