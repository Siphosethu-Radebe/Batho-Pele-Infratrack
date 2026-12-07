import fs from 'node:fs';
import path from 'node:path';
import { UPLOADS_DIR } from './db.js';
import { sha256Hex } from './verification.js';

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderScene(category, stage) {
  if (category === 'POTHOLE') {
    if (stage === 'BEFORE') {
      return `
        <rect x="0" y="0" width="800" height="520" fill="#475569"/>
        <rect x="0" y="0" width="800" height="95" fill="#94a3b8"/>
        <rect x="0" y="90" width="800" height="16" fill="#cbd5e1"/>
        <!-- Road surface texture lines -->
        <line x1="0" y1="260" x2="800" y2="260" stroke="#fbbf24" stroke-width="8" stroke-dasharray="48 34" opacity="0.85"/>
        <!-- Deep crater pothole -->
        <ellipse cx="420" cy="315" rx="165" ry="78" fill="#1e293b"/>
        <ellipse cx="426" cy="322" rx="142" ry="62" fill="#334155"/>
        <ellipse cx="430" cy="330" rx="108" ry="44" fill="#6b4f35"/>
        <ellipse cx="445" cy="338" rx="68" ry="26" fill="#1d4ed8" opacity="0.45"/>
        <!-- Cracks radiating -->
        <path d="M265 290 L215 265 M575 305 L635 280 M355 385 L310 430 M495 385 L540 425" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <!-- Safety cone -->
        <polygon points="150,245 128,335 172,335" fill="#f97316"/>
        <rect x="137" y="280" width="26" height="12" fill="#f8fafc"/>
        <rect x="118" y="335" width="64" height="10" rx="3" fill="#1e293b"/>
      `;
    }
    return `
      <rect x="0" y="0" width="800" height="520" fill="#475569"/>
      <rect x="0" y="0" width="800" height="95" fill="#94a3b8"/>
      <rect x="0" y="90" width="800" height="16" fill="#cbd5e1"/>
      <line x1="0" y1="260" x2="800" y2="260" stroke="#fbbf24" stroke-width="8" stroke-dasharray="48 34" opacity="0.85"/>
      <!-- Fresh compacted hot-mix asphalt patch -->
      <rect x="235" y="220" width="365" height="190" rx="10" fill="#18181b" stroke="#09090b" stroke-width="4"/>
      <rect x="247" y="232" width="341" height="166" rx="6" fill="#27272a"/>
      <line x1="255" y1="260" x2="585" y2="260" stroke="#facc15" stroke-width="8" stroke-dasharray="48 34"/>
      <!-- Compacted surface grain -->
      <circle cx="310" cy="310" r="3" fill="#52525b"/><circle cx="370" cy="340" r="2.5" fill="#52525b"/>
      <circle cx="460" cy="295" r="3" fill="#52525b"/><circle cx="520" cy="355" r="2.5" fill="#52525b"/>
      <!-- QA paint tick -->
      <path d="M530 355 L546 371 L574 338" fill="none" stroke="#10b981" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  }

  if (category === 'WATER_LEAK') {
    if (stage === 'BEFORE') {
      return `
        <rect x="0" y="0" width="800" height="520" fill="#64748b"/>
        <rect x="0" y="0" width="800" height="175" fill="#78716c"/>
        <rect x="0" y="175" width="800" height="22" fill="#cbd5e1"/>
        <!-- Flooded trench and burst pipe -->
        <ellipse cx="400" cy="335" rx="280" ry="95" fill="#0284c7" opacity="0.65"/>
        <ellipse cx="395" cy="320" rx="190" ry="62" fill="#38bdf8" opacity="0.7"/>
        <rect x="220" y="295" width="360" height="32" rx="6" fill="#334155"/>
        <!-- Water jet spray -->
        <path d="M398 295 Q365 210 315 165 M402 295 Q405 185 405 135 M406 295 Q445 215 495 170" stroke="#e0f2fe" stroke-width="9" fill="none" stroke-linecap="round"/>
        <circle cx="402" cy="295" r="16" fill="#bae6fd"/>
        <!-- Barrier tape -->
        <line x1="90" y1="215" x2="710" y2="215" stroke="#ef4444" stroke-width="10" stroke-dasharray="28 20"/>
      `;
    }
    return `
      <rect x="0" y="0" width="800" height="520" fill="#64748b"/>
      <rect x="0" y="0" width="800" height="175" fill="#78716c"/>
      <rect x="0" y="175" width="800" height="22" fill="#cbd5e1"/>
      <!-- Dry excavated trench with new brass/HDPE coupling -->
      <rect x="175" y="245" width="450" height="140" rx="12" fill="#57534e" stroke="#44403c" stroke-width="4"/>
      <rect x="195" y="296" width="410" height="34" rx="6" fill="#1e293b"/>
      <!-- Brand new stainless/blue Cascade repair clamp -->
      <rect x="335" y="286" width="130" height="54" rx="8" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="3"/>
      <circle cx="360" cy="300" r="5" fill="#e2e8f0"/><circle cx="440" cy="300" r="5" fill="#e2e8f0"/>
      <circle cx="360" cy="326" r="5" fill="#e2e8f0"/><circle cx="440" cy="326" r="5" fill="#e2e8f0"/>
      <!-- Pressure gauge reading OK -->
      <circle cx="655" cy="265" r="32" fill="#0f172a" stroke="#10b981" stroke-width="4"/>
      <text x="655" y="270" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="14" font-weight="bold">4.2 BAR</text>
    `;
  }

  // STREETLIGHT
  if (stage === 'BEFORE') {
    return `
      <rect x="0" y="0" width="800" height="520" fill="#0f172a"/>
      <rect x="0" y="380" width="800" height="140" fill="#1e293b"/>
      <!-- Streetlight pole dark / broken luminaire -->
      <rect x="392" y="110" width="18" height="310" fill="#475569"/>
      <path d="M402 120 Q412 86 485 92" fill="none" stroke="#64748b" stroke-width="12" stroke-linecap="round"/>
      <!-- Dark broken head -->
      <rect x="468" y="84" width="66" height="22" rx="6" fill="#334155" stroke="#ef4444" stroke-width="2" transform="rotate(14 500 95)"/>
      <!-- Hanging severed cable -->
      <path d="M408 260 Q435 285 422 320" fill="none" stroke="#ef4444" stroke-width="4"/>
      <text x="545" y="138" fill="#fca5a5" font-family="monospace" font-size="16" font-weight="bold">0 LUX — FAULTY / VANDALISED</text>
    `;
  }
  return `
    <rect x="0" y="0" width="800" height="520" fill="#0f172a"/>
    <rect x="0" y="380" width="800" height="140" fill="#1e293b"/>
    <!-- Bright LED illumination cone -->
    <polygon points="495,104 290,460 700,460" fill="#fef08a" opacity="0.22"/>
    <polygon points="495,104 360,460 630,460" fill="#fde047" opacity="0.25"/>
    <!-- Streetlight pole restored -->
    <rect x="392" y="110" width="18" height="310" fill="#64748b"/>
    <path d="M402 120 Q412 86 485 92" fill="none" stroke="#94a3b8" stroke-width="12" stroke-linecap="round"/>
    <!-- Lit LED luminaire -->
    <rect x="465" y="84" width="70" height="20" rx="6" fill="#e2e8f0"/>
    <rect x="472" y="100" width="56" height="8" rx="4" fill="#fef08a"/>
    <ellipse cx="495" cy="435" rx="150" ry="26" fill="#fde047" opacity="0.35"/>
    <text x="550" y="138" fill="#86efac" font-family="monospace" font-size="16" font-weight="bold">LED 150W ACTIVE — VERIFIED</text>
  `;
}

export function generateEvidenceSvg({
  filename,
  workOrderId,
  category,
  stage,
  lat,
  lng,
  capturedAt,
  crewName,
  suburb,
  spoofWarning = false,
}) {
  const badgeColor = stage === 'BEFORE' ? '#f59e0b' : spoofWarning ? '#ef4444' : '#10b981';
  const stageLabel = stage === 'BEFORE' ? 'BEFORE REPAIR' : 'AFTER REPAIR';
  const dateStr = new Date(capturedAt).toLocaleString('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
  ${renderScene(category, stage)}
  <!-- Top left verification tag -->
  <rect x="20" y="18" width="215" height="36" rx="6" fill="${badgeColor}"/>
  <text x="34" y="42" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="800">${stageLabel} • ${escapeXml(workOrderId)}</text>

  <!-- Camera reticle -->
  <path d="M375 240 H425 M400 215 V265" stroke="#ffffff" stroke-width="1.5" opacity="0.45"/>
  <circle cx="400" cy="240" r="42" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="8 6" opacity="0.4"/>

  <!-- Bottom HUD EXIF watermark -->
  <rect x="0" y="444" width="800" height="76" fill="#0f172a" opacity="0.88"/>
  <rect x="0" y="444" width="800" height="3" fill="${badgeColor}"/>
  <text x="20" y="471" fill="#f8fafc" font-family="monospace" font-size="15" font-weight="bold">GPS: ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}  |  ${escapeXml(suburb)}</text>
  <text x="20" y="497" fill="#cbd5e1" font-family="monospace" font-size="13">CAPTURED: ${escapeXml(dateStr)} SAST  |  CREW: ${escapeXml(crewName)}</text>
  <text x="780" y="486" text-anchor="end" fill="${badgeColor}" font-family="monospace" font-size="13" font-weight="bold">BATHO PELE FIELD CAM</text>
</svg>`;

  const filePath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(filePath, svg, 'utf8');
  return {
    url: `/uploads/${filename}`,
    hash: sha256Hex(svg),
  };
}

export function saveUploadedBase64Photo(workOrderId, stage, dataUrl) {
  const match = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,(.+)$/i.exec(dataUrl || '');
  if (!match) {
    throw new Error('Invalid photo payload. Expected a base64-encoded image data URL.');
  }
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt === 'svg+xml' ? 'svg' : rawExt;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error('Photo exceeds 8MB maximum municipal upload size.');
  }
  const hash = sha256Hex(buffer);
  const safeId = workOrderId.replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `${safeId}_${stage.toLowerCase()}_${Date.now()}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return {
    url: `/uploads/${filename}`,
    hash,
  };
}
