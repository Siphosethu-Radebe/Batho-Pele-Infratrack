export const API_BASE = '/api';

let authToken = localStorage.getItem('batho_pele_jwt') || '';
let crewToken = localStorage.getItem('batho_pele_crew_jwt') || '';
let demoRoleHeader = localStorage.getItem('batho_pele_role') || 'PMU_ENGINEER';

export function setAuthSession({ token, role }) {
  if (token !== undefined) {
    authToken = token || '';
    if (authToken) localStorage.setItem('batho_pele_jwt', authToken);
    else localStorage.removeItem('batho_pele_jwt');
  }
  if (role) {
    demoRoleHeader = role;
    localStorage.setItem('batho_pele_role', role);
  }
}

export function setCrewSession({ token }) {
  crewToken = token || '';
  if (crewToken) localStorage.setItem('batho_pele_crew_jwt', crewToken);
  else localStorage.removeItem('batho_pele_crew_jwt');
}

async function request(path, options = {}) {
  const { useCrewAuth = false, ...fetchOptions } = options;
  const authHeaders = {};
  const activeToken = useCrewAuth && crewToken ? crewToken : authToken;
  if (activeToken) authHeaders.Authorization = `Bearer ${activeToken}`;
  if (!useCrewAuth && demoRoleHeader) authHeaders['X-Demo-Role'] = demoRoleHeader;

  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authHeaders, ...(fetchOptions.headers || {}) },
    ...fetchOptions,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

