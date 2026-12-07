import React from 'react';
import { X, Printer, ShieldCheck, CheckCircle2, MapPin, Clock, Fingerprint, Award } from 'lucide-react';
import { formatZar, formatDateTime, CATEGORY_META } from '../api.js';

export default function CertificateModal({ certificate, onClose }) {
  if (!certificate) return null;

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="printable-certificate bg-white w-full max-w-3xl rounded-2xl shadow-2xl border-2 border-emerald-800/30 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Action Bar (hidden when printing to PDF) */}
        <div className="no-print px-5 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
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
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-xs uppercase tracking-widest">
                <ShieldCheck className="w-4 h-4" />
                <span>Batho Pele InfraTrack • MFMA Invoice Gatekeeper</span>
              </div>
              <h2 className="text-2xl font-black text-slate-900 mt-1 tracking-tight">
                VERIFIED COMPLETION CERTIFICATE
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Authorises Municipal Finance / SCM to release contractor payment for verified field works.
              </p>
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
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Client & Site Information
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Client Entity</span>
                <span className="font-bold text-slate-900 text-right">{certificate.client_entity}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Work Order ID</span>
                <span className="font-mono font-bold text-slate-900">{certificate.work_order_id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Category</span>
                <span className="font-semibold text-slate-800">
                  {CATEGORY_META[certificate.category]?.label || certificate.category}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Location</span>
                <span className="font-semibold text-slate-800 text-right">
                  Ward {certificate.ward_number} — {certificate.street_address}
                </span>
              </div>
            </div>

            <div className="bg-emerald-50/50 rounded-xl p-4 border border-emerald-200 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Contractor & Certified Payout
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Contractor</span>
                <span className="font-bold text-slate-900 text-right">{certificate.contractor_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">CSD Supplier Ref</span>
                <span className="font-mono font-bold text-slate-900">{certificate.csd_number}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Invoice Number</span>
                <span className="font-mono font-bold text-slate-900">{certificate.invoice_number}</span>
              </div>
              <div className="flex justify-between gap-2 pt-1.5 border-t border-emerald-200">
                <span className="font-bold text-emerald-900">Certified Payout</span>
                <span className="font-mono text-base font-black text-emerald-800">
                  {formatZar(certificate.verified_amount_zar)}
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

          {/* Cryptographic Seal & Signatory */}
          <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <Fingerprint className="w-4 h-4 text-emerald-700" />
                <span>Cryptographic Certificate Checksum (SHA-256)</span>
              </div>
              <div className="font-mono text-[10px] text-slate-600 break-all bg-slate-100 px-2.5 py-1.5 rounded border border-slate-200">
                {certificate.certificate_sha256}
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
