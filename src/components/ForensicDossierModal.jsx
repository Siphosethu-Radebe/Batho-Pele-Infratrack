import React, { useEffect, useState } from 'react';
import {
  X,
  Printer,
  Download,
  ShieldAlert,
  Fingerprint,
  MapPin,
  FileWarning,
  Building2,
  Clock,
  Scale,
} from 'lucide-react';
import { api, formatZar, formatDateTime } from '../api.js';

export default function ForensicDossierModal({ workOrderId, onClose }) {
  const [dossier, setDossier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!workOrderId) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getForensicDossier(workOrderId)
      .then((res) => active && setDossier(res.dossier))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [workOrderId]);

  if (!workOrderId) return null;

  const handleDownloadJson = () => {
    if (!dossier) return;
    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dossier.dossier_ref}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wo = dossier?.work_order;
  const contractor = dossier?.contractor;
  const logs = dossier?.audit_trail || [];
  const witnesses = dossier?.resident_witness_statements || [];

  return (
    <div className="fixed inset-0 z-[1150] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="printable-certificate bg-white w-full max-w-4xl rounded-[3px] shadow-2xl border-2 border-[#B91C1C] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Control Bar */}
        <div className="no-print px-5 py-3 bg-[#7F1D1D] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Scale className="w-4 h-4 text-red-200" />
            <span>SIU / AGSA MFMA Section 32 Forensic Investigation Dossier</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={!dossier}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Signed JSON Pack
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!dossier}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white text-[#7F1D1D] hover:bg-red-50 text-xs font-extrabold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save SIU PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-black/25 hover:bg-black/40 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto space-y-5 bg-white text-xs">
          {loading && <div className="py-12 text-center text-slate-500">Compiling cryptographic forensic pack...</div>}
          {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 font-semibold">{error}</div>}

          {dossier && wo && (
            <>
              <div className="sa-flag-ribbon" />

              {/* Dossier Masthead */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#003A70] pb-4">
                <div className="flex items-start gap-3">
                  <img src="/logo.svg" alt="Batho Pele InfraTrack" className="w-12 h-12 object-contain shrink-0" />
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#B91C1C]">
                      CONFIDENTIAL • SPECIAL INVESTIGATING UNIT (SIU) &amp; AUDITOR-GENERAL (AGSA) EVIDENCE PACK
                    </div>
                    <h2 className="font-gov-serif text-xl sm:text-2xl font-black text-[#0F172A] mt-0.5">
                      IRREGULAR EXPENDITURE PREVENTION DOSSIER
                    </h2>
                    <p className="text-[11px] text-[#475569] mt-0.5">{dossier.mfma_section}</p>
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <div className="inline-block px-3 py-1 bg-[#FEF2F2] border-2 border-[#B91C1C] text-[#991B1B] font-mono text-sm font-black">
                    {dossier.dossier_ref}
                  </div>
                  <div className="text-[11px] font-mono text-[#64748B] mt-1">
                    Compiled: {formatDateTime(dossier.generated_at)}
                  </div>
                </div>
              </div>

              {/* Financial Impact & Subject Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-[#FEF2F2] border border-[#FECACA] p-3.5">
                  <div className="text-[10px] font-bold uppercase text-[#991B1B]">Irregular Payout Blocked</div>
                  <div className="font-mono text-xl font-black text-[#B91C1C] mt-1">
                    {formatZar(dossier.irregular_amount_prevented_zar)}
                  </div>
                  <div className="text-[11px] text-[#7F1D1D] mt-0.5">
                    Invoice: {wo.invoice_number || 'HOLD-PRE-INVOICE'} ({wo.invoice_status})
                  </div>
                </div>

                <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-3.5">
                  <div className="text-[10px] font-bold uppercase text-[#003A70] flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" /> Implicated Vendor (CSD)
                  </div>
                  <div className="font-bold text-sm text-[#0F172A] mt-1">
                    {contractor?.name || wo.crew_name || 'Unassigned'}
                  </div>
                  <div className="font-mono text-[11px] text-[#475569] mt-0.5">
                    {contractor?.csd_number || wo.crew_csd_number || 'N/A'} • CIDB {contractor?.cidb_grade || '—'}
                  </div>
                  <div className="text-[11px] font-bold text-[#B91C1C] mt-0.5">
                    Tax: {contractor?.csd_tax_status || wo.crew_csd_tax_status || 'CHECK'} • Trust: {contractor?.trust_score ?? '—'}/100
                  </div>
                </div>

                <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-3.5">
                  <div className="text-[10px] font-bold uppercase text-[#003A70] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Job &amp; Corridor Pin
                  </div>
                  <div className="font-bold text-sm text-[#0F172A] mt-1">
                    {wo.id} ({wo.case_number})
                  </div>
                  <div className="text-[11px] text-[#475569] mt-0.5">
                    Ward {wo.ward_number} • {wo.street_address}
                  </div>
                  <div className="font-mono text-[10px] text-[#64748B] mt-0.5">
                    Pin: {Number(wo.lat).toFixed(5)}, {Number(wo.lng).toFixed(5)}
                  </div>
                </div>
              </div>

              {/* Triggered Forensic Violations */}
              <div className="border-2 border-[#FECACA] bg-[#FEF2F2]/60 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-[#991B1B] uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Automated Proof-of-Work Violations ({wo.fraud_flags.length})
                  </div>
                  <span className="font-mono font-black px-2 py-0.5 bg-[#B91C1C] text-white text-[11px]">
                    TRUST SCORE: {wo.verification_score}/100
                  </span>
                </div>
                {wo.fraud_flags.length === 0 ? (
                  <p className="text-[#475569]">No automated violations triggered — dossier generated for manual review.</p>
                ) : (
                  <ul className="space-y-2">
                    {wo.fraud_flags.map((f, idx) => (
                      <li key={idx} className="bg-white border border-[#FECACA] p-2.5">
                        <div className="font-bold text-[#991B1B]">
                          [{f.severity}] {f.code} — {f.title}
                        </div>
                        <div className="text-[#334155] mt-0.5">{f.detail}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* GPS & Cryptographic Photo Evidence Matrix */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    label: 'BEFORE PHOTO EVIDENCE',
                    url: wo.before_photo_url,
                    lat: wo.before_lat,
                    lng: wo.before_lng,
                    dist: wo.before_distance_m,
                    hash: wo.before_hash,
                    src: wo.before_capture_source,
                    time: wo.before_captured_at,
                  },
                  {
                    label: 'AFTER PHOTO EVIDENCE',
                    url: wo.after_photo_url,
                    lat: wo.after_lat,
                    lng: wo.after_lng,
                    dist: wo.after_distance_m,
                    hash: wo.after_hash,
                    src: wo.after_capture_source,
                    time: wo.after_captured_at,
                  },
                ].map((ev) => (
                  <div key={ev.label} className="border border-[#DCE3EC] bg-[#F8FAFC] overflow-hidden">
                    <div className="px-3 py-2 bg-[#003A70] text-white font-bold flex items-center justify-between text-[11px]">
                      <span>{ev.label}</span>
                      <span className="font-mono">
                        {ev.dist !== null && ev.dist !== undefined ? `${ev.dist}m from pin` : 'MISSING'}
                      </span>
                    </div>
                    {ev.url ? (
                      <img src={ev.url} alt={ev.label} className="w-full aspect-[16/10] object-cover bg-slate-900" />
                    ) : (
                      <div className="aspect-[16/10] flex items-center justify-center text-slate-400 bg-slate-100">
                        No photo submitted
                      </div>
                    )}
                    <div className="p-3 space-y-1 font-mono text-[11px] bg-white">
                      <div>GPS: {ev.lat ? `${Number(ev.lat).toFixed(5)}, ${Number(ev.lng).toFixed(5)}` : 'N/A'}</div>
                      <div>Captured: {formatDateTime(ev.time)} • Source: {ev.src || 'N/A'}</div>
                      <div className="break-all text-[#475569]">SHA-256: {ev.hash || 'N/A'}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Resident Eye-Witness Statements */}
              {witnesses.length > 0 && (
                <div className="border border-[#DCE3EC] p-3.5 space-y-2">
                  <div className="font-bold uppercase text-[#003A70] flex items-center gap-1.5">
                    <FileWarning className="w-4 h-4" />
                    POPIA-Masked Resident Eye-Witness Statements ({witnesses.length})
                  </div>
                  <div className="divide-y divide-[#E2E8F0]">
                    {witnesses.map((w) => (
                      <div key={w.id} className="py-2 flex items-start justify-between gap-3">
                        <div>
                          <span className="font-bold text-[#0F172A]">{w.resident_name}</span>{' '}
                          <span className="font-mono text-[10px] text-[#64748B]">({w.resident_phone})</span>
                          <div className="text-[#334155] mt-0.5">
                            <b>[{w.feedback_type}]</b> {w.comment}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-[#64748B] shrink-0">
                          {formatDateTime(w.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Chronological Audit Chain */}
              <div className="border border-[#DCE3EC] overflow-hidden">
                <div className="px-3.5 py-2 bg-[#0F172A] text-white font-bold uppercase text-[11px] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Immutable Chronological Audit Ledger ({logs.length} Events)
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {logs.map((l) => (
                    <div key={l.id} className="px-3.5 py-2 flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono font-bold text-[#003A70]">{l.action}</span>{' '}
                        <span className="text-[#475569]">by {l.actor} ({l.actor_role})</span>
                        <div className="text-[#334155] mt-0.5">{l.details}</div>
                      </div>
                      <span className="font-mono text-[10px] text-[#64748B] shrink-0">
                        {formatDateTime(l.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cryptographic Dossier Seal */}
              <div className="bg-[#0F172A] text-white p-3.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <span className="flex items-center gap-1.5 text-[#93C5FD]">
                  <Fingerprint className="w-4 h-4" />
                  DOSSIER SHA-256 SEAL:
                </span>
                <span className="break-all text-white">{dossier.dossier_sha256}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
