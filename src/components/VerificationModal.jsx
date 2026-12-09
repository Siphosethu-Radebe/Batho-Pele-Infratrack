import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  ShieldAlert,
  MapPin,
  Clock,
  Fingerprint,
  FileWarning,
  Banknote,
  Camera,
  UserCheck,
  AlertTriangle,
  Award,
  MessageCircle,
  Lock,
} from 'lucide-react';
import {
  api,
  CATEGORY_META,
  STATUS_META,
  INVOICE_META,
  formatZar,
  formatDateTime,
} from '../api.js';
import BeforeAfterSlider from './BeforeAfterSlider.jsx';
import VisualForensicPanel from './VisualForensicPanel.jsx';

export default function VerificationModal({
  workOrderId,
  activeRole,
  onClose,
  onUpdated,
  onOpenCertificate,
  onOpenWhatsApp,
  onOpenDossier,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');
  const [showForensics, setShowForensics] = useState(false);

  useEffect(() => {
    if (!workOrderId) return;
    let active = true;
    setLoading(true);
    setError('');
    setSuccessBanner('');
    api
      .getWorkOrder(workOrderId)
      .then((res) => {
        if (active) {
          setData(res);
          setNotes(res.work_order?.verification_notes || '');
        }
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [workOrderId]);

  if (!workOrderId) return null;

  const wo = data?.work_order;
  const auditLogs = data?.audit_logs || [];
  const certificate = data?.certificate;
  const residentFeedback = data?.resident_feedback || [];

  const handleDecision = async (decision) => {
    setSubmitting(true);
    setError('');
    setSuccessBanner('');
    try {
      const res = await api.verifyWorkOrder(wo.id, {
        decision,
        notes:
          notes.trim() ||
          (decision === 'APPROVE'
            ? 'Strict ≤20m GPS lock, live camera capture, and minimum repair time verified. MFMA Completion Certificate issued.'
            : decision === 'ESCALATE_SIU'
            ? 'Invoice permanently frozen and contractor suspended pending SIU/AGSA investigation.'
            : 'Work rejected; contractor instructed to remediate at own cost.'),
        verifier_name: activeRole ? `${activeRole.name} (${activeRole.title})` : 'M. Nkomo (CFO / MFMA Payment Gatekeeper)',
      });
      const refreshed = await api.getWorkOrder(wo.id);
      setData(refreshed);
      if (decision === 'APPROVE' && res.certificate) {
        setSuccessBanner(
          `Certificate ${res.certificate.cert_number} issued & Verified WhatsApp Proof Card auto-dispatched to ${wo.councillor_name}!`
        );
      }
      onUpdated?.(res.work_order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderPhotoCard = (stage, photoUrl, lat, lng, capturedAt, distanceM, hash, source) => {
    const isMissing = !photoUrl;
    const limit = wo?.geofence_limit_m || 20;
    const isOutside = distanceM !== null && distanceM !== undefined && distanceM > limit;

    return (
      <div
        className={`rounded-xl border overflow-hidden flex flex-col ${
          isOutside ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-slate-600" />
            <span className="text-xs font-bold uppercase tracking-wide text-slate-800">
              {stage === 'BEFORE' ? 'Before Repair' : 'After Repair'}
            </span>
          </div>
          {!isMissing && distanceM !== null && (
            <span
              className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${
                isOutside
                  ? 'bg-red-100 text-red-700 border border-red-300'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}
            >
              {isOutside
                ? `${distanceM.toLocaleString()}m — OUTSIDE ${limit}m`
                : `${distanceM}m ✓ ≤ ${limit}m`}
            </span>
          )}
        </div>

        <div className="relative bg-slate-900 aspect-[16/10] flex items-center justify-center overflow-hidden">
          {isMissing ? (
            <div className="text-center p-6 text-slate-400">
              <Camera className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-medium">Awaiting live in-app {stage.toLowerCase()} photo</p>
            </div>
          ) : (
            <img src={photoUrl} alt={`${stage} proof`} className="w-full h-full object-cover" />
          )}
        </div>

        <div className="p-3 text-xs space-y-1.5 bg-white">
          <div className="flex items-center justify-between text-slate-600">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              Capture GPS
            </span>
            <span className={`font-mono font-medium ${isOutside ? 'text-red-700 font-bold' : 'text-slate-900'}`}>
              {lat ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : 'Pending'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Timestamp
            </span>
            <span className="font-mono text-slate-900">{formatDateTime(capturedAt)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              Camera Policy
            </span>
            <span className="font-mono text-[11px] font-semibold text-emerald-700">
              {source === 'IN_APP_LIVE_CAMERA' ? 'Live In-App Cam ✓' : source || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span className="flex items-center gap-1.5">
              <Fingerprint className="w-3.5 h-3.5 text-slate-400" />
              SHA-256 Digest
            </span>
            <span className="font-mono text-[11px] text-slate-700">
              {hash ? `${hash.slice(0, 14)}…` : '—'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-[3px] shadow-2xl border-2 border-[#003A70] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 bg-[#003A70] text-white border-b-4 border-[#003A70] flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700">
                {wo?.id || workOrderId}
              </span>
              {wo && (
                <>
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-800/70 text-emerald-100 font-semibold">
                    {wo.client_entity}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-slate-200 font-medium">
                    {CATEGORY_META[wo.category]?.label}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_META[wo.status]?.badgeClass}`}>
                    {STATUS_META[wo.status]?.label || wo.status}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-lg font-bold leading-snug">{wo?.title || 'Loading Verification...'}</h3>
            {wo && (
              <p className="text-xs text-slate-300 mt-0.5">
                {wo.street_address}, {wo.suburb} • Ward {wo.ward_number} ({wo.councillor_name}) • On-Site Duration:{' '}
                <span className="font-mono text-emerald-300 font-bold">
                  {wo.repair_duration_min !== null ? `${wo.repair_duration_min} min (min ${wo.min_repair_minutes}m)` : 'In progress'}
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1 bg-slate-50/70">
          {loading && <div className="py-12 text-center text-sm text-slate-500">Loading GPS proof...</div>}
          {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

          {successBanner && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 text-xs font-bold flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                {successBanner}
              </span>
              <div className="flex items-center gap-2">
                {certificate && (
                  <button
                    type="button"
                    onClick={() => onOpenCertificate?.({ ...certificate, ...wo })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" />
                    View PDF Certificate
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenWhatsApp?.(wo)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#25D366] text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp Proof Card
                </button>
              </div>
            </div>
          )}

          {wo && !loading && (
            <>
              {/* Quick Certificate + WhatsApp Actions if already certified */}
              {certificate && !successBanner && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-emerald-950">
                    <span className="font-mono font-black text-emerald-800">{certificate.cert_number}</span>{' '}
                    issued for <b className="font-mono">{formatZar(certificate.verified_amount_zar)}</b> — Finance Payout Unlocked & Councillor WhatsApp Notified.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenCertificate?.({ ...certificate, ...wo })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Print / PDF Certificate
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWhatsApp?.(wo)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Councillor WhatsApp Card
                    </button>
                  </div>
                </div>
              )}

              {wo.fraud_flags.length > 0 && (
                <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-extrabold text-red-900">
                          PROOF-OF-WORK ENGINE BLOCKED CERTIFICATE ({wo.fraud_flags.length} VIOLATIONS)
                        </h4>
                        <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-red-600 text-white">
                          SCORE: {wo.verification_score}/100
                        </span>
                      </div>
                      <ul className="mt-2.5 space-y-2">
                        {wo.fraud_flags.map((flag, idx) => (
                          <li key={idx} className="bg-white/90 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-900">
                            <span className="font-bold">[{flag.severity}] {flag.title}:</span> {flag.detail}
                          </li>
                        ))}
                      </ul>
                      {onOpenDossier && (
                        <div className="mt-3 flex justify-end">
                          <button
                            type="button"
                            onClick={() => onOpenDossier(wo.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-bold cursor-pointer"
                          >
                            <FileWarning className="w-3.5 h-3.5" />
                            Generate SIU / AGSA Forensic Dossier (MFMA Sec. 32)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {wo.resident_photo_url && (
                <div className="bg-white rounded-[3px] border border-[#DCE3EC] p-3.5 flex flex-col sm:flex-row items-start gap-3.5">
                  <img
                    src={wo.resident_photo_url}
                    alt="Citizen reported fault"
                    className="w-full sm:w-44 aspect-[16/10] object-cover rounded-[2px] border border-[#DCE3EC] shrink-0"
                  />
                  <div className="text-xs space-y-1">
                    <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 bg-[#EDF4FA] text-[#003A70] border border-[#C8DDF0] rounded-[2px]">
                      Citizen Reported Photo (Optional Intake)
                    </span>
                    <p className="font-bold text-[#0F172A]">Submitted by Resident for Dispatch Visual Context</p>
                    <p className="text-[#525866]">
                      Stored separately from contractor proof — contractors must still capture their own 20m GPS-locked live Before & After photos on site.
                    </p>
                  </div>
                </div>
              )}

              {/* Interactive Before / After Wipe Comparison Slider */}
              {wo.before_photo_url && wo.after_photo_url && (
                <BeforeAfterSlider
                  beforeUrl={wo.before_photo_url}
                  afterUrl={wo.after_photo_url}
                  beforeLabel={`BEFORE (${wo.before_distance_m ?? 0}m GPS)`}
                  afterLabel={`AFTER (${wo.after_distance_m ?? 0}m GPS)`}
                />
              )}

              {/* Simple 3-Check Summary Strip (Instant Understanding in 2 Seconds) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className={`p-3 rounded-[3px] border ${wo.before_distance_m > 20 || wo.after_distance_m > 20 ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-white border-[#DCE3EC]'}`}>
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">1. On-Site GPS (≤ 20m)</div>
                  <div className={`font-bold mt-0.5 ${wo.before_distance_m > 20 || wo.after_distance_m > 20 ? 'text-[#C81E1E]' : 'text-emerald-700'}`}>
                    {wo.after_photo_url
                      ? wo.before_distance_m > 20 || wo.after_distance_m > 20
                        ? `FAILED (${wo.after_distance_m}m away)`
                        : `PASSED (${wo.before_distance_m ?? 0}m / ${wo.after_distance_m ?? 0}m) ✓`
                      : 'Waiting for After photo'}
                  </div>
                </div>
                <div className={`p-3 rounded-[3px] border ${data?.visual_audit?.verdict === 'VISUAL_FRAUD_DETECTED' ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-white border-[#DCE3EC]'}`}>
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">2. AI Photo Check</div>
                  <div className={`font-bold mt-0.5 ${data?.visual_audit?.verdict === 'VISUAL_FRAUD_DETECTED' ? 'text-[#C81E1E]' : 'text-emerald-700'}`}>
                    {data?.visual_audit?.verdict === 'VISUAL_FRAUD_DETECTED'
                      ? 'FAILED — Suspicious / Recycled Photo ✕'
                      : data?.visual_audit?.verdict === 'VERIFIED_REPAIR_CONFIRMED'
                      ? `PASSED — Repair Confirmed (${data.visual_audit.visual_confidence_score}%) ✓`
                      : 'Pending completion photo'}
                  </div>
                </div>
                <div className={`p-3 rounded-[3px] border ${wo.crew_csd_tax_status === 'NON_COMPLIANT' ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-white border-[#DCE3EC]'}`}>
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">3. Tax &amp; Time On-Site</div>
                  <div className={`font-bold mt-0.5 ${wo.crew_csd_tax_status === 'NON_COMPLIANT' ? 'text-[#C81E1E]' : 'text-[#003A70]'}`}>
                    {wo.crew_csd_tax_status === 'NON_COMPLIANT'
                      ? 'Tax Non-Compliant ✕'
                      : `Tax OK ✓ • ${wo.repair_duration_min !== null ? `${wo.repair_duration_min} mins` : 'In progress'}`}
                  </div>
                </div>
              </div>

              {/* Expandable Technical & AI Forensics Drawer (keeps main review screen uncluttered) */}
              <div className="bg-white border border-[#DCE3EC] rounded-[3px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowForensics((v) => !v)}
                  className="w-full px-4 py-2.5 bg-[#F8FAFC] hover:bg-[#EDF4FA] text-left text-xs font-bold text-[#003A70] flex items-center justify-between cursor-pointer"
                >
                  <span>
                    {showForensics ? 'Hide' : 'Show'} Technical Details (AI Pixel-Diff Heatmap, Gemini Civil Check &amp; Photo Metadata)
                  </span>
                  <span className="font-mono text-[11px]">{showForensics ? '▲' : '▼'}</span>
                </button>
                {showForensics && (
                  <div className="p-4 space-y-4 border-t border-[#DCE3EC]">
                    {(wo.before_photo_url || wo.after_photo_url) && (
                      <VisualForensicPanel
                        workOrderId={wo.id}
                        beforeUrl={wo.before_photo_url}
                        afterUrl={wo.after_photo_url}
                        initialAudit={data?.visual_audit || null}
                        onAuditUpdated={(nextAudit) =>
                          setData((prev) => (prev ? { ...prev, visual_audit: nextAudit } : prev))
                        }
                      />
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {renderPhotoCard(
                        'BEFORE', wo.before_photo_url, wo.before_lat, wo.before_lng,
                        wo.before_captured_at, wo.before_distance_m, wo.before_hash, wo.before_capture_source
                      )}
                      {renderPhotoCard(
                        'AFTER', wo.after_photo_url, wo.after_lat, wo.after_lng,
                        wo.after_captured_at, wo.after_distance_m, wo.after_hash, wo.after_capture_source
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-emerald-700" />
                      Contractor & Invoice Gate
                    </h4>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full ${INVOICE_META[wo.invoice_status]?.className}`}>
                      {INVOICE_META[wo.invoice_status]?.label}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Contractor</span>
                      <span className="font-semibold text-slate-900">{wo.crew_name || 'Unassigned'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">CSD / CIDB</span>
                      <span className="font-mono text-slate-800">
                        {wo.crew_csd_number || '—'} ({wo.crew_cidb_grade || '—'})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">SARS / CSD Tax Pin</span>
                      <span
                        className={`font-mono font-bold ${
                          wo.crew_csd_tax_status === 'NON_COMPLIANT' ? 'text-[#C81E1E]' : 'text-[#003A70]'
                        }`}
                      >
                        {wo.crew_csd_tax_status === 'NON_COMPLIANT' ? 'NON-COMPLIANT ✕' : 'COMPLIANT ✓'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">mSCOA Vote Code</span>
                      <span className="font-mono font-bold text-[#003A70]">{wo.mscoa_vote_code || '0140-2210-RDS'}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-100">
                      <span className="text-slate-500">Rate-Card Estimate</span>
                      <span className="font-mono text-slate-800">{formatZar(wo.estimated_cost_zar)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Invoice Claimed</span>
                      <span className="font-mono font-bold text-slate-900">
                        {wo.claimed_cost_zar ? formatZar(wo.claimed_cost_zar) : 'Not billed yet'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Certificate Ref</span>
                      <span className="font-mono font-bold text-emerald-800">{wo.certificate_number || 'LOCKED'}</span>
                    </div>
                    {wo.foreman_signature_url && (
                      <div className="pt-2 border-t border-slate-100">
                        <span className="text-[10px] font-bold uppercase text-[#003A70] block mb-1">
                          Foreman Digital Sign-Off ✓
                        </span>
                        <img
                          src={wo.foreman_signature_url}
                          alt="Foreman digital signature"
                          className="h-12 w-full object-contain bg-[#F8FAFC] border border-[#DCE3EC] rounded p-1"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-slate-700" />
                        Automated Invoice Gatekeeper & Councillor WhatsApp Trigger
                      </h4>
                      <span className="text-xs font-mono font-bold text-slate-700">
                        Score: {wo.verification_score}/100
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mb-3">
                      Two-Stage MFMA Sec. 65 Control: <b>Stage 1 (PMU Technical Sign-Off)</b> verifies 20m GPS, AI Vision &amp; BoQ; <b>Stage 2 (CFO Final Release)</b> issues the sealed MFMA Completion Certificate (90% Net EFT / 10% Retention) and dispatches a Before &amp; After WhatsApp Card to {wo.councillor_name}.
                    </p>
                    {wo.pmu_signed_by && (
                      <div className="mb-2.5 p-2 bg-[#EDF4FA] border border-[#C8DDF0] text-[11px] text-[#003A70] font-semibold">
                        ✓ Stage 1 PMU Technical Sign-Off completed by <b>{wo.pmu_signed_by}</b> ({formatDateTime(wo.pmu_signed_at)})
                      </div>
                    )}
                    {wo.contractor_appeal_note && (
                      <div className="mb-2.5 p-2 bg-amber-50 border border-amber-300 text-[11px] text-amber-950 font-semibold">
                        Contractor Appeal / Remediation Note: &quot;{wo.contractor_appeal_note}&quot;
                      </div>
                    )}
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Record PMU technical remarks, CFO release note, or fraud escalation reason..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0066B3]"
                    />
                  </div>

                  {activeRole && !activeRole.canApprovePayment && (
                    <div className="mt-3 p-2.5 bg-[#F5F7FA] border border-[#003A70] text-[#374151] text-xs font-semibold rounded-[2px]">
                      MFMA Segregation of Duties: Current role (<b>{activeRole.title}</b>) cannot release payment certificates. Switch to CFO / PMU Engineer in the top header to authorise payment.
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {wo.status !== 'VERIFIED' && !wo.pmu_signed_by && (
                      <button
                        type="button"
                        disabled={submitting || !wo.after_photo_url || (activeRole && !activeRole.canApprovePayment)}
                        onClick={() => handleDecision('TECH_SIGN_OFF')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#0066B3] hover:bg-[#003A70] disabled:opacity-45 text-white text-xs font-bold cursor-pointer transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Stage 1: PMU Technical Sign-Off
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={submitting || !wo.after_photo_url || (activeRole && !activeRole.canApprovePayment)}
                      onClick={() => handleDecision('APPROVE')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white text-xs font-bold cursor-pointer transition"
                    >
                      <Award className="w-4 h-4" />
                      Stage 2: Issue Certificate (90% Net) &amp; WhatsApp
                    </button>

                    <button
                      type="button"
                      disabled={submitting || (activeRole && !activeRole.canApprovePayment)}
                      onClick={() => handleDecision('REJECT')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#B45309] hover:bg-[#92400E] disabled:opacity-45 text-white text-xs font-bold cursor-pointer transition"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      Reject / Rework
                    </button>

                    <button
                      type="button"
                      disabled={submitting || (activeRole && !activeRole.canApprovePayment)}
                      onClick={() => handleDecision('ESCALATE_SIU')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#C81E1E] hover:bg-[#991B1B] disabled:opacity-45 text-white text-xs font-bold cursor-pointer transition"
                    >
                      <FileWarning className="w-4 h-4" />
                      Freeze & Escalate SIU
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Resident Crowd-QA & Eye-Witness Feedback ({residentFeedback.length})
                  </h4>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      👥 {wo.resident_reports_count || 1} Residents Affected
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      👍 {wo.resident_confirmations || 0} Confirmed
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                      👎 {wo.resident_disputes || 0} Disputed
                    </span>
                  </div>
                </div>
                {residentFeedback.length === 0 ? (
                  <p className="text-xs text-slate-500">No resident QA comments recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {residentFeedback.map((fb) => (
                      <div key={fb.id} className="flex items-start justify-between gap-3 text-xs py-2 border-b border-slate-100 last:border-b-0">
                        <div>
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded mr-2 ${
                              fb.feedback_type === 'DISPUTE_QUALITY'
                                ? 'bg-red-100 text-red-800'
                                : fb.feedback_type === 'CONFIRM_FIXED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {fb.feedback_type}
                          </span>
                          <span className="font-semibold text-slate-800">{fb.resident_name}</span>
                          <p className="text-slate-600 mt-0.5">{fb.comment}</p>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">{formatDateTime(fb.created_at)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Immutable Audit Trail ({auditLogs.length})
                </h4>
                <div className="space-y-2">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex items-start justify-between gap-3 text-xs py-2 border-b border-slate-100 last:border-b-0">
                      <div>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 mr-2">
                          {log.action}
                        </span>
                        <span className="font-semibold text-slate-800">{log.actor}</span>
                        <p className="text-slate-600 mt-0.5">{log.details}</p>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">{formatDateTime(log.created_at)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
