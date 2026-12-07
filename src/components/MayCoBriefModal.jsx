import React from 'react';
import { X, Printer, ShieldAlert, Award, CheckCircle2, Building2 } from 'lucide-react';
import { formatZar } from '../api.js';

export default function MayCoBriefModal({ open, onClose, summary, crews = [], certificates = [] }) {
  if (!open || !summary) return null;

  const kpis = summary.kpis || {};
  const wards = summary.wards || [];
  const netPayable = certificates.reduce((s, c) => s + (c.net_payable_zar || c.verified_amount_zar || 0), 0);
  const retentionHeld = certificates.reduce((s, c) => s + (c.retention_held_zar || 0), 0);
  const flaggedContractors = crews.filter((c) => c.flagged_jobs > 0 || c.csd_tax_status === 'NON_COMPLIANT');

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="printable-certificate bg-white w-full max-w-4xl rounded-[3px] shadow-2xl border-2 border-[#003A70] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Action Bar */}
        <div className="no-print px-5 py-3 bg-[#003A70] text-white border-b-2 border-[#003A70] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Building2 className="w-4 h-4 text-[#003A70]" />
            <span>Mayoral Committee (MayCo) & Council Oversight Brief</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[#003A70] hover:bg-[#0066B3] text-[#0F172A] text-xs font-extrabold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save MayCo PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[2px] bg-[#0066B3] hover:bg-[#0F172A] text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Official Brief */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-white">
          <div className="sa-flag-ribbon" />

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#003A70] pb-4">
            <div className="flex items-start gap-3">
              <img src="/logo.svg" alt="Batho Pele InfraTrack Logo" className="w-14 h-14 object-contain shrink-0" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#003A70]">
                  Republic of South Africa • Cooperative Governance & Traditional Affairs
                </div>
                <h2 className="font-gov-serif text-xl sm:text-2xl font-black text-[#0F172A] mt-0.5">
                  MAYORAL COMMITTEE (MayCo) EXECUTIVE SERVICE-DELIVERY BRIEF
                </h2>
                <p className="text-xs text-[#525866] mt-0.5">
                  {summary.municipality} • Generated {new Date().toLocaleDateString('en-ZA', { dateStyle: 'full' })}
                </p>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-[#525866] shrink-0">
              <div className="font-bold text-[#003A70]">MFMA SEC. 65 & AGSA PACK</div>
              <div>Geofence: ≤20m Strict</div>
              <div>Camera: Live In-App Only</div>
            </div>
          </div>

          {/* Executive Headline Figures */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="border-t-4 border-t-[#C81E1E] border border-[#DCE3EC] p-3 bg-[#FEF2F2]/40">
              <div className="text-[10px] font-bold uppercase text-[#C81E1E] flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" /> Ghost-Billing Saved
              </div>
              <div className="font-mono text-xl font-black text-[#0F172A] mt-1">{formatZar(kpis.blocked_fraud_zar)}</div>
              <div className="text-[11px] text-[#525866]">{kpis.flagged_fraud_count} claims blocked</div>
            </div>
            <div className="border-t-4 border-t-[#003A70] border border-[#DCE3EC] p-3 bg-[#EDF4FA]/40">
              <div className="text-[10px] font-bold uppercase text-[#003A70] flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Certified Net EFT
              </div>
              <div className="font-mono text-xl font-black text-[#0F172A] mt-1">{formatZar(netPayable)}</div>
              <div className="text-[11px] text-[#525866]">{certificates.length} MFMA certificates</div>
            </div>
            <div className="border-t-4 border-t-[#003A70] border border-[#DCE3EC] p-3 bg-[#F5F7FA]/50">
              <div className="text-[10px] font-bold uppercase text-[#003A70]">10% Defects Retention</div>
              <div className="font-mono text-xl font-black text-[#0F172A] mt-1">{formatZar(retentionHeld)}</div>
              <div className="text-[11px] text-[#525866]">Held for workmanship QA</div>
            </div>
            <div className="border-t-4 border-t-[#0F172A] border border-[#DCE3EC] p-3 bg-[#F5F7FA]">
              <div className="text-[10px] font-bold uppercase text-[#374151] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#003A70]" /> SLA & WhatsApp
              </div>
              <div className="font-mono text-xl font-black text-[#003A70] mt-1">{kpis.sla_compliance_pct}% SLA</div>
              <div className="text-[11px] text-[#525866]">{kpis.whatsapp_cards_sent_count} Councillor proofs sent</div>
            </div>
          </div>

          {/* Ward Performance Summary Table */}
          <div>
            <h3 className="font-gov-serif text-sm font-black text-[#0F172A] border-b border-[#003A70] pb-1 mb-2.5">
              1. Ward-Level Service Delivery & Financial Accountability
            </h3>
            <table className="w-full text-left border-collapse text-xs border border-[#DCE3EC]">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#DCE3EC] text-[10px] font-bold uppercase text-[#374151]">
                  <th className="py-2 px-3">Ward</th>
                  <th className="py-2 px-2">Ward Councillor</th>
                  <th className="py-2 px-2 text-center">Open</th>
                  <th className="py-2 px-2 text-center">Certified</th>
                  <th className="py-2 px-2 text-center">SLA %</th>
                  <th className="py-2 px-2 text-right">Certified Spend</th>
                  <th className="py-2 px-3 text-right">Fraud Blocked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {wards.map((w) => (
                  <tr key={w.ward_number}>
                    <td className="py-2 px-3 font-bold">Ward {w.ward_number} — {w.name}</td>
                    <td className="py-2 px-2">{w.councillor_name}</td>
                    <td className="py-2 px-2 text-center font-mono">{w.open_jobs}</td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-[#003A70]">{w.verified_jobs}</td>
                    <td className="py-2 px-2 text-center font-mono">{w.sla_pct}%</td>
                    <td className="py-2 px-2 text-right font-mono">{formatZar(w.verified_spend_zar)}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-[#C81E1E]">
                      {w.blocked_fraud_zar > 0 ? formatZar(w.blocked_fraud_zar) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Flagged Contractors & SIU Watchlist */}
          <div>
            <h3 className="font-gov-serif text-sm font-black text-[#C81E1E] border-b border-[#C81E1E] pb-1 mb-2.5">
              2. Flagged External Contractors & CSD Compliance Watchlist (SCM / AGSA Action)
            </h3>
            {flaggedContractors.length === 0 ? (
              <p className="text-xs text-[#525866]">No contractors currently flagged.</p>
            ) : (
              <div className="space-y-2">
                {flaggedContractors.map((c) => (
                  <div key={c.id} className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-[2px] text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#0F172A]">{c.name}</span>{' '}
                      <span className="font-mono text-[#525866]">({c.csd_number} • CIDB {c.cidb_grade})</span>
                      <div className="text-[11px] text-[#7F1D1D] mt-0.5">
                        Status: <b>{c.status}</b> • SARS/CSD Tax Pin: <b>{c.csd_tax_status}</b> • Trust Score: <b>{c.trust_score}/100</b>
                      </div>
                    </div>
                    <div className="font-mono font-black text-[#C81E1E]">
                      Blocked: {formatZar(c.blocked_billing_zar)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#DCE3EC] pt-3 flex items-center justify-between text-[11px] text-[#525866]">
            <span>Batho Pele InfraTrack • Automated Proof-of-Work Oversight Pack</span>
            <span>National Anti-Corruption Hotline: 0800 701 701</span>
          </div>
        </div>
      </div>
    </div>
  );
}
