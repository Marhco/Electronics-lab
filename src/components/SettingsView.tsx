import React from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import { AppSettings } from '../types/electronics';

interface SettingsViewProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  aiConfigured: boolean | null;
  onReplayTutorial: () => void;
  onResetFreshStart: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  setSettings,
  aiConfigured,
  onReplayTutorial,
  onResetFreshStart,
}) => {
  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0E] p-6">
      <div className="max-w-3xl mx-auto space-y-6 text-xs">
        <div className="pb-4 border-b border-[#262B35]">
          <h1 className="text-xl font-semibold text-white">Workbench Settings</h1>
          <p className="text-[#94A3B8] mt-1">
            Configure CAD workspace snapping, default schematic presentation, and regional component distributor preferences.
          </p>
        </div>

        {/* Beginner Tutorial & Fresh Start */}
        <div className="bg-[#121419] border border-[#262B35] divide-y divide-[#232833]">
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Beginner Step-by-Step Tutorial</div>
              <div className="text-[#94A3B8] mt-0.5">
                Walk through photographing your electronic parts, wiring a circuit, and testing from the beginning.
              </div>
            </div>
            <button
              onClick={onReplayTutorial}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              Start Tutorial
            </button>
          </div>
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Reset to Fresh Start</div>
              <div className="text-[#94A3B8] mt-0.5">
                Clear all photographed parts from your inventory, reset the workbench to blank, and restart the tutorial.
              </div>
            </div>
            <button
              onClick={onResetFreshStart}
              className="flex items-center gap-1.5 px-4 py-2 border border-rose-500/50 text-rose-300 hover:bg-rose-950/30 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Fresh Start Reset
            </button>
          </div>
        </div>

        {/* Workspace Settings */}
        <div className="bg-[#121419] border border-[#262B35] divide-y divide-[#232833]">
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Show Technical Grid</div>
              <div className="text-[#94A3B8] mt-0.5">Display precision dot matrix across the Circuit Builder canvas.</div>
            </div>
            <button
              onClick={() => setSettings((s) => ({ ...s, gridVisible: !s.gridVisible }))}
              className={`px-3.5 py-1.5 font-mono border cursor-pointer ${
                settings.gridVisible
                  ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                  : 'bg-[#161920] text-[#94A3B8] border-[#323948]'
              }`}
            >
              {settings.gridVisible ? 'ENABLED' : 'HIDDEN'}
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Snap Components &amp; Wire Bends to Grid</div>
              <div className="text-[#94A3B8] mt-0.5">Align placed components and wire waypoints to uniform grid intervals.</div>
            </div>
            <button
              onClick={() => setSettings((s) => ({ ...s, snapToGrid: !s.snapToGrid }))}
              className={`px-3.5 py-1.5 font-mono border cursor-pointer ${
                settings.snapToGrid
                  ? 'bg-[#FACC15] text-[#0B0C0E] border-[#FACC15] font-semibold'
                  : 'bg-[#161920] text-[#94A3B8] border-[#323948]'
              }`}
            >
              {settings.snapToGrid ? 'ON' : 'FREE'}
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Grid Spacing Pitch</div>
              <div className="text-[#94A3B8] mt-0.5">Canvas pixel pitch for component and wire alignment.</div>
            </div>
            <select
              value={settings.gridSize}
              onChange={(e) => setSettings((s) => ({ ...s, gridSize: Number(e.target.value) }))}
              className="px-3 py-1.5 bg-[#0B0C0E] border border-[#323948] font-mono text-white"
            >
              <option value={10}>10 px (Fine)</option>
              <option value={20}>20 px (Standard)</option>
              <option value={25}>25 px (Coarse)</option>
            </select>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Default Component Rendering Mode</div>
              <div className="text-[#94A3B8] mt-0.5">Choose whether new sessions open in Realistic physical package view or IEEE Schematic view.</div>
            </div>
            <select
              value={settings.defaultViewMode}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  defaultViewMode: e.target.value as 'realistic' | 'schematic',
                }))
              }
              className="px-3 py-1.5 bg-[#0B0C0E] border border-[#323948] text-white"
            >
              <option value="realistic">Realistic Physical Packages</option>
              <option value="schematic">Schematic Symbols</option>
            </select>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Preferred Supplier Region &amp; Currency</div>
              <div className="text-[#94A3B8] mt-0.5">Prioritize verified distributor search links (DigiKey, Mouser, Newark, Arrow, RS).</div>
            </div>
            <select
              value={settings.preferredSupplierRegion}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  preferredSupplierRegion: e.target.value as 'CA' | 'US' | 'UK',
                }))
              }
              className="px-3 py-1.5 bg-[#0B0C0E] border border-[#323948] text-white"
            >
              <option value="CA">Canada (CAD — DigiKey.ca / Mouser.ca)</option>
              <option value="US">United States (USD)</option>
              <option value="UK">United Kingdom (GBP)</option>
            </select>
          </div>
        </div>

        {/* Simulation & Architecture Transparency */}
        <div className="bg-[#121419] border border-[#262B35] p-4 space-y-2.5">
          <div className="font-semibold text-white">Engine Capabilities &amp; Transparent Boundaries</div>
          <ul className="space-y-1.5 text-[#CBD5E1] leading-relaxed">
            <li>
              <strong className="text-[#FACC15]">Deterministic Electrical Solver:</strong> DC circuits, series/parallel resistors, nonlinear diodes/LEDs, fuses, relays, motors, potentiometers, and DMM resistance/continuity are solved numerically via Modified Nodal Analysis (MNA) — never guessed by an AI model.
            </li>
            <li>
              <strong className="text-[#FACC15]">Delayed-Feedback Rule:</strong> No correctness warnings, error badges, or wiring nudges appear until you press <span className="font-mono text-white">START TEST</span>.
            </li>
            <li>
              <strong className="text-[#FACC15]">AI Electronics Assistant &amp; Board Vision:</strong>{' '}
              {aiConfigured === null
                ? 'Checking server integration…'
                : aiConfigured
                ? 'Server-side Gemini integration active for contextual Q&A and uploaded PCB photograph analysis.'
                : 'Server-side AI integration is currently unconfigured; deterministic simulation, encyclopedia, motherboards, and repair lab remain fully operational.'}
            </li>
            <li>
              <strong className="text-[#FACC15]">Persistence:</strong> Projects save automatically to local browser storage (`localStorage`) with portable JSON, CSV BOM, and SVG export.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
