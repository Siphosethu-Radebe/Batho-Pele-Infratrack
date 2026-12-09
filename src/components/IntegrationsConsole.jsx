import React, { useEffect, useState } from 'react';
import {
  Cloud,
  ShieldCheck,
  MessageCircle,
  SearchCheck,
  Send,
  CheckCircle2,
  AlertTriangle,
  Server,
  KeyRound,
  Banknote,
  Download,
  ShieldAlert,
} from 'lucide-react';
import { api, formatZar } from '../api.js';

export default function IntegrationsConsole({ onRefresh }) {
  const [status, setStatus] = useState(null);
  const [csdInput, setCsdInput] = useState('MAAA0814209');
  const [csdResult, setCsdResult] = useState(null);
  const [csdLoading, setCsdLoading] = useState(false);

  const [erpSystem, setErpSystem] = useState('SAP S/4HANA Municipal (mSCOA)');
  const [erpBatch, setErpBatch] = useState(null);
  const [erpLoading, setErpLoading] = useState(false);
  const [erpError, setErpError] = useState('');

  const handleRunErpBatch = async () => {
    setErpLoading(true);
    setErpError('');
    try {
      const res = await api.validateErpBatch({ erp_system: erpSystem });
      setErpBatch(res.batch);
      onRefresh?.();
    } catch (err) {
      setErpError(err.message);
    } finally {
      setErpLoading(false);
    }
  };

  const handleDownloadEftJson = () => {
    if (!erpBatch) return;
    const blob = new Blob([JSON.stringify(erpBatch, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${erpBatch.batch_ref}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const [waFrom, setWaFrom] = useState('+27829014455');
  const [waName, setWaName] = useState('Nomsa Khumalo');
  const [waText, setWaText] = useState('POTHOLE Ward 14 Moshoeshoe St near clinic entrance');
  const [waResponse, setWaResponse] = useState(null);
  const [waSending, setWaSending] = useState(false);

  useEffect(() => {
    api.getIntegrationsStatus().then(setStatus).catch(() => {});
  }, []);

  const handleCsdLookup = async (e) => {
    e?.preventDefault();
    setCsdLoading(true);
    setCsdResult(null);
    try {
      const res = await api.verifyCsdSupplier(csdInput);
      setCsdResult(res.csd);
      onRefresh?.();
    } catch (err) {
      setCsdResult({ error: err.message });
    } finally {
      setCsdLoading(false);
    }
  };

  const handleInboundWebhookTest = async (e) => {
    e.preventDefault();
    setWaSending(true);
    setWaResponse(null);
    try {
      const res = await api.simulateInboundWhatsApp({
        from: waFrom,
        name: waName,
        text: waText,
      });
      setWaResponse(res);
      onRefresh?.();
    } catch (err) {
      setWaResponse({ error: err.message });
    } finally {
      setWaSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top 4 Production Connector Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white border-t-4 border-t-[#003A70] border border-[#DCE3EC] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#003A70]">Auth & SSO (gov.za)</span>
            <KeyRound className="w-4 h-4 text-[#003A70]" />
          </div>
          <div className="font-bold text-sm text-[#0F172A] mt-1.5">
            {status?.sso?.mode || 'LOCAL_JWT_RBAC'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            HS256 signed JWT RBAC active + Microsoft Entra ID / SITA OIDC env-ready.
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#003A70] border border-[#DCE3EC] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#003A70]">WhatsApp Cloud API</span>
            <MessageCircle className="w-4 h-4 text-[#003A70]" />
          </div>
          <div className="font-bold text-sm text-[#0F172A] mt-1.5">
            {status?.whatsapp?.mode || 'SANDBOX_DISPATCH_AND_WA_ME'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            Meta Graph v21.0 outbound client + live webhook at <code className="font-mono">/api/webhooks/whatsapp</code>.
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#003A70] border border-[#DCE3EC] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#003A70]">National Treasury CSD</span>
            <SearchCheck className="w-4 h-4 text-[#003A70]" />
          </div>
          <div className="font-bold text-sm text-[#0F172A] mt-1.5">
            {status?.csd?.mode || 'TREASURY_SANDBOX_REGISTRY'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            Real-time SARS Tax Pin, B-BBEE, CIDB & tender defaulter verification gate.
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#0F172A] border border-[#DCE3EC] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#374151]">POPIA SA Cloud</span>
            <Cloud className="w-4 h-4 text-[#003A70]" />
          </div>
          <div className="font-bold text-sm text-[#0F172A] mt-1.5">
            {status?.cloud_residency?.region || 'af-south-1 (Cape Town)'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            Docker + PostgreSQL 16 DDL + S3 Cape Town encrypted storage ready.
          </p>
        </div>
      </div>

      {/* Interactive Enterprise Integration Consoles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. National Treasury CSD & SARS Tax Pin Live Verifier */}
        <div className="bg-white border border-[#DCE3EC] rounded-[3px] p-5 space-y-4">
          <div className="border-b-2 border-[#003A70] pb-2">
            <h3 className="font-gov-serif text-base font-black text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#003A70]" />
              National Treasury CSD & SARS Tax Pin Lookup
            </h3>
            <p className="text-xs text-[#525866] mt-0.5">
              Query supplier compliance directly before issuing MFMA payment certificates.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['MAAA0814209', 'MAAA0641290', 'MAAA0792114', 'MAAA0921540'].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCsdInput(code)}
                className="px-2 py-1 text-[11px] font-mono font-bold bg-[#F5F7FA] hover:bg-[#EDF4FA] border border-[#DCE3EC] rounded-[2px] cursor-pointer"
              >
                {code}
              </button>
            ))}
          </div>

          <form onSubmit={handleCsdLookup} className="flex gap-2">
            <input
              type="text"
              value={csdInput}
              onChange={(e) => setCsdInput(e.target.value)}
              placeholder="Enter MAAA supplier number..."
              className="flex-1 border border-[#CBD5E1] rounded-[2px] px-3 py-2 text-xs font-mono uppercase"
            />
            <button
              type="submit"
              disabled={csdLoading}
              className="px-4 py-2 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer"
            >
              {csdLoading ? 'Verifying...' : 'Verify CSD'}
            </button>
          </form>

          {csdResult && (
            <div
              className={`p-3.5 rounded-[3px] border text-xs space-y-1.5 ${
                csdResult.error || csdResult.taxComplianceStatus === 'NON_COMPLIANT'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                  : 'bg-[#EDF4FA] border-[#C8DDF0] text-[#0066B3]'
              }`}
            >
              {csdResult.error ? (
                <div className="font-bold">{csdResult.error}</div>
              ) : (
                <>
                  <div className="flex items-center justify-between font-extrabold">
                    <span>{csdResult.legalName || csdResult.csdNumber}</span>
                    <span className="font-mono px-2 py-0.5 bg-white border rounded-[2px]">
                      {csdResult.taxComplianceStatus}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1">
                    <div><b>Tax Pin Expiry:</b> {csdResult.taxPinExpiry || '—'}</div>
                    <div><b>B-BBEE:</b> {csdResult.bbbeeLevel || '—'}</div>
                    <div><b>CIDB Grade:</b> {csdResult.cidbGrade || '—'}</div>
                    <div><b>Restricted Defaulter:</b> {csdResult.restrictedSupplier ? 'YES (BLOCKED)' : 'No ✓'}</div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* 2. Live Meta WhatsApp Cloud API Inbound Webhook Tester */}
        <div className="bg-white border border-[#DCE3EC] rounded-[3px] p-5 space-y-4">
          <div className="border-b-2 border-[#003A70] pb-2">
            <h3 className="font-gov-serif text-base font-black text-[#0F172A] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#003A70]" />
              Meta WhatsApp Cloud API — Inbound Bot Webhook Tester
            </h3>
            <p className="text-xs text-[#525866] mt-0.5">
              Fires a live payload into <code className="font-mono">POST /api/webhooks/whatsapp</code> to log faults or process resident Crowd-QA replies.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Report Pothole', text: 'POTHOLE Ward 14 Moshoeshoe St near clinic entrance' },
              { label: 'Confirm Fixed', text: 'CONFIRM WO-2026-1006 road looks smooth now' },
              { label: 'Dispute Quality', text: 'DISPUTE WO-2026-1007 pipe is still leaking onto road' },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setWaText(preset.text)}
                className="px-2 py-1 text-[11px] font-bold bg-[#F5F7FA] hover:bg-[#EDF4FA] border border-[#DCE3EC] rounded-[2px] cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleInboundWebhookTest} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={waName}
                onChange={(e) => setWaName(e.target.value)}
                placeholder="Resident Name"
                className="border border-[#CBD5E1] rounded-[2px] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={waFrom}
                onChange={(e) => setWaFrom(e.target.value)}
                placeholder="WhatsApp Phone"
                className="border border-[#CBD5E1] rounded-[2px] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <input
              type="text"
              value={waText}
              onChange={(e) => setWaText(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-[2px] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={waSending}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {waSending ? 'Processing Webhook...' : 'Send Inbound WhatsApp Webhook'}
            </button>
          </form>

          {waResponse && (
            <div
              className={`p-3 rounded-[3px] border text-xs flex items-start gap-2 ${
                waResponse.error
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                  : 'bg-[#EDF4FA] border-[#C8DDF0] text-[#0066B3]'
              }`}
            >
              {waResponse.error ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold">
                  {waResponse.error ? waResponse.error : `Webhook Handled (${waResponse.intent}) — ${waResponse.work_order_id}`}
                </div>
                {waResponse.reply && <div className="mt-0.5">Bot Reply: "{waResponse.reply}"</div>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SAP / Sebata / Munsoft ERP EFT Invoice Batch Gatekeeper */}
      <div className="bg-white border border-[#DCE3EC] border-t-4 border-t-[#003A70] rounded-[3px] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 className="font-gov-serif text-base font-black text-[#003A70] flex items-center gap-2">
              <Banknote className="w-4 h-4 text-[#0066B3]" />
              SAP / Sebata / Munsoft ERP — Automated EFT Batch Gatekeeper
            </h3>
            <p className="text-xs text-[#525866] mt-0.5">
              Reconcile the municipality&apos;s entire open contractor invoice queue against 20m GPS proofs, MFMA Sec. 65 SHA-256 certificates, SARS CSD tax status, and Resident Crowd-QA holds before releasing bank EFT files.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={erpSystem}
              onChange={(e) => setErpSystem(e.target.value)}
              className="border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] rounded-[2px]"
            >
              <option value="SAP S/4HANA Municipal (mSCOA)">SAP S/4HANA Municipal (mSCOA)</option>
              <option value="Sebata EMS / mSCOA">Sebata EMS / mSCOA</option>
              <option value="Munsoft Financial ERP">Munsoft Financial ERP</option>
              <option value="Solar / BCX Municipal Finance">Solar / BCX Municipal Finance</option>
            </select>
            <button
              type="button"
              disabled={erpLoading}
              onClick={handleRunErpBatch}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-50 text-white text-xs font-bold rounded-[2px] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {erpLoading ? 'Validating EFT Batch…' : 'Run Live EFT Batch Gate Check'}
            </button>
          </div>
        </div>

        {erpError && (
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold">
            {erpError}
          </div>
        )}

        {erpBatch && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-[#F5F7FA] border border-[#DCE3EC] p-3">
                <div className="text-[10px] font-bold uppercase text-[#525866]">Total Submitted ({erpBatch.total_invoices})</div>
                <div className="font-mono text-lg font-black text-[#0F172A] mt-0.5">{formatZar(erpBatch.total_claimed_zar)}</div>
              </div>
              <div className="bg-[#EDF4FA] border border-[#C8DDF0] p-3">
                <div className="text-[10px] font-bold uppercase text-[#003A70]">Cleared Net EFT ({erpBatch.approved_count})</div>
                <div className="font-mono text-lg font-black text-[#003A70] mt-0.5">{formatZar(erpBatch.total_approved_net_eft_zar)}</div>
              </div>
              <div className="bg-[#F5F7FA] border border-[#DCE3EC] p-3">
                <div className="text-[10px] font-bold uppercase text-[#003A70]">10% Retention Held</div>
                <div className="font-mono text-lg font-black text-[#0066B3] mt-0.5">{formatZar(erpBatch.total_retention_held_zar)}</div>
              </div>
              <div className="bg-[#FEF2F2] border border-[#FECACA] p-3">
                <div className="text-[10px] font-bold uppercase text-[#C81E1E]">Blocked by Gate ({erpBatch.blocked_count})</div>
                <div className="font-mono text-lg font-black text-[#C81E1E] mt-0.5">{formatZar(erpBatch.total_blocked_zar)}</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border border-[#DCE3EC]">
                <thead>
                  <tr className="bg-[#0F172A] text-white text-[10px] font-bold uppercase">
                    <th className="py-2 px-3">Invoice / WO</th>
                    <th className="py-2 px-3">Supplier &amp; mSCOA</th>
                    <th className="py-2 px-3 text-right">Claimed</th>
                    <th className="py-2 px-3 text-right">Cleared EFT (90%)</th>
                    <th className="py-2 px-3">Gate Decision &amp; Audit Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {erpBatch.lines.map((line, i) => {
                    const cleared = line.decision === 'APPROVED_EFT_90PCT';
                    return (
                      <tr key={`${line.work_order_id}-${i}`} className={cleared ? 'bg-white' : 'bg-[#FEF2F2]/40'}>
                        <td className="py-2 px-3 font-mono">
                          <div className="font-bold text-[#0F172A]">{line.invoice_number}</div>
                          <div className="text-[10px] text-[#525866]">{line.work_order_id}</div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-[#0F172A]">{line.contractor_name}</div>
                          <div className="font-mono text-[10px] text-[#003A70]">{line.mscoa_vote_code}</div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">{formatZar(line.claimed_amount_zar)}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#003A70]">
                          {cleared ? formatZar(line.approved_net_eft_zar) : 'R 0'}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                              cleared
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {cleared ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                            {line.decision}
                          </span>
                          <div className="text-[11px] text-[#475569] mt-0.5">{line.reason}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#F8FAFC] border border-[#DCE3EC] px-3 py-2">
              <span className="font-mono text-[#475569]">
                Batch <b>{erpBatch.batch_ref}</b> • SHA-256: {erpBatch.batch_sha256.slice(0, 20)}…
              </span>
              <button
                type="button"
                onClick={handleDownloadEftJson}
                className="inline-flex items-center gap-1 px-3 py-1 bg-[#003A70] hover:bg-[#0066B3] text-white font-bold rounded-[2px] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Signed EFT Batch JSON
              </button>
            </div>
          </div>
        )}
      </div>

      {/* South African Cloud & Deployment Readiness Checklist */}
      <div className="bg-white border border-[#DCE3EC] rounded-[3px] p-5">
        <h3 className="font-gov-serif text-sm font-black text-[#0F172A] flex items-center gap-2 mb-3">
          <Server className="w-4 h-4 text-[#003A70]" />
          Production South African Cloud & SITA Deployment Artifacts Included
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-[#F5F7FA] border border-[#DCE3EC] rounded-[2px]">
            <div className="font-mono font-bold text-[#003A70]">Dockerfile & docker-compose.yml</div>
            <p className="text-[#525866] mt-1">Non-root Node 24 + PostgreSQL 16 stack pinned to Africa/Johannesburg (SAST).</p>
          </div>
          <div className="p-3 bg-[#F5F7FA] border border-[#DCE3EC] rounded-[2px]">
            <div className="font-mono font-bold text-[#003A70]">server/storage/postgresSchema.sql</div>
            <p className="text-[#525866] mt-1">Complete relational DDL for AWS Cape Town RDS (`af-south-1`) or Azure SA North.</p>
          </div>
          <div className="p-3 bg-[#F5F7FA] border border-[#DCE3EC] rounded-[2px]">
            <div className="font-mono font-bold text-[#003A70]">.env.example</div>
            <p className="text-[#525866] mt-1">Drop-in keys for Entra ID SSO, Meta WhatsApp Cloud API, National Treasury CSD & KMS S3.</p>
          </div>
          <div className="p-3 bg-[#F5F7FA] border border-[#DCE3EC] rounded-[2px]">
            <div className="font-mono font-bold text-[#003A70]">Real Backend JWT RBAC</div>
            <p className="text-[#525866] mt-1">Server rejects HTTP 403 if a Dispatch Officer attempts to approve an MFMA payout.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
