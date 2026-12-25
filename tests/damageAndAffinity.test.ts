import { describe, expect, it } from 'vitest';
import {
  BOSS_CC_DURATION_MULT,
  CHILL_FREEZE_THRESHOLD,
  MAX_BASE_ELEMENT_AFFINITY,
  MIN_ELEMENT_AFFINITY,
  PARALYZE_DURATION_SEC,
  PARALYZE_IMMUNITY_CD_SEC,
  SHATTER_MAX_STACKS,
  SHATTER_PER_STACK,
  SLOW_CAP,
  applyStatus,
  computeAffinityMultiplier,
  computeDamage,
  detonateBurn,
  getEffectiveSlow,
  tickStatuses,
} from '../src/core/damagePipeline.ts';
import { ContentRegistry } from '../src/systems/contentRegistry.ts';
import {
  ELEMENT_AFFINITY_MATRIX,
  type ElementType,
  type EnemyArmorType,
  type EnemyEntity,
} from '../src/types/contracts.ts';

function makeEnemy(overrides: Partial<EnemyEntity> = {}): EnemyEntity {
  return {
    id: 1,
    x: 500,
    y: 600,
    vx: 0,
    vy: -40,
    radius: 20,
    sides: 4,
    hp: 1000,
    maxHp: 1000,
    speed: 60,
    damageToWall: 25,
    shardValue: 5,
    armorType: 'swarm_poly',
    isElite: false,
    isBoss: false,
    bossPhase: 1,
    bossShieldSegments: 0,
    bossMechanicTimer: 0,
    paralyzeImmunitySec: 0,
    hitFlashSec: 0,
    statuses: {},
    alive: true,
    ...overrides,
  };
}

