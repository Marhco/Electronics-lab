import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Grid,
  Copy,
  Trash2,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
  Search,
  ChevronDown,
  ChevronRight,
  Sliders,
  Gauge,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  HelpCircle,
  Camera,
  X,
  Compass,
} from 'lucide-react';
import {
  WIRE_COLORS,
  getComponentDef,
} from '../data/componentCatalog';
import {
  AppSettings,
  ComponentDefinition,
  DmmProbeState,
  LearningChallenge,
  PhotoInventoryItem,
  PlacedComponent,
  SimulationResult,
  TestHistoryEntry,
  WireConnection,
} from '../types/electronics';
import {
  canAttachWire,
  createWireConnection,
  duplicateSelection,
  generateNextDesignator,
  getPinPositionById,
  removeComponentsAndWires,
} from '../engine/connectionManager';
import { simulateCircuit } from '../engine/circuitSimulator';
import { ComponentGraphic } from './ComponentGraphic';
import { HoverCardData, HoverIdCard } from './HoverIdCard';
import { DigitalMultimeterPanel, OscilloscopeView } from './DiagnosticPanels';
import { BeginnerTutorial } from './BeginnerTutorial';
import { PhotoInventoryModal } from './PhotoInventoryModal';

interface CircuitBuilderProps {
  components: PlacedComponent[];
  wires: WireConnection[];
  setCircuit: (
    nextComps: PlacedComponent[],
    nextWires: WireConnection[],
    recordHistory?: boolean
  ) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  testHistory: TestHistoryEntry[];
  onRecordTestHistory: (entry: TestHistoryEntry) => void;
  activeChallenge: LearningChallenge | null;
  onClearChallenge: () => void;
  onInspectComponentDetail: (
    def: ComponentDefinition,
    tab?: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing'
  ) => void;
  onSelectComponentContext: (def: ComponentDefinition | null) => void;
  onConstructionModeChange: (inConstruction: boolean) => void;
  onAskAi: (prompt: string) => void;
  photoInventory: PhotoInventoryItem[];
  onAddPhotoInventoryItem: (item: PhotoInventoryItem) => void;
  onRemovePhotoInventoryItem: (id: string) => void;
  onClearPhotoInventory: () => void;
  tutorialStep: number | null;
  onSetTutorialStep: (step: number) => void;
  onStartTutorial: () => void;
  onDismissTutorial: () => void;
}

const DIAGNOSTIC_TOOLS = [
  { id: 'dmm', name: 'Digital Multimeter (DMM)', desc: 'Measure DC V, Resistance, Continuity, Current, Diode' },
  { id: 'scope', name: 'Oscilloscope', desc: 'Inspect DC rails, RC curves & NE555 PWM waveforms' },
  { id: 'continuity', name: 'Continuity Tester', desc: 'Launch DMM directly in audible Continuity mode' },
  { id: 'logic', name: 'Logic Probe', desc: 'Read pin voltage threshold (>2.5V HIGH / <0.8V LOW) after test' },
];

