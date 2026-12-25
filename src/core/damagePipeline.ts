// ============================================================================
// NULLWALL — Core Combat Damage & Status Pipeline
// 5-Multiplier Transparent Formula:
//   FinalDMG = (Base + ATK * Scale) * (1 + sumTagDmgPct) * Mcrit * Mdebuff * Maffinity
// Zero absolute immunity: affinity strictly >= 0.75 (base matrix in [0.75, 1.35]).
// Pure deterministic TypeScript, zero DOM dependencies.
// ============================================================================

import {
  ELEMENT_AFFINITY_MATRIX,
  type CoreRuleModifiers,
  type ElementType,
  type EnemyArmorType,
  type EnemyEntity,
  type SkillTag,
  type StatusEffectType,
} from '../types/contracts';
import type { SeededPRNG } from './prng';

// ── Balance & Status Constants (GDD 4.2 & 4.3) ───────────────────────────────
export const MIN_ELEMENT_AFFINITY = 0.75;
export const MAX_BASE_ELEMENT_AFFINITY = 1.35;

export const BURN_BASE_MAX_STACKS = 10;
export const BURN_DEFAULT_DURATION_SEC = 4.0;

export const SLOW_CAP = 0.65;
export const SLOW_DEFAULT_DURATION_SEC = 2.5;

export const PARALYZE_DURATION_SEC = 0.6;
export const PARALYZE_IMMUNITY_CD_SEC = 3.5;
export const BOSS_CC_DURATION_MULT = 0.5;

export const SHATTER_PER_STACK = 0.05;
export const SHATTER_MAX_STACKS = 6;
export const SHATTER_DEFAULT_DURATION_SEC = 5.0;

export const VULNERABLE_PER_STACK = 0.2;
export const VULNERABLE_MAX_STACKS = 3;
export const VULNERABLE_DEFAULT_DURATION_SEC = 4.0;

export const VORTEX_PULL_DEFAULT_DURATION_SEC = 0.5;
export const GLITCH_MARK_MAX_STACKS = 3;
export const GLITCH_MARK_DEFAULT_DURATION_SEC = 6.0;

// DLC 1: Cryogenic Protocol
export const CHILL_FREEZE_THRESHOLD = 5;
export const CHILL_SLOW_PER_STACK = 0.08;
export const CHILL_DEFAULT_DURATION_SEC = 4.0;
export const FROZEN_DEFAULT_DURATION_SEC = 1.5;

// ── Interfaces ───────────────────────────────────────────────────────────────

export interface DamageInput {
  baseDamage: number;
  coreAtk: number;
  atkScale: number;
  element: ElementType;
  target: EnemyEntity;
  /** Pre-summed additive tag damage bonuses (e.g. 0.45 for +45%) */
  tagDmgPct?: number;
  /** Optional skill tags + per-tag bonus map to sum automatically into tagDmgPct */
  skillTags?: readonly SkillTag[];
  tagBonusMap?: Partial<Record<SkillTag, number>>;
  critRate: number;
  critMult: number;
  /** Elemental / armor resistance penetration (e.g. 0.15 = 15% resistance shred) */
  armorPen?: number;
  /** Additive conditional debuff bonus (e.g. Pulse Beam +50% per status) */
  conditionalDebuffPct?: number;
  /** True when resolving DoT ticks or Burn detonations */
  isDot?: boolean;
  /** Force a critical hit (e.g. Bounce Capacitor Keystone vs Paralyzed) */
  forceCrit?: boolean;
  /** Core rule modifiers (PYROCLAST-X, BASTION-ZERO, etc.) */
  coreModifiers?: Partial<CoreRuleModifiers>;
  /** Deterministic PRNG for crit roll */
  rng?: SeededPRNG;
  /** Optional explicit uniform roll in [0, 1) for deterministic testing */
  critRoll?: number;
}

export interface DamageResult {
  finalDamage: number;
  baseComponent: number;
  tagMultiplier: number;
  critMultiplier: number;
  debuffMultiplier: number;
  affinityMultiplier: number;
  ruleMultiplier: number;
  isCrit: boolean;
  critOverflow: number;
}

