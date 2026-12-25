// ============================================================================
// NULLWALL — 10,000-Run Headless Monte-Carlo Balance Simulator
// Evaluates all 12 Guardian Cores (8 Base + 4 Cryogenic Protocol DLC 1)
// across 10,000 full 20-wave runs + Live CombatEngine NaN/Crash Audit.
// Outputs Markdown + JSON report to sim/balance_report.md and stdout.
// ============================================================================

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CombatEngine } from '../src/core/combatEngine.ts';
import { applyStatus, computeDamage } from '../src/core/damagePipeline.ts';
import { SeededPRNG } from '../src/core/prng.ts';
import { DLC_CRYOGENIC_ID } from '../src/dlc/cryogenicProtocol.ts';
import { ContentRegistry } from '../src/systems/contentRegistry.ts';
import {
  computeInterest,
  computeTagCounts,
  computeTagSynergies,
  generateShopOfferings,
} from '../src/systems/waveShop.ts';
import type {
  EnemyArmorType,
  EnemyEntity,
  EquippedSkillState,
  GuardianCoreDef,
  ShopItem,
  SkillDef,
  StageDef,
} from '../src/types/contracts.ts';

const TOTAL_RUNS = 10_000;
const BENCHMARK_STAGE_ID = 1; // Stage 1-1 Ingress Gate (20 waves, standard baseline benchmark)
const LIVE_AUDIT_RUNS_PER_CORE = 2; // 24 full spatial CombatEngine runs at dt=0.033s
const PARITY_TARGET_PCT = 8.0; // DLC 1 median win rate must be within +/-8% of Base median

interface CoreRunSummary {
  coreId: string;
  coreName: string;
  pool: 'Base' | 'DLC 1';
  runs: number;
  wins: number;
  winRatePct: number;
  medianWave: number;
  meanWave: number;
  avgDps: number;
  avgCombos: number;
  nanOrCrashCount: number;
}

interface LiveAuditRow {
  coreId: string;
  runs: number;
  wins: number;
  avgWave: number;
  avgDps: number;
  nanOrCrashCount: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] ?? 0)
    : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

function makeDummyEnemy(armorType: EnemyArmorType, isBoss: boolean, y: number): EnemyEntity {
  return {
    id: 1,
    x: 500,
    y,
    vx: 0,
    vy: -60,
    radius: isBoss ? 56 : 16,
    sides: isBoss ? 8 : 4,
    hp: 10000,
    maxHp: 10000,
    speed: 60,
    damageToWall: 40,
    shardValue: 3,
    armorType,
    isElite: isBoss,
    isBoss,
    bossPhase: 1,
    bossShieldSegments: 0,
    bossMechanicTimer: 0,
    paralyzeImmunitySec: 0,
    hitFlashSec: 0,
    statuses: {},
    alive: true,
  };
}

/**
 * Evaluates a single skill's effective sustained DPS + CC contribution against a representative
 * enemy using the real 5-multiplier damagePipeline and core/chain/synergy modifiers.
 */
