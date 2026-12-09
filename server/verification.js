import crypto from 'node:crypto';

// Strict Contractor Accountability Thresholds
export const GEOFENCE_RADIUS_METERS = 20;

export const MIN_REPAIR_MINUTES_BY_CATEGORY = {
  POTHOLE: 20,
  WATER_LEAK: 15,
  STREETLIGHT: 10,
};

export function getMinRepairMinutes(category) {
  return MIN_REPAIR_MINUTES_BY_CATEGORY[category] || 15;
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  if (
    lat1 === null || lat1 === undefined ||
    lng1 === null || lng1 === undefined ||
    lat2 === null || lat2 === undefined ||
    lng2 === null || lng2 === undefined
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function computeRepairDurationMinutes(beforeIso, afterIso) {
  if (!beforeIso || !afterIso) return null;
  const diffMs = new Date(afterIso).getTime() - new Date(beforeIso).getTime();
  return Math.round(diffMs / 60000);
}

export function evaluateWorkOrderFraud(db, wo) {
  const flags = [];
  let score = 100;
  const minMinutes = getMinRepairMinutes(wo.category);

  // 1. Strict 20m Before-Photo Geofence Check
  if (wo.before_photo_url) {
    if (wo.before_distance_m !== null && wo.before_distance_m > GEOFENCE_RADIUS_METERS) {
      flags.push({
        code: 'GPS_MISMATCH_BEFORE',
        severity: 'CRITICAL',
        title: 'Before-Photo Outside 20m Geofence',
        detail: `Captured ${wo.before_distance_m.toLocaleString()}m from fault pin (strict limit: ${GEOFENCE_RADIUS_METERS}m).`,
      });
      score -= 45;
    }
    if (wo.before_capture_source && wo.before_capture_source !== 'IN_APP_LIVE_CAMERA') {
      flags.push({
        code: 'GALLERY_UPLOAD_BEFORE',
        severity: 'CRITICAL',
        title: 'Gallery / Non-Live Camera Upload Blocked',
        detail: 'Before-photo did not originate from locked in-app camera capture.',
      });
      score -= 50;
    }
  } else {
    score -= 20;
  }

  // 2. Strict 20m After-Photo Geofence Check
  if (wo.after_photo_url) {
    if (wo.after_distance_m !== null && wo.after_distance_m > GEOFENCE_RADIUS_METERS) {
      flags.push({
        code: 'GPS_MISMATCH_AFTER',
        severity: 'CRITICAL',
        title: 'After-Photo Outside 20m Geofence',
        detail: `Captured ${wo.after_distance_m.toLocaleString()}m from fault pin (strict limit: ${GEOFENCE_RADIUS_METERS}m). Invoice blocked from certificate generation.`,
      });
      score -= 55;
    }
    if (wo.after_capture_source && wo.after_capture_source !== 'IN_APP_LIVE_CAMERA') {
      flags.push({
        code: 'GALLERY_UPLOAD_AFTER',
        severity: 'CRITICAL',
        title: 'Gallery / Non-Live Camera Upload Blocked',
        detail: 'After-photo bypassed live in-app camera lock.',
      });
      score -= 50;
    }
  } else {
    score -= 20;
  }

  // 3. Same photo submitted for Before & After
  if (wo.before_hash && wo.after_hash && wo.before_hash === wo.after_hash) {
    flags.push({
      code: 'IDENTICAL_BEFORE_AFTER',
      severity: 'CRITICAL',
      title: 'Identical Before & After Photo Hash',
      detail: 'Submitted before and after images share an identical SHA-256 fingerprint.',
    });
    score -= 60;
  }

  // 4. Recycled photo reuse across other contractor claims
  if (wo.after_hash) {
    const dupAfter = db
      .prepare('SELECT id, street_address, client_entity FROM work_orders WHERE id != ? AND (after_hash = ? OR before_hash = ?) LIMIT 1')
      .get(wo.id, wo.after_hash, wo.after_hash);
    if (dupAfter) {
      flags.push({
        code: 'DUPLICATE_PHOTO_HASH',
        severity: 'CRITICAL',
        title: 'Recycled Photo Detected Across Claims',
        detail: `After-photo SHA-256 matches previously billed job ${dupAfter.id} (${dupAfter.street_address} — ${dupAfter.client_entity}).`,
      });
      score -= 65;
    }
  }

  if (wo.before_hash) {
    const dupBefore = db
      .prepare('SELECT id, street_address FROM work_orders WHERE id != ? AND (before_hash = ? OR after_hash = ?) LIMIT 1')
      .get(wo.id, wo.before_hash, wo.before_hash);
    if (dupBefore) {
      flags.push({
        code: 'DUPLICATE_BEFORE_HASH',
        severity: 'HIGH',
        title: 'Duplicate Before-Photo Detected',
        detail: `Before-photo SHA-256 matches existing work order ${dupBefore.id} (${dupBefore.street_address}).`,
      });
      score -= 40;
    }
  }

  // 5. Strict Minimum Repair Time Window Check
  const durationMin = computeRepairDurationMinutes(wo.before_captured_at, wo.after_captured_at);
  if (durationMin !== null) {
    if (durationMin < 0) {
      flags.push({
        code: 'TIMESTAMP_REVERSAL',
        severity: 'CRITICAL',
        title: 'After-Photo Pre-Dates Before-Photo',
        detail: 'Capture timestamps are inverted, indicating device clock tampering.',
      });
      score -= 50;
    } else if (durationMin < minMinutes) {
      flags.push({
        code: 'IMPLAUSIBLE_DURATION',
        severity: 'CRITICAL',
        title: `Repair Faster Than ${minMinutes}-Min Minimum SLA Window`,
        detail: `Only ${durationMin} min elapsed between Before and After capture (minimum required for ${wo.category}: ${minMinutes} min).`,
      });
      score -= 45;
    }
  }

  // 6. Rate-Card Cost Inflation Check (>25% above schedule of rates)
  if (wo.claimed_cost_zar > 0 && wo.estimated_cost_zar > 0) {
    const ratio = wo.claimed_cost_zar / wo.estimated_cost_zar;
    if (ratio > 1.25) {
      const pct = Math.round((ratio - 1) * 100);
      flags.push({
        code: 'COST_VARIANCE_HIGH',
        severity: 'MEDIUM',
        title: 'Invoice Claim Exceeds Approved Schedule of Rates',
        detail: `Claimed R${wo.claimed_cost_zar.toLocaleString()} is ${pct}% above approved estimate (R${wo.estimated_cost_zar.toLocaleString()}).`,
      });
      score -= 20;
    }
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  const hasCritical = flags.some((f) => f.severity === 'CRITICAL');
  const hasHigh = flags.some((f) => f.severity === 'HIGH');

  return {
    flags,
    durationMin,
    minRepairMinutes: minMinutes,
    verificationScore: clampedScore,
    autoFlagFraud: hasCritical || (hasHigh && flags.length >= 2),
    riskLevel: hasCritical ? 'CRITICAL' : hasHigh ? 'HIGH' : flags.length > 0 ? 'MEDIUM' : 'CLEAR',
  };
}

/**
 * Re-computes the cryptographic SHA-256 seal of an MFMA Completion Certificate
 * so AGSA auditors, Finance officers, or residents can prove zero tampering.
 */
export function verifyCertificateIntegrity(cert) {
  if (!cert || !cert.cert_number) {
    return { valid: false, reason: 'Certificate record missing.' };
  }
  const expectedNet = sha256Hex(
    `${cert.cert_number}|${cert.work_order_id}|${cert.before_hash}|${cert.after_hash}|${cert.net_payable_zar}`
  );
  // Also accept legacy gross-amount seal for older seeded records
  const expectedGross = sha256Hex(
    `${cert.cert_number}|${cert.work_order_id}|${cert.before_hash}|${cert.after_hash}|${cert.verified_amount_zar}`
  );
  const sealMatches =
    cert.certificate_sha256 === expectedNet ||
    cert.certificate_sha256 === expectedGross;
  const taxCompliant = cert.csd_tax_status !== 'NON_COMPLIANT';

  return {
    valid: sealMatches && taxCompliant,
    seal_matches: sealMatches,
    tax_compliant: taxCompliant,
    recomputed_sha256: expectedNet,
    stored_sha256: cert.certificate_sha256,
    reason: !taxCompliant
      ? 'Contractor CSD Tax status is non-compliant.'
      : sealMatches
      ? 'Cryptographic SHA-256 seal verified against GPS & photo hashes.'
      : 'Certificate SHA-256 signature mismatch — possible tampering.',
  };
}

/**
 * Smart Geo-Routing Auto-Dispatcher: selects the optimal compliant contractor
 * by filtering out SUSPENDED & SARS Tax Non-Compliant vendors, preferring matching
 * department/specialty, closest GPS distance, and highest Proof-of-Work Trust Score.
 */
export function selectOptimalCrew(crews, wo) {
  const eligible = (crews || []).filter(
    (c) => c.status !== 'SUSPENDED' && c.csd_tax_status !== 'NON_COMPLIANT'
  );
  if (!eligible.length) return null;

  const deptKeyword =
    wo.category === 'POTHOLE'
      ? 'road'
      : wo.category === 'WATER_LEAK'
      ? 'water'
      : 'light';

  const scored = eligible.map((crew) => {
    const distM = haversineMeters(wo.lat, wo.lng, crew.current_lat, crew.current_lng) ?? 25000;
    const distKm = distM / 1000;
    const deptMatch =
      String(crew.department || '').toLowerCase().includes(deptKeyword) ||
      String(crew.specialty || '').toUpperCase() === String(wo.category || '').toUpperCase();
    const idleBonus = crew.status === 'IDLE' ? 18 : crew.status === 'EN_ROUTE' ? 6 : 0;
    const specialtyBonus = deptMatch ? 30 : 0;
    const trustBonus = Number(crew.trust_score || 50) * 0.5;
    const proximityScore = Math.max(0, 40 - distKm * 2.5);
    const totalScore = Number((specialtyBonus + idleBonus + trustBonus + proximityScore).toFixed(1));
    return {
      crew,
      distance_m: distM,
      distance_km: Number(distKm.toFixed(1)),
      dept_match: deptMatch,
      dispatch_score: totalScore,
    };
  });

  scored.sort((a, b) => b.dispatch_score - a.dispatch_score);
  return scored[0];
}
