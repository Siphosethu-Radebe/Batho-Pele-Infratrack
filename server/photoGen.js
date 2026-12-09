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

function seedOffset(seedStr = '') {
  let h = 2166136261;
  const s = String(seedStr || 'WO');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u = h >>> 0;
  return {
    dx: ((u % 9) - 4) * 18,
    dy: (((u >> 5) % 7) - 3) * 12,
    scale: 0.88 + ((u >> 10) % 5) * 0.06,
    variant: (u >> 14) % 3,
  };
}

function renderScene(category, stage, sceneSeed = '') {
  const { dx, dy, scale, variant } = seedOffset(sceneSeed);
  const roadShade = ['#475569', '#3f4d63', '#4b5563'][variant];
  const curbShade = ['#cbd5e1', '#d1d5db', '#e2e8f0'][variant];

  if (category === 'POTHOLE') {
    const cx = Math.round(420 + dx);
    const cy = Math.round(315 + dy);
    const rx = Math.round(160 * scale);
    const ry = Math.round(74 * scale);
    const coneX = Math.round(150 + dx * 0.6);

    if (stage === 'BEFORE') {
      return `
        <rect x="0" y="0" width="800" height="520" fill="${roadShade}"/>
        <rect x="0" y="0" width="800" height="95" fill="#94a3b8"/>
        <rect x="0" y="90" width="800" height="16" fill="${curbShade}"/>
        <!-- Road surface texture lines -->
        <line x1="0" y1="260" x2="800" y2="260" stroke="#fbbf24" stroke-width="8" stroke-dasharray="48 34" opacity="0.85"/>
        <!-- Deep crater pothole -->
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1e293b"/>
        <ellipse cx="${cx + 6}" cy="${cy + 7}" rx="${Math.round(rx * 0.85)}" ry="${Math.round(ry * 0.8)}" fill="#334155"/>
        <ellipse cx="${cx + 10}" cy="${cy + 14}" rx="${Math.round(rx * 0.65)}" ry="${Math.round(ry * 0.56)}" fill="#6b4f35"/>
        <ellipse cx="${cx + 22}" cy="${cy + 20}" rx="${Math.round(rx * 0.42)}" ry="${Math.round(ry * 0.34)}" fill="#1d4ed8" opacity="0.45"/>
        <!-- Cracks radiating -->
        <path d="M${cx - rx} ${cy - 20} L${cx - rx - 48} ${cy - 45} M${cx + rx} ${cy - 10} L${cx + rx + 58} ${cy - 32} M${cx - 65} ${cy + ry} L${cx - 110} ${cy + ry + 42} M${cx + 75} ${cy + ry} L${cx + 120} ${cy + ry + 38}" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <!-- Safety cone -->
        <polygon points="${coneX},245 ${coneX - 22},335 ${coneX + 22},335" fill="#f97316"/>
        <rect x="${coneX - 13}" y="280" width="26" height="12" fill="#f8fafc"/>
        <rect x="${coneX - 32}" y="335" width="64" height="10" rx="3" fill="#1e293b"/>
      `;
    }
    const patchX = Math.round(235 + dx);
    const patchY = Math.round(220 + dy);
    const patchW = Math.round(355 * scale);
    return `
      <rect x="0" y="0" width="800" height="520" fill="${roadShade}"/>
      <rect x="0" y="0" width="800" height="95" fill="#94a3b8"/>
      <rect x="0" y="90" width="800" height="16" fill="${curbShade}"/>
      <line x1="0" y1="260" x2="800" y2="260" stroke="#fbbf24" stroke-width="8" stroke-dasharray="48 34" opacity="0.85"/>
      <!-- Fresh compacted hot-mix asphalt patch -->
      <rect x="${patchX}" y="${patchY}" width="${patchW}" height="190" rx="10" fill="#18181b" stroke="#09090b" stroke-width="4"/>
      <rect x="${patchX + 12}" y="${patchY + 12}" width="${patchW - 24}" height="166" rx="6" fill="#27272a"/>
      <line x1="${patchX + 20}" y1="260" x2="${patchX + patchW - 20}" y2="260" stroke="#facc15" stroke-width="8" stroke-dasharray="48 34"/>
      <!-- Compacted surface grain -->
      <circle cx="${patchX + 75}" cy="${patchY + 90}" r="3" fill="#52525b"/><circle cx="${patchX + 135}" cy="${patchY + 120}" r="2.5" fill="#52525b"/>
      <circle cx="${patchX + 225}" cy="${patchY + 75}" r="3" fill="#52525b"/><circle cx="${patchX + 285}" cy="${patchY + 135}" r="2.5" fill="#52525b"/>
      <!-- QA paint tick -->
      <path d="M${patchX + patchW - 70} ${patchY + 135} L${patchX + patchW - 54} ${patchY + 151} L${patchX + patchW - 26} ${patchY + 118}" fill="none" stroke="#10b981" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  }

  if (category === 'WATER_LEAK') {
    const cx = Math.round(400 + dx);
    const cy = Math.round(335 + dy);
    if (stage === 'BEFORE') {
      return `
        <rect x="0" y="0" width="800" height="520" fill="#64748b"/>
        <rect x="0" y="0" width="800" height="175" fill="#78716c"/>
        <rect x="0" y="175" width="800" height="22" fill="${curbShade}"/>
        <!-- Flooded trench and burst pipe -->
        <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(270 * scale)}" ry="95" fill="#0284c7" opacity="0.65"/>
        <ellipse cx="${cx - 5}" cy="${cy - 15}" rx="${Math.round(185 * scale)}" ry="62" fill="#38bdf8" opacity="0.7"/>
        <rect x="${cx - 180}" y="${cy - 40}" width="360" height="32" rx="6" fill="#334155"/>
        <!-- Water jet spray -->
        <path d="M${cx - 2} ${cy - 40} Q${cx - 35} ${cy - 125} ${cx - 85} ${cy - 170} M${cx + 2} ${cy - 40} Q${cx + 5} ${cy - 150} ${cx + 5} ${cy - 200} M${cx + 6} ${cy - 40} Q${cx + 45} ${cy - 120} ${cx + 95} ${cy - 165}" stroke="#e0f2fe" stroke-width="9" fill="none" stroke-linecap="round"/>
        <circle cx="${cx + 2}" cy="${cy - 40}" r="16" fill="#bae6fd"/>
        <!-- Barrier tape -->
        <line x1="90" y1="${215 + Math.round(dy * 0.4)}" x2="710" y2="${215 + Math.round(dy * 0.4)}" stroke="#ef4444" stroke-width="10" stroke-dasharray="28 20"/>
      `;
    }
    return `
      <rect x="0" y="0" width="800" height="520" fill="#64748b"/>
      <rect x="0" y="0" width="800" height="175" fill="#78716c"/>
      <rect x="0" y="175" width="800" height="22" fill="${curbShade}"/>
      <!-- Dry excavated trench with new brass/HDPE coupling -->
      <rect x="${cx - 225}" y="${cy - 90}" width="450" height="140" rx="12" fill="#57534e" stroke="#44403c" stroke-width="4"/>
      <rect x="${cx - 205}" y="${cy - 39}" width="410" height="34" rx="6" fill="#1e293b"/>
      <!-- Brand new stainless/blue Cascade repair clamp -->
      <rect x="${cx - 65}" y="${cy - 49}" width="130" height="54" rx="8" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="3"/>
      <circle cx="${cx - 40}" cy="${cy - 35}" r="5" fill="#e2e8f0"/><circle cx="${cx + 40}" cy="${cy - 35}" r="5" fill="#e2e8f0"/>
      <circle cx="${cx - 40}" cy="${cy - 9}" r="5" fill="#e2e8f0"/><circle cx="${cx + 40}" cy="${cy - 9}" r="5" fill="#e2e8f0"/>
      <!-- Pressure gauge reading OK -->
      <circle cx="${Math.min(720, cx + 255)}" cy="${cy - 70}" r="32" fill="#0f172a" stroke="#10b981" stroke-width="4"/>
      <text x="${Math.min(720, cx + 255)}" y="${cy - 65}" text-anchor="middle" fill="#10b981" font-family="monospace" font-size="14" font-weight="bold">4.2 BAR</text>
    `;
  }

  // STREETLIGHT
  const poleX = Math.round(392 + dx);
  if (stage === 'BEFORE') {
    return `
      <rect x="0" y="0" width="800" height="520" fill="#0f172a"/>
      <rect x="0" y="380" width="800" height="140" fill="#1e293b"/>
      <!-- Streetlight pole dark / broken luminaire -->
      <rect x="${poleX}" y="110" width="18" height="310" fill="#475569"/>
      <path d="M${poleX + 10} 120 Q${poleX + 20} 86 ${poleX + 93} 92" fill="none" stroke="#64748b" stroke-width="12" stroke-linecap="round"/>
      <!-- Dark broken head -->
      <rect x="${poleX + 76}" y="84" width="66" height="22" rx="6" fill="#334155" stroke="#ef4444" stroke-width="2" transform="rotate(14 ${poleX + 108} 95)"/>
      <!-- Hanging severed cable -->
      <path d="M${poleX + 16} 260 Q${poleX + 43} 285 ${poleX + 30} 320" fill="none" stroke="#ef4444" stroke-width="4"/>
      <text x="545" y="138" fill="#fca5a5" font-family="monospace" font-size="16" font-weight="bold">0 LUX — FAULTY / VANDALISED</text>
    `;
  }
  return `
    <rect x="0" y="0" width="800" height="520" fill="#0f172a"/>
    <rect x="0" y="380" width="800" height="140" fill="#1e293b"/>
    <!-- Bright LED illumination cone -->
    <polygon points="${poleX + 103},104 ${poleX - 102},460 ${poleX + 308},460" fill="#fef08a" opacity="0.22"/>
    <polygon points="${poleX + 103},104 ${poleX - 32},460 ${poleX + 238},460" fill="#fde047" opacity="0.25"/>
    <!-- Streetlight pole restored -->
    <rect x="${poleX}" y="110" width="18" height="310" fill="#64748b"/>
    <path d="M${poleX + 10} 120 Q${poleX + 20} 86 ${poleX + 93} 92" fill="none" stroke="#94a3b8" stroke-width="12" stroke-linecap="round"/>
    <!-- Lit LED luminaire -->
    <rect x="${poleX + 73}" y="84" width="70" height="20" rx="6" fill="#e2e8f0"/>
    <rect x="${poleX + 80}" y="100" width="56" height="8" rx="4" fill="#fef08a"/>
    <ellipse cx="${poleX + 103}" cy="435" rx="150" ry="26" fill="#fde047" opacity="0.35"/>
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
  sceneStageOverride = null,
  sceneSeedOverride = null,
}) {
  const badgeColor = stage === 'BEFORE' ? '#f59e0b' : spoofWarning ? '#ef4444' : '#10b981';
  const stageLabel = stage === 'BEFORE' ? 'BEFORE REPAIR' : 'AFTER REPAIR';
  const dateStr = new Date(capturedAt).toLocaleString('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const visualStage = sceneStageOverride || stage;
  const visualSeed = sceneSeedOverride || workOrderId;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
  ${renderScene(category, visualStage, visualSeed)}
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

/**
 * Validates actual binary file magic bytes to block spoofed MIME types
 * and SVG Stored-XSS payloads on user/contractor uploads.
 */
export function validateImageMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (ext === 'png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function saveUploadedBase64Photo(workOrderId, stage, dataUrl) {
  // Strictly allow raster PNG/JPEG/WebP only — reject svg+xml to prevent Stored XSS
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl || '');
  if (!match) {
    throw new Error('Invalid photo payload. Only PNG, JPEG, or WebP live camera captures are permitted (SVG uploads blocked for XSS protection).');
  }
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error('Photo exceeds 8MB maximum municipal upload size.');
  }
  if (!validateImageMagicBytes(buffer, ext)) {
    throw new Error('Security Rejection: Uploaded image file bytes do not match declared PNG/JPEG/WebP magic signature.');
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
