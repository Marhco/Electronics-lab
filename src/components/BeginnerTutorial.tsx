import React from 'react';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  X,
  Camera,
  Play,
  Compass,
} from 'lucide-react';

export interface BeginnerTutorialProps {
  step: number; // 0 = Welcome (Step 1 Focus), 1..4 = Guided Steps
  onSetStep: (step: number) => void;
  onDismiss: () => void;
  inventoryCount: number;
  placedCount: number;
  wireCount: number;
  hasTested: boolean;
  onOpenCameraModal: () => void;
}

const TOTAL_GUIDED_STEPS = 4;

export const BeginnerTutorial: React.FC<BeginnerTutorialProps> = ({
  step,
  onSetStep,
  onDismiss,
  inventoryCount,
  placedCount,
  wireCount,
  hasTested,
  onOpenCameraModal,
}) => {
  // Step 0: Calm, focused one-step-at-a-time starting card
  if (step === 0) {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center p-6 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-lg bg-[#121419]/98 border border-[#323948] shadow-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#FACC15]">Step 1 · Start With One Photo</div>
              <h2 className="text-xl font-semibold text-white text-balance leading-snug">
                Take a Photo of Any PCB Board or Part You Have
              </h2>
            </div>
            <button
              onClick={onDismiss}
              className="p-1 text-[#64748B] hover:text-white cursor-pointer"
              title="Close guide"
              aria-label="Close guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            Let&apos;s go one step at a time. Start by snapping or uploading a photo of any circuit
            board or electronic component in front of you.
          </p>

          <ol className="space-y-2 text-xs text-[#CBD5E1] border-t border-b border-[#232833] py-3.5">
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-[#FACC15] shrink-0">01</span>
              <span>Take or upload a photo of any PCB board or part.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-[#FACC15] shrink-0">02</span>
              <span>Tell us what you already recognize on it—and what you don&apos;t.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-[#FACC15] shrink-0">03</span>
              <span>
                Get clear labels, plain-English explanations, links to buy replacement parts, and
                your own notes saved under every part in your inventory.
              </span>
            </li>
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              onClick={onDismiss}
              className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Skip for now
            </button>
            <button
              onClick={() => {
                onSetStep(1);
                onOpenCameraModal();
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Take / Upload Your First Photo
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Steps 1–4: Lightweight, non-blocking floating guide
  const step1Done = inventoryCount >= 1;
  const step2Done = placedCount >= 1;
  const step3Done = wireCount >= 1;
  const step4Done = hasTested;

  return (
    <div className="absolute top-12 right-4 z-30 w-[330px] max-w-[calc(100%-2rem)] bg-[#121419]/98 border border-[#FACC15]/60 shadow-2xl text-xs">
      <div className="px-4 py-2.5 bg-[#171B24] border-b border-[#262B35] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] text-[#FACC15]">
          <Compass className="w-3.5 h-3.5" />
          <span>
            Step {step} of {TOTAL_GUIDED_STEPS}
          </span>
        </div>
        <button
          onClick={onDismiss}
          className="text-[#94A3B8] hover:text-white cursor-pointer"
          title="Close guide"
          aria-label="Close guide"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3">
        {step === 1 && (
          <>
            <h3 className="text-sm font-semibold text-white">
              Photo a PCB Board or Part
            </h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Take or upload a photo, share what you already know vs. what you don&apos;t, and save
              it with labels, replacement links, and notes.
            </p>
            <button
              onClick={onOpenCameraModal}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-bold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Take / Upload Photo
            </button>
            {step1Done && (
              <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {inventoryCount} {inventoryCount === 1 ? 'item' : 'items'} saved in My Photo
                  Inventory
                </span>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h3 className="text-sm font-semibold text-white">
              Review Labels, Buy Links &amp; Notes
            </h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              In <strong className="text-white">My Photo Inventory</strong> on the left, click{' '}
              <strong className="text-white">Labels &amp; Buy</strong> to inspect the labeled spots
              and open replacement part links, or write your own notes right underneath any part.
            </p>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              When you&apos;re ready to experiment with a circuit, click{' '}
              <strong className="text-white">Place</strong> on a part to add it to the workbench.
            </p>
            <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
              <span className="text-[#94A3B8]">Parts placed on bench:</span>
              <span className={step2Done ? 'text-emerald-400' : 'text-[#FACC15]'}>
                {placedCount} placed
              </span>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h3 className="text-sm font-semibold text-white">Connect Wires Freely</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Click any pin circle on one part, then click a pin on another part to connect a wire.
              You can experiment freely—the lab never interrupts while you build.
            </p>
            <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
              <span className="text-[#94A3B8]">Wires connected:</span>
              <span className={step3Done ? 'text-emerald-400' : 'text-[#FACC15]'}>
                {wireCount} wires
              </span>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h3 className="text-sm font-semibold text-white">Press START TEST When Ready</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Whenever you want to power on and test your circuit, press{' '}
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#FACC15]">
                <Play className="w-3 h-3 fill-current" /> START TEST
              </span>{' '}
              at the bottom left.
            </p>
            {step4Done ? (
              <div className="flex items-center gap-1.5 text-emerald-400 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Test complete! Review your results in the bottom panel.</span>
              </div>
            ) : (
              <p className="text-[11px] text-[#94A3B8]">
                Power stays off until you press START TEST.
              </p>
            )}
          </>
        )}
      </div>

      <div className="px-4 py-2.5 bg-[#15181F] border-t border-[#232833] flex items-center justify-between gap-2">
        <button
          onClick={() => onSetStep(Math.max(0, step - 1))}
          className="flex items-center gap-1 px-2.5 py-1 text-[#94A3B8] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-3 h-3" />
          Back
        </button>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <span
              key={n}
              className={`h-1.5 transition-all ${
                n === step
                  ? 'w-5 bg-[#FACC15]'
                  : n < step
                  ? 'w-2 bg-[#FACC15]/50'
                  : 'w-2 bg-[#2B3240]'
              }`}
            />
          ))}
        </div>

        {step < TOTAL_GUIDED_STEPS ? (
          <button
            onClick={() => onSetStep(step + 1)}
            className="flex items-center gap-1 px-3 py-1 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer"
          >
            Next
            <ArrowRight className="w-3 h-3" />
          </button>
        ) : (
          <button
            onClick={onDismiss}
            className="px-3 py-1 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer"
          >
            Finish
          </button>
        )}
      </div>
    </div>
  );
};