export interface ApplyStatusOptions {
  stacks?: number;
  durationSec?: number;
  /** Burn DPS per stack, Slow fraction [0..0.65], or Vortex pull strength */
  sourceDps?: number;
  /** Explicit slow fraction for 'slow' status (overrides sourceDps if provided) */
  slowAmount?: number;
  /** Extra max Burn stacks from Thermal tag milestones (+3 / +6 / +12) */
  burnMaxStacksBonus?: number;
  /** Bonus freeze duration in seconds from Cryo core/chips */
  freezeDurationBonus?: number;
}

export interface ApplyStatusResult {
  applied: boolean;
  blockedByImmunity: boolean;
  triggeredFreeze: boolean;
  stacks: number;
}

export interface TickStatusesOptions {
  tagDmgPct?: number;
  skillTags?: readonly SkillTag[];
  tagBonusMap?: Partial<Record<SkillTag, number>>;
  critRate?: number;
  critMult?: number;
  armorPen?: number;
  conditionalDebuffPct?: number;
  coreModifiers?: Partial<CoreRuleModifiers>;
}

export interface StatusTickResult {
  burnDamage: number;
  killedByDot: boolean;
  isStunned: boolean;
  isFrozen: boolean;
  speedMultiplier: number;
  paralyzeExpired: boolean;
}

export interface DetonateBurnOptions {
  /** Multiplier on total remaining burn damage (e.g. 3.0 for PYROCLAST-X Overdrive) */
  detonationMult?: number;
  tagDmgPct?: number;
  skillTags?: readonly SkillTag[];
  tagBonusMap?: Partial<Record<SkillTag, number>>;
  critRate?: number;
  critMult?: number;
  armorPen?: number;
  conditionalDebuffPct?: number;
  coreModifiers?: Partial<CoreRuleModifiers>;
  /** Whether to reset/clear burn stacks after detonation (default true) */
  resetStacks?: boolean;
  /** Whether to subtract resulting damage from enemy.hp (default true) */
  applyDamage?: boolean;
}

export interface BurnDetonationResult {
  detonated: boolean;
  consumedStacks: number;
  remainingSecConsumed: number;
  damage: number;
  killed: boolean;
}

// ── Helper Functions ─────────────────────────────────────────────────────────

/**
 * Counts how many distinct active status effects are currently on the target.
 * Zero allocations.
 */
export function countDistinctStatuses(enemy: EnemyEntity): number {
  const s = enemy.statuses;
  let count = 0;
  if (s.burn !== undefined && s.burn.remainingSec > 0) count++;
  if (s.slow !== undefined && s.slow.remainingSec > 0) count++;
  if (s.paralyze !== undefined && s.paralyze.remainingSec > 0) count++;
  if (s.shatter !== undefined && s.shatter.remainingSec > 0) count++;
  if (s.vulnerable !== undefined && s.vulnerable.remainingSec > 0) count++;
  if (s.vortex_pull !== undefined && s.vortex_pull.remainingSec > 0) count++;
  if (s.glitch_mark !== undefined && s.glitch_mark.remainingSec > 0) count++;
  if (s.chill !== undefined && s.chill.remainingSec > 0) count++;
  if (s.frozen !== undefined && s.frozen.remainingSec > 0) count++;
  return count;
}

/**
 * Computes effective elemental affinity multiplier.
 * Base matrix is strictly bounded in [0.75, 1.35].
 * Shatter (-5% resistance/stack up to 6) and armorPen reduce resistance,
 * potentially pushing affinity above 1.0, and affinity can NEVER fall below 0.75.
 */
