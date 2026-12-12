import {
  AllAccessPlanConfig,
  BillingProviderAdapter,
  FeatureKey,
  FeaturePolicyRule,
  ModuleCatalogItem,
  ModuleId,
  SupplierRegion,
} from '../types/electronics';

export const CURRENCY_BY_REGION: Record<
  SupplierRegion,
  { code: string; symbol: string }
> = {
  CA: { code: 'CAD', symbol: 'CA$' },
  US: { code: 'USD', symbol: '$' },
  UK: { code: 'GBP', symbol: '£' },
};

export function formatRegionalPrice(amount: number, region: SupplierRegion): string {
  const { symbol } = CURRENCY_BY_REGION[region];
  return `${symbol}${amount.toFixed(2)}`;
}

/**
 * Single configurable catalog of paid add-on modules.
 * Adjusting prices, descriptions, or target tabs here updates the entire application.
 */
export const MODULE_CATALOG: ModuleCatalogItem[] = [
  {
    id: 'repair_lab',
    name: 'Repair Lab',
    shortTagline: 'Board-level fault diagnosis & rework workbench',
    audience: 'For technicians and learners practicing real hardware troubleshooting',
    description:
      'Unlock full hot-air desoldering, replacement parts bins, thermal hotspot checks, and power-on rail verification across every virtual hardware repair case.',
    oneTimePrice: { CA: 39.0, US: 29.0, UK: 24.0 },
    includedInAllAccess: true,
    previewTab: 'repair-lab',
    previewDescription:
      'Inspect Case #1 and probe test points with the virtual multimeter before unlocking full rework and all fault cases.',
    capabilities: [
      'All 4+ multi-rail hardware fault cases (laptop, GPU, audio, BMS)',
      'Hot-air desoldering & replacement parts bin installation',
      'Thermal camera hotspot inspection & power-on rail verification',
      'Full fault-isolation multimeter probing across all boards',
    ],
  },
  {
    id: 'mechanical_lab',
    name: 'Mechanical Lab',
    shortTagline: 'Electromechanical motors, gears, servos & enclosures',
    audience: 'For makers turning circuits into moving physical builds and enclosures',
    description:
      'Design motorized drivetrains, calculate gear-ratio speed and torque trade-offs, test hobby servo PWM linkages, and verify PCB-to-enclosure dimensional clearance.',
    oneTimePrice: { CA: 39.0, US: 29.0, UK: 24.0 },
    includedInAllAccess: true,
    previewTab: 'mechanical-lab',
    previewDescription:
      'Explore interactive starter presets for DC gearmotors, servo PWM sweeps, and enclosure clearance before unlocking custom sizing and project spec export.',
    capabilities: [
      'DC motor speed-torque curve & gear reduction simulator with thermal stall alerts',
      'Servo PWM (1000–2000 µs) linkage arm angle & torque safety analyzer',
      'PCB-to-enclosure top & side clearance checker with brass standoff sizing',
      'Save custom electromechanical specs directly into active project notes',
    ],
  },
  {
    id: 'engineering_pro',
    name: 'Engineering Pro',
    shortTagline: 'Oscilloscope, logic probe, AI board vision & CAD exports',
    audience: 'For builders tackling complex circuits, custom PCBs, and documentation',
    description:
      'Add bench-grade waveform analysis, pin-level logic thresholds, AI-assisted PCB photograph inspection, open KiCad/netlist parsing, and engineering export formats.',
    oneTimePrice: { CA: 54.0, US: 39.0, UK: 32.0 },
    includedInAllAccess: true,
    previewTab: 'circuit-builder',
    previewDescription:
      'Inspect sample oscilloscope traces and BOM export previews without ever interrupting your free Circuit Builder workflow.',
    capabilities: [
      'Multi-channel Oscilloscope & pin-level Logic Probe in Circuit Builder',
      'AI-assisted PCB photo analyzer & manual region annotation tools',
      'KiCad (.kicad_sch / .kicad_pcb), netlist & open boardview importer',
      'CSV Bill of Materials (with distributor links) & SVG schematic export',
      'Intermediate and Advanced hands-on circuit design challenges',
    ],
  },
];

export const ALL_ACCESS_PLAN: AllAccessPlanConfig = {
  id: 'all_access',
  name: 'All Access',
  tagline: 'Every current and future Electronics Lab module in one flexible plan',
  monthlyPrice: { CA: 12.0, US: 9.0, UK: 7.5 },
  annualPrice: { CA: 99.0, US: 79.0, UK: 64.0 },
  includedModules: ['repair_lab', 'mechanical_lab', 'engineering_pro'],
  highlights: [
    'Includes Repair Lab, Mechanical Lab, and Engineering Pro',
    'Automatic access to newly released lab modules while active',
    'All your saved projects, photos, and JSON backups stay yours forever if you cancel',
  ],
};

