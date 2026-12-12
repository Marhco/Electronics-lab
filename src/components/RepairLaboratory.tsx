import React, { useState, useMemo } from 'react';
import {
  Play,
  RotateCcw,
  Wrench,
  Thermometer,
  Gauge,
  Trash2,
  PackagePlus,
  CheckCircle2,
  XCircle,
  Volume2,
  Info,
  Lock,
} from 'lucide-react';
import { REPAIR_SCENARIOS } from '../data/repairScenarios';
import { getComponentDef } from '../data/componentCatalog';
import { ComponentDefinition, ModuleId, RepairComponentSlot } from '../types/electronics';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { FeatureGateBanner } from './FeatureGateBanner';

interface RepairLaboratoryProps {
  onInspectComponentDetail: (
    def: ComponentDefinition,
    tab?: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing'
  ) => void;
  onAskAi: (prompt: string) => void;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
}

type ProbeMode = 'DC_V' | 'RES_GND' | 'ACROSS_OHM' | 'DIODE' | 'CONTINUITY';

interface SlotBenchState {
  removed: boolean;
  installedPartId: string | null;
}

export const RepairLaboratory: React.FC<RepairLaboratoryProps> = ({
  onInspectComponentDetail,
  onAskAi,
  onOpenMarketplace,
}) => {
  const { checkFeature } = useEntitlements();
  const repairAccess = checkFeature('repair.full_workbench');
  const isFullRepair = repairAccess.access === 'full';

  const [scenarioId, setScenarioId] = useState(REPAIR_SCENARIOS[0].id);
  const [slotStates, setSlotStates] = useState<Record<string, SlotBenchState>>({});
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [probeMode, setProbeMode] = useState<ProbeMode>('RES_GND');
  const [thermalChecked, setThermalChecked] = useState(false);
  const [probeLogs, setProbeLogs] = useState<string[]>([]);
  const [powerTestResult, setPowerTestResult] = useState<'pass' | 'fail' | null>(null);
  const [previewPrompt, setPreviewPrompt] = useState<string | null>(null);

  const scenario = useMemo(
    () => REPAIR_SCENARIOS.find((s) => s.id === scenarioId) ?? REPAIR_SCENARIOS[0],
    [scenarioId]
  );

  const getSlotState = (slotId: string): SlotBenchState =>
    slotStates[slotId] ?? { removed: false, installedPartId: null };

  const isBoardRepaired = useMemo(() => {
    return scenario.slots.every((slot) => {
      const st = getSlotState(slot.id);
      if (st.removed) return false;
      if (slot.isFaultyInitially) {
        return st.installedPartId === slot.requiredReplacementPartId;
      }
      // Healthy original components should still be present or replaced with valid equivalent
      return !st.removed && (st.installedPartId === null || st.installedPartId === slot.requiredReplacementPartId);
    });
  }, [scenario, slotStates]);

  const selectScenario = (id: string) => {
    const idx = REPAIR_SCENARIOS.findIndex((s) => s.id === id);
    if (!isFullRepair && idx > 0) {
      setPreviewPrompt(
        'Cases #2–#4 unlock with the Repair Lab add-on. You can probe Case #1 freely in Preview mode.'
      );
      return;
    }
    setPreviewPrompt(null);
    setScenarioId(id);
    setSlotStates({});
    setSelectedSlotId(null);
    setThermalChecked(false);
    setProbeLogs([]);
    setPowerTestResult(null);
  };

  const selectedSlot: RepairComponentSlot | null =
    scenario.slots.find((s) => s.id === selectedSlotId) ?? null;

  const getActiveMeasurements = (slot: RepairComponentSlot) => {
    const st = getSlotState(slot.id);
    if (st.removed) {
      return {
        voltageV: 0,
        resistanceToGndOhm: 'OL' as const,
        acrossOhms: 'OL' as const,
        diodeDropV: 'OL' as const,
        continuityBeep: false,
        thermalNote: 'Component pads empty (desoldered).',
      };
    }
    return isBoardRepaired ? slot.healthyMeasurements : slot.faultMeasurements;
  };

  const handleProbeSlot = (slot: RepairComponentSlot) => {
    setSelectedSlotId(slot.id);
    const m = getActiveMeasurements(slot);
    let reading = '';
    if (probeMode === 'DC_V') reading = `${m.voltageV.toFixed(2)} V DC`;
    else if (probeMode === 'RES_GND')
      reading =
        m.resistanceToGndOhm === 'OL'
          ? 'OL (Open)'
          : m.resistanceToGndOhm >= 1000
          ? `${(m.resistanceToGndOhm / 1000).toFixed(1)} kΩ to GND`
          : `${m.resistanceToGndOhm} Ω to GND`;
    else if (probeMode === 'ACROSS_OHM')
      reading =
        m.acrossOhms === 'OL'
          ? 'OL (Open Circuit)'
          : m.acrossOhms >= 1000
          ? `${(m.acrossOhms / 1000).toFixed(1)} kΩ across pads`
          : `${m.acrossOhms} Ω across pads`;
    else if (probeMode === 'DIODE')
      reading = m.diodeDropV === 'OL' ? 'OL' : `${m.diodeDropV.toFixed(2)} V (Diode Mode)`;
    else reading = m.continuityBeep ? 'BEEP — Continuity (< 5 Ω)' : 'No Continuity (OL)';

    const entry = `[${probeMode}] ${slot.designator} (${slot.name}) → ${reading}`;
    setProbeLogs((prev) => [entry, ...prev].slice(0, 14));
  };

  const handleDesolder = (slotId: string) => {
    if (!isFullRepair) {
      setPreviewPrompt(
        'Hot-air desoldering and replacement parts installation unlock with the Repair Lab add-on.'
      );
      return;
    }
    setSlotStates((prev) => ({
      ...prev,
      [slotId]: { removed: true, installedPartId: null },
    }));
    setPowerTestResult(null);
  };

  const handleInstallReplacement = (slotId: string, partId: string) => {
    if (!isFullRepair) {
      setPreviewPrompt(
        'Installing replacement components from the parts bin unlocks with the Repair Lab add-on.'
      );
      return;
    }
    setSlotStates((prev) => ({
      ...prev,
      [slotId]: { removed: false, installedPartId: partId },
    }));
    setPowerTestResult(null);
  };

  const handlePowerOnTest = () => {
    setPowerTestResult(isBoardRepaired ? 'pass' : 'fail');
  };

  const selectedState = selectedSlot ? getSlotState(selectedSlot.id) : null;
  const selectedMeas = selectedSlot ? getActiveMeasurements(selectedSlot) : null;

  return (
    <div className="flex flex-1 min-h-0 bg-[#0B0C0E] overflow-hidden">
      {/* Left Case List */}
      <aside className="w-72 shrink-0 bg-[#121419] border-r border-[#262B35] flex flex-col min-h-0">
        <div className="p-3.5 border-b border-[#262B35]">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Wrench className="w-3.5 h-3.5 text-[#FACC15]" />
            Virtual Repair Laboratory
          </div>
          <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">
            Diagnose faults using your multimeter, thermal check, and hot-air rework station. Defective parts are never highlighted automatically.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {REPAIR_SCENARIOS.map((sc, idx) => {
            const caseLocked = !isFullRepair && idx > 0;
            return (
              <button
                key={sc.id}
                onClick={() => selectScenario(sc.id)}
                className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                  sc.id === scenario.id
                    ? 'border-[#FACC15] bg-[#1B1F29]'
                    : caseLocked
                    ? 'border-[#232833] bg-[#11141A] opacity-80 hover:border-[#3A4356]'
                    : 'border-[#232833] bg-[#15181F] hover:border-[#3A4356]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8]">
                  <span>{sc.deviceType}</span>
                  <span className="flex items-center gap-1 text-[#FACC15]">
                    {caseLocked && <Lock className="w-3 h-3 text-[#94A3B8]" />}
                    {caseLocked ? 'Repair Lab' : sc.difficulty}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white mt-1 leading-snug">{sc.title}</div>
                <div className="text-[11px] text-[#94A3B8] mt-1 line-clamp-2">{sc.symptom}</div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center Interactive Repair Bench */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Case Brief & Tool Strip */}
        <div className="px-4 py-3 bg-[#14171D] border-b border-[#262B35] space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">{scenario.title}</h2>
              <p className="text-xs text-[#CBD5E1] mt-0.5">{scenario.customerReport}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handlePowerOnTest}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                START POWER-ON TEST
              </button>
              <button
                onClick={() => selectScenario(scenario.id)}
                className="flex items-center gap-1.5 px-3 py-2 border border-[#323948] text-xs text-[#CBD5E1] hover:bg-[#1E232D] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Case
              </button>
            </div>
          </div>

          {/* Multimeter Probe Mode Selector + Thermal Camera Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#232833] text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="flex items-center gap-1 text-[#94A3B8] mr-1">
                <Gauge className="w-3.5 h-3.5 text-[#FACC15]" /> Probe Mode:
              </span>
              {(
                [
                  ['RES_GND', 'Ω to GND'],
                  ['ACROSS_OHM', 'Ω Across Component'],
                  ['CONTINUITY', 'Continuity (Beep)'],
                  ['DIODE', 'Diode Mode'],
                  ['DC_V', 'Live DC Voltage'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setProbeMode(id)}
                  className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer whitespace-nowrap ${
                    probeMode === id
                      ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                      : 'bg-[#101217] text-[#CBD5E1] border-[#2C3340] hover:border-[#4B5568]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                if (!isFullRepair) {
                  setPreviewPrompt(
                    'Thermal camera hotspot inspection unlocks with the Repair Lab add-on.'
                  );
                  return;
                }
                setThermalChecked((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] border cursor-pointer whitespace-nowrap ${
                thermalChecked
                  ? 'border-orange-400 bg-orange-950/30 text-orange-300'
                  : 'border-[#2C3340] text-[#CBD5E1] hover:border-orange-400'
              }`}
            >
              {!isFullRepair ? <Lock className="w-3.5 h-3.5" /> : <Thermometer className="w-3.5 h-3.5" />}
              {thermalChecked ? 'Thermal Overlay ON' : 'Check Thermal Camera'}
            </button>
          </div>
        </div>

        {/* Interactive Faulty PCB Stage */}
        <div className="flex-1 overflow-auto p-4 bg-[#0A0C10] flex flex-col gap-4">
          {!isFullRepair && (
            <FeatureGateBanner
              resolution={repairAccess}
              onOpenMarketplace={onOpenMarketplace}
              customMessage={previewPrompt ?? undefined}
            />
          )}
          <div className="border border-[#262B35] bg-[#0D1016] p-3">
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8] mb-2">
              <span>Click any component on the board to probe it with the active DMM mode</span>
              <span className="font-mono text-[#64748B]">Behavioural Fault Simulation</span>
            </div>

            <svg viewBox="0 0 800 380" className="w-full h-72">
              <rect
                x={20}
                y={18}
                width={760}
                height={344}
                rx={8}
                fill={scenario.boardColor}
                stroke="#2C3545"
                strokeWidth={2.5}
              />
              {/* Traces */}
              {scenario.traces.map((tr) =>
                tr.paths.map((pts, i) => (
                  <polyline
                    key={`${tr.id}_${i}`}
                    points={pts}
                    fill="none"
                    stroke={tr.color}
                    strokeWidth={3}
                    strokeOpacity={0.65}
                  />
                ))
              )}

              {/* Component Slots (No automatic fault spoilers!) */}
              {scenario.slots.map((slot) => {
                const st = getSlotState(slot.id);
                const isSel = selectedSlotId === slot.id;
                const m = getActiveMeasurements(slot);
                const isHot = thermalChecked && m.thermalNote.includes('HOTSPOT');

                return (
                  <g
                    key={slot.id}
                    onClick={() => handleProbeSlot(slot)}
                    className="cursor-pointer"
                  >
                    {isHot && (
                      <circle
                        cx={slot.x + slot.w / 2}
                        cy={slot.y + slot.h / 2}
                        r={Math.max(slot.w, slot.h) * 0.9}
                        fill="#F97316"
                        opacity={0.35}
                      />
                    )}
                    <rect
                      x={slot.x}
                      y={slot.y}
                      width={slot.w}
                      height={slot.h}
                      rx={3}
                      fill={st.removed ? '#0A0C10' : '#181C24'}
                      stroke={isSel ? '#FACC15' : st.installedPartId ? '#38BDF8' : '#64748B'}
                      strokeWidth={isSel ? 2.5 : 1.5}
                      strokeDasharray={st.removed ? '4 3' : undefined}
                    />
                    <text
                      x={slot.x + slot.w / 2}
                      y={slot.y - 7}
                      textAnchor="middle"
                      fill={isSel ? '#FACC15' : '#E2E8F0'}
                      fontSize={10.5}
                      fontWeight={700}
                      fontFamily="IBM Plex Mono"
                    >
                      {slot.designator}
                    </text>
                    <text
                      x={slot.x + slot.w / 2}
                      y={slot.y + slot.h / 2 + 3}
                      textAnchor="middle"
                      fill={st.removed ? '#64748B' : '#CBD5E1'}
                      fontSize={8.5}
                      fontFamily="IBM Plex Mono"
                    >
                      {st.removed
                        ? 'REMOVED'
                        : st.installedPartId
                        ? 'REPLACED'
                        : slot.packageType.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Power-On Test Verification Banner (ONLY after user clicks START POWER-ON TEST!) */}
          {powerTestResult && (
            <div
              className={`p-4 border space-y-3 ${
                powerTestResult === 'pass'
                  ? 'border-emerald-500/60 bg-emerald-950/20'
                  : 'border-rose-500/60 bg-rose-950/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-sm text-white">
                  {powerTestResult === 'pass' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-400" />
                  )}
                  {powerTestResult === 'pass'
                    ? 'REPAIR VERIFIED — BOARD PASSED POWER-ON TEST'
                    : 'POWER-ON TEST FAILED — FAULT STILL PRESENT'}
                </div>
              </div>
              <p className="text-xs text-[#E2E8F0]">
                {powerTestResult === 'pass'
                  ? scenario.powerOnChecklist.healthySummary
                  : scenario.powerOnChecklist.faultySummary}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                {(powerTestResult === 'pass'
                  ? scenario.powerOnChecklist.railReadingsHealthy
                  : scenario.powerOnChecklist.railReadingsFaulty
                ).map((r) => (
                  <div key={r.rail} className="p-2.5 bg-[#0D1016] border border-[#262B35]">
                    <div className="text-[#64748B]">{r.rail}</div>
                    <div className="text-white font-semibold mt-0.5">{r.actual}</div>
                    <div className="text-[10px] text-[#94A3B8]">Expected: {r.expected}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Model Transparency Notice */}
          <div className="flex items-start gap-2 text-[11px] text-[#94A3B8] p-3 border border-[#232833] bg-[#12151C]">
            <Info className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
            <span>{scenario.modelDisclaimer}</span>
          </div>
        </div>
      </div>

      {/* Right Rework & Measurement Panel */}
      <aside className="w-80 shrink-0 bg-[#121419] border-l border-[#262B35] flex flex-col min-h-0 text-xs">
        <div className="p-3.5 border-b border-[#262B35] font-semibold text-white">
          Component Probe &amp; Rework Station
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {!selectedSlot || !selectedState || !selectedMeas ? (
            <p className="text-[#64748B] leading-relaxed">
              Click any component on the repair board to measure it with the selected Multimeter mode, inspect its datasheet, desolder it, or solder a replacement part.
            </p>
          ) : (
            <>
              <div className="pb-3 border-b border-[#262B35] space-y-1">
                <div className="font-mono text-[#FACC15] font-semibold">
                  {selectedSlot.designator} · {selectedSlot.packageType}
                </div>
                <div className="text-sm font-semibold text-white">{selectedSlot.name}</div>
                <div className="font-mono text-[11px] text-[#94A3B8]">
                  {selectedSlot.manufacturer} · {selectedSlot.partNumber}
                </div>
              </div>

              {/* Live Probed DMM Readout Card */}
              <div className="p-3 bg-[#090C10] border border-[#2C3340] space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span>DMM Measurement</span>
                  {probeMode === 'CONTINUITY' && selectedMeas.continuityBeep && (
                    <span className="text-[#FACC15] flex items-center gap-1">
                      <Volume2 className="w-3 h-3" /> BEEP
                    </span>
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">DC Voltage:</span>
                  <span className="text-white">{selectedMeas.voltageV.toFixed(2)} V</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Ω to GND:</span>
                  <span className="text-[#FACC15]">
                    {selectedMeas.resistanceToGndOhm === 'OL'
                      ? 'OL'
                      : `${selectedMeas.resistanceToGndOhm} Ω`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Ω Across:</span>
                  <span className="text-white">
                    {selectedMeas.acrossOhms === 'OL' ? 'OL' : `${selectedMeas.acrossOhms} Ω`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Diode Drop:</span>
                  <span className="text-white">
                    {selectedMeas.diodeDropV === 'OL'
                      ? 'OL'
                      : `${selectedMeas.diodeDropV.toFixed(2)} V`}
                  </span>
                </div>
                {thermalChecked && (
                  <div className="pt-1.5 border-t border-[#1E2430] text-orange-300 font-sans">
                    Thermal: {selectedMeas.thermalNote}
                  </div>
                )}
              </div>

              {/* Desolder / Replacement Parts Bin */}
              <div className="space-y-2 pb-3 border-b border-[#262B35]">
                <div className="font-semibold text-[#94A3B8]">Hot-Air Rework Actions</div>
                {!selectedState.removed ? (
                  <button
                    onClick={() => handleDesolder(selectedSlot.id)}
                    className={`w-full flex items-center justify-center gap-1.5 py-2 border cursor-pointer ${
                      isFullRepair
                        ? 'border-rose-500/60 text-rose-300 hover:bg-rose-950/30'
                        : 'border-[#323948] text-[#94A3B8] hover:border-[#FACC15] hover:text-[#FACC15]'
                    }`}
                  >
                    {isFullRepair ? <Trash2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    {isFullRepair
                      ? `Desolder & Remove ${selectedSlot.designator}`
                      : `Desolder ${selectedSlot.designator} (Repair Lab)`}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] text-[#FACC15]">
                      Pads cleaned — choose replacement from Parts Bin to solder onto {selectedSlot.designator}:
                    </div>
                    {scenario.partsBin.map((part) => (
                      <button
                        key={part.id}
                        onClick={() => handleInstallReplacement(selectedSlot.id, part.id)}
                        className="w-full text-left p-2.5 border border-[#2C3340] hover:border-[#FACC15] bg-[#161920] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white">{part.name}</span>
                          <PackagePlus className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                        </div>
                        <div className="font-mono text-[10px] text-[#94A3B8] mt-0.5">
                          {part.partNumber} · {part.specs}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Reference & AI Links */}
              <div className="space-y-1.5">
                {selectedSlot.catalogTypeId && (
                  <button
                    onClick={() => {
                      const def = getComponentDef(selectedSlot.catalogTypeId!);
                      if (def) onInspectComponentDetail(def, 'testing');
                    }}
                    className="w-full py-1.5 px-3 border border-[#2E3545] text-[#CBD5E1] hover:border-[#FACC15] text-left cursor-pointer"
                  >
                    View Testing Guide &amp; Datasheet
                  </button>
                )}
                <button
                  onClick={() =>
                    onAskAi(
                      `In hardware troubleshooting (${scenario.title}), how do I interpret probing ${selectedSlot.designator} (${selectedSlot.name})?`
                    )
                  }
                  className="w-full py-1.5 px-3 border border-[#2E3545] text-[#CBD5E1] hover:border-[#FACC15] text-left cursor-pointer"
                >
                  Ask AI Troubleshooting Theory
                </button>
              </div>
            </>
          )}

          {/* Diagnostic Probe Log */}
          <div className="pt-2 border-t border-[#262B35] space-y-1.5">
            <div className="text-[11px] font-semibold text-[#94A3B8]">Measurement Log</div>
            {probeLogs.length === 0 ? (
              <div className="text-[11px] text-[#64748B]">No probes taken yet.</div>
            ) : (
              <div className="space-y-1 font-mono text-[10px] text-[#CBD5E1]">
                {probeLogs.map((l, i) => (
                  <div key={i} className="p-1.5 bg-[#0D1016] border border-[#1E232D]">
                    {l}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
