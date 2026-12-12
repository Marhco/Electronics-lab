import React from 'react';
import {
  Compass,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
} from 'lucide-react';
import {
  AppSettings,
  EntitlementTesterPreset,
  FeatureKey,
  ModuleId,
} from '../types/electronics';
import { DEFAULT_FEATURE_POLICY } from '../entitlements/entitlementConfig';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { getEffectiveFeatureTier } from '../entitlements/entitlementResolver';

interface SettingsViewProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  aiConfigured: boolean | null;
  onReplayTutorial: () => void;
  onResetFreshStart: () => void;
  onOpenMarketplace: (highlightModule?: ModuleId) => void;
}

const TESTER_PRESETS: {
  id: EntitlementTesterPreset;
  label: string;
  note: string;
}[] = [
  { id: 'free', label: 'Free Core Only', note: 'All paid modules in Preview mode' },
  { id: 'repair_one_time', label: 'Repair Lab (One-Time)', note: 'Unlocks Repair Lab only' },
  { id: 'mechanical_one_time', label: 'Mechanical Lab (One-Time)', note: 'Unlocks Mechanical Lab only' },
  { id: 'pro_one_time', label: 'Engineering Pro (One-Time)', note: 'Unlocks Pro tools only' },
  { id: 'all_access_active', label: 'All Access (Active)', note: 'Unlocks every module' },
  { id: 'trial_7d', label: '7-Day Free Trial', note: 'Temporary All Access trial' },
  { id: 'promo_active', label: 'Promotional Access', note: '30-day promo grant' },
  { id: 'educational_active', label: 'Educational Licence', note: 'School/STEM All Access seat' },
  {
    id: 'expired_subscription',
    label: 'Expired Subscription',
    note: 'Verifies paid tools lock while projects stay 100% accessible',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  setSettings,
  aiConfigured,
  onReplayTutorial,
  onResetFreshStart,
  onOpenMarketplace,
}) => {
  const {
    grants,
    activeGrants,
    expiredGrants,
    policyOverrides,
    hasAllAccess,
    hasExpiredOnly,
    applyTesterPreset,
    setFeatureTierOverride,
    resetPolicyOverrides,
  } = useEntitlements();

  const isPresetSelected = (presetId: EntitlementTesterPreset): boolean => {
    if (presetId === 'free') return grants.length === 0;
    const expectedGrantIdMap: Record<Exclude<EntitlementTesterPreset, 'free'>, string> = {
      repair_one_time: 'sim_repair_one_time',
      mechanical_one_time: 'sim_mechanical_one_time',
      pro_one_time: 'sim_pro_one_time',
      all_access_active: 'sim_all_access',
      trial_7d: 'sim_trial_7d',
      promo_active: 'sim_promo',
      educational_active: 'sim_edu',
      expired_subscription: 'sim_expired_sub',
    };
    return grants.length === 1 && grants[0].id === expectedGrantIdMap[presetId];
  };

  const featureRules = Object.values(DEFAULT_FEATURE_POLICY);
  const overrideCount = Object.keys(policyOverrides).length;

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0E] p-6">
      <div className="max-w-4xl mx-auto space-y-6 text-xs">
        <div className="pb-4 border-b border-[#262B35]">
          <h1 className="text-xl font-semibold text-white">Workbench Settings</h1>
          <p className="text-[#94A3B8] mt-1">
            Configure CAD workspace snapping, regional pricing &amp; supplier links, and test add-on entitlement states or configurable feature boundaries.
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

        {/* ENTITLEMENT TESTER (Simulate All Access States Safely) */}
        <section className="bg-[#121419] border border-[#262B35] p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#232833]">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sliders className="w-4 h-4 text-[#FACC15]" />
                Add-On Entitlement Tester
              </div>
              <p className="text-[#94A3B8] mt-1 leading-relaxed">
                Simulate any licence or subscription state locally before connecting a live payment provider. Switching presets never modifies or deletes your saved projects or photographed parts.
              </p>
            </div>
            <button
              onClick={() => onOpenMarketplace()}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#384152] hover:border-[#FACC15] text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5" />
              Open Add-On Marketplace
            </button>
          </div>

          <div className="p-3 bg-[#0D1016] border border-[#232833] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="text-[#94A3B8]">
              Active State:{' '}
              <strong className={hasExpiredOnly ? 'text-amber-300' : 'text-[#FACC15]'}>
                {hasAllAccess
                  ? 'ALL ACCESS ACTIVE'
                  : activeGrants.length > 0
                  ? activeGrants.map((g) => g.label).join(' + ')
                  : hasExpiredOnly
                  ? 'EXPIRED PLAN (FILES PRESERVED)'
                  : 'FREE CORE ONLY'}
              </strong>
            </span>
            <span className="text-[#64748B]">
              {activeGrants.length} active · {expiredGrants.length} expired
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {TESTER_PRESETS.map((preset) => {
              const selected = isPresetSelected(preset.id);
              return (
                <button
                  key={preset.id}
                  onClick={() => applyTesterPreset(preset.id)}
                  className={`text-left p-3 border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#FACC15] bg-[#1B1F29]'
                      : 'border-[#262B35] bg-[#15181F] hover:border-[#FACC15]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{preset.label}</span>
                    {selected && (
                      <span className="font-mono text-[10px] text-[#FACC15]">ACTIVE</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    {preset.note}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-[#94A3B8] pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Try <strong className="text-white">Expired Subscription</strong> above and visit <strong className="text-white">My Projects</strong> to confirm your circuits, notes, photos, and JSON backups stay completely accessible.
            </span>
          </div>
        </section>

        {/* CONFIGURABLE FREE VS. PAID FEATURE BOUNDARIES */}
        <section className="bg-[#121419] border border-[#262B35] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#232833]">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="w-4 h-4 text-[#FACC15]" />
                Configurable Feature Boundaries
              </div>
              <p className="text-[#94A3B8] mt-1">
                Free-versus-paid boundaries are driven by one central policy registry so pricing tiers can evolve without rewriting app code.
              </p>
            </div>
            {overrideCount > 0 && (
              <button
                onClick={resetPolicyOverrides}
                className="px-3 py-1.5 border border-[#384152] hover:border-[#FACC15] text-[#CBD5E1] cursor-pointer whitespace-nowrap"
              >
                Reset {overrideCount} Override{overrideCount === 1 ? '' : 's'}
              </button>
            )}
          </div>

          <div className="divide-y divide-[#232833] border border-[#232833]">
            {featureRules.map((rule) => {
              const effTier = getEffectiveFeatureTier(rule.key, policyOverrides);
              const isOverridden = policyOverrides[rule.key] !== undefined;
              return (
                <div
                  key={rule.key}
                  className="p-3 bg-[#0E1117] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{rule.label}</span>
                      <span className="font-mono text-[10px] text-[#64748B]">{rule.key}</span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">{rule.description}</div>
                  </div>

                  {rule.immutableFree ? (
                    <span className="font-mono text-[11px] text-emerald-400 shrink-0">
                      ALWAYS FREE CORE
                    </span>
                  ) : (
                    <div className="flex items-center gap-1 shrink-0 font-mono text-[11px]">
                      <button
                        onClick={() =>
                          setFeatureTierOverride(
                            rule.key as FeatureKey,
                            rule.tier === 'free' ? null : 'free'
                          )
                        }
                        className={`px-2.5 py-1 border cursor-pointer ${
                          effTier === 'free'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-semibold'
                            : 'bg-[#15181F] border-[#2C3340] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        FREE
                      </button>
                      <button
                        onClick={() =>
                          setFeatureTierOverride(
                            rule.key as FeatureKey,
                            rule.tier === 'paid' ? null : 'paid'
                          )
                        }
                        className={`px-2.5 py-1 border cursor-pointer ${
                          effTier === 'paid'
                            ? 'bg-[#FACC15] border-[#FACC15] text-[#0B0C0E] font-semibold'
                            : 'bg-[#15181F] border-[#2C3340] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        PAID
                      </button>
                      {isOverridden && (
                        <span className="text-[10px] text-[#FACC15] ml-1">custom</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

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
              <div className="font-medium text-white">Preferred Supplier Region &amp; Marketplace Currency</div>
              <div className="text-[#94A3B8] mt-0.5">Syncs verified distributor search links and Add-On Marketplace pricing currency.</div>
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
              <strong className="text-[#FACC15]">Deterministic Electrical &amp; Mechanical Solvers:</strong> DC circuits, series/parallel resistors, diodes/LEDs, fuses, relays, motors, gears, servos, and enclosures are calculated deterministically — never guessed by an AI model.
            </li>
            <li>
              <strong className="text-[#FACC15]">Delayed-Feedback Rule:</strong> No correctness warnings, error badges, or wiring nudges appear until you press <span className="font-mono text-white">START TEST</span>.
            </li>
            <li>
              <strong className="text-[#FACC15]">AI Electronics Assistant &amp; Vision:</strong>{' '}
              {aiConfigured === null
                ? 'Checking server integration…'
                : aiConfigured
                ? 'Server-side Gemini integration active for contextual Q&A, photo part identification, and PCB photo analysis.'
                : 'Server-side AI integration is currently unconfigured; deterministic simulation, encyclopedia, motherboards, mechanical lab, and repair lab remain operational.'}
            </li>
            <li>
              <strong className="text-[#FACC15]">Data Ownership &amp; Persistence:</strong> Projects and photo inventory save locally in isolated browser storage independent of paid add-on licences, with always-free portable JSON backup.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