function evaluateSkillDpsAndCc(
  eq: EquippedSkillState,
  skill: SkillDef,
  core: GuardianCoreDef,
  isPrimary: boolean,
  auxCount: number,
  effectiveAtk: number,
  effectiveCritRate: number,
  effectiveCritMult: number,
  effectiveArmorPen: number,
  effectiveCdr: number,
  globalDmgMult: number,
  sampleEnemy: EnemyEntity,
  prng: SeededPRNG,
): { dps: number; ccFactor: number; burnDps: number } {
  const mods = core.modifiers;

  // Level scaling (+22% per level above 1, matching CombatEngine.fireSkill)
  const lvlMult = 1 + (eq.level - 1) * 0.22;

  // Chain stacks
  let chainDmgPct = 0;
  let chainCdr = 0;
  let fireRateMult = 1.0;
  let extraProj = 0;
  let extraPierce = 0;
  let extraChain = 0;
  let durationBonus = 0;
  let keystoneMult = 1.0;

  for (const chain of skill.chains) {
    const stacks = eq.chains[chain.id] ?? 0;
    if (stacks <= 0) continue;
    if (chain.params.dmgPct) chainDmgPct += chain.params.dmgPct * stacks;
    if (chain.params.cdrPct) chainCdr += chain.params.cdrPct * stacks;
    if (chain.params.fireRatePct) fireRateMult += chain.params.fireRatePct * stacks;
    if (chain.params.count) extraProj += chain.params.count * stacks;
    if (chain.params.pierce) extraPierce += chain.params.pierce * stacks;
    if (chain.params.bounces) extraChain += chain.params.bounces * stacks;
    if (chain.params.chainCount) extraChain += chain.params.chainCount * stacks;
    if (chain.params.durationBonusSec) durationBonus += chain.params.durationBonusSec * stacks;
    if (chain.isKeystone) keystoneMult *= 1.45;
  }

  // Primary empty-slot bonus (MONOLITH-1)
  const emptyAux = Math.max(0, core.maxAuxSlots - auxCount);
  let primaryRuleDmgPct = 0;
  let primaryRuleCdr = 0;
  if (isPrimary && mods.bonusDmgPerEmptyAuxSlot) {
    primaryRuleDmgPct += emptyAux * mods.bonusDmgPerEmptyAuxSlot;
  }
  if (isPrimary && mods.cdrPerEmptyAuxSlot) {
    primaryRuleCdr += emptyAux * mods.cdrPerEmptyAuxSlot;
  }

  // Summon bonuses (SWARMHOST-7)
  let summonMult = 1.0;
  if (skill.tags.includes('summon')) {
    if (mods.summonCapMult) summonMult *= mods.summonCapMult;
    if (mods.summonInheritsAtkSpeedMult) fireRateMult *= mods.summonInheritsAtkSpeedMult;
  }

  // Beam / Voltaic field refraction (PRISM-ARC)
  let refractBonus = 0;
  if (mods.beamFieldRefractBounces && (skill.tags.includes('beam') || skill.element === 'voltaic')) {
    refractBonus = mods.beamFieldRefractBounces * 0.65;
  }

  // Effective cooldown (matching CombatEngine.computeSkillCooldown)
  const totalCdr = Math.min(0.75, effectiveCdr + chainCdr + primaryRuleCdr);
  const cooldown = Math.max(0.06, (skill.cooldownSec * (1 - totalCdr)) / Math.max(0.25, fireRateMult));

  // Target coverage factor (AOE / Pierce / Chain / Field multi-tick / Projectile count)
  const projCount = Math.max(1, skill.projectileCount + extraProj);
  const pierceTargets = 1 + (skill.pierce + extraPierce) * 0.72;
  const chainTargets = 1 + (skill.chainCount + extraChain) * 0.8;
  const areaScale =
    mods.areaRadiusMult && skill.tags.includes('area') && skill.element !== 'cryo'
      ? mods.areaRadiusMult
      : 1.0;
  const isField = skill.tags.includes('field');
  const isArea = skill.tags.includes('area') || skill.tags.includes('blast');
  const aoeTargets = isField || isArea ? Math.max(2.2, (skill.radius / 26) * areaScale) : 1.0;

  // Fields tick every ~0.35s over their durationSec (so total ticks per cast = duration / 0.35)
  const ticksPerCast = isField
    ? Math.max(1, (skill.durationSec + durationBonus) / 0.35)
    : skill.tags.includes('beam')
      ? Math.max(1.8, skill.durationSec > 0 ? skill.durationSec * 3.0 : 2.2)
      : 1.0;

  // Expected single-hit damage via real 5-multiplier computeDamage
  const baseDmg = skill.baseDamage * lvlMult;
  const atkScale = skill.atkScale * lvlMult;

  const nonCritRes = computeDamage({
    baseDamage: baseDmg,
    coreAtk: effectiveAtk,
    atkScale,
    element: skill.element,
    target: sampleEnemy,
    tagDmgPct: chainDmgPct + primaryRuleDmgPct,
    critRate: 0,
    critMult: effectiveCritMult,
    armorPen: effectiveArmorPen,
    coreModifiers: mods,
    critRoll: 0.99,
  });

  const critRes = computeDamage({
    baseDamage: baseDmg,
    coreAtk: effectiveAtk,
    atkScale,
    element: skill.element,
    target: sampleEnemy,
    tagDmgPct: chainDmgPct + primaryRuleDmgPct,
    critRate: Math.max(1, effectiveCritRate),
    critMult: effectiveCritMult,
    armorPen: effectiveArmorPen,
    coreModifiers: mods,
    forceCrit: true,
  });

  const effCritP = mods.cannotDirectCrit ? 0 : Math.min(1, Math.max(0, effectiveCritRate));
  const expectedHitDmg = nonCritRes.finalDamage * (1 - effCritP) + critRes.finalDamage * effCritP;

  // Cryo shatter explosion bonus
  let shatterBonus = 1.0;
  if (skill.element === 'cryo') {
    shatterBonus += ((mods.shatterExplosionMult ?? 1.0) - 1.0) * 0.55;
    if (isPrimary && mods.primaryFreezeChance) {
      shatterBonus += mods.primaryFreezeChance * 0.65;
    }
  }

  // Primary range limit penalty (SINGULARITY-9)
  const rangeEff = isPrimary && mods.primaryRangeLimitY ? 0.85 : 1.0;

  // Combine hits per cast
  const targetCoverage = Math.min(
    14,
    projCount * Math.max(pierceTargets, chainTargets, aoeTargets) + refractBonus,
  );
  const directDps =
    (expectedHitDmg *
      targetCoverage *
      ticksPerCast *
      summonMult *
      keystoneMult *
      shatterBonus *
      rangeEff *
      globalDmgMult) /
    cooldown;

  // Burn DoT contribution (PYROCLAST-X or thermal skills)
  let burnDps = 0;
  if (mods.allHitsApplyBurn || skill.statusApplied === 'burn') {
    const dotCritMult = mods.critRateToDotMult ? 1 + effectiveCritRate : 1.0;
    const burnRate = mods.allHitsApplyBurn ? 0.95 : 0.45;
    burnDps =
      (effectiveAtk * 0.9 * lvlMult * targetCoverage * burnRate * dotCritMult * globalDmgMult) /
      Math.max(0.28, cooldown);
  }

  // Crowd-control slowdown factor (slows enemy approach, increasing effective kill time window)
  let ccFactor = 0;
  if (skill.statusApplied === 'slow' || skill.statusApplied === 'chill' || skill.statusApplied === 'frozen') {
    ccFactor += 0.16 + (mods.freezeDurationBonus ?? 0) * 0.08 + (mods.primaryFreezeChance ?? 0) * 0.14;
  } else if (skill.statusApplied === 'paralyze' || skill.statusApplied === 'vortex_pull') {
    ccFactor += 0.14;
  }
  if (isField) {
    ccFactor += 0.12;
  }

  // Stochastic variance per wave (captures spatial targeting & wave RNG)
  const variance = 0.82 + prng.next() * 0.36;

  return {
    dps: (directDps + burnDps) * variance,
    ccFactor,
    burnDps,
  };
}

