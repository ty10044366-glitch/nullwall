import {
  SKILL_EN_SHORT_NAMES,
  SKILL_ICONS,
  SKILL_ZH_NAMES,
  type ChipRarity,
  type ChipSocketType,
  type EnemyArmorType,
  type FirmwareNodeDef,
  type LanguageCode,
} from '../types/contracts.ts';
import { formatSkillBadge, getArmorIntel, t } from './i18n.ts';

export { formatSkillBadge };

export interface LocalizedCore {
  name: string;
  subtitle: string;
  overdriveName: string;
  overdriveDesc: string;
  positiveRule: string;
  negativeConstraint: string;
  unlockDesc: string;
}

export interface LocalizedSkill {
  name: string;
  shortName: string;
  badge: string;
  description: string;
}

export interface LocalizedChain {
  name: string;
  description: string;
}

export interface LocalizedCombo {
  name: string;
  description: string;
}

export interface LocalizedHardpoint {
  name: string;
  description: string;
}

export interface LocalizedChip {
  name: string;
  description: string;
  unlockHint: string;
  socketLabel: string;
  rarityLabel: string;
}

export interface LocalizedFirmware {
  name: string;
  description: string;
  branchLabel: string;
}

export interface LocalizedStage {
  name: string;
  sectorName: string;
  mutatorDesc: string;
}

export interface LocalizedBoss {
  name: string;
  description: string;
  phases: readonly string[];
}

export interface LocalizedMutator {
  name: string;
  description: string;
}

export interface LocalizedStatMod {
  title: string;
  description: string;
}

// ============================================================================
// 1. All 12 Guardian Cores (8 Base + 4 DLC 1 Cryo)
// ============================================================================
const CORES_LOC: Record<string, Record<LanguageCode, LocalizedCore>> = {
  aegis_01: {
    'zh-TW': {
      name: 'AEGIS-01',
      subtitle: '均衡型',
      overdriveName: '彈幕協議',
      overdriveDesc: '6s 全武器攻速 +80% · 穿透 +1',
      positiveRule: '每種不同元素傷 +10% · 防線模組槽 3',
      negativeConstraint: '無負面限制',
      unlockDesc: '預設解鎖',
    },
    en: {
      name: 'AEGIS-01',
      subtitle: 'Balanced',
      overdriveName: 'Barrage Protocol',
      overdriveDesc: '6s: All weapons +80% fire rate, +1 pierce',
      positiveRule: '+10% DMG per distinct element · 3 Hardpoint slots',
      negativeConstraint: 'No negative constraints',
      unlockDesc: 'Unlocked by default',
    },
  },
  pyroclast_x: {
    'zh-TW': {
      name: 'PYROCLAST-X',
      subtitle: '爆燃型',
      overdriveName: '熱壓清場',
      overdriveDesc: '引爆全場 [燃燒] 300% 剩餘傷害',
      positiveRule: '直擊附加 [燃燒] +1 層 · 暴擊率轉持續傷害倍率',
      negativeConstraint: '無法直接暴擊 · [電弧] 傷害 -30%',
      unlockDesc: '單局造成 50,000 燃燒傷害',
    },
    en: {
      name: 'PYROCLAST-X',
      subtitle: 'Pyro Detonator',
      overdriveName: 'Thermobaric Purge',
      overdriveDesc: 'Detonates all [Burn] stacks for 300% remaining DMG',
      positiveRule: 'Hits apply +1 [Burn] · Crit Rate converts to DoT multiplier',
      negativeConstraint: 'Cannot direct crit · [Voltaic] DMG -30%',
      unlockDesc: 'Deal 50,000 Burn damage in one run',
    },
  },
  monolith_1: {
    'zh-TW': {
      name: 'MONOLITH-1',
      subtitle: '孤峰型',
      overdriveName: '攻城校準',
      overdriveDesc: '寬幅貫穿巨砲 1500% 傷害',
      positiveRule: '每空 1 副槽 [🎯 聚焦砲] 傷 +95% · 冷卻 -20%',
      negativeConstraint: '副技能槽上限 1',
      unlockDesc: '副槽不超過 2 通關戰區 1',
    },
    en: {
      name: 'MONOLITH-1',
      subtitle: 'Solo Apex',
      overdriveName: 'Siege Calibration',
      overdriveDesc: 'Wide piercing rail beam for 1500% DMG',
      positiveRule: 'Per empty Aux slot: [🎯 Focus Lance] +95% DMG, -20% CD',
      negativeConstraint: 'Max Aux slots capped at 1',
      unlockDesc: 'Clear Sector 1 with <= 2 Aux slots',
    },
  },
  singularity_9: {
    'zh-TW': {
      name: 'SINGULARITY-9',
      subtitle: '力場型',
      overdriveName: '事件視界',
      overdriveDesc: '力場範圍 +50% · 全敵向中央牽引 3s',
      positiveRule: '副槽上限 5 · 力場內每秒疊加 [易傷]',
      negativeConstraint: '主武限近中距 · 禁買 [投射] 技能',
      unlockDesc: '同時維持 6 個力場',
    },
    en: {
      name: 'SINGULARITY-9',
      subtitle: 'Field Control',
      overdriveName: 'Event Horizon',
      overdriveDesc: 'Field radius +50% · Pulls all foes inward for 3s',
      positiveRule: '5 Aux slots · Enemies in fields gain [Vulnerable] each second',
      negativeConstraint: 'Short-mid primary range · [Projectile] skills forbidden',
      unlockDesc: 'Maintain 6 active fields simultaneously',
    },
  },
  broker_77: {
    'zh-TW': {
      name: 'BROKER-77',
      subtitle: '精算型',
      overdriveName: '惡意併購',
      overdriveDesc: '6s 全武器暴擊率 +35% · 攻速 +40%',
      positiveRule: '商店全品項 -15% · 每波首次刷新免費',
      negativeConstraint: '副槽上限 3 · 無早清獎金',
      unlockDesc: '單局購買 15 件商店品項',
    },
    en: {
      name: 'BROKER-77',
      subtitle: 'Market Speculator',
      overdriveName: 'Hostile Takeover',
      overdriveDesc: '6s: All weapons +35% Crit Rate, +40% fire rate',
      positiveRule: 'All shop items -15% cost · 1 free reroll per wave',
      negativeConstraint: 'Max 3 Aux slots · No early-clear bonus',
      unlockDesc: 'Purchase 15 shop items in one run',
    },
  },
  prism_arc: {
    'zh-TW': {
      name: 'PRISM-ARC',
      subtitle: '折射型',
      overdriveName: '萬花筒',
      overdriveDesc: '7s 中央母稜鏡分裂 5 道掃射光束',
      positiveRule: '[光束] 與 [電弧] 穿過力場折射 +2 次',
      negativeConstraint: '爆炸半徑 -40% · 防線護盾 -25%',
      unlockDesc: '觸發任一 [光子] 跨技連攜',
    },
    en: {
      name: 'PRISM-ARC',
      subtitle: 'Beam Refractor',
      overdriveName: 'Kaleidoscope',
      overdriveDesc: '7s: Central prism splits 5 sweeping laser beams',
      positiveRule: '[Beam] & [Voltaic] refract +2 times through fields',
      negativeConstraint: 'Blast radius -40% · Wall HP -25%',
      unlockDesc: 'Trigger any [Photonic] Combo',
    },
  },
  swarmhost_7: {
    'zh-TW': {
      name: 'SWARMHOST-7',
      subtitle: '母艦型',
      overdriveName: '全機出擊',
      overdriveDesc: '召喚 6 架突擊機撞擊並附加 [碎甲]',
      positiveRule: '[召喚] 上限 2× · 繼承 150% 攻速',
      negativeConstraint: '本體無法直射 · 100% 依賴副武與機群',
      unlockDesc: '擊敗戰區 3 首領',
    },
    en: {
      name: 'SWARMHOST-7',
      subtitle: 'Carrier Command',
      overdriveName: 'Scramble All',
      overdriveDesc: 'Launches 6 strike drones inflicting [Shatter]',
      positiveRule: '[Summon] cap 2x · Summons inherit 150% fire rate',
      negativeConstraint: 'Primary turret disabled · 100% Aux & drone reliant',
      unlockDesc: 'Defeat Sector 3 Boss',
    },
  },
  bastion_zero: {
    'zh-TW': {
      name: 'BASTION-ZERO',
      subtitle: '反甲型',
      overdriveName: '要塞震波',
      overdriveDesc: '耗 30% 護盾發動全場震波 · 無敵 3s',
      positiveRule: '防線護盾 +100% · 受擊反彈 650% 裝甲彈幕',
      negativeConstraint: '遠距區域傷害 -20%',
      unlockDesc: '防線護盾不低於 80% 通關戰區 2',
    },
    en: {
      name: 'BASTION-ZERO',
      subtitle: 'Fortress Thorns',
      overdriveName: 'Aegis Slam',
      overdriveDesc: 'Spends 30% Wall HP for full-arena shockwave · 3s invuln',
      positiveRule: 'Wall HP +100% · Wall hits reflect 650% Armor barrage',
      negativeConstraint: 'Far-range (Y > 700) DMG -20%',
      unlockDesc: 'Clear Sector 2 with >= 80% Wall HP',
    },
  },
  glacier_0: {
    'zh-TW': {
      name: 'GLACIER-0',
      subtitle: '冰原堡壘型',
      overdriveName: '瞬凍封鎖',
      overdriveDesc: '凍結全場非首領 3s · 首領滿層 [寒意] 6s',
      positiveRule: '[寒意] 衰減慢 60% · [凍結] 延長 +0.8s',
      negativeConstraint: '基礎暴傷降至 1.35× · 偏重控場輸出',
      unlockDesc: '極寒協議 (DLC 1) 內含',
    },
    en: {
      name: 'GLACIER-0',
      subtitle: 'Cryo Bulwark',
      overdriveName: 'Flash Freeze',
      overdriveDesc: 'Freezes all non-bosses 3s · Max [Chill] on bosses 6s',
      positiveRule: '[Chill] decays 60% slower · [Frozen] lasts +0.8s',
      negativeConstraint: 'Base Crit Mult reduced to 1.35x',
      unlockDesc: 'Included with DLC 1: Cryogenic Protocol',
    },
  },
  shatterpoint: {
    'zh-TW': {
      name: 'SHATTERPOINT',
      subtitle: '脆裂連鎖型',
      overdriveName: '碎裂共鳴',
      overdriveDesc: '6s 命中 [寒意] 或 [凍結] 敵立即觸發脆裂爆破',
      positiveRule: '[凍結] 碎裂爆破傷 +65% 並連鎖擴散 [寒意]',
      negativeConstraint: '防線護盾 -8% · 非 [極寒] 範圍 -15%',
      unlockDesc: '極寒協議 (DLC 1) 內含',
    },
    en: {
      name: 'SHATTERPOINT',
      subtitle: 'Brittle Striker',
      overdriveName: 'Fracture Resonance',
      overdriveDesc: '6s: Hits on [Chill]/[Frozen] foes trigger brittle shatter blasts',
      positiveRule: '[Frozen] shatter blasts +65% DMG and spread [Chill]',
      negativeConstraint: 'Wall HP -8% · Non-[Cryo] AOE radius -15%',
      unlockDesc: 'Included with DLC 1: Cryogenic Protocol',
    },
  },
  permafrost_v: {
    'zh-TW': {
      name: 'PERMAFROST-V',
      subtitle: '極寒砲兵型',
      overdriveName: '冰河轟炸',
      overdriveDesc: '5s 連續空投 8 發極寒迫擊砲並凍結落點',
      positiveRule: '主武直接 [凍結] 率 +28% · 防線模組槽 3',
      negativeConstraint: '遠距區域傷害 -20%',
      unlockDesc: '極寒協議 (DLC 1) 內含',
    },
    en: {
      name: 'PERMAFROST-V',
      subtitle: 'Cryo Artillery',
      overdriveName: 'Glacial Bombardment',
      overdriveDesc: '5s: Drops 8 cryo barrages freezing impact zones',
      positiveRule: 'Primary +28% direct [Frozen] chance · 3 Hardpoint slots',
      negativeConstraint: 'Far-range (Y > 700) DMG -20%',
      unlockDesc: 'Included with DLC 1: Cryogenic Protocol',
    },
  },
  absolute_zero: {
    'zh-TW': {
      name: 'ABSOLUTE-ZERO',
      subtitle: '零度稜鏡型',
      overdriveName: '零度奇點',
      overdriveDesc: '6s 鎖定敵速至 25% · [極寒] 光束額外折射 +2',
      positiveRule: '[極寒] 商品 -15% 價格 · 碎裂爆破傷 +25%',
      negativeConstraint: '防線護盾 -12% · 非 [極寒] 商品每波漲 10%',
      unlockDesc: '極寒協議 (DLC 1) 內含',
    },
    en: {
      name: 'ABSOLUTE-ZERO',
      subtitle: 'Kelvin Prism',
      overdriveName: 'Kelvin Singularity',
      overdriveDesc: '6s: Caps enemy speed at 25% · [Cryo] beams refract +2',
      positiveRule: '[Cryo] shop items -15% cost · Shatter blasts +25% DMG',
      negativeConstraint: 'Wall HP -12% · Non-[Cryo] shop cost +10%/wave',
      unlockDesc: 'Included with DLC 1: Cryogenic Protocol',
    },
  },
};

