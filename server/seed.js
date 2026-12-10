import fs from 'node:fs';
import path from 'node:path';
import { db, logAudit, resetSchema, UPLOADS_DIR } from './db.js';
import { ensureDefaultUsers } from './auth.js';
import { generateEvidenceSvg } from './photoGen.js';
import {
  evaluateWorkOrderFraud,
  haversineMeters,
  computeRepairDurationMinutes,
  sha256Hex,
} from './verification.js';

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
const minsAgo = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();

export function buildCouncillorWhatsAppMessage(wo, ward, certNumber) {
  const amount = `R ${Number(wo.claimed_cost_zar || wo.estimated_cost_zar).toLocaleString('en-ZA')}`;
  return [
    `*BATHO PELE INFRATRACK — VERIFIED REPAIR PROOF*`,
    `✅ *Job Closed & GPS-Verified* (${wo.id})`,
    `🏛️ *Entity:* ${wo.client_entity}`,
    `📍 *Ward ${wo.ward_number} (${ward?.name || wo.suburb}):* ${wo.street_address}`,
    `🛠️ *Work:* ${wo.title}`,
    `👷 *Contractor:* ${wo.crew_name || 'Assigned Team'} (${wo.crew_csd_number || 'CSD Verified'})`,
    `📡 *GPS Proof:* Before ${wo.before_distance_m ?? 0}m | After ${wo.after_distance_m ?? 0}m (≤20m lock ✓)`,
    `⏱️ *On-Site Duration:* ${wo.repair_duration_min ?? 0} mins (Live In-App Camera ✓)`,
    `📜 *Completion Certificate:* ${certNumber || wo.certificate_number || 'ISSUED'} (${amount})`,
    ``,
    `Ready to share with Ward ${wo.ward_number} residents as verified proof of service delivery.`,
  ].join('\n');
}

