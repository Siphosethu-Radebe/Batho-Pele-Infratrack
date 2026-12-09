import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  Truck,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  Save,
} from 'lucide-react';
import { api, formatZar, formatDateTime } from '../api.js';

export default function AdminGovernancePanel({ activeRole, wards = [], crews = [], onRefresh }) {
  const [section, setSection] = useState('USERS'); // USERS | CONTRACTORS | WARDS
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  // Create Official form
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'PMU_ENGINEER',
    mfaRequired: false,
  });

  // Onboard CSD Contractor form
  const [crewForm, setCrewForm] = useState({
    name: '',
    csd_number: '',
    cidb_grade: '4CE',
    department: 'SANRAL / Municipal Roads Subcontractor',
    vehicle_reg: '',
    lead_name: '',
    lead_phone: '+2782',
  });
  const [issuedPinInfo, setIssuedPinInfo] = useState(null);

  // Create Ward form + inline budget editor
  const [wardForm, setWardForm] = useState({
    ward_number: '',
    name: '',
    region: 'Emfuleni Local Municipality',
    councillor_name: '',
    councillor_whatsapp: '+2782',
    annual_maintenance_budget_zar: 2500000,
  });
  const [editingBudget, setEditingBudget] = useState({});

  const canManage = activeRole ? activeRole.canApprovePayment : true;

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.getUsers();
      setUsers(res.users || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setBanner(null);
    try {
      const res = await api.createUser(userForm);
      setBanner({
        type: 'success',
        text: `Created official account ${res.user.email} (${res.user.title}) with salted scrypt authentication.`,
      });
      setUserForm({ name: '', email: '', password: '', role: 'PMU_ENGINEER', mfaRequired: false });
      await loadUsers();
      onRefresh?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleToggleUser = async (u, patch) => {
    setBanner(null);
    try {
      await api.updateUser(u.id, patch);
      setBanner({ type: 'success', text: `Updated governance permissions for ${u.email}.` });
      await loadUsers();
      onRefresh?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleOnboardCrew = async (e) => {
    e.preventDefault();
    setBanner(null);
    setIssuedPinInfo(null);
    try {
      const res = await api.createCrew(crewForm);
      setIssuedPinInfo({ name: res.crew.name, csd: res.crew.csd_number, pin: res.field_pin });
      setBanner({
        type: 'success',
        text: `Onboarded CSD Contractor ${res.crew.name} (${res.crew.csd_number}). Foreman Field PIN issued below.`,
      });
      setCrewForm({
        name: '',
        csd_number: '',
        cidb_grade: '4CE',
        department: 'SANRAL / Municipal Roads Subcontractor',
        vehicle_reg: '',
        lead_name: '',
        lead_phone: '+2782',
      });
      onRefresh?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleCreateWard = async (e) => {
    e.preventDefault();
    setBanner(null);
    try {
      const res = await api.createWard({
        ...wardForm,
        ward_number: Number(wardForm.ward_number),
        annual_maintenance_budget_zar: Number(wardForm.annual_maintenance_budget_zar),
      });
      setBanner({
        type: 'success',
        text: `Registered Ward ${res.ward.ward_number} — ${res.ward.name} (${formatZar(res.ward.annual_maintenance_budget_zar)}).`,
      });
      setWardForm({
        ward_number: '',
        name: '',
        region: 'Emfuleni Local Municipality',
        councillor_name: '',
        councillor_whatsapp: '+2782',
        annual_maintenance_budget_zar: 2500000,
      });
      onRefresh?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleSaveWardBudget = async (wardNumber) => {
    const val = Number(editingBudget[wardNumber]);
    if (!Number.isFinite(val) || val < 0) return;
    setBanner(null);
    try {
      await api.updateWard(wardNumber, { annual_maintenance_budget_zar: val });
      setBanner({ type: 'success', text: `Updated Ward ${wardNumber} annual maintenance budget to ${formatZar(val)}.` });
      onRefresh?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="border-b-2 border-[#003A70] pb-3.5 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#0066B3]">
            Municipal System Administration • Database-Backed Governance
          </div>
          <h1 className="font-gov-serif text-xl sm:text-2xl font-black text-[#003A70]">
            Officials, CSD Contractors &amp; Ward Budget Registry
          </h1>
          <p className="text-xs text-[#444444] mt-1">
            Create real municipal accounts (salted scrypt + MFMA Sec. 65 RBAC), onboard CSD contractors with 6-digit Foreman Field PINs, and manage ward budgets live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'USERS', label: `Municipal Officials (${users.length})`, icon: Users },
            { id: 'CONTRACTORS', label: `Onboard Contractors (${crews.length})`, icon: Truck },
            { id: 'WARDS', label: `Wards & Budgets (${wards.length})`, icon: MapPin },
          ].map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border rounded-[2px] cursor-pointer ${
                  active
                    ? 'bg-[#003A70] text-white border-[#003A70]'
                    : 'bg-[#F5F7FA] text-[#334155] hover:bg-[#EDF4FA] border-[#DCE3EC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {!canManage && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold">
          MFMA Segregation of Duties: Current role (<b>{activeRole?.title}</b>) has read-only access to Administration. Switch to CFO or PMU Engineer to create or modify records.
        </div>
      )}

      {banner && (
        <div
          className={`p-3 border text-xs font-semibold flex items-center gap-2 ${
            banner.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          {banner.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />}
          <span>{banner.text}</span>
        </div>
      )}

      {/* SECTION 1: REAL DB-BACKED OFFICIALS & RBAC */}
      {section === 'USERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateUser} className="lg:col-span-4 bg-white border border-[#DCE3EC] p-4 space-y-3 text-xs">
            <h2 className="font-gov-serif text-sm font-black text-[#003A70] flex items-center gap-1.5 border-b border-[#E2E8F0] pb-2">
              <UserPlus className="w-4 h-4 text-[#0066B3]" />
              Provision New Municipal Official
            </h2>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Full Name *</label>
              <input
                required
                type="text"
                value={userForm.name}
                onChange={(e) => setUserForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Eng. N. Khumalo"
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Official gov.za Email *</label>
              <input
                required
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="n.khumalo@sedibeng.gov.za"
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Initial Password (min 10 chars, scrypt hashed) *</label>
              <input
                required
                minLength={10}
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Min 10 characters..."
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">MFMA Section 65 Role *</label>
              <select
                value={userForm.role}
                onChange={(e) => setUserForm((p) => ({ ...p, role: e.target.value }))}
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="CFO_GATEKEEPER">CFO / MFMA Payment Gatekeeper (Pay Only)</option>
                <option value="PMU_ENGINEER">PMU Technical Verification Engineer (QA &amp; Dispatch)</option>
                <option value="DISPATCH_OFFICER">District Dispatch Officer (Dispatch Only)</option>
                <option value="EXEC_MAYOR">Executive Mayor / Council (Read-Only Oversight)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={userForm.mfaRequired}
                onChange={(e) => setUserForm((p) => ({ ...p, mfaRequired: e.target.checked }))}
                className="accent-[#003A70]"
              />
              <span className="font-semibold text-[#334155]">Require 6-digit MFA code on sign-in</span>
            </label>
            <button
              type="submit"
              disabled={!canManage}
              className="w-full py-2 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white font-bold rounded-[2px] cursor-pointer"
            >
              Create Official Account
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-[#DCE3EC] overflow-hidden">
            <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#DCE3EC] flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#003A70]">
                Persistent Municipal Officials Directory ({users.length})
              </h2>
              <span className="font-mono text-[10px] text-[#0066B3] font-bold">Salted scrypt DB Storage</span>
            </div>
            {loading ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading directory...</div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] text-xs">
                {users.map((u) => (
                  <div key={u.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F172A]">{u.name}</span>
                        <span className="font-mono text-[11px] text-[#0066B3]">{u.email}</span>
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                            u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.active ? 'ACTIVE' : 'DISABLED'}
                        </span>
                        {u.mfaRequired && (
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#EDF4FA] text-[#003A70] border border-[#C8DDF0]">
                            MFA ON
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#525866] mt-0.5">
                        {u.title} • {u.badge} • Last login: {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => handleToggleUser(u, { mfaRequired: !u.mfaRequired })}
                        className="px-2.5 py-1 bg-[#F5F7FA] hover:bg-[#EDF4FA] disabled:opacity-40 border border-[#DCE3EC] text-[#003A70] text-[11px] font-bold cursor-pointer"
                      >
                        {u.mfaRequired ? 'Disable MFA' : 'Enable MFA'}
                      </button>
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => handleToggleUser(u, { active: !u.active })}
                        className={`px-2.5 py-1 disabled:opacity-40 text-[11px] font-bold cursor-pointer border ${
                          u.active
                            ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
                            : 'bg-[#003A70] hover:bg-[#0066B3] text-white border-[#003A70]'
                        }`}
                      >
                        {u.active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: ONBOARD CSD CONTRACTORS & ISSUE FOREMAN FIELD PINS */}
      {section === 'CONTRACTORS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleOnboardCrew} className="lg:col-span-5 bg-white border border-[#DCE3EC] p-4 space-y-3 text-xs">
            <h2 className="font-gov-serif text-sm font-black text-[#003A70] flex items-center gap-1.5 border-b border-[#E2E8F0] pb-2">
              <Truck className="w-4 h-4 text-[#0066B3]" />
              Onboard New CSD External Contractor
            </h2>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Contractor Legal Name *</label>
              <input
                required
                type="text"
                value={crewForm.name}
                onChange={(e) => setCrewForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Sedibeng Asphalt & Civil (Pty) Ltd"
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-[#334155] mb-1">CSD Supplier #</label>
                <input
                  type="text"
                  value={crewForm.csd_number}
                  onChange={(e) => setCrewForm((p) => ({ ...p, csd_number: e.target.value }))}
                  placeholder="MAAA0912345"
                  className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-bold text-[#334155] mb-1">CIDB Grade</label>
                <input
                  type="text"
                  value={crewForm.cidb_grade}
                  onChange={(e) => setCrewForm((p) => ({ ...p, cidb_grade: e.target.value }))}
                  className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono uppercase"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Specialty / Department</label>
              <select
                value={crewForm.department}
                onChange={(e) => setCrewForm((p) => ({ ...p, department: e.target.value }))}
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="SANRAL / Municipal Roads Subcontractor">SANRAL / Municipal Roads Subcontractor</option>
                <option value="Rand Water / Bulk Water Subcontractor">Rand Water / Bulk Water Subcontractor</option>
                <option value="Eskom / Municipal Lighting Subcontractor">Eskom / Municipal Lighting Subcontractor</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-[#334155] mb-1">Site Foreman Name *</label>
                <input
                  required
                  type="text"
                  value={crewForm.lead_name}
                  onChange={(e) => setCrewForm((p) => ({ ...p, lead_name: e.target.value }))}
                  placeholder="e.g. Bongani Zulu"
                  className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-[#334155] mb-1">Vehicle Registration</label>
                <input
                  type="text"
                  value={crewForm.vehicle_reg}
                  onChange={(e) => setCrewForm((p) => ({ ...p, vehicle_reg: e.target.value }))}
                  placeholder="GP 482 RT"
                  className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono uppercase"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!canManage}
              className="w-full py-2 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white font-bold rounded-[2px] cursor-pointer"
            >
              Onboard Contractor &amp; Issue 6-Digit Field PIN
            </button>

            {issuedPinInfo && (
              <div className="p-3 bg-[#EDF4FA] border-2 border-[#003A70] space-y-1">
                <div className="text-[10px] font-bold uppercase text-[#003A70] flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> Foreman Field PWA Credentials Issued
                </div>
                <div className="font-bold text-[#0F172A]">{issuedPinInfo.name} ({issuedPinInfo.csd})</div>
                <div className="font-mono text-base font-black text-[#003A70]">6-Digit PIN: {issuedPinInfo.pin}</div>
              </div>
            )}
          </form>

          <div className="lg:col-span-7 bg-white border border-[#DCE3EC] overflow-hidden">
            <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#DCE3EC] flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#003A70]">
                Registered Contractor Panel ({crews.length})
              </h2>
              <span className="font-mono text-[10px] text-[#525866]">Crew Ownership Lock Enforced</span>
            </div>
            <div className="divide-y divide-[#E2E8F0] text-xs">
              {crews.map((c) => (
                <div key={c.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#0F172A]">{c.name}</div>
                    <div className="font-mono text-[11px] text-[#525866]">
                      {c.csd_number} • CIDB {c.cidb_grade} • Foreman: {c.lead_name}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.demo_field_pin && (
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#EDF4FA] text-[#003A70] border border-[#C8DDF0]">
                        PIN: {c.demo_field_pin}
                      </span>
                    )}
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 ${
                        c.status === 'SUSPENDED' ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: WARDS & ANNUAL MAINTENANCE BUDGETS */}
      {section === 'WARDS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateWard} className="lg:col-span-4 bg-white border border-[#DCE3EC] p-4 space-y-3 text-xs">
            <h2 className="font-gov-serif text-sm font-black text-[#003A70] flex items-center gap-1.5 border-b border-[#E2E8F0] pb-2">
              <MapPin className="w-4 h-4 text-[#0066B3]" />
              Register New Municipal Ward
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-[#334155] mb-1">Ward # *</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={wardForm.ward_number}
                  onChange={(e) => setWardForm((p) => ({ ...p, ward_number: e.target.value }))}
                  placeholder="42"
                  className="w-full border border-[#CBD5E1] px-2 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-[#334155] mb-1">Ward / Suburb Name *</label>
                <input
                  required
                  type="text"
                  value={wardForm.name}
                  onChange={(e) => setWardForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Sharpeville North"
                  className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Ward Councillor Name *</label>
              <input
                required
                type="text"
                value={wardForm.councillor_name}
                onChange={(e) => setWardForm((p) => ({ ...p, councillor_name: e.target.value }))}
                placeholder="Cllr. P. Mokwena"
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Councillor WhatsApp</label>
              <input
                type="text"
                value={wardForm.councillor_whatsapp}
                onChange={(e) => setWardForm((p) => ({ ...p, councillor_whatsapp: e.target.value }))}
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">Annual Maintenance Budget (ZAR)</label>
              <input
                type="number"
                value={wardForm.annual_maintenance_budget_zar}
                onChange={(e) => setWardForm((p) => ({ ...p, annual_maintenance_budget_zar: e.target.value }))}
                className="w-full border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={!canManage}
              className="w-full py-2 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white font-bold rounded-[2px] cursor-pointer"
            >
              Register Ward &amp; Budget
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-[#DCE3EC] overflow-hidden">
            <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#DCE3EC] flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#003A70]">
                Ward Budgets &amp; Councillor WhatsApp Registry ({wards.length})
              </h2>
              <ShieldCheck className="w-4 h-4 text-[#0066B3]" />
            </div>
            <div className="divide-y divide-[#E2E8F0] text-xs">
              {wards.map((w) => (
                <div key={w.ward_number} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[#0F172A]">
                      Ward {w.ward_number} — {w.name}
                    </div>
                    <div className="text-[11px] text-[#525866]">
                      {w.councillor_name} • <span className="font-mono text-[#0066B3]">{w.councillor_whatsapp}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={editingBudget[w.ward_number] ?? w.annual_maintenance_budget_zar ?? 0}
                      onChange={(e) =>
                        setEditingBudget((p) => ({ ...p, [w.ward_number]: e.target.value }))
                      }
                      className="w-32 border border-[#CBD5E1] px-2 py-1 font-mono text-xs text-right"
                    />
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => handleSaveWardBudget(w.ward_number)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-40 text-white text-[11px] font-bold rounded-[2px] cursor-pointer"
                    >
                      <Save className="w-3 h-3" /> Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