// ============================================================================
// 2. All 16 Skills (12 Base + 4 DLC 1 Cryo)
// ============================================================================
const SKILLS_LOC: Record<string, Record<LanguageCode, { name: string; description: string }>> = {
  autocannon: {
    'zh-TW': { name: '雙聯機砲', description: '高速雙管穿甲彈幕，穩定附加 [碎甲]' },
    en: { name: 'Autocannon', description: 'High-rate twin armor-piercing slugs applying [Shatter]' },
  },
  phantom_dart: {
    'zh-TW': { name: '幻影迴旋鏢', description: '貫穿並折返敵陣的追蹤迴旋飛鏢' },
    en: { name: 'Phantom Dart', description: 'Homing boomerang darts piercing and returning through foes' },
  },
  siege_mortar: {
    'zh-TW': { name: '重型迫擊砲', description: '拋物線重砲轟擊，造成大幅擊退與 [碎甲]' },
    en: { name: 'Siege Mortar', description: 'Heavy artillery shell causing strong knockback and [Shatter]' },
  },
  napalm_missile: {
    'zh-TW': { name: '烈焰導彈', description: '追蹤燃燒導彈，引爆集群並疊加 [燃燒]' },
    en: { name: 'Napalm Missile', description: 'Guided incendiary missiles igniting clusters with [Burn]' },
  },
  blaze_saw: {
    'zh-TW': { name: '烈焰火輪', description: '緩速推進的高熱旋轉鋸輪，持續切割並點燃敵群' },
    en: { name: 'Blaze Saw', description: 'Slow-advancing superheated rotary blades shredding crowds' },
  },
  arc_orb: {
    'zh-TW': { name: '高壓雷球', description: '緩速貫穿電漿球體，對周圍連鎖放電並 [麻痺]' },
    en: { name: 'Arc Orb', description: 'Slow piercing lightning sphere chaining arcs and [Paralyze]' },
  },
  bounce_capacitor: {
    'zh-TW': { name: '彈射電漿彈', description: '於敵群間彈跳 3 次並釋放電磁震波' },
    en: { name: 'Bounce Capacitor', description: 'Plasma bomb bouncing 3 times with EMP rings on impact' },
  },
  pulse_beam: {
    'zh-TW': { name: '脈衝光束', description: '瞬間貫穿全場的光子雷射，附加 [易傷]' },
    en: { name: 'Pulse Beam', description: 'Instant full-arena piercing laser applying [Vulnerable]' },
  },
  focus_lance: {
    'zh-TW': { name: '聚焦光矛', description: '鎖定高威脅目標，持續照射使輸出指數攀升' },
    en: { name: 'Focus Lance', description: 'Locks onto priority targets with ramping photonic beam output' },
  },
  stasis_field: {
    'zh-TW': { name: '靜滯力場', description: '部署圓形時空扭曲區，大幅 [減速] 並干擾敵軍' },
    en: { name: 'Stasis Field', description: 'Deploys circular distortion zone heavily applying [Slow]' },
  },
  vortex_well: {
    'zh-TW': { name: '黑洞引力井', description: '生成引力奇點向心牽引敵軍並瓦解護甲' },
    en: { name: 'Vortex Well', description: 'Gravity singularity pulling enemies inward and shredding armor' },
  },
  matrix_drone: {
    'zh-TW': { name: '矩陣無人機', description: '自主巡航戰術機群，速射並附加 [故障標記]' },
    en: { name: 'Matrix Drone', description: 'Autonomous drone squad firing rapid bolts with [Glitch Mark]' },
  },
  cryo_lance: {
    'zh-TW': { name: '極寒冰矛', description: '高速貫穿冰晶長矛，快速堆疊 [寒意]' },
    en: { name: 'Cryo Lance', description: 'High-velocity piercing ice spears stacking [Chill]' },
  },
  frost_nova_mortar: {
    'zh-TW': { name: '冰霜迫擊砲', description: '拋射液態氮彈罐，爆裂釋放 [凍結] 衝擊波' },
    en: { name: 'Frost Nova Mortar', description: 'Lobbed cryo canister bursting into a [Frozen] shockwave' },
  },
  glacial_prism: {
    'zh-TW': { name: '冰晶稜鏡', description: '於受寒目標間連續折射的冰晶光線' },
    en: { name: 'Glacial Prism', description: 'Crystalline frost ray refracting across chilled targets' },
  },
  permafrost_zone: {
    'zh-TW': { name: '永凍領域', description: '投射絕對零度力場，持續疊加 [寒意] 直至 [凍結]' },
    en: { name: 'Permafrost Zone', description: 'Sub-zero field stacking [Chill] until enemies freeze solid' },
  },
};

