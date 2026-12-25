import { describe, expect, it } from 'vitest';
import { SeededPRNG } from '../src/core/prng.ts';
import { DLC_CRYOGENIC_ID } from '../src/dlc/cryogenicProtocol.ts';
import { ContentRegistry } from '../src/systems/contentRegistry.ts';
import {
  computeInterest,
  computeRerollCost,
  generateShopOfferings,
  getEligibleCombos,
  toggleLockShopItem,
} from '../src/systems/waveShop.ts';
import type { EquippedSkillState } from '../src/types/contracts.ts';

function makeSkillState(skillId: string, level: number = 1): EquippedSkillState {
  return {
    skillId,
    level,
    chains: {},
    cooldownTimer: 0,
    totalDamageDealt: 0,
  };
}

describe('Wave Shop, Anti-Dilution & Economy', () => {
  it('enforces compound interest caps (base 30 vs BROKER-77 100 + chip bonus)', () => {
    const registry = new ContentRegistry();
    const aegis = registry.getCore('aegis_01')!;
    const broker = registry.getCore('broker_77')!;

    expect(computeInterest(0, aegis)).toBe(0);
    expect(computeInterest(99, aegis)).toBe(9);
    expect(computeInterest(250, aegis)).toBe(25);
    expect(computeInterest(300, aegis)).toBe(30);
    expect(computeInterest(9999, aegis)).toBe(30);

    // Chip bonus (+15) lifts base cap from 30 -> 45
    expect(computeInterest(600, aegis, 15)).toBe(45);

    // BROKER-77 has interestCapBonus = 70 -> cap = 100
    expect(computeInterest(750, broker)).toBe(75);
    expect(computeInterest(1000, broker)).toBe(100);
    expect(computeInterest(5000, broker)).toBe(100);
    expect(computeInterest(2000, broker, 15)).toBe(115);
  });

  it('computes dynamic escalating reroll cost formula accurately', () => {
    // RerollCost(w, r) = floor(4 + 1.5 * w) + r * floor(2 + 0.8 * w)
    const cases: Array<[number, number, number]> = [
      [1, 0, Math.floor(4 + 1.5 * 1) + 0 * Math.floor(2 + 0.8 * 1)], // 5
      [1, 1, Math.floor(4 + 1.5 * 1) + 1 * Math.floor(2 + 0.8 * 1)], // 5 + 2 = 7
      [1, 3, Math.floor(4 + 1.5 * 1) + 3 * Math.floor(2 + 0.8 * 1)], // 5 + 6 = 11
      [10, 0, Math.floor(4 + 1.5 * 10) + 0 * Math.floor(2 + 0.8 * 10)], // 19
      [10, 2, Math.floor(4 + 1.5 * 10) + 2 * Math.floor(2 + 0.8 * 10)], // 19 + 20 = 39
      [20, 4, Math.floor(4 + 1.5 * 20) + 4 * Math.floor(2 + 0.8 * 20)], // 34 + 72 = 106
    ];

    for (const [w, r, expected] of cases) {
      expect(computeRerollCost(w, r)).toBe(expected);
    }

    // 50% discount (e.g. Clearance Protocol Bus first reroll)
    expect(computeRerollCost(10, 0, 0.5)).toBe(Math.floor(19 * 0.5));
  });

  it('preserves free-locked shop items across waves and rerolls', () => {
    const registry = new ContentRegistry();
    const prng = new SeededPRNG(20261225);

    const primary = makeSkillState('autocannon', 2);
    const aux = [makeSkillState('arc_orb', 1)];

    const wave3Items = generateShopOfferings(
      {
        wave: 3,
        coreId: 'aegis_01',
        primarySkill: primary,
        auxSkills: aux,
        activeCombos: [],
        hardpoints: [],
      },
      registry,
      prng,
    );
    expect(wave3Items.length).toBe(4);

    // Lock slot 0 and slot 2
    let lockedItems = toggleLockShopItem(wave3Items, wave3Items[0]!.uid);
    lockedItems = toggleLockShopItem(lockedItems, wave3Items[2]!.uid);
    expect(lockedItems[0]!.locked).toBe(true);
    expect(lockedItems[1]!.locked).toBe(false);
    expect(lockedItems[2]!.locked).toBe(true);

    // Transition to wave 4
    const wave4Items = generateShopOfferings(
      {
        wave: 4,
        coreId: 'aegis_01',
        primarySkill: primary,
        auxSkills: aux,
        activeCombos: [],
        hardpoints: [],
        previousOfferings: lockedItems,
      },
      registry,
      prng,
    );

    expect(wave4Items.length).toBe(4);
    // Both locked items must be preserved verbatim at the start
    expect(wave4Items.some((it) => it.uid === wave3Items[0]!.uid && it.locked)).toBe(true);
    expect(wave4Items.some((it) => it.uid === wave3Items[2]!.uid && it.locked)).toBe(true);
    // Remaining 2 slots are freshly rolled for wave 4
    const freshCount = wave4Items.filter((it) => !it.locked).length;
    expect(freshCount).toBe(2);
  });

  it('CRITICAL ANTI-DILUTION: 0% unowned new skill cards over 10,000 rolls when aux slots are full', () => {
    const registry = new ContentRegistry([DLC_CRYOGENIC_ID]);
    const prng = new SeededPRNG(133742);

    const setups: Array<{
      coreId: string;
      primary: EquippedSkillState;
      aux: EquippedSkillState[];
      rolls: number;
    }> = [
      {
        // AEGIS-01: maxAuxSlots = 4
        coreId: 'aegis_01',
        primary: makeSkillState('autocannon', 2),
        aux: [
          makeSkillState('arc_orb', 2),
          makeSkillState('pulse_beam', 2),
          makeSkillState('stasis_field', 2),
          makeSkillState('vortex_well', 2),
        ],
        rolls: 5000,
      },
      {
        // MONOLITH-1: maxAuxSlots = 1
        coreId: 'monolith_1',
        primary: makeSkillState('focus_lance', 3),
        aux: [makeSkillState('stasis_field', 2)],
        rolls: 2500,
      },
      {
        // SINGULARITY-9: maxAuxSlots = 5
        coreId: 'singularity_9',
        primary: makeSkillState('stasis_field', 2),
        aux: [
          makeSkillState('vortex_well', 2),
          makeSkillState('pulse_beam', 2),
          makeSkillState('matrix_drone', 2),
          makeSkillState('blaze_saw', 2),
          makeSkillState('permafrost_zone', 2),
        ],
        rolls: 2500,
      },
    ];

    let totalRolls = 0;
    let unownedNewSkillAppearances = 0;

    for (const setup of setups) {
      for (let i = 0; i < setup.rolls; i++) {
        totalRolls++;
        const items = generateShopOfferings(
          {
            wave: (i % 20) + 1,
            coreId: setup.coreId,
            primarySkill: setup.primary,
            auxSkills: setup.aux,
            activeCombos: [],
            hardpoints: [],
          },
          registry,
          prng,
        );
        for (const item of items) {
          if (item.kind === 'skill_new') {
            unownedNewSkillAppearances++;
          }
        }
      }
    }

    expect(totalRolls).toBe(10000);
    expect(unownedNewSkillAppearances).toBe(0);
  });

  it('strictly forbids [projectile] skills from appearing in SINGULARITY-9 shop rolls', () => {
    const registry = new ContentRegistry([DLC_CRYOGENIC_ID]);
    const prng = new SeededPRNG(999111);

    const primary = makeSkillState('stasis_field', 1);
    const aux: EquippedSkillState[] = []; // Empty aux slots -> skill_new actively rolls

    let projectileSkillOffered = 0;
    let newSkillsOffered = 0;

    for (let i = 0; i < 2000; i++) {
      const items = generateShopOfferings(
        {
          wave: (i % 15) + 1,
          coreId: 'singularity_9',
          primarySkill: primary,
          auxSkills: aux,
          activeCombos: [],
          hardpoints: [],
        },
        registry,
        prng,
      );
      for (const item of items) {
        if (item.kind === 'skill_new') {
          newSkillsOffered++;
          const def = registry.getSkill(item.refId);
          if (def?.tags.includes('projectile')) {
            projectileSkillOffered++;
          }
        }
      }
    }

    expect(newSkillsOffered).toBeGreaterThan(0);
    expect(projectileSkillOffered).toBe(0);
  });

  it('unlocks Cross-Skill Combo cards only when both skillA & skillB reach Lv >= 2', () => {
    const registry = new ContentRegistry();
    // combo_superconductor_rail requires autocannon + arc_orb both >= Lv 2
    const primaryLv1 = makeSkillState('autocannon', 1);
    const primaryLv2 = makeSkillState('autocannon', 2);
    const arcLv1 = makeSkillState('arc_orb', 1);
    const arcLv2 = makeSkillState('arc_orb', 2);

    // Neither at Lv 2
    expect(getEligibleCombos(primaryLv1, [arcLv1], [], registry)).toHaveLength(0);
    // Only one at Lv 2
    expect(getEligibleCombos(primaryLv2, [arcLv1], [], registry)).toHaveLength(0);
    expect(getEligibleCombos(primaryLv1, [arcLv2], [], registry)).toHaveLength(0);

    // Both at Lv >= 2 -> unlocked!
    const eligible = getEligibleCombos(primaryLv2, [arcLv2], [], registry);
    expect(eligible.some((c) => c.id === 'combo_superconductor_rail')).toBe(true);

    // Once owned in activeCombos -> no longer eligible
    const afterOwned = getEligibleCombos(
      primaryLv2,
      [arcLv2],
      ['combo_superconductor_rail'],
      registry,
    );
    expect(afterOwned.some((c) => c.id === 'combo_superconductor_rail')).toBe(false);
  });
});
