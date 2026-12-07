import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Rotate3d, Radio, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { formatZar } from '../api.js';

export default function DigitalTwin3D({
  workOrders = [],
  crews = [],
  summary,
  onSelectWorkOrder,
}) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [playing, setPlaying] = useState(true);
  const [timePhase, setTimePhase] = useState(100);
  const [activeLayer, setActiveLayer] = useState('ALL');

  const timePhaseRef = useRef(timePhase);
  const layerRef = useRef(activeLayer);
  const tiltRef = useRef(tilt);

  useEffect(() => { timePhaseRef.current = timePhase; }, [timePhase]);
  useEffect(() => { layerRef.current = activeLayer; }, [activeLayer]);
  useEffect(() => { tiltRef.current = tilt; }, [tilt]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setTimePhase((prev) => (prev >= 100 ? 15 : Number((prev + 0.35).toFixed(1))));
    }, 90);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let tick = 0;

    const nodes = workOrders.slice(0, 12).map((wo, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const gx = -1.65 + col * 1.1 + ((idx % 2) * 0.16 - 0.08);
      const gy = -0.95 + row * 0.92 + ((idx % 3) * 0.1 - 0.05);
      return {
        wo,
        gx,
        gy,
        isFraud: wo.status === 'FLAGGED_FRAUD',
        isVerified: wo.status === 'VERIFIED',
        appearAt: (idx / Math.max(1, workOrders.length)) * 72,
      };
    });

    const buildings = [
      { x: -2.45, y: -1.75, bw: 0.42, bh: 0.38, h3d: 0.78, accent: '#FFB81C' },
      { x: -1.85, y: -1.9, bw: 0.36, bh: 0.36, h3d: 0.55 },
      { x: -0.35, y: -1.85, bw: 0.62, bh: 0.44, h3d: 1.15, accent: '#FFB81C', tower: true },
      { x: 0.48, y: -1.8, bw: 0.38, bh: 0.34, h3d: 0.68 },
      { x: 1.65, y: -1.68, bw: 0.46, bh: 0.42, h3d: 0.92, accent: '#4ADE80' },
      { x: 2.25, y: -1.2, bw: 0.36, bh: 0.38, h3d: 0.58 },
      { x: -2.4, y: 1.25, bw: 0.44, bh: 0.36, h3d: 0.52 },
      { x: -1.25, y: 1.45, bw: 0.38, bh: 0.34, h3d: 0.46 },
      { x: 0.85, y: 1.42, bw: 0.42, bh: 0.36, h3d: 0.62 },
      { x: 1.95, y: 1.28, bw: 0.5, bh: 0.4, h3d: 0.76, accent: '#FFB81C' },
    ];

    const project = (x, y, z, w, h, rotShift) => {
      const angle = 0.62 + rotShift * 0.14;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rx = x * cos - y * sin;
      const ry = x * sin + y * cos;
      const scale = Math.min(w, h) * 0.225;
      const sx = w * 0.53 + rx * scale * 1.42;
      const sy = h * 0.58 + ry * scale * 0.62 - z * scale * 0.75;
      return { sx, sy };
    };

    const draw = () => {
      tick += 0.024;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;

      // Rich South African Emerald Twilight Atmospheric Backdrop
      const bgGrad = ctx.createRadialGradient(w * 0.53, h * 0.48, 25, w * 0.53, h * 0.55, w * 0.72);
      bgGrad.addColorStop(0, '#005A32');
      bgGrad.addColorStop(0.45, '#00351D');
      bgGrad.addColorStop(1, '#00170C');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const rotShift = (tiltRef.current.ry || 0) * 0.045 + Math.sin(tick * 0.28) * 0.09;
      const phase = timePhaseRef.current;

      // 1. Elevated 3D Ground Slab / Platform Base
      const slab = [
        project(-2.85, -2.35, -0.14, w, h, rotShift),
        project(2.85, -2.35, -0.14, w, h, rotShift),
        project(2.85, 2.35, -0.14, w, h, rotShift),
        project(-2.85, 2.35, -0.14, w, h, rotShift),
      ];
      ctx.fillStyle = 'rgba(0, 32, 18, 0.75)';
      ctx.strokeStyle = 'rgba(200, 155, 60, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(slab[0].sx, slab[0].sy);
      slab.slice(1).forEach((p) => ctx.lineTo(p.sx, p.sy));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. 3D Isometric Arterial Grid (Roads + Water Grid)
      for (let i = -2.7; i <= 2.7; i += 0.675) {
        const a = project(i, -2.25, 0, w, h, rotShift);
        const b = project(i, 2.25, 0, w, h, rotShift);
        ctx.strokeStyle = 'rgba(255, 184, 28, 0.16)';
        ctx.lineWidth = Math.abs(i) < 0.1 ? 2.2 : 1;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();

        const c = project(-2.7, i * 0.82, 0, w, h, rotShift);
        const d = project(2.7, i * 0.82, 0, w, h, rotShift);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.lineWidth = Math.abs(i) < 0.1 ? 2.2 : 1;
        ctx.beginPath();
        ctx.moveTo(c.sx, c.sy);
        ctx.lineTo(d.sx, d.sy);
        ctx.stroke();
      }

      // 3. Rotating 3D Municipal Radar Sweep on Ground Plane
      const center = project(0, 0, 0.01, w, h, rotShift);
      const sweepAngle = tick * 0.75;
      const sweepEnd = project(Math.cos(sweepAngle) * 2.4, Math.sin(sweepAngle) * 2.0, 0.01, w, h, rotShift);
      const sweepPrev = project(Math.cos(sweepAngle - 0.35) * 2.4, Math.sin(sweepAngle - 0.35) * 2.0, 0.01, w, h, rotShift);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
      ctx.beginPath();
      ctx.moveTo(center.sx, center.sy);
      ctx.lineTo(sweepPrev.sx, sweepPrev.sy);
      ctx.lineTo(sweepEnd.sx, sweepEnd.sy);
      ctx.closePath();
      ctx.fill();

      // 4. Flowing Cyan Subsurface Water-Main Pulses (when ALL or WATER)
      if (layerRef.current === 'ALL' || layerRef.current === 'WATER') {
        for (let p = 0; p < 10; p++) {
          const flow = ((tick * 1.1 + p * 0.65) % 5.2) - 2.6;
          const pt = project(flow, -0.55 + (p % 3) * 0.65, -0.05, w, h, rotShift);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Extruded 3D South African Civic Buildings with Lit Architectural Windows
      buildings.forEach((b) => {
        const p0 = project(b.x, b.y, 0, w, h, rotShift);
        const p1 = project(b.x + b.bw, b.y, 0, w, h, rotShift);
        const p2 = project(b.x + b.bw, b.y + b.bh, 0, w, h, rotShift);
        const p3 = project(b.x, b.y + b.bh, 0, w, h, rotShift);
        const t0 = project(b.x, b.y, b.h3d, w, h, rotShift);
        const t1 = project(b.x + b.bw, b.y, b.h3d, w, h, rotShift);
        const t2 = project(b.x + b.bw, b.y + b.bh, b.h3d, w, h, rotShift);
        const t3 = project(b.x, b.y + b.bh, b.h3d, w, h, rotShift);

        // Right dark face
        ctx.fillStyle = 'rgba(0, 46, 25, 0.9)';
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(t1.sx, t1.sy);
        ctx.closePath(); ctx.fill();

        // Left lit face
        ctx.fillStyle = 'rgba(0, 86, 48, 0.85)';
        ctx.beginPath();
        ctx.moveTo(p3.sx, p3.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(t3.sx, t3.sy);
        ctx.closePath(); ctx.fill();

        // Glowing architectural floor lines on tower
        if (b.tower) {
          for (let fl = 0.2; fl < b.h3d; fl += 0.22) {
            const la = project(b.x, b.y + b.bh, fl, w, h, rotShift);
            const lb = project(b.x + b.bw, b.y + b.bh, fl, w, h, rotShift);
            ctx.strokeStyle = 'rgba(255, 184, 28, 0.45)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(la.sx, la.sy);
            ctx.lineTo(lb.sx, lb.sy);
            ctx.stroke();
          }
        }

        // Roof cap
        ctx.fillStyle = b.tower ? 'rgba(20, 138, 82, 0.95)' : 'rgba(12, 114, 66, 0.9)';
        ctx.strokeStyle = b.accent || 'rgba(255, 184, 28, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(t0.sx, t0.sy); ctx.lineTo(t1.sx, t1.sy); ctx.lineTo(t2.sx, t2.sy); ctx.lineTo(t3.sx, t3.sy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });

      // 6. Animated 4D Fleet Repair Vehicles cruising corridors with glowing trails
      for (let v = 0; v < Math.max(6, crews.length); v++) {
        const lane = -1.6 + (v % 4) * 1.02;
        const speed = 0.55 + (v % 3) * 0.2;
        const progress = ((tick * speed + v * 1.45 + phase * 0.03) % 5.0) - 2.5;
        const pos = v % 2 === 0
          ? project(progress, lane * 0.78, 0.06, w, h, rotShift)
          : project(lane, progress * 0.82, 0.06, w, h, rotShift);
        const tail = v % 2 === 0
          ? project(progress - 0.28, lane * 0.78, 0.06, w, h, rotShift)
          : project(lane, (progress - 0.28) * 0.82, 0.06, w, h, rotShift);

        ctx.strokeStyle = 'rgba(255, 184, 28, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(tail.sx, tail.sy);
        ctx.lineTo(pos.sx, pos.sy);
        ctx.stroke();

        ctx.fillStyle = '#FFB81C';
        ctx.shadowColor = '#FFB81C';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 7. 3D Holographic Work Order Pillars, 20m Geofence Rings & Red Spoof Laser Arcs
      nodes.forEach((n, idx) => {
        if (phase < n.appearAt) return;
        const filter = layerRef.current;
        if (filter === 'ROADS' && n.wo.category !== 'POTHOLE') return;
        if (filter === 'WATER' && n.wo.category !== 'WATER_LEAK') return;
        if (filter === 'LIGHTING' && n.wo.category !== 'STREETLIGHT') return;
        if (filter === 'FRAUD' && !n.isFraud) return;

        const base = project(n.gx, n.gy, 0, w, h, rotShift);
        const pillarH = n.isFraud ? 1.05 : n.isVerified ? 0.76 : 0.52;
        const top = project(n.gx, n.gy, pillarH + Math.sin(tick * 2.2 + idx) * 0.06, w, h, rotShift);

        const color = n.isFraud
          ? '#EF4444'
          : n.isVerified
          ? '#4ADE80'
          : n.wo.category === 'WATER_LEAK'
          ? '#38BDF8'
          : n.wo.category === 'STREETLIGHT'
          ? '#FFB81C'
          : '#F59E0B';

        // Double concentric pulsing 20m GPS Geofence Ring
        const pulse = (tick * 0.75 + idx * 0.35) % 1;
        ctx.strokeStyle = color;
        ctx.globalAlpha = 1 - pulse;
        ctx.lineWidth = n.isFraud ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.ellipse(base.sx, base.sy, 10 + pulse * 24, 5 + pulse * 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Vertical Holographic Light Pillar
        const grad = ctx.createLinearGradient(base.sx, base.sy, top.sx, top.sy);
        grad.addColorStop(0, color);
        grad.addColorStop(1, '#FFFFFF');
        ctx.strokeStyle = grad;
        ctx.lineWidth = n.isFraud ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(base.sx, base.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();

        // Floating 3D Octahedron Beacon
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(top.sx, top.sy - 8);
        ctx.lineTo(top.sx + 6.5, top.sy);
        ctx.lineTo(top.sx, top.sy + 8);
        ctx.lineTo(top.sx - 6.5, top.sy);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // 3D Crimson Spoof Arc showing Ghost-Contractor caught kilometres outside 20m geofence
        if (n.isFraud) {
          const spoofOrigin = project(n.gx + 1.45, n.gy - 0.88, 0.06, w, h, rotShift);
          const ctrl = project(n.gx + 0.72, n.gy - 0.44, 1.58, w, h, rotShift);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.92)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(base.sx, base.sy);
          ctx.quadraticCurveTo(ctrl.sx, ctrl.sy, spoofOrigin.sx, spoofOrigin.sy);
          ctx.stroke();
          ctx.setLineDash([]);

          const t = (tick * 0.95 + idx * 0.4) % 1;
          const ax = (1 - t) * (1 - t) * base.sx + 2 * (1 - t) * t * ctrl.sx + t * t * spoofOrigin.sx;
          const ay = (1 - t) * (1 - t) * base.sy + 2 * (1 - t) * t * ctrl.sy + t * t * spoofOrigin.sy;
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = '#EF4444';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(ax, ay, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, [workOrders, crews]);

  const handleMouseMove = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 10).toFixed(2)), ry: Number((x * 15).toFixed(2)) });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });
  const kpis = summary?.kpis || {};
  const spotlightFraud = workOrders.find((w) => w.status === 'FLAGGED_FRAUD');
  const spotlightVerified = workOrders.find((w) => w.status === 'VERIFIED');

  return (
    <div className="mb-5 border-2 border-[#005A32] bg-[#00170C] text-white overflow-hidden relative shadow-md">
      {/* Top HUD Bar */}
      <div className="relative z-20 px-4 py-2.5 border-b border-[#1E6B47] bg-[#002213] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="keep-circle w-2.5 h-2.5 rounded-full bg-[#4ADE80] animate-ping" />
          <span className="font-mono font-bold tracking-wider text-[#FFB81C] uppercase">
            4D Municipal Infrastructure Digital Twin
          </span>
          <span className="hidden md:inline text-[#9BC4AE] font-mono text-[11px]">
            • Move Cursor to Orbit 3D City • 60fps Live 20m GPS Telemetry
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'ALL', label: 'All Layers' },
            { id: 'ROADS', label: 'Roads' },
            { id: 'WATER', label: 'Water Grid' },
            { id: 'LIGHTING', label: 'Streetlights' },
            { id: 'FRAUD', label: 'Spoof Arcs' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setActiveLayer(l.id)}
              className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border ${
                activeLayer === l.id
                  ? 'bg-[#FFB81C] text-[#111111] border-[#FFB81C]'
                  : 'bg-[#00351D] text-[#DCECE3] border-[#2C7A56] hover:bg-[#004A29]'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 3D Perspective Stage */}
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        className="relative z-10 h-[320px] sm:h-[360px] w-full overflow-hidden"
        style={{ perspective: '1100px' }}
      >
        <div
          className="w-full h-full transition-transform duration-150 ease-out"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        {/* Left Floating 3D Command Overlay */}
        <div className="absolute top-4 left-4 z-20 max-w-xs space-y-2.5">
          <div className="bg-[#001F11]/88 backdrop-blur-xs border-l-4 border-l-[#FFB81C] border border-[#2C7A56] p-3">
            <div className="text-[10px] font-mono font-bold uppercase text-[#FFB81C] flex items-center gap-1.5">
              <Rotate3d className="w-3.5 h-3.5" /> Interactive 3D / 4D Telemetry
            </div>
            <h2 className="font-gov-serif text-base font-black text-white mt-1 leading-snug">
              Live District &amp; SOE Verification Twin
            </h2>
            <p className="text-[11px] text-[#CBE2D5] mt-1">
              Monitoring <b>{kpis.total_orders || 12} work orders</b> &amp; <b>{kpis.total_crews_count || 6} fleet crews</b> with animated 20m geofence beacons and spoof interception arcs.
            </p>
          </div>

          {spotlightFraud && (
            <button
              type="button"
              onClick={() => onSelectWorkOrder?.(spotlightFraud)}
              className="w-full text-left bg-[#4C0D0D]/92 hover:bg-[#661212] backdrop-blur-xs border-l-4 border-l-[#EF4444] border border-[#991B1B] p-2.5 cursor-pointer transition"
            >
              <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#FCA5A5]">
                <span className="flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> SPOOF ARC INTERCEPTED
                </span>
                <span>{formatZar(spotlightFraud.claimed_cost_zar)}</span>
              </div>
              <div className="text-xs font-bold text-white mt-0.5 truncate">
                {spotlightFraud.id} — {spotlightFraud.suburb} (5.8km off-site)
              </div>
            </button>
          )}
        </div>

        {/* Right Floating 3D Live Verification Badge */}
        {spotlightVerified && (
          <div className="hidden md:block absolute top-4 right-4 z-20 max-w-[240px]">
            <button
              type="button"
              onClick={() => onSelectWorkOrder?.(spotlightVerified)}
              className="w-full text-left bg-[#002B18]/92 hover:bg-[#003D22] backdrop-blur-xs border-l-4 border-l-[#4ADE80] border border-[#2C7A56] p-3 cursor-pointer transition"
            >
              <div className="text-[10px] font-mono font-bold text-[#4ADE80] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> CERTIFIED 20m LOCK
              </div>
              <div className="text-xs font-bold text-white mt-1 truncate">{spotlightVerified.title}</div>
              <div className="text-[10px] font-mono text-[#B7D6C4] mt-0.5">
                {spotlightVerified.certificate_number} • GPS {spotlightVerified.after_distance_m}m ✓
              </div>
            </button>
          </div>
        )}

        {/* Bottom 4D Time-Lapse Scrubber Bar */}
        <div className="absolute bottom-3 left-4 right-4 z-20 bg-[#001A0E]/92 backdrop-blur-xs border border-[#2C7A56] px-3.5 py-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FFB81C] hover:bg-[#E5A412] text-[#111111] text-[11px] font-extrabold cursor-pointer shrink-0"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause 4D' : 'Play 4D'}
          </button>

          <div className="flex-1 flex items-center gap-2.5 min-w-[180px]">
            <span className="font-mono text-[10px] text-[#9BC4AE] shrink-0">T-24H</span>
            <input
              type="range"
              min={5}
              max={100}
              value={timePhase}
              onChange={(e) => {
                setPlaying(false);
                setTimePhase(Number(e.target.value));
              }}
              className="w-full accent-[#FFB81C] cursor-pointer"
              aria-label="4D Service Delivery Time Scrubber"
            />
            <span className="font-mono text-[10px] font-bold text-[#4ADE80] shrink-0 flex items-center gap-1">
              <Radio className="w-3 h-3" />
              {timePhase >= 96 ? 'LIVE NOW' : `T-${Math.max(1, Math.round((100 - timePhase) * 0.24))}H`}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-[10px] font-mono text-[#CBE2D5]">
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#4ADE80] inline-block" /> Certified</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#38BDF8] inline-block" /> Water Flow</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#FFB81C] inline-block" /> Fleet Active</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#EF4444] inline-block" /> Spoof Arc</span>
          </div>
        </div>
      </div>
    </div>
  );
}