// ============================================================================
// 3. All 96 Chain Cards (72 Base + 24 DLC 1 Cryo)
// Minimalist Trigger -> Value format, ZERO repeated [skill_icon+skill] badges
// ============================================================================
const CHAINS_LOC: Record<string, Record<LanguageCode, LocalizedChain>> = {
  // Autocannon (6)
  ac_spool_up: {
    'zh-TW': { name: '高速輪轉', description: '攻速 +22%' },
    en: { name: 'Rotary Spool-Up', description: 'Fire rate +22%' },
  },
  ac_twin_feed: {
    'zh-TW': { name: '雙路供彈', description: '每次齊射彈數 +1' },
    en: { name: 'Expanded Feed Chute', description: '+1 projectile per volley' },
  },
  ac_depleted_core: {
    'zh-TW': { name: '貧鈾穿甲彈', description: '基礎傷 +18% · [碎甲] 率 +20%' },
    en: { name: 'Depleted Slugs', description: 'Base DMG +18% · [Shatter] chance +20%' },
  },
  ac_pierce_split: {
    'zh-TW': { name: '破片被甲', description: '穿透 +2 · 貫穿命中分裂 2 枚 45% 破片' },
    en: { name: 'Fragmentation Jackets', description: 'Pierce +2 · Pierced hits split 2 shrapnel (45% DMG)' },
  },
  ac_kinetic_ricochet: {
    'zh-TW': { name: '動能跳彈', description: '彈體於鄰近敵軍間彈射 +2 次' },
    en: { name: 'Kinetic Ricochet', description: 'Slugs bounce +2 times between nearby foes' },
  },
  ac_keystone_grenade: {
    'zh-TW': { name: '微型榴彈齊射', description: '每 8 發射出 260% 範圍微型榴彈並附 2 層 [碎甲]' },
    en: { name: 'Micro-Shell Salvo', description: 'Every 8th shot fires a 260% AOE grenade (+2 [Shatter])' },
  },

  // Phantom Dart (6)
  pd_deep_pierce: {
    'zh-TW': { name: '單分子刃', description: '穿透 +3 · 彈速 +15%' },
    en: { name: 'Monomolecular Edge', description: 'Pierce +3 · Projectile speed +15%' },
  },
  pd_fan_throw: {
    'zh-TW': { name: '雙翼扇投', description: '每次投擲飛鏢 +1' },
    en: { name: 'Twin Fan Release', description: '+1 dart thrown per cycle' },
  },
  pd_crit_edge: {
    'zh-TW': { name: '精密陀螺', description: '暴擊率 +15% · 暴傷 +25%' },
    en: { name: 'Precision Gyro', description: 'Crit Rate +15% · Crit DMG +25%' },
  },
  pd_afterimage: {
    'zh-TW': { name: '殘影切割', description: '折返軌跡殘留 55% 額外切割傷' },
    en: { name: 'Afterimage Trail', description: 'Return path leaves slicing wakes (55% bonus DMG)' },
  },
  pd_wall_rebound: {
    'zh-TW': { name: '向量反彈', description: '於邊界與敵軍間反彈 +2 次' },
    en: { name: 'Vector Rebound', description: 'Rebounds +2 times off borders and foes' },
  },
  pd_keystone_crit_clone: {
    'zh-TW': { name: '幽影分裂', description: '每次暴擊就地複製 1 枚 70% 傷子飛鏢 [上限 2層]' },
    en: { name: 'Spectral Mitosis', description: 'Crits duplicate a 70% DMG sub-dart on the spot [CAP 2]' },
  },

  // Siege Mortar (6)
  sm_wide_blast: {
    'zh-TW': { name: '震盪彈頭', description: '爆炸半徑 +25% · 擊退 +20%' },
    en: { name: 'Concussive Warhead', description: 'Blast radius +25% · Knockback +20%' },
  },
  sm_autoloader: {
    'zh-TW': { name: '氣壓裝填機', description: '冷卻 -18%' },
    en: { name: 'Pneumatic Autoloader', description: 'Cooldown -18%' },
  },
  sm_shatter_payload: {
    'zh-TW': { name: '破甲裝藥', description: '傷害 +25% · 額外附加 2 層 [碎甲]' },
    en: { name: 'Armor-Cracking Shell', description: 'DMG +25% · Applies +2 [Shatter] stacks' },
  },
  sm_cluster_bombs: {
    'zh-TW': { name: '集束子彈藥', description: '引爆散射 4 枚 45% 傷次級子彈' },
    en: { name: 'Cluster Munitions', description: 'Scatters 4 sub-munitions (45% DMG each)' },
  },
  sm_crater_mines: {
    'zh-TW': { name: '彈坑雷區', description: '留下 4s 持續爆破灼熱雷區' },
    en: { name: 'Crater Proximity Mines', description: 'Leaves a 4s scorched minefield dealing DoT' },
  },
  sm_keystone_execute: {
    'zh-TW': { name: '地殼處決', description: '核心命中 [碎甲] 目標 → 300% 處決震波' },
    en: { name: 'Tectonic Execution', description: 'Center hits on [Shatter] foes unleash 300% shockwave' },
  },

  // Napalm Missile (6)
  nm_salvo_pod: {
    'zh-TW': { name: '擴充飛彈莢', description: '每次齊射導彈 +2' },
    en: { name: 'Micro-Pod Expansion', description: '+2 missiles per volley' },
  },
  nm_white_phosphorus: {
    'zh-TW': { name: '白磷凝膠', description: '[燃燒] 傷害 +35% · 命中額外 +1 層' },
    en: { name: 'White Phosphorus Gel', description: '[Burn] DoT +35% · +1 [Burn] stack per hit' },
  },
  nm_blast_radius: {
    'zh-TW': { name: '油氣擴散', description: '爆炸半徑 +25%' },
    en: { name: 'Fuel-Air Dispersal', description: 'Explosion radius +25%' },
  },
  nm_ember_burst: {
    'zh-TW': { name: '餘燼連鎖', description: '擊殺 [燃燒] 敵 → 發射 2 枚 55% 追蹤小火球' },
    en: { name: 'Combustion Cascade', description: 'Killing [Burn] foes launches 2 homing fireballs (55%)' },
  },
  nm_rapid_rack: {
    'zh-TW': { name: '過熱發射架', description: '冷卻 -20% · 彈速 +20%' },
    en: { name: 'Overheated Launch Rack', description: 'Cooldown -20% · Missile speed +20%' },
  },
  nm_keystone_scorch_sea: {
    'zh-TW': { name: '焦土火海', description: '落點點燃 5s 持續火海，不斷疊加 [燃燒]' },
    en: { name: 'Scorched Earth Sea', description: 'Impacts ignite 5s napalm pools stacking [Burn]' },
  },

  // Blaze Saw (6)
  bs_giant_blade: {
    'zh-TW': { name: '巨型鋸緣', description: '鋸輪半徑 +30% · 持續 +1.5s' },
    en: { name: 'Oversized Rim', description: 'Blade radius +30% · Duration +1.5s' },
  },
  bs_serrated_heat: {
    'zh-TW': { name: '電漿鋸齒', description: '切割傷害 +25% · [燃燒] 率 +25%' },
    en: { name: 'Serrated Plasma Teeth', description: 'Tick DMG +25% · [Burn] chance +25%' },
  },
  bs_twin_track: {
    'zh-TW': { name: '雙軌交叉', description: '每次額外發射 +1 枚交叉火輪' },
    en: { name: 'Dual-Track Deployment', description: '+1 saw launched in intersecting cross path' },
  },
  bs_overclock_rpm: {
    'zh-TW': { name: '超頻轉速', description: '切割頻率 +35%' },
    en: { name: 'High-RPM Shredder', description: 'Cut tick frequency +35%' },
  },
  bs_magnetic_hover: {
    'zh-TW': { name: '磁浮滯留', description: '於密集敵群自動減速滯留 · 傷害 +20%' },
    en: { name: 'Mag-Lock Hover', description: 'Slows inside dense clusters · +20% DMG' },
  },
  bs_keystone_supernova: {
    'zh-TW': { name: '超新星過載', description: '每 20 次切割觸發 320% 大範圍熱爆' },
    en: { name: 'Supernova Overheat', description: 'Every 20 cuts triggers a 320% AOE blast' },
  },

  // Arc Orb (6)
  ao_extra_arcs: {
    'zh-TW': { name: '特斯拉線圈', description: '同時連鎖閃電數 +2' },
    en: { name: 'Tesla Coil Array', description: '+2 simultaneous chain lightning arcs' },
  },
  ao_high_voltage: {
    'zh-TW': { name: '高壓電容', description: '傷害 +24% · [麻痺] 率 +18%' },
    en: { name: 'High-Voltage Capacitor', description: 'DMG +24% · [Paralyze] chance +18%' },
  },
  ao_wide_arc: {
    'zh-TW': { name: '游離光環', description: '放電半徑 +30%' },
    en: { name: 'Ionized Aura', description: 'Arc discharge radius +30%' },
  },
  ao_arena_rebound: {
    'zh-TW': { name: '極化折返', description: '雷球於戰場邊界反彈 +2 次' },
    en: { name: 'Polarized Rebound', description: 'Orbs rebound off arena borders +2 times' },
  },
  ao_twin_orb: {
    'zh-TW': { name: '雙極放電', description: '每次施放雷球 +1' },
    en: { name: 'Bipolar Discharge', description: '+1 orb launched per cast' },
  },
  ao_keystone_tether: {
    'zh-TW': { name: '高壓電網', description: '場上雷球以高壓電弧互連，切割路徑全體敵軍' },
    en: { name: 'High-Tension Grid', description: 'Active orbs link with voltage tethers slicing foes between' },
  },

  // Bounce Capacitor (6)
  bc_extra_bounce: {
    'zh-TW': { name: '動能彈簧線圈', description: '敵群間彈跳次數 +2' },
    en: { name: 'Kinetic Coil Springs', description: '+2 bounces between enemy clusters' },
  },
  bc_emp_radius: {
    'zh-TW': { name: '擴張電磁環', description: '每次彈跳爆炸半徑 +25%' },
    en: { name: 'Expanded EMP Ring', description: 'Blast radius per bounce +25%' },
  },
  bc_fast_charge: {
    'zh-TW': { name: '快充電容組', description: '冷卻 -18%' },
    en: { name: 'Rapid Discharge Bank', description: 'Cooldown -18%' },
  },
  bc_static_pylon: {
    'zh-TW': { name: '靜電信標', description: '每次彈跳留下 3s [麻痺] 靜電節點' },
    en: { name: 'Static Pylon Drops', description: 'Each bounce leaves a 3s [Paralyze] static node' },
  },
  bc_escalating_amp: {
    'zh-TW': { name: '遞增蓄能', description: '每次後續彈跳傷害遞增 +20%' },
    en: { name: 'Escalating Charge', description: 'Each subsequent bounce deals +20% DMG' },
  },
  bc_keystone_paralyze_crit: {
    'zh-TW': { name: '超導必暴電弧', description: '對 [麻痺] 目標必定暴擊並重置彈跳衰減' },
    en: { name: 'Supercharged Arc', description: 'Guaranteed crit vs [Paralyze] foes · Resets bounce falloff' },
  },

  // Pulse Beam (6)
  pb_extra_ticks: {
    'zh-TW': { name: '持續儲能電容', description: '每次掃射光束傷害段數 +2' },
    en: { name: 'Sustained Capacitor', description: '+2 damage pulses per sweep' },
  },
  pb_wide_aperture: {
    'zh-TW': { name: '廣角聚焦鏡', description: '光束寬度 +35%' },
    en: { name: 'Wide Aperture Lens', description: 'Beam width +35%' },
  },
  pb_photonic_slow: {
    'zh-TW': { name: '光子阻滯', description: '命中附加 25% [減速] · [易傷] 率 +20%' },
    en: { name: 'Photon Drag', description: 'Applies 25% [Slow] · [Vulnerable] chance +20%' },
  },
  pb_twin_beam: {
    'zh-TW': { name: '雙分岐發射器', description: '額外並行發射 1 道 70% 威力光束' },
    en: { name: 'Bifurcated Emitter', description: '+1 parallel beam at 70% power' },
  },
  pb_armor_melt: {
    'zh-TW': { name: '相干穿透', description: '無視 25% 抗性 · 暴傷 +20%' },
    en: { name: 'Coherent Penetration', description: 'Ignore 25% Res · Crit DMG +20%' },
  },
  pb_keystone_debuff_amp: {
    'zh-TW': { name: '稜鏡催化', description: '目標每種不同異常狀態使傷害 +50% [上限 +250%]' },
    en: { name: 'Prismatic Catalyst', description: '+50% DMG per distinct status on target [CAP +250%]' },
  },

  // Focus Lance (6)
  fl_ramp_rate: {
    'zh-TW': { name: '加速聚焦', description: '持續鎖定增傷速率 +35%' },
    en: { name: 'Accelerated Focusing', description: 'Damage ramp rate +35%' },
  },
  fl_crit_lens: {
    'zh-TW': { name: '鑽石準直鏡', description: '暴擊率 +15% · 暴傷 +30%' },
    en: { name: 'Diamond Collimator', description: 'Crit Rate +15% · Crit Mult +30%' },
  },
  fl_boss_killer: {
    'zh-TW': { name: '極點鎖定', description: '對菁英與首領傷害 +35%' },
    en: { name: 'Apex Target Lock', description: '+35% DMG vs Elites & Bosses' },
  },
  fl_charge_carry: {
    'zh-TW': { name: '無損轉移', description: '擊殺切換目標時保留 100% 蓄能層數' },
    en: { name: 'Lossless Transfer', description: 'Retains 100% ramp stacks when switching targets on kill' },
  },
  fl_dual_beam: {
    'zh-TW': { name: '副追蹤發射器', description: '額外鎖定 1 名次要目標 (65% 威力)' },
    en: { name: 'Secondary Tracking Emitter', description: 'Locks +1 secondary target at 65% power' },
  },
  fl_keystone_nova: {
    'zh-TW': { name: '超光速釋放', description: '滿蓄能時每 1s 引發全穿透 250% 爆震' },
    en: { name: 'Superluminal Discharge', description: 'At max charge, emits 250% piercing burst every 1.0s' },
  },

  // Stasis Field (6)
  sf_wide_field: {
    'zh-TW': { name: '擴張視界', description: '力場半徑 +30%' },
    en: { name: 'Expanded Horizon', description: 'Field radius +30%' },
  },
  sf_prolong: {
    'zh-TW': { name: '時序延續', description: '持續 +1.8s · 冷卻 -15%' },
    en: { name: 'Temporal Persistence', description: 'Duration +1.8s · Cooldown -15%' },
  },
  sf_heavy_slow: {
    'zh-TW': { name: '黏滯矩陣', description: '額外 [減速] +15% · 力場秒傷 +25%' },
    en: { name: 'Viscosity Matrix', description: '+15% [Slow] · Field tick DPS +25%' },
  },
  sf_overlap_freeze: {
    'zh-TW': { name: '諧振鎖定', description: '重疊力場內敵軍附加 [麻痺] 與 [易傷]' },
    en: { name: 'Harmonic Lock', description: 'Overlapping fields inflict [Paralyze] & [Vulnerable]' },
  },
  sf_double_deploy: {
    'zh-TW': { name: '雙重投影器', description: '每次施放額外展開 +1 座力場' },
    en: { name: 'Twin Field Projector', description: '+1 field deployed per cast' },
  },
  sf_keystone_spatial_shatter: {
    'zh-TW': { name: '空間斷裂', description: '力場內陣亡或離開時引爆 220% 範圍傷害' },
    en: { name: 'Spatial Fracture', description: 'Foes dying in or exiting field detonate for 220% DMG' },
  },

  // Vortex Well (6)
  vw_pull_radius: {
    'zh-TW': { name: '吸積圓盤', description: '牽引半徑 +28% · 吸力 +25%' },
    en: { name: 'Accretion Disk', description: 'Pull radius +28% · Pull force +25%' },
  },
  vw_crush_armor: {
    'zh-TW': { name: '潮汐壓縮', description: '每秒附加 [碎甲] · 力場秒傷 +25%' },
    en: { name: 'Tidal Compression', description: 'Applies [Shatter] every second · +25% DPS' },
  },
  vw_fast_singularity: {
    'zh-TW': { name: '暗物質電容', description: '冷卻 -18% · 持續 +1.2s' },
    en: { name: 'Dark-Matter Capacitor', description: 'Cooldown -18% · Duration +1.2s' },
  },
  vw_collapse_blast: {
    'zh-TW': { name: '奇點坍縮', description: '結束時內爆造成 260% 範圍傷害' },
    en: { name: 'Singularity Collapse', description: 'Implodes on expiry for 260% AOE DMG' },
  },
  vw_twin_wells: {
    'zh-TW': { name: '雙星奇點', description: '每次施放額外生成 +1 座黑洞井' },
    en: { name: 'Binary Singularity', description: '+1 well spawned per cast' },
  },
  vw_keystone_devour: {
    'zh-TW': { name: '事件虹吸', description: '處決力場內 15% 血以下非首領 · 每殺回 4 護盾' },
    en: { name: 'Event Siphon', description: 'Executes non-bosses <15% HP inside · Heals 4 Wall HP/kill' },
  },

  // Matrix Drone (6)
  md_extra_drones: {
    'zh-TW': { name: '編隊擴編', description: '巡航無人機數量 +2' },
    en: { name: 'Squadron Expansion', description: '+2 active tactical drones' },
  },
  md_rapid_fire: {
    'zh-TW': { name: '神經鏈超頻', description: '無人機攻速 +25%' },
    en: { name: 'Neural Link Overclock', description: 'Drone fire rate +25%' },
  },
  md_glitch_rounds: {
    'zh-TW': { name: '故障彈藥', description: '[故障標記] 率 +25% · 擊殺額外掉 +2 碎片' },
    en: { name: 'Glitch-Payload Rounds', description: '[Glitch Mark] +25% · Marked kills drop +2 shards' },
  },
  md_focus_fire: {
    'zh-TW': { name: '協同集火', description: '對集火標記目標傷害 +40%' },
    en: { name: 'Coordinated Salvo', description: '+40% DMG vs Priority Pinged targets' },
  },
  md_pierce_bolts: {
    'zh-TW': { name: '引力穿甲彈', description: '穿透 +2 · 傷害 +20%' },
    en: { name: 'Graviton Bolts', description: 'Pierce +2 · DMG +20%' },
  },
  md_keystone_carrier: {
    'zh-TW': { name: '無畏母艦機', description: '領航機定期釋放 200% 靜滯干擾脈衝' },
    en: { name: 'Dreadnought Carrier', description: 'Lead drone periodically emits 200% stasis shockwaves' },
  },

  // DLC 1: Cryo Lance (6)
  cl_icicle_fan: {
    'zh-TW': { name: '三稜冰架', description: '每次齊射冰矛 +1' },
    en: { name: 'Tri-Shard Rack', description: '+1 spear per volley' },
  },
  cl_deep_chill: {
    'zh-TW': { name: '零下核心', description: '傷害 +20% · [寒意] 率 +25%' },
    en: { name: 'Sub-Zero Core', description: 'DMG +20% · [Chill] chance +25%' },
  },
  cl_glacial_pierce: {
    'zh-TW': { name: '鑽石冰尖', description: '穿透 +3 · 彈速 +15%' },
    en: { name: 'Diamond Ice Tip', description: 'Pierce +3 · Projectile speed +15%' },
  },
  cl_splinter_burst: {
    'zh-TW': { name: '脆裂冰屑', description: '命中 [凍結] 目標濺射 3 枚 50% 冰屑' },
    en: { name: 'Brittle Splinters', description: 'Hitting [Frozen] foes sprays 3 ice splinters (50% DMG)' },
  },
  cl_rapid_draw: {
    'zh-TW': { name: '急凍加速器', description: '冷卻 -20%' },
    en: { name: 'Cryo-Feed Accelerator', description: 'Cooldown -20%' },
  },
  cl_keystone_shatter_nova: {
    'zh-TW': { name: '貫穿碎裂', description: '暴擊 [凍結] 敵立即觸發 280% 範圍碎裂爆破' },
    en: { name: 'Shatter Impale', description: 'Crits on [Frozen] foes trigger 280% AOE shatter blast' },
  },

  // DLC 1: Frost Nova Mortar (6)
  fn_wide_frost: {
    'zh-TW': { name: '冷霧擴散', description: '爆炸半徑 +28%' },
    en: { name: 'Cryo-Vapor Cloud', description: 'Blast radius +28%' },
  },
  fn_flash_coil: {
    'zh-TW': { name: '速裝冷罐', description: '冷卻 -18%' },
    en: { name: 'Rapid Cryo-Loader', description: 'Cooldown -18%' },
  },
  fn_deep_freeze: {
    'zh-TW': { name: '液態氦核心', description: '爆傷 +22% · [凍結] 率 +20%' },
    en: { name: 'Liquid Helium Core', description: 'Blast DMG +22% · [Frozen] chance +20%' },
  },
  fn_hail_cluster: {
    'zh-TW': { name: '冰雹子罐', description: '釋放 3 發 45% 傷次級冰爆' },
    en: { name: 'Hailstone Sub-Canisters', description: 'Releases 3 secondary bursts (45% DMG each)' },
  },
  fn_rime_crater: {
    'zh-TW': { name: '白霜彈坑', description: '殘留 4s 寒霜區域持續減速敵軍' },
    en: { name: 'Rime Crater', description: 'Leaves 4s frost crater slowing passing foes' },
  },
  fn_keystone_glacial_chain: {
    'zh-TW': { name: '冰河連鎖反應', description: '擊殺 [凍結] 敵觸發 180% 次級冰霜爆裂' },
    en: { name: 'Glacial Chain Reaction', description: 'Killing [Frozen] foes triggers 180% secondary frost nova' },
  },

  // DLC 1: Glacial Prism (6)
  gp_extra_refract: {
    'zh-TW': { name: '多面切工', description: '稜鏡折射連鎖 +2 次' },
    en: { name: 'Faceted Cut', description: '+2 prism chain jumps' },
  },
  gp_frostbite_beam: {
    'zh-TW': { name: '凍傷波長', description: '傷害 +24% · [寒意] 率 +20%' },
    en: { name: 'Frostbite Wavelength', description: 'DMG +24% · [Chill] chance +20%' },
  },
  gp_crit_crystal: {
    'zh-TW': { name: '無瑕晶格', description: '暴擊率 +15% · 暴傷 +25%' },
    en: { name: 'Zero-Defect Lattice', description: 'Crit Rate +15% · Crit Mult +25%' },
  },
  gp_twin_ray: {
    'zh-TW': { name: '雙孔徑稜鏡', description: '額外發射 +1 道 70% 威力冰光' },
    en: { name: 'Dual Aperture Prism', description: '+1 additional ray at 70% power' },
  },
  gp_freeze_lock: {
    'zh-TW': { name: '結晶鎖定', description: '累計命中 3 次強制 [凍結] 1.6s' },
    en: { name: 'Crystalline Lock', description: '3 hits on a target inflict [Frozen] (1.6s)' },
  },
  gp_keystone_mirror_storm: {
    'zh-TW': { name: '稜鏡暴雪', description: '每次折射於目標周圍掀起 90% 範圍冰屑風暴' },
    en: { name: 'Prismatic Blizzard', description: 'Each jump spawns a 90% AOE frost shard storm' },
  },

  // DLC 1: Permafrost Zone (6)
  pz_wide_glacier: {
    'zh-TW': { name: '冰蓋擴張', description: '力場半徑 +30%' },
    en: { name: 'Expanding Ice Sheet', description: 'Field radius +30%' },
  },
  pz_eternal_frost: {
    'zh-TW': { name: '急凍靜滯電容', description: '持續 +1.8s · 冷卻 -15%' },
    en: { name: 'Cryo-Stasis Capacitor', description: 'Duration +1.8s · Cooldown -15%' },
  },
  pz_biting_cold: {
    'zh-TW': { name: '刺骨低溫', description: '力場秒傷 +28% · 額外減速 +12%' },
    en: { name: 'Biting Sub-Zero', description: 'Field tick DMG +28% · Slow +12%' },
  },
  pz_rapid_freeze: {
    'zh-TW': { name: '快速結晶', description: '力場內停留滿 2s 自動 [凍結] 1.8s' },
    en: { name: 'Rapid Crystallization', description: 'Dwelling 2.0s inside auto-inflicts [Frozen] (1.8s)' },
  },
  pz_twin_sheet: {
    'zh-TW': { name: '雙重寒域投射', description: '每次施放額外展開 +1 座力場' },
    en: { name: 'Dual Cryo Emitter', description: '+1 zone deployed per cast' },
  },
  pz_keystone_absolute_shatter: {
    'zh-TW': { name: '絕對斷裂', description: '域內 [凍結] 敵受傷 +45% 並於陣亡時 200% 爆裂' },
    en: { name: 'Absolute Fracture', description: '[Frozen] foes inside take +45% DMG & explode (200%) on death' },
  },
};

