import {
  ELEMENT_AFFINITY_MATRIX,
  SKILL_TAXONOMY,
  type AttackModeTag,
  type DamageScopeTag,
  type ElementType,
  type EnemyArmorType,
  type LanguageCode,
} from '../types/contracts.ts';

const ELEMENT_LABELS: Record<LanguageCode, Record<ElementType, string>> = {
  'zh-TW': {
    kinetic: '動能',
    thermal: '熱能',
    voltaic: '電弧',
    photonic: '光子',
    graviton: '引力',
    cryo: '極寒',
  },
  en: {
    kinetic: 'Kinetic',
    thermal: 'Thermal',
    voltaic: 'Voltaic',
    photonic: 'Photonic',
    graviton: 'Graviton',
    cryo: 'Cryo',
  },
};

const ATTACK_MODE_LABELS: Record<LanguageCode, Record<AttackModeTag, string>> = {
  'zh-TW': {
    direct: '直射',
    beam: '光束',
    lob: '拋射',
    homing: '追蹤',
    field: '力場',
    summon: '召喚',
    bounce: '彈射',
    boomerang: '迴旋',
    sweep: '掃蕩',
  },
  en: {
    direct: 'Direct',
    beam: 'Beam',
    lob: 'Lob',
    homing: 'Homing',
    field: 'Field',
    summon: 'Summon',
    bounce: 'Bounce',
    boomerang: 'Boomerang',
    sweep: 'Sweep',
  },
};

const DAMAGE_SCOPE_LABELS: Record<LanguageCode, Record<DamageScopeTag, string>> = {
  'zh-TW': {
    single: '單體',
    aoe: '範圍',
    pierce: '穿透',
    chain: '連鎖',
  },
  en: {
    single: 'Single',
    aoe: 'AOE',
    pierce: 'Pierce',
    chain: 'Chain',
  },
};

const ARMOR_META: Record<
  EnemyArmorType,
  { sides: number; name: Record<LanguageCode, string>; trait: Record<LanguageCode, string> }
> = {
  swarm_poly: {
    sides: 3,
    name: { 'zh-TW': '蜂群三角', en: 'Swarm Poly' },
    trait: { 'zh-TW': '高速集群', en: 'Fast swarm' },
  },
  armored_hex: {
    sides: 6,
    name: { 'zh-TW': '重甲六邊', en: 'Armored Hex' },
    trait: { 'zh-TW': '高防減傷', en: 'Heavy armor' },
  },
  phase_prism: {
    sides: 4,
    name: { 'zh-TW': '相位稜鏡', en: 'Phase Prism' },
    trait: { 'zh-TW': '橫向閃現', en: 'Lateral blink' },
  },
  fractal_regen: {
    sides: 5,
    name: { 'zh-TW': '分形再生', en: 'Fractal Regen' },
    trait: { 'zh-TW': '持續回血', en: 'Regen unless DoT' },
  },
  null_boss: {
    sides: 8,
    name: { 'zh-TW': '奇點首領', en: 'Null Boss' },
    trait: { 'zh-TW': '多階段機制', en: 'Multi-phase' },
  },
};

