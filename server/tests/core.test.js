import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  GEOFENCE_RADIUS_METERS,
  haversineMeters,
  evaluateWorkOrderFraud,
  getMinRepairMinutes,
  verifyCertificateIntegrity,
  selectOptimalCrew,
} from '../verification.js';
import {
  authenticateUser,
  verifySessionToken,
  revokeSessionToken,
  hashPasswordScrypt,
  verifyPasswordScrypt,
  authenticateCrewForeman,
  getExpectedCrewPin,
} from '../auth.js';
import { parseInboundResidentWhatsApp } from '../integrations/whatsappCloud.js';
import { verifyCsdSupplier } from '../integrations/csdClient.js';
import { verifyAuditChain } from '../db.js';
import {
  computePerceptualHash,
  hammingDistance64,
  detectMetadataTampering,
  analyzeWorkOrderVisuals,
} from '../visionAudit.js';
import {
  createRateLimiter,
  escapeCsvSafe,
  verifyHmacSha256Signature,
} from '../security.js';
import { validateImageMagicBytes, saveUploadedBase64Photo } from '../photoGen.js';
import { createEncryptedDbBackup, verifyEncryptedBackup } from '../backup.js';
import { inspectRepairWithGeminiVision } from '../integrations/geminiVision.js';
import { handleCarrierUssdSession } from '../integrations/ussdSmsGateway.js';

function createTempDb() {
  const mem = new DatabaseSync(':memory:');
  mem.exec(`
    CREATE TABLE work_orders (
      id TEXT PRIMARY KEY,
      street_address TEXT,
      client_entity TEXT,
      before_hash TEXT,
      after_hash TEXT
    );
  `);
  return mem;
}

test('Haversine distance accurately enforces 20m geofence threshold', () => {
  assert.equal(GEOFENCE_RADIUS_METERS, 20);
  const onSite = haversineMeters(-26.6731, 27.9261, -26.67315, 27.92616);
  const offSite = haversineMeters(-26.6731, 27.9261, -26.6736, 27.9261);
  assert.ok(onSite <= 20, `Expected <=20m, got ${onSite}m`);
  assert.ok(offSite > 20, `Expected >20m, got ${offSite}m`);
});

test('Proof-of-Work engine flags GPS spoof, recycled photo hash, rush duration, and gallery upload', () => {
  const mem = createTempDb();
  mem
    .prepare('INSERT INTO work_orders (id, street_address, client_entity, before_hash, after_hash) VALUES (?, ?, ?, ?, ?)')
    .run('WO-2026-1003', 'Voortrekker St', 'Eskom Subcontractors', 'hash_b_old', 'hash_recycled_999');

  const now = Date.now();
  const res = evaluateWorkOrderFraud(mem, {
    id: 'WO-2026-9999',
    category: 'POTHOLE',
    before_photo_url: '/uploads/b.jpg',
    before_distance_m: 12,
    before_hash: 'hash_new_before',
    before_capture_source: 'IN_APP_LIVE_CAMERA',
    before_captured_at: new Date(now - 3 * 60000).toISOString(),
    after_photo_url: '/uploads/a.jpg',
    after_distance_m: 140,
    after_hash: 'hash_recycled_999',
    after_capture_source: 'GALLERY_UPLOAD',
    after_captured_at: new Date(now).toISOString(),
    estimated_cost_zar: 20000,
    claimed_cost_zar: 32000,
  });

  assert.equal(res.autoFlagFraud, true);
  const codes = res.flags.map((f) => f.code);
  assert.ok(codes.includes('GPS_MISMATCH_AFTER'));
  assert.ok(codes.includes('GALLERY_UPLOAD_AFTER'));
  assert.ok(codes.includes('DUPLICATE_PHOTO_HASH'));
  assert.ok(codes.includes('IMPLAUSIBLE_DURATION'));
  assert.ok(codes.includes('COST_VARIANCE_HIGH'));
});