export function computeAffinityMultiplier(
  armorType: EnemyArmorType,
  element: ElementType,
  shatterStacks: number = 0,
  armorPen: number = 0,
): number {
  const rawBase = ELEMENT_AFFINITY_MATRIX[armorType][element];
  const clampedBase =
    rawBase < MIN_ELEMENT_AFFINITY
      ? MIN_ELEMENT_AFFINITY
      : rawBase > MAX_BASE_ELEMENT_AFFINITY
        ? MAX_BASE_ELEMENT_AFFINITY
        : rawBase;

  const clampedShatter =
    shatterStacks <= 0 ? 0 : shatterStacks > SHATTER_MAX_STACKS ? SHATTER_MAX_STACKS : shatterStacks;
  const pen = armorPen > 0 ? armorPen : 0;
  const resistanceReduction = clampedShatter * SHATTER_PER_STACK + pen;

  const effective = clampedBase + resistanceReduction;
  return effective < MIN_ELEMENT_AFFINITY ? MIN_ELEMENT_AFFINITY : effective;
}

/**
 * Returns total slow fraction in [0, SLOW_CAP] from Slow + Chill.
 * (Paralyze and Frozen immobilize separately via speedMultiplier = 0.)
 */
export function getEffectiveSlow(enemy: EnemyEntity): number {
  const slowInst = enemy.statuses.slow;
  const chillInst = enemy.statuses.chill;
  const slowFromSlow = slowInst !== undefined && slowInst.remainingSec > 0 ? slowInst.sourceDps : 0;
  const slowFromChill =
    chillInst !== undefined && chillInst.remainingSec > 0
      ? chillInst.stacks * CHILL_SLOW_PER_STACK
      : 0;
  const total = slowFromSlow + slowFromChill;
  if (total <= 0) return 0;
  return total > SLOW_CAP ? SLOW_CAP : total;
}

/**
 * Exact 5-multiplier transparent damage pipeline:
 *   FinalDMG = (Base + ATK * Scale) * (1 + sumTagDmgPct) * Mcrit * Mdebuff * Maffinity
 */
export function computeDamage(input: DamageInput): DamageResult {
  const {
    baseDamage,
    coreAtk,
    atkScale,
    element,
    target,
    critRate,
    critMult,
    armorPen = 0,
    conditionalDebuffPct = 0,
    isDot = false,
    forceCrit = false,
    coreModifiers,
    rng,
    critRoll,
  } = input;

  // 1. Base Component: (Base + ATK * Scale)
  const rawBase = baseDamage + coreAtk * atkScale;
  const baseComponent = rawBase > 0 ? rawBase : 0;

  // 2. Tag Damage Pool: (1 + sumTagDmgPct)
  let sumTagDmgPct = input.tagDmgPct ?? 0;
  if (input.skillTags !== undefined && input.tagBonusMap !== undefined) {
    const tags = input.skillTags;
    const map = input.tagBonusMap;
    for (let i = 0; i < tags.length; i++) {
      const tag = tags[i];
      if (tag !== undefined) {
        const bonus = map[tag];
        if (bonus !== undefined) {
          sumTagDmgPct += bonus;
        }
      }
    }
  }
  const tagMultiplier = Math.max(0.1, 1 + sumTagDmgPct);

  // 3. Crit Multiplier (Mcrit)
  const effCritRate = critRate > 0 ? critRate : 0;
  const effCritMult = critMult > 1 ? critMult : 1;
  let critMultiplier = 1.0;
  let isCrit = false;
  let critOverflow = 0;

  if (isDot) {
    // PYROCLAST-X: Crit Rate 1:1 converts to DoT multiplier
    if (coreModifiers?.critRateToDotMult) {
      critMultiplier = 1 + effCritRate;
    }
  } else if (coreModifiers?.cannotDirectCrit) {
    // PYROCLAST-X: Direct attacks cannot crit
    critMultiplier = 1.0;
    isCrit = false;
  } else {
    let didCrit = forceCrit || effCritRate >= 1;
    if (!didCrit && effCritRate > 0) {
      const roll = critRoll !== undefined ? critRoll : rng !== undefined ? rng.next() : 1;
      didCrit = roll < effCritRate;
    }

    if (didCrit) {
      isCrit = true;
      critOverflow = effCritRate > 1 ? effCritRate - 1 : 0;
      critMultiplier = effCritMult + critOverflow;
    }
  }

  // 4. Debuff Multiplier (Mdebuff): 1 + Vulnerable% (max +60%) + Conditional%
  const vulnStacksRaw = target.statuses.vulnerable?.stacks ?? 0;
  const vulnStacks =
    vulnStacksRaw <= 0 ? 0 : vulnStacksRaw > VULNERABLE_MAX_STACKS ? VULNERABLE_MAX_STACKS : vulnStacksRaw;
  const vulnerablePct = vulnStacks * VULNERABLE_PER_STACK;
  const debuffMultiplier = Math.max(0.1, 1 + vulnerablePct + conditionalDebuffPct);

  // 5. Affinity Multiplier (Maffinity): strictly >= 0.75, reduced resistance via Shatter & armorPen
  const shatterStacks = target.statuses.shatter?.stacks ?? 0;
  const affinityMultiplier = computeAffinityMultiplier(
    target.armorType,
    element,
    shatterStacks,
    armorPen,
  );

  // Optional core-specific rule penalties/multipliers (e.g. PYROCLAST-X Voltaic -30%, BASTION-ZERO Y>700 -35%)
  let ruleMultiplier = 1.0;
  if (coreModifiers !== undefined) {
    if (element === 'voltaic' && coreModifiers.voltaicDmgMult !== undefined) {
      ruleMultiplier *= Math.max(0, coreModifiers.voltaicDmgMult);
    }
    if (target.y > 700 && coreModifiers.farRangeDmgMult !== undefined) {
      ruleMultiplier *= Math.max(0, coreModifiers.farRangeDmgMult);
    }
  }

  const finalDamage =
    baseComponent *
    tagMultiplier *
    critMultiplier *
    debuffMultiplier *
    affinityMultiplier *
    ruleMultiplier;

  return {
    finalDamage,
    baseComponent,
    tagMultiplier,
    critMultiplier,
    debuffMultiplier,
    affinityMultiplier,
    ruleMultiplier,
    isCrit,
    critOverflow,
  };
}

