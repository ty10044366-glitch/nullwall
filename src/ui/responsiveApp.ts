/// <reference types="vite/client" />
// ============================================================================
// NULLWALL — Cross-Platform Responsive UI & Application Controller
// Supports PC 16:9 Command Deck & Mobile 9:19.5 One-Handed Thumb Deck
// ============================================================================

import { SynthEngine } from '../audio/synthEngine.ts';
import { CombatEngine } from '../core/combatEngine.ts';
import { DLC_CRYOGENIC_ID } from '../dlc/cryogenicProtocol.ts';
import { NeonRenderer } from '../render/neonRenderer.ts';
import {
  FIRMWARE_TREE,
  canEquipChip,
  computeFirmwareBonuses,
  computeUsedComputeTB,
  countEquippedChip,
  craftChipDeterministic,
  salvageChip,
} from '../systems/chipMotherboard.ts';
import { formatSemanticRichText } from './semanticText.ts';
import { ContentRegistry } from '../systems/contentRegistry.ts';
import {
  createDefaultSaveData,
  decodeBuildCode,
  deserializeSignedSave,
  getDailyDateKey,
  getDailySeed,
  recordDailyScore,
  sanitizeLoadoutForEntitlements,
  serializeSignedSave,
  signSaveData,
  type BuildCodePayload,
} from '../systems/saveAndEntitlement.ts';
import { getArmorIntel, getSkillTaxonomyLabels, t } from '../systems/i18n.ts';
import {
  CHIP_MOTHERBOARD_MAX_TB,
  CVD_ELEMENT_PALETTES,
  ELEMENT_COLORS,
  ELEMENT_GLYPHS,
  FIRMWARE_MAX_STAT_BOOST,
  formatSkillBadge,
  type AdaptiveChipDef,
  type ChipSocketType,
  type ColorblindPreset,
  type ElementType,
  type FirmwareNodeDef,
  type GameMode,
  type GameSnapshot,
  type LanguageCode,
  type LayoutMode,
  type PlayerSaveData,
  type RunConfig,
  type SkillTag,
  type VisualThemeId,
} from '../types/contracts.ts';

const SAVE_STORAGE_KEY = 'nullwall_save_v1';
const ONBOARD_DISMISSED_KEY = 'nullwall_onboard_dismissed_v1';
const SOCKETS: readonly ChipSocketType[] = ['CPU', 'GPU', 'RAM', 'PSU', 'BUS', 'LIDAR'];
const ELEMENT_LIST: readonly ElementType[] = [
  'kinetic',
  'thermal',
  'voltaic',
  'photonic',
  'graviton',
  'cryo',
];

type HubTab = 'deploy' | 'cores' | 'workshop' | 'store';
type WorkshopSubTab = 'motherboard' | 'firmware';
type FirmwareBranch = FirmwareNodeDef['branch'];

interface BattleDomRefs {
  canvas: HTMLCanvasElement;
  waveEl: HTMLElement;
  timerEl: HTMLElement;
  shardsEl: HTMLElement;
  hpTextEl: HTMLElement;
  hpFillEl: HTMLElement;
  dpsContainer: HTMLElement;
  synergyContainer: HTMLElement;
  comboContainer: HTMLElement;
  odBtn: HTMLButtonElement;
  odLabelEl: HTMLElement;
  odFillEl: HTMLElement;
  hpBtns: HTMLButtonElement[];
  skillsContainer: HTMLElement | null;
  speedBtn: HTMLButtonElement;
  pauseBtn: HTMLButtonElement;
  shakeBtn: HTMLButtonElement | null;
  drawerEl: HTMLElement | null;
  overlayHost: HTMLElement;
}

export class NullwallApp {
  private readonly root: HTMLElement;
  private readonly audio: SynthEngine;

  // Registries: fullRegistry knows all base + DLC definitions for Graceful Entitlement Fallback display;
  // activeRegistry only activates DLCs currently entitled on this platform.
  private readonly fullRegistry: ContentRegistry;
  private activeRegistry: ContentRegistry;

  private save: PlayerSaveData;
  private screen: 'hub' | 'battle' = 'hub';
  private hubTab: HubTab = 'deploy';
  private workshopSubTab: WorkshopSubTab = 'motherboard';
  private selectedSocketFilter: ChipSocketType | 'ALL' = 'ALL';
  private selectedFirmwareBranch: FirmwareBranch = 'offense';
  private dailyLeaderboardTab: 'base' | 'open' = 'base';

  // Run launch selection
  private selectedMode: GameMode = 'campaign';
  private selectedSector = 1;
  private selectedStageId = 1;
  private selectedThreatLevel = 0;
  private selectedCoreId = 'aegis_01';

  // Active battle state
  private engine: CombatEngine | null = null;
  private renderer: NeonRenderer | null = null;
  private battleRefs: BattleDomRefs | null = null;
  private activeRunConfig: RunConfig | null = null;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastHudSyncMs = 0;
  private paused = false;
  private gameSpeed: 1 | 2 | 4 = 1;
  private screenShakeEnabled = true;
  private hitStopFlashEnabled = false;
  private reducedMotion = false;
  private lang: LanguageCode = 'zh-TW';
  private colorblindPreset: ColorblindPreset = 'normal';
  private fontScalePct = 100;
  private photosensitivitySafeMode = false;
  private allyVfxOpacity = 1.0;
  private scanlinesEnabled = true;
  private clearAllConfirmUntilMs = 0;
  private enemyIntelStageId: number | null = null;
  private onboardingDismissed = false;
  private buildInspectorOpen = false;
  private inspectedBuildInput = '';
  private inspectedBuildResult: BuildCodePayload | null = null;
  private inspectedBuildError: string | null = null;
  private lastRenderedPhase: GameSnapshot['phase'] | null = null;
  private runRewardsClaimed = false;
  private lastRunRewards: { neural: number; flux: number; firstClearBonus?: boolean; dailyNote?: string } = {
    neural: 0,
    flux: 0,
  };
  private mobileDrawerOpen = false;
  private lastCanvasTapMs = 0;

  // Toast timer
  private toastEl: HTMLElement | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  // Bound event listeners for clean teardown
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onWindowResizeBound: () => void;

