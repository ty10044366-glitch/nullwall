import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../src/core/combatEngine.ts';
import { DLC_CRYOGENIC_ID } from '../src/dlc/cryogenicProtocol.ts';
import {
  FIRMWARE_TREE,
  canEquipChip,
  computeFirmwareBonuses,
  computeUsedComputeTB,
  craftChipDeterministic,
  salvageChip,
} from '../src/systems/chipMotherboard.ts';
import { ContentRegistry } from '../src/systems/contentRegistry.ts';
import {
  createDefaultSaveData,
  deserializeSignedSave,
  getDailySeed,
  recordDailyScore,
  sanitizeLoadoutForEntitlements,
  serializeSignedSave,
  signSaveData,
  verifySaveSignature,
} from '../src/systems/saveAndEntitlement.ts';
import {
  CHIP_MOTHERBOARD_MAX_TB,
  FIRMWARE_MAX_STAT_BOOST,
  type PlayerSaveData,
  type RunConfig,
} from '../src/types/contracts.ts';

function runDeterministicWaves(config: RunConfig, registry: ContentRegistry, targetWave: number) {
  const engine = new CombatEngine(config, registry);
  let steps = 0;
  const maxSteps = 25000;

  while (steps < maxSteps) {
    const snap = engine.getSnapshot();
    if (snap.phase === 'victory' || snap.phase === 'defeat') break;
    if (snap.wave > targetWave) break;

    if (snap.phase === 'combat') {
      if (snap.overdriveCharge >= 100) {
        engine.triggerOverdrive();
      }
      engine.step(0.05);
    } else if (snap.phase === 'shop') {
      if (snap.wave >= targetWave) {
        // Snapshot right at the end of targetWave
        return engine.getSnapshot();
      }
      // Deterministically buy the first affordable item
      for (const item of snap.shopItems) {
        if (!item.purchased && item.cost <= engine.getSnapshot().shards) {
          engine.buyShopItem(item.uid);
        }
      }
      engine.startNextWave();
    }
    steps++;
  }
  return engine.getSnapshot();
}