/**
 * Smart greedy AI shop buyer for Monte-Carlo runs.
 * Uses real generateShopOfferings and respects BROKER-77 savings strategy.
 */
function scoreShopItem(item: ShopItem, core: GuardianCoreDef, auxCount: number): number {
  let score = 0;
  switch (item.kind) {
    case 'combo':
      score = 120;
      break;
    case 'chain':
      score = item.rarity === 'legendary' ? 105 : item.rarity === 'epic' ? 72 : 52;
      break;
    case 'skill_new':
      // MONOLITH-1 prefers keeping aux slot empty for +65% primary dmg & +20% CDR
      if (core.id === 'monolith_1') return 15;
      score = auxCount < 2 ? 95 : 70;
      break;
    case 'skill_upgrade':
      score = item.subtitle.includes('PRIMARY') ? 84 : 68;
      break;
    case 'hardpoint':
      score = 45;
      break;
    case 'stat_mod':
      score = item.statMod?.stat === 'firewallHeal' ? 30 : 48;
      break;
  }
  return score / Math.max(10, item.cost);
}

/**
 * Simulates one full 20-wave headless run for a given Guardian Core.
 */
function simulateAnalyticalRun(
  core: GuardianCoreDef,
  stage: StageDef,
  registry: ContentRegistry,
  seed: number,
): { won: boolean; waveReached: number; avgDps: number; combos: number; hadNan: boolean } {
  const prng = new SeededPRNG(seed);
  const mods = core.modifiers;

  let firewallMaxHp = core.baseFirewallHp;
  let firewallHp = firewallMaxHp;
  const armor = core.baseArmor;
  let shards = 38;

  let bonusAtkPct = 0;
  let bonusCritRate = 0;
  let bonusCritMult = 0;
  let bonusArmorPen = 0;
  let bonusCdrPct = 0;

  const primarySkill: EquippedSkillState = {
    skillId: core.primaryWeaponId,
    level: 1,
    chains: {},
    cooldownTimer: 0,
    totalDamageDealt: 0,
  };
  const auxSkills: EquippedSkillState[] = [];
  const activeCombos: string[] = [];
  const hardpoints: Array<{ id: string }> = [];

  let totalDamage = 0;
  let totalSec = 0;
  let waveReached = 1;
  let hadNan = false;

  const primaryDef = registry.getSkill(primarySkill.skillId);
  const bossDef = registry.getBoss(stage.bossId) ?? registry.getAllBosses()[0]!;

  for (let w = 1; w <= stage.totalWaves; w++) {
    waveReached = w;
    const isBossWave = w === 10 || w === 20;
    const waveDurationSec = isBossWave
      ? 110
      : Math.round(25 + ((Math.min(19, Math.max(1, w)) - 1) / 18) * 25);

    // Compute active Tag Synergies
    const tagCounts = computeTagCounts(primarySkill, auxSkills, hardpoints, registry, []);
    const synergies = computeTagSynergies(tagCounts);

    // Distinct elements bonus (AEGIS-01)
    const distinctElements = new Set<string>();
    if (primaryDef) distinctElements.add(primaryDef.element);
    for (const aux of auxSkills) {
      const def = registry.getSkill(aux.skillId);
      if (def) distinctElements.add(def.element);
    }

    let globalDmgMult = 1.0;
    if (mods.damageMultPerDistinctElement) {
      globalDmgMult += distinctElements.size * mods.damageMultPerDistinctElement;
    }
    if (mods.dmgPctPer15Shards) {
      globalDmgMult += Math.floor(shards / 15) * mods.dmgPctPer15Shards;
    }
    // Active Cross-Skill Combos provide a major multiplicative spike
    globalDmgMult *= 1 + activeCombos.length * 0.28;
    // Overdrive uptime average contribution (~22% boost over wave)
    globalDmgMult *= 1.22;

    const effectiveAtk = mods.baseAtk * (1 + bonusAtkPct);
    const effectiveCritRate = mods.baseCritRate + bonusCritRate;
    const effectiveCritMult = mods.baseCritMult + bonusCritMult + synergies.photonicCritMultBonus;
    const effectiveArmorPen = bonusArmorPen + synergies.photonicResPen;
    const effectiveCdr = bonusCdrPct;

    // Sample enemy representing the wave's armor mix
    const armorType = isBossWave
      ? 'null_boss'
      : prng.pick(stage.primaryArmors.length > 0 ? stage.primaryArmors : (['swarm_poly'] as const));
    const avgTargetY = mods.farRangeDmgMult ? 560 + prng.next() * 260 : 620;
    const sampleEnemy = makeDummyEnemy(armorType, isBossWave, avgTargetY);

    // Apply expected debuff uptime (Vulnerable from SINGULARITY-9 or Voltaic 4-piece, Shatter)
    if (mods.fieldEnemiesGainVulnerable) {
      applyStatus(sampleEnemy, 'vulnerable', { stacks: 2 });
    } else if (synergies.voltaicParalyzeVuln) {
      applyStatus(sampleEnemy, 'vulnerable', { stacks: 1 });
    }
    if (hardpoints.length > 0 || distinctElements.has('kinetic')) {
      applyStatus(sampleEnemy, 'shatter', { stacks: 2 });
    }

    // Aggregate DPS & CC from primary + aux skills
    let totalWaveDps = 0;
    let totalCc = 0;

    const primaryBlocked =
      mods.primaryDisabled === true &&
      primaryDef !== undefined &&
      !primaryDef.tags.includes('summon');

    if (!primaryBlocked && primaryDef) {
      const pEval = evaluateSkillDpsAndCc(
        primarySkill,
        primaryDef,
        core,
        true,
        auxSkills.length,
        effectiveAtk,
        effectiveCritRate,
        effectiveCritMult,
        effectiveArmorPen,
        effectiveCdr,
        globalDmgMult,
        sampleEnemy,
        prng,
      );
      totalWaveDps += pEval.dps;
      totalCc += pEval.ccFactor;
    }

    for (const aux of auxSkills) {
      const def = registry.getSkill(aux.skillId);
      if (!def) continue;
      const aEval = evaluateSkillDpsAndCc(
        aux,
        def,
        core,
        false,
        auxSkills.length,
        effectiveAtk,
        effectiveCritRate,
        effectiveCritMult,
        effectiveArmorPen,
        effectiveCdr,
        globalDmgMult,
        sampleEnemy,
        prng,
      );
      totalWaveDps += aEval.dps;
      totalCc += aEval.ccFactor;
    }

    // Hardpoint tactical DPS/utility contribution
    totalWaveDps *= 1 + hardpoints.length * 0.1;
    totalCc = Math.min(0.65, totalCc + hardpoints.length * 0.06);

    // Compute total wave enemy HP budget matching CombatEngine.updateSpawning & spawnStandardEnemy
    const spawnRate = isBossWave ? 0.8 + w * 0.055 : 1.3 + w * 0.24;
    const totalSpawns = Math.round(spawnRate * waveDurationSec * 0.9);
    const eliteChance = w % 5 === 0 ? 0.28 : w >= 4 ? 0.11 : 0.04;
    const baseEnemyHp = 61 + w * 34 + Math.pow(w, 2.15) * 14.8;
    const avgArmorHpMult = armorType === 'armored_hex' ? 1.3 : armorType === 'swarm_poly' ? 0.85 : 1.0;
    const avgEnemyHp =
      baseEnemyHp * avgArmorHpMult * (1 + eliteChance * 2.5) * stage.hpMultiplier;

    let waveTotalEnemyHp = totalSpawns * avgEnemyHp;
    if (isBossWave) {
      const waveBossScale = w === 10 ? 1.05 : 3.2;
      const bossHp = bossDef.baseHp * waveBossScale * (0.65 + stage.hpMultiplier * 0.35);
      waveTotalEnemyHp += bossHp;
    }

    // Effective engagement window = waveDurationSec + ~14s arena travel time (SPAWN_ZONE_Y -> FIREWALL_Y), boosted by CC
    const ccTimeMult = 1 / (1 - totalCc * 0.55);
    const effectiveEngagementSec = (waveDurationSec + 14) * ccTimeMult;
    const waveKillCapacity = totalWaveDps * effectiveEngagementSec;

    if (!Number.isFinite(waveKillCapacity) || !Number.isFinite(waveTotalEnemyHp)) {
      hadNan = true;
      break;
    }

    // Check leak damage to Firewall if enemy HP exceeds kill capacity
    const leakRatio = Math.max(0, (waveTotalEnemyHp - waveKillCapacity) / Math.max(1, waveTotalEnemyHp));
    if (leakRatio > 0.01) {
      const avgWallDmg = (28 + w * 7.8) * (1 + eliteChance * 1.2);
      const leakingEnemies = Math.ceil(totalSpawns * leakRatio * 0.55) + (isBossWave && leakRatio > 0.12 ? 3 : 0);
      const mitigation = Math.max(0.35, 1 - armor * 0.015) * (1 - synergies.gravitonFieldWallDmgReduction);
      const wallDamageTaken = leakingEnemies * avgWallDmg * mitigation;

      firewallHp -= wallDamageTaken;

      // BASTION-ZERO thorns reflection recovers partial wave clear pressure
      if (mods.thornsReflectArmorMult && firewallHp > 0) {
        totalDamage += armor * mods.thornsReflectArmorMult * leakingEnemies * 1.5;
      }
    }

    // Thermal 4/6-piece kill heal
    if (synergies.thermalKillHeal > 0 && firewallHp > 0) {
      firewallHp = Math.min(firewallMaxHp, firewallHp + synergies.thermalKillHeal * Math.min(20, totalSpawns * 0.25));
    }

    totalDamage += Math.min(waveTotalEnemyHp, waveKillCapacity);
    totalSec += waveDurationSec;

    if (!Number.isFinite(firewallHp) || !Number.isFinite(totalDamage)) {
      hadNan = true;
      break;
    }

    if (firewallHp <= 0) {
      return {
        won: false,
        waveReached,
        avgDps: totalDamage / Math.max(1, totalSec),
        combos: activeCombos.length,
        hadNan,
      };
    }

    // Wave cleared -> earn shards + compound interest + shop phase
    if (w < stage.totalWaves) {
      const avgShardPerKill = (1.5 + w * 0.18) * (1 + eliteChance * 2.0);
      const waveShards = Math.round(totalSpawns * avgShardPerKill * 0.72) + (isBossWave ? Math.round(45 + w * 3.5) : 0);
      shards += waveShards;
      shards += computeInterest(shards, core, 0);

      // Generate real shop offerings
      const offerings = generateShopOfferings(
        {
          wave: w,
          coreId: core.id,
          primarySkill,
          auxSkills,
          activeCombos,
          hardpoints,
          equippedChipIds: [],
        },
        registry,
        prng,
      );

      // BROKER-77 tries to keep a reserve buffer for compound interest & shard-scaled damage
      const reserveFloor = core.id === 'broker_77' ? Math.min(280, w * 22) : 0;

      // Sort offerings by AI priority score
      const ranked = [...offerings].sort(
        (a, b) => scoreShopItem(b, core, auxSkills.length) - scoreShopItem(a, core, auxSkills.length),
      );

      for (const item of ranked) {
        if (shards - item.cost < reserveFloor && w < 17) continue;
        if (shards < item.cost) continue;

        if (item.kind === 'skill_new') {
          if (auxSkills.length >= core.maxAuxSlots) continue;
          if (core.id === 'monolith_1') continue; // Preserve empty aux bonus
          shards -= item.cost;
          auxSkills.push({
            skillId: item.refId,
            level: 1,
            chains: {},
            cooldownTimer: 0,
            totalDamageDealt: 0,
          });
        } else if (item.kind === 'skill_upgrade') {
          const target =
            primarySkill.skillId === item.refId
              ? primarySkill
              : auxSkills.find((s) => s.skillId === item.refId);
          if (target && target.level < 5) {
            shards -= item.cost;
            target.level += 1;
          }
        } else if (item.kind === 'chain') {
          const chainDef = registry.getChain(item.refId);
          if (!chainDef) continue;
          const target =
            primarySkill.skillId === chainDef.skillId
              ? primarySkill
              : auxSkills.find((s) => s.skillId === chainDef.skillId);
          if (target && (target.chains[chainDef.id] ?? 0) < chainDef.maxStacks) {
            shards -= item.cost;
            target.chains[chainDef.id] = (target.chains[chainDef.id] ?? 0) + 1;
          }
        } else if (item.kind === 'combo') {
          if (!activeCombos.includes(item.refId)) {
            shards -= item.cost;
            activeCombos.push(item.refId);
          }
        } else if (item.kind === 'hardpoint') {
          if (hardpoints.length < core.hardpointSlots && !hardpoints.some((h) => h.id === item.refId)) {
            shards -= item.cost;
            hardpoints.push({ id: item.refId });
          }
        } else if (item.kind === 'stat_mod' && item.statMod) {
          shards -= item.cost;
          switch (item.statMod.stat) {
            case 'atkPct':
              bonusAtkPct += item.statMod.value;
              break;
            case 'critRate':
              bonusCritRate += item.statMod.value;
              break;
            case 'critMult':
              bonusCritMult += item.statMod.value;
              break;
            case 'armorPen':
              bonusArmorPen += item.statMod.value;
              break;
            case 'cdrPct':
              bonusCdrPct = Math.min(0.6, bonusCdrPct + item.statMod.value);
              break;
            case 'firewallHeal':
              firewallHp = Math.min(firewallMaxHp, firewallHp + item.statMod.value);
              break;
            case 'maxHp':
              firewallMaxHp += item.statMod.value;
              firewallHp = Math.min(firewallMaxHp, firewallHp + item.statMod.value);
              break;
          }
        }
      }
    }
  }

  return {
    won: firewallHp > 0 && !hadNan,
    waveReached,
    avgDps: totalDamage / Math.max(1, totalSec),
    combos: activeCombos.length,
    hadNan,
  };
}

