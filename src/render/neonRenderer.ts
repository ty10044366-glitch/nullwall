// ============================================================================
// NULLWALL — Neon Vector Canvas Renderer (Smart VFX Budgeter + 3 Visual Themes)
// Logical Arena: 1000 x 1400 (Y=0 bottom Firewall Bastion, Y=1400 top Spawn Matrix)
// ============================================================================

import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CVD_ELEMENT_PALETTES,
  DANGER_ZONE_Y,
  ELEMENT_COLORS,
  FIREWALL_Y,
  SPAWN_ZONE_Y,
  type BeamVisual,
  type ColorblindPreset,
  type ElementType,
  type EnemyArmorType,
  type EnemyEntity,
  type FieldEntity,
  type FloatingText,
  type GameSnapshot,
  type LanguageCode,
  type ParticleEvent,
  type ProjectileEntity,
  type VisualThemeId,
} from '../types/contracts.ts';
import { t } from '../systems/i18n.ts';
import { getLocalizedMutator } from '../systems/localizedData.ts';

export interface RendererOptions {
  theme: VisualThemeId;
  colorblindPreset: ColorblindPreset;
  allyVfxOpacity: number;
  bloomIntensity: number;
  scanlinesEnabled: boolean;
  screenShakeEnabled: boolean;
  hitStopFlashEnabled: boolean;
  reducedMotion: boolean;
  maxParticles: number;
  damageAggregateThreshold: number;
}

export interface ArenaPoint {
  x: number;
  y: number;
  inBounds: boolean;
}

interface ThemePalette {
  bgTop: string;
  bgBottom: string;
  gridMinor: string;
  gridMajor: string;
  scanlineColor: string;
  scanlineStep: number;
  vignetteColor: string;
  firewallPrimary: string;
  firewallDanger: string;
  firewallTrack: string;
  dangerFill: string;
  dangerStroke: string;
  spawnBandFill: string;
  corePrimary: string;
  coreSecondary: string;
  overdriveAccent: string;
  reticleColor: string;
  elements: Record<ElementType, string>;
  armors: Record<EnemyArmorType, string>;
  drawOutrunSun: boolean;
}

const THEME_PALETTES: Record<VisualThemeId, ThemePalette> = {
  cyber_neon: {
    bgTop: '#07090F',
    bgBottom: '#07090F',
    gridMinor: 'rgba(0, 240, 255, 0.05)',
    gridMajor: 'rgba(0, 240, 255, 0.11)',
    scanlineColor: 'rgba(0, 240, 255, 0.028)',
    scanlineStep: 4,
    vignetteColor: 'rgba(2, 4, 10, 0.45)',
    firewallPrimary: '#00F0FF',
    firewallDanger: '#FF4D2E',
    firewallTrack: 'rgba(0, 240, 255, 0.14)',
    dangerFill: 'rgba(255, 77, 46, 0.075)',
    dangerStroke: 'rgba(255, 77, 46, 0.42)',
    spawnBandFill: 'rgba(224, 38, 255, 0.07)',
    corePrimary: '#00F0FF',
    coreSecondary: '#E026FF',
    overdriveAccent: '#FFE600',
    reticleColor: '#FF2A85',
    elements: { ...ELEMENT_COLORS },
    armors: {
      swarm_poly: '#FF5E7E',
      armored_hex: '#FFB84D',
      phase_prism: '#C06CFF',
      fractal_regen: '#39FF88',
      null_boss: '#FF2A55',
    },
    drawOutrunSun: false,
  },
  retro_crt: {
    bgTop: '#040B06',
    bgBottom: '#020704',
    gridMinor: 'rgba(57, 255, 136, 0.06)',
    gridMajor: 'rgba(57, 255, 136, 0.12)',
    scanlineColor: 'rgba(0, 0, 0, 0.08)',
    scanlineStep: 4,
    vignetteColor: 'rgba(0, 14, 4, 0.62)',
    firewallPrimary: '#39FF88',
    firewallDanger: '#FFC400',
    firewallTrack: 'rgba(57, 255, 136, 0.16)',
    dangerFill: 'rgba(255, 196, 0, 0.08)',
    dangerStroke: 'rgba(255, 196, 0, 0.45)',
    spawnBandFill: 'rgba(57, 255, 136, 0.09)',
    corePrimary: '#39FF88',
    coreSecondary: '#A8FFB8',
    overdriveAccent: '#E2FF66',
    reticleColor: '#FFE047',
    elements: {
      kinetic: '#D4FFE0',
      thermal: '#FFB833',
      voltaic: '#5CFFB8',
      photonic: '#B4FF4D',
      graviton: '#39FF88',
      cryo: '#99FFE8',
    },
    armors: {
      swarm_poly: '#8CFF66',
      armored_hex: '#FFD24D',
      phase_prism: '#66FFCC',
      fractal_regen: '#39FF88',
      null_boss: '#FFE047',
    },
    drawOutrunSun: false,
  },
  outrun_sunset: {
    bgTop: '#160829',
    bgBottom: '#090414',
    gridMinor: 'rgba(255, 42, 164, 0.06)',
    gridMajor: 'rgba(255, 138, 43, 0.12)',
    scanlineColor: 'rgba(255, 0, 128, 0.04)',
    scanlineStep: 4,
    vignetteColor: 'rgba(10, 2, 22, 0.52)',
    firewallPrimary: '#FF2AA4',
    firewallDanger: '#FF5526',
    firewallTrack: 'rgba(255, 42, 164, 0.18)',
    dangerFill: 'rgba(255, 98, 0, 0.09)',
    dangerStroke: 'rgba(255, 142, 43, 0.48)',
    spawnBandFill: 'rgba(255, 142, 43, 0.08)',
    corePrimary: '#FF9E2C',
    coreSecondary: '#FF2AA4',
    overdriveAccent: '#00F0FF',
    reticleColor: '#00F0FF',
    elements: {
      kinetic: '#FFF1E6',
      thermal: '#FF5E2B',
      voltaic: '#00F0FF',
      photonic: '#FF2AA4',
      graviton: '#39FF88',
      cryo: '#8AEFFF',
    },
    armors: {
      swarm_poly: '#FF4F9A',
      armored_hex: '#FFAE42',
      phase_prism: '#C84DFF',
      fractal_regen: '#4DFF9E',
      null_boss: '#FF2A55',
    },
    drawOutrunSun: true,
  },
};

const HARDPOINT_ANCHORS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 210, y: 102 },
  { x: 790, y: 102 },
  { x: 500, y: 42 },
];

interface AggregatedFloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  alpha: number;
  isCrit: boolean;
}

const DEFAULT_OPTIONS: RendererOptions = {
  theme: 'cyber_neon',
  colorblindPreset: 'normal',
  allyVfxOpacity: 1.0,
  bloomIntensity: 1.0,
  scanlinesEnabled: true,
  screenShakeEnabled: true,
  hitStopFlashEnabled: false,
  reducedMotion: false,
  maxParticles: 450,
  damageAggregateThreshold: 60,
};

