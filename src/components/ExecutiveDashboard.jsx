import React, { useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  Clock,
  Plus,
  Download,
  Search,
  MapPin,
  Eye,
  BarChart3,
  ClipboardCheck,
  Users,
  FileText,
  AlertOctagon,
  Building2,
  Award,
  MessageCircle,
  Printer,
  Lock,
  Cloud,
} from 'lucide-react';
import {
  api,
  CATEGORY_META,
  STATUS_META,
  INVOICE_META,
  CLIENT_ENTITIES,
  formatZar,
  formatDateTime,
  formatTimeAgo,
} from '../api.js';
import MunicipalMap from './MunicipalMap.jsx';
import VerificationModal from './VerificationModal.jsx';
import NewDispatchModal from './NewDispatchModal.jsx';
import CertificateModal from './CertificateModal.jsx';
import WhatsAppCardModal from './WhatsAppCardModal.jsx';
import IntegrationsConsole from './IntegrationsConsole.jsx';
import MayCoBriefModal from './MayCoBriefModal.jsx';
import DigitalTwin3D from './DigitalTwin3D.jsx';
import AnimatedCounter from './AnimatedCounter.jsx';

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
}) {
  const [subTab, setSubTab] = useState('COMMAND'); // COMMAND | CERTIFICATES | WHATSAPP | WARDS | FLEET | AUDIT | INTEGRATIONS
  const [clientEntityFilter, setClientEntityFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [verifyModalOrderId, setVerifyModalOrderId] = useState(null);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [activeWhatsAppItem, setActiveWhatsAppItem] = useState(null);
  const [mayCoBriefOpen, setMayCoBriefOpen] = useState(false);
  const [verifyingCsdId, setVerifyingCsdId] = useState(null);

  const [search, setSearch] = useState(initialSearch);
  React.useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [wardFilter, setWardFilter] = useState('ALL');
  const [quickAssigningId, setQuickAssigningId] = useState(null);

  const kpis = summary?.kpis || {};
  const wards = summary?.wards || [];
  const byCategory = summary?.by_category || [];

  const entityScopedOrders =
    clientEntityFilter === 'ALL'
      ? workOrders
      : workOrders.filter((wo) => wo.client_entity === clientEntityFilter);

  const filteredOrders = entityScopedOrders.filter((wo) => {
    if (statusFilter !== 'ALL' && wo.status !== statusFilter) return false;
    if (wardFilter !== 'ALL' && String(wo.ward_number) !== String(wardFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return [wo.id, wo.case_number, wo.title, wo.suburb, wo.street_address, wo.crew_name, wo.crew_csd_number, wo.client_entity]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    }
    return true;
  });

  const certifiedBatchTotalZar = certificates.reduce((s, c) => s + (c.verified_amount_zar || 0), 0);
  const certifiedNetPayableZar = certificates.reduce((s, c) => s + (c.net_payable_zar || c.verified_amount_zar || 0), 0);
  const certifiedRetentionZar = certificates.reduce((s, c) => s + (c.retention_held_zar || 0), 0);
  const canDispatch = activeRole ? activeRole.canDispatch : true;

  const handleQuickDispatch = async (woId, crewId) => {
    if (!crewId) return;
    setQuickAssigningId(woId);
    try {
      await api.dispatchCrew(woId, crewId);
      await onRefresh();
    } catch (err) {
      alert(err.message);
    } finally {
      setQuickAssigningId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Official gov.za Section Heading & Actions */}
      <div className="border-b-2 border-[#005A32] pb-3.5 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="font-gov-serif text-xl sm:text-2xl font-black text-[#005A32]">
            Municipal &amp; SOE Contractor Proof-of-Work Register
          </h1>
          <p className="text-xs text-[#444444] mt-1">
            External Contractor Verification &amp; SLA Enforcement • Plugs alongside SAP / Sebata / mSCOA • 20m GPS Geofence &amp; 10% Retention Gate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMayCoBriefOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] bg-[#FFF9E6] hover:bg-[#FFF0C2] text-[#5C4300] border border-[#C59B27] text-xs font-bold transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print MayCo Brief
          </button>
          <a
            href="/api/certificates/export-batch"
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] bg-[#F4F4EF] hover:bg-[#E8F2EC] text-[#005A32] border border-[#005A32] text-xs font-bold transition"
          >
            <Award className="w-3.5 h-3.5" />
            mSCOA Payout CSV
          </a>
          <button
            type="button"
            disabled={!canDispatch}
            title={!canDispatch ? `Role "${activeRole?.title}" is segregated from dispatching (MFMA Sec. 65)` : 'Dispatch contractor'}
            onClick={() => setDispatchModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#005A32] hover:bg-[#003D22] disabled:opacity-45 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            Dispatch Contractor
          </button>
        </div>
      </div>

      {/* Client Entity Scope Filter */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#D4D2C7] rounded-[3px] px-3 py-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#4B524D] mr-1">
          Organ of State:
        </span>
        {['ALL', ...CLIENT_ENTITIES].map((ent) => (
          <button
            key={ent}
            type="button"
            onClick={() => setClientEntityFilter(ent)}
            className={`px-2.5 py-1 rounded-[2px] text-xs font-bold transition cursor-pointer border ${
              clientEntityFilter === ent
                ? 'bg-[#005A32] text-white border-[#005A32]'
                : 'bg-[#F4F4EF] text-[#3D423E] hover:bg-[#E8F2EC] border-[#D4D2C7]'
            }`}
          >
            {ent === 'ALL' ? 'All District & SOE Works' : ent}
          </button>
        ))}
      </div>

      {/* Interactive 3D / 4D South African Municipal Infrastructure Digital Twin */}
      <DigitalTwin3D
        workOrders={entityScopedOrders}
        crews={crews}
        summary={summary}
        onSelectWorkOrder={(wo) => {
          setSelectedOrder(wo);
          setVerifyModalOrderId(wo.id);
        }}
      />

      {/* 4 Animated 3D Government KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 gov-fade-in">
        <div className="gov-3d-card bg-white border-t-4 border-t-[#A61C1C] border border-[#CCCCCC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#A61C1C]">
              Ghost-Billing Blocked
            </span>
            <ShieldAlert className="w-4 h-4 text-[#A61C1C]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#1A1D1A]">
            <AnimatedCounter value={kpis.blocked_fraud_zar || 0} prefix="R " />
          </div>
          <p className="text-xs text-[#4B524D] mt-1">
            <b className="text-[#A61C1C]">{kpis.flagged_fraud_count || 0} irregular claims</b> blocked by 20m GPS, SHA-256 &amp; CSD Tax gate
          </p>
        </div>

        <div className="gov-3d-card bg-white border-t-4 border-t-[#005A32] border border-[#CCCCCC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#005A32]">
              Certified Net Payable (90%)
            </span>
            <Award className="w-4 h-4 text-[#005A32]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-[#1A1D1A]">
              <AnimatedCounter value={certifiedNetPayableZar} prefix="R " />
            </span>
          </div>
          <p className="text-xs text-[#4B524D] mt-1">
            {kpis.certificates_issued_count || 0} certificates • <b className="font-mono">{formatZar(certifiedRetentionZar)}</b> held in 10% retention
          </p>
        </div>

        <div className="gov-3d-card bg-white border-t-4 border-t-[#C59B27] border border-[#CCCCCC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A6808]">
              Invoices Held Pending Proof
            </span>
            <ClipboardCheck className="w-4 h-4 text-[#8A6808]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-[#1A1D1A]">
              <AnimatedCounter value={kpis.pending_verification_count || 0} suffix=" Jobs" />
            </span>
            <span className="text-xs font-mono font-bold text-[#8A6808]">
              ({formatZar(kpis.held_pending_zar)})
            </span>
          </div>
          <p className="text-xs text-[#4B524D] mt-1">
            Locked under MFMA Sec. 65 until technical &amp; resident QA passes
          </p>
        </div>

        <div className="gov-3d-card bg-white border-t-4 border-t-[#1A1D1A] border border-[#CCCCCC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#3D423E]">
              Ward Councillor WhatsApp
            </span>
            <MessageCircle className="w-4 h-4 text-[#005A32]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-extrabold text-[#1A1D1A]">
              <AnimatedCounter value={kpis.whatsapp_cards_sent_count || 0} suffix=" Sent" />
            </span>
            <span className="text-xs font-bold text-[#005A32]">
              <AnimatedCounter value={kpis.sla_compliance_pct ?? 100} suffix="% SLA" />
            </span>
          </div>
          <p className="text-xs text-[#4B524D] mt-1">
            Auto-sent verified Before &amp; After proof cards to Ward Councillors
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs (Formal gov.za flat tabs) */}
      <div className="bg-white border border-[#D4D2C7] rounded-[3px] px-2 flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'COMMAND', label: 'Live Map & Work Orders', icon: MapPin },
          { id: 'CERTIFICATES', label: `MFMA Certificates & 10% Retention (${certificates.length})`, icon: Award },
          { id: 'WHATSAPP', label: `Councillor WhatsApp (${whatsappNotifications.length})`, icon: MessageCircle },
          { id: 'WARDS', label: 'Ward SLA & Budget', icon: BarChart3 },
          { id: 'FLEET', label: 'CSD & Tax Compliance', icon: Users },
          { id: 'AUDIT', label: 'AGSA Audit Trail', icon: FileText },
          { id: 'INTEGRATIONS', label: 'Integrations & Cloud', icon: Cloud },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs font-bold border-b-3 transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#005A32] text-[#005A32] bg-[#E8F2EC]/60'
                  : 'border-transparent text-[#4B524D] hover:text-[#1A1D1A] hover:bg-[#F4F4EF]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: COMMAND MAP & WORK ORDERS */}
      {subTab === 'COMMAND' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-8">
              <MunicipalMap
                workOrders={entityScopedOrders}
                crews={crews}
                selectedOrder={selectedOrder}
                onSelectOrder={(wo) => setSelectedOrder(wo)}
                onOpenVerify={(wo) => setVerifyModalOrderId(wo.id)}
              />
            </div>

            <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <AlertOctagon className="w-4 h-4 text-red-600" />
                  Verification & Fraud Queue
                </h2>
                <span className="text-[11px] font-mono font-bold text-slate-500">
                  {entityScopedOrders.filter((w) => ['FLAGGED_FRAUD', 'PENDING_VERIFICATION', 'REPORTED'].includes(w.status)).length} items
                </span>
              </div>

              <div className="divide-y divide-slate-100 overflow-y-auto max-h-[430px] flex-1">
                {entityScopedOrders
                  .filter((w) => ['FLAGGED_FRAUD', 'PENDING_VERIFICATION', 'REPORTED'].includes(w.status))
                  .map((wo) => {
                    const isFraud = wo.status === 'FLAGGED_FRAUD';
                    const isPending = wo.status === 'PENDING_VERIFICATION';
                    return (
                      <div
                        key={wo.id}
                        onClick={() => setSelectedOrder(wo)}
                        className={`p-3.5 transition cursor-pointer hover:bg-slate-50 ${
                          selectedOrder?.id === wo.id ? 'bg-emerald-50/60 ring-1 ring-inset ring-emerald-300' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-[11px] font-bold text-slate-600">{wo.id}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${STATUS_META[wo.status]?.badgeClass}`}>
                            {STATUS_META[wo.status]?.label}
                          </span>
                        </div>
                        <div className="text-[10px] font-bold text-emerald-800">{wo.client_entity}</div>
                        <p className="text-xs font-bold text-slate-900 leading-snug">{wo.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Ward {wo.ward_number} • {wo.crew_name || 'Unassigned'}
                        </p>

                        {isFraud && wo.fraud_flags[0] && (
                          <div className="mt-2 px-2.5 py-1.5 rounded-md bg-red-50 border border-red-200 text-[11px] text-red-800 font-medium">
                            {wo.fraud_flags[0].title}
                          </div>
                        )}

                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-slate-800">
                            {formatZar(wo.claimed_cost_zar || wo.estimated_cost_zar)}
                          </span>

                          {wo.status === 'REPORTED' ? (
                            <select
                              disabled={quickAssigningId === wo.id}
                              defaultValue=""
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleQuickDispatch(wo.id, e.target.value)}
                              className="text-[11px] font-semibold bg-slate-900 text-white rounded-md px-2 py-1 cursor-pointer"
                            >
                              <option value="" disabled>Dispatch Contractor…</option>
                              {crews.filter((c) => c.status !== 'SUSPENDED').map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setVerifyModalOrderId(wo.id);
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                                isFraud
                                  ? 'bg-red-600 hover:bg-red-700 text-white'
                                  : isPending
                                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                  : 'bg-slate-800 text-white'
                              }`}
                            >
                              <Eye className="w-3 h-3" />
                              {isFraud ? 'Inspect Blocked Claim' : 'Issue Certificate'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Full Work Orders Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Subcontractor Work Orders & Proof-of-Work Register ({filteredOrders.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Every repair requires ≤20m GPS lock, live in-app camera photos, and minimum repair time before Finance can release payment.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID, CSD, street, SOE..."
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="FLAGGED_FRAUD">Ghost-Billing Blocked</option>
                  <option value="PENDING_VERIFICATION">Awaiting Certificate</option>
                  <option value="REPORTED">Unassigned</option>
                  <option value="DISPATCHED">Dispatched</option>
                  <option value="IN_PROGRESS">On-Site</option>
                  <option value="VERIFIED">Certified & Verified</option>
                </select>
                <select
                  value={wardFilter}
                  onChange={(e) => setWardFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">All Wards</option>
                  {wards.map((w) => (
                    <option key={w.ward_number} value={w.ward_number}>
                      Ward {w.ward_number} — {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-[#CCCCCC]">
                <thead>
                  <tr className="bg-[#005A32] text-white border-b-2 border-[#C89B3C] text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-4">Job Card &amp; Case #</th>
                    <th className="py-2.5 px-3">Ward &amp; Corridor</th>
                    <th className="py-2.5 px-3">Subcontractor / CSD</th>
                    <th className="py-2.5 px-3">20m GPS &amp; Time</th>
                    <th className="py-2.5 px-3">Status &amp; Certificate</th>
                    <th className="py-2.5 px-3 text-right">Claim / Est.</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDDDD6] text-xs">
                  {filteredOrders.map((wo) => {
                    const cat = CATEGORY_META[wo.category] || {};
                    const st = STATUS_META[wo.status] || {};
                    const inv = INVOICE_META[wo.invoice_status] || {};
                    const isSelected = selectedOrder?.id === wo.id;

                    return (
                      <tr
                        key={wo.id}
                        onClick={() => setSelectedOrder(wo)}
                        className={`hover:bg-slate-50/90 transition cursor-pointer ${
                          wo.status === 'FLAGGED_FRAUD' ? 'bg-red-50/30' : isSelected ? 'bg-emerald-50/40' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="font-mono font-bold text-slate-800">{wo.id}</span>
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${cat.bgClass}`}>
                              {cat.short}
                            </span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              👥 {wo.resident_reports_count || 1}
                            </span>
                            {wo.resident_disputes > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                                👎 {wo.resident_disputes} Disputed
                              </span>
                            )}
                            {wo.resident_disputes === 0 && wo.resident_confirmations > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                👍 {wo.resident_confirmations} QA
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-slate-900 line-clamp-1">{wo.title}</div>
                          <div className="text-[10px] font-bold text-[#005A32]">
                            {wo.client_entity} {wo.case_number ? `• Case: ${wo.case_number}` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">Ward {wo.ward_number} • {wo.suburb}</div>
                          <div className="text-[11px] text-slate-500">{wo.street_address}</div>
                        </td>

                        <td className="py-3 px-3">
                          {wo.crew_name ? (
                            <>
                              <div className="font-semibold text-slate-800">{wo.crew_name}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {wo.crew_csd_number} • {wo.crew_cidb_grade}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400 italic">Awaiting dispatch</span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1 font-mono text-[11px]">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                wo.before_photo_url
                                  ? wo.before_distance_m > 20
                                    ? 'bg-red-100 text-red-700 font-bold'
                                    : 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              B:{wo.before_photo_url ? `${wo.before_distance_m}m` : '—'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                wo.after_photo_url
                                  ? wo.after_distance_m > 20 || wo.fraud_flags.some((f) => f.code === 'DUPLICATE_PHOTO_HASH')
                                    ? 'bg-red-100 text-red-700 font-bold'
                                    : 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              A:{wo.after_photo_url ? `${wo.after_distance_m}m` : '—'}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 font-mono">
                            <Clock className="w-3 h-3" />
                            {wo.repair_duration_min !== null ? `${wo.repair_duration_min}m on-site` : `Min ${wo.min_repair_minutes}m`}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full border ${st.badgeClass}`}>
                            {st.label}
                          </span>
                          <div className="mt-1">
                            {wo.certificate_number ? (
                              <span className="font-mono text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                                {wo.certificate_number}
                              </span>
                            ) : (
                              <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded ${inv.className}`}>
                                {inv.label}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right font-mono">
                          <div className="font-bold text-slate-900">
                            {formatZar(wo.claimed_cost_zar || wo.estimated_cost_zar)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {wo.claimed_cost_zar ? 'Invoiced' : 'Est.'}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setVerifyModalOrderId(wo.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#005A32] hover:bg-[#00351D] text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Inspect
                          </button>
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

      {/* TAB 2: AUTOMATED INVOICE GATEKEEPING & COMPLETION CERTIFICATES */}
      {subTab === 'CERTIFICATES' && (
        <div className="space-y-4">
          <div className="bg-white border-l-4 border-l-[#005A32] border border-[#D4D2C7] rounded-[3px] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#005A32] text-xs font-extrabold uppercase tracking-wider">
                <Lock className="w-4 h-4" />
                <span>MFMA Section 65 • Automated Finance & mSCOA Payout Gate</span>
              </div>
              <h2 className="font-gov-serif text-lg font-black text-[#1A1D1A] mt-1">
                Verified Completion Certificates & 10% Defects Retention Batch
              </h2>
              <p className="text-xs text-[#4B524D] mt-1 max-w-2xl">
                Every certificate is mapped to its mSCOA Vote Code, verified against National Treasury CSD Tax Compliance, and automatically retains 10% for defects liability. Blocked ghost-contractor claims ({formatZar(kpis.blocked_fraud_zar)}) are excluded from the EFT batch.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="bg-[#F4F4EF] border border-[#D4D2C7] rounded-[3px] px-4 py-2 text-right">
                <div className="text-[10px] uppercase text-[#4B524D] font-bold">Net EFT Payable (90%)</div>
                <div className="font-mono text-lg font-black text-[#005A32]">{formatZar(certifiedNetPayableZar)}</div>
                <div className="text-[10px] font-mono text-[#8A6808]">Retention Held: {formatZar(certifiedRetentionZar)}</div>
              </div>
              <a
                href="/api/certificates/export-batch"
                download
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-[2px] bg-[#005A32] hover:bg-[#003D22] text-white text-xs font-extrabold"
              >
                <Download className="w-4 h-4" />
                Export mSCOA Payout CSV
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {certificates.map((cert) => (
              <div
                key={cert.cert_number}
                className="bg-white rounded-xl border border-emerald-200 shadow-xs overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="px-4 py-3 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
                    <span className="font-mono text-xs font-black text-emerald-900">{cert.cert_number}</span>
                    <span className="font-mono text-xs font-extrabold text-slate-900">
                      {formatZar(cert.verified_amount_zar)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-2 bg-slate-100">
                    <img src={cert.before_photo_url} alt="Before" className="w-full aspect-[16/10] object-cover rounded" />
                    <img src={cert.after_photo_url} alt="After" className="w-full aspect-[16/10] object-cover rounded" />
                  </div>

                  <div className="p-4 space-y-2 text-xs">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">{cert.client_entity}</div>
                    <h3 className="font-bold text-slate-900 leading-snug">{cert.title}</h3>
                    <div className="text-[11px] text-slate-500">
                      Ward {cert.ward_number} • {cert.street_address}
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Contractor</span>
                        <span className="font-semibold text-slate-800">{cert.contractor_name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">mSCOA Vote / CSD</span>
                        <span className="font-mono text-slate-800">{cert.mscoa_vote_code || '0140-2210-RDS'} • {cert.csd_number}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">10% Retention / Net EFT</span>
                        <span className="font-mono font-bold text-[#005A32]">
                          -{formatZar(cert.retention_held_zar)} → {formatZar(cert.net_payable_zar || cert.verified_amount_zar)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">GPS & Duration</span>
                        <span className="font-mono font-bold text-emerald-700">
                          {cert.before_distance_m}m / {cert.after_distance_m}m • {cert.repair_duration_min}m ✓
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCertificate(cert)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF Certificate
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveWhatsAppItem(cert)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Card
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: WARD COUNCILLOR WHATSAPP PROOF FEED */}
      {subTab === 'WHATSAPP' && (
        <div className="space-y-4">
          <div className="bg-[#075E54] text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[#25D366] text-xs font-extrabold uppercase tracking-wider">
                <MessageCircle className="w-4 h-4" />
                <span>Automated Ward Councillor & Foreman WhatsApp Proof Bridge</span>
              </div>
              <h2 className="text-lg font-extrabold mt-1">
                Verified Before & After Proof Cards Ready for Community WhatsApp Groups
              </h2>
              <p className="text-xs text-emerald-100 mt-1 max-w-2xl">
                Every time a repair passes the 20m GPS lock and receives its Completion Certificate, Batho Pele InfraTrack automatically sends a shareable proof card to the Ward Councillor — turning councillors into champions of verified service delivery.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {whatsappNotifications.map((notif) => (
              <div key={notif.id} className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="px-4 py-2.5 bg-[#ECE5DD] border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">{notif.recipient_name}</div>
                      <div className="text-[10px] font-mono text-slate-600">
                        Ward {notif.ward_number} • {notif.recipient_phone}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Delivered ✓✓
                    </span>
                  </div>

                  <div className="p-3 bg-[#f7f4ef] space-y-2.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <img src={notif.before_photo_url} alt="Before" className="w-full aspect-[16/10] object-cover rounded border border-slate-300" />
                      <img src={notif.after_photo_url} alt="After" className="w-full aspect-[16/10] object-cover rounded border border-emerald-400" />
                    </div>
                    <div className="bg-[#DCF8C6] rounded-xl p-2.5 text-[11px] text-slate-800 border border-emerald-200">
                      <div className="font-bold text-emerald-950">{notif.title}</div>
                      <div className="text-[10px] text-slate-600 mt-0.5">
                        {notif.street_address} • {notif.certificate_number}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400">{formatDateTime(notif.sent_at)}</span>
                  <button
                    type="button"
                    onClick={() => setActiveWhatsAppItem(notif)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Preview / Share Card
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: WARD SLA & BUDGET */}
      {subTab === 'WARDS' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {byCategory.map((item) => {
              const meta = CATEGORY_META[item.category];
              const pct = item.total ? Math.round((item.verified / item.total) * 100) : 0;
              return (
                <div key={item.category} className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded border ${meta.bgClass}`}>{meta.label}</span>
                    <span className="font-mono text-xs font-bold text-slate-700">{item.total} Total</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center my-3">
                    <div className="bg-emerald-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-emerald-800 font-mono">{item.verified}</div>
                      <div className="text-[10px] font-semibold text-emerald-700">Certified</div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-blue-800 font-mono">{item.active}</div>
                      <div className="text-[10px] font-semibold text-blue-700">Active</div>
                    </div>
                    <div className="bg-red-50 rounded-lg p-2">
                      <div className="text-lg font-extrabold text-red-700 font-mono">{item.flagged}</div>
                      <div className="text-[10px] font-semibold text-red-600">Blocked</div>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">District & Local Municipality Ward Scorecard</h2>
              <a
                href="/api/reports/export"
                download
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" /> Full Audit CSV
              </a>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border border-[#CCCCCC]">
                <thead>
                  <tr className="bg-[#005A32] text-white border-b-2 border-[#C89B3C] text-[11px] font-bold uppercase">
                    <th className="py-2.5 px-4">Ward &amp; Municipality</th>
                    <th className="py-2.5 px-3">Ward Councillor (WhatsApp)</th>
                    <th className="py-2.5 px-3 text-center">Open</th>
                    <th className="py-2.5 px-3 text-center">Certified</th>
                    <th className="py-2.5 px-3 text-center">SLA</th>
                    <th className="py-2.5 px-3 text-right">Certified Payouts</th>
                    <th className="py-2.5 px-4 text-right">Ghost-Billing Blocked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDDDD6]">
                  {wards.map((w) => (
                    <tr key={w.ward_number} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">Ward {w.ward_number} — {w.name}</div>
                        <div className="text-[11px] text-slate-500">{w.region}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{w.councillor_name}</div>
                        <div className="font-mono text-[10px] text-emerald-700">{w.councillor_whatsapp}</div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold">{w.open_jobs}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-emerald-700">{w.verified_jobs}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold">{w.sla_pct}%</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold">{formatZar(w.verified_spend_zar)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-red-700">
                        {w.blocked_fraud_zar > 0 ? formatZar(w.blocked_fraud_zar) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CSD EXTERNAL CONTRACTORS */}
      {subTab === 'FLEET' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {crews.map((crew) => {
            const isSuspended = crew.status === 'SUSPENDED';
            return (
              <div
                key={crew.id}
                className={`bg-white rounded-xl border p-4 shadow-2xs flex flex-col justify-between ${
                  isSuspended ? 'border-red-300 bg-red-50/20' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded mb-1.5 bg-slate-100 text-slate-700 border border-slate-200">
                        {crew.entity_type === 'EXTERNAL_CONTRACTOR' ? `CSD Subcontractor • CIDB ${crew.cidb_grade}` : 'District Rapid Unit'}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{crew.name}</h3>
                      <p className="text-xs text-slate-500">{crew.department}</p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isSuspended ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                      {crew.status}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">CSD Supplier Ref</span>
                      <span className="font-mono font-semibold">{crew.csd_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">SARS / CSD Tax Pin</span>
                      <span
                        className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                          crew.csd_tax_status === 'NON_COMPLIANT'
                            ? 'bg-[#FDF2F2] text-[#A61C1C] border border-[#E5B4B4]'
                            : 'bg-[#E8F2EC] text-[#005A32] border border-[#B7D6C4]'
                        }`}
                      >
                        {crew.csd_tax_status === 'NON_COMPLIANT' ? 'NON-COMPLIANT (BLOCKED)' : 'TAX COMPLIANT ✓'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Foreman</span>
                      <span className="font-medium">{crew.lead_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Last GPS Ping</span>
                      <span className="font-mono text-slate-600">{formatTimeAgo(crew.last_ping_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-600">Proof-of-Work Trust Score</span>
                    <span className={`font-mono font-extrabold ${crew.trust_score >= 85 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {crew.trust_score}/100
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${crew.trust_score >= 85 ? 'bg-[#005A32]' : 'bg-[#A61C1C]'}`}
                      style={{ width: `${crew.trust_score}%` }}
                    />
                  </div>
                  {crew.entity_type === 'EXTERNAL_CONTRACTOR' && (
                    <button
                      type="button"
                      disabled={verifyingCsdId === crew.id}
                      onClick={async () => {
                        setVerifyingCsdId(crew.id);
                        try {
                          await api.verifyCsdSupplier(crew.csd_number);
                          await onRefresh();
                        } finally {
                          setVerifyingCsdId(null);
                        }
                      }}
                      className="mt-3 w-full py-1.5 rounded-[2px] bg-[#F4F4EF] hover:bg-[#E8F2EC] border border-[#D4D2C7] text-[#005A32] text-[11px] font-bold cursor-pointer"
                    >
                      {verifyingCsdId === crew.id ? 'Checking National Treasury CSD...' : 'Re-Verify CSD & SARS Tax Pin'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 6: MFMA AUDIT TRAIL */}
      {subTab === 'AUDIT' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">MFMA & Auditor-General (AGSA) Immutable Audit Ledger</h2>
            <span className="text-xs font-mono text-slate-500">{auditLogs.length} events</span>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.map((log) => (
              <div key={log.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                        log.severity === 'CRITICAL'
                          ? 'bg-red-100 text-red-800'
                          : log.severity === 'SUCCESS'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {log.action}
                    </span>
                    {log.work_order_id && (
                      <button
                        type="button"
                        onClick={() => setVerifyModalOrderId(log.work_order_id)}
                        className="font-mono text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        {log.work_order_id}
                      </button>
                    )}
                    <span className="text-xs font-semibold text-slate-800">{log.actor}</span>
                  </div>
                  <p className="text-xs text-slate-600">{log.details}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">{formatDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: ENTERPRISE INTEGRATIONS & SA CLOUD READINESS */}
      {subTab === 'INTEGRATIONS' && <IntegrationsConsole onRefresh={onRefresh} />}

      {/* Modals */}
      <VerificationModal
        workOrderId={verifyModalOrderId}
        activeRole={activeRole}
        onClose={() => setVerifyModalOrderId(null)}
        onUpdated={() => onRefresh()}
        onOpenCertificate={(cert) => setActiveCertificate(cert)}
        onOpenWhatsApp={(wo) => setActiveWhatsAppItem(wo)}
      />

      <NewDispatchModal
        open={dispatchModalOpen}
        onClose={() => setDispatchModalOpen(false)}
        wards={wards}
        crews={crews}
        onCreated={() => onRefresh()}
      />

      <CertificateModal
        certificate={activeCertificate}
        onClose={() => setActiveCertificate(null)}
      />

      <WhatsAppCardModal
        item={activeWhatsAppItem}
        onClose={() => setActiveWhatsAppItem(null)}
        onSent={() => onRefresh()}
      />

      <MayCoBriefModal
        open={mayCoBriefOpen}
        onClose={() => setMayCoBriefOpen(false)}
        summary={summary}
        crews={crews}
        certificates={certificates}
      />
    </div>
  );
}