test('Clean on-site repair within 20m and above minimum repair window passes with 100/100', () => {
  const mem = createTempDb();
  const now = Date.now();
  const res = evaluateWorkOrderFraud(mem, {
    id: 'WO-2026-2001',
    category: 'WATER_LEAK',
    before_photo_url: '/uploads/b.jpg',
    before_distance_m: 8,
    before_hash: 'unique_b',
    before_capture_source: 'IN_APP_LIVE_CAMERA',
    before_captured_at: new Date(now - (getMinRepairMinutes('WATER_LEAK') + 25) * 60000).toISOString(),
    after_photo_url: '/uploads/a.jpg',
    after_distance_m: 11,
    after_hash: 'unique_a',
    after_capture_source: 'IN_APP_LIVE_CAMERA',
    after_captured_at: new Date(now).toISOString(),
    estimated_cost_zar: 22000,
    claimed_cost_zar: 21500,
  });

  assert.equal(res.autoFlagFraud, false);
  assert.equal(res.flags.length, 0);
  assert.equal(res.verificationScore, 100);
});

test('HS256 JWT RBAC enforces MFMA Section 65 Segregation of Duties', () => {
  const cfo = authenticateUser('cfo@sedibeng.gov.za', 'Password123!');
  const dispatcher = authenticateUser('dispatch@sedibeng.gov.za', 'Password123!');
  assert.ok(cfo && dispatcher);

  const decodedCfo = verifySessionToken(cfo.token);
  const decodedDispatcher = verifySessionToken(dispatcher.token);
  assert.equal(decodedCfo.canApprovePayment, true);
  assert.equal(decodedCfo.canDispatch, false);
  assert.equal(decodedDispatcher.canDispatch, true);
  assert.equal(decodedDispatcher.canApprovePayment, false);

  // Tampered token must fail signature check
  assert.equal(verifySessionToken(`${cfo.token}tampered`), null);
});

test('Inbound WhatsApp Bot parser classifies fault reports and Crowd-QA verdicts', () => {
  const leak = parseInboundResidentWhatsApp('WATER Ward 18 Bapedi St burst pipe');
  assert.equal(leak.intent, 'REPORT_FAULT');
  assert.equal(leak.category, 'WATER_LEAK');
  assert.equal(leak.wardNumber, 18);

  const confirm = parseInboundResidentWhatsApp('CONFIRM WO-2026-1006 fixed smoothly');
  assert.equal(confirm.intent, 'CROWD_QA_CONFIRM');
  assert.equal(confirm.workOrderId, 'WO-2026-1006');

  const dispute = parseInboundResidentWhatsApp('DISPUTE WO-2026-1007 pipe still leaking');
  assert.equal(dispute.intent, 'CROWD_QA_DISPUTE');
  assert.equal(dispute.workOrderId, 'WO-2026-1007');
});

test('National Treasury CSD adapter distinguishes tax-compliant vs restricted defaulters', async () => {
  const good = await verifyCsdSupplier('MAAA0814209');
  const bad = await verifyCsdSupplier('MAAA0641290');
  assert.equal(good.taxComplianceStatus, 'COMPLIANT');
  assert.equal(good.restrictedSupplier, false);
  assert.equal(bad.taxComplianceStatus, 'NON_COMPLIANT');
  assert.equal(bad.restrictedSupplier, true);
});

test('Cryptographic MFMA Certificate Verifier detects authentic vs tampered or tax-noncompliant seals', () => {
  const baseCert = {
    cert_number: 'CERT-MFMA-2026-0999',
    work_order_id: 'WO-2026-1001',
    before_hash: 'sha_before_abc',
    after_hash: 'sha_after_xyz',
    verified_amount_zar: 20000,
    net_payable_zar: 18000,
    csd_tax_status: 'COMPLIANT',
  };
  const expectedSeal = crypto
    .createHash('sha256')
    .update(`${baseCert.cert_number}|${baseCert.work_order_id}|${baseCert.before_hash}|${baseCert.after_hash}|${baseCert.net_payable_zar}`)
    .digest('hex');

  const valid = verifyCertificateIntegrity({ ...baseCert, certificate_sha256: expectedSeal });
  assert.equal(valid.valid, true);
  assert.equal(valid.seal_matches, true);
  assert.equal(valid.tax_compliant, true);

  // Tampering with payout amount breaks the SHA-256 seal
  const tampered = verifyCertificateIntegrity({
    ...baseCert,
    net_payable_zar: 99000,
    certificate_sha256: expectedSeal,
  });
  assert.equal(tampered.valid, false);
  assert.equal(tampered.seal_matches, false);

  // Non-compliant SARS/CSD tax status fails verification even with valid hash
  const badTax = verifyCertificateIntegrity({
    ...baseCert,
    csd_tax_status: 'NON_COMPLIANT',
    certificate_sha256: expectedSeal,
  });
  assert.equal(badTax.valid, false);
  assert.equal(badTax.tax_compliant, false);
});

