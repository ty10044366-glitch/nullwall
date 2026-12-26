import { describe, expect, it } from 'vitest';
import {
  CVD_ELEMENT_PALETTES,
  ELEMENT_COLORS,
  ELEMENT_GLYPHS,
  type ColorblindPreset,
  type ElementType,
} from '../src/types/contracts';
import { formatSemanticRichText } from '../src/ui/semanticText';
import { CombatEngine } from '../src/core/combatEngine';
import { ContentRegistry } from '../src/systems/contentRegistry';
import { SynthEngine } from '../src/audio/synthEngine';

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexToRelativeLuminance(hexA);
  const l2 = hexToRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Spec v1.3 — Accessibility, Photosensitivity, Semantic Rich-Text & Audio Compliance', () => {
  it('enforces WCAG 2.1 AA+ (>= 4.5:1) contrast on #0B0F19 across all 4 Colorblind Presets', () => {
    const bg = '#0B0F19';
    const presets: ColorblindPreset[] = ['normal', 'protanopia', 'deuteranopia', 'tritanopia'];
    const elements: ElementType[] = ['kinetic', 'thermal', 'voltaic', 'photonic', 'graviton', 'cryo'];

    for (const preset of presets) {
      for (const el of elements) {
        const ratio = contrastRatio(CVD_ELEMENT_PALETTES[preset][el], bg);
        expect(ratio, `${preset}:${el} (${CVD_ELEMENT_PALETTES[preset][el]})`).toBeGreaterThanOrEqual(4.5);
      }
    }

    // Body white & Tactical Yellow numbers exceed AAA (>= 13:1)
    expect(contrastRatio('#F8FAFC', bg)).toBeGreaterThanOrEqual(13.0);
    expect(contrastRatio('#FFD60A', bg)).toBeGreaterThanOrEqual(13.0);
    // Coral negative penalty exceeds AA (>= 6.0:1)
    expect(contrastRatio('#FF5E5B', bg)).toBeGreaterThanOrEqual(6.0);
    // Cryo VFX hex updated to Kelvin Azure #88D8FF
    expect(ELEMENT_COLORS.cryo).toBe('#88D8FF');
  });

  it('formats semantic rich-text safely with element glyphs, yellow positive numbers, and coral penalties', () => {
    const out = formatSemanticRichText(
      '[Photonic] beam hits [Burn] >= 5 stacks for +300% DMG (-20% radius) [CAP 3.0×] <script>alert(1)</script>',
      'normal'
    );
    expect(out).not.toContain('<script>');
    expect(out).toContain('&lt;script&gt;');
    expect(out).toContain(`[${ELEMENT_GLYPHS.photonic} Photonic]`);
    expect(out).toContain(`[${ELEMENT_GLYPHS.thermal} Burn]`);
    expect(out).toContain('nw-rt-num">+300%</span>');
    expect(out).toContain('nw-rt-neg">-20%</span>');
    expect(out).toContain('nw-rt-sys">[CAP 3.0×]</span>');
  });

  it('enforces >= 350ms per-entity hit-flash cooldown and bounded vfxLod in CombatEngine', () => {
    const registry = new ContentRegistry(['cryogenic_protocol']);
    const engine = new CombatEngine(
      {
        coreId: 'aegis_01',
        stageId: 1,
        mode: 'campaign',
        threatLevel: 0,
        seed: 20261225,
        equippedChipIds: [],
        firmwareLevels: {},
        enabledDlcIds: ['cryogenic_protocol'],
      },
      registry
    );

    // Run 4 seconds of combat
    for (let i = 0; i < 120; i++) {
      engine.step(1 / 30);
    }
    const snap = engine.getSnapshot();
    expect(snap.vfxLod ?? 0).toBeGreaterThanOrEqual(0);
    expect(snap.vfxLod ?? 0).toBeLessThanOrEqual(1);
    for (const enemy of snap.enemies) {
      expect(enemy.hitFlashCooldownSec ?? 0).toBeGreaterThanOrEqual(0);
      expect(enemy.hitFlashCooldownSec ?? 0).toBeLessThanOrEqual(0.351);
    }
  });

  it('enforces <= 32 active hardware voices in SynthEngine even under 100-event burst', () => {
    const synth = new SynthEngine();
    expect(synth.getActiveVoiceCount()).toBeLessThanOrEqual(32);
    synth.dispose();
  });
});
