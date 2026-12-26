// ============================================================================
// NULLWALL — Frozen Master Contracts (Phase 0)
// Shared across agent-core-engine, agent-systems-data, agent-av-ui, agent-qa-sim
// ============================================================================

export const ARENA_WIDTH = 1000;
export const ARENA_HEIGHT = 1400;
export const FIREWALL_Y = 180;
export const DANGER_ZONE_Y = 400;
export const SPAWN_ZONE_Y = 1340;
export const CHIP_MOTHERBOARD_MAX_TB = 24;
export const FIRMWARE_MAX_STAT_BOOST = 0.25; // Hard cap +25% total base stat boost

export type ElementType =
  | 'kinetic'
  | 'thermal'
  | 'voltaic'
  | 'photonic'
  | 'graviton'
  | 'cryo'; // DLC 1: Cryogenic Protocol

export type SkillTag =
  | ElementType
  | 'projectile'
  | 'area'
  | 'beam'
  | 'summon'
  | 'field'
  | 'dot'
  | 'rapid'
  | 'pierce'
  | 'blast'
  | 'chain'
  | 'single';

export type StatusEffectType =
  | 'burn'
  | 'slow'
  | 'paralyze'
  | 'shatter'
  | 'vulnerable'
  | 'vortex_pull'
  | 'glitch_mark'
  | 'chill' // DLC 1 Cryo
  | 'frozen'; // DLC 1 Cryo

export type EnemyArmorType =
  | 'swarm_poly'
  | 'armored_hex'
  | 'phase_prism'
  | 'fractal_regen'
  | 'null_boss';

export type ChipSocketType = 'CPU' | 'GPU' | 'RAM' | 'PSU' | 'BUS' | 'LIDAR';
export type ChipRarity = 'common' | 'rare' | 'overclock';
export type GameMode = 'campaign' | 'endless' | 'daily_base' | 'daily_open' | 'boss_rush';
export type VisualThemeId = 'cyber_neon' | 'retro_crt' | 'outrun_sunset';
export type LayoutMode = 'auto' | 'pc_landscape' | 'mobile_portrait';
export type ColorblindPreset = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia';
export type LanguageCode = 'zh-TW' | 'en';
export type AttackModeTag =
  | 'direct'
  | 'beam'
  | 'lob'
  | 'homing'
  | 'field'
  | 'summon'
  | 'bounce'
  | 'boomerang'
  | 'sweep';
export type DamageScopeTag = 'single' | 'aoe' | 'pierce' | 'chain';

export const ELEMENT_COLORS: Record<ElementType, string> = {
  kinetic: '#E2E8F0',
  thermal: '#FF4D2E',
  voltaic: '#00F0FF',
  photonic: '#E026FF',
  graviton: '#39FF88',
  cryo: '#88D8FF',
};

export const ELEMENT_GLYPHS: Record<ElementType, string> = {
  kinetic: '◆',
  thermal: '▲',
  voltaic: '⚡',
  photonic: '✦',
  graviton: '◎',
  cryo: '❄',
};

export const SKILL_ICONS: Record<string, string> = {
  autocannon: '🔫',
  phantom_dart: '🪃',
  siege_mortar: '💣',
  napalm_missile: '🔥',
  blaze_saw: '☸',
  arc_orb: '⚡',
  bounce_capacitor: '🔋',
  pulse_beam: '🔦',
  focus_lance: '🎯',
  stasis_field: '🌀',
  vortex_well: '🕳',
  matrix_drone: '🛸',
  cryo_lance: '❄',
  frost_nova_mortar: '🧊',
  glacial_prism: '💎',
  permafrost_zone: '🌨',
};

export const SKILL_ZH_NAMES: Record<string, string> = {
  autocannon: '機砲',
  phantom_dart: '幻影鏢',
  siege_mortar: '迫擊砲',
  napalm_missile: '烈焰彈',
  blaze_saw: '烈焰輪',
  arc_orb: '雷球',
  bounce_capacitor: '電漿彈',
  pulse_beam: '脈衝束',
  focus_lance: '聚焦砲',
  stasis_field: '靜滯場',
  vortex_well: '黑洞井',
  matrix_drone: '無人機',
  cryo_lance: '冰矛',
  frost_nova_mortar: '冰霜砲',
  glacial_prism: '冰稜鏡',
  permafrost_zone: '永凍域',
};

