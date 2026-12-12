import assert from 'node:assert/strict';
import {
  BILLING_PROVIDER,
  formatRegionalPrice,
} from './entitlementConfig';
import {
  createInstitutionalEduGrant,
  createTesterPresetGrants,
  hasModuleAccess,
  redeemAccessCode,
  resolveFeatureAccess,
} from './entitlementResolver';

const NOW = Date.parse('2026-12-11T12:00:00Z');

// 1. Free Core stays permanently unlocked even with zero grants or expired subscriptions
{
  const freeGrants = createTesterPresetGrants('free', NOW);
  const expiredGrants = createTesterPresetGrants('expired_subscription', NOW);

  for (const key of [
    'core.photo_identify',
    'core.photo_inventory',
    'core.circuit_builder',
    'core.projects',
  ] as const) {
    assert.equal(
      resolveFeatureAccess(key, freeGrants, {}, NOW).access,
      'full',
      `${key} must stay full on Free tier`
    );
    assert.equal(
      resolveFeatureAccess(key, expiredGrants, { [key]: 'paid' }, NOW).access,
      'full',
      `${key} must stay immutable free even if expired or overridden`
    );
  }
}

// 2. Single-module one-time grant unlocks only that module, others stay in preview
{
  const repairGrants = createTesterPresetGrants('repair_one_time', NOW);
  assert.equal(hasModuleAccess('repair_lab', repairGrants, NOW), true);
  assert.equal(hasModuleAccess('mechanical_lab', repairGrants, NOW), false);
  assert.equal(hasModuleAccess('engineering_pro', repairGrants, NOW), false);

  assert.equal(
    resolveFeatureAccess('repair.full_workbench', repairGrants, {}, NOW).access,
    'full'
  );
  assert.equal(
    resolveFeatureAccess('mechanical.workbench', repairGrants, {}, NOW).access,
    'preview'
  );
  assert.equal(
    resolveFeatureAccess('pro.oscilloscope', repairGrants, {}, NOW).access,
    'preview'
  );
}

// 3. All Access unlocks every paid module
{
  const allGrants = createTesterPresetGrants('all_access_active', NOW);
  assert.equal(
    resolveFeatureAccess('repair.full_workbench', allGrants, {}, NOW).access,
    'full'
  );
  assert.equal(
    resolveFeatureAccess('mechanical.workbench', allGrants, {}, NOW).access,
    'full'
  );
  assert.equal(
    resolveFeatureAccess('pro.bom_svg_export', allGrants, {}, NOW).access,
    'full'
  );
}

// 4. Expired subscription preserves core files & marks paid tools as expired fallback preview
{
  const expired = createTesterPresetGrants('expired_subscription', NOW);
  const scopeRes = resolveFeatureAccess('pro.oscilloscope', expired, {}, NOW);
  assert.equal(scopeRes.access, 'preview');
  assert.equal(scopeRes.isExpiredFallback, true);

  const projectsRes = resolveFeatureAccess('core.projects', expired, {}, NOW);
  assert.equal(projectsRes.access, 'full');
  assert.equal(projectsRes.isExpiredFallback, false);
}

// 5. Promo & Educational code redemption works and blocks duplicates
{
  const first = redeemAccessCode('maker14', [], NOW);
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.equal(first.grant.source, 'trial');
    assert.equal(first.grant.scope, 'all_access');
    const dup = redeemAccessCode('MAKER14', [first.grant], NOW);
    assert.equal(dup.ok, false);
  }

  const invalid = redeemAccessCode('FAKE-CODE-999', [], NOW);
  assert.equal(invalid.ok, false);

  const edu = createInstitutionalEduGrant('Waterloo Maker Lab', 'lab@uwaterloo.ca', NOW);
  assert.equal(edu.ok, true);
  if (edu.ok) {
    assert.equal(edu.grant.source, 'educational');
    assert.equal(hasModuleAccess('mechanical_lab', [edu.grant], NOW), true);
  }
}

// 6. Configurable feature boundaries allow moving paid tools to free without rewriting code
{
  const freeGrants = createTesterPresetGrants('free', NOW);
  assert.equal(
    resolveFeatureAccess('pro.oscilloscope', freeGrants, {}, NOW).access,
    'preview'
  );
  assert.equal(
    resolveFeatureAccess('pro.oscilloscope', freeGrants, { 'pro.oscilloscope': 'free' }, NOW)
      .access,
    'full'
  );
}

// 7. Billing adapter is strictly honest (never fakes completed checkout)
{
  assert.equal(BILLING_PROVIDER.checkoutEnabled, false);
  const res = BILLING_PROVIDER.beginCheckout({
    scope: 'all_access',
    interval: 'annual',
    region: 'CA',
  });
  assert.equal(res.status, 'provider_not_configured');
  assert.equal(formatRegionalPrice(39, 'CA'), 'CA$39.00');
  assert.equal(formatRegionalPrice(29, 'US'), '$29.00');
  assert.equal(formatRegionalPrice(24, 'UK'), '£24.00');
}

console.log('All 7 entitlement resolver & policy tests passed.');