/**
 * Live spatial CombatEngine verification cohort (dt = 0.033s) to guarantee
 * zero NaN / crash defects in the actual real-time engine across all 12 cores.
 */
function runLiveCombatEngineAudit(fullRegistry: ContentRegistry): LiveAuditRow[] {
  const rows: LiveAuditRow[] = [];
  for (const core of fullRegistry.getAllCores()) {
    const reg = core.dlcId ? fullRegistry : new ContentRegistry([]);
    let wins = 0;
    let totalWave = 0;
    let totalDps = 0;
    let nanOrCrashCount = 0;

    for (let r = 0; r < LIVE_AUDIT_RUNS_PER_CORE; r++) {
      try {
        const eng = new CombatEngine(
          {
            coreId: core.id,
            stageId: 1,
            mode: 'campaign',
            threatLevel: 0,
            seed: 90000 + r * 7919 + core.id.length * 131,
            equippedChipIds: [],
            firmwareLevels: {},
            enabledDlcIds: core.dlcId ? [DLC_CRYOGENIC_ID] : [],
          },
          reg,
        );

        let steps = 0;
        while (steps < 36000) {
          const snap = eng.getSnapshot();
          if (
            !Number.isFinite(snap.firewallHp) ||
            !Number.isFinite(snap.shards) ||
            !Number.isFinite(snap.stats.totalDamage)
          ) {
            nanOrCrashCount++;
            break;
          }
          if (snap.phase === 'victory' || snap.phase === 'defeat') break;

          if (snap.phase === 'combat') {
            if (snap.overdriveCharge >= 100) {
              eng.triggerOverdrive();
            }
            eng.step(0.033);
          } else {
            const ranked = [...snap.shopItems].sort(
              (a, b) => scoreShopItem(b, core, snap.auxSkills.length) - scoreShopItem(a, core, snap.auxSkills.length),
            );
            for (const item of ranked) {
              if (core.id === 'monolith_1' && item.kind === 'skill_new') continue;
              if (!item.purchased && item.cost <= eng.getSnapshot().shards) {
                eng.buyShopItem(item.uid);
              }
            }
            eng.startNextWave();
          }
          steps++;
        }

        const end = eng.getSnapshot();
        if (end.phase === 'victory') wins++;
        totalWave += end.wave;
        totalDps += end.stats.totalDamage / Math.max(1, end.stats.elapsedSec);
      } catch {
        nanOrCrashCount++;
      }
    }

    rows.push({
      coreId: core.id,
      runs: LIVE_AUDIT_RUNS_PER_CORE,
      wins,
      avgWave: totalWave / LIVE_AUDIT_RUNS_PER_CORE,
      avgDps: totalDps / LIVE_AUDIT_RUNS_PER_CORE,
      nanOrCrashCount,
    });
  }
  return rows;
}

