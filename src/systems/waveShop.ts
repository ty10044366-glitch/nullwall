import { SeededPRNG } from '../core/prng.ts';
import type { ContentRegistry } from './contentRegistry.ts';
import { formatSkillBadge, t } from './i18n.ts';
import {
  getLocalizedChain,
  getLocalizedCombo,
  getLocalizedHardpoint,
  getLocalizedStatMod,
} from './localizedData.ts';
import type {
  ComboCardDef,
  EquippedSkillState,
  GuardianCoreDef,
  LanguageCode,
  ShopItem,
  SkillDef,
  SkillTag,
} from '../types/contracts.ts';

export interface WaveShopContext {
  wave: number;
  coreId: string;
  primarySkill: EquippedSkillState;
  auxSkills: readonly EquippedSkillState[];
  activeCombos: readonly string[];
  hardpoints: readonly { id: string }[];
  previousOfferings?: readonly ShopItem[];
  equippedChipIds?: readonly string[];
  slotCount?: number;
}

export interface TagSynergyTierInfo {
  tag: SkillTag;
  count: number;
  tier: 0 | 2 | 3 | 4;
  summary: string;
}

export interface TagSynergyBonuses {
  thermalBurnCapBonus: number;
  thermalKillHeal: number;
  voltaicChainRangePct: number;
  voltaicParalyzeVuln: boolean;
  photonicResPen: number;
  photonicCritMultBonus: number;
  kineticProjSpeedPct: number;
  kineticHighHpDmgPct: number;
  gravitonFieldDurationBonusSec: number;
  gravitonFieldWallDmgReduction: number;
  cryoChillSlowBonus: number;
  cryoShatterDmgPct: number;
  milestones: TagSynergyTierInfo[];
}

const MAX_SKILL_LEVEL = 5;

const STAT_MOD_POOL: readonly {
  refId: string;
  title: string;
  description: string;
  cost: number;
  rarity: 'common' | 'rare' | 'epic';
  statMod: NonNullable<ShopItem['statMod']>;
  tags: SkillTag[];
}[] = [
  {
    refId: 'mod_atk_10',
    title: '超頻匯流 +10%',
    description: '攻擊 +10%',
    cost: 22,
    rarity: 'common',
    statMod: { stat: 'atkPct', value: 0.1 },
    tags: ['kinetic'],
  },
  {
    refId: 'mod_atk_18',
    title: '量子增幅 +18%',
    description: '攻擊 +18%',
    cost: 32,
    rarity: 'rare',
    statMod: { stat: 'atkPct', value: 0.18 },
    tags: ['photonic'],
  },
  {
    refId: 'mod_crit_rate',
    title: '精密光學 +8%',
    description: '暴擊率 +8%',
    cost: 24,
    rarity: 'common',
    statMod: { stat: 'critRate', value: 0.08 },
    tags: ['photonic'],
  },
  {
    refId: 'mod_crit_mult',
    title: '致命向量 +25%',
    description: '暴擊傷 +25%',
    cost: 28,
    rarity: 'rare',
    statMod: { stat: 'critMult', value: 0.25 },
    tags: ['kinetic'],
  },
  {
    refId: 'mod_armor_pen',
    title: '相位穿透 +12%',
    description: '無視抗性 12%',
    cost: 26,
    rarity: 'rare',
    statMod: { stat: 'armorPen', value: 0.12 },
    tags: ['voltaic'],
  },
  {
    refId: 'mod_cdr_8',
    title: '冷卻迴路 -8%',
    description: '冷卻 -8%',
    cost: 26,
    rarity: 'rare',
    statMod: { stat: 'cdrPct', value: 0.08 },
    tags: ['graviton'],
  },
  {
    refId: 'mod_wall_heal',
    title: '防線焊補 +220',
    description: '回復護盾 +220',
    cost: 20,
    rarity: 'common',
    statMod: { stat: 'firewallHeal', value: 220 },
    tags: ['graviton'],
  },
  {
    refId: 'mod_max_hp',
    title: '強化裝甲 +180',
    description: '護盾上限 +180 / 回復 +180',
    cost: 28,
    rarity: 'rare',
    statMod: { stat: 'maxHp', value: 180 },
    tags: ['kinetic'],
  },
];

/**
 * v2.0 Strict Non-Inflationary Economy:
 * Compound interest is completely removed (always 0). Economy comes strictly from
 * fixed wave enemy budgets + 20% early-clear bonus.
 */