/**
 * Applies or refreshes a status effect on an enemy, enforcing stack caps,
 * slow caps, boss CC resistance, paralyze diminishing cooldown immunity,
 * and Cryo Chill -> Frozen conversion.
 */
export function applyStatus(
  enemy: EnemyEntity,
  type: StatusEffectType,
  options: ApplyStatusOptions = {},
): ApplyStatusResult {
  if (!enemy.alive) {
    return { applied: false, blockedByImmunity: false, triggeredFreeze: false, stacks: 0 };
  }

  const addStacks = Math.max(1, Math.floor(options.stacks ?? 1));
  const existing = enemy.statuses[type];

  switch (type) {
    case 'burn': {
      const maxStacks = BURN_BASE_MAX_STACKS + Math.max(0, options.burnMaxStacksBonus ?? 0);
      const duration = options.durationSec ?? BURN_DEFAULT_DURATION_SEC;
      const incomingDps = Math.max(0, options.sourceDps ?? 0);

      if (existing !== undefined) {
        existing.stacks = Math.min(maxStacks, existing.stacks + addStacks);
        existing.remainingSec = Math.max(existing.remainingSec, duration);
        if (incomingDps > existing.sourceDps) {
          existing.sourceDps = incomingDps;
        }
        return {
          applied: true,
          blockedByImmunity: false,
          triggeredFreeze: false,
          stacks: existing.stacks,
        };
      }

      const stacks = Math.min(maxStacks, addStacks);
      enemy.statuses.burn = {
        type: 'burn',
        stacks,
        remainingSec: duration,
        sourceDps: incomingDps,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks };
    }

    case 'slow': {
      const duration = options.durationSec ?? SLOW_DEFAULT_DURATION_SEC;
      const rawSlow = options.slowAmount ?? options.sourceDps ?? 0.25;
      const clampedSlow = Math.min(SLOW_CAP, Math.max(0, rawSlow));

      if (existing !== undefined) {
        existing.stacks = 1;
        existing.remainingSec = Math.max(existing.remainingSec, duration);
        existing.sourceDps = Math.min(SLOW_CAP, Math.max(existing.sourceDps, clampedSlow));
        return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
      }

      enemy.statuses.slow = {
        type: 'slow',
        stacks: 1,
        remainingSec: duration,
        sourceDps: clampedSlow,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
    }

    case 'paralyze': {
      // Enforce diminishing cooldown immunity (prevents perma-stun, especially on bosses)
      if (enemy.paralyzeImmunitySec > 0) {
        return { applied: false, blockedByImmunity: true, triggeredFreeze: false, stacks: 0 };
      }

      const baseDuration = options.durationSec ?? PARALYZE_DURATION_SEC;
      const actualDuration = enemy.isBoss ? baseDuration * BOSS_CC_DURATION_MULT : baseDuration;

      enemy.statuses.paralyze = {
        type: 'paralyze',
        stacks: 1,
        remainingSec: actualDuration,
        sourceDps: 0,
      };
      enemy.paralyzeImmunitySec = PARALYZE_IMMUNITY_CD_SEC;
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
    }

    case 'shatter': {
      const duration = options.durationSec ?? SHATTER_DEFAULT_DURATION_SEC;
      if (existing !== undefined) {
        existing.stacks = Math.min(SHATTER_MAX_STACKS, existing.stacks + addStacks);
        existing.remainingSec = Math.max(existing.remainingSec, duration);
        return {
          applied: true,
          blockedByImmunity: false,
          triggeredFreeze: false,
          stacks: existing.stacks,
        };
      }

      const stacks = Math.min(SHATTER_MAX_STACKS, addStacks);
      enemy.statuses.shatter = {
        type: 'shatter',
        stacks,
        remainingSec: duration,
        sourceDps: 0,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks };
    }

    case 'vulnerable': {
      const duration = options.durationSec ?? VULNERABLE_DEFAULT_DURATION_SEC;
      if (existing !== undefined) {
        existing.stacks = Math.min(VULNERABLE_MAX_STACKS, existing.stacks + addStacks);
        existing.remainingSec = Math.max(existing.remainingSec, duration);
        return {
          applied: true,
          blockedByImmunity: false,
          triggeredFreeze: false,
          stacks: existing.stacks,
        };
      }

      const stacks = Math.min(VULNERABLE_MAX_STACKS, addStacks);
      enemy.statuses.vulnerable = {
        type: 'vulnerable',
        stacks,
        remainingSec: duration,
        sourceDps: 0,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks };
    }

    case 'vortex_pull': {
      const duration = options.durationSec ?? VORTEX_PULL_DEFAULT_DURATION_SEC;
      const pullStrength = Math.max(0, options.sourceDps ?? 0);
      if (existing !== undefined) {
        existing.remainingSec = Math.max(existing.remainingSec, duration);
        existing.sourceDps = Math.max(existing.sourceDps, pullStrength);
        return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
      }

      enemy.statuses.vortex_pull = {
        type: 'vortex_pull',
        stacks: 1,
        remainingSec: duration,
        sourceDps: pullStrength,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
    }

    case 'glitch_mark': {
      const duration = options.durationSec ?? GLITCH_MARK_DEFAULT_DURATION_SEC;
      const potency = Math.max(0, options.sourceDps ?? 1);
      if (existing !== undefined) {
        existing.stacks = Math.min(GLITCH_MARK_MAX_STACKS, existing.stacks + addStacks);
        existing.remainingSec = Math.max(existing.remainingSec, duration);
        existing.sourceDps = Math.max(existing.sourceDps, potency);
        return {
          applied: true,
          blockedByImmunity: false,
          triggeredFreeze: false,
          stacks: existing.stacks,
        };
      }

      const stacks = Math.min(GLITCH_MARK_MAX_STACKS, addStacks);
      enemy.statuses.glitch_mark = {
        type: 'glitch_mark',
        stacks,
        remainingSec: duration,
        sourceDps: potency,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks };
    }

    case 'chill': {
      const duration = options.durationSec ?? CHILL_DEFAULT_DURATION_SEC;
      const nextStacks = (existing !== undefined ? existing.stacks : 0) + addStacks;

      if (nextStacks >= CHILL_FREEZE_THRESHOLD) {
        delete enemy.statuses.chill;
        const freezeRes = applyStatus(enemy, 'frozen', {
          durationSec: FROZEN_DEFAULT_DURATION_SEC,
          freezeDurationBonus: options.freezeDurationBonus,
        });
        return {
          applied: freezeRes.applied,
          blockedByImmunity: freezeRes.blockedByImmunity,
          triggeredFreeze: freezeRes.applied,
          stacks: freezeRes.stacks,
        };
      }

      if (existing !== undefined) {
        existing.stacks = nextStacks;
        existing.remainingSec = Math.max(existing.remainingSec, duration);
      } else {
        enemy.statuses.chill = {
          type: 'chill',
          stacks: nextStacks,
          remainingSec: duration,
          sourceDps: CHILL_SLOW_PER_STACK,
        };
      }
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: nextStacks };
    }

    case 'frozen': {
      const baseDuration =
        (options.durationSec ?? FROZEN_DEFAULT_DURATION_SEC) +
        Math.max(0, options.freezeDurationBonus ?? 0);
      const actualDuration = enemy.isBoss ? baseDuration * BOSS_CC_DURATION_MULT : baseDuration;

      if (existing !== undefined) {
        existing.remainingSec = Math.max(existing.remainingSec, actualDuration);
        return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
      }

      enemy.statuses.frozen = {
        type: 'frozen',
        stacks: 1,
        remainingSec: actualDuration,
        sourceDps: 0,
      };
      return { applied: true, blockedByImmunity: false, triggeredFreeze: false, stacks: 1 };
    }
  }
}

/**
 * Advances all status effect timers on an enemy by `dtSec`, applies Burn DoT
 * through the 5-multiplier damage pipeline, and updates paralyze immunity cooldown.
 */
export function tickStatuses(
  enemy: EnemyEntity,
  dtSec: number,
  options: TickStatusesOptions = {},
): StatusTickResult {
  if (!enemy.alive || dtSec <= 0) {
    return {
      burnDamage: 0,
      killedByDot: false,
      isStunned: false,
      isFrozen: false,
      speedMultiplier: 1,
      paralyzeExpired: false,
    };
  }

  let burnDamage = 0;
  let killedByDot = false;
  let paralyzeExpired = false;

  // 1. Resolve Burn DoT damage before decrementing timers
  const burn = enemy.statuses.burn;
  if (burn !== undefined && burn.remainingSec > 0 && burn.stacks > 0 && burn.sourceDps > 0) {
    const activeDt = dtSec < burn.remainingSec ? dtSec : burn.remainingSec;
    const rawBurnTick = burn.sourceDps * burn.stacks * activeDt;
    const dmgRes = computeDamage({
      baseDamage: rawBurnTick,
      coreAtk: 0,
      atkScale: 0,
      element: 'thermal',
      target: enemy,
      tagDmgPct: options.tagDmgPct,
      skillTags: options.skillTags,
      tagBonusMap: options.tagBonusMap,
      critRate: options.critRate ?? 0,
      critMult: options.critMult ?? 1.5,
      armorPen: options.armorPen,
      conditionalDebuffPct: options.conditionalDebuffPct,
      isDot: true,
      coreModifiers: options.coreModifiers,
    });

    burnDamage = dmgRes.finalDamage;
    enemy.hp -= burnDamage;
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      killedByDot = true;
    }
  }

  // 2. Decrement status timers
  const statuses = enemy.statuses;
  const chillDecayMult = options.coreModifiers?.chillDecayMult ?? 1.0;

  if (statuses.burn !== undefined) {
    statuses.burn.remainingSec -= dtSec;
    if (statuses.burn.remainingSec <= 0) delete statuses.burn;
  }
  if (statuses.slow !== undefined) {
    statuses.slow.remainingSec -= dtSec;
    if (statuses.slow.remainingSec <= 0) delete statuses.slow;
  }
  if (statuses.paralyze !== undefined) {
    statuses.paralyze.remainingSec -= dtSec;
    if (statuses.paralyze.remainingSec <= 0) {
      delete statuses.paralyze;
      paralyzeExpired = true;
    }
  } else if (enemy.paralyzeImmunitySec > 0) {
    // Cooldown counts down once the stun itself has ended
    enemy.paralyzeImmunitySec = Math.max(0, enemy.paralyzeImmunitySec - dtSec);
  }

  if (statuses.shatter !== undefined) {
    statuses.shatter.remainingSec -= dtSec;
    if (statuses.shatter.remainingSec <= 0) delete statuses.shatter;
  }
  if (statuses.vulnerable !== undefined) {
    statuses.vulnerable.remainingSec -= dtSec;
    if (statuses.vulnerable.remainingSec <= 0) delete statuses.vulnerable;
  }
  if (statuses.vortex_pull !== undefined) {
    statuses.vortex_pull.remainingSec -= dtSec;
    if (statuses.vortex_pull.remainingSec <= 0) delete statuses.vortex_pull;
  }
  if (statuses.glitch_mark !== undefined) {
    statuses.glitch_mark.remainingSec -= dtSec;
    if (statuses.glitch_mark.remainingSec <= 0) delete statuses.glitch_mark;
  }
  if (statuses.chill !== undefined) {
    statuses.chill.remainingSec -= dtSec * Math.max(0.1, chillDecayMult);
    if (statuses.chill.remainingSec <= 0) delete statuses.chill;
  }
  if (statuses.frozen !== undefined) {
    statuses.frozen.remainingSec -= dtSec;
    if (statuses.frozen.remainingSec <= 0) delete statuses.frozen;
  }

  const isStunned = statuses.paralyze !== undefined;
  const isFrozen = statuses.frozen !== undefined;
  const speedMultiplier = isStunned || isFrozen ? 0 : Math.max(0, 1 - getEffectiveSlow(enemy));

  return {
    burnDamage,
    killedByDot,
    isStunned,
    isFrozen,
    speedMultiplier,
    paralyzeExpired,
  };
}

