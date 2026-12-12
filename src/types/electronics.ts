export type AppTab =
  | 'circuit-builder'
  | 'mechanical-lab'
  | 'motherboard-explorer'
  | 'repair-lab'
  | 'encyclopedia'
  | 'learning-centre'
  | 'projects'
  | 'marketplace'
  | 'settings';

export type ComponentCategory =
  | 'Power Systems'
  | 'Passive Components'
  | 'Semiconductors'
  | 'Computer Components'
  | 'Mechanical and Electrical'
  | 'Wiring'
  | 'Diagnostic Equipment';

export type SimulationSupportLevel = 'full' | 'simplified' | 'inspection-only';

export type IdentificationConfidence = 'confirmed' | 'probable' | 'possible' | 'unknown';

export interface PinDefinition {
  id: string;
  number: number;
  label: string;
  role: 'power' | 'ground' | 'input' | 'output' | 'io' | 'passive' | 'anode' | 'cathode' | 'gate' | 'drain' | 'source' | 'base' | 'collector' | 'emitter' | 'coil' | 'contact' | 'signal';
  /** Relative offset from component center in canvas units (px at 100% zoom) */
  dx: number;
  dy: number;
  description: string;
}

export interface ElectricalSpecItem {
  label: string;
  value: string;
  unit?: string;
}

export interface ReplacementOption {
  partNumber: string;
  manufacturer: string;
  matchType: 'exact' | 'compatible';
  packageType: string;
  voltageRating: string;
  keyDifference: string;
  pinoutCompatible: boolean;
}

export interface DocumentationLink {
  title: string;
  type: 'Datasheet' | 'Application Note' | 'Reference Schematic' | 'Manufacturer Page';
  url: string;
  verifiedSource: string;
}

export interface EditablePropertySchema {
  key: string;
  label: string;
  unit: string;
  type: 'number' | 'boolean' | 'select';
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string | number }[];
}

export interface ComponentDefinition {
  typeId: string;
  name: string;
  shortName: string;
  category: ComponentCategory;
  subcategory: string;
  manufacturer: string;
  partNumber: string;
  packageType: string;
  dimensionsMm: string;
  confidence: IdentificationConfidence;
  simulationSupport: SimulationSupportLevel;
  simulationNotes: string;
  summary: string;
  mainFunction: string;
  keySpecs: ElectricalSpecItem[];
  physicalIdentification: {
    visualCues: string;
    markings: string;
    polarityIndicator: string;
    pinNumberingRule: string;
  };
  internalOperation: string;
  internalDiagramType:
    | 'battery'
    | 'resistor'
    | 'capacitor'
    | 'inductor'
    | 'diode'
    | 'led'
    | 'bjt'
    | 'mosfet'
    | 'regulator'
    | 'flash-ic'
    | 'switch'
    | 'relay'
    | 'motor'
    | 'fuse'
    | 'generic-ic';
  testingProcedure: string[];
  commonFailures: string[];
  documentation: DocumentationLink[];
  replacements: ReplacementOption[];
  width: number;
  height: number;
  pins: PinDefinition[];
  defaultProps: Record<string, number | string | boolean>;
  editableProps: EditablePropertySchema[];
  /** Used for color/rendering hints */
  accentColor?: string;
  designatorPrefix: string;
}

export interface PlacedComponent {
  id: string;
  typeId: string;
  designator: string;
  x: number;
  y: number;
  rotation: number; // 0, 90, 180, 270
  props: Record<string, number | string | boolean>;
  groupId?: string;
}

export interface WirePoint {
  x: number;
  y: number;
}

export interface WireConnection {
  id: string;
  fromComponentId: string;
  fromPinId: string;
  toComponentId: string;
  toPinId: string;
  color: string;
  style: 'solid' | 'jumper' | 'ribbon';
  waypoints: WirePoint[];
}

export interface CircuitDiagnosticIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code:
    | 'SHORT_CIRCUIT'
    | 'OPEN_CIRCUIT'
    | 'DISCONNECTED'
    | 'REVERSE_POLARITY'
    | 'OVERCURRENT'
    | 'OVERVOLTAGE'
    | 'OVERPOWER'
    | 'BLOWN_FUSE'
    | 'INSPECTION_ONLY'
    | 'UNDER_VOLTAGE'
    | 'NOMINAL';
  title: string;
  detail: string;
  componentIds: string[];
}