export function computeInterest(
  _shards: number,
  _core: GuardianCoreDef,
  _chipBonus: number = 0,
): number {
  return 0;
}

/**
 * Strict Anti-Inflation Escalating Reroll Cost (resets every wave):
 * RerollCost(w, r) = round(6 + 1.4 * w) + r * round(4 + 0.9 * w)
 */
export function computeRerollCost(
  wave: number,
  rerollCount: number,
  discountPct: number = 0,
): number {
  const w = Math.max(1, wave);
  const r = Math.max(0, rerollCount);
  const base = Math.round(6 + 1.4 * w) + r * Math.round(4 + 0.9 * w);
  const clampedDiscount = Math.max(0, Math.min(0.5, discountPct));
  return Math.max(2, Math.floor(base * (1 - clampedDiscount)));
}

export function getEligibleCombos(
  primarySkill: EquippedSkillState,
  auxSkills: readonly EquippedSkillState[],
  activeCombos: readonly string[],
  registry: ContentRegistry,
): ComboCardDef[] {
  const levelBySkill = new Map<string, number>();
  levelBySkill.set(primarySkill.skillId, primarySkill.level);
  for (const aux of auxSkills) {
    const prev = levelBySkill.get(aux.skillId) ?? 0;
    levelBySkill.set(aux.skillId, Math.max(prev, aux.level));
  }

  const ownedComboSet = new Set(activeCombos);
  const eligible: ComboCardDef[] = [];

  for (const combo of registry.getAllCombos()) {
    if (ownedComboSet.has(combo.id)) continue;
    const lvlA = levelBySkill.get(combo.skillA) ?? 0;
    const lvlB = levelBySkill.get(combo.skillB) ?? 0;
    if (lvlA >= 2 && lvlB >= 2) {
      eligible.push(combo);
    }
  }
  return eligible;
}

function isSkillForbiddenForCore(skill: SkillDef, core: GuardianCoreDef): boolean {
  if (!core.forbiddenTags || core.forbiddenTags.length === 0) return false;
  for (const forbidden of core.forbiddenTags) {
    if (skill.tags.includes(forbidden)) return true;
  }
  return false;
}

function applyPriceModifiers(
  baseCost: number,
  wave: number,
  core: GuardianCoreDef,
  rarity: ShopItem['rarity'],
  tags: readonly SkillTag[],
  equippedChipIds: readonly string[],
): number {
  let mult = 1.0;

  if (core.modifiers.shopPriceWaveInflation && wave > 1) {
    // ABSOLUTE-ZERO only inflates non-Cryo items when cryoShopDiscount is set; BROKER-77 inflates all
    const isCryoItem = tags.includes('cryo');
    if (!(core.modifiers.cryoShopDiscount && isCryoItem)) {
      mult += core.modifiers.shopPriceWaveInflation * (wave - 1);
    }
  }

  if (core.modifiers.shopDiscountPct) {
    mult *= 1 - core.modifiers.shopDiscountPct;
  }

  if (core.modifiers.cryoShopDiscount && tags.includes('cryo')) {
    mult *= 1 - core.modifiers.cryoShopDiscount;
  }

  if (equippedChipIds.includes('chip_bus_synergy_accel') && rarity === 'common') {
    mult *= 1.2;
  }

  const discountChips = equippedChipIds.filter((id) => id === 'chip_bus_discount_relay').length;
  if (discountChips > 0) {
    mult *= Math.pow(0.92, discountChips);
  }

  // Hard anti-inflation discount floor: max -35% total discount
  const clampedMult = Math.max(0.65, mult);
  return Math.max(12, Math.round(baseCost * clampedMult));
}

