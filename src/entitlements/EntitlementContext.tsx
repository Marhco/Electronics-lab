import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  EntitlementGrant,
  EntitlementTesterPreset,
  FeatureAccessResolution,
  FeatureKey,
  FeaturePolicyOverrideMap,
  FeatureTier,
  ModuleId,
} from '../types/electronics';
import {
  createInstitutionalEduGrant,
  createTesterPresetGrants,
  getEffectiveGrantStatus,
  hasModuleAccess,
  isGrantActive,
  redeemAccessCode,
  resolveFeatureAccess,
} from './entitlementResolver';

/**
 * Stored in isolated localStorage keys strictly separate from user projects
 * and photographed parts so expiring or resetting entitlements NEVER touches user data.
 */
const STORAGE_ENTITLEMENTS_KEY = 'electronics_lab_entitlements_v1';
const STORAGE_POLICY_OVERRIDES_KEY = 'electronics_lab_policy_overrides_v1';

function loadSavedGrants(): EntitlementGrant[] {
  try {
    const raw = localStorage.getItem(STORAGE_ENTITLEMENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // default free tier
  }
  return [];
}

function loadSavedPolicyOverrides(): FeaturePolicyOverrideMap {
  try {
    const raw = localStorage.getItem(STORAGE_POLICY_OVERRIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // default policy
  }
  return {};
}

export interface EntitlementContextValue {
  grants: EntitlementGrant[];
  activeGrants: EntitlementGrant[];
  expiredGrants: EntitlementGrant[];
  policyOverrides: FeaturePolicyOverrideMap;
  hasAllAccess: boolean;
  hasExpiredOnly: boolean;
  checkFeature: (featureKey: FeatureKey) => FeatureAccessResolution;
  hasModule: (moduleId: ModuleId) => boolean;
  redeemCode: (code: string) => { ok: boolean; message: string };
  activateSchoolLicense: (institutionName: string, email: string) => { ok: boolean; message: string };
  revokeGrant: (grantId: string) => void;
  applyTesterPreset: (preset: EntitlementTesterPreset) => void;
  setFeatureTierOverride: (featureKey: FeatureKey, tier: FeatureTier | null) => void;
  resetPolicyOverrides: () => void;
  clearAllGrants: () => void;
}

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

export const EntitlementProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [grants, setGrants] = useState<EntitlementGrant[]>(loadSavedGrants);
  const [policyOverrides, setPolicyOverrides] = useState<FeaturePolicyOverrideMap>(
    loadSavedPolicyOverrides
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ENTITLEMENTS_KEY, JSON.stringify(grants));
    } catch {
      // ignore quota errors
    }
  }, [grants]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_POLICY_OVERRIDES_KEY, JSON.stringify(policyOverrides));
    } catch {
      // ignore quota errors
    }
  }, [policyOverrides]);

  const activeGrants = useMemo(
    () => grants.filter((g) => isGrantActive(g)),
    [grants]
  );

  const expiredGrants = useMemo(
    () => grants.filter((g) => getEffectiveGrantStatus(g) === 'expired'),
    [grants]
  );

  const hasAllAccess = useMemo(
    () => activeGrants.some((g) => g.scope === 'all_access'),
    [activeGrants]
  );

  const hasExpiredOnly = activeGrants.length === 0 && expiredGrants.length > 0;

  const checkFeature = useCallback(
    (featureKey: FeatureKey) => resolveFeatureAccess(featureKey, grants, policyOverrides),
    [grants, policyOverrides]
  );

  const hasModule = useCallback(
    (moduleId: ModuleId) => hasModuleAccess(moduleId, grants),
    [grants]
  );

  const redeemCode = useCallback(
    (code: string) => {
      const res = redeemAccessCode(code, grants);
      if (res.ok) {
        setGrants((prev) => [res.grant, ...prev]);
      }
      return { ok: res.ok, message: res.message };
    },
    [grants]
  );

  const activateSchoolLicense = useCallback(
    (institutionName: string, email: string) => {
      const res = createInstitutionalEduGrant(institutionName, email);
      if (res.ok) {
        setGrants((prev) => [res.grant, ...prev]);
      }
      return { ok: res.ok, message: res.message };
    },
    []
  );

  const revokeGrant = useCallback((grantId: string) => {
    setGrants((prev) => prev.filter((g) => g.id !== grantId));
  }, []);

  const applyTesterPreset = useCallback((preset: EntitlementTesterPreset) => {
    setGrants(createTesterPresetGrants(preset));
  }, []);

  const setFeatureTierOverride = useCallback(
    (featureKey: FeatureKey, tier: FeatureTier | null) => {
      setPolicyOverrides((prev) => {
        const next = { ...prev };
        if (tier === null) {
          delete next[featureKey];
        } else {
          next[featureKey] = tier;
        }
        return next;
      });
    },
    []
  );

  const resetPolicyOverrides = useCallback(() => {
    setPolicyOverrides({});
  }, []);

  const clearAllGrants = useCallback(() => {
    setGrants([]);
  }, []);

  const value = useMemo<EntitlementContextValue>(
    () => ({
      grants,
      activeGrants,
      expiredGrants,
      policyOverrides,
      hasAllAccess,
      hasExpiredOnly,
      checkFeature,
      hasModule,
      redeemCode,
      activateSchoolLicense,
      revokeGrant,
      applyTesterPreset,
      setFeatureTierOverride,
      resetPolicyOverrides,
      clearAllGrants,
    }),
    [
      grants,
      activeGrants,
      expiredGrants,
      policyOverrides,
      hasAllAccess,
      hasExpiredOnly,
      checkFeature,
      hasModule,
      redeemCode,
      activateSchoolLicense,
      revokeGrant,
      applyTesterPreset,
      setFeatureTierOverride,
      resetPolicyOverrides,
      clearAllGrants,
    ]
  );

  return <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>;
};

export function useEntitlements(): EntitlementContextValue {
  const ctx = useContext(EntitlementContext);
  if (!ctx) {
    throw new Error('useEntitlements must be used within an EntitlementProvider');
  }
  return ctx;
}