/**
 * Detonates all active Burn stacks on an enemy for instant remaining damage
 * multiplied by `detonationMult` (e.g. 3.0x for PYROCLAST-X Thermobaric Purge).
 */
export function detonateBurn(
  enemy: EnemyEntity,
  options: DetonateBurnOptions = {},
): BurnDetonationResult {
  const burn = enemy.statuses.burn;
  if (!enemy.alive || burn === undefined || burn.stacks <= 0 || burn.remainingSec <= 0) {
    return {
      detonated: false,
      consumedStacks: 0,
      remainingSecConsumed: 0,
      damage: 0,
      killed: false,
    };
  }

  const detonationMult = options.detonationMult ?? 1.0;
  const consumedStacks = burn.stacks;
  const remainingSecConsumed = burn.remainingSec;
  const rawRemainingDamage = burn.sourceDps * consumedStacks * remainingSecConsumed * detonationMult;

  const dmgRes = computeDamage({
    baseDamage: rawRemainingDamage,
    coreAtk: 0,
    atkScale: 0,
    element: 'thermal',
    target: enemy,
    tagDmgPct: options.tagDmgPct,
    skillTags: options.skillTags,
    tagBonusMap: options.tagBonusMap,
    critRate: options.critRate ?? 0,
    critMult: options.critMult ?? 1.5,
    armorPen: options.armorPen,
    conditionalDebuffPct: options.conditionalDebuffPct,
    isDot: true,
    coreModifiers: options.coreModifiers,
  });

  if (options.resetStacks !== false) {
    delete enemy.statuses.burn;
  }

  let killed = false;
  if (options.applyDamage !== false) {
    enemy.hp -= dmgRes.finalDamage;
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      killed = true;
    }
  }

  return {
    detonated: true,
    consumedStacks,
    remainingSecConsumed,
    damage: dmgRes.finalDamage,
    killed,
  };
}