const DICT: Record<LanguageCode, Record<string, string>> = {
  'zh-TW': {
    // Hub tabs
    'hub.deploy': '出擊',
    'hub.cores': '核心',
    'hub.chips': '晶片',
    'hub.firmware': '韌體',
    'hub.store': '商店',
    'hub.settings': '設定',

    // Deploy
    'deploy.start': '開始防禦',
    'deploy.mode': '模式',
    'deploy.mode.campaign': '戰役',
    'deploy.mode.endless': '無盡',
    'deploy.mode.daily_base': '每日(標準)',
    'deploy.mode.daily_open': '每日(開放)',
    'deploy.mode.boss_rush': '首領連戰',
    'deploy.stage': '關卡',
    'deploy.sector': '扇區',
    'deploy.threat': '威脅等級',
    'deploy.seed': '種子碼',
    'deploy.intel': '敵軍情報',
    'deploy.weak': '弱點',
    'deploy.resist': '抗性',

    // Cores
    'cores.primary': '主武器',
    'cores.overdrive': '超載',
    'cores.rule_plus': '強化規則',
    'cores.rule_minus': '限制代價',
    'cores.aux_slots': '副技能槽',
    'cores.hp': '防火牆HP',
    'cores.armor': '裝甲',
    'cores.selected': '已裝備',
    'cores.select': '裝備',
    'cores.locked': '未解鎖',

    // Chips & Firmware
    'chips.capacity': '算力容量',
    'chips.equip': '裝備',
    'chips.unequip': '卸下',
    'chips.craft': '藍圖合成',
    'chips.salvage': '分解',
    'chips.duplicate_ok': '可重複裝備',
    'firmware.cap_note': '基礎屬性上限 +25%',
    'firmware.upgrade': '校準',
    'firmware.maxed': '已滿級',
    'firmware.ne': '神經能',
    'firmware.flux': '矽晶流',

    // Store & Settings
    'store.dlc_cryo': 'DLC 1: 極寒協議',
    'store.supporter': '霓虹贊助包',
    'store.owned': '已擁有',
    'store.unlock': '解鎖',
    'store.four_zero': '零抽卡 · 零廣告 · 零體力 · 零數值課金',
    'settings.language': '語言',
    'settings.theme': '視覺主題',
    'settings.layout': '版面配置',
    'settings.cvd': '色覺友善',
    'settings.font_scale': '字體縮放',
    'settings.photosafe': '光敏保護',
    'settings.audio_master': '主音量',
    'settings.audio_bgm': '音樂',
    'settings.audio_sfx': '音效',
    'settings.mute': '靜音',
    'settings.save_export': '匯出存檔',
    'settings.save_import': '匯入存檔',

    // Battle HUD
    'hud.wave': '波次',
    'hud.hp': '防火牆',
    'hud.shards': '碎片',
    'hud.overdrive': '超載',
    'hud.overdrive_ready': '就緒 [SPACE]',
    'hud.enemies': '剩餘',
    'hud.speed': '倍速',
    'hud.pause': '暫停',
    'hud.ping': '集火標記',
    'hud.dps': 'DPS',

    // Wave Shop
    'shop.title': '波次商店',
    'shop.next_wave': '下一波',
    'shop.reroll': '刷新',
    'shop.free_reroll': '免費刷新',
    'shop.lock': '鎖定',
    'shop.locked': '已鎖定',
    'shop.buy': '購買',
    'shop.sold': '已售',
    'shop.synergy': '標籤共鳴',
    'shop.combo': '組合技',
    'shop.keystone': '核心質變',

    // Enemy Intel
    'intel.title': '敵軍情報',
    'intel.sides': '邊形',
    'intel.trait': '特性',
    'intel.weakness': '弱點屬性',
    'intel.resistance': '抗性屬性',
    'intel.none': '無',

    // Pause
    'pause.title': '作戰暫停',
    'pause.resume': '繼續',
    'pause.restart': '重開',
    'pause.abort': '返回基地',

    // Post-Run Summary
    'summary.victory': '防禦成功',
    'summary.defeat': '防火牆失守',
    'summary.waves_cleared': '通過波次',
    'summary.total_kills': '擊殺數',
    'summary.total_damage': '總傷害',
    'summary.combos': '觸發組合',
    'summary.rewards': '結算獎勵',
    'summary.build_code': '流派碼',
    'summary.copy': '複製',
    'summary.retry': '再次挑戰',
    'summary.hub': '返回基地',
  },
  en: {
    // Hub tabs
    'hub.deploy': 'Deploy',
    'hub.cores': 'Cores',
    'hub.chips': 'Chips',
    'hub.firmware': 'Firmware',
    'hub.store': 'Store',
    'hub.settings': 'Settings',

    // Deploy
    'deploy.start': 'LAUNCH',
    'deploy.mode': 'Mode',
    'deploy.mode.campaign': 'Campaign',
    'deploy.mode.endless': 'Endless',
    'deploy.mode.daily_base': 'Daily (Base)',
    'deploy.mode.daily_open': 'Daily (Open)',
    'deploy.mode.boss_rush': 'Boss Rush',
    'deploy.stage': 'Stage',
    'deploy.sector': 'Sector',
    'deploy.threat': 'Threat',
    'deploy.seed': 'Seed',
    'deploy.intel': 'Enemy Intel',
    'deploy.weak': 'Weak',
    'deploy.resist': 'Resist',

    // Cores
    'cores.primary': 'Primary',
    'cores.overdrive': 'Overdrive',
    'cores.rule_plus': 'Bonus',
    'cores.rule_minus': 'Constraint',
    'cores.aux_slots': 'Aux Slots',
    'cores.hp': 'Wall HP',
    'cores.armor': 'Armor',
    'cores.selected': 'Equipped',
    'cores.select': 'Equip',
    'cores.locked': 'Locked',

    // Chips & Firmware
    'chips.capacity': 'Compute TB',
    'chips.equip': 'Equip',
    'chips.unequip': 'Remove',
    'chips.craft': 'Fab Craft',
    'chips.salvage': 'Salvage',
    'chips.duplicate_ok': 'Duplicates OK',
    'firmware.cap_note': 'Stat Cap +25%',
    'firmware.upgrade': 'Calibrate',
    'firmware.maxed': 'MAX',
    'firmware.ne': 'NE',
    'firmware.flux': 'Flux',

    // Store & Settings
    'store.dlc_cryo': 'DLC 1: Cryogenic Protocol',
    'store.supporter': 'Neon Supporter Pack',
    'store.owned': 'Owned',
    'store.unlock': 'Unlock',
    'store.four_zero': 'Zero Gacha · Zero Ads · Zero Stamina · Zero P2W',
    'settings.language': 'Language',
    'settings.theme': 'Theme',
    'settings.layout': 'Layout',
    'settings.cvd': 'Colorblind',
    'settings.font_scale': 'Font Scale',
    'settings.photosafe': 'Photosafe',
    'settings.audio_master': 'Master',
    'settings.audio_bgm': 'BGM',
    'settings.audio_sfx': 'SFX',
    'settings.mute': 'Mute',
    'settings.save_export': 'Export Save',
    'settings.save_import': 'Import Save',

    // Battle HUD
    'hud.wave': 'WAVE',
    'hud.hp': 'WALL',
    'hud.shards': 'SHARDS',
    'hud.overdrive': 'OVERDRIVE',
    'hud.overdrive_ready': 'READY [SPACE]',
    'hud.enemies': 'LEFT',
    'hud.speed': 'SPEED',
    'hud.pause': 'PAUSE',
    'hud.ping': 'PING',
    'hud.dps': 'DPS',

    // Wave Shop
    'shop.title': 'WAVE SHOP',
    'shop.next_wave': 'NEXT WAVE',
    'shop.reroll': 'Reroll',
    'shop.free_reroll': 'Free Reroll',
    'shop.lock': 'Lock',
    'shop.locked': 'Locked',
    'shop.buy': 'Buy',
    'shop.sold': 'Sold',
    'shop.synergy': 'Synergies',
    'shop.combo': 'Combo',
    'shop.keystone': 'Keystone',

    // Enemy Intel
    'intel.title': 'ENEMY INTEL',
    'intel.sides': 'Sides',
    'intel.trait': 'Trait',
    'intel.weakness': 'Weak',
    'intel.resistance': 'Resist',
    'intel.none': 'None',

    // Pause
    'pause.title': 'PAUSED',
    'pause.resume': 'Resume',
    'pause.restart': 'Restart',
    'pause.abort': 'Return to Hub',

    // Post-Run Summary
    'summary.victory': 'DEFENSE CLEARED',
    'summary.defeat': 'FIREWALL BREACHED',
    'summary.waves_cleared': 'Waves',
    'summary.total_kills': 'Kills',
    'summary.total_damage': 'Damage',
    'summary.combos': 'Combos',
    'summary.rewards': 'Rewards',
    'summary.build_code': 'Build Code',
    'summary.copy': 'Copy',
    'summary.retry': 'Retry',
    'summary.hub': 'Hub',
  },
};