export class NeonRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private options: RendererOptions;
  private language: LanguageCode = 'zh-TW';

  // Layout metrics in CSS pixels
  private cssWidth = 500;
  private cssHeight = 700;
  private dpr = 1;
  private scale = 0.5;
  private offsetX = 0;
  private offsetY = 0;

  // Visual animation clock
  private animTime = 0;
  private lastRenderMs = 0;
  private shakeSeed = 0;

  // Cached enemy lookup map per frame to avoid allocations
  private readonly enemyById = new Map<number, EnemyEntity>();

  constructor(canvas: HTMLCanvasElement, options?: Partial<RendererOptions>) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('NeonRenderer: Failed to acquire 2D rendering context.');
    }
    this.ctx = context;
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.resize();
  }

  public setLanguage(lang: LanguageCode): void {
    this.language = lang;
  }

  public getLanguage(): LanguageCode {
    return this.language;
  }

  public setTheme(theme: VisualThemeId): void {
    this.options.theme = theme;
  }

  public getTheme(): VisualThemeId {
    return this.options.theme;
  }

  public setColorblindPreset(preset: ColorblindPreset): void {
    this.options.colorblindPreset = preset;
  }

  public setAllyVfxOpacity(val: number): void {
    this.options.allyVfxOpacity = Math.max(0.25, Math.min(1, val));
  }

  public setBloomIntensity(val: number): void {
    this.options.bloomIntensity = Math.max(0, Math.min(1, val));
  }

  public setScanlinesEnabled(enabled: boolean): void {
    this.options.scanlinesEnabled = enabled;
  }

  public setScreenShakeEnabled(enabled: boolean): void {
    this.options.screenShakeEnabled = enabled;
  }

  public setHitStopFlashEnabled(enabled: boolean): void {
    this.options.hitStopFlashEnabled = enabled;
  }

  public setOptions(partial: Partial<RendererOptions>): void {
    this.options = { ...this.options, ...partial };
  }

  public getOptions(): Readonly<RendererOptions> {
    return this.options;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || this.canvas.clientWidth || 500));
    const cssH = Math.max(1, Math.round(rect.height || this.canvas.clientHeight || 700));
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

    this.cssWidth = cssW;
    this.cssHeight = cssH;
    this.dpr = dpr;

    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    this.scale = Math.min(cssW / ARENA_WIDTH, cssH / ARENA_HEIGHT);
    this.offsetX = (cssW - ARENA_WIDTH * this.scale) * 0.5;
    this.offsetY = (cssH - ARENA_HEIGHT * this.scale) * 0.5;
  }

  /**
   * Maps browser clientX/clientY pointer/touch coordinates into the
   * 1000x1400 logical arena coordinate space (Y=0 at bottom Firewall, Y=1400 at top Spawn).
   */
  public screenToArena(clientX: number, clientY: number): ArenaPoint {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    // Recompute against live rect in case layout changed before resize() fired
    const liveScale = Math.min(
      Math.max(1, rect.width) / ARENA_WIDTH,
      Math.max(1, rect.height) / ARENA_HEIGHT
    );
    const liveOx = (rect.width - ARENA_WIDTH * liveScale) * 0.5;
    const liveOy = (rect.height - ARENA_HEIGHT * liveScale) * 0.5;

    const ax = (localX - liveOx) / liveScale;
    const ay = ARENA_HEIGHT - (localY - liveOy) / liveScale;
    const inBounds = ax >= 0 && ax <= ARENA_WIDTH && ay >= 0 && ay <= ARENA_HEIGHT;

    return {
      x: Math.max(0, Math.min(ARENA_WIDTH, ax)),
      y: Math.max(0, Math.min(ARENA_HEIGHT, ay)),
      inBounds,
    };
  }

  public render(snapshot: GameSnapshot): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = this.lastRenderMs > 0 ? Math.min(0.05, (now - this.lastRenderMs) / 1000) : 1 / 60;
    this.lastRenderMs = now;
    if (!this.options.reducedMotion) {
      this.animTime += dt;
    }

    // Auto-sync canvas dimensions if container resized
    const rect = this.canvas.getBoundingClientRect();
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      (Math.abs(rect.width - this.cssWidth) > 1 || Math.abs(rect.height - this.cssHeight) > 1)
    ) {
      this.resize();
    }

    const ctx = this.ctx;
    const basePalette = THEME_PALETTES[this.options.theme];
    const palette: ThemePalette =
      this.options.colorblindPreset !== 'normal'
        ? { ...basePalette, elements: CVD_ELEMENT_PALETTES[this.options.colorblindPreset] }
        : basePalette;

    // Index alive enemies for quick lookup (priority target, turret aim)
    this.enemyById.clear();
    let dangerCount = 0;
    for (let i = 0; i < snapshot.enemies.length; i++) {
      const e = snapshot.enemies[i];
      if (!e || !e.alive) continue;
      this.enemyById.set(e.id, e);
      if (e.y <= DANGER_ZONE_Y) {
        dangerCount++;
      }
    }

    // Compute screen shake offset
    let shakeX = 0;
    let shakeY = 0;
    if (this.options.screenShakeEnabled && !this.options.reducedMotion && snapshot.screenShake > 0.01) {
      this.shakeSeed += 1.73;
      const amp = Math.min(18, snapshot.screenShake) * this.scale;
      shakeX = Math.sin(this.shakeSeed * 19.3) * amp;
      shakeY = Math.cos(this.shakeSeed * 27.1) * amp;
    }

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Clear full letterbox canvas
    ctx.fillStyle = palette.bgBottom;
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);

    // Apply shake and clip to logical arena viewport
    ctx.save();
    ctx.translate(shakeX, shakeY);

    const arenaW = ARENA_WIDTH * this.scale;
    const arenaH = ARENA_HEIGHT * this.scale;
    ctx.beginPath();
    ctx.rect(this.offsetX, this.offsetY, arenaW, arenaH);
    ctx.clip();

    // 1. Layer 0: Background, cyber grid, outrun sun, zones
    this.drawBackgroundAndGrid(ctx, palette, snapshot, dangerCount);

    // 2. Layer 1: Ground / Tactical fields (respects allyVfxOpacity; combo anchors >= 0.55 wireframe)
    this.drawFields(ctx, palette, snapshot.fields);

    // 3. Firewall bastion, barrier glow bar, core turret, 3 hardpoint nodes
    this.drawBastionAndFirewall(ctx, palette, snapshot);

    // 4. Layer 1: Ally Projectiles (respects allyVfxOpacity; arc_orb >= 0.55 wireframe)
    this.drawProjectiles(ctx, palette, snapshot.projectiles);

    // 5. Layer 1: Ally Beams (respects allyVfxOpacity)
    this.drawBeams(ctx, snapshot.beams);

    // 6. Layer 1: Smart VFX Budgeter Particles (respects allyVfxOpacity)
    this.drawParticlesBudgeted(ctx, snapshot.particles);

    // 7. Layer 2 (Threat Layer ABOVE ally VFX at 100% opacity): Enemies, Boss Shields/Tethers & 2-Tier Status LOD
    this.drawEnemies(ctx, palette, snapshot.enemies);

    // 8. Layer 3: Priority Ping neon reticle (100% opacity above all)
    if (snapshot.priorityTargetId !== null) {
      const target = this.enemyById.get(snapshot.priorityTargetId);
      if (target && target.alive) {
        this.drawPriorityReticle(ctx, palette, target);
      }
    }

    // 9. Smart VFX Budgeter: Floating Damage Numbers (aggregated when > 60)
    this.drawFloatingTextsBudgeted(ctx, snapshot.floatingTexts);

    // 10. Overdrive frame pulse (zero full-screen white flash)
    this.drawScreenOverlays(ctx, palette, snapshot);

    // 11. 0 Hz static scanlines & arena border frame
    this.drawScanlinesAndFrame(ctx, palette, snapshot);

    ctx.restore();
    ctx.restore();
  }

  public destroy(): void {
    this.enemyById.clear();
  }

  // --------------------------------------------------------------------------
  // Coordinate helpers
  // --------------------------------------------------------------------------

  private toX(ax: number): number {
    return this.offsetX + ax * this.scale;
  }

  private toY(ay: number): number {
    return this.offsetY + (ARENA_HEIGHT - ay) * this.scale;
  }

  private toR(r: number): number {
    return r * this.scale;
  }

  // --------------------------------------------------------------------------
  // Layer 1: Background, Cyber Grid & Tactical Zones
  // --------------------------------------------------------------------------

  private drawBackgroundAndGrid(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    snapshot: GameSnapshot,
    dangerCount: number
  ): void {
    const x0 = this.offsetX;
    const y0 = this.offsetY;
    const w = ARENA_WIDTH * this.scale;
    const h = ARENA_HEIGHT * this.scale;

    if (palette.bgTop !== palette.bgBottom) {
      const grad = ctx.createLinearGradient(x0, y0, x0, y0 + h);
      grad.addColorStop(0, palette.bgTop);
      grad.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = palette.bgTop;
    }
    ctx.fillRect(x0, y0, w, h);

    // Outrun Sunset decorative synthwave horizon sun in top spawn zone
    if (palette.drawOutrunSun) {
      const sunX = this.toX(500);
      const sunY = this.toY(1180);
      const sunR = this.toR(170);
      const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunGrad.addColorStop(0, 'rgba(255, 224, 71, 0.22)');
      sunGrad.addColorStop(0.55, 'rgba(255, 94, 43, 0.16)');
      sunGrad.addColorStop(1, 'rgba(255, 42, 164, 0.06)');
      ctx.save();
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      // Horizontal sunset slices (<= 4 dark bands per ITU-R BT.1702)
      ctx.fillStyle = palette.bgTop;
      for (let i = 0; i < 4; i++) {
        const sy = sunY + sunR * (0.16 + i * 0.2);
        const sh = this.toR(5 + i * 3);
        ctx.fillRect(sunX - sunR, sy, sunR * 2, sh);
      }
      ctx.restore();
    }

    // Top Spawn Matrix band (Y = 1300..1400)
    const spawnTopY = this.toY(ARENA_HEIGHT);
    const spawnBotY = this.toY(1300);
    ctx.fillStyle = palette.spawnBandFill;
    ctx.fillRect(x0, spawnTopY, w, spawnBotY - spawnTopY);

    // Spawn line marker
    ctx.strokeStyle = palette.gridMajor;
    ctx.lineWidth = 1;
    ctx.setLineDash([6 * this.scale, 10 * this.scale]);
    ctx.beginPath();
    ctx.moveTo(x0, this.toY(SPAWN_ZONE_Y));
    ctx.lineTo(x0 + w, this.toY(SPAWN_ZONE_Y));
    ctx.stroke();
    ctx.setLineDash([]);

    // Cyber Grid (50 minor, 200 major)
    const scrollOffset = this.options.reducedMotion ? 0 : (this.animTime * 18) % 50;

    ctx.lineWidth = 1;
    ctx.strokeStyle = palette.gridMinor;
    ctx.beginPath();
    for (let ax = 50; ax < ARENA_WIDTH; ax += 50) {
      if (ax % 200 === 0) continue;
      const sx = this.toX(ax);
      ctx.moveTo(sx, y0);
      ctx.lineTo(sx, y0 + h);
    }
    for (let ay = 50 - scrollOffset; ay < ARENA_HEIGHT; ay += 50) {
      if (ay < 0) continue;
      const sy = this.toY(ay);
      ctx.moveTo(x0, sy);
      ctx.lineTo(x0 + w, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = palette.gridMajor;
    ctx.beginPath();
    for (let ax = 200; ax < ARENA_WIDTH; ax += 200) {
      const sx = this.toX(ax);
      ctx.moveTo(sx, y0);
      ctx.lineTo(sx, y0 + h);
    }
    for (let ay = 200; ay < ARENA_HEIGHT; ay += 200) {
      const sy = this.toY(ay);
      ctx.moveTo(x0, sy);
      ctx.lineTo(x0 + w, sy);
    }
    ctx.stroke();

    // Layer 0 Tactical Oscilloscope Coordinate Ticks (200u intervals along 1000x1400 border)
    const tickLen = Math.max(4, 10 * this.scale);
    ctx.save();
    ctx.strokeStyle = palette.gridMajor;
    ctx.fillStyle = palette.gridMajor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = Math.max(1, 1.5 * this.scale);
    ctx.font = `600 ${Math.max(7, Math.round(10 * this.scale))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.beginPath();
    for (let ax = 200; ax < ARENA_WIDTH; ax += 200) {
      const sx = this.toX(ax);
      ctx.moveTo(sx, y0);
      ctx.lineTo(sx, y0 + tickLen);
      ctx.moveTo(sx, y0 + h - tickLen);
      ctx.lineTo(sx, y0 + h);
    }
    for (let ay = 200; ay < ARENA_HEIGHT; ay += 200) {
      const sy = this.toY(ay);
      ctx.moveTo(x0, sy);
      ctx.lineTo(x0 + tickLen, sy);
      ctx.moveTo(x0 + w - tickLen, sy);
      ctx.lineTo(x0 + w, sy);
    }
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let ay = 200; ay < ARENA_HEIGHT; ay += 200) {
      ctx.fillText(`Y${ay}`, x0 + tickLen + 3 * this.scale, this.toY(ay));
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let ax = 200; ax < ARENA_WIDTH; ax += 200) {
      ctx.fillText(`X${ax}`, this.toX(ax), y0 + tickLen + 2 * this.scale);
    }
    ctx.restore();

    // Danger Proximity Zone (Y = 180..400)
    const dangerTopY = this.toY(DANGER_ZONE_Y);
    const dangerBotY = this.toY(FIREWALL_Y);
    const pulse = dangerCount > 0 ? 0.55 + 0.45 * Math.sin(this.animTime * 7.5) : 0.25;
    const dangerGrad = ctx.createLinearGradient(x0, dangerTopY, x0, dangerBotY);
    dangerGrad.addColorStop(0, 'rgba(255, 77, 46, 0.0)');
    dangerGrad.addColorStop(1, palette.dangerFill);
    ctx.fillStyle = dangerGrad;
    ctx.fillRect(x0, dangerTopY, w, dangerBotY - dangerTopY);

    if (dangerCount > 0) {
      ctx.fillStyle = `rgba(255, 77, 46, ${(0.07 * pulse).toFixed(3)})`;
      ctx.fillRect(x0, dangerTopY, w, dangerBotY - dangerTopY);
    }

    // Dashed Danger Threshold at Y = 400
    ctx.save();
    ctx.strokeStyle = palette.dangerStroke;
    ctx.globalAlpha = dangerCount > 0 ? 0.5 + 0.45 * pulse : 0.42;
    ctx.lineWidth = Math.max(1, 1.5 * this.scale);
    ctx.setLineDash([12 * this.scale, 8 * this.scale]);
    ctx.beginPath();
    ctx.moveTo(x0, dangerTopY);
    ctx.lineTo(x0 + w, dangerTopY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle localized zone watermark
    const zoneFontPx = Math.max(10, Math.round(13 * this.scale));
    ctx.font = `600 ${zoneFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = palette.dangerStroke;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    const dangerLabel = t('canvas.danger_zone', this.language);
    const breachLabel = t('canvas.breach_alert', this.language);
    ctx.fillText(
      dangerCount > 0 ? `// ${dangerLabel} [${breachLabel}: ${dangerCount}]` : `// ${dangerLabel}`,
      this.toX(18),
      dangerTopY - 4 * this.scale
    );

    // Active mutator watermark at top right if present
    if (snapshot.activeMutator) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.coreSecondary;
      const mutLabel = t('canvas.mutator', this.language);
      const mutName = getLocalizedMutator(snapshot.activeMutator, this.language).name;
      ctx.fillText(`${mutLabel} // ${mutName}`, this.toX(982), this.toY(1386));
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 2: Tactical Fields
  // --------------------------------------------------------------------------

  private drawFields(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    fields: FieldEntity[]
  ): void {
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (!f || !f.alive) continue;

      const cx = this.toX(f.x);
      const cy = this.toY(f.y);
      const r = this.toR(f.radius);
      const color = palette.elements[f.element] ?? ELEMENT_COLORS[f.element];
      const fade = Math.min(1, f.remainingSec / 0.5);

      const allyOp = this.options.allyVfxOpacity;
      const anchorWireframeOp = Math.max(0.55, allyOp);

      ctx.save();
      ctx.globalAlpha = 0.85 * fade * allyOp;

      if (f.kind === 'vortex') {
        // Dark singularity core + spinning spiral arcs
        const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
        grad.addColorStop(0, 'rgba(5, 8, 16, 0.88)');
        grad.addColorStop(0.55, this.hexToRgba(color, 0.18));
        grad.addColorStop(1, this.hexToRgba(color, 0.02));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = anchorWireframeOp * fade;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, 2.2 * this.scale);
        const rot = this.animTime * 3.2 + f.id;
        for (let arm = 0; arm < 3; arm++) {
          const a0 = rot + (arm * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.72, a0, a0 + 1.1);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.42, -a0, -a0 + 1.2);
          ctx.stroke();
        }
      } else if (f.kind === 'stasis') {
        // Hexagonal distortion field (anchor wireframe >= 0.55)
        ctx.fillStyle = this.hexToRgba(color, 0.13);
        this.tracePolygon(ctx, cx, cy, r, 6, this.animTime * 0.45);
        ctx.fill();

        ctx.globalAlpha = anchorWireframeOp * fade;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, 2 * this.scale);
        this.tracePolygon(ctx, cx, cy, r, 6, this.animTime * 0.45);
        ctx.stroke();

        ctx.globalAlpha = 0.4 * fade * allyOp;
        this.tracePolygon(ctx, cx, cy, r * 0.62, 6, -this.animTime * 0.65);
        ctx.stroke();
      } else if (f.kind === 'scorch') {
        // Thermal magma circle
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, this.hexToRgba(color, 0.34));
        grad.addColorStop(0.7, this.hexToRgba(color, 0.14));
        grad.addColorStop(1, this.hexToRgba(color, 0.0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1, 1.8 * this.scale);
        ctx.setLineDash([8 * this.scale, 6 * this.scale]);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (f.kind === 'saw') {
        // High-speed spinning serrated thermal blade
        const teeth = 10;
        const rot = this.animTime * 11 + f.id;
        ctx.fillStyle = this.hexToRgba(color, 0.28);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, 2.5 * this.scale);
        ctx.beginPath();
        for (let t = 0; t < teeth * 2; t++) {
          const angle = rot + (t * Math.PI) / teeth;
          const rad = t % 2 === 0 ? r : r * 0.68;
          const px = cx + Math.cos(angle) * rad;
          const py = cy + Math.sin(angle) * rad;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // frost_zone (DLC 1 Cryo)
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, this.hexToRgba(color, 0.25));
        grad.addColorStop(0.75, this.hexToRgba(color, 0.1));
        grad.addColorStop(1, this.hexToRgba(color, 0.02));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1, 1.8 * this.scale);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // 6-spoke crystal lattice
        const rot = this.animTime * 0.35;
        ctx.globalAlpha = 0.55 * fade;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = rot + (k * Math.PI) / 3;
          ctx.moveTo(cx - Math.cos(a) * r * 0.85, cy - Math.sin(a) * r * 0.85);
          ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
        }
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // Layer 3: Firewall Barrier, Core Turret & 3 Tactical Hardpoints
  // --------------------------------------------------------------------------

  private drawBastionAndFirewall(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    snapshot: GameSnapshot
  ): void {
    const fwY = this.toY(FIREWALL_Y);
    const xLeft = this.toX(0);
    const xRight = this.toX(ARENA_WIDTH);
    const arenaW = xRight - xLeft;
    const bastionBot = this.toY(0);

    // Dark bastion deck fill (Y = 0..180)
    ctx.fillStyle = 'rgba(4, 7, 15, 0.72)';
    ctx.fillRect(xLeft, fwY, arenaW, bastionBot - fwY);

    // Firewall HP ratio & barrier glow bar at Y = 180
    const hpRatio =
      snapshot.firewallMaxHp > 0
        ? Math.max(0, Math.min(1, snapshot.firewallHp / snapshot.firewallMaxHp))
        : 0;
    const barColor = hpRatio < 0.3 ? palette.firewallDanger : palette.firewallPrimary;
    const isOverdrive = snapshot.overdriveActiveSec > 0;
    const activeGlow = isOverdrive ? palette.overdriveAccent : barColor;

    // Depleted track
    ctx.fillStyle = palette.firewallTrack;
    ctx.fillRect(xLeft, fwY - this.toR(4), arenaW, this.toR(8));

    // Active HP bar centered outward
    const activeW = arenaW * hpRatio;
    const activeX = xLeft + (arenaW - activeW) * 0.5;

    ctx.save();
    // Outer neon bloom (respects bloomIntensity)
    if (this.options.bloomIntensity > 0.02) {
      ctx.fillStyle = this.hexToRgba(activeGlow, 0.24 * this.options.bloomIntensity);
      ctx.fillRect(activeX, fwY - this.toR(14), activeW, this.toR(28));
    }

    // Mid neon bar
    ctx.fillStyle = activeGlow;
    ctx.fillRect(activeX, fwY - this.toR(5), activeW, this.toR(10));

    // Crisp hot white core line
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(activeX, fwY - this.toR(1.6), activeW, this.toR(3.2));
    ctx.restore();

    // Core Turret at (500, 102)
    const coreX = this.toX(500);
    const coreY = this.toY(102);
    const coreR = this.toR(44);

    // Aim direction: priority target or closest alive enemy
    let aimAngle = -Math.PI / 2; // straight up in canvas space
    let aimEnemy: EnemyEntity | undefined;
    if (snapshot.priorityTargetId !== null) {
      aimEnemy = this.enemyById.get(snapshot.priorityTargetId);
    }
    if (!aimEnemy) {
      let minY = Infinity;
      for (const e of this.enemyById.values()) {
        if (e.y < minY) {
          minY = e.y;
          aimEnemy = e;
        }
      }
    }
    if (aimEnemy) {
      aimAngle = Math.atan2(this.toY(aimEnemy.y) - coreY, this.toX(aimEnemy.x) - coreX);
    }

    ctx.save();
    // Overdrive aura behind core (<= 1.5 Hz oscillator, omega <= 9.0)
    if (isOverdrive && this.options.bloomIntensity > 0.02) {
      const odPulse = 1 + 0.12 * Math.sin(this.animTime * 7.5);
      const odGrad = ctx.createRadialGradient(coreX, coreY, coreR * 0.4, coreX, coreY, coreR * 2.2 * odPulse);
      odGrad.addColorStop(0, this.hexToRgba(palette.overdriveAccent, 0.42 * this.options.bloomIntensity));
      odGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = odGrad;
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreR * 2.2 * odPulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Overdrive charge ring around core
    const chargeRatio = Math.max(0, Math.min(1, snapshot.overdriveCharge / 100));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = Math.max(2, 4 * this.scale);
    ctx.beginPath();
    ctx.arc(coreX, coreY, coreR * 1.24, 0, Math.PI * 2);
    ctx.stroke();

    if (chargeRatio > 0) {
      ctx.strokeStyle = chargeRatio >= 1 || isOverdrive ? palette.overdriveAccent : palette.coreSecondary;
      ctx.lineWidth = Math.max(2.5, 4.5 * this.scale);
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreR * 1.24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
      ctx.stroke();
    }

    // Octagonal core chassis
    ctx.fillStyle = '#0B1221';
    ctx.strokeStyle = isOverdrive ? palette.overdriveAccent : palette.corePrimary;
    ctx.lineWidth = Math.max(2, 3 * this.scale);
    this.tracePolygon(ctx, coreX, coreY, coreR, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    // Rotating inner geometric ring
    ctx.strokeStyle = palette.coreSecondary;
    ctx.lineWidth = Math.max(1.2, 2 * this.scale);
    this.tracePolygon(ctx, coreX, coreY, coreR * 0.56, 6, this.animTime * 1.2);
    ctx.stroke();

    // Directional turret barrel
    ctx.save();
    ctx.translate(coreX, coreY);
    ctx.rotate(aimAngle);
    ctx.fillStyle = isOverdrive ? palette.overdriveAccent : palette.corePrimary;
    ctx.fillRect(0, -this.toR(6), coreR * 1.15, this.toR(12));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(this.toR(4), -this.toR(2.2), coreR * 1.05, this.toR(4.4));
    ctx.restore();

    // Core center crystal
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(coreX, coreY, this.toR(8), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3 Tactical Hardpoint Visual Nodes
    for (let i = 0; i < HARDPOINT_ANCHORS.length; i++) {
      const anchor = HARDPOINT_ANCHORS[i];
      if (!anchor) continue;
      const hx = this.toX(anchor.x);
      const hy = this.toY(anchor.y);
      const hr = this.toR(24);
      const hp = snapshot.hardpoints[i];

      ctx.save();
      // Connector conduit line to core
      ctx.strokeStyle = hp ? this.hexToRgba(palette.corePrimary, 0.35) : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = Math.max(1, 2 * this.scale);
      ctx.beginPath();
      ctx.moveTo(coreX, coreY);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // Node socket diamond
      ctx.fillStyle = hp ? '#0E192B' : 'rgba(10, 15, 28, 0.55)';
      ctx.strokeStyle = hp
        ? hp.cooldownLeft <= 0
          ? palette.corePrimary
          : palette.coreSecondary
        : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = Math.max(1.5, 2.2 * this.scale);
      this.tracePolygon(ctx, hx, hy, hr, 6, 0);
      ctx.fill();
      ctx.stroke();

      if (hp) {
        const cdRatio = hp.maxCooldown > 0 ? Math.max(0, Math.min(1, hp.cooldownLeft / hp.maxCooldown)) : 0;
        if (cdRatio > 0) {
          // Cooldown radial sweep
          ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.arc(hx, hy, hr * 0.85, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdRatio);
          ctx.closePath();
          ctx.fill();
        } else {
          // Ready pulse
          const readyAlpha = 0.25 + 0.25 * Math.sin(this.animTime * 6 + i);
          ctx.fillStyle = this.hexToRgba(palette.corePrimary, readyAlpha);
          this.tracePolygon(ctx, hx, hy, hr * 0.72, 6, 0);
          ctx.fill();
        }

        // Minimal status glyph (hotkey shown only on button corner badge to avoid 3x duplication)
        ctx.font = `700 ${Math.max(10, Math.round(13 * this.scale))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = cdRatio > 0 ? 'rgba(255,255,255,0.65)' : '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cdRatio > 0 ? `${Math.ceil(hp.cooldownLeft)}s` : '◈', hx, hy + 1);
      } else {
        ctx.font = `600 ${Math.max(10, Math.round(11 * this.scale))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('·', hx, hy);
      }
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // Layer 4: Geometric Enemies, Status Indicators, HP Arcs & Boss Shields
  // --------------------------------------------------------------------------

  private drawEnemies(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    enemies: EnemyEntity[]
  ): void {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || !e.alive) continue;

      const cx = this.toX(e.x);
      const cy = this.toY(e.y);
      const punchScale =
        e.scalePunchSec && e.scalePunchSec > 0
          ? 1 + 0.06 * Math.sin(Math.min(1, e.scalePunchSec / 0.14) * Math.PI)
          : 1;
      const r = this.toR(e.radius * punchScale);
      const sides = Math.max(3, Math.min(8, Math.round(e.sides)));
      const baseColor = palette.armors[e.armorType] ?? '#FF5E7E';
      const isFlashing = e.hitFlashSec > 0;
      const rot = (e.id * 0.618 + this.animTime * (e.isBoss ? 0.55 : 1.15)) * (e.id % 2 === 0 ? 1 : -1);

      ctx.save();

      // Boss phase glow aura
      if (e.isBoss) {
        const phaseColor =
          e.bossPhase >= 3 ? '#FFFFFF' : e.bossPhase === 2 ? '#FF7B00' : baseColor;
        const auraR = r * (1.75 + 0.12 * Math.sin(this.animTime * 5));
        const auraGrad = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, auraR);
        auraGrad.addColorStop(0, this.hexToRgba(phaseColor, 0.34 * this.options.bloomIntensity));
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.isElite) {
        // Elite outer chevron halo
        ctx.strokeStyle = this.hexToRgba(baseColor, 0.45);
        ctx.lineWidth = Math.max(1, 1.8 * this.scale);
        this.tracePolygon(ctx, cx, cy, r * 1.28, sides, -rot * 0.6);
        ctx.stroke();
      }

      // 1.5px dark isolation outline (Layer 2 Threat Z-Order separation over ally VFX)
      this.tracePolygon(ctx, cx, cy, r, sides, rot);
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.88)';
      ctx.lineWidth = Math.max(3, (e.isBoss ? 6.5 : e.isElite ? 5.6 : 5.0) * this.scale);
      ctx.stroke();

      // Main polygon body — never solid #FFFFFF fill; hit feedback is stroke-only soft bright rim (+20%)
      ctx.fillStyle = this.hexToRgba(baseColor, e.isBoss ? 0.28 : 0.18);
      ctx.fill();

      const baseLineW = Math.max(1.5, (e.isBoss ? 3.5 : e.isElite ? 2.6 : 2.0) * this.scale);
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = isFlashing ? baseLineW * 1.2 : baseLineW;
      ctx.stroke();

      if (isFlashing) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = baseLineW * 0.8;
        ctx.stroke();
      }

      // Inner geometric core for bosses & elites
      if (e.isBoss || e.isElite) {
        ctx.strokeStyle = this.hexToRgba('#FFFFFF', isFlashing ? 0.85 : 0.65);
        ctx.lineWidth = Math.max(1, 1.5 * this.scale);
        this.tracePolygon(ctx, cx, cy, r * 0.48, sides, -rot * 1.4);
        ctx.stroke();
      }

      // Bespoke Sector Boss vector art
      if (e.isBoss) {
        this.drawBossBespokeArt(ctx, palette, e, cx, cy, r, baseColor, isFlashing);
      }

      // 2-Tier Status LOD overlays
      this.drawEnemyStatuses(ctx, palette, e, cx, cy, r);

      // Boss Rotating Shield Segments (HEX-AEGIS COLOSSUS / hex_shields)
      if (e.isBoss && e.bossShieldSegments > 0) {
        const segCount = e.bossShieldSegments;
        const shieldR = r * 1.38;
        const segArc = (Math.PI * 2) / Math.max(6, segCount) * 0.72;
        const shieldRot = this.animTime * 1.35;

        ctx.strokeStyle = palette.elements.voltaic;
        ctx.lineWidth = Math.max(3, 5.5 * this.scale);
        ctx.lineCap = 'round';
        for (let s = 0; s < segCount; s++) {
          const a0 = shieldRot + (s * Math.PI * 2) / segCount;
          ctx.beginPath();
          ctx.arc(cx, cy, shieldR, a0, a0 + segArc);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
      }

      // HP Arc (for damaged normal/elite enemies) or Boss HP Bar + Elite/Boss Status Strip
      const hpRatio = e.maxHp > 0 ? Math.max(0, Math.min(1, e.hp / e.maxHp)) : 0;
      if (e.isBoss) {
        const barW = Math.max(r * 2.2, this.toR(140));
        const barH = Math.max(4, this.toR(8));
        const bx = cx - barW * 0.5;
        const by = cy - r * 1.6 - barH;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = baseColor;
        ctx.fillRect(bx, by, barW * hpRatio, barH);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, barW, barH);

        this.drawEliteBossStatusStrip(ctx, palette, e, cx, by + barH + Math.max(3, 5 * this.scale), barW);
      } else {
        if (hpRatio < 0.995) {
          const arcR = r + this.toR(5);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = Math.max(1.5, 2.4 * this.scale);
          ctx.beginPath();
          ctx.arc(cx, cy, arcR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = hpRatio > 0.35 ? baseColor : '#FF4D2E';
          ctx.beginPath();
          ctx.arc(cx, cy, arcR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
          ctx.stroke();
        }
        if (e.isElite) {
          this.drawEliteBossStatusStrip(ctx, palette, e, cx, cy + r + Math.max(8, 12 * this.scale), Math.max(r * 2.1, this.toR(68)));
        }
      }

      ctx.restore();
    }
  }

  private drawBossBespokeArt(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    e: EnemyEntity,
    cx: number,
    cy: number,
    r: number,
    baseColor: string,
    isFlashing: boolean
  ): void {
    const bossId = e.bossId;
    if (!bossId) return;

    ctx.save();
    if (bossId === 'prism_crystals') {
      // PRISM HYDRA: 3 orbiting crystal pylons with glowing energy tethers
      const orbitR = r * 1.52;
      const rot = this.animTime * 1.1;
      const pylonPts: Array<{ x: number; y: number }> = [];
      for (let k = 0; k < 3; k++) {
        const a = rot + (k * Math.PI * 2) / 3;
        pylonPts.push({ x: cx + Math.cos(a) * orbitR, y: cy + Math.sin(a) * orbitR });
      }
      // Energy tethers between center and pylons + outer prism triangle
      ctx.strokeStyle = isFlashing ? '#FFFFFF' : palette.elements.photonic;
      ctx.lineWidth = Math.max(1.5, 2.4 * this.scale);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const p = pylonPts[k];
        const next = pylonPts[(k + 1) % 3];
        if (!p || !next) continue;
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(next.x, next.y);
      }
      ctx.stroke();

      // Crystal pylon diamonds
      ctx.globalAlpha = 1;
      for (let k = 0; k < 3; k++) {
        const p = pylonPts[k];
        if (!p) continue;
        ctx.fillStyle = this.hexToRgba(palette.elements.voltaic, 0.35);
        ctx.strokeStyle = palette.elements.voltaic;
        ctx.lineWidth = Math.max(1.5, 2.4 * this.scale);
        this.tracePolygon(ctx, p.x, p.y, r * 0.28, 4, rot * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (bossId === 'fractal_split') {
      // FRACTAL MATRIARCH: nested rotating recursive triangles
      const col = isFlashing ? '#FFFFFF' : palette.elements.graviton;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.5, 2.2 * this.scale);
      const t1 = this.animTime * 0.9;
      this.tracePolygon(ctx, cx, cy, r * 1.24, 3, t1);
      ctx.stroke();
      this.tracePolygon(ctx, cx, cy, r * 0.86, 3, -t1 * 1.4 + Math.PI);
      ctx.stroke();
      this.tracePolygon(ctx, cx, cy, r * 0.52, 3, t1 * 2.1);
      ctx.stroke();

      // 3 recursive sub-triangle nodes at outer vertices
      for (let k = 0; k < 3; k++) {
        const a = t1 + (k * Math.PI * 2) / 3;
        const vx = cx + Math.cos(a) * r * 1.24;
        const vy = cy + Math.sin(a) * r * 1.24;
        ctx.fillStyle = this.hexToRgba(col, 0.35);
        this.tracePolygon(ctx, vx, vy, r * 0.24, 3, -t1 * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (bossId === 'null_seraph') {
      // NULL SERAPH: 6-wing geometric seraph halo
      const wingColor =
        isFlashing ? '#FFFFFF' : e.bossPhase >= 3 ? '#FFFFFF' : e.bossPhase === 2 ? '#FF9E2C' : palette.elements.photonic;
      ctx.strokeStyle = wingColor;
      ctx.fillStyle = this.hexToRgba(wingColor, 0.16);
      ctx.lineWidth = Math.max(1.5, 2.4 * this.scale);

      const flap = Math.sin(this.animTime * 3.5) * 0.12;
      const wingAngles = [-0.55, 0, 0.55];
      for (const side of [-1, 1]) {
        for (let w = 0; w < wingAngles.length; w++) {
          const baseA = (wingAngles[w] ?? 0) + flap * (w - 1);
          const span = r * (1.75 - Math.abs(w - 1) * 0.22);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(side, 1);
          ctx.rotate(baseA);
          ctx.beginPath();
          ctx.moveTo(r * 0.72, 0);
          ctx.lineTo(span * 0.78, -r * 0.22);
          ctx.lineTo(span, 0);
          ctx.lineTo(span * 0.72, r * 0.16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Sacred concentric seraph halo ring
      ctx.strokeStyle = this.hexToRgba('#FFFFFF', 0.7);
      ctx.lineWidth = Math.max(1.2, 2 * this.scale);
      ctx.setLineDash([8 * this.scale, 6 * this.scale]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.38, this.animTime * 0.8, this.animTime * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (bossId === 'cryo_leviathan') {
      // CRYOGENIC LEVIATHAN: jagged glacial crystal armor plates
      const iceCol = isFlashing ? '#FFFFFF' : palette.elements.cryo;
      const plates = 8;
      const rot = this.animTime * 0.45;
      ctx.fillStyle = this.hexToRgba(iceCol, 0.26);
      ctx.strokeStyle = iceCol;
      ctx.lineWidth = Math.max(1.8, 2.6 * this.scale);
      for (let p = 0; p < plates; p++) {
        const a = rot + (p * Math.PI * 2) / plates;
        const aL = a - 0.19;
        const aR = a + 0.19;
        const innerR = r * 0.98;
        const tipR = r * (p % 2 === 0 ? 1.54 : 1.34);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(aL) * innerR, cy + Math.sin(aL) * innerR);
        ctx.lineTo(cx + Math.cos(a) * tipR, cy + Math.sin(a) * tipR);
        ctx.lineTo(cx + Math.cos(aR) * innerR, cy + Math.sin(aR) * innerR);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (bossId === 'vanguard_core') {
      // VANGUARD POLY-CORE: rotating double command chevrons
      ctx.strokeStyle = isFlashing ? '#FFFFFF' : baseColor;
      ctx.lineWidth = Math.max(1.5, 2.2 * this.scale);
      const rot = this.animTime * 1.2;
      for (let k = 0; k < 2; k++) {
        const a = rot + k * Math.PI;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.28, a - 0.55, a + 0.55);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawEnemyStatuses(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    e: EnemyEntity,
    cx: number,
    cy: number,
    r: number
  ): void {
    const st = e.statuses;

    // Tier 1 LOD (Swarm Mobs): single highest-priority status tint/rim only
    if (!e.isElite && !e.isBoss) {
      if (st.frozen && st.frozen.remainingSec > 0) {
        ctx.fillStyle = this.hexToRgba(palette.elements.cryo, 0.32);
        ctx.strokeStyle = palette.elements.cryo;
        ctx.lineWidth = Math.max(1.2, 2 * this.scale);
        this.tracePolygon(ctx, cx, cy, r * 1.14, 4, 0);
        ctx.fill();
        ctx.stroke();
      } else if (st.paralyze && st.paralyze.remainingSec > 0) {
        ctx.strokeStyle = palette.elements.voltaic;
        ctx.lineWidth = Math.max(1.2, 2 * this.scale);
        ctx.beginPath();
        const j = r * 0.55;
        ctx.moveTo(cx - j, cy - j * 0.5);
        ctx.lineTo(cx, cy - j * 0.1);
        ctx.lineTo(cx - j * 0.2, cy + j * 0.2);
        ctx.lineTo(cx + j, cy + j * 0.6);
        ctx.stroke();
      } else if (st.burn && st.burn.remainingSec > 0 && st.burn.stacks >= 5) {
        ctx.strokeStyle = palette.elements.thermal;
        ctx.lineWidth = Math.max(1.4, 2.2 * this.scale);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
        ctx.stroke();
      } else if (st.shatter && st.shatter.remainingSec > 0 && st.shatter.stacks >= 6) {
        ctx.strokeStyle = palette.elements.kinetic;
        ctx.lineWidth = Math.max(1.4, 2.2 * this.scale);
        ctx.setLineDash([4 * this.scale, 3 * this.scale]);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (st.burn && st.burn.remainingSec > 0) {
        ctx.strokeStyle = this.hexToRgba(palette.elements.thermal, 0.78);
        ctx.lineWidth = Math.max(1, 1.5 * this.scale);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
        ctx.stroke();
      } else if (st.chill && st.chill.remainingSec > 0) {
        ctx.strokeStyle = this.hexToRgba(palette.elements.cryo, 0.78);
        ctx.lineWidth = Math.max(1, 1.5 * this.scale);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
        ctx.stroke();
      } else if (st.vulnerable && st.vulnerable.remainingSec > 0) {
        ctx.strokeStyle = this.hexToRgba(palette.elements.photonic, 0.78);
        ctx.lineWidth = Math.max(1, 1.5 * this.scale);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }

    // Tier 2 LOD (Elites & Bosses): full tactical overlays
    if (st.frozen && st.frozen.remainingSec > 0) {
      ctx.fillStyle = this.hexToRgba(palette.elements.cryo, 0.35);
      ctx.strokeStyle = palette.elements.cryo;
      ctx.lineWidth = Math.max(1.2, 2 * this.scale);
      this.tracePolygon(ctx, cx, cy, r * 1.14, 4, 0);
      ctx.fill();
      ctx.stroke();
    } else if (st.chill && st.chill.remainingSec > 0) {
      ctx.strokeStyle = this.hexToRgba(palette.elements.cryo, 0.75);
      ctx.lineWidth = Math.max(1, 1.5 * this.scale);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (st.burn && st.burn.remainingSec > 0) {
      ctx.strokeStyle = palette.elements.thermal;
      ctx.lineWidth = Math.max(1, 1.8 * this.scale);
      ctx.setLineDash([4 * this.scale, 4 * this.scale]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, this.animTime * 4, this.animTime * 4 + Math.PI * 1.6);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (st.paralyze && st.paralyze.remainingSec > 0) {
      ctx.strokeStyle = palette.elements.voltaic;
      ctx.lineWidth = Math.max(1.2, 2 * this.scale);
      ctx.beginPath();
      const j = r * 0.55;
      ctx.moveTo(cx - j, cy - j * 0.5);
      ctx.lineTo(cx, cy - j * 0.1);
      ctx.lineTo(cx - j * 0.2, cy + j * 0.2);
      ctx.lineTo(cx + j, cy + j * 0.6);
      ctx.stroke();
    }

    if (st.vulnerable && st.vulnerable.remainingSec > 0) {
      ctx.strokeStyle = palette.elements.photonic;
      ctx.lineWidth = Math.max(1, 1.6 * this.scale);
      const d = r * 1.15;
      ctx.beginPath();
      ctx.moveTo(cx - d, cy - d * 0.4);
      ctx.lineTo(cx - d, cy - d);
      ctx.lineTo(cx - d * 0.4, cy - d);
      ctx.moveTo(cx + d, cy + d * 0.4);
      ctx.lineTo(cx + d, cy + d);
      ctx.lineTo(cx + d * 0.4, cy + d);
      ctx.stroke();
    }

    if (st.glitch_mark && st.glitch_mark.remainingSec > 0) {
      ctx.strokeStyle = palette.elements.voltaic;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.1, cy - r * 0.25);
      ctx.lineTo(cx + r * 1.1, cy - r * 0.25);
      ctx.stroke();
    }
  }

  private drawEliteBossStatusStrip(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    e: EnemyEntity,
    cx: number,
    topY: number,
    maxW: number
  ): void {
    const st = e.statuses;
    const badges: Array<{ label: string; color: string }> = [];
    if (st.burn && st.burn.remainingSec > 0) {
      badges.push({ label: `▲${st.burn.stacks}${st.burn.stacks >= 5 ? '!' : ''}`, color: palette.elements.thermal });
    }
    if (st.frozen && st.frozen.remainingSec > 0) {
      badges.push({ label: `❄${t('canvas.frozen', this.language)}`, color: palette.elements.cryo });
    } else if (st.chill && st.chill.remainingSec > 0) {
      badges.push({ label: `❄${st.chill.stacks}`, color: palette.elements.cryo });
    }
    if (st.shatter && st.shatter.remainingSec > 0) {
      badges.push({ label: `◆${st.shatter.stacks}`, color: palette.elements.kinetic });
    }
    if (st.vulnerable && st.vulnerable.remainingSec > 0) {
      badges.push({ label: `✦${st.vulnerable.stacks}`, color: palette.elements.photonic });
    }

    const fontPx = Math.max(10, Math.round(13 * this.scale));
    let nextY = topY;

    if (badges.length > 0) {
      ctx.font = `700 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const widths = badges.map((b) => Math.max(28, Math.ceil(ctx.measureText(b.label).width) + 8));
      const gap = 3;
      const totalW = widths.reduce((acc, w) => acc + w, 0) + gap * Math.max(0, badges.length - 1);
      let curX = cx - totalW * 0.5;
      for (let i = 0; i < badges.length; i++) {
        const b = badges[i];
        const w = widths[i] ?? 28;
        if (!b) continue;
        ctx.fillStyle = 'rgba(7, 9, 15, 0.88)';
        ctx.fillRect(curX, nextY, w, fontPx + 4);
        ctx.fillStyle = b.color;
        ctx.fillText(b.label, curX + w * 0.5, nextY + 2);
        curX += w + gap;
      }
      nextY += fontPx + 6;
    }

    // 3.5s Paralyze Immunity diminishing gray bar
    if (e.paralyzeImmunitySec > 0) {
      const immRatio = Math.max(0, Math.min(1, e.paralyzeImmunitySec / 3.5));
      const barW = Math.max(32, maxW * 0.72);
      const barH = Math.max(2.5, 4 * this.scale);
      const bx = cx - barW * 0.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, nextY, barW, barH);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(bx, nextY, barW * immRatio, barH);
    }
  }

  // --------------------------------------------------------------------------
  // Layer 5: Priority Ping Rotating Neon Reticle
  // --------------------------------------------------------------------------

  private drawPriorityReticle(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    target: EnemyEntity
  ): void {
    const cx = this.toX(target.x);
    const cy = this.toY(target.y);
    const r = this.toR(target.radius + 16);
    const rot = this.animTime * 2.6;

    ctx.save();

    // Subtle targeting laser guide from core
    ctx.strokeStyle = this.hexToRgba(palette.reticleColor, 0.22);
    ctx.lineWidth = Math.max(1, 1.4 * this.scale);
    ctx.setLineDash([8 * this.scale, 10 * this.scale]);
    ctx.beginPath();
    ctx.moveTo(this.toX(500), this.toY(102));
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating dashed lock ring
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = palette.reticleColor;
    ctx.lineWidth = Math.max(1.8, 2.6 * this.scale);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, a - 0.32, a + 0.32);
      ctx.stroke();

      // Inward lock tick
      const ix = Math.cos(a) * (r - this.toR(8));
      const iy = Math.sin(a) * (r - this.toR(8));
      const ox = Math.cos(a) * (r + this.toR(6));
      const oy = Math.sin(a) * (r + this.toR(6));
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(ox, oy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 6: Projectiles
  // --------------------------------------------------------------------------

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    projectiles: ProjectileEntity[]
  ): void {
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p || !p.alive) continue;

      const cx = this.toX(p.x);
      const cy = this.toY(p.y);
      const r = Math.max(2, this.toR(p.radius));
      const color = palette.elements[p.element] ?? ELEMENT_COLORS[p.element];
      // Canvas Y is inverted relative to arena vy
      const angle = Math.atan2(-p.vy, p.vx);

      const isArcOrb = p.skillId === 'arc_orb';
      const allyOp = this.options.allyVfxOpacity;

      ctx.save();
      ctx.globalAlpha = isArcOrb ? Math.max(0.55, allyOp) : allyOp;
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Soft halo for crits or larger orbs
      if ((p.isCrit || r > 5) && this.options.bloomIntensity > 0.05) {
        ctx.fillStyle = this.hexToRgba(color, 0.22 * this.options.bloomIntensity);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.element === 'kinetic') {
        // Twin parallel chevron darts (>>)
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, r * 0.42);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const offset of [r * 0.45, -r * 0.55]) {
          ctx.beginPath();
          ctx.moveTo(offset - r * 0.7, -r * 0.72);
          ctx.lineTo(offset + r * 0.75, 0);
          ctx.lineTo(offset - r * 0.7, r * 0.72);
          ctx.stroke();
        }
      } else if (p.element === 'photonic') {
        // Elongated laser needle
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(r * 2.4, 0);
        ctx.lineTo(0, r * 0.36);
        ctx.lineTo(-r * 2.2, 0);
        ctx.lineTo(0, -r * 0.36);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-r * 1.2, -r * 0.14, r * 2.6, r * 0.28);
      } else if (p.element === 'cryo') {
        // Barbed hexagonal crystal spear (#88D8FF)
        ctx.fillStyle = this.hexToRgba(color, 0.45);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.4, r * 0.32);
        ctx.beginPath();
        ctx.moveTo(r * 1.9, 0);
        ctx.lineTo(r * 0.4, r * 0.85);
        ctx.lineTo(-r * 0.65, r * 0.45);
        ctx.lineTo(-r * 1.5, 0);
        ctx.lineTo(-r * 0.65, -r * 0.45);
        ctx.lineTo(r * 0.4, -r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.element === 'graviton') {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, r * 0.4);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Thermal / Voltaic glowing orb with short tail (Arc Orb gets crisp >= 0.55 wireframe)
        ctx.strokeStyle = this.hexToRgba(color, 0.5);
        ctx.lineWidth = r * 0.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-r * 2.1, 0);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        if (isArcOrb) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.5, 2 * this.scale);
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // Layer 7: Beams
  // --------------------------------------------------------------------------

  private drawBeams(ctx: CanvasRenderingContext2D, beams: BeamVisual[]): void {
    if (beams.length === 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      if (!b || b.ttlSec <= 0) continue;

      const allyOp = this.options.allyVfxOpacity;
      const alpha = Math.max(0, Math.min(1, b.ttlSec / Math.max(0.001, b.maxTtlSec))) * allyOp;
      const x1 = this.toX(b.x1);
      const y1 = this.toY(b.y1);
      const x2 = this.toX(b.x2);
      const y2 = this.toY(b.y2);
      const w = Math.max(1.5, this.toR(b.width));

      // Outer neon glow
      if (this.options.bloomIntensity > 0.05) {
        ctx.globalAlpha = alpha * 0.28 * this.options.bloomIntensity;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = w * 3.0;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Mid saturated beam
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = w * 1.3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Inner white-hot core
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1, w * 0.45);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 8: Smart VFX Budgeter — Particles (Hard Cap 450)
  // --------------------------------------------------------------------------

  private drawParticlesBudgeted(
    ctx: CanvasRenderingContext2D,
    particles: ParticleEvent[]
  ): void {
    const total = particles.length;
    if (total === 0) return;

    const cap = Math.max(1, this.options.maxParticles);
    const step = total > cap ? total / cap : 1;

    ctx.save();
    let drawn = 0;
    for (let idx = 0; idx < total && drawn < cap; idx += step) {
      const p = particles[Math.floor(idx)];
      if (!p || p.ttlSec <= 0) continue;
      drawn++;

      const life = Math.max(0, Math.min(1, p.ttlSec / Math.max(0.001, p.maxTtlSec)));
      const cx = this.toX(p.x);
      const cy = this.toY(p.y);
      const size = Math.max(1.2, this.toR(p.size));

      ctx.globalAlpha = life * 0.92 * this.options.allyVfxOpacity;
      if (p.ring) {
        const expandR = size * (1.8 - life * 0.8);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 2.4 * this.scale * life);
        ctx.beginPath();
        ctx.arc(cx, cy, expandR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(cx - size * 0.5, cy - size * 0.5, size, size);
      }
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 9: Smart VFX Budgeter — Floating Damage Numbers (Aggregate > 60)
  // --------------------------------------------------------------------------

  private drawFloatingTextsBudgeted(
    ctx: CanvasRenderingContext2D,
    texts: FloatingText[]
  ): void {
    if (texts.length === 0) return;

    const renderList: AggregatedFloatingText[] = [];
    const shouldAggregate = texts.length > this.options.damageAggregateThreshold;

    if (!shouldAggregate) {
      for (let i = 0; i < texts.length; i++) {
        const t = texts[i];
        if (!t || t.ttlSec <= 0) continue;
        renderList.push({
          x: t.x,
          y: t.y,
          text: t.text,
          color: t.color,
          size: t.size,
          alpha: Math.max(0, Math.min(1, t.ttlSec / Math.max(0.001, t.maxTtlSec))),
          isCrit: t.isCrit,
        });
      }
    } else {
      // Aggregate overlapping small numeric damage numbers into 65x65 logical grid cells
      const buckets = new Map<
        string,
        {
          sum: number;
          count: number;
          xSum: number;
          ySum: number;
          color: string;
          maxSize: number;
          maxAlpha: number;
        }
      >();

      for (let i = 0; i < texts.length; i++) {
        const t = texts[i];
        if (!t || t.ttlSec <= 0) continue;
        const alpha = Math.max(0, Math.min(1, t.ttlSec / Math.max(0.001, t.maxTtlSec)));

        const numericVal = this.parseCompactNumber(t.text);
        // Preserve crits and non-numeric callouts (COMBO, SHATTER, etc.) verbatim
        if (t.isCrit || numericVal === null) {
          if (renderList.length < 48) {
            renderList.push({
              x: t.x,
              y: t.y,
              text: t.text,
              color: t.color,
              size: t.size,
              alpha,
              isCrit: t.isCrit,
            });
          }
          continue;
        }

        const cellX = Math.floor(t.x / 65);
        const cellY = Math.floor(t.y / 65);
        const key = `${cellX},${cellY}`;
        const existing = buckets.get(key);
        if (existing) {
          existing.sum += numericVal;
          existing.count += 1;
          existing.xSum += t.x;
          existing.ySum += t.y;
          existing.maxSize = Math.max(existing.maxSize, t.size);
          existing.maxAlpha = Math.max(existing.maxAlpha, alpha);
        } else {
          buckets.set(key, {
            sum: numericVal,
            count: 1,
            xSum: t.x,
            ySum: t.y,
            color: t.color,
            maxSize: t.size,
            maxAlpha: alpha,
          });
        }
      }

      for (const b of buckets.values()) {
        renderList.push({
          x: b.xSum / b.count,
          y: b.ySum / b.count,
          text: this.formatCompactNumber(b.sum),
          color: b.color,
          size: b.count > 1 ? Math.min(26, b.maxSize + 2) : b.maxSize,
          alpha: b.maxAlpha,
          isCrit: false,
        });
      }
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < renderList.length; i++) {
      const item = renderList[i];
      if (!item) continue;

      const px = this.toX(item.x);
      const py = this.toY(item.y);
      const fontPx = Math.max(10, Math.round(item.size * this.scale));
      ctx.font = `${item.isCrit ? '800' : '700'} ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.globalAlpha = item.alpha;

      // Crisp dark outline for high readability over bright beams
      ctx.lineWidth = Math.max(2, 3 * this.scale);
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText(item.text, px, py);

      ctx.fillStyle = item.color;
      ctx.fillText(item.text, px, py);
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Layer 10 & 11: Hit-Stop Flash, Overdrive Pulse, Scanlines & Border
  // --------------------------------------------------------------------------

  private drawScreenOverlays(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    snapshot: GameSnapshot
  ): void {
    const x0 = this.offsetX;
    const y0 = this.offsetY;
    const w = ARENA_WIDTH * this.scale;
    const h = ARENA_HEIGHT * this.scale;

    // Overdrive neon border pulse (<= 1.5 Hz oscillator, omega <= 9.0; zero full-arena white flash)
    if (snapshot.overdriveActiveSec > 0) {
      const pulse = 0.35 + 0.3 * Math.sin(this.animTime * 7.0);
      ctx.save();
      ctx.strokeStyle = palette.overdriveAccent;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = Math.max(4, 10 * this.scale);
      ctx.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);
      ctx.restore();
    }
  }

  private drawScanlinesAndFrame(
    ctx: CanvasRenderingContext2D,
    palette: ThemePalette,
    snapshot: GameSnapshot
  ): void {
    const x0 = this.offsetX;
    const y0 = this.offsetY;
    const w = ARENA_WIDTH * this.scale;
    const h = ARENA_HEIGHT * this.scale;

    // Strictly 0 Hz static scanlines (shift = 0, alpha <= 0.08)
    if (this.options.scanlinesEnabled) {
      const step = Math.max(3, palette.scanlineStep);
      const shift = 0;
      ctx.fillStyle = palette.scanlineColor;
      for (let sy = y0 + shift; sy < y0 + h; sy += step) {
        ctx.fillRect(x0, sy, w, 1);
      }
    }

    // Subtle edge vignette
    const vig = ctx.createRadialGradient(
      x0 + w * 0.5,
      y0 + h * 0.5,
      Math.min(w, h) * 0.38,
      x0 + w * 0.5,
      y0 + h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, palette.vignetteColor);
    ctx.fillStyle = vig;
    ctx.fillRect(x0, y0, w, h);

    // Crisp outer neon arena border
    ctx.strokeStyle =
      snapshot.overdriveActiveSec > 0 ? palette.overdriveAccent : palette.gridMajor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 + 0.75, y0 + 0.75, w - 1.5, h - 1.5);
  }

  // --------------------------------------------------------------------------
  // Geometry & Formatting Utilities
  // --------------------------------------------------------------------------

  private tracePolygon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    sides: number,
    rotation: number
  ): void {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i * Math.PI * 2) / sides;
      const px = cx + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.startsWith('#') ? hex.slice(1) : hex;
    if (clean.length !== 6) {
      return `rgba(0, 240, 255, ${alpha})`;
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private parseCompactNumber(text: string): number | null {
    const trimmed = text.trim();
    const match = /^([0-9]+(?:\.[0-9]+)?)([KkMm])?$/.exec(trimmed);
    if (!match || !match[1]) return null;
    const base = parseFloat(match[1]);
    if (Number.isNaN(base)) return null;
    const suffix = match[2]?.toUpperCase();
    if (suffix === 'K') return base * 1000;
    if (suffix === 'M') return base * 1_000_000;
    return base;
  }

  private formatCompactNumber(value: number): string {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return String(Math.round(value));
  }
}