// ============================================================================
// 4. All 18 Cross-Skill Combos (10 Base + 8 DLC 1 Cryo)
// ============================================================================
const COMBOS_LOC: Record<string, Record<LanguageCode, LocalizedCombo>> = {
  combo_super_ignition: {
    'zh-TW': {
      name: '超臨界爆燃',
      description: '命中 5 層以上 [燃燒] → 220% 引爆並向周圍擴散',
    },
    en: {
      name: 'Supercritical Ignition',
      description: 'Hitting >=5 [Burn] stacks -> 220% detonation & spread',
    },
  },
  combo_gravity_singularity: {
    'zh-TW': {
      name: '重力坍縮彈',
      description: '砲彈落入黑洞井 → 範圍 +80% · 觸發二次牽引',
    },
    en: {
      name: 'Gravity Singularity Shell',
      description: 'Shell landing in well -> Radius +80% & secondary pull',
    },
  },
  combo_refraction_web: {
    'zh-TW': {
      name: '無限折射網',
      description: '聚焦砲每 1s 生成靜滯場 · 折射串聯最多 5 敵',
    },
    en: {
      name: 'Infinite Refraction Web',
      description: 'Lance spawns micro-field every 1s -> Refracts across 5 foes',
    },
  },
  combo_phantom_replication: {
    'zh-TW': {
      name: '相位分身鏢',
      description: '飛鏢穿過靜滯場 → 分裂 2 枚 75% 傷飛鏢 [上限 2次]',
    },
    en: {
      name: 'Phase Replication Dart',
      description: 'Dart crossing field -> Splits into 2 clones (75% DMG) [CAP 2]',
    },
  },
  combo_debuff_executioner: {
    'zh-TW': {
      name: '高壓處決者',
      description: '雷球附 [易傷] · 3 異常時光束額外造成 4% 血量傷 [上限 3×]',
    },
    en: {
      name: 'High-Voltage Executioner',
      description: 'Orb applies [Vulnerable] · Beam deals +4% HP at 3+ statuses [CAP 3x]',
    },
  },
  combo_drone_mirage: {
    'zh-TW': {
      name: '幻象機群',
      description: '電漿彈爆點召喚 5s 繼承進化之幻象無人機',
    },
    en: {
      name: 'Mirage Drone Swarm',
      description: 'Capacitor impacts summon 5s mirage drones inheriting chains',
    },
  },
  combo_inferno_wheel_mine: {
    'zh-TW': {
      name: '烈焰火輪陣',
      description: '迫擊砲彈坑生成 4.5s 駐留切割火輪',
    },
    en: {
      name: 'Inferno Saw Mine',
      description: 'Mortar craters spawn 4.5s stationary cutting saws',
    },
  },
  combo_superconductor_rail: {
    'zh-TW': {
      name: '超導電磁軌',
      description: '機砲彈穿過雷球 → 傷害 140% 並連鎖 3 敵',
    },
    en: {
      name: 'Superconductor Rail',
      description: 'Slugs piercing orb -> 140% DMG & chain to 3 foes',
    },
  },
  combo_plasma_cyclone: {
    'zh-TW': {
      name: '電漿火龍捲',
      description: '火輪進入黑洞井 → 雙倍疊加 [燃燒] 與 [碎甲]',
    },
    en: {
      name: 'Plasma Cyclone',
      description: 'Saw entering well -> 2x [Burn] & [Shatter] application',
    },
  },
  combo_overload_cascade: {
    'zh-TW': {
      name: '超載矩陣風暴',
      description: '雷球與電漿彈累計每 15 跳 → 400% 落雷轟擊最高血敵',
    },
    en: {
      name: 'Overload Matrix Storm',
      description: 'Every 15 combined jumps -> 400% lightning strike on highest HP foe',
    },
  },
  combo_thermal_shock: {
    'zh-TW': {
      name: '熱冷衝擊',
      description: '冰矛擊中 [燃燒] 或烈焰彈擊中 [凍結] → 250% 蒸汽爆裂',
    },
    en: {
      name: 'Thermal Shock',
      description: 'Lance vs [Burn] or Napalm vs [Frozen] -> 250% steam blast',
    },
  },
  combo_absolute_conductor: {
    'zh-TW': {
      name: '超導極寒',
      description: '雷球對 [寒意]/[凍結] 敵連鎖 +3 · 冰稜鏡附加 [麻痺]',
    },
    en: {
      name: 'Superconducting Frost',
      description: 'Orb gains +3 chains vs [Chill]/[Frozen] · Prism applies [Paralyze]',
    },
  },
  combo_cryo_singularity: {
    'zh-TW': {
      name: '極寒奇點',
      description: '黑洞井與永凍域重疊融合，持續凍結被牽引敵軍',
    },
    en: {
      name: 'Cryo Singularity',
      description: 'Overlapping well & permafrost fuse into freezing maelstrom',
    },
  },
  combo_shatter_barrage: {
    'zh-TW': {
      name: '碎冰彈幕',
      description: '機砲命中 [凍結] 敵飛濺 60% 範圍冰刃破片',
    },
    en: {
      name: 'Shatter Barrage',
      description: 'Slugs hitting [Frozen] foes spray 60% AOE razor ice shrapnel',
    },
  },
  combo_avalanche_cascade: {
    'zh-TW': {
      name: '雪崩齊射',
      description: '冰霜砲落點向四周 360° 齊射 6 支 70% 傷冰矛',
    },
    en: {
      name: 'Avalanche Cascade',
      description: 'Mortar impacts fire 6 radial cryo spears (70% DMG)',
    },
  },
  combo_diamond_dust_beam: {
    'zh-TW': {
      name: '鑽石星塵折射',
      description: '冰稜鏡穿過永凍域分裂 4 道光束橫掃域內全敵',
    },
    en: {
      name: 'Diamond Dust Refraction',
      description: 'Prism firing through zone splits into 4 sweeping cryo rays',
    },
  },
  combo_zero_kelvin_prison: {
    'zh-TW': {
      name: '絕對零度監牢',
      description: '冰霜砲落入永凍域 → 半徑大幅擴張 · [凍結] +1.5s',
    },
    en: {
      name: 'Zero-Kelvin Prison',
      description: 'Mortar landing in zone expands radius & extends [Frozen] +1.5s',
    },
  },
  combo_refracted_icicles: {
    'zh-TW': {
      name: '折射冰錐',
      description: '冰稜鏡每次折射自動發射 1 支 80% 傷追蹤冰矛',
    },
    en: {
      name: 'Refracted Icicles',
      description: 'Each prism jump launches a homing cryo spear (80% DMG)',
    },
  },
};

// ============================================================================
// 5. All 6 Tactical Hardpoint Modules
// ============================================================================
const HARDPOINTS_LOC: Record<string, Record<LanguageCode, LocalizedHardpoint>> = {
  hp_repulsor_bumper: {
    'zh-TW': {
      name: '反衝防震壁',
      description: '震退警戒區內全體敵軍並附加 2 層 [碎甲]',
    },
    en: {
      name: 'Repulsor Bumper',
      description: 'Knocks back all Danger Zone foes & applies 2 [Shatter]',
    },
  },
  hp_prism_splitter_wall: {
    'zh-TW': {
      name: '稜鏡分光幕',
      description: '於前線展開 6s 光幕，友軍彈體穿越時分裂 +1',
    },
    en: {
      name: 'Prism Splitter Wall',
      description: '6s frontline barrier splitting crossing friendly projectiles +1',
    },
  },
  hp_nano_welder: {
    'zh-TW': {
      name: '奈米焊補機',
      description: '消耗 5% 現有碎片立即回復 18% 防線最大護盾',
    },
    en: {
      name: 'Nano Welder',
      description: 'Spends 5% current shards to restore 18% Firewall Max HP',
    },
  },
  hp_overclock_relay: {
    'zh-TW': {
      name: '超頻中繼器',
      description: '5s 全武器攻速 +45% 並充能 +20 超載值',
    },
    en: {
      name: 'Overclock Relay',
      description: '5s: All weapon fire rate +45% & +20 Overdrive charge',
    },
  },
  hp_cryo_capacitor: {
    'zh-TW': {
      name: '急凍靜電容',
      description: '全場 [減速] 45% 持續 4s · 警戒區內敵軍 [麻痺]',
    },
    en: {
      name: 'Cryo Capacitor',
      description: '45% arena [Slow] for 4s · [Paralyze] Danger Zone foes',
    },
  },
  hp_gravity_anchor: {
    'zh-TW': {
      name: '重力錨定器',
      description: '於中場部署 4.5s 奇點牽引周圍敵軍並附加 [易傷]',
    },
    en: {
      name: 'Gravity Anchor',
      description: 'Deploys 4.5s midfield singularity pulling foes & applying [Vulnerable]',
    },
  },
};

