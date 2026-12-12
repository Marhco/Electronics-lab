import React, { useState, useEffect, useMemo } from 'react';
import {
  Cog,
  Gauge,
  Box,
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { ModuleId } from '../types/electronics';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { FeatureGateBanner } from './FeatureGateBanner';

interface MechanicalLabProps {
  activeProjectName: string;
  onAppendSpecToProjectNotes: (specText: string) => void;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
}

type MechTab = 'motor' | 'servo' | 'enclosure';

interface MotorPreset {
  id: string;
  name: string;
  ratedV: number;
  noLoadRpm: number;
  stallTorqueMnm: number;
  noLoadCurrentA: number;
  stallCurrentA: number;
  gearRatio: number;
  efficiencyPct: number;
  loadTorqueMnm: number;
  previewAllowed: boolean;
}

const MOTOR_PRESETS: MotorPreset[] = [
  {
    id: 'n20_6v',
    name: 'N20 Micro Metal Gearmotor (6 V)',
    ratedV: 6,
    noLoadRpm: 15000,
    stallTorqueMnm: 4.2,
    noLoadCurrentA: 0.05,
    stallCurrentA: 0.9,
    gearRatio: 50,
    efficiencyPct: 76,
    loadTorqueMnm: 45,
    previewAllowed: true,
  },
  {
    id: 'rs550_12v',
    name: 'RS-550 Robotics Drive Motor (12 V)',
    ratedV: 12,
    noLoadRpm: 18500,
    stallTorqueMnm: 58,
    noLoadCurrentA: 0.85,
    stallCurrentA: 22.0,
    gearRatio: 27,
    efficiencyPct: 82,
    loadTorqueMnm: 420,
    previewAllowed: false,
  },
  {
    id: 'actuator_24v',
    name: '24 V Industrial Planetary Drive',
    ratedV: 24,
    noLoadRpm: 6200,
    stallTorqueMnm: 190,
    noLoadCurrentA: 0.45,
    stallCurrentA: 9.5,
    gearRatio: 19,
    efficiencyPct: 85,
    loadTorqueMnm: 1250,
    previewAllowed: false,
  },
];

interface ServoPreset {
  id: string;
  name: string;
  ratedVoltageV: number;
  stallTorqueKgCm: number;
  speedSecPer60Deg: number;
  armLengthMm: number;
  massGrams: number;
  previewAllowed: boolean;
}

const SERVO_PRESETS: ServoPreset[] = [
  {
    id: 'sg90',
    name: 'SG90 9g Micro Servo (5 V)',
    ratedVoltageV: 5.0,
    stallTorqueKgCm: 1.8,
    speedSecPer60Deg: 0.12,
    armLengthMm: 22,
    massGrams: 180,
    previewAllowed: true,
  },
  {
    id: 'mg996r',
    name: 'MG996R Metal Gear Servo (6 V)',
    ratedVoltageV: 6.0,
    stallTorqueKgCm: 11.0,
    speedSecPer60Deg: 0.14,
    armLengthMm: 35,
    massGrams: 950,
    previewAllowed: false,
  },
  {
    id: 'ds3218',
    name: 'DS3218 High-Torque Digital (6.8 V)',
    ratedVoltageV: 6.8,
    stallTorqueKgCm: 21.5,
    speedSecPer60Deg: 0.14,
    armLengthMm: 45,
    massGrams: 1800,
    previewAllowed: false,
  },
];

interface EnclosurePreset {
  id: string;
  name: string;
  pcbL: number;
  pcbW: number;
  pcbThickness: number;
  tallestCompH: number;
  standoffH: number;
  innerL: number;
  innerW: number;
  innerH: number;
  wallThickness: number;
  screwSize: 'M2.5' | 'M3';
  previewAllowed: boolean;
}

const ENCLOSURE_PRESETS: EnclosurePreset[] = [
  {
    id: 'pocket_ctrl',
    name: 'Controller Pocket Enclosure',
    pcbL: 68.6,
    pcbW: 53.3,
    pcbThickness: 1.6,
    tallestCompH: 14.0,
    standoffH: 6.0,
    innerL: 82,
    innerW: 64,
    innerH: 26,
    wallThickness: 2.5,
    screwSize: 'M3',
    previewAllowed: true,
  },
  {
    id: 'sensor_node',
    name: 'Compact Weatherproof Sensor Box',
    pcbL: 45,
    pcbW: 32,
    pcbThickness: 1.6,
    tallestCompH: 11.5,
    standoffH: 5.0,
    innerL: 52,
    innerW: 38,
    innerH: 21,
    wallThickness: 2.0,
    screwSize: 'M2.5',
    previewAllowed: false,
  },
  {
    id: 'psu_chassis',
    name: 'Bench Power Module Chassis',
    pcbL: 115,
    pcbW: 85,
    pcbThickness: 1.6,
    tallestCompH: 28.0,
    standoffH: 8.0,
    innerL: 130,
    innerW: 96,
    innerH: 44,
    wallThickness: 3.0,
    screwSize: 'M3',
    previewAllowed: false,
  },
];

function buildGearPath(
  cx: number,
  cy: number,
  teeth: number,
  outerR: number,
  innerR: number
): string {
  const step = (Math.PI * 2) / teeth;
  const points: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.45;
    const a3 = a0 + step * 0.68;
    points.push(`${(cx + Math.cos(a0) * innerR).toFixed(1)},${(cy + Math.sin(a0) * innerR).toFixed(1)}`);
    points.push(`${(cx + Math.cos(a1) * outerR).toFixed(1)},${(cy + Math.sin(a1) * outerR).toFixed(1)}`);
    points.push(`${(cx + Math.cos(a2) * outerR).toFixed(1)},${(cy + Math.sin(a2) * outerR).toFixed(1)}`);
    points.push(`${(cx + Math.cos(a3) * innerR).toFixed(1)},${(cy + Math.sin(a3) * innerR).toFixed(1)}`);
  }
  return `M ${points.join(' L ')} Z`;
}

