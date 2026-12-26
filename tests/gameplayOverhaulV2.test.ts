import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../src/core/combatEngine';
import { ContentRegistry } from '../src/systems/contentRegistry';
import { formatSkillBadge, SKILL_ICONS, SKILL_ZH_NAMES } from '../src/types/contracts';
import { countEquippedChip } from '../src/systems/chipMotherboard';

describe('Gameplay Overhaul v2.0 — Fixed Waves, Anti-Inflation, Lead Aiming & [skill_icon+skill]', () => {
  it('assigns unique [skill_icon+skill] badges to all 16 base + DLC skills', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const skills = registry.getAllSkills();
    expect(skills.length).toBe(16);

    const icons = new Set<string>();
    for (const s of skills) {
      const icon = SKILL_ICONS[s.id];
      const zh = SKILL_ZH_NAMES[s.id];
      expect(icon).toBeTruthy();
      expect(zh).toBeTruthy();
      icons.add(icon!);
      expect(formatSkillBadge(s.id)).toBe(`[${icon} ${zh}]`);
    }
    expect(icons.size).toBe(16);
  });

  it('spawns exact fixed enemy count per wave, awards +20% early-clear bonus, and prevents shop buyout inflation', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const engine = new CombatEngine(
      {
        coreId: 'aegis_01',
        stageId: 1,
        mode: 'campaign',
        threatLevel: 0,
        seed: 424242,
        equippedChipIds: ['chip_cpu_ballistics', 'chip_cpu_ballistics'],
        firmwareLevels: {},
        enabledDlcIds: [],
      },
      registry,
    );

    expect(countEquippedChip(['chip_cpu_ballistics', 'chip_cpu_ballistics'], 'chip_cpu_ballistics')).toBe(2);

    const startSnap = engine.getSnapshot();
    expect(startSnap.waveTotalEnemies).toBeGreaterThanOrEqual(16);
    expect(startSnap.interestCap).toBe(0);

    // Step through Wave 1 at fixed 1/60s until shop opens
    for (let i = 0; i < 60 * 35; i++) {
      if (engine.getSnapshot().phase !== 'combat') break;
      engine.step(1 / 60);
    }

    const shopSnap = engine.getSnapshot();
    expect(shopSnap.phase).toBe('shop');
    expect(shopSnap.waveSpawnedEnemies).toBe(shopSnap.waveTotalEnemies);
    expect(shopSnap.lastInterestEarned).toBe(0);

    // If cleared early, bonus > 0 and carryOver == 0; if timed out, bonus == 0 and carryOver > 0
    if (shopSnap.carryOverEnemies === 0) {
      expect(shopSnap.lastEarlyClearBonus).toBeGreaterThan(0);
    } else {
      expect(shopSnap.lastEarlyClearBonus).toBe(0);
      expect(shopSnap.enemies.length).toBe(shopSnap.carryOverEnemies);
    }

    // Strict anti-inflation: Wave 1 total shards cannot buy all 4 shop items
    const totalShopCost = shopSnap.shopItems.reduce((acc, it) => acc + it.cost, 0);
    expect(shopSnap.shards).toBeLessThan(totalShopCost);
  });

  it('preserves surviving enemies on timeout carry-over into Wave 2', () => {
    const registry = new ContentRegistry();
    // High stage hpMultiplier + SWARMHOST-7 with no aux ensures timeout carry-over
    const engine = new CombatEngine(
      {
        coreId: 'swarmhost_7',
        stageId: 30, // Sector 5 high HP guarantees survivors at wave 1 timeout (30s)
        mode: 'campaign',
        threatLevel: 15,
        seed: 99999,
        equippedChipIds: [],
        firmwareLevels: {},
        enabledDlcIds: [],
      },
      registry,
    );

    for (let i = 0; i < 60 * 32; i++) {
      if (engine.getSnapshot().phase !== 'combat') break;
      engine.step(1 / 60);
    }

    const timeoutSnap = engine.getSnapshot();
    expect(timeoutSnap.phase).toBe('shop');
    expect(timeoutSnap.carryOverEnemies).toBeGreaterThan(0);
    expect(timeoutSnap.lastEarlyClearBonus).toBe(0);

    const carriedCount = timeoutSnap.carryOverEnemies;
    expect(engine.startNextWave()).toBe(true);
    const wave2Snap = engine.getSnapshot();
    expect(wave2Snap.wave).toBe(2);
    expect(wave2Snap.enemies.length).toBe(carriedCount);
  });
});
