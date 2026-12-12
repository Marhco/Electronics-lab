import {
  EntitlementGrant,
  EntitlementTesterPreset,
  FeatureAccessResolution,
  FeatureKey,
  FeaturePolicyOverrideMap,
  FeatureTier,
  GrantStatus,
  ModuleId,
} from '../types/electronics';
import {
  ALL_ACCESS_PLAN,
  DEFAULT_FEATURE_POLICY,
  REDEEMABLE_CODES,
  getModuleById,
} from './entitlementConfig';

export function getEffectiveGrantStatus(
  grant: EntitlementGrant,
  nowMs: number = Date.now()
): GrantStatus {
  if (grant.status === 'revoked') return 'revoked';
  if (grant.status === 'expired') return 'expired';
  if (grant.expiresAt) {
    const expMs = Date.parse(grant.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return 'expired';
    }
  }
  return 'active';
}

export function isGrantActive(
  grant: EntitlementGrant,
  nowMs: number = Date.now()
): boolean {
  return getEffectiveGrantStatus(grant, nowMs) === 'active';
}

export function grantCoversModule(
  grant: EntitlementGrant,
  moduleId: ModuleId
): boolean {
  if (grant.scope === 'all_access') {
    return ALL_ACCESS_PLAN.includedModules.includes(moduleId);
  }
  return grant.scope === moduleId;
}

export function findActiveGrantForModule(
  moduleId: ModuleId,
  grants: EntitlementGrant[],
  nowMs: number = Date.now()
): EntitlementGrant | null {
  for (const grant of grants) {
    if (isGrantActive(grant, nowMs) && grantCoversModule(grant, moduleId)) {
      return grant;
    }
  }
  return null;
}

export function findExpiredGrantForModule(
  moduleId: ModuleId,
  grants: EntitlementGrant[],
  nowMs: number = Date.now()
): EntitlementGrant | null {
  for (const grant of grants) {
    if (
      getEffectiveGrantStatus(grant, nowMs) === 'expired' &&
      grantCoversModule(grant, moduleId)
    ) {
      return grant;
    }
  }
  return null;
}

export function hasModuleAccess(
  moduleId: ModuleId,
  grants: EntitlementGrant[],
  nowMs: number = Date.now()
): boolean {
  return findActiveGrantForModule(moduleId, grants, nowMs) !== null;
}

export function getEffectiveFeatureTier(
  featureKey: FeatureKey,
  policyOverrides: FeaturePolicyOverrideMap = {}
): FeatureTier {
  const rule = DEFAULT_FEATURE_POLICY[featureKey];
  if (rule.immutableFree) return 'free';
  return policyOverrides[featureKey] ?? rule.tier;
}

/**
 * Central pure resolver for every feature gate in Electronics Lab.
 * Guarantees Free Core features always resolve to 'full', respects configurable
 * policy overrides, and distinguishes active, preview, and expired-plan states.
 */
export function resolveFeatureAccess(
  featureKey: FeatureKey,
  grants: EntitlementGrant[],
  policyOverrides: FeaturePolicyOverrideMap = {},
  nowMs: number = Date.now()
): FeatureAccessResolution {
  const rule = DEFAULT_FEATURE_POLICY[featureKey];
  const effectiveTier = getEffectiveFeatureTier(featureKey, policyOverrides);

  if (effectiveTier === 'free' || !rule.moduleId) {
    return {
      featureKey,
      access: 'full',
      effectiveTier: 'free',
      requiredModuleId: rule.moduleId,
      requiredModuleName: rule.moduleId ? getModuleById(rule.moduleId).name : undefined,
      activeGrant: null,
      expiredGrant: null,
      isExpiredFallback: false,
      supportsPreview: rule.supportsPreview,
      previewSummary: rule.previewSummary,
      contextualHint: rule.contextualHint,
    };
  }

  const activeGrant = findActiveGrantForModule(rule.moduleId, grants, nowMs);
  if (activeGrant) {
    return {
      featureKey,
      access: 'full',
      effectiveTier: 'paid',
      requiredModuleId: rule.moduleId,
      requiredModuleName: getModuleById(rule.moduleId).name,
      activeGrant,
      expiredGrant: null,
      isExpiredFallback: false,
      supportsPreview: rule.supportsPreview,
      previewSummary: rule.previewSummary,
      contextualHint: rule.contextualHint,
    };
  }

  const expiredGrant = findExpiredGrantForModule(rule.moduleId, grants, nowMs);
  return {
    featureKey,
    access: rule.supportsPreview ? 'preview' : 'locked',
    effectiveTier: 'paid',
    requiredModuleId: rule.moduleId,
    requiredModuleName: getModuleById(rule.moduleId).name,
    activeGrant: null,
    expiredGrant,
    isExpiredFallback: expiredGrant !== null,
    supportsPreview: rule.supportsPreview,
    previewSummary: rule.previewSummary,
    contextualHint: rule.contextualHint,
  };
}

