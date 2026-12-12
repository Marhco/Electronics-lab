import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Camera,
  Upload,
  X,
  RotateCcw,
  Check,
  Loader2,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  HelpCircle,
  CheckCircle2,
  MapPin,
  ShoppingCart,
  StickyNote,
  Cpu,
} from 'lucide-react';
import { COMPONENT_CATALOG, getComponentDef } from '../data/componentCatalog';
import {
  IdentificationConfidence,
  PhotoInventoryItem,
  PhotoLabeledSpot,
  SupplierRegion,
} from '../types/electronics';
import { buildSupplierReferences } from '../utils/suppliers';

interface PhotoInventoryModalProps {
  onAddPhotoItem: (item: PhotoInventoryItem) => void;
  onClose: () => void;
  supplierRegion?: SupplierRegion;
}

interface UserPhotoMarker {
  id: string;
  kind: 'known' | 'unknown';
  x: number; // 0..100%
  y: number; // 0..100%
  note: string;
}

interface IdentifyPartResponse {
  isElectronicComponent?: boolean;
  rejectionReason?: string;
  itemKind?: 'part' | 'pcb';
  matchedTypeId?: string;
  name?: string;
  category?: string;
  partNumber?: string;
  manufacturer?: string;
  packageType?: string;
  confidence?: IdentificationConfidence;
  summary?: string;
  knownFeedback?: string;
  unknownExplanation?: string;
  replacementSearchQuery?: string;
  limitationsNote?: string;
  detectedResistanceOhms?: number;
  detectedVoltageV?: number;
  labeledSpots?: {
    label?: string;
    partNumber?: string;
    role?: string;
    knownByUser?: boolean;
    x?: number;
    y?: number;
    replacementQuery?: string;
  }[];
}

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS: { step: WizardStep; title: string }[] = [
  { step: 1, title: '1. Photo' },
  { step: 2, title: '2. What You Know' },
  { step: 3, title: '3. Labels & Links' },
  { step: 4, title: '4. Save & Notes' },
];

function compressImageDataUrl(sourceUrl: string, maxDim = 760): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => reject(new Error('Could not read the selected image.'));
    img.src = sourceUrl;
  });
}

function clampPercent(val: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(6, Math.min(94, Math.round(val)));
}

