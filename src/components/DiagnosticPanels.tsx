import React, { useState } from 'react';
import { Volume2, X, Activity } from 'lucide-react';
import {
  DmmMode,
  DmmProbeState,
  OscilloscopeChannelData,
  PlacedComponent,
  SimulationResult,
  WireConnection,
} from '../types/electronics';
import { measureWithMultimeter } from '../engine/circuitSimulator';

interface DigitalMultimeterPanelProps {
  dmm: DmmProbeState;
  setDmm: React.Dispatch<React.SetStateAction<DmmProbeState>>;
  components: PlacedComponent[];
  wires: WireConnection[];
  simResult: SimulationResult | null;
}

const DMM_MODES: { id: DmmMode; label: string; short: string }[] = [
  { id: 'DC_V', label: 'DC Voltage (V)', short: 'DC V' },
  { id: 'RES_OHM', label: 'Resistance (Ω)', short: 'Ω' },
  { id: 'CONTINUITY', label: 'Continuity', short: 'CONT' },
  { id: 'DC_MA', label: 'Current (mA)', short: 'mA' },
  { id: 'DIODE', label: 'Diode Drop', short: 'DIODE' },
];

export const DigitalMultimeterPanel: React.FC<DigitalMultimeterPanelProps> = ({
  dmm,
  setDmm,
  components,
  wires,
  simResult,
}) => {
  const [lastNote, setLastNote] = useState<string>(
    'Select Red & Black probe pins on the canvas, then press MEASURE.'
  );

  if (!dmm.open) return null;

  const describeTarget = (target: { componentId: string; pinId: string } | null) => {
    if (!target) return 'Unconnected';
    const comp = components.find((c) => c.id === target.componentId);
    return comp ? `${comp.designator}:${target.pinId.toUpperCase()}` : 'Unconnected';
  };

  const handleMeasure = () => {
    const reading = measureWithMultimeter(
      dmm.mode,
      dmm.redTarget,
      dmm.blackTarget,
      components,
      wires,
      simResult
    );
    setDmm((prev) => ({
      ...prev,
      measuredValue: reading.value,
      measuredUnit: reading.unit,
      continuityBeep: reading.beep,
      measurementRequested: true,
    }));
    setLastNote(reading.note);
  };

  return (
    <div className="absolute top-3 right-3 z-30 w-72 bg-[#14171D] border border-[#384152] shadow-2xl select-none">
      <div className="flex items-center justify-between px-3 py-2 bg-[#1A1E27] border-b border-[#262B35]">
        <div className="text-xs font-semibold text-[#FACC15] tracking-tight">
          Digital Multimeter (DMM)
        </div>
        <button
          onClick={() => setDmm((p) => ({ ...p, open: false, placingProbe: null }))}
          className="text-[#94A3B8] hover:text-white cursor-pointer"
          aria-label="Close multimeter"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* LCD Display */}
      <div className="m-3 p-3 bg-[#090C10] border border-[#262B35]">
        <div className="flex items-center justify-between text-[10px] font-mono text-[#64748B] mb-1">
          <span>{DMM_MODES.find((m) => m.id === dmm.mode)?.label}</span>
          {dmm.continuityBeep && (
            <span className="flex items-center gap-1 text-[#FACC15] font-semibold">
              <Volume2 className="w-3 h-3" /> BEEP
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-end gap-2">
          <span className="text-2xl font-mono font-semibold text-[#E6E8EC] tabular-nums">
            {dmm.measuredValue ?? '----'}
          </span>
          <span className="text-xs font-mono text-[#FACC15]">{dmm.measuredUnit}</span>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="px-3 pb-2 grid grid-cols-5 gap-1">
        {DMM_MODES.map((m) => (
          <button
            key={m.id}
            onClick={() =>
              setDmm((p) => ({
                ...p,
                mode: m.id,
                measuredValue: null,
                measuredUnit: '',
                continuityBeep: false,
              }))
            }
            className={`py-1.5 text-[11px] font-mono border transition-colors cursor-pointer ${
              dmm.mode === m.id
                ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                : 'bg-[#191D25] text-[#CBD5E1] border-[#2B3240] hover:border-[#4B5568]'
            }`}
          >
            {m.short}
          </button>
        ))}
      </div>

      {/* Probe Placement Buttons */}
      <div className="px-3 py-2 space-y-1.5 border-t border-[#232833] text-xs">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() =>
              setDmm((p) => ({
                ...p,
                placingProbe: p.placingProbe === 'red' ? null : 'red',
              }))
            }
            className={`px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
              dmm.placingProbe === 'red'
                ? 'bg-red-600 text-white border-red-400'
                : 'bg-[#1A1D24] text-red-400 border-red-900/60 hover:border-red-500'
            }`}
          >
            {dmm.placingProbe === 'red' ? 'Click Pin…' : 'Place Red (+)'}
          </button>
          <span className="font-mono text-[11px] text-[#CBD5E1] truncate">
            {describeTarget(dmm.redTarget)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() =>
              setDmm((p) => ({
                ...p,
                placingProbe: p.placingProbe === 'black' ? null : 'black',
              }))
            }
            className={`px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
              dmm.placingProbe === 'black'
                ? 'bg-slate-600 text-white border-slate-400'
                : 'bg-[#1A1D24] text-[#CBD5E1] border-[#384152] hover:border-slate-400'
            }`}
          >
            {dmm.placingProbe === 'black' ? 'Click Pin…' : 'Place Black (−)'}
          </button>
          <span className="font-mono text-[11px] text-[#CBD5E1] truncate">
            {describeTarget(dmm.blackTarget)}
          </span>
        </div>
      </div>

      {/* Measure CTA */}
      <div className="px-3 pb-3 pt-1.5 space-y-1.5">
        <button
          onClick={handleMeasure}
          className="w-full py-2 text-xs font-semibold bg-[#FACC15] text-[#0B0C0E] hover:bg-[#FDE047] transition-colors cursor-pointer"
        >
          MEASURE NOW
        </button>
        <p className="text-[11px] text-[#94A3B8] leading-snug">{lastNote}</p>
      </div>
    </div>
  );
};