export const FREE_CORE_HIGHLIGHTS: string[] = [
  'Photo-based Component Identification & personal Photo Inventory',
  'Full Circuit Builder canvas with manual wiring and START TEST solver',
  'Digital Multimeter (DC V, Ohms, Continuity, Diode) on your circuits',
  'Built-in Motherboard Explorer boards & Component Encyclopedia',
  'Beginner lessons, Beginner circuit challenge & step-by-step tutorial',
  'Unlimited local projects, notes & portable .elab.json import/export',
];

/**
 * Central configurable feature-boundary policy.
 * Moving any non-core feature between 'free' and 'paid' (or reassigning its moduleId)
 * changes access across the entire app without duplicating UI code.
 */
export const DEFAULT_FEATURE_POLICY: Record<FeatureKey, FeaturePolicyRule> = {
  'core.photo_identify': {
    key: 'core.photo_identify',
    label: 'Photo Component Identification',
    description: 'Photograph real parts with your camera or upload images to identify them.',
    tier: 'free',
    supportsPreview: false,
    previewSummary: 'Always included in Free Core.',
    contextualHint: 'Included free for every Electronics Lab user.',
    immutableFree: true,
  },
  'core.photo_inventory': {
    key: 'core.photo_inventory',
    label: 'Personal Photo Component Inventory',
    description: 'Build and manage your own tray of photographed parts.',
    tier: 'free',
    supportsPreview: false,
    previewSummary: 'Always included in Free Core.',
    contextualHint: 'Included free for every Electronics Lab user.',
    immutableFree: true,
  },
  'core.circuit_builder': {
    key: 'core.circuit_builder',
    label: 'Circuit Builder & START TEST Simulation',
    description: 'Wire components freely, test on demand, and probe with the Digital Multimeter.',
    tier: 'free',
    supportsPreview: false,
    previewSummary: 'Always included in Free Core.',
    contextualHint: 'Included free for every Electronics Lab user.',
    immutableFree: true,
  },
  'core.projects': {
    key: 'core.projects',
    label: 'My Projects & JSON File Portability',
    description: 'Create, open, edit notes, and export/import .elab.json project files.',
    tier: 'free',
    supportsPreview: false,
    previewSummary: 'Always included in Free Core — never locked on expiry.',
    contextualHint: 'Your projects and files always remain accessible.',
    immutableFree: true,
  },
  'repair.full_workbench': {
    key: 'repair.full_workbench',
    label: 'Repair Lab — Full Rework & All Fault Cases',
    description: 'Hot-air desoldering, replacement parts bin, thermal check, and all repair boards.',
    tier: 'paid',
    moduleId: 'repair_lab',
    supportsPreview: true,
    previewSummary: 'Preview mode: probe Case #1 freely; unlock Repair Lab for desoldering, replacement parts, and Cases #2–#4.',
    contextualHint: 'Repair Lab unlocks full hot-air rework, replacement parts bins, and all hardware fault cases.',
  },
  'mechanical.workbench': {
    key: 'mechanical.workbench',
    label: 'Mechanical Lab — Motors, Servos & Enclosures',
    description: 'Custom DC gearmotor sizing, servo PWM linkages, enclosure fit checks, and saving specs to projects.',
    tier: 'paid',
    moduleId: 'mechanical_lab',
    supportsPreview: true,
    previewSummary: 'Preview mode: explore live sample presets interactively; unlock Mechanical Lab for full custom controls and saving specs to projects.',
    contextualHint: 'Mechanical Lab unlocks full custom motor/gearbox, servo linkage, and PCB enclosure design tools.',
  },
  'pro.oscilloscope': {
    key: 'pro.oscilloscope',
    label: 'Circuit Oscilloscope',
    description: 'Inspect time-domain DC rails, RC charging steps, and PWM waveforms after START TEST.',
    tier: 'paid',
    moduleId: 'engineering_pro',
    supportsPreview: true,
    previewSummary: 'Preview mode: viewing sample waveform capture; unlock Engineering Pro to plot live signals from your own circuits.',
    contextualHint: 'Engineering Pro unlocks live circuit Oscilloscope waveform capture.',
  },
  'pro.logic_probe': {
    key: 'pro.logic_probe',
    label: 'Pin-Level Logic Probe Overlay',
    description: 'Display HIGH/LOW/FLOAT digital logic thresholds directly on component pins.',
    tier: 'paid',
    moduleId: 'engineering_pro',
    supportsPreview: true,
    previewSummary: 'Preview mode: Engineering Pro unlocks live HIGH/LOW pin threshold overlays after START TEST.',
    contextualHint: 'Engineering Pro unlocks the live pin-level Logic Probe overlay.',
  },
  'pro.board_ai_analyzer': {
    key: 'pro.board_ai_analyzer',
    label: 'AI Board Photograph Analyzer',
    description: 'Run AI component region detection on full circuit board photographs in Motherboard Explorer.',
    tier: 'paid',
    moduleId: 'engineering_pro',
    supportsPreview: true,
    previewSummary: 'Your uploaded board photos and manual boxes stay accessible; Engineering Pro unlocks automated AI board region scanning.',
    contextualHint: 'Engineering Pro unlocks automated AI board-photo scanning (your existing photos stay readable).',
  },
  'pro.schematic_import': {
    key: 'pro.schematic_import',
    label: 'KiCad, Netlist & Boardview Importer',
    description: 'Parse KiCad schematics, PCB files, netlists, and open JSON boardview documents.',
    tier: 'paid',
    moduleId: 'engineering_pro',
    supportsPreview: true,
    previewSummary: 'Preview mode: inspect supported file formats; Engineering Pro unlocks live schematic & netlist extraction.',
    contextualHint: 'Engineering Pro unlocks KiCad, netlist, and open boardview file parsing.',
  },
  'pro.bom_svg_export': {
    key: 'pro.bom_svg_export',
    label: 'CSV Bill of Materials & SVG Diagram Export',
    description: 'Export distributor-linked CSV Bills of Materials and crisp vector SVG diagrams.',
    tier: 'paid',
    moduleId: 'engineering_pro',
    supportsPreview: true,
    previewSummary: 'Standard .elab.json project backup is always free. Engineering Pro adds CSV BOM and SVG vector export.',
    contextualHint: 'Engineering Pro unlocks CSV Bill of Materials and SVG vector diagram exports (JSON backup is always free).',
  },
  'pro.advanced_challenges': {
    key: 'pro.advanced_challenges',
    label: 'Intermediate & Advanced Circuit Challenges',
    description: 'Unlock hands-on Intermediate and Advanced graded circuit design challenges.',
    tier: 'paid',
    moduleId: 'engineering_pro',
    supportsPreview: true,
    previewSummary: 'Beginner lessons and challenges are free. Engineering Pro unlocks Intermediate and Advanced lab challenges.',
    contextualHint: 'Engineering Pro unlocks Intermediate and Advanced hands-on circuit challenges.',
  },
};

