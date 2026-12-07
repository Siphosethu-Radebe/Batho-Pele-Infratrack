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
} from 'lucide-react';
import { api } from '../api.js';

export default function IntegrationsConsole({ onRefresh }) {
  const [status, setStatus] = useState(null);
  const [csdInput, setCsdInput] = useState('MAAA0814209');
  const [csdResult, setCsdResult] = useState(null);
  const [csdLoading, setCsdLoading] = useState(false);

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
        <div className="bg-white border-t-4 border-t-[#F26522] border border-[#D8DFE6] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#F26522]">Auth & SSO (gov.za)</span>
            <KeyRound className="w-4 h-4 text-[#F26522]" />
          </div>
          <div className="font-bold text-sm text-[#1A1F2B] mt-1.5">
            {status?.sso?.mode || 'LOCAL_JWT_RBAC'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            HS256 signed JWT RBAC active + Microsoft Entra ID / SITA OIDC env-ready.
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#F26522] border border-[#D8DFE6] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#F26522]">WhatsApp Cloud API</span>
            <MessageCircle className="w-4 h-4 text-[#F26522]" />
          </div>
          <div className="font-bold text-sm text-[#1A1F2B] mt-1.5">
            {status?.whatsapp?.mode || 'SANDBOX_DISPATCH_AND_WA_ME'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            Meta Graph v21.0 outbound client + live webhook at <code className="font-mono">/api/webhooks/whatsapp</code>.
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#F26522] border border-[#D8DFE6] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#F26522]">National Treasury CSD</span>
            <SearchCheck className="w-4 h-4 text-[#F26522]" />
          </div>
          <div className="font-bold text-sm text-[#1A1F2B] mt-1.5">
            {status?.csd?.mode || 'TREASURY_SANDBOX_REGISTRY'}
          </div>
          <p className="text-[11px] text-[#525866] mt-1">
            Real-time SARS Tax Pin, B-BBEE, CIDB & tender defaulter verification gate.
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#1A1F2B] border border-[#D8DFE6] rounded-[3px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#374151]">POPIA SA Cloud</span>
            <Cloud className="w-4 h-4 text-[#F26522]" />
          </div>
          <div className="font-bold text-sm text-[#1A1F2B] mt-1.5">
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
        <div className="bg-white border border-[#D8DFE6] rounded-[3px] p-5 space-y-4">
          <div className="border-b-2 border-[#F26522] pb-2">
            <h3 className="font-gov-serif text-base font-black text-[#1A1F2B] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#F26522]" />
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
                className="px-2 py-1 text-[11px] font-mono font-bold bg-[#F4F6F8] hover:bg-[#FFF3EC] border border-[#D8DFE6] rounded-[2px] cursor-pointer"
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
              className="flex-1 border border-[#C5CFD9] rounded-[2px] px-3 py-2 text-xs font-mono uppercase"
            />
            <button
              type="submit"
              disabled={csdLoading}
              className="px-4 py-2 bg-[#F26522] hover:bg-[#D45012] text-white text-xs font-bold rounded-[2px] cursor-pointer"
            >
              {csdLoading ? 'Verifying...' : 'Verify CSD'}
            </button>
          </form>

          {csdResult && (
            <div
              className={`p-3.5 rounded-[3px] border text-xs space-y-1.5 ${
                csdResult.error || csdResult.taxComplianceStatus === 'NON_COMPLIANT'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                  : 'bg-[#FFF3EC] border-[#FBC9B0] text-[#D45012]'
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
        <div className="bg-white border border-[#D8DFE6] rounded-[3px] p-5 space-y-4">
          <div className="border-b-2 border-[#F26522] pb-2">
            <h3 className="font-gov-serif text-base font-black text-[#1A1F2B] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#F26522]" />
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
                className="px-2 py-1 text-[11px] font-bold bg-[#F4F6F8] hover:bg-[#FFF3EC] border border-[#D8DFE6] rounded-[2px] cursor-pointer"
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
                className="border border-[#C5CFD9] rounded-[2px] px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={waFrom}
                onChange={(e) => setWaFrom(e.target.value)}
                placeholder="WhatsApp Phone"
                className="border border-[#C5CFD9] rounded-[2px] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <input
              type="text"
              value={waText}
              onChange={(e) => setWaText(e.target.value)}
              className="w-full border border-[#C5CFD9] rounded-[2px] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={waSending}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F26522] hover:bg-[#D45012] text-white text-xs font-bold rounded-[2px] cursor-pointer"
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
                  : 'bg-[#FFF3EC] border-[#FBC9B0] text-[#D45012]'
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

      {/* South African Cloud & Deployment Readiness Checklist */}
      <div className="bg-white border border-[#D8DFE6] rounded-[3px] p-5">
        <h3 className="font-gov-serif text-sm font-black text-[#1A1F2B] flex items-center gap-2 mb-3">
          <Server className="w-4 h-4 text-[#F26522]" />
          Production South African Cloud & SITA Deployment Artifacts Included
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-[#F4F6F8] border border-[#D8DFE6] rounded-[2px]">
            <div className="font-mono font-bold text-[#F26522]">Dockerfile & docker-compose.yml</div>
            <p className="text-[#525866] mt-1">Non-root Node 24 + PostgreSQL 16 stack pinned to Africa/Johannesburg (SAST).</p>
          </div>
          <div className="p-3 bg-[#F4F6F8] border border-[#D8DFE6] rounded-[2px]">
            <div className="font-mono font-bold text-[#F26522]">server/storage/postgresSchema.sql</div>
            <p className="text-[#525866] mt-1">Complete relational DDL for AWS Cape Town RDS (`af-south-1`) or Azure SA North.</p>
          </div>
          <div className="p-3 bg-[#F4F6F8] border border-[#D8DFE6] rounded-[2px]">
            <div className="font-mono font-bold text-[#F26522]">.env.example</div>
            <p className="text-[#525866] mt-1">Drop-in keys for Entra ID SSO, Meta WhatsApp Cloud API, National Treasury CSD & KMS S3.</p>
          </div>
          <div className="p-3 bg-[#F4F6F8] border border-[#D8DFE6] rounded-[2px]">
            <div className="font-mono font-bold text-[#F26522]">Real Backend JWT RBAC</div>
            <p className="text-[#525866] mt-1">Server rejects HTTP 403 if a Dispatch Officer attempts to approve an MFMA payout.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
