import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../src/core/combatEngine.ts';
import { SeededPRNG } from '../src/core/prng.ts';
import { DLC_CRYOGENIC_ID } from '../src/dlc/cryogenicProtocol.ts';
import {
  canEquipChip,
  craftChipDeterministic,
} from '../src/systems/chipMotherboard.ts';
import { ContentRegistry } from '../src/systems/contentRegistry.ts';
import {
  formatSkillBadge,
  getAllDictKeys,
  getArmorIntel,
  getDeliveryLabel,
  getElementLabel,
  getScopeLabel,
  getSkillTagLabel,
  getSkillTaxonomyLabels,
  getStatusLabel,
  t,
} from '../src/systems/i18n.ts';
import {
  ALL_LOCALIZED_BOSS_IDS,
  ALL_LOCALIZED_CHAIN_IDS,
  ALL_LOCALIZED_CHIP_IDS,
  ALL_LOCALIZED_COMBO_IDS,
  ALL_LOCALIZED_CORE_IDS,
  ALL_LOCALIZED_FIRMWARE_IDS,
  ALL_LOCALIZED_HARDPOINT_IDS,
  ALL_LOCALIZED_MUTATOR_IDS,
  ALL_LOCALIZED_SKILL_IDS,
  ALL_LOCALIZED_STAGE_IDS,
  ALL_LOCALIZED_STAT_MOD_IDS,
  getLocalizedBoss,
  getLocalizedChain,
  getLocalizedChip,
  getLocalizedCombo,
  getLocalizedCore,
  getLocalizedEnemyArchetype,
  getLocalizedFirmware,
  getLocalizedHardpoint,
  getLocalizedMutator,
  getLocalizedSkill,
  getLocalizedStage,
  getLocalizedStatMod,
} from '../src/systems/localizedData.ts';
import { createDefaultSaveData } from '../src/systems/saveAndEntitlement.ts';
import {
  computeTagSynergies,
  generateShopOfferings,
  type WaveShopContext,
} from '../src/systems/waveShop.ts';
import {
  type AttackModeTag,
  type DamageScopeTag,
  type ElementType,
  type EnemyArmorType,
  type LanguageCode,
  type SkillTag,
  type StatusEffectType,
} from '../src/types/contracts.ts';
import { formatSemanticRichText } from '../src/ui/semanticText.ts';

const CJK_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF]/;

const STRAY_EN_WORDS = [
  'Wave',
  'Shop',
  'Overdrive',
  'Shield',
  'Damage',
  'Burn',
  'Slow',
  'Shatter',
  'Paralyze',
  'Vulnerable',
  'Kinetic',
  'Thermal',
  'Voltaic',
  'Photonic',
  'Graviton',
  'Cryo',
  'Buy',
  'Sell',
  'Lock',
  'Reroll',
  'Clear',
  'Boss',
  'Stage',
  'Core',
  'Chip',
  'Firmware',
  'Audio',
  'Shake',
] as const;

const STRAY_EN_REGEX = new RegExp(`\\b(${STRAY_EN_WORDS.join('|')})\\b`, 'i');

const ALL_ARMOR_TYPES: readonly EnemyArmorType[] = [
  'swarm_poly',
  'armored_hex',
  'phase_prism',
  'fractal_regen',
  'null_boss',
];

const ALL_ELEMENTS: readonly ElementType[] = [
  'kinetic',
  'thermal',
  'voltaic',
  'photonic',
  'graviton',
  'cryo',
];

const ALL_ATTACK_MODES: readonly AttackModeTag[] = [
  'direct',
  'beam',
  'lob',
  'homing',
  'field',
  'summon',
  'bounce',
  'boomerang',
  'sweep',
];

const ALL_DAMAGE_SCOPES: readonly DamageScopeTag[] = ['single', 'aoe', 'pierce', 'chain'];

const ALL_STATUSES: readonly StatusEffectType[] = [
  'burn',
  'slow',
  'paralyze',
  'shatter',
  'vulnerable',
  'vortex_pull',
  'glitch_mark',
  'chill',
  'frozen',
];

const ALL_SKILL_TAGS: readonly SkillTag[] = [
  'kinetic',
  'thermal',
  'voltaic',
  'photonic',
  'graviton',
  'cryo',
  'projectile',
  'area',
  'beam',
  'summon',
  'field',
  'dot',
  'rapid',
  'pierce',
  'blast',
  'chain',
  'single',
];

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