// ============================================================================
// 6. All 30 Adaptive Chips (24 Base + 6 DLC 1 Cryo)
// ============================================================================
const CHIPS_LOC: Record<string, Record<LanguageCode, { name: string; description: string; unlockHint: string }>> = {
  chip_cpu_bifurcation: {
    'zh-TW': {
      name: '超頻分叉核心',
      description: '所有穿透技能穿透 +2，但基礎彈道散射角增寬 12°',
      unlockHint: '擊敗戰區 3 首領或於藍圖合成打造',
    },
    en: {
      name: 'Overclocked Bifurcation',
      description: 'All piercing skills +2 pierce; base spread widens 12 deg',
      unlockHint: 'Defeat Sector 3 Boss or craft via Blueprint Fab',
    },
  },
  chip_cpu_ballistics: {
    'zh-TW': {
      name: '向量彈道核心',
      description: '[動能] 與 [投射] 傷害 +12% · 彈速 +15%',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Vector Ballistics Core',
      description: '[Kinetic] & [Projectile] DMG +12% · Projectile speed +15%',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_cpu_parallel_alu: {
    'zh-TW': {
      name: '平行執行單元',
      description: '所有副技能全域冷卻縮減 +14%',
      unlockHint: '通關戰區 1 或於藍圖合成打造',
    },
    en: {
      name: 'Parallel Threading ALU',
      description: '+14% global cooldown reduction for all Aux skills',
      unlockHint: 'Clear Sector 1 or craft via Blueprint Fab',
    },
  },
  chip_cpu_crit_overflow: {
    'zh-TW': {
      name: '暴擊溢流編譯器',
      description: '暴擊率 +10% · 超過 100% 之暴擊率以 2× 轉為暴傷',
      unlockHint: '單局達 100% 暴擊率或於藍圖合成打造',
    },
    en: {
      name: 'Crit-Overflow Compiler',
      description: '+10% Crit Rate · Crit above 100% converts to 2.0x Crit Mult',
      unlockHint: 'Reach 100% Crit Rate in a run or craft via Blueprint Fab',
    },
  },
  chip_gpu_thermal_cascade: {
    'zh-TW': {
      name: '熱能連鎖發射器',
      description: '死於烈焰彈或 [燃燒] 之敵發射 3 枚 40% 追蹤小火球',
      unlockHint: '累計 25,000 燃燒傷害或於藍圖合成打造',
    },
    en: {
      name: 'Thermal Cascade Emitter',
      description: 'Foes killed by Napalm or [Burn] launch 3 homing fireballs (40%)',
      unlockHint: 'Deal 25,000 Burn DMG or craft via Blueprint Fab',
    },
  },
  chip_gpu_arc_resonator: {
    'zh-TW': {
      name: '電弧諧振線圈',
      description: '所有 [電弧] 連鎖技能彈跳 +1 · 連鎖距離 +15%',
      unlockHint: '通關戰區 2 或於藍圖合成打造',
    },
    en: {
      name: 'Arc Resonator Coil',
      description: 'All [Voltaic] chain skills +1 bounce & +15% chain range',
      unlockHint: 'Clear Sector 2 or craft via Blueprint Fab',
    },
  },
  chip_gpu_photonic_array: {
    'zh-TW': {
      name: '光子聚焦陣列',
      description: '[光束] 與 [光子] 傷害 +15% · 無視抗性 +10%',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Photonic Focus Array',
      description: '[Beam] & [Photonic] DMG +15% · +10% Resistance Pen',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_gpu_graviton_amp: {
    'zh-TW': {
      name: '引力井增幅器',
      description: '所有 [力場] 半徑 +20% · 持續時間 +1.0s',
      unlockHint: '同時維持 4 座力場或於藍圖合成打造',
    },
    en: {
      name: 'Graviton Well Amplifier',
      description: 'All [Field] zones +20% radius & +1.0s duration',
      unlockHint: 'Maintain 4 active fields or craft via Blueprint Fab',
    },
  },
  chip_ram_giant_slayer: {
    'zh-TW': {
      name: '斬巨啟發演算法',
      description: '暴擊附加目標當前血量 5% 真實傷害 [上限 2.5× 基礎暴傷]',
      unlockHint: '擊敗戰區 4 首領或於藍圖合成打造',
    },
    en: {
      name: 'Giant-Slayer Heuristic',
      description: 'Crits deal +5% target current HP true DMG [CAP 2.5x base crit]',
      unlockHint: 'Defeat Sector 4 Boss or craft via Blueprint Fab',
    },
  },
  chip_ram_status_mux: {
    'zh-TW': {
      name: '狀態快取多工器',
      description: '敵軍身上每種不同異常狀態使其承受傷害 +8%',
      unlockHint: '對單一首領施加 4 種異常或於藍圖合成打造',
    },
    en: {
      name: 'Status Cache Multiplexer',
      description: 'Foes take +8% bonus DMG per distinct active status effect',
      unlockHint: 'Apply 4 statuses to a boss or craft via Blueprint Fab',
    },
  },
  chip_ram_exec_pointer: {
    'zh-TW': {
      name: '處決指標',
      description: '對生命低於 35% 之敵軍傷害 +28%',
      unlockHint: '通關關卡 1-6 或於藍圖合成打造',
    },
    en: {
      name: 'Execution Pointer',
      description: '+28% DMG against enemies below 35% HP',
      unlockHint: 'Clear Stage 1-6 or craft via Blueprint Fab',
    },
  },
  chip_ram_telemetry_buf: {
    'zh-TW': {
      name: '遙測緩衝區',
      description: '所有施加之異常狀態持續時間 +20%',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Telemetry Buffer',
      description: '+20% duration on all inflicted status effects',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_psu_reactive_cap: {
    'zh-TW': {
      name: '反應電容盾',
      description: '每關格擋前 5 次防線受擊並釋放全場 [麻痺] 反制脈衝',
      unlockHint: '通關戰區 2 或於藍圖合成打造',
    },
    en: {
      name: 'Reactive Capacitor',
      description: 'Blocks first 5 Firewall hits per stage & emits [Paralyze] EMP',
      unlockHint: 'Clear Sector 2 or craft via Blueprint Fab',
    },
  },
  chip_psu_nano_mesh: {
    'zh-TW': {
      name: '奈米網格裝甲',
      description: '防線最大護盾 +150 · 裝甲 +6',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Nano-Mesh Plating',
      description: '+150 Firewall Max HP & +6 Armor',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_psu_overdrive_dynamo: {
    'zh-TW': {
      name: '超載發電機',
      description: '超載充能速率 +25% · 超載持續時間 +1.5s',
      unlockHint: '單局啟動超載 5 次或於藍圖合成打造',
    },
    en: {
      name: 'Overdrive Dynamo',
      description: '+25% Overdrive charge gain & +1.5s active duration',
      unlockHint: 'Activate Overdrive 5 times in a run or craft via Blueprint Fab',
    },
  },
  chip_psu_bastion_tank: {
    'zh-TW': {
      name: '堡壘穩壓槽',
      description: '每過一波回復 8% 護盾 · 溢補轉為下波 +10% 攻擊',
      unlockHint: '通關戰區 5 或於藍圖合成打造',
    },
    en: {
      name: 'Bastion Surge Tank',
      description: 'Restores 8% Wall HP each wave; overheal grants +10% ATK next wave',
      unlockHint: 'Clear Sector 5 or craft via Blueprint Fab',
    },
  },
  chip_bus_synergy_accel: {
    'zh-TW': {
      name: '連攜加速匯流排',
      description: '商店連攜與質變卡出現權重 +100% · 標準品價格 +20%',
      unlockHint: '單局觸發 2 組連攜或於藍圖合成打造',
    },
    en: {
      name: 'Synergy Accelerator',
      description: '+100% shop weight for Combo & Keystone cards; Common cost +20%',
      unlockHint: 'Activate 2 Combos in one run or craft via Blueprint Fab',
    },
  },
  chip_bus_compound_ledger: {
    'zh-TW': {
      name: '戰術預算總帳',
      description: '開局初始碎片 +12',
      unlockHint: '於藍圖合成打造',
    },
    en: {
      name: 'Tactical Ledger Bus',
      description: '+12 Starting Data Shards per run',
      unlockHint: 'Craft deterministically via Blueprint Fab',
    },
  },
  chip_bus_discount_relay: {
    'zh-TW': {
      name: '清倉協議匯流排',
      description: '每波首次刷新半價 · 商店全品項價格 -8%',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Clearance Protocol Bus',
      description: 'First reroll each wave -50% · All shop items -8% cost',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_bus_fifth_slot: {
    'zh-TW': {
      name: '擴充陳列匯流排',
      description: '波次商店陳列欄位由 4 張擴增為 5 張',
      unlockHint: '抵達無盡第 25 波或於藍圖合成打造',
    },
    en: {
      name: 'Expanded Display Bus',
      description: 'Wave shop displays 5 offerings instead of 4',
      unlockHint: 'Reach Endless Wave 25 or craft via Blueprint Fab',
    },
  },
  chip_lidar_point_blank: {
    'zh-TW': {
      name: '零距離警戒協議',
      description: '對警戒區內敵軍傷害 +45% · 擊退 +30%',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Point-Blank Danger Protocol',
      description: '+45% DMG & +30% knockback vs Danger Zone foes (Y < 400)',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_lidar_long_range: {
    'zh-TW': {
      name: '長距遙測儀',
      description: '對中遠距區域敵軍傷害 +18%',
      unlockHint: '預設解鎖',
    },
    en: {
      name: 'Long-Range Telemetry',
      description: '+18% DMG vs upper midfield enemies (Y > 750)',
      unlockHint: 'Unlocked by default',
    },
  },
  chip_lidar_priority_lock: {
    'zh-TW': {
      name: '集火鎖定增幅器',
      description: '集火標記目標承受全武器傷害 +30% · 暴擊率 +10%',
      unlockHint: '擊殺 20 名集火菁英或於藍圖合成打造',
    },
    en: {
      name: 'Priority Lock Amplifier',
      description: 'Priority Pinged target takes +30% DMG & +10% Crit Rate',
      unlockHint: 'Kill 20 Pinged elites or craft via Blueprint Fab',
    },
  },
  chip_lidar_boss_scanner: {
    'zh-TW': {
      name: '首領遙測掃描儀',
      description: '對菁英與首領傷害 +25% · 首領護盾段傷害 +40%',
      unlockHint: '擊敗戰區 2 首領或於藍圖合成打造',
    },
    en: {
      name: 'Boss Telemetry Scanner',
      description: '+25% DMG to Bosses & Elites · +40% DMG to boss shields',
      unlockHint: 'Defeat Sector 2 Boss or craft via Blueprint Fab',
    },
  },

  // DLC 1: 6 Cryo Chips
  chip_cryo_cpu_shatter: {
    'zh-TW': {
      name: '脆裂斷層核心',
      description: '[凍結] 敵承受暴傷 +30%，陣亡時引發 120% 攻擊 [極寒] 濺射',
      unlockHint: '通關關卡 6-1 或於藍圖合成打造 (DLC 1)',
    },
    en: {
      name: 'Brittle Fracture Kernel',
      description: '[Frozen] foes take +30% Crit DMG & explode for 120% ATK [Cryo] splash',
      unlockHint: 'Clear Stage 6-1 or craft via Blueprint Fab (DLC 1)',
    },
  },
  chip_cryo_gpu_supercool: {
    'zh-TW': {
      name: '超冷發射器',
      description: '[極寒] 技能傷害 +22% · 全技能 [寒意] 觸發率 +15%',
      unlockHint: '極寒協議 (DLC 1) 初始晶片',
    },
    en: {
      name: 'Supercooled Emitter',
      description: '+22% [Cryo] skill DMG & +15% [Chill] chance across all skills',
      unlockHint: 'DLC 1 starter Cryo chip',
    },
  },
  chip_cryo_ram_thermal_inversion: {
    'zh-TW': {
      name: '熱冷反轉矩陣',
      description: '對 [寒意] 施加 [燃燒] 或反之時，額外造成 +18% 混合傷害',
      unlockHint: '觸發熱冷衝擊 25 次 (DLC 1)',
    },
    en: {
      name: 'Thermal Inversion Matrix',
      description: 'Applying [Burn] to [Chill] (or vice versa) deals +18% hybrid DMG',
      unlockHint: 'Trigger Thermal Shock 25 times (DLC 1)',
    },
  },
  chip_cryo_psu_glacial_barrier: {
    'zh-TW': {
      name: '冰河電容電池',
      description: '防線受擊時 [凍結] 攻擊者 1.5s · 防線承傷 -12%',
      unlockHint: '通關關卡 6-3 (DLC 1)',
    },
    en: {
      name: 'Glacial Capacitor Cell',
      description: 'Firewall hits [Frozen] attacker 1.5s · Incoming wall DMG -12%',
      unlockHint: 'Clear Stage 6-3 (DLC 1)',
    },
  },
  chip_cryo_bus_kelvin_sync: {
    'zh-TW': {
      name: '開爾文共鳴匯流排',
      description: '視為 +1 [極寒] 共鳴標籤 · [極寒] 連攜傷害 +10%',
      unlockHint: '單局達 4 個 [極寒] 標籤 (DLC 1)',
    },
    en: {
      name: 'Kelvin Synergy Bus',
      description: 'Counts as +1 [Cryo] synergy tag · +10% [Cryo] Combo DMG',
      unlockHint: 'Reach 4 [Cryo] tags in one run (DLC 1)',
    },
  },
  chip_cryo_lidar_frost_sight: {
    'zh-TW': {
      name: '零下測距儀',
      description: '對中場區域內 [寒意] 或 [凍結] 敵軍傷害 +25%',
      unlockHint: '極寒協議 (DLC 1) 初始晶片',
    },
    en: {
      name: 'Sub-Zero Rangefinder',
      description: '+25% DMG vs [Chill]/[Frozen] foes in Midfield (Y 400-1000)',
      unlockHint: 'DLC 1 starter Cryo chip',
    },
  },
};

// ============================================================================
// 7. All 40 Firmware Calibration Nodes
// ============================================================================
const FIRMWARE_LOC: Record<string, Record<LanguageCode, { name: string; description: string }>> = {
  // Offense (10)
  fw_off_01: { 'zh-TW': { name: '瞄準微碼 1', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Targeting Microcode I', description: '+1.25% Core Base ATK' } },
  fw_off_02: { 'zh-TW': { name: '瞄準微碼 2', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Targeting Microcode II', description: '+1.25% Core Base ATK' } },
  fw_off_03: { 'zh-TW': { name: '彈道解算 1', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Ballistic Solver I', description: '+1.25% Core Base ATK' } },
  fw_off_04: { 'zh-TW': { name: '彈道解算 2', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Ballistic Solver II', description: '+1.25% Core Base ATK' } },
  fw_off_05: { 'zh-TW': { name: '電容升壓 1', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Capacitor Voltage I', description: '+1.25% Core Base ATK' } },
  fw_off_06: { 'zh-TW': { name: '電容升壓 2', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Capacitor Voltage II', description: '+1.25% Core Base ATK' } },
  fw_off_07: { 'zh-TW': { name: '諧振射控匯流 1', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Harmonic Firing Bus I', description: '+1.25% Core Base ATK' } },
  fw_off_08: { 'zh-TW': { name: '諧振射控匯流 2', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Harmonic Firing Bus II', description: '+1.25% Core Base ATK' } },
  fw_off_09: { 'zh-TW': { name: '向量精密核心 1', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Vector Precision Core I', description: '+1.25% Core Base ATK' } },
  fw_off_10: { 'zh-TW': { name: '向量精密核心 2', description: '核心基礎攻擊 +1.25%' }, en: { name: 'Vector Precision Core II', description: '+1.25% Core Base ATK' } },

  // Defense (10)
  fw_def_01: { 'zh-TW': { name: '防線晶格 1', description: '防線最大護盾 +1.25%' }, en: { name: 'Firewall Lattice I', description: '+1.25% Firewall Max HP' } },
  fw_def_02: { 'zh-TW': { name: '防線晶格 2', description: '防線最大護盾 +1.25%' }, en: { name: 'Firewall Lattice II', description: '+1.25% Firewall Max HP' } },
  fw_def_03: { 'zh-TW': { name: '屏障網格 1', description: '防線最大護盾 +1.25%' }, en: { name: 'Barrier Mesh I', description: '+1.25% Firewall Max HP' } },
  fw_def_04: { 'zh-TW': { name: '屏障網格 2', description: '防線最大護盾 +1.25%' }, en: { name: 'Barrier Mesh II', description: '+1.25% Firewall Max HP' } },
  fw_def_05: { 'zh-TW': { name: '相位阻尼 1', description: '防線最大護盾 +1.25%' }, en: { name: 'Phase Dampener I', description: '+1.25% Firewall Max HP' } },
  fw_def_06: { 'zh-TW': { name: '相位阻尼 2', description: '防線最大護盾 +1.25%' }, en: { name: 'Phase Dampener II', description: '+1.25% Firewall Max HP' } },
  fw_def_07: { 'zh-TW': { name: '堡壘冗餘 1', description: '防線最大護盾 +1.25%' }, en: { name: 'Bastion Redundancy I', description: '+1.25% Firewall Max HP' } },
  fw_def_08: { 'zh-TW': { name: '堡壘冗餘 2', description: '防線最大護盾 +1.25%' }, en: { name: 'Bastion Redundancy II', description: '+1.25% Firewall Max HP' } },
  fw_def_09: { 'zh-TW': { name: '神盾子層 1', description: '防線最大護盾 +1.25%' }, en: { name: 'Aegis Sub-Layer I', description: '+1.25% Firewall Max HP' } },
  fw_def_10: { 'zh-TW': { name: '神盾子層 2', description: '防線最大護盾 +1.25%' }, en: { name: 'Aegis Sub-Layer II', description: '+1.25% Firewall Max HP' } },

  // Economy (10)
  fw_eco_01: { 'zh-TW': { name: '啟動資本 1', description: '每局初始碎片 +6' }, en: { name: 'Seed Capital I', description: '+6 Starting Data Shards' } },
  fw_eco_02: { 'zh-TW': { name: '啟動資本 2', description: '每局初始碎片 +6' }, en: { name: 'Seed Capital II', description: '+6 Starting Data Shards' } },
  fw_eco_03: { 'zh-TW': { name: '啟動資本 3', description: '每局初始碎片 +6' }, en: { name: 'Seed Capital III', description: '+6 Starting Data Shards' } },
  fw_eco_04: { 'zh-TW': { name: '啟動資本 4', description: '每局初始碎片 +6' }, en: { name: 'Seed Capital IV', description: '+6 Starting Data Shards' } },
  fw_eco_05: { 'zh-TW': { name: '啟動資本 5', description: '每局初始碎片 +6' }, en: { name: 'Seed Capital V', description: '+6 Starting Data Shards' } },
  fw_eco_06: { 'zh-TW': { name: '封包採集 1', description: '碎片掉落率 +2%' }, en: { name: 'Packet Harvester I', description: '+2% Data Shard drop rate' } },
  fw_eco_07: { 'zh-TW': { name: '封包採集 2', description: '碎片掉落率 +2%' }, en: { name: 'Packet Harvester II', description: '+2% Data Shard drop rate' } },
  fw_eco_08: { 'zh-TW': { name: '封包採集 3', description: '碎片掉落率 +2%' }, en: { name: 'Packet Harvester III', description: '+2% Data Shard drop rate' } },
  fw_eco_09: { 'zh-TW': { name: '封包採集 4', description: '碎片掉落率 +2%' }, en: { name: 'Packet Harvester IV', description: '+2% Data Shard drop rate' } },
  fw_eco_10: { 'zh-TW': { name: '封包採集 5', description: '碎片掉落率 +2%' }, en: { name: 'Packet Harvester V', description: '+2% Data Shard drop rate' } },

  // Utility (10)
  fw_utl_01: { 'zh-TW': { name: '商店快取刷新 1', description: '每局免費刷新 +1' }, en: { name: 'Shop Cache Reroll I', description: '+1 free shop reroll per run' } },
  fw_utl_02: { 'zh-TW': { name: '商店快取刷新 2', description: '每局免費刷新 +1' }, en: { name: 'Shop Cache Reroll II', description: '+1 free shop reroll per run' } },
  fw_utl_03: { 'zh-TW': { name: '商店快取刷新 3', description: '每局免費刷新 +1' }, en: { name: 'Shop Cache Reroll III', description: '+1 free shop reroll per run' } },
  fw_utl_04: { 'zh-TW': { name: '釘選鎖定槽 1', description: '免費鎖定槽位 +1' }, en: { name: 'Pin Buffer Lock I', description: '+1 free shop lock slot' } },
  fw_utl_05: { 'zh-TW': { name: '釘選鎖定槽 2', description: '免費鎖定槽位 +1' }, en: { name: 'Pin Buffer Lock II', description: '+1 free shop lock slot' } },
  fw_utl_06: { 'zh-TW': { name: '超載虹吸 1', description: '超載充能速率 +5%' }, en: { name: 'Overdrive Siphon I', description: '+5% Core Overdrive charge rate' } },
  fw_utl_07: { 'zh-TW': { name: '超載虹吸 2', description: '超載充能速率 +5%' }, en: { name: 'Overdrive Siphon II', description: '+5% Core Overdrive charge rate' } },
  fw_utl_08: { 'zh-TW': { name: '超載虹吸 3', description: '超載充能速率 +5%' }, en: { name: 'Overdrive Siphon III', description: '+5% Core Overdrive charge rate' } },
  fw_utl_09: { 'zh-TW': { name: '主機板匯流擴容 1', description: '主機板算力上限 +2 TB (最高 24 TB)' }, en: { name: 'Motherboard Bus +2 TB I', description: '+2 TB Motherboard capacity (max 24 TB)' } },
  fw_utl_10: { 'zh-TW': { name: '主機板匯流擴容 2', description: '主機板算力上限 +2 TB (最高 24 TB)' }, en: { name: 'Motherboard Bus +2 TB II', description: '+2 TB Motherboard capacity (max 24 TB)' } },
};

// ============================================================================
// 8. All 6 Sectors & 36 Stages (30 Base + 6 DLC 1 Cryo)
// ============================================================================
const SECTORS_LOC: Record<number, Record<LanguageCode, string>> = {
  1: { 'zh-TW': '戰區 01：外圍緩衝區', en: 'Sector 01: Perimeter Buffer' },
  2: { 'zh-TW': '戰區 02：向量鑄造廠', en: 'Sector 02: Vector Foundry' },
  3: { 'zh-TW': '戰區 03：稜鏡晶格', en: 'Sector 03: Prism Lattice' },
  4: { 'zh-TW': '戰區 04：分形母巢', en: 'Sector 04: Fractal Hive' },
  5: { 'zh-TW': '戰區 05：虛空奇點', en: 'Sector 05: The Null Singularity' },
  6: { 'zh-TW': '戰區 06：極寒金庫', en: 'Sector 06: Cryogenic Vault' },
};

const STAGES_LOC: Record<number, Record<LanguageCode, { name: string; mutatorDesc: string }>> = {
  // Sector 1
  1: { 'zh-TW': { name: '1-1 入口閘道', mutatorDesc: '標準防禦基線，適合熟悉元素共鳴' }, en: { name: '1-1 Ingress Gate', mutatorDesc: 'Standard baseline ingress. Ideal for learning Tag Synergies.' } },
  2: { 'zh-TW': { name: '1-2 封包洪流', mutatorDesc: '第 5 與第 12 波三角蜂群密度提高' }, en: { name: '1-2 Packet Stream', mutatorDesc: 'Increased triangle swarm density on Waves 5 and 12.' } },
  3: { 'zh-TW': { name: '1-3 代理走廊', mutatorDesc: '第 6 波起出現先鋒重甲六邊敵軍' }, en: { name: '1-3 Proxy Corridor', mutatorDesc: 'Early Armored Hex scouts appear from Wave 6.' } },
  4: { 'zh-TW': { name: '1-4 校驗壕溝', mutatorDesc: '菁英敵軍掉落額外 +15% 碎片賞金' }, en: { name: '1-4 Checksum Trench', mutatorDesc: 'Elites spawn with +15% shard bounties.' } },
  5: { 'zh-TW': { name: '1-5 子路由金庫', mutatorDesc: '雙側包抄陣型考驗中場火力覆蓋' }, en: { name: '1-5 Sub-Router Vault', mutatorDesc: 'Dual flank formations test midfield coverage.' } },
  6: { 'zh-TW': { name: '1-6 緩衝要塞', mutatorDesc: '戰區 1 決戰：先鋒多面核心率領強化護衛群' }, en: { name: '1-6 Buffer Citadel', mutatorDesc: 'Sector 1 climax: Vanguard Poly-Core commands reinforced escorts.' } },

  // Sector 2
  7: { 'zh-TW': { name: '2-1 鍛造六角道', mutatorDesc: '重甲六邊方陣領軍，[電弧] 與 [碎甲] 具顯著優勢' }, en: { name: '2-1 Forged Hexway', mutatorDesc: 'Armored Hex phalanxes lead every wave; [Voltaic] & [Shatter] excel.' } },
  8: { 'zh-TW': { name: '2-2 熔煉網格', mutatorDesc: '高壓脈衝使敵軍擊退抗性略為提升' }, en: { name: '2-2 Smelter Grid', mutatorDesc: 'Hazard pulses increase enemy knockback resistance.' } },
  9: { 'zh-TW': { name: '2-3 鐵砧中繼站', mutatorDesc: '相位稜鏡首度登場，橫向閃現穿越重甲防線' }, en: { name: '2-3 Anvil Relay', mutatorDesc: 'First Phase Prism infiltrators blink behind hex shields.' } },
  10: { 'zh-TW': { name: '2-4 堡壘鍛壓機', mutatorDesc: '重裝先鋒波次密集推進，考驗持續破甲' }, en: { name: '2-4 Bastion Press', mutatorDesc: 'Heavy vanguard waves test sustained armor-breaking output.' } },
  11: { 'zh-TW': { name: '2-5 熔渣導管', mutatorDesc: '護盾菁英以緊密縱隊高速壓境' }, en: { name: '2-5 Slag Conduit', mutatorDesc: 'Shielded elites march in tight vertical columns.' } },
  12: { 'zh-TW': { name: '2-6 巨像熔爐', mutatorDesc: '戰區 2 決戰：六角神盾巨像展開 6 面旋轉能量盾' }, en: { name: '2-6 Colossus Kiln', mutatorDesc: 'Sector 2 climax: HEX-AEGIS COLOSSUS deploys 6 rotating shields.' } },

  // Sector 3
  13: { 'zh-TW': { name: '3-1 光學閘門', mutatorDesc: '相位稜鏡頻繁閃現，[動能] 與 [引力] 具剋制優勢' }, en: { name: '3-1 Optic Gate', mutatorDesc: 'Phase Prisms blink laterally; [Kinetic] & [Graviton] counter them.' } },
  14: { 'zh-TW': { name: '3-2 鏡像陣列', mutatorDesc: '環境折射異常使所有 [光束] 暴擊率 +5%' }, en: { name: '3-2 Mirror Array', mutatorDesc: 'Ambient refraction anomalies boost [Beam] Crit Rate by +5%.' } },
  15: { 'zh-TW': { name: '3-3 光譜導管', mutatorDesc: '後期波次開始混編分形再生偵察單元' }, en: { name: '3-3 Spectral Conduit', mutatorDesc: 'Fractal Regen scouts emerge in late waves.' } },
  16: { 'zh-TW': { name: '3-4 色散尖塔', mutatorDesc: '高速稜鏡突襲考驗靜滯與黑洞控場能力' }, en: { name: '3-4 Chromatic Spire', mutatorDesc: 'High-speed prism dashes test Stasis and Vortex lockdown.' } },
  17: { 'zh-TW': { name: '3-5 晶格樞紐', mutatorDesc: '稜鏡與分形再生混合突擊波次' }, en: { name: '3-5 Lattice Nexus', mutatorDesc: 'Mixed prism-fractal assault waves.' } },
  18: { 'zh-TW': { name: '3-6 九頭蛇聖殿', mutatorDesc: '戰區 3 決戰：稜鏡九頭蛇於戰場連結 3 座晶塔光束' }, en: { name: '3-6 Hydra Sanctum', mutatorDesc: 'Sector 3 climax: PRISM HYDRA links 3 crystal pylons across the arena.' } },

  // Sector 4
  19: { 'zh-TW': { name: '4-1 遞迴孵化所', mutatorDesc: '分形再生單元若未受 [燃燒] 或持續傷害將快速回血' }, en: { name: '4-1 Recursive Hatchery', mutatorDesc: 'Fractal Regen hosts heal rapidly unless afflicted by [Burn] or DoT.' } },
  20: { 'zh-TW': { name: '4-2 分裂壕溝', mutatorDesc: '高密度分裂多面體考驗範圍清場火力' }, en: { name: '4-2 Mitosis Trench', mutatorDesc: 'High-density splitting polyhedrons pressure AOE throughput.' } },
  21: { 'zh-TW': { name: '4-3 孢子矩陣', mutatorDesc: '重甲六邊護衛掩護再生分形核心推進' }, en: { name: '4-3 Spore Matrix', mutatorDesc: 'Armored Hex escorts shield regenerating fractal cores.' } },
  22: { 'zh-TW': { name: '4-4 謝爾賓斯基庫', mutatorDesc: '相位閃現分形群需要廣域跨技連攜覆蓋' }, en: { name: '4-4 Sierpinski Vault', mutatorDesc: 'Phase-shifting fractals demand wide Combo coverage.' } },
  23: { 'zh-TW': { name: '4-5 母巢主腦', mutatorDesc: '第 11 波起進入持續多波蜂群狂潮' }, en: { name: '4-5 Hive Overmind', mutatorDesc: 'Sustained multi-wave swarm surge from Wave 11 onward.' } },
  24: { 'zh-TW': { name: '4-6 母體核心', mutatorDesc: '戰區 4 決戰：分形母體於 66% 與 33% 血量分裂子體' }, en: { name: '4-6 Matriarch Core', mutatorDesc: 'Sector 4 climax: FRACTAL MATRIARCH splits at 66% and 33% HP.' } },

  // Sector 5
  25: { 'zh-TW': { name: '5-1 事件邊緣', mutatorDesc: '多兵種幾何聯軍全面檢驗四副槽完整流派' }, en: { name: '5-1 Event Rim', mutatorDesc: 'Combined-arms vanguard tests full 4-slot builds.' } },
  26: { 'zh-TW': { name: '5-2 視界突破', mutatorDesc: '菁英出現頻率提升，第 5/10/15 波商店必出高階卡' }, en: { name: '5-2 Horizon Breach', mutatorDesc: 'Higher elite rate; guaranteed Rare+ slot in Wave 5/10/15 shops.' } },
  27: { 'zh-TW': { name: '5-3 零日裂隙', mutatorDesc: '高頻菁英突襲波次考驗超載施放時機' }, en: { name: '5-3 Zero-Day Rift', mutatorDesc: 'Rapid elite rush waves stress Overdrive timing.' } },
  28: { 'zh-TW': { name: '5-4 熵能皇冠', mutatorDesc: '四大裝甲原型同步編隊壓境' }, en: { name: '5-4 Entropy Crown', mutatorDesc: 'All four geometric armor archetypes deploy in sync.' } },
  29: { 'zh-TW': { name: '5-5 防線終點', mutatorDesc: '奇點王座前最終外圍防線考驗' }, en: { name: '5-5 Firewall Terminus', mutatorDesc: 'Final outer defense gauntlet before the Singularity throne.' } },
  30: { 'zh-TW': { name: '5-6 虛空熾天使', mutatorDesc: '戰役終局：虛空熾天使三階段變形，第三階段每 12s 凍結 1 副槽' }, en: { name: '5-6 NULL SERAPH', mutatorDesc: 'Campaign Finale: NULL SERAPH enters 3 phases & mutes 1 Aux slot every 12s in Phase 3.' } },

  // Sector 6 (DLC 1: Cryogenic Vault)
  31: { 'zh-TW': { name: '6-1 零下入口', mutatorDesc: '極寒冷卻環境使 [寒意] 與 [減速] 持續 +15%' }, en: { name: '6-1 Sub-Zero Ingress', mutatorDesc: 'Cryogenic coolant extends [Chill] & [Slow] duration by +15%.' } },
  32: { 'zh-TW': { name: '6-2 冰河導管', mutatorDesc: '相位霜晶單位考驗凍結碎裂爆發窗口' }, en: { name: '6-2 Glacial Conduit', mutatorDesc: 'Phase-shifting frost units test freeze-shatter burst windows.' } },
  33: { 'zh-TW': { name: '6-3 白霜尖塔', mutatorDesc: '再生分形體抗壓強，碎冰爆發效果顯著' }, en: { name: '6-3 Rime Spire', mutatorDesc: 'Regenerating fractal hosts resist poke; shatter bursts shine.' } },
  34: { 'zh-TW': { name: '6-4 開爾文壕溝', mutatorDesc: '高密度極寒蜂群適合永凍域與黑洞連攜清場' }, en: { name: '6-4 Kelvin Trench', mutatorDesc: 'Dense cryo-swarm waves reward Permafrost + Vortex combos.' } },
  35: { 'zh-TW': { name: '6-5 絕對閘門', mutatorDesc: '每 4 波出現高賞金菁英先鋒陣列' }, en: { name: '6-5 Absolute Gate', mutatorDesc: 'Elite vanguard wave every 4 waves with boosted shard rewards.' } },
  36: { 'zh-TW': { name: '6-6 利維坦深淵', mutatorDesc: '戰區 6 決戰：極寒利維坦展開冰甲階段並釋放寒潮' }, en: { name: '6-6 LEVIATHAN ABYSS', mutatorDesc: 'Sector 6 Finale: CRYO-LEVIATHAN deploys glacial armor phases.' } },
};

// ============================================================================
// 9. All 6 Bosses (5 Base + 1 DLC 1 Cryo)
// ============================================================================
const BOSSES_LOC: Record<string, Record<LanguageCode, LocalizedBoss>> = {
  vanguard_core: {
    'zh-TW': {
      name: '先鋒多面核心',
      description: '戰區 1 指揮多面體，週期召喚三角護衛群並於半血以下加速突進',
      phases: ['階段 1：定期召喚三角蜂群護衛', '階段 2 (50% 血以下)：推進速度大幅提升'],
    },
    en: {
      name: 'VANGUARD POLY-CORE',
      description: 'Sector 1 command polyhedron that summons triangle escorts and accelerates below 50% HP.',
      phases: ['Phase 1: Summons triangle escort squads', 'Phase 2 (<50% HP): Rapidly accelerates'],
    },
  },
  hex_shields: {
    'zh-TW': {
      name: '六角神盾巨像',
      description: '身周環繞 6 面旋轉能量盾減少正面 60% 傷害，需集火破盾或以範圍力場繞過',
      phases: ['階段 1：6 面旋轉護盾減傷 60%', '破盾後：本體暴露承受全額傷害'],
    },
    en: {
      name: 'HEX-AEGIS COLOSSUS',
      description: 'Surrounded by 6 rotating shield segments (-60% frontal DMG). Break via Ping or bypass with AOE/Fields.',
      phases: ['Phase 1: 6 rotating shields reduce frontal DMG by 60%', 'Shield Broken: Exposed core takes full DMG'],
    },
  },
  prism_crystals: {
    'zh-TW': {
      name: '稜鏡九頭蛇',
      description: '部署 3 座折射晶塔射出切線光束，摧毀晶塔可獲得 8s 免費彈體與光束分裂',
      phases: ['階段 1：展開 3 座折射晶塔', '擊破晶塔：賦予我方 8s 免費分裂增益'],
    },
    en: {
      name: 'PRISM HYDRA',
      description: 'Deploys 3 refraction pylons linking into firewall-cutting beams. Destroying pylons grants 8s free split.',
      phases: ['Phase 1: Deploys 3 linked crystal pylons', 'Pylon Destroyed: Grants 8s free projectile/beam split'],
    },
  },
  fractal_split: {
    'zh-TW': {
      name: '分形母體',
      description: '未受持續傷害時高速回血，並於 66% 與 33% 血量分裂出重裝子母體',
      phases: ['階段 1：需持續施加異常抑制再生', '階段 2/3 (66% / 33% 血)：分裂重甲子體'],
    },
    en: {
      name: 'FRACTAL MATRIARCH',
      description: 'Regenerates rapidly without DoT and fractures into armored sub-matriarchs at 66% and 33% HP.',
      phases: ['Phase 1: Rapid regen unless afflicted by DoT', 'Phase 2/3 (66% & 33% HP): Splits into armored sub-matriarchs'],
    },
  },
  null_seraph: {
    'zh-TW': {
      name: '虛空熾天使',
      description: '三階段幾何奇點首領，第三階段每 12s 凍結 1 格副技能槽，考驗雙連攜備援',
      phases: ['階段 1：全屏幾何彈幕壓制', '階段 2：高頻相位閃現與護盾重組', '階段 3：每 12s 凍結 1 格副技能槽'],
    },
    en: {
      name: 'NULL SERAPH',
      description: 'Three-phase geometric singularity boss. In Phase 3, mutes one Aux slot every 12s, testing dual-Combo redundancy.',
      phases: ['Phase 1: Geometric barrage suppression', 'Phase 2: Rapid phase blinks & shield reform', 'Phase 3: Mutes 1 Aux skill slot every 12s'],
    },
  },
  cryo_leviathan: {
    'zh-TW': {
      name: '極寒利維坦',
      description: '絕對零度幾何巨獸，覆蓋冰河裝甲板並週期釋放寒流衝擊防線',
      phases: ['階段 1：覆蓋極寒裝甲板', '階段 2：釋放週期性寒流干擾防線'],
    },
    en: {
      name: 'CRYO-LEVIATHAN',
      description: 'Sub-zero geometric leviathan encasing itself in glacial armor plates and emitting firewall-chilling waves.',
      phases: ['Phase 1: Encased in glacial armor plates', 'Phase 2: Emits periodic firewall-chilling waves'],
    },
  },
};

// ============================================================================
// 10. All 8 Endless Mutators
// ============================================================================
const MUTATORS_LOC: Record<string, Record<LanguageCode, LocalizedMutator>> = {
  mut_overclocked_swarm: {
    'zh-TW': { name: '超頻蜂群', description: '敵軍移速 +25% · 碎片掉落 +20%' },
    en: { name: 'Overclocked Swarm', description: 'Enemy speed +25% · Shard drops +20%' },
  },
  mut_reinforced_lattice: {
    'zh-TW': { name: '強化晶格', description: '敵軍血量 +35% · 所有異常持續 +25%' },
    en: { name: 'Reinforced Lattice', description: 'Enemy HP +35% · Status durations +25%' },
  },
  mut_volatile_packets: {
    'zh-TW': { name: '揮發封包', description: '敵軍陣亡時引爆 12% 最大血量熱能濺射' },
    en: { name: 'Volatile Packets', description: 'Defeated foes explode for 12% Max HP thermal splash' },
  },
  mut_quantum_inflation: {
    'zh-TW': { name: '量子通膨', description: '碎片掉落 +40% · 商店刷新費用 +25%' },
    en: { name: 'Quantum Inflation', description: 'Shard drops +40% · Shop reroll cost +25%' },
  },
  mut_phase_storm: {
    'zh-TW': { name: '相位風暴', description: '非首領敵週期橫向閃現 · 我方暴傷 +30%' },
    en: { name: 'Phase Storm', description: 'Non-bosses phase-shift sideways · Player Crit DMG +30%' },
  },
  mut_glass_firewall: {
    'zh-TW': { name: '玻璃防線', description: '防線承傷 +35% · 我方全武器攻擊 +30%' },
    en: { name: 'Glass Firewall', description: 'Firewall takes +35% DMG · All player weapons +30% ATK' },
  },
  mut_recursive_elites: {
    'zh-TW': { name: '遞迴菁英', description: '菁英出現率加倍 · 擊殺必掉超載充能' },
    en: { name: 'Recursive Elites', description: '2x Elite spawn rate · Elites drop Overdrive charge' },
  },
  mut_singularity_tide: {
    'zh-TW': { name: '奇點狂潮', description: '敵血 +20% 移速 +15% · 連攜傷害 +25%' },
    en: { name: 'Singularity Tide', description: 'Enemy HP +20% & Speed +15% · Combo DMG +25%' },
  },
};

// ============================================================================
// 11. All 8 Wave Shop Stat Mods
// ============================================================================
const STAT_MODS_LOC: Record<string, Record<LanguageCode, LocalizedStatMod>> = {
  mod_atk_10: {
    'zh-TW': { title: '超頻匯流 +10%', description: '全武器攻擊 +10%' },
    en: { title: 'Overclock Bus +10%', description: 'All weapon ATK +10%' },
  },
  mod_atk_18: {
    'zh-TW': { title: '量子增幅 +18%', description: '全武器攻擊 +18%' },
    en: { title: 'Quantum Amp +18%', description: 'All weapon ATK +18%' },
  },
  mod_crit_rate: {
    'zh-TW': { title: '精密光學 +8%', description: '全域暴擊率 +8%' },
    en: { title: 'Precision Optics +8%', description: 'Global Crit Rate +8%' },
  },
  mod_crit_mult: {
    'zh-TW': { title: '致命向量 +25%', description: '全域暴擊傷 +25%' },
    en: { title: 'Lethal Vector +25%', description: 'Global Crit DMG +25%' },
  },
  mod_armor_pen: {
    'zh-TW': { title: '相位穿透 +12%', description: '無視敵方抗性 12%' },
    en: { title: 'Phase Pen +12%', description: 'Ignore 12% enemy Res' },
  },
  mod_cdr_8: {
    'zh-TW': { title: '冷卻迴路 -8%', description: '全域技能冷卻 -8%' },
    en: { title: 'Cooling Loop -8%', description: 'Global Cooldown -8%' },
  },
  mod_wall_heal: {
    'zh-TW': { title: '防線焊補 +220', description: '立即回復防線護盾 +220' },
    en: { title: 'Wall Weld +220', description: 'Restore +220 Firewall HP' },
  },
  mod_max_hp: {
    'zh-TW': { title: '強化裝甲 +180', description: '防線上限 +180 並回復 +180' },
    en: { title: 'Reinforced Plating +180', description: 'Max Wall HP +180 & heal +180' },
  },
};

// ============================================================================
// Public Getters
// ============================================================================
export function getLocalizedCore(coreId: string, lang: LanguageCode = 'zh-TW'): LocalizedCore {
  const entry = CORES_LOC[coreId];
  if (entry) return entry[lang];
  return {
    name: coreId,
    subtitle: '',
    overdriveName: '',
    overdriveDesc: '',
    positiveRule: '',
    negativeConstraint: '',
    unlockDesc: '',
  };
}

export function getLocalizedSkillName(skillId: string, lang: LanguageCode = 'zh-TW'): string {
  const entry = SKILLS_LOC[skillId];
  if (entry) return entry[lang].name;
  return (lang === 'en' ? SKILL_EN_SHORT_NAMES[skillId] : SKILL_ZH_NAMES[skillId]) ?? skillId;
}

export function getLocalizedSkill(skillId: string, lang: LanguageCode = 'zh-TW'): LocalizedSkill {
  const entry = SKILLS_LOC[skillId];
  const shortName = (lang === 'en' ? SKILL_EN_SHORT_NAMES[skillId] : SKILL_ZH_NAMES[skillId]) ?? skillId;
  const icon = SKILL_ICONS[skillId] ?? '◈';
  return {
    name: entry ? entry[lang].name : shortName,
    shortName,
    badge: `[${icon} ${shortName}]`,
    description: entry ? entry[lang].description : '',
  };
}

export function getLocalizedChain(chainId: string, lang: LanguageCode = 'zh-TW'): LocalizedChain {
  const entry = CHAINS_LOC[chainId];
  if (entry) return entry[lang];
  return { name: chainId, description: '' };
}

export function getLocalizedCombo(comboId: string, lang: LanguageCode = 'zh-TW'): LocalizedCombo {
  const entry = COMBOS_LOC[comboId];
  if (entry) return entry[lang];
  return { name: comboId, description: '' };
}

export function getLocalizedHardpoint(
  hardpointId: string,
  lang: LanguageCode = 'zh-TW',
): LocalizedHardpoint {
  const entry = HARDPOINTS_LOC[hardpointId];
  if (entry) return entry[lang];
  return { name: hardpointId, description: '' };
}

export function getLocalizedChip(
  chipId: string,
  lang: LanguageCode = 'zh-TW',
  socket?: ChipSocketType,
  rarity?: ChipRarity,
): LocalizedChip {
  const entry = CHIPS_LOC[chipId];
  const socketLabel = socket ? t(`chips.socket.${socket}`, lang) : '';
  const rarityLabel = rarity ? t(`chips.rarity.${rarity}`, lang) : '';
  if (entry) {
    return {
      ...entry[lang],
      socketLabel,
      rarityLabel,
    };
  }
  return {
    name: chipId,
    description: '',
    unlockHint: '',
    socketLabel,
    rarityLabel,
  };
}

export function getLocalizedFirmwareBranch(
  branch: FirmwareNodeDef['branch'],
  lang: LanguageCode = 'zh-TW',
): string {
  return t(`firmware.branch.${branch}`, lang);
}

export function getLocalizedFirmware(
  nodeId: string,
  lang: LanguageCode = 'zh-TW',
  branch?: FirmwareNodeDef['branch'],
): LocalizedFirmware {
  const entry = FIRMWARE_LOC[nodeId];
  const resolvedBranch: FirmwareNodeDef['branch'] =
    branch ??
    (nodeId.startsWith('fw_off')
      ? 'offense'
      : nodeId.startsWith('fw_def')
        ? 'defense'
        : nodeId.startsWith('fw_eco')
          ? 'economy'
          : 'utility');
  const branchLabel = getLocalizedFirmwareBranch(resolvedBranch, lang);
  if (entry) {
    return {
      ...entry[lang],
      branchLabel,
    };
  }
  return { name: nodeId, description: '', branchLabel };
}

export function getLocalizedSectorName(sector: number, lang: LanguageCode = 'zh-TW'): string {
  return SECTORS_LOC[sector]?.[lang] ?? `${t('deploy.sector', lang)} ${sector}`;
}

export function getLocalizedStage(stageId: number, lang: LanguageCode = 'zh-TW'): LocalizedStage {
  const entry = STAGES_LOC[stageId];
  const sector = Math.max(1, Math.min(6, Math.ceil(stageId / 6)));
  const sectorName = getLocalizedSectorName(sector, lang);
  if (entry) {
    return {
      name: entry[lang].name,
      sectorName,
      mutatorDesc: entry[lang].mutatorDesc,
    };
  }
  return {
    name: `${t('deploy.stage', lang)} ${stageId}`,
    sectorName,
    mutatorDesc: '',
  };
}

export function getLocalizedBoss(bossId: string, lang: LanguageCode = 'zh-TW'): LocalizedBoss {
  const entry = BOSSES_LOC[bossId];
  if (entry) return entry[lang];
  return { name: bossId, description: '', phases: [] };
}

export function getLocalizedMutator(
  mutatorId: string,
  lang: LanguageCode = 'zh-TW',
): LocalizedMutator {
  const entry = MUTATORS_LOC[mutatorId];
  if (entry) return entry[lang];
  return { name: mutatorId, description: '' };
}

export function getLocalizedStatMod(
  modId: string,
  lang: LanguageCode = 'zh-TW',
): LocalizedStatMod {
  const entry = STAT_MODS_LOC[modId];
  if (entry) return entry[lang];
  return { title: modId, description: '' };
}

export function getLocalizedEnemyArchetype(
  armorType: EnemyArmorType,
  lang: LanguageCode = 'zh-TW',
) {
  return getArmorIntel(armorType, lang);
}

// Export all IDs for automated purity & coverage tests
export const ALL_LOCALIZED_CORE_IDS = Object.keys(CORES_LOC) as readonly string[];
export const ALL_LOCALIZED_SKILL_IDS = Object.keys(SKILLS_LOC) as readonly string[];
export const ALL_LOCALIZED_CHAIN_IDS = Object.keys(CHAINS_LOC) as readonly string[];
export const ALL_LOCALIZED_COMBO_IDS = Object.keys(COMBOS_LOC) as readonly string[];
export const ALL_LOCALIZED_HARDPOINT_IDS = Object.keys(HARDPOINTS_LOC) as readonly string[];
export const ALL_LOCALIZED_CHIP_IDS = Object.keys(CHIPS_LOC) as readonly string[];
export const ALL_LOCALIZED_FIRMWARE_IDS = Object.keys(FIRMWARE_LOC) as readonly string[];
export const ALL_LOCALIZED_STAGE_IDS = Object.keys(STAGES_LOC).map(Number) as readonly number[];
export const ALL_LOCALIZED_BOSS_IDS = Object.keys(BOSSES_LOC) as readonly string[];
export const ALL_LOCALIZED_MUTATOR_IDS = Object.keys(MUTATORS_LOC) as readonly string[];
export const ALL_LOCALIZED_STAT_MOD_IDS = Object.keys(STAT_MODS_LOC) as readonly string[];