test('Smart Geo-Routing Auto-Dispatcher excludes suspended & tax-noncompliant contractors and picks nearest specialist', () => {
  const wo = {
    id: 'WO-2026-3001',
    category: 'WATER_LEAK',
    lat: -26.685,
    lng: 27.862,
  };
  const crews = [
    {
      id: 'crew-bad-tax',
      name: 'Defaulter Plumbing',
      department: 'Bulk Water Subcontractor',
      specialty: 'WATER_LEAK',
      status: 'IDLE',
      csd_tax_status: 'NON_COMPLIANT',
      trust_score: 95,
      current_lat: -26.6851,
      current_lng: 27.8621,
    },
    {
      id: 'crew-suspended',
      name: 'Suspended Water',
      department: 'Bulk Water Subcontractor',
      specialty: 'WATER_LEAK',
      status: 'SUSPENDED',
      csd_tax_status: 'COMPLIANT',
      trust_score: 90,
      current_lat: -26.6851,
      current_lng: 27.8621,
    },
    {
      id: 'crew-roads-near',
      name: 'Near Asphalt Co',
      department: 'SANRAL Roads Subcontractor',
      specialty: 'POTHOLE',
      status: 'IDLE',
      csd_tax_status: 'COMPLIANT',
      trust_score: 92,
      current_lat: -26.686,
      current_lng: 27.863,
    },
    {
      id: 'crew-water-best',
      name: 'Vaal Water Specialists',
      department: 'Rand Water Subcontractor',
      specialty: 'WATER_LEAK',
      status: 'IDLE',
      csd_tax_status: 'COMPLIANT',
      trust_score: 96,
      current_lat: -26.69,
      current_lng: 27.868,
    },
  ];

  const picked = selectOptimalCrew(crews, wo);
  assert.ok(picked);
  assert.equal(picked.crew.id, 'crew-water-best');
  assert.equal(picked.dept_match, true);
  assert.ok(picked.distance_km >= 0);
});

test('AGSA Hash-Chained Audit Ledger verifies cryptographic chain integrity with zero broken links', () => {
  const report = verifyAuditChain();
  assert.equal(report.intact, true);
  assert.equal(report.broken_at_id, null);
  assert.equal(report.verified_entries, report.total_entries);
});

