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
  step: number; // 0 = Welcome, 1..5 = Guided Steps
  onSetStep: (step: number) => void;
  onDismiss: () => void;
  inventoryCount: number;
  placedCount: number;
  wireCount: number;
  hasTested: boolean;
  onOpenCameraModal: () => void;
}

const TOTAL_GUIDED_STEPS = 5;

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
  // Step 0: Friendly centered welcome card on the clean empty workbench
  if (step === 0) {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center p-6 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-xl bg-[#121419]/98 border border-[#323948] shadow-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-[#FACC15]">Fresh Start · Beginner Guide</div>
              <h2 className="text-xl font-semibold text-white text-balance leading-snug">
                Welcome to Electronics Lab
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
            Your workbench and parts inventory start completely empty. You build your personal
            inventory by <strong className="text-white">taking pictures of real electronic parts</strong>{' '}
            you have on hand—then place them on the bench, connect wires, and test your circuit.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-3 bg-[#0D0F13] border border-[#232833] space-y-1">
              <div className="text-xs font-mono text-[#FACC15]">01. Snap Parts</div>
              <div className="text-xs text-[#94A3B8] leading-relaxed">
                Take a photo of any electronic part to add it to your inventory.
              </div>
            </div>
            <div className="p-3 bg-[#0D0F13] border border-[#232833] space-y-1">
              <div className="text-xs font-mono text-[#FACC15]">02. Wire Freely</div>
              <div className="text-xs text-[#94A3B8] leading-relaxed">
                Drop your photographed parts on the bench and click pins to connect wires.
              </div>
            </div>
            <div className="p-3 bg-[#0D0F13] border border-[#232833] space-y-1">
              <div className="text-xs font-mono text-[#FACC15]">03. Start Test</div>
              <div className="text-xs text-[#94A3B8] leading-relaxed">
                Press Start Test whenever you are ready to power it on.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#232833]">
            <button
              onClick={onDismiss}
              className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Skip for now — I will explore on my own
            </button>
            <button
              onClick={() => onSetStep(1)}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Start Tutorial
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Steps 1–5: Non-blocking floating guide docked at top-right of canvas
  const step1Done = inventoryCount >= 1;
  const step2Done = placedCount >= 1;
  const step3Done = wireCount >= 1;
  const step4Done = hasTested;

  return (
    <div className="absolute top-12 right-4 z-30 w-[340px] max-w-[calc(100%-2rem)] bg-[#121419]/98 border border-[#FACC15]/60 shadow-2xl text-xs">
      {/* Step Header */}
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
          title="Close tutorial (you can reopen it anytime)"
          aria-label="Close tutorial"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Step Body */}
      <div className="p-4 space-y-3">
        {step === 1 && (
          <>
            <h3 className="text-sm font-semibold text-white">Take a Picture of Your First Part</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Your <strong className="text-white">Component Inventory</strong> on the left only
              stores electronic parts you photograph. Snap a picture of a real battery, resistor,
              LED, switch, or chip to identify and add it.
            </p>
            <div className="pt-1">
              <button
                onClick={onOpenCameraModal}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-bold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Take / Upload Photo of a Part
              </button>
            </div>
            {step1Done && (
              <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {inventoryCount} photographed {inventoryCount === 1 ? 'part' : 'parts'} saved in
                  inventory
                </span>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h3 className="text-sm font-semibold text-white">Place Parts on the Workbench</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Click (or drag) any photographed part in your{' '}
              <strong className="text-white">Inventory</strong> on the left to drop it onto the dark
              workbench. You can photograph as many parts as you need.
            </p>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              Tip: Drag any part to move it. Click a part and press{' '}
              <span className="font-mono text-white">R</span> to rotate it.
            </p>
            <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
              <span className="text-[#94A3B8]">Parts on workbench:</span>
              <span className={step2Done ? 'text-emerald-400' : 'text-[#FACC15]'}>
                {placedCount} placed
              </span>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h3 className="text-sm font-semibold text-white">Connect Them with Wires</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Every part has small round circles called <strong className="text-white">pins</strong>.
              Click one pin, then click a pin on another part to connect a wire.
            </p>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              Connect your parts in a complete loop from power (+) through your parts and back to
              power (−). The lab never interrupts you while you experiment.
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
            <h3 className="text-sm font-semibold text-white">Press START TEST</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Power stays off while you build. When you&apos;re ready to see what your circuit does,
              press the bright yellow{' '}
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#FACC15]">
                <Play className="w-3 h-3 fill-current" /> START TEST
              </span>{' '}
              button at the bottom left.
            </p>
            {step4Done ? (
              <div className="flex items-center gap-1.5 text-emerald-400 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Test run complete! Check the bottom panel to see your results.</span>
              </div>
            ) : (
              <p className="text-[11px] text-[#94A3B8]">
                If something isn&apos;t wired right, the Test Report will show what happened so you
                can adjust it and try again.
              </p>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <h3 className="text-sm font-semibold text-white">You&apos;re Ready to Build!</h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              Here are a few quick things you can explore anytime:
            </p>
            <ul className="space-y-1.5 text-[11px] text-[#CBD5E1] leading-relaxed">
              <li>
                <strong className="text-[#FACC15]">Take Photo</strong> in your left Inventory
                whenever you want to scan and add another real electronic part.
              </li>
              <li>
                <strong className="text-[#FACC15]">Hover any part</strong> on the bench to instantly
                see what it does and how to test it.
              </li>
              <li>
                <strong className="text-[#FACC15]">Motherboard Explorer</strong> lets you inspect
                circuit boards or upload photos of your own devices.
              </li>
              <li>
                <strong className="text-[#FACC15]">Repair Laboratory &amp; Encyclopedia</strong>{' '}
                help you look up specs and practice fixing faults.
              </li>
            </ul>
          </>
        )}
      </div>

      {/* Step Footer Navigation */}
      <div className="px-4 py-2.5 bg-[#15181F] border-t border-[#232833] flex items-center justify-between gap-2">
        <button
          onClick={() => onSetStep(Math.max(0, step - 1))}
          className="flex items-center gap-1 px-2.5 py-1 text-[#94A3B8] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-3 h-3" />
          Back
        </button>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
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