function assertNoCjk(entries: Array<{ label: string; value: string }>): void {
  const leaks: string[] = [];
  for (const { label, value } of entries) {
    if (CJK_REGEX.test(value)) {
      leaks.push(`${label}: "${value}"`);
    }
  }
  expect(leaks, `CJK characters leaked into EN strings:\n${leaks.join('\n')}`).toEqual([]);
}

function assertNoStrayEnglish(entries: Array<{ label: string; value: string }>): void {
  const leaks: string[] = [];
  for (const { label, value } of entries) {
    // Allowlist brand/DLC/unit tokens before testing stray English gameplay/UI words
    const cleaned = value.replace(/\b(NULLWALL|DLC 1|TB|NE|FPS|ID)\b/g, '');
    const match = STRAY_EN_REGEX.exec(cleaned);
    if (match) {
      leaks.push(`${label} (matched "${match[0]}"): "${value}"`);
    }
  }
  expect(leaks, `Stray English words leaked into zh-TW strings:\n${leaks.join('\n')}`).toEqual([]);
}

function collectLocalizedEntityEntries(
  registry: ContentRegistry,
  lang: LanguageCode,
): Array<{ label: string; value: string }> {
  const entries: Array<{ label: string; value: string }> = [];

  for (const id of ALL_LOCALIZED_CORE_IDS) {
    const loc = getLocalizedCore(id, lang);
    entries.push(
      { label: `core.${id}.name`, value: loc.name },
      { label: `core.${id}.subtitle`, value: loc.subtitle },
      { label: `core.${id}.overdriveName`, value: loc.overdriveName },
      { label: `core.${id}.overdriveDesc`, value: loc.overdriveDesc },
      { label: `core.${id}.positiveRule`, value: loc.positiveRule },
      { label: `core.${id}.negativeConstraint`, value: loc.negativeConstraint },
      { label: `core.${id}.unlockDesc`, value: loc.unlockDesc },
    );
  }

  for (const id of ALL_LOCALIZED_SKILL_IDS) {
    const loc = getLocalizedSkill(id, lang);
    entries.push(
      { label: `skill.${id}.name`, value: loc.name },
      { label: `skill.${id}.shortName`, value: loc.shortName },
      { label: `skill.${id}.badge`, value: loc.badge },
      { label: `skill.${id}.description`, value: loc.description },
    );
  }

  for (const id of ALL_LOCALIZED_CHAIN_IDS) {
    const loc = getLocalizedChain(id, lang);
    entries.push(
      { label: `chain.${id}.name`, value: loc.name },
      { label: `chain.${id}.description`, value: loc.description },
    );
  }

  for (const id of ALL_LOCALIZED_COMBO_IDS) {
    const loc = getLocalizedCombo(id, lang);
    entries.push(
      { label: `combo.${id}.name`, value: loc.name },
      { label: `combo.${id}.description`, value: loc.description },
    );
  }

  for (const id of ALL_LOCALIZED_HARDPOINT_IDS) {
    const loc = getLocalizedHardpoint(id, lang);
    entries.push(
      { label: `hardpoint.${id}.name`, value: loc.name },
      { label: `hardpoint.${id}.description`, value: loc.description },
    );
  }

  for (const id of ALL_LOCALIZED_CHIP_IDS) {
    const def = registry.getChip(id);
    const loc = getLocalizedChip(id, lang, def?.socket, def?.rarity);
    entries.push(
      { label: `chip.${id}.name`, value: loc.name },
      { label: `chip.${id}.description`, value: loc.description },
      { label: `chip.${id}.unlockHint`, value: loc.unlockHint },
      { label: `chip.${id}.socketLabel`, value: loc.socketLabel },
      { label: `chip.${id}.rarityLabel`, value: loc.rarityLabel },
    );
  }

  for (const id of ALL_LOCALIZED_FIRMWARE_IDS) {
    const loc = getLocalizedFirmware(id, lang);
    entries.push(
      { label: `firmware.${id}.name`, value: loc.name },
      { label: `firmware.${id}.description`, value: loc.description },
      { label: `firmware.${id}.branchLabel`, value: loc.branchLabel },
    );
  }

  for (const id of ALL_LOCALIZED_STAGE_IDS) {
    const loc = getLocalizedStage(id, lang);
    entries.push(
      { label: `stage.${id}.name`, value: loc.name },
      { label: `stage.${id}.sectorName`, value: loc.sectorName },
      { label: `stage.${id}.mutatorDesc`, value: loc.mutatorDesc },
    );
  }

  for (const id of ALL_LOCALIZED_BOSS_IDS) {
    const loc = getLocalizedBoss(id, lang);
    entries.push(
      { label: `boss.${id}.name`, value: loc.name },
      { label: `boss.${id}.description`, value: loc.description },
    );
    loc.phases.forEach((phase, idx) => {
      entries.push({ label: `boss.${id}.phases[${idx}]`, value: phase });
    });
  }

  for (const id of ALL_LOCALIZED_MUTATOR_IDS) {
    const loc = getLocalizedMutator(id, lang);
    entries.push(
      { label: `mutator.${id}.name`, value: loc.name },
      { label: `mutator.${id}.description`, value: loc.description },
    );
  }

  for (const id of ALL_LOCALIZED_STAT_MOD_IDS) {
    const loc = getLocalizedStatMod(id, lang);
    entries.push(
      { label: `statMod.${id}.title`, value: loc.title },
      { label: `statMod.${id}.description`, value: loc.description },
    );
  }

  for (const armor of ALL_ARMOR_TYPES) {
    const loc = getLocalizedEnemyArchetype(armor, lang);
    entries.push(
      { label: `enemy.${armor}.name`, value: loc.name },
      { label: `enemy.${armor}.trait`, value: loc.trait },
    );
  }

  return entries;
}