export function localizeShopItem(
  item: ShopItem,
  state: Pick<WaveShopContext, 'primarySkill' | 'auxSkills'>,
  registry: ContentRegistry,
  lang: LanguageCode = 'zh-TW',
): ShopItem {
  if (item.kind === 'skill_new') {
    const badge = formatSkillBadge(item.refId, lang);
    return {
      ...item,
      title: badge,
      subtitle: t('shop.sub.skill_new', lang),
      description: t('shop.desc.equip_aux', lang),
    };
  }
  if (item.kind === 'skill_upgrade') {
    const isPrimary = item.refId === state.primarySkill.skillId;
    const eq = isPrimary
      ? state.primarySkill
      : state.auxSkills.find((s) => s.skillId === item.refId);
    const nextLv = (eq?.level ?? 1) + 1;
    const badge = formatSkillBadge(item.refId, lang);
    return {
      ...item,
      title: `${badge} Lv.${nextLv}`,
      subtitle: isPrimary ? t('shop.sub.primary_up', lang) : t('shop.sub.aux_up', lang),
      description: t('shop.desc.skill_up', lang),
    };
  }
  if (item.kind === 'chain') {
    const chain = registry.getChain(item.refId);
    if (!chain) return item;
    const badge = formatSkillBadge(chain.skillId, lang);
    const loc = getLocalizedChain(chain.id, lang);
    const subtitle = chain.isKeystone
      ? t('shop.keystone', lang)
      : chain.tier === 2
        ? t('shop.sub.chain_t2', lang)
        : t('shop.sub.chain_t1', lang);
    return {
      ...item,
      title: `${badge} ${loc.name}`,
      subtitle,
      description: loc.description,
    };
  }
  if (item.kind === 'combo') {
    const combo = registry.getCombo(item.refId);
    if (!combo) return item;
    const loc = getLocalizedCombo(combo.id, lang);
    return {
      ...item,
      title: `${formatSkillBadge(combo.skillA, lang)}+${formatSkillBadge(combo.skillB, lang)} ${loc.name}`,
      subtitle: t('shop.sub.combo', lang),
      description: loc.description,
    };
  }
  if (item.kind === 'hardpoint') {
    const loc = getLocalizedHardpoint(item.refId, lang);
    return {
      ...item,
      title: loc.name,
      subtitle: t('shop.sub.hardpoint', lang),
      description: loc.description,
    };
  }
  if (item.kind === 'stat_mod') {
    const loc = getLocalizedStatMod(item.refId, lang);
    return {
      ...item,
      title: loc.title,
      subtitle: t('shop.sub.stat_mod', lang),
      description: loc.description,
    };
  }
  return item;
}

