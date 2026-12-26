import {
  CVD_ELEMENT_PALETTES,
  ELEMENT_GLYPHS,
  type ColorblindPreset,
  type ElementType,
  type LanguageCode,
} from '../types/contracts.ts';

interface ElementTagRule {
  regex: RegExp;
  element: ElementType;
  en: string;
  zh: string;
}

const ELEMENT_TAG_RULES: readonly ElementTagRule[] = [
  { regex: /\[(Kinetic|動能)\]/gi, element: 'kinetic', en: 'Kinetic', zh: '動能' },
  { regex: /\[(Shatter|碎甲)\]/gi, element: 'kinetic', en: 'Shatter', zh: '碎甲' },
  { regex: /\[(Thermal|熱能)\]/gi, element: 'thermal', en: 'Thermal', zh: '熱能' },
  { regex: /\[(Burn|燃燒)\]/gi, element: 'thermal', en: 'Burn', zh: '燃燒' },
  { regex: /\[(Voltaic|電弧)\]/gi, element: 'voltaic', en: 'Voltaic', zh: '電弧' },
  { regex: /\[(Paralyze|麻痺)\]/gi, element: 'voltaic', en: 'Paralyze', zh: '麻痺' },
  { regex: /\[(Glitch Mark|故障標記)\]/gi, element: 'voltaic', en: 'Glitch Mark', zh: '故障標記' },
  { regex: /\[(Photonic|光子)\]/gi, element: 'photonic', en: 'Photonic', zh: '光子' },
  { regex: /\[(Vulnerable|易傷)\]/gi, element: 'photonic', en: 'Vulnerable', zh: '易傷' },
  { regex: /\[(Graviton|引力)\]/gi, element: 'graviton', en: 'Graviton', zh: '引力' },
  { regex: /\[(Slow|減速)\]/gi, element: 'graviton', en: 'Slow', zh: '減速' },
  { regex: /\[(Vortex Pull|牽引)\]/gi, element: 'graviton', en: 'Vortex Pull', zh: '牽引' },
  { regex: /\[(Cryo|極寒)\]/gi, element: 'cryo', en: 'Cryo', zh: '極寒' },
  { regex: /\[(Chill|寒意)\]/gi, element: 'cryo', en: 'Chill', zh: '寒意' },
  { regex: /\[(Frozen|凍結)\]/gi, element: 'cryo', en: 'Frozen', zh: '凍結' },
];

const SYSTEM_TAG_MAP: ReadonlyArray<{ en: string; zh: string }> = [
  { en: 'Projectile', zh: '投射' },
  { en: 'Beam', zh: '光束' },
  { en: 'Field', zh: '力場' },
  { en: 'Area', zh: '範圍' },
  { en: 'Summon', zh: '召喚' },
  { en: 'Blast', zh: '爆破' },
  { en: 'Chain', zh: '連鎖' },
  { en: 'Rapid', zh: '連射' },
  { en: 'Pierce', zh: '穿透' },
  { en: 'Single', zh: '單體' },
  { en: 'DoT', zh: '持續傷害' },
  { en: 'Combo', zh: '連攜' },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function localizeSystemTag(inner: string, lang?: LanguageCode): string {
  if (!lang) return inner;
  const trimmed = inner.trim();

  const capMatch = /^(?:CAP|上限)\s*(.+)$/i.exec(trimmed);
  if (capMatch && capMatch[1]) {
    const val = capMatch[1].trim();
    return lang === 'zh-TW' ? `上限 ${val}` : `CAP ${val}`;
  }

  const icdMatch = /^(?:ICD|內置冷卻|冷卻)\s*(.+)$/i.exec(trimmed);
  if (icdMatch && icdMatch[1]) {
    const val = icdMatch[1].trim();
    return lang === 'zh-TW' ? `冷卻 ${val}` : `ICD ${val}`;
  }

  const lower = trimmed.toLowerCase();
  for (const pair of SYSTEM_TAG_MAP) {
    if (lower === pair.en.toLowerCase() || trimmed === pair.zh) {
      return lang === 'zh-TW' ? pair.zh : pair.en;
    }
  }
  return trimmed;
}

/**
 * Spec v1.3 §5.2 & v2.2 Bilingual Semantic Rich-Text Formatter (XSS-safe):
 * - Body text: pure white (#F8FAFC)
 * - Positive numbers / multipliers / percentages: Tactical Yellow (#FFD60A)
 * - Negative drawbacks / penalties (e.g. -25%, -40%): Warning Coral (#FF5E5B)
 * - Element & status brackets: [Glyph Label] with CVD-safe palette color
 * - System / cap / ICD brackets: dark slate pill (#1E293B / #94A3B8)
 * - When `lang` is provided ('zh-TW' | 'en'), translates bracket tags to guarantee 100% bilingual purity.
 */
export function formatSemanticRichText(
  rawText: string,
  preset: ColorblindPreset = 'normal',
  isPenaltyLine = false,
  lang?: LanguageCode
): string {
  const palette = CVD_ELEMENT_PALETTES[preset];
  let html = escapeHtml(rawText);

  // 1. Preserve [System] / [CAP] / [ICD] tags (both EN and zh-TW) before number highlighting
  const sysPills: string[] = [];
  html = html.replace(
    /\[(Projectile|Beam|Field|Area|Summon|Blast|Chain|Rapid|Pierce|Single|DoT|Combo|投射|光束|力場|範圍|召喚|爆破|連鎖|連射|穿透|單體|持續傷害|連攜|(?:CAP|上限)\s*[^\]]+|(?:ICD|內置冷卻|冷卻)\s*[^\]]+)\]/gi,
    (_m, inner: string) => {
      const idx = sysPills.length;
      const localized = localizeSystemTag(inner, lang);
      sysPills.push(`<span class="nw-rt-sys">[${localized}]</span>`);
      return `__NWSYS_${idx}__`;
    }
  );

  // 2. Highlight negative numbers in coral (#FF5E5B) and positive/neutral numbers in tactical yellow (#FFD60A)
  html = html.replace(
    /(^|[\s(,:，。·]|[\u4e00-\u9fff])(-[0-9]+(?:\.[0-9]+)?(?:%|x|×|s|TB|°)?)(?=$|[\s),.;:!，。·]|[\u4e00-\u9fff])/g,
    '$1<span class="nw-rt-neg">$2</span>'
  );
  html = html.replace(
    /(^|[\s(,:，。·]|[\u4e00-\u9fff])(\+?[0-9]+(?:\.[0-9]+)?(?:%|x|×|s|TB|°)?)(?=$|[\s),.;:!，。·]|[\u4e00-\u9fff])/g,
    isPenaltyLine
      ? '$1<span class="nw-rt-neg">$2</span>'
      : '$1<span class="nw-rt-num">$2</span>'
  );

  // 3. Colorize [Element] and [Status] brackets with mandatory non-color glyph prefix & optional language alignment
  for (const rule of ELEMENT_TAG_RULES) {
    const color = palette[rule.element];
    const glyph = ELEMENT_GLYPHS[rule.element];
    html = html.replace(rule.regex, (_m, matchedLabel: string) => {
      const displayLabel =
        lang === 'zh-TW' ? rule.zh : lang === 'en' ? rule.en : matchedLabel;
      return `<span class="nw-rt-el" style="color:${color}">[${glyph} ${displayLabel}]</span>`;
    });
  }

  // 4. Restore system pills
  for (let i = 0; i < sysPills.length; i++) {
    html = html.replace(`__NWSYS_${i}__`, sysPills[i] ?? '');
  }

  return `<span class="nw-rt-body">${html}</span>`;
}