interface OscilloscopeViewProps {
  waveforms: OscilloscopeChannelData[];
}

const TRACE_COLORS = ['#FACC15', '#38BDF8', '#22C55E', '#F97316'];

export const OscilloscopeView: React.FC<OscilloscopeViewProps> = ({ waveforms }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [vScale, setVScale] = useState(2); // Volts per division

  if (waveforms.length === 0) {
    return (
      <div className="flex items-center gap-3 p-4 text-xs text-[#94A3B8]">
        <Activity className="w-4 h-4 text-[#64748B]" />
        <span>
          Press START TEST on a powered circuit (DC rails, RC capacitor networks, or NE555 timer) to capture waveforms on the oscilloscope.
        </span>
      </div>
    );
  }

  const active = waveforms[Math.min(selectedIdx, waveforms.length - 1)];
  const maxTime = Math.max(1, active.samples[active.samples.length - 1]?.timeMs ?? 100);
  const w = 520;
  const h = 136;
  const zeroY = h - 22;
  const pxPerVolt = (h - 32) / (vScale * 5);

  const polylinePoints = active.samples
    .map((pt) => {
      const px = 28 + (pt.timeMs / maxTime) * (w - 40);
      const py = Math.max(8, Math.min(h - 8, zeroY - pt.voltage * pxPerVolt));
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 p-3">
      <div className="lg:col-span-3 bg-[#090C10] border border-[#262B35] p-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36">
          {/* Graticule grid */}
          {[0, 1, 2, 3, 4, 5].map((row) => {
            const y = zeroY - row * ((h - 32) / 5);
            return (
              <g key={row}>
                <line x1={28} y1={y} x2={w - 12} y2={y} stroke="#1E2530" strokeWidth={1} />
                <text x={24} y={y + 3} textAnchor="end" fill="#64748B" fontSize={8} fontFamily="IBM Plex Mono">
                  {(row * vScale).toFixed(0)}V
                </text>
              </g>
            );
          })}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((col) => {
            const x = 28 + (col / 8) * (w - 40);
            return <line key={col} x1={x} y1={8} x2={x} y2={h - 16} stroke="#1E2530" strokeWidth={1} />;
          })}
          {/* Trace */}
          <polyline
            points={polylinePoints}
            fill="none"
            stroke={TRACE_COLORS[selectedIdx % TRACE_COLORS.length]}
            strokeWidth={2}
          />
          <text x={w - 14} y={h - 4} textAnchor="end" fill="#64748B" fontSize={8.5} fontFamily="IBM Plex Mono">
            Timebase: {(maxTime / 8).toFixed(1)} ms/div · Total {maxTime.toFixed(1)} ms
          </text>
        </svg>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex flex-wrap gap-1">
          {waveforms.map((wf, idx) => (
            <button
              key={wf.label}
              onClick={() => setSelectedIdx(idx)}
              className={`px-2 py-1 text-[11px] font-mono border cursor-pointer truncate max-w-full ${
                selectedIdx === idx
                  ? 'border-[#FACC15] text-[#FACC15] bg-[#1B1F29]'
                  : 'border-[#262B35] text-[#94A3B8] hover:text-white'
              }`}
            >
              CH{idx + 1}: {wf.label}
            </button>
          ))}
        </div>

        <div className="border border-[#262B35] bg-[#12151C] p-2.5 space-y-1 font-mono text-[11px]">
          <div className="flex justify-between">
            <span className="text-[#64748B]">Vmax</span>
            <span className="text-white">{active.vMax.toFixed(2)} V</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Vmin</span>
            <span className="text-white">{active.vMin.toFixed(2)} V</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Freq</span>
            <span className="text-[#FACC15]">
              {active.frequencyHz > 0 ? `${active.frequencyHz.toFixed(1)} Hz` : 'DC / Transient'}
            </span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-[#232833]">
            <span className="text-[#64748B]">V/div</span>
            <div className="flex gap-1">
              {[1, 2, 5].map((s) => (
                <button
                  key={s}
                  onClick={() => setVScale(s)}
                  className={`px-1.5 py-0.5 border cursor-pointer ${
                    vScale === s ? 'border-[#FACC15] text-[#FACC15]' : 'border-[#2B3240] text-[#94A3B8]'
                  }`}
                >
                  {s}V
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