export function generateShopOfferings(
  state: WaveShopContext,
  registry: ContentRegistry,
  prng: SeededPRNG,
  lang: LanguageCode = 'zh-TW',
): ShopItem[] {
  const core = registry.getCore(state.coreId);
  if (!core) return [];

  const equippedChipIds = state.equippedChipIds ?? [];
  const hasFifthSlotChip = equippedChipIds.includes('chip_bus_fifth_slot');
  const hasSynergyAccel = equippedChipIds.includes('chip_bus_synergy_accel');
  const targetSlots = state.slotCount ?? (hasFifthSlotChip ? 5 : 4);

  // Preserve free-locked, unpurchased items from previous wave/roll (re-localized for active lang)
  const offerings: ShopItem[] = [];
  const usedKeys = new Set<string>();

  if (state.previousOfferings) {
    for (const prev of state.previousOfferings) {
      if (prev.locked && !prev.purchased && offerings.length < targetSlots) {
        offerings.push(localizeShopItem({ ...prev }, state, registry, lang));
        usedKeys.add(`${prev.kind}:${prev.refId}`);
      }
    }
  }

  const equippedList: EquippedSkillState[] = [state.primarySkill, ...state.auxSkills];
  const equippedIds = new Set(equippedList.map((s) => s.skillId));
  const auxFull = state.auxSkills.length >= core.maxAuxSlots;
  const ownedHardpoints = new Set(state.hardpoints.map((h) => h.id));
  const hardpointsFull = state.hardpoints.length >= core.hardpointSlots;

  // Build weighted candidate pool
  type Candidate = { item: Omit<ShopItem, 'uid' | 'locked' | 'purchased'>; weight: number };
  const candidates: Candidate[] = [];

  // 1. Unowned new skills — STRICT ANTI-DILUTION INVARIANT: 0% weight when aux slots are full!
  if (!auxFull) {
    const newSkillWeight = 18;
    for (const skill of registry.getAllSkills()) {
      if (equippedIds.has(skill.id)) continue;
      if (isSkillForbiddenForCore(skill, core)) continue;
      const badge = formatSkillBadge(skill.id, lang);
      const cost = applyPriceModifiers(
        Math.max(30, skill.shopCost),
        state.wave,
        core,
        'rare',
        skill.tags,
        equippedChipIds,
      );
      candidates.push({
        weight: newSkillWeight,
        item: {
          kind: 'skill_new',
          refId: skill.id,
          title: badge,
          subtitle: t('shop.sub.skill_new', lang),
          description: t('shop.desc.equip_aux', lang),
          cost,
          rarity: 'rare',
          tags: [...skill.tags],
        },
      });
    }
  }

  // 2. Equipped skill level upgrades (Lv.1 -> Lv.5)
  for (const eq of equippedList) {
    if (eq.level >= MAX_SKILL_LEVEL) continue;
    const skill = registry.getSkill(eq.skillId);
    if (!skill) continue;
    const isPrimary = eq.skillId === state.primarySkill.skillId;
    const badge = formatSkillBadge(skill.id, lang);
    const upgradeBaseCost = Math.round(24 + eq.level * 6);
    const cost = applyPriceModifiers(
      upgradeBaseCost,
      state.wave,
      core,
      eq.level >= 4 ? 'epic' : 'rare',
      skill.tags,
      equippedChipIds,
    );
    candidates.push({
      weight: auxFull ? (isPrimary ? 24 : 18) : (isPrimary ? 20 : 14),
      item: {
        kind: 'skill_upgrade',
        refId: skill.id,
        title: `${badge} Lv.${eq.level + 1}`,
        subtitle: isPrimary ? t('shop.sub.primary_up', lang) : t('shop.sub.aux_up', lang),
        description: t('shop.desc.skill_up', lang),
        cost,
        rarity: eq.level >= 4 ? 'epic' : 'rare',
        tags: [...skill.tags],
      },
    });
  }

  // 3. Chain Evolution cards for equipped skills (only)
  const chainBaseWeight = auxFull ? 28 : 20;
  for (const eq of equippedList) {
    const skill = registry.getSkill(eq.skillId);
    if (!skill) continue;
    const isPrimary = eq.skillId === state.primarySkill.skillId;
    const badge = formatSkillBadge(skill.id, lang);

    for (const chain of skill.chains) {
      const currentStacks = eq.chains[chain.id] ?? 0;
      if (currentStacks >= chain.maxStacks) continue;
      // Keystones unlock from wave 6+ (or wave 10 mid-boss draft) or skill Lv >= 3
      if (chain.isKeystone && state.wave < 6 && eq.level < 3) continue;

      const rarity: ShopItem['rarity'] = chain.isKeystone
        ? 'legendary'
        : chain.tier === 2
          ? 'epic'
          : 'common';
      const tieredCost = chain.isKeystone ? 48 : chain.tier === 2 ? 34 : 24;
      const cost = applyPriceModifiers(
        tieredCost,
        state.wave,
        core,
        rarity,
        skill.tags,
        equippedChipIds,
      );

      let weight = chain.isKeystone
        ? chainBaseWeight * 0.55
        : chain.tier === 2
          ? chainBaseWeight * 0.8
          : chainBaseWeight;

      if (isPrimary && core.id === 'monolith_1') {
        weight *= 1.6;
      }
      if (chain.isKeystone && hasSynergyAccel) {
        weight *= 2.0;
      }

      const locChain = getLocalizedChain(chain.id, lang);
      const subtitle = chain.isKeystone
        ? t('shop.keystone', lang)
        : chain.tier === 2
          ? t('shop.sub.chain_t2', lang)
          : t('shop.sub.chain_t1', lang);

      candidates.push({
        weight,
        item: {
          kind: 'chain',
          refId: chain.id,
          title: `${badge} ${locChain.name}`,
          subtitle,
          description: locChain.description,
          cost,
          rarity,
          tags: [...skill.tags],
        },
      });
    }
  }

  // 4. Cross-Skill Combo Cards (unlocked when both skillA & skillB are equipped at Lv >= 2)
  const eligibleCombos = getEligibleCombos(
    state.primarySkill,
    state.auxSkills,
    state.activeCombos,
    registry,
  );
  for (const combo of eligibleCombos) {
    const skillA = registry.getSkill(combo.skillA);
    const skillB = registry.getSkill(combo.skillB);
    const tags: SkillTag[] = [];
    if (skillA) tags.push(skillA.element);
    if (skillB && !tags.includes(skillB.element)) tags.push(skillB.element);

    const cost = applyPriceModifiers(
      Math.max(46, combo.cost),
      state.wave,
      core,
      'legendary',
      tags,
      equippedChipIds,
    );
    let weight = auxFull ? 36 : 24;
    if (hasSynergyAccel) weight *= 2.0;

    const locCombo = getLocalizedCombo(combo.id, lang);

    candidates.push({
      weight,
      item: {
        kind: 'combo',
        refId: combo.id,
        title: `${formatSkillBadge(combo.skillA, lang)}+${formatSkillBadge(combo.skillB, lang)} ${locCombo.name}`,
        subtitle: t('shop.sub.combo', lang),
        description: locCombo.description,
        cost,
        rarity: 'legendary',
        tags,
      },
    });
  }

  // 5. Tactical Hardpoint Modules (if slots remain)
  if (!hardpointsFull) {
    for (const hp of registry.getAllHardpoints()) {
      if (ownedHardpoints.has(hp.id)) continue;
      const cost = applyPriceModifiers(
        Math.max(32, hp.cost),
        state.wave,
        core,
        'epic',
        hp.tags,
        equippedChipIds,
      );
      const locHp = getLocalizedHardpoint(hp.id, lang);
      candidates.push({
        weight: auxFull ? 10 : 8,
        item: {
          kind: 'hardpoint',
          refId: hp.id,
          title: locHp.name,
          subtitle: t('shop.sub.hardpoint', lang),
          description: locHp.description,
          cost,
          rarity: 'epic',
          tags: [...hp.tags],
        },
      });
    }
  }

  // 6. Stat Mods (always available as fallback / scaling filler)
  for (const mod of STAT_MOD_POOL) {
    const cost = applyPriceModifiers(
      mod.cost,
      state.wave,
      core,
      mod.rarity,
      mod.tags,
      equippedChipIds,
    );
    const locMod = getLocalizedStatMod(mod.refId, lang);
    candidates.push({
      weight: auxFull ? 9 : 7,
      item: {
        kind: 'stat_mod',
        refId: mod.refId,
        title: locMod.title,
        subtitle: t('shop.sub.stat_mod', lang),
        description: locMod.description,
        cost,
        rarity: mod.rarity,
        tags: [...mod.tags],
        statMod: { ...mod.statMod },
      },
    });
  }

  // Draw remaining slots without duplicates
  let uidCounter = 0;
  while (offerings.length < targetSlots) {
    const filtered = candidates.filter((c) => !usedKeys.has(`${c.item.kind}:${c.item.refId}`));
    if (filtered.length === 0) break;

    const picked = prng.weightedPick(filtered);
    if (!picked) break;

    const key = `${picked.kind}:${picked.refId}`;
    usedKeys.add(key);
    uidCounter += 1;
    offerings.push({
      ...picked,
      uid: `shop_w${state.wave}_${uidCounter}_${picked.refId}`,
      locked: false,
      purchased: false,
    });
  }

  return offerings;
}

