import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  GraduationCap,
  KeyRound,
  Layers,
  ShieldCheck,
  Sliders,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppTab,
  BillingCheckoutResult,
  ModuleId,
  PlanScope,
  SupplierRegion,
} from '../types/electronics';
import {
  ALL_ACCESS_PLAN,
  BILLING_PROVIDER,
  CURRENCY_BY_REGION,
  FREE_CORE_HIGHLIGHTS,
  MODULE_CATALOG,
  REDEEMABLE_CODES,
  formatRegionalPrice,
} from '../entitlements/entitlementConfig';
import { useEntitlements } from '../entitlements/EntitlementContext';
import { getEffectiveGrantStatus } from '../entitlements/entitlementResolver';

interface AddOnMarketplaceProps {
  region: SupplierRegion;
  highlightModule?: ModuleId | null;
  onPreviewModule: (tab: AppTab, moduleId?: ModuleId) => void;
  onOpenSettingsTester: () => void;
}

export const AddOnMarketplace: React.FC<AddOnMarketplaceProps> = ({
  region,
  highlightModule,
  onPreviewModule,
  onOpenSettingsTester,
}) => {
  const {
    grants,
    activeGrants,
    expiredGrants,
    hasAllAccess,
    hasModule,
    redeemCode,
    activateSchoolLicense,
    revokeGrant,
  } = useEntitlements();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [redeemTab, setRedeemTab] = useState<'code' | 'school'>('code');
  const [promoInput, setPromoInput] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolEmail, setSchoolEmail] = useState('');
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [checkoutNotice, setCheckoutNotice] = useState<{
    title: string;
    priceLabel: string;
    result: BillingCheckoutResult;
    previewTab?: AppTab;
  } | null>(null);

  const currency = CURRENCY_BY_REGION[region];
  const allAccessPrice =
    billingCycle === 'annual'
      ? ALL_ACCESS_PLAN.annualPrice[region]
      : ALL_ACCESS_PLAN.monthlyPrice[region];
  const annualSavingsPct = Math.round(
    (1 - ALL_ACCESS_PLAN.annualPrice[region] / (ALL_ACCESS_PLAN.monthlyPrice[region] * 12)) * 100
  );

  const handleRequestCheckout = (
    scope: PlanScope,
    interval: 'one_time' | 'monthly' | 'annual',
    title: string,
    priceLabel: string,
    previewTab?: AppTab
  ) => {
    const result = BILLING_PROVIDER.beginCheckout({ scope, interval, region });
    setCheckoutNotice({ title, priceLabel, result, previewTab });
  };

  const handleRedeemCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemCode(promoInput);
    setRedeemFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setPromoInput('');
  };

  const handleSchoolSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateSchoolLicense(schoolName, schoolEmail);
    setRedeemFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setSchoolName('');
      setSchoolEmail('');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0E] p-6">
      <div className="max-w-6xl mx-auto space-y-8 text-xs">
        {/* Top Header */}
        <div className="pb-5 border-b border-[#262B35] flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] text-[#FACC15]">
              Add-On Marketplace · Pricing in {currency.code}
            </div>
            <h1 className="text-2xl font-semibold text-white mt-1">
              Build Free, Add Advanced Labs When You Need Them
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
              Photo component scanning, your personal parts tray, Circuit Builder, and project files are free permanently. Unlock specialized workbenches individually or together with All Access.
            </p>
          </div>
          <button
            onClick={onOpenSettingsTester}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-[#323948] text-[#CBD5E1] hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            Test Access States in Settings
          </button>
        </div>

        {/* Expired Subscription Reassurance Strip */}
        {expiredGrants.length > 0 && (
          <div className="p-4 border border-amber-500/50 bg-amber-950/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">
                  Your previous paid access expired — all your projects and photos are preserved
                </div>
                <p className="text-[#CBD5E1] mt-0.5 leading-relaxed">
                  You still have full access to My Projects, your Photo Component Inventory, Circuit Builder, and portable .elab.json exports. Paid modules have returned to interactive Preview mode.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Active Plan Summary Bar */}
        <div className="p-4 bg-[#121419] border border-[#262B35] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono text-[#94A3B8]">Current Workbench Access</div>
            <div className="text-sm font-semibold text-white mt-0.5">
              {hasAllAccess
                ? 'All Access Active — Repair Lab, Mechanical Lab & Engineering Pro unlocked'
                : activeGrants.length > 0
                ? `Free Core + ${activeGrants.map((g) => g.label).join(' · ')}`
                : 'Free Core Active — Preview any paid module anytime'}
            </div>
          </div>
          <div className="font-mono text-[11px] text-[#94A3B8]">
            Billing Provider: <span className="text-[#E2E8F0]">{BILLING_PROVIDER.providerName}</span>
          </div>
        </div>

        {/* ALL ACCESS SUBSCRIPTION HERO */}
        <section className="bg-[#121419] border border-[#FACC15]/55 p-5 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-semibold text-[#FACC15]">
                ALL ACCESS SUBSCRIPTION
              </span>
              <span className="text-[#475569]">·</span>
              <span className="text-[#94A3B8]">Includes all 3 modules + future releases</span>
            </div>
            <h2 className="text-xl font-semibold text-white">{ALL_ACCESS_PLAN.tagline}</h2>
            <ul className="space-y-1.5 text-[#CBD5E1]">
              {ALL_ACCESS_PLAN.highlights.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#0D1016] border border-[#262B35] p-4 space-y-4">
            <div className="grid grid-cols-2 border border-[#2C3340] p-0.5">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`py-1.5 text-[11px] font-medium cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`py-1.5 text-[11px] font-medium cursor-pointer ${
                  billingCycle === 'annual'
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Annual (Save {annualSavingsPct}%)
              </button>
            </div>

            <div>
              <div className="flex items-baseline gap-1.5 font-mono">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {formatRegionalPrice(allAccessPrice, region)}
                </span>
                <span className="text-[#94A3B8]">
                  / {billingCycle === 'annual' ? 'year' : 'month'}
                </span>
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Configurable regional pricing ({currency.code}). Cancel anytime without losing files.
              </div>
            </div>

            {hasAllAccess ? (
              <div className="py-2.5 text-center border border-emerald-500/50 bg-emerald-950/20 text-emerald-300 font-semibold">
                All Access Active on Workbench
              </div>
            ) : (
              <button
                onClick={() =>
                  handleRequestCheckout(
                    'all_access',
                    billingCycle,
                    `All Access (${billingCycle === 'annual' ? 'Annual' : 'Monthly'})`,
                    `${formatRegionalPrice(allAccessPrice, region)} / ${
                      billingCycle === 'annual' ? 'year' : 'month'
                    }`,
                    'mechanical-lab'
                  )
                }
                className="w-full py-2.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-bold cursor-pointer transition-colors"
              >
                Subscribe to All Access
              </button>
            )}
          </div>
        </section>

        {/* INDIVIDUAL ADD-ON MODULES */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Individual Add-On Modules (One-Time Purchase Option)
            </h2>
            <span className="font-mono text-[11px] text-[#94A3B8]">
              Pay once for just the bench you need
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {MODULE_CATALOG.map((mod) => {
              const unlocked = hasModule(mod.id);
              const isHighlighted = highlightModule === mod.id;
              const price = formatRegionalPrice(mod.oneTimePrice[region], region);
              return (
                <div
                  key={mod.id}
                  className={`bg-[#121419] border p-5 flex flex-col justify-between gap-5 ${
                    isHighlighted
                      ? 'border-[#FACC15]'
                      : unlocked
                      ? 'border-emerald-500/45'
                      : 'border-[#262B35]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-white">{mod.name}</h3>
                      <span
                        className={`font-mono text-[11px] ${
                          unlocked ? 'text-emerald-400' : 'text-[#FACC15]'
                        }`}
                      >
                        {unlocked ? 'UNLOCKED' : `${price} one-time`}
                      </span>
                    </div>
                    <p className="text-[#CBD5E1] leading-relaxed">{mod.description}</p>
                    <div className="text-[11px] text-[#94A3B8] italic">{mod.audience}</div>

                    <ul className="space-y-1.5 pt-2 border-t border-[#232833] text-[#CBD5E1]">
                      {mod.capabilities.map((cap) => (
                        <li key={cap} className="flex items-start gap-2 text-[11px] leading-relaxed">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#FACC15] shrink-0 mt-0.5" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#232833]">
                    <button
                      onClick={() => onPreviewModule(mod.previewTab, mod.id)}
                      className="w-full flex items-center justify-center gap-1.5 py-2 border border-[#384152] hover:border-[#FACC15] text-[#E2E8F0] hover:text-[#FACC15] font-medium cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {unlocked ? `Open ${mod.name}` : `Try Interactive Preview`}
                    </button>

                    {!unlocked && (
                      <button
                        onClick={() =>
                          handleRequestCheckout(
                            mod.id,
                            'one_time',
                            `${mod.name} (One-Time Module)`,
                            `${price} one-time`,
                            mod.previewTab
                          )
                        }
                        className="w-full py-2 bg-[#1D222D] hover:bg-[#FACC15] text-white hover:text-[#0B0C0E] border border-[#384152] hover:border-[#FACC15] font-semibold cursor-pointer transition-colors"
                      >
                        Buy {mod.name} — {price}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ALWAYS FREE CORE + PROMO / EDUCATIONAL LICENCE REDEMPTION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Free Core Guarantee */}
          <section className="bg-[#121419] border border-[#262B35] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="w-4 h-4 text-[#4ADE80]" />
              Always Included Free
            </div>
            <p className="text-[#94A3B8] leading-relaxed">
              Electronics Lab starts genuinely useful for free and never locks you out of your own creations if a trial or subscription ends.
            </p>
            <ul className="space-y-2 pt-2 border-t border-[#232833] text-[#CBD5E1]">
              {FREE_CORE_HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Promo Code & School Licence Redemption */}
          <section className="bg-[#121419] border border-[#262B35] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <KeyRound className="w-4 h-4 text-[#FACC15]" />
                Redeem Promo, Trial or Educational Licence
              </div>
            </div>

            <div className="grid grid-cols-2 border border-[#2C3340] p-0.5">
              <button
                onClick={() => {
                  setRedeemTab('code');
                  setRedeemFeedback(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                  redeemTab === 'code'
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Ticket className="w-3.5 h-3.5" />
                Promo / Trial Code
              </button>
              <button
                onClick={() => {
                  setRedeemTab('school');
                  setRedeemFeedback(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                  redeemTab === 'school'
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                School / University Seat
              </button>
            </div>

            {redeemTab === 'code' ? (
              <form onSubmit={handleRedeemCodeSubmit} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Enter code (e.g., MAKER14 or STEM-CLASS-2026)…"
                    className="flex-1 px-3 py-2 bg-[#0B0C0E] border border-[#2C3340] font-mono text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Redeem
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#94A3B8]">
                    Available test &amp; educational codes (click to fill):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {REDEEMABLE_CODES.map((c) => (
                      <button
                        type="button"
                        key={c.code}
                        onClick={() => setPromoInput(c.code)}
                        className="px-2 py-1 border border-[#2C3340] bg-[#0D1016] hover:border-[#FACC15] font-mono text-[10px] text-[#CBD5E1] cursor-pointer"
                        title={c.description}
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSchoolSubmit} className="space-y-2.5">
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="School, college, or makerspace name…"
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-[#2C3340] text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                />
                <input
                  type="email"
                  value={schoolEmail}
                  onChange={(e) => setSchoolEmail(e.target.value)}
                  placeholder="Academic email (e.g., lab@university.edu or teacher@school.ca)…"
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-[#2C3340] text-white placeholder-[#64748B] focus:outline-none focus:border-[#FACC15]"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer"
                >
                  Activate Local Educational Licence
                </button>
              </form>
            )}

            {redeemFeedback && (
              <div
                className={`p-2.5 border text-[11px] ${
                  redeemFeedback.ok
                    ? 'border-emerald-500/50 bg-emerald-950/20 text-emerald-300'
                    : 'border-rose-500/50 bg-rose-950/20 text-rose-300'
                }`}
              >
                {redeemFeedback.text}
              </div>
            )}
          </section>
        </div>

        {/* GRANT LEDGER (ACTIVE & EXPIRED) */}
        {(activeGrants.length > 0 || expiredGrants.length > 0) && (
          <section className="bg-[#121419] border border-[#262B35] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Workbench Entitlements &amp; Licences ({grants.length})
              </h2>
              <span className="font-mono text-[11px] text-[#64748B]">
                Stored independently from your project files
              </span>
            </div>
            <div className="divide-y divide-[#232833] border border-[#232833]">
              {grants.map((g) => {
                const eff = getEffectiveGrantStatus(g);
                return (
                  <div
                    key={g.id}
                    className="p-3 bg-[#0E1117] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-medium text-white">
                        {g.label}
                        {g.simulated && (
                          <span className="font-mono text-[10px] text-[#94A3B8] ml-2">
                            (Tester Simulation)
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#94A3B8] mt-0.5">
                        Source: {g.source} · Scope: {g.scope}
                        {g.expiresAt
                          ? ` · ${eff === 'expired' ? 'Expired' : 'Expires'} ${new Date(
                              g.expiresAt
                            ).toLocaleDateString()}`
                          : ' · Perpetual'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          eff === 'active' ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {eff.toUpperCase()}
                      </span>
                      <button
                        onClick={() => revokeGrant(g.id)}
                        className="p-1.5 border border-[#2E3545] text-[#94A3B8] hover:text-rose-400 hover:border-rose-500 cursor-pointer"
                        title="Remove local grant"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* HONEST BILLING STATUS SHEET (ZERO FAKE CHECKOUT) */}
      {checkoutNotice && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#121419] border border-[#323948] p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#262B35]">
              <div>
                <div className="font-mono text-[11px] text-[#FACC15]">
                  Payment Provider Pending Integration
                </div>
                <h3 className="text-base font-semibold text-white mt-0.5">
                  {checkoutNotice.title} · {checkoutNotice.priceLabel}
                </h3>
              </div>
              <button
                onClick={() => setCheckoutNotice(null)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[#CBD5E1] leading-relaxed">{checkoutNotice.result.message}</p>

            <div className="p-3 bg-[#0D1016] border border-[#262B35] font-mono text-[11px] text-[#94A3B8] space-y-1">
              <div>Adapter Status: {BILLING_PROVIDER.providerName}</div>
              <div>Requested Scope: {checkoutNotice.result.requestedPlan}</div>
              <div>Charge Processed: None (No fake checkout flow)</div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {checkoutNotice.previewTab && (
                <button
                  onClick={() => {
                    const tab = checkoutNotice.previewTab!;
                    const reqScope = checkoutNotice.result.requestedPlan;
                    setCheckoutNotice(null);
                    onPreviewModule(
                      tab,
                      reqScope === 'all_access' ? undefined : reqScope
                    );
                  }}
                  className="px-3.5 py-2 border border-[#384152] text-[#E2E8F0] hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
                >
                  Open Interactive Preview
                </button>
              )}
              <button
                onClick={() => {
                  setCheckoutNotice(null);
                  onOpenSettingsTester();
                }}
                className="px-3.5 py-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#0B0C0E] font-semibold cursor-pointer"
              >
                Simulate Licence in Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