export function redeemAccessCode(
  rawCode: string,
  existingGrants: EntitlementGrant[],
  nowMs: number = Date.now()
): { ok: true; grant: EntitlementGrant; message: string } | { ok: false; message: string } {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { ok: false, message: 'Enter a promo, trial, or educational licence code.' };
  }

  const def = REDEEMABLE_CODES.find((c) => c.code === normalized);
  if (!def) {
    return {
      ok: false,
      message: `Code "${normalized}" was not recognized. Try MAKER14, REPAIR-PROMO, MECH-PROMO, PRO-PROMO, or STEM-CLASS-2026.`,
    };
  }

  const alreadyActive = existingGrants.find(
    (g) =>
      g.institutionOrCode?.toUpperCase() === def.code &&
      isGrantActive(g, nowMs)
  );
  if (alreadyActive) {
    return {
      ok: false,
      message: `Code "${def.code}" is already active on this workbench.`,
    };
  }

  const grantedAt = new Date(nowMs).toISOString();
  const expiresAt =
    def.durationDays !== null
      ? new Date(nowMs + def.durationDays * 24 * 60 * 60 * 1000).toISOString()
      : undefined;

  const grant: EntitlementGrant = {
    id: `grant_${def.source}_${nowMs}`,
    source: def.source,
    scope: def.scope,
    status: 'active',
    label: def.label,
    grantedAt,
    expiresAt,
    institutionOrCode: def.code,
  };

  return {
    ok: true,
    grant,
    message: `Activated ${def.label}.`,
  };
}

export function createInstitutionalEduGrant(
  institutionName: string,
  email: string,
  nowMs: number = Date.now()
): { ok: true; grant: EntitlementGrant; message: string } | { ok: false; message: string } {
  const cleanName = institutionName.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanName) {
    return { ok: false, message: 'Enter your school, college, or university name.' };
  }
  const academicDomainRegex = /@[a-z0-9.-]+\.(edu|ac\.[a-z]{2}|edu\.[a-z]{2}|k12\.[a-z]{2}\.us|school|ca)$/i;
  if (!cleanEmail || !academicDomainRegex.test(cleanEmail)) {
    return {
      ok: false,
      message:
        'Enter an academic email address (for example, student@university.edu, teacher@school.ca, or lab@college.ac.uk).',
    };
  }

  const grantedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + 365 * 24 * 60 * 60 * 1000).toISOString();

  const grant: EntitlementGrant = {
    id: `grant_edu_${nowMs}`,
    source: 'educational',
    scope: 'all_access',
    status: 'active',
    label: `Educational Licence · ${cleanName}`,
    grantedAt,
    expiresAt,
    institutionOrCode: cleanEmail,
  };

  return {
    ok: true,
    grant,
    message: `Activated 1-year Educational All Access licence for ${cleanName}.`,
  };
}

/**
 * Generates clean deterministic grant states for the Settings Entitlement Tester
 * so every lifecycle state (including expired subscriptions) can be verified safely.
 */
export function createTesterPresetGrants(
  preset: EntitlementTesterPreset,
  nowMs: number = Date.now()
): EntitlementGrant[] {
  const nowIso = new Date(nowMs).toISOString();
  const daysFromNow = (days: number) =>
    new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString();

  switch (preset) {
    case 'free':
      return [];
    case 'repair_one_time':
      return [
        {
          id: 'sim_repair_one_time',
          source: 'one_time',
          scope: 'repair_lab',
          status: 'active',
          label: 'Repair Lab (Simulated One-Time Licence)',
          grantedAt: nowIso,
          simulated: true,
        },
      ];
    case 'mechanical_one_time':
      return [
        {
          id: 'sim_mechanical_one_time',
          source: 'one_time',
          scope: 'mechanical_lab',
          status: 'active',
          label: 'Mechanical Lab (Simulated One-Time Licence)',
          grantedAt: nowIso,
          simulated: true,
        },
      ];
    case 'pro_one_time':
      return [
        {
          id: 'sim_pro_one_time',
          source: 'one_time',
          scope: 'engineering_pro',
          status: 'active',
          label: 'Engineering Pro (Simulated One-Time Licence)',
          grantedAt: nowIso,
          simulated: true,
        },
      ];
    case 'all_access_active':
      return [
        {
          id: 'sim_all_access',
          source: 'subscription',
          scope: 'all_access',
          status: 'active',
          label: 'All Access Subscription (Simulated Active)',
          grantedAt: nowIso,
          expiresAt: daysFromNow(30),
          simulated: true,
        },
      ];
    case 'trial_7d':
      return [
        {
          id: 'sim_trial_7d',
          source: 'trial',
          scope: 'all_access',
          status: 'active',
          label: '7-Day Free Trial (All Access)',
          grantedAt: nowIso,
          expiresAt: daysFromNow(7),
          simulated: true,
        },
      ];
    case 'promo_active':
      return [
        {
          id: 'sim_promo',
          source: 'promo',
          scope: 'all_access',
          status: 'active',
          label: 'Promotional All Access Pass',
          grantedAt: nowIso,
          expiresAt: daysFromNow(30),
          institutionOrCode: 'PROMO-SIM',
          simulated: true,
        },
      ];
    case 'educational_active':
      return [
        {
          id: 'sim_edu',
          source: 'educational',
          scope: 'all_access',
          status: 'active',
          label: 'Educational Licence · Maple STEM Lab',
          grantedAt: nowIso,
          expiresAt: daysFromNow(365),
          institutionOrCode: 'STEM-CLASS-2026',
          simulated: true,
        },
      ];
    case 'expired_subscription':
      return [
        {
          id: 'sim_expired_sub',
          source: 'subscription',
          scope: 'all_access',
          status: 'expired',
          label: 'All Access Subscription (Expired)',
          grantedAt: daysFromNow(-45),
          expiresAt: daysFromNow(-5),
          simulated: true,
        },
      ];
  }
}
