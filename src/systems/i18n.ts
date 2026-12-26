import {
  ELEMENT_AFFINITY_MATRIX,
  SKILL_EN_SHORT_NAMES,
  SKILL_ICONS,
  SKILL_TAXONOMY,
  SKILL_ZH_NAMES,
  type AttackModeTag,
  type DamageScopeTag,
  type ElementType,
  type EnemyArmorType,
  type LanguageCode,
  type SkillTag,
  type StatusEffectType,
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

const STATUS_LABELS: Record<LanguageCode, Record<StatusEffectType, string>> = {
  'zh-TW': {
    burn: '燃燒',
    slow: '減速',
    paralyze: '麻痺',
    shatter: '碎甲',
    vulnerable: '易傷',
    vortex_pull: '牽引',
    glitch_mark: '故障標記',
    chill: '寒意',
    frozen: '凍結',
  },
  en: {
    burn: 'Burn',
    slow: 'Slow',
    paralyze: 'Paralyze',
    shatter: 'Shatter',
    vulnerable: 'Vulnerable',
    vortex_pull: 'Vortex Pull',
    glitch_mark: 'Glitch Mark',
    chill: 'Chill',
    frozen: 'Frozen',
  },
};

const SKILL_TAG_LABELS: Record<LanguageCode, Record<SkillTag, string>> = {
  'zh-TW': {
    kinetic: '動能',
    thermal: '熱能',
    voltaic: '電弧',
    photonic: '光子',
    graviton: '引力',
    cryo: '極寒',
    projectile: '投射',
    area: '範圍',
    beam: '光束',
    summon: '召喚',
    field: '力場',
    dot: '持續傷害',
    rapid: '連射',
    pierce: '穿透',
    blast: '爆破',
    chain: '連鎖',
    single: '單體',
  },
  en: {
    kinetic: 'Kinetic',
    thermal: 'Thermal',
    voltaic: 'Voltaic',
    photonic: 'Photonic',
    graviton: 'Graviton',
    cryo: 'Cryo',
    projectile: 'Projectile',
    area: 'Area',
    beam: 'Beam',
    summon: 'Summon',
    field: 'Field',
    dot: 'DoT',
    rapid: 'Rapid',
    pierce: 'Pierce',
    blast: 'Blast',
    chain: 'Chain',
    single: 'Single',
  },
};

const ARMOR_META: Record<
  EnemyArmorType,
  { sides: number; name: Record<LanguageCode, string>; trait: Record<LanguageCode, string> }
> = {
  swarm_poly: {
    sides: 3,
    name: { 'zh-TW': '蜂群三角', en: 'Swarm Poly' },
    trait: { 'zh-TW': '高速集群突進', en: 'Fast swarm rush' },
  },
  armored_hex: {
    sides: 6,
    name: { 'zh-TW': '重甲六邊', en: 'Armored Hex' },
    trait: { 'zh-TW': '高防裝甲減傷', en: 'Heavy armor plating' },
  },
  phase_prism: {
    sides: 4,
    name: { 'zh-TW': '相位稜鏡', en: 'Phase Prism' },
    trait: { 'zh-TW': '週期橫向閃現', en: 'Periodic lateral blink' },
  },
  fractal_regen: {
    sides: 5,
    name: { 'zh-TW': '分形再生', en: 'Fractal Regen' },
    trait: { 'zh-TW': '未受持續傷害時回血', en: 'Regenerates unless afflicted by DoT' },
  },
  null_boss: {
    sides: 8,
    name: { 'zh-TW': '奇點首領', en: 'Null Boss' },
    trait: { 'zh-TW': '多階段首領機制', en: 'Multi-phase boss mechanics' },
  },
};

const DICT: Record<LanguageCode, Record<string, string>> = {
  'zh-TW': {
    // Hub tabs & App Shell
    'hub.deploy': '出擊',
    'hub.cores': '核心',
    'hub.chips': '晶片',
    'hub.firmware': '韌體',
    'hub.store': '商店',
    'hub.settings': '設定',
    'hub.tab.deploy': '01 出擊',
    'hub.tab.cores': '02 核心',
    'hub.tab.loadout': '03 晶片與韌體',
    'hub.tab.system': '04 商店與設定',
    'hub.subtab.chips': '插件算力',
    'hub.subtab.firmware': '韌體校準',
    'hub.subtab.store': '擴充與贊助',
    'hub.subtab.settings': '系統與無障礙',
    'hub.manifesto': '零抽卡 · 零廣告 · 零體力 · 零數值課金',
    'hub.build_inspector': '構築碼檢視',
    'hub.close': '關閉',

    // Deploy
    'deploy.start': '開始防禦',
    'deploy.mode': '作戰模式',
    'deploy.mode.campaign': '戰役',
    'deploy.mode.endless': '無盡',
    'deploy.mode.daily_base': '每日標準榜',
    'deploy.mode.daily_open': '每日開放榜',
    'deploy.mode.boss_rush': '首領連戰',
    'deploy.stage': '關卡',
    'deploy.sector': '戰區',
    'deploy.waves': '波次',
    'deploy.threat': '威脅等級',
    'deploy.seed': '種子碼',
    'deploy.intel': '敵軍情報',
    'deploy.weak': '弱點',
    'deploy.resist': '抗性',
    'deploy.boss': '戰區首領',
    'deploy.mutator': '關卡詞綴',
    'deploy.boss_rush_locked': '需先通關任一戰區解鎖首領連戰',
    'deploy.daily_base_note': '僅限基礎內容，禁止極寒協議擴充套件',
    'deploy.daily_open_note': '允許所有已授權擴充內容同場競技',
    'deploy.endless_best': '最高無盡紀錄',
    'deploy.cleared': '已通關',

    // Cores
    'cores.primary': '主武器',
    'cores.overdrive': '超載技',
    'cores.rule_plus': '強化規則',
    'cores.rule_minus': '限制代價',
    'cores.aux_slots': '副技能槽',
    'cores.hp': '防線護盾',
    'cores.armor': '裝甲',
    'cores.hardpoints': '防線模組槽',
    'cores.selected': '已裝備',
    'cores.select': '裝備核心',
    'cores.locked': '未解鎖',
    'cores.dlc_locked': '需授權極寒協議 (DLC 1)',
    'cores.unlock_cond': '解鎖條件',

    // Chips & Firmware
    'chips.capacity': '算力容量',
    'chips.equip': '裝備',
    'chips.unequip': '卸下',
    'chips.craft': '藍圖合成',
    'chips.salvage': '分解回收',
    'chips.duplicate_ok': '不分插槽可重複堆疊',
    'chips.equipped_count': '已裝數量',
    'chips.pcb_rack': '主機板算力針腳',
    'chips.socket.all': '全部',
    'chips.socket.CPU': '運算核心',
    'chips.socket.GPU': '繪圖矩陣',
    'chips.socket.RAM': '快取記憶',
    'chips.socket.PSU': '電源模組',
    'chips.socket.BUS': '匯流排',
    'chips.socket.LIDAR': '光達感測',
    'chips.rarity.common': '標準',
    'chips.rarity.rare': '稀有',
    'chips.rarity.overclock': '超頻',
    'firmware.cap_note': '基礎攻防合計上限 +25%',
    'firmware.upgrade': '校準升級',
    'firmware.maxed': '已滿級',
    'firmware.ne': '神經能',
    'firmware.flux': '矽通量',
    'firmware.branch.offense': '攻擊校準',
    'firmware.branch.defense': '防禦校準',
    'firmware.branch.economy': '經濟校準',
    'firmware.branch.utility': '機能校準',

    // Store & Settings
    'store.dlc_cryo': '極寒協議 (DLC 1)',
    'store.dlc_cryo_desc': '4 台極寒核心、4 項極寒技能、8 張連攜卡、6 關極寒金庫與 6 枚極寒晶片',
    'store.supporter': '霓虹贊助包',
    'store.supporter_desc': '純外觀視覺主題與開發支持，零數值加成',
    'store.owned': '已擁有',
    'store.unlock': '解鎖',
    'store.enable': '啟用',
    'store.disable': '停用',
    'store.sandbox_note': '本地沙盒模式：可直接切換授權狀態測試跨平台降級保護',
    'store.four_zero': '零抽卡 · 零廣告 · 零體力 · 零數值課金',
    'settings.language': '介面語言',
    'settings.theme': '視覺主題',
    'settings.theme.cyber_neon': '賽博霓虹',
    'settings.theme.retro_crt': '復古映像管',
    'settings.theme.outrun_sunset': '落日合成波',
    'settings.layout': '版面配置',
    'settings.layout.auto': '自動偵測',
    'settings.layout.pc_landscape': '桌面橫向',
    'settings.layout.mobile_portrait': '行動直向',
    'settings.cvd': '色覺友善配色',
    'settings.cvd.normal': '標準',
    'settings.cvd.protanopia': '紅色盲友善',
    'settings.cvd.deuteranopia': '綠色盲友善',
    'settings.cvd.tritanopia': '藍黃盲友善',
    'settings.font_scale': '字體縮放',
    'settings.photosafe': '光敏保護模式',
    'settings.screen_shake': '畫面震動',
    'settings.bloom': '霓虹泛光強度',
    'settings.handedness': '行動端慣用手',
    'settings.hand.right': '右手佈局',
    'settings.hand.left': '左手鏡像',
    'settings.audio_master': '主音量',
    'settings.audio_bgm': '背景音樂',
    'settings.audio_combat': '戰鬥音效',
    'settings.audio_ui': '介面音效',
    'settings.audio_alert': '首領警報',
    'settings.audio_sfx': '音效',
    'settings.mute': '靜音',
    'settings.unmute': '取消靜音',
    'settings.on': '開啟',
    'settings.off': '關閉',
    'settings.save_export': '匯出存檔',
    'settings.save_import': '匯入存檔',

    // Battle HUD
    'hud.wave': '波次',
    'hud.hp': '防線護盾',
    'hud.shards': '碎片',
    'hud.overdrive': '超載',
    'hud.overdrive_ready': '超載就緒',
    'hud.overdrive_active': '超載啟動中',
    'hud.enemies': '剩餘敵軍',
    'hud.carry_over': '殘留敵軍',
    'hud.speed': '倍速',
    'hud.pause': '暫停',
    'hud.ping': '集火標記',
    'hud.dps': '秒傷',
    'hud.dps_panel': '即時秒傷統計',
    'hud.hardpoints': '防線模組',
    'hud.ready': '就緒',
    'hud.muted_slot': '已凍結',
    'hud.sell': '售出 +50%',
    'hud.sell_confirm': '確認售出',
    'hud.early_bonus': '早清獎金',

    // Wave Shop
    'shop.title': '波次商店',
    'shop.next_wave': '下一波',
    'shop.reroll': '刷新',
    'shop.free_reroll': '免費刷新',
    'shop.lock': '鎖定',
    'shop.locked': '已鎖定',
    'shop.buy': '購買',
    'shop.sold': '已售',
    'shop.synergy': '元素共鳴',
    'shop.combo': '跨技連攜',
    'shop.keystone': '核心質變',
    'shop.sub.skill_new': '新副武器',
    'shop.sub.primary_up': '主武升階',
    'shop.sub.aux_up': '副武升階',
    'shop.sub.chain_t1': '進化 一階',
    'shop.sub.chain_t2': '進化 二階',
    'shop.sub.combo': '跨技連攜',
    'shop.sub.hardpoint': '防線模組',
    'shop.sub.stat_mod': '系統強化',
    'shop.desc.equip_aux': '裝備至副技能槽',
    'shop.desc.skill_up': '傷害 +22%',
    'shop.combo_hint': '可觸發連攜',
    'shop.aux_strip': '已裝備技能',

    // Enemy Intel
    'intel.title': '敵軍情報',
    'intel.sides': '多邊形階數',
    'intel.trait': '行為特性',
    'intel.weakness': '弱點屬性',
    'intel.resistance': '抗性屬性',
    'intel.none': '無',
    'intel.boss_mechanic': '首領機制',

    // Pause
    'pause.title': '作戰暫停',
    'pause.resume': '繼續作戰',
    'pause.restart': '重新開始',
    'pause.abort': '返回基地',
    'pause.audio': '音訊與回饋控制',

    // Post-Run Summary
    'summary.victory': '防禦成功',
    'summary.defeat': '防線失守',
    'summary.waves_cleared': '通過波次',
    'summary.total_kills': '擊殺總數',
    'summary.total_damage': '總傷害量',
    'summary.combos': '觸發連攜',
    'summary.rewards': '結算獎勵',
    'summary.dps_breakdown': '技能輸出佔比',
    'summary.fairness_seal': '四零公平認證 · 純技術通關',
    'summary.build_code': '流派構築碼',
    'summary.copy': '複製',
    'summary.retry': '再次挑戰',
    'summary.hub': '返回基地',

    // Build Inspector
    'inspector.title': '構築碼檢視與套用',
    'inspector.placeholder': '貼上構築碼以檢視並套用核心與晶片配置',
    'inspector.inspect': '解析構築',
    'inspector.apply': '一鍵套用配裝',
    'inspector.core': '守衛核心',
    'inspector.stage': '目標關卡',
    'inspector.skills': '技能配置',
    'inspector.combos': '連攜紀錄',
    'inspector.chips': '晶片配置',
    'inspector.empty': '無',

    // Canvas Overlays & Floating Text
    'canvas.danger_zone': '警戒區',
    'canvas.breach_alert': '防線突防警報',
    'canvas.mutator': '詞綴',
    'canvas.muted': '槽位凍結',
    'canvas.shield_break': '破盾',
    'canvas.purge': '爆燃清場',
    'canvas.overdrive': '超載啟動',
    'canvas.combo': '連攜觸發',
    'canvas.heal': '護盾回復',
    'canvas.boss_incoming': '首領來襲',
    'canvas.priority_ping': '集火',
    'canvas.frozen': '凍結',
    'canvas.shatter': '碎甲',
    'canvas.execute': '處決',
    'canvas.blocked': '格擋',

    // Errors & Toasts
    'err.unknown_chip': '查無此晶片藍圖',
    'err.compute_exceeded': '算力容量不足',
    'err.chip_already_owned': '已擁有此晶片藍圖',
    'err.insufficient_flux': '矽通量不足',
    'err.invalid_save': '存檔格式無效',
    'err.save_signature_mismatch': '存檔完整性簽章驗證失敗',
    'err.malformed_json': '存檔資料解析失敗',
    'err.daily_base_no_dlc': '每日標準榜禁止使用任何擴充內容',
    'err.daily_base_no_dlc_core': '每日標準榜禁止使用擴充守衛核心',
    'err.daily_base_no_dlc_skill': '每日標準榜禁止使用擴充技能',
    'err.daily_base_no_dlc_combo': '每日標準榜禁止使用擴充連攜卡',
    'err.daily_base_no_dlc_chip': '每日標準榜禁止使用擴充晶片',
    'err.insufficient_shards': '碎片不足',
    'err.aux_slots_full': '副技能槽已滿',
    'err.hardpoint_slots_full': '防線模組槽已滿',
    'err.item_sold': '此商品已售出',
    'err.not_in_shop': '目前非商店階段',
    'err.item_not_found': '找不到指定商品',
    'err.save_imported': '存檔已匯入並驗證完成',
    'err.save_exported': '已複製簽章存檔至剪貼簿',
    'err.build_copied': '已複製構築碼',
    'err.build_applied': '已套用構築碼核心與晶片配置',
    'err.build_invalid': '無效的構築碼格式',
    'err.dlc_required': '需授權極寒協議 (DLC 1)',
    'err.insufficient_ne': '神經能不足',
  },
  en: {
    // Hub tabs & App Shell
    'hub.deploy': 'Deploy',
    'hub.cores': 'Cores',
    'hub.chips': 'Chips',
    'hub.firmware': 'Firmware',
    'hub.store': 'Store',
    'hub.settings': 'Settings',
    'hub.tab.deploy': '01 Deploy',
    'hub.tab.cores': '02 Cores',
    'hub.tab.loadout': '03 Chips & Firmware',
    'hub.tab.system': '04 Store & Settings',
    'hub.subtab.chips': 'Chip Rack',
    'hub.subtab.firmware': 'Firmware',
    'hub.subtab.store': 'DLC & Store',
    'hub.subtab.settings': 'Settings',
    'hub.manifesto': 'Zero Gacha · Zero Ads · Zero Stamina · Zero P2W',
    'hub.build_inspector': 'Build Inspector',
    'hub.close': 'Close',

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
    'deploy.waves': 'Waves',
    'deploy.threat': 'Threat',
    'deploy.seed': 'Seed',
    'deploy.intel': 'Enemy Intel',
    'deploy.weak': 'Weak',
    'deploy.resist': 'Resist',
    'deploy.boss': 'Sector Boss',
    'deploy.mutator': 'Stage Mutator',
    'deploy.boss_rush_locked': 'Clear any sector to unlock Boss Rush',
    'deploy.daily_base_note': 'Base pool only — DLC content strictly forbidden',
    'deploy.daily_open_note': 'All entitled DLC content allowed',
    'deploy.endless_best': 'Best Endless Wave',
    'deploy.cleared': 'Cleared',

    // Cores
    'cores.primary': 'Primary',
    'cores.overdrive': 'Overdrive',
    'cores.rule_plus': 'Bonus',
    'cores.rule_minus': 'Constraint',
    'cores.aux_slots': 'Aux Slots',
    'cores.hp': 'Wall HP',
    'cores.armor': 'Armor',
    'cores.hardpoints': 'Hardpoints',
    'cores.selected': 'Equipped',
    'cores.select': 'Equip Core',
    'cores.locked': 'Locked',
    'cores.dlc_locked': 'Requires DLC 1: Cryogenic Protocol',
    'cores.unlock_cond': 'Unlock',

    // Chips & Firmware
    'chips.capacity': 'Compute TB',
    'chips.equip': 'Equip',
    'chips.unequip': 'Remove',
    'chips.craft': 'Fab Craft',
    'chips.salvage': 'Salvage',
    'chips.duplicate_ok': 'Socket-free duplicate stacking',
    'chips.equipped_count': 'Equipped',
    'chips.pcb_rack': 'Motherboard Compute Pins',
    'chips.socket.all': 'All',
    'chips.socket.CPU': 'CPU',
    'chips.socket.GPU': 'GPU',
    'chips.socket.RAM': 'RAM',
    'chips.socket.PSU': 'PSU',
    'chips.socket.BUS': 'BUS',
    'chips.socket.LIDAR': 'LIDAR',
    'chips.rarity.common': 'Common',
    'chips.rarity.rare': 'Rare',
    'chips.rarity.overclock': 'Overclock',
    'firmware.cap_note': 'Base Stat Cap +25%',
    'firmware.upgrade': 'Calibrate',
    'firmware.maxed': 'MAX',
    'firmware.ne': 'NE',
    'firmware.flux': 'Flux',
    'firmware.branch.offense': 'Offense',
    'firmware.branch.defense': 'Defense',
    'firmware.branch.economy': 'Economy',
    'firmware.branch.utility': 'Utility',

    // Store & Settings
    'store.dlc_cryo': 'DLC 1: Cryogenic Protocol',
    'store.dlc_cryo_desc': '4 Cryo Cores, 4 Cryo Skills, 8 Combos, 6 Cryogenic Vault stages & 6 Cryo Chips',
    'store.supporter': 'Neon Supporter Pack',
    'store.supporter_desc': 'Cosmetic visual themes to support development — 0% power boost',
    'store.owned': 'Owned',
    'store.unlock': 'Unlock',
    'store.enable': 'Enable',
    'store.disable': 'Disable',
    'store.sandbox_note': 'Local sandbox: toggle entitlements freely to verify cross-platform fallback',
    'store.four_zero': 'Zero Gacha · Zero Ads · Zero Stamina · Zero P2W',
    'settings.language': 'Language',
    'settings.theme': 'Theme',
    'settings.theme.cyber_neon': 'Cyber Neon',
    'settings.theme.retro_crt': 'Retro CRT',
    'settings.theme.outrun_sunset': 'Outrun Sunset',
    'settings.layout': 'Layout',
    'settings.layout.auto': 'Auto',
    'settings.layout.pc_landscape': 'PC Landscape',
    'settings.layout.mobile_portrait': 'Mobile Portrait',
    'settings.cvd': 'Colorblind Preset',
    'settings.cvd.normal': 'Normal',
    'settings.cvd.protanopia': 'Protanopia',
    'settings.cvd.deuteranopia': 'Deuteranopia',
    'settings.cvd.tritanopia': 'Tritanopia',
    'settings.font_scale': 'Font Scale',
    'settings.photosafe': 'Photosafe Mode',
    'settings.screen_shake': 'Screen Shake',
    'settings.bloom': 'Bloom Intensity',
    'settings.handedness': 'Mobile Handedness',
    'settings.hand.right': 'Right-Handed',
    'settings.hand.left': 'Left-Handed Mirror',
    'settings.audio_master': 'Master',
    'settings.audio_bgm': 'BGM',
    'settings.audio_combat': 'Combat SFX',
    'settings.audio_ui': 'UI SFX',
    'settings.audio_alert': 'Boss Alert',
    'settings.audio_sfx': 'SFX',
    'settings.mute': 'Mute',
    'settings.unmute': 'Unmute',
    'settings.on': 'ON',
    'settings.off': 'OFF',
    'settings.save_export': 'Export Save',
    'settings.save_import': 'Import Save',

    // Battle HUD
    'hud.wave': 'WAVE',
    'hud.hp': 'WALL',
    'hud.shards': 'SHARDS',
    'hud.overdrive': 'OVERDRIVE',
    'hud.overdrive_ready': 'READY',
    'hud.overdrive_active': 'ACTIVE',
    'hud.enemies': 'LEFT',
    'hud.carry_over': 'CARRY-OVER',
    'hud.speed': 'SPEED',
    'hud.pause': 'PAUSE',
    'hud.ping': 'PING',
    'hud.dps': 'DPS',
    'hud.dps_panel': 'LIVE DPS',
    'hud.hardpoints': 'HARDPOINTS',
    'hud.ready': 'READY',
    'hud.muted_slot': 'MUTED',
    'hud.sell': 'Sell +50%',
    'hud.sell_confirm': 'Confirm Sell',
    'hud.early_bonus': 'Early Clear',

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
    'shop.sub.skill_new': 'New Aux',
    'shop.sub.primary_up': 'Primary Up',
    'shop.sub.aux_up': 'Aux Up',
    'shop.sub.chain_t1': 'Evo T1',
    'shop.sub.chain_t2': 'Evo T2',
    'shop.sub.combo': 'Cross Combo',
    'shop.sub.hardpoint': 'Hardpoint',
    'shop.sub.stat_mod': 'System Mod',
    'shop.desc.equip_aux': 'Equip to Aux slot',
    'shop.desc.skill_up': 'Damage +22%',
    'shop.combo_hint': 'Combo Ready',
    'shop.aux_strip': 'Equipped Skills',

    // Enemy Intel
    'intel.title': 'ENEMY INTEL',
    'intel.sides': 'Sides',
    'intel.trait': 'Trait',
    'intel.weakness': 'Weak',
    'intel.resistance': 'Resist',
    'intel.none': 'None',
    'intel.boss_mechanic': 'Boss Mechanic',

    // Pause
    'pause.title': 'PAUSED',
    'pause.resume': 'Resume',
    'pause.restart': 'Restart',
    'pause.abort': 'Return to Hub',
    'pause.audio': 'Audio & Feedback',

    // Post-Run Summary
    'summary.victory': 'DEFENSE CLEARED',
    'summary.defeat': 'FIREWALL BREACHED',
    'summary.waves_cleared': 'Waves',
    'summary.total_kills': 'Kills',
    'summary.total_damage': 'Damage',
    'summary.combos': 'Combos',
    'summary.rewards': 'Rewards',
    'summary.dps_breakdown': 'Skill DPS Share',
    'summary.fairness_seal': 'Four-Zero Fair Play Verified',
    'summary.build_code': 'Build Code',
    'summary.copy': 'Copy',
    'summary.retry': 'Retry',
    'summary.hub': 'Hub',

    // Build Inspector
    'inspector.title': 'Build Code Inspector',
    'inspector.placeholder': 'Paste build code to inspect and apply core & chip loadout',
    'inspector.inspect': 'Inspect',
    'inspector.apply': 'Apply Loadout',
    'inspector.core': 'Guardian Core',
    'inspector.stage': 'Target Stage',
    'inspector.skills': 'Skills',
    'inspector.combos': 'Combos',
    'inspector.chips': 'Chips',
    'inspector.empty': 'None',

    // Canvas Overlays & Floating Text
    'canvas.danger_zone': 'DANGER ZONE',
    'canvas.breach_alert': 'BREACH ALERT',
    'canvas.mutator': 'MUTATOR',
    'canvas.muted': 'MUTED',
    'canvas.shield_break': 'SHIELD BREAK',
    'canvas.purge': 'PURGE',
    'canvas.overdrive': 'OVERDRIVE',
    'canvas.combo': 'COMBO',
    'canvas.heal': 'HEAL',
    'canvas.boss_incoming': 'BOSS INCOMING',
    'canvas.priority_ping': 'FOCUS',
    'canvas.frozen': 'FROZEN',
    'canvas.shatter': 'SHATTER',
    'canvas.execute': 'EXECUTE',
    'canvas.blocked': 'BLOCKED',

    // Errors & Toasts
    'err.unknown_chip': 'Unknown chip blueprint.',
    'err.compute_exceeded': 'Compute capacity exceeded',
    'err.chip_already_owned': 'Chip blueprint already owned.',
    'err.insufficient_flux': 'Insufficient Silicon Flux',
    'err.invalid_save': 'Invalid save structure.',
    'err.save_signature_mismatch': 'Save integrity signature mismatch.',
    'err.malformed_json': 'Malformed JSON save data.',
    'err.daily_base_no_dlc': 'DLC content is strictly forbidden on the Standard Base Pool leaderboard.',
    'err.daily_base_no_dlc_core': 'DLC core cannot be submitted to the Base leaderboard.',
    'err.daily_base_no_dlc_skill': 'DLC skill cannot be submitted to the Base leaderboard.',
    'err.daily_base_no_dlc_combo': 'DLC combo cannot be submitted to the Base leaderboard.',
    'err.daily_base_no_dlc_chip': 'DLC chip cannot be submitted to the Base leaderboard.',
    'err.insufficient_shards': 'Insufficient Data Shards.',
    'err.aux_slots_full': 'Auxiliary skill slots are full.',
    'err.hardpoint_slots_full': 'Hardpoint module slots are full.',
    'err.item_sold': 'Item already purchased.',
    'err.not_in_shop': 'Not currently in shop phase.',
    'err.item_not_found': 'Shop item not found.',
    'err.save_imported': 'Save imported and verified.',
    'err.save_exported': 'Signed save copied to clipboard.',
    'err.build_copied': 'Build code copied.',
    'err.build_applied': 'Core and chip loadout applied.',
    'err.build_invalid': 'Invalid build code format.',
    'err.dlc_required': 'Requires DLC 1: Cryogenic Protocol.',
    'err.insufficient_ne': 'Insufficient Neural Energy.',
  },
};

export function t(key: string, lang: LanguageCode = 'zh-TW'): string {
  return DICT[lang]?.[key] ?? DICT['en']?.[key] ?? key;
}

export function getElementLabel(el: ElementType, lang: LanguageCode = 'zh-TW'): string {
  return ELEMENT_LABELS[lang][el];
}

export function getDeliveryLabel(mode: AttackModeTag, lang: LanguageCode = 'zh-TW'): string {
  return ATTACK_MODE_LABELS[lang][mode];
}

export function getScopeLabel(scope: DamageScopeTag, lang: LanguageCode = 'zh-TW'): string {
  return DAMAGE_SCOPE_LABELS[lang][scope];
}

export function getStatusLabel(status: StatusEffectType, lang: LanguageCode = 'zh-TW'): string {
  return STATUS_LABELS[lang][status];
}

export function getSkillTagLabel(tag: SkillTag, lang: LanguageCode = 'zh-TW'): string {
  return SKILL_TAG_LABELS[lang][tag];
}

export function formatSkillBadge(skillId: string, lang: LanguageCode = 'zh-TW'): string {
  const icon = SKILL_ICONS[skillId] ?? '◈';
  const nameMap = lang === 'en' ? SKILL_EN_SHORT_NAMES : SKILL_ZH_NAMES;
  const name = nameMap[skillId] ?? skillId;
  return `[${icon} ${name}]`;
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

export function getAllDictKeys(): readonly string[] {
  return Object.keys(DICT['zh-TW']);
}