export const CircuitBuilder: React.FC<CircuitBuilderProps> = ({
  components,
  wires,
  setCircuit,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  settings,
  setSettings,
  testHistory,
  onRecordTestHistory,
  activeChallenge,
  onClearChallenge,
  onInspectComponentDetail,
  onSelectComponentContext,
  onConstructionModeChange,
  onAskAi,
  photoInventory,
  onAddPhotoInventoryItem,
  onRemovePhotoInventoryItem,
  onClearPhotoInventory,
  tutorialStep,
  onSetTutorialStep,
  onStartTutorial,
  onDismissTutorial,
}) => {
  // STRICT DELAYED FEEDBACK STATE: null during construction; populated ONLY when START TEST is pressed
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [hasTestedInSession, setHasTestedInSession] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<'report' | 'measurements' | 'oscilloscope' | 'history' | 'logs'>('report');
  const [bottomExpanded, setBottomExpanded] = useState(true);

  // Sidebars & View State
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>(settings.defaultViewMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    'Power Systems': true,
    'Passive Components': true,
    Semiconductors: true,
    'Mechanical and Electrical': true,
    'Computer Components': true,
    Wiring: false,
    'Diagnostic Equipment': false,
  });

  // Canvas Zoom/Pan & Selection
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 80, y: 60 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [selectedCompIds, setSelectedCompIds] = useState<Set<string>>(new Set());
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [draggingComp, setDraggingComp] = useState<{
    id: string;
    startMouseX: number;
    startMouseY: number;
    initialPositions: Record<string, { x: number; y: number }>;
  } | null>(null);

  // Wire Routing State
  const [activeWireColor, setActiveWireColor] = useState('#EF4444');
  const [activeWireStyle, setActiveWireStyle] = useState<'solid' | 'jumper' | 'ribbon'>('solid');
  const [drawingWire, setDrawingWire] = useState<{
    fromComponentId: string;
    fromPinId: string;
    waypoints: { x: number; y: number }[];
  } | null>(null);
  const [mouseWorld, setMouseWorld] = useState({ x: 0, y: 0 });
  // Neutral physical attachment notice ONLY (never electrical correctness!)
  const [neutralNotice, setNeutralNotice] = useState<string | null>(null);

  // Hover Identification Card State
  const [hoverInfo, setHoverInfo] = useState<{
    compId: string;
    data: HoverCardData;
    x: number;
    y: number;
  } | null>(null);
  const hoverCloseTimer = useRef<number | null>(null);

  // Multimeter & Logic Probe State
  const [dmm, setDmm] = useState<DmmProbeState>({
    open: false,
    mode: 'DC_V',
    redTarget: null,
    blackTarget: null,
    placingProbe: null,
    measuredValue: null,
    measuredUnit: '',
    continuityBeep: false,
    measurementRequested: false,
  });
  const [logicProbeActive, setLogicProbeActive] = useState(false);

  // Learning Challenge Hint Disclosure (ONLY when user clicks!)
  const [revealedHintCount, setRevealedHintCount] = useState(0);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Sync construction mode flag upward so AI Assistant respects Fundamental Rule #3
  useEffect(() => {
    onConstructionModeChange(simResult === null);
  }, [simResult, onConstructionModeChange]);

  // Reset hints when challenge changes
  useEffect(() => {
    setRevealedHintCount(0);
    setSimResult(null);
  }, [activeChallenge?.id]);

  // Helper: Mutating circuit ALWAYS clears simResult immediately (Delayed Feedback Rule #3)
  const mutateCircuit = useCallback(
    (nextComps: PlacedComponent[], nextWires: WireConnection[], recordHistory = true) => {
      setSimResult(null);
      setCircuit(nextComps, nextWires, recordHistory);
    },
    [setCircuit]
  );

  const showNeutralFeedback = useCallback((msg: string) => {
    setNeutralNotice(msg);
    window.setTimeout(() => {
      setNeutralNotice((cur) => (cur === msg ? null : cur));
    }, 2200);
  }, []);

  const snapCoord = useCallback(
    (val: number) => {
      if (!settings.snapToGrid) return Math.round(val);
      const step = settings.gridSize || 20;
      return Math.round(val / step) * step;
    },
    [settings.snapToGrid, settings.gridSize]
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  // Primary selected component for Inspector
  const primarySelectedComp = useMemo(() => {
    if (selectedCompIds.size === 0) return null;
    const firstId = Array.from(selectedCompIds)[0];
    return components.find((c) => c.id === firstId) ?? null;
  }, [selectedCompIds, components]);

  const primarySelectedDef = useMemo(
    () => (primarySelectedComp ? getComponentDef(primarySelectedComp.typeId) ?? null : null),
    [primarySelectedComp]
  );

  useEffect(() => {
    onSelectComponentContext(primarySelectedDef);
  }, [primarySelectedDef, onSelectComponentContext]);

  // Place component onto canvas (optionally with detected props from user photo)
  const placeComponentAt = useCallback(
    (
      typeId: string,
      worldX: number,
      worldY: number,
      propOverrides?: Record<string, number | string | boolean>,
      customLabel?: string
    ) => {
      const def = getComponentDef(typeId);
      if (!def) return;
      const designator = generateNextDesignator(typeId, components);
      const newComp: PlacedComponent = {
        id: `comp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        typeId,
        designator,
        x: snapCoord(worldX),
        y: snapCoord(worldY),
        rotation: 0,
        props: { ...def.defaultProps, ...(propOverrides ?? {}) },
      };
      mutateCircuit([...components, newComp], wires);
      setSelectedCompIds(new Set([newComp.id]));
      setSelectedWireId(null);
      showNeutralFeedback(`Placed ${designator} (${customLabel ?? def.shortName})`);
    },
    [components, wires, snapCoord, mutateCircuit, showNeutralFeedback]
  );

  // Actions: Rotate, Duplicate, Delete, Group
  const handleRotateSelected = useCallback(() => {
    if (selectedCompIds.size === 0) return;
    const next = components.map((c) =>
      selectedCompIds.has(c.id) ? { ...c, rotation: (c.rotation + 90) % 360 } : c
    );
    mutateCircuit(next, wires);
  }, [selectedCompIds, components, wires, mutateCircuit]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedCompIds.size === 0) return;
    const { newComponents, newWires } = duplicateSelection(components, wires, selectedCompIds, 40);
    mutateCircuit([...components, ...newComponents], [...wires, ...newWires]);
    setSelectedCompIds(new Set(newComponents.map((c) => c.id)));
  }, [selectedCompIds, components, wires, mutateCircuit]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedWireId) {
      mutateCircuit(
        components,
        wires.filter((w) => w.id !== selectedWireId)
      );
      setSelectedWireId(null);
      return;
    }
    if (selectedCompIds.size === 0) return;
    const { components: nc, wires: nw } = removeComponentsAndWires(
      components,
      wires,
      selectedCompIds
    );
    mutateCircuit(nc, nw);
    setSelectedCompIds(new Set());
  }, [selectedWireId, selectedCompIds, components, wires, mutateCircuit]);

  const handleGroupSelected = useCallback(() => {
    if (selectedCompIds.size < 2) return;
    const groupId = `grp_${Date.now().toString(36)}`;
    const next = components.map((c) =>
      selectedCompIds.has(c.id) ? { ...c, groupId } : c
    );
    mutateCircuit(next, wires);
    showNeutralFeedback(`Grouped ${selectedCompIds.size} components`);
  }, [selectedCompIds, components, wires, mutateCircuit, showNeutralFeedback]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        setDrawingWire(null);
        setDmm((p) => ({ ...p, placingProbe: null }));
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRotateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        setSimResult(null);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRotateSelected, handleDeleteSelected, handleDuplicateSelected, onUndo, onRedo]);

  // START TEST — ONLY place where electrical simulation & correctness analysis execute!
  const handleStartTest = () => {
    const result = simulateCircuit(components, wires, activeChallenge);
    setSimResult(result);
    setHasTestedInSession(true);
    setBottomExpanded(true);
    setBottomTab('report');
    onRecordTestHistory({
      id: `test_${Date.now()}`,
      timestamp: result.timestamp,
      componentCount: components.length,
      wireCount: wires.length,
      summary: result.summaryText,
      issueCount: result.issues.filter((i) => i.severity === 'error' || i.severity === 'warning').length,
      totalCurrentMa: Number((result.totalSourceCurrent * 1000).toFixed(2)),
      verdict: result.challengeOutcome?.verdict,
    });
  };

  const handleStopTest = () => {
    setSimResult(null);
  };

  const handleResetTest = () => {
    setSimResult(null);
    // Restore any pre-blown fuses or reset transient DMM reading
    setDmm((p) => ({ ...p, measuredValue: null, measuredUnit: '', continuityBeep: false }));
  };

  // Pin Click: either place DMM probe, or start/complete manual wire connection
  const handlePinClick = (
    e: React.MouseEvent,
    componentId: string,
    pinId: string,
    designator: string,
    pinLabel: string
  ) => {
    e.stopPropagation();

    // 1. DMM Probe Placement
    if (dmm.placingProbe) {
      const target = { componentId, pinId };
      setDmm((prev) => ({
        ...prev,
        redTarget: prev.placingProbe === 'red' ? target : prev.redTarget,
        blackTarget: prev.placingProbe === 'black' ? target : prev.blackTarget,
        placingProbe: null,
      }));
      showNeutralFeedback(
        `${dmm.placingProbe === 'red' ? 'Red (+)' : 'Black (−)'} probe attached to ${designator}:${pinLabel}`
      );
      return;
    }

    // 2. Wire Connection Routing (NO electrical correctness checks!)
    if (!drawingWire) {
      setDrawingWire({ fromComponentId: componentId, fromPinId: pinId, waypoints: [] });
      setSelectedWireId(null);
      showNeutralFeedback(`Wire started at ${designator}:${pinLabel} — click canvas to bend or another pin to connect`);
    } else {
      const check = canAttachWire(
        drawingWire.fromComponentId,
        drawingWire.fromPinId,
        componentId,
        pinId
      );
      if (!check.allowed) {
        setDrawingWire(null);
        return;
      }
      const newWire = createWireConnection(
        drawingWire.fromComponentId,
        drawingWire.fromPinId,
        componentId,
        pinId,
        activeWireColor,
        activeWireStyle,
        drawingWire.waypoints
      );
      mutateCircuit(components, [...wires, newWire]);
      setDrawingWire(null);
      showNeutralFeedback(`Wire attached to ${designator}:${pinLabel}`);
    }
  };

  // Canvas Mouse Handlers
  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    // If drawing a wire, clicking empty space adds a routing bend waypoint!
    if (drawingWire && e.button === 0) {
      const pt = clientToWorld(e.clientX, e.clientY);
      setDrawingWire((prev) =>
        prev
          ? { ...prev, waypoints: [...prev.waypoints, { x: snapCoord(pt.x), y: snapCoord(pt.y) }] }
          : null
      );
      return;
    }

    if (e.button === 1 || e.button === 0) {
      setSelectedCompIds(new Set());
      setSelectedWireId(null);
      setIsPanning(true);
      panOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const world = clientToWorld(e.clientX, e.clientY);
    setMouseWorld(world);

    if (isPanning && panOriginRef.current) {
      setPan({
        x: panOriginRef.current.panX + (e.clientX - panOriginRef.current.x),
        y: panOriginRef.current.panY + (e.clientY - panOriginRef.current.y),
      });
      return;
    }

    if (draggingComp) {
      const dx = (e.clientX - draggingComp.startMouseX) / zoom;
      const dy = (e.clientY - draggingComp.startMouseY) / zoom;
      const updated = components.map((c) => {
        const init = draggingComp.initialPositions[c.id];
        if (!init) return c;
        return { ...c, x: snapCoord(init.x + dx), y: snapCoord(init.y + dy) };
      });
      // Live drag without spamming undo stack; history committed on mouseUp
      setSimResult(null);
      setCircuit(updated, wires, false);
    }
  };

  const handleSvgMouseUp = () => {
    if (draggingComp) {
      // Commit final drag positions into undo stack
      setCircuit(components, wires, true);
      setDraggingComp(null);
    }
    setIsPanning(false);
    panOriginRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.min(2.5, Math.max(0.35, Number((z * factor).toFixed(3)))));
  };

  const handleDropOnCanvas = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const photoItemId = e.dataTransfer.getData('application/x-electronics-photo-item');
    if (photoItemId) {
      const photoItem = photoInventory.find((p) => p.id === photoItemId);
      if (!photoItem) return;
      const pt = clientToWorld(e.clientX, e.clientY);
      placeComponentAt(
        photoItem.matchedTypeId,
        pt.x,
        pt.y,
        photoItem.detectedProps,
        photoItem.customName
      );
      return;
    }
    const typeId = e.dataTransfer.getData('application/x-electronics-comp');
    if (!typeId) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    placeComponentAt(typeId, pt.x, pt.y);
  };

  // Hover Identification Handlers (keeps card open when pointer enters card!)
  const openHoverCard = (comp: PlacedComponent, def: ComponentDefinition, clientX: number, clientY: number) => {
    if (hoverCloseTimer.current) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
    const simTier =
      def.simulationSupport === 'full'
        ? 'Full MNA Simulation'
        : def.simulationSupport === 'simplified'
        ? 'Simplified Behavioural Model'
        : 'Educational Inspection Only';

    // Reflect live edited properties in hover card specs
    const liveSpecs = [...def.keySpecs];
    if (comp.typeId === 'resistor' || comp.typeId === 'smd_resistor') {
      liveSpecs[0] = { label: 'Resistance', value: String(comp.props.resistance ?? 330), unit: 'Ω' };
    } else if (comp.typeId === 'battery_9v' || comp.typeId === 'bench_psu') {
      liveSpecs[0] = { label: 'Set Voltage', value: String(comp.props.voltage ?? 9), unit: 'V DC' };
    }

    setHoverInfo({
      compId: comp.id,
      x: clientX,
      y: clientY,
      data: {
        title: def.name,
        category: def.category,
        partNumber: def.partNumber,
        manufacturer: def.manufacturer,
        explanation: def.summary,
        mainFunction: def.mainFunction,
        specs: liveSpecs,
        packageType: def.packageType,
        confidence: def.confidence,
        simulationLabel: simTier,
        catalogTypeId: def.typeId,
        designator: comp.designator,
      },
    });
  };

  const scheduleHoverClose = () => {
    if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = window.setTimeout(() => {
      setHoverInfo(null);
    }, 220);
  };

  const cancelHoverClose = () => {
    if (hoverCloseTimer.current) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  // Filtered Photo-Only User Inventory
  const filteredPhotoInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return photoInventory;
    return photoInventory.filter(
      (item) =>
        item.customName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.partNumber.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
    );
  }, [searchQuery, photoInventory]);

  const updateComponentProp = (compId: string, key: string, value: number | string | boolean) => {
    const next = components.map((c) =>
      c.id === compId ? { ...c, props: { ...c.props, [key]: value } } : c
    );
    mutateCircuit(next, wires);
  };

  return (
    <div
      className={`flex flex-col flex-1 min-h-0 bg-[#0B0C0E] ${
        fullscreen ? 'fixed inset-0 z-40' : ''
      }`}
    >
      {/* Active Learning Challenge Strip (Neutral — no answers/hints unless requested!) */}
      {activeChallenge && (
        <div className="px-4 py-2 bg-[#161A22] border-b border-[#FACC15]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono font-semibold text-[#FACC15] shrink-0">
              Challenge · {activeChallenge.level}
            </span>
            <span className="font-medium text-white truncate">{activeChallenge.title}</span>
            <span className="text-[#94A3B8] hidden md:inline truncate">
              — {activeChallenge.objective}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {revealedHintCount < activeChallenge.hints.length && (
              <button
                onClick={() => setRevealedHintCount((c) => c + 1)}
                className="flex items-center gap-1 px-2.5 py-1 border border-[#384152] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
              >
                <HelpCircle className="w-3 h-3" />
                Request Hint ({revealedHintCount}/{activeChallenge.hints.length})
              </button>
            )}
            <button
              onClick={onClearChallenge}
              className="px-2.5 py-1 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Exit Challenge
            </button>
          </div>
          {revealedHintCount > 0 && (
            <div className="w-full pt-1.5 border-t border-[#262B35] space-y-1 text-[#CBD5E1]">
              {activeChallenge.hints.slice(0, revealedHintCount).map((h, i) => (
                <div key={i} className="text-[11px]">
                  <span className="font-mono text-[#FACC15] mr-1.5">Hint {i + 1}:</span>
                  {h}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main 3-Column CAD Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* LEFT SIDEBAR: Photo-Only Component Inventory */}
        {leftOpen && (
          <aside className="w-64 xl:w-72 shrink-0 bg-[#121419] border-r border-[#262B35] flex flex-col min-h-0">
            <div className="p-3 border-b border-[#262B35] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-white truncate">
                    My Photo Inventory
                  </span>
                  <span className="font-mono text-[10px] text-[#64748B]">
                    ({photoInventory.length})
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setPickerOpen(true)}
                    className="flex items-center gap-1 px-2 py-1 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    title="Take or upload a photo of a real electronic part"
                  >
                    <Camera className="w-3 h-3" />
                    Take Photo
                  </button>
                  <button
                    onClick={() => setLeftOpen(false)}
                    className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                    title="Collapse inventory"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {photoInventory.length > 0 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter your photographed parts…"
                    className="w-full pl-8 pr-3 py-1.5 bg-[#0C0E12] border border-[#2A303C] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                  />
                </div>
              )}
            </div>

            {photoInventory.length === 0 ? (
              <div className="flex-1 flex flex-col justify-center p-5 text-center space-y-4">
                <div className="w-10 h-10 mx-auto bg-[#171B24] border border-[#262B35] flex items-center justify-center text-[#FACC15]">
                  <Camera className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-white">No Photographed Parts Yet</div>
                  <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                    Your inventory only stores real electronic components you take pictures of.
                    Snap a photo of a battery, resistor, LED, or chip to get started.
                  </p>
                </div>
                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => setPickerOpen(true)}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Take Photo of a Part
                  </button>
                  {tutorialStep === null && (
                    <button
                      onClick={onStartTutorial}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 border border-[#323948] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15] text-xs cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Start Beginner Tutorial
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-[#1E222B]">
                {/* User's Photographed Components */}
                <div className="p-2 space-y-1.5">
                  {filteredPhotoInventory.length === 0 ? (
                    <div className="py-6 text-center text-[11px] text-[#64748B]">
                      No photographed parts match &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    filteredPhotoInventory.map((item) => {
                      const def = getComponentDef(item.matchedTypeId);
                      return (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData('application/x-electronics-photo-item', item.id)
                          }
                          onClick={() =>
                            placeComponentAt(
                              item.matchedTypeId,
                              (340 + (components.length % 5) * 40 - pan.x) / zoom,
                              (200 + (components.length % 4) * 35 - pan.y) / zoom,
                              item.detectedProps,
                              item.customName
                            )
                          }
                          className="flex items-center gap-2.5 p-2 bg-[#15181F] hover:bg-[#1D222D] border border-[#222731] hover:border-[#FACC15]/50 transition-colors cursor-grab active:cursor-grabbing"
                        >
                          <div className="w-11 h-11 shrink-0 bg-black border border-[#232833] overflow-hidden flex items-center justify-center">
                            <img
                              src={item.photoDataUrl}
                              alt={item.customName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-[#E2E8F0] truncate">
                              {item.customName}
                            </div>
                            <div className="text-[10px] text-[#94A3B8] truncate">
                              {def?.shortName ?? item.matchedTypeId} · {item.confidence}
                            </div>
                            <div className="text-[10px] text-[#64748B] truncate">
                              Captured {item.capturedAt}
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemovePhotoInventoryItem(item.id);
                            }}
                            className="p-1 text-[#64748B] hover:text-rose-400 cursor-pointer shrink-0"
                            title="Remove from inventory"
                            aria-label={`Remove ${item.customName} from inventory`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Wire Colors */}
                <div>
                  <button
                    onClick={() => setExpandedCats((p) => ({ ...p, Wiring: !p.Wiring }))}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#181C24] cursor-pointer"
                  >
                    <span>Wire Colours</span>
                    {expandedCats.Wiring ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                  </button>
                  {expandedCats.Wiring && (
                    <div className="px-3 pb-3 pt-1 space-y-1.5">
                      <div className="text-[11px] text-[#64748B]">
                        Pick a wire colour, then click two pins to connect:
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {WIRE_COLORS.map((wc) => {
                          const active =
                            activeWireColor === wc.hex && activeWireStyle === wc.style;
                          return (
                            <button
                              key={wc.id}
                              onClick={() => {
                                setActiveWireColor(wc.hex);
                                setActiveWireStyle(wc.style);
                              }}
                              className={`flex items-center gap-2 px-2 py-1.5 text-[11px] border text-left cursor-pointer ${
                                active
                                  ? 'border-[#FACC15] bg-[#1C2029] text-white'
                                  : 'border-[#232833] bg-[#0F1116] text-[#94A3B8] hover:text-white'
                              }`}
                            >
                              <span
                                className="w-3 h-3 shrink-0 border border-white/20"
                                style={{ backgroundColor: wc.hex }}
                              />
                              <span className="truncate">{wc.label.split(' ')[0]}</span>
                            </button>
                          );
                        })}
                      </div>
                      <label className="flex items-center justify-between text-[11px] text-[#94A3B8] pt-1">
                        <span>Custom wire colour</span>
                        <input
                          type="color"
                          value={activeWireColor}
                          onChange={(e) => {
                            setActiveWireColor(e.target.value);
                            setActiveWireStyle('solid');
                          }}
                          className="w-6 h-5 bg-transparent border border-[#384152] cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Diagnostic Tools */}
                <div>
                  <button
                    onClick={() =>
                      setExpandedCats((p) => ({
                        ...p,
                        'Diagnostic Equipment': !p['Diagnostic Equipment'],
                      }))
                    }
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#181C24] cursor-pointer"
                  >
                    <span>Diagnostic Tools</span>
                    {expandedCats['Diagnostic Equipment'] ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                  </button>
                  {expandedCats['Diagnostic Equipment'] && (
                    <div className="px-2 pb-2 space-y-1">
                      {DIAGNOSTIC_TOOLS.map((tool) => (
                        <button
                          key={tool.id}
                          onClick={() => {
                            if (tool.id === 'dmm') {
                              setDmm((p) => ({ ...p, open: true, mode: 'DC_V' }));
                            } else if (tool.id === 'continuity') {
                              setDmm((p) => ({ ...p, open: true, mode: 'CONTINUITY' }));
                            } else if (tool.id === 'scope') {
                              setBottomExpanded(true);
                              setBottomTab('oscilloscope');
                            } else if (tool.id === 'logic') {
                              setLogicProbeActive((v) => !v);
                            }
                          }}
                          className="w-full text-left px-2.5 py-2 bg-[#161920] hover:bg-[#1E232E] border border-[#232833] hover:border-[#FACC15]/50 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-medium text-[#E2E8F0]">{tool.name}</div>
                          <div className="text-[10px] text-[#64748B] mt-0.5">{tool.desc}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="p-3 bg-[#0F1116] flex items-center justify-between gap-2 text-[11px]">
                  <button
                    onClick={() => setPickerOpen(true)}
                    className="text-[#FACC15] hover:underline cursor-pointer"
                  >
                    + Take another photo
                  </button>
                  <button
                    onClick={onClearPhotoInventory}
                    className="text-[#64748B] hover:text-rose-400 cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* CENTRE WORKSPACE */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {/* Workspace CAD Toolbar */}
          <div className="h-10 px-3 bg-[#14171D] border-b border-[#262B35] flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1.5 shrink-0">
              {!leftOpen && (
                <button
                  onClick={() => setLeftOpen(true)}
                  className="p-1.5 text-[#94A3B8] hover:text-white hover:bg-[#1E222B] cursor-pointer"
                  title="Open inventory"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={() => {
                  onUndo();
                  setSimResult(null);
                }}
                disabled={!canUndo}
                className="p-1.5 text-[#CBD5E1] disabled:text-[#475569] hover:bg-[#1E222B] cursor-pointer"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  onRedo();
                  setSimResult(null);
                }}
                disabled={!canRedo}
                className="p-1.5 text-[#CBD5E1] disabled:text-[#475569] hover:bg-[#1E222B] cursor-pointer"
                title="Redo (Ctrl+Shift+Z)"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-[#262B35] mx-1" />

              <button
                onClick={handleRotateSelected}
                disabled={selectedCompIds.size === 0}
                className="p-1.5 text-[#CBD5E1] disabled:text-[#475569] hover:bg-[#1E222B] cursor-pointer"
                title="Rotate 90° (R)"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleDuplicateSelected}
                disabled={selectedCompIds.size === 0}
                className="p-1.5 text-[#CBD5E1] disabled:text-[#475569] hover:bg-[#1E222B] cursor-pointer"
                title="Duplicate (Ctrl+D)"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleGroupSelected}
                disabled={selectedCompIds.size < 2}
                className="p-1.5 text-[#CBD5E1] disabled:text-[#475569] hover:bg-[#1E222B] cursor-pointer"
                title="Group selected components"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleDeleteSelected}
                disabled={selectedCompIds.size === 0 && !selectedWireId}
                className="p-1.5 text-[#CBD5E1] disabled:text-[#475569] hover:text-rose-400 hover:bg-[#1E222B] cursor-pointer"
                title="Delete selected (Del)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-4 bg-[#262B35] mx-1" />

              {/* View Mode Switch */}
              <div className="flex items-center border border-[#2B3240] bg-[#0F1116]">
                <button
                  onClick={() => setViewMode('realistic')}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    viewMode === 'realistic'
                      ? 'bg-[#232836] text-[#FACC15]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Realistic
                </button>
                <button
                  onClick={() => setViewMode('schematic')}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    viewMode === 'schematic'
                      ? 'bg-[#232836] text-[#FACC15]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Schematic
                </button>
              </div>

              <button
                onClick={() =>
                  setSettings((s) => ({ ...s, gridVisible: !s.gridVisible }))
                }
                className={`p-1.5 cursor-pointer ${
                  settings.gridVisible ? 'text-[#FACC15]' : 'text-[#64748B]'
                }`}
                title="Toggle grid"
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Active Wire Colour Quick Swatch & Diagnostic Launchers */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden lg:flex items-center gap-1 pr-2 border-r border-[#262B35]">
                <span className="text-[11px] text-[#64748B] mr-1">Wire:</span>
                {WIRE_COLORS.slice(0, 6).map((wc) => (
                  <button
                    key={wc.id}
                    onClick={() => {
                      setActiveWireColor(wc.hex);
                      setActiveWireStyle('solid');
                    }}
                    title={wc.label}
                    className={`w-4 h-4 border cursor-pointer ${
                      activeWireColor === wc.hex
                        ? 'border-[#FACC15] scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: wc.hex }}
                  />
                ))}
              </div>

              <button
                onClick={onStartTutorial}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] border cursor-pointer whitespace-nowrap ${
                  tutorialStep !== null
                    ? 'border-[#FACC15] text-[#FACC15] bg-[#1C2029]'
                    : 'border-[#2B3240] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Tutorial
              </button>

              <button
                onClick={() => setDmm((p) => ({ ...p, open: !p.open }))}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] border cursor-pointer whitespace-nowrap ${
                  dmm.open
                    ? 'border-[#FACC15] text-[#FACC15] bg-[#1C2029]'
                    : 'border-[#2B3240] text-[#CBD5E1] hover:border-[#4B5568]'
                }`}
              >
                <Gauge className="w-3.5 h-3.5" />
                Multimeter
              </button>

              <button
                onClick={() => setLogicProbeActive((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] border cursor-pointer whitespace-nowrap ${
                  logicProbeActive
                    ? 'border-[#38BDF8] text-[#38BDF8] bg-[#1C2029]'
                    : 'border-[#2B3240] text-[#CBD5E1] hover:border-[#4B5568]'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                Logic Probe
              </button>

              <div className="flex items-center gap-0.5 text-[11px] font-mono text-[#94A3B8]">
                <button
                  onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                  className="p-1 hover:text-white cursor-pointer"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
                  className="p-1 hover:text-white cursor-pointer"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => setFullscreen((f) => !f)}
                className="p-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
                title="Toggle fullscreen workspace"
              >
                {fullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>

              {!rightOpen && (
                <button
                  onClick={() => setRightOpen(true)}
                  className="p-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
                  title="Open inspector"
                >
                  <PanelRightOpen className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive SVG Workbench Canvas */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropOnCanvas}
            className="flex-1 relative bg-[#0D0F13] overflow-hidden select-none"
          >
            {/* Mode Indicator HUD (strictly neutral during construction!) */}
            <div className="absolute top-3 left-3 z-20 pointer-events-none flex items-center gap-3 text-[11px] font-mono">
              <span className="px-2.5 py-1 bg-[#14171D]/90 border border-[#262B35] text-[#CBD5E1]">
                {simResult ? 'TEST ACTIVE' : 'CONSTRUCTION MODE'}
              </span>
              {drawingWire && (
                <span className="px-2.5 py-1 bg-[#1C2029]/95 border border-[#FACC15]/60 text-[#FACC15]">
                  Routing wire · Click canvas for bend · Click pin to attach · Esc to cancel
                </span>
              )}
              {neutralNotice && !drawingWire && (
                <span className="px-2.5 py-1 bg-[#14171D]/95 border border-[#384152] text-[#E2E8F0]">
                  {neutralNotice}
                </span>
              )}
            </div>

            {/* Digital Multimeter Floating Instrument */}
            <DigitalMultimeterPanel
              dmm={dmm}
              setDmm={setDmm}
              components={components}
              wires={wires}
              simResult={simResult}
            />

            {/* Beginner Step-by-Step Interactive Tutorial */}
            {tutorialStep !== null && (
              <BeginnerTutorial
                step={tutorialStep}
                onSetStep={onSetTutorialStep}
                onDismiss={onDismissTutorial}
                inventoryCount={photoInventory.length}
                placedCount={components.length}
                wireCount={wires.length}
                hasTested={hasTestedInSession || simResult !== null}
                onOpenCameraModal={() => setPickerOpen(true)}
              />
            )}

            <svg
              ref={svgRef}
              onMouseDown={handleSvgMouseDown}
              onMouseMove={handleSvgMouseMove}
              onMouseUp={handleSvgMouseUp}
              onMouseLeave={handleSvgMouseUp}
              onWheel={handleWheel}
              className={`w-full h-full ${
                drawingWire || dmm.placingProbe
                  ? 'cursor-crosshair'
                  : isPanning
                  ? 'cursor-grabbing'
                  : 'cursor-default'
              }`}
            >
              <defs>
                <pattern
                  id="cad-grid"
                  width={settings.gridSize * zoom}
                  height={settings.gridSize * zoom}
                  patternUnits="userSpaceOnUse"
                  x={pan.x % (settings.gridSize * zoom)}
                  y={pan.y % (settings.gridSize * zoom)}
                >
                  <circle cx={1} cy={1} r={1} fill="#252B37" />
                </pattern>
              </defs>

              {settings.gridVisible && (
                <rect width="100%" height="100%" fill="url(#cad-grid)" />
              )}

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Empty Workspace Guidance (shown when tutorial is closed) */}
                {components.length === 0 && tutorialStep === null && (
                  <g transform="translate(200, 190)" className="pointer-events-none">
                    <text x={0} y={0} fill="#94A3B8" fontSize={14} fontWeight={500}>
                      {photoInventory.length === 0
                        ? 'Take a picture of an electronic part using "Take Photo" on the left to add it.'
                        : 'Click or drag any photographed part from your Inventory on the left to place it here.'}
                    </text>
                    <text x={0} y={24} fill="#64748B" fontSize={12} fontFamily="IBM Plex Mono">
                      Click any two round pins to connect a wire · Press START TEST when ready.
                    </text>
                  </g>
                )}

                {/* Existing Wire Connections */}
                {wires.map((wire) => {
                  const pStart = getPinPositionById(
                    components,
                    wire.fromComponentId,
                    wire.fromPinId
                  );
                  const pEnd = getPinPositionById(
                    components,
                    wire.toComponentId,
                    wire.toPinId
                  );
                  if (!pStart || !pEnd) return null;

                  const pts = [pStart, ...wire.waypoints, pEnd]
                    .map((p) => `${p.x},${p.y}`)
                    .join(' ');
                  const isSel = selectedWireId === wire.id;
                  const strokeCol = wire.color === '#1E222A' ? '#475569' : wire.color;

                  return (
                    <g
                      key={wire.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWireId(wire.id);
                        setSelectedCompIds(new Set());
                      }}
                      className="cursor-pointer"
                    >
                      {/* Wide invisible hit target */}
                      <polyline
                        points={pts}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                      />
                      {/* Selection outline */}
                      {isSel && (
                        <polyline
                          points={pts}
                          fill="none"
                          stroke="#FACC15"
                          strokeWidth={7}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={0.7}
                        />
                      )}
                      {wire.style === 'ribbon' ? (
                        <>
                          <polyline
                            points={pts}
                            fill="none"
                            stroke="#64748B"
                            strokeWidth={6}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <polyline
                            points={pts}
                            fill="none"
                            stroke="#EF4444"
                            strokeWidth={1.4}
                            strokeDasharray="6 3"
                          />
                        </>
                      ) : (
                        <polyline
                          points={pts}
                          fill="none"
                          stroke={strokeCol}
                          strokeWidth={wire.style === 'jumper' ? 2.5 : 3.2}
                          strokeDasharray={wire.style === 'jumper' ? '8 3' : undefined}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {/* Bend joints */}
                      {wire.waypoints.map((wp, idx) => (
                        <circle
                          key={idx}
                          cx={wp.x}
                          cy={wp.y}
                          r={3}
                          fill={isSel ? '#FACC15' : strokeCol}
                        />
                      ))}
                    </g>
                  );
                })}

                {/* Active Wire Preview while Routing */}
                {drawingWire &&
                  (() => {
                    const pStart = getPinPositionById(
                      components,
                      drawingWire.fromComponentId,
                      drawingWire.fromPinId
                    );
                    if (!pStart) return null;
                    const pts = [pStart, ...drawingWire.waypoints, mouseWorld]
                      .map((p) => `${p.x},${p.y}`)
                      .join(' ');
                    return (
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={activeWireColor === '#1E222A' ? '#94A3B8' : activeWireColor}
                        strokeWidth={2.5}
                        strokeDasharray="5 4"
                        className="pointer-events-none"
                      />
                    );
                  })()}

                {/* Placed Electronic Components */}
                {components.map((comp) => {
                  const def = getComponentDef(comp.typeId);
                  if (!def) return null;
                  const isSelected = selectedCompIds.has(comp.id);
                  const isHovered = hoverInfo?.compId === comp.id;
                  // ONLY provide simMetrics when simResult is active!
                  const metrics = simResult?.componentMetrics[comp.id] ?? null;

                  return (
                    <g
                      key={comp.id}
                      transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation})`}
                      onMouseEnter={(e) => openHoverCard(comp, def, e.clientX, e.clientY)}
                      onMouseLeave={scheduleHoverClose}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        // Toggle mechanical switch / button directly on double-click
                        if (comp.typeId === 'switch_spst' || comp.typeId === 'button_tactile') {
                          updateComponentProp(comp.id, 'closed', comp.props.closed === false);
                        } else {
                          onInspectComponentDetail(def, 'overview');
                        }
                      }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        if (drawingWire || dmm.placingProbe) return;
                        const nextSet = e.shiftKey
                          ? new Set([...selectedCompIds, comp.id])
                          : selectedCompIds.has(comp.id)
                          ? selectedCompIds
                          : new Set([comp.id]);

                        // Also select group members if grouped
                        if (comp.groupId && !e.shiftKey) {
                          components
                            .filter((c) => c.groupId === comp.groupId)
                            .forEach((c) => nextSet.add(c.id));
                        }

                        setSelectedCompIds(nextSet);
                        setSelectedWireId(null);

                        const initialPositions: Record<string, { x: number; y: number }> = {};
                        for (const c of components) {
                          if (nextSet.has(c.id)) {
                            initialPositions[c.id] = { x: c.x, y: c.y };
                          }
                        }
                        setDraggingComp({
                          id: comp.id,
                          startMouseX: e.clientX,
                          startMouseY: e.clientY,
                          initialPositions,
                        });
                      }}
                      className="cursor-move"
                    >
                      {/* Hover / Selection Physical Outline Highlight */}
                      <rect
                        x={-def.width / 2 - 5}
                        y={-def.height / 2 - 5}
                        width={def.width + 10}
                        height={def.height + 10}
                        rx={4}
                        fill={isSelected ? 'rgba(250, 204, 21, 0.06)' : 'transparent'}
                        stroke={
                          isSelected
                            ? '#FACC15'
                            : isHovered
                            ? 'rgba(250, 204, 21, 0.7)'
                            : metrics?.status === 'fault'
                            ? '#EF4444'
                            : 'transparent'
                        }
                        strokeWidth={isSelected || isHovered ? 1.8 : 1.5}
                        strokeDasharray={isHovered && !isSelected ? '4 2' : undefined}
                      />

                      {/* Realistic / Schematic Vector Component Illustration */}
                      <ComponentGraphic
                        def={def}
                        props={comp.props}
                        viewMode={viewMode}
                        simMetrics={metrics}
                        designator={comp.designator}
                      />

                      {/* Designator Label */}
                      <text
                        x={0}
                        y={-def.height / 2 - 10}
                        textAnchor="middle"
                        fill={isSelected ? '#FACC15' : '#94A3B8'}
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="IBM Plex Mono"
                        transform={`rotate(${-comp.rotation}, 0, ${-def.height / 2 - 10})`}
                      >
                        {comp.designator}
                      </text>

                      {/* Post-START-TEST live telemetry label ONLY after simulation */}
                      {metrics && (
                        <text
                          x={0}
                          y={def.height / 2 + 18}
                          textAnchor="middle"
                          fill={
                            metrics.status === 'fault'
                              ? '#F87171'
                              : metrics.status === 'warning'
                              ? '#FBBF24'
                              : metrics.status === 'nominal'
                              ? '#4ADE80'
                              : '#94A3B8'
                          }
                          fontSize={9}
                          fontFamily="IBM Plex Mono"
                          transform={`rotate(${-comp.rotation}, 0, ${def.height / 2 + 18})`}
                        >
                          {metrics.statusLabel}
                        </text>
                      )}

                      {/* Interactive Pin Terminals */}
                      {def.pins.map((pin) => {
                        const isRedProbe =
                          dmm.redTarget?.componentId === comp.id &&
                          dmm.redTarget?.pinId === pin.id;
                        const isBlkProbe =
                          dmm.blackTarget?.componentId === comp.id &&
                          dmm.blackTarget?.pinId === pin.id;
                        const pinV = simResult?.nodeVoltages[`${comp.id}:${pin.id}`];

                        return (
                          <g
                            key={pin.id}
                            onClick={(e) =>
                              handlePinClick(e, comp.id, pin.id, comp.designator, pin.label)
                            }
                            onMouseDown={(e) => e.stopPropagation()}
                            className="cursor-crosshair"
                          >
                            {/* Generous invisible hit circle for easy wiring */}
                            <circle cx={pin.dx} cy={pin.dy} r={11} fill="transparent" />
                            <circle
                              cx={pin.dx}
                              cy={pin.dy}
                              r={4.5}
                              fill={
                                isRedProbe
                                  ? '#EF4444'
                                  : isBlkProbe
                                  ? '#94A3B8'
                                  : '#1E2430'
                              }
                              stroke={
                                drawingWire?.fromComponentId === comp.id &&
                                drawingWire?.fromPinId === pin.id
                                  ? '#FACC15'
                                  : '#CBD5E1'
                              }
                              strokeWidth={1.6}
                            />
                            {/* Logic Probe readout ONLY when active & after START TEST */}
                            {logicProbeActive && simResult && pinV !== undefined && (
                              <text
                                x={pin.dx + 8}
                                y={pin.dy - 6}
                                fill={pinV >= 2.5 ? '#22C55E' : pinV <= 0.8 ? '#38BDF8' : '#FACC15'}
                                fontSize={8}
                                fontFamily="IBM Plex Mono"
                              >
                                {pinV >= 2.5 ? 'HI' : pinV <= 0.8 ? 'LO' : `${pinV.toFixed(1)}V`}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}

                {/* Visual DMM Probe Tip Indicators on Canvas */}
                {dmm.open &&
                  dmm.redTarget &&
                  (() => {
                    const pos = getPinPositionById(
                      components,
                      dmm.redTarget.componentId,
                      dmm.redTarget.pinId
                    );
                    if (!pos) return null;
                    return (
                      <g transform={`translate(${pos.x}, ${pos.y})`} className="pointer-events-none">
                        <line x1={0} y1={0} x2={16} y2={-22} stroke="#EF4444" strokeWidth={3} />
                        <circle cx={0} cy={0} r={6} fill="none" stroke="#EF4444" strokeWidth={2} />
                        <text x={18} y={-20} fill="#EF4444" fontSize={9} fontWeight={700} fontFamily="IBM Plex Mono">
                          +DMM
                        </text>
                      </g>
                    );
                  })()}
                {dmm.open &&
                  dmm.blackTarget &&
                  (() => {
                    const pos = getPinPositionById(
                      components,
                      dmm.blackTarget.componentId,
                      dmm.blackTarget.pinId
                    );
                    if (!pos) return null;
                    return (
                      <g transform={`translate(${pos.x}, ${pos.y})`} className="pointer-events-none">
                        <line x1={0} y1={0} x2={-16} y2={-22} stroke="#94A3B8" strokeWidth={3} />
                        <circle cx={0} cy={0} r={6} fill="none" stroke="#94A3B8" strokeWidth={2} />
                        <text x={-42} y={-20} fill="#CBD5E1" fontSize={9} fontWeight={700} fontFamily="IBM Plex Mono">
                          −COM
                        </text>
                      </g>
                    );
                  })()}
              </g>
            </svg>
          </div>
        </div>

        {/* RIGHT SIDEBAR: Inspector */}
        {rightOpen && (
          <aside className="w-72 xl:w-80 shrink-0 bg-[#121419] border-l border-[#262B35] flex flex-col min-h-0">
            <div className="px-3.5 py-2.5 border-b border-[#262B35] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sliders className="w-3.5 h-3.5 text-[#FACC15]" />
                Inspector
              </div>
              <button
                onClick={() => setRightOpen(false)}
                className="text-[#94A3B8] hover:text-white cursor-pointer"
                title="Collapse inspector"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
              {!primarySelectedComp || !primarySelectedDef ? (
                <div className="text-[#64748B] space-y-2 py-6">
                  <p className="text-[#94A3B8] font-medium">No component selected</p>
                  <p className="leading-relaxed">
                    Click any component on the workspace to inspect specifications, edit electrical parameters, or view datasheets &amp; replacement parts.
                  </p>
                  <p className="leading-relaxed pt-2 border-t border-[#232833]">
                    Hover any component at any time for instant identification without clicking.
                  </p>
                </div>
              ) : (
                <>
                  {/* Identity */}
                  <div className="space-y-1 pb-3 border-b border-[#262B35]">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
                      <span>{primarySelectedComp.designator}</span>
                      <span>{primarySelectedDef.packageType}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white leading-snug">
                      {primarySelectedDef.name}
                    </h3>
                    <div className="text-[11px] font-mono text-[#CBD5E1]">
                      {primarySelectedDef.manufacturer} ·{' '}
                      <span className="text-[#FACC15]">{primarySelectedDef.partNumber}</span>
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      Dimensions: {primarySelectedDef.dimensionsMm}
                    </div>
                  </div>

                  {/* Editable Simulation Properties */}
                  {primarySelectedDef.editableProps.length > 0 && (
                    <div className="space-y-2.5 pb-3 border-b border-[#262B35]">
                      <div className="text-[11px] font-semibold text-[#94A3B8]">
                        Editable Simulation Properties
                      </div>
                      {primarySelectedDef.editableProps.map((schema) => {
                        const val = primarySelectedComp.props[schema.key];
                        if (schema.type === 'boolean') {
                          return (
                            <label
                              key={schema.key}
                              className="flex items-center justify-between py-1 cursor-pointer"
                            >
                              <span className="text-[#CBD5E1]">{schema.label}</span>
                              <button
                                onClick={() =>
                                  updateComponentProp(
                                    primarySelectedComp.id,
                                    schema.key,
                                    !Boolean(val)
                                  )
                                }
                                className={`px-3 py-1 text-[11px] font-mono border cursor-pointer ${
                                  Boolean(val)
                                    ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                                    : 'bg-[#181B22] text-[#94A3B8] border-[#333B4A]'
                                }`}
                              >
                                {Boolean(val) ? 'ON / CLOSED' : 'OFF / OPEN'}
                              </button>
                            </label>
                          );
                        }
                        return (
                          <div key={schema.key} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[#CBD5E1]">{schema.label}</span>
                              <span className="font-mono text-[#FACC15]">
                                {Number(val ?? 0)} {schema.unit}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={schema.min}
                                max={schema.max}
                                step={schema.step}
                                value={Number(val ?? 0)}
                                onChange={(e) => {
                                  const num = parseFloat(e.target.value);
                                  if (Number.isFinite(num)) {
                                    updateComponentProp(primarySelectedComp.id, schema.key, num);
                                  }
                                }}
                                className="w-full px-2.5 py-1 bg-[#0B0C0E] border border-[#2C3340] font-mono text-xs text-white focus:outline-none focus:border-[#FACC15]"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Electrical Specs */}
                  <div className="space-y-1.5 pb-3 border-b border-[#262B35]">
                    <div className="text-[11px] font-semibold text-[#94A3B8]">
                      Electrical Specifications
                    </div>
                    {primarySelectedDef.keySpecs.map((sp) => (
                      <div key={sp.label} className="flex justify-between text-[11px]">
                        <span className="text-[#64748B]">{sp.label}</span>
                        <span className="font-mono text-[#E2E8F0]">
                          {sp.value} {sp.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Pin Configuration */}
                  <div className="space-y-1.5 pb-3 border-b border-[#262B35]">
                    <div className="text-[11px] font-semibold text-[#94A3B8]">
                      Pin Configuration ({primarySelectedDef.pins.length} pins)
                    </div>
                    <div className="space-y-1">
                      {primarySelectedDef.pins.map((pin) => {
                        const pinV = simResult?.nodeVoltages[`${primarySelectedComp.id}:${pin.id}`];
                        return (
                          <div
                            key={pin.id}
                            className="flex items-center justify-between text-[11px] py-0.5"
                          >
                            <span className="font-mono text-[#E2E8F0]">
                              #{pin.number} {pin.label}
                            </span>
                            <span className="font-mono text-[#94A3B8]">
                              {pinV !== undefined ? `${pinV.toFixed(2)} V` : pin.role}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Technical Docs & Purchasing Actions */}
                  <div className="space-y-1.5">
                    <button
                      onClick={() => onInspectComponentDetail(primarySelectedDef, 'overview')}
                      className="w-full py-2 px-3 bg-[#1A1E27] hover:bg-[#232836] border border-[#2E3545] text-left text-xs text-white cursor-pointer"
                    >
                      Open Full Technical Reference &amp; Pinout
                    </button>
                    <button
                      onClick={() => onInspectComponentDetail(primarySelectedDef, 'purchasing')}
                      className="w-full py-2 px-3 bg-[#1A1E27] hover:bg-[#232836] border border-[#2E3545] text-left text-xs text-[#FACC15] cursor-pointer"
                    >
                      Compatible Replacements &amp; Canadian Suppliers
                    </button>
                    <button
                      onClick={() =>
                        onAskAi(
                          `Explain how ${primarySelectedDef.name} (${primarySelectedDef.partNumber}) works and how to test it with a multimeter.`
                        )
                      }
                      className="w-full py-2 px-3 bg-[#14171D] hover:bg-[#1E222B] border border-[#262B35] text-left text-xs text-[#CBD5E1] cursor-pointer"
                    >
                      Ask AI Assistant about this part
                    </button>
                  </div>
                </>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM PANEL: START TEST Controls + Simulation Results / Measurements / Scope / History */}
      <div className="bg-[#121419] border-t border-[#262B35] shrink-0">
        {/* Control Bar */}
        <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-3 border-b border-[#232833] bg-[#15181F]">
          <div className="flex items-center gap-2">
            <button
              onClick={handleStartTest}
              className="flex items-center gap-2 px-5 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              START TEST
            </button>
            <button
              onClick={handleStopTest}
              disabled={!simResult}
              className="flex items-center gap-1.5 px-3 py-2 border border-[#323948] text-xs font-medium text-[#E2E8F0] disabled:text-[#475569] disabled:border-[#232833] hover:bg-[#1E232D] cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3 h-3" />
              STOP TEST
            </button>
            <button
              onClick={handleResetTest}
              className="flex items-center gap-1.5 px-3 py-2 border border-[#323948] text-xs font-medium text-[#CBD5E1] hover:bg-[#1E232D] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              RESET TEST
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['report', 'Test Report'],
                ['measurements', 'Measurements'],
                ['oscilloscope', 'Oscilloscope'],
                ['history', `History (${testHistory.length})`],
                ['logs', 'Error Logs'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setBottomTab(id);
                  setBottomExpanded(true);
                }}
                className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  bottomTab === id && bottomExpanded
                    ? 'text-[#FACC15] bg-[#1D212B]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => setBottomExpanded((e) => !e)}
              className="ml-2 px-2 py-1 text-[11px] font-mono text-[#64748B] hover:text-white cursor-pointer"
            >
              {bottomExpanded ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        {/* Bottom Tab Content */}
        {bottomExpanded && (
          <div className="h-48 overflow-y-auto">
            {bottomTab === 'report' && (
              <div className="p-4 text-xs">
                {!simResult ? (
                  <div className="flex items-center justify-between text-[#94A3B8] py-4">
                    <div>
                      <div className="text-white font-medium mb-1">
                        Ready to Build — Power Is Off
                      </div>
                      <p>
                        Arrange parts and connect wires any way you like. When you are ready to turn
                        on power and see what happens, click{' '}
                        <span className="text-[#FACC15] font-semibold">START TEST</span> above.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Challenge Verdict Banner */}
                    {simResult.challengeOutcome && (
                      <div
                        className={`p-3 border ${
                          simResult.challengeOutcome.verdict === 'PASS'
                            ? 'border-emerald-500/50 bg-emerald-950/20'
                            : simResult.challengeOutcome.verdict === 'PARTIAL'
                            ? 'border-amber-500/50 bg-amber-950/20'
                            : 'border-rose-500/50 bg-rose-950/20'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-semibold text-white">
                            Challenge Result: {simResult.challengeOutcome.challengeTitle}
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              simResult.challengeOutcome.verdict === 'PASS'
                                ? 'text-emerald-400'
                                : simResult.challengeOutcome.verdict === 'PARTIAL'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {simResult.challengeOutcome.verdict}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                          {simResult.challengeOutcome.criteriaResults.map((cr, idx) => (
                            <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                              {cr.met ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                              )}
                              <span>
                                <strong className="text-[#E2E8F0]">{cr.label}:</strong>{' '}
                                <span className="text-[#94A3B8]">{cr.note}</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Summary Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-[#232833]">
                      <div className="text-[#E2E8F0] font-medium">{simResult.summaryText}</div>
                      <div className="flex items-center gap-4 font-mono text-[11px] text-[#94A3B8]">
                        <span>
                          Total Current:{' '}
                          <strong className="text-[#FACC15]">
                            {(simResult.totalSourceCurrent * 1000).toFixed(2)} mA
                          </strong>
                        </span>
                        <span>
                          Power:{' '}
                          <strong className="text-white">
                            {(simResult.totalPowerDissipated * 1000).toFixed(1)} mW
                          </strong>
                        </span>
                        <span>Run @ {simResult.timestamp}</span>
                      </div>
                    </div>

                    {/* Diagnostic Findings */}
                    {simResult.issues.length === 0 ? (
                      <div className="flex items-center gap-2 text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>All simulated components are operating within safe electrical ratings.</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {simResult.issues.map((issue) => (
                          <div
                            key={issue.id}
                            className="p-2.5 border border-[#262B35] bg-[#161920] flex items-start gap-2.5"
                          >
                            {issue.severity === 'error' ? (
                              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                            ) : issue.severity === 'warning' ? (
                              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            ) : (
                              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <div className="font-medium text-white">{issue.title}</div>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5">{issue.detail}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {bottomTab === 'measurements' && (
              <div className="p-3 text-xs">
                {!simResult ? (
                  <p className="text-[#94A3B8] p-2">
                    Press START TEST to calculate nodal voltages, branch currents, and power dissipation for every component.
                  </p>
                ) : (
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="text-[#64748B] border-b border-[#262B35]">
                      <tr>
                        <th className="py-1.5 px-2">Ref</th>
                        <th className="py-1.5 px-2">Component</th>
                        <th className="py-1.5 px-2">ΔV (V)</th>
                        <th className="py-1.5 px-2">Current (mA)</th>
                        <th className="py-1.5 px-2">Power (mW)</th>
                        <th className="py-1.5 px-2">Operating State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E222B]">
                      {Object.values(simResult.componentMetrics).map((m) => (
                        <tr key={m.componentId} className="hover:bg-[#171B24]">
                          <td className="py-1.5 px-2 text-[#FACC15]">{m.designator}</td>
                          <td className="py-1.5 px-2 font-sans text-[#CBD5E1]">
                            {getComponentDef(m.typeId)?.shortName ?? m.typeId}
                          </td>
                          <td className="py-1.5 px-2 text-white">{m.voltageDrop.toFixed(3)}</td>
                          <td className="py-1.5 px-2 text-white">{(m.current * 1000).toFixed(2)}</td>
                          <td className="py-1.5 px-2 text-white">{(m.power * 1000).toFixed(1)}</td>
                          <td
                            className={`py-1.5 px-2 font-sans ${
                              m.status === 'fault'
                                ? 'text-rose-400'
                                : m.status === 'warning'
                                ? 'text-amber-400'
                                : m.status === 'nominal'
                                ? 'text-emerald-400'
                                : 'text-[#94A3B8]'
                            }`}
                          >
                            {m.statusLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {bottomTab === 'oscilloscope' && (
              <OscilloscopeView waveforms={simResult?.waveforms ?? []} />
            )}

            {bottomTab === 'history' && (
              <div className="p-3 text-xs">
                {testHistory.length === 0 ? (
                  <p className="text-[#94A3B8] p-2">No circuit tests recorded in this project yet.</p>
                ) : (
                  <div className="divide-y divide-[#1E222B]">
                    {testHistory.map((h) => (
                      <div key={h.id} className="py-2 px-2 flex items-center justify-between gap-4">
                        <div>
                          <span className="font-mono text-[#FACC15] mr-2">{h.timestamp}</span>
                          <span className="text-[#E2E8F0]">{h.summary}</span>
                        </div>
                        <div className="font-mono text-[11px] text-[#94A3B8] shrink-0">
                          {h.componentCount} parts · {h.wireCount} wires · {h.totalCurrentMa} mA
                          {h.verdict ? ` · ${h.verdict}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {bottomTab === 'logs' && (
              <div className="p-3 font-mono text-[11px] space-y-1.5">
                {!simResult ? (
                  <div className="text-[#64748B]">[IDLE] Awaiting START TEST trigger.</div>
                ) : simResult.issues.length === 0 ? (
                  <div className="text-emerald-400">
                    [{simResult.timestamp}] MNA solve converged with 0 electrical violations.
                  </div>
                ) : (
                  simResult.issues.map((i) => (
                    <div
                      key={i.id}
                      className={
                        i.severity === 'error'
                          ? 'text-rose-400'
                          : i.severity === 'warning'
                          ? 'text-amber-400'
                          : 'text-sky-400'
                      }
                    >
                      [{simResult.timestamp}] [{i.code}] {i.title} — {i.detail}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Hover Identification Card */}
      {hoverInfo && (
        <HoverIdCard
          data={hoverInfo.data}
          x={hoverInfo.x}
          y={hoverInfo.y}
          onMouseEnter={cancelHoverClose}
          onMouseLeave={scheduleHoverClose}
          onOpenDetail={(tab) => {
            const def = hoverInfo.data.catalogTypeId
              ? getComponentDef(hoverInfo.data.catalogTypeId)
              : undefined;
            if (def) {
              setHoverInfo(null);
              onInspectComponentDetail(def, tab);
            }
          }}
          onAskAi={(prompt) => {
            setHoverInfo(null);
            onAskAi(prompt);
          }}
        />
      )}

      {/* Camera / Photo Upload Modal for Photo-Only Inventory */}
      {pickerOpen && (
        <PhotoInventoryModal
          onAddPhotoItem={onAddPhotoInventoryItem}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
};