test('AI Visual Auditor catches cropped/re-shot recycled photos via 64-bit pHash even when SHA-256 differs', () => {
  const mem = new DatabaseSync(':memory:');
  mem.exec(`
    CREATE TABLE work_orders (
      id TEXT PRIMARY KEY,
      street_address TEXT,
      client_entity TEXT,
      before_hash TEXT,
      after_hash TEXT,
      before_phash TEXT,
      after_phash TEXT,
      before_photo_url TEXT,
      after_photo_url TEXT
    );
  `);

  const originalSceneSvg = `<svg><rect x="0" y="0" width="800" height="520" fill="#475569"/><rect x="235" y="220" width="355" height="190" fill="#18181b"/><text>OLD JOB 1003</text></svg>`;
  // Slightly altered text + 2px shift -> completely different SHA-256, identical quantized perceptual geometry!
  const croppedSpoofSvg = `<svg><rect x="0" y="0" width="800" height="520" fill="#475569"/><rect x="236" y="221" width="356" height="190" fill="#18181b"/><text>NEW FAKE JOB 9999</text></svg>`;

  const origPhash = computePerceptualHash(originalSceneSvg);
  const spoofPhash = computePerceptualHash(croppedSpoofSvg);
  assert.ok(hammingDistance64(origPhash, spoofPhash) <= 10);

  mem
    .prepare(
      'INSERT INTO work_orders (id, street_address, client_entity, before_hash, after_hash, before_phash, after_phash) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run('WO-2026-1003', 'Voortrekker St', 'SANRAL', 'sha_b1', 'sha_a1', '1111222233334444', origPhash);

  const audit = analyzeWorkOrderVisuals(mem, {
    id: 'WO-2026-9999',
    before_hash: 'sha_b_new',
    after_hash: 'sha_a_different',
    before_phash: 'aaaa5555cccc3333',
    after_phash: spoofPhash,
  });

  assert.equal(audit.verdict, 'VISUAL_FRAUD_DETECTED');
  assert.ok(audit.flags.some((f) => f.code === 'PERCEPTUAL_DUPLICATE_RECYCLED'));
  assert.equal(audit.closest_cross_job_match.work_order_id, 'WO-2026-1003');
  assert.equal(audit.closest_cross_job_match.exact_sha256_match, false);
});

test('AI Visual Auditor flags unfixed Before=After fakes and detects Photoshop/AI editor metadata', () => {
  const mem = new DatabaseSync(':memory:');
  mem.exec(`
    CREATE TABLE work_orders (
      id TEXT PRIMARY KEY,
      street_address TEXT,
      client_entity TEXT,
      before_hash TEXT,
      after_hash TEXT,
      before_phash TEXT,
      after_phash TEXT,
      before_photo_url TEXT,
      after_photo_url TEXT
    );
  `);

  const unfixedAudit = analyzeWorkOrderVisuals(
    mem,
    {
      id: 'WO-2026-8888',
      before_phash: 'a5a5c3c3f0f01234',
      after_phash: 'a5a5c3c3f0f01234',
    },
    {
      afterMeta: detectMetadataTampering(Buffer.from('JPEG...Adobe Photoshop 2026...data')),
    }
  );

  assert.equal(unfixedAudit.verdict, 'VISUAL_FRAUD_DETECTED');
  assert.ok(unfixedAudit.flags.some((f) => f.code === 'NO_VISUAL_REPAIR_DETECTED'));
  assert.ok(unfixedAudit.flags.some((f) => f.code === 'IMAGE_MANIPULATION_METADATA'));

  const cleanAudit = analyzeWorkOrderVisuals(mem, {
    id: 'WO-2026-7777',
    before_phash: '00000000ffffffff',
    after_phash: 'ffffffff00000000',
  });
  assert.equal(cleanAudit.verdict, 'VERIFIED_REPAIR_CONFIRMED');
  assert.equal(cleanAudit.flags.length, 0);
  assert.ok(cleanAudit.before_after_change_pct >= 50);
});

test('Sliding-window IP rate limiter enforces HTTP 429 lockout with Retry-After header', () => {
  const limiter = createRateLimiter({ windowMs: 60000, maxRequests: 2, keyPrefix: 'test-rl' });
  const makeRes = () => {
    const headers = {};
    let statusCode = 200;
    let body = null;
    return {
      headers,
      get statusCode() { return statusCode; },
      get body() { return body; },
      setHeader(k, v) { headers[k] = v; },
      status(code) { statusCode = code; return this; },
      json(obj) { body = obj; return this; },
    };
  };
  const req = { headers: {}, socket: { remoteAddress: '10.0.0.5' } };
  let passed = 0;
  limiter(req, makeRes(), () => { passed += 1; });
  limiter(req, makeRes(), () => { passed += 1; });
  const thirdRes = makeRes();
  limiter(req, thirdRes, () => { passed += 1; });

  assert.equal(passed, 2);
  assert.equal(thirdRes.statusCode, 429);
  assert.ok(thirdRes.headers['Retry-After']);
});

test('AES-256-GCM Encrypted POPIA Database Backup creates and authenticates snapshot cleanly', () => {
  const manifest = createEncryptedDbBackup('Unit Test Custodian');
  assert.equal(manifest.algorithm, 'AES-256-GCM');
  assert.ok(manifest.encrypted_bytes > 28);
  const check = verifyEncryptedBackup(manifest.filename);
  assert.equal(check.valid, true);
  assert.equal(check.plaintext_sha256, manifest.plaintext_sha256);
});

test('Gemini Multimodal Civil Inspector & SA Carrier USSD Gateway (*134*22846#) operate cleanly', async () => {
  const inspection = await inspectRepairWithGeminiVision({
    wo: { id: 'WO-2026-1001', category: 'POTHOLE', before_photo_url: '/uploads/b.svg', after_photo_url: '/uploads/a.svg' },
    perceptualAudit: { verdict: 'VERIFIED_REPAIR_CONFIRMED', visual_confidence_score: 96, before_after_change_pct: 48, flags: [] },
  });
  assert.equal(inspection.repair_verified, true);
  assert.equal(inspection.workmanship_grade, 'A_EXCELLENT');
  assert.equal(inspection.surface_checklist.length, 3);

  const menu = handleCarrierUssdSession({ text: '', phoneNumber: '+27820001340', handlers: {} });
  assert.ok(menu.startsWith('CON BATHO PELE INFRATRACK'));

  const certResp = handleCarrierUssdSession({
    text: '4*CERT-MFMA-2026-0101',
    phoneNumber: '+27820001340',
    handlers: {
      verifyCertificate: () => ({ verified: true, cert_number: 'CERT-MFMA-2026-0101', contractor_name: 'Vaal Tar', net_payable_zar: 21420 }),
    },
  });
  assert.ok(certResp.includes('END AUTHENTIC MFMA CERT'));
});

test('Salted scrypt hashing, JWT JTI logout revocation, and Crew Field PIN auth enforce strict security', () => {
  const hashA = hashPasswordScrypt('StrongMunicipalPass!2026');
  const hashB = hashPasswordScrypt('StrongMunicipalPass!2026');
  assert.notEqual(hashA, hashB); // Unique random salt per hash
  assert.equal(verifyPasswordScrypt('StrongMunicipalPass!2026', hashA), true);
  assert.equal(verifyPasswordScrypt('WrongPassword', hashA), false);

  const session = authenticateUser('cfo@sedibeng.gov.za', 'Password123!');
  assert.ok(verifySessionToken(session.token));
  assert.equal(revokeSessionToken(session.token), true);
  assert.equal(verifySessionToken(session.token), null); // Immediately invalidated!

  const pin = getExpectedCrewPin('CONT-VAAL-01');
  const crewAuth = authenticateCrewForeman(
    { id: 'CONT-VAAL-01', name: 'Vaal Tar', lead_name: 'Sipho', csd_number: 'MAAA0814209', status: 'IDLE' },
    pin
  );
  assert.ok(crewAuth.token);
  assert.equal(verifySessionToken(crewAuth.token).crewId, 'CONT-VAAL-01');

  const suspendedCrewAuth = authenticateCrewForeman(
    { id: 'CONT-GHOST-11', name: 'Mzanzi Civil', status: 'SUSPENDED' },
    '202600'
  );
  assert.ok(suspendedCrewAuth.error);
});

test('OWASP defenses block CSV Formula Injection, forged HMAC webhooks, and SVG/spoofed-magic-byte uploads', () => {
  // 1. CSV Formula Injection
  assert.equal(escapeCsvSafe('=CMD|\'/C calc\'!A0'), `"'=CMD|'/C calc'!A0"`);
  assert.equal(escapeCsvSafe('+1+1'), `"'` + `+1+1"`);
  assert.equal(escapeCsvSafe('@SUM(A1:A5)'), `"'@SUM(A1:A5)"`);
  assert.equal(escapeCsvSafe('Normal Street 12'), '"Normal Street 12"');

  // 2. HMAC-SHA256 Webhook Signature Verification
  const raw = Buffer.from('{"entry":[{"changes":[]}]}');
  const secret = 'meta-test-secret-12345';
  const validSig = `sha256=${crypto.createHmac('sha256', secret).update(raw).digest('hex')}`;
  assert.equal(verifyHmacSha256Signature(raw, validSig, secret).valid, true);
  assert.equal(verifyHmacSha256Signature(Buffer.from('{"tampered":true}'), validSig, secret).valid, false);
  assert.equal(verifyHmacSha256Signature(raw, '', secret).valid, false);

  // 3. Magic-Byte Image Validation & SVG Stored-XSS Rejection
  const validPngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const fakePngWithScript = Buffer.from('<script>alert(1)</script>');
  assert.equal(validateImageMagicBytes(validPngHeader, 'png'), true);
  assert.equal(validateImageMagicBytes(fakePngWithScript, 'png'), false);

  const svgXssDataUrl = `data:image/svg+xml;base64,${Buffer.from('<svg onload="alert(1)"/>').toString('base64')}`;
  assert.throws(() => saveUploadedBase64Photo('WO-TEST', 'BEFORE', svgXssDataUrl), /SVG uploads blocked/i);

  const spoofedPngDataUrl = `data:image/png;base64,${fakePngWithScript.toString('base64')}`;
  assert.throws(() => saveUploadedBase64Photo('WO-TEST', 'BEFORE', spoofedPngDataUrl), /magic signature/i);
});