describe('Adaptive Chip Motherboard, Firmware Cap, Daily Determinism & Entitlements', () => {
  it('enforces 24 TB Compute Capacity motherboard limit and unique sockets', () => {
    const registry = new ContentRegistry();
    const lookup = (id: string) => registry.getChip(id);

    // 7 (CPU) + 5 (GPU) + 6 (RAM) + 6 (PSU) = 24 TB exact
    const equipped24 = [
      'chip_cpu_bifurcation', // 7 TB (CPU)
      'chip_gpu_thermal_cascade', // 5 TB (GPU)
      'chip_ram_giant_slayer', // 6 TB (RAM)
      'chip_psu_bastion_tank', // 6 TB (PSU)
    ];
    expect(computeUsedComputeTB(equipped24, lookup)).toBe(24);

    // Equipping any additional chip (even 2 TB LIDAR) must fail (> 24 TB)
    const overCap = canEquipChip(equipped24, 'chip_lidar_long_range', lookup, 24);
    expect(overCap.ok).toBe(false);
    expect(overCap.nextTB).toBe(26);

    // Even if someone passes maxComputeTB = 30, hard cap CHIP_MOTHERBOARD_MAX_TB (24) still blocks it
    const overHardCap = canEquipChip(equipped24, 'chip_lidar_long_range', lookup, 30);
    expect(overHardCap.ok).toBe(false);

    // v2.0 Socket-free duplicate stacking: same socket & even same chip ID are allowed within 24 TB
    const dupSocket = canEquipChip(['chip_cpu_ballistics'], 'chip_cpu_parallel_alu', lookup, 24);
    expect(dupSocket.ok).toBe(true);
    expect(dupSocket.nextTB).toBe(6);

    const dupSameChip = canEquipChip(['chip_cpu_ballistics', 'chip_cpu_ballistics'], 'chip_cpu_ballistics', lookup, 24);
    expect(dupSameChip.ok).toBe(true);
    expect(dupSameChip.nextTB).toBe(6);
  });

  it('enforces 40-node Firmware Tree hard cap (atkPct + hpPct <= 0.25 and maxComputeTB <= 24)', () => {
    expect(FIRMWARE_TREE.length).toBe(40);

    // Max out every single node (and even try bogus high levels)
    const maxedLevels: Record<string, number> = {};
    for (const node of FIRMWARE_TREE) {
      maxedLevels[node.id] = 99;
    }

    const bonuses = computeFirmwareBonuses(maxedLevels);
    expect(bonuses.atkPct + bonuses.hpPct).toBeLessThanOrEqual(FIRMWARE_MAX_STAT_BOOST + 1e-9);
    expect(bonuses.atkPct).toBeCloseTo(0.125, 8);
    expect(bonuses.hpPct).toBeCloseTo(0.125, 8);
    expect(bonuses.maxComputeTB).toBe(CHIP_MOTHERBOARD_MAX_TB);
  });

  it('verifies zero-RNG deterministic Salvage & Blueprint Fab crafting', () => {
    const registry = new ContentRegistry();
    const lookup = (id: string) => registry.getChip(id);

    const targetChipId = 'chip_cpu_bifurcation'; // craftCostFlux = 260
    const chipDef = lookup(targetChipId)!;
    expect(salvageChip(targetChipId, lookup)).toBe(Math.floor(chipDef.craftCostFlux * 0.5));

    // Insufficient flux fails cleanly
    const poorSave: PlayerSaveData = {
      ...createDefaultSaveData(),
      siliconFlux: 100,
    };
    const failRes = craftChipDeterministic(poorSave, targetChipId, lookup);
    expect(failRes.ok).toBe(false);
    expect(failRes.save.unlockedChipIds).not.toContain(targetChipId);

    // Sufficient flux deterministically unlocks exact chip and deducts exact flux
    const richSave: PlayerSaveData = {
      ...createDefaultSaveData(),
      siliconFlux: 300,
    };
    const okRes = craftChipDeterministic(richSave, targetChipId, lookup);
    expect(okRes.ok).toBe(true);
    expect(okRes.save.siliconFlux).toBe(300 - chipDef.craftCostFlux);
    expect(okRes.save.unlockedChipIds).toContain(targetChipId);

    // Duplicate craft is rejected
    const dupRes = craftChipDeterministic(okRes.save, targetChipId, lookup);
    expect(dupRes.ok).toBe(false);
  });

  it('verifies Daily Seeded determinism (identical wave 1-5 snapshot) and dual-leaderboard fairness', () => {
    const seed = getDailySeed('2026-12-25', 'daily_base');
    expect(seed).toBe(getDailySeed('2026-12-25', 'daily_base'));
    expect(seed).not.toBe(getDailySeed('2026-12-25', 'daily_open'));

    const config: RunConfig = {
      coreId: 'aegis_01',
      stageId: 1,
      mode: 'daily_base',
      threatLevel: 0,
      seed,
      equippedChipIds: ['chip_cpu_ballistics', 'chip_lidar_point_blank'],
      firmwareLevels: {},
      enabledDlcIds: [],
    };

    const snapA = runDeterministicWaves(config, new ContentRegistry(), 5);
    const snapB = runDeterministicWaves(config, new ContentRegistry(), 5);

    expect(snapA.wave).toBe(5);
    expect(snapA.wave).toBe(snapB.wave);
    expect(snapA.firewallHp).toBe(snapB.firewallHp);
    expect(snapA.shards).toBe(snapB.shards);
    expect(snapA.stats.totalDamage).toBeCloseTo(snapB.stats.totalDamage, 8);
    expect(snapA.stats.totalKills).toBe(snapB.stats.totalKills);
    expect(snapA.shopItems.map((i) => i.refId)).toEqual(snapB.shopItems.map((i) => i.refId));

    // Dual-leaderboard fairness guard
    const fullRegistry = new ContentRegistry([DLC_CRYOGENIC_ID]);
    const save = createDefaultSaveData();

    // Base loadout accepted on daily_base
    const validBase = recordDailyScore(
      save,
      {
        date: '2026-12-25',
        score: 12500,
        wave: 20,
        coreId: 'aegis_01',
        buildCode: 'NW1-TEST',
        usedSkillIds: ['autocannon', 'arc_orb'],
        usedComboIds: ['combo_superconductor_rail'],
        usedChipIds: ['chip_cpu_ballistics'],
        usedDlcIds: [],
      },
      'daily_base',
      fullRegistry,
    );
    expect(validBase.ok).toBe(true);
    expect(validBase.save.dailyScoresBase).toHaveLength(1);

    // DLC core rejected on daily_base
    const dlcCoreReject = recordDailyScore(
      save,
      {
        date: '2026-12-25',
        score: 15000,
        wave: 20,
        coreId: 'glacier_0',
        buildCode: 'NW1-DLC',
        usedSkillIds: ['permafrost_zone'],
        usedComboIds: [],
        usedChipIds: [],
        usedDlcIds: [],
      },
      'daily_base',
      fullRegistry,
    );
    expect(dlcCoreReject.ok).toBe(false);

    // DLC chip rejected on daily_base
    const dlcChipReject = recordDailyScore(
      save,
      {
        date: '2026-12-25',
        score: 15000,
        wave: 20,
        coreId: 'aegis_01',
        buildCode: 'NW1-DLC-CHIP',
        usedSkillIds: ['autocannon'],
        usedComboIds: [],
        usedChipIds: ['chip_cryo_cpu_shatter'],
        usedDlcIds: [],
      },
      'daily_base',
      fullRegistry,
    );
    expect(dlcChipReject.ok).toBe(false);

    // DLC skill rejected on daily_base
    const dlcSkillReject = recordDailyScore(
      save,
      {
        date: '2026-12-25',
        score: 15000,
        wave: 20,
        coreId: 'aegis_01',
        buildCode: 'NW1-DLC-SKILL',
        usedSkillIds: ['autocannon', 'cryo_lance'],
        usedComboIds: [],
        usedChipIds: [],
        usedDlcIds: [],
      },
      'daily_base',
      fullRegistry,
    );
    expect(dlcSkillReject.ok).toBe(false);

    // DLC loadout IS accepted on daily_open
    const dlcOpenAccept = recordDailyScore(
      save,
      {
        date: '2026-12-25',
        score: 15000,
        wave: 20,
        coreId: 'glacier_0',
        buildCode: 'NW1-DLC-OPEN',
        usedSkillIds: ['permafrost_zone', 'cryo_lance'],
        usedComboIds: ['combo_thermal_shock'],
        usedChipIds: ['chip_cryo_cpu_shatter'],
        usedDlcIds: [DLC_CRYOGENIC_ID],
      },
      'daily_open',
      fullRegistry,
    );
    expect(dlcOpenAccept.ok).toBe(true);
    expect(dlcOpenAccept.save.dailyScoresOpen).toHaveLength(1);
  });

  it('enforces Graceful Entitlement Fallback without data loss when DLC 1 is disabled', () => {
    const fullRegistry = new ContentRegistry([DLC_CRYOGENIC_ID]);

    // Player earned DLC 1 Cryo cores & chips on PC, then synced save to a device with cryogenicProtocol: false
    const cloudSave: PlayerSaveData = signSaveData({
      ...createDefaultSaveData(),
      unlockedCoreIds: ['aegis_01', 'pyroclast_x', 'glacier_0', 'shatterpoint'],
      unlockedChipIds: [
        'chip_cpu_ballistics',
        'chip_lidar_point_blank',
        'chip_cryo_cpu_shatter',
        'chip_cryo_gpu_supercool',
      ],
      equippedChipIds: [
        'chip_lidar_point_blank',
        'chip_cryo_cpu_shatter',
        'chip_cryo_gpu_supercool',
      ],
      entitlements: {
        cryogenicProtocol: false,
        neonSupporterPack: false,
      },
    });

    // Verify signed serialization round-trip and tamper rejection
    const json = serializeSignedSave(cloudSave);
    const parsed = deserializeSignedSave(json);
    expect(parsed.ok).toBe(true);
    expect(verifySaveSignature(parsed.save!)).toBe(true);
    const tampered = deserializeSignedSave(json.replace('"siliconFlux":120', '"siliconFlux":99999'));
    expect(tampered.ok).toBe(false);

    // Sanitize active loadout when DLC 1 entitlement is false
    const sanitized = sanitizeLoadoutForEntitlements(parsed.save!, fullRegistry, 'glacier_0');

    // ZERO DATA LOSS: preservedSave still has ALL DLC cores and chips intact
    expect(sanitized.preservedSave.unlockedCoreIds).toContain('glacier_0');
    expect(sanitized.preservedSave.unlockedCoreIds).toContain('shatterpoint');
    expect(sanitized.preservedSave.unlockedChipIds).toContain('chip_cryo_cpu_shatter');
    expect(sanitized.preservedSave.unlockedChipIds).toContain('chip_cryo_gpu_supercool');
    expect(sanitized.preservedSave.equippedChipIds).toContain('chip_cryo_cpu_shatter');

    // Active loadout is safely downgraded to Base Game items only
    expect(sanitized.activeCoreId).toBe('aegis_01');
    expect(sanitized.activeEquippedChipIds).toEqual(['chip_lidar_point_blank']);
    expect(sanitized.lockedChipIds).toEqual(['chip_cryo_cpu_shatter', 'chip_cryo_gpu_supercool']);
    expect(sanitized.lockedCoreIds).toEqual(['glacier_0', 'shatterpoint']);
  });
});