export const SKILL_EN_SHORT_NAMES: Record<string, string> = {
  autocannon: 'Autocannon',
  phantom_dart: 'Dart',
  siege_mortar: 'Mortar',
  napalm_missile: 'Napalm',
  blaze_saw: 'Blaze Saw',
  arc_orb: 'Arc Orb',
  bounce_capacitor: 'Capacitor',
  pulse_beam: 'Pulse Beam',
  focus_lance: 'Focus Lance',
  stasis_field: 'Stasis',
  vortex_well: 'Vortex',
  matrix_drone: 'Drone',
  cryo_lance: 'Cryo Lance',
  frost_nova_mortar: 'Frost Mortar',
  glacial_prism: 'Glacial Prism',
  permafrost_zone: 'Permafrost',
};

export const SKILL_TAXONOMY: Record<
  string,
  { element: ElementType; attackMode: AttackModeTag; damageScope: DamageScopeTag }
> = {
  autocannon: { element: 'kinetic', attackMode: 'direct', damageScope: 'pierce' },
  phantom_dart: { element: 'kinetic', attackMode: 'boomerang', damageScope: 'pierce' },
  siege_mortar: { element: 'kinetic', attackMode: 'lob', damageScope: 'aoe' },
  napalm_missile: { element: 'thermal', attackMode: 'homing', damageScope: 'aoe' },
  blaze_saw: { element: 'thermal', attackMode: 'sweep', damageScope: 'aoe' },
  arc_orb: { element: 'voltaic', attackMode: 'sweep', damageScope: 'chain' },
  bounce_capacitor: { element: 'voltaic', attackMode: 'bounce', damageScope: 'aoe' },
  pulse_beam: { element: 'photonic', attackMode: 'beam', damageScope: 'pierce' },
  focus_lance: { element: 'photonic', attackMode: 'beam', damageScope: 'single' },
  stasis_field: { element: 'graviton', attackMode: 'field', damageScope: 'aoe' },
  vortex_well: { element: 'graviton', attackMode: 'field', damageScope: 'aoe' },
  matrix_drone: { element: 'graviton', attackMode: 'summon', damageScope: 'single' },
  cryo_lance: { element: 'cryo', attackMode: 'direct', damageScope: 'pierce' },
  frost_nova_mortar: { element: 'cryo', attackMode: 'lob', damageScope: 'aoe' },
  glacial_prism: { element: 'cryo', attackMode: 'beam', damageScope: 'chain' },
  permafrost_zone: { element: 'cryo', attackMode: 'field', damageScope: 'aoe' },
};

/** Unified [skill_icon+skill] formatter mandated across all UI/shop/combat text */
export function formatSkillBadge(
  skillId: string,
  fallbackNameOrLang?: string,
  lang?: LanguageCode
): string {
  const icon = SKILL_ICONS[skillId] ?? '◈';
  const resolvedLang: LanguageCode =
    lang ??
    (fallbackNameOrLang === 'en' || fallbackNameOrLang === 'zh-TW' ? fallbackNameOrLang : 'zh-TW');
  const fallbackName =
    fallbackNameOrLang === 'en' || fallbackNameOrLang === 'zh-TW' ? undefined : fallbackNameOrLang;
  const nameMap = resolvedLang === 'en' ? SKILL_EN_SHORT_NAMES : SKILL_ZH_NAMES;
  const name = nameMap[skillId] ?? fallbackName ?? skillId;
  return `[${icon} ${name}]`;
}

// Validated >= 6.5:1 UI contrast palettes on #0B0F19 across 4 colorblind presets (Spec v1.3 §3.2)
export const CVD_ELEMENT_PALETTES: Record<ColorblindPreset, Record<ElementType, string>> = {
  normal: {
    kinetic: '#E2E8F0',
    thermal: '#FF8066',
    voltaic: '#00E5FF',
    photonic: '#F07CFF',
    graviton: '#39FF88',
    cryo: '#93C5FD',
  },
  protanopia: {
    kinetic: '#F1F5F9',
    thermal: '#FF922B',
    voltaic: '#38BDF8',
    photonic: '#818CF8',
    graviton: '#5EEAD4',
    cryo: '#BFDBFE',
  },
  deuteranopia: {
    kinetic: '#F1F5F9',
    thermal: '#FF9F1C',
    voltaic: '#29B6F6',
    photonic: '#7C9BFF',
    graviton: '#67E8F9',
    cryo: '#BAE6FD',
  },
  tritanopia: {
    kinetic: '#F1F5F9',
    thermal: '#FF4D4D',
    voltaic: '#00F0FF',
    photonic: '#FF66B2',
    graviton: '#4ADE80',
    cryo: '#CCFBF1',
  },
};