describe('Damage Pipeline & Elemental Affinity', () => {
  it('computes the exact 5-multiplier damage formula', () => {
    const enemy = makeEnemy({ armorType: 'armored_hex', y: 500 });
    applyStatus(enemy, 'vulnerable', { stacks: 2 }); // +40% debuff
    applyStatus(enemy, 'shatter', { stacks: 4 }); // +20% resistance shred

    // Base = 40 + 25 * 1.6 = 80
    // Tag = 1 + (0.20 direct + 0.15 kinetic + 0.10 projectile) = 1.45
    // Crit = 1.75 (forced crit, critRate = 0.50 -> no overflow)
    // Debuff = 1 + 0.40 (2 vuln) + 0.30 (conditional) = 1.70
    // Affinity = armored_hex vs kinetic (0.80) + 4*0.05 shatter (0.20) + 0.10 armorPen = 1.10
    const res = computeDamage({
      baseDamage: 40,
      coreAtk: 25,
      atkScale: 1.6,
      element: 'kinetic',
      target: enemy,
      tagDmgPct: 0.2,
      skillTags: ['kinetic', 'projectile'],
      tagBonusMap: { kinetic: 0.15, projectile: 0.1 },
      critRate: 0.5,
      critMult: 1.75,
      armorPen: 0.1,
      conditionalDebuffPct: 0.3,
      forceCrit: true,
    });

    const expectedBase = 40 + 25 * 1.6;
    const expectedTag = 1 + 0.2 + 0.15 + 0.1;
    const expectedCrit = 1.75;
    const expectedDebuff = 1 + 0.4 + 0.3;
    const expectedAffinity = 0.8 + 4 * 0.05 + 0.1;
    const expectedFinal =
      expectedBase * expectedTag * expectedCrit * expectedDebuff * expectedAffinity;

    expect(res.isCrit).toBe(true);
    expect(res.critOverflow).toBe(0);
    expect(res.baseComponent).toBeCloseTo(expectedBase, 8);
    expect(res.tagMultiplier).toBeCloseTo(expectedTag, 8);
    expect(res.critMultiplier).toBeCloseTo(expectedCrit, 8);
    expect(res.debuffMultiplier).toBeCloseTo(expectedDebuff, 8);
    expect(res.affinityMultiplier).toBeCloseTo(expectedAffinity, 8);
    expect(res.ruleMultiplier).toBe(1);
    expect(res.finalDamage).toBeCloseTo(expectedFinal, 8);
  });

  it('enforces zero absolute immunity across all armor x element pairs [0.75, 1.35] and lets Shatter/armorPen shred resistance', () => {
    const armors: EnemyArmorType[] = [
      'swarm_poly',
      'armored_hex',
      'phase_prism',
      'fractal_regen',
      'null_boss',
    ];
    const elements: ElementType[] = [
      'kinetic',
      'thermal',
      'voltaic',
      'photonic',
      'graviton',
      'cryo',
    ];

    for (const armor of armors) {
      for (const element of elements) {
        const raw = ELEMENT_AFFINITY_MATRIX[armor][element];
        expect(raw).toBeGreaterThanOrEqual(MIN_ELEMENT_AFFINITY);
        expect(raw).toBeLessThanOrEqual(MAX_BASE_ELEMENT_AFFINITY);

        const baseAff = computeAffinityMultiplier(armor, element, 0, 0);
        expect(baseAff).toBeGreaterThanOrEqual(0.75);
        expect(baseAff).toBeLessThanOrEqual(1.35);

        const withShatter = computeAffinityMultiplier(armor, element, 3, 0);
        expect(withShatter).toBeCloseTo(baseAff + 3 * SHATTER_PER_STACK, 8);

        const withMaxShatterAndPen = computeAffinityMultiplier(armor, element, 99, 0.2);
        expect(withMaxShatterAndPen).toBeCloseTo(
          baseAff + SHATTER_MAX_STACKS * SHATTER_PER_STACK + 0.2,
          8,
        );
      }
    }

    // Specific worst-case resistance (phase_prism vs photonic = 0.75) never drops below 0.75
    expect(computeAffinityMultiplier('phase_prism', 'photonic', 0, 0)).toBe(0.75);
    expect(computeAffinityMultiplier('phase_prism', 'photonic', -5, -0.5)).toBe(0.75);
    // Max shatter (6 * 0.05 = 0.30) + 0.15 pen pushes 0.75 -> 1.20
    expect(computeAffinityMultiplier('phase_prism', 'photonic', 6, 0.15)).toBeCloseTo(1.2, 8);
  });

  it('verifies PYROCLAST-X cannotDirectCrit, critRateToDotMult, and voltaic penalty', () => {
    const registry = new ContentRegistry();
    const pyro = registry.getCore('pyroclast_x');
    expect(pyro).toBeDefined();
    expect(pyro?.modifiers.cannotDirectCrit).toBe(true);
    expect(pyro?.modifiers.critRateToDotMult).toBe(true);

    const enemy = makeEnemy({ armorType: 'null_boss' });

    // Direct hit cannot crit even with 150% critRate and forceCrit = true
    const directRes = computeDamage({
      baseDamage: 100,
      coreAtk: 0,
      atkScale: 0,
      element: 'thermal',
      target: enemy,
      critRate: 1.5,
      critMult: 2.5,
      forceCrit: true,
      isDot: false,
      coreModifiers: pyro?.modifiers,
    });
    expect(directRes.isCrit).toBe(false);
    expect(directRes.critMultiplier).toBe(1.0);
    expect(directRes.finalDamage).toBeCloseTo(100, 8);

    // DoT hit converts Crit Rate 1:1 into DoT multiplier (1 + 0.65 = 1.65)
    const dotRes = computeDamage({
      baseDamage: 100,
      coreAtk: 0,
      atkScale: 0,
      element: 'thermal',
      target: enemy,
      critRate: 0.65,
      critMult: 2.5,
      isDot: true,
      coreModifiers: pyro?.modifiers,
    });
    expect(dotRes.critMultiplier).toBeCloseTo(1.65, 8);
    expect(dotRes.finalDamage).toBeCloseTo(165, 8);

    // Voltaic penalty (-30% -> 0.7x)
    const voltRes = computeDamage({
      baseDamage: 100,
      coreAtk: 0,
      atkScale: 0,
      element: 'voltaic',
      target: enemy,
      critRate: 0.5,
      critMult: 1.5,
      isDot: false,
      coreModifiers: pyro?.modifiers,
    });
    expect(voltRes.ruleMultiplier).toBeCloseTo(0.7, 8);
    expect(voltRes.finalDamage).toBeCloseTo(70, 8);
  });

  it('converts crit overflow (>100% crit rate) directly into crit multiplier', () => {
    const enemy = makeEnemy({ armorType: 'null_boss' });
    const res = computeDamage({
      baseDamage: 100,
      coreAtk: 0,
      atkScale: 0,
      element: 'kinetic',
      target: enemy,
      critRate: 1.42,
      critMult: 1.6,
      critRoll: 0.99, // even worst roll must crit when critRate >= 1
    });

    expect(res.isCrit).toBe(true);
    expect(res.critOverflow).toBeCloseTo(0.42, 8);
    expect(res.critMultiplier).toBeCloseTo(2.02, 8);
    expect(res.finalDamage).toBeCloseTo(202, 8);
  });

  it('enforces Boss Paralyze 50% duration and 3.5s diminishing cooldown immunity', () => {
    const boss = makeEnemy({ isBoss: true, armorType: 'null_boss', hp: 5000, maxHp: 5000 });

    // First paralyze succeeds with 50% duration
    const first = applyStatus(boss, 'paralyze');
    expect(first.applied).toBe(true);
    expect(first.blockedByImmunity).toBe(false);
    expect(boss.statuses.paralyze?.remainingSec).toBeCloseTo(
      PARALYZE_DURATION_SEC * BOSS_CC_DURATION_MULT,
      8,
    );
    expect(boss.paralyzeImmunitySec).toBeCloseTo(PARALYZE_IMMUNITY_CD_SEC, 8);

    // Immediate re-application is blocked by immunity
    const blocked1 = applyStatus(boss, 'paralyze');
    expect(blocked1.applied).toBe(false);
    expect(blocked1.blockedByImmunity).toBe(true);

    // Tick past the 0.3s stun so paralyze expires
    const t1 = tickStatuses(boss, 0.35);
    expect(t1.paralyzeExpired).toBe(true);
    expect(t1.isStunned).toBe(false);
    expect(boss.paralyzeImmunitySec).toBeCloseTo(PARALYZE_IMMUNITY_CD_SEC, 8);

    // Tick 2.0s into immunity -> still blocked
    tickStatuses(boss, 2.0);
    expect(boss.paralyzeImmunitySec).toBeCloseTo(1.5, 8);
    const blocked2 = applyStatus(boss, 'paralyze');
    expect(blocked2.applied).toBe(false);
    expect(blocked2.blockedByImmunity).toBe(true);

    // Tick remaining 1.6s -> immunity expires and paralyze can be applied again
    tickStatuses(boss, 1.6);
    expect(boss.paralyzeImmunitySec).toBe(0);
    const second = applyStatus(boss, 'paralyze');
    expect(second.applied).toBe(true);
    expect(second.blockedByImmunity).toBe(false);
  });

  it('detonates active Burn stacks for instant multiplied damage and clears stacks', () => {
    const enemy = makeEnemy({ armorType: 'null_boss', hp: 2000, maxHp: 2000 });
    applyStatus(enemy, 'burn', { stacks: 6, durationSec: 4.0, sourceDps: 20 });

    // 6 stacks * 20 dps * 4.0s * 3.0 detonationMult = 1440 raw
    // With PYROCLAST-X critRateToDotMult & critRate = 0.25 -> 1440 * 1.25 = 1800
    const res = detonateBurn(enemy, {
      detonationMult: 3.0,
      critRate: 0.25,
      coreModifiers: { critRateToDotMult: true },
    });

    expect(res.detonated).toBe(true);
    expect(res.consumedStacks).toBe(6);
    expect(res.remainingSecConsumed).toBeCloseTo(4.0, 8);
    expect(res.damage).toBeCloseTo(1800, 8);
    expect(res.killed).toBe(false);
    expect(enemy.hp).toBeCloseTo(200, 8);
    expect(enemy.statuses.burn).toBeUndefined();

    // Detonating again with no Burn does nothing
    const emptyRes = detonateBurn(enemy, { detonationMult: 3.0 });
    expect(emptyRes.detonated).toBe(false);
    expect(emptyRes.damage).toBe(0);
  });

  it('caps combined Slow + Chill at SLOW_CAP (65%) and triggers Frozen at 5 Chill stacks', () => {
    const enemy = makeEnemy({ armorType: 'swarm_poly' });
    applyStatus(enemy, 'slow', { slowAmount: 0.55 });
    applyStatus(enemy, 'chill', { stacks: 4 }); // 4 * 0.08 = 0.32 -> 0.55 + 0.32 = 0.87 -> capped at 0.65
    expect(getEffectiveSlow(enemy)).toBeCloseTo(SLOW_CAP, 8);

    // 5th Chill stack converts to Frozen and clears Chill
    const freezeTrigger = applyStatus(enemy, 'chill', { stacks: 1 });
    expect(CHILL_FREEZE_THRESHOLD).toBe(5);
    expect(freezeTrigger.triggeredFreeze).toBe(true);
    expect(enemy.statuses.chill).toBeUndefined();
    expect(enemy.statuses.frozen).toBeDefined();
  });
});
