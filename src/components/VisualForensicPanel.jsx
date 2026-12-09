import React, { useEffect, useRef, useState } from 'react';
import {
  ScanEye,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Grid3X3,
  Layers,
  Database,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api.js';

function hexTo64Bits(hex = '') {
  const clean = String(hex || '').padEnd(16, '0').slice(0, 16);
  const bits = [];
  for (let i = 0; i < 16; i++) {
    const val = parseInt(clean[i], 16) || 0;
    bits.push((val >> 3) & 1, (val >> 2) & 1, (val >> 1) & 1, val & 1);
  }
  return bits;
}

function PhashGrid({ label, hex, compareHex = null, accent = '#003A70' }) {
  const bits = hexTo64Bits(hex);
  const otherBits = compareHex ? hexTo64Bits(compareHex) : null;

  return (
    <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-3 rounded-[2px] flex flex-col items-center gap-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[#003A70]">{label}</div>
      <div className="grid grid-cols-8 gap-0.5 p-1 bg-white border border-[#CBD5E1]">
        {bits.map((b, idx) => {
          const differs = otherBits ? b !== otherBits[idx] : false;
          return (
            <div
              key={idx}
              className="w-3.5 h-3.5"
              style={{
                backgroundColor: differs
                  ? '#0284C7'
                  : b
                  ? accent
                  : '#E2E8F0',
              }}
              title={`Bit ${idx}: ${b}${differs ? ' (Changed)' : ''}`}
            />
          );
        })}
      </div>
      <div className="font-mono text-[10px] font-bold text-[#334155] bg-white px-2 py-0.5 border border-[#DCE3EC]">
        0x{hex || '0000000000000000'}
      </div>
    </div>
  );
}

export default function VisualForensicPanel({
  workOrderId,
  beforeUrl,
  afterUrl,
  initialAudit = null,
  onAuditUpdated,
}) {
  const [audit, setAudit] = useState(initialAudit);
  const [viewMode, setViewMode] = useState('HEATMAP'); // HEATMAP | PHASH | CROSS_JOB
  const [running, setRunning] = useState(false);
  const [canvasDeltaPct, setCanvasDeltaPct] = useState(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const diffCanvasRef = useRef(null);

  useEffect(() => {
    setAudit(initialAudit);
  }, [initialAudit, workOrderId]);

  // Real Browser HTML5 Canvas Pixel-by-Pixel Structural Diff Heatmap
  useEffect(() => {
    if (!beforeUrl || !afterUrl || viewMode !== 'HEATMAP') return undefined;
    let cancelled = false;
    setCanvasReady(false);

    const loadImg = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    Promise.all([loadImg(beforeUrl), loadImg(afterUrl)])
      .then(([imgB, imgA]) => {
        if (cancelled || !diffCanvasRef.current) return;
        const W = 320;
        const H = 200;

        const cB = document.createElement('canvas');
        cB.width = W;
        cB.height = H;
        const ctxB = cB.getContext('2d');
        ctxB.drawImage(imgB, 0, 0, W, H);

        const cA = document.createElement('canvas');
        cA.width = W;
        cA.height = H;
        const ctxA = cA.getContext('2d');
        ctxA.drawImage(imgA, 0, 0, W, H);

        const dataB = ctxB.getImageData(0, 0, W, H).data;
        const dataA = ctxA.getImageData(0, 0, W, H).data;

        const outCanvas = diffCanvasRef.current;
        outCanvas.width = W;
        outCanvas.height = H;
        const ctxOut = outCanvas.getContext('2d');
        ctxOut.drawImage(imgA, 0, 0, W, H);

        const outImg = ctxOut.getImageData(0, 0, W, H);
        const out = outImg.data;

        // Analyze physical scene region (exclude top badge & bottom HUD strip)
        const yStart = Math.floor(H * 0.14);
        const yEnd = Math.floor(H * 0.84);
        let changedPixels = 0;
        let totalScenePixels = 0;

        for (let y = 0; y < H; y++) {
          const inScene = y >= yStart && y <= yEnd;
          for (let x = 0; x < W; x++) {
            const idx = (y * W + x) * 4;
            if (!inScene) {
              // Dim HUD overlays so focus stays strictly on road/pipe/light surface
              out[idx] = Math.round(out[idx] * 0.45);
              out[idx + 1] = Math.round(out[idx + 1] * 0.45);
              out[idx + 2] = Math.round(out[idx + 2] * 0.45);
              continue;
            }
            totalScenePixels += 1;
            const dr = dataA[idx] - dataB[idx];
            const dg = dataA[idx + 1] - dataB[idx + 1];
            const db = dataA[idx + 2] - dataB[idx + 2];
            const dist = Math.sqrt(dr * dr + dg * dg + db * db);

            if (dist > 34) {
              changedPixels += 1;
              const strength = Math.min(1, dist / 180);
              // Highlight physically transformed repair pixels in crisp SANRAL cyan-blue / emerald
              out[idx] = Math.round(out[idx] * (1 - strength * 0.65) + 14 * strength * 0.65);
              out[idx + 1] = Math.round(out[idx + 1] * (1 - strength * 0.55) + 195 * strength * 0.7);
              out[idx + 2] = Math.round(out[idx + 2] * (1 - strength * 0.45) + 233 * strength * 0.75);
            } else {
              // Desaturate unchanged background pixels
              const lum = Math.round(out[idx] * 0.25 + out[idx + 1] * 0.5 + out[idx + 2] * 0.25);
              out[idx] = Math.round(lum * 0.75);
              out[idx + 1] = Math.round(lum * 0.78);
              out[idx + 2] = Math.round(lum * 0.85);
            }
          }
        }

        ctxOut.putImageData(outImg, 0, 0);
        const pct = totalScenePixels ? Number(((changedPixels / totalScenePixels) * 100).toFixed(1)) : 0;
        setCanvasDeltaPct(pct);
        setCanvasReady(true);
      })
      .catch(() => {
        if (!cancelled) setCanvasReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [beforeUrl, afterUrl, viewMode]);

  const handleRunScan = async () => {
    setRunning(true);
    try {
      const res = await api.runVisualAudit(workOrderId);
      setAudit(res.visual_audit);
      onAuditUpdated?.(res.visual_audit);
    } finally {
      setRunning(false);
    }
  };

  if (!beforeUrl && !afterUrl) return null;

  const isFraud = audit?.verdict === 'VISUAL_FRAUD_DETECTED';
  const isVerified = audit?.verdict === 'VERIFIED_REPAIR_CONFIRMED';

  return (
    <div
      className={`bg-white rounded-[3px] border-2 overflow-hidden ${
        isFraud ? 'border-[#C81E1E]' : 'border-[#003A70]'
      }`}
    >
      {/* Header Strip */}
      <div
        className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white ${
          isFraud ? 'bg-[#991B1B]' : 'bg-[#003A70]'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
          <ScanEye className="w-4 h-4 text-[#93C5FD]" />
          <span>AI Visual Fraud &amp; Perceptual Photo Auditor (64-Bit pHash + Pixel Diff)</span>
        </div>

        <div className="flex items-center gap-2">
          {audit && (
            <span
              className={`font-mono text-[11px] font-black px-2 py-0.5 rounded-[2px] ${
                isFraud
                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                  : isVerified
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-slate-200 text-slate-800'
              }`}
            >
              {isFraud
                ? `VISUAL FRAUD (${audit.visual_confidence_score}/100)`
                : isVerified
                ? `REPAIR CONFIRMED (${audit.visual_confidence_score}/100)`
                : 'AWAITING AFTER PHOTO'}
            </span>
          )}
          <button
            type="button"
            disabled={running}
            onClick={handleRunScan}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold rounded-[2px] cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Scanning…' : 'Re-Run Visual Audit'}
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Top Metrics Strip */}
        {audit && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#525866]">Structural Transformation</div>
              <div
                className={`font-mono text-base font-black mt-0.5 ${
                  (audit.before_after_change_pct ?? 0) <= 12 && beforeUrl && afterUrl
                    ? 'text-[#C81E1E]'
                    : 'text-[#003A70]'
                }`}
              >
                {audit.before_after_change_pct !== null ? `${audit.before_after_change_pct}% Delta` : 'Pending'}
              </div>
              <div className="text-[10px] text-[#64748B]">
                {canvasDeltaPct !== null ? `Canvas RGB Diff: ${canvasDeltaPct}%` : 'pHash scene delta'}
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#525866]">64-Bit Hamming Distance</div>
              <div className="font-mono text-base font-black text-[#003A70] mt-0.5">
                {audit.before_after_hamming !== null ? `${audit.before_after_hamming} / 64 bits` : '—'}
              </div>
              <div className="text-[10px] text-[#64748B]">
                {audit.before_after_similarity_pct !== null
                  ? `Before/After Similarity: ${audit.before_after_similarity_pct}%`
                  : 'Requires Before & After'}
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#525866]">Closest Cross-Job Match</div>
              <div
                className={`font-mono text-base font-black mt-0.5 ${
                  audit.closest_cross_job_match && audit.closest_cross_job_match.hamming_distance <= 10
                    ? 'text-[#C81E1E]'
                    : 'text-emerald-700'
                }`}
              >
                {audit.closest_cross_job_match
                  ? `${audit.closest_cross_job_match.similarity_pct}% (${audit.closest_cross_job_match.work_order_id})`
                  : '0% (Unique)'}
              </div>
              <div className="text-[10px] text-[#64748B]">
                {audit.closest_cross_job_match
                  ? `Hamming ${audit.closest_cross_job_match.hamming_distance}/64 bits`
                  : 'No recycled matches'}
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#525866]">EXIF &amp; Editor Integrity</div>
              <div
                className={`font-mono text-xs font-black mt-1 ${
                  audit.surface_metrics?.exif_integrity?.startsWith('TAMPERED')
                    ? 'text-[#C81E1E]'
                    : 'text-emerald-700'
                }`}
              >
                {audit.surface_metrics?.exif_integrity || 'CLEAN_LIVE_SENSOR'}
              </div>
              <div className="text-[10px] text-[#64748B] mt-0.5">Photoshop / AI detector</div>
            </div>
          </div>
        )}

        {/* Visual Fraud Alerts (if triggered) */}
        {audit?.flags?.length > 0 && (
          <div className="bg-[#FEF2F2] border border-[#FECACA] border-l-4 border-l-[#C81E1E] p-3 space-y-1.5 text-xs">
            {audit.flags.map((f, idx) => (
              <div key={idx} className="flex items-start gap-2 text-[#991B1B]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#C81E1E]" />
                <div>
                  <span className="font-extrabold">[{f.code}] {f.title}:</span> {f.detail}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Mode Switcher */}
        {beforeUrl && afterUrl && (
          <>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#DCE3EC] pb-2">
              {[
                { id: 'HEATMAP', label: 'Pixel-Diff Repair Heatmap', icon: Layers },
                { id: 'GEMINI', label: 'Gemini Vision Civil Inspector', icon: ScanEye },
                { id: 'PHASH', label: '64-Bit Perceptual Hash Matrix', icon: Grid3X3 },
                { id: 'CROSS_JOB', label: 'Cross-Job Recycled Photo Scan', icon: Database },
              ].map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-[2px] border cursor-pointer transition ${
                      active
                        ? 'bg-[#003A70] text-white border-[#003A70]'
                        : 'bg-[#F8FAFC] text-[#334155] hover:bg-[#EDF4FA] border-[#DCE3EC]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {viewMode === 'HEATMAP' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-7 relative bg-[#0F172A] rounded-[2px] overflow-hidden border border-[#CBD5E1]">
                  <canvas
                    ref={diffCanvasRef}
                    className="w-full aspect-[16/10] block object-cover"
                  />
                  <div className="absolute top-2 left-2 bg-[#003A70]/90 text-white font-mono text-[10px] font-bold px-2 py-0.5">
                    LIVE CANVAS PIXEL-DIFF HEATMAP
                  </div>
                  {canvasReady && (
                    <div
                      className={`absolute bottom-2 right-2 font-mono text-[10px] font-bold px-2 py-0.5 ${
                        (canvasDeltaPct ?? 0) < 3
                          ? 'bg-[#C81E1E] text-white'
                          : 'bg-emerald-700 text-white'
                      }`}
                    >
                      {canvasDeltaPct}% Scene Pixels Transformed
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 space-y-2.5 text-xs">
                  <div className="font-bold text-[#003A70] flex items-center gap-1.5">
                    {isFraud ? (
                      <AlertTriangle className="w-4 h-4 text-[#C81E1E]" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    )}
                    <span>Forensic Interpretation</span>
                  </div>
                  <p className="text-[#475569] leading-relaxed">
                    Bright cyan/emerald regions indicate physical surface changes between the <b>BEFORE</b> and <b>AFTER</b> captures (e.g. asphalt compaction, stainless pipe clamp installation, or LED illumination). Unchanged areas are dimmed.
                  </p>
                  <div className="bg-[#EDF4FA] border border-[#C8DDF0] p-2.5 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#334155]">Texture Restoration Score</span>
                      <span className="font-mono font-bold text-[#003A70]">
                        {audit?.surface_metrics?.texture_restoration_pct ?? 0}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#334155]">Canvas RGB Surface Delta</span>
                      <span className="font-mono font-bold text-[#003A70]">
                        {canvasDeltaPct !== null ? `${canvasDeltaPct}%` : 'Computing…'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#334155]">Unfixed-Scene Protection</span>
                      <span className={`font-mono font-bold ${isFraud ? 'text-[#C81E1E]' : 'text-emerald-700'}`}>
                        {isFraud ? 'BLOCKED ✕' : 'PASSED ✓'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {viewMode === 'GEMINI' && (
              <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-4 space-y-3 text-xs">
                {(() => {
                  const gm = audit?.gemini_multimodal;
                  if (!gm) {
                    return <p className="text-[#525866]">Click &quot;Re-Run Visual Audit&quot; to execute Gemini Multimodal Civil Inspection.</p>;
                  }
                  const gradeBad = gm.workmanship_grade === 'F_UNFIXED_OR_FAKE';
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EC] pb-2.5">
                        <div>
                          <div className="font-bold text-[#003A70] flex items-center gap-1.5">
                            <ScanEye className="w-4 h-4 text-[#0066B3]" />
                            <span>{gm.provider} ({gm.model})</span>
                          </div>
                          <div className="font-mono text-[10px] text-[#64748B] mt-0.5">
                            Engine Mode: <b>{gm.mode}</b> • Lighting &amp; Angle-Invariant Semantic Check
                          </div>
                        </div>
                        <span
                          className={`font-mono text-xs font-black px-2.5 py-1 border rounded-[2px] ${
                            gradeBad
                              ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                          }`}
                        >
                          GRADE: {gm.workmanship_grade} ({gm.confidence_pct}%)
                        </span>
                      </div>

                      <p className="text-[#1E293B] bg-white border border-[#DCE3EC] p-3 leading-relaxed">
                        <b>Civil Engineering Finding:</b> {gm.lighting_angle_invariant_notes}
                      </p>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold uppercase text-[#525866]">
                          COLTO / SANS Surface Remediation Checklist
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {(gm.surface_checklist || []).map((c, idx) => (
                            <div
                              key={idx}
                              className={`p-2.5 border rounded-[2px] flex items-start gap-2 ${
                                c.passed
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                              }`}
                            >
                              {c.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 text-[#C81E1E] shrink-0 mt-0.5" />
                              )}
                              <span className="text-[11px] font-semibold">{c.item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {viewMode === 'PHASH' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <PhashGrid
                    label="BEFORE 64-Bit Perceptual Hash"
                    hex={audit?.before_phash}
                    accent="#003A70"
                  />
                  <PhashGrid
                    label="AFTER 64-Bit Perceptual Hash (Blue = Transformed Bits)"
                    hex={audit?.after_phash}
                    compareHex={audit?.before_phash}
                    accent="#0F172A"
                  />
                </div>
                <p className="text-[11px] text-[#525866] bg-[#F8FAFC] border border-[#DCE3EC] p-2.5">
                  Unlike SHA-256 (which changes completely if a contractor crops 1 pixel or takes a screenshot), this 64-bit Perceptual SimHash encodes the underlying road/pipe/light geometry. Blue squares show bits that physically transformed from broken to repaired (<b>{audit?.before_after_hamming ?? 0} / 64 bits changed</b>).
                </p>
              </div>
            )}

            {viewMode === 'CROSS_JOB' && (
              <div className="bg-[#F8FAFC] border border-[#DCE3EC] p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#003A70] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#0066B3]" />
                    Municipal-Wide Recycled &amp; Cropped Photo Scan
                  </span>
                  <span className="font-mono text-[10px] text-[#525866]">Threshold: ≤ 10/64 Hamming bits = BLOCKED</span>
                </div>
                {audit?.closest_cross_job_match ? (
                  <div
                    className={`p-3 border rounded-[2px] flex flex-wrap items-center justify-between gap-2 ${
                      audit.closest_cross_job_match.hamming_distance <= 10
                        ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    }`}
                  >
                    <div>
                      <div className="font-bold">
                        Closest Registry Match: {audit.closest_cross_job_match.work_order_id} ({audit.closest_cross_job_match.street_address})
                      </div>
                      <div className="text-[11px] mt-0.5">
                        {audit.closest_cross_job_match.hamming_distance <= 10
                          ? 'CRITICAL: Perceptual fingerprint collision detected — photo was recycled from another municipal claim!'
                          : 'PASS: Visually distinct from all other work orders in the municipal registry.'}
                      </div>
                    </div>
                    <div className="font-mono text-right">
                      <div className="text-sm font-black">{audit.closest_cross_job_match.similarity_pct}% Match</div>
                      <div className="text-[10px]">
                        Hamming {audit.closest_cross_job_match.hamming_distance}/64 bits
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[#525866]">No other work orders with completed proof photos to compare yet.</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