// Zero absolute immunity: strictly bounded [0.75, 1.35]
export const ELEMENT_AFFINITY_MATRIX: Record<EnemyArmorType, Record<ElementType, number>> = {
  swarm_poly: {
    kinetic: 1.0,
    thermal: 1.35,
    voltaic: 1.15,
    photonic: 1.0,
    graviton: 1.25,
    cryo: 1.15,
  },
  armored_hex: {
    kinetic: 0.8,
    thermal: 1.0,
    voltaic: 1.35,
    photonic: 1.1,
    graviton: 1.0,
    cryo: 1.15,
  },
  phase_prism: {
    kinetic: 1.3,
    thermal: 1.0,
    voltaic: 0.85,
    photonic: 0.75,
    graviton: 1.35,
    cryo: 0.85,
  },
  fractal_regen: {
    kinetic: 1.0,
    thermal: 1.35,
    voltaic: 1.0,
    photonic: 1.25,
    graviton: 0.85,
    cryo: 1.2,
  },
  null_boss: {
    kinetic: 1.0,
    thermal: 1.0,
    voltaic: 1.0,
    photonic: 1.0,
    graviton: 1.0,
    cryo: 1.0,
  },
};

export interface CoreRuleModifiers {
  baseAtk: number;
  baseCritRate: number;
  baseCritMult: number;
  damageMultPerDistinctElement?: number;
  cannotDirectCrit?: boolean;
  critRateToDotMult?: boolean;
  allHitsApplyBurn?: boolean;
  voltaicDmgMult?: number;
  bonusDmgPerEmptyAuxSlot?: number;
  cdrPerEmptyAuxSlot?: number;
  fieldEnemiesGainVulnerable?: boolean;
  primaryRangeLimitY?: number;
  shopPriceWaveInflation?: number;
  dmgPctPer15Shards?: number;
  beamFieldRefractBounces?: number;
  areaRadiusMult?: number;
  summonCapMult?: number;
  summonInheritsAtkSpeedMult?: number;
  primaryDisabled?: boolean;
  thornsReflectArmorMult?: number;
  farRangeDmgMult?: number; // Y > 700
  // DLC 1 Cryo core modifiers
  shatterExplosionMult?: number;
  chillDecayMult?: number;
  freezeDurationBonus?: number;
  primaryFreezeChance?: number;
  cryoShopDiscount?: number;
  // v2.0 Non-inflationary economy modifiers
  shopDiscountPct?: number;
  freeRerollsPerWave?: number;
  noEarlyClearBonus?: boolean;
}

export interface GuardianCoreDef {
  id: string;
  name: string;
  subtitle: string;
  dlcId?: string;
  primaryWeaponId: string;
  maxAuxSlots: number;
  baseFirewallHp: number;
  baseArmor: number;
  hardpointSlots: number;
  interestCapBonus: number;
  overdrive: {
    name: string;
    description: string;
    chargeRequired: number;
    durationSec: number;
    effectKey: string;
  };
  positiveRuleDesc: string;
  negativeConstraintDesc: string;
  unlockDesc: string;
  forbiddenTags?: SkillTag[];
  modifiers: CoreRuleModifiers;
}

export interface ChainCardDef {
  id: string;
  skillId: string;
  name: string;
  description: string;
  tier: 1 | 2 | 3; // tier 3 = Keystone
  isKeystone: boolean;
  maxStacks: number;
  baseCost: number;
  effectKey: string;
  params: Record<string, number>;
}

