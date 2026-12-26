import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../src/core/combatEngine';
import { ContentRegistry } from '../src/systems/contentRegistry';
import { computeFirmwareBonuses, FIRMWARE_TREE } from '../src/systems/chipMotherboard';
import { getArmorIntel, getSkillTaxonomyLabels } from '../src/systems/i18n';
import {
  formatSkillBadge,
  type EnemyArmorType,
  type LanguageCode,
} from '../src/types/contracts';

describe('Plan v2.1 — Wave Pacing, Stage 2 Mutator Fix, Bilingual i18n & Firmware Curve', () => {
  it('enforces fixed 30s standard wave duration and spawns 100% of waveTotalEnemies by t <= 25.05s', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const engine = new CombatEngine(
      {
        coreId: 'aegis_01',
        stageId: 1,
        mode: 'campaign',
        threatLevel: 0,
        seed: 202601,
        equippedChipIds: ['chip_cpu_ballistics', 'chip_lidar_point_blank'],
        firmwareLevels: {},
        enabledDlcIds: [],
      },
      registry,
    );

    const initialSnap = engine.getSnapshot();
    expect(initialSnap.waveDurationSec).toBe(30);
    expect(initialSnap.waveTotalEnemies).toBeGreaterThan(0);

    // Step at fixed dt = 1/60 for 25.05s (1503 ticks)
    const ticks = Math.ceil(25.05 * 60);
    for (let i = 0; i < ticks; i++) {
      if (engine.getSnapshot().phase !== 'combat') break;
      engine.step(1 / 60);
    }

    const afterSnap = engine.getSnapshot();
    expect(afterSnap.waveSpawnedEnemies).toBe(afterSnap.waveTotalEnemies);
  });

  it('sets boss wave duration to 90s in boss_rush mode', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const engine = new CombatEngine(
      {
        coreId: 'aegis_01',
        stageId: 1,
        mode: 'boss_rush',
        threatLevel: 0,
        seed: 202602,
        equippedChipIds: ['chip_cpu_ballistics', 'chip_lidar_point_blank'],
        firmwareLevels: {},
        enabledDlcIds: [],
      },
      registry,
    );

    const snap = engine.getSnapshot();
    expect(snap.waveDurationSec).toBe(90);
  });

  it('fixes Stage 2 mutator bug: Wave 1 and Wave 2 on Stage 2 have the same waveTotalEnemies as Stage 1', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const makeEngine = (stageId: number) =>
      new CombatEngine(
        {
          coreId: 'aegis_01',
          stageId,
          mode: 'campaign',
          threatLevel: 0,
          seed: 777777,
          equippedChipIds: ['chip_cpu_ballistics', 'chip_lidar_point_blank'],
          firmwareLevels: {},
          enabledDlcIds: [],
        },
        registry,
      );

    const stage1 = makeEngine(1);
    const stage2 = makeEngine(2);

    // Wave 1 check
    expect(stage2.getSnapshot().waveTotalEnemies).toBe(stage1.getSnapshot().waveTotalEnemies);

    // Advance both to Wave 2
    for (const eng of [stage1, stage2]) {
      for (let i = 0; i < 60 * 35; i++) {
        if (eng.getSnapshot().phase !== 'combat') break;
        eng.step(1 / 60);
      }
      expect(eng.getSnapshot().phase).toBe('shop');
      expect(eng.startNextWave()).toBe(true);
      expect(eng.getSnapshot().wave).toBe(2);
    }

    // Wave 2 check
    expect(stage2.getSnapshot().waveTotalEnemies).toBe(stage1.getSnapshot().waveTotalEnemies);
  });

  it('provides valid bilingual zh-TW and en badges, 3-tag taxonomy for all 16 skills, and armor intel for all 5 armor types', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const skills = registry.getAllSkills();
    expect(skills.length).toBe(16);

    const langs: LanguageCode[] = ['zh-TW', 'en'];
    for (const lang of langs) {
      for (const skill of skills) {
        const badge = formatSkillBadge(skill.id, lang);
        expect(badge).toMatch(/^\[.+ .+\]$/);

        const tax = getSkillTaxonomyLabels(skill.id, lang);
        expect(tax.elementLabel.trim().length).toBeGreaterThan(0);
        expect(tax.attackLabel.trim().length).toBeGreaterThan(0);
        expect(tax.scopeLabel.trim().length).toBeGreaterThan(0);
      }
    }

    const armorTypes: EnemyArmorType[] = [
      'swarm_poly',
      'armored_hex',
      'phase_prism',
      'fractal_regen',
      'null_boss',
    ];
    for (const lang of langs) {
      for (const armorType of armorTypes) {
        const intel = getArmorIntel(armorType, lang);
        expect(intel.name.trim().length).toBeGreaterThan(0);
        expect(intel.trait.trim().length).toBeGreaterThan(0);
        expect(intel.sides).toBeGreaterThanOrEqual(3);
        expect(Array.isArray(intel.weaknesses)).toBe(true);
        expect(Array.isArray(intel.resistances)).toBe(true);
        // No element can be both a weakness and a resistance
        for (const w of intel.weaknesses) {
          expect(intel.resistances).not.toContain(w);
        }
      }
    }
  });

  it('obeys Plan v2.1 Firmware growth curve: 40 nodes <= 3,700 NE, earliest <= 20 NE, atkPct+hpPct <= 0.25, maxComputeTB <= 24', () => {
    expect(FIRMWARE_TREE.length).toBe(40);

    const totalCost = FIRMWARE_TREE.reduce(
      (sum, node) => sum + node.costPerLevel * node.maxLevel,
      0,
    );
    expect(totalCost).toBeLessThanOrEqual(3700);

    const minNodeCost = Math.min(...FIRMWARE_TREE.map((n) => n.costPerLevel));
    expect(minNodeCost).toBeLessThanOrEqual(20);

    const maxedLevels: Record<string, number> = {};
    for (const node of FIRMWARE_TREE) {
      maxedLevels[node.id] = node.maxLevel;
    }

    const bonuses = computeFirmwareBonuses(maxedLevels);
    expect(bonuses.atkPct + bonuses.hpPct).toBeLessThanOrEqual(0.25 + 1e-9);
    expect(bonuses.maxComputeTB).toBeLessThanOrEqual(24);
  });
});