export interface ComponentSimMetrics {
  componentId: string;
  designator: string;
  typeId: string;
  voltageDrop: number; // Volts
  current: number; // Amps
  power: number; // Watts
  pinVoltages: Record<string, number>;
  status: 'nominal' | 'warning' | 'fault' | 'inactive' | 'inspection-only';
  statusLabel: string;
  /** Operational telemetry for realistic animations */
  ledBrightness?: number; // 0 to 1
  ledBurnedOut?: boolean;
  motorRpm?: number;
  motorDirection?: 'cw' | 'ccw' | 'stopped';
  relayEnergized?: boolean;
  fuseBlown?: boolean;
  overheated?: boolean;
  reverseBiased?: boolean;
}

export interface WaveformSample {
  timeMs: number;
  voltage: number;
}

export interface OscilloscopeChannelData {
  label: string;
  nodeId: string;
  samples: WaveformSample[];
  vMin: number;
  vMax: number;
  vAvg: number;
  frequencyHz: number;
  waveformType: 'DC' | 'RC_STEP' | 'PWM_ASTABLE' | 'FLOATING';
}

export interface SimulationResult {
  timestamp: string;
  ranSuccessfully: boolean;
  hasPowerSource: boolean;
  totalSourceCurrent: number; // Amps
  totalPowerDissipated: number; // Watts
  nodeVoltages: Record<string, number>; // pinKey ("compId:pinId") -> Voltage wrt reference GND
  componentMetrics: Record<string, ComponentSimMetrics>;
  issues: CircuitDiagnosticIssue[];
  summaryText: string;
  challengeOutcome?: {
    challengeId: string;
    challengeTitle: string;
    verdict: 'PASS' | 'FAIL' | 'PARTIAL';
    criteriaResults: { label: string; met: boolean; note: string }[];
  };
  waveforms: OscilloscopeChannelData[];
}

export interface TestHistoryEntry {
  id: string;
  timestamp: string;
  componentCount: number;
  wireCount: number;
  summary: string;
  issueCount: number;
  totalCurrentMa: number;
  verdict?: 'PASS' | 'FAIL' | 'PARTIAL';
}

export type DmmMode = 'DC_V' | 'RES_OHM' | 'CONTINUITY' | 'DC_MA' | 'DIODE';

export interface DmmProbeState {
  open: boolean;
  mode: DmmMode;
  redTarget: { componentId: string; pinId: string } | null;
  blackTarget: { componentId: string; pinId: string } | null;
  placingProbe: 'red' | 'black' | null;
  measuredValue: string | null;
  measuredUnit: string;
  continuityBeep: boolean;
  measurementRequested: boolean;
}

export interface BoardHotspot {
  id: string;
  designator: string;
  name: string;
  category: ComponentCategory | string;
  partNumber: string;
  manufacturer: string;
  packageType: string;
  confidence: IdentificationConfidence;
  functionSummary: string;
  specs: ElectricalSpecItem[];
  catalogTypeId?: string;
  side: 'front' | 'rear';
  /** Coordinates in board SVG space (0..1000 x 0..640) */
  x: number;
  y: number;
  w: number;
  h: number;
  shape: 'ic' | 'qfn' | 'bga' | 'soic8' | 'smd-r' | 'smd-c' | 'mosfet' | 'inductor' | 'cap-elec' | 'connector' | 'slot' | 'fuse' | 'crystal';
  pinsCount?: number;
  schematicPos?: { x: number; y: number };
  connectedNets: string[];
  pinoutNotes?: string;
}

export interface BoardTraceNet {
  id: string;
  signalName: string;
  type: 'power' | 'bus' | 'clock' | 'ground';
  expectedVoltage: string;
  purpose: string;
  testPoints: string[];
  connectedDesignators: string[];
  side: 'front' | 'rear';
  color: string;
  /** SVG polyline paths in 0..1000 x 0..640 coordinate space */
  paths: string[];
}

