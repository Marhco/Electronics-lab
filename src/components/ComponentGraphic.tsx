import React from 'react';
import { ComponentDefinition, ComponentSimMetrics } from '../types/electronics';

const EIA_BAND_COLORS = [
  '#18181B', // 0 Black
  '#92400E', // 1 Brown
  '#DC2626', // 2 Red
  '#EA580C', // 3 Orange
  '#EAB308', // 4 Yellow
  '#16A34A', // 5 Green
  '#2563EB', // 6 Blue
  '#7C3AED', // 7 Violet
  '#71717A', // 8 Grey
  '#F8FAFC', // 9 White
];

function getResistorBands(ohms: number): [string, string, string, string] {
  const safe = Math.max(1, Math.round(ohms));
  const str = String(safe);
  const d1 = Number(str[0] ?? 1);
  const d2 = Number(str[1] ?? 0);
  const mult = Math.max(0, Math.min(6, str.length - 2));
  return [
    EIA_BAND_COLORS[d1] ?? '#EA580C',
    EIA_BAND_COLORS[d2] ?? '#EA580C',
    EIA_BAND_COLORS[mult] ?? '#92400E',
    '#D4AF37', // ±5% Gold
  ];
}

export function formatResistanceShort(ohms: number): string {
  if (ohms >= 1_000_000) return `${(ohms / 1_000_000).toFixed(1).replace(/\.0$/, '')}MΩ`;
  if (ohms >= 1_000) return `${(ohms / 1_000).toFixed(1).replace(/\.0$/, '')}kΩ`;
  return `${Math.round(ohms)}Ω`;
}

interface ComponentGraphicProps {
  def: ComponentDefinition;
  props: Record<string, number | string | boolean>;
  viewMode: 'realistic' | 'schematic';
  simMetrics?: ComponentSimMetrics | null;
  designator?: string;
}

