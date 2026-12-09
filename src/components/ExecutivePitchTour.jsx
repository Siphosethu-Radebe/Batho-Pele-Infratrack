import React from 'react';
import { Play, ChevronRight, ChevronLeft, X, ShieldCheck } from 'lucide-react';

export const PITCH_STEPS = [
  {
    id: 'VISUAL_FRAUD',
    title: '1. AI Visual Fraud & 64-Bit pHash Interception',
    subtitle:
      'Inspect WO-2026-1005: our Perceptual Photo Auditor catches recycled/cropped photos and unfixed Before=After fakes, freezing R 34 200 before EFT.',
  },
  {
    id: 'SIU_DOSSIER',
    title: '2. Printable SIU / AGSA Section 32 Forensic Dossier',
    subtitle:
      'One click generates a cryptographically sealed MFMA Section 32 investigation pack with GPS distances, SHA-256 hashes, witness statements, and audit ledger.',
  },
  {
    id: 'CERT_VERIFIER',
    title: '3. Public AGSA Cryptographic Certificate Verifier',
    subtitle:
      'Any CFO, auditor, or citizen can independently verify CERT-MFMA-2026-0101 (or reject forged certificates) via QR code and SHA-256 checksum.',
  },
  {
    id: 'ERP_GATE',
    title: '4. SAP / Sebata / Munsoft ERP EFT Batch Gatekeeper',
    subtitle:
      'Reconciles every municipal contractor invoice against MFMA certificates, 10% retention, SARS CSD Tax Pins, and Crowd-QA disputes prior to bank EFT.',
  },
  {
    id: 'AGSA_CHAIN',
    title: '5. Tamper-Evident AGSA Hash-Chained Audit Ledger',
    subtitle:
      'Every action links cryptographically to the previous SHA-256 hash — proving zero deletions or alterations to the Auditor-General.',
  },
  {
    id: 'NATIONAL_ROLLUP',
    title: '6. National Multi-Municipality & Zero-Data USSD Scale',
    subtitle:
      'Federated National Treasury roll-up across metros & SANRAL corridors, paired with Zero-Data USSD (*134*22846#) for citizens without smartphones.',
  },
];

export default function ExecutivePitchTour({
  activeStepIndex,
  onSelectStep,
  onClose,
}) {
  if (activeStepIndex === null || activeStepIndex === undefined) return null;
  const step = PITCH_STEPS[activeStepIndex] || PITCH_STEPS[0];
  const isFirst = activeStepIndex === 0;
  const isLast = activeStepIndex === PITCH_STEPS.length - 1;

  return (
    <div className="no-print fixed bottom-4 left-4 z-[1250] w-[calc(100%-2rem)] max-w-lg bg-white border-2 border-[#003A70] shadow-2xl rounded-[3px] overflow-hidden">
      <div className="px-4 py-2 bg-[#003A70] text-white flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider">
          <Play className="w-3.5 h-3.5 text-[#93C5FD]" />
          <span>Executive Pitch Tour ({activeStepIndex + 1} / {PITCH_STEPS.length})</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 hover:bg-[#0066B3] text-white cursor-pointer"
          aria-label="Exit Executive Pitch Tour"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3 text-xs">
        <div>
          <div className="font-gov-serif text-sm font-black text-[#003A70] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0066B3] shrink-0" />
            <span>{step.title}</span>
          </div>
          <p className="text-[#475569] mt-1 leading-relaxed">{step.subtitle}</p>
        </div>

        {/* Step Progress Dots */}
        <div className="flex items-center gap-1">
          {PITCH_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectStep(idx)}
              className={`h-1.5 flex-1 cursor-pointer transition ${
                idx === activeStepIndex
                  ? 'bg-[#0066B3]'
                  : idx < activeStepIndex
                  ? 'bg-[#003A70]'
                  : 'bg-[#DCE3EC]'
              }`}
              title={s.title}
            />
          ))}
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onSelectStep(activeStepIndex - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#F5F7FA] hover:bg-[#EDF4FA] disabled:opacity-40 text-[#003A70] border border-[#DCE3EC] font-bold rounded-[2px] cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Previous
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-4 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white font-bold rounded-[2px] cursor-pointer"
            >
              Finish Tour ✓
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectStep(activeStepIndex + 1)}
              className="inline-flex items-center gap-1 px-4 py-1.5 bg-[#003A70] hover:bg-[#0066B3] text-white font-bold rounded-[2px] cursor-pointer"
            >
              Next Step
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
