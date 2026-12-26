// ============================================================================
// NULLWALL — Deterministic Core Combat & Wave Simulation Engine
// Pure headless-safe TypeScript (zero DOM / Canvas / window dependencies).
// Runs identically in Browser 60/120 FPS and Node.js Monte-Carlo Simulation.
// ============================================================================

import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DANGER_ZONE_Y,
  ELEMENT_COLORS,
  FIREWALL_Y,
  SPAWN_ZONE_Y,
  type AudioEvent,
  type BeamVisual,
  type BossDef,
  type ElementType,
  type EnemyArmorType,
  type EnemyEntity,
  type EquippedSkillState,
  type FieldEntity,
  type FloatingText,
  type GameSnapshot,
  type GuardianCoreDef,
  type LanguageCode,
  type ParticleEvent,
  type ProjectileEntity,
  type RunConfig,
  type RunStats,
  type ShopItem,
  type SkillDef,
  type SkillTag,
  type StageDef,
} from '../types/contracts.ts';
import { ENDLESS_SUBNET_MUTATORS, type EndlessMutatorDef } from '../data/campaignAndBosses.ts';
import {
  computeFirmwareBonuses,
  type FirmwareBonusSummary,
} from '../systems/chipMotherboard.ts';
import type { ContentRegistry } from '../systems/contentRegistry.ts';
import { encodeBuildCode } from '../systems/saveAndEntitlement.ts';
import {
  computeInterest,
  computeRerollCost,
  computeTagCounts,
  computeTagSynergies,
  generateShopOfferings,
  toggleLockShopItem as toggleLockItemUtil,
  type TagSynergyBonuses,
  type WaveShopContext,
} from '../systems/waveShop.ts';
import {
  applyStatus,
  computeDamage,
  countDistinctStatuses,
  detonateBurn,
  tickStatuses,
} from './damagePipeline.ts';
import { SeededPRNG } from './prng.ts';
import { SpatialHash } from './spatialHash.ts';

const CORE_X = ARENA_WIDTH * 0.5;
const CORE_Y = FIREWALL_Y - 24;
const MAX_PARTICLES = 260;
const MAX_FLOATING_TEXTS = 72;
const MAX_BEAMS = 56;
const MAX_AUDIO_QUEUE = 48;
const MAX_PROJECTILES = 520;
const MAX_FIELDS = 42;
const MAX_ENEMIES = 420;
const MAX_SKILL_LEVEL = 5;

export class CombatEngine {
  private readonly config: RunConfig;
  private readonly registry: ContentRegistry;
  private readonly coreDef: GuardianCoreDef;
  private readonly stageDef: StageDef;
  private readonly firmware: FirmwareBonusSummary;
  private readonly prng: SeededPRNG;
  private readonly spatialHash: SpatialHash<EnemyEntity>;
  private readonly queryBuf: EnemyEntity[] = [];
  private readonly secondaryQueryBuf: EnemyEntity[] = [];

  private readonly equippedChipSet: Set<string>;
  private readonly activeComboSet: Set<string> = new Set();

  // Simulation state
  private phase: GameSnapshot['phase'] = 'combat';
  private wave = 1;
  private totalWaves: number;
  private waveTimerSec = 25;
  private waveDurationSec = 30;
  private waveElapsedSec = 0;
  private waveTotalEnemies = 19;
  private waveSpawnedEnemies = 0;
  private waveShardBudget = 28;
  private waveShardDistributed = 0;
  private carryOverEnemies = 0;
  private lastEarlyClearBonus = 0;
  private isBossWave = false;
  private bossSpawned = false;
  private spawnAccumulator = 0;
  private equippedChipCounts: Map<string, number> = new Map();

  private firewallHp: number;
  private firewallMaxHp: number;
  private armor: number;
  private shards: number;
  private overdriveCharge = 0;
  private overdriveActiveSec = 0;
  private invulnerableSec = 0;
  private priorityTargetId: number | null = null;
  private mutedAuxSlotIndex = -1;
  private seraphMuteTimer = 0;

  // Dynamic buffs & counters
  private bonusAtkPct = 0;
  private bonusCritRate = 0;
  private bonusCritMult = 0;
  private bonusArmorPen = 0;
  private bonusCdrPct = 0;
  private nextWaveOverflowAtkPct = 0;
  private reactiveBlocksLeft = 0;
  private prismWallSec = 0;
  private overclockRelaySec = 0;
  private prismSplitBuffSec = 0;
  private siegeCalibrationReady = false;
  private glacialBombardmentTimer = 0;
  private glacialBombardmentRemaining = 0;
  private autocannonShotCounter = 0;
  private voltaicJumpCounter = 0;
  private focusLanceTargetId: number | null = null;
  private focusLanceRampSec = 0;
  private focusLanceBurstTimer = 0;
  private focusLanceMicroFieldTimer = 0;
  private carrierPulseTimer = 0;

  // Loadout
  private primarySkill: EquippedSkillState;
  private auxSkills: EquippedSkillState[] = [];
  private activeCombos: string[] = [];
  private hardpoints: Array<{ id: string; cooldownLeft: number; maxCooldown: number }> = [];
  private tagCounts: Partial<Record<SkillTag, number>> = {};
  private tagSynergies: TagSynergyBonuses;

  // Entities
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private fields: FieldEntity[] = [];
  private beams: BeamVisual[] = [];
  private floatingTexts: FloatingText[] = [];
  private particles: ParticleEvent[] = [];
  private audioQueue: AudioEvent[] = [];

  // Shop & localization
  private language: LanguageCode = 'zh-TW';
  private shopItems: ShopItem[] = [];
  private shopRerollCount = 0;
  private shopRerollCost = 5;
  private freeRerollsLeft = 0;
  private lastInterestEarned = 0;
  private lastShopContext: WaveShopContext | null = null;
  private lastShopPrng: SeededPRNG | null = null;

  // Juice & mutators
  private hitStopSec = 0;
  private hitStopCooldownSec = 0;
  private screenShake = 0;
  private activeMutatorDef: EndlessMutatorDef | null = null;
  private stats: RunStats;
  private enemyDensityRatio = 0;
  private vfxLod = 0;

  // Per-wave combo / chain state
  private readonly superchargedProjIds = new Set<number>();
  private readonly glacialPrismHits = new Map<number, number>();
  private readonly permafrostDwellSec = new Map<number, number>();
  private readonly mirageDrones: Array<{
    x: number;
    y: number;
    remainingSec: number;
    fireTimer: number;
    damage: number;
  }> = [];
  private readonly stageMutatorFlags: {
    eliteShardBountyBonus: number;
    cryoSlowDurBonus: number;
    beamCritBonus: number;
    interestCapBonusPct: number;
    swarmDensityMult: number;
    eliteFreqMult: number;
  };

  constructor(config: RunConfig, registry: ContentRegistry) {
    this.config = config;
    this.registry = registry;

    const resolvedCore =
      registry.getCore(config.coreId) ?? registry.getCore('aegis_01') ?? registry.getAllCores()[0];
    if (!resolvedCore) {
      throw new Error('ContentRegistry contains no GuardianCoreDef entries.');
    }
    this.coreDef = resolvedCore;

    const resolvedStage =
      registry.getStage(config.stageId) ?? registry.getStage(1) ?? registry.getAllStages()[0];
    if (!resolvedStage) {
      throw new Error('ContentRegistry contains no StageDef entries.');
    }
    this.stageDef = resolvedStage;

    this.firmware = computeFirmwareBonuses(config.firmwareLevels);
    this.prng = new SeededPRNG(config.seed);
    this.spatialHash = new SpatialHash<EnemyEntity>(ARENA_WIDTH, ARENA_HEIGHT, 80);
    this.equippedChipSet = new Set(config.equippedChipIds);
    for (const cid of config.equippedChipIds) {
      this.equippedChipCounts.set(cid, (this.equippedChipCounts.get(cid) ?? 0) + 1);
    }

    const mutDesc = this.stageDef.mutatorDesc.toLowerCase();
    this.stageMutatorFlags = {
      eliteShardBountyBonus: mutDesc.includes('15% shard bounties') ? 0.15 : 0,
      cryoSlowDurBonus: mutDesc.includes('chill & slow duration') ? 0.15 : 0,
      beamCritBonus: mutDesc.includes('beam crit rate') ? 0.05 : 0,
      interestCapBonusPct: mutDesc.includes('interest cap') || mutDesc.includes('早清') ? 0.1 : 0,
      swarmDensityMult:
        mutDesc.includes('swarm density') || mutDesc.includes('swarm surge') ? 1.12 : 1.0,
      eliteFreqMult:
        mutDesc.includes('elite frequency') || mutDesc.includes('elite vanguard') ? 1.25 : 1.0,
    };

    // Chip startup bonuses (duplicate-stacking supported with anti-break caps)
    const nanoMeshCount = this.getChipCount('chip_psu_nano_mesh');
    const chipFlatHp = 150 * nanoMeshCount;
    const chipFlatArmor = 6 * nanoMeshCount;
    const chipStartShards = Math.min(20, 6 * this.getChipCount('chip_bus_compound_ledger'));
    this.reactiveBlocksLeft = Math.min(12, 5 * this.getChipCount('chip_psu_reactive_cap'));

    this.firewallMaxHp = Math.max(
      100,
      Math.round((this.coreDef.baseFirewallHp + chipFlatHp) * (1 + this.firmware.hpPct)),
    );
    this.firewallHp = this.firewallMaxHp;
    this.armor = this.coreDef.baseArmor + chipFlatArmor;
    this.shards = 30 + this.firmware.startingShards + chipStartShards;
    this.freeRerollsLeft = Math.min(5, this.firmware.freeRerollsPerRun);

    this.totalWaves =
      config.mode === 'boss_rush'
        ? Math.max(1, registry.getAllBosses().length)
        : this.stageDef.totalWaves;

    this.primarySkill = {
      skillId: this.coreDef.primaryWeaponId,
      level: 1,
      chains: {},
      cooldownTimer: 0.1,
      totalDamageDealt: 0,
    };

    this.tagCounts = computeTagCounts(
      this.primarySkill,
      this.auxSkills,
      this.hardpoints,
      this.registry,
      this.config.equippedChipIds,
    );
    this.tagSynergies = this.invokeComputeTagSynergies(this.tagCounts);

    this.stats = {
      totalDamage: 0,
      totalKills: 0,
      combosTriggered: 0,
      burnDamage: 0,
      shardsEarned: this.shards,
      maxShardsHeld: this.shards,
      firewallMinHpRatio: 1,
      elapsedSec: 0,
      highestWave: 1,
    };

    this.setupWave(1);
  }

  // ── Public Getters ─────────────────────────────────────────────────────────

  public getCoreDef(): GuardianCoreDef {
    return this.coreDef;
  }

  public getStageDef(): StageDef {
    return this.stageDef;
  }

  public getRegistry(): ContentRegistry {
    return this.registry;
  }

  public getLanguage(): LanguageCode {
    return this.language;
  }

  public setLanguage(lang: LanguageCode): void {
    if (this.language === lang) return;
    this.language = lang;
    this.recomputeTags();
    if (this.phase === 'shop' && this.lastShopContext && this.lastShopPrng) {
      const refreshed = this.invokeGenerateShopOfferings(
        this.lastShopContext,
        this.lastShopPrng.clone(),
      );
      const prevStateByKey = new Map<string, { purchased: boolean; locked: boolean }>();
      for (let i = 0; i < this.shopItems.length; i++) {
        const existing = this.shopItems[i];
        if (existing) {
          prevStateByKey.set(`${existing.kind}:${existing.refId}`, {
            purchased: existing.purchased,
            locked: existing.locked,
          });
        }
      }
      for (let i = 0; i < refreshed.length; i++) {
        const item = refreshed[i];
        if (!item) continue;
        const prev = prevStateByKey.get(`${item.kind}:${item.refId}`);
        if (prev) {
          item.purchased = prev.purchased;
          item.locked = prev.locked;
        }
      }
      this.shopItems = refreshed;
    }
  }

  public getBuildCode(): string {
    const skills = [
      { id: this.primarySkill.skillId, level: this.primarySkill.level },
      ...this.auxSkills.map((s) => ({ id: s.skillId, level: s.level })),
    ];
    return encodeBuildCode({
      coreId: this.coreDef.id,
      stageId: this.stageDef.id,
      skills,
      combos: [...this.activeCombos],
      chipIds: [...this.config.equippedChipIds],
      dlcIds: [...this.config.enabledDlcIds],
    });
  }

  public getSnapshot(): GameSnapshot {
    return {
      phase: this.phase,
      wave: this.wave,
      totalWaves: this.totalWaves,
      waveTimerSec: Math.max(0, this.waveTimerSec),
      waveDurationSec: this.waveDurationSec,
      waveTotalEnemies: this.waveTotalEnemies,
      waveSpawnedEnemies: this.waveSpawnedEnemies,
      waveRemainingEnemies:
        Math.max(0, this.waveTotalEnemies - this.waveSpawnedEnemies) +
        this.enemies.filter((e) => e.alive).length,
      carryOverEnemies: this.carryOverEnemies,
      lastEarlyClearBonus: this.lastEarlyClearBonus,
      firewallHp: Math.max(0, this.firewallHp),
      firewallMaxHp: this.firewallMaxHp,
      shards: this.shards,
      overdriveCharge: Math.min(100, Math.max(0, this.overdriveCharge)),
      overdriveActiveSec: Math.max(0, this.overdriveActiveSec),
      priorityTargetId: this.priorityTargetId,
      mutedAuxSlotIndex: this.mutedAuxSlotIndex,
      coreId: this.coreDef.id,
      primarySkill: this.primarySkill,
      auxSkills: this.auxSkills,
      activeCombos: this.activeCombos,
      hardpoints: this.hardpoints,
      tagCounts: this.tagCounts,
      enemies: this.enemies,
      projectiles: this.projectiles,
      fields: this.fields,
      beams: this.beams,
      floatingTexts: this.floatingTexts,
      particles: this.particles,
      audioQueue: this.audioQueue,
      shopItems: this.shopItems,
      shopRerollCount: this.shopRerollCount,
      shopRerollCost: this.shopRerollCost,
      freeRerollsLeft: this.freeRerollsLeft,
      maxLocksAllowed: this.getMaxLocksAllowed(),
      interestCap: this.getInterestCap(),
      lastInterestEarned: this.lastInterestEarned,
      hitStopSec: Math.max(0, this.hitStopSec),
      screenShake: Math.max(0, this.screenShake),
      activeMutator: this.activeMutatorDef?.id ?? null,
      stats: this.stats,
      enemyDensityRatio: this.enemyDensityRatio,
      vfxLod: this.vfxLod,
    };
  }

  /** Returns a shallow copy of queued audio events and immediately drains the queue */
  public drainAudioQueue(): AudioEvent[] {
    if (this.audioQueue.length === 0) return [];
    const drained = this.audioQueue.slice();
    this.audioQueue.length = 0;
    return drained;
  }

  // ── Player Active Interventions ────────────────────────────────────────────

  public setPriorityTarget(enemyId: number | null): void {
    if (enemyId === null) {
      this.priorityTargetId = null;
      return;
    }
    const found = this.findEnemyById(enemyId);
    this.priorityTargetId = found && found.alive ? found.id : null;
  }

  public pickPriorityTargetAt(x: number, y: number, radius: number = 68): number | null {
    this.spatialHash.rebuild(this.enemies);
    const nearest = this.spatialHash.queryNearest(x, y, radius);
    if (nearest && nearest.alive) {
      this.priorityTargetId = nearest.id;
      return nearest.id;
    }
    this.priorityTargetId = null;
    return null;
  }

  public triggerOverdrive(): boolean {
    if (this.phase !== 'combat') return false;
    if (this.overdriveCharge < this.coreDef.overdrive.chargeRequired) return false;

    this.overdriveCharge = 0;
    const chipBonusDur = this.hasChip('chip_psu_overdrive_dynamo') ? 1.5 : 0;
    this.overdriveActiveSec = this.coreDef.overdrive.durationSec + chipBonusDur;
    this.pushAudio({ kind: 'overdrive', intensity: 1.0 });
    this.screenShake = Math.max(this.screenShake, 10);
    this.requestHitStop(0.04);

    const effectKey = this.coreDef.overdrive.effectKey;
    switch (effectKey) {
      case 'thermobaric_purge': {
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive) continue;
          const res = detonateBurn(e, {
            detonationMult: 3.0,
            critRate: this.getEffectiveCritRate(),
            critMult: this.getEffectiveCritMult(),
            armorPen: this.getEffectiveArmorPen('thermal'),
            coreModifiers: this.coreDef.modifiers,
          });
          if (res.detonated) {
            this.stats.burnDamage += res.damage;
            this.recordDamage(this.primarySkill, res.damage);
            this.spawnFloatingText(
              e.x,
              e.y - 16,
              this.loc(`淨化 ${Math.round(res.damage)}`, `PURGE ${Math.round(res.damage)}`),
              '#FF4D2E',
              true,
            );
            this.spawnRingParticle(e.x, e.y, '#FF4D2E', 75);
            if (res.killed) {
              this.handleEnemyKilled(e, 'thermal', true);
            }
          }
        }
        break;
      }

      case 'siege_calibration': {
        this.siegeCalibrationReady = true;
        break;
      }