export const ComponentGraphic: React.FC<ComponentGraphicProps> = ({
  def,
  props,
  viewMode,
  simMetrics,
  designator,
}) => {
  const type = def.typeId;
  const isSchem = viewMode === 'schematic';

  // Realistic & Schematic renderers centered around (0, 0) matching def.pins dx/dy
  if (type === 'battery_9v') {
    const v = Number(props.voltage ?? 9);
    if (isSchem) {
      return (
        <g>
          <line x1={-20} y1={-38} x2={-20} y2={-10} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={20} y1={-38} x2={20} y2={-10} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={-20} y1={-10} x2={-6} y2={-10} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={6} y1={-10} x2={20} y2={-10} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={-6} y1={-24} x2={-6} y2={6} stroke="#FACC15" strokeWidth={2.5} />
          <line x1={6} y1={-17} x2={6} y2={-3} stroke="#CBD5E1" strokeWidth={4} />
          <text x={-16} y={-24} fill="#EF4444" fontSize={10} fontFamily="IBM Plex Mono">+</text>
          <text x={11} y={-24} fill="#94A3B8" fontSize={10} fontFamily="IBM Plex Mono">−</text>
          <text x={0} y={24} textAnchor="middle" fill="#E6E8EC" fontSize={11} fontFamily="IBM Plex Mono">
            {v}V
          </text>
        </g>
      );
    }
    return (
      <g>
        {/* Terminals */}
        <circle cx={-20} cy={-32} r={5.5} fill="#CBD5E1" stroke="#475569" strokeWidth={1.5} />
        <polygon points="15,-37 25,-37 27,-32 25,-27 15,-27 13,-32" fill="#94A3B8" stroke="#334155" strokeWidth={1.5} />
        {/* Battery casing */}
        <rect x={-40} y={-28} width={80} height={62} rx={4} fill="#1C1F26" stroke="#3B4252" strokeWidth={1.5} />
        {/* Industrial copper/gold top band */}
        <rect x={-39} y={-27} width={78} height={20} rx={3} fill="#B45309" />
        <text x={-26} y={-14} fill="#FEF3C7" fontSize={11} fontWeight={700} fontFamily="IBM Plex Mono">+</text>
        <text x={17} y={-14} fill="#FEF3C7" fontSize={11} fontWeight={700} fontFamily="IBM Plex Mono">−</text>
        <text x={0} y={8} textAnchor="middle" fill="#FACC15" fontSize={14} fontWeight={700} fontFamily="IBM Plex Mono">
          {v}V
        </text>
        <text x={0} y={22} textAnchor="middle" fill="#94A3B8" fontSize={8} fontFamily="IBM Plex Mono">
          ALKALINE 6LR61
        </text>
      </g>
    );
  }

  if (type === 'battery_18650') {
    const v = Number(props.voltage ?? 3.7);
    if (isSchem) {
      return (
        <g>
          <line x1={-56} y1={0} x2={-8} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={8} y1={0} x2={56} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={-8} y1={-10} x2={-8} y2={10} stroke="#CBD5E1" strokeWidth={4} />
          <line x1={8} y1={-18} x2={8} y2={18} stroke="#FACC15" strokeWidth={2.5} />
          <text x={0} y={26} textAnchor="middle" fill="#E6E8EC" fontSize={10} fontFamily="IBM Plex Mono">
            {v}V Li-Ion
          </text>
        </g>
      );
    }
    return (
      <g>
        <line x1={-56} y1={0} x2={-46} y2={0} stroke="#94A3B8" strokeWidth={3} />
        <line x1={46} y1={0} x2={56} y2={0} stroke="#94A3B8" strokeWidth={3} />
        <rect x={-46} y={-18} width={88} height={36} rx={4} fill="#9D174D" stroke="#F472B6" strokeWidth={1.2} />
        <rect x={42} y={-10} width={7} height={20} rx={2} fill="#E2E8F0" stroke="#64748B" />
        <rect x={36} y={-18} width={5} height={36} fill="#F8FAFC" opacity={0.85} />
        <text x={-4} y={-2} textAnchor="middle" fill="#FDF2F8" fontSize={11} fontWeight={700} fontFamily="IBM Plex Mono">
          18650 {v}V
        </text>
        <text x={-4} y={10} textAnchor="middle" fill="#FBCFE8" fontSize={7.5} fontFamily="IBM Plex Mono">
          INR 3000mAh
        </text>
        <text x={28} y={4} fill="#FEF08A" fontSize={10} fontWeight={700}>+</text>
        <text x={-38} y={4} fill="#FBCFE8" fontSize={10} fontWeight={700}>−</text>
      </g>
    );
  }

  if (type === 'bench_psu') {
    const v = Number(props.voltage ?? 5.0);
    const iLim = Number(props.currentLimit ?? 1.0);
    const enabled = props.outputEnabled !== false;
    const liveV = simMetrics ? simMetrics.voltageDrop : v;
    const liveA = simMetrics ? Math.max(0, simMetrics.current) : 0;
    return (
      <g>
        <rect x={-60} y={-38} width={120} height={74} rx={4} fill="#141820" stroke="#475569" strokeWidth={1.6} />
        <rect x={-52} y={-30} width={104} height={34} rx={2} fill="#090D12" stroke="#262F3F" />
        <text x={-46} y={-16} fill={enabled ? '#22C55E' : '#475569'} fontSize={11} fontWeight={600} fontFamily="IBM Plex Mono">
          {enabled ? `${liveV.toFixed(2)} V` : 'OUT OFF'}
        </text>
        <text x={-46} y={-3} fill={enabled ? '#FACC15' : '#475569'} fontSize={10} fontFamily="IBM Plex Mono">
          {simMetrics ? `${liveA.toFixed(3)} A` : `LIM ${iLim.toFixed(2)}A`}
        </text>
        <text x={44} y={-17} textAnchor="end" fill="#64748B" fontSize={7.5} fontFamily="IBM Plex Mono">
          BENCH PSU
        </text>
        {/* Binding posts */}
        <circle cx={-32} cy={22} r={7} fill="#DC2626" stroke="#FCA5A5" strokeWidth={1.5} />
        <circle cx={32} cy={22} r={7} fill="#18181B" stroke="#94A3B8" strokeWidth={1.5} />
        <line x1={-32} y1={29} x2={-32} y2={41} stroke="#EF4444" strokeWidth={2.5} />
        <line x1={32} y1={29} x2={32} y2={41} stroke="#94A3B8" strokeWidth={2.5} />
        <text x={-32} y={25} textAnchor="middle" fill="#FFF" fontSize={9} fontWeight={700}>+</text>
        <text x={32} y={25} textAnchor="middle" fill="#CBD5E1" fontSize={9} fontWeight={700}>−</text>
      </g>
    );
  }

  if (type === 'usb_power') {
    const v = Number(props.voltage ?? 5.0);
    return (
      <g>
        <rect x={-44} y={-24} width={86} height={48} rx={3} fill="#0F3D2E" stroke="#10B981" strokeWidth={1.3} />
        <rect x={-48} y={-13} width={22} height={26} rx={3} fill="#CBD5E1" stroke="#475569" strokeWidth={1.4} />
        <text x={6} y={-4} textAnchor="middle" fill="#D1FAE5" fontSize={10} fontWeight={700} fontFamily="IBM Plex Mono">
          USB-C
        </text>
        <text x={6} y={10} textAnchor="middle" fill="#FACC15" fontSize={10} fontFamily="IBM Plex Mono">
          {v.toFixed(1)}V
        </text>
        <line x1={42} y1={-14} x2={48} y2={-14} stroke="#EF4444" strokeWidth={2.5} />
        <line x1={42} y1={14} x2={48} y2={14} stroke="#94A3B8" strokeWidth={2.5} />
      </g>
    );
  }

  if (type === 'resistor') {
    const r = Number(props.resistance ?? 330);
    const [b1, b2, b3, b4] = getResistorBands(r);
    if (isSchem) {
      return (
        <g>
          <polyline
            points="-50,0 -28,0 -23,-10 -14,10 -5,-10 4,10 13,-10 22,10 27,0 50,0"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <text x={0} y={-15} textAnchor="middle" fill="#FACC15" fontSize={10} fontFamily="IBM Plex Mono">
            {formatResistanceShort(r)}
          </text>
        </g>
      );
    }
    return (
      <g>
        <line x1={-50} y1={0} x2={-28} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={28} y1={0} x2={50} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <rect x={-28} y={-11} width={56} height={22} rx={7} fill="#D6B588" stroke="#785A34" strokeWidth={1.4} />
        <rect x={-19} y={-10.5} width={5} height={21} fill={b1} />
        <rect x={-9} y={-10.5} width={5} height={21} fill={b2} />
        <rect x={1} y={-10.5} width={5} height={21} fill={b3} />
        <rect x={15} y={-10.5} width={4.5} height={21} fill={b4} />
        <text x={0} y={23} textAnchor="middle" fill="#94A3B8" fontSize={9.5} fontFamily="IBM Plex Mono">
          {formatResistanceShort(r)}
        </text>
      </g>
    );
  }

  if (type === 'smd_resistor') {
    const r = Number(props.resistance ?? 10000);
    const code = r >= 1000 ? `${Math.round(r / Math.pow(10, String(Math.round(r)).length - 2))}${String(Math.round(r)).length - 2}` : String(Math.round(r));
    if (isSchem) {
      return (
        <g>
          <line x1={-36} y1={0} x2={-18} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <rect x={-18} y={-8} width={36} height={16} fill="none" stroke="#E2E8F0" strokeWidth={2} />
          <line x1={18} y1={0} x2={36} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <text x={0} y={-13} textAnchor="middle" fill="#FACC15" fontSize={9} fontFamily="IBM Plex Mono">
            {formatResistanceShort(r)}
          </text>
        </g>
      );
    }
    return (
      <g>
        <line x1={-36} y1={0} x2={-24} y2={0} stroke="#94A3B8" strokeWidth={2} />
        <line x1={24} y1={0} x2={36} y2={0} stroke="#94A3B8" strokeWidth={2} />
        <rect x={-24} y={-11} width={10} height={22} rx={1} fill="#CBD5E1" stroke="#64748B" />
        <rect x={14} y={-11} width={10} height={22} rx={1} fill="#CBD5E1" stroke="#64748B" />
        <rect x={-14} y={-11} width={28} height={22} fill="#111317" stroke="#334155" />
        <text x={0} y={4} textAnchor="middle" fill="#F8FAFC" fontSize={9} fontWeight={600} fontFamily="IBM Plex Mono">
          {code.slice(0, 4)}
        </text>
      </g>
    );
  }

  if (type === 'potentiometer') {
    const pos = Number(props.position ?? 0.5);
    const angle = -135 + pos * 270;
    return (
      <g>
        <rect x={-32} y={-34} width={64} height={58} rx={4} fill="#1E3A5F" stroke="#60A5FA" strokeWidth={1.3} />
        <circle cx={0} cy={-5} r={19} fill="#0F172A" stroke="#94A3B8" strokeWidth={1.6} />
        <g transform={`rotate(${angle}, 0, -5)`}>
          <line x1={0} y1={-5} x2={0} y2={-21} stroke="#FACC15" strokeWidth={3} strokeLinecap="round" />
        </g>
        <line x1={-26} y1={24} x2={-26} y2={42} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={0} y1={24} x2={0} y2={42} stroke="#FACC15" strokeWidth={2} />
        <line x1={26} y1={24} x2={26} y2={42} stroke="#CBD5E1" strokeWidth={2} />
        <text x={0} y={-26} textAnchor="middle" fill="#BFDBFE" fontSize={8} fontFamily="IBM Plex Mono">
          {Math.round(pos * 100)}%
        </text>
      </g>
    );
  }

  if (type === 'capacitor_ceramic') {
    const uf = Number(props.capacitanceUf ?? 0.1);
    if (isSchem) {
      return (
        <g>
          <line x1={-38} y1={0} x2={-5} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={5} y1={0} x2={38} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={-5} y1={-16} x2={-5} y2={16} stroke="#E2E8F0" strokeWidth={2.5} />
          <line x1={5} y1={-16} x2={5} y2={16} stroke="#E2E8F0" strokeWidth={2.5} />
          <text x={0} y={-20} textAnchor="middle" fill="#FACC15" fontSize={9.5} fontFamily="IBM Plex Mono">
            {uf}µF
          </text>
        </g>
      );
    }
    return (
      <g>
        <line x1={-38} y1={0} x2={-14} y2={0} stroke="#CBD5E1" strokeWidth={2.2} />
        <line x1={14} y1={0} x2={38} y2={0} stroke="#CBD5E1" strokeWidth={2.2} />
        <circle cx={0} cy={0} r={16} fill="#C26D2D" stroke="#F59E0B" strokeWidth={1.4} />
        <text x={0} y={3} textAnchor="middle" fill="#1C1917" fontSize={9} fontWeight={700} fontFamily="IBM Plex Mono">
          104
        </text>
      </g>
    );
  }

  if (type === 'capacitor_electrolytic') {
    const uf = Number(props.capacitanceUf ?? 100);
    const rv = Number(props.voltageRatingV ?? 25);
    if (isSchem) {
      return (
        <g>
          <line x1={-39} y1={0} x2={-6} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={6} y1={0} x2={39} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={-6} y1={-16} x2={-6} y2={16} stroke="#E2E8F0" strokeWidth={2.5} />
          <path d="M 8 -16 Q 2 0 8 16" fill="none" stroke="#E2E8F0" strokeWidth={2.5} />
          <text x={-16} y={-10} fill="#EF4444" fontSize={10} fontFamily="IBM Plex Mono">+</text>
          <text x={0} y={-20} textAnchor="middle" fill="#FACC15" fontSize={9.5} fontFamily="IBM Plex Mono">
            {uf}µF
          </text>
        </g>
      );
    }
    return (
      <g>
        <line x1={-39} y1={0} x2={-22} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={22} y1={0} x2={39} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <rect x={-22} y={-20} width={44} height={40} rx={4} fill="#1E293B" stroke="#38BDF8" strokeWidth={1.3} />
        {/* Negative cathode stripe */}
        <rect x={11} y={-19.5} width={10} height={39} fill="#CBD5E1" />
        <text x={16} y={-6} textAnchor="middle" fill="#0F172A" fontSize={10} fontWeight={700}>−</text>
        <text x={16} y={10} textAnchor="middle" fill="#0F172A" fontSize={10} fontWeight={700}>−</text>
        <text x={-6} y={-3} textAnchor="middle" fill="#E2E8F0" fontSize={8.5} fontWeight={600} fontFamily="IBM Plex Mono">
          {uf}µF
        </text>
        <text x={-6} y={10} textAnchor="middle" fill="#94A3B8" fontSize={8} fontFamily="IBM Plex Mono">
          {rv}V
        </text>
      </g>
    );
  }

  if (type === 'inductor') {
    const uh = Number(props.inductanceUh ?? 33);
    if (isSchem) {
      return (
        <g>
          <line x1={-48} y1={0} x2={-28} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <path
            d="M -28 0 A 7 7 0 0 1 -14 0 A 7 7 0 0 1 0 0 A 7 7 0 0 1 14 0 A 7 7 0 0 1 28 0"
            fill="none"
            stroke="#F59E0B"
            strokeWidth={2.2}
          />
          <line x1={28} y1={0} x2={48} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <text x={0} y={-14} textAnchor="middle" fill="#FACC15" fontSize={9.5} fontFamily="IBM Plex Mono">
            {uh}µH
          </text>
        </g>
      );
    }
    return (
      <g>
        <line x1={-48} y1={0} x2={-24} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={24} y1={0} x2={48} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <rect x={-24} y={-18} width={48} height={36} rx={5} fill="#27272A" stroke="#52525B" strokeWidth={1.6} />
        <circle cx={0} cy={0} r={12} fill="#18181B" stroke="#71717A" strokeWidth={1.2} />
        <text x={0} y={3.5} textAnchor="middle" fill="#E4E4E7" fontSize={9.5} fontWeight={700} fontFamily="IBM Plex Mono">
          {uh}0
        </text>
      </g>
    );
  }

  if (type === 'thermistor') {
    const tempC = Number(props.temperatureC ?? 25);
    return (
      <g>
        <line x1={-43} y1={0} x2={-14} y2={0} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={14} y1={0} x2={43} y2={0} stroke="#CBD5E1" strokeWidth={2} />
        <ellipse cx={0} cy={0} rx={15} ry={12} fill="#0F172A" stroke="#38BDF8" strokeWidth={1.6} />
        <text x={0} y={3.5} textAnchor="middle" fill="#38BDF8" fontSize={8.5} fontWeight={600} fontFamily="IBM Plex Mono">
          {tempC}°C
        </text>
      </g>
    );
  }

  if (type === 'diode_1n4007') {
    if (isSchem) {
      return (
        <g>
          <line x1={-48} y1={0} x2={-12} y2={0} stroke="#CBD5E1" strokeWidth={2} />
          <polygon points="-12,-12 12,0 -12,12" fill="none" stroke="#E2E8F0" strokeWidth={2} />
          <line x1={12} y1={-12} x2={12} y2={12} stroke="#E2E8F0" strokeWidth={2.5} />
          <line x1={12} y1={0} x2={48} y2={0} stroke="#CBD5E1" strokeWidth={2} />
        </g>
      );
    }
    return (
      <g>
        <line x1={-48} y1={0} x2={-24} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={24} y1={0} x2={48} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <rect x={-24} y={-11} width={48} height={22} rx={3} fill="#18181B" stroke="#52525B" strokeWidth={1.4} />
        {/* Cathode silver band */}
        <rect x={12} y={-10.5} width={6} height={21} fill="#E2E8F0" />
        <text x={-6} y={3.5} textAnchor="middle" fill="#A1A1AA" fontSize={8} fontFamily="IBM Plex Mono">
          1N4007
        </text>
      </g>
    );
  }

  if (type === 'led_red' || type === 'led_green' || type === 'led_blue') {
    const color =
      type === 'led_green' ? '#22C55E' : type === 'led_blue' ? '#38BDF8' : '#EF4444';
    const brightness = simMetrics?.ledBrightness ?? 0;
    const burned = simMetrics?.ledBurnedOut ?? false;

    if (isSchem) {
      return (
        <g>
          <line x1={-16} y1={38} x2={-16} y2={14} stroke="#CBD5E1" strokeWidth={2} />
          <line x1={16} y1={38} x2={16} y2={14} stroke="#CBD5E1" strokeWidth={2} />
          <polygon points="-16,14 10,0 -16,-14" fill={brightness > 0.1 ? color : 'none'} stroke={color} strokeWidth={2} />
          <line x1={10} y1={-14} x2={10} y2={14} stroke={color} strokeWidth={2.5} />
          <line x1={10} y1={0} x2={16} y2={14} stroke="#CBD5E1" strokeWidth={2} />
          <text x={-24} y={28} fill="#EF4444" fontSize={9}>+</text>
          <text x={20} y={28} fill="#94A3B8" fontSize={9}>−</text>
        </g>
      );
    }

    return (
      <g>
        {/* Real simulated glow halo ONLY after START TEST when lit */}
        {brightness > 0.05 && !burned && (
          <circle
            cx={0}
            cy={-8}
            r={24 + brightness * 14}
            fill={color}
            opacity={0.18 + brightness * 0.32}
          />
        )}
        {/* Leads (Anode longer left, Cathode right) */}
        <line x1={-16} y1={14} x2={-16} y2={38} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={16} y1={14} x2={16} y2={38} stroke="#94A3B8" strokeWidth={2.5} />
        {/* LED flange & dome */}
        <rect x={-21} y={8} width={42} height={7} rx={2} fill={burned ? '#3F3F46' : color} opacity={0.85} />
        <path
          d="M -18 8 L -18 -8 A 18 18 0 0 1 18 -8 L 18 8 Z"
          fill={burned ? '#27272A' : color}
          fillOpacity={burned ? 0.95 : 0.35 + brightness * 0.65}
          stroke={burned ? '#71717A' : color}
          strokeWidth={1.8}
        />
        {/* Internal cup silhouette */}
        <path d="M -8 6 L -8 -5 L -2 -5 L -2 6 M 4 6 L 4 -9 L 11 -9 L 11 6" fill="none" stroke="#18181B" strokeWidth={1.5} opacity={0.5} />
        {burned && (
          <path d="M -8 -16 L 2 -4 L -4 2 L 8 10" fill="none" stroke="#F97316" strokeWidth={2} />
        )}
        <text x={-22} y={31} fill="#EF4444" fontSize={9} fontWeight={700} fontFamily="IBM Plex Mono">+</text>
        <text x={20} y={31} fill="#94A3B8" fontSize={9} fontWeight={700} fontFamily="IBM Plex Mono">−</text>
      </g>
    );
  }

  if (type === 'transistor_2n2222') {
    return (
      <g>
        <circle cx={0} cy={0} r={24} fill="#18181B" stroke="#64748B" strokeWidth={1.6} />
        <line x1={-41} y1={0} x2={-10} y2={0} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={-10} y1={-13} x2={-10} y2={13} stroke="#FACC15" strokeWidth={3} />
        <line x1={-10} y1={-6} x2={14} y2={-18} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={14} y1={-18} x2={24} y2={-38} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={-10} y1={6} x2={14} y2={18} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={14} y1={18} x2={24} y2={38} stroke="#CBD5E1" strokeWidth={2} />
        <polygon points="8,15 15,18 11,11" fill="#FACC15" />
        <text x={-28} y={-6} fill="#94A3B8" fontSize={8.5} fontFamily="IBM Plex Mono">B</text>
        <text x={24} y={-22} fill="#94A3B8" fontSize={8.5} fontFamily="IBM Plex Mono">C</text>
        <text x={24} y={26} fill="#94A3B8" fontSize={8.5} fontFamily="IBM Plex Mono">E</text>
      </g>
    );
  }

  if (type === 'mosfet_irf540n') {
    return (
      <g>
        <rect x={-26} y={-28} width={54} height={56} rx={4} fill="#18181B" stroke="#64748B" strokeWidth={1.6} />
        <rect x={-20} y={-34} width={42} height={8} rx={2} fill="#94A3B8" />
        <line x1={-44} y1={0} x2={-12} y2={0} stroke="#FACC15" strokeWidth={2} />
        <line x1={-12} y1={-14} x2={-12} y2={14} stroke="#FACC15" strokeWidth={2.5} />
        <line x1={-6} y1={-14} x2={-6} y2={-5} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={-6} y1={-3} x2={-6} y2={4} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={-6} y1={6} x2={-6} y2={14} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={-6} y1={-10} x2={24} y2={-10} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={24} y1={-10} x2={24} y2={-41} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={-6} y1={10} x2={24} y2={10} stroke="#CBD5E1" strokeWidth={2} />
        <line x1={24} y1={10} x2={24} y2={41} stroke="#CBD5E1" strokeWidth={2} />
        <text x={2} y={24} fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">IRF540N</text>
      </g>
    );
  }

  if (type === 'reg_lm7805') {
    const vOut = Number(props.outputVoltage ?? 5.0);
    return (
      <g>
        <rect x={-36} y={-36} width={72} height={16} rx={2} fill="#94A3B8" stroke="#475569" />
        <circle cx={0} cy={-28} r={4.5} fill="#0B0C0E" />
        <rect x={-36} y={-20} width={72} height={44} rx={2} fill="#18181B" stroke="#52525B" strokeWidth={1.5} />
        <text x={0} y={-2} textAnchor="middle" fill="#F8FAFC" fontSize={10} fontWeight={700} fontFamily="IBM Plex Mono">
          LM7805
        </text>
        <text x={0} y={12} textAnchor="middle" fill="#FACC15" fontSize={9} fontFamily="IBM Plex Mono">
          {vOut.toFixed(1)}V REG
        </text>
        <line x1={-28} y1={24} x2={-28} y2={42} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={0} y1={24} x2={0} y2={42} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={28} y1={24} x2={28} y2={42} stroke="#CBD5E1" strokeWidth={2.5} />
        <text x={-28} y={20} textAnchor="middle" fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">IN</text>
        <text x={0} y={20} textAnchor="middle" fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">GND</text>
        <text x={28} y={20} textAnchor="middle" fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">OUT</text>
      </g>
    );
  }

  if (type === 'buck_lm2596' || type === 'bms_tp4056') {
    const isBuck = type === 'buck_lm2596';
    return (
      <g>
        <rect x={-52} y={-32} width={104} height={64} rx={3} fill={isBuck ? '#172554' : '#0F2942'} stroke="#3B82F6" strokeWidth={1.4} />
        {isBuck ? (
          <>
            <rect x={-26} y={-20} width={24} height={24} rx={3} fill="#27272A" stroke="#71717A" />
            <text x={-14} y={-5} textAnchor="middle" fill="#E4E4E7" fontSize={7.5} fontFamily="IBM Plex Mono">330</text>
            <rect x={8} y={-18} width={18} height={18} rx={2} fill="#1D4ED8" stroke="#93C5FD" />
            <circle cx={17} cy={-9} r={4} fill="#FACC15" />
            <text x={0} y={20} textAnchor="middle" fill="#DBEAFE" fontSize={8.5} fontWeight={600} fontFamily="IBM Plex Mono">
              LM2596 {Number(props.outputVoltage ?? 3.3).toFixed(1)}V
            </text>
          </>
        ) : (
          <>
            <rect x={-20} y={-16} width={22} height={22} rx={2} fill="#18181B" stroke="#71717A" />
            <text x={0} y={20} textAnchor="middle" fill="#BAE6FD" fontSize={8.5} fontWeight={600} fontFamily="IBM Plex Mono">
              TP4056 BMS
            </text>
          </>
        )}
        {def.pins.map((p) => (
          <line
            key={p.id}
            x1={p.dx < 0 ? -52 : 52}
            y1={p.dy}
            x2={p.dx}
            y2={p.dy}
            stroke="#CBD5E1"
            strokeWidth={2}
          />
        ))}
      </g>
    );
  }

  if (type === 'switch_spst' || type === 'button_tactile') {
    const closed = props.closed !== false;
    return (
      <g>
        <line x1={def.pins[0].dx} y1={0} x2={-18} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={18} y1={0} x2={def.pins[1].dx} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <rect x={-26} y={-20} width={52} height={40} rx={4} fill="#181B22" stroke="#3F4756" strokeWidth={1.4} />
        <circle cx={-14} cy={0} r={4} fill="#FACC15" />
        <circle cx={14} cy={0} r={4} fill="#FACC15" />
        <line
          x1={-14}
          y1={0}
          x2={14}
          y2={closed ? 0 : -14}
          stroke={closed ? '#22C55E' : '#F8FAFC'}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <text x={0} y={16} textAnchor="middle" fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">
          {closed ? 'CLOSED' : 'OPEN'}
        </text>
      </g>
    );
  }

  if (type === 'fuse') {
    const blown = Boolean(props.blown) || Boolean(simMetrics?.fuseBlown);
    const rating = Number(props.ratingAmps ?? 1.0);
    return (
      <g>
        <line x1={-48} y1={0} x2={-30} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <line x1={30} y1={0} x2={48} y2={0} stroke="#CBD5E1" strokeWidth={2.5} />
        <rect x={-30} y={-11} width={12} height={22} rx={2} fill="#CBD5E1" stroke="#475569" />
        <rect x={18} y={-11} width={12} height={22} rx={2} fill="#CBD5E1" stroke="#475569" />
        <rect x={-18} y={-10} width={36} height={20} fill="#1E293B" fillOpacity={0.55} stroke="#94A3B8" strokeWidth={1.2} />
        {blown ? (
          <>
            <line x1={-18} y1={0} x2={-5} y2={-4} stroke="#EF4444" strokeWidth={1.8} />
            <line x1={5} y1={4} x2={18} y2={0} stroke="#EF4444" strokeWidth={1.8} />
            <circle cx={0} cy={0} r={3} fill="#EF4444" opacity={0.4} />
          </>
        ) : (
          <path d="M -18 0 Q -9 -5 0 0 Q 9 5 18 0" fill="none" stroke="#FACC15" strokeWidth={1.8} />
        )}
        <text x={0} y={22} textAnchor="middle" fill="#94A3B8" fontSize={8.5} fontFamily="IBM Plex Mono">
          {rating}A {blown ? 'BLOWN' : ''}
        </text>
      </g>
    );
  }

  if (type === 'relay_5v') {
    const energized = Boolean(simMetrics?.relayEnergized);
    return (
      <g>
        <rect x={-48} y={-40} width={96} height={80} rx={4} fill="#172554" stroke={energized ? '#FACC15' : '#3B82F6'} strokeWidth={1.6} />
        {/* Coil side */}
        <rect x={-36} y={-24} width={18} height={48} rx={2} fill="none" stroke="#93C5FD" strokeWidth={1.5} />
        <line x1={-36} y1={-14} x2={-18} y2={14} stroke="#93C5FD" strokeWidth={1.3} />
        {/* Armature switching bar */}
        <circle cx={28} cy={0} r={3.5} fill="#FACC15" />
        <circle cx={28} cy={-26} r={3.5} fill="#94A3B8" />
        <circle cx={28} cy={26} r={3.5} fill="#22C55E" />
        <line
          x1={28}
          y1={0}
          x2={energized ? 28 : 28}
          y2={energized ? 25 : -25}
          stroke={energized ? '#22C55E' : '#F8FAFC'}
          strokeWidth={2.5}
        />
        <text x={0} y={-28} textAnchor="middle" fill="#DBEAFE" fontSize={8} fontFamily="IBM Plex Mono">
          5V RELAY
        </text>
        {def.pins.map((p) => (
          <line
            key={p.id}
            x1={p.dx < 0 ? -48 : 48}
            y1={p.dy}
            x2={p.dx}
            y2={p.dy}
            stroke="#CBD5E1"
            strokeWidth={2}
          />
        ))}
      </g>
    );
  }

  if (type === 'motor_dc' || type === 'fan_12v') {
    const rpm = simMetrics?.motorRpm ?? 0;
    const dir = simMetrics?.motorDirection ?? 'stopped';
    const spinning = rpm > 100 && dir !== 'stopped';
    const dur = spinning ? `${Math.max(0.18, 1200 / rpm).toFixed(2)}s` : '0s';
    const spinClass = spinning
      ? dir === 'ccw'
        ? 'animate-motor-spin-rev'
        : 'animate-motor-spin'
      : '';

    return (
      <g>
        {def.pins.map((p) => (
          <line
            key={p.id}
            x1={p.dx < 0 ? -34 : 34}
            y1={p.dy}
            x2={p.dx}
            y2={p.dy}
            stroke={p.id === 'pos' ? '#EF4444' : '#94A3B8'}
            strokeWidth={2.5}
          />
        ))}
        {type === 'fan_12v' ? (
          <rect x={-36} y={-36} width={72} height={72} rx={6} fill="#18181B" stroke="#52525B" strokeWidth={1.6} />
        ) : null}
        <circle cx={0} cy={0} r={31} fill="#1E232D" stroke="#64748B" strokeWidth={1.8} />
        <g className={spinClass} style={{ ['--spin-duration' as string]: dur }}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M 0 0 Q 10 -12 22 -8 Q 24 0 12 6 Z"
              fill={type === 'fan_12v' ? '#38BDF8' : '#FACC15'}
              opacity={0.78}
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx={0} cy={0} r={7} fill="#0F172A" stroke="#CBD5E1" strokeWidth={1.5} />
        </g>
        <text x={0} y={42} textAnchor="middle" fill="#94A3B8" fontSize={8.5} fontFamily="IBM Plex Mono">
          {spinning ? `${rpm} RPM ${dir.toUpperCase()}` : type === 'fan_12v' ? '12V FAN' : 'DC MOTOR'}
        </text>
      </g>
    );
  }

  if (type === 'speaker_8ohm') {
    return (
      <g>
        <line x1={-41} y1={-16} x2={-24} y2={-16} stroke="#EF4444" strokeWidth={2.2} />
        <line x1={-41} y1={16} x2={-24} y2={16} stroke="#94A3B8" strokeWidth={2.2} />
        <circle cx={6} cy={0} r={30} fill="#18181B" stroke="#64748B" strokeWidth={1.6} />
        <circle cx={6} cy={0} r={22} fill="#27272A" stroke="#52525B" />
        <circle cx={6} cy={0} r={9} fill="#111317" stroke="#94A3B8" />
        <text x={6} y={3} textAnchor="middle" fill="#FACC15" fontSize={7.5} fontFamily="IBM Plex Mono">8Ω</text>
      </g>
    );
  }

  if (type === 'terminal_block') {
    return (
      <g>
        <rect x={-28} y={-26} width={56} height={52} rx={3} fill="#15803D" stroke="#4ADE80" strokeWidth={1.4} />
        <circle cx={0} cy={-14} r={7} fill="#D97706" stroke="#FEF08A" />
        <line x1={-5} y1={-14} x2={5} y2={-14} stroke="#1C1917" strokeWidth={2} />
        <circle cx={0} cy={14} r={7} fill="#D97706" stroke="#FEF08A" />
        <line x1={-5} y1={14} x2={5} y2={14} stroke="#1C1917" strokeWidth={2} />
        {def.pins.map((p) => (
          <line key={p.id} x1={p.dx < 0 ? -28 : 28} y1={p.dy} x2={p.dx} y2={p.dy} stroke="#CBD5E1" strokeWidth={2.5} />
        ))}
      </g>
    );
  }

  // Default IC / Computer Chip / SOIC-8 / DIP-8 / CPU package renderer
  const halfW = def.width / 2 - 12;
  const halfH = def.height / 2 - 6;
  return (
    <g>
      {def.pins.map((p) => (
        <g key={p.id}>
          <line
            x1={p.dx < 0 ? -halfW : halfW}
            y1={p.dy}
            x2={p.dx}
            y2={p.dy}
            stroke="#CBD5E1"
            strokeWidth={2.5}
          />
        </g>
      ))}
      <rect
        x={-halfW}
        y={-halfH}
        width={halfW * 2}
        height={halfH * 2}
        rx={3}
        fill="#16181D"
        stroke="#525A6A"
        strokeWidth={1.6}
      />
      {/* Pin 1 dot indicator */}
      <circle cx={-halfW + 8} cy={-halfH + 8} r={3} fill="#FACC15" opacity={0.85} />
      <text x={0} y={-4} textAnchor="middle" fill="#F8FAFC" fontSize={9.5} fontWeight={700} fontFamily="IBM Plex Mono">
        {def.shortName.slice(0, 14)}
      </text>
      <text x={0} y={10} textAnchor="middle" fill="#94A3B8" fontSize={7.5} fontFamily="IBM Plex Mono">
        {def.packageType.split(' ')[0]}
      </text>
      {designator && (
        <text x={0} y={22} textAnchor="middle" fill="#64748B" fontSize={7.5} fontFamily="IBM Plex Mono">
          {designator}
        </text>
      )}
    </g>
  );
};