export function t(key: string, lang: LanguageCode = 'zh-TW'): string {
  return DICT[lang]?.[key] ?? DICT['en']?.[key] ?? key;
}

export function getSkillTaxonomyLabels(
  skillId: string,
  lang: LanguageCode = 'zh-TW'
): { element: ElementType; elementLabel: string; attackLabel: string; scopeLabel: string } {
  const tax = SKILL_TAXONOMY[skillId] ?? {
    element: 'kinetic' as ElementType,
    attackMode: 'direct' as AttackModeTag,
    damageScope: 'single' as DamageScopeTag,
  };
  return {
    element: tax.element,
    elementLabel: ELEMENT_LABELS[lang][tax.element],
    attackLabel: ATTACK_MODE_LABELS[lang][tax.attackMode],
    scopeLabel: DAMAGE_SCOPE_LABELS[lang][tax.damageScope],
  };
}

export function getArmorIntel(
  armorType: EnemyArmorType,
  lang: LanguageCode = 'zh-TW'
): {
  name: string;
  sides: number;
  trait: string;
  weaknesses: ElementType[];
  resistances: ElementType[];
} {
  const meta = ARMOR_META[armorType];
  const row = ELEMENT_AFFINITY_MATRIX[armorType];
  const entries = Object.entries(row) as Array<[ElementType, number]>;

  const weaknesses = entries
    .filter(([, mult]) => mult > 1.0)
    .sort((a, b) => b[1] - a[1])
    .map(([el]) => el);

  const resistances = entries
    .filter(([, mult]) => mult < 1.0)
    .sort((a, b) => a[1] - b[1])
    .map(([el]) => el);

  return {
    name: meta.name[lang],
    sides: meta.sides,
    trait: meta.trait[lang],
    weaknesses,
    resistances,
  };
}
