import React, { useState } from 'react';
import { X, Smartphone, Signal, Send, RotateCcw, ShieldCheck } from 'lucide-react';
import { api } from '../api.js';

const HOME_MENU = `BATHO PELE INFRATRACK (*134*22846#)
Zero-Data Civic Service (R0.00)

1. Report Pothole / Leak / Light
2. Track My Case Number
3. Confirm or Dispute Repair
4. Verify MFMA Certificate
0. Exit`;

export default function UssdSimulatorModal({ open, onClose, onGlobalRefresh }) {
  const [step, setStep] = useState('HOME');
  const [screen, setScreen] = useState(HOME_MENU);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({});

  if (!open) return null;

  const resetSession = () => {
    setStep('HOME');
    setScreen(HOME_MENU);
    setInput('');
    setDraft({});
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val && step !== 'DONE') return;
    setInput('');

    if (val === '0' && step === 'HOME') {
      onClose?.();
      return;
    }
    if (val === '00' || step === 'DONE') {
      resetSession();
      return;
    }

    if (step === 'HOME') {
      if (val === '1') {
        setStep('REPORT_CAT');
        setScreen(`SELECT FAULT TYPE:\n\n1. Pothole / Road Damage\n2. Burst Pipe / Water Leak\n3. Streetlight / High-Mast\n\n00. Back to Menu`);
      } else if (val === '2') {
        setStep('TRACK_INPUT');
        setScreen(`TRACK CASE NUMBER:\n\nEnter Case # or Work Order\n(e.g. BP-2026-W18-1012)\n\n00. Back to Menu`);
      } else if (val === '3') {
        setStep('QA_WO');
        setScreen(`CROWD-QA REPAIR CHECK:\n\nEnter Work Order ID\n(e.g. WO-2026-1006)\n\n00. Back to Menu`);
      } else if (val === '4') {
        setStep('CERT_INPUT');
        setScreen(`VERIFY MFMA CERTIFICATE:\n\nEnter Certificate Ref\n(e.g. CERT-MFMA-2026-0101)\n\n00. Back to Menu`);
      } else {
        setScreen(`Invalid option "${val}".\n\n${HOME_MENU}`);
      }
      return;
    }

    if (step === 'REPORT_CAT') {
      const map = { '1': 'POTHOLE', '2': 'WATER_LEAK', '3': 'STREETLIGHT' };
      const cat = map[val];
      if (!cat) {
        setScreen(`Reply 1, 2 or 3.\n1. Pothole\n2. Water Leak\n3. Streetlight`);
        return;
      }
      setDraft({ category: cat });
      setStep('REPORT_WARD');
      setScreen(`CATEGORY: ${cat}\n\nEnter Ward Number (e.g. 5, 14, 18, 31):\n\n00. Back`);
      return;
    }

    if (step === 'REPORT_WARD') {
      const wardNum = Number(val);
      if (!Number.isFinite(wardNum) || wardNum < 1 || wardNum > 100) {
        setScreen(`Enter a valid Ward number (1-100).\nExample: 18`);
        return;
      }
      setDraft((d) => ({ ...d, ward_number: wardNum }));
      setStep('REPORT_STREET');
      setScreen(`WARD ${wardNum} SELECTED.\n\nReply with Street Name & Landmark:\n(e.g. Bapedi St near Clinic)`);
      return;
    }

    if (step === 'REPORT_STREET') {
      setBusy(true);
      try {
        const res = await api.reportResidentFault({
          category: draft.category,
          ward_number: draft.ward_number,
          street_address: val,
          description: `Logged via Zero-Data USSD *134*22846# (${val})`,
          resident_name: 'USSD Citizen Caller',
          resident_phone: '+27820001340',
        });
        setStep('DONE');
        setScreen(
          res.merged
            ? `MERGED WITH ACTIVE CASE!\n\nCase #: ${res.case_number}\nOrder: ${res.work_order?.id}\nResidents Affected: ${res.work_order?.resident_reports_count}\nPriority escalated!\n\nReply 00 for Main Menu.`
            : `FAULT LOGGED (FREE SMS SENT)\n\nCase #: ${res.case_number}\nOrder: ${res.work_order?.id}\nWard ${draft.ward_number} • ${val}\n\nReply 00 for Main Menu.`
        );
        onGlobalRefresh?.();
      } catch (err) {
        setStep('DONE');
        setScreen(`ERROR: ${err.message}\n\nReply 00 for Main Menu.`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (step === 'TRACK_INPUT') {
      setBusy(true);
      try {
        const res = await api.trackResidentCase(val);
        const c = res.case_record;
        setStep('DONE');
        setScreen(
          `CASE FOUND:\n${c.case_number} (${c.id})\nStatus: ${c.public_status}\nWard ${c.ward_number}: ${c.street_address}\nResidents Merged: ${c.resident_reports_count || 1}\nCert: ${c.certificate_number || 'Pending'}\n\nReply 00 for Main Menu.`
        );
      } catch (err) {
        setStep('DONE');
        setScreen(`NOT FOUND: ${err.message}\n\nReply 00 for Main Menu.`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (step === 'QA_WO') {
      setDraft({ work_order_id: val.toUpperCase() });
      setStep('QA_VERDICT');
      setScreen(`WORK ORDER ${val.toUpperCase()}:\n\n1. Confirm Repair FIXED\n2. Dispute Quality (FREEZE PAYOUT)\n\n00. Back`);
      return;
    }

    if (step === 'QA_VERDICT') {
      const verdict = val === '1' ? 'CONFIRM_FIXED' : val === '2' ? 'DISPUTE_QUALITY' : null;
      if (!verdict) {
        setScreen(`Reply 1 (Confirm Fixed) or 2 (Dispute Quality).`);
        return;
      }
      setBusy(true);
      try {
        await api.submitResidentVerdict(draft.work_order_id, {
          verdict,
          resident_name: 'USSD Ward Resident',
          comment:
            verdict === 'CONFIRM_FIXED'
              ? 'Confirmed repaired via *134*22846# USSD'
              : 'Disputed workmanship via *134*22846# USSD — hold payment!',
        });
        setStep('DONE');
        setScreen(
          verdict === 'CONFIRM_FIXED'
            ? `THANK YOU!\nConfirmed ${draft.work_order_id} as FIXED on Ward Ledger.\n\nReply 00 for Main Menu.`
            : `PAYOUT FROZEN!\nQuality dispute logged on ${draft.work_order_id}. MFMA payment held for inspection.\n\nReply 00 for Main Menu.`
        );
        onGlobalRefresh?.();
      } catch (err) {
        setStep('DONE');
        setScreen(`ERROR: ${err.message}\n\nReply 00 for Main Menu.`);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (step === 'CERT_INPUT') {
      setBusy(true);
      try {
        const res = await api.verifyPublicCertificate(val);
        const c = res.certificate;
        setStep('DONE');
        setScreen(
          res.verified
            ? `AUTHENTIC MFMA CERT ✓\n${c.cert_number}\nContractor: ${c.contractor_name}\nNet EFT: R${Number(c.net_payable_zar || 0).toLocaleString()}\nSeal: SHA-256 VERIFIED\n\nReply 00 for Main Menu.`
            : `WARNING: INVALID SEAL!\nDO NOT AUTHORISE PAYMENT.\n\nReply 00 for Main Menu.`
        );
      } catch {
        setStep('DONE');
        setScreen(`FAILED — NOT FOUND!\n"${val}" is NOT a valid MFMA certificate. DO NOT PAY.\n\nReply 00 for Main Menu.`);
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[1150] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-[4px] border-2 border-[#003A70] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-[#003A70] text-white flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Smartphone className="w-4 h-4 text-[#93C5FD]" />
            <span>Zero-Data USSD Simulator (*134*22846#)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 bg-[#00284E] hover:bg-[#0066B3] text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 bg-[#F5F7FA] space-y-4">
          <div className="text-[11px] text-[#334155] bg-[#EDF4FA] border border-[#C8DDF0] p-2.5 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#003A70] shrink-0 mt-0.5" />
            <span>
              Works on any R150 feature phone with <b>R0.00 airtime / 0MB data</b> (Vodacom, MTN, Telkom, Cell C). Connected live to the Batho Pele InfraTrack database.
            </span>
          </div>

          {/* Authentic Feature-Phone USSD Handset Frame */}
          <div className="bg-[#0F172A] rounded-2xl p-4 border-4 border-[#334155] shadow-inner space-y-3">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8]">
              <span className="flex items-center gap-1">
                <Signal className="w-3 h-3 text-[#38BDF8]" /> SA-GOV ZERO-RATED
              </span>
              <span>*134*22846#</span>
            </div>

            <pre className="bg-[#DCE8D5] text-[#0F172A] font-mono text-xs leading-relaxed p-3.5 rounded border-2 border-[#94A3B8] min-h-[190px] whitespace-pre-wrap break-words">
              {busy ? 'Contacting Municipal Registry...' : screen}
            </pre>

            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={step === 'DONE' ? 'Type 00 for menu...' : 'Reply here (e.g. 1, 2, 3, 4)...'}
                autoFocus
                className="flex-1 bg-white text-[#0F172A] font-mono text-xs px-3 py-2 rounded border border-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-2 bg-[#0066B3] hover:bg-[#0284C7] text-white text-xs font-bold rounded inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>

            <div className="flex items-center justify-between pt-1">
              <div className="flex gap-1.5">
                {step === 'HOME' && ['1', '2', '3', '4'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setInput(opt);
                    }}
                    className="px-2.5 py-1 bg-[#1E293B] hover:bg-[#334155] text-white font-mono text-[11px] font-bold rounded cursor-pointer"
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={resetSession}
                className="inline-flex items-center gap-1 text-[10px] font-mono text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Restart *134*22846#
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