export const PhotoInventoryModal: React.FC<PhotoInventoryModalProps> = ({
  onAddPhotoItem,
  onClose,
  supplierRegion = 'CA',
}) => {
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: Camera / Photo capture
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);

  // Step 2: What user already knows vs. what they don't know
  const [userKnownText, setUserKnownText] = useState('');
  const [userUnknownText, setUserUnknownText] = useState('');
  const [markerMode, setMarkerMode] = useState<'unknown' | 'known'>('unknown');
  const [userMarkers, setUserMarkers] = useState<UserPhotoMarker[]>([]);

  // Step 3: AI Explanation, Labeled Photo & Replacement Links
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);

  // Step 3 & 4: Editable identified fields + notes
  const [itemKind, setItemKind] = useState<'part' | 'pcb'>('part');
  const [customName, setCustomName] = useState('');
  const [matchedTypeId, setMatchedTypeId] = useState('resistor');
  const [partNumber, setPartNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [packageType, setPackageType] = useState('');
  const [confidence, setConfidence] = useState<IdentificationConfidence>('possible');
  const [summary, setSummary] = useState('');
  const [knownFeedback, setKnownFeedback] = useState('');
  const [unknownExplanation, setUnknownExplanation] = useState('');
  const [replacementSearchQuery, setReplacementSearchQuery] = useState('');
  const [limitationsNote, setLimitationsNote] = useState('');
  const [labeledSpots, setLabeledSpots] = useState<PhotoLabeledSpot[]>([]);
  const [detectedProps, setDetectedProps] = useState<Record<string, number | string | boolean>>({});
  const [notes, setNotes] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera is not available in this browser. Use "Upload Photo" instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);
      } catch {
        setCameraError(
          'Camera permission was blocked or no camera was found. You can still upload a photo from your device.'
        );
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // Autoplay fallback handled by muted + playsInline
      });
    }
  }, [cameraActive]);

  const handlePhotoReady = useCallback(
    async (rawDataUrl: string) => {
      stopCamera();
      setCameraError(null);
      setAnalysisError(null);
      setRejectedMessage(null);
      setUserMarkers([]);
      setLabeledSpots([]);
      setSelectedSpotId(null);

      try {
        const compressed = await compressImageDataUrl(rawDataUrl, 760);
        setCapturedPhotoUrl(compressed);
      } catch {
        setCapturedPhotoUrl(rawDataUrl);
      }
      setStep(2);
    },
    [stopCamera]
  );

  const handleCaptureFromVideo = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    void handlePhotoReady(dataUrl);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void handlePhotoReady(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImageClickAddMarker = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clampPercent(((e.clientX - rect.left) / rect.width) * 100, 50);
    const y = clampPercent(((e.clientY - rect.top) / rect.height) * 100, 50);
    const newMarker: UserPhotoMarker = {
      id: `um_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind: markerMode,
      x,
      y,
      note: markerMode === 'known' ? 'I know this part' : 'What is this?',
    };
    setUserMarkers((prev) => [...prev.slice(-7), newMarker]);
  };

  const runIdentifyAndExplain = useCallback(async () => {
    if (!capturedPhotoUrl) return;
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    setStep(3);
    setAnalyzing(true);
    setAnalysisError(null);
    setRejectedMessage(null);

    try {
      const res = await fetch('/api/ai/identify-part', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: capturedPhotoUrl,
          mimeType: 'image/jpeg',
          knownText: userKnownText.trim(),
          unknownText: userUnknownText.trim(),
          userMarkers: userMarkers.map((m, idx) => ({
            pin: idx + 1,
            status: m.kind === 'known' ? 'user_knows' : 'user_asks_what_is_this',
            x: m.x,
            y: m.y,
          })),
        }),
      });

      const data: IdentifyPartResponse & { error?: string } = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze the photo right now.');
      }

      if (data.isElectronicComponent === false) {
        setRejectedMessage(
          data.rejectionReason ||
            'This photo does not appear to show an electronic part or circuit board. Please photograph an electronic component or PCB.'
        );
        return;
      }

      const detectedKind: 'part' | 'pcb' = data.itemKind === 'pcb' ? 'pcb' : 'part';
      setItemKind(detectedKind);

      const matched = data.matchedTypeId && getComponentDef(data.matchedTypeId)
        ? data.matchedTypeId
        : detectedKind === 'pcb'
        ? 'reg_lm7805'
        : 'resistor';

      const fallbackDef = getComponentDef(matched);
      const nextName = data.name?.trim() || fallbackDef?.shortName || 'Photographed Part';
      const nextPartNum = data.partNumber?.trim() || 'Unverified';
      const nextQuery =
        data.replacementSearchQuery?.trim() ||
        (nextPartNum !== 'Unverified' ? nextPartNum : nextName);

      setMatchedTypeId(matched);
      setCustomName(nextName);
      setPartNumber(nextPartNum);
      setManufacturer(data.manufacturer?.trim() || 'Unknown');
      setPackageType(data.packageType?.trim() || fallbackDef?.packageType || 'Unknown');
      setConfidence(
        data.confidence === 'confirmed' ||
          data.confidence === 'probable' ||
          data.confidence === 'possible' ||
          data.confidence === 'unknown'
          ? data.confidence
          : 'possible'
      );
      setSummary(data.summary?.trim() || '');
      setKnownFeedback(data.knownFeedback?.trim() || '');
      setUnknownExplanation(data.unknownExplanation?.trim() || data.summary?.trim() || '');
      setReplacementSearchQuery(nextQuery);
      setLimitationsNote(data.limitationsNote?.trim() || '');

      const parsedSpots: PhotoLabeledSpot[] = Array.isArray(data.labeledSpots)
        ? data.labeledSpots
            .filter((s) => s && typeof s.label === 'string' && s.label.trim().length > 0)
            .slice(0, 8)
            .map((s, idx) => ({
              id: `spot_${idx + 1}`,
              label: s.label!.trim(),
              partNumber: s.partNumber?.trim() || undefined,
              role: s.role?.trim() || 'Identified component or feature on this photo.',
              knownByUser: Boolean(s.knownByUser),
              x: clampPercent(Number(s.x), 20 + ((idx * 18) % 65)),
              y: clampPercent(Number(s.y), 25 + ((idx * 21) % 55)),
              replacementQuery:
                s.replacementQuery?.trim() ||
                (s.partNumber && s.partNumber !== 'Unverified' ? s.partNumber.trim() : s.label!.trim()),
            }))
        : [];

      setLabeledSpots(parsedSpots);
      setSelectedSpotId(parsedSpots[0]?.id ?? null);

      const props: Record<string, number | string | boolean> = {};
      if (typeof data.detectedResistanceOhms === 'number' && data.detectedResistanceOhms > 0) {
        props.resistance = data.detectedResistanceOhms;
      }
      if (typeof data.detectedVoltageV === 'number' && data.detectedVoltageV > 0) {
        props.voltage = data.detectedVoltageV;
      }
      setDetectedProps(props);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setAnalysisError(
          'Analysis took longer than 30 seconds. You can retry or label it manually right now.'
        );
      } else {
        setAnalysisError(
          err instanceof Error
            ? err.message
            : 'Automatic analysis could not run. You can still label and save it manually.'
        );
      }
      setCustomName((prev) => prev || 'My Electronic Part');
      setReplacementSearchQuery((prev) => prev || 'electronic component');
    } finally {
      window.clearTimeout(timeoutId);
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      setAnalyzing(false);
    }
  }, [capturedPhotoUrl, userKnownText, userUnknownText, userMarkers]);

  const handleLabelManuallyNow = () => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    setAnalyzing(false);
    setAnalysisError(null);
    setRejectedMessage(null);
    setCustomName((prev) => prev || 'My Electronic Part');
    setReplacementSearchQuery((prev) => prev || customName || 'electronic component');
    setStep(4);
  };

  const handleRetake = () => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    setCapturedPhotoUrl(null);
    setAnalyzing(false);
    setAnalysisError(null);
    setRejectedMessage(null);
    setUserKnownText('');
    setUserUnknownText('');
    setUserMarkers([]);
    setLabeledSpots([]);
    setSelectedSpotId(null);
    setKnownFeedback('');
    setUnknownExplanation('');
    setSummary('');
    setCustomName('');
    setPartNumber('');
    setReplacementSearchQuery('');
    setNotes('');
    setStep(1);
  };

  const primarySuppliers = useMemo(() => {
    const query = replacementSearchQuery.trim() || partNumber.trim() || customName.trim();
    if (!query) return [];
    return buildSupplierReferences(query, manufacturer, customName || query, supplierRegion);
  }, [replacementSearchQuery, partNumber, manufacturer, customName, supplierRegion]);

  const selectedSpot = useMemo(
    () => labeledSpots.find((s) => s.id === selectedSpotId) ?? labeledSpots[0] ?? null,
    [labeledSpots, selectedSpotId]
  );

  const selectedSpotSuppliers = useMemo(() => {
    if (!selectedSpot) return [];
    const q = selectedSpot.replacementQuery || selectedSpot.partNumber || selectedSpot.label;
    return buildSupplierReferences(q, '', selectedSpot.label, supplierRegion).slice(0, 3);
  }, [selectedSpot, supplierRegion]);

  const handleSaveToInventory = () => {
    if (!capturedPhotoUrl || rejectedMessage) return;
    const def = getComponentDef(matchedTypeId);
    const finalName = customName.trim() || def?.shortName || 'Photographed Part';
    const item: PhotoInventoryItem = {
      id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemKind,
      matchedTypeId,
      customName: finalName,
      category: itemKind === 'pcb' ? 'Circuit Board (PCB)' : def?.category ?? 'Photographed Parts',
      partNumber: partNumber.trim() || 'Unverified',
      manufacturer: manufacturer.trim() || 'Unknown',
      packageType: packageType.trim() || def?.packageType || 'Unknown',
      confidence,
      summary: summary.trim() || unknownExplanation.trim() || `User-photographed ${finalName}.`,
      knownFeedback: knownFeedback.trim() || undefined,
      unknownExplanation: unknownExplanation.trim() || undefined,
      userKnownText: userKnownText.trim() || undefined,
      userUnknownText: userUnknownText.trim() || undefined,
      labeledSpots: labeledSpots.length > 0 ? labeledSpots : undefined,
      replacementSearchQuery:
        replacementSearchQuery.trim() || (partNumber.trim() !== 'Unverified' ? partNumber.trim() : finalName),
      notes: notes.trim(),
      photoDataUrl: capturedPhotoUrl,
      capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      detectedProps: Object.keys(detectedProps).length > 0 ? detectedProps : undefined,
      limitationsNote: limitationsNote.trim() || undefined,
    };
    onAddPhotoItem(item);
    stopCamera();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#121419] border border-[#2D3340] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Simple 4-Step Progress Bar */}
        <div className="px-5 py-3.5 bg-[#161920] border-b border-[#262B35] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono text-[#FACC15]">
                Step {step} of 4 · One Step at a Time
              </div>
              <h2 className="text-sm sm:text-base font-semibold text-white">
                {step === 1 && 'Take or Upload a Photo of Any PCB Board or Part'}
                {step === 2 && 'Tell Us What You Know & What You Don’t'}
                {step === 3 && 'Labeled Photo, Explanation & Where to Buy Replacements'}
                {step === 4 && 'Add Your Notes & Save to Inventory'}
              </h2>
            </div>
            <button
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="p-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {STEP_LABELS.map((item) => {
              const active = item.step === step;
              const completed = item.step < step;
              return (
                <div
                  key={item.step}
                  className={`px-2 py-1 text-[11px] font-mono border truncate ${
                    active
                      ? 'bg-[#FACC15]/15 border-[#FACC15] text-[#FACC15] font-semibold'
                      : completed
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#0C0E12] border-[#222732] text-[#64748B]'
                  }`}
                >
                  {item.title}
                </div>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* ============================================================== */}
          {/* STEP 1: TAKE OR UPLOAD PHOTO                                   */}
          {/* ============================================================== */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Start with a clear photo of <strong className="text-white">any circuit board (PCB)</strong>{' '}
                or <strong className="text-white">single electronic part</strong> you have in front of you.
                Good lighting helps read small markings on chips and resistors.
              </p>

              {cameraActive ? (
                <div className="space-y-3">
                  <div className="relative bg-black border border-[#262B35] aspect-video overflow-hidden flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-56 h-40 border border-[#FACC15]/70" />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const next = facingMode === 'environment' ? 'user' : 'environment';
                          setFacingMode(next);
                          void startCamera(next);
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 border border-[#323948] text-xs text-[#CBD5E1] hover:text-white hover:border-[#FACC15] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Flip Camera
                      </button>
                      <button
                        onClick={stopCamera}
                        className="px-3 py-2 border border-[#323948] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <button
                      onClick={handleCaptureFromVideo}
                      className="flex items-center gap-2 px-5 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Snap Photo
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    onClick={() => void startCamera(facingMode)}
                    className="p-6 bg-[#0D0F13] border border-[#2A303C] hover:border-[#FACC15] text-left space-y-3 cursor-pointer transition-colors"
                  >
                    <div className="w-10 h-10 bg-[#171B24] border border-[#262B35] flex items-center justify-center text-[#FACC15]">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">Open Live Camera</div>
                      <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                        Point your phone or webcam at any PCB board, chip, battery, resistor, or module.
                      </p>
                    </div>
                  </button>

                  <label className="p-6 bg-[#0D0F13] border border-[#2A303C] hover:border-[#FACC15] text-left space-y-3 cursor-pointer transition-colors block">
                    <div className="w-10 h-10 bg-[#171B24] border border-[#262B35] flex items-center justify-center text-[#FACC15]">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">Upload / Choose Photo</div>
                      <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                        Pick a photo from your computer or phone gallery, or open your mobile camera.
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileSelected}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {cameraError && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>{cameraError}</span>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 2: IDENTIFY WHAT YOU KNOW & WHAT YOU DON'T KNOW           */}
          {/* ============================================================== */}
          {step === 2 && capturedPhotoUrl && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left: Photo with optional tap-to-mark pins */}
              <div className="md:col-span-6 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#94A3B8]">Optional: tap on the photo to mark a spot</span>
                  {userMarkers.length > 0 && (
                    <button
                      onClick={() => setUserMarkers([])}
                      className="text-[#94A3B8] hover:text-white underline cursor-pointer"
                    >
                      Clear pins ({userMarkers.length})
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMarkerMode('unknown')}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] border cursor-pointer ${
                      markerMode === 'unknown'
                        ? 'bg-[#FACC15]/15 border-[#FACC15] text-[#FACC15] font-semibold'
                        : 'bg-[#0C0E12] border-[#262B35] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Tap: What is this?
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarkerMode('known')}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] border cursor-pointer ${
                      markerMode === 'known'
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-[#0C0E12] border-[#262B35] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tap: I know this
                  </button>
                </div>

                <div
                  onClick={handleImageClickAddMarker}
                  className="relative bg-black border border-[#2A303C] aspect-[4/3] overflow-hidden cursor-crosshair select-none"
                  title="Click anywhere on the photo to drop a pin"
                >
                  <img
                    src={capturedPhotoUrl}
                    alt="Captured board or part"
                    className="w-full h-full object-contain pointer-events-none"
                  />
                  {userMarkers.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUserMarkers((prev) => prev.filter((item) => item.id !== m.id));
                      }}
                      style={{ left: `${m.x}%`, top: `${m.y}%` }}
                      title="Click pin to remove"
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 font-mono text-[10px] font-bold flex items-center justify-center shadow-lg cursor-pointer ${
                        m.kind === 'known'
                          ? 'bg-emerald-500 border-white text-[#0B0C0E]'
                          : 'bg-[#FACC15] border-[#0B0C0E] text-[#0B0C0E]'
                      }`}
                    >
                      {m.kind === 'known' ? idx + 1 : '?'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right: Plain-English questions */}
              <div className="md:col-span-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-emerald-300">
                    1. What do you already recognize on it?
                  </label>
                  <p className="text-[11px] text-[#94A3B8]">
                    Name anything you already spot—like the USB port, big capacitors, or battery plug.
                    It is completely fine to leave this blank!
                  </p>
                  <textarea
                    rows={3}
                    value={userKnownText}
                    onChange={(e) => setUserKnownText(e.target.value)}
                    placeholder="Example: I know the silver USB-C port on the left and the two tall black capacitors..."
                    className="w-full px-3 py-2 bg-[#0C0E12] border border-[#2A303C] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#FACC15]">
                    2. What don&apos;t you know or want explained?
                  </label>
                  <p className="text-[11px] text-[#94A3B8]">
                    Ask about any mystery chip, scorched part, tiny square component, or how the board works.
                  </p>
                  <textarea
                    rows={3}
                    value={userUnknownText}
                    onChange={(e) => setUserUnknownText(e.target.value)}
                    placeholder="Example: What is the 8-pin black chip near the middle, and what is that small 3-legged part beside it?"
                    className="w-full px-3 py-2 bg-[#0C0E12] border border-[#2A303C] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 3: EXPLAINED, LABELED PHOTO & REPLACEMENT PURCHASE LINKS  */}
          {/* ============================================================== */}
          {step === 3 && capturedPhotoUrl && (
            <div className="space-y-4">
              {analyzing ? (
                <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-40 h-28 bg-black border border-[#262B35] overflow-hidden">
                    <img
                      src={capturedPhotoUrl}
                      alt="Analyzing"
                      className="w-full h-full object-contain opacity-75"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-sm font-medium text-[#FACC15]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Labeling your photo &amp; writing plain-English explanations…</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] max-w-md">
                    Usually finishes in a few seconds. Looking for readable markings, explaining
                    unfamiliar parts, and preparing replacement part links.
                  </p>
                  <button
                    onClick={handleLabelManuallyNow}
                    className="px-3 py-1.5 border border-[#323948] text-xs text-[#CBD5E1] hover:border-[#FACC15] hover:text-white cursor-pointer"
                  >
                    Skip &amp; Label Manually Instead
                  </button>
                </div>
              ) : rejectedMessage ? (
                <div className="p-5 bg-rose-500/10 border border-rose-500/40 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Not an Electronic Part or Circuit Board</span>
                  </div>
                  <p className="text-xs text-rose-100 leading-relaxed">{rejectedMessage}</p>
                  <button
                    onClick={handleRetake}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Take Another Photo
                  </button>
                </div>
              ) : (
                <>
                  {analysisError && (
                    <div className="p-3 bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-center justify-between gap-3">
                      <span>{analysisError}</span>
                      <button
                        onClick={() => void runIdentifyAndExplain()}
                        className="px-2.5 py-1 border border-amber-400/50 text-amber-200 hover:bg-amber-500/20 shrink-0 cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {/* Top Grid: Labeled Photo + Callout Inspector */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    {/* Labeled Photo with Numbered Pins */}
                    <div className="md:col-span-7 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-[#CBD5E1] flex items-center gap-1.5">
                          <Cpu className="w-3.5 h-3.5 text-[#FACC15]" />
                          {customName || 'Identified Item'}
                          <span className="text-[#64748B]">
                            ({itemKind === 'pcb' ? 'PCB Board' : 'Single Part'} · {confidence})
                          </span>
                        </span>
                        <div className="flex items-center gap-3 text-[10px]">
                          <span className="flex items-center gap-1 text-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-400" /> You knew
                          </span>
                          <span className="flex items-center gap-1 text-[#FACC15]">
                            <span className="w-2 h-2 rounded-full bg-[#FACC15]" /> Explained
                          </span>
                        </div>
                      </div>

                      <div className="relative bg-black border border-[#2A303C] aspect-[4/3] overflow-hidden">
                        <img
                          src={capturedPhotoUrl}
                          alt={customName || 'Labeled photo'}
                          className="w-full h-full object-contain"
                        />
                        {labeledSpots.map((spot, idx) => {
                          const isSelected = selectedSpot?.id === spot.id;
                          return (
                            <button
                              key={spot.id}
                              type="button"
                              onClick={() => setSelectedSpotId(spot.id)}
                              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                              title={`${idx + 1}. ${spot.label}`}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 font-mono text-[10px] font-bold flex items-center justify-center transition-transform cursor-pointer ${
                                spot.knownByUser
                                  ? 'bg-emerald-500 border-white text-[#0B0C0E]'
                                  : 'bg-[#FACC15] border-[#0B0C0E] text-[#0B0C0E]'
                              } ${isSelected ? 'scale-125 ring-2 ring-white/80 z-10' : ''}`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Spot Callout Detail + Buy Links for that spot */}
                      {selectedSpot && (
                        <div className="p-3 bg-[#0D0F13] border border-[#262B35] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                              <span className="text-xs font-semibold text-white truncate">
                                {selectedSpot.label}
                              </span>
                              {selectedSpot.partNumber && selectedSpot.partNumber !== 'Unverified' && (
                                <span className="font-mono text-[10px] text-[#94A3B8] shrink-0">
                                  {selectedSpot.partNumber}
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-mono shrink-0 ${
                                selectedSpot.knownByUser ? 'text-emerald-400' : 'text-[#FACC15]'
                              }`}
                            >
                              {selectedSpot.knownByUser ? 'Already recognized' : 'Newly explained'}
                            </span>
                          </div>
                          <p className="text-xs text-[#CBD5E1] leading-relaxed">
                            {selectedSpot.role}
                          </p>
                          {selectedSpotSuppliers.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[10px] text-[#94A3B8] mr-1">
                                Buy this part:
                              </span>
                              {selectedSpotSuppliers.map((sup) => (
                                <a
                                  key={sup.supplierName}
                                  href={sup.searchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#171B24] border border-[#2E3545] hover:border-[#FACC15] text-[10px] text-[#E2E8F0] hover:text-[#FACC15]"
                                >
                                  {sup.supplierName}
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right Column: Labeled Parts List & Plain-English Explanations */}
                    <div className="md:col-span-5 space-y-3">
                      {knownFeedback && (
                        <div className="p-3 bg-emerald-500/8 border border-emerald-500/30 space-y-1">
                          <div className="text-[11px] font-mono text-emerald-300">
                            What You Already Knew
                          </div>
                          <p className="text-xs text-[#E2E8F0] leading-relaxed">{knownFeedback}</p>
                        </div>
                      )}

                      <div className="p-3 bg-[#0D0F13] border border-[#262B35] space-y-1">
                        <div className="text-[11px] font-mono text-[#FACC15]">
                          What You Didn&apos;t Know — Explained
                        </div>
                        <p className="text-xs text-[#E2E8F0] leading-relaxed">
                          {unknownExplanation || summary || 'Ready to save to your inventory.'}
                        </p>
                        {limitationsNote && (
                          <p className="text-[11px] text-[#94A3B8] pt-1 border-t border-[#1E232E]">
                            Note: {limitationsNote}
                          </p>
                        )}
                      </div>

                      {labeledSpots.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[11px] font-mono text-[#94A3B8]">
                            Labeled Spots ({labeledSpots.length}) — click to inspect
                          </div>
                          <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                            {labeledSpots.map((spot, idx) => {
                              const active = selectedSpot?.id === spot.id;
                              return (
                                <button
                                  key={spot.id}
                                  type="button"
                                  onClick={() => setSelectedSpotId(spot.id)}
                                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left border cursor-pointer ${
                                    active
                                      ? 'bg-[#1A1F2A] border-[#FACC15] text-white'
                                      : 'bg-[#0D0F13] border-[#222732] text-[#CBD5E1] hover:border-[#3A4254]'
                                  }`}
                                >
                                  <span
                                    className={`w-4 h-4 rounded-full font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                      spot.knownByUser
                                        ? 'bg-emerald-500 text-[#0B0C0E]'
                                        : 'bg-[#FACC15] text-[#0B0C0E]'
                                    }`}
                                  >
                                    {idx + 1}
                                  </span>
                                  <span className="text-xs truncate flex-1">{spot.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Where to Buy Replacement Parts (Main Uploaded Part / Board) */}
                  <div className="p-3.5 bg-[#0D0F13] border border-[#2A303C] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <ShoppingCart className="w-3.5 h-3.5 text-[#FACC15]" />
                        <span>Where to Buy Replacement Parts</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#94A3B8]">
                        Search: &ldquo;{replacementSearchQuery || customName}&rdquo; ({supplierRegion})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {primarySuppliers.map((sup) => (
                        <a
                          key={sup.supplierName}
                          href={sup.searchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#171B24] border border-[#323948] hover:border-[#FACC15] text-xs text-[#E2E8F0] hover:text-[#FACC15]"
                        >
                          <span>{sup.supplierName}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 4: CUSTOMIZE LABEL, WRITE NOTES & SAVE TO INVENTORY       */}
          {/* ============================================================== */}
          {step === 4 && capturedPhotoUrl && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 space-y-3">
                <div className="relative bg-black border border-[#2A303C] aspect-[4/3] overflow-hidden">
                  <img
                    src={capturedPhotoUrl}
                    alt={customName || 'Part preview'}
                    className="w-full h-full object-contain"
                  />
                  {labeledSpots.map((spot, idx) => (
                    <span
                      key={spot.id}
                      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border font-mono text-[9px] font-bold flex items-center justify-center ${
                        spot.knownByUser
                          ? 'bg-emerald-500 border-white text-[#0B0C0E]'
                          : 'bg-[#FACC15] border-[#0B0C0E] text-[#0B0C0E]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ))}
                </div>
                <div className="text-[11px] text-[#94A3B8] leading-relaxed">
                  Your labeled photo, explanation, replacement purchase links, and personal notes
                  will all be saved together under this part in your inventory.
                </div>
              </div>

              <div className="md:col-span-7 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94A3B8]">Name / Label in Inventory</span>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="e.g. 5V Regulator Board or 10k Resistor"
                      className="w-full px-3 py-1.5 bg-[#0C0E12] border border-[#2A303C] text-xs text-white focus:outline-none focus:border-[#FACC15]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94A3B8]">Photo Type</span>
                    <select
                      value={itemKind}
                      onChange={(e) => setItemKind(e.target.value === 'pcb' ? 'pcb' : 'part')}
                      className="w-full px-3 py-1.5 bg-[#0C0E12] border border-[#2A303C] text-xs text-white focus:outline-none focus:border-[#FACC15]"
                    >
                      <option value="part">Single Electronic Part</option>
                      <option value="pcb">Circuit Board (PCB)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94A3B8]">
                      Replacement Part Search Term
                    </span>
                    <input
                      type="text"
                      value={replacementSearchQuery}
                      onChange={(e) => setReplacementSearchQuery(e.target.value)}
                      placeholder="e.g. AMS1117-3.3 or 100uF 25V capacitor"
                      className="w-full px-3 py-1.5 bg-[#0C0E12] border border-[#2A303C] text-xs text-white font-mono focus:outline-none focus:border-[#FACC15]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#94A3B8]">
                      Circuit Workbench Behavior
                    </span>
                    <select
                      value={matchedTypeId}
                      onChange={(e) => setMatchedTypeId(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0C0E12] border border-[#2A303C] text-xs text-white focus:outline-none focus:border-[#FACC15]"
                    >
                      {COMPONENT_CATALOG.map((c) => (
                        <option key={c.typeId} value={c.typeId}>
                          {c.shortName} ({c.category})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[#FACC15] flex items-center gap-1.5 font-medium">
                    <StickyNote className="w-3.5 h-3.5" />
                    Your Notes for This Part (you can edit anytime in Inventory)
                  </span>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Write where this came from, measurements you took, or which replacement part you plan to order..."
                    className="w-full px-3 py-2 bg-[#0C0E12] border border-[#2A303C] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls — Clean One-Step Navigation */}
        <div className="px-5 py-3 bg-[#161920] border-t border-[#262B35] flex items-center justify-between gap-2">
          <div>
            {step === 1 && (
              <button
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
                className="px-3 py-1.5 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
            {step === 2 && (
              <button
                onClick={handleRetake}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#323948] text-xs text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake Photo
              </button>
            )}
            {step === 3 && (
              <button
                onClick={() => {
                  if (activeAbortRef.current) activeAbortRef.current.abort();
                  setAnalyzing(false);
                  setStep(2);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#323948] text-xs text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to What You Know
              </button>
            )}
            {step === 4 && (
              <button
                onClick={() => setStep(3)}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#323948] text-xs text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Labels &amp; Links
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 2 && (
              <button
                onClick={() => void runIdentifyAndExplain()}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
              >
                Next: Explain &amp; Label
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 3 && !analyzing && !rejectedMessage && (
              <button
                onClick={() => setStep(4)}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
              >
                Next: Add Notes &amp; Save
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 4 && (
              <button
                onClick={handleSaveToInventory}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Save to My Inventory
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