function buildRepresentativeShopContexts(): WaveShopContext[] {
  return [
    // Open aux slots, early wave (generates skill_new, skill_upgrade, chain, hardpoint, stat_mod)
    {
      wave: 2,
      coreId: 'aegis_01',
      primarySkill: {
        skillId: 'pulse_repeater',
        level: 1,
        chains: {},
        cooldownTimer: 0,
        totalDamageDealt: 0,
      },
      auxSkills: [],
      activeCombos: [],
      hardpoints: [],
      slotCount: 5,
    },
    // Full aux slots, mid-late wave with eligible combos & keystones
    {
      wave: 10,
      coreId: 'pyroclast_x',
      primarySkill: {
        skillId: 'napalm_missile',
        level: 3,
        chains: {},
        cooldownTimer: 0,
        totalDamageDealt: 0,
      },
      auxSkills: [
        { skillId: 'arc_coil', level: 2, chains: {}, cooldownTimer: 0, totalDamageDealt: 0 },
        { skillId: 'prism_beam', level: 2, chains: {}, cooldownTimer: 0, totalDamageDealt: 0 },
        { skillId: 'gravity_well', level: 2, chains: {}, cooldownTimer: 0, totalDamageDealt: 0 },
        { skillId: 'rail_spike', level: 2, chains: {}, cooldownTimer: 0, totalDamageDealt: 0 },
      ],
      activeCombos: [],
      hardpoints: [],
      slotCount: 5,
    },
    // DLC Cryogenic core with cryo skills & combos
    {
      wave: 12,
      coreId: 'glacier_0',
      primarySkill: {
        skillId: 'cryo_lance',
        level: 3,
        chains: {},
        cooldownTimer: 0,
        totalDamageDealt: 0,
      },
      auxSkills: [
        { skillId: 'frost_nova_ring', level: 2, chains: {}, cooldownTimer: 0, totalDamageDealt: 0 },
        { skillId: 'glacial_mortar', level: 2, chains: {}, cooldownTimer: 0, totalDamageDealt: 0 },
      ],
      activeCombos: [],
      hardpoints: [],
      slotCount: 5,
    },
  ];
}

