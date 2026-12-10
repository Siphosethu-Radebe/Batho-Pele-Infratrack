import React, { useState } from 'react';
import { X, Send, MapPin } from 'lucide-react';
import { api, CLIENT_ENTITIES } from '../api.js';

export default function NewDispatchModal({ open, onClose, wards = [], crews = [], onCreated }) {
  const [form, setForm] = useState({
    client_entity: CLIENT_ENTITIES[0],
    category: 'POTHOLE',
    title: '',
    description: '',
    ward_number: wards[0]?.ward_number || 1,
    street_address: '',
    priority: 'HIGH',
    sla_hours: 24,
    estimated_cost_zar: 18500,
    assigned_crew_id: '',
    reported_by: 'District PMU Control Desk',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const selectedWard = wards.find((w) => String(w.ward_number) === String(form.ward_number));
  const eligibleCrews = crews.filter((c) => c.status !== 'SUSPENDED');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        ward_number: Number(form.ward_number),
        suburb: selectedWard?.name || 'Sedibeng',
        sla_hours: Number(form.sla_hours),
        estimated_cost_zar: Number(form.estimated_cost_zar),
        assigned_crew_id: form.assigned_crew_id || null,
      };
      const res = await api.createWorkOrder(payload);
      setForm({
        client_entity: CLIENT_ENTITIES[0],
        category: 'POTHOLE',
        title: '',
        description: '',
        ward_number: wards[0]?.ward_number || 1,
        street_address: '',
        priority: 'HIGH',
        sla_hours: 24,
        estimated_cost_zar: 18500,
        assigned_crew_id: '',
        reported_by: 'District PMU Control Desk',
      });
      onCreated?.(res.work_order);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-xl rounded-[3px] shadow-2xl border-2 border-[#003A70] overflow-hidden">
        <div className="px-5 py-4 bg-[#003A70] text-white border-b-4 border-[#003A70] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Dispatch External Contractor Job Card</h3>
            <p className="text-xs text-slate-300">
              Enforces 20m GPS geofence, live in-app camera lock & MFMA certificate gate.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}
          {wards.length === 0 && (
            <div className="p-3 rounded-[4px] bg-[#EDF4FA] border border-[#C8DDF0] text-[#003A70] text-xs font-semibold">
              No wards registered yet — please add at least one ward under <strong>☰ → Admin, Security &amp; ERP → Wards &amp; Budgets</strong> before logging a repair job.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client Municipality / SOE</label>
              <select
                value={form.client_entity}
                onChange={(e) => setForm({ ...form, client_entity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {CLIENT_ENTITIES.map((ent) => (
                  <option key={ent} value={ent}>{ent}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fault Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="POTHOLE">Pothole / Road Surface (20m min)</option>
                <option value="WATER_LEAK">Water Leak / Bulk Main (15m min)</option>
                <option value="STREETLIGHT">Streetlight / High-Mast (10m min)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Fault Title *</label>
            <input
              required
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. R59 Heavy-Vehicle Pothole Cluster — Meyerton"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ward *</label>
              <select
                value={form.ward_number}
                onChange={(e) => setForm({ ...form, ward_number: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {wards.map((w) => (
                  <option key={w.ward_number} value={w.ward_number}>
                    Ward {w.ward_number} — {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Street / Corridor *</label>
              <input
                required
                type="text"
                value={form.street_address}
                onChange={(e) => setForm({ ...form, street_address: e.target.value })}
                placeholder="e.g. Cnr Voortrekker St & Rhodes Ave"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {selectedWard && (
            <div className="flex items-center gap-2 text-[11px] bg-emerald-50/70 border border-emerald-200 rounded-lg px-3 py-2 text-emerald-900">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>
                20m Geofence pinned in <b>Ward {selectedWard.ward_number}</b> • Auto-WhatsApp recipient:{' '}
                <b>{selectedWard.councillor_name}</b>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign CSD Subcontractor</label>
              <select
                value={form.assigned_crew_id}
                onChange={(e) => setForm({ ...form, assigned_crew_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="">Leave Unassigned</option>
                {eligibleCrews.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Trust {c.trust_score})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rate-Card Estimate (ZAR)</label>
              <input
                type="number"
                min={1000}
                step={500}
                value={form.estimated_cost_zar}
                onChange={(e) => setForm({ ...form, estimated_cost_zar: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer">
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Dispatching...' : 'Dispatch Subcontractor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
