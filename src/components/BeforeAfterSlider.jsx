import React, { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

export default function BeforeAfterSlider({ beforeUrl, afterUrl, beforeLabel = 'BEFORE REPAIR', afterLabel = 'AFTER REPAIR' }) {
  const [pos, setPos] = useState(50);

  if (!beforeUrl || !afterUrl) return null;

  return (
    <div className="bg-white border border-[#DCE3EC] overflow-hidden">
      <div className="px-3.5 py-2 bg-[#003A70] text-white flex items-center justify-between text-xs font-bold">
        <span className="flex items-center gap-1.5">
          <MoveHorizontal className="w-4 h-4 text-[#60A5FA]" />
          Interactive Before / After Wipe Comparison (Drag Slider)
        </span>
        <span className="font-mono text-[11px] text-[#93C5FD]">{pos}% REVEAL</span>
      </div>

      <div className="relative aspect-[16/9] w-full bg-[#0F172A] select-none overflow-hidden">
        <img src={afterUrl} alt={afterLabel} className="absolute inset-0 w-full h-full object-cover" />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          <img src={beforeUrl} alt={beforeLabel} className="w-full h-full object-cover" />
        </div>

        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,102,179,0.9)] pointer-events-none"
          style={{ left: `${pos}%` }}
        >
          <div className="keep-circle absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#003A70] border-2 border-white text-white flex items-center justify-center shadow-lg">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>

        <div className="absolute top-3 left-3 bg-[#0F172A]/85 text-white font-mono text-[11px] font-bold px-2.5 py-1 border border-white/30">
          {beforeLabel}
        </div>
        <div className="absolute top-3 right-3 bg-[#003A70]/90 text-white font-mono text-[11px] font-bold px-2.5 py-1 border border-[#60A5FA]">
          {afterLabel}
        </div>

        <input
          type="range"
          min={2}
          max={98}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Drag to compare Before and After photos"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
        />
      </div>
    </div>
  );
}