/** Free Lock toggle — unlocking always succeeds; locking enforces currentLockedCount < maxLocksAllowed */
export function toggleLockShopItem(
  items: readonly ShopItem[],
  uid: string,
  maxLocksAllowed?: number,
): ShopItem[] {
  const target = items.find((item) => item.uid === uid);
  if (!target || target.purchased) return [...items];

  // Unlocking an already-locked item always succeeds
  if (target.locked) {
    return items.map((item) => (item.uid === uid ? { ...item, locked: false } : item));
  }

  // Locking a new item checks against maxLocksAllowed when specified
  if (maxLocksAllowed !== undefined) {
    const currentLockedCount = items.reduce(
      (acc, item) => acc + (item.locked && !item.purchased ? 1 : 0),
      0,
    );
    if (currentLockedCount >= maxLocksAllowed) {
      return [...items];
    }
  }

  return items.map((item) => (item.uid === uid ? { ...item, locked: true } : item));
}

function countPurchasedChains(skill: EquippedSkillState): number {
  let total = 0;
  for (const stacks of Object.values(skill.chains)) {
    if (stacks > 0) total += stacks;
  }
  return total;
}

/**
 * Count all active tags from primary skill, aux skills, hardpoints, and tag-granting chips.
 * Deep investment bonus: any equipped skill with >= 2 Chain cards purchased awards +1 bonus pip to its element.
 */