export const MechanicalLab: React.FC<MechanicalLabProps> = ({
  activeProjectName,
  onAppendSpecToProjectNotes,
  onOpenMarketplace,
}) => {
  const { checkFeature } = useEntitlements();
  const resolution = checkFeature('mechanical.workbench');
  const isFull = resolution.access === 'full';

  const [activeTab, setActiveTab] = useState<MechTab>('motor');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // === TAB 1: DC MOTOR & GEARBOX STATE ===
  const [motorPresetId, setMotorPresetId] = useState<string>(MOTOR_PRESETS[0].id);
  const [supplyV, setSupplyV] = useState<number>(6);
  const [gearRatio, setGearRatio] = useState<number>(50);
  const [efficiencyPct, setEfficiencyPct] = useState<number>(76);
  const [loadTorqueMnm, setLoadTorqueMnm] = useState<number>(45);
  const [gearAngleDeg, setGearAngleDeg] = useState<number>(0);

  const motorPreset = useMemo(
    () => MOTOR_PRESETS.find((m) => m.id === motorPresetId) ?? MOTOR_PRESETS[0],
    [motorPresetId]
  );

  const motorMetrics = useMemo(() => {
    const vScale = Math.max(0.1, supplyV / motorPreset.ratedV);
    const motorNoLoadRpm = motorPreset.noLoadRpm * vScale;
    const motorStallTorqueMnm = motorPreset.stallTorqueMnm * vScale;
    const motorStallCurrentA = motorPreset.stallCurrentA * vScale;

    const eff = efficiencyPct / 100;
    const outNoLoadRpm = motorNoLoadRpm / gearRatio;
    const outStallTorqueMnm = motorStallTorqueMnm * gearRatio * eff;
    const loadRatio = outStallTorqueMnm > 0 ? loadTorqueMnm / outStallTorqueMnm : 1;
    const isStalled = loadRatio >= 1;
    const outRpm = isStalled ? 0 : outNoLoadRpm * (1 - loadRatio);

    const currentDrawA =
      motorPreset.noLoadCurrentA +
      (motorStallCurrentA - motorPreset.noLoadCurrentA) * Math.min(1, loadRatio);
    const elecPowerW = supplyV * currentDrawA;
    const torqueNm = Math.min(loadTorqueMnm, outStallTorqueMnm) / 1000;
    const mechPowerW = torqueNm * ((outRpm * 2 * Math.PI) / 60);
    const totalEffPct = elecPowerW > 0 ? (mechPowerW / elecPowerW) * 100 : 0;

    let thermalState: 'nominal' | 'warm' | 'stalled' = 'nominal';
    if (isStalled) thermalState = 'stalled';
    else if (loadRatio >= 0.65) thermalState = 'warm';

    return {
      outNoLoadRpm,
      outStallTorqueMnm,
      outRpm,
      currentDrawA,
      elecPowerW,
      mechPowerW,
      totalEffPct,
      loadRatio,
      isStalled,
      thermalState,
    };
  }, [motorPreset, supplyV, gearRatio, efficiencyPct, loadTorqueMnm]);

  // Smooth gear rotation synced to live output RPM
  useEffect(() => {
    if (activeTab !== 'motor' || motorMetrics.isStalled) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // Visual angular speed scaled cleanly so both 5 RPM and 400 RPM remain readable
      const visualDegPerSec = Math.min(240, Math.max(12, motorMetrics.outRpm * 1.4));
      setGearAngleDeg((prev) => (prev + visualDegPerSec * dt) % 360);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, motorMetrics.isStalled, motorMetrics.outRpm]);

  // === TAB 2: SERVO PWM & LINKAGE STATE ===
  const [servoPresetId, setServoPresetId] = useState<string>(SERVO_PRESETS[0].id);
  const [pulseWidthUs, setPulseWidthUs] = useState<number>(1500);
  const [armLengthMm, setArmLengthMm] = useState<number>(22);
  const [payloadGrams, setPayloadGrams] = useState<number>(180);

  const servoPreset = useMemo(
    () => SERVO_PRESETS.find((s) => s.id === servoPresetId) ?? SERVO_PRESETS[0],
    [servoPresetId]
  );

  const servoMetrics = useMemo(() => {
    const angleDeg = ((pulseWidthUs - 1000) / 1000) * 180;
    const dutyPct = (pulseWidthUs / 20000) * 100;
    const armCm = armLengthMm / 10;
    const payloadKg = payloadGrams / 1000;
    const requiredTorqueKgCm = payloadKg * armCm;
    const recommendedTorqueKgCm = requiredTorqueKgCm * 1.25; // 25% dynamic acceleration margin
    const utilizationPct =
      servoPreset.stallTorqueKgCm > 0
        ? (requiredTorqueKgCm / servoPreset.stallTorqueKgCm) * 100
        : 999;
    const status: 'safe' | 'marginal' | 'overload' =
      utilizationPct > 100 ? 'overload' : utilizationPct > 75 ? 'marginal' : 'safe';

    return {
      angleDeg,
      dutyPct,
      requiredTorqueKgCm,
      recommendedTorqueKgCm,
      utilizationPct,
      status,
    };
  }, [pulseWidthUs, armLengthMm, payloadGrams, servoPreset]);

  // === TAB 3: PCB & ENCLOSURE FIT STATE ===
  const [encPresetId, setEncPresetId] = useState<string>(ENCLOSURE_PRESETS[0].id);
  const [pcbL, setPcbL] = useState<number>(68.6);
  const [pcbW, setPcbW] = useState<number>(53.3);
  const [tallestCompH, setTallestCompH] = useState<number>(14.0);
  const [standoffH, setStandoffH] = useState<number>(6.0);
  const [innerL, setInnerL] = useState<number>(82);
  const [innerW, setInnerW] = useState<number>(64);
  const [innerH, setInnerH] = useState<number>(26);
  const [wallThickness, setWallThickness] = useState<number>(2.5);
  const [screwSize, setScrewSize] = useState<'M2.5' | 'M3'>('M3');

  const enclosureMetrics = useMemo(() => {
    const pcbThickness = 1.6;
    const marginX = (innerL - pcbL) / 2;
    const marginY = (innerW - pcbW) / 2;
    const stackHeight = standoffH + pcbThickness + tallestCompH;
    const topClearance = innerH - stackHeight;
    const outerL = innerL + wallThickness * 2;
    const outerW = innerW + wallThickness * 2;
    const outerH = innerH + wallThickness * 2;

    const minClearance = Math.min(marginX, marginY, topClearance);
    const fitStatus: 'pass' | 'tight' | 'interference' =
      minClearance < 0 ? 'interference' : minClearance < 2.0 ? 'tight' : 'pass';

    return {
      pcbThickness,
      marginX,
      marginY,
      stackHeight,
      topClearance,
      outerL,
      outerW,
      outerH,
      fitStatus,
    };
  }, [pcbL, pcbW, tallestCompH, standoffH, innerL, innerW, innerH, wallThickness]);

  const applyMotorPreset = (preset: MotorPreset) => {
    if (!isFull && !preset.previewAllowed) return;
    setMotorPresetId(preset.id);
    setSupplyV(preset.ratedV);
    setGearRatio(preset.gearRatio);
    setEfficiencyPct(preset.efficiencyPct);
    setLoadTorqueMnm(preset.loadTorqueMnm);
  };

  const applyServoPreset = (preset: ServoPreset) => {
    if (!isFull && !preset.previewAllowed) return;
    setServoPresetId(preset.id);
    setArmLengthMm(preset.armLengthMm);
    setPayloadGrams(preset.massGrams);
    setPulseWidthUs(1500);
  };

  const applyEnclosurePreset = (preset: EnclosurePreset) => {
    if (!isFull && !preset.previewAllowed) return;
    setEncPresetId(preset.id);
    setPcbL(preset.pcbL);
    setPcbW(preset.pcbW);
    setTallestCompH(preset.tallestCompH);
    setStandoffH(preset.standoffH);
    setInnerL(preset.innerL);
    setInnerW(preset.innerW);
    setInnerH(preset.innerH);
    setWallThickness(preset.wallThickness);
    setScrewSize(preset.screwSize);
  };

  const handleSaveSpecToProject = () => {
    if (!isFull) return;
    let block = '';
    if (activeTab === 'motor') {
      block = `[Mechanical Lab · Motor & Gearbox]\nMotor: ${motorPreset.name} @ ${supplyV.toFixed(1)} V, ${gearRatio}:1 gearbox (${efficiencyPct}% eff)\nLoad: ${loadTorqueMnm} mN·m -> Output: ${motorMetrics.outRpm.toFixed(1)} RPM, Est. Current: ${motorMetrics.currentDrawA.toFixed(2)} A, Stall Torque: ${motorMetrics.outStallTorqueMnm.toFixed(0)} mN·m`;
    } else if (activeTab === 'servo') {
      block = `[Mechanical Lab · Servo PWM]\nServo: ${servoPreset.name}, PWM ${pulseWidthUs} µs (${servoMetrics.angleDeg.toFixed(0)}°), Horn ${armLengthMm} mm, Load ${payloadGrams} g\nTorque Required: ${servoMetrics.requiredTorqueKgCm.toFixed(2)} kg·cm / Rated ${servoPreset.stallTorqueKgCm.toFixed(1)} kg·cm (${servoMetrics.status.toUpperCase()})`;
    } else {
      block = `[Mechanical Lab · Enclosure Fit]\nPCB: ${pcbL} × ${pcbW} × 1.6 mm on ${standoffH} mm ${screwSize} standoffs (tallest part ${tallestCompH} mm)\nEnclosure Inner: ${innerL} × ${innerW} × ${innerH} mm (wall ${wallThickness} mm) -> Side Margins ${enclosureMetrics.marginX.toFixed(1)}/${enclosureMetrics.marginY.toFixed(1)} mm, Lid Clearance ${enclosureMetrics.topClearance.toFixed(1)} mm (${enclosureMetrics.fitStatus.toUpperCase()})`;
    }
    onAppendSpecToProjectNotes(block);
    setSavedNotice(`Saved spec summary to "${activeProjectName}" notes.`);
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  const driverGearPath = useMemo(() => buildGearPath(145, 130, 12, 46, 37), []);
  const drivenGearPath = useMemo(() => buildGearPath(252, 130, 20, 68, 59), []);

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#0B0C0E] overflow-hidden">
      {/* Workspace Header & Tab Bar */}
      <div className="px-4 py-2.5 bg-[#14171D] border-b border-[#262B35] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setActiveTab('motor')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'motor'
                ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#1E222B]'
            }`}
          >
            <Cog className="w-3.5 h-3.5" />
            DC Motor &amp; Gearbox
          </button>
          <button
            onClick={() => setActiveTab('servo')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'servo'
                ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#1E222B]'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            Servo PWM &amp; Linkage
          </button>
          <button
            onClick={() => setActiveTab('enclosure')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'enclosure'
                ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#1E222B]'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            PCB &amp; Enclosure Fit
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {savedNotice && (
            <span className="text-emerald-400 font-mono text-[11px]">{savedNotice}</span>
          )}
          {isFull ? (
            <button
              onClick={handleSaveSpecToProject}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#384152] hover:border-[#FACC15] text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Save Spec to Project Notes
            </button>
          ) : (
            <button
              onClick={() => onOpenMarketplace('mechanical_lab')}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#323948] text-[#94A3B8] hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer whitespace-nowrap"
              title="Unlock Mechanical Lab to save specs directly into project notes"
            >
              <Lock className="w-3.5 h-3.5" />
              Save to Notes (Mechanical Lab)
            </button>
          )}
        </div>
      </div>

      {/* Inline Preview / Expiry Banner */}
      {!isFull && (
        <div className="px-4 pt-3 bg-[#0B0C0E]">
          <FeatureGateBanner
            resolution={resolution}
            onOpenMarketplace={onOpenMarketplace}
          />
        </div>
      )}

      {/* Main Split Workbench */}
      <div className="flex flex-1 min-h-0 overflow-hidden flex-col lg:flex-row">
        {/* LEFT PARAMETER CONSOLE */}
        <aside className="w-full lg:w-88 shrink-0 bg-[#121419] border-b lg:border-b-0 lg:border-r border-[#262B35] overflow-y-auto p-4 space-y-5 text-xs">
          {activeTab === 'motor' && (
            <>
              <div>
                <div className="font-semibold text-white">DC Motor Profile</div>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Explore how voltage and gear reduction trade RPM for torque and lower current draw.
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {MOTOR_PRESETS.map((preset) => {
                    const locked = !isFull && !preset.previewAllowed;
                    const active = motorPreset.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() =>
                          locked ? onOpenMarketplace('mechanical_lab') : applyMotorPreset(preset)
                        }
                        className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#FACC15] bg-[#1B1F29] text-white'
                            : locked
                            ? 'border-[#232833] bg-[#11141A] text-[#64748B] hover:border-[#3A4356]'
                            : 'border-[#232833] bg-[#15181F] text-[#CBD5E1] hover:border-[#3A4356]'
                        }`}
                      >
                        <span className="truncate font-medium">{preset.name}</span>
                        {locked && (
                          <span className="flex items-center gap-1 font-mono text-[10px] text-[#94A3B8] shrink-0">
                            <Lock className="w-3 h-3" /> Add-On
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3.5 pt-3 border-t border-[#262B35]">
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Supply Voltage</span>
                    <span className="font-mono text-[#FACC15] tabular-nums">
                      {supplyV.toFixed(1)} V
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.max(1.5, motorPreset.ratedV * 0.4)}
                    max={motorPreset.ratedV * 1.4}
                    step={0.5}
                    value={supplyV}
                    onChange={(e) => setSupplyV(Number(e.target.value))}
                    className="w-full accent-[#FACC15]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Gear Reduction Ratio</span>
                    <span className="font-mono text-[#FACC15] tabular-nums">{gearRatio}:1</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={150}
                    step={1}
                    value={gearRatio}
                    onChange={(e) => setGearRatio(Number(e.target.value))}
                    className="w-full accent-[#FACC15]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Applied Shaft Load Torque</span>
                    <span className="font-mono text-[#FACC15] tabular-nums">
                      {loadTorqueMnm} mN·m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(120, Math.round(motorMetrics.outStallTorqueMnm * 1.15))}
                    step={5}
                    value={loadTorqueMnm}
                    onChange={(e) => setLoadTorqueMnm(Number(e.target.value))}
                    className="w-full accent-[#FACC15]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Gearbox Efficiency</span>
                    <span className="font-mono text-[#CBD5E1] tabular-nums">{efficiencyPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={95}
                    step={1}
                    disabled={!isFull}
                    value={efficiencyPct}
                    onChange={(e) => setEfficiencyPct(Number(e.target.value))}
                    className="w-full accent-[#FACC15] disabled:opacity-40"
                  />
                  {!isFull && (
                    <div className="text-[10px] text-[#64748B]">
                      Custom gearbox efficiency unlocks with Mechanical Lab.
                    </div>
                  )}
                </label>

                <button
                  onClick={() => applyMotorPreset(motorPreset)}
                  className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Preset Values
                </button>
              </div>
            </>
          )}

          {activeTab === 'servo' && (
            <>
              <div>
                <div className="font-semibold text-white">Hobby Servo Profile</div>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Adjust 50 Hz PWM pulse width and arm geometry to verify lifting torque margin.
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {SERVO_PRESETS.map((preset) => {
                    const locked = !isFull && !preset.previewAllowed;
                    const active = servoPreset.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() =>
                          locked ? onOpenMarketplace('mechanical_lab') : applyServoPreset(preset)
                        }
                        className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#FACC15] bg-[#1B1F29] text-white'
                            : locked
                            ? 'border-[#232833] bg-[#11141A] text-[#64748B] hover:border-[#3A4356]'
                            : 'border-[#232833] bg-[#15181F] text-[#CBD5E1] hover:border-[#3A4356]'
                        }`}
                      >
                        <span className="truncate font-medium">{preset.name}</span>
                        {locked && (
                          <span className="flex items-center gap-1 font-mono text-[10px] text-[#94A3B8] shrink-0">
                            <Lock className="w-3 h-3" /> Add-On
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3.5 pt-3 border-t border-[#262B35]">
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">PWM Pulse Width (50 Hz)</span>
                    <span className="font-mono text-[#FACC15] tabular-nums">
                      {pulseWidthUs} µs · {servoMetrics.angleDeg.toFixed(0)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1000}
                    max={2000}
                    step={10}
                    value={pulseWidthUs}
                    onChange={(e) => setPulseWidthUs(Number(e.target.value))}
                    className="w-full accent-[#FACC15]"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-[#64748B]">
                    <span>1000 µs (0°)</span>
                    <span>1500 µs (90°)</span>
                    <span>2000 µs (180°)</span>
                  </div>
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Horn Arm Length</span>
                    <span className="font-mono text-[#FACC15] tabular-nums">{armLengthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={80}
                    step={1}
                    value={armLengthMm}
                    onChange={(e) => setArmLengthMm(Number(e.target.value))}
                    className="w-full accent-[#FACC15]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">Payload Mass at Arm Tip</span>
                    <span className="font-mono text-[#FACC15] tabular-nums">{payloadGrams} g</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={Math.max(600, servoPreset.massGrams * 2)}
                    step={10}
                    value={payloadGrams}
                    onChange={(e) => setPayloadGrams(Number(e.target.value))}
                    className="w-full accent-[#FACC15]"
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'enclosure' && (
            <>
              <div>
                <div className="font-semibold text-white">Enclosure Presets</div>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Verify PCB outline margins, brass standoff stack height, and lid clearance before 3D printing or milling.
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {ENCLOSURE_PRESETS.map((preset) => {
                    const locked = !isFull && !preset.previewAllowed;
                    const active = encPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() =>
                          locked
                            ? onOpenMarketplace('mechanical_lab')
                            : applyEnclosurePreset(preset)
                        }
                        className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#FACC15] bg-[#1B1F29] text-white'
                            : locked
                            ? 'border-[#232833] bg-[#11141A] text-[#64748B] hover:border-[#3A4356]'
                            : 'border-[#232833] bg-[#15181F] text-[#CBD5E1] hover:border-[#3A4356]'
                        }`}
                      >
                        <span className="truncate font-medium">{preset.name}</span>
                        {locked && (
                          <span className="flex items-center gap-1 font-mono text-[10px] text-[#94A3B8] shrink-0">
                            <Lock className="w-3 h-3" /> Add-On
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#262B35]">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">PCB Length (mm)</span>
                    <input
                      type="number"
                      min={15}
                      max={250}
                      step={0.5}
                      value={pcbL}
                      onChange={(e) => setPcbL(Math.max(10, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">PCB Width (mm)</span>
                    <input
                      type="number"
                      min={15}
                      max={200}
                      step={0.5}
                      value={pcbW}
                      onChange={(e) => setPcbW(Math.max(10, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Tallest Part (mm)</span>
                    <input
                      type="number"
                      min={2}
                      max={80}
                      step={0.5}
                      value={tallestCompH}
                      onChange={(e) => setTallestCompH(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Standoff Height (mm)</span>
                    <input
                      type="number"
                      min={2}
                      max={30}
                      step={0.5}
                      value={standoffH}
                      onChange={(e) => setStandoffH(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-[#232833] grid grid-cols-3 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Inner L</span>
                    <input
                      type="number"
                      min={20}
                      max={300}
                      step={1}
                      value={innerL}
                      onChange={(e) => setInnerL(Math.max(20, Number(e.target.value)))}
                      className="w-full px-2 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Inner W</span>
                    <input
                      type="number"
                      min={20}
                      max={250}
                      step={1}
                      value={innerW}
                      onChange={(e) => setInnerW(Math.max(20, Number(e.target.value)))}
                      className="w-full px-2 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Inner H</span>
                    <input
                      type="number"
                      min={10}
                      max={120}
                      step={1}
                      value={innerH}
                      onChange={(e) => setInnerH(Math.max(10, Number(e.target.value)))}
                      className="w-full px-2 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Wall Thickness (mm)</span>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      step={0.5}
                      disabled={!isFull}
                      value={wallThickness}
                      onChange={(e) => setWallThickness(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white tabular-nums disabled:opacity-45"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Standoff Thread</span>
                    <select
                      value={screwSize}
                      disabled={!isFull}
                      onChange={(e) => setScrewSize(e.target.value as 'M2.5' | 'M3')}
                      className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white disabled:opacity-45"
                    >
                      <option value="M2.5">M2.5 (Ø 2.7 mm hole)</option>
                      <option value="M3">M3 (Ø 3.2 mm hole)</option>
                    </select>
                  </label>
                </div>
              </div>
            </>
          )}
        </aside>

        {/* RIGHT INTERACTIVE VISUALIZATION & TELEMETRY STAGE */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#0A0C10]">
          {/* TAB 1 VISUAL: MOTOR & GEARBOX */}
          {activeTab === 'motor' && (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 font-mono">
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Output Shaft Speed</div>
                  <div className="text-xl font-semibold text-[#FACC15] mt-1 tabular-nums">
                    {motorMetrics.outRpm.toFixed(1)} RPM
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    No-load: {motorMetrics.outNoLoadRpm.toFixed(1)} RPM
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Output Stall Torque</div>
                  <div className="text-xl font-semibold text-white mt-1 tabular-nums">
                    {motorMetrics.outStallTorqueMnm.toFixed(0)} mN·m
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    Load: {(motorMetrics.loadRatio * 100).toFixed(0)}% of stall
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Estimated Current Draw</div>
                  <div className="text-xl font-semibold text-sky-300 mt-1 tabular-nums">
                    {motorMetrics.currentDrawA.toFixed(2)} A
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    Input power: {motorMetrics.elecPowerW.toFixed(2)} W
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Drivetrain Status</div>
                  <div
                    className={`text-sm font-semibold mt-1.5 flex items-center gap-1.5 ${
                      motorMetrics.thermalState === 'stalled'
                        ? 'text-rose-400'
                        : motorMetrics.thermalState === 'warm'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {motorMetrics.thermalState === 'nominal' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    {motorMetrics.thermalState === 'stalled'
                      ? 'STALLED'
                      : motorMetrics.thermalState === 'warm'
                      ? 'HIGH LOAD'
                      : 'NOMINAL'}
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    Mech out: {motorMetrics.mechPowerW.toFixed(2)} W ({motorMetrics.totalEffPct.toFixed(0)}%)
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* Animated Meshing Spur Gear Diagram */}
                <div className="border border-[#262B35] bg-[#101319] p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-white">Live Gear Train Visualization</span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      Reduction {gearRatio}:1 · {motorMetrics.isStalled ? 'LOCKED' : 'ROTATING'}
                    </span>
                  </div>
                  <svg viewBox="0 0 420 250" className="w-full h-56">
                    <rect x={8} y={8} width={404} height={234} fill="#0B0D12" stroke="#1E2430" />
                    {/* Motor body silhouette behind pinion */}
                    <rect
                      x={46}
                      y={96}
                      width={64}
                      height={68}
                      rx={4}
                      fill="#161B24"
                      stroke="#384152"
                      strokeWidth={1.5}
                    />
                    <text x={78} y={134} textAnchor="middle" fill="#94A3B8" fontSize={10} fontFamily="IBM Plex Mono">
                      {supplyV.toFixed(1)}V
                    </text>

                    {/* Driver Pinion Gear */}
                    <g transform={`rotate(${(gearAngleDeg * Math.min(8, Math.sqrt(gearRatio))) % 360} 145 130)`}>
                      <path d={driverGearPath} fill="#1E2532" stroke="#FACC15" strokeWidth={1.6} />
                      <circle cx={145} cy={130} r={14} fill="#0B0D12" stroke="#FACC15" strokeWidth={1.5} />
                      <line x1={145} y1={116} x2={145} y2={100} stroke="#FACC15" strokeWidth={2} />
                    </g>

                    {/* Driven Output Gear */}
                    <g transform={`rotate(${-gearAngleDeg} 252 130)`}>
                      <path
                        d={drivenGearPath}
                        fill="#171D28"
                        stroke={motorMetrics.isStalled ? '#F43F5E' : '#38BDF8'}
                        strokeWidth={1.8}
                      />
                      <circle
                        cx={252}
                        cy={130}
                        r={18}
                        fill="#0B0D12"
                        stroke={motorMetrics.isStalled ? '#F43F5E' : '#38BDF8'}
                        strokeWidth={1.5}
                      />
                      <line
                        x1={252}
                        y1={112}
                        x2={252}
                        y2={84}
                        stroke={motorMetrics.isStalled ? '#F43F5E' : '#38BDF8'}
                        strokeWidth={2.5}
                      />
                    </g>

                    <text x={145} y={214} textAnchor="middle" fill="#FACC15" fontSize={10} fontFamily="IBM Plex Mono">
                      Motor Pinion
                    </text>
                    <text x={252} y={214} textAnchor="middle" fill="#38BDF8" fontSize={10} fontFamily="IBM Plex Mono">
                      Output Shaft ({motorMetrics.outRpm.toFixed(0)} RPM)
                    </text>
                  </svg>
                </div>

                {/* Speed-Torque Operating Curve */}
                <div className="border border-[#262B35] bg-[#101319] p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-white">Speed vs. Torque Operating Point</span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">Linear DC Motor Model</span>
                  </div>
                  <svg viewBox="0 0 420 250" className="w-full h-56">
                    <rect x={8} y={8} width={404} height={234} fill="#0B0D12" stroke="#1E2430" />
                    {/* Axes */}
                    <line x1={54} y1={34} x2={54} y2={204} stroke="#475569" strokeWidth={1.5} />
                    <line x1={54} y1={204} x2={382} y2={204} stroke="#475569" strokeWidth={1.5} />
                    {/* Speed-torque diagonal */}
                    <line x1={54} y1={48} x2={364} y2={204} stroke="#38BDF8" strokeWidth={2.2} />
                    {/* Operating point marker */}
                    {(() => {
                      const ratioClamped = Math.min(1, Math.max(0, motorMetrics.loadRatio));
                      const px = 54 + ratioClamped * (364 - 54);
                      const py = 48 + ratioClamped * (204 - 48);
                      return (
                        <g>
                          <line x1={px} y1={py} x2={px} y2={204} stroke="#FACC15" strokeDasharray="4 3" />
                          <line x1={54} y1={py} x2={px} y2={py} stroke="#FACC15" strokeDasharray="4 3" />
                          <circle
                            cx={px}
                            cy={py}
                            r={6}
                            fill={motorMetrics.isStalled ? '#F43F5E' : '#FACC15'}
                            stroke="#0B0C0E"
                            strokeWidth={2}
                          />
                        </g>
                      );
                    })()}
                    <text x={58} y={30} fill="#94A3B8" fontSize={10} fontFamily="IBM Plex Mono">
                      RPM ({motorMetrics.outNoLoadRpm.toFixed(0)} max)
                    </text>
                    <text x={248} y={228} fill="#94A3B8" fontSize={10} fontFamily="IBM Plex Mono">
                      Torque ({motorMetrics.outStallTorqueMnm.toFixed(0)} mN·m stall)
                    </text>
                  </svg>
                </div>
              </div>
            </>
          )}

          {/* TAB 2 VISUAL: SERVO PWM & LINKAGE */}
          {activeTab === 'servo' && (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 font-mono">
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Commanded Angle</div>
                  <div className="text-xl font-semibold text-[#FACC15] mt-1 tabular-nums">
                    {servoMetrics.angleDeg.toFixed(1)}°
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    Duty: {servoMetrics.dutyPct.toFixed(2)}% @ 50 Hz
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Required Torque</div>
                  <div className="text-xl font-semibold text-white mt-1 tabular-nums">
                    {servoMetrics.requiredTorqueKgCm.toFixed(2)} kg·cm
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    With 25% margin: {servoMetrics.recommendedTorqueKgCm.toFixed(2)} kg·cm
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Servo Rated Torque</div>
                  <div className="text-xl font-semibold text-sky-300 mt-1 tabular-nums">
                    {servoPreset.stallTorqueKgCm.toFixed(1)} kg·cm
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    Rated @ {servoPreset.ratedVoltageV.toFixed(1)} V · {servoPreset.speedSecPer60Deg}s/60°
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Torque Safety Check</div>
                  <div
                    className={`text-sm font-semibold mt-1.5 flex items-center gap-1.5 ${
                      servoMetrics.status === 'overload'
                        ? 'text-rose-400'
                        : servoMetrics.status === 'marginal'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {servoMetrics.status === 'safe' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    {servoMetrics.status === 'overload'
                      ? 'OVERLOADED'
                      : servoMetrics.status === 'marginal'
                      ? 'TIGHT MARGIN'
                      : 'SAFE MARGIN'}
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    {servoMetrics.utilizationPct.toFixed(0)}% of rated stall
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* 50 Hz PWM Timing Diagram */}
                <div className="border border-[#262B35] bg-[#101319] p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-white">50 Hz PWM Control Signal (20 ms Period)</span>
                    <span className="font-mono text-[11px] text-[#FACC15] tabular-nums">
                      t_high = {pulseWidthUs} µs
                    </span>
                  </div>
                  <svg viewBox="0 0 420 220" className="w-full h-52">
                    <rect x={8} y={8} width={404} height={204} fill="#0B0D12" stroke="#1E2430" />
                    {/* Horizontal grid */}
                    <line x1={32} y1={64} x2={394} y2={64} stroke="#1E293B" strokeDasharray="3 3" />
                    <line x1={32} y1={154} x2={394} y2={154} stroke="#1E293B" />
                    {/* Highlighted pulse width (exaggerated scale for visual legibility) */}
                    {(() => {
                      const pulsePx = 45 + ((pulseWidthUs - 1000) / 1000) * 95;
                      const x0 = 56;
                      const x1 = x0 + pulsePx;
                      return (
                        <g>
                          <rect x={x0} y={64} width={pulsePx} height={90} fill="#FACC15" opacity={0.14} />
                          <polyline
                            points={`32,154 ${x0},154 ${x0},64 ${x1},64 ${x1},154 340,154 340,64 388,64`}
                            fill="none"
                            stroke="#FACC15"
                            strokeWidth={2.4}
                          />
                          <text x={x0 + pulsePx / 2} y={50} textAnchor="middle" fill="#FACC15" fontSize={11} fontFamily="IBM Plex Mono">
                            {pulseWidthUs} µs HIGH
                          </text>
                        </g>
                      );
                    })()}
                    <text x={32} y={184} fill="#64748B" fontSize={10} fontFamily="IBM Plex Mono">
                      0 ms
                    </text>
                    <text x={320} y={184} fill="#64748B" fontSize={10} fontFamily="IBM Plex Mono">
                      20.0 ms (Next Frame)
                    </text>
                  </svg>
                </div>

                {/* Live Servo Horn & Payload Arm Visual */}
                <div className="border border-[#262B35] bg-[#101319] p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-white">Servo Horn &amp; Load Arm</span>
                    <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                      Arm {armLengthMm} mm · {payloadGrams} g
                    </span>
                  </div>
                  <svg viewBox="0 0 420 220" className="w-full h-52">
                    <rect x={8} y={8} width={404} height={204} fill="#0B0D12" stroke="#1E2430" />
                    {/* Protractor arc */}
                    <path
                      d="M 110 155 A 100 100 0 0 1 310 155"
                      fill="none"
                      stroke="#263042"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                    />
                    {/* Servo housing */}
                    <rect x={165} y={136} width={90} height={54} rx={4} fill="#181D27" stroke="#475569" strokeWidth={1.5} />
                    {/* Rotating horn arm */}
                    {(() => {
                      const armPx = 42 + ((armLengthMm - 10) / 70) * 58;
                      const rad = ((180 - servoMetrics.angleDeg) * Math.PI) / 180;
                      const tipX = 210 + Math.cos(rad) * armPx;
                      const tipY = 155 - Math.sin(rad) * armPx;
                      const color =
                        servoMetrics.status === 'overload'
                          ? '#F43F5E'
                          : servoMetrics.status === 'marginal'
                          ? '#FBBF24'
                          : '#38BDF8';
                      return (
                        <g>
                          <line x1={210} y1={155} x2={tipX} y2={tipY} stroke={color} strokeWidth={10} strokeLinecap="round" />
                          <circle cx={210} cy={155} r={11} fill="#FACC15" stroke="#0B0C0E" strokeWidth={2} />
                          <circle cx={tipX} cy={tipY} r={5} fill="#0B0C0E" stroke="#E2E8F0" strokeWidth={1.5} />
                          {/* Gravity payload vector */}
                          <line x1={tipX} y1={tipY + 6} x2={tipX} y2={tipY + 34} stroke="#F43F5E" strokeWidth={2} />
                          <polygon points={`${tipX - 4},${tipY + 30} ${tipX + 4},${tipY + 30} ${tipX},${tipY + 38}`} fill="#F43F5E" />
                          <text x={tipX + 10} y={tipY + 26} fill="#FDA4AF" fontSize={10} fontFamily="IBM Plex Mono">
                            {payloadGrams} g
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>
              </div>
            </>
          )}

          {/* TAB 3 VISUAL: PCB & ENCLOSURE FIT */}
          {activeTab === 'enclosure' && (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 font-mono">
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Side Wall Margins (X / Y)</div>
                  <div
                    className={`text-lg font-semibold mt-1 tabular-nums ${
                      enclosureMetrics.marginX < 0 || enclosureMetrics.marginY < 0
                        ? 'text-rose-400'
                        : 'text-white'
                    }`}
                  >
                    {enclosureMetrics.marginX.toFixed(1)} / {enclosureMetrics.marginY.toFixed(1)} mm
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5">Per side inside cavity</div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Top Lid Clearance</div>
                  <div
                    className={`text-lg font-semibold mt-1 tabular-nums ${
                      enclosureMetrics.topClearance < 0
                        ? 'text-rose-400'
                        : enclosureMetrics.topClearance < 2
                        ? 'text-amber-300'
                        : 'text-[#FACC15]'
                    }`}
                  >
                    {enclosureMetrics.topClearance.toFixed(1)} mm
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                    Stack height: {enclosureMetrics.stackHeight.toFixed(1)} mm
                  </div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Outer Box Dimensions</div>
                  <div className="text-lg font-semibold text-sky-300 mt-1 tabular-nums">
                    {enclosureMetrics.outerL.toFixed(0)} × {enclosureMetrics.outerW.toFixed(0)} × {enclosureMetrics.outerH.toFixed(0)}
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5">mm (incl. {wallThickness} mm walls)</div>
                </div>
                <div className="p-3.5 bg-[#121419] border border-[#262B35]">
                  <div className="text-[11px] text-[#94A3B8]">Dimensional Fit Check</div>
                  <div
                    className={`text-sm font-semibold mt-1.5 flex items-center gap-1.5 ${
                      enclosureMetrics.fitStatus === 'interference'
                        ? 'text-rose-400'
                        : enclosureMetrics.fitStatus === 'tight'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {enclosureMetrics.fitStatus === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    {enclosureMetrics.fitStatus === 'interference'
                      ? 'INTERFERENCE'
                      : enclosureMetrics.fitStatus === 'tight'
                      ? 'TIGHT (< 2 mm)'
                      : 'CLEAR FIT'}
                  </div>
                  <div className="text-[10px] text-[#64748B] mt-0.5">{screwSize} corner standoffs</div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* Top-Down Orthographic PCB Layout */}
                <div className="border border-[#262B35] bg-[#101319] p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-white">Top View — PCB Footprint &amp; Standoffs</span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">Scale to fit</span>
                  </div>
                  <svg viewBox="0 0 420 250" className="w-full h-56">
                    <rect x={8} y={8} width={404} height={234} fill="#0B0D12" stroke="#1E2430" />
                    {(() => {
                      const scale = Math.min(310 / Math.max(enclosureMetrics.outerL, pcbL), 175 / Math.max(enclosureMetrics.outerW, pcbW));
                      const cx = 210;
                      const cy = 125;
                      const outW = enclosureMetrics.outerL * scale;
                      const outH = enclosureMetrics.outerW * scale;
                      const inW = innerL * scale;
                      const inH = innerW * scale;
                      const pW = pcbL * scale;
                      const pH = pcbW * scale;
                      const clash = enclosureMetrics.marginX < 0 || enclosureMetrics.marginY < 0;
                      return (
                        <g>
                          {/* Enclosure Outer & Inner Walls */}
                          <rect x={cx - outW / 2} y={cy - outH / 2} width={outW} height={outH} fill="#181D27" stroke="#64748B" strokeWidth={1.5} />
                          <rect x={cx - inW / 2} y={cy - inH / 2} width={inW} height={inH} fill="#0E1219" stroke="#384152" strokeWidth={1.2} />
                          {/* PCB Substrate */}
                          <rect
                            x={cx - pW / 2}
                            y={cy - pH / 2}
                            width={pW}
                            height={pH}
                            fill="#0E3B2C"
                            stroke={clash ? '#F43F5E' : '#4ADE80'}
                            strokeWidth={2}
                          />
                          {/* 4 Corner Mounting Holes */}
                          {[
                            [-1, -1],
                            [1, -1],
                            [-1, 1],
                            [1, 1],
                          ].map(([sx, sy], i) => (
                            <circle
                              key={i}
                              cx={cx + sx * Math.max(4, pW / 2 - 9)}
                              cy={cy + sy * Math.max(4, pH / 2 - 9)}
                              r={3.5}
                              fill="#0B0D12"
                              stroke="#FACC15"
                              strokeWidth={1.5}
                            />
                          ))}
                          <text x={cx} y={cy + 4} textAnchor="middle" fill="#E2E8F0" fontSize={10} fontFamily="IBM Plex Mono">
                            PCB {pcbL} × {pcbW} mm
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>

                {/* Side Cross-Section Clearance Profile */}
                <div className="border border-[#262B35] bg-[#101319] p-4">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-white">Side Cross-Section — Vertical Stackup</span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      Lid gap: {enclosureMetrics.topClearance.toFixed(1)} mm
                    </span>
                  </div>
                  <svg viewBox="0 0 420 250" className="w-full h-56">
                    <rect x={8} y={8} width={404} height={234} fill="#0B0D12" stroke="#1E2430" />
                    {(() => {
                      const maxH = Math.max(innerH, enclosureMetrics.stackHeight) + wallThickness * 2 + 6;
                      const scaleY = 175 / Math.max(20, maxH);
                      const baseY = 205;
                      const boxInnerH = innerH * scaleY;
                      const stH = standoffH * scaleY;
                      const boardH = Math.max(4, 1.6 * scaleY);
                      const compH = tallestCompH * scaleY;
                      const boardY = baseY - stH - boardH;
                      const compY = boardY - compH;
                      const lidY = baseY - boxInnerH;
                      const clash = enclosureMetrics.topClearance < 0;
                      return (
                        <g>
                          {/* Enclosure floor & ceiling */}
                          <rect x={54} y={lidY - 8} width={312} height={boxInnerH + 16} fill="#181D27" stroke="#64748B" strokeWidth={1.5} />
                          <rect x={64} y={lidY} width={292} height={boxInnerH} fill="#0D1016" stroke="#384152" />
                          {/* Brass Standoffs */}
                          <rect x={102} y={baseY - stH} width={12} height={stH} fill="#D4AF37" />
                          <rect x={306} y={baseY - stH} width={12} height={stH} fill="#D4AF37" />
                          {/* FR-4 PCB */}
                          <rect x={92} y={boardY} width={236} height={boardH} fill="#15803D" stroke="#4ADE80" strokeWidth={1} />
                          {/* Tallest Component */}
                          <rect
                            x={168}
                            y={compY}
                            width={84}
                            height={compH}
                            fill={clash ? '#7F1D1D' : '#1E293B'}
                            stroke={clash ? '#F43F5E' : '#FACC15'}
                            strokeWidth={1.8}
                          />
                          <text x={210} y={compY + compH / 2 + 3} textAnchor="middle" fill="#FFFFFF" fontSize={9.5} fontFamily="IBM Plex Mono">
                            {tallestCompH} mm part
                          </text>
                          <text x={210} y={lidY - 13} textAnchor="middle" fill={clash ? '#FDA4AF' : '#94A3B8'} fontSize={10} fontFamily="IBM Plex Mono">
                            {clash
                              ? `LID CLASH (${enclosureMetrics.topClearance.toFixed(1)} mm)`
                              : `Top Clearance: ${enclosureMetrics.topClearance.toFixed(1)} mm`}
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
