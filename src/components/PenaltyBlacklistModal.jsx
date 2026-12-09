import React, { useEffect, useState } from 'react';
import {
  X,
  Gavel,
  Printer,
  Download,
  ShieldAlert,
  FileWarning,
  Fingerprint,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { api, formatZar, formatDateTime } from '../api.js';

export default function PenaltyBlacklistModal({ crewId, activeRole, onClose, onFiled }) {
  const [referral, setReferral] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filing, setFiling] = useState(false);
  const [filedBanner, setFiledBanner] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!crewId) return;
    let active = true;
    setLoading(true);
    setError('');
    setFiledBanner('');
    api
      .getCrewPenaltyReferral(crewId)
      .then((res) => active && setReferral(res.referral))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [crewId]);

  if (!crewId) return null;

  const canApprove = activeRole ? activeRole.canApprovePayment : true;

  const handleDownloadJson = () => {
    if (!referral) return;
    const blob = new Blob([JSON.stringify(referral, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${referral.referral_ref}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileBlacklist = async () => {
    setFiling(true);
    setError('');
    try {
      const res = await api.fileCrewBlacklistReferral(crewId);
      setFiledBanner(
        `FORMAL REFERRAL FILED (${res.referral_ref}): Contractor suspended from municipal dispatch panel and logged to the AGSA hash-chained audit ledger.`
      );
      const refreshed = await api.getCrewPenaltyReferral(crewId);
      setReferral(refreshed.referral);
      onFiled?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setFiling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1150] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="printable-certificate bg-white w-full max-w-4xl rounded-[3px] shadow-2xl border-2 border-[#003A70] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Action Bar */}
        <div className="no-print px-5 py-3 bg-[#003A70] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Gavel className="w-4 h-4 text-[#93C5FD]" />
            <span>National Treasury Restricted Supplier &amp; CIDB Blacklist Referral Pack</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!referral}
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#00284E] hover:bg-[#0066B3] disabled:opacity-40 text-white text-xs font-bold border border-[#245C91] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Signed Referral JSON
            </button>
            <button
              type="button"
              disabled={!referral}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0066B3] hover:bg-[#0284C7] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF Notice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-[#00284E] hover:bg-[#004C8C] text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-5 bg-white text-xs">
          {loading && <div className="py-12 text-center text-slate-500">Calculating GCC 2015 SLA liquidated damages &amp; CIDB dossier...</div>}
          {error && <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-semibold">{error}</div>}
          {filedBanner && (
            <div className="p-3.5 bg-emerald-50 border-2 border-emerald-400 text-emerald-950 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>{filedBanner}</span>
            </div>
          )}

          {referral && !loading && (
            <>
              <div className="sa-flag-ribbon rounded-full" />

              {/* Formal Notice Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#003A70] pb-4">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#C81E1E]">
                    REPUBLIC OF SOUTH AFRICA • OFFICE OF THE CHIEF FINANCIAL OFFICER
                  </div>
                  <h2 className="font-gov-serif text-xl sm:text-2xl font-black text-[#0F172A] mt-1">
                    SLA PENALTY ASSESSMENT &amp; CIDB / TREASURY RESTRICTION REFERRAL
                  </h2>
                  <p className="text-xs text-[#525866] mt-0.5">
                    Formal Notice of Liquidated Damages &amp; Application for Database of Restricted Suppliers Listing
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <div className="inline-block px-3 py-1 bg-[#FEF2F2] border-2 border-[#C81E1E] text-[#991B1B] font-mono text-xs font-black">
                    {referral.referral_ref}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1">
                    Generated: {formatDateTime(referral.generated_at)}
                  </div>
                </div>
              </div>

              {/* Implicated Contractor & Financial Exposure */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-4 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#003A70]">Implicated CSD Contractor</div>
                  <div className="flex justify-between">
                    <span className="text-[#525866]">Legal Entity</span>
                    <span className="font-bold text-[#0F172A]">{referral.contractor.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#525866]">CSD Supplier Ref</span>
                    <span className="font-mono font-bold text-[#003A70]">{referral.contractor.csd_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#525866]">CIDB Grading / Status</span>
                    <span className="font-mono font-bold text-[#0F172A]">
                      {referral.contractor.cidb_grade} • {referral.contractor.status}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#525866]">SARS / CSD Tax Pin</span>
                    <span
                      className={`font-mono font-bold ${
                        referral.contractor.csd_tax_status === 'NON_COMPLIANT' ? 'text-[#C81E1E]' : 'text-[#003A70]'
                      }`}
                    >
                      {referral.contractor.csd_tax_status}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#525866]">Proof-of-Work Trust Score</span>
                    <span className="font-mono font-extrabold text-[#C81E1E]">{referral.contractor.trust_score}/100</span>
                  </div>
                </div>

                <div className="bg-[#FEF2F2] border border-[#FECACA] p-4 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#991B1B]">
                    GCC 2015 Liquidated Damages &amp; MFMA Recovery Summary
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7F1D1D]">Blocked Ghost-Billing Claims ({referral.metrics.fraud_blocked_jobs})</span>
                    <span className="font-mono font-bold text-[#991B1B]">
                      {formatZar(referral.metrics.blocked_irregular_claims_zar)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7F1D1D]">SLA Delay Liquidated Damages ({referral.metrics.sla_breached_jobs})</span>
                    <span className="font-mono font-bold text-[#991B1B]">
                      {formatZar(referral.metrics.sla_liquidated_damages_zar)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7F1D1D]">PPPFA Reg. 14 Fraud Penalty (15%)</span>
                    <span className="font-mono font-bold text-[#991B1B]">
                      {formatZar(referral.metrics.mfma_fraud_penalty_15pct_zar)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#FECACA]">
                    <span className="font-extrabold text-[#991B1B]">Total Recoverable Penalty</span>
                    <span className="font-mono text-base font-black text-[#C81E1E]">
                      {formatZar(referral.metrics.total_recoverable_penalties_zar)}
                    </span>
                  </div>
                  <div className="pt-1 text-[11px] font-bold text-[#991B1B]">
                    Recommendation:{' '}
                    {referral.recommend_blacklist
                      ? 'REFER TO NATIONAL TREASURY RESTRICTED SUPPLIERS & CIDB SANCTIONS'
                      : 'STANDARD SLA PERFORMANCE MONITORING'}
                  </div>
                </div>
              </div>

              {/* Statutory Basis */}
              <div className="bg-[#EDF4FA] border border-[#C8DDF0] p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-[#003A70]">Statutory &amp; Contractual Authority</div>
                <ul className="space-y-1 text-[#1E293B]">
                  {referral.statutory_basis.map((law, i) => (
                    <li key={i}>• {law}</li>
                  ))}
                </ul>
              </div>

              {/* Implicated Irregular Claims */}
              <div className="border border-[#DCE3EC] overflow-hidden">
                <div className="px-4 py-2.5 bg-[#0F172A] text-white font-bold uppercase text-[11px] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                    Documented Ghost-Billing &amp; Forensic Violations ({referral.fraud_cases.length})
                  </span>
                </div>
                {referral.fraud_cases.length === 0 ? (
                  <div className="p-4 text-[#525866]">No ghost-billing fraud cases recorded against this contractor.</div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {referral.fraud_cases.map((fc) => (
                      <div key={fc.id} className="p-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#003A70]">
                            {fc.id} • {fc.invoice_number || 'UNBILLED'}
                          </span>
                          <span className="font-mono font-bold text-[#C81E1E]">
                            Claimed {formatZar(fc.claimed_cost_zar)} (Score {fc.verification_score}/100)
                          </span>
                        </div>
                        <div className="font-semibold text-[#0F172A]">
                          {fc.title} — Ward {fc.ward_number} ({fc.street_address})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(fc.fraud_flags || []).map((flag, i) => (
                            <span
                              key={i}
                              className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                            >
                              {flag.code}: {flag.title}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cryptographic Seal & Action Footer */}
              <div className="border-t border-[#DCE3EC] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#003A70]">
                    <Fingerprint className="w-4 h-4 text-[#0066B3]" />
                    <span>Referral Pack Cryptographic SHA-256 Digest</span>
                  </div>
                  <div className="font-mono text-[10px] text-[#475569] bg-[#F8FAFC] border border-[#DCE3EC] px-2.5 py-1 break-all">
                    {referral.referral_sha256}
                  </div>
                </div>

                <div className="no-print shrink-0">
                  <button
                    type="button"
                    disabled={!canApprove || filing}
                    title={!canApprove ? 'MFMA Sec. 65: Requires CFO or PMU Engineer role' : 'File formal National Treasury & CIDB restriction referral and suspend contractor'}
                    onClick={handleFileBlacklist}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#C81E1E] hover:bg-[#991B1B] disabled:opacity-45 text-white text-xs font-extrabold rounded-[2px] cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Ban className="w-4 h-4" />
                    {filing ? 'Filing Referral…' : 'File Formal CIDB / Treasury Blacklist Referral'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