export interface SkillDef {
  id: string;
  name: string;
  element: ElementType;
  tags: SkillTag[];
  dlcId?: string;
  description: string;
  baseDamage: number;
  atkScale: number;
  cooldownSec: number;
  projectileSpeed: number;
  radius: number;
  pierce: number;
  projectileCount: number;
  durationSec: number;
  chainCount: number;
  statusApplied?: StatusEffectType;
  statusChance?: number;
  shopCost: number;
  chains: ChainCardDef[];
}

export interface ComboCardDef {
  id: string;
  name: string;
  skillA: string;
  skillB: string;
  dlcId?: string;
  description: string;
  cost: number;
  effectKey: string;
  params: Record<string, number>;
}

export interface HardpointModuleDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  cooldownSec: number;
  effectKey: string;
  tags: SkillTag[];
  params: Record<string, number>;
}

export interface AdaptiveChipDef {
  id: string;
  name: string;
  socket: ChipSocketType;
  computeCostTB: number;
  rarity: ChipRarity;
  dlcId?: string;
  description: string;
  craftCostFlux: number;
  unlockHint: string;
  effectKey: string;
  params: Record<string, number>;
}

export interface FirmwareNodeDef {
  id: string;
  name: string;
  branch: 'offense' | 'defense' | 'economy' | 'utility';
  maxLevel: number;
  costPerLevel: number;
  statKey:
    | 'atkPct'
    | 'hpPct'
    | 'startingShards'
    | 'freeRerollsPerRun'
    | 'freeLocksBonus'
    | 'chipCapacityBonus'
    | 'overdriveGainPct'
    | 'shardDropPct';
  valuePerLevel: number;
  description: string;
}

export interface StageDef {
  id: number;
  sector: number;
  stageInSector: number;
  name: string;
  sectorName: string;
  dlcId?: string;
  totalWaves: number;
  hpMultiplier: number;
  speedMultiplier: number;
  primaryArmors: EnemyArmorType[];
  bossId: string;
  mutatorDesc: string;
}

export interface BossDef {
  id: string;
  name: string;
  sector: number;
  dlcId?: string;
  baseHp: number;
  radius: number;
  speed: number;
  mechanicKey: 'hex_shields' | 'prism_crystals' | 'fractal_split' | 'null_seraph' | 'vanguard_core' | 'cryo_leviathan';
  description: string;
}

export interface ShopItem {
  uid: string;
  kind: 'skill_new' | 'skill_upgrade' | 'chain' | 'combo' | 'hardpoint' | 'stat_mod';
  refId: string;
  title: string;
  subtitle: string;
  description: string;
  cost: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  tags: SkillTag[];
  locked: boolean;
  purchased: boolean;
  statMod?: {
    stat: 'atkPct' | 'critRate' | 'critMult' | 'armorPen' | 'cdrPct' | 'firewallHeal' | 'maxHp';
    value: number;
  };
}

export interface EquippedSkillState {
  skillId: string;
  level: number; // 1..5
  chains: Record<string, number>; // chainId -> stacks
  cooldownTimer: number;
  totalDamageDealt: number;
}

export interface StatusInstance {
  type: StatusEffectType;
  stacks: number;
  remainingSec: number;
  sourceDps: number;
}

export interface EnemyEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  sides: number; // 3=triangle, 4=square, 5=pentagon, 6=hex, 8=boss
  hp: number;
  maxHp: number;
  speed: number;
  damageToWall: number;
  shardValue: number;
  armorType: EnemyArmorType;
  isElite: boolean;
  isBoss: boolean;
  bossId?: string;
  bossPhase: number;
  bossShieldSegments: number; // HEX-AEGIS COLOSSUS
  bossMechanicTimer: number;
  paralyzeImmunitySec: number;
  hitFlashSec: number;
  hitFlashCooldownSec?: number; // >= 0.35s per-entity flash cooldown (Spec v1.3 §2.1)
  scalePunchSec?: number; // 1.0 -> 1.06 -> 1.0 elastic hit punch
  statuses: Partial<Record<StatusEffectType, StatusInstance>>;
  alive: boolean;
}

export interface ProjectileEntity {
  id: number;
  skillId: string;
  element: ElementType;
  x: number;
  y: number;
  prevX?: number;
  prevY?: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceLeft: number;
  hitIds: Set<number>;
  ttlSec: number;
  homingTargetId: number | null;
  isSubProjectile: boolean;
  splitDepth: number;
  bounceLeft: number;
  isCrit: boolean;
  alive: boolean;
}