export interface MotherboardDefinition {
  id: string;
  name: string;
  deviceCategory:
    | 'Desktop Computers'
    | 'Laptops'
    | 'Smartphones'
    | 'Game Consoles'
    | 'Graphics Cards'
    | 'Audio Equipment'
    | 'Battery Management Systems'
    | 'E-Bike Controllers';
  modelReference: string;
  boardColor: string;
  boardAccent: string;
  description: string;
  architectureNotes: string;
  hasRearView: boolean;
  hotspots: BoardHotspot[];
  traces: BoardTraceNet[];
}

export interface UploadedBoardAnnotation {
  id: string;
  name: string;
  designator: string;
  category: string;
  packageType: string;
  markingsRead: string;
  suggestedPartNumber: string;
  manufacturer: string;
  confidence: IdentificationConfidence;
  functionSummary: string;
  missingInfo: string;
  x: number; // 0-100%
  y: number; // 0-100%
  width: number; // 0-100%
  height: number; // 0-100%
  userEdited?: boolean;
}

export interface UploadedBoardPhoto {
  id: string;
  label: string;
  viewType: 'Front' | 'Rear' | 'Close-Up';
  dataUrl: string;
  mimeType: string;
  boardSummary?: string;
  limitations?: string;
  annotations: UploadedBoardAnnotation[];
}

export interface RepairComponentSlot {
  id: string;
  designator: string;
  name: string;
  packageType: string;
  partNumber: string;
  manufacturer: string;
  catalogTypeId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: BoardHotspot['shape'];
  isFaultyInitially: boolean;
  faultType?: 'shorted-to-gnd' | 'open-circuit' | 'corrupted-firmware' | 'shorted-ds' | 'high-esr';
  /** Measured values BEFORE repair */
  faultMeasurements: {
    voltageV: number;
    resistanceToGndOhm: number | 'OL';
    acrossOhms: number | 'OL';
    diodeDropV: number | 'OL';
    continuityBeep: boolean;
    thermalNote: string;
  };
  /** Measured values AFTER valid replacement */
  healthyMeasurements: {
    voltageV: number;
    resistanceToGndOhm: number | 'OL';
    acrossOhms: number | 'OL';
    diodeDropV: number | 'OL';
    continuityBeep: boolean;
    thermalNote: string;
  };
  requiredReplacementPartId: string;
}

export interface RepairReplacementPart {
  id: string;
  name: string;
  partNumber: string;
  manufacturer: string;
  packageType: string;
  specs: string;
}

export interface RepairScenario {
  id: string;
  title: string;
  deviceType: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  symptom: string;
  customerReport: string;
  modelDisclaimer: string;
  boardColor: string;
  slots: RepairComponentSlot[];
  traces: BoardTraceNet[];
  partsBin: RepairReplacementPart[];
  powerOnChecklist: {
    healthySummary: string;
    faultySummary: string;
    railReadingsHealthy: { rail: string; expected: string; actual: string }[];
    railReadingsFaulty: { rail: string; expected: string; actual: string }[];
  };
}

export interface LearningChallenge {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  objective: string;
  hints: string[];
  starterComponents?: PlacedComponent[];
  starterWires?: WireConnection[];
  evaluate: (
    components: PlacedComponent[],
    wires: WireConnection[],
    result: SimulationResult
  ) => {
    verdict: 'PASS' | 'FAIL' | 'PARTIAL';
    criteriaResults: { label: string; met: boolean; note: string }[];
  };
}

export interface ElectronicsProject {
  id: string;
  name: string;
  category: string;
  description: string;
  updatedAt: string;
  components: PlacedComponent[];
  wires: WireConnection[];
  testHistory: TestHistoryEntry[];
  uploadedPhotos: UploadedBoardPhoto[];
  notes: string;
}

export interface AppSettings {
  gridVisible: boolean;
  snapToGrid: boolean;
  gridSize: number;
  defaultViewMode: 'realistic' | 'schematic';
  preferredSupplierRegion: 'CA' | 'US' | 'UK';
  showHoverHintsOnTouch: boolean;
}

export interface PhotoLabeledSpot {
  id: string;
  label: string;
  partNumber?: string;
  role: string;
  knownByUser: boolean;
  x: number; // 0..100%
  y: number; // 0..100%
  replacementQuery?: string;
}

