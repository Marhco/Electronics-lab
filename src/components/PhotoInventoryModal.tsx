import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  Upload,
  X,
  RotateCcw,
  Check,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { COMPONENT_CATALOG, getComponentDef } from '../data/componentCatalog';
import { IdentificationConfidence, PhotoInventoryItem } from '../types/electronics';

interface PhotoInventoryModalProps {
  onAddPhotoItem: (item: PhotoInventoryItem) => void;
  onClose: () => void;
}

interface IdentifyPartResponse {
  isElectronicComponent?: boolean;
  rejectionReason?: string;
  matchedTypeId?: string;
  name?: string;
  category?: string;
  partNumber?: string;
  manufacturer?: string;
  packageType?: string;
  confidence?: IdentificationConfidence;
  summary?: string;
  limitationsNote?: string;
  detectedResistanceOhms?: number;
  detectedVoltageV?: number;
}

function compressImageDataUrl(sourceUrl: string, maxDim = 560): Promise<string> {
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
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => reject(new Error('Could not read the selected image.'));
    img.src = sourceUrl;
  });
}

export const PhotoInventoryModal: React.FC<PhotoInventoryModalProps> = ({
  onAddPhotoItem,
  onClose,
}) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);

  // Editable draft after photo capture
  const [customName, setCustomName] = useState('');
  const [matchedTypeId, setMatchedTypeId] = useState('resistor');
  const [partNumber, setPartNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [packageType, setPackageType] = useState('');
  const [confidence, setConfidence] = useState<IdentificationConfidence>('possible');
  const [summary, setSummary] = useState('');
  const [limitationsNote, setLimitationsNote] = useState('');
  const [detectedProps, setDetectedProps] = useState<Record<string, number | string | boolean>>({});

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
        setCameraError('Live camera is not available in this browser. Use "Take / Choose Photo" instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {
              // ignore autoplay restriction
            });
          }
        });
      } catch {
        setCameraError(
          'Camera access was blocked or no camera was detected. You can still take or choose a photo using the button below.'
        );
      }
    },
    [facingMode, stopCamera]
  );

  const applyManualFallback = (message: string) => {
    const fallbackDef = getComponentDef('resistor');
    setAnalysisError(message);
    setMatchedTypeId('resistor');
    setCustomName('My Photographed Part');
    setPartNumber('Unmarked');
    setManufacturer('Unknown');
    setPackageType(fallbackDef?.packageType ?? 'Standard');
    setConfidence('unknown');
    setSummary(fallbackDef?.summary ?? 'Electronic component added from user photo.');
    setLimitationsNote('Labeled manually by user.');
    setDetectedProps({});
  };

  const identifyPhoto = async (dataUrl: string) => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    setAnalyzing(true);
    setAnalysisError(null);
    setRejectedMessage(null);

    try {
      const resp = await fetch('/api/ai/identify-part', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
        }),
      });
      const rawText = await resp.text();
      let data: (IdentifyPartResponse & { error?: string }) = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          resp.ok
            ? 'Received an unexpected response from the server.'
            : `Server returned HTTP ${resp.status}.`
        );
      }

      if (!resp.ok) {
        throw new Error(data.error || 'Could not identify the component automatically.');
      }

      if (data.isElectronicComponent === false) {
        setRejectedMessage(
          data.rejectionReason ||
            'This photo does not appear to show an electronic component. Please take a clear photo of an electronic part such as a battery, resistor, LED, capacitor, switch, or microchip.'
        );
        return;
      }

      const validMatch =
        data.matchedTypeId && getComponentDef(data.matchedTypeId)
          ? data.matchedTypeId
          : 'resistor';
      const def = getComponentDef(validMatch);

      setMatchedTypeId(validMatch);
      setCustomName(data.name?.trim() || def?.shortName || 'Photographed Component');
      setPartNumber(data.partNumber?.trim() || def?.partNumber || 'Unmarked');
      setManufacturer(data.manufacturer?.trim() || def?.manufacturer || 'Unknown');
      setPackageType(data.packageType?.trim() || def?.packageType || 'Standard');
      setConfidence(
        data.confidence === 'confirmed' ||
          data.confidence === 'probable' ||
          data.confidence === 'possible' ||
          data.confidence === 'unknown'
          ? data.confidence
          : 'possible'
      );
      setSummary(data.summary?.trim() || def?.summary || 'Electronic component added from photo.');
      setLimitationsNote(data.limitationsNote?.trim() || '');

      const overrides: Record<string, number | string | boolean> = {};
      if (
        (validMatch === 'resistor' || validMatch === 'smd_resistor') &&
        typeof data.detectedResistanceOhms === 'number' &&
        data.detectedResistanceOhms > 0
      ) {
        overrides.resistance = data.detectedResistanceOhms;
      }
      if (
        (validMatch === 'battery_9v' ||
          validMatch === 'battery_18650' ||
          validMatch === 'bench_psu') &&
        typeof data.detectedVoltageV === 'number' &&
        data.detectedVoltageV > 0 &&
        data.detectedVoltageV <= 48
      ) {
        overrides.voltage = data.detectedVoltageV;
      }
      setDetectedProps(overrides);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        applyManualFallback(
          'Photo identification took too long and was stopped. You can pick the part type manually below or retake the photo.'
        );
      } else {
        applyManualFallback(
          err instanceof Error
            ? `${err.message} You can still label the electronic part you photographed below.`
            : 'Automatic identification failed. You can still label the electronic part below.'
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      setAnalyzing(false);
    }
  };

  const handleCaptureFromVideo = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const rawUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    const compressed = await compressImageDataUrl(rawUrl, 560);
    setCapturedPhotoUrl(compressed);
    await identifyPhoto(compressed);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    setCameraError(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setCameraError('Could not read the selected photo file. Please try a JPG or PNG image.');
    };
    reader.onload = async () => {
      try {
        const compressed = await compressImageDataUrl(String(reader.result ?? ''), 560);
        setCapturedPhotoUrl(compressed);
        await identifyPhoto(compressed);
      } catch (err) {
        setCameraError(err instanceof Error ? err.message : 'Failed to load photo.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRetake = () => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    setAnalyzing(false);
    setCapturedPhotoUrl(null);
    setRejectedMessage(null);
    setAnalysisError(null);
    setCustomName('');
    setDetectedProps({});
  };

  const handleSave = () => {
    if (!capturedPhotoUrl || rejectedMessage) return;
    const def = getComponentDef(matchedTypeId);
    const item: PhotoInventoryItem = {
      id: `photo_inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      matchedTypeId,
      customName: customName.trim() || def?.shortName || 'Photographed Part',
      category: def?.category ?? 'Passive Components',
      partNumber: partNumber.trim() || def?.partNumber || 'Unmarked',
      manufacturer: manufacturer.trim() || def?.manufacturer || 'Unknown',
      packageType: packageType.trim() || def?.packageType || 'Standard',
      confidence,
      summary: summary.trim() || def?.summary || 'Electronic component captured by photo.',
      photoDataUrl: capturedPhotoUrl,
      capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      detectedProps: Object.keys(detectedProps).length > 0 ? detectedProps : undefined,
      limitationsNote: limitationsNote || undefined,
    };
    onAddPhotoItem(item);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[#121419] border border-[#2C3340] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#161920] border-b border-[#262B35] flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#FACC15]" />
              <h2 className="text-base font-semibold text-white">
                Take a Picture to Add to Your Inventory
              </h2>
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Your inventory only holds real electronic parts you take pictures of. Snap a clear
              photo of a battery, resistor, LED, switch, or microchip.
            </p>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 text-[#94A3B8] hover:text-white cursor-pointer"
            aria-label="Close camera modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!capturedPhotoUrl ? (
            <div className="space-y-4">
              {/* Live Camera Viewport */}
              {cameraActive ? (
                <div className="space-y-3">
                  <div className="relative bg-black border border-[#2C3340] aspect-video overflow-hidden flex items-center justify-center">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-6 border border-[#FACC15]/50 pointer-events-none" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        const next = facingMode === 'environment' ? 'user' : 'environment';
                        setFacingMode(next);
                        startCamera(next);
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 border border-[#323948] text-xs text-[#CBD5E1] hover:border-[#FACC15] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Flip Camera
                    </button>
                    <button
                      onClick={handleCaptureFromVideo}
                      className="flex items-center gap-2 px-6 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Take Picture
                    </button>
                    <button
                      onClick={stopCamera}
                      className="px-3 py-2 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 bg-[#0D0F13] border border-[#262B35] text-center space-y-5">
                  <div className="w-12 h-12 mx-auto bg-[#171B24] border border-[#2C3340] flex items-center justify-center text-[#FACC15]">
                    <Camera className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <h3 className="text-sm font-semibold text-white">
                      Photograph an Electronic Part
                    </h3>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">
                      Place one component on a plain, well-lit surface so markings or color bands
                      are easy to see.
                    </p>
                  </div>

                  {cameraError && (
                    <div className="p-3 bg-amber-950/20 border border-amber-500/40 text-xs text-amber-200 max-w-md mx-auto">
                      {cameraError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      onClick={() => startCamera('environment')}
                      className="flex items-center gap-2 px-5 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Open Camera
                    </button>

                    <label className="flex items-center gap-2 px-5 py-2.5 border border-[#323948] hover:border-[#FACC15] text-xs font-medium text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer">
                      <Upload className="w-4 h-4" />
                      Take / Choose Photo File
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFileSelected}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Photo Preview + Recognition Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div className="bg-[#0B0C0E] border border-[#262B35] overflow-hidden">
                  <img
                    src={capturedPhotoUrl}
                    alt="Captured electronic component"
                    className="w-full h-52 object-contain bg-black"
                  />
                </div>

                <div className="space-y-3 text-xs">
                  {analyzing ? (
                    <div className="p-5 bg-[#161920] border border-[#262B35] flex flex-col items-center justify-center text-center gap-2.5 h-52">
                      <Loader2 className="w-6 h-6 text-[#FACC15] animate-spin" />
                      <div className="font-medium text-white">Identifying your photo…</div>
                      <p className="text-[11px] text-[#94A3B8]">
                        Checking component type, markings, and electrical values.
                      </p>
                      <button
                        onClick={() => {
                          if (activeAbortRef.current) {
                            activeAbortRef.current.abort();
                          }
                        }}
                        className="mt-1 px-3 py-1 border border-[#323948] text-[11px] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
                      >
                        Label Manually Instead
                      </button>
                    </div>
                  ) : rejectedMessage ? (
                    <div className="p-4 bg-rose-950/25 border border-rose-500/50 space-y-2.5">
                      <div className="flex items-center gap-2 text-rose-300 font-semibold">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Not an Electronic Component
                      </div>
                      <p className="text-[#E2E8F0] leading-relaxed">{rejectedMessage}</p>
                      <button
                        onClick={handleRetake}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-[#FACC15] text-[#0B0C0E] font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Take Another Photo
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {analysisError && (
                        <div className="p-2.5 bg-amber-950/20 border border-amber-500/40 text-[11px] text-amber-200">
                          {analysisError}
                        </div>
                      )}

                      <div>
                        <label className="text-[11px] text-[#94A3B8] block mb-1">
                          Part Name in Your Inventory
                        </label>
                        <input
                          type="text"
                          value={customName}
                          onChange={(e) => setCustomName(e.target.value)}
                          className="w-full px-3 py-1.5 bg-[#0B0C0E] border border-[#2C3340] text-xs text-white focus:outline-none focus:border-[#FACC15]"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-[#94A3B8] block mb-1">
                          Circuit Behavior Type
                        </label>
                        <select
                          value={matchedTypeId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setMatchedTypeId(nextId);
                            const def = getComponentDef(nextId);
                            if (def && !customName.trim()) {
                              setCustomName(def.shortName);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 bg-[#0B0C0E] border border-[#2C3340] text-xs text-white focus:outline-none focus:border-[#FACC15]"
                        >
                          {COMPONENT_CATALOG.map((c) => (
                            <option key={c.typeId} value={c.typeId}>
                              {c.shortName} ({c.category})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="text-[11px] text-[#94A3B8] space-y-1 pt-1 border-t border-[#232833]">
                        <div>
                          Confidence:{' '}
                          <span className="font-mono text-[#FACC15]">{confidence}</span>
                          {partNumber ? ` · Marking: ${partNumber}` : ''}
                        </div>
                        {summary && <p className="text-[#CBD5E1] leading-relaxed">{summary}</p>}
                        {limitationsNote && (
                          <p className="text-[#64748B] italic leading-relaxed">{limitationsNote}</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#161920] border-t border-[#262B35] flex items-center justify-between gap-3">
          {capturedPhotoUrl ? (
            <>
              <button
                onClick={handleRetake}
                disabled={analyzing}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-[#323948] text-xs text-[#CBD5E1] hover:border-[#FACC15] disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake Photo
              </button>
              <button
                onClick={handleSave}
                disabled={analyzing || Boolean(rejectedMessage)}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-40 text-[#0B0C0E] text-xs font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Save to My Inventory
              </button>
            </>
          ) : (
            <span className="text-xs text-[#94A3B8]">
              Only items you photograph are added to your Component Inventory.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
