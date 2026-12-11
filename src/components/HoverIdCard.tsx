import React from 'react';
import {
  FileText,
  Cpu,
  BookOpen,
  Wrench,
  RefreshCw,
  ShoppingCart,
  MessageSquare,
} from 'lucide-react';
import { ElectricalSpecItem, IdentificationConfidence } from '../types/electronics';

export interface HoverCardData {
  title: string;
  category: string;
  partNumber: string;
  manufacturer: string;
  explanation: string;
  mainFunction: string;
  specs: ElectricalSpecItem[];
  packageType: string;
  confidence: IdentificationConfidence;
  simulationLabel?: string;
  catalogTypeId?: string;
  designator?: string;
}

interface HoverIdCardProps {
  data: HoverCardData;
  x: number;
  y: number;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onOpenDetail: (initialTab: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing') => void;
  onAskAi?: (prompt: string) => void;
}

const CONFIDENCE_LABELS: Record<IdentificationConfidence, { text: string; tone: string }> = {
  confirmed: { text: 'Confirmed identification', tone: 'text-emerald-400' },
  probable: { text: 'Probable identification', tone: 'text-[#FACC15]' },
  possible: { text: 'Possible identification', tone: 'text-amber-400' },
  unknown: { text: 'Unknown component', tone: 'text-rose-400' },
};

export const HoverIdCard: React.FC<HoverIdCardProps> = ({
  data,
  x,
  y,
  onMouseEnter,
  onMouseLeave,
  onOpenDetail,
  onAskAi,
}) => {
  const conf = CONFIDENCE_LABELS[data.confidence] ?? CONFIDENCE_LABELS.possible;

  // Smart viewport clamping so card never clips off-screen
  const cardWidth = 340;
  const cardEstHeight = 320;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  let left = x + 16;
  if (left + cardWidth > vw - 16) {
    left = Math.max(12, x - cardWidth - 16);
  }
  let top = y - 20;
  if (top + cardEstHeight > vh - 16) {
    top = Math.max(12, vh - cardEstHeight - 16);
  }
  if (top < 56) top = 56;

  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ left, top, width: cardWidth }}
      className="fixed z-50 bg-[#14171D] border border-[#FACC15]/60 shadow-2xl shadow-black/70 text-[#E6E8EC] pointer-events-auto transition-opacity duration-150"
    >
      {/* Header block */}
      <div className="px-3.5 py-2.5 border-b border-[#262B35] bg-[#181C24]">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
          <span className="truncate">
            {data.designator ? `${data.designator} · ` : ''}
            {data.category}
          </span>
          <span className={`shrink-0 font-medium ${conf.tone}`}>{conf.text}</span>
        </div>
        <h4 className="text-sm font-semibold text-white mt-0.5 leading-snug">{data.title}</h4>
        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#CBD5E1] mt-1">
          <span>{data.manufacturer}</span>
          <span className="text-[#475569]">·</span>
          <span className="text-[#FACC15]">{data.partNumber}</span>
          <span className="text-[#475569]">·</span>
          <span>{data.packageType}</span>
        </div>
      </div>

      {/* Body */}
      <div className="px-3.5 py-2.5 space-y-2 text-xs">
        <p className="text-[#CBD5E1] leading-relaxed">{data.explanation}</p>
        <div className="text-[11px] text-[#94A3B8]">
          <span className="text-[#E2E8F0] font-medium">Function: </span>
          {data.mainFunction}
        </div>

        {data.specs.length > 0 && (
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1.5 border-t border-[#232833] text-[11px]">
            {data.specs.slice(0, 4).map((s) => (
              <div key={s.label} className="truncate">
                <span className="text-[#64748B]">{s.label}: </span>
                <span className="font-mono text-[#E2E8F0]">
                  {s.value}
                  {s.unit ? ` ${s.unit}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}

        {data.simulationLabel && (
          <div className="text-[11px] text-[#94A3B8] pt-1 border-t border-[#232833]">
            Simulation model: <span className="text-[#E2E8F0] font-medium">{data.simulationLabel}</span>
          </div>
        )}
      </div>

      {/* Interactive action links */}
      <div className="px-3 py-2 bg-[#101217] border-t border-[#262B35] grid grid-cols-3 gap-1 text-[11px]">
        <button
          onClick={() => onOpenDetail('overview')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-[#CBD5E1] hover:text-[#FACC15] hover:bg-[#1C2029] transition-colors whitespace-nowrap cursor-pointer"
        >
          <FileText className="w-3 h-3 shrink-0" />
          Datasheet
        </button>
        <button
          onClick={() => onOpenDetail('pinout')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-[#CBD5E1] hover:text-[#FACC15] hover:bg-[#1C2029] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Cpu className="w-3 h-3 shrink-0" />
          Pinout
        </button>
        <button
          onClick={() => onOpenDetail('operation')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-[#CBD5E1] hover:text-[#FACC15] hover:bg-[#1C2029] transition-colors whitespace-nowrap cursor-pointer"
        >
          <BookOpen className="w-3 h-3 shrink-0" />
          How It Works
        </button>
        <button
          onClick={() => onOpenDetail('testing')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-[#CBD5E1] hover:text-[#FACC15] hover:bg-[#1C2029] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Wrench className="w-3 h-3 shrink-0" />
          How To Test
        </button>
        <button
          onClick={() => onOpenDetail('purchasing')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-[#CBD5E1] hover:text-[#FACC15] hover:bg-[#1C2029] transition-colors whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="w-3 h-3 shrink-0" />
          Replacements
        </button>
        <button
          onClick={() => onOpenDetail('purchasing')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-[#FACC15] hover:bg-[#FACC15]/10 transition-colors font-medium whitespace-nowrap cursor-pointer"
        >
          <ShoppingCart className="w-3 h-3 shrink-0" />
          Purchase
        </button>
        {onAskAi && (
          <button
            onClick={() =>
              onAskAi(`Explain the ${data.title} (${data.partNumber}), its pinout, and how to test it safely.`)
            }
            className="col-span-3 flex items-center justify-center gap-1.5 px-2 py-1.5 mt-0.5 border-t border-[#232833] text-[#94A3B8] hover:text-white hover:bg-[#1C2029] transition-colors cursor-pointer"
          >
            <MessageSquare className="w-3 h-3" />
            Ask AI Assistant about this component
          </button>
        )}
      </div>
    </div>
  );
};