export interface PromoCodeDefinition {
  code: string;
  source: 'promo' | 'educational' | 'trial';
  scope: ModuleId | 'all_access';
  durationDays: number | null; // null = perpetual
  label: string;
  description: string;
}

/**
 * Built-in promotional, trial, and educational licence codes for real local redemption
 * without fabricating payment transactions.
 */
export const REDEEMABLE_CODES: PromoCodeDefinition[] = [
  {
    code: 'MAKER14',
    source: 'trial',
    scope: 'all_access',
    durationDays: 14,
    label: '14-Day All Access Maker Trial',
    description: 'Full access to Repair Lab, Mechanical Lab, and Engineering Pro for 14 days.',
  },
  {
    code: 'REPAIR-PROMO',
    source: 'promo',
    scope: 'repair_lab',
    durationDays: 30,
    label: 'Repair Lab 30-Day Promotional Pass',
    description: 'Promotional access to all Repair Lab fault cases and rework tools for 30 days.',
  },
  {
    code: 'MECH-PROMO',
    source: 'promo',
    scope: 'mechanical_lab',
    durationDays: 30,
    label: 'Mechanical Lab 30-Day Promotional Pass',
    description: 'Promotional access to Mechanical Lab motor, servo, and enclosure design tools.',
  },
  {
    code: 'PRO-PROMO',
    source: 'promo',
    scope: 'engineering_pro',
    durationDays: 30,
    label: 'Engineering Pro 30-Day Promotional Pass',
    description: 'Promotional access to Oscilloscope, Logic Probe, AI Board Analyzer, and BOM/SVG export.',
  },
  {
    code: 'STEM-CLASS-2026',
    source: 'educational',
    scope: 'all_access',
    durationDays: 365,
    label: 'STEM Classroom Educational Licence',
    description: 'Annual educational seat granting All Access for schools, colleges, and maker labs.',
  },
  {
    code: 'UNI-LAB-OPEN',
    source: 'educational',
    scope: 'all_access',
    durationDays: 180,
    label: 'University Semester Lab Licence',
    description: '180-day educational licence for engineering coursework and student lab benches.',
  },
];

export function getModuleById(id: ModuleId): ModuleCatalogItem {
  return MODULE_CATALOG.find((m) => m.id === id) ?? MODULE_CATALOG[0];
}

/**
 * Provider-agnostic billing adapter stub.
 * Intentionally does NOT fake payment processing or mark purchases as complete.
 * Connect Stripe, Paddle, or an institutional billing backend here when ready.
 */
export const BILLING_PROVIDER: BillingProviderAdapter = {
  providerName: 'Not Yet Connected (Stripe / Paddle Ready)',
  checkoutEnabled: false,
  beginCheckout: (request) => ({
    status: 'provider_not_configured',
    message:
      'Live payment checkout is not connected yet. No charge was made and no fake purchase was created. You can preview every module right now, redeem a promo or educational licence code, or simulate access states in Settings.',
    requestedPlan: request.scope,
    billingInterval: request.interval,
  }),
};
