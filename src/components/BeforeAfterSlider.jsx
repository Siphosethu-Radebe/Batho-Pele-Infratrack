import React, { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

export default function BeforeAfterSlider({ beforeUrl, afterUrl, beforeLabel = 'BEFORE REPAIR', afterLabel = 'AFTER REPAIR' }) {
  const [pos, setPos] = useState(50);

  if (!beforeUrl || !afterUrl) return null;

  return (
    <div className="bg-white border border-[#D9DDE2] overflow-hidden">
      <div className="px-3.5 py-2 bg-[#141414] text-white flex items-center justify-between text-xs font-bold">
        <span className="flex items-center gap-1.5">
          <MoveHorizontal className="w-4 h-4 text-[#14B8A6]" />
          Interactive 4D Before / After Wipe Inspection (Drag Slider)
        </span>
        <span className="font-mono text-[11px] text-[#14B8A6]">{pos}% REVEAL</span>
      </div>

      <div className="relative aspect-[16/9] w-full bg-[#141414] select-none overflow-hidden">
        <img src={afterUrl} alt={afterLabel} className="absolute inset-0 w-full h-full object-cover" />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          <img src={beforeUrl} alt={beforeLabel} className="w-full h-full object-cover" />
        </div>

        {/* Teal Divider Beam & Draggable Handle */}
        <div
          className="absolute top-0 bottom-0 w-1 bg-[#14B8A6] shadow-[0_0_14px_rgba(20,184,166,0.9)] pointer-events-none"
          style={{ left: `${pos}%` }}
        >
          <div className="keep-circle absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#141414] border-2 border-[#14B8A6] text-white flex items-center justify-center shadow-lg">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>

        <div className="absolute top-3 left-3 bg-[#141414]/90 text-white font-mono text-[11px] font-bold px-2.5 py-1 border border-[#525866]">
          {beforeLabel}
        </div>
        <div className="absolute top-3 right-3 bg-[#0D6E6E]/95 text-white font-mono text-[11px] font-bold px-2.5 py-1 border border-[#14B8A6]">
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
