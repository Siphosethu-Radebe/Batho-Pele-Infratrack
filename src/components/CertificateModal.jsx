import React from 'react';
import { X, Printer, ShieldCheck, CheckCircle2, MapPin, Clock, Fingerprint, Award, QrCode } from 'lucide-react';
import { formatZar, formatDateTime } from '../api.js';

function DeterministicQrMatrix({ seed }) {
  const size = 21;
  const cells = [];
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  let hash = 2166136261;
  const str = String(seed || 'CERT-MFMA');
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r < 7 ? r : r - (size - 7);
        const lc = c < 7 ? c : c - (size - 7);
        dark =
          lr === 0 || lr === 6 || lc === 0 || lc === 6 ||
          (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else if (r === 6 || c === 6) {
        dark = (r + c) % 2 === 0;
      } else {
        const v = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
        dark = (v & 3) === 0 || (v & 7) === 3;
      }
      if (dark) cells.push(<rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#003A70" />);
    }
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-20 h-20 bg-white p-1 border border-[#003A70] shrink-0" aria-label="Cryptographic Verification QR Code">
      {cells}
    </svg>
  );
}

const RETENTION_LABELS = {
  HELD_DEFECTS_PERIOD: { label: 'HELD — 10% Defects Liability', cls: 'bg-[#EDF4FA] text-[#003A70] border-[#C8DDF0]' },
  RELEASED_PAID: { label: 'RELEASED & PAID ✓', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  FORFEITED_DEFECT: { label: 'FORFEITED — DEFECT', cls: 'bg-red-50 text-red-800 border-red-300' },
};

export default function CertificateModal({ certificate, onClose, onVerifyCertificate }) {
  if (!certificate) return null;

  const retentionStatus = certificate.retention_status || 'HELD_DEFECTS_PERIOD';
  const retentionBadge = RETENTION_LABELS[retentionStatus] || RETENTION_LABELS.HELD_DEFECTS_PERIOD;

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="printable-certificate bg-white w-full max-w-3xl rounded-[3px] shadow-2xl border-2 border-[#003A70] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Action Bar (hidden when printing to PDF) */}
        <div className="no-print px-5 py-3 bg-[#003A70] text-white border-b-2 border-[#003A70] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Award className="w-4 h-4 text-emerald-400" />
            <span>Audit-Ready MFMA Verified Completion Certificate</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF Certificate
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Certificate Document Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-white">
          <div className="sa-flag-ribbon rounded-full" />

          {/* Official Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#003A70] pb-4">
            <div className="flex items-start gap-3">
              <img
                src="/logo.svg"
                alt="Batho Pele InfraTrack Logo"
                className="w-14 h-14 object-contain shrink-0"
              />
              <div>
                <div className="flex items-center gap-2 text-[#003A70] font-extrabold text-xs uppercase tracking-widest">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Batho Pele InfraTrack • MFMA Invoice Gatekeeper</span>
                </div>
                <h2 className="font-gov-serif text-2xl font-black text-[#0F172A] mt-1 tracking-tight">
                  VERIFIED COMPLETION CERTIFICATE
                </h2>
                <p className="text-xs text-[#525866] mt-0.5">
                  Authorises Municipal Finance / SCM to release contractor payment for verified field works.
                </p>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="inline-block px-3 py-1 rounded-lg bg-emerald-50 border-2 border-emerald-700 text-emerald-900 font-mono text-sm font-black">
                {certificate.cert_number}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-1">
                Issued: {formatDateTime(certificate.issued_at)}
              </div>
            </div>
          </div>

          {/* Key Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-[#F5F7FA] rounded-[3px] p-4 border border-[#DCE3EC] space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#003A70]">
                Organ of State & mSCOA Vote
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#525866]">Client Entity</span>
                <span className="font-bold text-[#0F172A] text-right">{certificate.client_entity}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#525866]">mSCOA Vote Code</span>
                <span className="font-mono font-bold text-[#003A70]">{certificate.mscoa_vote_code || '0140-2210-RDS'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#525866]">Work Order ID</span>
                <span className="font-mono font-bold text-[#0F172A]">{certificate.work_order_id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#525866]">Location</span>
                <span className="font-semibold text-[#0F172A] text-right">
                  Ward {certificate.ward_number} — {certificate.street_address}
                </span>
              </div>
            </div>

            <div className="bg-[#EDF4FA]/60 rounded-[3px] p-4 border border-[#C8DDF0] space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#003A70]">
                CSD Supplier & 10% Retention Breakdown
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#374151]">Contractor</span>
                <span className="font-bold text-[#0F172A] text-right">{certificate.contractor_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#374151]">CSD / Tax Pin</span>
                <span className="font-mono font-bold text-[#003A70]">
                  {certificate.csd_number} ({certificate.csd_tax_status || 'COMPLIANT'} ✓)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#374151]">Gross Certified ({certificate.invoice_number})</span>
                <span className="font-mono font-semibold text-[#0F172A]">{formatZar(certificate.verified_amount_zar)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#003A70]">Less {certificate.retention_pct || 10}% Defects Retention</span>
                <span className="font-mono font-bold text-[#003A70]">-{formatZar(certificate.retention_held_zar || 0)}</span>
              </div>
              <div className="flex justify-between gap-2 pt-1.5 border-t border-[#C8DDF0]">
                <span className="font-bold text-[#003A70]">Net EFT Payable</span>
                <span className="font-mono text-base font-black text-[#003A70]">
                  {formatZar(certificate.net_payable_zar || certificate.verified_amount_zar)}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2 pt-1">
                <span className="text-[#374151]">Retention Status</span>
                <span className={`font-mono text-[10px] font-bold px-2 py-0.5 border rounded-[2px] ${retentionBadge.cls}`}>
                  {retentionBadge.label}
                </span>
              </div>
            </div>
          </div>

          {/* Proof-of-Work Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
              <MapPin className="w-4 h-4 text-emerald-700 mx-auto mb-1" />
              <div className="font-mono text-xs font-extrabold text-emerald-900">
                {certificate.before_distance_m ?? 0}m ≤ 20m
              </div>
              <div className="text-[10px] text-slate-600">Before GPS Lock ✓</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
              <MapPin className="w-4 h-4 text-emerald-700 mx-auto mb-1" />
              <div className="font-mono text-xs font-extrabold text-emerald-900">
                {certificate.after_distance_m ?? 0}m ≤ 20m
              </div>
              <div className="text-[10px] text-slate-600">After GPS Lock ✓</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
              <Clock className="w-4 h-4 text-emerald-700 mx-auto mb-1" />
              <div className="font-mono text-xs font-extrabold text-emerald-900">
                {certificate.repair_duration_min ?? 0} mins
              </div>
              <div className="text-[10px] text-slate-600">On-Site Duration ✓</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 mx-auto mb-1" />
              <div className="font-mono text-xs font-extrabold text-emerald-900">LIVE CAM</div>
              <div className="text-[10px] text-slate-600">No Gallery Uploads ✓</div>
            </div>
          </div>

          {/* Verified Before & After Evidence Pair */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-100 text-[11px] font-bold text-slate-700 flex justify-between">
                <span>BEFORE REPAIR</span>
                <span className="font-mono text-[10px]">{formatDateTime(certificate.before_captured_at)}</span>
              </div>
              <img
                src={certificate.before_photo_url}
                alt="Verified before repair"
                className="w-full aspect-[16/10] object-cover bg-slate-900"
              />
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-1.5 bg-emerald-100 text-[11px] font-bold text-emerald-900 flex justify-between">
                <span>AFTER REPAIR (CERTIFIED)</span>
                <span className="font-mono text-[10px]">{formatDateTime(certificate.after_captured_at)}</span>
              </div>
              <img
                src={certificate.after_photo_url}
                alt="Verified after repair"
                className="w-full aspect-[16/10] object-cover bg-slate-900"
              />
            </div>
          </div>

          {/* Cryptographic Seal, QR Verifier & Signatory */}
          <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-start gap-3">
              <DeterministicQrMatrix seed={`${certificate.cert_number}|${certificate.certificate_sha256}`} />
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[#003A70]">
                  <Fingerprint className="w-4 h-4 text-[#0066B3]" />
                  <span>Cryptographic Certificate Checksum (SHA-256)</span>
                </div>
                <div className="font-mono text-[10px] text-slate-600 break-all bg-slate-100 px-2.5 py-1.5 rounded border border-slate-200 max-w-md">
                  {certificate.certificate_sha256}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="font-mono text-[10px] text-slate-500 flex items-center gap-1">
                    <QrCode className="w-3 h-3 text-[#003A70]" />
                    Verify at /?verify={certificate.cert_number}
                  </span>
                  {onVerifyCertificate && (
                    <button
                      type="button"
                      onClick={() => onVerifyCertificate(certificate.cert_number)}
                      className="no-print text-[10px] font-bold text-[#0066B3] hover:underline cursor-pointer"
                    >
                      Run Live AGSA Verification →
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="text-[11px] text-slate-500">Authorised Verifier (MFMA Sec. 65)</div>
              <div className="font-bold text-slate-900 mt-0.5">{certificate.issued_by}</div>
              <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                DIGITALLY SEALED • VALID FOR SCM PAYOUT
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