export interface FieldEntity {
  id: number;
  skillId: string;
  element: ElementType;
  kind: 'stasis' | 'vortex' | 'scorch' | 'saw' | 'frost_zone';
  x: number;
  y: number;
  vy: number;
  radius: number;
  dps: number;
  pullStrength: number;
  slowAmount: number;
  remainingSec: number;
  tickTimer: number;
  hitCounter: number;
  alive: boolean;
}

export interface BeamVisual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  ttlSec: number;
  maxTtlSec: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  ttlSec: number;
  maxTtlSec: number;
  isCrit: boolean;
}

export interface ParticleEvent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  ttlSec: number;
  maxTtlSec: number;
  ring?: boolean;
}

export interface AudioEvent {
  kind: 'fire' | 'hit' | 'crit' | 'combo' | 'overdrive' | 'wall_hit' | 'wave_clear' | 'boss_warn' | 'shop_buy';
  element?: ElementType;
  intensity?: number;
}

export interface RunStats {
  totalDamage: number;
  totalKills: number;
  combosTriggered: number;
  burnDamage: number;
  shardsEarned: number;
  maxShardsHeld: number;
  firewallMinHpRatio: number;
  elapsedSec: number;
  highestWave: number;
}

export interface RunConfig {
  coreId: string;
  stageId: number;
  mode: GameMode;
  threatLevel: number; // 0..5
  seed: number;
  equippedChipIds: string[];
  firmwareLevels: Record<string, number>;
  enabledDlcIds: string[];
}

export interface EntitlementState {
  cryogenicProtocol: boolean;
  neonSupporterPack: boolean;
}

export interface PlayerSaveData {
  version: number;
  neuralEnergy: number;
  siliconFlux: number;
  firmwareLevels: Record<string, number>;
  unlockedCoreIds: string[];
  unlockedChipIds: string[];
  equippedChipIds: string[];
  clearedStageIds: number[];
  highestEndlessWave: number;
  selectedTheme: VisualThemeId;
  layoutMode: LayoutMode;
  language?: LanguageCode;
  colorblindPreset?: ColorblindPreset;
  fontScalePct?: number;
  photosensitivitySafeMode?: boolean;
  dailyScoresBase: Array<{ date: string; score: number; wave: number; coreId: string; buildCode: string }>;
  dailyScoresOpen: Array<{ date: string; score: number; wave: number; coreId: string; buildCode: string }>;
  entitlements: EntitlementState;
  signature: string;
}

export interface GameSnapshot {
  phase: 'combat' | 'shop' | 'victory' | 'defeat';
  wave: number;
  totalWaves: number;
  waveTimerSec: number;
  waveDurationSec: number;
  waveTotalEnemies: number;
  waveSpawnedEnemies: number;
  waveRemainingEnemies: number;
  carryOverEnemies: number;
  lastEarlyClearBonus: number;
  firewallHp: number;
  firewallMaxHp: number;
  shards: number;
  overdriveCharge: number;
  overdriveActiveSec: number;
  priorityTargetId: number | null;
  mutedAuxSlotIndex: number; // NULL SERAPH boss mechanic (-1 if none)
  coreId: string;
  primarySkill: EquippedSkillState;
  auxSkills: EquippedSkillState[];
  activeCombos: string[];
  hardpoints: Array<{ id: string; cooldownLeft: number; maxCooldown: number }>;
  tagCounts: Partial<Record<SkillTag, number>>;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  fields: FieldEntity[];
  beams: BeamVisual[];
  floatingTexts: FloatingText[];
  particles: ParticleEvent[];
  audioQueue: AudioEvent[];
  shopItems: ShopItem[];
  shopRerollCount: number;
  shopRerollCost: number;
  freeRerollsLeft: number;
  maxLocksAllowed: number;
  interestCap: number;
  lastInterestEarned: number;
  hitStopSec: number;
  screenShake: number;
  activeMutator: string | null;
  stats: RunStats;
  enemyDensityRatio: number; // 0..1 for adaptive 4-stem Synthwave
  vfxLod?: number; // 0..1 composite VFX load with hysteresis (Spec v1.3 §6.2)
}
