import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  MapPin,
  Wifi,
  WifiOff,
  CheckCircle2,
  ShieldAlert,
  UploadCloud,
  Navigation,
  Wrench,
  RefreshCw,
  AlertTriangle,
  Copy,
  Lock,
  Globe,
  Clock,
  ShieldOff,
  PenTool,
  Calculator,
  Trash2,
} from 'lucide-react';
import {
  api,
  setCrewSession,
  CATEGORY_META,
  STATUS_META,
  FIELD_LANGUAGES,
  BOQ_RATE_CARD,
  formatZar,
  haversineMetersClient,
} from '../api.js';

const OFFLINE_QUEUE_KEY = 'batho_pele_offline_evidence_queue_v2';
const GEOFENCE_LIMIT = 20;

const FIELD_ACTIVE_STATUSES = ['DISPATCHED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'FLAGGED_FRAUD', 'REJECTED'];

export default function FieldCrewMobile({ workOrders = [], crews = [], productionLockout = false, onRefresh }) {
  const activeCrews = crews.filter((c) => c.status !== 'SUSPENDED');
  const firstCrewWithJobs = activeCrews.find((c) =>
    workOrders.some((wo) => wo.assigned_crew_id === c.id && FIELD_ACTIVE_STATUSES.includes(wo.status))
  );
  const [selectedCrewId, setSelectedCrewId] = useState(
    firstCrewWithJobs?.id || activeCrews[0]?.id || 'CONT-VAAL-01'
  );
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [lang, setLang] = useState('EN'); // EN | ZU | ST | AF | ICONS

  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Live In-App Camera Stream (NO gallery file input allowed!)
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Capture & Anti-Fraud state
  const [stage, setStage] = useState('BEFORE');
  const [gps, setGps] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [fraudTestMode, setFraudTestMode] = useState(false);
  const [simulateDuplicate, setSimulateDuplicate] = useState(false);
  const [simulateFastRush, setSimulateFastRush] = useState(false);
  const [simulateNoRepair, setSimulateNoRepair] = useState(false);
  const [simulateCroppedDuplicate, setSimulateCroppedDuplicate] = useState(false);
  const [materials, setMaterials] = useState('1.8 tons hot-mix asphalt, bitumen tack coat, roller compaction');
  const [claimedCost, setClaimedCost] = useState('');
  const [boqQty, setBoqQty] = useState({});
  const [showBoqCalc, setShowBoqCalc] = useState(false);
  const sigCanvasRef = useRef(null);
  const sigDrawingRef = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [foremanPin, setForemanPin] = useState(productionLockout ? '' : '202600');
  const [foremanSession, setForemanSession] = useState(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');

  const handleForemanLogin = async (e) => {
    e.preventDefault();
    if (!selectedCrewId || !foremanPin.trim()) return;
    setPinLoading(true);
    setPinError('');
    try {
      const res = await api.crewLogin(selectedCrewId, foremanPin.trim());
      if (res?.token && res?.user) {
        setCrewSession({ token: res.token });
        setForemanSession(res.user);
      }
    } catch (err) {
      setPinError(err.message || 'Invalid 6-digit Foreman PIN.');
    } finally {
      setPinLoading(false);
    }
  };

  const handleSelectCrew = (nextCrewId) => {
    setSelectedCrewId(nextCrewId);
    setSelectedOrderId(null);
    setForemanSession(null);
    setCrewSession({ token: '' });
    setPinError('');
  };

  const t = FIELD_LANGUAGES[lang] || FIELD_LANGUAGES.EN;

  useEffect(() => {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks()?.forEach((tr) => tr.stop());
    };
  }, []);

  const currentCrew = crews.find((c) => c.id === selectedCrewId) || activeCrews[0];
  const crewOrders = workOrders.filter(
    (wo) => wo.assigned_crew_id === selectedCrewId && FIELD_ACTIVE_STATUSES.includes(wo.status)
  );
  const activeOrder =
    crewOrders.find((wo) => wo.id === selectedOrderId) ||
    crewOrders[0] ||
    null;

  useEffect(() => {
    if (!activeOrder) return;
    setSelectedOrderId(activeOrder.id);
    setStage(activeOrder.before_photo_url ? 'AFTER' : 'BEFORE');
    setClaimedCost(String(activeOrder.estimated_cost_zar || 18500));
    setGps(null);
    setPhotoPreview(null);
    setSimulateDuplicate(false);
    setSimulateFastRush(false);
    setSimulateNoRepair(false);
    setSimulateCroppedDuplicate(false);
    setBoqQty({});
    setHasSignature(false);
    setFeedback(null);
    stopCamera();
  }, [activeOrder?.id, selectedCrewId]);

  const rateItems = BOQ_RATE_CARD[activeOrder?.category] || BOQ_RATE_CARD.POTHOLE;

  const updateBoqItemQty = (itemCode, delta) => {
    setBoqQty((prev) => {
      const nextVal = Math.max(0, (prev[itemCode] || 0) + delta);
      const next = { ...prev, [itemCode]: nextVal };
      const chosen = rateItems.filter((it) => (next[it.code] || 0) > 0);
      if (chosen.length > 0) {
        const total = chosen.reduce((s, it) => s + it.rate_zar * (next[it.code] || 0), 0);
        setClaimedCost(String(total));
        setMaterials(chosen.map((it) => `${next[it.code]}x ${it.name} (${it.code})`).join(', '));
      }
      return next;
    });
  };

  const getSigPoint = (e) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handleSigPointerDown = (e) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    const ctx = canvas.getContext('2d');
    const pt = getSigPoint(e);
    ctx.strokeStyle = '#003A70';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    sigDrawingRef.current = true;
    setHasSignature(true);
  };

  const handleSigPointerMove = (e) => {
    if (!sigDrawingRef.current || !sigCanvasRef.current) return;
    const ctx = sigCanvasRef.current.getContext('2d');
    const pt = getSigPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleSigPointerUp = () => {
    sigDrawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSignature(false);
  };

  const stopCamera = () => {
    streamRef.current?.getTracks()?.forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const startLiveCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('No physical webcam detected. Use "Live Sensor Capture" below (gallery uploads remain blocked).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 }, height: { ideal: 600 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Camera permission denied or no webcam available. Use "Live Sensor Capture" below.');
    }
  };

  const captureFromLiveVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 500;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, 800, 500);

    // Burn tamper-evident GPS + Timestamp HUD onto live capture
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(0, 430, 800, 70);
    ctx.fillStyle = stage === 'BEFORE' ? '#f59e0b' : '#10b981';
    ctx.fillRect(0, 430, 800, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(
      `LIVE IN-APP CAM • ${activeOrder?.id} (${stage}) • GPS: ${gps ? `${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)}` : 'PENDING'}`,
      16,
      458
    );
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px monospace';
    ctx.fillText(
      `CAPTURED: ${new Date().toLocaleString('en-ZA')} SAST • NO GALLERY UPLOAD`,
      16,
      484
    );

    setPhotoPreview(canvas.toDataURL('image/jpeg', 0.88));
    stopCamera();
  };

  const distanceToFault =
    activeOrder && gps ? haversineMetersClient(activeOrder.lat, activeOrder.lng, gps.lat, gps.lng) : null;
  const isWithin20m = distanceToFault !== null && distanceToFault <= GEOFENCE_LIMIT;

  const minRepairMin = activeOrder?.min_repair_minutes || 15;
  const elapsedSinceBeforeMin = activeOrder?.before_captured_at
    ? Math.max(0, Math.round((Date.now() - new Date(activeOrder.before_captured_at).getTime()) / 60000))
    : null;
  const meetsTimeWindow =
    stage === 'BEFORE' || (elapsedSinceBeforeMin !== null && elapsedSinceBeforeMin >= minRepairMin);

  const lockRealDeviceGps = () => {
    if (!navigator.geolocation) {
      setFeedback({ type: 'error', text: 'Device GPS unavailable in browser. Use 20m Site GPS lock below.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, mode: 'DEVICE_GPS' });
        setFeedback({ type: 'info', text: 'Real device GPS coordinates locked.' });
      },
      () => {
        setFeedback({ type: 'error', text: 'Device GPS denied/unavailable on desktop. Use "Lock 20m Site GPS" to test.' });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const lockOnSite20mGps = () => {
    if (!activeOrder) return;
    setGps({
      lat: Number((activeOrder.lat + 0.00005).toFixed(6)),
      lng: Number((activeOrder.lng - 0.00004).toFixed(6)),
      mode: 'ON_SITE_20M',
    });
    setFeedback({ type: 'info', text: 'Live GPS locked ~7m from fault pin (Passes strict ≤20m geofence ✓).' });
  };

  const lockSpoofedGps = () => {
    if (!activeOrder) return;
    setFraudTestMode(true);
    setGps({
      lat: Number((activeOrder.lat + 0.042).toFixed(6)),
      lng: Number((activeOrder.lng + 0.036).toFixed(6)),
      mode: 'SPOOFED_REMOTE',
    });
    setFeedback({
      type: 'warning',
      text: 'Anti-Fraud Test Active: GPS simulated 5.8km outside 20m geofence. Submit to verify automatic billing freeze.',
    });
  };

  const handleSubmitEvidence = async (e) => {
    e.preventDefault();
    if (!activeOrder) return;
    if (!gps) {
      setFeedback({ type: 'error', text: 'GPS lock is mandatory before submitting evidence.' });
      return;
    }

    // Strict client-side lock unless explicitly testing the server anti-fraud engine
    if (!fraudTestMode && !isWithin20m) {
      setFeedback({
        type: 'fraud',
        text: `LOCKED: You are ${distanceToFault}m away from the fault pin. Must be within ${GEOFENCE_LIMIT}m to submit.`,
      });
      return;
    }
    if (!fraudTestMode && stage === 'AFTER' && !meetsTimeWindow) {
      setFeedback({
        type: 'fraud',
        text: `LOCKED: Minimum repair duration is ${minRepairMin} mins (elapsed: ${elapsedSinceBeforeMin ?? 0} mins).`,
      });
      return;
    }

    const captureTimestamp =
      simulateFastRush && activeOrder.before_captured_at
        ? new Date(new Date(activeOrder.before_captured_at).getTime() + 2 * 60000).toISOString()
        : new Date().toISOString();

    const boqItemsPayload = rateItems
      .filter((it) => (boqQty[it.code] || 0) > 0)
      .map((it) => ({ ...it, qty: boqQty[it.code], subtotal_zar: it.rate_zar * boqQty[it.code] }));

    const sigDataUrl =
      stage === 'AFTER' && hasSignature && sigCanvasRef.current
        ? sigCanvasRef.current.toDataURL('image/png')
        : undefined;

    const payload = {
      workOrderId: activeOrder.id,
      stage,
      lat: gps.lat,
      lng: gps.lng,
      captured_at: captureTimestamp,
      photo_data_url: photoPreview || undefined,
      capture_source: 'IN_APP_LIVE_CAMERA',
      simulate_camera: !photoPreview,
      simulate_duplicate_hash: simulateDuplicate,
      simulate_no_repair: simulateNoRepair,
      simulate_cropped_duplicate: simulateCroppedDuplicate,
      materials_used: materials,
      claimed_cost_zar: stage === 'AFTER' ? Number(claimedCost) : undefined,
      crew_id: selectedCrewId,
      boq_items: stage === 'AFTER' && boqItemsPayload.length > 0 ? boqItemsPayload : undefined,
      foreman_signature_data_url: sigDataUrl,
    };

    if (offlineMode) {
      setOfflineQueue((prev) => [...prev, { ...payload, queuedAt: new Date().toISOString() }]);
      setFeedback({
        type: 'info',
        text: `Saved ${stage} live-cam packet offline. Will upload with original GPS & timestamp when signal returns.`,
      });
      setPhotoPreview(null);
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitEvidence(activeOrder.id, payload);
      await onRefresh();

      if (res.evaluation?.autoFlagFraud) {
        setFeedback({
          type: 'fraud',
          text: `CERTIFICATE & PAYOUT BLOCKED: ${res.evaluation.flags.map((f) => f.title).join(' • ')}.`,
        });
      } else if (stage === 'BEFORE') {
        setStage('AFTER');
        setPhotoPreview(null);
        setFeedback({
          type: 'success',
          text: `BEFORE proof verified (${res.work_order.before_distance_m}m ≤ 20m). Repair clock started (min ${minRepairMin}m).`,
        });
      } else {
        setPhotoPreview(null);
        setFeedback({
          type: 'success',
          text: `AFTER proof verified (${res.work_order.after_distance_m}m ≤ 20m, ${res.work_order.repair_duration_min} min on site). Ready for MFMA Completion Certificate & Councillor WhatsApp!`,
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncOfflineQueue = async () => {
    if (offlineQueue.length === 0) return;
    setSyncing(true);
    let syncedCount = 0;
    const remaining = [];
    for (const item of offlineQueue) {
      try {
        await api.submitEvidence(item.workOrderId, { ...item, offline_queued: true });
        syncedCount += 1;
      } catch {
        remaining.push(item);
      }
    }
    setOfflineQueue(remaining);
    setOfflineMode(false);
    await onRefresh();
    setSyncing(false);
    setFeedback({
      type: 'success',
      text: `Synced ${syncedCount} offline-queued GPS packet(s) to District Command.`,
    });
  };

  const isSubmitHardLocked =
    !gps ||
    (!fraudTestMode && !isWithin20m) ||
    (!fraudTestMode && stage === 'AFTER' && !meetsTimeWindow);

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Side: Subcontractor Context, Language & Offline Queue */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Zero-Training Offline PWA
              </span>
              <h2 className="text-base font-extrabold text-slate-900">Contractor Field App</h2>
            </div>
            <button
              type="button"
              onClick={() => setOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition ${
                offlineMode
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {offlineMode ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {offlineMode ? 'Rural / Offline' : 'Online 4G'}
            </button>
          </div>

          {/* Local Languages & Pure Icon-Driven Mode */}
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 mb-1.5">
              <Globe className="w-3.5 h-3.5 text-emerald-700" />
              Field Worker Language / Pure Icon Mode
            </label>
            <div className="flex flex-wrap gap-1">
              {Object.entries(FIELD_LANGUAGES).map(([code, meta]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition ${
                    lang === code
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {meta.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Active Subcontractor / Crew
            </label>
            <select
              value={selectedCrewId}
              onChange={(e) => handleSelectCrew(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
            >
              {activeCrews.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.csd_number})
                </option>
              ))}
            </select>
          </div>

          {currentCrew && (
            <div className="text-[11px] bg-slate-50 rounded-lg p-2.5 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800">{currentCrew.lead_name}</div>
                <div className="text-slate-500 font-mono">
                  {currentCrew.csd_number} • CIDB {currentCrew.cidb_grade}
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-slate-700">Trust Score</div>
                <div className="font-mono font-bold text-emerald-700">{currentCrew.trust_score}/100</div>
              </div>
            </div>
          )}

          {/* Foreman 6-Digit PIN Sign-In */}
          <form onSubmit={handleForemanLogin} className="p-3 rounded-lg bg-[#F0F6FC] border border-[#C8DDF0] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#003A70] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#0066B3]" />
                Foreman Sign-In (6-Digit PIN)
              </span>
              {foremanSession && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  Signed In
                </span>
              )}
            </div>
            {foremanSession ? (
              <div className="flex items-center justify-between text-[11px] text-[#003A70]">
                <span>
                  Authenticated as <strong>{foremanSession.name}</strong> ({foremanSession.title})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setForemanSession(null);
                    setCrewSession({ token: '' });
                  }}
                  className="text-[#991B1B] font-semibold hover:underline cursor-pointer"
                >
                  Switch
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={foremanPin}
                  onChange={(e) => setForemanPin(e.target.value)}
                  placeholder="Enter 6-digit PIN (202600)"
                  className="flex-1 rounded-[4px] border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:border-[#0066B3]"
                />
                <button
                  type="submit"
                  disabled={pinLoading}
                  className="px-3 py-1.5 rounded-[4px] bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {pinLoading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            )}
            {pinError && <div className="text-[11px] font-semibold text-red-700">{pinError}</div>}
          </form>

          {offlineQueue.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-2">
              <div className="text-xs text-amber-900">
                <b>{offlineQueue.length} offline packet(s)</b> ready to sync
              </div>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncOfflineQueue}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {t.syncNow}
              </button>
            </div>
          )}
        </div>

        {/* Dispatched Job Cards */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
            Assigned Job Cards ({crewOrders.length})
          </div>
          <div className="divide-y divide-slate-100">
            {crewOrders.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">
                No active jobs for this subcontractor. Switch crew above or dispatch a fault from the Dashboard.
              </div>
            ) : (
              crewOrders.map((wo) => {
                const isSelected = activeOrder?.id === wo.id;
                return (
                  <button
                    key={wo.id}
                    type="button"
                    onClick={() => setSelectedOrderId(wo.id)}
                    className={`w-full text-left p-3.5 transition cursor-pointer hover:bg-slate-50 ${
                      isSelected ? 'bg-emerald-50/70 border-l-4 border-l-emerald-700' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[11px] font-bold text-slate-700">{wo.id}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border ${
                          STATUS_META[wo.status]?.badgeClass
                        }`}
                      >
                        {STATUS_META[wo.status]?.label}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">{wo.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {wo.client_entity} • Ward {wo.ward_number}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Side: Clean Responsive Proof-of-Work Panel (Full-width on Laptop & Mobile) */}
      <div className="lg:col-span-7">
        <div className="bg-white rounded-[4px] border border-[#DCE3EC] shadow-xs overflow-hidden flex flex-col">
          {/* Official SA Government Field Header */}
          <div className="bg-[#003A70] text-white px-5 py-4 border-b border-[#00284E]">
            <div className="flex items-center justify-between text-[10px] text-[#93C5FD] font-mono mb-1.5">
              <span>20m GEOFENCE • LIVE CAMERA VERIFIED</span>
              <span>{offlineMode ? 'OFFLINE MODE' : 'ONLINE'}</span>
            </div>
              {activeOrder ? (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-white">{activeOrder.id}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-700/60 font-semibold">
                      {CATEGORY_META[activeOrder.category]?.short}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold leading-snug mt-1">{activeOrder.title}</h3>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {activeOrder.street_address} • {activeOrder.client_entity}
                  </p>
                </div>
              ) : (
                <div className="text-xs text-slate-300">Select an assigned job card.</div>
              )}
            </div>

            {!activeOrder ? (
              <div className="p-10 text-center space-y-2 text-xs text-[#64748B]">
                <Wrench className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div className="text-sm font-bold text-[#0F172A]">No Assigned Jobs for This Crew</div>
                <p>Select another active subcontractor on the left, or assign a job from the Dashboard.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitEvidence} className="p-4 space-y-3.5 flex-1">
                {/* Step 1 / Step 2 Big Toggle */}
                <div className="grid grid-cols-2 gap-2 bg-slate-200/80 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setStage('BEFORE')}
                    className={`py-2.5 rounded-lg font-extrabold transition cursor-pointer ${
                      lang === 'ICONS' ? 'text-lg' : 'text-xs'
                    } ${stage === 'BEFORE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    {t.stepBefore}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage('AFTER')}
                    className={`py-2.5 rounded-lg font-extrabold transition cursor-pointer ${
                      lang === 'ICONS' ? 'text-lg' : 'text-xs'
                    } ${stage === 'AFTER' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    {t.stepAfter}
                  </button>
                </div>

                {/* Strict 20m GPS Geofence Check-in/Check-out */}
                <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-emerald-700" />
                      {lang === 'ICONS' ? '1️⃣ 📍 ≤ 20m' : 'Geofenced Site Lock (≤ 20m)'}
                    </span>
                    {distanceToFault !== null && (
                      <span
                        className={`text-[11px] font-mono font-extrabold px-2 py-0.5 rounded-full ${
                          isWithin20m ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {distanceToFault.toLocaleString()}m {isWithin20m ? '✓ PASS' : '✕ >20m'}
                      </span>
                    )}
                  </div>

                  {stage === 'AFTER' && (
                    <div
                      className={`text-[11px] rounded-lg px-2.5 py-1.5 flex items-center justify-between border ${
                        meetsTimeWindow
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                      }`}
                    >
                      <span className="flex items-center gap-1 font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        Min Repair Time: {minRepairMin}m
                      </span>
                      <span className="font-mono font-bold">
                        {elapsedSinceBeforeMin !== null ? `${elapsedSinceBeforeMin}m elapsed` : 'Take Before first'}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={lockOnSite20mGps}
                    className={`w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
                      lang === 'ICONS' ? 'text-base' : 'text-xs'
                    }`}
                  >
                    <Navigation className="w-4 h-4" />
                    {t.lockGps}
                  </button>

                  <button
                    type="button"
                    onClick={lockRealDeviceGps}
                    className="w-full py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                  >
                    Use Phone / Browser Hardware GPS
                  </button>
                </div>

                {/* Strict In-App Live Camera Only (NO Gallery Uploads!) */}
                <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-slate-800" />
                      {lang === 'ICONS' ? '2️⃣ 📷' : `In-App Live Camera (${stage})`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                      <Lock className="w-2.5 h-2.5" /> No Gallery
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-center">
                    {t.galleryBlocked}
                  </div>

                  {cameraOpen ? (
                    <div className="space-y-2">
                      <div className="relative rounded-xl overflow-hidden bg-black aspect-[16/10] border-2 border-emerald-500">
                        <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                          <div className="w-24 h-24 rounded-full border-2 border-dashed border-emerald-400/70" />
                        </div>
                        <div className="absolute bottom-2 left-2 right-2 bg-slate-950/75 text-[10px] font-mono text-emerald-300 px-2 py-1 rounded">
                          LIVE VIEWFINDER • {gps ? `${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)}` : 'LOCK GPS FIRST'}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={captureFromLiveVideo}
                          className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {t.snapPhoto}
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : photoPreview ? (
                    <div className="relative rounded-xl overflow-hidden border border-emerald-300 aspect-[16/10] bg-slate-900">
                      <img src={photoPreview} alt="Live camera snap" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotoPreview(null)}
                        className="absolute top-2 right-2 bg-slate-900/85 text-white text-[10px] px-2.5 py-1 rounded-md font-bold cursor-pointer"
                      >
                        Retake Live
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={startLiveCamera}
                        className={`w-full py-3 bg-[#003A70] hover:bg-[#0F172A] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                          lang === 'ICONS' ? 'text-base' : 'text-xs'
                        }`}
                      >
                        <Camera className="w-4 h-4 text-white" />
                        {t.openCamera}
                      </button>
                      {cameraError && (
                        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                          {cameraError}
                        </p>
                      )}
                      <p className="text-[10px] text-center text-slate-500">
                        On desktop without a webcam, submitting uses the watermarked Live Field Sensor simulator.
                      </p>
                    </div>
                  )}
                </div>

                {/* Materials, Official BoQ Rate-Card Calculator & Foreman Digital Signature (AFTER stage) */}
                {stage === 'AFTER' && (
                  <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#003A70] flex items-center gap-1.5">
                        <Calculator className="w-3.5 h-3.5 text-[#0066B3]" />
                        <span>Schedule-of-Rates (BoQ) &amp; {t.claimLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBoqCalc((v) => !v)}
                        className="text-[10px] font-bold text-[#0066B3] hover:underline cursor-pointer"
                      >
                        {showBoqCalc ? 'Hide Rates' : 'Show Rates'}
                      </button>
                    </div>

                    {showBoqCalc && (
                      <div className="space-y-1.5 bg-[#F8FAFC] border border-[#DCE3EC] rounded-lg p-2">
                        {rateItems.map((it) => {
                          const qty = boqQty[it.code] || 0;
                          return (
                            <div key={it.code} className="flex items-center justify-between gap-2 text-[11px]">
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800 truncate">{it.name}</div>
                                <div className="font-mono text-[9px] text-slate-500">
                                  {it.code} • {formatZar(it.rate_zar)}/{it.unit}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => updateBoqItemQty(it.code, -1)}
                                  className="w-6 h-6 rounded bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  −
                                </button>
                                <span className="w-5 text-center font-mono font-bold text-[#003A70]">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => updateBoqItemQty(it.code, 1)}
                                  className="w-6 h-6 rounded bg-[#003A70] text-white font-bold hover:bg-[#0066B3] cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <input
                      type="text"
                      value={materials}
                      onChange={(e) => setMaterials(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        Approved Est: <b>{formatZar(activeOrder.estimated_cost_zar)}</b>
                      </span>
                      <input
                        type="number"
                        value={claimedCost}
                        onChange={(e) => setClaimedCost(e.target.value)}
                        className="w-32 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold text-right"
                      />
                    </div>
                    {Number(claimedCost) > activeOrder.estimated_cost_zar * 1.25 && (
                      <div className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
                        Warning: Claim exceeds COLTO/MFMA rate-card by &gt;25% — will trigger automated Cost Variance audit flag!
                      </div>
                    )}

                    {/* Foreman Digital Sign-Off Pad */}
                    <div className="pt-2 border-t border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#003A70] flex items-center gap-1">
                          <PenTool className="w-3.5 h-3.5 text-[#0066B3]" />
                          Foreman Digital Sign-Off ({currentCrew?.lead_name || 'Site Lead'})
                        </span>
                        {hasSignature && (
                          <button
                            type="button"
                            onClick={clearSignature}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Clear
                          </button>
                        )}
                      </div>
                      <canvas
                        ref={sigCanvasRef}
                        width={320}
                        height={88}
                        onPointerDown={handleSigPointerDown}
                        onPointerMove={handleSigPointerMove}
                        onPointerUp={handleSigPointerUp}
                        onPointerLeave={handleSigPointerUp}
                        className="w-full h-[88px] bg-[#F8FAFC] border border-dashed border-[#003A70]/50 rounded-lg touch-none cursor-crosshair"
                      />
                      <div className="text-[10px] text-slate-500 flex items-center justify-between">
                        <span>Sign above to certify physical completion on site</span>
                        <span className={`font-mono font-bold ${hasSignature ? 'text-emerald-700' : 'text-slate-400'}`}>
                          {hasSignature ? 'SIGNED ✓' : 'Optional'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Feedback Banner */}
                {feedback && (
                  <div
                    className={`rounded-xl p-3 text-xs font-medium flex items-start gap-2 border ${
                      feedback.type === 'fraud'
                        ? 'bg-red-50 border-red-300 text-red-900'
                        : feedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : feedback.type === 'warning'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : feedback.type === 'error'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-blue-50 border-blue-200 text-blue-900'
                    }`}
                  >
                    {feedback.type === 'fraud' ? (
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    ) : feedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                )}

                {/* Submit Button (Hard-locked if >20m or <min repair window unless Fraud Test Mode enabled) */}
                <button
                  type="submit"
                  disabled={submitting || isSubmitHardLocked}
                  className={`w-full py-3.5 rounded-xl text-white font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm cursor-pointer transition disabled:opacity-45 disabled:cursor-not-allowed ${
                    fraudTestMode ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-700 hover:bg-emerald-800'
                  } ${lang === 'ICONS' ? 'text-base' : 'text-xs'}`}
                >
                  <UploadCloud className="w-4 h-4" />
                  {submitting
                    ? 'Verifying 20m GPS & SHA-256...'
                    : offlineMode
                    ? t.offlineQueueBtn
                    : stage === 'BEFORE'
                    ? t.submitBefore
                    : t.submitAfter}
                </button>

                {/* Collapsible Anti-Fraud Demo Testing Box (hidden in Production Lockout Mode!) */}
                {!productionLockout && (
                <div className="rounded-xl border border-dashed border-red-300 bg-red-50/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-red-800 flex items-center gap-1">
                      <ShieldOff className="w-3.5 h-3.5" />
                      Audit Demo: Test Anti-Fraud Engine
                    </span>
                    <label className="text-[10px] font-bold text-red-700 flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fraudTestMode}
                        onChange={(e) => setFraudTestMode(e.target.checked)}
                      />
                      Bypass UI Lock
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={lockSpoofedGps}
                      className="px-2 py-1 rounded bg-white border border-red-200 text-[10px] font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Spoof GPS (+5.8km)
                    </button>
                    {stage === 'AFTER' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setFraudTestMode(true);
                            setSimulateFastRush((v) => !v);
                          }}
                          className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                            simulateFastRush
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-white border-red-200 text-red-700'
                          }`}
                        >
                          2-Min Rush Fraud
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFraudTestMode(true);
                            setSimulateDuplicate((v) => !v);
                          }}
                          className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                            simulateDuplicate
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-white border-red-200 text-red-700'
                          }`}
                        >
                          <Copy className="w-3 h-3" /> Recycled Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFraudTestMode(true);
                            setSimulateNoRepair((v) => !v);
                          }}
                          className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                            simulateNoRepair
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-white border-red-200 text-red-700'
                          }`}
                          title="Tests AI Visual Auditor: submits unfixed BEFORE scene as AFTER photo"
                        >
                          Unfixed Before=After Fake
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFraudTestMode(true);
                            setSimulateCroppedDuplicate((v) => !v);
                          }}
                          className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                            simulateCroppedDuplicate
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-white border-red-200 text-red-700'
                          }`}
                          title="Tests 64-Bit pHash: submits cropped/re-encoded copy with brand-new SHA-256"
                        >
                          Cropped Recycled (pHash)
                        </button>
                      </>
                    )}
                  </div>
                </div>
                )}
              </form>
            )}
        </div>
      </div>
    </div>
  );
}