      case 'event_horizon': {
        for (let i = 0; i < this.fields.length; i++) {
          const f = this.fields[i];
          if (f && f.alive) {
            f.radius *= 1.5;
            f.remainingSec += 3.0;
          }
        }
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive) continue;
          const dx = CORE_X - e.x;
          const dy = 700 - e.y;
          e.x += dx * 0.45;
          e.y += dy * 0.45;
          applyStatus(e, 'vulnerable', { stacks: 2, durationSec: 4.0 });
        }
        this.spawnRingParticle(CORE_X, 700, '#39FF88', 260);
        break;
      }

      case 'scramble_all': {
        for (let k = 0; k < 6; k++) {
          const target = this.pickBestTarget(ARENA_HEIGHT);
          if (!target) break;
          const dmg = this.resolveDirectHit(
            this.primarySkill,
            target,
            140,
            2.4,
            'graviton',
            ['graviton', 'summon'],
            0,
            false,
            true,
          );
          applyStatus(target, 'shatter', { stacks: 3, durationSec: 6.0 });
          this.beams.push({
            x1: CORE_X + (k - 2.5) * 40,
            y1: CORE_Y,
            x2: target.x,
            y2: target.y,
            color: '#39FF88',
            width: 10,
            ttlSec: 0.35,
            maxTtlSec: 0.35,
          });
          if (dmg > 0) {
            this.spawnRingParticle(target.x, target.y, '#39FF88', 60);
          }
        }
        break;
      }

      case 'aegis_slam': {
        const hpSpent = Math.max(50, this.firewallHp * 0.3);
        this.firewallHp = Math.max(1, this.firewallHp - hpSpent);
        this.invulnerableSec = Math.max(this.invulnerableSec, 3.0);
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive) continue;
          e.hp -= hpSpent;
          e.y = Math.min(SPAWN_ZONE_Y, e.y + 180);
          applyStatus(e, 'shatter', { stacks: 3, durationSec: 5.0 });
          this.recordDamage(this.primarySkill, hpSpent);
          if (e.hp <= 0) {
            e.hp = 0;
            e.alive = false;
            this.handleEnemyKilled(e, 'kinetic', false);
          }
        }
        this.spawnRingParticle(CORE_X, FIREWALL_Y + 80, '#E2E8F0', 380);
        break;
      }

      case 'flash_freeze': {
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive) continue;
          if (e.isBoss) {
            applyStatus(e, 'chill', { stacks: 4, durationSec: 6.0 });
          } else {
            applyStatus(e, 'frozen', {
              durationSec: 3.0,
              freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
            });
          }
        }
        this.spawnRingParticle(CORE_X, 650, '#7DF9FF', 420);
        break;
      }

      case 'glacial_bombardment': {
        this.glacialBombardmentRemaining = 8;
        this.glacialBombardmentTimer = 0.05;
        break;
      }

      case 'kelvin_singularity': {
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive) continue;
          applyStatus(e, 'slow', { slowAmount: 0.65, durationSec: 6.0 });
          applyStatus(e, 'chill', { stacks: 2, durationSec: 6.0 });
        }
        this.spawnRingParticle(CORE_X, 700, '#7DF9FF', 340);
        break;
      }

      default:
        // barrage_protocol, hostile_takeover, kaleidoscope, fracture_resonance act continuously while overdriveActiveSec > 0
        break;
    }

    return true;
  }

  public triggerHardpoint(index: number): boolean {
    if (this.phase !== 'combat') return false;
    const slot = this.hardpoints[index];
    if (!slot || slot.cooldownLeft > 0) return false;

    const def = this.registry.getHardpoint(slot.id);
    if (!def) return false;

    slot.cooldownLeft = slot.maxCooldown;
    this.pushAudio({ kind: 'fire', element: 'kinetic', intensity: 0.9 });

    switch (def.effectKey) {
      case 'repulsor_bumper': {
        const knockY = def.params.knockbackY ?? 220;
        const baseDmg = def.params.damage ?? 120;
        const shatterStacks = def.params.shatterStacks ?? 2;
        const kbMult = this.hasChip('chip_lidar_point_blank') ? 1.3 : 1.0;

        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive || e.y > DANGER_ZONE_Y + 40) continue;
          e.y = Math.min(SPAWN_ZONE_Y, e.y + knockY * kbMult * (e.isBoss ? 0.35 : 1));
          applyStatus(e, 'shatter', { stacks: shatterStacks, durationSec: 5.0 });
          this.resolveDirectHit(
            this.primarySkill,
            e,
            baseDmg,
            1.2,
            'kinetic',
            ['kinetic', 'area'],
            0,
            false,
            true,
          );
        }
        this.spawnRingParticle(CORE_X, FIREWALL_Y + 40, '#E2E8F0', 260);
        break;
      }

      case 'prism_splitter_wall': {
        this.prismWallSec = Math.max(this.prismWallSec, def.params.durationSec ?? 6);
        this.beams.push({
          x1: 40,
          y1: 320,
          x2: ARENA_WIDTH - 40,
          y2: 320,
          color: '#E026FF',
          width: 10,
          ttlSec: 0.7,
          maxTtlSec: 0.7,
        });
        break;
      }

      case 'nano_welder': {
        const shardCost = Math.floor(this.shards * (def.params.shardCostPct ?? 0.05));
        this.shards = Math.max(0, this.shards - shardCost);
        const healAmt = this.firewallMaxHp * (def.params.healMaxHpPct ?? 0.18);
        this.firewallHp = Math.min(this.firewallMaxHp, this.firewallHp + healAmt);
        this.spawnFloatingText(
          CORE_X,
          FIREWALL_Y + 20,
          this.loc(`+${Math.round(healAmt)} 護盾`, `+${Math.round(healAmt)} HP`),
          '#39FF88',
          false,
        );
        break;
      }

      case 'overclock_relay': {
        this.overclockRelaySec = Math.max(this.overclockRelaySec, def.params.durationSec ?? 5);
        this.addOverdriveCharge(def.params.overdriveGain ?? 20);
        this.spawnRingParticle(CORE_X, CORE_Y, '#00F0FF', 140);
        break;
      }

      case 'cryo_capacitor': {
        const slowAmt = def.params.slowAmount ?? 0.45;
        const dur = def.params.durationSec ?? 4;
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e || !e.alive) continue;
          applyStatus(e, 'slow', { slowAmount: slowAmt, durationSec: dur });
          applyStatus(e, 'chill', { stacks: 2, durationSec: dur });
          if (e.y <= DANGER_ZONE_Y) {
            applyStatus(e, 'paralyze');
          }
        }
        this.spawnRingParticle(CORE_X, DANGER_ZONE_Y, '#00F0FF', 340);
        break;
      }

      case 'gravity_anchor': {
        const anchorY = def.params.anchorY ?? 650;
        const radius = def.params.radius ?? 220;
        const durationSec = def.params.durationSec ?? 4.5;
        const pullStrength = def.params.pullStrength ?? 240;
        this.spawnField({
          skillId: 'vortex_well',
          element: 'graviton',
          kind: 'vortex',
          x: CORE_X,
          y: anchorY,
          vy: 0,
          radius,
          dps: 22 + this.getEffectiveAtk() * 0.6,
          pullStrength,
          slowAmount: 0.25,
          remainingSec: durationSec,
        });
        break;
      }
    }

    return true;
  }

  // ── Inter-Wave Shop Actions ────────────────────────────────────────────────

  public buyShopItem(uid: string): { ok: boolean; reason?: string } {
    if (this.phase !== 'shop') {
      return { ok: false, reason: this.loc('商店僅於波次間隙開放。', 'Shop is only open between waves.') };
    }
    const item = this.shopItems.find((s) => s.uid === uid);
    if (!item) {
      return { ok: false, reason: this.loc('找不到該商品。', 'Item not found.') };
    }
    if (item.purchased) {
      return { ok: false, reason: this.loc('此商品已購買。', 'Item already purchased.') };
    }
    if (this.shards < item.cost) {
      return { ok: false, reason: this.loc('資料碎片不足。', 'Insufficient Data Shards.') };
    }

    // Validate slot caps before deducting
    if (item.kind === 'skill_new') {
      if (this.auxSkills.length >= this.coreDef.maxAuxSlots) {
        return { ok: false, reason: this.loc('副技能槽位已滿。', 'Auxiliary skill slots full.') };
      }
      if (!this.registry.getSkill(item.refId)) {
        return { ok: false, reason: this.loc('未知的技能項目。', 'Unknown skill.') };
      }
    } else if (item.kind === 'hardpoint') {
      if (this.hardpoints.length >= this.coreDef.hardpointSlots) {
        return { ok: false, reason: this.loc('防線模組槽位已滿。', 'Hardpoint slots full.') };
      }
      if (!this.registry.getHardpoint(item.refId)) {
        return { ok: false, reason: this.loc('未知的防線模組。', 'Unknown hardpoint.') };
      }
    }

    this.shards -= item.cost;
    item.purchased = true;
    item.locked = false;

    switch (item.kind) {
      case 'skill_new': {
        this.auxSkills.push({
          skillId: item.refId,
          level: 1,
          chains: {},
          cooldownTimer: 0.25,
          totalDamageDealt: 0,
        });
        break;
      }

      case 'skill_upgrade': {
        const eq = this.findEquippedSkill(item.refId);
        if (eq && eq.level < MAX_SKILL_LEVEL) {
          eq.level += 1;
        }
        break;
      }

      case 'chain': {
        const chainDef = this.registry.getChain(item.refId);
        if (chainDef) {
          const eq = this.findEquippedSkill(chainDef.skillId);
          if (eq) {
            eq.chains[chainDef.id] = Math.min(
              chainDef.maxStacks,
              (eq.chains[chainDef.id] ?? 0) + 1,
            );
          }
        }
        break;
      }

      case 'combo': {
        if (!this.activeComboSet.has(item.refId)) {
          this.activeComboSet.add(item.refId);
          this.activeCombos.push(item.refId);
        }
        break;
      }

      case 'hardpoint': {
        const hpDef = this.registry.getHardpoint(item.refId);
        if (hpDef && !this.hardpoints.some((h) => h.id === hpDef.id)) {
          this.hardpoints.push({
            id: hpDef.id,
            cooldownLeft: 0,
            maxCooldown: hpDef.cooldownSec,
          });
        }
        break;
      }

      case 'stat_mod': {
        const mod = item.statMod;
        if (mod) {
          switch (mod.stat) {
            case 'atkPct':
              this.bonusAtkPct += mod.value;
              break;
            case 'critRate':
              this.bonusCritRate += mod.value;
              break;
            case 'critMult':
              this.bonusCritMult += mod.value;
              break;
            case 'armorPen':
              this.bonusArmorPen += mod.value;
              break;
            case 'cdrPct':
              this.bonusCdrPct = Math.min(0.6, this.bonusCdrPct + mod.value);
              break;
            case 'firewallHeal':
              this.firewallHp = Math.min(this.firewallMaxHp, this.firewallHp + mod.value);
              break;
            case 'maxHp':
              this.firewallMaxHp += mod.value;
              this.firewallHp = Math.min(this.firewallMaxHp, this.firewallHp + mod.value);
              break;
          }
        }
        break;
      }
    }

    this.recomputeTags();
    this.pushAudio({ kind: 'shop_buy', intensity: 0.7 });
    return { ok: true };
  }

  public toggleLockShopItem(uid: string): boolean {
    if (this.phase !== 'shop') return false;
    const before = this.shopItems.find((s) => s.uid === uid);
    if (!before || before.purchased) return false;
    if (!before.locked) {
      let lockedCount = 0;
      for (let i = 0; i < this.shopItems.length; i++) {
        const it = this.shopItems[i];
        if (it && it.locked && !it.purchased) lockedCount += 1;
      }
      if (lockedCount >= this.getMaxLocksAllowed()) {
        return false;
      }
    }
    this.shopItems = toggleLockItemUtil(this.shopItems, uid);
    return true;
  }

  public sellAuxSkill(skillId: string): { ok: boolean; refund: number; reason?: string } {
    if (this.phase !== 'shop') {
      return {
        ok: false,
        refund: 0,
        reason: this.loc('僅可於波次商店期間售出技能。', 'Skills can only be sold during the inter-wave shop.'),
      };
    }
    const idx = this.auxSkills.findIndex((s) => s.skillId === skillId);
    if (idx < 0) {
      return {
        ok: false,
        refund: 0,
        reason: this.loc('尚未裝備此副技能。', 'Auxiliary skill not equipped.'),
      };
    }
    const removed = this.auxSkills[idx];
    if (!removed) {
      return {
        ok: false,
        refund: 0,
        reason: this.loc('找不到該副技能。', 'Auxiliary skill not found.'),
      };
    }

    const def = this.registry.getSkill(skillId);
    let invested = (def?.shopCost ?? 24) * removed.level;
    if (def) {
      for (const chain of def.chains) {
        const stacks = removed.chains[chain.id] ?? 0;
        if (stacks > 0) invested += chain.baseCost * stacks;
      }
    }
    const refund = Math.max(8, Math.round(invested * 0.5));

    this.auxSkills.splice(idx, 1);

    // Remove any active combos that depended on the sold auxiliary skill
    if (this.primarySkill.skillId !== skillId) {
      const remainingCombos: string[] = [];
      for (let i = 0; i < this.activeCombos.length; i++) {
        const cid = this.activeCombos[i];
        if (!cid) continue;
        const cDef = this.registry.getCombo(cid);
        if (cDef && (cDef.skillA === skillId || cDef.skillB === skillId)) {
          this.activeComboSet.delete(cid);
        } else {
          remainingCombos.push(cid);
        }
      }
      this.activeCombos = remainingCombos;
    }

    this.shards += refund;
    if (this.shards > this.stats.maxShardsHeld) {
      this.stats.maxShardsHeld = this.shards;
    }
    this.recomputeTags();
    this.pushAudio({ kind: 'shop_buy', intensity: 0.55 });
    return { ok: true, refund };
  }

  public rerollShop(): { ok: boolean; reason?: string } {
    if (this.phase !== 'shop') {
      return { ok: false, reason: this.loc('商店僅於波次間隙開放。', 'Shop is only open between waves.') };
    }

    if (this.freeRerollsLeft > 0) {
      this.freeRerollsLeft -= 1;
    } else {
      if (this.shards < this.shopRerollCost) {
        return {
          ok: false,
          reason: this.loc('資料碎片不足，無法刷新。', 'Insufficient Data Shards for reroll.'),
        };
      }
      this.shards -= this.shopRerollCost;
      this.shopRerollCount += 1;
      this.shopRerollCost = this.computeCurrentRerollCost();
    }

    this.shopItems = this.generateAndCacheShopOfferings();

    return { ok: true };
  }

  public startNextWave(): boolean {
    if (this.phase !== 'shop') return false;
    this.lastShopContext = null;
    this.lastShopPrng = null;
    this.wave += 1;
    if (this.wave > this.stats.highestWave) {
      this.stats.highestWave = this.wave;
    }
    this.setupWave(this.wave, this.carryOverEnemies > 0);
    this.phase = 'combat';
    return true;
  }

  // ── Main Simulation Tick ───────────────────────────────────────────────────

  public step(dtSec: number): void {
    if (!Number.isFinite(dtSec) || dtSec <= 0) return;
    const dt = Math.min(0.1, dtSec);

    // Decay transient VFX/juice even outside combat
    this.updateVisuals(dt);

    if (this.phase !== 'combat') return;

    this.stats.elapsedSec += dt;
    this.waveElapsedSec += dt;

    if (this.hitStopSec > 0) {
      this.hitStopSec = Math.max(0, this.hitStopSec - dt);
    }
    if (this.hitStopCooldownSec > 0) {
      this.hitStopCooldownSec = Math.max(0, this.hitStopCooldownSec - dt);
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }

    // Active timers
    if (this.overdriveActiveSec > 0) {
      this.overdriveActiveSec = Math.max(0, this.overdriveActiveSec - dt);
    }
    if (this.invulnerableSec > 0) {
      this.invulnerableSec = Math.max(0, this.invulnerableSec - dt);
    }
    if (this.prismWallSec > 0) {
      this.prismWallSec = Math.max(0, this.prismWallSec - dt);
    }
    if (this.overclockRelaySec > 0) {
      this.overclockRelaySec = Math.max(0, this.overclockRelaySec - dt);
    }
    if (this.prismSplitBuffSec > 0) {
      this.prismSplitBuffSec = Math.max(0, this.prismSplitBuffSec - dt);
    }

    // Hardpoint cooldowns
    for (let i = 0; i < this.hardpoints.length; i++) {
      const hp = this.hardpoints[i];
      if (hp && hp.cooldownLeft > 0) {
        hp.cooldownLeft = Math.max(0, hp.cooldownLeft - dt);
      }
    }

    // Permafrost-V Overdrive orbital cryo mortar barrage
    if (this.glacialBombardmentRemaining > 0) {
      this.glacialBombardmentTimer -= dt;
      if (this.glacialBombardmentTimer <= 0) {
        this.glacialBombardmentRemaining -= 1;
        this.glacialBombardmentTimer = 0.55;
        const bx = this.prng.range(140, ARENA_WIDTH - 140);
        const by = this.prng.range(360, 1080);
        this.detonateAreaExplosion(
          this.primarySkill,
          bx,
          by,
          140,
          95,
          2.0,
          'cryo',
          ['cryo', 'area', 'blast'],
          'frozen',
          1.0,
        );
      }
    }

    // 1. Spawning
    this.updateSpawning(dt);

    // 2. Rebuild spatial hash
    this.spatialHash.rebuild(this.enemies);

    // 3. Validate / auto-transfer Priority Target
    this.validatePriorityTarget();

    // 4. Fire skills (Primary + Auxiliary) & Mirage Drones
    this.updateSkills(dt);
    this.updateMirageDrones(dt);

    // 5. Update Projectiles
    this.updateProjectiles(dt);

    // 6. Update Fields (Stasis, Vortex, Scorch, Blaze Saw, Frost Zone)
    this.updateFields(dt);

    // 7. Update Enemies (Statuses, Boss Mechanics, Movement, Firewall Collision)
    this.updateEnemies(dt);

    // 8. Compact dead entities
    this.compactEntities();

    // 9. Update adaptive audio density ratio & composite _GlobalVfxLod (Spec v1.3 §6.2)
    this.enemyDensityRatio = Math.min(1, this.enemies.length / 45);
    const activeVfxScore =
      this.projectiles.length +
      this.particles.length +
      2 * this.beams.length +
      3 * this.fields.length;
    const targetVfxLod = Math.max(0, Math.min(1, (activeVfxScore - 350) / 400));
    const vfxTauSec = targetVfxLod > this.vfxLod ? 0.08 : 0.45;
    const vfxAlpha = 1 - Math.exp(-dt / vfxTauSec);
    this.vfxLod += (targetVfxLod - this.vfxLod) * vfxAlpha;

    // 10. Check Defeat or Wave Clear
    if (this.firewallHp <= 0) {
      this.firewallHp = 0;
      this.stats.firewallMinHpRatio = 0;
      this.phase = 'defeat';
      return;
    }

    const hpRatio = this.firewallHp / Math.max(1, this.firewallMaxHp);
    if (hpRatio < this.stats.firewallMinHpRatio) {
      this.stats.firewallMinHpRatio = hpRatio;
    }

    this.checkWaveCompletion(dt);
  }

  // ── Wave Setup & Spawning ──────────────────────────────────────────────────

  private setupWave(waveNum: number, preserveCarryOver: boolean = false): void {
    if (!preserveCarryOver) {
      this.enemies.length = 0;
      this.carryOverEnemies = 0;
    } else {
      this.enemies = this.enemies.filter((e) => e.alive);
      this.carryOverEnemies = this.enemies.length;
    }
    this.projectiles.length = 0;
    this.fields.length = 0;
    this.beams.length = 0;
    this.superchargedProjIds.clear();
    this.glacialPrismHits.clear();
    this.permafrostDwellSec.clear();
    this.mirageDrones.length = 0;
    this.mutedAuxSlotIndex = -1;
    this.seraphMuteTimer = 0;
    this.waveElapsedSec = 0;
    this.spawnAccumulator = 0;
    this.bossSpawned = false;
    this.focusLanceTargetId = null;
    this.focusLanceRampSec = 0;

    // Endless mutator rotation every 10 waves past wave 20
    if (this.config.mode === 'endless' && waveNum > 20) {
      if (waveNum % 10 === 1 || this.activeMutatorDef === null) {
        this.activeMutatorDef = this.prng.pick(ENDLESS_SUBNET_MUTATORS);
      }
    } else {
      this.activeMutatorDef = null;
    }

    if (this.config.mode === 'boss_rush') {
      this.isBossWave = true;
      this.waveDurationSec = 90;
    } else if (waveNum === 10 || waveNum % 20 === 0 || (waveNum > 20 && waveNum % 10 === 0)) {
      this.isBossWave = true;
      this.waveDurationSec = 90;
    } else {
      this.isBossWave = false;
      this.waveDurationSec = 30;
    }
    this.waveTimerSec = this.waveDurationSec;

    // v2.0 Fixed enemy count per wave & strict non-inflationary total shard budget
    const cappedWave = Math.min(30, Math.max(1, waveNum));
    const mutDesc = this.stageDef.mutatorDesc.toLowerCase();
    const swarmWaveRestricted = mutDesc.includes('waves 5 and 12');
    const effectiveSwarmMult =
      !swarmWaveRestricted || waveNum === 5 || waveNum === 12
        ? this.stageMutatorFlags.swarmDensityMult
        : 1.0;
    this.waveTotalEnemies = this.isBossWave
      ? 1 + Math.round(8 + cappedWave * 0.6)
      : Math.round((16 + cappedWave * 2.8) * effectiveSwarmMult);
    this.waveSpawnedEnemies = 0;
    this.waveShardBudget = Math.round(28 + (cappedWave - 1) * 2.25);
    this.waveShardDistributed = 0;
  }

  private allocateFixedShardValue(isLastEnemy: boolean, isBoss: boolean = false): number {
    const remainingCount = Math.max(1, this.waveTotalEnemies - this.waveSpawnedEnemies);
    const remainingBudget = Math.max(0, this.waveShardBudget - this.waveShardDistributed);
    let val: number;
    if (isLastEnemy) {
      val = remainingBudget;
    } else if (isBoss) {
      val = Math.min(remainingBudget, Math.round(this.waveShardBudget * 0.45));
    } else {
      val = Math.max(1, Math.floor(remainingBudget / remainingCount));
    }
    this.waveShardDistributed += val;
    return val;
  }

  private updateSpawning(dt: number): void {
    if (this.waveSpawnedEnemies >= this.waveTotalEnemies) return;

    if (this.isBossWave && !this.bossSpawned) {
      this.bossSpawned = true;
      this.waveSpawnedEnemies += 1;
      const bossShards = this.allocateFixedShardValue(this.waveSpawnedEnemies >= this.waveTotalEnemies, true);
      this.spawnWaveBoss(bossShards);
      this.pushAudio({ kind: 'boss_warn', intensity: 1.0 });
    }

    if (this.enemies.length >= MAX_ENEMIES || this.waveSpawnedEnemies >= this.waveTotalEnemies) {
      return;
    }

    // Spread fixed enemy spawns strictly within the first 25.0s so a 5.0s cleanup window is guaranteed
    const spawnWindowSec = 25;
    const spawnRate = Math.max(0.8, this.waveTotalEnemies / spawnWindowSec);
    const flushRemaining = this.waveElapsedSec >= 24.5;

    this.spawnAccumulator += dt * spawnRate;
    while (
      (flushRemaining || this.spawnAccumulator >= 1) &&
      this.enemies.length < MAX_ENEMIES &&
      this.waveSpawnedEnemies < this.waveTotalEnemies
    ) {
      if (this.spawnAccumulator >= 1) {
        this.spawnAccumulator -= 1;
      }
      const eliteBaseChance =
        (this.wave % 5 === 0 ? 0.25 : this.wave >= 4 ? 0.1 : 0.04) *
        this.stageMutatorFlags.eliteFreqMult;
      const eliteChance =
        this.activeMutatorDef?.effectKey === 'recursive_elites'
          ? Math.min(0.4, eliteBaseChance * 2)
          : Math.min(0.4, eliteBaseChance);
      const isElite = this.prng.next() < eliteChance;
      this.waveSpawnedEnemies += 1;
      const isLast = this.waveSpawnedEnemies >= this.waveTotalEnemies;
      const fixedShards = this.allocateFixedShardValue(isLast, false);
      const spawned = this.spawnStandardEnemy(isElite);
      spawned.shardValue = fixedShards;
    }
  }

  private spawnStandardEnemy(
    isElite: boolean,
    overrideX?: number,
    overrideY?: number,
    hpScale: number = 1,
  ): EnemyEntity {
    const w = this.wave;
    const threatHpMult = 1 + this.config.threatLevel * 0.16;
    const threatSpeedMult = 1 + this.config.threatLevel * 0.04;
    const endlessMult = w > 20 ? Math.pow(1.08, w - 20) : 1;
    const mutHp = this.activeMutatorDef?.enemyHpMult ?? 1;
    const mutSpd = this.activeMutatorDef?.enemySpeedMult ?? 1;

    const armors = this.stageDef.primaryArmors;
    const armorType: EnemyArmorType =
      armors.length > 0 ? this.prng.pick(armors) : 'swarm_poly';

    const baseHp = (26 + w * 11 + Math.pow(w, 1.48) * 4.4) * hpScale;
    const armorHpMult =
      armorType === 'armored_hex'
        ? 1.3
        : armorType === 'fractal_regen'
          ? 1.15
          : armorType === 'swarm_poly'
            ? 0.85
            : 1.0;

    const maxHp = Math.max(
      25,
      Math.round(
        baseHp *
          armorHpMult *
          (isElite ? 2.4 : 1.0) *
          this.stageDef.hpMultiplier *
          threatHpMult *
          endlessMult *
          mutHp,
      ),
    );

    const baseSpeed =
      armorType === 'swarm_poly'
        ? 98
        : armorType === 'phase_prism'
          ? 84
          : armorType === 'armored_hex'
            ? 62
            : 70;
    const speed =
      baseSpeed *
      (isElite ? 0.85 : 1.0) *
      this.stageDef.speedMultiplier *
      threatSpeedMult *
      mutSpd;

    const sides =
      armorType === 'swarm_poly'
        ? 3
        : armorType === 'armored_hex'
          ? 6
          : armorType === 'phase_prism'
            ? 4
            : 5;

    const radius = isElite ? 24 : armorType === 'swarm_poly' ? 13 : 17;
    const shardValue = Math.max(
      1,
      Math.round((1.5 + w * 0.18) * (isElite ? 3.0 : 1.0)),
    );

    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      x: overrideX ?? this.prng.range(70, ARENA_WIDTH - 70),
      y: overrideY ?? this.prng.range(SPAWN_ZONE_Y - 20, ARENA_HEIGHT - 20),
      vx: 0,
      vy: -speed,
      radius,
      sides,
      hp: maxHp,
      maxHp,
      speed,
      damageToWall: Math.round((28 + w * 7.8) * (isElite ? 2.2 : 1.0)),
      shardValue,
      armorType,
      isElite,
      isBoss: false,
      bossPhase: 0,
      bossShieldSegments: 0,
      bossMechanicTimer: 0,
      paralyzeImmunitySec: 0,
      hitFlashSec: 0,
      hitFlashCooldownSec: 0,
      scalePunchSec: 0,
      statuses: {},
      alive: true,
    };

    this.enemies.push(enemy);
    return enemy;
  }

  private spawnWaveBoss(fixedShardValue?: number): void {
    const allBosses = this.registry.getAllBosses();
    let bossDef: BossDef | undefined;

    if (this.config.mode === 'boss_rush') {
      bossDef = allBosses[(this.wave - 1) % Math.max(1, allBosses.length)];
    } else if (this.wave === 10) {
      bossDef = this.registry.getBoss(this.stageDef.bossId) ?? allBosses[0];
    } else {
      bossDef = this.registry.getBoss(this.stageDef.bossId) ?? allBosses[0];
    }

    if (!bossDef) return;

    const isMidBoss = this.config.mode !== 'boss_rush' && this.wave === 10;
    const threatHpMult = 1 + this.config.threatLevel * 0.18;
    const endlessMult = this.wave > 20 ? Math.pow(1.12, this.wave - 20) : 1;
    const mutHp = this.activeMutatorDef?.enemyHpMult ?? 1;
    const waveBossScale = isMidBoss ? 0.65 : 1.75;

    const maxHp = Math.max(
      1200,
      Math.round(
        bossDef.baseHp *
          waveBossScale *
          (0.65 + this.stageDef.hpMultiplier * 0.35) *
          threatHpMult *
          endlessMult *
          mutHp,
      ),
    );

    const boss: EnemyEntity = {
      id: this.nextEntityId++,
      x: CORE_X,
      y: SPAWN_ZONE_Y - 30,
      vx: 0,
      vy: -bossDef.speed * 1.4,
      radius: bossDef.radius,
      sides: 8,
      hp: maxHp,
      maxHp,
      speed: bossDef.speed * 1.4 * this.stageDef.speedMultiplier,
      damageToWall: Math.round(75 + this.wave * 8.5),
      shardValue: fixedShardValue ?? Math.round(this.waveShardBudget * 0.45),
      armorType: 'null_boss',
      isElite: true,
      isBoss: true,
      bossId: bossDef.id,
      bossPhase: 1,
      bossShieldSegments:
        bossDef.mechanicKey === 'hex_shields' || bossDef.mechanicKey === 'cryo_leviathan' ? 6 : 0,
      bossMechanicTimer: 4.5,
      paralyzeImmunitySec: 0,
      hitFlashSec: 0,
      hitFlashCooldownSec: 0,
      scalePunchSec: 0,
      statuses: {},
      alive: true,
    };

    this.enemies.push(boss);
    this.priorityTargetId = boss.id;
  }

  // ── Skill Firing & Cooldowns ───────────────────────────────────────────────

  private updateSkills(dt: number): void {
    // Primary skill
    const primaryDef = this.registry.getSkill(this.primarySkill.skillId);
    const primaryBlocked =
      this.coreDef.modifiers.primaryDisabled === true &&
      primaryDef !== undefined &&
      !primaryDef.tags.includes('summon');

    if (!primaryBlocked && primaryDef) {
      this.tickSingleSkill(this.primarySkill, primaryDef, dt, true);
    }

    // Auxiliary skills
    for (let i = 0; i < this.auxSkills.length; i++) {
      if (i === this.mutedAuxSlotIndex) continue; // NULL SERAPH Phase 3 mute
      const aux = this.auxSkills[i];
      if (!aux) continue;
      const def = this.registry.getSkill(aux.skillId);
      if (!def) continue;
      this.tickSingleSkill(aux, def, dt, false);
    }
  }

  private tickSingleSkill(
    state: EquippedSkillState,
    def: SkillDef,
    dt: number,
    isPrimary: boolean,
  ): void {
    state.cooldownTimer -= dt;
    if (state.cooldownTimer > 0) return;

    const maxRangeY =
      isPrimary && this.coreDef.modifiers.primaryRangeLimitY !== undefined
        ? this.coreDef.modifiers.primaryRangeLimitY
        : ARENA_HEIGHT;

    const target = this.pickBestTarget(maxRangeY);
    if (!target) {
      state.cooldownTimer = 0.08;
      return;
    }

    const effectiveCd = this.computeSkillCooldown(state, def, isPrimary);
    state.cooldownTimer = effectiveCd;
    this.fireSkill(state, def, target, isPrimary);
  }

  private computeSkillCooldown(
    state: EquippedSkillState,
    def: SkillDef,
    isPrimary: boolean,
  ): number {
    let cdr = this.bonusCdrPct;
    let fireRateMult = 1.0;

    // MONOLITH-1 empty aux slot CDR
    if (isPrimary && this.coreDef.modifiers.cdrPerEmptyAuxSlot) {
      const emptySlots = Math.max(0, this.coreDef.maxAuxSlots - this.auxSkills.length);
      cdr += emptySlots * this.coreDef.modifiers.cdrPerEmptyAuxSlot;
    }

    // CPU Parallel Threading ALU chip
    if (!isPrimary && this.hasChip('chip_cpu_parallel_alu')) {
      cdr += 0.14;
    }

    // Chain CDR / fire rate boosts
    for (const chain of def.chains) {
      const stacks = state.chains[chain.id] ?? 0;
      if (stacks <= 0) continue;
      if (chain.params.cdrPct) cdr += chain.params.cdrPct * stacks;
      if (chain.params.fireRatePct) fireRateMult += chain.params.fireRatePct * stacks;
    }

    // AEGIS-01 Barrage Protocol Overdrive (+80% fire rate)
    if (
      this.overdriveActiveSec > 0 &&
      this.coreDef.overdrive.effectKey === 'barrage_protocol'
    ) {
      fireRateMult += 0.8;
    }

    // Overclock Relay Hardpoint (+45% fire rate)
    if (this.overclockRelaySec > 0) {
      fireRateMult += 0.45;
    }

    // SWARMHOST-7 summon attack speed inheritance
    if (def.tags.includes('summon') && this.coreDef.modifiers.summonInheritsAtkSpeedMult) {
      fireRateMult *= this.coreDef.modifiers.summonInheritsAtkSpeedMult;
    }

    const clampedCdr = Math.min(0.75, Math.max(0, cdr));
    const prismCadenceMult = isPrimary && this.coreDef.id === 'prism_arc' ? 0.85 : 1.0;
    return Math.max(
      0.06,
      (def.cooldownSec * prismCadenceMult * (1 - clampedCdr)) / Math.max(0.25, fireRateMult),
    );
  }

  private fireSkill(
    state: EquippedSkillState,
    def: SkillDef,
    target: EnemyEntity,
    isPrimary: boolean,
  ): void {
    const lvlMult = 1 + (state.level - 1) * 0.22;
    const chainStats = this.getSkillChainStats(state, def);
    const baseDmg = def.baseDamage * lvlMult * (1 + chainStats.dmgPct);
    const atkScale = def.atkScale * lvlMult * (1 + chainStats.dmgPct);

    let extraProj = 0;
    let bonusPierce = 0;
    let bonusBounce = 0;
    let radiusMult = 1.0;
    let durationBonus = 0;
    let speedMult = 1.0;

    for (const chain of def.chains) {
      const stacks = state.chains[chain.id] ?? 0;
      if (stacks <= 0) continue;
      if (chain.params.count) extraProj += chain.params.count * stacks;
      if (chain.params.pierce) bonusPierce += chain.params.pierce * stacks;
      if (chain.params.bounces) bonusBounce += chain.params.bounces * stacks;
      if (chain.params.radiusPct) radiusMult += chain.params.radiusPct * stacks;
      if (chain.params.durationBonusSec) durationBonus += chain.params.durationBonusSec * stacks;
      if (chain.params.speedPct) speedMult += chain.params.speedPct * stacks;
    }

    // Global & core modifiers
    if (
      this.overdriveActiveSec > 0 &&
      this.coreDef.overdrive.effectKey === 'barrage_protocol'
    ) {
      bonusPierce += 1;
    }
    if (def.tags.includes('pierce') && this.hasChip('chip_cpu_bifurcation')) {
      bonusPierce += Math.min(6, 2 * this.getChipCount('chip_cpu_bifurcation'));
    }
    if (def.tags.includes('kinetic')) {
      speedMult += this.tagSynergies.kineticProjSpeedPct;
    }
    if (def.tags.includes('projectile') && this.hasChip('chip_cpu_ballistics')) {
      speedMult += Math.min(0.45, 0.15 * this.getChipCount('chip_cpu_ballistics'));
    }
    if (def.tags.includes('area') && this.coreDef.modifiers.areaRadiusMult !== undefined) {
      if (!(this.coreDef.id === 'shatterpoint' && def.element === 'cryo')) {
        radiusMult *= this.coreDef.modifiers.areaRadiusMult;
      }
    }
    if (def.tags.includes('field')) {
      durationBonus += this.tagSynergies.gravitonFieldDurationBonusSec;
      if (this.hasChip('chip_gpu_graviton_amp')) {
        radiusMult += 0.2;
        durationBonus += 1.0;
      }
    }

    let count = def.projectileCount + extraProj;
    if (def.tags.includes('summon') && this.coreDef.modifiers.summonCapMult) {
      count = Math.round(count * this.coreDef.modifiers.summonCapMult);
    }
    if (this.prismSplitBuffSec > 0) {
      count += 1;
    }

    this.pushAudio({ kind: 'fire', element: def.element, intensity: 0.45 });

    // Route by skill behavior
    if (def.id === 'pulse_beam') {
      this.firePulseBeam(state, def, target, baseDmg, atkScale, count, radiusMult, isPrimary);
      return;
    }
    if (def.id === 'focus_lance') {
      this.fireFocusLance(state, def, target, baseDmg, atkScale, count, isPrimary);
      return;
    }
    if (def.id === 'glacial_prism') {
      this.fireGlacialPrism(state, def, target, baseDmg, atkScale, count, isPrimary);
      return;
    }
    if (def.id === 'stasis_field' || def.id === 'vortex_well' || def.id === 'permafrost_zone') {
      const kind: FieldEntity['kind'] =
        def.id === 'stasis_field'
          ? 'stasis'
          : def.id === 'vortex_well'
            ? 'vortex'
            : 'frost_zone';
      const dps = (baseDmg + this.getEffectiveAtk() * atkScale) * (isPrimary ? this.getPrimaryBonusMult() : 1);
      for (let i = 0; i < count; i++) {
        const ox = i === 0 ? target.x : Math.max(80, Math.min(ARENA_WIDTH - 80, target.x + this.prng.range(-150, 150)));
        const oy = i === 0 ? target.y : Math.max(260, Math.min(1180, target.y + this.prng.range(-120, 120)));
        this.spawnField({
          skillId: def.id,
          element: def.element,
          kind,
          x: ox,
          y: oy,
          vy: 0,
          radius: def.radius * radiusMult,
          dps,
          pullStrength: kind === 'vortex' ? 185 * (1 + (state.chains['vw_pull_radius'] ?? 0) * 0.25) : 0,
          slowAmount:
            kind === 'stasis'
              ? Math.min(0.65, 0.35 + (state.chains['sf_heavy_slow'] ?? 0) * 0.15)
              : kind === 'frost_zone'
                ? Math.min(0.65, 0.28 + (state.chains['pz_biting_cold'] ?? 0) * 0.12 + this.tagSynergies.cryoChillSlowBonus)
                : 0.15,
          remainingSec: def.durationSec + durationBonus,
        });
      }
      return;
    }
    if (def.id === 'blaze_saw') {
      const dps = (baseDmg + this.getEffectiveAtk() * atkScale) * 1.45;
      for (let i = 0; i < count; i++) {
        const offsetX = count === 1 ? 0 : (i - (count - 1) * 0.5) * 140;
        const startX = Math.max(80, Math.min(ARENA_WIDTH - 80, target.x + offsetX));
        this.spawnField({
          skillId: def.id,
          element: def.element,
          kind: 'saw',
          x: startX,
          y: FIREWALL_Y + 35,
          vy: def.projectileSpeed * speedMult,
          radius: def.radius * radiusMult,
          dps,
          pullStrength: 0,
          slowAmount: 0,
          remainingSec: def.durationSec + durationBonus,
        });
      }
      return;
    }

    // Projectile-based skills (autocannon, phantom_dart, siege_mortar, napalm_missile, arc_orb, bounce_capacitor, matrix_drone, cryo_lance, frost_nova_mortar)
    const speed = Math.max(120, def.projectileSpeed * speedMult);
    const leadPt = this.computeLeadAimPoint(CORE_X, CORE_Y, target, speed);
    const baseAngle = Math.atan2(leadPt.y - CORE_Y, leadPt.x - CORE_X);
    const spreadPenaltyRad = this.hasChip('chip_cpu_bifurcation') ? (8 * Math.PI) / 180 : 0;
    const spreadStep = (count > 1 ? 0.055 : 0) + spreadPenaltyRad * 0.45;

    for (let i = 0; i < count; i++) {
      if (this.projectiles.length >= MAX_PROJECTILES) break;
      const angleOffset = (i - (count - 1) * 0.5) * spreadStep;
      const angle = baseAngle + angleOffset;
      const startX =
        def.id === 'matrix_drone'
          ? CORE_X + Math.sin(this.stats.elapsedSec * 2.1 + i * 1.4) * 260
          : CORE_X + (i - (count - 1) * 0.5) * 14;
      const startY = def.id === 'matrix_drone' ? FIREWALL_Y + 110 + (i % 3) * 35 : CORE_Y;

      let aimAngle = angle;
      if (def.id === 'matrix_drone') {
        const droneLead = this.computeLeadAimPoint(startX, startY, target, speed);
        aimAngle = Math.atan2(droneLead.y - startY, droneLead.x - startX);
      }

      // Autocannon Keystone: every 8th shot is a micro-grenade
      if (def.id === 'autocannon') {
        this.autocannonShotCounter += 1;
        if (
          (state.chains['ac_keystone_grenade'] ?? 0) > 0 &&
          this.autocannonShotCounter % 8 === 0
        ) {
          this.detonateAreaExplosion(
            state,
            target.x,
            target.y,
            110,
            baseDmg * 2.6,
            atkScale * 2.6,
            'kinetic',
            ['kinetic', 'area', 'blast'],
            'shatter',
            1.0,
            2,
          );
        }
      }

      const rawDmgVal =
        (baseDmg + this.getEffectiveAtk() * atkScale) *
        (isPrimary ? this.getPrimaryBonusMult() : 1);

      const proj: ProjectileEntity = {
        id: this.nextEntityId++,
        skillId: def.id,
        element: def.element,
        x: startX,
        y: startY,
        prevX: startX,
        prevY: startY,
        vx: Math.cos(aimAngle) * speed,
        vy: Math.sin(aimAngle) * speed,
        radius:
          def.id === 'siege_mortar' || def.id === 'frost_nova_mortar' || def.id === 'napalm_missile' || def.id === 'bounce_capacitor'
            ? 14
            : def.radius,
        damage: rawDmgVal,
        pierceLeft: def.pierce + bonusPierce,
        hitIds: new Set<number>(),
        ttlSec: def.durationSec,
        homingTargetId:
          def.id === 'napalm_missile' ||
          def.id === 'phantom_dart' ||
          def.id === 'matrix_drone' ||
          def.id === 'siege_mortar' ||
          def.id === 'frost_nova_mortar'
            ? target.id
            : null,
        isSubProjectile: false,
        splitDepth: 0,
        bounceLeft:
          (def.id === 'bounce_capacitor' ? def.chainCount : 0) + bonusBounce,
        isCrit: false,
        alive: true,
      };
      this.projectiles.push(proj);
    }

    // Matrix Drone Keystone: Dreadnought Carrier pulse
    if (def.id === 'matrix_drone' && (state.chains['md_keystone_carrier'] ?? 0) > 0) {
      this.carrierPulseTimer += this.computeSkillCooldown(state, def, isPrimary);
      if (this.carrierPulseTimer >= 3.5) {
        this.carrierPulseTimer = 0;
        this.detonateAreaExplosion(
          state,
          target.x,
          target.y,
          120,
          baseDmg * 2.0,
          atkScale * 2.0,
          'graviton',
          ['graviton', 'area'],
          'slow',
          1.0,
        );
      }
    }
  }

  // ── Beam Skills ────────────────────────────────────────────────────────────

  private firePulseBeam(
    state: EquippedSkillState,
    def: SkillDef,
    target: EnemyEntity,
    baseDmg: number,
    atkScale: number,
    count: number,
    radiusMult: number,
    isPrimary: boolean,
  ): void {
    const beamTicks = 1 + (state.chains['pb_extra_ticks'] ?? 0);
    const prismWidthMult = isPrimary && this.coreDef.id === 'prism_arc' ? 1.2 : 1.0;
    const width = def.radius * radiusMult * 2.6 * prismWidthMult;
    const baseAngle = Math.atan2(target.y - CORE_Y, target.x - CORE_X);

    // PRISM-ARC Kaleidoscope Overdrive splits beams into 5 rays
    const rayCount =
      this.overdriveActiveSec > 0 && this.coreDef.overdrive.effectKey === 'kaleidoscope'
        ? Math.max(5, count)
        : count;

    for (let r = 0; r < rayCount; r++) {
      const angle = baseAngle + (r - (rayCount - 1) * 0.5) * 0.16;
      const x2 = CORE_X + Math.cos(angle) * 1450;
      const y2 = CORE_Y + Math.sin(angle) * 1450;

      this.pushBeam(CORE_X, CORE_Y, x2, y2, ELEMENT_COLORS.photonic, width * 0.55, 0.22);

      const hits = this.spatialHash.querySegment(CORE_X, CORE_Y, x2, y2, width, this.queryBuf);
      for (let i = 0; i < hits.length; i++) {
        const e = hits[i];
        if (!e || !e.alive) continue;

        let condBonus = 0;
        if ((state.chains['pb_keystone_debuff_amp'] ?? 0) > 0) {
          condBonus += Math.min(2.5, countDistinctStatuses(e) * 0.5);
        }

        const dmgMult = (r === 0 ? 1 : 0.7) * (isPrimary ? this.getPrimaryBonusMult() : 1) * (1 + (beamTicks - 1) * 0.45);
        this.resolveDirectHit(
          state,
          e,
          baseDmg * dmgMult,
          atkScale * dmgMult,
          'photonic',
          def.tags,
          condBonus,
          false,
          false,
        );

        // Statuses
        if (this.prng.next() < (def.statusChance ?? 0.4) + (state.chains['pb_photonic_slow'] ?? 0) * 0.2) {
          applyStatus(e, 'vulnerable', { stacks: 1, durationSec: this.scaleStatusDur(4.0) });
        }
        if ((state.chains['pb_photonic_slow'] ?? 0) > 0) {
          applyStatus(e, 'slow', { slowAmount: 0.25, durationSec: this.scaleStatusDur(3.0) });
        }

        // COMBO 01: Super Ignition (Napalm Missile + Pulse Beam)
        if (
          this.activeComboSet.has('combo_super_ignition') &&
          e.alive &&
          (e.statuses.burn?.stacks ?? 0) >= 5
        ) {
          const det = detonateBurn(e, {
            detonationMult: 2.2,
            critRate: this.getEffectiveCritRate(),
            critMult: this.getEffectiveCritMult(),
            armorPen: this.getEffectiveArmorPen('thermal'),
            coreModifiers: this.coreDef.modifiers,
          });
          if (det.detonated) {
            this.stats.combosTriggered += 1;
            this.stats.burnDamage += det.damage;
            this.recordDamage(state, det.damage);
            this.pushAudio({ kind: 'combo', element: 'thermal', intensity: 0.9 });
            this.spawnRingParticle(e.x, e.y, '#FF4D2E', 150);
            const nearby = this.spatialHash.queryCircle(e.x, e.y, 150, this.secondaryQueryBuf);
            for (let j = 0; j < nearby.length; j++) {
              const nb = nearby[j];
              if (nb && nb.alive && nb.id !== e.id) {
                applyStatus(nb, 'burn', {
                  stacks: Math.max(2, Math.floor(det.consumedStacks * 0.6)),
                  durationSec: 4.0,
                  sourceDps: 18 + this.getEffectiveAtk() * 0.5,
                  burnMaxStacksBonus: this.tagSynergies.thermalBurnCapBonus,
                });
              }
            }
            if (det.killed) this.handleEnemyKilled(e, 'thermal', true);
          }
        }

        // COMBO 05: Debuff Executioner (Pulse Beam + Arc Orb)
        if (
          this.activeComboSet.has('combo_debuff_executioner') &&
          e.alive &&
          e.statuses.slow !== undefined &&
          e.statuses.paralyze !== undefined &&
          e.statuses.vulnerable !== undefined
        ) {
          const cap = (baseDmg + this.getEffectiveAtk() * atkScale) * 3.0;
          const pctDmg = e.isBoss ? Math.min(cap, e.maxHp * 0.04) : e.maxHp * 0.04;
          e.hp -= pctDmg;
          this.stats.combosTriggered += 1;
          this.recordDamage(state, pctDmg);
          if (e.hp <= 0) {
            e.hp = 0;
            e.alive = false;
            this.handleEnemyKilled(e, 'photonic', false);
          }
        }
      }

      // PRISM-ARC core rule: refract beam when crossing active fields (or off primary target early)
      const refractBounces = this.coreDef.modifiers.beamFieldRefractBounces ?? 0;
      if (refractBounces > 0) {
        const originX = this.fields[0]?.alive ? this.fields[0].x : target.x;
        const originY = this.fields[0]?.alive ? this.fields[0].y : target.y;
        const searchR = this.fields[0]?.alive ? this.fields[0].radius + 90 : 185;
        const near = this.spatialHash.queryCircle(originX, originY, searchR, this.secondaryQueryBuf);
        let bounced = 0;
        for (let b = 0; b < near.length && bounced < refractBounces; b++) {
          const nb = near[b];
          if (!nb || !nb.alive || (!this.fields[0]?.alive && nb.id === target.id)) continue;
          bounced += 1;
          this.pushBeam(originX, originY, nb.x, nb.y, '#E026FF', 8, 0.2);
          this.resolveDirectHit(state, nb, baseDmg * 0.72, atkScale * 0.72, 'photonic', def.tags, 0, false, false);
        }
      }
    }
  }

  private fireFocusLance(
    state: EquippedSkillState,
    def: SkillDef,
    target: EnemyEntity,
    baseDmg: number,
    atkScale: number,
    count: number,
    isPrimary: boolean,
  ): void {
    // Track sustained target ramp
    if (this.focusLanceTargetId === target.id) {
      this.focusLanceRampSec = Math.min(6.0, this.focusLanceRampSec + def.cooldownSec);
    } else {
      if ((state.chains['fl_charge_carry'] ?? 0) === 0) {
        this.focusLanceRampSec = 0;
      }
      this.focusLanceTargetId = target.id;
    }

    const rampRate = 0.22 * (1 + (state.chains['fl_ramp_rate'] ?? 0) * 0.35);
    const rampMult = 1 + this.focusLanceRampSec * rampRate;

    // MONOLITH-1 Overdrive: Siege Calibration (1500% piercing mega-beam)
    if (this.siegeCalibrationReady && isPrimary) {
      this.siegeCalibrationReady = false;
      const angle = Math.atan2(target.y - CORE_Y, target.x - CORE_X);
      const x2 = CORE_X + Math.cos(angle) * 1450;
      const y2 = CORE_Y + Math.sin(angle) * 1450;
      this.pushBeam(CORE_X, CORE_Y, x2, y2, '#FFFFFF', 42, 0.45);
      this.screenShake = Math.max(this.screenShake, 12);
      const hits = this.spatialHash.querySegment(CORE_X, CORE_Y, x2, y2, 64, this.queryBuf);
      for (let i = 0; i < hits.length; i++) {
        const e = hits[i];
        if (!e || !e.alive) continue;
        this.resolveDirectHit(state, e, baseDmg * 15, atkScale * 15, 'photonic', def.tags, 0, true, false);
      }
      return;
    }

    const primMult = isPrimary ? this.getPrimaryBonusMult() : 1;
    const eliteBonus =
      (target.isElite || target.isBoss) ? (state.chains['fl_boss_killer'] ?? 0) * 0.35 : 0;

    if (this.coreDef.id === 'monolith_1') {
      // MONOLITH-1 Railgun Spire: wide piercing rail corridor + kinetic impact shockwave
      const railAngle = Math.atan2(target.y - CORE_Y, target.x - CORE_X);
      const rx2 = CORE_X + Math.cos(railAngle) * 1450;
      const ry2 = CORE_Y + Math.sin(railAngle) * 1450;
      const railWidth = 36;
      this.pushBeam(CORE_X, CORE_Y, rx2, ry2, ELEMENT_COLORS.photonic, 16, 0.24);

      const railHits = this.spatialHash.querySegment(CORE_X, CORE_Y, rx2, ry2, railWidth, this.queryBuf);
      for (let i = 0; i < railHits.length; i++) {
        const e = railHits[i];
        if (!e || !e.alive) continue;
        const isPrimaryHit = e.id === target.id;
        const rayScale = isPrimaryHit ? 1.0 : 0.85;
        this.resolveDirectHit(
          state,
          e,
          baseDmg * rampMult * primMult * rayScale,
          atkScale * rampMult * primMult * rayScale,
          'photonic',
          def.tags,
          isPrimaryHit ? eliteBonus : 0,
          false,
          false,
        );
        applyStatus(e, 'vulnerable', { stacks: 1, durationSec: this.scaleStatusDur(4.0) });
      }

      // Kinetic shockwave burst around primary impact/kill point
      this.detonateAreaExplosion(
        state,
        target.x,
        target.y,
        72,
        baseDmg * rampMult * primMult * 0.55,
        atkScale * rampMult * primMult * 0.55,
        'kinetic',
        ['kinetic', 'area'],
      );
    } else {
      this.pushBeam(CORE_X, CORE_Y, target.x, target.y, ELEMENT_COLORS.photonic, 12, 0.2);
      this.resolveDirectHit(
        state,
        target,
        baseDmg * rampMult * primMult,
        atkScale * rampMult * primMult,
        'photonic',
        def.tags,
        eliteBonus,
        false,
        false,
      );
      applyStatus(target, 'vulnerable', { stacks: 1, durationSec: this.scaleStatusDur(4.0) });
    }

    // Dual beam secondary targets
    if (count > 1) {
      const exclude = new Set<number>([target.id]);
      for (let k = 1; k < count; k++) {
        const sec = this.spatialHash.queryNearest(target.x, target.y, 480, exclude);
        if (!sec) break;
        exclude.add(sec.id);
        this.pushBeam(CORE_X, CORE_Y, sec.x, sec.y, '#E026FF', 8, 0.18);
        this.resolveDirectHit(
          state,
          sec,
          baseDmg * 0.65 * primMult,
          atkScale * 0.65 * primMult,
          'photonic',
          def.tags,
          0,
          false,
          false,
        );
      }
    }

    // Keystone: Superluminal Discharge at high ramp
    if ((state.chains['fl_keystone_nova'] ?? 0) > 0 && this.focusLanceRampSec >= 3.0) {
      this.focusLanceBurstTimer += def.cooldownSec;
      if (this.focusLanceBurstTimer >= 1.0) {
        this.focusLanceBurstTimer = 0;
        this.detonateAreaExplosion(
          state,
          target.x,
          target.y,
          150,
          baseDmg * 2.5,
          atkScale * 2.5,
          'photonic',
          ['photonic', 'area'],
        );
      }
    }

    // COMBO 03: Refraction Web (Focus Lance + Stasis Field)
    if (this.activeComboSet.has('combo_refraction_web')) {
      this.focusLanceMicroFieldTimer += def.cooldownSec;
      if (this.focusLanceMicroFieldTimer >= 1.0) {
        this.focusLanceMicroFieldTimer = 0;
        this.spawnField({
          skillId: 'stasis_field',
          element: 'graviton',
          kind: 'stasis',
          x: target.x,
          y: target.y,
          vy: 0,
          radius: 85,
          dps: 16 + this.getEffectiveAtk() * 0.5,
          pullStrength: 0,
          slowAmount: 0.35,
          remainingSec: 2.5,
        });
      }
      // Refract to up to 5 enemies inside any Stasis Field
      for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
        const f = this.fields[fIdx];
        if (!f || !f.alive || f.kind !== 'stasis') continue;
        const inside = this.spatialHash.queryCircle(f.x, f.y, f.radius, this.secondaryQueryBuf);
        const linkCount = Math.min(5, inside.length);
        if (linkCount > 0) {
          this.stats.combosTriggered += 1;
          for (let j = 0; j < linkCount; j++) {
            const nb = inside[j];
            if (!nb || !nb.alive || nb.id === target.id) continue;
            this.pushBeam(target.x, target.y, nb.x, nb.y, '#E026FF', 6, 0.18);
            this.resolveDirectHit(
              state,
              nb,
              baseDmg * 0.65,
              atkScale * 0.65,
              'photonic',
              def.tags,
              0,
              false,
              false,
            );
          }
          break;
        }
      }
    }
  }

  private fireGlacialPrism(
    state: EquippedSkillState,
    def: SkillDef,
    target: EnemyEntity,
    baseDmg: number,
    atkScale: number,
    count: number,
    isPrimary: boolean,
  ): void {
    const baseChains =
      def.chainCount +
      (state.chains['gp_extra_refract'] ?? 0) * 2 +
      (this.overdriveActiveSec > 0 && this.coreDef.overdrive.effectKey === 'kelvin_singularity'
        ? 2
        : 0);
    const primMult = isPrimary ? this.getPrimaryBonusMult() : 1;

    for (let r = 0; r < count; r++) {
      const visited = new Set<number>();
      let curr: EnemyEntity | null = r === 0 ? target : this.spatialHash.queryNearest(target.x, target.y, 320, new Set([target.id]));
      let prevX = CORE_X;
      let prevY = CORE_Y;

      for (let hop = 0; hop <= baseChains && curr !== null; hop++) {
        visited.add(curr.id);
        this.pushBeam(prevX, prevY, curr.x, curr.y, ELEMENT_COLORS.cryo, 9, 0.22);

        const rayScale = (r === 0 ? 1 : 0.7) * primMult;
        this.resolveDirectHit(state, curr, baseDmg * rayScale, atkScale * rayScale, 'cryo', def.tags, 0, false, false);
        applyStatus(curr, 'chill', {
          stacks: 1,
          durationSec: this.scaleStatusDur(4.0, true),
          freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
        });

        // Cryo Chain: Crystalline Lock (gp_freeze_lock) — every 3rd hit Freezes
        if ((state.chains['gp_freeze_lock'] ?? 0) > 0 && curr.alive) {
          const hits = (this.glacialPrismHits.get(curr.id) ?? 0) + 1;
          if (hits >= 3) {
            this.glacialPrismHits.set(curr.id, 0);
            applyStatus(curr, 'frozen', {
              durationSec: 1.6,
              freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
            });
          } else {
            this.glacialPrismHits.set(curr.id, hits);
          }
        }

        // Superconducting Frost Combo: Glacial Prism applies Paralyze
        if (this.activeComboSet.has('combo_absolute_conductor') && this.prng.next() < 0.45) {
          applyStatus(curr, 'paralyze');
          this.triggerComboJuice('voltaic');
        }

        // Keystone: Prismatic Blizzard
        if ((state.chains['gp_keystone_mirror_storm'] ?? 0) > 0 && hop > 0) {
          this.detonateAreaExplosion(
            state,
            curr.x,
            curr.y,
            110,
            baseDmg * 0.9,
            atkScale * 0.9,
            'cryo',
            ['cryo', 'area'],
            'chill',
            0.5,
          );
        }

        // Combo: Refracted Icicles (Cryo Lance + Glacial Prism)
        if (this.activeComboSet.has('combo_refracted_icicles') && hop > 0) {
          this.stats.combosTriggered += 1;
          const nextChilled = this.spatialHash.queryNearest(curr.x, curr.y, 350, visited);
          if (nextChilled && this.projectiles.length < MAX_PROJECTILES) {
            const ang = Math.atan2(nextChilled.y - curr.y, nextChilled.x - curr.x);
            this.projectiles.push({
              id: this.nextEntityId++,
              skillId: 'cryo_lance',
              element: 'cryo',
              x: curr.x,
              y: curr.y,
              vx: Math.cos(ang) * 860,
              vy: Math.sin(ang) * 860,
              radius: 8,
              damage: (baseDmg + this.getEffectiveAtk() * atkScale) * 0.8,
              pierceLeft: 2,
              hitIds: new Set<number>([curr.id]),
              ttlSec: 1.5,
              homingTargetId: nextChilled.id,
              isSubProjectile: true,
              splitDepth: 1,
              bounceLeft: 0,
              isCrit: false,
              alive: true,
            });
          }
        }

        prevX = curr.x;
        prevY = curr.y;
        curr = this.spatialHash.queryNearest(curr.x, curr.y, 260, visited);
      }
    }

    // Combo: Diamond Dust Refraction (Glacial Prism + Permafrost Zone)
    if (this.activeComboSet.has('combo_diamond_dust_beam')) {
      for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
        const f = this.fields[fIdx];
        if (!f || !f.alive || f.kind !== 'frost_zone') continue;
        const inside = this.spatialHash.queryCircle(f.x, f.y, f.radius, this.secondaryQueryBuf);
        if (inside.length > 0) {
          this.stats.combosTriggered += 1;
          for (let j = 0; j < Math.min(4, inside.length); j++) {
            const nb = inside[j];
            if (!nb || !nb.alive) continue;
            this.pushBeam(f.x, f.y, nb.x, nb.y, '#7DF9FF', 7, 0.2);
            this.resolveDirectHit(state, nb, baseDmg * 0.75, atkScale * 0.75, 'cryo', def.tags, 0, false, false);
          }
          break;
        }
      }
    }
  }

  // ── Projectiles Update ─────────────────────────────────────────────────────

  private updateProjectiles(dt: number): void {
    const activeArcOrbs: ProjectileEntity[] = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const orb = this.projectiles[i];
      if (orb && orb.alive && orb.skillId === 'arc_orb') {
        activeArcOrbs.push(orb);
      }
    }

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p || !p.alive) continue;

      p.ttlSec -= dt;
      if (p.ttlSec <= 0) {
        p.alive = false;
        this.superchargedProjIds.delete(p.id);
        continue;
      }

      // Homing guidance
      if (p.homingTargetId !== null) {
        const target = this.findEnemyById(p.homingTargetId);
        if (target && target.alive) {
          const speed = Math.hypot(p.vx, p.vy) || 600;
          const desiredAngle = Math.atan2(target.y - p.y, target.x - p.x);
          const currAngle = Math.atan2(p.vy, p.vx);
          let diff = desiredAngle - currAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAngle = currAngle + Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
          p.vx = Math.cos(nextAngle) * speed;
          p.vy = Math.sin(nextAngle) * speed;
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      p.prevX = prevX;
      p.prevY = prevY;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // COMBO 08: Superconductor Rail — true 140px spatial check when Autocannon passes near Arc Orb
      if (
        p.skillId === 'autocannon' &&
        this.activeComboSet.has('combo_superconductor_rail') &&
        !this.superchargedProjIds.has(p.id) &&
        activeArcOrbs.length > 0
      ) {
        for (let o = 0; o < activeArcOrbs.length; o++) {
          const orb = activeArcOrbs[o];
          if (!orb || !orb.alive) continue;
          const dx = p.x - orb.x;
          const dy = p.y - orb.y;
          if (dx * dx + dy * dy <= 140 * 140) {
            this.superchargedProjIds.add(p.id);
            this.pushBeam(orb.x, orb.y, p.x, p.y, '#00F0FF', 4, 0.12);
            break;
          }
        }
      }

      // Hardpoint: Prism Splitter Wall at Y = 320
      if (
        this.prismWallSec > 0 &&
        !p.isSubProjectile &&
        p.splitDepth < 1 &&
        prevY < 320 &&
        p.y >= 320 &&
        this.projectiles.length < MAX_PROJECTILES
      ) {
        p.splitDepth += 1;
        this.spawnSplitProjectile(p, 0.22, 0.75);
      }

      // COMBO 04: Phantom Replication (Phantom Dart crossing Stasis Field)
      if (
        p.skillId === 'phantom_dart' &&
        p.splitDepth < 2 &&
        this.activeComboSet.has('combo_phantom_replication') &&
        this.projectiles.length < MAX_PROJECTILES
      ) {
        for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
          const f = this.fields[fIdx];
          if (!f || !f.alive || f.kind !== 'stasis') continue;
          const distSq = (p.x - f.x) ** 2 + (p.y - f.y) ** 2;
          if (distSq <= f.radius * f.radius) {
            p.splitDepth += 1;
            this.triggerComboJuice('graviton');
            this.spawnSplitProjectile(p, 0.35, 0.75);
            break;
          }
        }
      }

      // Arena boundary bounce or expire
      if (p.x < 10 || p.x > ARENA_WIDTH - 10) {
        if (p.bounceLeft > 0 || p.skillId === 'phantom_dart') {
          p.vx = -p.vx;
          p.x = Math.max(12, Math.min(ARENA_WIDTH - 12, p.x));
          if (p.bounceLeft > 0) p.bounceLeft -= 1;
          p.hitIds.clear();
        } else {
          p.alive = false;
          this.superchargedProjIds.delete(p.id);
          continue;
        }
      }
      if (p.y < FIREWALL_Y - 40 || p.y > ARENA_HEIGHT + 40) {
        if (p.bounceLeft > 0 || (p.skillId === 'phantom_dart' && p.y > ARENA_HEIGHT - 20)) {
          p.vy = -p.vy;
          p.y = Math.max(FIREWALL_Y, Math.min(ARENA_HEIGHT - 25, p.y));
          if (p.bounceLeft > 0) p.bounceLeft -= 1;
          p.hitIds.clear();
        } else {
          p.alive = false;
          this.superchargedProjIds.delete(p.id);
          continue;
        }
      }

      // Continuous Swept-Segment Collision via SpatialHash (zero tunneling at 1x/2x/4x)
      const hits = this.spatialHash.querySegment(
        prevX,
        prevY,
        p.x,
        p.y,
        Math.max(4, p.radius),
        this.queryBuf,
      );
      if (hits.length === 0) continue;

      const eqSkill = this.findEquippedSkill(p.skillId) ?? this.primarySkill;
      const skillDef = this.registry.getSkill(p.skillId);
      const chainStats = this.getSkillChainStats(eqSkill, skillDef);
      const tags: readonly SkillTag[] = skillDef ? skillDef.tags : [p.element, 'projectile'];

      // AOE / Explosive projectiles
      if (
        p.skillId === 'siege_mortar' ||
        p.skillId === 'frost_nova_mortar' ||
        p.skillId === 'napalm_missile' ||
        p.skillId === 'bounce_capacitor'
      ) {
        const hitEnemy = hits[0];
        if (!hitEnemy || p.hitIds.has(hitEnemy.id)) continue;
        p.hitIds.add(hitEnemy.id);
        this.handleExplosiveProjectileImpact(p, hitEnemy, eqSkill, skillDef);
        continue;
      }

      // Standard / Piercing / Arc Orb projectiles
      for (let h = 0; h < hits.length; h++) {
        const e = hits[h];
        if (!e || !e.alive || p.hitIds.has(e.id)) continue;
        p.hitIds.add(e.id);

        // Phantom Dart T2 Chain: Afterimage Trail bonus wake damage on return flight
        const afterimageStacks = p.skillId === 'phantom_dart' ? (eqSkill.chains['pd_afterimage'] ?? 0) : 0;
        const returnBonusMult = afterimageStacks > 0 && p.vy < 0 ? 1 + 0.55 * afterimageStacks : 1.0;

        const dealt = this.resolveDirectHit(
          eqSkill,
          e,
          p.damage * returnBonusMult,
          0,
          p.element,
          tags,
          0,
          false,
          false,
        );

        // Apply skill status with Chain statusChance, extraStacks & dotPct
        const effStatusChance = (skillDef?.statusChance ?? 0.25) + chainStats.statusChance;
        if (skillDef?.statusApplied && this.prng.next() < effStatusChance) {
          const isCryoSlow = skillDef.statusApplied === 'chill' || skillDef.statusApplied === 'slow';
          applyStatus(e, skillDef.statusApplied, {
            stacks: (p.skillId === 'cryo_lance' ? 2 : 1) + chainStats.extraStacks,
            durationSec: this.scaleStatusDur(4.0, isCryoSlow),
            sourceDps:
              skillDef.statusApplied === 'burn'
                ? (16 + this.getEffectiveAtk() * 0.45) * (1 + chainStats.dotPct)
                : 0,
            burnMaxStacksBonus: this.tagSynergies.thermalBurnCapBonus,
            freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
          });
        }

        // Arc Orb chain lightning
        if (p.skillId === 'arc_orb') {
          this.triggerArcOrbChain(eqSkill, e, p.damage * 0.72);
        }

        // COMBO 08: Superconductor Rail — electrified Autocannon chains lightning
        if (p.skillId === 'autocannon' && this.superchargedProjIds.has(p.id)) {
          this.triggerComboJuice('voltaic');
          this.triggerChainLightning(eqSkill, e, p.damage * 1.4, 3, 170);
        }

        // Cryo Combo: Shatter Barrage (Autocannon vs Frozen)
        if (
          p.skillId === 'autocannon' &&
          e.statuses.frozen !== undefined &&
          this.activeComboSet.has('combo_shatter_barrage')
        ) {
          this.triggerComboJuice('cryo');
          this.detonateAreaExplosion(eqSkill, e.x, e.y, 95, p.damage * 0.6, 0, 'cryo', ['cryo', 'area']);
        }

        // Cryo Combo: Thermal Shock (Cryo Lance hitting Burning enemy)
        if (
          p.skillId === 'cryo_lance' &&
          e.statuses.burn !== undefined &&
          this.activeComboSet.has('combo_thermal_shock')
        ) {
          this.triggerComboJuice('thermal');
          this.detonateAreaExplosion(eqSkill, e.x, e.y, 145, p.damage * 2.5, 0, 'thermal', ['thermal', 'cryo', 'area']);
        }

        // Cryo Lance T2 Chain: Brittle Splinters (cl_splinter_burst)
        if (
          p.skillId === 'cryo_lance' &&
          e.statuses.frozen !== undefined &&
          (eqSkill.chains['cl_splinter_burst'] ?? 0) > 0 &&
          !p.isSubProjectile &&
          this.projectiles.length < MAX_PROJECTILES - 3
        ) {
          for (let s = 0; s < 3; s++) {
            this.spawnSplitProjectile(p, (s - 1) * 0.55, 0.5);
          }
        }

        // Cryo Lance Keystone: Frozen crit shatter
        if (
          p.skillId === 'cryo_lance' &&
          e.statuses.frozen !== undefined &&
          (eqSkill.chains['cl_keystone_shatter_nova'] ?? 0) > 0
        ) {
          this.detonateAreaExplosion(eqSkill, e.x, e.y, 135, p.damage * 2.8, 0, 'cryo', ['cryo', 'area']);
        }

        // Phantom Dart Keystone: Crit clone
        if (
          p.skillId === 'phantom_dart' &&
          (eqSkill.chains['pd_keystone_crit_clone'] ?? 0) > 0 &&
          p.splitDepth < 2 &&
          dealt > 0 &&
          this.projectiles.length < MAX_PROJECTILES
        ) {
          p.splitDepth += 1;
          this.spawnSplitProjectile(p, 0.45, 0.7);
        }

        if (p.pierceLeft > 0) {
          p.pierceLeft -= 1;
          // Autocannon T2 Chain: Fragmentation Jackets (ac_pierce_split)
          if (
            p.skillId === 'autocannon' &&
            !p.isSubProjectile &&
            (eqSkill.chains['ac_pierce_split'] ?? 0) > 0 &&
            this.projectiles.length < MAX_PROJECTILES - 2
          ) {
            this.spawnSplitProjectile(p, -0.28, 0.45);
            this.spawnSplitProjectile(p, 0.28, 0.45);
          }
        } else if (p.bounceLeft > 0) {
          p.bounceLeft -= 1;
          const next = this.spatialHash.queryNearest(p.x, p.y, 260, p.hitIds);
          if (next) {
            const spd = Math.hypot(p.vx, p.vy) || 700;
            const ang = Math.atan2(next.y - p.y, next.x - p.x);
            p.vx = Math.cos(ang) * spd;
            p.vy = Math.sin(ang) * spd;
          } else {
            p.alive = false;
            this.superchargedProjIds.delete(p.id);
            break;
          }
        } else {
          p.alive = false;
          this.superchargedProjIds.delete(p.id);
          break;
        }
      }
    }

    // Arc Orb Keystone: High-Tension Grid tether between active orbs
    if (activeArcOrbs.length >= 2) {
      const arcState = this.findEquippedSkill('arc_orb');
      if (arcState && (arcState.chains['ao_keystone_tether'] ?? 0) > 0) {
        const a = activeArcOrbs[0];
        const b = activeArcOrbs[1];
        if (a && b && Math.hypot(a.x - b.x, a.y - b.y) <= 420) {
          this.pushBeam(a.x, a.y, b.x, b.y, '#00F0FF', 10, 0.1);
          const tetherHits = this.spatialHash.querySegment(a.x, a.y, b.x, b.y, 24, this.queryBuf);
          for (let i = 0; i < tetherHits.length; i++) {
            const e = tetherHits[i];
            if (e && e.alive) {
              this.resolveDirectHit(arcState, e, a.damage * 1.4 * dt * 4, 0, 'voltaic', ['voltaic', 'beam'], 0, false, false);
            }
          }
        }
      }
    }
  }

  private handleExplosiveProjectileImpact(
    p: ProjectileEntity,
    hitEnemy: EnemyEntity,
    eqSkill: EquippedSkillState,
    skillDef: SkillDef | undefined,
  ): void {
    let blastRadius = (skillDef?.radius ?? 90) * (this.coreDef.modifiers.areaRadiusMult ?? 1);
    let dmgMult = 1.0;

    if (skillDef) {
      for (const chain of skillDef.chains) {
        const stacks = eqSkill.chains[chain.id] ?? 0;
        if (stacks > 0 && chain.params.radiusPct) {
          blastRadius *= 1 + chain.params.radiusPct * stacks;
        }
      }
    }

    // COMBO 02: Gravity Singularity (Vortex Well + Siege Mortar)
    if (p.skillId === 'siege_mortar' && this.activeComboSet.has('combo_gravity_singularity')) {
      for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
        const f = this.fields[fIdx];
        if (f && f.alive && f.kind === 'vortex') {
          if ((p.x - f.x) ** 2 + (p.y - f.y) ** 2 <= (f.radius + 60) ** 2) {
            blastRadius *= 1.8;
            dmgMult *= 1.35;
            this.stats.combosTriggered += 1;
            this.pushAudio({ kind: 'combo', element: 'graviton', intensity: 0.9 });
            break;
          }
        }
      }
    }

    // Cryo Combo: Zero-Kelvin Prison (Frost Nova Mortar in Permafrost Zone)
    if (p.skillId === 'frost_nova_mortar' && this.activeComboSet.has('combo_zero_kelvin_prison')) {
      for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
        const f = this.fields[fIdx];
        if (f && f.alive && f.kind === 'frost_zone') {
          if ((p.x - f.x) ** 2 + (p.y - f.y) ** 2 <= (f.radius + 50) ** 2) {
            blastRadius *= 1.65;
            this.stats.combosTriggered += 1;
            break;
          }
        }
      }
    }

    // Force crit for Bounce Capacitor Keystone vs Paralyzed
    const forceCrit =
      p.skillId === 'bounce_capacitor' &&
      (eqSkill.chains['bc_keystone_paralyze_crit'] ?? 0) > 0 &&
      hitEnemy.statuses.paralyze !== undefined;

    const chainStats = this.getSkillChainStats(eqSkill, skillDef);
    const statusApplied = skillDef?.statusApplied;
    const statusChance =
      (skillDef?.statusChance ?? 0.5) +
      chainStats.statusChance +
      (p.skillId === 'frost_nova_mortar' ? (this.coreDef.modifiers.primaryFreezeChance ?? 0) : 0);

    this.detonateAreaExplosion(
      eqSkill,
      p.x,
      p.y,
      blastRadius,
      p.damage * dmgMult,
      0,
      p.element,
      skillDef ? skillDef.tags : [p.element, 'area', 'blast'],
      statusApplied,
      statusChance,
      1 + chainStats.extraStacks,
      forceCrit,
    );

    // Siege Mortar T2/T3 Chains & Keystone
    if (p.skillId === 'siege_mortar') {
      const clusterStacks = eqSkill.chains['sm_cluster_bombs'] ?? 0;
      if (clusterStacks > 0) {
        const subCount = Math.min(8, 4 * clusterStacks);
        for (let c = 0; c < subCount; c++) {
          const ang = (c / subCount) * Math.PI * 2;
          const sx = Math.max(40, Math.min(ARENA_WIDTH - 40, p.x + Math.cos(ang) * 70));
          const sy = Math.max(FIREWALL_Y + 20, Math.min(ARENA_HEIGHT - 20, p.y + Math.sin(ang) * 70));
          this.detonateAreaExplosion(eqSkill, sx, sy, 65, p.damage * 0.45, 0, 'kinetic', ['kinetic', 'area', 'blast']);
        }
      }
      if ((eqSkill.chains['sm_crater_mines'] ?? 0) > 0) {
        this.spawnField({
          skillId: 'siege_mortar',
          element: 'kinetic',
          kind: 'scorch',
          x: p.x,
          y: p.y,
          vy: 0,
          radius: 85,
          dps: p.damage * 0.35,
          pullStrength: 0,
          slowAmount: 0.15,
          remainingSec: 4.0,
        });
      }
      if ((eqSkill.chains['sm_keystone_execute'] ?? 0) > 0 && hitEnemy.statuses.shatter !== undefined) {
        this.detonateAreaExplosion(
          eqSkill,
          p.x,
          p.y,
          blastRadius * 0.65,
          p.damage * 3.0,
          0,
          'kinetic',
          ['kinetic', 'area', 'blast'],
        );
      }
    }

    // Frost Nova Mortar T2 Chains: Hailstone Sub-Canisters & Rime Crater
    if (p.skillId === 'frost_nova_mortar') {
      const hailStacks = eqSkill.chains['fn_hail_cluster'] ?? 0;
      if (hailStacks > 0) {
        const subCount = Math.min(6, 3 * hailStacks);
        for (let c = 0; c < subCount; c++) {
          const ang = (c / subCount) * Math.PI * 2;
          const sx = Math.max(40, Math.min(ARENA_WIDTH - 40, p.x + Math.cos(ang) * 65));
          const sy = Math.max(FIREWALL_Y + 20, Math.min(ARENA_HEIGHT - 20, p.y + Math.sin(ang) * 65));
          this.detonateAreaExplosion(eqSkill, sx, sy, 68, p.damage * 0.45, 0, 'cryo', ['cryo', 'area', 'blast'], 'chill', 0.6);
        }
      }
      if ((eqSkill.chains['fn_rime_crater'] ?? 0) > 0) {
        this.spawnField({
          skillId: 'frost_nova_mortar',
          element: 'cryo',
          kind: 'frost_zone',
          x: p.x,
          y: p.y,
          vy: 0,
          radius: 90,
          dps: p.damage * 0.35,
          pullStrength: 0,
          slowAmount: 0.3,
          remainingSec: 4.0,
        });
      }
    }

    // Bounce Capacitor T2 Chain: Static Pylon Drops
    if (p.skillId === 'bounce_capacitor' && (eqSkill.chains['bc_static_pylon'] ?? 0) > 0) {
      this.spawnField({
        skillId: 'bounce_capacitor',
        element: 'voltaic',
        kind: 'stasis',
        x: p.x,
        y: p.y,
        vy: 0,
        radius: 75,
        dps: p.damage * 0.4,
        pullStrength: 0,
        slowAmount: 0.25,
        remainingSec: 3.0,
      });
    }

    // COMBO 07: Inferno Wheel-Mine (Blaze Saw + Siege Mortar)
    if (p.skillId === 'siege_mortar' && this.activeComboSet.has('combo_inferno_wheel_mine')) {
      this.triggerComboJuice('thermal');
      this.spawnField({
        skillId: 'blaze_saw',
        element: 'thermal',
        kind: 'saw',
        x: p.x,
        y: p.y,
        vy: 0,
        radius: 64,
        dps: p.damage * 0.8,
        pullStrength: 0,
        slowAmount: 0,
        remainingSec: 4.5,
      });
    }

    // Napalm Missile Keystone: Scorched Earth Sea
    if (p.skillId === 'napalm_missile' && (eqSkill.chains['nm_keystone_scorch_sea'] ?? 0) > 0) {
      this.spawnField({
        skillId: 'napalm_missile',
        element: 'thermal',
        kind: 'scorch',
        x: p.x,
        y: p.y,
        vy: 0,
        radius: 95,
        dps: p.damage * 0.5,
        pullStrength: 0,
        slowAmount: 0,
        remainingSec: 5.0,
      });
    }

    // Cryo Combo: Thermal Shock (Napalm hitting Frozen enemy)
    if (
      p.skillId === 'napalm_missile' &&
      hitEnemy.statuses.frozen !== undefined &&
      this.activeComboSet.has('combo_thermal_shock')
    ) {
      this.triggerComboJuice('thermal');
      this.detonateAreaExplosion(eqSkill, p.x, p.y, 145, p.damage * 2.5, 0, 'thermal', ['thermal', 'cryo', 'area']);
    }

    // Cryo Combo: Avalanche Cascade (Frost Nova Mortar spawns 6 radial Cryo Lances)
    if (p.skillId === 'frost_nova_mortar' && this.activeComboSet.has('combo_avalanche_cascade')) {
      this.triggerComboJuice('cryo');
      for (let k = 0; k < 6 && this.projectiles.length < MAX_PROJECTILES; k++) {
        const ang = (k / 6) * Math.PI * 2;
        this.projectiles.push({
          id: this.nextEntityId++,
          skillId: 'cryo_lance',
          element: 'cryo',
          x: p.x,
          y: p.y,
          vx: Math.cos(ang) * 780,
          vy: Math.sin(ang) * 780,
          radius: 8,
          damage: p.damage * 0.7,
          pierceLeft: 2,
          hitIds: new Set<number>([hitEnemy.id]),
          ttlSec: 1.4,
          homingTargetId: null,
          isSubProjectile: true,
          splitDepth: 1,
          bounceLeft: 0,
          isCrit: false,
          alive: true,
        });
      }
    }

    // COMBO 06: Drone Mirage (Bounce Capacitor spawns 5s mirage drone inheriting Matrix Drone chains)
    if (p.skillId === 'bounce_capacitor' && this.activeComboSet.has('combo_drone_mirage')) {
      this.triggerComboJuice('graviton');
      if (this.mirageDrones.length >= 12) this.mirageDrones.shift();
      this.mirageDrones.push({
        x: p.x,
        y: p.y,
        remainingSec: 5.0,
        fireTimer: 0.05,
        damage: p.damage * 0.85,
      });
    }

    // Bounce Capacitor bouncing
    if (p.skillId === 'bounce_capacitor' && p.bounceLeft > 0) {
      p.bounceLeft -= 1;
      this.recordVoltaicJump(eqSkill, p.damage);
      const next = this.spatialHash.queryNearest(p.x, p.y, 300, p.hitIds);
      if (next) {
        const spd = Math.hypot(p.vx, p.vy) || 600;
        const ang = Math.atan2(next.y - p.y, next.x - p.x);
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.damage *= 1 + (eqSkill.chains['bc_escalating_amp'] ?? 0) * 0.2;
        return;
      }
    }

    p.alive = false;
  }

  // ── Fields Update ──────────────────────────────────────────────────────────

  private updateFields(dt: number): void {
    for (let i = 0; i < this.fields.length; i++) {
      const f = this.fields[i];
      if (!f || !f.alive) continue;

      f.remainingSec -= dt;

      // Blaze Saw T2 Chain: Mag-Lock Hover slows blade inside dense enemy clusters
      let moveVy = f.vy;
      if (f.kind === 'saw' && moveVy !== 0) {
        const sawState = this.findEquippedSkill('blaze_saw');
        const hoverStacks = sawState?.chains['bs_magnetic_hover'] ?? 0;
        if (hoverStacks > 0) {
          const nearby = this.spatialHash.queryCircle(f.x, f.y, f.radius, this.queryBuf);
          if (nearby.length > 0) {
            moveVy *= Math.max(0.2, 1 - 0.45 * hoverStacks);
          }
        }
      }
      f.y += moveVy * dt;

      if (f.y > ARENA_HEIGHT - 20) {
        f.vy = -Math.abs(f.vy);
      }

      if (f.remainingSec <= 0) {
        // Vortex Well Collapse Blast Chain
        if (f.kind === 'vortex') {
          const vwState = this.findEquippedSkill('vortex_well');
          if (vwState && (vwState.chains['vw_collapse_blast'] ?? 0) > 0) {
            this.detonateAreaExplosion(
              vwState,
              f.x,
              f.y,
              f.radius * 1.15,
              f.dps * 2.6,
              0,
              'graviton',
              ['graviton', 'area'],
            );
          }
        }
        f.alive = false;
        continue;
      }

      // Check Plasma Cyclone (Blaze Saw inside Vortex Well) & Cryo Singularity (Permafrost inside Vortex)
      let tickInterval = f.kind === 'saw' ? 0.25 : 0.45;
      if (f.kind === 'saw') {
        const sawState = this.findEquippedSkill('blaze_saw');
        const rpmStacks = sawState?.chains['bs_overclock_rpm'] ?? 0;
        if (rpmStacks > 0) {
          tickInterval /= 1 + 0.35 * rpmStacks;
        }
      }
      let dpsMult = 1.0;
      let isPlasmaCyclone = false;
      let isCryoSingularity = false;

      if (f.kind === 'saw' && this.activeComboSet.has('combo_plasma_cyclone')) {
        for (let j = 0; j < this.fields.length; j++) {
          const other = this.fields[j];
          if (other && other.alive && other.kind === 'vortex') {
            if ((f.x - other.x) ** 2 + (f.y - other.y) ** 2 <= (f.radius + other.radius) ** 2) {
              isPlasmaCyclone = true;
              tickInterval *= 0.5;
              dpsMult = 1.5;
              break;
            }
          }
        }
      }
      if (f.kind === 'frost_zone' && this.activeComboSet.has('combo_cryo_singularity')) {
        for (let j = 0; j < this.fields.length; j++) {
          const other = this.fields[j];
          if (other && other.alive && other.kind === 'vortex') {
            if ((f.x - other.x) ** 2 + (f.y - other.y) ** 2 <= (f.radius + other.radius) ** 2) {
              isCryoSingularity = true;
              dpsMult = 1.45;
              break;
            }
          }
        }
      }

      // Continuous Vortex pull
      if (f.pullStrength > 0) {
        const pulled = this.spatialHash.queryCircle(f.x, f.y, f.radius, this.queryBuf);
        for (let k = 0; k < pulled.length; k++) {
          const e = pulled[k];
          if (!e || !e.alive) continue;
          const dx = f.x - e.x;
          const dy = f.y - e.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const factor = (f.pullStrength * dt * (e.isBoss ? 0.25 : 1)) / dist;
            e.x += dx * Math.min(0.4, factor);
            e.y += dy * Math.min(0.4, factor);
          }
          applyStatus(e, 'vortex_pull', { durationSec: 0.4, sourceDps: f.pullStrength });
        }
      }

      f.tickTimer -= dt;
      if (f.tickTimer > 0) continue;
      f.tickTimer = tickInterval;

      const eqSkill = this.findEquippedSkill(f.skillId) ?? this.primarySkill;
      const inside = this.spatialHash.queryCircle(f.x, f.y, f.radius, this.queryBuf);

      for (let k = 0; k < inside.length; k++) {
        const e = inside[k];
        if (!e || !e.alive) continue;

        const tickDmg = f.dps * dpsMult * tickInterval;
        this.resolveDirectHit(
          eqSkill,
          e,
          tickDmg,
          0,
          f.element,
          [f.element, 'field', 'area'],
          0,
          false,
          true, // fields bypass Hex-Aegis frontal shield!
        );

        // SINGULARITY-9 core rule: enemies in fields gain Vulnerable
        if (this.coreDef.modifiers.fieldEnemiesGainVulnerable) {
          applyStatus(e, 'vulnerable', { stacks: 1, durationSec: 2.5 });
        }

        if (f.slowAmount > 0) {
          applyStatus(e, 'slow', { slowAmount: f.slowAmount, durationSec: this.scaleStatusDur(0.8, true) });
        }

        // Bounce Capacitor T2 Static Pylon paralyze pulse
        if (f.skillId === 'bounce_capacitor' && this.prng.next() < 0.35) {
          applyStatus(e, 'paralyze');
        }

        // Stasis Field T2 Chain: Harmonic Lock (sf_overlap_freeze) — overlapping Stasis fields paralyze + vulnerable
        if (f.kind === 'stasis' && (eqSkill.chains['sf_overlap_freeze'] ?? 0) > 0) {
          for (let otherIdx = 0; otherIdx < this.fields.length; otherIdx++) {
            if (otherIdx === i) continue;
            const other = this.fields[otherIdx];
            if (!other || !other.alive || other.kind !== 'stasis') continue;
            if ((e.x - other.x) ** 2 + (e.y - other.y) ** 2 <= other.radius * other.radius) {
              applyStatus(e, 'paralyze');
              applyStatus(e, 'vulnerable', { stacks: 1, durationSec: 3.0 });
              break;
            }
          }
        }

        if (f.kind === 'saw' || f.kind === 'scorch') {
          applyStatus(e, 'burn', {
            stacks: isPlasmaCyclone ? 2 : 1,
            durationSec: 4.0,
            sourceDps: 14 + this.getEffectiveAtk() * 0.45,
            burnMaxStacksBonus: this.tagSynergies.thermalBurnCapBonus,
          });
          if (isPlasmaCyclone) {
            applyStatus(e, 'shatter', { stacks: 1, durationSec: 4.0 });
            this.triggerComboJuice('thermal');
          }
          f.hitCounter += 1;
          if (
            f.kind === 'saw' &&
            (eqSkill.chains['bs_keystone_supernova'] ?? 0) > 0 &&
            f.hitCounter % 20 === 0
          ) {
            this.detonateAreaExplosion(eqSkill, f.x, f.y, 165, f.dps * 3.2, 0, 'thermal', ['thermal', 'area']);
          }
        }

        if (f.kind === 'frost_zone') {
          applyStatus(e, 'chill', {
            stacks: isCryoSingularity ? 2 : 1,
            durationSec: this.scaleStatusDur(4.0, true),
            freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
          });
          if (isCryoSingularity) {
            this.triggerComboJuice('cryo');
          }
          // Permafrost Zone T2 Chain: Rapid Crystallization (pz_rapid_freeze)
          if ((eqSkill.chains['pz_rapid_freeze'] ?? 0) > 0 && e.alive) {
            const dwell = (this.permafrostDwellSec.get(e.id) ?? 0) + tickInterval;
            if (dwell >= 2.0) {
              this.permafrostDwellSec.set(e.id, 0);
              applyStatus(e, 'frozen', {
                durationSec: 1.8,
                freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
              });
            } else {
              this.permafrostDwellSec.set(e.id, dwell);
            }
          }
        }

        if (f.kind === 'vortex') {
          if ((eqSkill.chains['vw_crush_armor'] ?? 0) > 0) {
            applyStatus(e, 'shatter', { stacks: 1, durationSec: 4.0 });
          }
          if (
            !e.isBoss &&
            e.alive &&
            (eqSkill.chains['vw_keystone_devour'] ?? 0) > 0 &&
            e.hp / e.maxHp <= 0.15
          ) {
            e.hp = 0;
            e.alive = false;
            this.firewallHp = Math.min(this.firewallMaxHp, this.firewallHp + 4);
            this.handleEnemyKilled(e, 'graviton', false);
          }
        }
      }
    }
  }

  // ── Enemy Movement, Statuses & Boss Mechanics ──────────────────────────────

  private updateEnemies(dt: number): void {
    const critRate = this.getEffectiveCritRate();
    const critMult = this.getEffectiveCritMult();
    const thermalPen = this.getEffectiveArmorPen('thermal');

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e || !e.alive) continue;

      if (e.hitFlashSec > 0) {
        e.hitFlashSec = Math.max(0, e.hitFlashSec - dt);
      }
      if ((e.hitFlashCooldownSec ?? 0) > 0) {
        e.hitFlashCooldownSec = Math.max(0, (e.hitFlashCooldownSec ?? 0) - dt);
      }
      if ((e.scalePunchSec ?? 0) > 0) {
        e.scalePunchSec = Math.max(0, (e.scalePunchSec ?? 0) - dt);
      }

      // Tick statuses & Burn DoT
      const tick = tickStatuses(e, dt, {
        critRate,
        critMult,
        armorPen: thermalPen,
        coreModifiers: this.coreDef.modifiers,
      });

      if (tick.burnDamage > 0) {
        this.stats.burnDamage += tick.burnDamage;
        this.recordDamage(this.primarySkill, tick.burnDamage);
      }
      if (tick.paralyzeExpired && this.tagSynergies.voltaicParalyzeVuln) {
        applyStatus(e, 'vulnerable', { stacks: 1, durationSec: 3.0 });
      }
      if (tick.killedByDot) {
        this.handleEnemyKilled(e, 'thermal', true);
        continue;
      }

      // Fractal Regen passive healing when not burning
      if (e.armorType === 'fractal_regen' && e.statuses.burn === undefined && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.025 * dt);
      }

      // Boss mechanics
      let bossSpeedBoost = 1.0;
      if (e.isBoss) {
        bossSpeedBoost = this.updateBossMechanics(e, dt);
      }

      // Movement
      const kelvinLock =
        this.overdriveActiveSec > 0 &&
        this.coreDef.overdrive.effectKey === 'kelvin_singularity';
      const moveMult = kelvinLock ? Math.min(0.25, tick.speedMultiplier) : tick.speedMultiplier;
      const enrageMult = this.isBossWave && this.waveElapsedSec > 90 ? 1.8 : 1.0;

      // Phase Prism lateral flicker
      if (e.armorType === 'phase_prism' || this.activeMutatorDef?.effectKey === 'phase_storm') {
        e.x += Math.sin(this.stats.elapsedSec * 3.1 + e.id) * 45 * moveMult * dt;
        e.x = Math.max(40, Math.min(ARENA_WIDTH - 40, e.x));
      }

      e.y -= e.speed * bossSpeedBoost * enrageMult * moveMult * dt;

      // Firewall Bastion Collision
      if (e.y <= FIREWALL_Y + e.radius) {
        e.y = FIREWALL_Y + e.radius;
        if (e.isBoss) {
          e.bossMechanicTimer -= dt;
          if (e.bossMechanicTimer <= 0) {
            e.bossMechanicTimer = 2.0;
            this.applyWallDamage(e, e.damageToWall);
          }
        } else {
          this.applyWallDamage(e, e.damageToWall);
          e.alive = false;
        }
      }
    }
  }

  private updateBossMechanics(boss: EnemyEntity, dt: number): number {
    const bossDef = boss.bossId ? this.registry.getBoss(boss.bossId) : undefined;
    if (!bossDef) return 1.0;

    const hpRatio = boss.hp / Math.max(1, boss.maxHp);
    boss.bossMechanicTimer -= dt;

    switch (bossDef.mechanicKey) {
      case 'vanguard_core': {
        if (boss.bossMechanicTimer <= 0 && this.enemies.length < MAX_ENEMIES - 4) {
          boss.bossMechanicTimer = 7.5;
          for (let k = 0; k < 3; k++) {
            this.spawnStandardEnemy(false, boss.x + (k - 1) * 70, Math.min(ARENA_HEIGHT - 40, boss.y + 40), 0.7);
          }
        }
        return hpRatio < 0.5 ? 1.45 : 1.0;
      }

      case 'hex_shields': {
        if (boss.bossMechanicTimer <= 0 && boss.bossShieldSegments < 6) {
          boss.bossMechanicTimer = 11.0;
          boss.bossShieldSegments = Math.min(6, boss.bossShieldSegments + 1);
        }
        return 1.0;
      }

      case 'prism_crystals': {
        if (boss.bossMechanicTimer <= 0 && this.enemies.length < MAX_ENEMIES - 3) {
          boss.bossMechanicTimer = 12.0;
          for (let k = 0; k < 3; k++) {
            const pylon = this.spawnStandardEnemy(
              true,
              Math.max(90, Math.min(ARENA_WIDTH - 90, boss.x + (k - 1) * 140)),
              Math.max(400, boss.y - 40),
              0.55,
            );
            pylon.bossId = 'prism_pylon';
            pylon.speed = 6;
          }
        }
        return 1.0;
      }

      case 'fractal_split': {
        if (boss.statuses.burn === undefined) {
          boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.012 * dt);
        }
        if (boss.bossPhase === 1 && hpRatio <= 0.66) {
          boss.bossPhase = 2;
          this.spawnStandardEnemy(true, boss.x - 90, boss.y + 30, 1.4);
          this.spawnStandardEnemy(true, boss.x + 90, boss.y + 30, 1.4);
        } else if (boss.bossPhase === 2 && hpRatio <= 0.33) {
          boss.bossPhase = 3;
          this.spawnStandardEnemy(true, boss.x - 100, boss.y + 30, 1.5);
          this.spawnStandardEnemy(true, boss.x + 100, boss.y + 30, 1.5);
        }
        return 1.0;
      }

      case 'null_seraph': {
        if (hpRatio <= 0.66 && boss.bossPhase < 2) boss.bossPhase = 2;
        if (hpRatio <= 0.33 && boss.bossPhase < 3) {
          boss.bossPhase = 3;
          this.seraphMuteTimer = 0;
        }
        if (boss.bossPhase >= 3 && this.auxSkills.length > 0) {
          this.seraphMuteTimer -= dt;
          if (this.seraphMuteTimer <= 0) {
            this.seraphMuteTimer = 12.0;
            this.mutedAuxSlotIndex = (this.mutedAuxSlotIndex + 1) % this.auxSkills.length;
          }
        }
        return boss.bossPhase >= 2 ? 1.2 : 1.0;
      }

      case 'cryo_leviathan': {
        if (boss.bossMechanicTimer <= 0) {
          boss.bossMechanicTimer = 10.0;
          boss.bossShieldSegments = Math.min(6, boss.bossShieldSegments + 2);
        }
        return 1.0;
      }
    }
  }

  private applyWallDamage(attacker: EnemyEntity, rawDamage: number): void {
    if (this.invulnerableSec > 0) return;

    // PSU Reactive Capacitor chip: block first 5 hits + EMP counter-pulse
    if (this.reactiveBlocksLeft > 0) {
      this.reactiveBlocksLeft -= 1;
      this.spawnRingParticle(CORE_X, FIREWALL_Y, '#00F0FF', 300);
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e && e.alive) applyStatus(e, 'paralyze', { durationSec: 0.8 });
      }
      return;
    }

    let dmg = Math.max(4, rawDamage - this.armor * 0.45);
    if (this.activeMutatorDef?.effectKey === 'glass_firewall') {
      dmg *= 1.35;
    }
    if (attacker.statuses.slow !== undefined || attacker.statuses.vortex_pull !== undefined) {
      dmg *= 1 - this.tagSynergies.gravitonFieldWallDmgReduction;
    }
    if (this.hasChip('chip_cryo_psu_glacial_barrier')) {
      dmg *= 0.88;
      applyStatus(attacker, 'frozen', { durationSec: 1.5 });
    }

    this.firewallHp = Math.max(0, this.firewallHp - dmg);
    this.screenShake = Math.max(this.screenShake, 7);
    this.pushAudio({ kind: 'wall_hit', intensity: 0.85 });

    // BASTION-ZERO Thorns Reflect
    if (this.coreDef.modifiers.thornsReflectArmorMult) {
      const thornsDmg = this.armor * this.coreDef.modifiers.thornsReflectArmorMult;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e || !e.alive) continue;
        e.hp -= thornsDmg;
        applyStatus(e, 'shatter', { stacks: 1, durationSec: 4.0 });
        this.recordDamage(this.primarySkill, thornsDmg);
        if (e.hp <= 0) {
          e.hp = 0;
          e.alive = false;
          this.handleEnemyKilled(e, 'kinetic', false);
        }
      }
      this.spawnRingParticle(CORE_X, FIREWALL_Y + 30, '#E2E8F0', 240);
    }
  }

  // ── Direct Damage & On-Kill Resolution ─────────────────────────────────────

  private resolveDirectHit(
    skillState: EquippedSkillState,
    target: EnemyEntity,
    baseDamage: number,
    atkScale: number,
    element: ElementType,
    tags: readonly SkillTag[],
    extraConditionalPct: number,
    forceCrit: boolean,
    bypassesBossShield: boolean,
  ): number {
    if (!target.alive) return 0;

    let tagDmgPct = this.getGlobalTagDmgPct(element, tags);
    let condPct = extraConditionalPct;
    const skillDef = this.registry.getSkill(skillState.skillId);
    const chainStats = this.getSkillChainStats(skillState, skillDef);
    let critRate =
      this.getEffectiveCritRate() +
      chainStats.critRate +
      (tags.includes('beam') ? this.stageMutatorFlags.beamCritBonus : 0);
    let critMult = this.getEffectiveCritMult() + chainStats.critMult;
    const armorPen = this.getEffectiveArmorPen(element) + chainStats.resPen;

    // Matrix Drone T2 Chain: Coordinated Salvo (+40% vs Priority Pinged target)
    if (
      skillState.skillId === 'matrix_drone' &&
      target.id === this.priorityTargetId &&
      chainStats.priorityBonusPct > 0
    ) {
      condPct += chainStats.priorityBonusPct;
    }

    // Permafrost Zone Keystone: Absolute Fracture (+45% damage taken while Frozen inside Permafrost Zone)
    if (target.statuses.frozen !== undefined) {
      const pzState = this.findEquippedSkill('permafrost_zone');
      if (pzState && (pzState.chains['pz_keystone_absolute_shatter'] ?? 0) > 0) {
        for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
          const f = this.fields[fIdx];
          if (f && f.alive && f.kind === 'frost_zone') {
            if ((target.x - f.x) ** 2 + (target.y - f.y) ** 2 <= f.radius * f.radius) {
              condPct += 0.45;
              break;
            }
          }
        }
      }
    }

    // LIDAR & RAM Adaptive Chips
    if (this.hasChip('chip_lidar_point_blank') && target.y < DANGER_ZONE_Y) {
      condPct += 0.45;
    }
    if (this.hasChip('chip_lidar_long_range') && target.y > 750) {
      condPct += 0.18;
    }
    if (this.hasChip('chip_lidar_priority_lock') && target.id === this.priorityTargetId) {
      condPct += 0.3;
      critRate += 0.1;
    }
    if (this.hasChip('chip_lidar_boss_scanner') && (target.isBoss || target.isElite)) {
      condPct += 0.25;
    }
    if (this.hasChip('chip_ram_status_mux')) {
      condPct += countDistinctStatuses(target) * 0.08;
    }
    if (this.hasChip('chip_ram_exec_pointer') && target.hp / target.maxHp < 0.35) {
      condPct += 0.28;
    }
    if (
      this.hasChip('chip_cryo_lidar_frost_sight') &&
      target.y >= 400 &&
      target.y <= 1000 &&
      (target.statuses.chill !== undefined || target.statuses.frozen !== undefined)
    ) {
      condPct += 0.25;
    }
    if (this.hasChip('chip_cryo_cpu_shatter') && target.statuses.frozen !== undefined) {
      critMult += 0.3;
    }
    if (
      this.hasChip('chip_cryo_ram_thermal_inversion') &&
      ((element === 'thermal' && target.statuses.chill !== undefined) ||
        (element === 'cryo' && target.statuses.burn !== undefined))
    ) {
      condPct += 0.18;
    }
    if (tags.includes('kinetic') && target.hp / target.maxHp > 0.7) {
      condPct += this.tagSynergies.kineticHighHpDmgPct;
    }

    const res = computeDamage({
      baseDamage,
      coreAtk: this.getEffectiveAtk(),
      atkScale,
      element,
      target,
      tagDmgPct,
      critRate,
      critMult,
      armorPen,
      conditionalDebuffPct: condPct,
      forceCrit,
      coreModifiers: this.coreDef.modifiers,
      rng: this.prng,
    });

    let dmg = res.finalDamage;

    // CPU Crit-Overflow Compiler chip extra bonus
    if (res.isCrit && res.critOverflow > 0 && this.hasChip('chip_cpu_crit_overflow')) {
      dmg *= (res.critMultiplier + res.critOverflow) / Math.max(1, res.critMultiplier);
    }

    // RAM Giant-Slayer Heuristic chip: crit +5% current HP capped at 2.5x base crit dmg
    if (res.isCrit && this.hasChip('chip_ram_giant_slayer')) {
      const bonus = Math.min(dmg * 2.5, target.hp * 0.05);
      dmg += bonus;
    }

    // HEX-AEGIS COLOSSUS / CRYO-LEVIATHAN rotating shield DR (bypassed by AOE/Fields)
    if (target.isBoss && target.bossShieldSegments > 0 && !bypassesBossShield) {
      dmg *= 0.4;
      const breakChance =
        (target.id === this.priorityTargetId ? 0.16 : 0.07) *
        (this.hasChip('chip_lidar_boss_scanner') ? 1.4 : 1.0);
      if (this.prng.next() < breakChance) {
        target.bossShieldSegments = Math.max(0, target.bossShieldSegments - 1);
        this.spawnFloatingText(
          target.x,
          target.y - 30,
          this.loc('破盾', 'SHIELD BREAK'),
          '#00F0FF',
          true,
        );
      }
    }

    if (!Number.isFinite(dmg) || dmg <= 0) return 0;

    target.hp -= dmg;
    if ((target.hitFlashCooldownSec ?? 0) <= 0) {
      target.hitFlashSec = 0.14;
      target.scalePunchSec = 0.14;
      target.hitFlashCooldownSec = 0.35;
    }
    this.recordDamage(skillState, dmg);

    if (res.isCrit) {
      this.pushAudio({ kind: 'crit', element, intensity: 0.6 });
    } else if (this.prng.next() < 0.25) {
      this.pushAudio({ kind: 'hit', element, intensity: 0.3 });
    }

    if (this.floatingTexts.length < MAX_FLOATING_TEXTS && (res.isCrit || dmg >= 45 || target.isBoss)) {
      this.spawnFloatingText(
        target.x + this.prng.range(-12, 12),
        target.y - target.radius,
        `${Math.round(dmg)}`,
        res.isCrit ? '#FFE066' : ELEMENT_COLORS[element],
        res.isCrit,
      );
    }

    // PYROCLAST-X: all direct hits apply 1 Burn stack
    if (this.coreDef.modifiers.allHitsApplyBurn && target.alive) {
      applyStatus(target, 'burn', {
        stacks: 1,
        durationSec: this.scaleStatusDur(4.0),
        sourceDps: 14 + this.getEffectiveAtk() * 0.48,
        burnMaxStacksBonus: this.tagSynergies.thermalBurnCapBonus,
      });
    }

    // Cryo Supercooled Emitter chip: +15% Chill chance across all skills
    if (this.hasChip('chip_cryo_gpu_supercool') && target.alive && this.prng.next() < 0.15) {
      applyStatus(target, 'chill', {
        stacks: 1,
        durationSec: this.scaleStatusDur(4.0),
        freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
      });
    }

    // SHATTERPOINT Overdrive: Fracture Resonance shatter blasts on Chilled/Frozen hits
    if (
      this.overdriveActiveSec > 0 &&
      this.coreDef.overdrive.effectKey === 'fracture_resonance' &&
      (target.statuses.chill !== undefined || target.statuses.frozen !== undefined)
    ) {
      const blastMult = this.coreDef.modifiers.shatterExplosionMult ?? 1.65;
      const near = this.spatialHash.queryCircle(target.x, target.y, 110, this.secondaryQueryBuf);
      for (let k = 0; k < near.length; k++) {
        const nb = near[k];
        if (!nb || !nb.alive || nb.id === target.id) continue;
        nb.hp -= dmg * 0.45 * blastMult;
        if (nb.hp <= 0) {
          nb.hp = 0;
          nb.alive = false;
          this.handleEnemyKilled(nb, 'cryo', false);
        }
      }
    }

    const willKill = target.hp <= 0;

    // SHATTERPOINT inherent frost-shatter splash on primary Cryo attacks against Chilled/Frozen or killed targets
    if (
      this.coreDef.id === 'shatterpoint' &&
      element === 'cryo' &&
      skillState.skillId === this.primarySkill.skillId &&
      (willKill || target.statuses.chill !== undefined || target.statuses.frozen !== undefined)
    ) {
      const splashDmg = dmg * 0.5;
      this.spawnRingParticle(target.x, target.y, '#7DF9FF', 64);
      const near = this.spatialHash.queryCircle(target.x, target.y, 64, this.secondaryQueryBuf);
      for (let k = 0; k < near.length; k++) {
        const nb = near[k];
        if (!nb || !nb.alive || nb.id === target.id) continue;
        nb.hp -= splashDmg;
        applyStatus(nb, 'chill', {
          stacks: 1,
          durationSec: this.scaleStatusDur(3.5),
          freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
        });
        this.recordDamage(skillState, splashDmg);
        if (nb.hp <= 0) {
          nb.hp = 0;
          nb.alive = false;
          this.handleEnemyKilled(nb, 'cryo', false);
        }
      }
    }

    if (willKill) {
      target.hp = 0;
      target.alive = false;
      this.handleEnemyKilled(target, element, false);
    }

    return dmg;
  }

  private detonateAreaExplosion(
    skillState: EquippedSkillState,
    x: number,
    y: number,
    radius: number,
    baseDamage: number,
    atkScale: number,
    element: ElementType,
    tags: readonly SkillTag[],
    statusApplied?: EnemyEntity['statuses'] extends Partial<Record<infer K, unknown>> ? K : never,
    statusChance: number = 0,
    statusStacks: number = 1,
    forceCrit: boolean = false,
  ): void {
    this.spawnRingParticle(x, y, ELEMENT_COLORS[element], radius);
    const hits = this.spatialHash.queryCircle(x, y, radius, this.secondaryQueryBuf);
    for (let i = 0; i < hits.length; i++) {
      const e = hits[i];
      if (!e || !e.alive) continue;
      this.resolveDirectHit(skillState, e, baseDamage, atkScale, element, tags, 0, forceCrit, true);
      if (statusApplied && e.alive && this.prng.next() < statusChance) {
        applyStatus(e, statusApplied, {
          stacks: statusStacks,
          durationSec: this.scaleStatusDur(4.0),
          sourceDps: statusApplied === 'burn' ? 16 + this.getEffectiveAtk() * 0.48 : 0,
          burnMaxStacksBonus: this.tagSynergies.thermalBurnCapBonus,
          freezeDurationBonus: this.coreDef.modifiers.freezeDurationBonus,
        });
      }
    }
  }

  private handleEnemyKilled(enemy: EnemyEntity, killElement: ElementType, killedByBurn: boolean): void {
    this.stats.totalKills += 1;
    this.glacialPrismHits.delete(enemy.id);
    this.permafrostDwellSec.delete(enemy.id);

    // Boss kill Hit-Stop & screen shake juice
    if (enemy.isBoss) {
      this.requestHitStop(0.04);
      this.screenShake = Math.max(this.screenShake, 12);
    }

    // Prism Hydra pylon kill buff
    if (enemy.bossId === 'prism_pylon') {
      this.prismSplitBuffSec = 8.0;
    }

    // Shard drop calculation
    let shardGain = enemy.shardValue;
    if (enemy.statuses.glitch_mark !== undefined) {
      const mdState = this.findEquippedSkill('matrix_drone');
      const bonusGlitchShards = (mdState?.chains['md_glitch_rounds'] ?? 0) * 2;
      shardGain += 2 + bonusGlitchShards;
    }
    const eliteStageBonus = enemy.isElite ? this.stageMutatorFlags.eliteShardBountyBonus : 0;
    const dropMult =
      (1 + this.firmware.shardDropPct + eliteStageBonus) *
      (this.activeMutatorDef?.shardDropMult ?? 1) *
      (this.overdriveActiveSec > 0 && this.coreDef.overdrive.effectKey === 'hostile_takeover'
        ? 2.0
        : 1.0);
    shardGain = Math.max(1, Math.round(shardGain * dropMult));

    this.shards += shardGain;
    this.stats.shardsEarned += shardGain;
    if (this.shards > this.stats.maxShardsHeld) {
      this.stats.maxShardsHeld = this.shards;
    }

    // Overdrive charge
    const odGain = enemy.isBoss ? 30 : enemy.isElite ? 6 : 2.2;
    this.addOverdriveCharge(odGain);

    // Thermal tag milestone: burning kills heal firewall
    if (
      (killedByBurn || enemy.statuses.burn !== undefined) &&
      this.tagSynergies.thermalKillHeal > 0
    ) {
      this.firewallHp = Math.min(
        this.firewallMaxHp,
        this.firewallHp + this.tagSynergies.thermalKillHeal,
      );
    }

    // Napalm Missile T2 Chain: Combustion Cascade (nm_ember_burst) + GPU Thermal Cascade Emitter chip
    const nmState = this.findEquippedSkill('napalm_missile');
    const emberBurstCount = (nmState?.chains['nm_ember_burst'] ?? 0) * 2;
    const chipMissileCount = this.hasChip('chip_gpu_thermal_cascade') ? 3 : 0;
    const totalMiniMissiles =
      killedByBurn || enemy.statuses.burn !== undefined ? emberBurstCount + chipMissileCount : 0;
    if (totalMiniMissiles > 0 && this.projectiles.length < MAX_PROJECTILES - totalMiniMissiles) {
      const baseDmg = (26 + this.getEffectiveAtk() * 0.95) * (emberBurstCount > 0 ? 0.55 : 0.4);
      for (let k = 0; k < totalMiniMissiles; k++) {
        const ang = (k / totalMiniMissiles) * Math.PI * 2 + this.prng.range(-0.3, 0.3);
        const near = this.spatialHash.queryNearest(enemy.x, enemy.y, 350);
        this.projectiles.push({
          id: this.nextEntityId++,
          skillId: 'napalm_missile',
          element: 'thermal',
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(ang) * 580,
          vy: Math.sin(ang) * 580,
          radius: 9,
          damage: baseDmg,
          pierceLeft: 0,
          hitIds: new Set<number>([enemy.id]),
          ttlSec: 1.5,
          homingTargetId: near ? near.id : null,
          isSubProjectile: true,
          splitDepth: 1,
          bounceLeft: 0,
          isCrit: false,
          alive: true,
        });
      }
    }

    // Stasis Field Keystone: Spatial Fracture (sf_keystone_spatial_shatter) on death inside Stasis Field
    const sfState = this.findEquippedSkill('stasis_field');
    if (sfState && (sfState.chains['sf_keystone_spatial_shatter'] ?? 0) > 0) {
      for (let fIdx = 0; fIdx < this.fields.length; fIdx++) {
        const f = this.fields[fIdx];
        if (f && f.alive && f.kind === 'stasis') {
          if ((enemy.x - f.x) ** 2 + (enemy.y - f.y) ** 2 <= f.radius * f.radius) {
            this.spawnRingParticle(enemy.x, enemy.y, '#39FF88', 130);
            const blastDmg = (24 + this.getEffectiveAtk() * 0.85) * 2.2;
            const near = this.spatialHash.queryCircle(enemy.x, enemy.y, 130, this.secondaryQueryBuf);
            for (let k = 0; k < near.length; k++) {
              const nb = near[k];
              if (!nb || !nb.alive || nb.id === enemy.id) continue;
              nb.hp -= blastDmg;
              this.recordDamage(sfState, blastDmg);
              if (nb.hp <= 0) {
                nb.hp = 0;
                nb.alive = false;
                this.stats.totalKills += 1;
              }
            }
            break;
          }
        }
      }
    }

    // Frost Nova Mortar Keystone (fn_keystone_glacial_chain) & Permafrost Zone Keystone (pz_keystone_absolute_shatter)
    if (enemy.statuses.frozen !== undefined) {
      const fnState = this.findEquippedSkill('frost_nova_mortar');
      const pzState = this.findEquippedSkill('permafrost_zone');
      if (fnState && (fnState.chains['fn_keystone_glacial_chain'] ?? 0) > 0) {
        this.spawnRingParticle(enemy.x, enemy.y, '#7DF9FF', 120);
        const chainDmg = (56 + this.getEffectiveAtk() * 1.75) * 1.8;
        const near = this.spatialHash.queryCircle(enemy.x, enemy.y, 120, this.secondaryQueryBuf);
        for (let k = 0; k < near.length; k++) {
          const nb = near[k];
          if (!nb || !nb.alive || nb.id === enemy.id) continue;
          nb.hp -= chainDmg;
          applyStatus(nb, 'chill', { stacks: 2, durationSec: this.scaleStatusDur(3.5, true) });
          this.recordDamage(fnState, chainDmg);
          if (nb.hp <= 0) {
            nb.hp = 0;
            nb.alive = false;
            this.stats.totalKills += 1;
          }
        }
      }
      if (pzState && (pzState.chains['pz_keystone_absolute_shatter'] ?? 0) > 0) {
        this.spawnRingParticle(enemy.x, enemy.y, '#7DF9FF', 130);
        const deathDmg = (30 + this.getEffectiveAtk() * 1.1) * 2.0;
        const near = this.spatialHash.queryCircle(enemy.x, enemy.y, 130, this.secondaryQueryBuf);
        for (let k = 0; k < near.length; k++) {
          const nb = near[k];
          if (!nb || !nb.alive || nb.id === enemy.id) continue;
          nb.hp -= deathDmg;
          this.recordDamage(pzState, deathDmg);
          if (nb.hp <= 0) {
            nb.hp = 0;
            nb.alive = false;
            this.stats.totalKills += 1;
          }
        }
      }
    }

    // Frozen shatter explosion (SHATTERPOINT / ABSOLUTE-ZERO / Brittle Fracture Kernel)
    if (
      enemy.statuses.frozen !== undefined &&
      (this.coreDef.modifiers.shatterExplosionMult !== undefined ||
        this.hasChip('chip_cryo_cpu_shatter'))
    ) {
      const mult =
        (this.coreDef.modifiers.shatterExplosionMult ?? 1.0) *
        (1 + this.tagSynergies.cryoShatterDmgPct);
      const shatterDmg = this.getEffectiveAtk() * 1.4 * mult;
      this.spawnRingParticle(enemy.x, enemy.y, '#7DF9FF', 115);
      const near = this.spatialHash.queryCircle(enemy.x, enemy.y, 115, this.secondaryQueryBuf);
      for (let k = 0; k < near.length; k++) {
        const nb = near[k];
        if (!nb || !nb.alive || nb.id === enemy.id) continue;
        nb.hp -= shatterDmg;
        applyStatus(nb, 'chill', { stacks: 1, durationSec: this.scaleStatusDur(3.5, true) });
        this.recordDamage(this.primarySkill, shatterDmg);
        if (nb.hp <= 0) {
          nb.hp = 0;
          nb.alive = false;
          this.stats.totalKills += 1;
        }
      }
    }

    // Endless Mutator: Volatile Packets
    if (this.activeMutatorDef?.effectKey === 'volatile_packets') {
      const splash = enemy.maxHp * 0.12;
      const near = this.spatialHash.queryCircle(enemy.x, enemy.y, 110, this.secondaryQueryBuf);
      for (let k = 0; k < near.length; k++) {
        const nb = near[k];
        if (!nb || !nb.alive || nb.id === enemy.id) continue;
        nb.hp -= splash;
        if (nb.hp <= 0) {
          nb.hp = 0;
          nb.alive = false;
          this.stats.totalKills += 1;
        }
      }
    }

    // Death particles
    if (this.particles.length < MAX_PARTICLES) {
      this.spawnRingParticle(enemy.x, enemy.y, ELEMENT_COLORS[killElement], enemy.radius * 2.2);
    }
  }

  // ── Chain Lightning & Projectile Helpers ───────────────────────────────────

  private triggerArcOrbChain(
    eqSkill: EquippedSkillState,
    firstEnemy: EnemyEntity,
    damage: number,
  ): void {
    const baseChains =
      3 +
      (eqSkill.chains['ao_extra_arcs'] ?? 0) * 2 +
      (this.hasChip('chip_gpu_arc_resonator') ? 1 : 0) +
      (this.activeComboSet.has('combo_absolute_conductor') &&
      (firstEnemy.statuses.chill !== undefined || firstEnemy.statuses.frozen !== undefined)
        ? 3
        : 0);
    const range =
      210 *
      (1 + this.tagSynergies.voltaicChainRangePct + (this.hasChip('chip_gpu_arc_resonator') ? 0.15 : 0));

    this.triggerChainLightning(eqSkill, firstEnemy, damage, baseChains, range);
  }

  private triggerChainLightning(
    eqSkill: EquippedSkillState,
    origin: EnemyEntity,
    damage: number,
    chains: number,
    range: number,
  ): void {
    const visited = new Set<number>([origin.id]);
    let curr = origin;
    const paralyzeBonus = curr.statuses.paralyze !== undefined ? 1 : 0;
    const totalJumps = chains + paralyzeBonus;

    for (let j = 0; j < totalJumps; j++) {
      const next = this.spatialHash.queryNearest(curr.x, curr.y, range, visited);
      if (!next) break;
      visited.add(next.id);
      this.pushBeam(curr.x, curr.y, next.x, next.y, ELEMENT_COLORS.voltaic, 5, 0.14);
      this.resolveDirectHit(eqSkill, next, damage, 0, 'voltaic', ['voltaic', 'chain'], 0, false, false);

      if (this.prng.next() < 0.3) {
        const res = applyStatus(next, 'paralyze');
        if (res.applied && this.activeComboSet.has('combo_debuff_executioner')) {
          applyStatus(next, 'vulnerable', { stacks: 1, durationSec: 4.0 });
        }
      }
      this.recordVoltaicJump(eqSkill, damage);
      curr = next;
    }
  }

  private recordVoltaicJump(eqSkill: EquippedSkillState, baseDmg: number): void {
    if (!this.activeComboSet.has('combo_overload_cascade')) return;
    this.voltaicJumpCounter += 1;
    if (this.voltaicJumpCounter >= 15) {
      this.voltaicJumpCounter = 0;
      this.stats.combosTriggered += 1;
      const highest = this.findHighestHpEnemy();
      if (highest) {
        this.pushBeam(highest.x, ARENA_HEIGHT, highest.x, highest.y, '#00F0FF', 22, 0.35);
        this.detonateAreaExplosion(
          eqSkill,
          highest.x,
          highest.y,
          165,
          baseDmg * 4.0,
          0,
          'voltaic',
          ['voltaic', 'area'],
          'paralyze',
          1.0,
        );
      }
    }
  }

  private spawnSplitProjectile(parent: ProjectileEntity, angleDelta: number, dmgMult: number): void {
    const spd = Math.hypot(parent.vx, parent.vy) || 650;
    const ang = Math.atan2(parent.vy, parent.vx) + angleDelta;
    this.projectiles.push({
      id: this.nextEntityId++,
      skillId: parent.skillId,
      element: parent.element,
      x: parent.x,
      y: parent.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: Math.max(5, parent.radius * 0.85),
      damage: parent.damage * dmgMult,
      pierceLeft: Math.max(1, parent.pierceLeft),
      hitIds: new Set<number>(parent.hitIds),
      ttlSec: Math.max(0.6, parent.ttlSec),
      homingTargetId: parent.homingTargetId,
      isSubProjectile: true,
      splitDepth: parent.splitDepth,
      bounceLeft: parent.bounceLeft,
      isCrit: false,
      alive: true,
    });
  }

  // ── Wave Completion & Inter-Wave Transition ────────────────────────────────

  private checkWaveCompletion(dt: number): void {
    const aliveEnemies = this.enemies.filter((e) => e.alive);

    if (this.isBossWave) {
      this.waveTimerSec = Math.max(0, this.waveTimerSec - dt);
      const bossAlive = aliveEnemies.some((e) => e.isBoss);
      if (this.bossSpawned && !bossAlive) {
        // Boss defeated — clear remaining escorts & grant early-clear bonus if within timer
        const earlyClear = this.waveTimerSec > 0;
        this.enemies.length = 0;
        this.carryOverEnemies = 0;
        this.completeCurrentWave(earlyClear);
      }
      return;
    }

    // Standard wave: if all fixed enemies have spawned and all enemies are dead -> IMMEDIATE early clear!
    if (this.waveSpawnedEnemies >= this.waveTotalEnemies && aliveEnemies.length === 0) {
      this.carryOverEnemies = 0;
      this.completeCurrentWave(true);
      return;
    }

    this.waveTimerSec -= dt;
    if (this.waveTimerSec <= 0) {
      // Timeout: DO NOT clear surviving enemies! Freeze them in place to carry over into next wave.
      this.waveTimerSec = 0;
      this.enemies = aliveEnemies;
      this.carryOverEnemies = this.enemies.length;
      this.completeCurrentWave(false);
    }
  }

  private completeCurrentWave(earlyClear: boolean): void {
    this.pushAudio({ kind: 'wave_clear', intensity: 1.0 });

    if (this.config.mode !== 'endless' && this.wave >= this.totalWaves) {
      this.phase = 'victory';
      return;
    }

    // v2.0 Strict Non-Inflationary Economy: Zero compound interest!
    this.lastInterestEarned = 0;

    // Early-clear +20% fixed wave budget bonus (0 on timeout or BROKER-77)
    if (earlyClear && !this.coreDef.modifiers.noEarlyClearBonus) {
      const basePct = 0.2 + this.stageMutatorFlags.interestCapBonusPct;
      const chipBonus = Math.min(12, 4 * this.getChipCount('chip_bus_compound_ledger'));
      this.lastEarlyClearBonus = Math.max(4, Math.round(this.waveShardBudget * basePct) + chipBonus);
      this.shards += this.lastEarlyClearBonus;
      this.stats.shardsEarned += this.lastEarlyClearBonus;
    } else {
      this.lastEarlyClearBonus = 0;
    }

    if (this.shards > this.stats.maxShardsHeld) {
      this.stats.maxShardsHeld = this.shards;
    }

    // Grant per-wave free rerolls (e.g. BROKER-77) capped safely
    if (this.coreDef.modifiers.freeRerollsPerWave) {
      this.freeRerollsLeft = Math.min(
        5,
        this.freeRerollsLeft + this.coreDef.modifiers.freeRerollsPerWave,
      );
    }

    // PSU Bastion Surge Tank chip: heal 8% HP, overflow grants +10% ATK next wave
    this.nextWaveOverflowAtkPct = 0;
    if (this.hasChip('chip_psu_bastion_tank')) {
      const heal = this.firewallMaxHp * Math.min(0.24, 0.08 * this.getChipCount('chip_psu_bastion_tank'));
      if (this.firewallHp + heal > this.firewallMaxHp) {
        this.nextWaveOverflowAtkPct = 0.1;
      }
      this.firewallHp = Math.min(this.firewallMaxHp, this.firewallHp + heal);
    }

    // Reset shop reroll escalation for new wave
    this.shopRerollCount = 0;
    this.shopRerollCost = this.computeCurrentRerollCost();
    this.shopItems = this.generateAndCacheShopOfferings();

    this.phase = 'shop';
  }

  // ── Stat & Targeting Helpers ───────────────────────────────────────────────

  private getEffectiveAtk(): number {
    const glassBonus = this.activeMutatorDef?.effectKey === 'glass_firewall' ? 0.3 : 0;
    const base = this.coreDef.modifiers.baseAtk;
    return base * (1 + this.firmware.atkPct + this.bonusAtkPct + this.nextWaveOverflowAtkPct + glassBonus);
  }

  private getEffectiveCritRate(): number {
    const chipBonus = this.hasChip('chip_cpu_crit_overflow') ? 0.1 : 0;
    return this.coreDef.modifiers.baseCritRate + this.bonusCritRate + chipBonus;
  }

  private getEffectiveCritMult(): number {
    const phaseBonus = this.activeMutatorDef?.effectKey === 'phase_storm' ? 0.3 : 0;
    return (
      this.coreDef.modifiers.baseCritMult +
      this.bonusCritMult +
      this.tagSynergies.photonicCritMultBonus +
      phaseBonus
    );
  }

  private getEffectiveArmorPen(element: ElementType): number {
    let pen = this.bonusArmorPen;
    if (element === 'photonic') {
      pen += this.tagSynergies.photonicResPen;
      if (this.hasChip('chip_gpu_photonic_array')) pen += 0.1;
    }
    return pen;
  }

  private getGlobalTagDmgPct(element: ElementType, tags: readonly SkillTag[]): number {
    let pct = 0;

    // AEGIS-01: +10% per distinct element equipped
    if (this.coreDef.modifiers.damageMultPerDistinctElement) {
      pct += this.countDistinctEquippedElements() * this.coreDef.modifiers.damageMultPerDistinctElement;
    }

    // BROKER-77: +4% per 15 unspent shards
    if (this.coreDef.modifiers.dmgPctPer15Shards) {
      pct += Math.floor(this.shards / 15) * this.coreDef.modifiers.dmgPctPer15Shards;
    }

    // Chips
    if ((element === 'kinetic' || tags.includes('projectile')) && this.hasChip('chip_cpu_ballistics')) {
      pct += 0.12;
    }
    if ((element === 'photonic' || tags.includes('beam')) && this.hasChip('chip_gpu_photonic_array')) {
      pct += 0.15;
    }
    if (element === 'cryo' && this.hasChip('chip_cryo_gpu_supercool')) {
      pct += 0.22;
    }

    return pct;
  }

  private getPrimaryBonusMult(): number {
    if (!this.coreDef.modifiers.bonusDmgPerEmptyAuxSlot) return 1.0;
    const empty = Math.max(0, this.coreDef.maxAuxSlots - this.auxSkills.length);
    return 1 + empty * this.coreDef.modifiers.bonusDmgPerEmptyAuxSlot;
  }

  private countDistinctEquippedElements(): number {
    const set = new Set<ElementType>();
    const pDef = this.registry.getSkill(this.primarySkill.skillId);
    if (pDef) set.add(pDef.element);
    for (let i = 0; i < this.auxSkills.length; i++) {
      const aux = this.auxSkills[i];
      if (!aux) continue;
      const d = this.registry.getSkill(aux.skillId);
      if (d) set.add(d.element);
    }
    return set.size;
  }

  private scaleStatusDur(baseSec: number, isCryoSlow: boolean = false): number {
    let mult = 1.0;
    if (this.hasChip('chip_ram_telemetry_buf')) mult += 0.2;
    if (this.activeMutatorDef?.effectKey === 'reinforced_lattice') mult += 0.25;
    if (isCryoSlow && this.stageMutatorFlags.cryoSlowDurBonus > 0) {
      mult += this.stageMutatorFlags.cryoSlowDurBonus;
    }
    return baseSec * mult;
  }

  private getMaxLocksAllowed(): number {
    return 1 + this.firmware.freeLocksBonus;
  }

  private getInterestCap(): number {
    return 0;
  }

  private requestHitStop(durSec = 0.04): void {
    if (this.hitStopCooldownSec > 0) return;
    this.hitStopSec = durSec;
    this.hitStopCooldownSec = 0.5;
  }

  private triggerComboJuice(element: ElementType): void {
    this.stats.combosTriggered += 1;
    this.requestHitStop(0.04);
    this.pushAudio({ kind: 'combo', element, intensity: 0.85 });
  }

  private getSkillChainStats(
    state: EquippedSkillState,
    def: SkillDef | undefined,
  ): {
    dmgPct: number;
    statusChance: number;
    extraStacks: number;
    dotPct: number;
    critRate: number;
    critMult: number;
    resPen: number;
    priorityBonusPct: number;
  } {
    let dmgPct = 0;
    let statusChance = 0;
    let extraStacks = 0;
    let dotPct = 0;
    let critRate = 0;
    let critMult = 0;
    let resPen = 0;
    let priorityBonusPct = 0;

    if (!def) {
      return { dmgPct, statusChance, extraStacks, dotPct, critRate, critMult, resPen, priorityBonusPct };
    }

    for (const chain of def.chains) {
      const stacks = state.chains[chain.id] ?? 0;
      if (stacks <= 0) continue;
      if (chain.params.dmgPct) dmgPct += chain.params.dmgPct * stacks;
      if (chain.params.statusChance) statusChance += chain.params.statusChance * stacks;
      if (chain.params.extraStacks) extraStacks += chain.params.extraStacks * stacks;
      if (chain.params.dotPct) dotPct += chain.params.dotPct * stacks;
      if (chain.params.critRate) critRate += chain.params.critRate * stacks;
      if (chain.params.critMult) critMult += chain.params.critMult * stacks;
      if (chain.params.resPen) resPen += chain.params.resPen * stacks;
      if (chain.effectKey === 'priority_target_bonus' && chain.params.bonusPct) {
        priorityBonusPct += chain.params.bonusPct * stacks;
      }
    }

    return { dmgPct, statusChance, extraStacks, dotPct, critRate, critMult, resPen, priorityBonusPct };
  }

  private updateMirageDrones(dt: number): void {
    if (this.mirageDrones.length === 0) return;
    const mdState = this.findEquippedSkill('matrix_drone') ?? this.primarySkill;
    const rapidStacks = mdState.chains['md_rapid_fire'] ?? 0;
    const pierceStacks = mdState.chains['md_pierce_bolts'] ?? 0;
    const glitchStacks = mdState.chains['md_glitch_rounds'] ?? 0;
    const fireInterval = 0.45 / (1 + rapidStacks * 0.25);

    for (let i = this.mirageDrones.length - 1; i >= 0; i--) {
      const drone = this.mirageDrones[i];
      if (!drone) continue;
      drone.remainingSec -= dt;
      if (drone.remainingSec <= 0) {
        this.mirageDrones.splice(i, 1);
        continue;
      }
      drone.fireTimer -= dt;
      if (drone.fireTimer > 0) continue;
      drone.fireTimer = fireInterval;

      const target = this.spatialHash.queryNearest(drone.x, drone.y, 380);
      if (!target) continue;

      this.pushBeam(drone.x, drone.y, target.x, target.y, '#39FF88', 5, 0.14);
      const dmgMult = 1 + pierceStacks * 0.2;
      this.resolveDirectHit(
        mdState,
        target,
        drone.damage * dmgMult,
        0,
        'graviton',
        ['graviton', 'summon', 'rapid'],
        0,
        false,
        false,
      );
      if (this.prng.next() < 0.18 + glitchStacks * 0.25) {
        applyStatus(target, 'glitch_mark', { stacks: 1, durationSec: 6.0 });
      }
    }
  }

  private computeCurrentRerollCost(): number {
    const firstDiscount =
      this.shopRerollCount === 0 && this.hasChip('chip_bus_discount_relay') ? 0.5 : 0;
    let cost = computeRerollCost(this.wave, this.shopRerollCount, firstDiscount);
    if (this.activeMutatorDef?.effectKey === 'quantum_inflation') {
      cost = Math.ceil(cost * 1.25);
    }
    return cost;
  }

  private addOverdriveCharge(amount: number): void {
    if (this.overdriveActiveSec > 0) return;
    const mult =
      1 +
      this.firmware.overdriveGainPct +
      (this.hasChip('chip_psu_overdrive_dynamo') ? 0.25 : 0);
    this.overdriveCharge = Math.min(100, this.overdriveCharge + amount * mult);
  }

  private recordDamage(skillState: EquippedSkillState, amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    skillState.totalDamageDealt += amount;
    this.stats.totalDamage += amount;
  }

  private computeLeadAimPoint(
    originX: number,
    originY: number,
    target: EnemyEntity,
    projSpeed: number,
  ): { x: number; y: number } {
    const rx = target.x - originX;
    const ry = target.y - originY;
    const vx = target.vx;
    const vy = target.vy;
    const s = Math.max(120, projSpeed);

    // Solve (vx^2 + vy^2 - s^2)t^2 + 2(rx*vx + ry*vy)t + (rx^2 + ry^2) = 0
    const a = vx * vx + vy * vy - s * s;
    const b = 2 * (rx * vx + ry * vy);
    const c = rx * rx + ry * ry;

    let t = 0;
    if (Math.abs(a) < 1e-4) {
      t = Math.abs(b) > 1e-4 ? -c / b : 0;
    } else {
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sqrtD = Math.sqrt(disc);
        const t1 = (-b - sqrtD) / (2 * a);
        const t2 = (-b + sqrtD) / (2 * a);
        if (t1 > 0 && t2 > 0) t = Math.min(t1, t2);
        else if (t1 > 0) t = t1;
        else if (t2 > 0) t = t2;
      }
    }

    const clampedT = Math.max(0, Math.min(1.8, t));
    return {
      x: Math.max(20, Math.min(ARENA_WIDTH - 20, target.x + vx * clampedT)),
      y: Math.max(FIREWALL_Y + 10, Math.min(ARENA_HEIGHT - 10, target.y + vy * clampedT)),
    };
  }

  private hasChip(chipId: string): boolean {
    return this.equippedChipSet.has(chipId);
  }

  private getChipCount(chipId: string): number {
    return this.equippedChipCounts.get(chipId) ?? 0;
  }

  private findEquippedSkill(skillId: string): EquippedSkillState | undefined {
    if (this.primarySkill.skillId === skillId) return this.primarySkill;
    for (let i = 0; i < this.auxSkills.length; i++) {
      const aux = this.auxSkills[i];
      if (aux && aux.skillId === skillId) return aux;
    }
    return undefined;
  }

  private findEnemyById(id: number): EnemyEntity | undefined {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e && e.id === id) return e;
    }
    return undefined;
  }

  private findHighestHpEnemy(): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e || !e.alive) continue;
      if (!best || e.hp > best.hp) best = e;
    }
    return best;
  }

  private validatePriorityTarget(): void {
    if (this.priorityTargetId === null) return;
    const current = this.findEnemyById(this.priorityTargetId);
    if (current && current.alive) return;

    // Auto-transfer to nearest alive elite/boss (GDD 4.1)
    let bestElite: EnemyEntity | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e || !e.alive || (!e.isElite && !e.isBoss)) continue;
      if (!bestElite || e.y < bestElite.y) bestElite = e;
    }
    this.priorityTargetId = bestElite ? bestElite.id : null;
  }

  private pickBestTarget(maxY: number): EnemyEntity | null {
    if (this.priorityTargetId !== null) {
      const p = this.findEnemyById(this.priorityTargetId);
      if (p && p.alive && p.y <= maxY) return p;
    }
    let best: EnemyEntity | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e || !e.alive || e.y > maxY) continue;
      if (!best || e.y < best.y) best = e;
    }
    return best;
  }

  private loc(zh: string, en: string): string {
    return this.language === 'zh-TW' ? zh : en;
  }

  private generateAndCacheShopOfferings(): ShopItem[] {
    const ctx: WaveShopContext = {
      wave: this.wave,
      coreId: this.coreDef.id,
      primarySkill: { ...this.primarySkill, chains: { ...this.primarySkill.chains } },
      auxSkills: this.auxSkills.map((s) => ({ ...s, chains: { ...s.chains } })),
      activeCombos: [...this.activeCombos],
      hardpoints: this.hardpoints.map((h) => ({ id: h.id })),
      previousOfferings: this.shopItems.map((it) => ({ ...it })),
      equippedChipIds: [...this.config.equippedChipIds],
    };
    this.lastShopContext = ctx;
    this.lastShopPrng = this.prng.clone();
    return this.invokeGenerateShopOfferings(ctx, this.prng);
  }

  private invokeGenerateShopOfferings(ctx: WaveShopContext, prng: SeededPRNG): ShopItem[] {
    const fn = generateShopOfferings as (
      state: WaveShopContext & { lang?: LanguageCode },
      registry: ContentRegistry,
      prng: SeededPRNG,
      lang?: LanguageCode,
    ) => ShopItem[];
    return fn({ ...ctx, lang: this.language }, this.registry, prng, this.language);
  }

  private invokeComputeTagSynergies(
    tagCounts: Partial<Record<SkillTag, number>>,
  ): TagSynergyBonuses {
    const fn = computeTagSynergies as (
      counts: Partial<Record<SkillTag, number>>,
      lang?: LanguageCode,
    ) => TagSynergyBonuses;
    return fn(tagCounts, this.language);
  }

  private recomputeTags(): void {
    this.tagCounts = computeTagCounts(
      this.primarySkill,
      this.auxSkills,
      this.hardpoints,
      this.registry,
      this.config.equippedChipIds,
    );
    this.tagSynergies = this.invokeComputeTagSynergies(this.tagCounts);
  }

  private spawnField(params: Omit<FieldEntity, 'id' | 'tickTimer' | 'hitCounter' | 'alive'>): void {
    if (this.fields.length >= MAX_FIELDS) {
      this.fields.shift();
    }
    this.fields.push({
      id: this.nextEntityId++,
      ...params,
      tickTimer: 0.05,
      hitCounter: 0,
      alive: true,
    });
  }

  private pushBeam(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
    ttlSec: number,
  ): void {
    if (this.beams.length >= MAX_BEAMS) this.beams.shift();
    this.beams.push({ x1, y1, x2, y2, color, width, ttlSec, maxTtlSec: ttlSec });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, isCrit: boolean): void {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size: isCrit ? 18 : 13,
      ttlSec: 0.65,
      maxTtlSec: 0.65,
      isCrit,
    });
  }

  private spawnRingParticle(x: number, y: number, color: string, size: number): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      size,
      ttlSec: 0.32,
      maxTtlSec: 0.32,
      ring: true,
    });
  }

  private pushAudio(ev: AudioEvent): void {
    if (this.audioQueue.length >= MAX_AUDIO_QUEUE) {
      this.audioQueue.shift();
    }
    this.audioQueue.push(ev);
  }

  private updateVisuals(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (!b) continue;
      b.ttlSec -= dt;
      if (b.ttlSec <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      if (!t) continue;
      t.ttlSec -= dt;
      t.y += 28 * dt;
      if (t.ttlSec <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.ttlSec -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.ttlSec <= 0) this.particles.splice(i, 1);
    }
  }

  private compactEntities(): void {
    let write = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e && e.alive) this.enemies[write++] = e;
    }
    this.enemies.length = write;

    write = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p && p.alive) this.projectiles[write++] = p;
    }
    this.projectiles.length = write;

    write = 0;
    for (let i = 0; i < this.fields.length; i++) {
      const f = this.fields[i];
      if (f && f.alive) this.fields[write++] = f;
    }
    this.fields.length = write;
  }
}