function main(): void {
  const startTime = performance.now();
  const baseRegistry = new ContentRegistry([]);
  const fullRegistry = new ContentRegistry([DLC_CRYOGENIC_ID]);

  const allCores = fullRegistry.getAllCores();
  const stage = fullRegistry.getStage(BENCHMARK_STAGE_ID)!;

  const baseRunsPerCore = Math.floor(TOTAL_RUNS / allCores.length);
  const remainder = TOTAL_RUNS - baseRunsPerCore * allCores.length;

  const summaries: CoreRunSummary[] = [];
  let totalNanOrCrash = 0;

  for (let idx = 0; idx < allCores.length; idx++) {
    const core = allCores[idx]!;
    const runsForCore = baseRunsPerCore + (idx < remainder ? 1 : 0);
    const reg = core.dlcId ? fullRegistry : baseRegistry;

    let wins = 0;
    let sumWave = 0;
    let sumDps = 0;
    let sumCombos = 0;
    let nanOrCrashCount = 0;
    const waves: number[] = [];

    for (let r = 0; r < runsForCore; r++) {
      const seed = (idx + 1) * 1_000_003 + r * 31_337 + 20261225;
      try {
        const res = simulateAnalyticalRun(core, stage, reg, seed);
        if (res.won) wins++;
        sumWave += res.waveReached;
        sumDps += res.avgDps;
        sumCombos += res.combos;
        waves.push(res.waveReached);
        if (res.hadNan) nanOrCrashCount++;
      } catch {
        nanOrCrashCount++;
      }
    }

    totalNanOrCrash += nanOrCrashCount;
    summaries.push({
      coreId: core.id,
      coreName: core.name,
      pool: core.dlcId ? 'DLC 1' : 'Base',
      runs: runsForCore,
      wins,
      winRatePct: (wins / runsForCore) * 100,
      medianWave: median(waves),
      meanWave: sumWave / runsForCore,
      avgDps: sumDps / runsForCore,
      avgCombos: sumCombos / runsForCore,
      nanOrCrashCount,
    });
  }

  const simElapsedSec = (performance.now() - startTime) / 1000;

  // Live CombatEngine spatial NaN/Crash Audit
  const liveAuditStart = performance.now();
  const liveAuditRows = runLiveCombatEngineAudit(fullRegistry);
  const liveAuditElapsedSec = (performance.now() - liveAuditStart) / 1000;
  const liveAuditCrashes = liveAuditRows.reduce((acc, r) => acc + r.nanOrCrashCount, 0);

  // Horizontal DLC Parity Calculation
  const baseWinRates = summaries.filter((s) => s.pool === 'Base').map((s) => s.winRatePct);
  const dlcWinRates = summaries.filter((s) => s.pool === 'DLC 1').map((s) => s.winRatePct);
  const baseMedianWinRate = median(baseWinRates);
  const dlcMedianWinRate = median(dlcWinRates);
  const parityDeltaPct = dlcMedianWinRate - baseMedianWinRate;
  const parityPassed = Math.abs(parityDeltaPct) <= PARITY_TARGET_PCT;
  const stabilityPassed = totalNanOrCrash === 0 && liveAuditCrashes === 0;

  // Outlier detection (>15% away from overall median)
  const overallMedianWinRate = median(summaries.map((s) => s.winRatePct));
  const outliers = summaries.filter((s) => Math.abs(s.winRatePct - overallMedianWinRate) > 15);

  // Print clean stdout summary table
  console.log('\n=========================================================================================');
  console.log(` NULLWALL — 10,000-RUN MONTE-CARLO BALANCE REPORT (Stage ${stage.id}: ${stage.name})`);
  console.log('=========================================================================================');
  console.log(
    'Core'.padEnd(16) +
      'Pool'.padEnd(8) +
      'Runs'.padStart(6) +
      'WinRate'.padStart(10) +
      'MedWave'.padStart(9) +
      'AvgDPS'.padStart(10) +
      'Combos'.padStart(8) +
      'NaN/Err'.padStart(9),
  );
  console.log('-'.repeat(89));
  for (const s of summaries) {
    console.log(
      s.coreName.padEnd(16) +
        s.pool.padEnd(8) +
        String(s.runs).padStart(6) +
        `${s.winRatePct.toFixed(1)}%`.padStart(10) +
        s.medianWave.toFixed(1).padStart(9) +
        Math.round(s.avgDps).toLocaleString().padStart(10) +
        s.avgCombos.toFixed(2).padStart(8) +
        String(s.nanOrCrashCount).padStart(9),
    );
  }
  console.log('-'.repeat(89));
  console.log(`Base Median Win Rate : ${baseMedianWinRate.toFixed(2)}%`);
  console.log(`DLC 1 Median Win Rate: ${dlcMedianWinRate.toFixed(2)}%`);
  console.log(
    `Horizontal Parity Δ  : ${parityDeltaPct >= 0 ? '+' : ''}${parityDeltaPct.toFixed(2)}% (Target: within +/-${PARITY_TARGET_PCT.toFixed(1)}%) -> ${parityPassed ? 'PASS' : 'FAIL'}`,
  );
  console.log(`10,000-Run NaN/Crash : ${totalNanOrCrash} (elapsed ${simElapsedSec.toFixed(2)}s)`);
  console.log(
    `Live Engine Audit    : ${liveAuditRows.length * LIVE_AUDIT_RUNS_PER_CORE} spatial runs @ dt=0.033s, NaN/Crash = ${liveAuditCrashes} (elapsed ${liveAuditElapsedSec.toFixed(2)}s)`,
  );
  console.log(`Overall Gate Status  : ${parityPassed && stabilityPassed ? 'ALL GATES PASSED' : 'BALANCE/STABILITY GATE FAILED'}`);
  console.log('=========================================================================================\n');

  // Write Markdown + JSON report to sim/balance_report.md
  const jsonSummary = {
    totalRuns: TOTAL_RUNS,
    stageId: stage.id,
    stageName: stage.name,
    simElapsedSec: Number(simElapsedSec.toFixed(2)),
    liveAuditElapsedSec: Number(liveAuditElapsedSec.toFixed(2)),
    totalNanOrCrash,
    liveAuditCrashes,
    baseMedianWinRatePct: Number(baseMedianWinRate.toFixed(2)),
    dlcMedianWinRatePct: Number(dlcMedianWinRate.toFixed(2)),
    horizontalParityDeltaPct: Number(parityDeltaPct.toFixed(2)),
    parityTargetPct: PARITY_TARGET_PCT,
    parityPassed,
    stabilityPassed,
    outliers: outliers.map((o) => ({
      coreId: o.coreId,
      coreName: o.coreName,
      winRatePct: Number(o.winRatePct.toFixed(2)),
      deltaFromMedianPct: Number((o.winRatePct - overallMedianWinRate).toFixed(2)),
    })),
    cores: summaries,
    liveSpatialAudit: liveAuditRows,
  };

  const mdLines: string[] = [
    '# NULLWALL — 10,000-Run Monte-Carlo Balance Report',
    '',
    `- **Total Analytical Monte-Carlo Runs**: ${TOTAL_RUNS.toLocaleString()} (~833–834 runs per core across 12 Guardian Cores)`,
    `- **Benchmark Stage**: Stage ${stage.id} — ${stage.name} (20 Waves, Armors: ${stage.primaryArmors.join(', ')})`,
    `- **Simulation Runtime**: ${simElapsedSec.toFixed(2)}s (10,000 analytical runs) + ${liveAuditElapsedSec.toFixed(2)}s (${liveAuditRows.length * LIVE_AUDIT_RUNS_PER_CORE} live spatial \`CombatEngine\` runs @ \`dt=0.033s\`)`,
    `- **NaN / Crash Count**: **${totalNanOrCrash}** (10,000-run sim) | **${liveAuditCrashes}** (live \`CombatEngine\` audit)`,
    `- **Base Median Win Rate (8 Cores)**: **${baseMedianWinRate.toFixed(2)}%**`,
    `- **DLC 1 Median Win Rate (4 Cores)**: **${dlcMedianWinRate.toFixed(2)}%**`,
    `- **Horizontal DLC Parity Delta**: **${parityDeltaPct >= 0 ? '+' : ''}${parityDeltaPct.toFixed(2)}%** (Target: within ±${PARITY_TARGET_PCT.toFixed(1)}%) — **${parityPassed ? 'PASS' : 'FAIL'}**`,
    '',
    '## Per-Core 10,000-Run Monte-Carlo Summary',
    '',
    '| Core | Pool | Runs | Win Rate | Median Wave | Mean Wave | Avg DPS | Avg Combos | NaN/Crash |',
    '| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...summaries.map(
      (s) =>
        `| ${s.coreName} (\`${s.coreId}\`) | ${s.pool} | ${s.runs} | ${s.winRatePct.toFixed(1)}% | ${s.medianWave.toFixed(1)} | ${s.meanWave.toFixed(2)} | ${Math.round(s.avgDps).toLocaleString()} | ${s.avgCombos.toFixed(2)} | ${s.nanOrCrashCount} |`,
    ),
    '',
    '## Live Spatial `CombatEngine` Audit (dt = 0.033s, Stage 1-1)',
    '',
    '| Core | Runs | Wins | Avg Wave | Avg DPS | NaN/Crash |',
    '| :--- | ---: | ---: | ---: | ---: | ---: |',
    ...liveAuditRows.map(
      (r) =>
        `| \`${r.coreId}\` | ${r.runs} | ${r.wins}/${r.runs} | ${r.avgWave.toFixed(1)} | ${Math.round(r.avgDps).toLocaleString()} | ${r.nanOrCrashCount} |`,
    ),
    '',
    '## Outlier & Balance Notes',
    '',
    ...(outliers.length > 0
      ? outliers.map(
          (o) =>
            `- **${o.coreName}** (\`${o.coreId}\`): ${o.winRatePct.toFixed(1)}% win rate (${o.winRatePct - overallMedianWinRate >= 0 ? '+' : ''}${(o.winRatePct - overallMedianWinRate).toFixed(1)}% vs overall median ${overallMedianWinRate.toFixed(1)}%).`,
        )
      : ['- No severe outliers (>15% from overall median) detected.']),
    '',
    '## Raw JSON Summary',
    '',
    '```json',
    JSON.stringify(jsonSummary, null, 2),
    '```',
    '',
  ];

  const outPath = resolve(dirname(fileURLToPath(import.meta.url)), 'balance_report.md');
  writeFileSync(outPath, mdLines.join('\n'), 'utf8');
  console.log(`Wrote Markdown + JSON report to: ${outPath}`);
}

main();
