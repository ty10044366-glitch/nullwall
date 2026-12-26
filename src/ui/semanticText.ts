import {
  CVD_ELEMENT_PALETTES,
  ELEMENT_GLYPHS,
  type ColorblindPreset,
  type ElementType,
} from '../types/contracts';

const ELEMENT_PATTERNS: Array<{ regex: RegExp; element: ElementType; label: string }> = [
  { regex: /\[(Kinetic|Shatter)\]/gi, element: 'kinetic', label: '$1' },
  { regex: /\[(Thermal|Burn)\]/gi, element: 'thermal', label: '$1' },
  { regex: /\[(Voltaic|Paralyze)\]/gi, element: 'voltaic', label: '$1' },
  { regex: /\[(Photonic|Vulnerable)\]/gi, element: 'photonic', label: '$1' },
  { regex: /\[(Graviton|Slow|Vortex Pull)\]/gi, element: 'graviton', label: '$1' },
  { regex: /\[(Cryo|Chill|Frozen)\]/gi, element: 'cryo', label: '$1' },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Spec v1.3 §5.2 Semantic Rich-Text Formatter (XSS-safe):
 * - Body text: pure white (#F8FAFC)
 * - Positive numbers / multipliers / percentages: Tactical Yellow (#FFD60A)
 * - Negative drawbacks / penalties (e.g. -25%, -40%): Warning Coral (#FF5E5B)
 * - Element & status brackets: [Glyph Label] with CVD-safe palette color
 * - System / cap brackets: dark slate pill (#1E293B / #94A3B8)
 */
export function formatSemanticRichText(
  rawText: string,
  preset: ColorblindPreset = 'normal',
  isPenaltyLine = false
): string {
  const palette = CVD_ELEMENT_PALETTES[preset];
  let html = escapeHtml(rawText);

  // 1. Preserve [System] / [CAP] / [ICD] tags as placeholders before number highlighting
  const sysPills: string[] = [];
  html = html.replace(
    /\[(Projectile|Beam|Field|Area|Summon|Blast|Chain|Rapid|Pierce|Single|DoT|Combo|CAP [^\]]+|ICD [^\]]+)\]/gi,
    (_m, inner: string) => {
      const idx = sysPills.length;
      sysPills.push(`<span class="nw-rt-sys">[${inner}]</span>`);
      return `__NWSYS_${idx}__`;
    }
  );

  // 2. Highlight negative numbers in coral (#FF5E5B) and positive/neutral numbers in tactical yellow (#FFD60A)
  html = html.replace(
    /(^|[\s(,:])(-[0-9]+(?:\.[0-9]+)?(?:%|x|×|s|TB|°)?)(?=$|[\s),.;:!])/g,
    '$1<span class="nw-rt-neg">$2</span>'
  );
  html = html.replace(
    /(^|[\s(,:])(\+?[0-9]+(?:\.[0-9]+)?(?:%|x|×|s|TB|°)?)(?=$|[\s),.;:!])/g,
    isPenaltyLine
      ? '$1<span class="nw-rt-neg">$2</span>'
      : '$1<span class="nw-rt-num">$2</span>'
  );

  // 3. Colorize [Element] and [Status] brackets with mandatory non-color glyph prefix
  for (const { regex, element } of ELEMENT_PATTERNS) {
    const color = palette[element];
    const glyph = ELEMENT_GLYPHS[element];
    html = html.replace(
      regex,
      `<span class="nw-rt-el" style="color:${color}">[${glyph} $1]</span>`
    );
  }

  // 4. Restore system pills
  for (let i = 0; i < sysPills.length; i++) {
    html = html.replace(`__NWSYS_${i}__`, sysPills[i] ?? '');
  }

  return `<span class="nw-rt-body">${html}</span>`;
}