export function computeTagCounts(
  primarySkill: EquippedSkillState,
  auxSkills: readonly EquippedSkillState[],
  hardpoints: readonly { id: string }[],
  registry: ContentRegistry,
  equippedChipIds: readonly string[] = [],
): Partial<Record<SkillTag, number>> {
  const counts: Partial<Record<SkillTag, number>> = {};

  const addTags = (tags: readonly SkillTag[]) => {
    for (const tag of tags) {
      counts[tag] = (counts[tag] ?? 0) + 1;
    }
  };

  const addSkillTags = (eq: EquippedSkillState) => {
    const def = registry.getSkill(eq.skillId);
    if (!def) return;
    addTags(def.tags);
    if (countPurchasedChains(eq) >= 2) {
      counts[def.element] = (counts[def.element] ?? 0) + 1;
    }
  };

  addSkillTags(primarySkill);
  for (const aux of auxSkills) {
    addSkillTags(aux);
  }

  for (const hp of hardpoints) {
    const def = registry.getHardpoint(hp.id);
    if (def) addTags(def.tags);
  }

  // DLC 1 Kelvin Synergy Bus chip counts as +1 [cryo] tag
  if (equippedChipIds.includes('chip_cryo_bus_kelvin_sync')) {
    counts.cryo = (counts.cryo ?? 0) + 1;
  }

  return counts;
}

function getTier(count: number): 0 | 2 | 3 | 4 {
  if (count >= 4) return 4;
  if (count >= 3) return 3;
  if (count >= 2) return 2;
  return 0;
}

