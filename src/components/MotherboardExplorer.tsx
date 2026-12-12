import React, { useState, useRef, useMemo } from 'react';
import {
  Search,
  ZoomIn,
  ZoomOut,
  FlipHorizontal,
  Layers,
  Upload,
  FileCode2,
  Sparkles,
  Plus,
  Trash2,
  SplitSquareHorizontal,
  AlertTriangle,
  Info,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { MOTHERBOARDS } from '../data/motherboards';
import { getComponentDef } from '../data/componentCatalog';
import {
  BoardHotspot,
  BoardTraceNet,
  ComponentDefinition,
  IdentificationConfidence,
  ModuleId,
  UploadedBoardAnnotation,
  UploadedBoardPhoto,
} from '../types/electronics';
import { HoverCardData, HoverIdCard } from './HoverIdCard';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { FeatureGateBanner } from './FeatureGateBanner';

interface MotherboardExplorerProps {
  uploadedPhotos: UploadedBoardPhoto[];
  setUploadedPhotos: React.Dispatch<React.SetStateAction<UploadedBoardPhoto[]>>;
  onInspectComponentDetail: (
    def: ComponentDefinition,
    tab?: 'overview' | 'pinout' | 'operation' | 'testing' | 'purchasing'
  ) => void;
  onAskAi: (prompt: string) => void;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
}

const CONFIDENCE_STYLE: Record<IdentificationConfidence, { border: string; bg: string; label: string }> = {
  confirmed: { border: '#22C55E', bg: 'rgba(34,197,94,0.16)', label: 'Confirmed' },
  probable: { border: '#FACC15', bg: 'rgba(250,204,21,0.16)', label: 'Probable' },
  possible: { border: '#F97316', bg: 'rgba(249,115,22,0.16)', label: 'Possible' },
  unknown: { border: '#EF4444', bg: 'rgba(239,68,68,0.16)', label: 'Unknown' },
};

function renderBoardHotspotVisual(hs: BoardHotspot, highlighted: boolean) {
  const stroke = highlighted ? '#FACC15' : '#475569';
  const sw = highlighted ? 2.4 : 1.2;

  if (hs.shape === 'bga') {
    return (
      <g>
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={4} fill="#141820" stroke={stroke} strokeWidth={sw} />
        <rect x={hs.x + 14} y={hs.y + 14} width={hs.w - 28} height={hs.h - 28} rx={3} fill="#2A303C" stroke="#64748B" />
        <polygon points={`${hs.x + 8},${hs.y + 8} ${hs.x + 18},${hs.y + 8} ${hs.x + 8},${hs.y + 18}`} fill="#FACC15" />
      </g>
    );
  }
  if (hs.shape === 'soic8') {
    return (
      <g>
        {[0, 1, 2, 3].map((i) => (
          <React.Fragment key={i}>
            <rect x={hs.x + 6 + i * 10} y={hs.y - 5} width={4} height={6} fill="#CBD5E1" />
            <rect x={hs.x + 6 + i * 10} y={hs.y + hs.h - 1} width={4} height={6} fill="#CBD5E1" />
          </React.Fragment>
        ))}
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={2} fill="#111318" stroke={stroke} strokeWidth={sw} />
        <circle cx={hs.x + 7} cy={hs.y + hs.h - 7} r={2.5} fill="#FACC15" />
      </g>
    );
  }
  if (hs.shape === 'inductor') {
    return (
      <g>
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={4} fill="#272A32" stroke={stroke} strokeWidth={sw} />
        <circle cx={hs.x + hs.w / 2} cy={hs.y + hs.h / 2} r={Math.min(hs.w, hs.h) * 0.34} fill="#181A20" stroke="#525B6B" />
      </g>
    );
  }
  if (hs.shape === 'cap-elec') {
    const r = Math.min(hs.w, hs.h) / 2;
    const cx = hs.x + hs.w / 2;
    const cy = hs.y + hs.h / 2;
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill="#1E293B" stroke={stroke} strokeWidth={sw} />
        <path d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} Z`} fill="#334155" />
        <line x1={cx - r * 0.5} y1={cy - r * 0.5} x2={cx + r * 0.5} y2={cy + r * 0.5} stroke="#94A3B8" strokeWidth={1} />
        <line x1={cx + r * 0.5} y1={cy - r * 0.5} x2={cx - r * 0.5} y2={cy + r * 0.5} stroke="#94A3B8" strokeWidth={1} />
      </g>
    );
  }
  if (hs.shape === 'smd-r' || hs.shape === 'smd-c') {
    const bodyFill = hs.shape === 'smd-r' ? '#101216' : '#9A6338';
    return (
      <g>
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={1} fill="#CBD5E1" stroke={stroke} strokeWidth={sw} />
        <rect x={hs.x + hs.w * 0.22} y={hs.y + 1} width={hs.w * 0.56} height={hs.h - 2} fill={bodyFill} />
      </g>
    );
  }
  if (hs.shape === 'slot') {
    return (
      <g>
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={2} fill="#12151C" stroke={stroke} strokeWidth={sw} />
        <rect x={hs.x + 4} y={hs.y + 4} width={hs.w - 8} height={hs.h - 8} fill="#090B0F" stroke="#FACC15" strokeOpacity={0.35} />
      </g>
    );
  }
  if (hs.shape === 'connector') {
    return (
      <g>
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={3} fill="#1F242E" stroke={stroke} strokeWidth={sw} />
        <rect x={hs.x + 5} y={hs.y + 5} width={hs.w - 10} height={hs.h - 10} fill="#0F1218" stroke="#64748B" />
      </g>
    );
  }
  if (hs.shape === 'fuse') {
    return (
      <g>
        <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={2} fill="#CBD5E1" stroke={stroke} strokeWidth={sw} />
        <rect x={hs.x + 8} y={hs.y + 2} width={hs.w - 16} height={hs.h - 4} fill="#14532D" />
      </g>
    );
  }
  // QFN / MOSFET / IC
  return (
    <g>
      <rect x={hs.x} y={hs.y} width={hs.w} height={hs.h} rx={3} fill="#151820" stroke={stroke} strokeWidth={sw} />
      <circle cx={hs.x + 8} cy={hs.y + 8} r={2.5} fill="#FACC15" />
    </g>
  );
}

export const MotherboardExplorer: React.FC<MotherboardExplorerProps> = ({
  uploadedPhotos,
  setUploadedPhotos,
  onInspectComponentDetail,
  onAskAi,
  onOpenMarketplace,
}) => {
  const { checkFeature } = useEntitlements();
  const boardAiAccess = checkFeature('pro.board_ai_analyzer');
  const schematicImportAccess = checkFeature('pro.schematic_import');
  const canRunBoardAi = boardAiAccess.access === 'full';
  const canImportSchematics = schematicImportAccess.access === 'full';

  const [subMode, setSubMode] = useState<'explore' | 'upload' | 'import'>('explore');

  // === EXPLORE MODE STATE ===
  const [selectedBoardId, setSelectedBoardId] = useState(MOTHERBOARDS[0].id);
  const [side, setSide] = useState<'front' | 'rear'>('front');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 20, y: 10 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showPowerTraces, setShowPowerTraces] = useState(true);
  const [showBusTraces, setShowBusTraces] = useState(true);
  const [splitSchematic, setSplitSchematic] = useState(false);

  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [hoveredTrace, setHoveredTrace] = useState<{ trace: BoardTraceNet; x: number; y: number } | null>(null);
  const [hoverCard, setHoverCard] = useState<{
    hs: BoardHotspot;
    data: HoverCardData;
    x: number;
    y: number;
  } | null>(null);
  const closeTimer = useRef<number | null>(null);

  // === UPLOAD YOUR OWN HARDWARE STATE ===
  const [activePhotoId, setActivePhotoId] = useState<string | null>(uploadedPhotos[0]?.id ?? null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [boardNotes, setBoardNotes] = useState('');
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [drawingBox, setDrawingBox] = useState(false);
  const [boxDragStart, setBoxDragStart] = useState<{ x: number; y: number } | null>(null);
  const [boxDragCurrent, setBoxDragCurrent] = useState<{ x: number; y: number } | null>(null);
  const photoContainerRef = useRef<HTMLDivElement | null>(null);

  // === IMPORT SCHEMATICS / BOARDVIEW STATE ===
  const [importedDoc, setImportedDoc] = useState<{
    fileName: string;
    formatStatus: 'supported' | 'unsupported';
    summary: string;
    extractedRefs: string[];
    extractedNets: string[];
  } | null>(null);

  const board = useMemo(
    () => MOTHERBOARDS.find((b) => b.id === selectedBoardId) ?? MOTHERBOARDS[0],
    [selectedBoardId]
  );

  const visibleHotspots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return board.hotspots.filter((h) => {
      if (h.side !== side) return false;
      if (categoryFilter !== 'All' && h.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.designator.toLowerCase().includes(q) ||
        h.partNumber.toLowerCase().includes(q)
      );
    });
  }, [board, side, search, categoryFilter]);

  const visibleTraces = useMemo(
    () =>
      board.traces.filter((t) => {
        if (t.side !== side) return false;
        if (t.type === 'power' && !showPowerTraces) return false;
        if ((t.type === 'bus' || t.type === 'clock') && !showBusTraces) return false;
        return true;
      }),
    [board, side, showPowerTraces, showBusTraces]
  );

  const activePhoto = useMemo(
    () => uploadedPhotos.find((p) => p.id === activePhotoId) ?? uploadedPhotos[0] ?? null,
    [uploadedPhotos, activePhotoId]
  );

  const selectedHotspot = useMemo(
    () => board.hotspots.find((h) => h.id === selectedHotspotId) ?? null,
    [board, selectedHotspotId]
  );

  const openHotspotHover = (hs: BoardHotspot, cx: number, cy: number) => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setHoverCard({
      hs,
      x: cx,
      y: cy,
      data: {
        title: hs.name,
        category: String(hs.category),
        partNumber: hs.partNumber,
        manufacturer: hs.manufacturer,
        explanation: hs.functionSummary,
        mainFunction: `Connected nets: ${hs.connectedNets.join(', ') || 'Documented local circuit'}`,
        specs: hs.specs,
        packageType: hs.packageType,
        confidence: hs.confidence,
        catalogTypeId: hs.catalogTypeId,
        designator: hs.designator,
      },
    });
  };

  const scheduleCloseHover = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setHoverCard(null), 220);
  };

  const cancelCloseHover = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  };

  // Upload photo handler
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, viewType: 'Front' | 'Rear' | 'Close-Up') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const photo: UploadedBoardPhoto = {
        id: `photo_${Date.now()}`,
        label: file.name,
        viewType,
        dataUrl,
        mimeType: file.type || 'image/jpeg',
        annotations: [],
      };
      setUploadedPhotos((prev) => [photo, ...prev]);
      setActivePhotoId(photo.id);
      setAnalyzeError(null);
    };
    reader.readAsDataURL(file);
  };

  // Call real server-side Gemini 4 Hydrogen Vision API to analyze board photo
  const handleAnalyzePhoto = async () => {
    if (!activePhoto || !canRunBoardAi) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 35000);
    setAnalyzingPhoto(true);
    setAnalyzeError(null);
    try {
      const resp = await fetch('/api/ai/analyze-board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: activePhoto.dataUrl,
          mimeType: activePhoto.mimeType,
          boardNotes,
        }),
      });
      const rawText = await resp.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          resp.ok ? 'Received unexpected response from server.' : `Server returned HTTP ${resp.status}.`
        );
      }
      if (!resp.ok) {
        throw new Error(String(data.error || 'Analysis request failed'));
      }

      const mapped: UploadedBoardAnnotation[] = (Array.isArray(data.components) ? data.components : []).map(
        (c: Record<string, unknown>, idx: number) => {
          const conf = String(c.confidence ?? 'possible').toLowerCase();
          const validConf: IdentificationConfidence =
            conf === 'confirmed' || conf === 'probable' || conf === 'possible' || conf === 'unknown'
              ? conf
              : 'possible';
          return {
            id: `ann_${Date.now()}_${idx}`,
            name: String(c.name ?? 'Unidentified Component'),
            designator: String(c.designator ?? `X${idx + 1}`),
            category: String(c.category ?? 'Unknown'),
            packageType: String(c.packageType ?? 'Unknown package'),
            markingsRead: String(c.markingsRead ?? 'None legible'),
            suggestedPartNumber: String(c.suggestedPartNumber ?? 'Unverified'),
            manufacturer: String(c.manufacturer ?? 'Unknown'),
            confidence: validConf,
            functionSummary: String(c.functionSummary ?? ''),
            missingInfo: String(
              c.missingInfo ??
                'Macro photograph of top markings and schematic/LCR measurement needed to confirm exact specs.'
            ),
            x: Math.max(0, Math.min(92, Number(c.x ?? 10))),
            y: Math.max(0, Math.min(92, Number(c.y ?? 10))),
            width: Math.max(4, Math.min(50, Number(c.width ?? 12))),
            height: Math.max(4, Math.min(50, Number(c.height ?? 10))),
          };
        }
      );

      setUploadedPhotos((prev) =>
        prev.map((p) =>
          p.id === activePhoto.id
            ? {
                ...p,
                boardSummary: String(data.boardSummary ?? 'Board analyzed.'),
                limitations: String(
                  data.limitations ??
                    'A photograph alone cannot reveal unmarked MLCC capacitance values, out-of-circuit resistance, or hidden multilayer PCB traces.'
                ),
                annotations: mapped,
              }
            : p
        )
      );
      if (mapped.length > 0) setSelectedAnnotationId(mapped[0].id);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAnalyzeError('Board analysis timed out. Please try again with a closer or smaller photo.');
      } else {
        setAnalyzeError(err instanceof Error ? err.message : 'Failed to analyze board photo.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setAnalyzingPhoto(false);
    }
  };

  // Manual annotation box drawing on uploaded board photo
  const handlePhotoMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawingBox || !photoContainerRef.current) return;
    const rect = photoContainerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setBoxDragStart({ x, y });
    setBoxDragCurrent({ x, y });
  };

  const handlePhotoMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawingBox || !boxDragStart || !photoContainerRef.current) return;
    const rect = photoContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setBoxDragCurrent({ x, y });
  };

  const handlePhotoMouseUp = () => {
    if (!drawingBox || !boxDragStart || !boxDragCurrent || !activePhoto) return;
    const x = Math.min(boxDragStart.x, boxDragCurrent.x);
    const y = Math.min(boxDragStart.y, boxDragCurrent.y);
    const width = Math.max(3, Math.abs(boxDragCurrent.x - boxDragStart.x));
    const height = Math.max(3, Math.abs(boxDragCurrent.y - boxDragStart.y));

    const manualAnn: UploadedBoardAnnotation = {
      id: `manual_${Date.now()}`,
      name: 'Manual Component Region',
      designator: `U${activePhoto.annotations.length + 1}`,
      category: 'User Annotated',
      packageType: 'Unspecified',
      markingsRead: '',
      suggestedPartNumber: 'Unknown',
      manufacturer: 'Unknown',
      confidence: 'unknown',
      functionSummary: 'Manually marked region — edit fields in the right panel.',
      missingInfo: 'Inspect top markings under magnification or measure with multimeter.',
      x,
      y,
      width,
      height,
      userEdited: true,
    };

    setUploadedPhotos((prev) =>
      prev.map((p) =>
        p.id === activePhoto.id ? { ...p, annotations: [...p.annotations, manualAnn] } : p
      )
    );
    setSelectedAnnotationId(manualAnn.id);
    setDrawingBox(false);
    setBoxDragStart(null);
    setBoxDragCurrent(null);
  };

  const updateAnnotation = (annId: string, patch: Partial<UploadedBoardAnnotation>) => {
    if (!activePhoto) return;
    setUploadedPhotos((prev) =>
      prev.map((p) =>
        p.id === activePhoto.id
          ? {
              ...p,
              annotations: p.annotations.map((a) =>
                a.id === annId ? { ...a, ...patch, userEdited: true } : a
              ),
            }
          : p
      )
    );
  };

  const deleteAnnotation = (annId: string) => {
    if (!activePhoto) return;
    setUploadedPhotos((prev) =>
      prev.map((p) =>
        p.id === activePhoto.id
          ? { ...p, annotations: p.annotations.filter((a) => a.id !== annId) }
          : p
      )
    );
    setSelectedAnnotationId(null);
  };

  // Technical Documentation / KiCad / Boardview Importer (transparent about supported vs unsupported formats!)
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canImportSchematics) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const supportedTextExts = ['kicad_sch', 'kicad_pcb', 'net', 'json', 'csv', 'txt'];

    if (ext === 'pdf') {
      setImportedDoc({
        fileName: file.name,
        formatStatus: 'supported',
        summary:
          'PDF datasheet / service manual registered for project reference. Automatic vector pin-to-boardview coordinate extraction requires a KiCad schematic (.kicad_sch) or JSON boardview mapping.',
        extractedRefs: [],
        extractedNets: [],
      });
      return;
    }

    if (!supportedTextExts.includes(ext)) {
      setImportedDoc({
        fileName: file.name,
        formatStatus: 'unsupported',
        summary: `Unsupported binary or proprietary format (.${ext}). Electronics Lab does not pretend to parse proprietary encrypted boardview formats (.fz, .brd, .cad). Export to KiCad (.kicad_sch / .kicad_pcb), SPICE/KiCad netlist (.net), or open JSON boardview format.`,
        extractedRefs: [],
        extractedNets: [],
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const refs = new Set<string>();
      const nets = new Set<string>();

      // Extract KiCad S-expression references & net names or JSON boardview records
      const refMatches = text.matchAll(/\(property\s+"Reference"\s+"([^"]+)"|\(ref\s+"?([A-Z]+\d+)"?|"designator"\s*:\s*"([^"]+)"/g);
      for (const m of refMatches) {
        const val = m[1] || m[2] || m[3];
        if (val) refs.add(val);
      }
      const netMatches = text.matchAll(/\(net\s+\d+\s+"([^"]+)"|"signalName"\s*:\s*"([^"]+)"/g);
      for (const m of netMatches) {
        const val = m[1] || m[2];
        if (val) nets.add(val);
      }

      setImportedDoc({
        fileName: file.name,
        formatStatus: 'supported',
        summary: `Parsed .${ext} documentation file (${(file.size / 1024).toFixed(1)} KB). Found ${refs.size} component reference designators and ${nets.size} named electrical nets.`,
        extractedRefs: Array.from(refs).slice(0, 40),
        extractedNets: Array.from(nets).slice(0, 30),
      });
    };
    reader.readAsText(file);
  };

  const selectedAnn = activePhoto?.annotations.find((a) => a.id === selectedAnnotationId) ?? null;

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#0B0C0E]">
      {/* Sub-navigation bar */}
      <div className="px-4 py-2 bg-[#14171D] border-b border-[#262B35] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSubMode('explore')}
            className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              subMode === 'explore'
                ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#1E222B]'
            }`}
          >
            Interactive Boards ({MOTHERBOARDS.length})
          </button>
          <button
            onClick={() => setSubMode('upload')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              subMode === 'upload'
                ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#1E222B]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Your Own Hardware
          </button>
          <button
            onClick={() => setSubMode('import')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              subMode === 'import'
                ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                : 'text-[#CBD5E1] hover:bg-[#1E222B]'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Schematics &amp; Boardview Import
          </button>
        </div>

        {subMode === 'explore' && (
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => setSplitSchematic((s) => !s)}
              className={`flex items-center gap-1.5 px-2.5 py-1 border cursor-pointer whitespace-nowrap ${
                splitSchematic
                  ? 'border-[#FACC15] text-[#FACC15] bg-[#1C2029]'
                  : 'border-[#2E3545] text-[#CBD5E1] hover:border-[#4B5568]'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              Sync Schematic View
            </button>
            {board.hasRearView && (
              <button
                onClick={() => setSide((s) => (s === 'front' ? 'rear' : 'front'))}
                className="flex items-center gap-1.5 px-2.5 py-1 border border-[#2E3545] text-[#CBD5E1] hover:border-[#FACC15] cursor-pointer whitespace-nowrap"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                Side: {side === 'front' ? 'Front' : 'Rear'}
              </button>
            )}
            <button
              onClick={() => setShowPowerTraces((v) => !v)}
              className={`px-2.5 py-1 border cursor-pointer whitespace-nowrap ${
                showPowerTraces
                  ? 'border-red-500/60 text-red-300 bg-red-950/20'
                  : 'border-[#2E3545] text-[#64748B]'
              }`}
            >
              Power Rails
            </button>
            <button
              onClick={() => setShowBusTraces((v) => !v)}
              className={`px-2.5 py-1 border cursor-pointer whitespace-nowrap ${
                showBusTraces
                  ? 'border-sky-500/60 text-sky-300 bg-sky-950/20'
                  : 'border-[#2E3545] text-[#64748B]'
              }`}
            >
              Data Buses
            </button>
          </div>
        )}
      </div>

      {/* MODE 1: INTERACTIVE MOTHERBOARD EXPLORER */}
      {subMode === 'explore' && (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Board Selector & Component Filter */}
          <aside className="w-64 xl:w-72 shrink-0 bg-[#121419] border-r border-[#262B35] flex flex-col min-h-0">
            <div className="p-3 border-b border-[#262B35] space-y-2">
              <div className="text-xs font-semibold text-white">Hardware Boards</div>
              <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                {MOTHERBOARDS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      setSelectedBoardId(b.id);
                      setSide('front');
                      setSelectedHotspotId(null);
                      setZoom(1);
                      setPan({ x: 20, y: 10 });
                    }}
                    className={`w-full text-left px-2.5 py-2 border transition-colors cursor-pointer ${
                      b.id === selectedBoardId
                        ? 'border-[#FACC15] bg-[#1B1F29] text-white'
                        : 'border-[#222731] bg-[#15181F] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-medium truncate">{b.name}</div>
                    <div className="text-[10px] text-[#64748B] mt-0.5">
                      {b.deviceCategory} · {b.hotspots.length} parts
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 border-b border-[#262B35] space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find ref (U12, PU1, BIOS)…"
                  className="w-full pl-8 pr-2.5 py-1.5 bg-[#0B0C0E] border border-[#2A303C] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2A303C] text-xs text-[#CBD5E1] focus:outline-none focus:border-[#FACC15]"
              >
                <option value="All">All Component Categories</option>
                <option value="Computer Components">Computer Components</option>
                <option value="Power Systems">Power Systems</option>
                <option value="Passive Components">Passive Components (SMD / Bulk)</option>
                <option value="Semiconductors">Semiconductors (MOSFETs / ICs)</option>
                <option value="Mechanical and Electrical">Connectors &amp; Fuses</option>
              </select>
            </div>

            {/* Component List on Board */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#1E222B]">
              {visibleHotspots.map((hs) => (
                <button
                  key={hs.id}
                  onClick={() => setSelectedHotspotId(hs.id)}
                  onMouseEnter={(e) => openHotspotHover(hs, e.clientX, e.clientY)}
                  onMouseLeave={scheduleCloseHover}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                    selectedHotspotId === hs.id ? 'bg-[#1D222E]' : 'hover:bg-[#171A22]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#FACC15]">{hs.designator}</span>
                    <span className="text-[#64748B]">{hs.packageType.split(' ')[0]}</span>
                  </div>
                  <div className="text-[#E2E8F0] truncate mt-0.5">{hs.name}</div>
                </button>
              ))}
            </div>
          </aside>

          {/* Main Interactive PCB Stage (+ optional Synchronized Schematic Split) */}
          <div className="flex-1 flex flex-col min-w-0 relative bg-[#0B0C0E]">
            {/* Board Header Strip */}
            <div className="px-4 py-2 bg-[#12151C] border-b border-[#232833] flex items-center justify-between gap-4 text-xs">
              <div className="min-w-0">
                <span className="font-semibold text-white">{board.name}</span>
                <span className="text-[#475569] mx-2">·</span>
                <span className="font-mono text-[#94A3B8]">{board.modelReference}</span>
                <span className="text-[#475569] mx-2 hidden xl:inline">·</span>
                <span className="text-[#94A3B8] hidden xl:inline">
                  Hover any chip, SMD part, or copper trace for live identification
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono text-[11px] text-[#94A3B8] shrink-0">
                <button
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                  className="p-1 hover:text-white cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-11 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.2).toFixed(2))))}
                  className="p-1 hover:text-white cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className={`flex-1 min-h-0 grid ${splitSchematic ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
              {/* PCB Interactive SVG Viewport */}
              <div className="relative overflow-hidden bg-[#0A0C10] border-r border-[#232833]">
                <svg
                  viewBox="0 0 1000 640"
                  onMouseDown={(e) => {
                    setIsPanning(true);
                    panStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
                  }}
                  onMouseMove={(e) => {
                    if (!isPanning || !panStart.current) return;
                    setPan({
                      x: panStart.current.px + (e.clientX - panStart.current.x),
                      y: panStart.current.py + (e.clientY - panStart.current.y),
                    });
                  }}
                  onMouseUp={() => setIsPanning(false)}
                  onMouseLeave={() => setIsPanning(false)}
                  onWheel={(e) => {
                    e.preventDefault();
                    setZoom((z) =>
                      Math.min(3.5, Math.max(0.6, Number((z * (e.deltaY < 0 ? 1.12 : 0.9)).toFixed(2))))
                    );
                  }}
                  className="w-full h-full cursor-grab active:cursor-grabbing"
                >
                  <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                    {/* FR-4 PCB Substrate with Mounting Holes & Silkscreen */}
                    <rect
                      x={28}
                      y={24}
                      width={944}
                      height={592}
                      rx={8}
                      fill={board.boardColor}
                      stroke={board.boardAccent}
                      strokeWidth={3}
                    />
                    {/* Mounting screw holes */}
                    {[
                      [52, 48],
                      [948, 48],
                      [52, 592],
                      [948, 592],
                    ].map(([mx, my], idx) => (
                      <g key={idx}>
                        <circle cx={mx} cy={my} r={11} fill="#D4AF37" opacity={0.75} />
                        <circle cx={mx} cy={my} r={6} fill="#0B0C0E" />
                      </g>
                    ))}
                    <text x={74} y={602} fill="#CBD5E1" opacity={0.45} fontSize={11} fontFamily="IBM Plex Mono">
                      {board.modelReference} · {side.toUpperCase()} LAYER · DOCUMENTED NETS ONLY
                    </text>

                    {/* Documented Copper Traces & Buses */}
                    {visibleTraces.map((trace) => {
                      const isActiveTrace = hoveredTrace?.trace.id === trace.id;
                      return (
                        <g
                          key={trace.id}
                          onMouseEnter={(e) =>
                            setHoveredTrace({ trace, x: e.clientX, y: e.clientY })
                          }
                          onMouseLeave={() => setHoveredTrace(null)}
                          className="cursor-pointer"
                        >
                          {trace.paths.map((pts, i) => (
                            <React.Fragment key={i}>
                              <polyline
                                points={pts}
                                fill="none"
                                stroke="transparent"
                                strokeWidth={14}
                              />
                              <polyline
                                points={pts}
                                fill="none"
                                stroke={trace.color}
                                strokeWidth={isActiveTrace ? 5 : 2.8}
                                strokeOpacity={isActiveTrace ? 1 : 0.62}
                                strokeLinejoin="round"
                              />
                            </React.Fragment>
                          ))}
                        </g>
                      );
                    })}

                    {/* Individual Interactive PCB Components */}
                    {visibleHotspots.map((hs) => {
                      const highlighted =
                        selectedHotspotId === hs.id || hoverCard?.hs.id === hs.id;
                      return (
                        <g
                          key={hs.id}
                          onMouseEnter={(e) => openHotspotHover(hs, e.clientX, e.clientY)}
                          onMouseLeave={scheduleCloseHover}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedHotspotId(hs.id);
                          }}
                          className="cursor-pointer"
                        >
                          {renderBoardHotspotVisual(hs, highlighted)}
                          <text
                            x={hs.x + hs.w / 2}
                            y={hs.y - 5}
                            textAnchor="middle"
                            fill={highlighted ? '#FACC15' : '#CBD5E1'}
                            fontSize={hs.w < 35 ? 8.5 : 10}
                            fontWeight={highlighted ? 700 : 500}
                            fontFamily="IBM Plex Mono"
                          >
                            {hs.designator}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>

                {/* Trace Hover Tooltip */}
                {hoveredTrace && (
                  <div
                    style={{
                      left: Math.min(window.innerWidth - 310, hoveredTrace.x + 14),
                      top: Math.max(60, hoveredTrace.y - 20),
                    }}
                    className="fixed z-50 w-72 bg-[#14171D] border border-[#38BDF8]/70 p-3 shadow-2xl text-xs pointer-events-none"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-semibold text-[#FACC15]">
                        Net: {hoveredTrace.trace.signalName}
                      </span>
                      <span className="text-[#38BDF8]">{hoveredTrace.trace.expectedVoltage}</span>
                    </div>
                    <p className="text-[#CBD5E1] mt-1.5 leading-snug">{hoveredTrace.trace.purpose}</p>
                    <div className="mt-2 pt-1.5 border-t border-[#232833] text-[11px] text-[#94A3B8] space-y-0.5">
                      <div>
                        Connected:{' '}
                        <span className="font-mono text-white">
                          {hoveredTrace.trace.connectedDesignators.join(', ')}
                        </span>
                      </div>
                      <div>
                        Test Points:{' '}
                        <span className="font-mono text-[#FACC15]">
                          {hoveredTrace.trace.testPoints.join(', ')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Synchronized Schematic Panel */}
              {splitSchematic && (
                <div className="bg-[#0D1016] flex flex-col min-h-0">
                  <div className="px-3.5 py-2 border-b border-[#232833] text-xs flex items-center justify-between">
                    <span className="font-medium text-[#FACC15]">
                      Synchronized Functional Schematic · {board.modelReference}
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      Click symbol to highlight physical PCB part
                    </span>
                  </div>
                  <div className="flex-1 p-3 overflow-auto">
                    <svg viewBox="0 0 960 520" className="w-full h-full min-h-[340px]">
                      <rect x={8} y={8} width={944} height={504} fill="#0A0D12" stroke="#232833" />
                      {/* Schematic Net Bus Bars */}
                      {board.traces
                        .filter((t) => t.side === 'front')
                        .map((tr, idx) => (
                          <g key={tr.id}>
                            <line
                              x1={40}
                              y1={42 + idx * 18}
                              x2={920}
                              y2={42 + idx * 18}
                              stroke={tr.color}
                              strokeOpacity={0.3}
                              strokeDasharray="6 4"
                            />
                            <text
                              x={48}
                              y={38 + idx * 18}
                              fill={tr.color}
                              fontSize={9}
                              fontFamily="IBM Plex Mono"
                            >
                              {tr.signalName} ({tr.expectedVoltage})
                            </text>
                          </g>
                        ))}
                      {/* Synchronized Component Symbols */}
                      {board.hotspots
                        .filter((h) => h.side === 'front')
                        .map((hs, idx) => {
                          const sx = hs.schematicPos?.x ?? 110 + (idx % 4) * 210;
                          const sy = hs.schematicPos?.y ?? 140 + Math.floor(idx / 4) * 120;
                          const isSel = selectedHotspotId === hs.id || hoverCard?.hs.id === hs.id;
                          return (
                            <g
                              key={hs.id}
                              onClick={() => setSelectedHotspotId(hs.id)}
                              onMouseEnter={(e) => openHotspotHover(hs, e.clientX, e.clientY)}
                              onMouseLeave={scheduleCloseHover}
                              className="cursor-pointer"
                            >
                              <rect
                                x={sx - 68}
                                y={sy - 26}
                                width={136}
                                height={52}
                                fill={isSel ? '#232838' : '#131720'}
                                stroke={isSel ? '#FACC15' : '#3B4559'}
                                strokeWidth={isSel ? 2 : 1.2}
                              />
                              <text
                                x={sx}
                                y={sy - 7}
                                textAnchor="middle"
                                fill="#FACC15"
                                fontSize={10}
                                fontWeight={700}
                                fontFamily="IBM Plex Mono"
                              >
                                {hs.designator}
                              </text>
                              <text
                                x={sx}
                                y={sy + 8}
                                textAnchor="middle"
                                fill="#E2E8F0"
                                fontSize={9}
                              >
                                {hs.name.slice(0, 20)}
                              </text>
                              <text
                                x={sx}
                                y={sy + 20}
                                textAnchor="middle"
                                fill="#64748B"
                                fontSize={8}
                                fontFamily="IBM Plex Mono"
                              >
                                {hs.partNumber}
                              </text>
                            </g>
                          );
                        })}
                    </svg>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Architecture & Selected Hotspot Detail Strip */}
            <div className="px-4 py-2.5 bg-[#121419] border-t border-[#262B35] flex flex-wrap items-center justify-between gap-4 text-xs">
              {selectedHotspot ? (
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <span className="font-mono font-semibold text-[#FACC15] mr-2">
                      {selectedHotspot.designator}
                    </span>
                    <span className="font-semibold text-white">{selectedHotspot.name}</span>
                    <span className="text-[#94A3B8] ml-2 font-mono">
                      ({selectedHotspot.manufacturer} · {selectedHotspot.partNumber})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedHotspot.catalogTypeId && (
                      <button
                        onClick={() => {
                          const def = getComponentDef(selectedHotspot.catalogTypeId!);
                          if (def) onInspectComponentDetail(def, 'overview');
                        }}
                        className="px-3 py-1 bg-[#FACC15] text-[#0B0C0E] font-semibold text-[11px] cursor-pointer"
                      >
                        Open Datasheet, Pinout &amp; Suppliers
                      </button>
                    )}
                    <button
                      onClick={() =>
                        onAskAi(
                          `On the ${board.name}, explain what ${selectedHotspot.designator} (${selectedHotspot.name}, ${selectedHotspot.partNumber}) does and how to test it.`
                        )
                      }
                      className="px-3 py-1 border border-[#384152] text-[#CBD5E1] hover:border-[#FACC15] text-[11px] cursor-pointer"
                    >
                      Ask AI Assistant
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-[#94A3B8]">
                  <strong className="text-[#E2E8F0]">Board Architecture:</strong>{' '}
                  {board.architectureNotes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: UPLOAD YOUR OWN HARDWARE (AI-ASSISTED PCB RECOGNITION) */}
      {subMode === 'upload' && (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Photo List & Upload Controls */}
          <aside className="w-72 shrink-0 bg-[#121419] border-r border-[#262B35] p-3.5 flex flex-col gap-3 overflow-y-auto">
            <div>
              <h3 className="text-xs font-semibold text-white mb-1">Upload Device Photographs</h3>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Upload front, rear, and macro close-up photos of your circuit board for AI-assisted component detection and manual annotation.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-1.5 text-xs">
              {(['Front', 'Rear', 'Close-Up'] as const).map((vt) => (
                <label
                  key={vt}
                  className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-[#384152] hover:border-[#FACC15] bg-[#161920] text-[#CBD5E1] hover:text-[#FACC15] cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload {vt} Photograph
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, vt)}
                    className="hidden"
                  />
                </label>
              ))}
            </div>

            {uploadedPhotos.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#262B35]">
                <div className="text-[11px] font-semibold text-[#94A3B8]">
                  Project Board Photos ({uploadedPhotos.length})
                </div>
                {uploadedPhotos.map((ph) => (
                  <button
                    key={ph.id}
                    onClick={() => {
                      setActivePhotoId(ph.id);
                      setSelectedAnnotationId(ph.annotations[0]?.id ?? null);
                    }}
                    className={`w-full flex items-center gap-2.5 p-2 border text-left cursor-pointer ${
                      activePhoto?.id === ph.id
                        ? 'border-[#FACC15] bg-[#1B1F29]'
                        : 'border-[#232833] bg-[#15181F]'
                    }`}
                  >
                    <img
                      src={ph.dataUrl}
                      alt={ph.label}
                      className="w-11 h-9 object-cover bg-black shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-white truncate">{ph.label}</div>
                      <div className="text-[10px] text-[#94A3B8]">
                        {ph.viewType} · {ph.annotations.length} regions
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Honest Technical Limitations Disclaimer */}
            <div className="mt-auto p-3 border border-[#262B35] bg-[#15181F] text-[11px] text-[#94A3B8] space-y-1">
              <div className="font-semibold text-[#FACC15] flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" /> Optical Analysis Limits
              </div>
              <p className="leading-relaxed">
                A photograph cannot reveal the capacitance of unmarked ceramic capacitors, hidden inner-layer PCB traces, or silent internal IC shorts. Use macro close-ups, schematics, and multimeter measurements to verify.
              </p>
            </div>
          </aside>

          {/* Center Annotated Photo Stage */}
          <div className="flex-1 flex flex-col min-w-0 bg-[#0B0C0E] p-4 overflow-auto space-y-3">
            {!canRunBoardAi && (
              <FeatureGateBanner
                resolution={boardAiAccess}
                onOpenMarketplace={onOpenMarketplace}
              />
            )}
            {!activePhoto ? (
              <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-[#2C3340] bg-[#101217] p-8 text-center">
                <Upload className="w-8 h-8 text-[#64748B] mb-3" />
                <h3 className="text-sm font-semibold text-white">
                  Upload a high-resolution circuit board photograph
                </h3>
                <p className="text-xs text-[#94A3B8] max-w-md mt-1.5 leading-relaxed">
                  Supported workflows: view and manually annotate your board photographs anytime; unlock Engineering Pro for automated AI component region detection.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#14171D] border border-[#262B35] p-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                    <input
                      type="text"
                      value={boardNotes}
                      onChange={(e) => setBoardNotes(e.target.value)}
                      placeholder="Optional context (e.g., Dell XPS 13 board, 19V rail dead)…"
                      className="flex-1 px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] text-xs text-white placeholder-[#64748B]"
                    />
                    {canRunBoardAi ? (
                      <button
                        onClick={handleAnalyzePhoto}
                        disabled={analyzingPhoto}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-50 text-[#0B0C0E] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {analyzingPhoto ? 'Analyzing PCB…' : 'Analyze with AI'}
                      </button>
                    ) : (
                      <button
                        onClick={() => onOpenMarketplace('engineering_pro')}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 border border-[#384152] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15] text-xs font-medium cursor-pointer whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        AI Board Scan (Pro)
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => setDrawingBox((d) => !d)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs border cursor-pointer whitespace-nowrap ${
                      drawingBox
                        ? 'border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]'
                        : 'border-[#384152] text-[#CBD5E1] hover:border-[#FACC15]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {drawingBox ? 'Drag on Photo to Mark Region' : 'Add Manual Region'}
                  </button>
                </div>

                {analyzeError && (
                  <div className="p-3 border border-rose-500/50 bg-rose-950/20 text-xs text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{analyzeError}</span>
                  </div>
                )}

                {activePhoto.boardSummary && (
                  <div className="p-3 border border-[#262B35] bg-[#14171D] text-xs space-y-1">
                    <div className="text-white font-medium">{activePhoto.boardSummary}</div>
                    {activePhoto.limitations && (
                      <div className="text-[#94A3B8] text-[11px]">
                        <strong className="text-amber-300">Limitations: </strong>
                        {activePhoto.limitations}
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive Photo + Overlay Boxes */}
                <div
                  ref={photoContainerRef}
                  onMouseDown={handlePhotoMouseDown}
                  onMouseMove={handlePhotoMouseMove}
                  onMouseUp={handlePhotoMouseUp}
                  className={`relative border border-[#262B35] bg-black inline-block max-w-full select-none ${
                    drawingBox ? 'cursor-crosshair' : ''
                  }`}
                >
                  <img
                    src={activePhoto.dataUrl}
                    alt={activePhoto.label}
                    className="max-h-[540px] w-auto block pointer-events-none"
                  />
                  {activePhoto.annotations.map((ann) => {
                    const st = CONFIDENCE_STYLE[ann.confidence];
                    const isSel = selectedAnnotationId === ann.id;
                    return (
                      <div
                        key={ann.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAnnotationId(ann.id);
                        }}
                        style={{
                          left: `${ann.x}%`,
                          top: `${ann.y}%`,
                          width: `${ann.width}%`,
                          height: `${ann.height}%`,
                          borderColor: st.border,
                          backgroundColor: isSel ? st.bg : 'transparent',
                        }}
                        className="absolute border-2 cursor-pointer transition-colors"
                      >
                        <span
                          style={{ backgroundColor: st.border }}
                          className="absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#0B0C0E] whitespace-nowrap"
                        >
                          {ann.designator} · {st.label}
                        </span>
                      </div>
                    );
                  })}

                  {/* Manual Drag Preview Box */}
                  {boxDragStart && boxDragCurrent && (
                    <div
                      style={{
                        left: `${Math.min(boxDragStart.x, boxDragCurrent.x)}%`,
                        top: `${Math.min(boxDragStart.y, boxDragCurrent.y)}%`,
                        width: `${Math.abs(boxDragCurrent.x - boxDragStart.x)}%`,
                        height: `${Math.abs(boxDragCurrent.y - boxDragStart.y)}%`,
                      }}
                      className="absolute border-2 border-dashed border-[#FACC15] bg-[#FACC15]/15 pointer-events-none"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Annotation Inspector / Editor */}
          <aside className="w-80 shrink-0 bg-[#121419] border-l border-[#262B35] p-3.5 overflow-y-auto text-xs space-y-3">
            <div className="font-semibold text-white">Detected &amp; Manual Regions</div>
            {!selectedAnn ? (
              <p className="text-[#64748B]">
                Select any highlighted bounding box on the photograph to inspect or correct its identification.
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[#FACC15] font-semibold">
                    {selectedAnn.designator}
                  </span>
                  <button
                    onClick={() => deleteAnnotation(selectedAnn.id)}
                    className="flex items-center gap-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>

                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Component Name</span>
                  <input
                    value={selectedAnn.name}
                    onChange={(e) => updateAnnotation(selectedAnn.id, { name: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Designator</span>
                    <input
                      value={selectedAnn.designator}
                      onChange={(e) =>
                        updateAnnotation(selectedAnn.id, { designator: e.target.value })
                      }
                      className="w-full px-2 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#94A3B8]">Confidence</span>
                    <select
                      value={selectedAnn.confidence}
                      onChange={(e) =>
                        updateAnnotation(selectedAnn.id, {
                          confidence: e.target.value as IdentificationConfidence,
                        })
                      }
                      className="w-full px-2 py-1.5 bg-[#0B0C0E] border border-[#2C3340] text-white"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="probable">Probable</option>
                      <option value="possible">Possible</option>
                      <option value="unknown">Unknown</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Printed Markings Read</span>
                  <input
                    value={selectedAnn.markingsRead}
                    onChange={(e) =>
                      updateAnnotation(selectedAnn.id, { markingsRead: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Suggested Part Number</span>
                  <input
                    value={selectedAnn.suggestedPartNumber}
                    onChange={(e) =>
                      updateAnnotation(selectedAnn.id, { suggestedPartNumber: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] font-mono text-[#FACC15]"
                  />
                </label>

                <div className="p-2.5 bg-[#161920] border border-[#262B35] space-y-1">
                  <div className="text-[#94A3B8] font-medium">Verification Needed</div>
                  <p className="text-[#CBD5E1] leading-relaxed">{selectedAnn.missingInfo}</p>
                </div>

                {selectedAnn.suggestedPartNumber &&
                  selectedAnn.suggestedPartNumber !== 'Unknown' &&
                  selectedAnn.suggestedPartNumber !== 'Unverified' && (
                    <a
                      href={`https://www.digikey.ca/en/products/result?keywords=${encodeURIComponent(
                        selectedAnn.suggestedPartNumber
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-center py-2 border border-[#FACC15]/60 text-[#FACC15] hover:bg-[#FACC15]/10 font-medium"
                    >
                      Search {selectedAnn.suggestedPartNumber} on DigiKey Canada
                    </a>
                  )}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* MODE 3: TECHNICAL DOCUMENTATION, SCHEMATICS & BOARDVIEW IMPORTER */}
      {subMode === 'import' && (
        <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-5 text-xs">
          <div>
            <h2 className="text-base font-semibold text-white">
              Schematics, KiCad Projects, Netlists &amp; Boardview Importer
            </h2>
            <p className="text-[#94A3B8] mt-1 leading-relaxed">
              Import open technical documentation formats to extract component designators and documented electrical nets. Unsupported proprietary encrypted formats are clearly flagged rather than guessed.
            </p>
          </div>

          {!canImportSchematics && (
            <FeatureGateBanner
              resolution={schematicImportAccess}
              onOpenMarketplace={onOpenMarketplace}
            />
          )}

          {canImportSchematics ? (
            <label className="flex flex-col items-center justify-center p-8 border border-dashed border-[#384152] hover:border-[#FACC15] bg-[#12151C] cursor-pointer transition-colors">
              <Layers className="w-7 h-7 text-[#FACC15] mb-2" />
              <span className="text-sm font-medium text-white">
                Select KiCad (.kicad_sch, .kicad_pcb), Netlist (.net), Boardview (.json), or PDF Reference
              </span>
              <span className="text-[11px] text-[#64748B] mt-1">
                Click to choose a local technical documentation file
              </span>
              <input type="file" onChange={handleFileImport} className="hidden" />
            </label>
          ) : (
            <div className="p-6 border border-[#262B35] bg-[#12151C] space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-white">
                <Lock className="w-4 h-4 text-[#FACC15]" />
                Supported Engineering Pro Import Formats (Preview)
              </div>
              <p className="text-[#94A3B8] leading-relaxed">
                With Engineering Pro unlocked, upload open <span className="font-mono text-white">.kicad_sch</span>, <span className="font-mono text-white">.kicad_pcb</span>, <span className="font-mono text-white">.net</span>, or <span className="font-mono text-white">.json</span> boardview documents to automatically extract reference designators and electrical nets.
              </p>
              <button
                onClick={() => onOpenMarketplace('engineering_pro')}
                className="px-4 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer"
              >
                Explore Engineering Pro in Add-Ons
              </button>
            </div>
          )}

          {importedDoc && (
            <div
              className={`p-4 border space-y-3 ${
                importedDoc.formatStatus === 'supported'
                  ? 'border-emerald-500/40 bg-[#13181D]'
                  : 'border-rose-500/50 bg-rose-950/15'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-white">
                {importedDoc.formatStatus === 'supported' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                )}
                <span className="font-mono">{importedDoc.fileName}</span>
                <span className="text-[#64748B]">·</span>
                <span
                  className={
                    importedDoc.formatStatus === 'supported' ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {importedDoc.formatStatus === 'supported' ? 'Supported Format' : 'Unsupported Format'}
                </span>
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">{importedDoc.summary}</p>

              {importedDoc.extractedRefs.length > 0 && (
                <div>
                  <div className="text-[#94A3B8] font-medium mb-1">Extracted Component Designators:</div>
                  <div className="font-mono text-[#FACC15] leading-relaxed">
                    {importedDoc.extractedRefs.join(' · ')}
                  </div>
                </div>
              )}
              {importedDoc.extractedNets.length > 0 && (
                <div>
                  <div className="text-[#94A3B8] font-medium mb-1">Extracted Documented Nets:</div>
                  <div className="font-mono text-[#38BDF8] leading-relaxed">
                    {importedDoc.extractedNets.join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating Hover Identification Card for Board Hotspots */}
      {hoverCard && (
        <HoverIdCard
          data={hoverCard.data}
          x={hoverCard.x}
          y={hoverCard.y}
          onMouseEnter={cancelCloseHover}
          onMouseLeave={scheduleCloseHover}
          onOpenDetail={(tab) => {
            const def = hoverCard.data.catalogTypeId
              ? getComponentDef(hoverCard.data.catalogTypeId)
              : undefined;
            if (def) {
              setHoverCard(null);
              onInspectComponentDetail(def, tab);
            }
          }}
          onAskAi={(prompt) => {
            setHoverCard(null);
            onAskAi(prompt);
          }}
        />
      )}
    </div>
  );
};