async function downloadCsv(path, filename = 'export.csv') {
  const authHeaders = {};
  if (authToken) authHeaders.Authorization = `Bearer ${authToken}`;
  if (demoRoleHeader) authHeaders['X-Demo-Role'] = demoRoleHeader;

  const res = await fetch(`${API_BASE}${path}`, { headers: authHeaders });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  getSummary: () => request('/dashboard/summary'),
  getWorkOrders: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/work-orders${suffix}`);
  },
  getWorkOrder: (id) => request(`/work-orders/${id}`),
  createWorkOrder: (payload) =>
    request('/work-orders', { method: 'POST', body: JSON.stringify(payload) }),
  dispatchCrew: (id, crewId) =>
    request(`/work-orders/${id}/dispatch`, {
      method: 'PATCH',
      body: JSON.stringify({ crew_id: crewId }),
    }),
  autoDispatchCrew: (id) =>
    request(`/work-orders/${id}/auto-dispatch`, { method: 'POST' }),
  getForensicDossier: (id) => request(`/work-orders/${id}/forensic-dossier`),
  getVisualAudit: (id) => request(`/work-orders/${id}/visual-audit`),
  runVisualAudit: (id) => request(`/work-orders/${id}/visual-audit/run`, { method: 'POST' }),
  verifyPublicCertificate: (certNumber) =>
    request(`/public/verify-certificate/${encodeURIComponent(String(certNumber || '').trim())}`),
  updateRetentionStatus: (certNumber, payload) =>
    request(`/certificates/${encodeURIComponent(certNumber)}/retention`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCrewStatus: (crewId, payload) =>
    request(`/crews/${encodeURIComponent(crewId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  submitEvidence: (id, payload) =>
    request(`/work-orders/${id}/evidence`, {
      method: 'POST',
      body: JSON.stringify(payload),
      useCrewAuth: true,
    }),
  downloadCsv,
  verifyWorkOrder: (id, payload) =>
    request(`/work-orders/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitContractorAppeal: (id, payload) =>
    request(`/work-orders/${id}/appeal`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getUsers: () => request('/admin/users'),
  createUser: (payload) =>
    request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id, payload) =>
    request(`/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  createCrew: (payload) =>
    request('/crews', { method: 'POST', body: JSON.stringify(payload) }),
  createWard: (payload) =>
    request('/wards', { method: 'POST', body: JSON.stringify(payload) }),
  updateWard: (wardNumber, payload) =>
    request(`/wards/${encodeURIComponent(wardNumber)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getCertificates: () => request('/certificates'),
  getWhatsAppNotifications: () => request('/whatsapp/notifications'),
  sendWhatsAppProof: (id, payload = {}) =>
    request(`/work-orders/${id}/whatsapp-send`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPublicFeed: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/public/feed${suffix}`);
  },
  reportResidentFault: (payload) =>
    request('/public/report', { method: 'POST', body: JSON.stringify(payload) }),
  trackResidentCase: (refNumber) =>
    request(`/public/track/${encodeURIComponent(String(refNumber || '').trim())}`),
  submitResidentVerdict: (id, payload) =>
    request(`/public/work-orders/${id}/verify-resident`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCrews: () => request('/crews'),
  getAuditLogs: (limit = 60) => request(`/audit-logs?limit=${limit}`),
  verifyAuditChain: () => request('/audit-logs/verify-chain'),
  validateErpBatch: (payload = {}) =>
    request('/erp/validate-batch', { method: 'POST', body: JSON.stringify(payload) }),
  escalateSlaBreaches: () =>
    request('/sla/escalate-breaches', { method: 'POST' }),
  getNationalRollup: () => request('/national/rollup'),
  getCrewPenaltyReferral: (crewId) =>
    request(`/crews/${encodeURIComponent(crewId)}/penalty-referral`),
  fileCrewBlacklistReferral: (crewId) =>
    request(`/crews/${encodeURIComponent(crewId)}/blacklist-refer`, { method: 'POST' }),
  getRuntimeConfig: () => request('/config/runtime'),
  getSecurityPosture: () => request('/security/posture'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  crewLogin: (crew_id, pin) =>
    request('/auth/crew-login', { method: 'POST', body: JSON.stringify({ crew_id, pin }) }),
  anonymizePopiaPii: (phone_query) =>
    request('/admin/popia/anonymize', { method: 'POST', body: JSON.stringify({ phone_query }) }),
  getBackups: () => request('/admin/backups'),
  createEncryptedBackup: () => request('/admin/backup', { method: 'POST' }),
  verifyEncryptedBackup: (filename) =>
    request('/admin/backups/verify', { method: 'POST', body: JSON.stringify({ filename }) }),
  wipeClean: () => request('/admin/wipe-clean', { method: 'POST' }),
  resetDemo: () => request('/admin/reset-demo', { method: 'POST' }),
  login: (email, password, mfa_code = '') =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, mfa_code }) }),
  getAuthMe: () => request('/auth/me'),
  getIntegrationsStatus: () => request('/integrations/status'),
  verifyCsdSupplier: (csdNumber) =>
    request('/integrations/csd/verify', {
      method: 'POST',
      body: JSON.stringify({ csd_number: csdNumber }),
    }),
  simulateInboundWhatsApp: (payload) =>
    request('/webhooks/whatsapp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export function formatZar(amount) {
  const num = Number(amount || 0);
  return `R ${num.toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-ZA', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeAgo(iso) {
  if (!iso) return '—';
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function haversineMetersClient(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v === null || v === undefined || Number.isNaN(Number(v)))) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export const CLIENT_ENTITIES = [
  'Emfuleni Local Municipality',
  'SANRAL Regional Corridor',
  'Rand Water Subcontractor Ops',
  'Eskom Distribution Subcontractors',
];

// Official SA Municipal / SANRAL Schedule-of-Rates (Bill of Quantities)
export const BOQ_RATE_CARD = {
  POTHOLE: [
    { code: 'COLTO-4201', name: 'Hot-Mix Asphalt (per ton)', unit: 'ton', rate_zar: 4200 },
    { code: 'COLTO-4105', name: 'Bitumen Emulsion Tack Coat (20L)', unit: 'drum', rate_zar: 1150 },
    { code: 'COLTO-3402', name: 'Base Layer G2 Recompaction (m²)', unit: 'm²', rate_zar: 680 },
    { code: 'SANRAL-1501', name: 'Traffic Accommodation & Flagmen', unit: 'shift', rate_zar: 2900 },
  ],
  WATER_LEAK: [
    { code: 'SANS-1200L-1', name: '200mm Cascade Stainless Repair Clamp', unit: 'unit', rate_zar: 6400 },
    { code: 'SANS-1200L-2', name: 'uPVC Class 12 Pipe Section (6m)', unit: 'len', rate_zar: 3850 },
    { code: 'SANS-1200DB', name: 'Trench Excavation, Dewatering & Backfill', unit: 'm³', rate_zar: 1950 },
    { code: 'RW-PT-400', name: '4.2 Bar Hydrostatic Pressure & Chlorination Test', unit: 'test', rate_zar: 2600 },
  ],
  STREETLIGHT: [
    { code: 'SANS-10114-1', name: '150W IP66 LED Cobra-Head Luminaire', unit: 'unit', rate_zar: 4800 },
    { code: 'ESK-CBL-16', name: '16mm² ABC Aerial Bundled Cable (10m)', unit: 'span', rate_zar: 1650 },
    { code: 'ESK-PHOT-01', name: 'Day/Night Photocell & Contactor Kit', unit: 'kit', rate_zar: 1450 },
    { code: 'ESK-CHERRY-1', name: 'Insulated Cherry-Picker Rig & Rigging', unit: 'shift', rate_zar: 3800 },
  ],
};

export const CATEGORY_META = {
  POTHOLE: {
    label: 'Pothole / Road',
    short: 'Pothole',
    color: '#d97706',
    bgClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  WATER_LEAK: {
    label: 'Water Leak / Bulk Main',
    short: 'Water Leak',
    color: '#0284c7',
    bgClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  STREETLIGHT: {
    label: 'Streetlight / High-Mast',
    short: 'Streetlight',
    color: '#4f46e5',
    bgClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
};

export const STATUS_META = {
  REPORTED: {
    label: 'Unassigned',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  DISPATCHED: {
    label: 'Dispatched',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  IN_PROGRESS: {
    label: 'On-Site (Clock Active)',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  PENDING_VERIFICATION: {
    label: 'Awaiting PMU QA',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  PMU_TECH_APPROVED: {
    label: 'Stage 1 PMU Passed (Awaiting CFO)',
    badgeClass: 'bg-[#EDF4FA] text-[#003A70] border-[#0066B3] font-semibold',
  },
  VERIFIED: {
    label: 'Certified & Verified',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  FLAGGED_FRAUD: {
    label: 'Ghost-Billing Blocked',
    badgeClass: 'bg-red-50 text-red-700 border-red-300 font-semibold',
  },
  REJECTED: {
    label: 'Rejected / Rework',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-300',
  },
};

export const INVOICE_META = {
  UNBILLED: { label: 'Not Yet Billed', className: 'text-slate-500 bg-slate-100' },
  HELD_PENDING_PROOF: { label: 'Held — No Certificate Yet', className: 'text-amber-800 bg-amber-100' },
  BLOCKED_AUDIT: { label: 'PAYOUT BLOCKED (Audit)', className: 'text-red-800 bg-red-100 font-bold' },
  APPROVED_FOR_PAYMENT: { label: 'Certified for Payout', className: 'text-emerald-800 bg-emerald-100 font-semibold' },
};

// Multilingual Zero-Training Field UI Strings (English, isiZulu, Sesotho, Afrikaans, Pure Icon Mode)
export const FIELD_LANGUAGES = {
  EN: {
    label: 'English',
    stepBefore: '1. Before Fix',
    stepAfter: '2. After Fix',
    lockGps: 'Lock 20m Site GPS',
    openCamera: 'Open Live Camera',
    snapPhoto: 'Capture Live Photo',
    simCamera: 'Take Live Sensor Photo',
    galleryBlocked: 'Gallery uploads blocked — Live in-app camera only',
    submitBefore: 'Submit BEFORE Proof',
    submitAfter: 'Mark FIXED & Submit Proof',
    offlineQueueBtn: 'Save Offline (No Signal)',
    syncNow: 'Sync Offline Queue',
    materialsLabel: 'Materials Used',
    claimLabel: 'Invoice Claim (ZAR)',
  },
  ZU: {
    label: 'isiZulu',
    stepBefore: '1. Ngaphambi',
    stepAfter: '2. Ngemuva',
    lockGps: 'Khiya Indawo (20m GPS)',
    openCamera: 'Vula Ikhamera',
    snapPhoto: 'Thatha Isithombe Manje',
    simCamera: 'Thatha Isithombe (Live)',
    galleryBlocked: 'Izithombe ze-Gallery azivunyelwe — Ikhamera kuphela',
    submitBefore: 'Thumela Ubufakazi BANGAPHAMBI',
    submitAfter: 'Kuqediwe — Thumela Ubufakazi',
    offlineQueueBtn: 'Gcina Okungaxhunyiwe (Offline)',
    syncNow: 'Thumela Okugciniwe',
    materialsLabel: 'Izinto Ezisetshenzisiwe',
    claimLabel: 'Inani Elikhokhwayo (ZAR)',
  },
  ST: {
    label: 'Sesotho',
    stepBefore: '1. Pele ho Tokiso',
    stepAfter: '2. Kamora Tokiso',
    lockGps: 'Notlela Sebaka (20m GPS)',
    openCamera: 'Bula Khamera',
    snapPhoto: 'Nka Senepe Hona Joale',
    simCamera: 'Nka Senepe (Live)',
    galleryBlocked: 'Litšoantšo tsa Gallery li thibetsoe — Khamera feela',
    submitBefore: 'Romela Bopaki BA PELE',
    submitAfter: 'E Lokisitsoe — Romela Bopaki',
    offlineQueueBtn: 'Boloka Kantle ho Marang-rang',
    syncNow: 'Romela tse Bolokiloeng',
    materialsLabel: 'Lisebelisoa tse Sebelisitsoeng',
    claimLabel: 'Tefo e Koptjoang (ZAR)',
  },
  AF: {
    label: 'Afrikaans',
    stepBefore: '1. Voor Herstel',
    stepAfter: '2. Na Herstel',
    lockGps: 'Sluit 20m GPS-Ligging',
    openCamera: 'Maak Kamera Oop',
    snapPhoto: 'Neem Regstreekse Foto',
    simCamera: 'Neem Regstreekse Sensorfoto',
    galleryBlocked: 'Galery-oplaaie geblokkeer — Slegs regstreekse kamera',
    submitBefore: 'Dien VOOR-Bewys In',
    submitAfter: 'Merk HERSTEL & Dien In',
    offlineQueueBtn: 'Stoor Aflyn (Geen Sein)',
    syncNow: 'Sinkroniseer Aflyn-Tou',
    materialsLabel: 'Materiaal Gebruik',
    claimLabel: 'Faktuur-Eis (ZAR)',
  },
  ICONS: {
    label: 'Icons Only',
    stepBefore: '1️⃣ 🔴',
    stepAfter: '2️⃣ 🟢',
    lockGps: '📍 ≤ 20m',
    openCamera: '📷 LIVE',
    snapPhoto: '📸 OK',
    simCamera: '📸 LIVE',
    galleryBlocked: '🚫 🖼️  •  ✅ 📷',
    submitBefore: '⬆️ 1️⃣',
    submitAfter: '✅ ⬆️ 2️⃣',
    offlineQueueBtn: '💾 📵',
    syncNow: '☁️ ⬆️',
    materialsLabel: '🧱 🛠️',
    claimLabel: '💰 R',
  },
};