export interface PhotoInventoryItem {
  id: string;
  itemKind?: 'part' | 'pcb';
  matchedTypeId: string;
  customName: string;
  category: string;
  partNumber: string;
  manufacturer: string;
  packageType: string;
  confidence: IdentificationConfidence;
  summary: string;
  knownFeedback?: string;
  unknownExplanation?: string;
  userKnownText?: string;
  userUnknownText?: string;
  labeledSpots?: PhotoLabeledSpot[];
  replacementSearchQuery?: string;
  notes?: string;
  photoDataUrl: string;
  capturedAt: string;
  detectedProps?: Record<string, number | string | boolean>;
  limitationsNote?: string;
}

// ============================================================================
// ADD-ON MARKETPLACE & CENTRAL ENTITLEMENT TYPES
// ============================================================================

export type SupplierRegion = 'CA' | 'US' | 'UK';

export type ModuleId = 'repair_lab' | 'mechanical_lab' | 'engineering_pro';

export type PlanScope = ModuleId | 'all_access';

export type FeatureKey =
  | 'core.photo_identify'
  | 'core.photo_inventory'
  | 'core.circuit_builder'
  | 'core.projects'
  | 'repair.full_workbench'
  | 'mechanical.workbench'
  | 'pro.oscilloscope'
  | 'pro.logic_probe'
  | 'pro.board_ai_analyzer'
  | 'pro.schematic_import'
  | 'pro.bom_svg_export'
  | 'pro.advanced_challenges';

export type FeatureTier = 'free' | 'paid';

export type FeatureAccessLevel = 'full' | 'preview' | 'locked';

export type GrantSource = 'one_time' | 'subscription' | 'trial' | 'promo' | 'educational';

export type GrantStatus = 'active' | 'expired' | 'revoked';

export interface EntitlementGrant {
  id: string;
  source: GrantSource;
  scope: PlanScope;
  status: GrantStatus;
  label: string;
  grantedAt: string;
  expiresAt?: string;
  institutionOrCode?: string;
  simulated?: boolean;
}

export interface FeaturePolicyRule {
  key: FeatureKey;
  label: string;
  description: string;
  tier: FeatureTier;
  moduleId?: ModuleId;
  supportsPreview: boolean;
  previewSummary: string;
  contextualHint: string;
  immutableFree?: boolean;
}

export type FeaturePolicyOverrideMap = Partial<Record<FeatureKey, FeatureTier>>;

export interface FeatureAccessResolution {
  featureKey: FeatureKey;
  access: FeatureAccessLevel;
  effectiveTier: FeatureTier;
  requiredModuleId?: ModuleId;
  requiredModuleName?: string;
  activeGrant: EntitlementGrant | null;
  expiredGrant: EntitlementGrant | null;
  isExpiredFallback: boolean;
  supportsPreview: boolean;
  previewSummary: string;
  contextualHint: string;
}

export interface RegionalPricing {
  CA: number;
  US: number;
  UK: number;
}

export interface ModuleCatalogItem {
  id: ModuleId;
  name: string;
  shortTagline: string;
  audience: string;
  description: string;
  oneTimePrice: RegionalPricing;
  includedInAllAccess: boolean;
  previewTab: AppTab;
  previewDescription: string;
  capabilities: string[];
}

export interface AllAccessPlanConfig {
  id: 'all_access';
  name: string;
  tagline: string;
  monthlyPrice: RegionalPricing;
  annualPrice: RegionalPricing;
  includedModules: ModuleId[];
  highlights: string[];
}

export type EntitlementTesterPreset =
  | 'free'
  | 'repair_one_time'
  | 'mechanical_one_time'
  | 'pro_one_time'
  | 'all_access_active'
  | 'trial_7d'
  | 'promo_active'
  | 'educational_active'
  | 'expired_subscription';

export interface BillingCheckoutRequest {
  scope: PlanScope;
  interval: 'one_time' | 'monthly' | 'annual';
  region: SupplierRegion;
}

export interface BillingCheckoutResult {
  status: 'provider_not_configured';
  message: string;
  requestedPlan: PlanScope;
  billingInterval: 'one_time' | 'monthly' | 'annual';
}

export interface BillingProviderAdapter {
  providerName: string;
  checkoutEnabled: boolean;
  beginCheckout: (request: BillingCheckoutRequest) => BillingCheckoutResult;
}

