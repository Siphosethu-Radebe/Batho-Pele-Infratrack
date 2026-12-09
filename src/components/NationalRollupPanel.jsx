import React, { useEffect, useState } from 'react';
import {
  Globe2,
  ShieldAlert,
  Award,
  CheckCircle2,
  Building2,
  Ban,
  RefreshCw,
} from 'lucide-react';
import { api, formatZar } from '../api.js';

export default function NationalRollupPanel() {
  const [data, setData] = useState(null);
  const [provinceFilter, setProvinceFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getNationalRollup();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <div className="py-12 text-center text-xs text-[#525866]">
        Loading South African National Treasury Multi-Municipality Roll-Up...
      </div>
    );
  }

  const totals = data?.national_totals || {};
  const municipalities = data?.municipalities || [];
  const provinces = ['ALL', ...Array.from(new Set(municipalities.map((m) => m.province)))];
  const scoped =
    provinceFilter === 'ALL'
      ? municipalities
      : municipalities.filter((m) => m.province === provinceFilter);

  const maxBlocked = Math.max(...scoped.map((m) => m.blocked_fraud_zar || 0), 100000);

  return (
    <div className="space-y-5">
      {/* National Treasury Roll-Up Header */}
      <div className="bg-white border border-[#DCE3EC] border-l-4 border-l-[#003A70] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#003A70] text-xs font-extrabold uppercase tracking-wider">
            <Globe2 className="w-4 h-4 text-[#0066B3]" />
            <span>National Treasury &amp; COGTA • Multi-Municipality &amp; SOE Roll-Up Command</span>
          </div>
          <h2 className="font-gov-serif text-lg font-black text-[#0F172A] mt-1">
            Republic of South Africa Infrastructure Proof-of-Work Federation
          </h2>
          <p className="text-xs text-[#525866] mt-1 max-w-2xl">
            Live SQLite Primary Pilot (<b>Emfuleni / Sedibeng + SANRAL / Rand Water / Eskom</b>) federated alongside Metro &amp; National Corridor benchmarks to show nationwide irregular expenditure prevention across SAP, Sebata, and Munsoft mSCOA nodes.
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Sync National Nodes
        </button>
      </div>

      {/* 4 National KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white border-t-4 border-t-[#C81E1E] border border-[#DCE3EC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#C81E1E]">National Ghost-Billing Blocked</span>
            <ShieldAlert className="w-4 h-4 text-[#C81E1E]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#0F172A]">
            {formatZar(totals.total_blocked_fraud_zar)}
          </div>
          <p className="text-xs text-[#525866] mt-1">
            Irregular expenditure prevented across {totals.municipalities_connected} federated nodes
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#003A70] border border-[#DCE3EC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#003A70]">Certified Infrastructure Spend</span>
            <Award className="w-4 h-4 text-[#003A70]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#0F172A]">
            {formatZar(totals.total_verified_spend_zar)}
          </div>
          <p className="text-xs text-[#525866] mt-1">
            <b>{(totals.total_certified_repairs || 0).toLocaleString()}</b> GPS + pHash certified repairs
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#0066B3] border border-[#DCE3EC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#0066B3]">National Average SLA</span>
            <CheckCircle2 className="w-4 h-4 text-[#0066B3]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#0F172A]">
            {totals.avg_sla_pct || 0}%
          </div>
          <p className="text-xs text-[#525866] mt-1">
            <b>{totals.total_active_work_orders}</b> active work orders tracked nationwide
          </p>
        </div>

        <div className="bg-white border-t-4 border-t-[#0F172A] border border-[#DCE3EC] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#374151]">CSD / CIDB Restricted Vendors</span>
            <Ban className="w-4 h-4 text-[#C81E1E]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#0F172A]">
            {totals.total_restricted_contractors || 0} Suppliers
          </div>
          <p className="text-xs text-[#525866] mt-1">
            Blocked across National Treasury CSD &amp; municipal panels
          </p>
        </div>
      </div>

      {/* Province Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#DCE3EC] px-3 py-2">
        <span className="text-[11px] font-bold uppercase text-[#525866] mr-1">Province / Scope:</span>
        {provinces.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProvinceFilter(p)}
            className={`px-2.5 py-1 text-xs font-bold border rounded-[2px] cursor-pointer ${
              provinceFilter === p
                ? 'bg-[#003A70] text-white border-[#003A70]'
                : 'bg-[#F5F7FA] text-[#374151] hover:bg-[#EDF4FA] border-[#DCE3EC]'
            }`}
          >
            {p === 'ALL' ? 'All South Africa' : p}
          </button>
        ))}
      </div>

      {/* Federated Municipalities Table + Fraud Prevention Bars */}
      <div className="bg-white border border-[#DCE3EC] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#F8FAFC] flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#003A70] flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#0066B3]" />
            Connected Municipal &amp; SOE Infrastructure Nodes ({scoped.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F172A] text-white text-[10px] font-bold uppercase">
                <th className="py-2.5 px-3">Municipality / SOE Node</th>
                <th className="py-2.5 px-2.5">Province &amp; ERP</th>
                <th className="py-2.5 px-2 text-center">SLA</th>
                <th className="py-2.5 px-2.5 text-right">Certified Spend</th>
                <th className="py-2.5 px-3">Ghost-Billing Blocked</th>
                <th className="py-2.5 px-2.5 text-center">Restricted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {scoped.map((m) => {
                const isLive = m.node_type === 'LIVE_PRIMARY_NODE';
                const pct = Math.max(5, Math.round(((m.blocked_fraud_zar || 0) / maxBlocked) * 100));
                return (
                  <tr key={m.code} className={isLive ? 'bg-[#EDF4FA]/60' : 'hover:bg-slate-50'}>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#003A70] text-white">
                          {m.code}
                        </span>
                        <span className="font-bold text-[#0F172A]">{m.name}</span>
                        {isLive && (
                          <span className="font-mono text-[9px] font-black px-1.5 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300">
                            LIVE SQLITE
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#525866] mt-0.5">{m.corridors}</div>
                    </td>
                    <td className="py-2.5 px-2.5">
                      <div className="font-semibold text-[#0F172A]">{m.province}</div>
                      <div className="font-mono text-[10px] text-[#0066B3]">{m.erp_connector}</div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-[#003A70]">{m.sla_pct}%</td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                      {formatZar(m.verified_spend_zar)}
                      <div className="text-[10px] text-[#64748B]">{m.certified_repairs} certified</div>
                    </td>
                    <td className="py-2.5 px-3 min-w-[140px]">
                      <div className="font-mono font-extrabold text-[#C81E1E] whitespace-nowrap">
                        {formatZar(m.blocked_fraud_zar)}
                      </div>
                      <div className="w-full bg-[#FEF2F2] h-1.5 mt-1 overflow-hidden">
                        <div className="h-full bg-[#C81E1E]" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold text-[#991B1B]">
                      {m.restricted_contractors}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