export function seedDatabase({ forceReset = false } = {}) {
  const existing = db.prepare('SELECT COUNT(*) as count FROM work_orders').get();
  if (existing.count > 0 && !forceReset) {
    return false;
  }

  if (forceReset) {
    resetSchema();
  } else {
    db.exec('DELETE FROM whatsapp_notifications; DELETE FROM certificates; DELETE FROM audit_logs; DELETE FROM work_orders; DELETE FROM crews; DELETE FROM wards;');
  }

  // Sedibeng District & Emfuleni Local Municipality + Regional SOE Corridors (SANRAL, Rand Water, Eskom)
  const wards = [
    { ward_number: 1, name: 'Vereeniging CBD & Duncanville', region: 'Emfuleni Local', councillor_name: 'Cllr. Thabo Mokoena', councillor_whatsapp: '+27824112201', lat: -26.6731, lng: 27.9261, population: 36400, annual_maintenance_budget_zar: 14800000 },
    { ward_number: 5, name: 'Vanderbijlpark SE & SW', region: 'Emfuleni Local', councillor_name: 'Cllr. Pieter van Wyk', councillor_whatsapp: '+27835198812', lat: -26.7117, lng: 27.8380, population: 41200, annual_maintenance_budget_zar: 16200000 },
    { ward_number: 14, name: 'Sebokeng Zone 7 & 10', region: 'Emfuleni Local', councillor_name: 'Cllr. Naledi Dlamini', councillor_whatsapp: '+27726043319', lat: -26.5892, lng: 27.8355, population: 58900, annual_maintenance_budget_zar: 19500000 },
    { ward_number: 18, name: 'Sharpeville & Boipatong', region: 'Emfuleni Local', councillor_name: 'Cllr. Sipho Sithole', councillor_whatsapp: '+27849014455', lat: -26.6889, lng: 27.8703, population: 49300, annual_maintenance_budget_zar: 17400000 },
    { ward_number: 24, name: 'Evaton West & Palm Springs', region: 'Emfuleni Local', councillor_name: 'Cllr. Lerato Mashaba', councillor_whatsapp: '+27792217740', lat: -26.5441, lng: 27.8482, population: 52100, annual_maintenance_budget_zar: 15900000 },
    { ward_number: 31, name: 'Meyerton & R59 Corridor', region: 'Midvaal Local', councillor_name: 'Cllr. Hendrietta Botha', councillor_whatsapp: '+27827761090', lat: -26.5579, lng: 28.0211, population: 31800, annual_maintenance_budget_zar: 18100000 },
    { ward_number: 38, name: 'Bophelong & R57 Arterial', region: 'Emfuleni Local', councillor_name: 'Cllr. Kgomotso Motloung', councillor_whatsapp: '+27763329018', lat: -26.6952, lng: 27.7984, population: 44700, annual_maintenance_budget_zar: 13600000 },
    { ward_number: 42, name: 'Heidelberg / Lesedi N3 Link', region: 'Lesedi Local', councillor_name: 'Cllr. Yusuf Patel', councillor_whatsapp: '+27834406123', lat: -26.5048, lng: 28.3592, population: 29500, annual_maintenance_budget_zar: 12900000 },
  ];

  const insertWard = db.prepare(`
    INSERT INTO wards (ward_number, name, region, councillor_name, councillor_whatsapp, lat, lng, population, annual_maintenance_budget_zar)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const w of wards) {
    insertWard.run(
      w.ward_number, w.name, w.region, w.councillor_name, w.councillor_whatsapp,
      w.lat, w.lng, w.population, w.annual_maintenance_budget_zar
    );
  }

  // Primarily External Contractors (CSD + CIDB graded) plus Local Municipal Supervision Units
  const crews = [
    {
      id: 'CONT-VAAL-01',
      name: 'Vaal Tar & Road Surfacing (Pty) Ltd',
      entity_type: 'EXTERNAL_CONTRACTOR',
      department: 'SANRAL / Municipal Roads Subcontractor',
      csd_number: 'MAAA0814209',
      cidb_grade: '4CE PE',
      vehicle_reg: 'KZN 412 GP',
      lead_name: 'Bongani Ndlovu',
      lead_phone: '+27 82 419 3301',
      status: 'ON_SITE',
      current_lat: -26.6733,
      current_lng: 27.9262,
      last_ping_at: minsAgo(2),
      trust_score: 97,
    },
    {
      id: 'CONT-UMG-02',
      name: 'Umgeni Pipe & Civils CC',
      entity_type: 'EXTERNAL_CONTRACTOR',
      department: 'Rand Water / Bulk Water Subcontractor',
      csd_number: 'MAAA0792114',
      cidb_grade: '5CE',
      vehicle_reg: 'LT 45 RD GP',
      lead_name: 'Sibusiso Zulu',
      lead_phone: '+27 79 340 5521',
      status: 'ON_SITE',
      current_lat: -26.5893,
      current_lng: 27.8356,
      last_ping_at: minsAgo(1),
      trust_score: 95,
    },
    {
      id: 'CONT-SOL-03',
      name: 'Lekoa Grid & Lighting Solutions',
      entity_type: 'EXTERNAL_CONTRACTOR',
      department: 'Eskom / Municipal Lighting Subcontractor',
      csd_number: 'MAAA0921540',
      cidb_grade: '3EP PE',
      vehicle_reg: 'JN 782 CP GP',
      lead_name: 'Kagiso Sebola',
      lead_phone: '+27 72 550 1192',
      status: 'EN_ROUTE',
      current_lat: -26.5592,
      current_lng: 28.0195,
      last_ping_at: minsAgo(3),
      trust_score: 94,
    },
    {
      id: 'CONT-GHOST-11',
      name: 'Mzanzi Civil & Tar (Pty) Ltd',
      entity_type: 'EXTERNAL_CONTRACTOR',
      department: 'Municipal Roads Subcontractor',
      csd_number: 'MAAA0641290',
      cidb_grade: '2CE',
      vehicle_reg: 'KX 88 ZN GP',
      lead_name: 'Derrick Khosa',
      lead_phone: '+27 84 602 7718',
      status: 'SUSPENDED',
      current_lat: -26.6310,
      current_lng: 27.9685,
      last_ping_at: minsAgo(19),
      trust_score: 34,
    },
    {
      id: 'CONT-DUP-19',
      name: 'Highveld Luminaires CC',
      entity_type: 'EXTERNAL_CONTRACTOR',
      department: 'Eskom / Streetlight Subcontractor',
      csd_number: 'MAAA0518832',
      cidb_grade: '3EP',
      vehicle_reg: 'JR 22 MP GP',
      lead_name: 'Riaan Botha',
      lead_phone: '+27 82 904 6120',
      status: 'IDLE',
      current_lat: -26.7012,
      current_lng: 27.8522,
      last_ping_at: minsAgo(11),
      trust_score: 48,
    },
    {
      id: 'MUNI-SED-04',
      name: 'Sedibeng Rapid Response Unit 04',
      entity_type: 'INTERNAL_MUNICIPAL',
      department: 'District Emergency Maintenance',
      csd_number: 'INTERNAL-SEDIBENG',
      cidb_grade: 'MUNICIPAL',
      vehicle_reg: 'GP 209-441 SED',
      lead_name: 'Mpho Moloi',
      lead_phone: '+27 83 712 8840',
      status: 'IDLE',
      current_lat: -26.6881,
      current_lng: 27.8712,
      last_ping_at: minsAgo(5),
      trust_score: 99,
    },
  ];

  const insertCrew = db.prepare(`
    INSERT INTO crews (id, name, entity_type, department, csd_number, csd_tax_status, cidb_grade, vehicle_reg, lead_name, lead_phone, status, current_lat, current_lng, last_ping_at, trust_score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of crews) {
    const taxStatus = c.id === 'CONT-GHOST-11' ? 'NON_COMPLIANT' : 'COMPLIANT';
    insertCrew.run(
      c.id, c.name, c.entity_type, c.department, c.csd_number, taxStatus, c.cidb_grade, c.vehicle_reg,
      c.lead_name, c.lead_phone, c.status, c.current_lat, c.current_lng, c.last_ping_at, c.trust_score
    );
  }

  // Generate reference streetlight after photo to demonstrate duplicate SHA-256 detection across claims
  const wo1003After = generateEvidenceSvg({
    filename: 'WO-2026-1003_after.svg',
    workOrderId: 'WO-2026-1003',
    category: 'STREETLIGHT',
    stage: 'AFTER',
    lat: -26.55795,
    lng: 28.02116,
    capturedAt: hoursAgo(18),
    crewName: 'Lekoa Grid & Lighting Solutions',
    suburb: 'Meyerton, Ward 31',
  });

  // Strict ≤20m GPS offsets (~8-12m) for legitimate repairs!
  const makePhotos = (id, category, suburb, crewName, lat, lng, beforeAt, afterAt, opts = {}) => {
    const bLat = opts.beforeLat ?? lat + 0.00006;
    const bLng = opts.beforeLng ?? lng - 0.00005;
    const aLat = opts.afterLat ?? lat - 0.00005;
    const aLng = opts.afterLng ?? lng + 0.00006;

    const before = beforeAt
      ? generateEvidenceSvg({
          filename: `${id}_before.svg`,
          workOrderId: id,
          category,
          stage: 'BEFORE',
          lat: bLat,
          lng: bLng,
          capturedAt: beforeAt,
          crewName,
          suburb,
        })
      : null;

    let after = null;
    if (opts.reusePhoto) {
      after = opts.reusePhoto;
    } else if (afterAt) {
      after = generateEvidenceSvg({
        filename: `${id}_after.svg`,
        workOrderId: id,
        category,
        stage: 'AFTER',
        lat: aLat,
        lng: aLng,
        capturedAt: afterAt,
        crewName,
        suburb,
        spoofWarning: Boolean(opts.spoofWarning),
      });
    }

    return {
      before_photo_url: before?.url ?? null,
      before_lat: before ? bLat : null,
      before_lng: before ? bLng : null,
      before_captured_at: beforeAt ?? null,
      before_distance_m: before ? haversineMeters(lat, lng, bLat, bLng) : null,
      before_hash: before?.hash ?? null,
      before_capture_source: before ? (opts.beforeSource || 'IN_APP_LIVE_CAMERA') : null,
      after_photo_url: after?.url ?? null,
      after_lat: after ? aLat : null,
      after_lng: after ? aLng : null,
      after_captured_at: afterAt ?? null,
      after_distance_m: after ? haversineMeters(lat, lng, aLat, aLng) : null,
      after_hash: after?.hash ?? null,
      after_capture_source: after ? (opts.afterSource || 'IN_APP_LIVE_CAMERA') : null,
      repair_duration_min: computeRepairDurationMinutes(beforeAt, afterAt),
    };
  };

  const rawOrders = [
    // 1. VERIFIED SANRAL Subcontractor Pothole (with Issued Certificate & Auto-WhatsApp to Councillor)
    {
      id: 'WO-2026-1001',
      client_entity: 'SANRAL Regional Corridor',
      category: 'POTHOLE',
      department: 'SANRAL / Municipal Roads Subcontractor',
      title: 'R59 On-Ramp Deep Pothole Cluster Reinstatement',
      description: 'Severe freight-lane asphalt collapse at R59 Meyerton interchange causing heavy-vehicle punctures.',
      ward_number: 31,
      suburb: 'Meyerton (R59)',
      street_address: 'R59 Off-Ramp & Johan Le Roux Rd',
      lat: -26.5579,
      lng: 28.0211,
      priority: 'HIGH',
      status: 'VERIFIED',
      assigned_crew_id: 'CONT-VAAL-01',
      sla_hours: 24,
      reported_by: 'SANRAL Route Patrol',
      estimated_cost_zar: 24500,
      claimed_cost_zar: 23800,
      invoice_number: 'INV-VTR-88201',
      invoice_status: 'APPROVED_FOR_PAYMENT',
      certificate_number: 'CERT-MFMA-2026-0101',
      materials_used: '2.1 tons hot-mix asphalt, bitumen tack coat, roller compaction',
      verified_by: 'M. Nkomo (Director: Infrastructure & PMU)',
      verification_notes: 'GPS locked within 9m (≤20m pass). 95-min verified repair duration. Certificate issued for Finance batch.',
      created_at: hoursAgo(40),
      dispatched_at: hoursAgo(38),
      completed_at: hoursAgo(31),
      verified_at: hoursAgo(28),
      ...makePhotos('WO-2026-1001', 'POTHOLE', 'Meyerton, Ward 31', 'Vaal Tar & Road Surfacing', -26.5579, 28.0211, hoursAgo(32.6), hoursAgo(31)),
    },
    // 2. VERIFIED Rand Water Subcontractor Bulk Leak (with Issued Certificate & Auto-WhatsApp)
    {
      id: 'WO-2026-1002',
      client_entity: 'Rand Water Subcontractor Ops',
      category: 'WATER_LEAK',
      department: 'Rand Water / Bulk Water Subcontractor',
      title: '200mm Bulk Feed Valve & Main Pipe Rupture',
      description: 'Major potable water loss reducing reservoir pressure across Vanderbijlpark SE wards.',
      ward_number: 5,
      suburb: 'Vanderbijlpark SE',
      street_address: 'Frikkie Meyer Blvd & Playfair St',
      lat: -26.7117,
      lng: 27.8380,
      priority: 'CRITICAL',
      status: 'VERIFIED',
      assigned_crew_id: 'CONT-UMG-02',
      sla_hours: 12,
      reported_by: 'Rand Water Telemetry SCADA',
      estimated_cost_zar: 34000,
      claimed_cost_zar: 33200,
      invoice_number: 'INV-UPC-4402',
      invoice_status: 'APPROVED_FOR_PAYMENT',
      certificate_number: 'CERT-MFMA-2026-0102',
      materials_used: '200mm Cascade stainless clamp, flange gasket kit, backfill & 4.2 bar pressure test',
      verified_by: 'M. Nkomo (Director: Infrastructure & PMU)',
      verification_notes: 'Live camera before/after within 8m. 140-min on-site duration verified. Released to SCM.',
      created_at: hoursAgo(30),
      dispatched_at: hoursAgo(29),
      completed_at: hoursAgo(22),
      verified_at: hoursAgo(19),
      ...makePhotos('WO-2026-1002', 'WATER_LEAK', 'Vanderbijlpark, Ward 5', 'Umgeni Pipe & Civils CC', -26.7117, 27.8380, hoursAgo(24.3), hoursAgo(22)),
    },
    // 3. VERIFIED Eskom / Municipal Streetlight Subcontractor (with Issued Certificate & Auto-WhatsApp)
    {
      id: 'WO-2026-1003',
      client_entity: 'Eskom Distribution Subcontractors',
      category: 'STREETLIGHT',
      department: 'Eskom / Municipal Lighting Subcontractor',
      title: 'High-Mast LED Array & Contactor Repair — Heidelberg Link',
      description: '6 luminaires dark along school pedestrian corridor and taxi rank.',
      ward_number: 42,
      suburb: 'Heidelberg / Lesedi',
      street_address: 'Voortrekker St & Jacobs St',
      lat: -26.5048,
      lng: 28.3592,
      priority: 'HIGH',
      status: 'VERIFIED',
      assigned_crew_id: 'CONT-SOL-03',
      sla_hours: 24,
      reported_by: 'Cllr. Yusuf Patel (WhatsApp)',
      estimated_cost_zar: 21500,
      claimed_cost_zar: 21500,
      invoice_number: 'INV-LGL-90311',
      invoice_status: 'APPROVED_FOR_PAYMENT',
      certificate_number: 'CERT-MFMA-2026-0103',
      materials_used: '6x 150W LED floodlights, daylight photocell, 18m armoured cable',
      verified_by: 'M. Nkomo (Director: Infrastructure & PMU)',
      verification_notes: 'Verified within 20m geofence. WhatsApp proof card auto-dispatched to Cllr. Patel.',
      created_at: hoursAgo(26),
      dispatched_at: hoursAgo(24),
      completed_at: hoursAgo(18),
      verified_at: hoursAgo(15),
      ...makePhotos('WO-2026-1003', 'STREETLIGHT', 'Lesedi, Ward 42', 'Lekoa Grid & Lighting Solutions', -26.5048, 28.3592, hoursAgo(20), hoursAgo(18), {
        reusePhoto: wo1003After,
      }),
    },
    // 4. FLAGGED FRAUD #1 — Ghost-Contractor 5.8km Outside 20m Geofence + 2-min Duration + Inflated Claim!
    {
      id: 'WO-2026-1004',
      client_entity: 'Emfuleni Local Municipality',
      category: 'POTHOLE',
      department: 'Municipal Roads Subcontractor',
      title: 'Bus-Route Pothole Patching — Sharpeville Main Rd',
      description: 'Major carriageway potholes along Sharpeville Memorial commuter route.',
      ward_number: 18,
      suburb: 'Sharpeville',
      street_address: 'Zwane St & Seeiso St, Sharpeville',
      lat: -26.6889,
      lng: 27.8703,
      priority: 'CRITICAL',
      status: 'FLAGGED_FRAUD',
      assigned_crew_id: 'CONT-GHOST-11',
      sla_hours: 24,
      reported_by: 'Cllr. Sipho Sithole',
      estimated_cost_zar: 29000,
      claimed_cost_zar: 48500,
      invoice_number: 'INV-MCT-9914',
      invoice_status: 'BLOCKED_AUDIT',
      certificate_number: null,
      materials_used: 'Claimed 4.5 tons hot-mix asphalt + base rebuild (UNVERIFIED)',
      verified_by: 'Automated Proof-of-Work Gate',
      verification_notes: 'CERTIFICATE BLOCKED: After-photo captured 5.8km away at contractor yard, only 2 min after Before photo.',
      created_at: hoursAgo(22),
      dispatched_at: hoursAgo(20),
      completed_at: hoursAgo(6),
      verified_at: null,
      ...makePhotos('WO-2026-1004', 'POTHOLE', 'Sharpeville, Ward 18', 'Mzanzi Civil & Tar (Pty) Ltd', -26.6889, 27.8703, hoursAgo(6.03), hoursAgo(6), {
        afterLat: -26.6455,
        afterLng: 27.9052,
        spoofWarning: true,
      }),
    },
    // 5. FLAGGED FRAUD #2 — Recycled Photo Hash Across Claims!
    {
      id: 'WO-2026-1005',
      client_entity: 'Eskom Distribution Subcontractors',
      category: 'STREETLIGHT',
      department: 'Eskom / Streetlight Subcontractor',
      title: 'Streetlight Restoration — Evaton West Clinic Walk',
      description: '8 poles dark along clinic and school pedestrian walkway.',
      ward_number: 24,
      suburb: 'Evaton West',
      street_address: 'Adams Rd & Moshoeshoe St, Evaton',
      lat: -26.5441,
      lng: 27.8482,
      priority: 'HIGH',
      status: 'FLAGGED_FRAUD',
      assigned_crew_id: 'CONT-DUP-19',
      sla_hours: 24,
      reported_by: 'Ward 24 Community Forum',
      estimated_cost_zar: 24000,
      claimed_cost_zar: 34200,
      invoice_number: 'INV-HL-5541',
      invoice_status: 'BLOCKED_AUDIT',
      certificate_number: null,
      materials_used: 'Claimed 8x LED luminaires + underground splice (UNVERIFIED)',
      verified_by: 'Automated Proof-of-Work Gate',
      verification_notes: 'CERTIFICATE BLOCKED: After-photo SHA-256 matches previously paid Lesedi job WO-2026-1003!',
      created_at: hoursAgo(19),
      dispatched_at: hoursAgo(17),
      completed_at: hoursAgo(4),
      verified_at: null,
      ...makePhotos('WO-2026-1005', 'STREETLIGHT', 'Evaton, Ward 24', 'Highveld Luminaires CC', -26.5441, 27.8482, hoursAgo(6), hoursAgo(4), {
        reusePhoto: wo1003After,
      }),
    },
    // 6. PENDING VERIFICATION — Clean Pothole Repair ready for Certificate Issue & Auto-WhatsApp!
    {
      id: 'WO-2026-1006',
      client_entity: 'Emfuleni Local Municipality',
      category: 'POTHOLE',
      department: 'SANRAL / Municipal Roads Subcontractor',
      title: 'Emergency Taxi-Rank Pothole Trench — Vereeniging CBD',
      description: 'Deep asphalt failure obstructing commuter taxis entering Voortrekker Street.',
      ward_number: 1,
      suburb: 'Vereeniging CBD',
      street_address: 'Voortrekker St & Beaconsfield Ave',
      lat: -26.6725,
      lng: 27.9270,
      priority: 'CRITICAL',
      status: 'PENDING_VERIFICATION',
      assigned_crew_id: 'CONT-VAAL-01',
      sla_hours: 12,
      reported_by: 'Cllr. Thabo Mokoena',
      estimated_cost_zar: 19500,
      claimed_cost_zar: 18900,
      invoice_number: 'INV-VTR-88249',
      invoice_status: 'HELD_PENDING_PROOF',
      certificate_number: null,
      materials_used: '1.8 tons hot-mix asphalt, G2 sub-base, cold-seal joints',
      verified_by: null,
      verification_notes: null,
      created_at: hoursAgo(9),
      dispatched_at: hoursAgo(8),
      completed_at: hoursAgo(2),
      verified_at: null,
      ...makePhotos('WO-2026-1006', 'POTHOLE', 'Vereeniging, Ward 1', 'Vaal Tar & Road Surfacing', -26.6725, 27.9270, hoursAgo(3.8), hoursAgo(2)),
    },
    // 7. PENDING VERIFICATION — Clean Rand Water Leak Repair ready for Certificate Issue!
    {
      id: 'WO-2026-1007',
      client_entity: 'Rand Water Subcontractor Ops',
      category: 'WATER_LEAK',
      department: 'Rand Water / Bulk Water Subcontractor',
      title: 'Burst 110mm Reticulation Pipe — Sebokeng Zone 7',
      description: 'High-pressure leak flooding access lane outside Sebokeng Hospital.',
      ward_number: 14,
      suburb: 'Sebokeng Zone 7',
      street_address: 'Moshoeshoe St & Zone 7 Ext',
      lat: -26.5887,
      lng: 27.8361,
      priority: 'HIGH',
      status: 'PENDING_VERIFICATION',
      assigned_crew_id: 'CONT-UMG-02',
      sla_hours: 18,
      reported_by: 'Hospital Facility Manager',
      estimated_cost_zar: 22500,
      claimed_cost_zar: 22100,
      invoice_number: 'INV-UPC-4418',
      invoice_status: 'HELD_PENDING_PROOF',
      certificate_number: null,
      materials_used: '110mm uPVC pipe replacement, 2x VJ couplings, sand bedding',
      verified_by: null,
      verification_notes: null,
      created_at: hoursAgo(11),
      dispatched_at: hoursAgo(10),
      completed_at: hoursAgo(1.5),
      verified_at: null,
      ...makePhotos('WO-2026-1007', 'WATER_LEAK', 'Sebokeng, Ward 14', 'Umgeni Pipe & Civils CC', -26.5887, 27.8361, hoursAgo(3.2), hoursAgo(1.5)),
    },
    // 8. PENDING VERIFICATION — Streetlight repair
    {
      id: 'WO-2026-1008',
      client_entity: 'SANRAL Regional Corridor',
      category: 'STREETLIGHT',
      department: 'Eskom / Municipal Lighting Subcontractor',
      title: 'R57 Intersection High-Mast Floodlights — Bophelong',
      description: 'Knocked-down lighting pole and severed feeder at Bophelong crossing.',
      ward_number: 38,
      suburb: 'Bophelong (R57)',
      street_address: 'R57 Golden Hwy & Bophelong Entrance',
      lat: -26.6952,
      lng: 27.7984,
      priority: 'HIGH',
      status: 'PENDING_VERIFICATION',
      assigned_crew_id: 'CONT-SOL-03',
      sla_hours: 24,
      reported_by: 'Traffic Control Vaal',
      estimated_cost_zar: 18500,
      claimed_cost_zar: 18900,
      invoice_number: 'INV-LGL-90344',
      invoice_status: 'HELD_PENDING_PROOF',
      certificate_number: null,
      materials_used: '9m galvanized pole, 2x 150W LED floodlights, MCB breaker box',
      verified_by: null,
      verification_notes: null,
      created_at: hoursAgo(14),
      dispatched_at: hoursAgo(12),
      completed_at: hoursAgo(1),
      verified_at: null,
      ...makePhotos('WO-2026-1008', 'STREETLIGHT', 'Bophelong, Ward 38', 'Lekoa Grid & Lighting Solutions', -26.6952, 27.7984, hoursAgo(2.4), hoursAgo(1)),
    },
    // 9. IN_PROGRESS — On-site crew with Before photo captured 45m ago (ready for After photo in Field PWA!)
    {
      id: 'WO-2026-1009',
      client_entity: 'Emfuleni Local Municipality',
      category: 'POTHOLE',
      department: 'SANRAL / Municipal Roads Subcontractor',
      title: 'Deep Arterial Crater — General Hertzog Rd',
      description: 'Two-metre pothole hazard near Vereeniging civic centre.',
      ward_number: 1,
      suburb: 'Duncanville',
      street_address: '82 General Hertzog Rd, Vereeniging',
      lat: -26.6732,
      lng: 27.9261,
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assigned_crew_id: 'CONT-VAAL-01',
      sla_hours: 24,
      reported_by: 'Cllr. Thabo Mokoena',
      estimated_cost_zar: 16200,
      claimed_cost_zar: 0,
      invoice_number: null,
      invoice_status: 'UNBILLED',
      certificate_number: null,
      materials_used: 'Saw-cutting & sub-base prep underway',
      verified_by: null,
      verification_notes: null,
      created_at: hoursAgo(5),
      dispatched_at: hoursAgo(3),
      completed_at: null,
      verified_at: null,
      ...makePhotos('WO-2026-1009', 'POTHOLE', 'Vereeniging, Ward 1', 'Vaal Tar & Road Surfacing', -26.6732, 27.9261, minsAgo(48), null),
    },
    // 10. IN_PROGRESS — Active Water Leak on site
    {
      id: 'WO-2026-1010',
      client_entity: 'Rand Water Subcontractor Ops',
      category: 'WATER_LEAK',
      department: 'Rand Water / Bulk Water Subcontractor',
      title: 'Valve Chamber & Hydrant Rupture — Sebokeng Zone 10',
      description: 'Continuous potable water discharge into stormwater culvert.',
      ward_number: 14,
      suburb: 'Sebokeng Zone 10',
      street_address: 'Zone 10 Main Rd & Luthuli Ave',
      lat: -26.5892,
      lng: 27.8355,
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      assigned_crew_id: 'CONT-UMG-02',
      sla_hours: 12,
      reported_by: 'Cllr. Naledi Dlamini',
      estimated_cost_zar: 17400,
      claimed_cost_zar: 0,
      invoice_number: null,
      invoice_status: 'UNBILLED',
      certificate_number: null,
      materials_used: 'Isolation valve closed; trench dewatering underway',
      verified_by: null,
      verification_notes: null,
      created_at: hoursAgo(4),
      dispatched_at: hoursAgo(2.5),
      completed_at: null,
      verified_at: null,
      ...makePhotos('WO-2026-1010', 'WATER_LEAK', 'Sebokeng, Ward 14', 'Umgeni Pipe & Civils CC', -26.5892, 27.8355, minsAgo(35), null),
    },
    // 11. DISPATCHED — En route (ready for full Before -> After flow in Field PWA!)
    {
      id: 'WO-2026-1011',
      client_entity: 'Eskom Distribution Subcontractors',
      category: 'STREETLIGHT',
      department: 'Eskom / Municipal Lighting Subcontractor',
      title: 'Mini-Sub Feeder Streetlight Outage — Meyerton Ext 4',
      description: '10 streetlamps out along Meyerton commuter corridor.',
      ward_number: 31,
      suburb: 'Meyerton',
      street_address: 'Loch St & Pierneef Blvd, Meyerton',
      lat: -26.5588,
      lng: 28.0204,
      priority: 'MEDIUM',
      status: 'DISPATCHED',
      assigned_crew_id: 'CONT-SOL-03',
      sla_hours: 36,
      reported_by: 'Midvaal Control Desk',
      estimated_cost_zar: 16800,
      claimed_cost_zar: 0,
      invoice_number: null,
      invoice_status: 'UNBILLED',
      certificate_number: null,
      materials_used: null,
      verified_by: null,
      verification_notes: null,
      created_at: hoursAgo(3),
      dispatched_at: minsAgo(40),
      completed_at: null,
      verified_at: null,
      before_photo_url: null, before_lat: null, before_lng: null, before_captured_at: null, before_distance_m: null, before_hash: null, before_capture_source: null,
      after_photo_url: null, after_lat: null, after_lng: null, after_captured_at: null, after_distance_m: null, after_hash: null, after_capture_source: null,
      repair_duration_min: null,
    },
    // 12. REPORTED — Unassigned critical fault ready to dispatch
    {
      id: 'WO-2026-1012',
      client_entity: 'Emfuleni Local Municipality',
      category: 'WATER_LEAK',
      department: 'Rand Water / Bulk Water Subcontractor',
      title: 'Emergency 150mm Main Burst — Boipatong Clinic Rd',
      description: 'Potable water flooding road surface outside Boipatong clinic; urgent subcontractor dispatch required.',
      ward_number: 18,
      suburb: 'Boipatong',
      street_address: 'Bapedi St & Clinic Rd, Boipatong',
      lat: -26.6854,
      lng: 27.8618,
      priority: 'CRITICAL',
      status: 'REPORTED',
      assigned_crew_id: null,
      sla_hours: 8,
      reported_by: 'Boipatong Clinic Sister-in-Charge',
      estimated_cost_zar: 26500,
      claimed_cost_zar: 0,
      invoice_number: null,
      invoice_status: 'UNBILLED',
      certificate_number: null,
      materials_used: null,
      verified_by: null,
      verification_notes: null,
      created_at: minsAgo(35),
      dispatched_at: null,
      completed_at: null,
      verified_at: null,
      before_photo_url: null, before_lat: null, before_lng: null, before_captured_at: null, before_distance_m: null, before_hash: null, before_capture_source: null,
      after_photo_url: null, after_lat: null, after_lng: null, after_captured_at: null, after_distance_m: null, after_hash: null, after_capture_source: null,
      repair_duration_min: null,
    },
  ];

  const insertWO = db.prepare(`
    INSERT INTO work_orders (
      id, case_number, client_entity, mscoa_vote_code, category, department, title, description, ward_number, suburb, street_address, lat, lng,
      priority, status, assigned_crew_id, sla_hours, reported_by, estimated_cost_zar, claimed_cost_zar,
      invoice_number, invoice_status, certificate_number, materials_used,
      before_photo_url, before_lat, before_lng, before_captured_at, before_distance_m, before_hash, before_capture_source,
      after_photo_url, after_lat, after_lng, after_captured_at, after_distance_m, after_hash, after_capture_source,
      repair_duration_min, fraud_flags, verification_score, verified_by, verification_notes,
      resident_reports_count, resident_confirmations, resident_disputes, resident_qa_status,
      created_at, dispatched_at, completed_at, verified_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?
    )
  `);

  const mscoaByCategory = {
    POTHOLE: '0140-2210-RDS',
    WATER_LEAK: '0210-3105-WTR',
    STREETLIGHT: '0310-4020-ELC',
  };

  const residentSeeds = {
    'WO-2026-1001': { reports: 14, confirms: 6, disputes: 0, qa: 'CONFIRMED' },
    'WO-2026-1002': { reports: 23, confirms: 9, disputes: 0, qa: 'CONFIRMED' },
    'WO-2026-1003': { reports: 11, confirms: 5, disputes: 0, qa: 'CONFIRMED' },
    'WO-2026-1004': { reports: 19, confirms: 0, disputes: 4, qa: 'DISPUTED' },
    'WO-2026-1005': { reports: 8, confirms: 0, disputes: 2, qa: 'DISPUTED' },
    'WO-2026-1006': { reports: 16, confirms: 3, disputes: 0, qa: 'CONFIRMED' },
    'WO-2026-1007': { reports: 9, confirms: 2, disputes: 0, qa: 'CONFIRMED' },
    'WO-2026-1008': { reports: 7, confirms: 0, disputes: 0, qa: 'UNVERIFIED' },
    'WO-2026-1009': { reports: 12, confirms: 0, disputes: 0, qa: 'UNVERIFIED' },
    'WO-2026-1010': { reports: 15, confirms: 0, disputes: 0, qa: 'UNVERIFIED' },
    'WO-2026-1011': { reports: 6, confirms: 0, disputes: 0, qa: 'UNVERIFIED' },
    'WO-2026-1012': { reports: 18, confirms: 0, disputes: 0, qa: 'UNVERIFIED' },
  };

  for (const wo of rawOrders) {
    const rSeed = residentSeeds[wo.id] || { reports: 1, confirms: 0, disputes: 0, qa: 'UNVERIFIED' };
    const mscoa = mscoaByCategory[wo.category] || '0140-2210-RDS';
    const seqNum = wo.id.split('-').pop();
    const caseNumber = `BP-2026-W${String(wo.ward_number).padStart(2, '0')}-${seqNum}`;
    insertWO.run(
      wo.id, caseNumber, wo.client_entity, mscoa, wo.category, wo.department, wo.title, wo.description, wo.ward_number, wo.suburb, wo.street_address, wo.lat, wo.lng,
      wo.priority, wo.status, wo.assigned_crew_id, wo.sla_hours, wo.reported_by, wo.estimated_cost_zar, wo.claimed_cost_zar,
      wo.invoice_number, wo.invoice_status, wo.certificate_number, wo.materials_used,
      wo.before_photo_url, wo.before_lat, wo.before_lng, wo.before_captured_at, wo.before_distance_m, wo.before_hash, wo.before_capture_source,
      wo.after_photo_url, wo.after_lat, wo.after_lng, wo.after_captured_at, wo.after_distance_m, wo.after_hash, wo.after_capture_source,
      wo.repair_duration_min, '[]', 0, wo.verified_by, wo.verification_notes,
      rSeed.reports, rSeed.confirms, rSeed.disputes, rSeed.qa,
      wo.created_at, wo.dispatched_at, wo.completed_at, wo.verified_at
    );
  }

  // Seed authentic Resident Crowd-QA feedback entries
  const insertFeedback = db.prepare(`
    INSERT INTO resident_feedback (work_order_id, resident_name, resident_phone, feedback_type, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const feedbackSeeds = [
    ['WO-2026-1001', 'Lindiwe Khumalo (Meyerton Commuter)', '+27829011234', 'CONFIRM_FIXED', 'Drove over R59 on-ramp this morning — smooth tar patch, properly compacted!', hoursAgo(20)],
    ['WO-2026-1002', 'Johan Pretorius (Ward 5 Resident)', '+27834556789', 'CONFIRM_FIXED', 'Water pressure is fully restored on Frikkie Meyer Blvd and leak is completely dry.', hoursAgo(14)],
    ['WO-2026-1004', 'Tshepo Mthembu (Sharpeville Resident)', '+27728819044', 'DISPUTE_QUALITY', 'No contractor ever repaired Zwane St! The potholes are still huge and damaging taxis.', hoursAgo(5)],
    ['WO-2026-1006', 'Nomvula Sithole (Vereeniging Shop Owner)', '+27791124567', 'CONFIRM_FIXED', 'Saw the crew finish outside the taxi rank — clean job, cars passing smoothly.', hoursAgo(1)],
  ];
  for (const fb of feedbackSeeds) {
    insertFeedback.run(...fb);
  }

  // Evaluate every work order through the genuine 20m / min-duration / SHA-256 fraud engine
  const allInserted = db.prepare('SELECT * FROM work_orders').all();
  const updateEval = db.prepare('UPDATE work_orders SET fraud_flags = ?, verification_score = ?, repair_duration_min = ? WHERE id = ?');
  for (const wo of allInserted) {
    const result = evaluateWorkOrderFraud(db, wo);
    updateEval.run(JSON.stringify(result.flags), result.verificationScore, result.durationMin, wo.id);
  }

  // Seed Verified Completion Certificates + Auto-Dispatched Councillor WhatsApp Cards for the 3 verified jobs
  const insertCert = db.prepare(`
    INSERT INTO certificates (
      cert_number, work_order_id, client_entity, mscoa_vote_code, contractor_name, csd_number, csd_tax_status, invoice_number,
      verified_amount_zar, retention_pct, retention_held_zar, net_payable_zar, before_distance_m, after_distance_m, repair_duration_min,
      before_hash, after_hash, certificate_sha256, issued_by, issued_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertWa = db.prepare(`
    INSERT INTO whatsapp_notifications (
      work_order_id, recipient_name, recipient_role, recipient_phone, ward_number,
      message_body, certificate_number, delivery_status, sent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const verifiedRows = db.prepare(`
    SELECT wo.*, c.name AS crew_name, c.csd_number AS crew_csd_number, c.csd_tax_status AS crew_csd_tax_status
    FROM work_orders wo
    LEFT JOIN crews c ON c.id = wo.assigned_crew_id
    WHERE wo.status = 'VERIFIED'
  `).all();

  for (const v of verifiedRows) {
    const retentionPct = 10;
    const retentionHeld = Math.round(v.claimed_cost_zar * 0.1);
    const netPayable = v.claimed_cost_zar - retentionHeld;
    const seal = sha256Hex(`${v.certificate_number}|${v.id}|${v.before_hash}|${v.after_hash}|${netPayable}`);
    insertCert.run(
      v.certificate_number,
      v.id,
      v.client_entity,
      v.mscoa_vote_code || '0140-2210-RDS',
      v.crew_name || 'Contractor',
      v.crew_csd_number || '',
      v.crew_csd_tax_status || 'COMPLIANT',
      v.invoice_number,
      v.claimed_cost_zar,
      retentionPct,
      retentionHeld,
      netPayable,
      v.before_distance_m,
      v.after_distance_m,
      v.repair_duration_min,
      v.before_hash,
      v.after_hash,
      seal,
      v.verified_by || 'M. Nkomo (Director: Infrastructure & PMU)',
      v.verified_at || hoursAgo(12)
    );

    const ward = wards.find((w) => w.ward_number === v.ward_number);
    const waBody = buildCouncillorWhatsAppMessage(v, ward, v.certificate_number);
    insertWa.run(
      v.id,
      ward?.councillor_name || `Ward ${v.ward_number} Councillor`,
      'Ward Councillor',
      ward?.councillor_whatsapp || '+27820000000',
      v.ward_number,
      waBody,
      v.certificate_number,
      'DELIVERED_WHATSAPP',
      v.verified_at || hoursAgo(12)
    );
  }

  // Seed MFMA Audit Trail entries
  const auditEntries = [
    {
      workOrderId: 'WO-2026-1001',
      crewId: 'CONT-VAAL-01',
      actor: 'M. Nkomo',
      actorRole: 'PMU Director',
      action: 'CERTIFICATE_ISSUED',
      severity: 'SUCCESS',
      details: 'Issued CERT-MFMA-2026-0101 (R23,800) after 9m GPS lock & 95-min repair verification. Auto-sent WhatsApp proof card to Cllr. Hendrietta Botha.',
      createdAt: hoursAgo(28),
    },
    {
      workOrderId: 'WO-2026-1002',
      crewId: 'CONT-UMG-02',
      actor: 'M. Nkomo',
      actorRole: 'PMU Director',
      action: 'CERTIFICATE_ISSUED',
      severity: 'SUCCESS',
      details: 'Issued CERT-MFMA-2026-0102 (R33,200) for Rand Water bulk valve fix. Auto-sent WhatsApp proof card to Cllr. Pieter van Wyk.',
      createdAt: hoursAgo(19),
    },
    {
      workOrderId: 'WO-2026-1004',
      crewId: 'CONT-GHOST-11',
      actor: 'Proof-of-Work Engine',
      actorRole: 'Automated MFMA Gate',
      action: 'GHOST_BILLING_BLOCKED',
      severity: 'CRITICAL',
      details: 'BLOCKED INV-MCT-9914 (R48,500) by Mzanzi Civil & Tar (MAAA0641290): After-photo captured 5.8km outside 20m geofence & only 2-min repair duration.',
      createdAt: hoursAgo(6),
    },
    {
      workOrderId: 'WO-2026-1005',
      crewId: 'CONT-DUP-19',
      actor: 'Proof-of-Work Engine',
      actorRole: 'Automated MFMA Gate',
      action: 'DUPLICATE_PHOTO_BLOCKED',
      severity: 'CRITICAL',
      details: 'BLOCKED INV-HL-5541 (R34,200) by Highveld Luminaires CC (MAAA0518832): Recycled SHA-256 photo hash from already-certified Lesedi job WO-2026-1003.',
      createdAt: hoursAgo(4),
    },
    {
      workOrderId: 'WO-2026-1006',
      crewId: 'CONT-VAAL-01',
      actor: 'Bongani Ndlovu',
      actorRole: 'Contractor Foreman (Live Cam)',
      action: 'AFTER_EVIDENCE_SUBMITTED',
      severity: 'INFO',
      details: 'Submitted in-app live camera After-photo at Voortrekker St (8m from pin, 108 min duration). Held pending Completion Certificate.',
      createdAt: hoursAgo(2),
    },
    {
      workOrderId: 'WO-2026-1012',
      crewId: null,
      actor: 'Sedibeng Control Desk',
      actorRole: 'Dispatch Officer',
      action: 'FAULT_LOGGED',
      severity: 'WARNING',
      details: 'Critical 150mm main burst logged at Boipatong Clinic Rd (Ward 18). SLA: 8 hours. Awaiting subcontractor dispatch.',
      createdAt: minsAgo(35),
    },
  ];

  for (const entry of auditEntries) {
    logAudit(entry);
  }

  return true;
}

export function wipeToCleanSlate() {
  resetSchema();
  ensureDefaultUsers();

  // Remove demo sample uploads and test backup archives
  const backupsDir = path.join(path.dirname(UPLOADS_DIR), 'backups');
  for (const dir of [UPLOADS_DIR, backupsDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (file === '.gitkeep') continue;
      try {
        fs.rmSync(path.join(dir, file), { force: true, recursive: true });
      } catch {
        // ignore locked files
      }
    }
  }

  logAudit({
    actor: 'System Initializer',
    actorRole: 'Municipal Platform Setup',
    action: 'CLEAN_SLATE_INITIALIZED',
    severity: 'INFO',
    details: 'Cleared all demo data. Ready for live municipal wards, CSD contractors, officials, and work orders.',
  });

  return true;
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  if (process.argv.includes('--clean')) {
    wipeToCleanSlate();
    console.log('Database wiped to a clean 0-record municipal production slate.');
  } else {
    const forceReset = process.argv.includes('--reset');
    seedDatabase({ forceReset });
    console.log(`Database seeded successfully (reset=${forceReset}).`);
  }
}
