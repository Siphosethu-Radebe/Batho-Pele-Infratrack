import React, { useCallback, useEffect, useState } from 'react';
import {
  MapPin,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  AlertTriangle,
  Users,
  Send,
  Search,
  ShieldCheck,
  MessageCircle,
  GitMerge,
  Clock,
  Navigation,
  Camera,
  X,
  Copy,
  Check,
  FileCheck2,
  Smartphone,
  Mic,
  MicOff,
} from 'lucide-react';
import { api, CATEGORY_META, formatDateTime, formatTimeAgo } from '../api.js';
import BeforeAfterSlider from './BeforeAfterSlider.jsx';
import UssdSimulatorModal from './UssdSimulatorModal.jsx';

const PUBLIC_STATUS_BADGE = {
  REPORTED: { label: 'Reported — Queued', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  CREW_DISPATCHED: { label: 'Contractor Dispatched', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  CREW_ON_SITE: { label: 'Repair Crew On-Site', cls: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  FIXED_AWAITING_QA: { label: 'Fixed — Confirm Quality!', cls: 'bg-amber-50 text-amber-900 border-amber-300 font-bold' },
  FIXED_VERIFIED: { label: 'Verified Fixed ✓', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold' },
  UNDER_QUALITY_AUDIT: { label: 'Under Quality Re-Inspection', cls: 'bg-rose-50 text-rose-800 border-rose-300' },
};

export default function ResidentPortal({ initialTrackQuery = '', onGlobalRefresh, onOpenVerifier }) {
  const [tab, setTab] = useState('CROWD_QA'); // REPORT | CROWD_QA | WARD_PROOF
  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedWard, setSelectedWard] = useState('ALL');
  const [searchRef, setSearchRef] = useState('');

  // Report Form state
  const [reportForm, setReportForm] = useState({
    category: 'WATER_LEAK',
    ward_number: 18,
    street_address: '',
    description: '',
    resident_name: 'Thandiwe Mokoena',
    resident_phone: '+27825551029',
    lat: '',
    lng: '',
  });
  const [residentPhoto, setResidentPhoto] = useState(null);
  const [reportResult, setReportResult] = useState(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [copiedCase, setCopiedCase] = useState(false);
  const [ussdOpen, setUssdOpen] = useState(false);
  const [popiaConsent, setPopiaConsent] = useState(true);
  const [showPopiaNotice, setShowPopiaNotice] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');

  const handleVoiceDictation = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote('Browser voice dictation not supported on this desktop — type or use mobile Chrome.');
      return;
    }
    setVoiceNote('');
    const rec = new SpeechRec();
    rec.lang = 'en-ZA';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListeningVoice(true);
    rec.onresult = (evt) => {
      const transcript = evt.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setReportForm((p) => ({
          ...p,
          description: p.description ? `${p.description} ${transcript}` : transcript,
        }));
      }
      setListeningVoice(false);
    };
    rec.onerror = () => {
      setListeningVoice(false);
      setVoiceNote('Microphone unavailable or permission denied.');
    };
    rec.onend = () => setListeningVoice(false);
    rec.start();
  };

  // Live Case Number Tracker state + Remembered "My Cases" in localStorage
  const [myCases, setMyCases] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('batho_pele_my_cases_v1') || '[]');
    } catch {
      return [];
    }
  });
  const [trackInput, setTrackInput] = useState('');
  const [trackedCase, setTrackedCase] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [galleryStatusFilter, setGalleryStatusFilter] = useState('ALL'); // ALL | FIXED_VERIFIED | ACTIVE

  // Crowd-QA Dispute / Confirm inline state
  const [qaName, setQaName] = useState('Sipho Ndlovu (Ward Resident)');
  const [disputeOpenId, setDisputeOpenId] = useState(null);
  const [disputeComment, setDisputeComment] = useState('');
  const [qaFeedbackBanner, setQaFeedbackBanner] = useState(null);
  const [qaBusyId, setQaBusyId] = useState(null);

  const loadFeed = useCallback(async () => {
    try {
      const res = await api.getPublicFeed({ ward: selectedWard, q: searchRef });
      setFeed(res);
    } finally {
      setLoading(false);
    }
  }, [selectedWard, searchRef]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    if (initialTrackQuery) {
      handleTrackCase(initialTrackQuery);
    }
  }, [initialTrackQuery]);

  const wards = feed?.wards || [];
  const items = feed?.items || [];
  const stats = feed?.stats || {};

  const qaEligibleItems = items.filter(
    (i) => i.after_photo_url && ['FIXED_AWAITING_QA', 'FIXED_VERIFIED', 'UNDER_QUALITY_AUDIT'].includes(i.public_status)
  );
  const wardBrowseItems = items.filter((i) => {
    if (galleryStatusFilter === 'FIXED_VERIFIED') return i.public_status === 'FIXED_VERIFIED';
    if (galleryStatusFilter === 'ACTIVE') return ['REPORTED', 'CREW_DISPATCHED', 'CREW_ON_SITE', 'FIXED_AWAITING_QA'].includes(i.public_status);
    return true;
  });

  // Pre-fills coordinates 18m from active Boipatong burst pipe (WO-2026-1012) to showcase Smart 50m Duplicate Merge
  const fillDuplicateMergeDemo = () => {
    setReportForm({
      category: 'WATER_LEAK',
      ward_number: 18,
      street_address: 'Bapedi St near Boipatong Clinic',
      description: 'Water still gushing onto Clinic Rd — elderly patients cannot cross!',
      resident_name: 'Kagiso Mahlangu',
      resident_phone: '+27739014421',
      lat: -26.6855,
      lng: 27.8619,
    });
    setReportResult(null);
  };

  const lockBrowserGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReportForm((prev) => ({
          ...prev,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        }));
      },
      () => {}
    );
  };

  const handleResidentPhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setResidentPhoto(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleCopyCaseNumber = (caseNo) => {
    if (!caseNo) return;
    navigator.clipboard?.writeText(caseNo).catch(() => {});
    setCopiedCase(true);
    setTimeout(() => setCopiedCase(false), 2500);
  };

  const handleTrackCase = async (refOverride) => {
    const query = String(refOverride ?? trackInput).trim();
    if (!query) return;
    setTrackInput(query);
    setTrackLoading(true);
    setTrackError('');
    setTrackedCase(null);
    try {
      const res = await api.trackResidentCase(query);
      setTrackedCase(res.case_record);
    } catch (err) {
      setTrackError(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setReportSubmitting(true);
    setReportResult(null);
    try {
      const res = await api.reportResidentFault({
        ...reportForm,
        ward_number: Number(reportForm.ward_number),
        lat: reportForm.lat !== '' ? Number(reportForm.lat) : undefined,
        lng: reportForm.lng !== '' ? Number(reportForm.lng) : undefined,
        photo_data_url: residentPhoto || undefined,
        popia_consent: popiaConsent,
      });
      setReportResult(res);
      setResidentPhoto(null);
      setReportForm((prev) => ({
        ...prev,
        street_address: '',
        description: '',
        lat: '',
        lng: '',
      }));
      if (res.case_number) {
        setMyCases((prev) => {
          const updated = [res.case_number, ...prev.filter((c) => c !== res.case_number)].slice(0, 6);
          localStorage.setItem('batho_pele_my_cases_v1', JSON.stringify(updated));
          return updated;
        });
      }
      await loadFeed();
      onGlobalRefresh?.();
    } catch (err) {
      setReportResult({ error: err.message });
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleCrowdVerdict = async (woId, verdict, comment = '') => {
    setQaBusyId(woId);
    setQaFeedbackBanner(null);
    try {
      await api.submitResidentVerdict(woId, {
        verdict,
        resident_name: qaName || 'Ward Resident',
        comment,
      });
      setDisputeOpenId(null);
      setDisputeComment('');
      setQaFeedbackBanner(
        verdict === 'CONFIRM_FIXED'
          ? {
              type: 'success',
              text: `Thank you! Your eye-witness confirmation for ${woId} has been recorded on the Ward Proof-of-Delivery ledger.`,
            }
          : {
              type: 'dispute',
              text: `QUALITY DISPUTE LOGGED on ${woId}! The contractor's MFMA payout has been automatically placed on HOLD pending Municipal Manager re-inspection.`,
            }
      );
      await loadFeed();
      onGlobalRefresh?.();
    } catch (err) {
      setQaFeedbackBanner({ type: 'error', text: err.message });
    } finally {
      setQaBusyId(null);
    }
  };

  const buildPublicShareLink = (item) => {
    const text = [
      `✅ *Verified Municipal Repair in Ward ${item.ward_number}*`,
      `📍 ${item.street_address} (${item.suburb})`,
      `🛠️ ${item.title}`,
      `👍 Confirmed by ${item.resident_confirmations} resident(s) • GPS ≤20m Verified`,
      `📜 Ref: ${item.id} (${item.certificate_number || 'Verified'})`,
    ].join('\n');
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-5">
      {/* Authentic gov.za Citizen Services Section Header */}
      <div className="border-b-2 border-[#003A70] pb-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#003A70]">
            Services for Residents • POPIA Protected • Zero App Download
          </div>
          <h1 className="font-gov-serif text-xl sm:text-2xl font-black text-[#003A70] tracking-tight">
            Report Municipal Faults, Track Case Numbers &amp; Verify Repair Quality
          </h1>
          <p className="text-xs text-[#444444] max-w-2xl">
            Duplicate reports within 50m merge automatically to escalate priority, and residents can confirm or dispute contractor workmanship <b>before</b> 30-day MFMA payouts are released.
          </p>
          <div className="pt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUssdOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer transition"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Dial *134*22846# (Zero-Data USSD Simulator)
            </button>
            {onOpenVerifier && (
              <button
                type="button"
                onClick={() => onOpenVerifier('')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EDF4FA] hover:bg-[#DCEBFA] border border-[#003A70] text-[#003A70] text-xs font-bold rounded-[2px] cursor-pointer transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Verify Official MFMA Certificate Seal
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 shrink-0">
          <div className="bg-[#F5F7FA] px-3 py-2 border border-[#DCE3EC] text-center">
            <div className="font-mono text-lg font-black text-[#003A70]">{stats.total_verified_fixes || 0}</div>
            <div className="text-[10px] text-[#555555] font-bold uppercase">Verified Fixes</div>
          </div>
          <div className="bg-[#F5F7FA] px-3 py-2 border border-[#DCE3EC] text-center">
            <div className="font-mono text-lg font-black text-[#003A70]">{stats.total_crowd_confirmations || 0}</div>
            <div className="text-[10px] text-[#555555] font-bold uppercase">Resident QA</div>
          </div>
          <div className="bg-[#F5F7FA] px-3 py-2 border border-[#DCE3EC] text-center">
            <div className="font-mono text-lg font-black text-[#222222]">{stats.total_residents_engaged || 0}</div>
            <div className="text-[10px] text-[#555555] font-bold uppercase">Voices Merged</div>
          </div>
        </div>
      </div>

      {/* Quick Live Case Number Tracker Bar (always accessible at top of Resident Portal) */}
      <div className="bg-white border border-[#DCE3EC] rounded-[3px] p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleTrackCase();
          }}
          className="flex flex-col sm:flex-row sm:items-center gap-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#003A70] uppercase tracking-wide shrink-0">
            <FileCheck2 className="w-4 h-4" />
            <span>Track My Case Number:</span>
          </div>
          <div className="flex flex-1 gap-2">
            <input
              type="text"
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value)}
              placeholder="Enter Case # (e.g. BP-2026-W18-1012 or BP-2026-W31-1001)"
              className="flex-1 border border-[#CBD5E1] rounded-[2px] px-3 py-1.5 text-xs font-mono uppercase focus:outline-none focus:border-[#003A70]"
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="px-4 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white text-xs font-bold rounded-[2px] cursor-pointer shrink-0"
            >
              {trackLoading ? 'Looking up...' : 'Track Case'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#6B7280] font-semibold">
              {myCases.length > 0 ? 'My Cases:' : 'Sample Cases:'}
            </span>
            {(myCases.length > 0 ? myCases : ['BP-2026-W31-1001', 'BP-2026-W18-1012']).map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => handleTrackCase(sample)}
                className={`font-mono text-[10px] font-bold px-2 py-1 border rounded-[2px] cursor-pointer ${
                  myCases.includes(sample)
                    ? 'bg-[#EDF4FA] hover:bg-[#DCEBFA] text-[#003A70] border-[#003A70]'
                    : 'bg-[#F5F7FA] hover:bg-[#EDF4FA] border-[#DCE3EC]'
                }`}
              >
                {sample}
              </button>
            ))}
          </div>
        </form>

        {trackError && (
          <div className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] text-xs font-semibold rounded-[2px]">
            {trackError}
          </div>
        )}

        {trackedCase && (() => {
          const stepIndex =
            trackedCase.public_status === 'FIXED_VERIFIED'
              ? 4
              : ['FIXED_AWAITING_QA', 'UNDER_QUALITY_AUDIT'].includes(trackedCase.public_status)
              ? 3
              : trackedCase.public_status === 'CREW_ON_SITE'
              ? 3
              : trackedCase.public_status === 'CREW_DISPATCHED'
              ? 2
              : 1;
          const steps = [
            { num: 1, label: 'Case Logged', time: formatDateTime(trackedCase.created_at) },
            { num: 2, label: 'Contractor Dispatched', time: formatDateTime(trackedCase.dispatched_at) },
            { num: 3, label: 'Repair On-Site (20m GPS)', time: formatDateTime(trackedCase.completed_at) },
            { num: 4, label: 'Verified Fixed ✓', time: formatDateTime(trackedCase.verified_at) },
          ];

          return (
            <div className="bg-[#F5F7FA] border-2 border-[#003A70] rounded-[3px] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#DCE3EC] pb-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-black text-[#003A70]">{trackedCase.case_number}</span>
                    <span className="font-mono text-[11px] text-[#6B7280]">({trackedCase.id})</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-[2px] border ${(PUBLIC_STATUS_BADGE[trackedCase.public_status] || PUBLIC_STATUS_BADGE.REPORTED).cls}`}>
                      {(PUBLIC_STATUS_BADGE[trackedCase.public_status] || PUBLIC_STATUS_BADGE.REPORTED).label}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-[#0F172A] mt-0.5">{trackedCase.title}</div>
                  <div className="text-xs text-[#525866]">
                    Ward {trackedCase.ward_number} ({trackedCase.ward_name}) • {trackedCase.street_address} • 👥 {trackedCase.resident_reports_count} residents affected
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackedCase(null)}
                  className="p-1 text-[#525866] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 4-Step Official Progress Stepper */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {steps.map((s) => {
                  const done = stepIndex >= s.num;
                  return (
                    <div
                      key={s.num}
                      className={`p-2.5 rounded-[2px] border text-xs ${
                        done
                          ? 'bg-[#EDF4FA] border-[#003A70] text-[#0066B3]'
                          : 'bg-white border-[#DCE3EC] text-[#6B7280]'
                      }`}
                    >
                      <div className="font-extrabold flex items-center gap-1.5">
                        <span className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-mono ${done ? 'bg-[#003A70] text-white' : 'bg-[#E2E6EC] text-[#525866]'}`}>
                          {s.num}
                        </span>
                        <span>{s.label}</span>
                      </div>
                      <div className="font-mono text-[10px] mt-1 pl-6">{done ? s.time : 'Pending'}</div>
                    </div>
                  );
                })}
              </div>

              {(trackedCase.resident_photo_url || trackedCase.before_photo_url || trackedCase.after_photo_url) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {trackedCase.resident_photo_url && (
                    <div className="bg-white border border-[#DCE3EC] rounded-[2px] overflow-hidden">
                      <img src={trackedCase.resident_photo_url} alt="Citizen photo" className="w-full h-28 object-cover" />
                      <div className="text-[10px] font-bold text-center py-1 bg-[#F5F7FA] text-[#0F172A]">CITIZEN PHOTO</div>
                    </div>
                  )}
                  {trackedCase.before_photo_url && (
                    <div className="bg-white border border-[#DCE3EC] rounded-[2px] overflow-hidden">
                      <img src={trackedCase.before_photo_url} alt="Before repair" className="w-full h-28 object-cover" />
                      <div className="text-[10px] font-bold text-center py-1 bg-amber-100 text-amber-900">BEFORE REPAIR</div>
                    </div>
                  )}
                  {trackedCase.after_photo_url && (
                    <div className="bg-white border border-[#DCE3EC] rounded-[2px] overflow-hidden">
                      <img src={trackedCase.after_photo_url} alt="After repair" className="w-full h-28 object-cover" />
                      <div className="text-[10px] font-bold text-center py-1 bg-[#EDF4FA] text-[#003A70]">AFTER REPAIR</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* 3 Resident Touchpoint Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          {
            id: 'CROWD_QA',
            title: '1. Crowd-Verify Repairs (QA)',
            desc: 'Confirm fixes or dispute shoddy work to hold contractor payout',
            icon: ThumbsUp,
          },
          {
            id: 'REPORT',
            title: '2. Report Fault (50m Merge)',
            desc: 'Log a pothole, leak or dark light — auto-merges duplicates',
            icon: MapPin,
          },
          {
            id: 'WARD_PROOF',
            title: '3. Ward Proof-of-Delivery',
            desc: 'Public Before & After photo gallery by Ward & Ref #',
            icon: CheckCircle2,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                active
                  ? 'border-emerald-700 bg-emerald-50/70 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold text-xs sm:text-sm text-slate-900">
                <Icon className={`w-4 h-4 ${active ? 'text-emerald-700' : 'text-slate-500'}`} />
                {t.title}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{t.desc}</p>
            </button>
          );
        })}
      </div>

      {/* TAB 1: RESIDENT CROWD-QA VERIFICATION */}
      {tab === 'CROWD_QA' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Resident Eye-Witness Quality Check (Free Municipal QA)
              </h2>
              <p className="text-xs text-slate-500">
                If a contractor did cheap patchwork or didn't actually fix the street, tap <b>Still Broken / Poor Quality</b> — the system immediately holds their invoice in the Finance Gate!
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <label className="text-[11px] font-semibold text-slate-500">Your Name:</label>
              <input
                type="text"
                value={qaName}
                onChange={(e) => setQaName(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium w-48"
              />
            </div>
          </div>

          {qaFeedbackBanner && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                qaFeedbackBanner.type === 'dispute'
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : qaFeedbackBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {qaFeedbackBanner.type === 'dispute' ? (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              )}
              <span>{qaFeedbackBanner.text}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading ward repairs...</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {qaEligibleItems.map((item) => {
                const st = PUBLIC_STATUS_BADGE[item.public_status] || PUBLIC_STATUS_BADGE.REPORTED;
                const isDisputing = disputeOpenId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`gov-3d-card bg-white border overflow-hidden flex flex-col justify-between ${
                      item.resident_qa_status === 'DISPUTED' ? 'border-[#C81E1E]' : 'border-[#DCE3EC]'
                    }`}
                  >
                    <div>
                      <div className="px-4 py-3 bg-[#F5F7FA] border-b border-[#DCE3EC] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#003A70]">{item.case_number || item.id}</span>
                          <span className={`text-[10px] px-2 py-0.5 border ${st.cls}`}>{st.label}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#444444]">
                          <Users className="w-3.5 h-3.5 text-[#003A70]" />
                          {item.resident_reports_count} affected
                        </span>
                      </div>

                      <BeforeAfterSlider
                        beforeUrl={item.before_photo_url}
                        afterUrl={item.after_photo_url}
                        beforeLabel="BEFORE"
                        afterLabel="AFTER CLAIMED"
                      />

                      <div className="p-4 space-y-2">
                        <div className="text-[11px] font-bold text-emerald-700">
                          Ward {item.ward_number} • {item.suburb} — {item.street_address}
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>

                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                            <ThumbsUp className="w-3 h-3" /> {item.resident_confirmations} Confirmed Fixed
                          </span>
                          {item.resident_disputes > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold">
                              <ThumbsDown className="w-3 h-3" /> {item.resident_disputes} Disputed (Payout Held)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 space-y-2.5">
                      {isDisputing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={disputeComment}
                            onChange={(e) => setDisputeComment(e.target.value)}
                            placeholder="What is wrong? e.g. Loose gravel washed away / pipe still leaking..."
                            className="w-full rounded-lg border border-red-300 px-3 py-2 text-xs bg-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={qaBusyId === item.id}
                              onClick={() => handleCrowdVerdict(item.id, 'DISPUTE_QUALITY', disputeComment)}
                              className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
                            >
                              Submit Quality Dispute & Hold Payout
                            </button>
                            <button
                              type="button"
                              onClick={() => setDisputeOpenId(null)}
                              className="px-3 py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={qaBusyId === item.id}
                            onClick={() => handleCrowdVerdict(item.id, 'CONFIRM_FIXED')}
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            Yes, Fixed Properly
                          </button>
                          <button
                            type="button"
                            disabled={qaBusyId === item.id}
                            onClick={() => {
                              setDisputeOpenId(item.id);
                              setDisputeComment('');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-300 text-xs font-bold cursor-pointer"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            Still Broken / Poor QA
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REPORT A FAULT WITH SMART 50M DUPLICATE MERGE */}
      {tab === 'REPORT' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleReportSubmit}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Report a Municipal Infrastructure Fault</h2>
                <p className="text-xs text-slate-500">
                  No app download needed. Reports within 50m of an existing issue merge automatically to escalate priority.
                </p>
              </div>
              <button
                type="button"
                onClick={fillDuplicateMergeDemo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[#EDF4FA] hover:bg-[#DCEBFA] text-[#003A70] border border-[#C8DDF0] text-[11px] font-bold cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5 text-[#0066B3]" />
                Test 50m Duplicate Merge
              </button>
            </div>

            {/* Category Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'POTHOLE', label: 'Pothole / Road' },
                { id: 'WATER_LEAK', label: 'Burst Pipe / Leak' },
                { id: 'STREETLIGHT', label: 'Streetlight Out' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setReportForm((p) => ({ ...p, category: cat.id }))}
                  className={`py-3 px-2 rounded-xl border-2 text-xs font-extrabold transition cursor-pointer ${
                    reportForm.category === cat.id
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Ward *</label>
                <select
                  value={reportForm.ward_number}
                  onChange={(e) => setReportForm((p) => ({ ...p, ward_number: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  {wards.map((w) => (
                    <option key={w.ward_number} value={w.ward_number}>
                      Ward {w.ward_number} — {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Street / Nearest Landmark *</label>
                <input
                  required
                  type="text"
                  value={reportForm.street_address}
                  onChange={(e) => setReportForm((p) => ({ ...p, street_address: e.target.value }))}
                  placeholder="e.g. Cnr Bapedi St & Clinic Rd"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">GPS Lat (Optional)</label>
                <input
                  type="text"
                  value={reportForm.lat}
                  onChange={(e) => setReportForm((p) => ({ ...p, lat: e.target.value }))}
                  placeholder="Auto from Ward"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">GPS Lng (Optional)</label>
                <input
                  type="text"
                  value={reportForm.lng}
                  onChange={(e) => setReportForm((p) => ({ ...p, lng: e.target.value }))}
                  placeholder="Auto from Ward"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <button
                type="button"
                onClick={lockBrowserGps}
                className="py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 text-emerald-700" />
                Use My GPS
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Describe the Hazard</label>
                <button
                  type="button"
                  onClick={handleVoiceDictation}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10px] font-bold border cursor-pointer ${
                    listeningVoice
                      ? 'bg-[#C81E1E] text-white border-[#C81E1E]'
                      : 'bg-[#EDF4FA] hover:bg-[#DCEBFA] text-[#003A70] border-[#C8DDF0]'
                  }`}
                >
                  {listeningVoice ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                  {listeningVoice ? 'Listening (en-ZA)...' : 'Voice Dictation'}
                </button>
              </div>
              <textarea
                rows={2}
                value={reportForm.description}
                onChange={(e) => setReportForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Deep pothole damaging taxis, clean water flooding clinic entrance, etc."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              {voiceNote && <p className="text-[10px] text-slate-500 mt-1">{voiceNote}</p>}
            </div>

            {/* Optional Citizen Photo Upload / Camera Capture */}
            <div className="bg-[#F5F7FA] border border-[#DCE3EC] rounded-[3px] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#003A70]" />
                  Take or Attach Photo of Fault
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-white border border-[#DCE3EC] text-[#525866] rounded-[2px]">
                  Optional
                </span>
              </div>

              {residentPhoto ? (
                <div className="relative rounded-[3px] overflow-hidden border border-[#003A70] bg-slate-900 max-h-48">
                  <img src={residentPhoto} alt="Resident fault preview" className="w-full h-44 object-cover" />
                  <button
                    type="button"
                    onClick={() => setResidentPhoto(null)}
                    className="absolute top-2 right-2 bg-[#0F172A]/85 hover:bg-[#C81E1E] text-white text-[10px] font-bold px-2 py-1 rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Remove Photo
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#CBD5E1] hover:border-[#003A70] bg-white rounded-[3px] py-3 px-4 cursor-pointer transition text-xs font-semibold text-[#374151]">
                  <Camera className="w-4 h-4 text-[#003A70]" />
                  <span>Tap to Take a Photo or Choose Image (Skip if on low data)</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleResidentPhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name</label>
                <input
                  type="text"
                  value={reportForm.resident_name}
                  onChange={(e) => setReportForm((p) => ({ ...p, resident_name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number (for Fix Proof)</label>
                <input
                  type="text"
                  value={reportForm.resident_phone}
                  onChange={(e) => setReportForm((p) => ({ ...p, resident_phone: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            {/* Mandatory POPIA Act 4 of 2013 Consent & Privacy Notice */}
            <div className="bg-[#EDF4FA] border border-[#C8DDF0] rounded-[3px] p-3 space-y-2 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popiaConsent}
                  onChange={(e) => setPopiaConsent(e.target.checked)}
                  className="mt-0.5 accent-[#003A70]"
                />
                <span className="text-[#0F172A] leading-snug">
                  <b>POPIA Act 4 of 2013 Consent:</b> I consent to the Municipality processing my fault location, optional photo, and masked contact number strictly for repair dispatch and WhatsApp/SMS verification notifications.
                </span>
              </label>
              <div className="flex items-center justify-between pl-6">
                <button
                  type="button"
                  onClick={() => setShowPopiaNotice((v) => !v)}
                  className="text-[11px] font-bold text-[#0066B3] hover:underline cursor-pointer"
                >
                  {showPopiaNotice ? 'Hide POPIA Privacy Notice ▲' : 'Read POPIA Data Residency & Privacy Notice ▼'}
                </button>
                <span className="font-mono text-[10px] text-[#003A70] font-bold">af-south-1 Protected</span>
              </div>
              {showPopiaNotice && (
                <div className="ml-6 p-2.5 bg-white border border-[#DCE3EC] text-[11px] text-[#475569] space-y-1">
                  <p>• Your phone number is masked on public feeds and SIU audit dossiers (`+2782 *** 1029`).</p>
                  <p>• Data is retained solely for MFMA Sec. 65 municipal service delivery verification in South Africa (`af-south-1`).</p>
                  <p>• You may request deletion via the Municipal Information Officer at any time under POPIA Sec. 24.</p>
                </div>
              )}
            </div>

            {reportResult && (
              <div
                className={`p-4 rounded-[3px] border-2 text-xs space-y-2.5 ${
                  reportResult.error
                    ? 'bg-[#FEF2F2] border-[#C81E1E] text-[#7F1D1D]'
                    : reportResult.merged
                    ? 'bg-[#F5F7FA] border-[#003A70] text-[#0F172A]'
                    : 'bg-[#EDF4FA] border-[#003A70] text-[#0066B3]'
                }`}
              >
                {reportResult.error ? (
                  <p className="font-bold">{reportResult.error}</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-extrabold text-sm">
                        {reportResult.merged ? (
                          <GitMerge className="w-4 h-4 text-[#003A70]" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#003A70]" />
                        )}
                        <span>
                          {reportResult.merged
                            ? 'Merged Into Existing Municipal Case!'
                            : 'Official Municipal Case Logged!'}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-white border border-current rounded-[2px]">
                        Ward {reportResult.work_order?.ward_number}
                      </span>
                    </div>

                    {/* Prominent Case Number Receipt Box */}
                    <div className="bg-white border-2 border-dashed border-[#003A70] rounded-[3px] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#525866]">
                          Your Official Case Number
                        </div>
                        <div className="font-mono text-lg sm:text-xl font-black text-[#003A70] tracking-tight">
                          {reportResult.case_number || reportResult.work_order?.case_number}
                        </div>
                        <div className="font-mono text-[10px] text-[#6B7280]">
                          Work Order: {reportResult.work_order?.id} • Affected Residents: {reportResult.work_order?.resident_reports_count} • Priority: {reportResult.work_order?.priority}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyCaseNumber(reportResult.case_number || reportResult.work_order?.case_number)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F5F7FA] hover:bg-[#EDF4FA] text-[#0F172A] border border-[#CBD5E1] rounded-[2px] text-[11px] font-bold cursor-pointer"
                        >
                          {copiedCase ? <Check className="w-3.5 h-3.5 text-[#003A70]" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedCase ? 'Copied!' : 'Copy Case #'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTrackCase(reportResult.case_number || reportResult.work_order?.case_number)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white rounded-[2px] text-[11px] font-bold cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          Track Live
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `Batho Pele InfraTrack Case Receipt\nCase Number: ${reportResult.case_number || reportResult.work_order?.case_number}\nLocation: ${reportResult.work_order?.street_address} (Ward ${reportResult.work_order?.ward_number})\nStatus: Logged for municipal repair.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#25D366] text-[#0F172A] rounded-[2px] text-[11px] font-extrabold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Save to WhatsApp
                        </a>
                      </div>
                    </div>

                    <p className="text-[#374151]">{reportResult.message}</p>
                  </>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={reportSubmitting || !popiaConsent}
              className="w-full py-3 rounded-[2px] bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-45 text-white text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              {reportSubmitting ? 'Checking 50m Duplicates...' : 'Submit Resident Report'}
            </button>
          </form>

          {/* Right Panel: Why Government Loves 50m Deduplication */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Active Community Hotspots (Auto-Prioritised)
              </h3>
              <div className="space-y-2.5">
                {items
                  .filter((i) => ['REPORTED', 'CREW_DISPATCHED', 'CREW_ON_SITE'].includes(i.public_status))
                  .slice(0, 5)
                  .map((hot) => (
                    <button
                      key={hot.id}
                      type="button"
                      onClick={() => handleTrackCase(hot.case_number || hot.id)}
                      className="w-full text-left p-3 rounded-[3px] bg-[#F5F7FA] hover:bg-[#EDF4FA] border border-[#DCE3EC] text-xs transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#003A70]">{hot.case_number || hot.id}</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#F5F7FA] border border-[#003A70] text-[#0F172A] font-bold text-[10px]">
                          <Users className="w-3 h-3" /> {hot.resident_reports_count} Residents
                        </span>
                      </div>
                      <div className="font-bold text-[#0F172A] mt-1">{hot.title}</div>
                      <div className="text-[11px] text-[#525866] mt-0.5 flex items-center justify-between">
                        <span>Ward {hot.ward_number} • {hot.street_address}</span>
                        <span className="font-bold text-[#003A70] underline">Track →</span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALL WARD REPORTED CASES & PROOF-OF-DELIVERY GALLERY */}
      {tab === 'WARD_PROOF' && (
        <div className="space-y-4">
          <div className="bg-white rounded-[3px] border border-[#DCE3EC] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-gov-serif text-sm font-black text-[#0F172A]">
                All Ward Reported Cases & Verified Proof-of-Delivery ({wardBrowseItems.length})
              </h2>
              <p className="text-xs text-[#525866]">
                Browse every open, in-progress, and verified fixed case in your ward — click any case to open its live 4-step tracker.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchRef}
                  onChange={(e) => setSearchRef(e.target.value)}
                  placeholder="Case # or street..."
                  className="pl-8 pr-3 py-1.5 rounded-[2px] border border-[#CBD5E1] text-xs w-44"
                />
              </div>
              <select
                value={galleryStatusFilter}
                onChange={(e) => setGalleryStatusFilter(e.target.value)}
                className="rounded-[2px] border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white font-semibold"
              >
                <option value="ALL">All Ward Cases</option>
                <option value="ACTIVE">Open / In Progress</option>
                <option value="FIXED_VERIFIED">Verified Fixed ✓</option>
              </select>
              <select
                value={selectedWard}
                onChange={(e) => setSelectedWard(e.target.value)}
                className="rounded-[2px] border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="ALL">All Wards</option>
                {wards.map((w) => (
                  <option key={w.ward_number} value={w.ward_number}>
                    Ward {w.ward_number} — {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {wardBrowseItems.map((item) => {
              const st = PUBLIC_STATUS_BADGE[item.public_status] || PUBLIC_STATUS_BADGE.REPORTED;
              return (
                <div key={item.id} className="bg-white rounded-[3px] border border-[#DCE3EC] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="px-4 py-2.5 bg-[#F5F7FA] border-b border-[#DCE3EC] flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#003A70]">
                        {item.case_number || item.id}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-[2px] border ${st.cls}`}>{st.label}</span>
                    </div>

                    {(item.before_photo_url || item.after_photo_url || item.resident_photo_url) && (
                      <div className="grid grid-cols-2 gap-1 p-2 bg-[#F5F7FA]">
                        <img
                          src={item.before_photo_url || item.resident_photo_url}
                          alt="Before / Reported"
                          className="w-full aspect-[16/10] object-cover rounded-[2px] bg-slate-200"
                        />
                        {item.after_photo_url ? (
                          <img src={item.after_photo_url} alt="After" className="w-full aspect-[16/10] object-cover rounded-[2px]" />
                        ) : (
                          <div className="w-full aspect-[16/10] rounded-[2px] bg-white border border-dashed border-[#CBD5E1] flex items-center justify-center text-[10px] font-bold text-[#6B7280] text-center p-2">
                            Awaiting Verified Fix Photo
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border ${CATEGORY_META[item.category]?.bgClass}`}>
                          {CATEGORY_META[item.category]?.label}
                        </span>
                        <span className="text-[11px] font-bold text-[#525866]">Ward {item.ward_number}</span>
                      </div>
                      <h3 className="font-extrabold text-[#0F172A] text-sm">{item.title}</h3>
                      <p className="text-[11px] text-[#525866]">{item.street_address}, {item.suburb}</p>
                      <div className="pt-2 flex items-center justify-between text-[11px] text-[#525866] border-t border-[#E2E6EC]">
                        <span className="flex items-center gap-1 font-semibold text-[#003A70]">
                          <Users className="w-3.5 h-3.5" /> {item.resident_reports_count} affected
                        </span>
                        <span className="flex items-center gap-1 font-mono text-[#6B7280]">
                          <Clock className="w-3 h-3" /> {formatTimeAgo(item.verified_at || item.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-2.5 bg-[#F5F7FA] border-t border-[#DCE3EC] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleTrackCase(item.case_number || item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[#003A70] hover:bg-[#0066B3] text-white text-[11px] font-bold cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Track Live
                    </button>
                    <a
                      href={buildPublicShareLink(item)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[#25D366] text-[#0F172A] text-[11px] font-extrabold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Share
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <UssdSimulatorModal
        open={ussdOpen}
        onClose={() => setUssdOpen(false)}
        onGlobalRefresh={() => {
          loadFeed();
          onGlobalRefresh?.();
        }}
      />
    </div>
  );
}