  constructor(root: HTMLElement) {
    this.root = root;
    this.audio = new SynthEngine(true);
    this.fullRegistry = new ContentRegistry([DLC_CRYOGENIC_ID]);
    this.save = this.loadSave();
    this.activeRegistry = this.buildActiveRegistry();

    // Restore persisted v1.3 / v2.1 language & accessibility preferences
    this.lang = this.save.language ?? 'zh-TW';
    this.colorblindPreset = this.save.colorblindPreset ?? 'normal';
    this.fontScalePct = this.save.fontScalePct ?? 100;
    this.photosensitivitySafeMode = Boolean(this.save.photosensitivitySafeMode);
    if (this.photosensitivitySafeMode) {
      this.reducedMotion = true;
      this.screenShakeEnabled = false;
      this.hitStopFlashEnabled = false;
      this.scanlinesEnabled = false;
    }

    // Auto-detect OS reduced motion preference
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.reducedMotion = true;
      }
    }
    try {
      this.onboardingDismissed = window.localStorage.getItem(ONBOARD_DISMISSED_KEY) === '1';
    } catch {
      this.onboardingDismissed = false;
    }

    const sanitized = sanitizeLoadoutForEntitlements(
      this.save,
      this.fullRegistry,
      this.selectedCoreId
    );
    this.selectedCoreId = sanitized.activeCoreId;

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onWindowResizeBound = () => this.handleWindowResize();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('resize', this.onWindowResizeBound);

    this.applyThemeToDocument();
    this.applyAccessibilityToDocument();
    this.renderApp();
  }

  public destroy(): void {
    this.stopLoop();
    this.renderer?.destroy();
    this.audio.dispose();
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toastEl?.remove();
    this.toastEl = null;
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('resize', this.onWindowResizeBound);
  }

  // --------------------------------------------------------------------------
  // Persistence & Entitlement Helpers
  // --------------------------------------------------------------------------

  private loadSave(): PlayerSaveData {
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        const res = deserializeSignedSave(raw);
        if (res.ok && res.save) {
          return res.save;
        }
      }
    } catch {
      // Safe fallback when storage is unavailable
    }
    return createDefaultSaveData();
  }

  private persistSave(next: PlayerSaveData): void {
    this.save = signSaveData(next);
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, serializeSignedSave(this.save));
    } catch {
      // Ignore quota / private browsing errors
    }
  }

  private buildActiveRegistry(): ContentRegistry {
    const enabled: string[] = [];
    if (this.save.entitlements.cryogenicProtocol) {
      enabled.push(DLC_CRYOGENIC_ID);
    }
    return new ContentRegistry(enabled);
  }

  private getEffectiveLayout(): 'pc_landscape' | 'mobile_portrait' {
    if (this.save.layoutMode === 'pc_landscape') return 'pc_landscape';
    if (this.save.layoutMode === 'mobile_portrait') return 'mobile_portrait';
    const w = window.innerWidth;
    const h = window.innerHeight;
    return w < 900 || h > w * 1.15 ? 'mobile_portrait' : 'pc_landscape';
  }

  private applyThemeToDocument(): void {
    const theme: VisualThemeId = this.save.entitlements.neonSupporterPack
      ? this.save.selectedTheme
      : 'cyber_neon';
    document.documentElement.setAttribute('data-theme', theme);
    this.renderer?.setTheme(theme);
  }

  private applyAccessibilityToDocument(): void {
    const scale = Math.max(1, Math.min(1.5, this.fontScalePct / 100));
    document.documentElement.style.setProperty('--nw-font-scale', scale.toFixed(2));
    document.documentElement.setAttribute('data-font-scale-lg', this.fontScalePct >= 130 ? 'true' : 'false');
    this.renderer?.setOptions({
      colorblindPreset: this.colorblindPreset,
      allyVfxOpacity: this.allyVfxOpacity,
      scanlinesEnabled: this.scanlinesEnabled,
      screenShakeEnabled: this.screenShakeEnabled,
      hitStopFlashEnabled: this.hitStopFlashEnabled,
      reducedMotion: this.reducedMotion,
    });
  }

  private rerenderHubPreservingScroll(): void {
    const prevScroll = this.root.querySelector<HTMLElement>('.nw-hub-wrap')?.scrollTop ?? 0;
    this.renderHubScreen();
    const wrap = this.root.querySelector<HTMLElement>('.nw-hub-wrap');
    if (wrap) wrap.scrollTop = prevScroll;
  }

  private renderSkillTaxonomyHtml(skillId: string): string {
    const tax = getSkillTaxonomyLabels(skillId, this.lang);
    const palette = CVD_ELEMENT_PALETTES[this.colorblindPreset];
    const elColor = palette[tax.element];
    const glyph = ELEMENT_GLYPHS[tax.element];
    return `
      <div class="nw-skill-taxonomy">
        <span class="nw-tax-pill" style="border-color:${elColor};color:${elColor}">${glyph} ${escapeHtml(tax.elementLabel)}</span>
        <span class="nw-tax-pill nw-tax-mode">${escapeHtml(tax.attackLabel)}</span>
        <span class="nw-tax-pill nw-tax-scope">${escapeHtml(tax.scopeLabel)}</span>
      </div>
    `;
  }

  private renderEnemyIntelModal(stageId: number): string {
    const stage = this.fullRegistry.getStage(stageId) ?? this.activeRegistry.getStage(stageId);
    if (!stage) return '';
    const boss = this.fullRegistry.getBoss(stage.bossId);
    const palette = CVD_ELEMENT_PALETTES[this.colorblindPreset];

    const armorCards = stage.primaryArmors
      .map((armor) => {
        const intel = getArmorIntel(armor, this.lang);
        const weakHtml =
          intel.weaknesses.length > 0
            ? intel.weaknesses
                .map((el) => {
                  const lbl = getSkillTaxonomyLabels(
                    el === 'kinetic'
                      ? 'autocannon'
                      : el === 'thermal'
                        ? 'napalm_missile'
                        : el === 'voltaic'
                          ? 'arc_orb'
                          : el === 'photonic'
                            ? 'pulse_beam'
                            : el === 'graviton'
                              ? 'stasis_field'
                              : 'cryo_lance',
                    this.lang
                  ).elementLabel;
                  return `<span class="nw-tax-pill" style="border-color:${palette[el]};color:${palette[el]}">${ELEMENT_GLYPHS[el]} ${escapeHtml(lbl)} +35%</span>`;
                })
                .join('')
            : `<span class="nw-card-sub">${t('intel.none', this.lang)}</span>`;
        const resistHtml =
          intel.resistances.length > 0
            ? intel.resistances
                .map((el) => {
                  const lbl = getSkillTaxonomyLabels(
                    el === 'kinetic'
                      ? 'autocannon'
                      : el === 'thermal'
                        ? 'napalm_missile'
                        : el === 'voltaic'
                          ? 'arc_orb'
                          : el === 'photonic'
                            ? 'pulse_beam'
                            : el === 'graviton'
                              ? 'stasis_field'
                              : 'cryo_lance',
                    this.lang
                  ).elementLabel;
                  return `<span class="nw-tax-pill" style="border-color:#ff5e5b;color:#ff5e5b">${ELEMENT_GLYPHS[el]} ${escapeHtml(lbl)} -20%</span>`;
                })
                .join('')
            : `<span class="nw-card-sub">${t('intel.none', this.lang)}</span>`;
        return `
          <div class="nw-card">
            <div class="nw-card-head">
              <div class="nw-card-title">${escapeHtml(intel.name)}</div>
              <span class="nw-tag">${intel.sides} ${t('intel.sides', this.lang)}</span>
            </div>
            <div class="nw-desc"><strong>${t('intel.trait', this.lang)}:</strong> ${escapeHtml(intel.trait)}</div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
              <span class="nw-card-sub">${t('intel.weakness', this.lang)}:</span>${weakHtml}
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
              <span class="nw-card-sub">${t('intel.resistance', this.lang)}:</span>${resistHtml}
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="nw-overlay" data-action="close-enemy-intel-backdrop">
        <div class="nw-modal" style="max-width:680px;">
          <div class="nw-panel-title" style="margin-bottom:0;">
            <span>🔍 ${t('intel.title', this.lang)} — ${t('deploy.stage', this.lang)} ${stage.sector}-${stage.stageInSector}: ${escapeHtml(stage.name)}</span>
            <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="close-enemy-intel">✕</button>
          </div>
          <div class="nw-grid-2">${armorCards}</div>
          ${
            boss
              ? `<div class="nw-card" style="border-color:var(--nw-danger);">
                  <div class="nw-card-head">
                    <div class="nw-card-title" style="color:var(--nw-danger);">BOSS // ${escapeHtml(boss.name)}</div>
                    <span class="nw-tag">SECTOR 0${boss.sector}</span>
                  </div>
                  <div class="nw-desc">${formatSemanticRichText(boss.description, this.colorblindPreset)}</div>
                </div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  private showToast(msg: string): void {
    if (!this.toastEl) {
      const el = document.createElement('div');
      el.className = 'nw-toast nw-hidden';
      document.body.appendChild(el);
      this.toastEl = el;
    }
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('nw-hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl?.classList.add('nw-hidden');
    }, 2200);
  }

  // --------------------------------------------------------------------------
  // Top-Level Rendering
  // --------------------------------------------------------------------------

  private renderApp(): void {
    this.applyThemeToDocument();
    if (this.screen === 'hub') {
      this.stopLoop();
      this.renderer?.destroy();
      this.renderer = null;
      this.battleRefs = null;
      this.renderHubScreen();
    } else {
      this.renderBattleShell();
    }
  }

  private renderTopBar(): string {
    const audioState = this.audio.getState();
    const lm = this.save.layoutMode;
    return `
      <header class="nw-topbar">
        <div class="nw-brand">
          <span class="nw-logo-sm">NULLWALL</span>
          <span class="nw-currency-pill" title="Neural Energy (Firmware)">
            <span style="color:var(--nw-accent)">⚡</span> ${this.save.neuralEnergy} NE
          </span>
          <span class="nw-currency-pill" title="Silicon Flux (Deterministic Chip Fab)">
            <span style="color:var(--nw-accent-2)">◆</span> ${this.save.siliconFlux} FLUX
          </span>
        </div>
        <div class="nw-topbar-controls">
          <div class="nw-seg-group" role="group" aria-label="Layout Preview Toggle">
            <button class="nw-seg-btn ${lm === 'auto' ? 'active' : ''}" data-action="layout" data-layout="auto">AUTO</button>
            <button class="nw-seg-btn ${lm === 'pc_landscape' ? 'active' : ''}" data-action="layout" data-layout="pc_landscape">PC 16:9</button>
            <button class="nw-seg-btn ${lm === 'mobile_portrait' ? 'active' : ''}" data-action="layout" data-layout="mobile_portrait">MOBILE 9:19.5</button>
          </div>
          <button class="nw-btn nw-btn-ghost nw-btn-sm" data-action="toggle-lang" title="Switch Language">
            ${this.lang === 'zh-TW' ? '繁中 / EN' : 'EN / 繁中'}
          </button>
          <button class="nw-btn nw-btn-ghost nw-btn-sm" data-action="toggle-mute">
            ${audioState.muted ? `🔇 ${t('settings.mute', this.lang)}` : '🔊 AUDIO'}
          </button>
          ${
            this.screen === 'battle'
              ? `<button class="nw-btn nw-btn-danger nw-btn-sm" data-action="return-hub">✕ HUB</button>`
              : ''
          }
        </div>
      </header>
    `;
  }

  // --------------------------------------------------------------------------
  // Hub Screen
  // --------------------------------------------------------------------------

  private renderHubScreen(): void {
    const sanitized = sanitizeLoadoutForEntitlements(
      this.save,
      this.fullRegistry,
      this.selectedCoreId
    );
    this.selectedCoreId = sanitized.activeCoreId;

    let bodyHtml = '';
    if (this.hubTab === 'deploy') {
      bodyHtml = this.renderDeployTab(sanitized.activeCoreId, sanitized.activeEquippedChipIds);
    } else if (this.hubTab === 'cores') {
      bodyHtml = this.renderCoresTab(sanitized.lockedCoreIds);
    } else if (this.hubTab === 'workshop') {
      bodyHtml = this.renderWorkshopTab(sanitized.activeEquippedChipIds, sanitized.lockedChipIds);
    } else {
      bodyHtml = this.renderStoreAndThemesTab(sanitized.lockedCoreIds, sanitized.lockedChipIds);
    }

    const mobileClass = this.getEffectiveLayout() === 'mobile_portrait' ? ' nw-mobile-preview' : '';
    this.root.innerHTML = `
      <div class="nw-root${mobileClass}">
        ${this.renderTopBar()}
        <main class="nw-hub-wrap">
          <div class="nw-hub-inner">
            <section class="nw-hero">
              <h1 class="nw-hero-logo">N U L L // W A L L</h1>
              <div class="nw-four-zero-bar">
                <span>✦ ${t('store.four_zero', this.lang)}</span>
              </div>
            </section>

            <nav class="nw-nav-tabs">
              <button class="nw-nav-tab ${this.hubTab === 'deploy' ? 'active' : ''}" data-action="hub-tab" data-tab="deploy">01 ${t('hub.deploy', this.lang)}</button>
              <button class="nw-nav-tab ${this.hubTab === 'cores' ? 'active' : ''}" data-action="hub-tab" data-tab="cores">02 ${t('hub.cores', this.lang)}</button>
              <button class="nw-nav-tab ${this.hubTab === 'workshop' ? 'active' : ''}" data-action="hub-tab" data-tab="workshop">03 ${t('hub.chips', this.lang)}／${t('hub.firmware', this.lang)}</button>
              <button class="nw-nav-tab ${this.hubTab === 'store' ? 'active' : ''}" data-action="hub-tab" data-tab="store">04 ${t('hub.store', this.lang)}／${t('hub.settings', this.lang)}</button>
            </nav>

            ${bodyHtml}
          </div>
        </main>
        ${this.buildInspectorOpen ? this.renderBuildInspectorModal() : ''}
        ${this.enemyIntelStageId !== null ? this.renderEnemyIntelModal(this.enemyIntelStageId) : ''}
      </div>
    `;

    this.bindCommonActions();
    this.bindHubActions();
  }

  private renderDeployTab(activeCoreId: string, activeChips: string[]): string {
    const dlc1On = this.save.entitlements.cryogenicProtocol;
    const allStages = this.activeRegistry.getAllStages();
    const maxSector = dlc1On ? 6 : 5;
    if (this.selectedSector > maxSector) this.selectedSector = 1;
    const sectorStages = allStages.filter((s) => s.sector === this.selectedSector);
    if (!sectorStages.some((s) => s.id === this.selectedStageId) && sectorStages[0]) {
      this.selectedStageId = sectorStages[0].id;
    }
    const selectedStage = this.activeRegistry.getStage(this.selectedStageId) ?? sectorStages[0];
    const activeCore = this.activeRegistry.getCore(activeCoreId);
    const fw = computeFirmwareBonuses(this.save.firmwareLevels);
    const usedTB = computeUsedComputeTB(activeChips, (id) => this.activeRegistry.getChip(id));
    const dateKey = getDailyDateKey();

    let modePanelHtml = '';
    if (this.selectedMode === 'campaign') {
      const sectorTabs = Array.from({ length: maxSector }, (_, i) => i + 1)
        .map(
          (sec) => `
          <button class="nw-btn nw-btn-sm ${this.selectedSector === sec ? 'nw-btn-primary' : 'nw-btn-ghost'}"
                  data-action="select-sector" data-sector="${sec}">
            SECTOR 0${sec}${sec === 6 ? ' [DLC 1]' : ''}
          </button>`
        )
        .join('');

      const stageButtons = sectorStages
        .map((st) => {
          const cleared = this.save.clearedStageIds.includes(st.id);
          return `
            <button class="nw-stage-btn ${this.selectedStageId === st.id ? 'active' : ''} ${cleared ? 'cleared' : ''}"
                    data-action="select-stage" data-stage="${st.id}">
              <strong>${st.sector}-${st.stageInSector} ${cleared ? '✓' : ''}</strong>
              <span style="color:var(--nw-text-dim)">${escapeHtml(st.name)}</span>
              <span style="color:var(--nw-accent)">${st.totalWaves} Waves</span>
            </button>
          `;
        })
        .join('');

      modePanelHtml = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${sectorTabs}</div>
        <div class="nw-stage-grid">${stageButtons}</div>
        ${
          selectedStage
            ? `<div class="nw-card" style="margin-top:12px;">
                <div class="nw-card-head">
                  <div>
                    <div class="nw-card-title">${t('deploy.stage', this.lang)} ${selectedStage.sector}-${selectedStage.stageInSector}: ${escapeHtml(selectedStage.name)}</div>
                    <div class="nw-card-sub">${escapeHtml(selectedStage.sectorName)} · Boss: ${escapeHtml(this.activeRegistry.getBoss(selectedStage.bossId)?.name ?? selectedStage.bossId)}</div>
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                    <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="open-enemy-intel" data-stage="${selectedStage.id}">🔍 ${t('deploy.intel', this.lang)}</button>
                    <span class="nw-tag">${selectedStage.totalWaves} WAVES</span>
                  </div>
                </div>
                <div class="nw-desc">${escapeHtml(selectedStage.mutatorDesc)}</div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px;">
                  <span class="nw-card-sub">THREAT PROTOCOL:</span>
                  ${[0, 1, 2, 3, 4, 5]
                    .map(
                      (t) => `<button class="nw-btn nw-btn-sm ${this.selectedThreatLevel === t ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-threat" data-threat="${t}">LV.${t}</button>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      `;
    } else if (this.selectedMode === 'endless') {
      modePanelHtml = `
        <div class="nw-card">
          <div class="nw-card-title">ENDLESS FIREWALL</div>
          <div class="nw-desc">Infinite wave escalation with rotating Subnet Mutators every 10 waves. Test extreme Chain × Combo builds with zero stamina limits.</div>
          <div class="nw-currency-pill" style="align-self:flex-start;">BEST ENDLESS WAVE: <strong style="color:var(--nw-accent)">${this.save.highestEndlessWave}</strong></div>
        </div>
      `;
    } else if (this.selectedMode === 'daily_base' || this.selectedMode === 'daily_open') {
      const board =
        this.dailyLeaderboardTab === 'base' ? this.save.dailyScoresBase : this.save.dailyScoresOpen;
      const rows =
        board.length > 0
          ? board
              .slice(0, 8)
              .map(
                (entry, idx) => `
              <tr>
                <td>#${idx + 1}</td>
                <td>${escapeHtml(entry.date)}</td>
                <td>${escapeHtml(entry.coreId.toUpperCase())}</td>
                <td>W${entry.wave}</td>
                <td style="color:var(--nw-accent);font-weight:700">${entry.score.toLocaleString()}</td>
              </tr>`
              )
              .join('')
          : `<tr><td colspan="5" style="color:var(--nw-text-dim);text-align:center;">No runs recorded yet on this leaderboard.</td></tr>`;

      modePanelHtml = `
        <div class="nw-card">
          <div class="nw-card-head">
            <div>
              <div class="nw-card-title">DAILY SEEDED BREACH · ${dateKey}</div>
              <div class="nw-card-sub">Fair Dual-Leaderboard Architecture · Fixed Daily Seed</div>
            </div>
            <div class="nw-seg-group">
              <button class="nw-seg-btn ${this.dailyLeaderboardTab === 'base' ? 'active' : ''}" data-action="daily-tab" data-dtab="base">BASE POOL (FREE)</button>
              <button class="nw-seg-btn ${this.dailyLeaderboardTab === 'open' ? 'active' : ''}" data-action="daily-tab" data-dtab="open">OPEN DLC POOL</button>
            </div>
          </div>
          <div class="nw-desc">
            ${
              this.dailyLeaderboardTab === 'base'
                ? 'Strictly Free Base Game pool only (DLC cores/skills/chips excluded for 100% competitive fairness).'
                : 'Expanded Open Pool allowing DLC 1 Cryogenic Protocol synergies and Cryo cores.'
            }
          </div>
          <table class="nw-table">
            <thead><tr><th>RANK</th><th>DATE</th><th>CORE</th><th>WAVE</th><th>SCORE</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    } else {
      modePanelHtml = `
        <div class="nw-card">
          <div class="nw-card-head">
            <div class="nw-card-title">BOSS RUSH GAUNTLET</div>
            <span class="nw-tag ${dlc1On ? 'nw-badge-ok' : 'nw-badge-dlc'}">${dlc1On ? 'DLC 1 ACTIVE' : 'REQUIRES DLC 1'}</span>
          </div>
          <div class="nw-desc">Back-to-back geometric sector bosses including CRYOGENIC LEVIATHAN with accelerated inter-wave shop economy.</div>
        </div>
      `;
    }

    const canLaunch = this.selectedMode !== 'boss_rush' || dlc1On;

    return `
      <div class="nw-grid-2">
        <section class="nw-panel">
          <div class="nw-panel-title">
            <span>MISSION MODE</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'campaign' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="campaign">CAMPAIGN</button>
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'endless' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="endless">ENDLESS</button>
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'daily_base' || this.selectedMode === 'daily_open' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="${this.dailyLeaderboardTab === 'base' ? 'daily_base' : 'daily_open'}">DAILY</button>
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'boss_rush' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="boss_rush">BOSS RUSH${dlc1On ? '' : ' 🔒'}</button>
            </div>
          </div>
          ${modePanelHtml}
        </section>

        <section class="nw-panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
          <div>
            <div class="nw-panel-title"><span>ACTIVE LOADOUT SUMMARY</span></div>
            <div class="nw-card" style="margin-bottom:10px;">
              <div class="nw-card-head">
                <div>
                  <div class="nw-card-title">${escapeHtml(activeCore?.name ?? activeCoreId)}</div>
                  <div class="nw-card-sub">${escapeHtml(activeCore?.subtitle ?? '')}</div>
                </div>
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="hub-tab" data-tab="cores">CHANGE</button>
              </div>
              <div class="nw-rule-pos">+ ${escapeHtml(activeCore?.positiveRuleDesc ?? '')}</div>
              <div class="nw-rule-neg">- ${escapeHtml(activeCore?.negativeConstraintDesc ?? '')}</div>
            </div>
            <div class="nw-card">
              <div class="nw-card-head">
                <div class="nw-card-title">MOTHERBOARD & FIRMWARE</div>
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="hub-tab" data-tab="workshop">EDIT</button>
              </div>
              <div class="nw-desc">Equipped Chips: <strong>${activeChips.length}</strong> · Compute: <strong>${usedTB} / ${fw.maxComputeTB} TB</strong></div>
              <div class="nw-desc">Firmware Base Stat Cap: <strong>+${((fw.atkPct + fw.hpPct) * 100).toFixed(1)}% / +${(FIRMWARE_MAX_STAT_BOOST * 100).toFixed(0)}% MAX</strong></div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="nw-btn nw-btn-primary" style="min-height:52px;font-size:15px;" data-action="launch-run" ${canLaunch ? '' : 'disabled'}>
              ${canLaunch ? '▶ INITIATE FIREWALL DEPLOYMENT' : '🔒 ENABLE DLC 1 IN STORE TAB FOR BOSS RUSH'}
            </button>
            <button class="nw-btn nw-btn-ghost" data-action="open-build-inspector">
              ⌘ INSPECT / IMPORT BUILD CODE (NW1-...)
            </button>
          </div>
        </section>
      </div>
    `;
  }

  private renderCoresTab(lockedCoreIds: string[]): string {
    const allCores = this.fullRegistry.getAllCores();
    const cards = allCores
      .map((core) => {
        const isDlc = Boolean(core.dlcId);
        const dlcEntitled = !isDlc || this.save.entitlements.cryogenicProtocol;
        const unlocked = this.save.unlockedCoreIds.includes(core.id) || !isDlc;
        const isSelected = this.selectedCoreId === core.id;
        const isPreservedFallback = lockedCoreIds.includes(core.id);
        const primarySkill = this.fullRegistry.getSkill(core.primaryWeaponId);

        let actionBtn = '';
        if (!dlcEntitled) {
          actionBtn = `<button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="hub-tab" data-tab="store">🔒 ${isPreservedFallback ? 'SAVED — ENABLE DLC 1' : 'REQUIRES DLC 1'}</button>`;
        } else if (isSelected) {
          actionBtn = `<button class="nw-btn nw-btn-sm nw-btn-primary" disabled>✓ DEPLOYED CORE</button>`;
        } else {
          actionBtn = `<button class="nw-btn nw-btn-sm" data-action="select-core" data-core="${core.id}">SELECT CORE</button>`;
        }

        return `
          <div class="nw-card ${isSelected ? 'selected' : ''}">
            <div class="nw-card-head">
              <div>
                <div class="nw-card-title">${escapeHtml(core.name)}</div>
                <div class="nw-card-sub">${escapeHtml(core.subtitle)} · Aux Slots: ${core.maxAuxSlots}</div>
              </div>
              <span class="nw-tag ${isDlc ? (dlcEntitled ? 'nw-badge-dlc' : 'nw-badge-locked') : 'nw-badge-ok'}">
                ${isDlc ? 'DLC 1 CRYO' : unlocked ? 'BASE FREE' : 'LOCKED'}
              </span>
            </div>
            <div class="nw-desc"><strong>${t('cores.primary', this.lang)}:</strong> ${escapeHtml(formatSkillBadge(core.primaryWeaponId, primarySkill?.name, this.lang))} · <strong>${t('cores.overdrive', this.lang)}:</strong> ${escapeHtml(core.overdrive.name)}</div>
            ${this.renderSkillTaxonomyHtml(core.primaryWeaponId)}
            <div class="nw-rule-pos">+ ${formatSemanticRichText(core.positiveRuleDesc, this.colorblindPreset)}</div>
            <div class="nw-rule-neg">- ${formatSemanticRichText(core.negativeConstraintDesc, this.colorblindPreset, true)}</div>
            <div class="nw-desc" style="font-size:11px;"><strong>Overdrive:</strong> ${escapeHtml(core.overdrive.description)}</div>
            <div style="margin-top:auto;padding-top:6px;display:flex;justify-content:flex-end;">${actionBtn}</div>
          </div>
        `;
      })
      .join('');

    return `
      <section class="nw-panel">
        <div class="nw-panel-title">
          <span>GUARDIAN CORE HANGAR (${allCores.length} CORES: 8 BASE + 4 DLC 1)</span>
          <span class="nw-card-sub">Rule-Bending Positive (+) × Negative (-) Archetypes</span>
        </div>
        <div class="nw-grid-3">${cards}</div>
      </section>
    `;
  }

  private renderWorkshopTab(activeChips: string[], lockedChipIds: string[]): string {
    const fw = computeFirmwareBonuses(this.save.firmwareLevels);
    const totalStatPct = (fw.atkPct + fw.hpPct) * 100;
    const capPct = FIRMWARE_MAX_STAT_BOOST * 100;

    const subHeader = `
      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
        <button class="nw-btn ${this.workshopSubTab === 'motherboard' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="workshop-sub" data-sub="motherboard">
          插件算力槽 (${computeUsedComputeTB(activeChips, (id) => this.activeRegistry.getChip(id))} / ${fw.maxComputeTB} TB)
        </button>
        <button class="nw-btn ${this.workshopSubTab === 'firmware' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="workshop-sub" data-sub="firmware">
          韌體校準 (+${totalStatPct.toFixed(1)}% / +${capPct.toFixed(0)}% 上限)
        </button>
      </div>
    `;

    if (this.workshopSubTab === 'motherboard') {
      const usedTB = computeUsedComputeTB(activeChips, (id) => this.activeRegistry.getChip(id));

      // 24 x 1-TB LED pins (pins 21..24 locked until Firmware upgrades)
      const pinsHtml = Array.from({ length: CHIP_MOTHERBOARD_MAX_TB }, (_, idx) => {
        const pinNum = idx + 1;
        const locked = pinNum > fw.maxComputeTB;
        const filled = !locked && pinNum <= usedTB;
        const bg = locked
          ? 'repeating-linear-gradient(45deg,#1e293b,#1e293b 3px,#0b0f19 3px,#0b0f19 6px)'
          : filled
            ? 'var(--nw-accent)'
            : '#141c2c';
        return `<span title="${pinNum} TB${locked ? ' (韌體鎖定)' : ''}" style="flex:1;height:14px;background:${bg};border:1px solid #2a3548;${idx % 2 === 1 ? 'margin-right:4px;' : ''}"></span>`;
      }).join('');

      // Active equipped summary pills (supports duplicate stacks)
      const uniqueActiveIds = Array.from(new Set(activeChips));
      const activeSummaryHtml =
        uniqueActiveIds.length > 0
          ? uniqueActiveIds
              .map((id) => {
                const c = this.activeRegistry.getChip(id);
                const cnt = countEquippedChip(activeChips, id);
                if (!c) return '';
                return `<span class="nw-tag" style="border-color:var(--nw-accent);color:var(--nw-text)">${escapeHtml(c.name)} ×${cnt} (${c.computeCostTB * cnt} TB)</span>`;
              })
              .join('')
          : `<span class="nw-card-sub">尚未裝載插件（不限種類，同名可重複疊裝）</span>`;

      const allChips = this.fullRegistry.getAllChips();

      const chipCards = allChips
        .map((chip: AdaptiveChipDef) => {
          const isDlc = Boolean(chip.dlcId);
          const dlcEntitled = !isDlc || this.save.entitlements.cryogenicProtocol;
          const owned = this.save.unlockedChipIds.includes(chip.id);
          const equippedCount = countEquippedChip(activeChips, chip.id);
          const isFallbackLocked = lockedChipIds.includes(chip.id);

          let actions = '';
          if (!dlcEntitled) {
            actions = `<span class="nw-tag nw-badge-locked">${isFallbackLocked ? '存檔保留 (需 DLC 1)' : '需 DLC 1'}</span>`;
          } else if (!owned) {
            const canAfford = this.save.siliconFlux >= chip.craftCostFlux;
            actions = `<button class="nw-btn nw-btn-sm nw-btn-accent2" data-action="craft-chip" data-chip="${chip.id}" ${canAfford ? '' : 'disabled'}>鍛造 (${chip.craftCostFlux} 矽通量)</button>`;
          } else {
            const check = canEquipChip(
              activeChips,
              chip.id,
              (id) => this.activeRegistry.getChip(id),
              fw.maxComputeTB
            );
            const salvageVal = salvageChip(chip.id, (id) => this.activeRegistry.getChip(id));
            actions = `
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="unequip-chip" data-chip="${chip.id}" ${equippedCount > 0 ? '' : 'disabled'}>-</button>
                <span class="nw-tag" style="min-width:44px;text-align:center;color:var(--nw-gold);border-color:var(--nw-gold)">×${equippedCount}</span>
                <button class="nw-btn nw-btn-sm nw-btn-primary" data-action="equip-chip" data-chip="${chip.id}" ${check.ok ? '' : 'disabled'} title="${escapeHtml(check.reason ?? '')}">+</button>
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="salvage-chip" data-chip="${chip.id}">分解 +${salvageVal}</button>
              </div>
            `;
          }

          return `
            <div class="nw-card rarity-${chip.rarity} ${equippedCount > 0 ? 'selected' : ''}">
              <div class="nw-card-head">
                <div>
                  <div class="nw-card-title">${escapeHtml(chip.name)}</div>
                  <div class="nw-card-sub">${chip.computeCostTB} TB${isDlc ? ' · DLC 1' : ''}</div>
                </div>
                <span class="nw-tag">${chip.computeCostTB} TB</span>
              </div>
              <div class="nw-desc">${formatSemanticRichText(chip.description, this.colorblindPreset)}</div>
              <div style="margin-top:auto;padding-top:6px;">${actions}</div>
            </div>
          `;
        })
        .join('');

      const clearAllPending = Date.now() < this.clearAllConfirmUntilMs;
      const clearAllLabel = clearAllPending
        ? this.lang === 'zh-TW'
          ? '確認清除？'
          : 'CONFIRM CLEAR?'
        : this.lang === 'zh-TW'
          ? '一鍵清除'
          : 'CLEAR ALL';

      return `
        <section class="nw-panel">
          ${subHeader}
          <div class="nw-panel-title">
            <span>${this.lang === 'zh-TW' ? '自由算力裝載（不分種類 · 同名可重複疊裝）' : 'FREE COMPUTE MOTHERBOARD (DUPLICATES OK)'}</span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span>${usedTB} / ${fw.maxComputeTB} TB (${CHIP_MOTHERBOARD_MAX_TB} TB MAX)</span>
              <button class="nw-btn nw-btn-sm ${clearAllPending ? 'nw-btn-danger' : 'nw-btn-ghost'}" data-action="clear-all-chips" ${activeChips.length > 0 ? '' : 'disabled'}>${clearAllLabel}</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;margin-bottom:10px;">${pinsHtml}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
            ${activeSummaryHtml}
          </div>
          <div class="nw-grid-3">${chipCards}</div>
        </section>
      `;
    }

    // Firmware Tree Sub-Tab
    const branches: readonly FirmwareBranch[] = ['offense', 'defense', 'economy', 'utility'];
    const branchTabs = branches
      .map(
        (b) =>
          `<button class="nw-btn nw-btn-sm ${this.selectedFirmwareBranch === b ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="fw-branch" data-branch="${b}">${b.toUpperCase()}</button>`
      )
      .join('');

    const nodes = FIRMWARE_TREE.filter((n) => n.branch === this.selectedFirmwareBranch);
    const nodeCards = nodes
      .map((node) => {
        const lvl = this.save.firmwareLevels[node.id] ?? 0;
        const maxed = lvl >= node.maxLevel;
        const canAfford = this.save.neuralEnergy >= node.costPerLevel;
        return `
          <div class="nw-card ${maxed ? 'selected' : ''}">
            <div class="nw-card-head">
              <div class="nw-card-title">${escapeHtml(node.name)}</div>
              <span class="nw-tag ${maxed ? 'nw-badge-ok' : ''}">${lvl}/${node.maxLevel}</span>
            </div>
            <div class="nw-desc">${escapeHtml(node.description)}</div>
            <div style="margin-top:auto;padding-top:6px;">
              ${
                maxed
                  ? `<button class="nw-btn nw-btn-sm nw-btn-ghost" disabled>✓ CALIBRATED</button>`
                  : `<button class="nw-btn nw-btn-sm nw-btn-primary" data-action="buy-firmware" data-node="${node.id}" ${canAfford ? '' : 'disabled'}>UPGRADE (${node.costPerLevel} NE)</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <section class="nw-panel">
        ${subHeader}
        <div class="nw-panel-title">
          <span>FIRMWARE CALIBRATION TREE (40 NODES · HARD-CAPPED BASE STAT BOOST)</span>
          <span>+${totalStatPct.toFixed(1)}% / +${capPct.toFixed(0)}% MAX CAP</span>
        </div>
        <div class="nw-progress-track" style="margin-bottom:12px;">
          <div class="nw-progress-fill" style="width:${Math.min(100, (totalStatPct / capPct) * 100)}%"></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">${branchTabs}</div>
        <div class="nw-grid-3">${nodeCards}</div>
      </section>
    `;
  }

  private renderStoreAndThemesTab(lockedCoreIds: string[], lockedChipIds: string[]): string {
    const dlc1 = this.save.entitlements.cryogenicProtocol;
    const supporter = this.save.entitlements.neonSupporterPack;
    const currentTheme = supporter ? this.save.selectedTheme : 'cyber_neon';
    const audioState = this.audio.getState();
    const isDev = import.meta.env.DEV;
    const priceDlc1 = formatLocalizedPrice(6.99);
    const priceSupporter = formatLocalizedPrice(4.99);

    return `
      <section class="nw-panel">
        <div class="nw-panel-title">
          <span>PLATFORM DLC ENTITLEMENTS & VISUAL THEMES</span>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="nw-tag nw-badge-ok">0% PAY-TO-WIN · HORIZONTAL CONTENT ONLY</span>
            <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="restore-purchases">↻ RESTORE PURCHASES</button>
          </div>
        </div>
        <div class="nw-desc" style="margin-bottom:12px;">
          <strong>Sandbox Store Preview (Browser Mode)</strong> — Packaged iOS/Android/Steam builds bind directly to StoreKit 2, Google Play Billing, and Steamworks DLC APIs.
        </div>
        <div class="nw-grid-2">
          <div class="nw-card ${dlc1 ? 'selected' : ''}">
            <div class="nw-card-head">
              <div>
                <div class="nw-card-title">DLC 1: CRYOGENIC PROTOCOL (${escapeHtml(priceDlc1)})</div>
                <div class="nw-card-sub">Horizontal Expansion · Cryo Element · 4 Cores · 4 Skills · 8 Combos · Sector 6 · Boss Rush</div>
              </div>
              <span class="nw-tag ${dlc1 ? 'nw-badge-ok' : 'nw-badge-dlc'}">${dlc1 ? 'ENTITLED' : 'NOT ENTITLED'}</span>
            </div>
            <div class="nw-desc">
              Toggle below to verify <strong>Graceful Entitlement Fallback</strong>: disabling DLC 1 preserves all saved Cryo cores/chips in your save file with zero data loss while safely filtering them out of active runs.
            </div>
            ${
              !dlc1 && (lockedCoreIds.length > 0 || lockedChipIds.length > 0)
                ? `<div class="nw-rule-pos">✓ Graceful Fallback Active: ${lockedCoreIds.length} DLC Core(s) and ${lockedChipIds.length} DLC Chip(s) safely preserved in save!</div>`
                : ''
            }
            <button class="nw-btn ${dlc1 ? 'nw-btn-danger' : 'nw-btn-primary'}" data-action="toggle-dlc1">
              ${dlc1 ? 'SANDBOX: SIMULATE DLC 1 OFF (TEST FALLBACK)' : `SANDBOX: ENABLE DLC 1 (${escapeHtml(priceDlc1)})`}
            </button>
          </div>

          <div class="nw-card ${supporter ? 'selected' : ''}">
            <div class="nw-card-head">
              <div>
                <div class="nw-card-title">NEON SUPPORTER & OST PACK (${escapeHtml(priceSupporter)})</div>
                <div class="nw-card-sub">3 Pure-Visual Neon Filters · 0% Stat Bonus</div>
              </div>
              <span class="nw-tag ${supporter ? 'nw-badge-ok' : ''}">${supporter ? 'ENTITLED' : 'FREE DEFAULT ONLY'}</span>
            </div>
            <div class="nw-desc">
              Unlocks <strong>Retro CRT Green</strong> and <strong>Outrun Sunset</strong> pure-visual themes. Zero gameplay or stat modifiers.
            </div>
            <button class="nw-btn ${supporter ? 'nw-btn-ghost' : 'nw-btn-accent2'}" data-action="toggle-supporter">
              ${supporter ? 'SANDBOX: DISABLE SUPPORTER PACK' : `SANDBOX: ENABLE SUPPORTER PACK (${escapeHtml(priceSupporter)})`}
            </button>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              ${(['cyber_neon', 'retro_crt', 'outrun_sunset'] as const)
                .map((th) => {
                  const locked = th !== 'cyber_neon' && !supporter;
                  const label =
                    th === 'cyber_neon'
                      ? 'CYBER NEON'
                      : th === 'retro_crt'
                        ? 'RETRO CRT GREEN'
                        : 'OUTRUN SUNSET';
                  return `<button class="nw-btn nw-btn-sm ${currentTheme === th ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-theme" data-theme-id="${th}" ${locked ? 'disabled' : ''}>${locked ? '🔒 ' : ''}${label}</button>`;
                })
                .join('')}
            </div>
          </div>
        </div>

        <div class="nw-card" style="margin-top:14px;">
          <div class="nw-card-head">
            <div class="nw-card-title">${this.lang === 'zh-TW' ? '音訊 5-Bus 混音、視覺無障礙與光敏保護 (Spec v1.3)' : 'AUDIO 5-BUS MIXER, VFX & ACCESSIBILITY (SPEC v1.3)'}</div>
            <button class="nw-btn nw-btn-sm ${this.photosensitivitySafeMode ? 'nw-btn-primary' : 'nw-btn-danger'}" data-action="toggle-photosafe">
              ${t('settings.photosafe', this.lang)}: ${this.photosensitivitySafeMode ? 'ON' : 'OFF'}
            </button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="nw-card-sub">${t('settings.cvd', this.lang)}:</span>
            ${(['normal', 'protanopia', 'deuteranopia', 'tritanopia'] as const)
              .map(
                (p) =>
                  `<button class="nw-btn nw-btn-sm ${this.colorblindPreset === p ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="set-cvd" data-cvd="${p}">${p.toUpperCase()}</button>`
              )
              .join('')}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="nw-card-sub">${t('settings.font_scale', this.lang)}:</span>
            ${([100, 115, 130, 150] as const)
              .map(
                (pct) =>
                  `<button class="nw-btn nw-btn-sm ${this.fontScalePct === pct ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="set-font-scale" data-scale="${pct}">${pct}%</button>`
              )
              .join('')}
          </div>
          <div class="nw-slider-row">
            <span style="min-width:120px;">ALLY VFX OPACITY</span>
            <input type="range" min="25" max="100" value="${Math.round(this.allyVfxOpacity * 100)}" class="nw-slider" data-slider="ally-vfx" />
            <span style="min-width:38px;text-align:right;" data-slider-val="ally-vfx">${Math.round(this.allyVfxOpacity * 100)}%</span>
          </div>
          <div class="nw-slider-row">
            <span style="min-width:120px;">${t('settings.audio_master', this.lang)}</span>
            <input type="range" min="0" max="100" value="${Math.round(audioState.masterVolume * 100)}" class="nw-slider" data-slider="master" />
            <span style="min-width:38px;text-align:right;" data-slider-val="master">${Math.round(audioState.masterVolume * 100)}%</span>
          </div>
          <div class="nw-slider-row">
            <span style="min-width:120px;">${t('settings.audio_bgm', this.lang)}</span>
            <input type="range" min="0" max="100" value="${Math.round(audioState.musicVolume * 100)}" class="nw-slider" data-slider="music" />
            <span style="min-width:38px;text-align:right;" data-slider-val="music">${Math.round(audioState.musicVolume * 100)}%</span>
          </div>
          <div class="nw-slider-row">
            <span style="min-width:120px;">COMBAT SFX</span>
            <input type="range" min="0" max="100" value="${Math.round(audioState.combatSfxVolume * 100)}" class="nw-slider" data-slider="combat-sfx" />
            <span style="min-width:38px;text-align:right;" data-slider-val="combat-sfx">${Math.round(audioState.combatSfxVolume * 100)}%</span>
          </div>
          <div class="nw-slider-row">
            <span style="min-width:120px;">ALERTS SFX</span>
            <input type="range" min="0" max="100" value="${Math.round(audioState.alertsVolume * 100)}" class="nw-slider" data-slider="alerts-sfx" />
            <span style="min-width:38px;text-align:right;" data-slider-val="alerts-sfx">${Math.round(audioState.alertsVolume * 100)}%</span>
          </div>
          <div class="nw-slider-row">
            <span style="min-width:120px;">UI SFX</span>
            <input type="range" min="0" max="100" value="${Math.round(audioState.uiSfxVolume * 100)}" class="nw-slider" data-slider="ui-sfx" />
            <span style="min-width:38px;text-align:right;" data-slider-val="ui-sfx">${Math.round(audioState.uiSfxVolume * 100)}%</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
            <button class="nw-btn nw-btn-sm ${audioState.monoAudio ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-mono">MONO AUDIO: ${audioState.monoAudio ? 'ON' : 'OFF'}</button>
            <button class="nw-btn nw-btn-sm ${audioState.nightMode ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-night">NIGHT MODE: ${audioState.nightMode ? 'ON' : 'OFF'}</button>
            <button class="nw-btn nw-btn-sm ${this.scanlinesEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-scanlines">SCANLINES: ${this.scanlinesEnabled ? 'ON' : 'OFF'}</button>
            <button class="nw-btn nw-btn-sm ${this.screenShakeEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-shake">SCREEN SHAKE: ${this.screenShakeEnabled ? 'ON' : 'OFF'}</button>
            <button class="nw-btn nw-btn-sm ${this.hitStopFlashEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-hitstop">HIT-STOP FLASH: ${this.hitStopFlashEnabled ? 'ON' : 'OFF'}</button>
            <button class="nw-btn nw-btn-sm ${this.reducedMotion ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-reduced-motion">REDUCED MOTION: ${this.reducedMotion ? 'ON' : 'OFF'}</button>
            ${
              isDev
                ? `<button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="qa-grant">DEV QA: +500 NE & +500 FLUX</button>`
                : ''
            }
          </div>
        </div>
      </section>
    `;
  }

  private renderBuildInspectorModal(): string {
    const res = this.inspectedBuildResult;
    let previewHtml = '';
    if (this.inspectedBuildError) {
      previewHtml = `<div class="nw-rule-neg">${escapeHtml(this.inspectedBuildError)}</div>`;
    } else if (res) {
      const core = this.fullRegistry.getCore(res.coreId);
      const stage = this.fullRegistry.getStage(res.stageId);
      const skillsHtml = res.skills
        .map((sk) => {
          const def = this.fullRegistry.getSkill(sk.id);
          return `<span class="nw-tag">${escapeHtml(def?.name ?? sk.id)} Lv.${sk.level}</span>`;
        })
        .join('');
      const combosHtml =
        res.combos.length > 0
          ? res.combos
              .map((cid) => `<span class="nw-tag" style="color:var(--nw-gold);border-color:var(--nw-gold)">✦ ${escapeHtml(this.fullRegistry.getCombo(cid)?.name ?? cid)}</span>`)
              .join('')
          : `<span class="nw-card-sub">None</span>`;
      const chipsHtml =
        res.chipIds.length > 0
          ? res.chipIds
              .map((hid) => `<span class="nw-tag">${escapeHtml(this.fullRegistry.getChip(hid)?.name ?? hid)}</span>`)
              .join('')
          : `<span class="nw-card-sub">None</span>`;

      previewHtml = `
        <div class="nw-card">
          <div class="nw-card-head">
            <div>
              <div class="nw-card-title">${escapeHtml(core?.name ?? res.coreId)}</div>
              <div class="nw-card-sub">Stage ${stage ? `${stage.sector}-${stage.stageInSector} ${stage.name}` : res.stageId} · DLCs: ${res.dlcIds.length > 0 ? escapeHtml(res.dlcIds.join(', ')) : 'Base Only'}</div>
            </div>
            <span class="nw-tag nw-badge-ok">VALID NW1 BUILD</span>
          </div>
          <div class="nw-card-sub">SKILLS</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${skillsHtml}</div>
          <div class="nw-card-sub">COMBOS</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${combosHtml}</div>
          <div class="nw-card-sub">ADAPTIVE CHIPS</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${chipsHtml}</div>
        </div>
      `;
    }

    return `
      <div class="nw-overlay" data-action="close-inspector-backdrop">
        <div class="nw-modal" style="max-width:560px;">
          <div class="nw-panel-title" style="margin-bottom:0;">
            <span>BUILD CODE INSPECTOR (NW1-...)</span>
            <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="close-build-inspector">✕</button>
          </div>
          <div class="nw-desc">Paste any shareable NULLWALL Build Code to inspect its Core, Skills, Cross-Skill Combos, and 24 TB Chip Motherboard loadout.</div>
          <div style="display:flex;gap:8px;">
            <input type="text" class="nw-input" id="nw-build-code-input" placeholder="Paste NW1-... build code here" value="${escapeHtml(this.inspectedBuildInput)}" />
            <button class="nw-btn nw-btn-primary" data-action="decode-build-code">DECODE</button>
          </div>
          ${previewHtml}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // Battle Launch & Loop
  // --------------------------------------------------------------------------

  private launchRun(): void {
    this.audio.unlock();
    this.activeRegistry = this.buildActiveRegistry();

    const sanitized = sanitizeLoadoutForEntitlements(
      this.save,
      this.fullRegistry,
      this.selectedCoreId
    );
    const isDailyBase = this.selectedMode === 'daily_base';
    const isDailyOpen = this.selectedMode === 'daily_open';

    const enabledDlcIds =
      isDailyBase || !this.save.entitlements.cryogenicProtocol ? [] : [DLC_CRYOGENIC_ID];
    const runRegistry = new ContentRegistry(enabledDlcIds);

    const dateKey = getDailyDateKey();
    const seed =
      isDailyBase || isDailyOpen
        ? getDailySeed(dateKey, isDailyBase ? 'daily_base' : 'daily_open')
        : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;

    let activeCoreId =
      isDailyBase && this.fullRegistry.getCore(sanitized.activeCoreId)?.dlcId
        ? 'aegis_01'
        : sanitized.activeCoreId;

    let firmwareLevels: Record<string, number> = { ...this.save.firmwareLevels };
    let dailyToastMsg: string | null = null;

    if (isDailyBase || isDailyOpen) {
      // GDD §9.1: Unified maxed-firmware baseline + deterministic daily core
      firmwareLevels = {};
      for (const node of FIRMWARE_TREE) {
        firmwareLevels[node.id] = node.maxLevel;
      }
      const corePool = isDailyBase
        ? runRegistry.getAllCores().filter((c) => !c.dlcId)
        : runRegistry.getAllCores();
      const pickedCore = corePool.length > 0 ? corePool[seed % corePool.length] : undefined;
      if (pickedCore) {
        activeCoreId = pickedCore.id;
      }
      const coreLabel = pickedCore?.name ?? activeCoreId;
      dailyToastMsg = `DAILY BREACH (${isDailyBase ? 'BASE POOL' : 'OPEN DLC'}): ${coreLabel} · MAXED FIRMWARE BASELINE`;
    }

    const equippedChipIds = isDailyBase
      ? sanitized.activeEquippedChipIds.filter((id) => !this.fullRegistry.getChip(id)?.dlcId)
      : sanitized.activeEquippedChipIds;

    const stageId =
      this.selectedMode === 'campaign'
        ? this.selectedStageId
        : this.selectedMode === 'boss_rush' && enabledDlcIds.length > 0
          ? 36
          : 1;

    const config: RunConfig = {
      coreId: activeCoreId,
      stageId,
      mode: this.selectedMode,
      threatLevel: this.selectedThreatLevel,
      seed,
      equippedChipIds,
      firmwareLevels,
      enabledDlcIds,
    };

    this.activeRunConfig = config;
    this.engine = new CombatEngine(config, runRegistry);
    this.paused = false;
    this.audio.setPaused(false);
    this.gameSpeed = 1;
    this.lastRenderedPhase = null;
    this.runRewardsClaimed = false;
    this.mobileDrawerOpen = false;
    this.screen = 'battle';

    this.audio.startMusic();
    this.renderApp();
    if (dailyToastMsg) {
      this.showToast(dailyToastMsg);
    }
    this.startLoop();
  }

  private renderBattleShell(): void {
    const layout = this.getEffectiveLayout();
    const isMobile = layout === 'mobile_portrait';

    const battleHtml = isMobile
      ? `
        <div class="nw-battle-host">
          <div class="nw-battle-mobile-frame">
            <div class="nw-mobile-top">
              <div>
                <strong id="nw-wave">W1/20</strong> · <span id="nw-timer">00s</span>
              </div>
              <div style="color:var(--nw-gold);font-weight:700" id="nw-shards">◆ 0</div>
              <div style="display:flex;gap:4px;">
                <button class="nw-mobile-icon-btn" id="nw-drawer-btn" title="DPS & Synergies">DPS</button>
                <button class="nw-mobile-icon-btn" id="nw-speed-btn">1x</button>
                <button class="nw-mobile-icon-btn" id="nw-pause-btn">⏸</button>
              </div>
            </div>

            <div class="nw-mobile-drawer nw-hidden" id="nw-mobile-drawer">
              <div class="nw-widget-title"><span>LIVE DPS METER</span></div>
              <div id="nw-dps-list"></div>
              <div class="nw-widget-title"><span>TAG SYNERGIES & COMBOS</span></div>
              <div id="nw-synergy-list" class="nw-synergy-list"></div>
              <div id="nw-combo-list" class="nw-synergy-list"></div>
            </div>

            <div class="nw-canvas-stage">
              <canvas id="nw-canvas" class="nw-canvas"></canvas>
              ${
                !this.onboardingDismissed
                  ? `<div class="nw-onboard-banner" id="nw-onboard-banner">
                      <span><strong>TACTICAL GUIDE:</strong> 1. Tap enemy to Priority Ping · 2. Trigger Overdrive [Space] · 3. Buy, Lock &amp; Pivot in Shop</span>
                      <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-dismiss-onboard">GOT IT</button>
                    </div>`
                  : ''
              }
              <div id="nw-overlay-host"></div>
            </div>

            <div class="nw-mobile-thumb-deck">
              <div style="display:flex;justify-content:space-between;font-family:var(--nw-font-mono);font-size:11px;">
                <span>FIREWALL HP</span>
                <span id="nw-hp-text">1000 / 1000</span>
              </div>
              <div class="nw-progress-track" style="height:8px;">
                <div class="nw-progress-fill" id="nw-hp-fill" style="width:100%"></div>
              </div>
              <div class="nw-thumb-row">
                <button class="nw-thumb-btn" id="nw-od-btn">
                  <span id="nw-od-label">OVERDRIVE 0%</span>
                  <div class="nw-progress-track" style="height:4px;margin-top:2px;">
                    <div class="nw-progress-fill" id="nw-od-fill" style="width:0%"></div>
                  </div>
                </button>
                <button class="nw-thumb-btn" id="nw-hp-0">H1</button>
                <button class="nw-thumb-btn" id="nw-hp-1">H2</button>
                <button class="nw-thumb-btn" id="nw-hp-2">H3</button>
              </div>
            </div>
          </div>
        </div>
      `
      : `
        <div class="nw-battle-host">
          <div class="nw-battle-pc">
            <aside class="nw-side-col left">
              <div class="nw-widget">
                <div class="nw-widget-title"><span>LIVE DPS METER</span><span>SKILL SHARE</span></div>
                <div id="nw-dps-list"></div>
              </div>
              <div class="nw-widget">
                <div class="nw-widget-title"><span>${t('shop.synergy', this.lang)} (2 / 3 / 4)</span></div>
                <div id="nw-synergy-list" class="nw-synergy-list"></div>
              </div>
              <div class="nw-widget">
                <div class="nw-widget-title"><span>ACTIVE COMBOS</span></div>
                <div id="nw-combo-list" class="nw-synergy-list"></div>
              </div>
            </aside>

            <section class="nw-center-col">
              <div class="nw-arena-hud-top">
                <strong id="nw-wave">WAVE 1 / 20</strong>
                <span id="nw-timer">TIME: 25s</span>
                <span style="color:var(--nw-gold);font-weight:800" id="nw-shards">SHARDS: 0</span>
                <div style="display:flex;align-items:center;gap:8px;min-width:170px;">
                  <span id="nw-hp-text">HP 1000/1000</span>
                  <div class="nw-progress-track" style="width:90px;height:8px;">
                    <div class="nw-progress-fill" id="nw-hp-fill" style="width:100%"></div>
                  </div>
                </div>
              </div>
              <div class="nw-canvas-stage">
                <canvas id="nw-canvas" class="nw-canvas"></canvas>
                ${
                  !this.onboardingDismissed
                    ? `<div class="nw-onboard-banner" id="nw-onboard-banner">
                        <span><strong>TACTICAL GUIDE:</strong> 1. Tap enemy to Priority Ping · 2. Trigger Overdrive [Space] · 3. Buy, Lock &amp; Pivot in Shop</span>
                        <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-dismiss-onboard">GOT IT</button>
                      </div>`
                    : ''
                }
                <div id="nw-overlay-host"></div>
              </div>
            </section>

            <aside class="nw-side-col right">
              <div class="nw-widget">
                <div class="nw-widget-title"><span>CORE OVERDRIVE</span><span>[SPACE]</span></div>
                <button class="nw-od-btn" id="nw-od-btn">
                  <strong id="nw-od-label">CHARGE 0%</strong>
                  <div class="nw-progress-track" style="height:6px;">
                    <div class="nw-progress-fill" id="nw-od-fill" style="width:0%"></div>
                  </div>
                </button>
              </div>

              <div class="nw-widget">
                <div class="nw-widget-title"><span>TACTICAL HARDPOINTS</span><span>[1 / 2 / 3]</span></div>
                <div class="nw-hp-row">
                  <button class="nw-hp-slot-btn" id="nw-hp-0">H1</button>
                  <button class="nw-hp-slot-btn" id="nw-hp-1">H2</button>
                  <button class="nw-hp-slot-btn" id="nw-hp-2">H3</button>
                </div>
              </div>

              <div class="nw-widget">
                <div class="nw-widget-title"><span>COMBAT CONTROLS</span><span>[F] [P]</span></div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <button class="nw-btn nw-btn-sm" id="nw-speed-btn">SPEED 1x</button>
                  <button class="nw-btn nw-btn-sm" id="nw-pause-btn">⏸ PAUSE</button>
                  <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-shake-btn">SHAKE: ${this.screenShakeEnabled ? 'ON' : 'OFF'}</button>
                  <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="toggle-mute">AUDIO</button>
                </div>
              </div>

              <div class="nw-widget">
                <div class="nw-widget-title"><span>EQUIPPED SKILLS & CHIPS</span></div>
                <div id="nw-skills-list" class="nw-desc"></div>
              </div>
            </aside>
          </div>
        </div>
      `;

    // Reclaim ~90px of vertical arena space in mobile_portrait battle by collapsing .nw-topbar into Pause modal
    this.root.innerHTML = `
      <div class="nw-root${isMobile ? ' nw-mobile-preview' : ''}">
        ${isMobile ? '' : this.renderTopBar()}
        ${battleHtml}
      </div>
    `;

    this.bindCommonActions();

    const canvas = this.root.querySelector<HTMLCanvasElement>('#nw-canvas');
    const waveEl = this.root.querySelector<HTMLElement>('#nw-wave');
    const timerEl = this.root.querySelector<HTMLElement>('#nw-timer');
    const shardsEl = this.root.querySelector<HTMLElement>('#nw-shards');
    const hpTextEl = this.root.querySelector<HTMLElement>('#nw-hp-text');
    const hpFillEl = this.root.querySelector<HTMLElement>('#nw-hp-fill');
    const dpsContainer = this.root.querySelector<HTMLElement>('#nw-dps-list');
    const synergyContainer = this.root.querySelector<HTMLElement>('#nw-synergy-list');
    const comboContainer = this.root.querySelector<HTMLElement>('#nw-combo-list');
    const odBtn = this.root.querySelector<HTMLButtonElement>('#nw-od-btn');
    const odLabelEl = this.root.querySelector<HTMLElement>('#nw-od-label');
    const odFillEl = this.root.querySelector<HTMLElement>('#nw-od-fill');
    const hp0 = this.root.querySelector<HTMLButtonElement>('#nw-hp-0');
    const hp1 = this.root.querySelector<HTMLButtonElement>('#nw-hp-1');
    const hp2 = this.root.querySelector<HTMLButtonElement>('#nw-hp-2');
    const speedBtn = this.root.querySelector<HTMLButtonElement>('#nw-speed-btn');
    const pauseBtn = this.root.querySelector<HTMLButtonElement>('#nw-pause-btn');
    const overlayHost = this.root.querySelector<HTMLElement>('#nw-overlay-host');

    if (
      !canvas ||
      !waveEl ||
      !timerEl ||
      !shardsEl ||
      !hpTextEl ||
      !hpFillEl ||
      !dpsContainer ||
      !synergyContainer ||
      !comboContainer ||
      !odBtn ||
      !odLabelEl ||
      !odFillEl ||
      !hp0 ||
      !hp1 ||
      !hp2 ||
      !speedBtn ||
      !pauseBtn ||
      !overlayHost
    ) {
      return;
    }

    this.battleRefs = {
      canvas,
      waveEl,
      timerEl,
      shardsEl,
      hpTextEl,
      hpFillEl,
      dpsContainer,
      synergyContainer,
      comboContainer,
      odBtn,
      odLabelEl,
      odFillEl,
      hpBtns: [hp0, hp1, hp2],
      skillsContainer: this.root.querySelector<HTMLElement>('#nw-skills-list'),
      speedBtn,
      pauseBtn,
      shakeBtn: this.root.querySelector<HTMLButtonElement>('#nw-shake-btn'),
      drawerEl: this.root.querySelector<HTMLElement>('#nw-mobile-drawer'),
      overlayHost,
    };

    const theme: VisualThemeId = this.save.entitlements.neonSupporterPack
      ? this.save.selectedTheme
      : 'cyber_neon';

    this.renderer?.destroy();
    this.renderer = new NeonRenderer(canvas, {
      theme,
      colorblindPreset: this.colorblindPreset,
      allyVfxOpacity: this.allyVfxOpacity,
      scanlinesEnabled: this.scanlinesEnabled,
      screenShakeEnabled: this.screenShakeEnabled,
      hitStopFlashEnabled: this.hitStopFlashEnabled,
      reducedMotion: this.reducedMotion,
    });

    // Dismiss Wave 1 onboarding banner
    this.root.querySelector<HTMLButtonElement>('#nw-dismiss-onboard')?.addEventListener('click', () => {
      this.onboardingDismissed = true;
      try {
        window.localStorage.setItem(ONBOARD_DISMISSED_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      this.root.querySelector('#nw-onboard-banner')?.remove();
    });

    // Canvas Priority Ping (tap/click enemy; double-tap empty clears ping)
    canvas.addEventListener('pointerdown', (ev) => {
      if (!this.engine || !this.renderer) return;
      this.audio.unlock();
      const pt = this.renderer.screenToArena(ev.clientX, ev.clientY);
      if (!pt.inBounds) return;
      const picked = this.engine.pickPriorityTargetAt(pt.x, pt.y, 68);
      const now = performance.now();
      if (picked !== null) {
        this.engine.setPriorityTarget(picked);
      } else if (now - this.lastCanvasTapMs < 320) {
        this.engine.setPriorityTarget(null);
      }
      this.lastCanvasTapMs = now;
    });

    odBtn.addEventListener('click', () => {
      if (this.engine?.triggerOverdrive()) {
        this.showToast('CORE OVERDRIVE ACTIVATED!');
      }
    });

    this.battleRefs.hpBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        this.engine?.triggerHardpoint(idx);
      });
    });

    speedBtn.addEventListener('click', () => this.toggleSpeed());
    pauseBtn.addEventListener('click', () => this.togglePause());

    this.battleRefs.shakeBtn?.addEventListener('click', () => {
      this.screenShakeEnabled = !this.screenShakeEnabled;
      this.renderer?.setScreenShakeEnabled(this.screenShakeEnabled);
      if (this.battleRefs?.shakeBtn) {
        this.battleRefs.shakeBtn.textContent = `SHAKE: ${this.screenShakeEnabled ? 'ON' : 'OFF'}`;
      }
    });

    this.root.querySelector<HTMLButtonElement>('#nw-drawer-btn')?.addEventListener('click', () => {
      this.mobileDrawerOpen = !this.mobileDrawerOpen;
      this.battleRefs?.drawerEl?.classList.toggle('nw-hidden', !this.mobileDrawerOpen);
    });

    // Force immediate HUD & phase sync
    this.lastRenderedPhase = null;
    if (this.engine) {
      const snap = this.engine.getSnapshot();
      this.syncBattleHud(snap);
      this.renderer.render(snap);
    }
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastFrameMs = performance.now();
    const tick = (now: number): void => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      if (this.engine && this.renderer) {
        const snapBefore = this.engine.getSnapshot();
        if (!this.paused && snapBefore.phase === 'combat') {
          const steps = this.gameSpeed;
          const fixedDt = Math.min(1 / 60, rawDt > 0 ? rawDt : 1 / 60);
          for (let i = 0; i < steps; i++) {
            if (this.engine.getSnapshot().phase !== 'combat') break;
            this.engine.step(fixedDt);
          }
        }

        const snap = this.engine.getSnapshot();
        const audioEvents = this.engine.drainAudioQueue();
        this.renderer.render(snap);
        this.audio.updateFromSnapshot(snap, audioEvents, this.paused);

        if (now - this.lastHudSyncMs >= 100 || snap.phase !== this.lastRenderedPhase) {
          this.lastHudSyncMs = now;
          this.syncBattleHud(snap);
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private syncBattleHud(snap: GameSnapshot): void {
    const refs = this.battleRefs;
    if (!refs || !this.engine) return;

    const carryTxt = snap.carryOverEnemies > 0 ? ` (+殘${snap.carryOverEnemies})` : '';
    refs.waveEl.textContent = `波次 ${snap.wave}/${snap.totalWaves} · 餘 ${snap.waveRemainingEnemies}${carryTxt}`;
    const timeLeft = Math.max(0, Math.ceil(snap.waveTimerSec));
    refs.timerEl.textContent = `${timeLeft}s`;
    if (snap.wave > 1) {
      this.root.querySelector('#nw-onboard-banner')?.remove();
    }
    refs.shardsEl.textContent = `◆ ${Math.floor(snap.shards)}`;

    const hpRatio = snap.firewallMaxHp > 0 ? Math.max(0, Math.min(1, snap.firewallHp / snap.firewallMaxHp)) : 0;
    refs.hpTextEl.textContent = `${Math.ceil(snap.firewallHp)}/${Math.ceil(snap.firewallMaxHp)}`;
    refs.hpFillEl.style.width = `${(hpRatio * 100).toFixed(1)}%`;

    // Overdrive button
    const odReady = snap.overdriveCharge >= 100 && snap.overdriveActiveSec <= 0;
    refs.odBtn.classList.toggle('ready', odReady);
    refs.odBtn.classList.toggle('ready-od', odReady);
    if (snap.overdriveActiveSec > 0) {
      refs.odLabelEl.textContent = `ACTIVE ${snap.overdriveActiveSec.toFixed(1)}s`;
      refs.odFillEl.style.width = '100%';
    } else {
      refs.odLabelEl.textContent = odReady
        ? 'OVERDRIVE READY!'
        : `OVERDRIVE ${Math.floor(snap.overdriveCharge)}%`;
      refs.odFillEl.style.width = `${Math.min(100, snap.overdriveCharge)}%`;
    }

    // Hardpoint buttons
    refs.hpBtns.forEach((btn, idx) => {
      const hp = snap.hardpoints[idx];
      if (!hp) {
        btn.textContent = `H${idx + 1} EMPTY`;
        btn.disabled = true;
        btn.classList.remove('ready');
      } else {
        const def = this.fullRegistry.getHardpoint(hp.id);
        const ready = hp.cooldownLeft <= 0;
        btn.disabled = !ready;
        btn.classList.toggle('ready', ready);
        const shortName = (def?.name ?? hp.id).split(' ')[0] ?? `H${idx + 1}`;
        btn.innerHTML = `<span>[${idx + 1}] ${escapeHtml(shortName)}</span><span style="font-size:10px;opacity:0.8">${ready ? 'READY' : `${hp.cooldownLeft.toFixed(1)}s`}</span>`;
      }
    });

    // DPS Breakdown
    const allEquipped = [snap.primarySkill, ...snap.auxSkills];
    const totalDmg = Math.max(
      1,
      allEquipped.reduce((acc, s) => acc + s.totalDamageDealt, 0)
    );
    const elapsed = Math.max(1, snap.stats.elapsedSec);
    refs.dpsContainer.innerHTML = allEquipped
      .slice()
      .sort((a, b) => b.totalDamageDealt - a.totalDamageDealt)
      .map((st) => {
        const def = this.fullRegistry.getSkill(st.skillId);
        const pct = (st.totalDamageDealt / totalDmg) * 100;
        const dps = Math.round(st.totalDamageDealt / elapsed);
        const color = def ? ELEMENT_COLORS[def.element] : '#00F0FF';
        return `
          <div class="nw-dps-row">
            <div class="nw-dps-head">
              <span style="color:${color}">${escapeHtml(formatSkillBadge(st.skillId, def?.name, this.lang))} Lv.${st.level}</span>
              <span>${dps}/s (${pct.toFixed(0)}%)</span>
            </div>
            <div class="nw-dps-bar"><div class="nw-dps-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div></div>
          </div>
        `;
      })
      .join('');

    // Tag Synergies (2 / 3 / 4)
    const activeElements = ELEMENT_LIST.filter((el) => (snap.tagCounts[el] ?? 0) > 0);
    refs.synergyContainer.innerHTML =
      activeElements.length > 0
        ? activeElements
            .map((el) => {
              const count = snap.tagCounts[el] ?? 0;
              const tier = count >= 4 ? 'T3' : count >= 3 ? 'T2' : count >= 2 ? 'T1' : '0';
              return `<span class="nw-tag" style="border-color:${ELEMENT_COLORS[el]};color:${ELEMENT_COLORS[el]}">${el.toUpperCase()} ${count} (${tier})</span>`;
            })
            .join('')
        : `<span class="nw-card-sub">Collect 2/3/4 matching element tags</span>`;

    // Active Combos
    refs.comboContainer.innerHTML =
      snap.activeCombos.length > 0
        ? snap.activeCombos
            .map((cid) => {
              const c = this.fullRegistry.getCombo(cid);
              return `<span class="nw-tag" style="border-color:var(--nw-gold);color:var(--nw-gold)">✦ ${escapeHtml(c?.name ?? cid)}</span>`;
            })
            .join('')
        : `<span class="nw-card-sub">No Cross-Skill Combos active yet</span>`;

    // Right panel equipped skills & chips summary
    if (refs.skillsContainer && this.activeRunConfig) {
      const chipNames = this.activeRunConfig.equippedChipIds
        .map((id) => this.fullRegistry.getChip(id)?.name ?? id)
        .slice(0, 6);
      refs.skillsContainer.innerHTML = `
        <div style="margin-bottom:6px;"><strong>Aux Slots:</strong> ${snap.auxSkills.length} / ${this.engine.getCoreDef().maxAuxSlots}${snap.mutedAuxSlotIndex >= 0 ? ` <span style="color:var(--nw-danger)">(Slot ${snap.mutedAuxSlotIndex + 1} MUTED)</span>` : ''}</div>
        <div><strong>Chips (${chipNames.length}):</strong> ${chipNames.length > 0 ? escapeHtml(chipNames.join(', ')) : 'None'}</div>
      `;
    }

    // Phase-change overlay transitions (Shop / Victory / Defeat)
    if (snap.phase !== this.lastRenderedPhase) {
      this.lastRenderedPhase = snap.phase;
      if (snap.phase === 'shop') {
        this.renderShopOverlay(snap);
      } else if (snap.phase === 'victory' || snap.phase === 'defeat') {
        this.claimRunRewardsAndRenderSummary(snap);
      } else if (!this.paused) {
        refs.overlayHost.innerHTML = '';
      }
    }
  }

  // --------------------------------------------------------------------------
  // Inter-Wave Energy Shop Overlay
  // --------------------------------------------------------------------------

  private renderShopOverlay(snap: GameSnapshot): void {
    const refs = this.battleRefs;
    if (!refs || !this.engine) return;

    const prevOverlayScroll = refs.overlayHost.querySelector<HTMLElement>('.nw-overlay')?.scrollTop ?? 0;

    const lockedCount = snap.shopItems.filter((it) => it.locked && !it.purchased).length;
    const equippedSkillIds = new Set<string>([
      snap.primarySkill.skillId,
      ...snap.auxSkills.map((s) => s.skillId),
    ]);
    const allCombos = this.activeRegistry.getAllCombos();

    const cardsHtml = snap.shopItems
      .map((item) => {
        const canBuy = !item.purchased && snap.shards >= item.cost;
        const canLock = item.locked || lockedCount < snap.maxLocksAllowed;
        const tagsHtml = item.tags
          .slice(0, 3)
          .map((tag: SkillTag) => `<span class="nw-tag">${escapeHtml(tag)}</span>`)
          .join('');

        // Resolve skillId for 3-Dimension Skill Taxonomy Strip
        let taxonomySkillId: string | null = null;
        if (item.kind === 'skill_new' || item.kind === 'skill_upgrade') {
          taxonomySkillId = item.refId;
        } else if (item.kind === 'chain') {
          const allSkills = this.fullRegistry.getAllSkills();
          const owner = allSkills.find((sk) => sk.chains.some((c) => c.id === item.refId));
          if (owner) taxonomySkillId = owner.id;
        }
        const taxonomyHtml = taxonomySkillId ? this.renderSkillTaxonomyHtml(taxonomySkillId) : '';

        // Tag Synergy Breakpoint Badges (2 / 3 / 4) & Combo Recipe Hints
        const hints: string[] = [];
        if (item.kind === 'skill_new' || item.kind === 'hardpoint') {
          for (const el of ELEMENT_LIST) {
            if (item.tags.includes(el)) {
              const cur = snap.tagCounts[el] ?? 0;
              const next = cur + 1;
              const milestone = next === 2 || next === 3 || next === 4 ? ' ★' : '';
              hints.push(`<span class="nw-shop-hint nw-shop-syn-hint">${el.toUpperCase()} ${cur}→${next}${milestone}</span>`);
            }
          }
        }
        if (item.kind === 'skill_new' || item.kind === 'skill_upgrade') {
          for (const combo of allCombos) {
            if (snap.activeCombos.includes(combo.id)) continue;
            const partnerId =
              combo.skillA === item.refId
                ? combo.skillB
                : combo.skillB === item.refId
                  ? combo.skillA
                  : null;
            if (partnerId && equippedSkillIds.has(partnerId)) {
              const partnerBadge = formatSkillBadge(partnerId, this.fullRegistry.getSkill(partnerId)?.name, this.lang);
              hints.push(`<span class="nw-shop-hint">⚡ ${t('shop.combo', this.lang)} ${escapeHtml(partnerBadge)}</span>`);
              break;
            }
          }
        }

        return `
          <div class="nw-shop-card rarity-${item.rarity} ${item.purchased ? 'purchased' : ''} ${item.locked ? 'locked' : ''}">
            <div style="display:flex;flex-direction:column;gap:5px;">
              <div class="nw-card-head">
                <span class="nw-tag">${escapeHtml(item.subtitle)}</span>
                <span class="nw-tag" style="color:var(--nw-gold);border-color:var(--nw-gold)">◆ ${item.cost}</span>
              </div>
              <div class="nw-card-title">${escapeHtml(item.title)}</div>
              ${taxonomyHtml}
              <div class="nw-desc">${formatSemanticRichText(item.description, this.colorblindPreset)}</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">${tagsHtml}${hints.join('')}</div>
            </div>
            <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
              <button class="nw-btn nw-btn-sm nw-btn-ghost" data-shop-lock="${item.uid}" ${item.purchased || !canLock ? 'disabled' : ''}>
                ${item.locked ? `🔒 ${t('shop.locked', this.lang)}` : `🔓 ${t('shop.lock', this.lang)}`}
              </button>
              <button class="nw-btn nw-btn-sm nw-btn-primary" style="flex:1;min-width:0;" data-shop-buy="${item.uid}" ${canBuy ? '' : 'disabled'}>
                ${item.purchased ? t('shop.sold', this.lang) : `${t('shop.buy', this.lang)} (${item.cost})`}
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    const auxPivotHtml =
      snap.auxSkills.length > 0
        ? `
          <div class="nw-shop-aux-strip">
            <span class="nw-card-sub" style="font-weight:700;">${t('cores.aux_slots', this.lang)} (${snap.auxSkills.length}/${this.engine.getCoreDef().maxAuxSlots}):</span>
            ${snap.auxSkills
              .map((sk) => {
                const def = this.fullRegistry.getSkill(sk.skillId);
                return `
                  <span class="nw-shop-aux-chip">
                    <span>${escapeHtml(formatSkillBadge(sk.skillId, def?.name, this.lang))} Lv.${sk.level}</span>
                    <button class="nw-btn nw-btn-sm nw-btn-danger" style="min-height:28px;padding:2px 7px;" data-shop-sell="${sk.skillId}">+50%</button>
                  </span>
                `;
              })
              .join('')}
          </div>
        `
        : '';

    const hasFreeReroll = snap.freeRerollsLeft > 0;
    const canReroll = hasFreeReroll || snap.shards >= snap.shopRerollCost;
    const waveStatusBadge =
      snap.lastEarlyClearBonus > 0
        ? `<span class="nw-tag nw-badge-ok">⚡ +◆${snap.lastEarlyClearBonus}</span>`
        : snap.carryOverEnemies > 0
          ? `<span class="nw-tag nw-badge-locked">⚠ +${snap.carryOverEnemies}</span>`
          : `<span class="nw-tag">${this.lang === 'zh-TW' ? '定額經濟' : 'FLAT ECON'}</span>`;

    refs.overlayHost.innerHTML = `
      <div class="nw-overlay">
        <div class="nw-modal">
          <div class="nw-panel-title" style="margin-bottom:0;">
            <span>${t('shop.title', this.lang)} — ${t('hud.wave', this.lang)} ${snap.wave}</span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="nw-currency-pill" style="color:var(--nw-gold)">◆ ${Math.floor(snap.shards)}</span>
              ${waveStatusBadge}
              <span class="nw-tag">${t('shop.lock', this.lang)} ${lockedCount}/${snap.maxLocksAllowed}</span>
            </div>
          </div>
          ${auxPivotHtml}
          <div class="nw-shop-grid">${cardsHtml}</div>
          <div class="nw-shop-footer">
            <button class="nw-btn nw-btn-accent2" data-shop-reroll ${canReroll ? '' : 'disabled'}>
              ${hasFreeReroll ? `↻ ${t('shop.free_reroll', this.lang)} (${snap.freeRerollsLeft}) [R]` : `↻ ${t('shop.reroll', this.lang)} (◆ ${snap.shopRerollCost}) [R]`}
            </button>
            <button class="nw-btn nw-btn-primary" data-shop-next>
              ${t('shop.next_wave', this.lang)} ${snap.wave + 1} ▶
            </button>
          </div>
        </div>
      </div>
    `;

    const nextOverlayEl = refs.overlayHost.querySelector<HTMLElement>('.nw-overlay');
    if (nextOverlayEl && prevOverlayScroll > 0) {
      nextOverlayEl.scrollTop = prevOverlayScroll;
    }

    refs.overlayHost.querySelectorAll<HTMLButtonElement>('[data-shop-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset['shopBuy'];
        if (!uid || !this.engine) return;
        const res = this.engine.buyShopItem(uid);
        if (!res.ok && res.reason) this.showToast(res.reason);
        const nextSnap = this.engine.getSnapshot();
        this.syncBattleHud(nextSnap);
        this.renderShopOverlay(nextSnap);
      });
    });

    refs.overlayHost.querySelectorAll<HTMLButtonElement>('[data-shop-lock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset['shopLock'];
        if (!uid || !this.engine) return;
        this.engine.toggleLockShopItem(uid);
        this.renderShopOverlay(this.engine.getSnapshot());
      });
    });

    refs.overlayHost.querySelectorAll<HTMLButtonElement>('[data-shop-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const skillId = btn.dataset['shopSell'];
        if (!skillId || !this.engine) return;
        const res = this.engine.sellAuxSkill(skillId);
        if (res.ok) {
          this.showToast(`Sold ${this.fullRegistry.getSkill(skillId)?.name ?? skillId} for +${res.refund} Shards`);
        } else if (res.reason) {
          this.showToast(res.reason);
        }
        const nextSnap = this.engine.getSnapshot();
        this.syncBattleHud(nextSnap);
        this.renderShopOverlay(nextSnap);
      });
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('[data-shop-reroll]')?.addEventListener('click', () => {
      if (!this.engine) return;
      const res = this.engine.rerollShop();
      if (!res.ok && res.reason) this.showToast(res.reason);
      const nextSnap = this.engine.getSnapshot();
      this.syncBattleHud(nextSnap);
      this.renderShopOverlay(nextSnap);
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('[data-shop-next]')?.addEventListener('click', () => {
      if (!this.engine) return;
      this.engine.startNextWave();
      this.lastRenderedPhase = 'combat';
      refs.overlayHost.innerHTML = '';
      this.syncBattleHud(this.engine.getSnapshot());
    });
  }

  // --------------------------------------------------------------------------
  // Post-Run Victory / Defeat Summary
  // --------------------------------------------------------------------------

  private claimRunRewardsAndRenderSummary(snap: GameSnapshot): void {
    const refs = this.battleRefs;
    if (!refs || !this.engine || !this.activeRunConfig) return;

    const isVictory = snap.phase === 'victory';
    const buildCode = this.engine.getBuildCode();

    if (!this.runRewardsClaimed) {
      this.runRewardsClaimed = true;
      const stageId = this.activeRunConfig.stageId;
      const stageMultiplier = 1 + (stageId - 1) * 0.08;
      const isFirstClear =
        isVictory &&
        this.activeRunConfig.mode === 'campaign' &&
        !this.save.clearedStageIds.includes(stageId);

      const firstClearNe = isFirstClear ? 120 + stageId * 16 : 0;
      const firstClearFlux = isFirstClear ? 90 + stageId * 10 : 0;

      const baseNe = Math.max(
        Math.round(30 * stageMultiplier),
        Math.round((snap.stats.highestWave * 14 + snap.stats.totalKills * 0.25 + (isVictory ? 120 : 0)) * stageMultiplier)
      );
      const baseFlux = Math.max(
        Math.round(22 * stageMultiplier),
        Math.round((snap.stats.highestWave * 10 + snap.stats.combosTriggered * 8 + (isVictory ? 80 : 0)) * stageMultiplier)
      );
      const neural = baseNe + firstClearNe;
      const flux = baseFlux + firstClearFlux;

      let nextSave: PlayerSaveData = {
        ...this.save,
        neuralEnergy: this.save.neuralEnergy + neural,
        siliconFlux: this.save.siliconFlux + flux,
        highestEndlessWave:
          this.activeRunConfig.mode === 'endless'
            ? Math.max(this.save.highestEndlessWave, snap.stats.highestWave)
            : this.save.highestEndlessWave,
        clearedStageIds: isFirstClear
          ? [...this.save.clearedStageIds, stageId]
          : this.save.clearedStageIds,
      };

      let dailyNote: string | undefined;
      if (this.activeRunConfig.mode === 'daily_base' || this.activeRunConfig.mode === 'daily_open') {
        const score = Math.round(
          snap.stats.highestWave * 1000 + snap.stats.totalKills * 12 + snap.stats.combosTriggered * 150
        );
        const dailyRes = recordDailyScore(
          nextSave,
          {
            date: getDailyDateKey(),
            score,
            wave: snap.stats.highestWave,
            coreId: this.activeRunConfig.coreId,
            buildCode,
            usedSkillIds: [snap.primarySkill.skillId, ...snap.auxSkills.map((s) => s.skillId)],
            usedComboIds: snap.activeCombos,
            usedChipIds: this.activeRunConfig.equippedChipIds,
            usedDlcIds: this.activeRunConfig.enabledDlcIds,
          },
          this.activeRunConfig.mode,
          this.fullRegistry
        );
        nextSave = dailyRes.save;
        dailyNote = dailyRes.ok
          ? `Recorded on ${this.activeRunConfig.mode === 'daily_base' ? 'Base Pool' : 'Open DLC'} Daily Leaderboard (Score: ${score.toLocaleString()})`
          : dailyRes.reason;
      }

      this.persistSave(nextSave);
      this.lastRunRewards = { neural, flux, firstClearBonus: isFirstClear, dailyNote };
    }

    refs.overlayHost.innerHTML = `
      <div class="nw-overlay">
        <div class="nw-modal">
          <div class="nw-panel-title" style="margin-bottom:0;">
            <span style="font-size:18px;color:${isVictory ? 'var(--nw-success)' : 'var(--nw-danger)'}">
              ${isVictory ? '✦ FIREWALL HELD // VICTORY' : '✕ FIREWALL BREACHED // DEFEAT'}
            </span>
            <span class="nw-tag">${this.activeRunConfig.mode.toUpperCase()}</span>
          </div>

          <div class="nw-stat-grid">
            <div class="nw-stat-box"><div class="nw-stat-label">Highest Wave</div><div class="nw-stat-val">${snap.stats.highestWave}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">Total Kills</div><div class="nw-stat-val">${snap.stats.totalKills.toLocaleString()}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">Total Damage</div><div class="nw-stat-val">${Math.round(snap.stats.totalDamage).toLocaleString()}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">Combos Triggered</div><div class="nw-stat-val">${snap.stats.combosTriggered}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">Neural Energy</div><div class="nw-stat-val" style="color:var(--nw-success)">+${this.lastRunRewards.neural} NE</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">Silicon Flux</div><div class="nw-stat-val" style="color:var(--nw-accent-2)">+${this.lastRunRewards.flux}</div></div>
          </div>

          ${this.lastRunRewards.dailyNote ? `<div class="nw-rule-pos">${escapeHtml(this.lastRunRewards.dailyNote)}</div>` : ''}

          <div>
            <div class="nw-card-sub" style="margin-bottom:4px;">SHAREABLE BUILD CODE</div>
            <div class="nw-build-code">
              <span style="flex:1">${escapeHtml(buildCode)}</span>
              <button class="nw-btn nw-btn-sm nw-btn-primary" id="nw-copy-code">COPY CODE</button>
            </div>
          </div>

          <div class="nw-shop-footer">
            <button class="nw-btn nw-btn-ghost" id="nw-summary-hub">RETURN TO HUB</button>
            <button class="nw-btn nw-btn-primary" id="nw-summary-retry">↻ RETRY RUN</button>
          </div>
        </div>
      </div>
    `;

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-copy-code')?.addEventListener('click', () => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(buildCode).then(
          () => this.showToast('Build Code copied to clipboard!'),
          () => this.showToast('Build Code ready to copy.')
        );
      } else {
        this.showToast('Build Code copied!');
      }
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-summary-hub')?.addEventListener('click', () => {
      this.returnToHub();
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-summary-retry')?.addEventListener('click', () => {
      this.launchRun();
    });
  }

  private renderPauseOverlay(): void {
    const refs = this.battleRefs;
    if (!refs) return;
    if (!this.paused) {
      if (this.engine?.getSnapshot().phase === 'combat') {
        refs.overlayHost.innerHTML = '';
      }
      return;
    }
    const audioState = this.audio.getState();
    const lm = this.save.layoutMode;

    if (this.enemyIntelStageId !== null) {
      refs.overlayHost.innerHTML = this.renderEnemyIntelModal(this.enemyIntelStageId);
      refs.overlayHost.querySelector<HTMLButtonElement>('[data-action="close-enemy-intel"]')?.addEventListener('click', () => {
        this.enemyIntelStageId = null;
        this.renderPauseOverlay();
      });
      return;
    }

    refs.overlayHost.innerHTML = `
      <div class="nw-overlay">
        <div class="nw-modal" style="max-width:480px;">
          <div class="nw-panel-title" style="justify-content:center;margin-bottom:0;">${t('pause.title', this.lang)}</div>
          <div class="nw-desc" style="text-align:center;">Hotkeys: [Space] Overdrive · [1/2/3] Hardpoints · [F] Speed · [P] Pause · [R] Shop Reroll</div>

          <div class="nw-card">
            <div class="nw-slider-row">
              <span style="min-width:92px;">${t('settings.audio_bgm', this.lang)}</span>
              <input type="range" min="0" max="100" value="${Math.round(audioState.musicVolume * 100)}" class="nw-slider" id="nw-pause-music-vol" />
              <span style="min-width:36px;text-align:right;" id="nw-pause-music-val">${Math.round(audioState.musicVolume * 100)}%</span>
            </div>
            <div class="nw-slider-row">
              <span style="min-width:92px;">${t('settings.audio_sfx', this.lang)}</span>
              <input type="range" min="0" max="100" value="${Math.round(audioState.sfxVolume * 100)}" class="nw-slider" id="nw-pause-sfx-vol" />
              <span style="min-width:36px;text-align:right;" id="nw-pause-sfx-val">${Math.round(audioState.sfxVolume * 100)}%</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-pause-intel">🔍 ${t('deploy.intel', this.lang)}</button>
              <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-pause-mute">${audioState.muted ? `🔇 ${t('settings.mute', this.lang)}` : '🔊 AUDIO'}</button>
              <button class="nw-btn nw-btn-sm ${this.photosensitivitySafeMode ? 'nw-btn-primary' : 'nw-btn-ghost'}" id="nw-pause-photosafe">${t('settings.photosafe', this.lang)}: ${this.photosensitivitySafeMode ? 'ON' : 'OFF'}</button>
              <button class="nw-btn nw-btn-sm ${this.screenShakeEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" id="nw-pause-shake">SHAKE: ${this.screenShakeEnabled ? 'ON' : 'OFF'}</button>
              <button class="nw-btn nw-btn-sm ${this.reducedMotion ? 'nw-btn-primary' : 'nw-btn-ghost'}" id="nw-pause-motion">REDUCED MOTION: ${this.reducedMotion ? 'ON' : 'OFF'}</button>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span class="nw-card-sub">${t('settings.layout', this.lang)}</span>
              <div class="nw-seg-group">
                <button class="nw-seg-btn ${lm === 'auto' ? 'active' : ''}" data-pause-layout="auto">AUTO</button>
                <button class="nw-seg-btn ${lm === 'pc_landscape' ? 'active' : ''}" data-pause-layout="pc_landscape">PC</button>
                <button class="nw-seg-btn ${lm === 'mobile_portrait' ? 'active' : ''}" data-pause-layout="mobile_portrait">MOBILE</button>
              </div>
            </div>
          </div>

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button class="nw-btn nw-btn-primary" id="nw-resume-btn">▶ ${t('pause.resume', this.lang)}</button>
            <button class="nw-btn nw-btn-danger" id="nw-pause-hub-btn">${t('pause.abort', this.lang)}</button>
          </div>
        </div>
      </div>
    `;

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-intel')?.addEventListener('click', () => {
      this.enemyIntelStageId = this.activeRunConfig?.stageId ?? this.selectedStageId;
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-photosafe')?.addEventListener('click', () => {
      this.photosensitivitySafeMode = !this.photosensitivitySafeMode;
      if (this.photosensitivitySafeMode) {
        this.reducedMotion = true;
        this.screenShakeEnabled = false;
        this.hitStopFlashEnabled = false;
        this.scanlinesEnabled = false;
      }
      this.persistSave({ ...this.save, photosensitivitySafeMode: this.photosensitivitySafeMode });
      this.applyAccessibilityToDocument();
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelector<HTMLInputElement>('#nw-pause-music-vol')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setMusicVolume(val / 100);
      const label = refs.overlayHost.querySelector('#nw-pause-music-val');
      if (label) label.textContent = `${val}%`;
    });

    refs.overlayHost.querySelector<HTMLInputElement>('#nw-pause-sfx-vol')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setSfxVolume(val / 100);
      const label = refs.overlayHost.querySelector('#nw-pause-sfx-val');
      if (label) label.textContent = `${val}%`;
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-mute')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.getState().muted);
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-shake')?.addEventListener('click', () => {
      this.screenShakeEnabled = !this.screenShakeEnabled;
      this.renderer?.setScreenShakeEnabled(this.screenShakeEnabled);
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-motion')?.addEventListener('click', () => {
      this.reducedMotion = !this.reducedMotion;
      this.renderer?.setOptions({ reducedMotion: this.reducedMotion });
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelectorAll<HTMLButtonElement>('[data-pause-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLm = btn.dataset['pauseLayout'] as LayoutMode | undefined;
        if (!nextLm) return;
        this.persistSave({ ...this.save, layoutMode: nextLm });
        this.renderBattleShell();
        this.renderPauseOverlay();
      });
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-resume-btn')?.addEventListener('click', () => {
      this.togglePause();
    });
    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-hub-btn')?.addEventListener('click', () => {
      this.returnToHub();
    });
  }

  // --------------------------------------------------------------------------
  // Action Bindings & Hotkeys
  // --------------------------------------------------------------------------

  private bindCommonActions(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-action="layout"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lm = btn.dataset['layout'] as LayoutMode | undefined;
        if (!lm) return;
        this.persistSave({ ...this.save, layoutMode: lm });
        this.renderApp();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="toggle-lang"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lang = this.lang === 'zh-TW' ? 'en' : 'zh-TW';
        this.persistSave({ ...this.save, language: this.lang });
        if (this.screen === 'hub') {
          this.rerenderHubPreservingScroll();
        } else if (this.engine) {
          this.renderBattleShell();
          const snap = this.engine.getSnapshot();
          if (snap.phase === 'shop') {
            this.renderShopOverlay(snap);
          } else if (this.paused) {
            this.renderPauseOverlay();
          }
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="toggle-mute"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        const nextMuted = !this.audio.getState().muted;
        this.audio.setMuted(nextMuted);
        if (this.screen === 'hub') {
          this.rerenderHubPreservingScroll();
        } else {
          this.root
            .querySelectorAll<HTMLButtonElement>('[data-action="toggle-mute"]')
            .forEach((b) => {
              b.textContent = nextMuted ? `🔇 ${t('settings.mute', this.lang)}` : '🔊 AUDIO';
            });
        }
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="return-hub"]')?.addEventListener('click', () => {
      this.returnToHub();
    });
  }

  private bindHubActions(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-action="hub-tab"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset['tab'] as HubTab | undefined;
        if (tab) {
          this.hubTab = tab;
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="select-mode"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset['mode'] as GameMode | undefined;
        if (mode) {
          this.selectedMode = mode;
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="select-sector"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = Number(btn.dataset['sector']);
        if (Number.isFinite(sec)) {
          this.selectedSector = sec;
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="select-stage"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = Number(btn.dataset['stage']);
        if (Number.isFinite(st)) {
          this.selectedStageId = st;
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="select-threat"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = Number(btn.dataset['threat']);
        if (Number.isFinite(t)) {
          this.selectedThreatLevel = Math.max(0, Math.min(5, t));
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="daily-tab"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dtab = btn.dataset['dtab'];
        if (dtab === 'base' || dtab === 'open') {
          this.dailyLeaderboardTab = dtab;
          this.selectedMode = dtab === 'base' ? 'daily_base' : 'daily_open';
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="launch-run"]')?.addEventListener('click', () => {
      this.launchRun();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="open-enemy-intel"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = Number(btn.dataset['stage'] ?? this.selectedStageId);
        if (Number.isFinite(st)) {
          this.enemyIntelStageId = st;
          this.rerenderHubPreservingScroll();
        }
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="close-enemy-intel"]')?.addEventListener('click', () => {
      this.enemyIntelStageId = null;
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="select-core"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const coreId = btn.dataset['core'];
        if (!coreId) return;
        this.selectedCoreId = coreId;
        if (!this.save.unlockedCoreIds.includes(coreId)) {
          this.persistSave({
            ...this.save,
            unlockedCoreIds: [...this.save.unlockedCoreIds, coreId],
          });
        }
        this.showToast(`Selected Core: ${this.fullRegistry.getCore(coreId)?.name ?? coreId}`);
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="workshop-sub"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sub = btn.dataset['sub'] as WorkshopSubTab | undefined;
        if (sub) {
          this.workshopSubTab = sub;
          this.renderHubScreen();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="socket-filter"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sock = btn.dataset['socket'] as ChipSocketType | 'ALL' | undefined;
        if (sock) {
          this.selectedSocketFilter = sock;
          this.rerenderHubPreservingScroll();
        }
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="clear-all-chips"]')?.addEventListener('click', () => {
      const now = Date.now();
      if (now >= this.clearAllConfirmUntilMs) {
        this.clearAllConfirmUntilMs = now + 3000;
        this.rerenderHubPreservingScroll();
        return;
      }
      this.clearAllConfirmUntilMs = 0;
      const sanitized = sanitizeLoadoutForEntitlements(this.save, this.fullRegistry, this.selectedCoreId);
      const lockedSet = new Set(sanitized.lockedChipIds);
      const preservedUnentitled = this.save.equippedChipIds.filter((id) => lockedSet.has(id));
      this.persistSave({ ...this.save, equippedChipIds: preservedUnentitled });
      this.showToast(this.lang === 'zh-TW' ? '已清除所有已裝載插件' : 'Cleared all equipped chips');
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="craft-chip"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chipId = btn.dataset['chip'];
        if (!chipId) return;
        const res = craftChipDeterministic(this.save, chipId, (id) => this.activeRegistry.getChip(id));
        if (res.ok) {
          this.persistSave(res.save);
          this.showToast(`Fabricated ${this.activeRegistry.getChip(chipId)?.name ?? chipId}!`);
          this.rerenderHubPreservingScroll();
        } else if (res.reason) {
          this.showToast(res.reason);
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="equip-chip"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chipId = btn.dataset['chip'];
        if (!chipId) return;
        const candidate = this.activeRegistry.getChip(chipId);
        if (!candidate) return;
        const fw = computeFirmwareBonuses(this.save.firmwareLevels);
        const sanitized = sanitizeLoadoutForEntitlements(this.save, this.fullRegistry, this.selectedCoreId);
        const check = canEquipChip(
          sanitized.activeEquippedChipIds,
          chipId,
          (id) => this.activeRegistry.getChip(id),
          fw.maxComputeTB,
          true
        );
        if (!check.ok) {
          this.showToast(check.reason ?? '算力不足');
          return;
        }
        const nextEquipped = [...this.save.equippedChipIds, chipId];
        this.persistSave({ ...this.save, equippedChipIds: nextEquipped });
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="unequip-chip"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chipId = btn.dataset['chip'];
        if (!chipId) return;
        const idx = this.save.equippedChipIds.lastIndexOf(chipId);
        if (idx === -1) return;
        const nextEquipped = this.save.equippedChipIds.slice();
        nextEquipped.splice(idx, 1);
        this.persistSave({
          ...this.save,
          equippedChipIds: nextEquipped,
        });
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="salvage-chip"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chipId = btn.dataset['chip'];
        if (!chipId) return;
        const fluxGain = salvageChip(chipId, (id) => this.activeRegistry.getChip(id));
        this.persistSave({
          ...this.save,
          siliconFlux: this.save.siliconFlux + fluxGain,
          unlockedChipIds: this.save.unlockedChipIds.filter((id) => id !== chipId),
          equippedChipIds: this.save.equippedChipIds.filter((id) => id !== chipId),
        });
        this.showToast(`Salvaged chip for +${fluxGain} Silicon Flux`);
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="fw-branch"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const branch = btn.dataset['branch'] as FirmwareBranch | undefined;
        if (branch) {
          this.selectedFirmwareBranch = branch;
          this.rerenderHubPreservingScroll();
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="buy-firmware"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nodeId = btn.dataset['node'];
        const node = FIRMWARE_TREE.find((n) => n.id === nodeId);
        if (!node) return;
        const curLvl = this.save.firmwareLevels[node.id] ?? 0;
        if (curLvl >= node.maxLevel || this.save.neuralEnergy < node.costPerLevel) return;
        this.persistSave({
          ...this.save,
          neuralEnergy: this.save.neuralEnergy - node.costPerLevel,
          firmwareLevels: {
            ...this.save.firmwareLevels,
            [node.id]: curLvl + 1,
          },
        });
        this.showToast(`Calibrated ${node.name}`);
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-dlc1"]')?.addEventListener('click', () => {
      const nextEnabled = !this.save.entitlements.cryogenicProtocol;
      this.persistSave({
        ...this.save,
        entitlements: {
          ...this.save.entitlements,
          cryogenicProtocol: nextEnabled,
        },
      });
      this.activeRegistry = this.buildActiveRegistry();
      this.showToast(
        nextEnabled
          ? 'DLC 1: Cryogenic Protocol ENABLED'
          : 'DLC 1 Disabled — Graceful Fallback preserves all saved Cryo items!'
      );
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-supporter"]')?.addEventListener('click', () => {
      const nextEnabled = !this.save.entitlements.neonSupporterPack;
      this.persistSave({
        ...this.save,
        entitlements: {
          ...this.save.entitlements,
          neonSupporterPack: nextEnabled,
        },
        selectedTheme: nextEnabled ? this.save.selectedTheme : 'cyber_neon',
      });
      this.applyThemeToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="select-theme"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const th = btn.dataset['themeId'] as VisualThemeId | undefined;
        if (!th) return;
        if (th !== 'cyber_neon' && !this.save.entitlements.neonSupporterPack) return;
        this.persistSave({ ...this.save, selectedTheme: th });
        this.applyThemeToDocument();
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-photosafe"]')?.addEventListener('click', () => {
      this.photosensitivitySafeMode = !this.photosensitivitySafeMode;
      if (this.photosensitivitySafeMode) {
        this.reducedMotion = true;
        this.screenShakeEnabled = false;
        this.hitStopFlashEnabled = false;
        this.scanlinesEnabled = false;
      }
      this.persistSave({ ...this.save, photosensitivitySafeMode: this.photosensitivitySafeMode });
      this.applyAccessibilityToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="set-cvd"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset['cvd'] as ColorblindPreset | undefined;
        if (!preset) return;
        this.colorblindPreset = preset;
        this.persistSave({ ...this.save, colorblindPreset: preset });
        this.applyAccessibilityToDocument();
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="set-font-scale"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pct = Number(btn.dataset['scale']);
        if (!Number.isFinite(pct)) return;
        this.fontScalePct = pct;
        this.persistSave({ ...this.save, fontScalePct: pct });
        this.applyAccessibilityToDocument();
        this.rerenderHubPreservingScroll();
      });
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-mono"]')?.addEventListener('click', () => {
      this.audio.setMonoAudio(!this.audio.getState().monoAudio);
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-night"]')?.addEventListener('click', () => {
      this.audio.setNightMode(!this.audio.getState().nightMode);
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-scanlines"]')?.addEventListener('click', () => {
      this.scanlinesEnabled = !this.scanlinesEnabled;
      this.applyAccessibilityToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-shake"]')?.addEventListener('click', () => {
      this.screenShakeEnabled = !this.screenShakeEnabled;
      this.applyAccessibilityToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-hitstop"]')?.addEventListener('click', () => {
      this.hitStopFlashEnabled = !this.hitStopFlashEnabled;
      this.applyAccessibilityToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-reduced-motion"]')?.addEventListener('click', () => {
      this.reducedMotion = !this.reducedMotion;
      this.applyAccessibilityToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="restore-purchases"]')?.addEventListener('click', () => {
      const activeList: string[] = [];
      if (this.save.entitlements.cryogenicProtocol) activeList.push('DLC 1: Cryogenic Protocol');
      if (this.save.entitlements.neonSupporterPack) activeList.push('Neon Supporter Pack');
      this.showToast(
        activeList.length > 0
          ? `Purchases Restored: ${activeList.join(', ')}`
          : 'Restore Complete: No active platform DLC receipts found.'
      );
    });

    this.root.querySelector<HTMLInputElement>('[data-slider="ally-vfx"]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.allyVfxOpacity = val / 100;
      this.applyAccessibilityToDocument();
      const lbl = this.root.querySelector('[data-slider-val="ally-vfx"]');
      if (lbl) lbl.textContent = `${val}%`;
    });

    this.root.querySelector<HTMLInputElement>('[data-slider="master"]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setMasterVolume(val / 100);
      const lbl = this.root.querySelector('[data-slider-val="master"]');
      if (lbl) lbl.textContent = `${val}%`;
    });

    this.root.querySelector<HTMLInputElement>('[data-slider="music"]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setMusicVolume(val / 100);
      const lbl = this.root.querySelector('[data-slider-val="music"]');
      if (lbl) lbl.textContent = `${val}%`;
    });

    this.root.querySelector<HTMLInputElement>('[data-slider="combat-sfx"]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setCombatSfxVolume(val / 100);
      const lbl = this.root.querySelector('[data-slider-val="combat-sfx"]');
      if (lbl) lbl.textContent = `${val}%`;
    });

    this.root.querySelector<HTMLInputElement>('[data-slider="alerts-sfx"]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setAlertsVolume(val / 100);
      const lbl = this.root.querySelector('[data-slider-val="alerts-sfx"]');
      if (lbl) lbl.textContent = `${val}%`;
    });

    this.root.querySelector<HTMLInputElement>('[data-slider="ui-sfx"]')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      this.audio.setUiSfxVolume(val / 100);
      const lbl = this.root.querySelector('[data-slider-val="ui-sfx"]');
      if (lbl) lbl.textContent = `${val}%`;
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="open-build-inspector"]')?.addEventListener('click', () => {
      this.buildInspectorOpen = true;
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="close-build-inspector"]')?.addEventListener('click', () => {
      this.buildInspectorOpen = false;
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="decode-build-code"]')?.addEventListener('click', () => {
      const input = this.root.querySelector<HTMLInputElement>('#nw-build-code-input');
      const raw = input?.value.trim() ?? '';
      this.inspectedBuildInput = raw;
      const decoded = decodeBuildCode(raw);
      if (decoded) {
        this.inspectedBuildResult = decoded;
        this.inspectedBuildError = null;
      } else {
        this.inspectedBuildResult = null;
        this.inspectedBuildError = 'Invalid or corrupted Build Code. Expected format: NW1-...';
      }
      this.rerenderHubPreservingScroll();
    });

    if (import.meta.env.DEV) {
      this.root.querySelector<HTMLButtonElement>('[data-action="qa-grant"]')?.addEventListener('click', () => {
        this.persistSave({
          ...this.save,
          neuralEnergy: this.save.neuralEnergy + 500,
          siliconFlux: this.save.siliconFlux + 500,
        });
        this.showToast('DEV QA Grant: +500 Neural Energy & +500 Silicon Flux');
        this.rerenderHubPreservingScroll();
      });
    }
  }

  private toggleSpeed(): void {
    this.gameSpeed = this.gameSpeed === 1 ? 2 : this.gameSpeed === 2 ? 4 : 1;
    if (this.battleRefs) {
      this.battleRefs.speedBtn.textContent =
        this.getEffectiveLayout() === 'mobile_portrait'
          ? `${this.gameSpeed}x`
          : `倍速 ${this.gameSpeed}x`;
    }
  }

  private togglePause(): void {
    if (!this.engine) return;
    const snap = this.engine.getSnapshot();
    if (snap.phase !== 'combat') return;
    this.paused = !this.paused;
    this.audio.setPaused(this.paused);
    if (this.battleRefs) {
      this.battleRefs.pauseBtn.textContent =
        this.getEffectiveLayout() === 'mobile_portrait'
          ? this.paused
            ? '▶'
            : '⏸'
          : this.paused
            ? '▶ 繼續'
            : '⏸ 暫停';
    }
    this.renderPauseOverlay();
  }

  private returnToHub(): void {
    this.stopLoop();
    this.audio.stopMusic();
    this.engine = null;
    this.screen = 'hub';
    this.renderApp();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.screen !== 'battle' || !this.engine) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    const snap = this.engine.getSnapshot();
    if (e.code === 'Space' && snap.phase === 'combat' && !this.paused) {
      e.preventDefault();
      this.engine.triggerOverdrive();
    } else if (e.key === '1' && snap.phase === 'combat' && !this.paused) {
      this.engine.triggerHardpoint(0);
    } else if (e.key === '2' && snap.phase === 'combat' && !this.paused) {
      this.engine.triggerHardpoint(1);
    } else if (e.key === '3' && snap.phase === 'combat' && !this.paused) {
      this.engine.triggerHardpoint(2);
    } else if ((e.key === 'p' || e.key === 'P') && snap.phase === 'combat') {
      this.togglePause();
    } else if ((e.key === 'f' || e.key === 'F') && snap.phase === 'combat') {
      this.toggleSpeed();
    } else if ((e.key === 'r' || e.key === 'R') && snap.phase === 'shop') {
      const res = this.engine.rerollShop();
      if (!res.ok && res.reason) this.showToast(res.reason);
      const nextSnap = this.engine.getSnapshot();
      this.syncBattleHud(nextSnap);
      this.renderShopOverlay(nextSnap);
    }
  }

  private handleWindowResize(): void {
    if (this.screen !== 'battle') return;
    if (this.save.layoutMode === 'auto') {
      const hasMobileFrame = Boolean(this.root.querySelector('.nw-battle-mobile-frame'));
      const shouldBeMobile = this.getEffectiveLayout() === 'mobile_portrait';
      if (hasMobileFrame !== shouldBeMobile) {
        this.renderBattleShell();
        return;
      }
    }
    this.renderer?.resize();
  }
}

function formatLocalizedPrice(usdAmount: number): string {
  try {
    const locale = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(usdAmount);
  } catch {
    return `$${usdAmount.toFixed(2)}`;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