/** Reachable Tag Synergy Milestones (2 / 3 / 4 tiers) across all 6 elements */
export function computeTagSynergies(
  tagCounts: Partial<Record<SkillTag, number>>,
  lang: LanguageCode = 'zh-TW',
): TagSynergyBonuses {
  const thermalCount = tagCounts.thermal ?? 0;
  const voltaicCount = tagCounts.voltaic ?? 0;
  const photonicCount = tagCounts.photonic ?? 0;
  const kineticCount = tagCounts.kinetic ?? 0;
  const gravitonCount = tagCounts.graviton ?? 0;
  const cryoCount = tagCounts.cryo ?? 0;

  const thermalTier = getTier(thermalCount);
  const voltaicTier = getTier(voltaicCount);
  const photonicTier = getTier(photonicCount);
  const kineticTier = getTier(kineticCount);
  const gravitonTier = getTier(gravitonCount);
  const cryoTier = getTier(cryoCount);

  const isEn = lang === 'en';

  const milestones: TagSynergyTierInfo[] = [
    {
      tag: 'thermal',
      count: thermalCount,
      tier: thermalTier,
      summary: isEn
        ? thermalTier === 4
          ? 'Burn Cap +12, Heal 5 HP on Burning kill'
          : thermalTier === 3
            ? 'Burn Cap +6, Heal 2 HP on Burning kill'
            : thermalTier === 2
              ? 'Burn Cap +3'
              : 'Need 2 [Thermal]'
        : thermalTier === 4
          ? '[燃燒] 上限 +12 · 擊殺 [燃燒] 敵回 5 護盾'
          : thermalTier === 3
            ? '[燃燒] 上限 +6 · 擊殺 [燃燒] 敵回 2 護盾'
            : thermalTier === 2
              ? '[燃燒] 上限 +3'
              : '需 2 個 [熱能]',
    },
    {
      tag: 'voltaic',
      count: voltaicCount,
      tier: voltaicTier,
      summary: isEn
        ? voltaicTier === 4
          ? 'Chain Range +75%, Paralyze applies Vulnerable'
          : voltaicTier === 3
            ? 'Chain Range +40%, Paralyze applies Vulnerable'
            : voltaicTier === 2
              ? 'Chain Range +20%'
              : 'Need 2 [Voltaic]'
        : voltaicTier === 4
          ? '連鎖距離 +75% · [麻痺] 附加 [易傷]'
          : voltaicTier === 3
            ? '連鎖距離 +40% · [麻痺] 附加 [易傷]'
            : voltaicTier === 2
              ? '連鎖距離 +20%'
              : '需 2 個 [電弧]',
    },
    {
      tag: 'photonic',
      count: photonicCount,
      tier: photonicTier,
      summary: isEn
        ? photonicTier === 4
          ? 'Ignore 35% Res, +80% Crit Mult'
          : photonicTier === 3
            ? 'Ignore 20% Res, +45% Crit Mult'
            : photonicTier === 2
              ? 'Ignore 10% Res, +20% Crit Mult'
              : 'Need 2 [Photonic]'
        : photonicTier === 4
          ? '無視 35% 抗性 · 暴傷 +80%'
          : photonicTier === 3
            ? '無視 20% 抗性 · 暴傷 +45%'
            : photonicTier === 2
              ? '無視 10% 抗性 · 暴傷 +20%'
              : '需 2 個 [光子]',
    },
    {
      tag: 'kinetic',
      count: kineticCount,
      tier: kineticTier,
      summary: isEn
        ? kineticTier === 4
          ? '+100% Proj Speed, +30% DMG vs >70% HP'
          : kineticTier === 3
            ? '+50% Proj Speed, +30% DMG vs >70% HP'
            : kineticTier === 2
              ? '+25% Proj Speed'
              : 'Need 2 [Kinetic]'
        : kineticTier === 4
          ? '彈速 +100% · 對 70% 血以上敵傷 +30%'
          : kineticTier === 3
            ? '彈速 +50% · 對 70% 血以上敵傷 +30%'
            : kineticTier === 2
              ? '彈速 +25%'
              : '需 2 個 [動能]',
    },
    {
      tag: 'graviton',
      count: gravitonCount,
      tier: gravitonTier,
      summary: isEn
        ? gravitonTier === 4
          ? 'Field Duration +5.0s, -25% Wall DMG from Field foes'
          : gravitonTier === 3
            ? 'Field Duration +3.0s, -25% Wall DMG from Field foes'
            : gravitonTier === 2
              ? 'Field Duration +1.5s'
              : 'Need 2 [Graviton]'
        : gravitonTier === 4
          ? '力場持續 +5.0s · 力場內敵傷防線 -25%'
          : gravitonTier === 3
            ? '力場持續 +3.0s · 力場內敵傷防線 -25%'
            : gravitonTier === 2
              ? '力場持續 +1.5s'
              : '需 2 個 [引力]',
    },
    {
      tag: 'cryo',
      count: cryoCount,
      tier: cryoTier,
      summary: isEn
        ? cryoTier === 4
          ? '+25% Chill Slow, +65% Shatter DMG'
          : cryoTier === 3
            ? '+15% Chill Slow, +35% Shatter DMG'
            : cryoTier === 2
              ? '+10% Chill Slow, +15% Shatter DMG'
              : 'Need 2 [Cryo]'
        : cryoTier === 4
          ? '[寒意] 減速 +25% · 碎冰傷 +65%'
          : cryoTier === 3
            ? '[寒意] 減速 +15% · 碎冰傷 +35%'
            : cryoTier === 2
              ? '[寒意] 減速 +10% · 碎冰傷 +15%'
              : '需 2 個 [極寒]',
    },
  ];

  return {
    thermalBurnCapBonus: thermalTier === 4 ? 12 : thermalTier === 3 ? 6 : thermalTier === 2 ? 3 : 0,
    thermalKillHeal: thermalTier === 4 ? 5 : thermalTier === 3 ? 2 : 0,
    voltaicChainRangePct:
      voltaicTier === 4 ? 0.75 : voltaicTier === 3 ? 0.4 : voltaicTier === 2 ? 0.2 : 0,
    voltaicParalyzeVuln: voltaicTier >= 3,
    photonicResPen:
      photonicTier === 4 ? 0.35 : photonicTier === 3 ? 0.2 : photonicTier === 2 ? 0.1 : 0,
    photonicCritMultBonus:
      photonicTier === 4 ? 0.8 : photonicTier === 3 ? 0.45 : photonicTier === 2 ? 0.2 : 0,
    kineticProjSpeedPct:
      kineticTier === 4 ? 1.0 : kineticTier === 3 ? 0.5 : kineticTier === 2 ? 0.25 : 0,
    kineticHighHpDmgPct: kineticTier >= 3 ? 0.3 : 0,
    gravitonFieldDurationBonusSec:
      gravitonTier === 4 ? 5.0 : gravitonTier === 3 ? 3.0 : gravitonTier === 2 ? 1.5 : 0,
    gravitonFieldWallDmgReduction: gravitonTier >= 3 ? 0.25 : 0,
    cryoChillSlowBonus:
      cryoTier === 4 ? 0.25 : cryoTier === 3 ? 0.15 : cryoTier === 2 ? 0.1 : 0,
    cryoShatterDmgPct:
      cryoTier === 4 ? 0.65 : cryoTier === 3 ? 0.35 : cryoTier === 2 ? 0.15 : 0,
    milestones,
  };
}
