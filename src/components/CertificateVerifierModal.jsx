import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Search,
  Fingerprint,
  CheckCircle2,
  MapPin,
  Clock,
  Award,
} from 'lucide-react';
import { api, formatZar, formatDateTime } from '../api.js';

export default function CertificateVerifierModal({ open, initialCert = '', onClose }) {
  const [query, setQuery] = useState(initialCert);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const runVerify = async (certRef) => {
    const clean = String(certRef ?? query).trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api.verifyPublicCertificate(clean);
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialCert) {
      runVerify(initialCert);
    }
  }, [open, initialCert]);

  if (!open) return null;

  const cert = result?.certificate;
  const integrity = result?.integrity;

  return (
    <div className="fixed inset-0 z-[1150] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-[3px] shadow-2xl border-2 border-[#003A70] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-5 py-3.5 bg-[#003A70] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-[#60A5FA]" />
            <span>Public AGSA &amp; MFMA Cryptographic Certificate Verifier</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-[#00284E] hover:bg-[#0066B3] text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <p className="text-[#475569]">
            Verify any printed Batho Pele MFMA Completion Certificate before authorising EFT payment. The server independently re-computes the cryptographic SHA-256 seal against the stored 20m GPS photo hashes.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runVerify();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Certificate # (e.g. CERT-MFMA-2026-0101 or WO-2026-1001)"
              className="flex-1 border border-[#CBD5E1] px-3 py-2 font-mono text-xs uppercase focus:outline-none focus:border-[#0066B3]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-[#003A70] hover:bg-[#0066B3] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              {loading ? 'Verifying...' : 'Verify Seal'}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
            <span>Sample official certificates:</span>
            {['CERT-MFMA-2026-0101', 'CERT-MFMA-2026-0102', 'CERT-FAKE-9999'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => runVerify(sample)}
                className="px-2 py-0.5 bg-[#F5F7FA] hover:bg-[#EDF4FA] border border-[#DCE3EC] font-mono text-[#003A70] font-semibold cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-4 bg-[#FEF2F2] border-2 border-[#B91C1C] text-[#991B1B] flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-[#B91C1C] shrink-0" />
              <div>
                <div className="font-extrabold uppercase">VERIFICATION FAILED — DO NOT PAY</div>
                <p className="mt-1">{error}</p>
              </div>
            </div>
          )}

          {result && cert && (
            <div className="space-y-4">
              <div
                className={`p-4 border-2 flex items-start gap-3 ${
                  result.verified
                    ? 'bg-[#F0FDF4] border-[#15803D] text-[#14532D]'
                    : 'bg-[#FEF2F2] border-[#B91C1C] text-[#991B1B]'
                }`}
              >
                {result.verified ? (
                  <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0" />
                ) : (
                  <ShieldAlert className="w-6 h-6 text-[#B91C1C] shrink-0" />
                )}
                <div>
                  <div className="font-extrabold uppercase tracking-wide">
                    {result.verified
                      ? 'AUTHENTIC MFMA CERTIFICATE — CRYPTOGRAPHIC SEAL VERIFIED ✓'
                      : 'INTEGRITY CHECK FAILED — PAYMENT BLOCKED'}
                  </div>
                  <p className="mt-0.5 text-[11px]">{integrity?.reason}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {cert.before_photo_url && (
                  <div className="border border-[#DCE3EC]">
                    <div className="px-2 py-1 bg-[#F5F7FA] font-bold text-[10px] text-[#475569]">
                      BEFORE ({cert.before_distance_m}m GPS)
                    </div>
                    <img src={cert.before_photo_url} alt="Before" className="w-full aspect-[16/10] object-cover" />
                  </div>
                )}
                {cert.after_photo_url && (
                  <div className="border border-[#DCE3EC]">
                    <div className="px-2 py-1 bg-[#F5F7FA] font-bold text-[10px] text-[#003A70]">
                      AFTER ({cert.after_distance_m}m GPS • {cert.repair_duration_min}m on-site)
                    </div>
                    <img src={cert.after_photo_url} alt="After" className="w-full aspect-[16/10] object-cover" />
                  </div>
                )}
              </div>

              <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div><span className="text-[#64748B]">Certificate:</span> <b className="font-mono text-[#003A70]">{cert.cert_number}</b></div>
                <div><span className="text-[#64748B]">Organ of State:</span> <b>{cert.client_entity}</b></div>
                <div><span className="text-[#64748B]">Contractor:</span> <b>{cert.contractor_name} ({cert.csd_number})</b></div>
                <div><span className="text-[#64748B]">mSCOA Vote:</span> <b className="font-mono">{cert.mscoa_vote_code}</b></div>
                <div><span className="text-[#64748B]">Gross Certified:</span> <b className="font-mono">{formatZar(cert.verified_amount_zar)}</b></div>
                <div><span className="text-[#64748B]">90% Net Payable:</span> <b className="font-mono text-[#15803D]">{formatZar(cert.net_payable_zar)}</b></div>
                <div>
                  <span className="text-[#64748B]">10% Retention:</span>{' '}
                  <b className="font-mono">{formatZar(cert.retention_held_zar)} ({cert.retention_status || 'HELD_DEFECTS_PERIOD'})</b>
                </div>
                <div><span className="text-[#64748B]">Issued By:</span> <b>{cert.issued_by}</b></div>
                <div className="sm:col-span-2 flex items-center gap-1.5 pt-1 border-t border-[#E2E8F0]">
                  <MapPin className="w-3.5 h-3.5 text-[#0066B3]" />
                  <span>Ward {cert.ward_number} • {cert.street_address}, {cert.suburb}</span>
                  <span className="ml-auto font-mono text-[#64748B] flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatDateTime(cert.issued_at)}
                  </span>
                </div>
              </div>

              <div className="bg-[#0F172A] text-white p-3 font-mono text-[10px] space-y-1">
                <div className="flex items-center gap-1.5 text-[#93C5FD] font-bold">
                  <Fingerprint className="w-3.5 h-3.5" />
                  STORED CERTIFICATE SHA-256 SEAL
                </div>
                <div className="break-all text-slate-200">{cert.certificate_sha256}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