describe('NULLWALL v2.2 — Bilingual Purity, Zero Duplicate Shop Info & setLanguage Consistency', () => {
  const registry = new ContentRegistry([DLC_CRYOGENIC_ID]);

  it('verifies complete localized entity coverage counts', () => {
    expect(ALL_LOCALIZED_CORE_IDS.length).toBe(12);
    expect(ALL_LOCALIZED_SKILL_IDS.length).toBe(16);
    expect(ALL_LOCALIZED_CHAIN_IDS.length).toBe(96);
    expect(ALL_LOCALIZED_COMBO_IDS.length).toBe(18);
    expect(ALL_LOCALIZED_HARDPOINT_IDS.length).toBe(6);
    expect(ALL_LOCALIZED_CHIP_IDS.length).toBe(30);
    expect(ALL_LOCALIZED_FIRMWARE_IDS.length).toBe(40);
    expect(ALL_LOCALIZED_STAGE_IDS.length).toBe(36);
    expect(ALL_LOCALIZED_BOSS_IDS.length).toBe(6);
    expect(ALL_LOCALIZED_MUTATOR_IDS.length).toBe(8);
    expect(ALL_LOCALIZED_STAT_MOD_IDS.length).toBe(8);
    expect(ALL_ARMOR_TYPES.length).toBe(5);
  });

  describe('1. EN Purity (Zero CJK characters)', () => {
    it('contains zero CJK across all DICT keys and i18n helper labels in EN', () => {
      const entries: Array<{ label: string; value: string }> = [];

      for (const key of getAllDictKeys()) {
        entries.push({ label: `DICT['en']['${key}']`, value: t(key, 'en') });
      }
      for (const el of ALL_ELEMENTS) {
        entries.push({ label: `element.${el}`, value: getElementLabel(el, 'en') });
      }
      for (const mode of ALL_ATTACK_MODES) {
        entries.push({ label: `delivery.${mode}`, value: getDeliveryLabel(mode, 'en') });
      }
      for (const scope of ALL_DAMAGE_SCOPES) {
        entries.push({ label: `scope.${scope}`, value: getScopeLabel(scope, 'en') });
      }
      for (const status of ALL_STATUSES) {
        entries.push({ label: `status.${status}`, value: getStatusLabel(status, 'en') });
      }
      for (const tag of ALL_SKILL_TAGS) {
        entries.push({ label: `skillTag.${tag}`, value: getSkillTagLabel(tag, 'en') });
      }
      for (const skillId of ALL_LOCALIZED_SKILL_IDS) {
        entries.push({ label: `badge.${skillId}`, value: formatSkillBadge(skillId, 'en') });
        const tax = getSkillTaxonomyLabels(skillId, 'en');
        entries.push(
          { label: `tax.${skillId}.element`, value: tax.elementLabel },
          { label: `tax.${skillId}.attack`, value: tax.attackLabel },
          { label: `tax.${skillId}.scope`, value: tax.scopeLabel },
        );
      }
      for (const armor of ALL_ARMOR_TYPES) {
        const intel = getArmorIntel(armor, 'en');
        entries.push(
          { label: `armor.${armor}.name`, value: intel.name },
          { label: `armor.${armor}.trait`, value: intel.trait },
        );
      }

      assertNoCjk(entries);
    });

    it('contains zero CJK across all localizedData.ts entities in EN', () => {
      const entries = collectLocalizedEntityEntries(registry, 'en');
      expect(entries.length).toBeGreaterThan(500);
      assertNoCjk(entries);
    });

    it('contains zero CJK in computeTagSynergies(..., "en") across all tiers (0/2/3/4)', () => {
      const entries: Array<{ label: string; value: string }> = [];
      for (const count of [0, 1, 2, 3, 4]) {
        const synergies = computeTagSynergies(
          {
            thermal: count,
            voltaic: count,
            photonic: count,
            kinetic: count,
            graviton: count,
            cryo: count,
          },
          'en',
        );
        for (const m of synergies.milestones) {
          entries.push({ label: `synergy.${m.tag}.count${count}`, value: m.summary });
        }
      }
      assertNoCjk(entries);
    });

    it('contains zero CJK in generateShopOfferings(..., "en") across 60 rolls', () => {
      const entries: Array<{ label: string; value: string }> = [];
      const contexts = buildRepresentativeShopContexts();

      for (let c = 0; c < contexts.length; c++) {
        const ctx = contexts[c]!;
        for (let r = 0; r < 20; r++) {
          const prng = new SeededPRNG(10000 + c * 100 + r);
          const items = generateShopOfferings(ctx, registry, prng, 'en');
          expect(items.length).toBeGreaterThan(0);
          for (const item of items) {
            entries.push(
              { label: `shop[c${c}r${r}].${item.kind}.${item.refId}.title`, value: item.title },
              {
                label: `shop[c${c}r${r}].${item.kind}.${item.refId}.subtitle`,
                value: item.subtitle,
              },
              {
                label: `shop[c${c}r${r}].${item.kind}.${item.refId}.description`,
                value: item.description,
              },
            );
          }
        }
      }

      assertNoCjk(entries);
    });

    it('contains zero CJK in canEquipChip(..., "en") & craftChipDeterministic(..., "en") error reasons', () => {
      const lookup = (id: string) => registry.getChip(id);
      const entries: Array<{ label: string; value: string }> = [];

      const unknownEquip = canEquipChip([], 'nonexistent_chip', lookup, 24, false, 'en');
      expect(unknownEquip.ok).toBe(false);
      expect(unknownEquip.reason).toBeTruthy();
      entries.push({ label: 'canEquipChip.unknown', value: unknownEquip.reason! });

      const overCapEquip = canEquipChip(
        [
          'chip_cpu_bifurcation',
          'chip_gpu_thermal_cascade',
          'chip_ram_giant_slayer',
          'chip_psu_bastion_tank',
        ],
        'chip_lidar_long_range',
        lookup,
        24,
        false,
        'en',
      );
      expect(overCapEquip.ok).toBe(false);
      expect(overCapEquip.reason).toBeTruthy();
      entries.push({ label: 'canEquipChip.overCap', value: overCapEquip.reason! });

      const save = createDefaultSaveData();
      const unknownCraft = craftChipDeterministic(save, 'nonexistent_chip', lookup, 'en');
      expect(unknownCraft.ok).toBe(false);
      expect(unknownCraft.reason).toBeTruthy();
      entries.push({ label: 'craftChip.unknown', value: unknownCraft.reason! });

      const ownedChipId = save.unlockedChipIds[0]!;
      const ownedCraft = craftChipDeterministic(save, ownedChipId, lookup, 'en');
      expect(ownedCraft.ok).toBe(false);
      expect(ownedCraft.reason).toBeTruthy();
      entries.push({ label: 'craftChip.alreadyOwned', value: ownedCraft.reason! });

      const poorSave = { ...save, siliconFlux: 0 };
      const unownedChip = registry
        .getAllChips()
        .find((c) => !poorSave.unlockedChipIds.includes(c.id))!;
      const poorCraft = craftChipDeterministic(poorSave, unownedChip.id, lookup, 'en');
      expect(poorCraft.ok).toBe(false);
      expect(poorCraft.reason).toBeTruthy();
      entries.push({ label: 'craftChip.insufficientFlux', value: poorCraft.reason! });

      assertNoCjk(entries);
    });

    it('contains zero CJK in formatSemanticRichText(..., "normal", false, "en")', () => {
      const samples = [
        'Hits apply +1 [燃燒] & [碎甲] for 3s [上限 5] [冷卻 2s]',
        '[電弧] [麻痺] [故障標記] [光子] [易傷] [引力] [減速] [牽引]',
        '[極寒] [寒意] [凍結] [動能] [熱能]',
        '[投射] [光束] [力場] [範圍] [召喚] [爆破] [連鎖] [連射] [穿透] [單體] [持續傷害] [連攜]',
        getLocalizedCore('pyroclast_x', 'en').positiveRule,
        getLocalizedCombo(ALL_LOCALIZED_COMBO_IDS[0]!, 'en').description,
      ];

      const entries = samples.map((sample, idx) => ({
        label: `richText.en[${idx}]`,
        value: stripHtmlTags(formatSemanticRichText(sample, 'normal', false, 'en')),
      }));

      assertNoCjk(entries);
    });
  });

  describe('2. zh-TW Purity (Zero Stray English UI/Gameplay Words)', () => {
    it('contains zero stray English words across all DICT keys in zh-TW', () => {
      const entries = getAllDictKeys().map((key) => ({
        label: `DICT['zh-TW']['${key}']`,
        value: t(key, 'zh-TW'),
      }));
      assertNoStrayEnglish(entries);
    });

    it('contains zero stray English words across all localizedData.ts names & descriptions in zh-TW', () => {
      const entries = collectLocalizedEntityEntries(registry, 'zh-TW');
      expect(entries.length).toBeGreaterThan(500);
      assertNoStrayEnglish(entries);
    });

    it('contains zero stray English words in computeTagSynergies(..., "zh-TW") across all tiers', () => {
      const entries: Array<{ label: string; value: string }> = [];
      for (const count of [0, 1, 2, 3, 4]) {
        const synergies = computeTagSynergies(
          {
            thermal: count,
            voltaic: count,
            photonic: count,
            kinetic: count,
            graviton: count,
            cryo: count,
          },
          'zh-TW',
        );
        for (const m of synergies.milestones) {
          entries.push({ label: `synergy.${m.tag}.count${count}`, value: m.summary });
        }
      }
      assertNoStrayEnglish(entries);
    });

    it('contains zero stray English words in generateShopOfferings(..., "zh-TW") across 60 rolls', () => {
      const entries: Array<{ label: string; value: string }> = [];
      const contexts = buildRepresentativeShopContexts();

      for (let c = 0; c < contexts.length; c++) {
        const ctx = contexts[c]!;
        for (let r = 0; r < 20; r++) {
          const prng = new SeededPRNG(20000 + c * 100 + r);
          const items = generateShopOfferings(ctx, registry, prng, 'zh-TW');
          expect(items.length).toBeGreaterThan(0);
          for (const item of items) {
            entries.push(
              { label: `shop[c${c}r${r}].${item.kind}.${item.refId}.title`, value: item.title },
              {
                label: `shop[c${c}r${r}].${item.kind}.${item.refId}.subtitle`,
                value: item.subtitle,
              },
              {
                label: `shop[c${c}r${r}].${item.kind}.${item.refId}.description`,
                value: item.description,
              },
            );
          }
        }
      }

      assertNoStrayEnglish(entries);
    });

    it('contains zero stray English words in formatSemanticRichText(..., "normal", false, "zh-TW")', () => {
      const samples = [
        '命中附加 [Burn] 與 [Shatter] 持續 3s [CAP 5] [ICD 2s]',
        '[Voltaic] [Paralyze] [Glitch Mark] [Photonic] [Vulnerable] [Graviton] [Slow] [Vortex Pull]',
        '[Cryo] [Chill] [Frozen] [Kinetic] [Thermal]',
        '[Projectile] [Beam] [Field] [Area] [Summon] [Blast] [Chain] [Rapid] [Pierce] [Single] [DoT] [Combo]',
        getLocalizedCore('glacier_0', 'zh-TW').overdriveDesc,
        getLocalizedCore('pyroclast_x', 'zh-TW').negativeConstraint,
      ];

      const entries = samples.map((sample, idx) => ({
        label: `richText.zh-TW[${idx}]`,
        value: stripHtmlTags(formatSemanticRichText(sample, 'normal', false, 'zh-TW')),
      }));

      assertNoStrayEnglish(entries);
    });
  });

  describe('3. Zero Duplicate Info in Shop', () => {
    it('ensures item.description does not repeat the [icon+skillName] badge already in item.title in both zh-TW and en', () => {
      const contexts = buildRepresentativeShopContexts();
      const langs: LanguageCode[] = ['zh-TW', 'en'];
      const duplicates: string[] = [];

      for (const lang of langs) {
        const allBadges = ALL_LOCALIZED_SKILL_IDS.map((id) => formatSkillBadge(id, lang));
        for (let c = 0; c < contexts.length; c++) {
          const ctx = contexts[c]!;
          for (let r = 0; r < 25; r++) {
            const prng = new SeededPRNG(30000 + c * 100 + r);
            const items = generateShopOfferings(ctx, registry, prng, lang);
            for (const item of items) {
              for (const badge of allBadges) {
                if (item.title.includes(badge) && item.description.includes(badge)) {
                  duplicates.push(
                    `[${lang}] ${item.kind}:${item.refId} repeats badge ${badge} in description "${item.description}" (title: "${item.title}")`,
                  );
                }
              }
            }
          }
        }
      }

      expect(duplicates).toEqual([]);
    });
  });

  describe('4. CombatEngine.setLanguage Consistency', () => {
    it('switches shop offering language cleanly between en and zh-TW without mutating RNG or losing locked/purchased flags', () => {
      const makeEngine = () =>
        new CombatEngine(
          {
            coreId: 'aegis_01',
            stageId: 1,
            mode: 'campaign',
            threatLevel: 0,
            seed: 2026099,
            equippedChipIds: ['chip_cpu_ballistics', 'chip_lidar_point_blank'],
            firmwareLevels: {},
            enabledDlcIds: [DLC_CRYOGENIC_ID],
          },
          registry,
        );

      const engine = makeEngine();
      const controlEngine = makeEngine();

      // Advance both engines to Wave 1 shop phase
      for (const eng of [engine, controlEngine]) {
        for (let i = 0; i < 60 * 40; i++) {
          if (eng.getSnapshot().phase !== 'combat') break;
          eng.step(1 / 60);
        }
        expect(eng.getSnapshot().phase).toBe('shop');
      }

      const initialShop = engine.getSnapshot().shopItems;
      expect(initialShop.length).toBeGreaterThanOrEqual(4);

      // Buy one affordable item and lock another item on both engines identically
      const affordableItem = initialShop.find(
        (item) => !item.purchased && item.cost <= engine.getSnapshot().shards,
      );
      expect(affordableItem).toBeDefined();

      const lockTarget = initialShop.find((item) => item.uid !== affordableItem!.uid)!;
      expect(lockTarget).toBeDefined();

      expect(engine.buyShopItem(affordableItem!.uid).ok).toBe(true);
      expect(controlEngine.buyShopItem(affordableItem!.uid).ok).toBe(true);

      expect(engine.toggleLockShopItem(lockTarget.uid)).toBe(true);
      expect(controlEngine.toggleLockShopItem(lockTarget.uid)).toBe(true);

      const beforeSwitch = engine.getSnapshot().shopItems.map((i) => ({
        kind: i.kind,
        refId: i.refId,
        cost: i.cost,
        locked: i.locked,
        purchased: i.purchased,
      }));

      // Switch to EN
      engine.setLanguage('en');
      expect(engine.getLanguage()).toBe('en');

      const enShop = engine.getSnapshot().shopItems;
      expect(enShop.length).toBe(beforeSwitch.length);
      for (let i = 0; i < enShop.length; i++) {
        const item = enShop[i]!;
        const prev = beforeSwitch[i]!;
        expect(item.kind).toBe(prev.kind);
        expect(item.refId).toBe(prev.refId);
        expect(item.cost).toBe(prev.cost);
        expect(item.locked).toBe(prev.locked);
        expect(item.purchased).toBe(prev.purchased);
        expect(CJK_REGEX.test(item.title)).toBe(false);
        expect(CJK_REGEX.test(item.subtitle)).toBe(false);
        expect(CJK_REGEX.test(item.description)).toBe(false);
      }

      // Switch back to zh-TW
      engine.setLanguage('zh-TW');
      expect(engine.getLanguage()).toBe('zh-TW');

      const zhShop = engine.getSnapshot().shopItems;
      expect(zhShop.length).toBe(beforeSwitch.length);
      for (let i = 0; i < zhShop.length; i++) {
        const item = zhShop[i]!;
        const prev = beforeSwitch[i]!;
        expect(item.kind).toBe(prev.kind);
        expect(item.refId).toBe(prev.refId);
        expect(item.cost).toBe(prev.cost);
        expect(item.locked).toBe(prev.locked);
        expect(item.purchased).toBe(prev.purchased);
        assertNoStrayEnglish([
          { label: `zhShop[${i}].title`, value: item.title },
          { label: `zhShop[${i}].subtitle`, value: item.subtitle },
          { label: `zhShop[${i}].description`, value: item.description },
        ]);
      }

      // Verify PRNG was NOT mutated by language toggles:
      // Starting next wave and stepping combat must produce identical state to controlEngine
      expect(engine.startNextWave()).toBe(true);
      expect(controlEngine.startNextWave()).toBe(true);

      for (let i = 0; i < 60 * 10; i++) {
        engine.step(1 / 60);
        controlEngine.step(1 / 60);
      }

      const snapA = engine.getSnapshot();
      const snapB = controlEngine.getSnapshot();
      expect(snapA.wave).toBe(snapB.wave);
      expect(snapA.enemies.length).toBe(snapB.enemies.length);
      expect(snapA.stats.totalDamage).toBe(snapB.stats.totalDamage);
      expect(snapA.stats.totalKills).toBe(snapB.stats.totalKills);
      expect(snapA.shards).toBe(snapB.shards);
      expect(snapA.firewallHp).toBe(snapB.firewallHp);
    });
  });
});
