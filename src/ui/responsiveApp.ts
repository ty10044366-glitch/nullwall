/// <reference types="vite/client" />
// ============================================================================
// NULLWALL v2.2 — Cross-Platform Responsive UI & Application Controller
// Supports PC 16:9 Command Deck & Mobile 9:19.5 One-Handed Thumb Deck
// 100% Bilingual Purity (zh-TW | en) + Zero Duplicate Info + Spec v1.3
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
import {
  formatSkillBadge,
  getArmorIntel,
  getElementLabel,
  getSkillTaxonomyLabels,
  t,
} from '../systems/i18n.ts';
import {
  getLocalizedBoss,
  getLocalizedChip,
  getLocalizedCombo,
  getLocalizedCore,
  getLocalizedFirmware,
  getLocalizedFirmwareBranch,
  getLocalizedHardpoint,
  getLocalizedSectorName,
  getLocalizedSkill,
  getLocalizedStage,
} from '../systems/localizedData.ts';
import {
  CHIP_MOTHERBOARD_MAX_TB,
  CVD_ELEMENT_PALETTES,
  ELEMENT_GLYPHS,
  FIRMWARE_MAX_STAT_BOOST,
  type AdaptiveChipDef,
  type ColorblindPreset,
  type ElementType,
  type FirmwareNodeDef,
  type GameMode,
  type GameSnapshot,
  type LanguageCode,
  type LayoutMode,
  type PlayerSaveData,
  type RunConfig,
  type VisualThemeId,
} from '../types/contracts.ts';

const SAVE_STORAGE_KEY = 'nullwall_save_v1';
const ONBOARD_DISMISSED_KEY = 'nullwall_onboard_dismissed_v1';
const LEFT_HAND_STORAGE_KEY = 'nullwall_left_hand_v1';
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
  mobileSkillStripEl: HTMLElement | null;
  speedBtn: HTMLButtonElement;
  pauseBtn: HTMLButtonElement;
  drawerEl: HTMLElement | null;
  overlayHost: HTMLElement;
}

export class NullwallApp {
  private readonly root: HTMLElement;
  private readonly audio: SynthEngine;

  // fullRegistry knows all base + DLC definitions for Graceful Entitlement Fallback display;
  // activeRegistry only activates DLCs currently entitled on this platform.
  private readonly fullRegistry: ContentRegistry;
  private activeRegistry: ContentRegistry;

  private save: PlayerSaveData;
  private screen: 'hub' | 'battle' = 'hub';
  private hubTab: HubTab = 'deploy';
  private workshopSubTab: WorkshopSubTab = 'motherboard';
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
  private bloomIntensity = 1.0;
  private reducedMotion = false;
  private lang: LanguageCode = 'zh-TW';
  private colorblindPreset: ColorblindPreset = 'normal';
  private fontScalePct = 100;
  private photosensitivitySafeMode = false;
  private allyVfxOpacity = 1.0;
  private scanlinesEnabled = true;
  private leftHandedMobile = false;
  private clearAllConfirmUntilMs = 0;
  private clearAllConfirmTimer: ReturnType<typeof setTimeout> | null = null;
  private sellConfirmSkillId: string | null = null;
  private sellConfirmUntilMs = 0;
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

    // Restore persisted language & accessibility preferences
    this.lang = this.save.language ?? 'zh-TW';
    this.colorblindPreset = this.save.colorblindPreset ?? 'normal';
    this.fontScalePct = this.save.fontScalePct ?? 100;
    this.photosensitivitySafeMode = Boolean(this.save.photosensitivitySafeMode);
    if (this.photosensitivitySafeMode) {
      this.reducedMotion = true;
      this.screenShakeEnabled = false;
      this.scanlinesEnabled = false;
      this.bloomIntensity = 0.25;
    }

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.reducedMotion = true;
      }
    }
    try {
      this.onboardingDismissed = window.localStorage.getItem(ONBOARD_DISMISSED_KEY) === '1';
      this.leftHandedMobile = window.localStorage.getItem(LEFT_HAND_STORAGE_KEY) === '1';
    } catch {
      this.onboardingDismissed = false;
      this.leftHandedMobile = false;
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
    if (this.clearAllConfirmTimer) {
      clearTimeout(this.clearAllConfirmTimer);
      this.clearAllConfirmTimer = null;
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
    document.documentElement.setAttribute(
      'data-font-scale-lg',
      this.fontScalePct >= 125 ? 'true' : 'false'
    );
    this.renderer?.setOptions({
      colorblindPreset: this.colorblindPreset,
      allyVfxOpacity: this.allyVfxOpacity,
      bloomIntensity: this.bloomIntensity,
      scanlinesEnabled: this.scanlinesEnabled,
      screenShakeEnabled: this.screenShakeEnabled,
      reducedMotion: this.reducedMotion,
    });
  }

  private rerenderHubPreservingScroll(): void {
    const prevScroll = this.root.querySelector<HTMLElement>('.nw-hub-wrap')?.scrollTop ?? 0;
    this.renderHubScreen();
    const wrap = this.root.querySelector<HTMLElement>('.nw-hub-wrap');
    if (wrap) wrap.scrollTop = prevScroll;
  }

  private syncAllMuteButtons(): void {
    const muted = this.audio.getState().muted;
    const label = muted
      ? `🔇 ${t('settings.mute', this.lang)}`
      : `🔊 ${t('settings.audio_master', this.lang)}`;
    this.root
      .querySelectorAll<HTMLButtonElement>('[data-action="toggle-mute"], #nw-pause-mute')
      .forEach((b) => {
        b.textContent = label;
      });
  }

  private localizeReason(reason?: string): string {
    if (!reason) return '';
    if (reason.startsWith('err.')) return t(reason, this.lang);
    return reason;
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
    const locStage = getLocalizedStage(stage.id, this.lang);
    const boss = this.fullRegistry.getBoss(stage.bossId);
    const locBoss = boss ? getLocalizedBoss(boss.id, this.lang) : null;
    const palette = CVD_ELEMENT_PALETTES[this.colorblindPreset];

    const armorCards = stage.primaryArmors
      .map((armor) => {
        const intel = getArmorIntel(armor, this.lang);
        const weakHtml =
          intel.weaknesses.length > 0
            ? intel.weaknesses
                .map((el) => {
                  const lbl = getElementLabel(el, this.lang);
                  return `<span class="nw-tax-pill" style="border-color:${palette[el]};color:${palette[el]}">${ELEMENT_GLYPHS[el]} ${escapeHtml(lbl)} +35%</span>`;
                })
                .join('')
            : `<span class="nw-card-sub">${t('intel.none', this.lang)}</span>`;
        const resistHtml =
          intel.resistances.length > 0
            ? intel.resistances
                .map((el) => {
                  const lbl = getElementLabel(el, this.lang);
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
            <span>🔍 ${t('intel.title', this.lang)} — ${escapeHtml(locStage.name)}</span>
            <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="close-enemy-intel" aria-label="${t('hub.close', this.lang)}">✕</button>
          </div>
          <div class="nw-grid-2">${armorCards}</div>
          ${
            boss && locBoss
              ? `<div class="nw-card" style="border-color:var(--nw-danger);">
                  <div class="nw-card-head">
                    <div class="nw-card-title" style="color:var(--nw-danger);">${t('deploy.boss', this.lang)} // ${escapeHtml(locBoss.name)}</div>
                  </div>
                  <div class="nw-desc">${formatSemanticRichText(locBoss.description, this.colorblindPreset, false, this.lang)}</div>
                </div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  private renderAudioSlidersHtml(prefix: 'hub' | 'pause'): string {
    const audioState = this.audio.getState();
    const rows: Array<{ key: string; label: string; value: number; min?: number }> = [
      { key: 'master', label: t('settings.audio_master', this.lang), value: Math.round(audioState.masterVolume * 100) },
      { key: 'music', label: t('settings.audio_bgm', this.lang), value: Math.round(audioState.musicVolume * 100) },
      { key: 'combat-sfx', label: t('settings.audio_combat', this.lang), value: Math.round(audioState.combatSfxVolume * 100) },
      { key: 'alerts-sfx', label: t('settings.audio_alert', this.lang), value: Math.round(audioState.alertsVolume * 100) },
      { key: 'ui-sfx', label: t('settings.audio_ui', this.lang), value: Math.round(audioState.uiSfxVolume * 100) },
      { key: 'bloom', label: t('settings.bloom', this.lang), value: Math.round(this.bloomIntensity * 100) },
      {
        key: 'ally-vfx',
        label: this.lang === 'zh-TW' ? '我方特效不透明度' : 'Ally VFX Opacity',
        value: Math.round(this.allyVfxOpacity * 100),
        min: 25,
      },
    ];
    return rows
      .map(
        (r) => `
        <div class="nw-slider-row">
          <span style="min-width:116px;">${escapeHtml(r.label)}</span>
          <input type="range" min="${r.min ?? 0}" max="100" value="${r.value}" class="nw-slider" data-slider="${prefix}-${r.key}" />
          <span style="min-width:40px;text-align:right;" data-slider-val="${prefix}-${r.key}">${r.value}%</span>
        </div>
      `
      )
      .join('');
  }

  private bindAudioSliders(container: ParentNode, prefix: 'hub' | 'pause'): void {
    const bind = (key: string, onVal: (v: number) => void): void => {
      const input = container.querySelector<HTMLInputElement>(`[data-slider="${prefix}-${key}"]`);
      input?.addEventListener('input', (e) => {
        const val = Number((e.target as HTMLInputElement).value);
        onVal(val);
        const lbl = container.querySelector(`[data-slider-val="${prefix}-${key}"]`);
        if (lbl) lbl.textContent = `${val}%`;
      });
    };
    bind('master', (v) => this.audio.setMasterVolume(v / 100));
    bind('music', (v) => this.audio.setMusicVolume(v / 100));
    bind('combat-sfx', (v) => this.audio.setCombatSfxVolume(v / 100));
    bind('alerts-sfx', (v) => this.audio.setAlertsVolume(v / 100));
    bind('ui-sfx', (v) => this.audio.setUiSfxVolume(v / 100));
    bind('bloom', (v) => {
      this.bloomIntensity = v / 100;
      this.applyAccessibilityToDocument();
    });
    bind('ally-vfx', (v) => {
      this.allyVfxOpacity = v / 100;
      this.applyAccessibilityToDocument();
    });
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
    const muteLabel = audioState.muted
      ? `🔇 ${t('settings.mute', this.lang)}`
      : `🔊 ${t('settings.audio_master', this.lang)}`;
    const langBtnLabel = this.lang === 'zh-TW' ? '🌐 繁體中文' : '🌐 EN';

    return `
      <header class="nw-topbar">
        <div class="nw-brand">
          <span class="nw-logo-sm">NULLWALL</span>
          <span class="nw-currency-pill" title="${t('firmware.ne', this.lang)}">
            <span style="color:var(--nw-accent)">⚡</span> ${this.save.neuralEnergy} ${t('firmware.ne', this.lang)}
          </span>
          <span class="nw-currency-pill" title="${t('firmware.flux', this.lang)}">
            <span style="color:var(--nw-accent-2)">◆</span> ${this.save.siliconFlux} ${t('firmware.flux', this.lang)}
          </span>
        </div>
        <div class="nw-topbar-controls">
          <div class="nw-seg-group" role="group" aria-label="${t('settings.layout', this.lang)}">
            <button class="nw-seg-btn ${lm === 'auto' ? 'active' : ''}" data-action="layout" data-layout="auto">${t('settings.layout.auto', this.lang)}</button>
            <button class="nw-seg-btn ${lm === 'pc_landscape' ? 'active' : ''}" data-action="layout" data-layout="pc_landscape">${t('settings.layout.pc_landscape', this.lang)}</button>
            <button class="nw-seg-btn ${lm === 'mobile_portrait' ? 'active' : ''}" data-action="layout" data-layout="mobile_portrait">${t('settings.layout.mobile_portrait', this.lang)}</button>
          </div>
          <button class="nw-btn nw-btn-ghost nw-btn-sm" data-action="toggle-lang" title="${t('settings.language', this.lang)}">
            ${langBtnLabel}
          </button>
          <button class="nw-btn nw-btn-ghost nw-btn-sm" data-action="toggle-mute">
            ${muteLabel}
          </button>
          ${
            this.screen === 'battle'
              ? `<button class="nw-btn nw-btn-danger nw-btn-sm" data-action="return-hub">✕ ${t('summary.hub', this.lang)}</button>`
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
            <div class="nw-manifesto-bar">
              <span>✦ ${t('hub.manifesto', this.lang)}</span>
            </div>

            <nav class="nw-nav-tabs">
              <button class="nw-nav-tab ${this.hubTab === 'deploy' ? 'active' : ''}" data-action="hub-tab" data-tab="deploy">${t('hub.tab.deploy', this.lang)}</button>
              <button class="nw-nav-tab ${this.hubTab === 'cores' ? 'active' : ''}" data-action="hub-tab" data-tab="cores">${t('hub.tab.cores', this.lang)}</button>
              <button class="nw-nav-tab ${this.hubTab === 'workshop' ? 'active' : ''}" data-action="hub-tab" data-tab="workshop">${t('hub.tab.loadout', this.lang)}</button>
              <button class="nw-nav-tab ${this.hubTab === 'store' ? 'active' : ''}" data-action="hub-tab" data-tab="store">${t('hub.tab.system', this.lang)}</button>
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
    const locCore = getLocalizedCore(activeCoreId, this.lang);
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
            ${t('deploy.sector', this.lang)} 0${sec}${sec === 6 ? ' (DLC 1)' : ''}
          </button>`
        )
        .join('');

      const stageButtons = sectorStages
        .map((st) => {
          const cleared = this.save.clearedStageIds.includes(st.id);
          const locSt = getLocalizedStage(st.id, this.lang);
          const stageSubtitle = locSt.name.replace(/^\d+-\d+\s+/, '');
          return `
            <button class="nw-stage-btn ${this.selectedStageId === st.id ? 'active' : ''} ${cleared ? 'cleared' : ''}"
                    data-action="select-stage" data-stage="${st.id}">
              <strong>${st.sector}-${st.stageInSector} ${cleared ? '✓' : ''}</strong>
              <span style="color:var(--nw-text-dim)">${escapeHtml(stageSubtitle)}</span>
              <span style="color:var(--nw-accent)">${st.totalWaves} ${t('deploy.waves', this.lang)}</span>
            </button>
          `;
        })
        .join('');

      const locSelectedStage = selectedStage ? getLocalizedStage(selectedStage.id, this.lang) : null;
      const locBoss = selectedStage ? getLocalizedBoss(selectedStage.bossId, this.lang) : null;

      // Single-source-of-truth: detail card does NOT repeat stage name or wave count (already on active stage button)
      modePanelHtml = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${sectorTabs}</div>
        <div class="nw-stage-grid">${stageButtons}</div>
        ${
          selectedStage && locSelectedStage
            ? `<div class="nw-card" style="margin-top:12px;">
                <div class="nw-card-head">
                  <div class="nw-card-sub">
                    ${escapeHtml(getLocalizedSectorName(selectedStage.sector, this.lang))} · ${t('deploy.boss', this.lang)}: <strong style="color:var(--nw-text)">${escapeHtml(locBoss?.name ?? selectedStage.bossId)}</strong>
                  </div>
                  <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="open-enemy-intel" data-stage="${selectedStage.id}">🔍 ${t('deploy.intel', this.lang)}</button>
                </div>
                <div class="nw-desc"><strong>${t('deploy.mutator', this.lang)}:</strong> ${formatSemanticRichText(locSelectedStage.mutatorDesc, this.colorblindPreset, false, this.lang)}</div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;">
                  <span class="nw-card-sub">${t('deploy.threat', this.lang)}:</span>
                  ${[0, 1, 2, 3, 4, 5]
                    .map(
                      (lv) => `<button class="nw-btn nw-btn-sm ${this.selectedThreatLevel === lv ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-threat" data-threat="${lv}">Lv.${lv}</button>`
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
          <div class="nw-card-title">${t('deploy.mode.endless', this.lang)}</div>
          <div class="nw-desc">${
            this.lang === 'zh-TW'
              ? '無限波次遞增挑戰，每 10 波輪換子網詞綴，無體力限制測試極限連攜構築。'
              : 'Infinite wave escalation with rotating Subnet Mutators every 10 waves and zero stamina limits.'
          }</div>
          <div class="nw-currency-pill" style="align-self:flex-start;">
            ${t('deploy.endless_best', this.lang)}: <strong style="color:var(--nw-accent)">${this.save.highestEndlessWave}</strong>
          </div>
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
                <td>${escapeHtml(getLocalizedCore(entry.coreId, this.lang).name)}</td>
                <td>${entry.wave}</td>
                <td style="color:var(--nw-accent);font-weight:700">${entry.score.toLocaleString()}</td>
              </tr>`
              )
              .join('')
          : `<tr><td colspan="5" style="color:var(--nw-text-dim);text-align:center;">${
              this.lang === 'zh-TW' ? '此榜單尚無挑戰紀錄' : 'No runs recorded yet on this leaderboard.'
            }</td></tr>`;

      modePanelHtml = `
        <div class="nw-card">
          <div class="nw-card-head">
            <div class="nw-card-title">${dateKey}</div>
            <div class="nw-seg-group">
              <button class="nw-seg-btn ${this.dailyLeaderboardTab === 'base' ? 'active' : ''}" data-action="daily-tab" data-dtab="base">${t('deploy.mode.daily_base', this.lang)}</button>
              <button class="nw-seg-btn ${this.dailyLeaderboardTab === 'open' ? 'active' : ''}" data-action="daily-tab" data-dtab="open">${t('deploy.mode.daily_open', this.lang)}</button>
            </div>
          </div>
          <div class="nw-desc">
            ${
              this.dailyLeaderboardTab === 'base'
                ? t('deploy.daily_base_note', this.lang)
                : t('deploy.daily_open_note', this.lang)
            }
          </div>
          <table class="nw-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${this.lang === 'zh-TW' ? '日期' : 'Date'}</th>
                <th>${t('hub.cores', this.lang)}</th>
                <th>${t('hud.wave', this.lang)}</th>
                <th>${this.lang === 'zh-TW' ? '分數' : 'Score'}</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    } else {
      // Single-source-of-truth: Boss Rush lock shown only on Launch button, not repeated here
      modePanelHtml = `
        <div class="nw-card">
          <div class="nw-card-title">${t('deploy.mode.boss_rush', this.lang)}</div>
          <div class="nw-desc">${
            this.lang === 'zh-TW'
              ? '連續迎戰全戰區幾何首領與極寒利維坦，搭配高速波次商店經濟。'
              : 'Back-to-back geometric sector bosses including Cryogenic Leviathan with accelerated shop economy.'
          }</div>
        </div>
      `;
    }

    const canLaunch = this.selectedMode !== 'boss_rush' || dlc1On;
    const changeLabel = this.lang === 'zh-TW' ? '更換' : 'Change';
    const editLabel = this.lang === 'zh-TW' ? '編輯' : 'Edit';

    return `
      <div class="nw-grid-2">
        <section class="nw-panel">
          <div class="nw-panel-title">
            <span>${t('deploy.mode', this.lang)}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'campaign' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="campaign">${t('deploy.mode.campaign', this.lang)}</button>
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'endless' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="endless">${t('deploy.mode.endless', this.lang)}</button>
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'daily_base' || this.selectedMode === 'daily_open' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="${this.dailyLeaderboardTab === 'base' ? 'daily_base' : 'daily_open'}">${this.lang === 'zh-TW' ? '每日挑戰' : 'Daily'}</button>
              <button class="nw-btn nw-btn-sm ${this.selectedMode === 'boss_rush' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-mode" data-mode="boss_rush">${t('deploy.mode.boss_rush', this.lang)}</button>
            </div>
          </div>
          ${modePanelHtml}
        </section>

        <section class="nw-panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
          <div>
            <div class="nw-panel-title"><span>${this.lang === 'zh-TW' ? '當前出擊配置' : 'Active Loadout'}</span></div>
            <div class="nw-card" style="margin-bottom:10px;">
              <div class="nw-card-head">
                <div>
                  <div class="nw-card-title">${escapeHtml(locCore.name)}</div>
                  <div class="nw-card-sub">${escapeHtml(locCore.subtitle)}</div>
                </div>
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="hub-tab" data-tab="cores">${changeLabel}</button>
              </div>
              <div class="nw-rule-pos">+ ${formatSemanticRichText(locCore.positiveRule, this.colorblindPreset, false, this.lang)}</div>
              <div class="nw-rule-neg">- ${formatSemanticRichText(locCore.negativeConstraint, this.colorblindPreset, true, this.lang)}</div>
            </div>
            <div class="nw-card">
              <div class="nw-card-head">
                <div class="nw-card-title">${t('hub.subtab.chips', this.lang)} &amp; ${t('hub.subtab.firmware', this.lang)}</div>
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="hub-tab" data-tab="workshop">${editLabel}</button>
              </div>
              <div class="nw-desc">${t('chips.equipped_count', this.lang)}: <strong>${activeChips.length}</strong> · ${t('chips.capacity', this.lang)}: <strong>${usedTB} / ${fw.maxComputeTB} TB</strong></div>
              <div class="nw-desc">${t('firmware.cap_note', this.lang)}: <strong>+${((fw.atkPct + fw.hpPct) * 100).toFixed(1)}% / +${(FIRMWARE_MAX_STAT_BOOST * 100).toFixed(0)}%</strong></div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="nw-btn nw-btn-primary" style="min-height:52px;font-size:0.9375rem;" data-action="launch-run" ${canLaunch ? '' : 'disabled'}>
              ${canLaunch ? `▶ ${t('deploy.start', this.lang)}` : `🔒 ${t('cores.dlc_locked', this.lang)}`}
            </button>
            <button class="nw-btn nw-btn-ghost" data-action="open-build-inspector">
              ⌘ ${t('hub.build_inspector', this.lang)}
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
        const isSelected = this.selectedCoreId === core.id;
        const isPreservedFallback = lockedCoreIds.includes(core.id);
        const locCore = getLocalizedCore(core.id, this.lang);

        let actionBtn = '';
        if (!dlcEntitled) {
          const lockTxt = isPreservedFallback
            ? this.lang === 'zh-TW'
              ? '存檔保留 — 啟用 DLC 1'
              : 'Saved — Enable DLC 1'
            : t('cores.dlc_locked', this.lang);
          actionBtn = `<button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="hub-tab" data-tab="store">🔒 ${lockTxt}</button>`;
        } else if (isSelected) {
          actionBtn = `<button class="nw-btn nw-btn-sm nw-btn-primary" disabled>✓ ${t('cores.selected', this.lang)}</button>`;
        } else {
          actionBtn = `<button class="nw-btn nw-btn-sm" data-action="select-core" data-core="${core.id}">${t('cores.select', this.lang)}</button>`;
        }

        // Single-source-of-truth: DLC lock shown only in bottom action button; single Overdrive line
        const topBadge =
          isDlc && dlcEntitled
            ? `<span class="nw-tag nw-badge-dlc">DLC 1</span>`
            : !isDlc
              ? `<span class="nw-tag nw-badge-ok">${this.lang === 'zh-TW' ? '基礎' : 'Base'}</span>`
              : '';

        return `
          <div class="nw-card ${isSelected ? 'selected' : ''}">
            <div class="nw-card-head">
              <div>
                <div class="nw-card-title">${escapeHtml(locCore.name)}</div>
                <div class="nw-card-sub">${escapeHtml(locCore.subtitle)} · ${t('cores.aux_slots', this.lang)}: ${core.maxAuxSlots}</div>
              </div>
              ${topBadge}
            </div>
            <div class="nw-desc"><strong>${t('cores.primary', this.lang)}:</strong> ${escapeHtml(formatSkillBadge(core.primaryWeaponId, this.lang))}</div>
            ${this.renderSkillTaxonomyHtml(core.primaryWeaponId)}
            <div class="nw-rule-pos">+ ${formatSemanticRichText(locCore.positiveRule, this.colorblindPreset, false, this.lang)}</div>
            <div class="nw-rule-neg">- ${formatSemanticRichText(locCore.negativeConstraint, this.colorblindPreset, true, this.lang)}</div>
            <div class="nw-desc"><strong>${t('cores.overdrive', this.lang)}:</strong> ${escapeHtml(locCore.overdriveName)} — ${formatSemanticRichText(locCore.overdriveDesc, this.colorblindPreset, false, this.lang)}</div>
            <div style="margin-top:auto;padding-top:6px;display:flex;justify-content:flex-end;">${actionBtn}</div>
          </div>
        `;
      })
      .join('');

    return `
      <section class="nw-panel">
        <div class="nw-panel-title">
          <span>${t('hub.cores', this.lang)} (${allCores.length})</span>
          <span class="nw-card-sub">${this.lang === 'zh-TW' ? '正向強化 (+) × 負面代價 (-)' : 'Positive Bonus (+) × Tradeoff (-)'}</span>
        </div>
        <div class="nw-grid-3">${cards}</div>
      </section>
    `;
  }

  private renderWorkshopTab(activeChips: string[], lockedChipIds: string[]): string {
    const fw = computeFirmwareBonuses(this.save.firmwareLevels);
    const totalStatPct = (fw.atkPct + fw.hpPct) * 100;
    const capPct = FIRMWARE_MAX_STAT_BOOST * 100;

    // Single-source-of-truth: sub-tab buttons show pure names only (no duplicate TB or % cap)
    const subHeader = `
      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
        <button class="nw-btn ${this.workshopSubTab === 'motherboard' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="workshop-sub" data-sub="motherboard">
          ${t('hub.subtab.chips', this.lang)}
        </button>
        <button class="nw-btn ${this.workshopSubTab === 'firmware' ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="workshop-sub" data-sub="firmware">
          ${t('hub.subtab.firmware', this.lang)}
        </button>
      </div>
    `;

    if (this.workshopSubTab === 'motherboard') {
      const usedTB = computeUsedComputeTB(activeChips, (id) => this.activeRegistry.getChip(id));

      // Spec v1.3: 12 banks x 2 pins = 24 x 1-TB LED pins wired to .nw-pcb-rack
      const banksHtml = Array.from({ length: Math.ceil(CHIP_MOTHERBOARD_MAX_TB / 2) }, (_, bankIdx) => {
        const pinA = bankIdx * 2 + 1;
        const pinB = bankIdx * 2 + 2;
        const renderPin = (pinNum: number): string => {
          const locked = pinNum > fw.maxComputeTB;
          const used = !locked && pinNum <= usedTB;
          const cls = locked ? 'locked' : used ? 'used' : '';
          const tip = locked
            ? `${pinNum} TB (${t('cores.locked', this.lang)})`
            : `${pinNum} TB`;
          return `<span class="nw-pcb-pin ${cls}" title="${escapeHtml(tip)}"></span>`;
        };
        return `<div class="nw-pcb-bank">${renderPin(pinA)}${renderPin(pinB)}</div>`;
      }).join('');

      // Active equipped summary pills
      const uniqueActiveIds = Array.from(new Set(activeChips));
      const activeSummaryHtml =
        uniqueActiveIds.length > 0
          ? uniqueActiveIds
              .map((id) => {
                const c = this.activeRegistry.getChip(id);
                const cnt = countEquippedChip(activeChips, id);
                if (!c) return '';
                const locChip = getLocalizedChip(c.id, this.lang, c.socket, c.rarity);
                return `<span class="nw-tag" style="border-color:var(--nw-accent);color:var(--nw-text)">${escapeHtml(locChip.name)} ×${cnt}</span>`;
              })
              .join('')
          : `<span class="nw-card-sub">${this.lang === 'zh-TW' ? '尚未裝載插件' : 'No chips equipped'}</span>`;

      const allChips = this.fullRegistry.getAllChips();

      const chipCards = allChips
        .map((chip: AdaptiveChipDef) => {
          const isDlc = Boolean(chip.dlcId);
          const dlcEntitled = !isDlc || this.save.entitlements.cryogenicProtocol;
          const owned = this.save.unlockedChipIds.includes(chip.id);
          const equippedCount = countEquippedChip(activeChips, chip.id);
          const isFallbackLocked = lockedChipIds.includes(chip.id);
          const locChip = getLocalizedChip(chip.id, this.lang, chip.socket, chip.rarity);

          let actions = '';
          if (!dlcEntitled) {
            const lockTxt = isFallbackLocked
              ? this.lang === 'zh-TW'
                ? '存檔保留 (DLC 1)'
                : 'Saved (DLC 1)'
              : t('cores.dlc_locked', this.lang);
            actions = `<span class="nw-tag nw-badge-locked">${lockTxt}</span>`;
          } else if (!owned) {
            const canAfford = this.save.siliconFlux >= chip.craftCostFlux;
            actions = `<button class="nw-btn nw-btn-sm nw-btn-accent2" data-action="craft-chip" data-chip="${chip.id}" ${canAfford ? '' : 'disabled'}>${t('chips.craft', this.lang)} (${chip.craftCostFlux} ${t('firmware.flux', this.lang)})</button>`;
          } else {
            const check = canEquipChip(
              activeChips,
              chip.id,
              (id) => this.activeRegistry.getChip(id),
              fw.maxComputeTB,
              false,
              this.lang
            );
            const salvageVal = salvageChip(chip.id, (id) => this.activeRegistry.getChip(id));
            actions = `
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="unequip-chip" data-chip="${chip.id}" ${equippedCount > 0 ? '' : 'disabled'} aria-label="${t('chips.unequip', this.lang)}">-</button>
                <span class="nw-tag" style="min-width:44px;text-align:center;color:var(--nw-gold);border-color:var(--nw-gold)">×${equippedCount}</span>
                <button class="nw-btn nw-btn-sm nw-btn-primary" data-action="equip-chip" data-chip="${chip.id}" ${check.ok ? '' : 'disabled'} title="${escapeHtml(this.localizeReason(check.reason))}" aria-label="${t('chips.equip', this.lang)}">+</button>
                <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="salvage-chip" data-chip="${chip.id}">${t('chips.salvage', this.lang)} +${salvageVal}</button>
              </div>
            `;
          }

          // Single-source-of-truth: TB shown ONLY in top-right badge; DLC 1 shown at most once
          const subParts: string[] = [locChip.rarityLabel];
          if (isDlc && dlcEntitled) subParts.push('DLC 1');

          return `
            <div class="nw-card rarity-${chip.rarity} ${equippedCount > 0 ? 'selected' : ''}">
              <div class="nw-card-head">
                <div>
                  <div class="nw-card-title">${escapeHtml(locChip.name)}</div>
                  <div class="nw-card-sub">${escapeHtml(subParts.join(' · '))}</div>
                </div>
                <span class="nw-tag">${chip.computeCostTB} TB</span>
              </div>
              <div class="nw-desc">${formatSemanticRichText(locChip.description, this.colorblindPreset, false, this.lang)}</div>
              <div style="margin-top:auto;padding-top:6px;">${actions}</div>
            </div>
          `;
        })
        .join('');

      const clearAllPending = Date.now() < this.clearAllConfirmUntilMs;
      const clearAllLabel = clearAllPending
        ? this.lang === 'zh-TW'
          ? '確認清除？'
          : 'Confirm Clear?'
        : this.lang === 'zh-TW'
          ? '一鍵清除'
          : 'Clear All';

      return `
        <section class="nw-panel">
          ${subHeader}
          <div class="nw-panel-title">
            <span>${t('chips.pcb_rack', this.lang)} · ${t('chips.duplicate_ok', this.lang)}</span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span>${usedTB} / ${fw.maxComputeTB} TB</span>
              <button class="nw-btn nw-btn-sm ${clearAllPending ? 'nw-btn-danger' : 'nw-btn-ghost'}" data-action="clear-all-chips" ${activeChips.length > 0 ? '' : 'disabled'}>${clearAllLabel}</button>
            </div>
          </div>
          <div class="nw-pcb-rack">${banksHtml}</div>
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
          `<button class="nw-btn nw-btn-sm ${this.selectedFirmwareBranch === b ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="fw-branch" data-branch="${b}">${escapeHtml(getLocalizedFirmwareBranch(b, this.lang))}</button>`
      )
      .join('');

    const nodes = FIRMWARE_TREE.filter((n) => n.branch === this.selectedFirmwareBranch);
    const nodeCards = nodes
      .map((node) => {
        const lvl = this.save.firmwareLevels[node.id] ?? 0;
        const maxed = lvl >= node.maxLevel;
        const canAfford = this.save.neuralEnergy >= node.costPerLevel;
        const locFw = getLocalizedFirmware(node.id, this.lang, node.branch);
        return `
          <div class="nw-card ${maxed ? 'selected' : ''}">
            <div class="nw-card-head">
              <div class="nw-card-title">${escapeHtml(locFw.name)}</div>
              <span class="nw-tag ${maxed ? 'nw-badge-ok' : ''}">${lvl}/${node.maxLevel}</span>
            </div>
            <div class="nw-desc">${formatSemanticRichText(locFw.description, this.colorblindPreset, false, this.lang)}</div>
            <div style="margin-top:auto;padding-top:6px;">
              ${
                maxed
                  ? `<button class="nw-btn nw-btn-sm nw-btn-ghost" disabled>✓ ${t('firmware.maxed', this.lang)}</button>`
                  : `<button class="nw-btn nw-btn-sm nw-btn-primary" data-action="buy-firmware" data-node="${node.id}" ${canAfford ? '' : 'disabled'}>${t('firmware.upgrade', this.lang)} (${node.costPerLevel} ${t('firmware.ne', this.lang)})</button>`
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
          <span>${t('firmware.cap_note', this.lang)}</span>
          <span>+${totalStatPct.toFixed(1)}% / +${capPct.toFixed(0)}%</span>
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
    const onLabel = t('settings.on', this.lang);
    const offLabel = t('settings.off', this.lang);

    return `
      <section class="nw-panel">
        <div class="nw-panel-title">
          <span>${t('hub.subtab.store', this.lang)}</span>
          <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="restore-purchases">
            ↻ ${this.lang === 'zh-TW' ? '恢復購買' : 'Restore Purchases'}
          </button>
        </div>
        <div class="nw-desc" style="margin-bottom:12px;">${t('store.sandbox_note', this.lang)}</div>
        <div class="nw-grid-2">
          <div class="nw-card ${dlc1 ? 'selected' : ''}">
            <div class="nw-card-head">
              <div class="nw-card-title">${t('store.dlc_cryo', this.lang)}</div>
              <span class="nw-tag ${dlc1 ? 'nw-badge-ok' : 'nw-badge-dlc'}">${dlc1 ? t('store.owned', this.lang) : t('cores.locked', this.lang)}</span>
            </div>
            <div class="nw-desc">${t('store.dlc_cryo_desc', this.lang)}</div>
            ${
              !dlc1 && (lockedCoreIds.length > 0 || lockedChipIds.length > 0)
                ? `<div class="nw-rule-pos">✓ ${
                    this.lang === 'zh-TW'
                      ? `已安全保留 ${lockedCoreIds.length} 台核心與 ${lockedChipIds.length} 枚晶片於存檔中`
                      : `Preserved ${lockedCoreIds.length} Core(s) and ${lockedChipIds.length} Chip(s) in save`
                  }</div>`
                : ''
            }
            <button class="nw-btn ${dlc1 ? 'nw-btn-danger' : 'nw-btn-primary'}" data-action="toggle-dlc1">
              ${dlc1 ? t('store.disable', this.lang) : `${t('store.unlock', this.lang)} (${escapeHtml(priceDlc1)})`}
            </button>
          </div>

          <div class="nw-card ${supporter ? 'selected' : ''}">
            <div class="nw-card-head">
              <div class="nw-card-title">${t('store.supporter', this.lang)}</div>
              <span class="nw-tag ${supporter ? 'nw-badge-ok' : ''}">${supporter ? t('store.owned', this.lang) : t('cores.locked', this.lang)}</span>
            </div>
            <div class="nw-desc">${t('store.supporter_desc', this.lang)}</div>
            <button class="nw-btn ${supporter ? 'nw-btn-ghost' : 'nw-btn-accent2'}" data-action="toggle-supporter">
              ${supporter ? t('store.disable', this.lang) : `${t('store.unlock', this.lang)} (${escapeHtml(priceSupporter)})`}
            </button>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
              ${(['cyber_neon', 'retro_crt', 'outrun_sunset'] as const)
                .map((th) => {
                  const locked = th !== 'cyber_neon' && !supporter;
                  const label = t(`settings.theme.${th}`, this.lang);
                  return `<button class="nw-btn nw-btn-sm ${currentTheme === th ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="select-theme" data-theme-id="${th}" ${locked ? 'disabled' : ''}>${locked ? '🔒 ' : ''}${escapeHtml(label)}</button>`;
                })
                .join('')}
            </div>
          </div>
        </div>

        <div class="nw-card" style="margin-top:14px;">
          <div class="nw-card-head">
            <div class="nw-card-title">${t('hub.subtab.settings', this.lang)}</div>
            <button class="nw-btn nw-btn-sm ${this.photosensitivitySafeMode ? 'nw-btn-primary' : 'nw-btn-danger'}" data-action="toggle-photosafe">
              ${t('settings.photosafe', this.lang)}: ${this.photosensitivitySafeMode ? onLabel : offLabel}
            </button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="nw-card-sub">${t('settings.cvd', this.lang)}:</span>
            ${(['normal', 'protanopia', 'deuteranopia', 'tritanopia'] as const)
              .map(
                (p) =>
                  `<button class="nw-btn nw-btn-sm ${this.colorblindPreset === p ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="set-cvd" data-cvd="${p}">${t(`settings.cvd.${p}`, this.lang)}</button>`
              )
              .join('')}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="nw-card-sub">${t('settings.font_scale', this.lang)}:</span>
            ${([100, 115, 125, 150] as const)
              .map(
                (pct) =>
                  `<button class="nw-btn nw-btn-sm ${this.fontScalePct === pct ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="set-font-scale" data-scale="${pct}">${pct}%</button>`
              )
              .join('')}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="nw-card-sub">${t('settings.handedness', this.lang)}:</span>
            <button class="nw-btn nw-btn-sm ${!this.leftHandedMobile ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="set-hand" data-hand="right">${t('settings.hand.right', this.lang)}</button>
            <button class="nw-btn nw-btn-sm ${this.leftHandedMobile ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="set-hand" data-hand="left">${t('settings.hand.left', this.lang)}</button>
          </div>
          ${this.renderAudioSlidersHtml('hub')}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
            <button class="nw-btn nw-btn-sm ${audioState.monoAudio ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-mono">${this.lang === 'zh-TW' ? '單聲道' : 'Mono Audio'}: ${audioState.monoAudio ? onLabel : offLabel}</button>
            <button class="nw-btn nw-btn-sm ${audioState.nightMode ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-night">${this.lang === 'zh-TW' ? '夜間壓縮' : 'Night Mode'}: ${audioState.nightMode ? onLabel : offLabel}</button>
            <button class="nw-btn nw-btn-sm ${this.scanlinesEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-scanlines">${this.lang === 'zh-TW' ? '掃描線' : 'Scanlines'}: ${this.scanlinesEnabled ? onLabel : offLabel}</button>
            <button class="nw-btn nw-btn-sm ${this.screenShakeEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-shake">${t('settings.screen_shake', this.lang)}: ${this.screenShakeEnabled ? onLabel : offLabel}</button>
            <button class="nw-btn nw-btn-sm ${this.reducedMotion ? 'nw-btn-primary' : 'nw-btn-ghost'}" data-action="toggle-reduced-motion">${this.lang === 'zh-TW' ? '減少動態' : 'Reduced Motion'}: ${this.reducedMotion ? onLabel : offLabel}</button>
            ${
              isDev
                ? `<button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="qa-grant">${this.lang === 'zh-TW' ? '開發測試 +500 資源' : 'Dev QA +500'}</button>`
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
      const locCore = getLocalizedCore(res.coreId, this.lang);
      const stage = this.fullRegistry.getStage(res.stageId);
      const locStage = stage ? getLocalizedStage(stage.id, this.lang) : null;
      const skillsHtml = res.skills
        .map((sk) => {
          const locSk = getLocalizedSkill(sk.id, this.lang);
          return `<span class="nw-tag">${escapeHtml(locSk.badge)} Lv.${sk.level}</span>`;
        })
        .join('');
      const combosHtml =
        res.combos.length > 0
          ? res.combos
              .map((cid) => `<span class="nw-tag" style="color:var(--nw-gold);border-color:var(--nw-gold)">✦ ${escapeHtml(getLocalizedCombo(cid, this.lang).name)}</span>`)
              .join('')
          : `<span class="nw-card-sub">${t('inspector.empty', this.lang)}</span>`;
      const chipsHtml =
        res.chipIds.length > 0
          ? res.chipIds
              .map((hid) => `<span class="nw-tag">${escapeHtml(getLocalizedChip(hid, this.lang).name)}</span>`)
              .join('')
          : `<span class="nw-card-sub">${t('inspector.empty', this.lang)}</span>`;

      previewHtml = `
        <div class="nw-card">
          <div class="nw-card-head">
            <div>
              <div class="nw-card-title">${escapeHtml(locCore.name)}</div>
              <div class="nw-card-sub">${t('inspector.stage', this.lang)}: ${stage && locStage ? escapeHtml(locStage.name) : res.stageId}</div>
            </div>
            <button class="nw-btn nw-btn-sm nw-btn-primary" data-action="apply-build-code">${t('inspector.apply', this.lang)}</button>
          </div>
          <div class="nw-card-sub">${t('inspector.skills', this.lang)}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${skillsHtml}</div>
          <div class="nw-card-sub">${t('inspector.combos', this.lang)}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${combosHtml}</div>
          <div class="nw-card-sub">${t('inspector.chips', this.lang)}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">${chipsHtml}</div>
        </div>
      `;
    }

    return `
      <div class="nw-overlay" data-action="close-inspector-backdrop">
        <div class="nw-modal" style="max-width:560px;">
          <div class="nw-panel-title" style="margin-bottom:0;">
            <span>${t('inspector.title', this.lang)}</span>
            <button class="nw-btn nw-btn-sm nw-btn-ghost" data-action="close-build-inspector" aria-label="${t('hub.close', this.lang)}">✕</button>
          </div>
          <div style="display:flex;gap:8px;">
            <input type="text" class="nw-input" id="nw-build-code-input" placeholder="${escapeHtml(t('inspector.placeholder', this.lang))}" value="${escapeHtml(this.inspectedBuildInput)}" />
            <button class="nw-btn nw-btn-primary" data-action="decode-build-code">${t('inspector.inspect', this.lang)}</button>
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
      const coreLabel = getLocalizedCore(activeCoreId, this.lang).name;
      const modeLabel = t(isDailyBase ? 'deploy.mode.daily_base' : 'deploy.mode.daily_open', this.lang);
      dailyToastMsg = `${modeLabel}: ${coreLabel}`;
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
    this.engine.setLanguage(this.lang);
    this.paused = false;
    this.audio.setPaused(false);
    this.gameSpeed = 1;
    this.lastRenderedPhase = null;
    this.runRewardsClaimed = false;
    this.mobileDrawerOpen = false;
    this.sellConfirmSkillId = null;
    this.sellConfirmUntilMs = 0;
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
    const guideText =
      this.lang === 'zh-TW'
        ? isMobile
          ? '點擊敵軍鎖定集火 · 底部觸發超載與模組 · 波次商店自由轉型'
          : '點擊敵軍集火 · [Space] 超載 · [1/2/3] 防線模組 · 波次商店自由構築'
        : isMobile
          ? 'Tap enemy to Focus · Trigger Overdrive & Hardpoints below · Pivot in Shop'
          : 'Click enemy to Focus · [Space] Overdrive · [1/2/3] Hardpoints · Pivot in Shop';
    const gotItLabel = this.lang === 'zh-TW' ? '了解' : 'Got It';

    const battleHtml = isMobile
      ? `
        <div class="nw-battle-host">
          <div class="nw-battle-mobile-frame">
            <div class="nw-mobile-top">
              <div>
                <strong id="nw-wave">1/20</strong> · <span id="nw-timer">00s</span>
              </div>
              <div style="color:var(--nw-gold);font-weight:700" id="nw-shards">◆ 0</div>
              <div style="display:flex;gap:4px;">
                <button class="nw-mobile-icon-btn" id="nw-drawer-btn" title="${t('hud.dps_panel', this.lang)}">${t('hud.dps', this.lang)}</button>
                <button class="nw-mobile-icon-btn" id="nw-speed-btn">${this.gameSpeed}x</button>
                <button class="nw-mobile-icon-btn" id="nw-pause-btn" aria-label="${t('hud.pause', this.lang)}">⏸</button>
              </div>
            </div>

            <div class="nw-mobile-drawer nw-hidden" id="nw-mobile-drawer">
              <div class="nw-widget-title"><span>${t('hud.dps_panel', this.lang)}</span></div>
              <div id="nw-dps-list"></div>
              <div class="nw-widget-title"><span>${t('shop.synergy', this.lang)} &amp; ${t('shop.combo', this.lang)}</span></div>
              <div id="nw-synergy-list" class="nw-synergy-list"></div>
              <div id="nw-combo-list" class="nw-synergy-list"></div>
            </div>

            <div class="nw-canvas-stage">
              <canvas id="nw-canvas" class="nw-canvas"></canvas>
              ${
                !this.onboardingDismissed
                  ? `<div class="nw-onboard-banner" id="nw-onboard-banner">
                      <span>${escapeHtml(guideText)}</span>
                      <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-dismiss-onboard">${gotItLabel}</button>
                    </div>`
                  : ''
              }
              <div id="nw-overlay-host"></div>
            </div>

            <div class="nw-mobile-skill-strip" id="nw-mobile-skill-strip"></div>

            <div class="nw-mobile-thumb-deck">
              <div style="display:flex;justify-content:space-between;font-family:var(--nw-font-mono);font-size:0.75rem;">
                <span>${t('hud.hp', this.lang)}</span>
                <span id="nw-hp-text">1000 / 1000</span>
              </div>
              <div class="nw-progress-track" style="height:8px;">
                <div class="nw-progress-fill" id="nw-hp-fill" style="width:100%"></div>
              </div>
              <div class="nw-thumb-row${this.leftHandedMobile ? ' mirror' : ''}">
                <button class="nw-thumb-btn" id="nw-od-btn">
                  <span id="nw-od-label">${t('hud.overdrive', this.lang)} 0%</span>
                  <div class="nw-progress-track" style="height:4px;margin-top:2px;">
                    <div class="nw-progress-fill" id="nw-od-fill" style="width:0%"></div>
                  </div>
                </button>
                <button class="nw-thumb-btn" id="nw-hp-0">·</button>
                <button class="nw-thumb-btn" id="nw-hp-1">·</button>
                <button class="nw-thumb-btn" id="nw-hp-2">·</button>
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
                <div class="nw-widget-title"><span>${t('hud.dps_panel', this.lang)}</span></div>
                <div id="nw-dps-list"></div>
              </div>
              <div class="nw-widget">
                <div class="nw-widget-title"><span>${t('shop.synergy', this.lang)} (2/3/4)</span></div>
                <div id="nw-synergy-list" class="nw-synergy-list"></div>
              </div>
              <div class="nw-widget">
                <div class="nw-widget-title"><span>${t('shop.combo', this.lang)}</span></div>
                <div id="nw-combo-list" class="nw-synergy-list"></div>
              </div>
            </aside>

            <section class="nw-center-col">
              <div class="nw-arena-hud-top">
                <strong id="nw-wave">${t('hud.wave', this.lang)} 1/20</strong>
                <span id="nw-timer">25s</span>
                <span style="color:var(--nw-gold);font-weight:800" id="nw-shards">◆ 0</span>
                <div style="display:flex;align-items:center;gap:8px;min-width:170px;">
                  <span id="nw-hp-text">${t('hud.hp', this.lang)} 1000/1000</span>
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
                        <span>${escapeHtml(guideText)}</span>
                        <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-dismiss-onboard">${gotItLabel}</button>
                      </div>`
                    : ''
                }
                <div id="nw-overlay-host"></div>
              </div>
            </section>

            <aside class="nw-side-col right">
              <div class="nw-widget">
                <div class="nw-widget-title"><span>${t('hud.overdrive', this.lang)}</span><span class="nw-hotkey-hint">[Space]</span></div>
                <button class="nw-od-btn" id="nw-od-btn">
                  <strong id="nw-od-label">0%</strong>
                  <div class="nw-progress-track" style="height:6px;">
                    <div class="nw-progress-fill" id="nw-od-fill" style="width:0%"></div>
                  </div>
                </button>
              </div>

              <div class="nw-widget">
                <div class="nw-widget-title"><span>${t('hud.hardpoints', this.lang)}</span></div>
                <div class="nw-hp-row">
                  <button class="nw-hp-slot-btn" id="nw-hp-0">·</button>
                  <button class="nw-hp-slot-btn" id="nw-hp-1">·</button>
                  <button class="nw-hp-slot-btn" id="nw-hp-2">·</button>
                </div>
              </div>

              <div class="nw-widget">
                <div class="nw-widget-title"><span>${this.lang === 'zh-TW' ? '作戰控制' : 'Controls'}</span><span class="nw-hotkey-hint">[F] [P]</span></div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <button class="nw-btn nw-btn-sm" id="nw-speed-btn">${t('hud.speed', this.lang)} ${this.gameSpeed}x</button>
                  <button class="nw-btn nw-btn-sm" id="nw-pause-btn">⏸ ${t('hud.pause', this.lang)}</button>
                </div>
              </div>

              <div class="nw-widget">
                <div class="nw-widget-title"><span>${t('shop.aux_strip', this.lang)} &amp; ${t('hub.chips', this.lang)}</span></div>
                <div id="nw-skills-list" class="nw-desc"></div>
              </div>
            </aside>
          </div>
        </div>
      `;

    this.root.innerHTML = `
      <div class="nw-root nw-in-battle${isMobile ? ' nw-mobile-preview' : ''}">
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
      mobileSkillStripEl: this.root.querySelector<HTMLElement>('#nw-mobile-skill-strip'),
      speedBtn,
      pauseBtn,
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
      bloomIntensity: this.bloomIntensity,
      scanlinesEnabled: this.scanlinesEnabled,
      screenShakeEnabled: this.screenShakeEnabled,
      reducedMotion: this.reducedMotion,
    });
    this.renderer.setLanguage(this.lang);

    this.root.querySelector<HTMLButtonElement>('#nw-dismiss-onboard')?.addEventListener('click', () => {
      this.onboardingDismissed = true;
      try {
        window.localStorage.setItem(ONBOARD_DISMISSED_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      this.root.querySelector('#nw-onboard-banner')?.remove();
    });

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
        this.showToast(t('canvas.overdrive', this.lang));
      }
    });

    this.battleRefs.hpBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        this.engine?.triggerHardpoint(idx);
      });
    });

    speedBtn.addEventListener('click', () => this.toggleSpeed());
    pauseBtn.addEventListener('click', () => this.togglePause());

    this.root.querySelector<HTMLButtonElement>('#nw-drawer-btn')?.addEventListener('click', () => {
      this.mobileDrawerOpen = !this.mobileDrawerOpen;
      this.battleRefs?.drawerEl?.classList.toggle('nw-hidden', !this.mobileDrawerOpen);
    });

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

    const isMobile = this.getEffectiveLayout() === 'mobile_portrait';
    const palette = CVD_ELEMENT_PALETTES[this.colorblindPreset];

    const carryTxt =
      snap.carryOverEnemies > 0
        ? ` (+${snap.carryOverEnemies})`
        : '';
    refs.waveEl.textContent = `${t('hud.wave', this.lang)} ${snap.wave}/${snap.totalWaves} · ${t('hud.enemies', this.lang)} ${snap.waveRemainingEnemies}${carryTxt}`;
    const timeLeft = Math.max(0, Math.ceil(snap.waveTimerSec));
    refs.timerEl.textContent = `${timeLeft}s`;
    if (snap.wave > 1) {
      this.root.querySelector('#nw-onboard-banner')?.remove();
    }
    refs.shardsEl.textContent = `◆ ${Math.floor(snap.shards)}`;

    const hpRatio = snap.firewallMaxHp > 0 ? Math.max(0, Math.min(1, snap.firewallHp / snap.firewallMaxHp)) : 0;
    refs.hpTextEl.textContent = `${Math.ceil(snap.firewallHp)}/${Math.ceil(snap.firewallMaxHp)}`;
    refs.hpFillEl.style.width = `${(hpRatio * 100).toFixed(1)}%`;

    // Overdrive button (no redundant OVERDRIVE label on PC since widget title already says Overdrive)
    const odReady = snap.overdriveCharge >= 100 && snap.overdriveActiveSec <= 0;
    refs.odBtn.classList.toggle('ready', odReady);
    refs.odBtn.classList.toggle('ready-od', odReady);
    if (snap.overdriveActiveSec > 0) {
      refs.odLabelEl.textContent = `${t('hud.overdrive_active', this.lang)} ${snap.overdriveActiveSec.toFixed(1)}s`;
      refs.odFillEl.style.width = '100%';
    } else if (odReady) {
      refs.odLabelEl.textContent = t('hud.overdrive_ready', this.lang);
      refs.odFillEl.style.width = '100%';
    } else {
      refs.odLabelEl.textContent = isMobile
        ? `${t('hud.overdrive', this.lang)} ${Math.floor(snap.overdriveCharge)}%`
        : `${Math.floor(snap.overdriveCharge)}%`;
      refs.odFillEl.style.width = `${Math.min(100, snap.overdriveCharge)}%`;
    }

    // Hardpoint buttons (hotkey badge hidden on mobile via .nw-hotkey-hint)
    refs.hpBtns.forEach((btn, idx) => {
      const hp = snap.hardpoints[idx];
      if (!hp) {
        btn.textContent = '·';
        btn.disabled = true;
        btn.classList.remove('ready');
      } else {
        const locHp = getLocalizedHardpoint(hp.id, this.lang);
        const ready = hp.cooldownLeft <= 0;
        btn.disabled = !ready;
        btn.classList.toggle('ready', ready);
        const shortName = locHp.name.split(' ')[0] ?? locHp.name;
        const hotkeyPrefix = isMobile ? '' : `<span class="nw-hotkey-hint">[${idx + 1}]</span> `;
        btn.innerHTML = `<span>${hotkeyPrefix}${escapeHtml(shortName)}</span><span style="opacity:0.85">${ready ? t('hud.ready', this.lang) : `${hp.cooldownLeft.toFixed(1)}s`}</span>`;
      }
    });

    // Mobile Skill Strip (includes Seraph muted slot indicator)
    if (refs.mobileSkillStripEl) {
      const stripItems = [
        { sk: snap.primarySkill, muted: false },
        ...snap.auxSkills.map((sk, idx) => ({ sk, muted: snap.mutedAuxSlotIndex === idx })),
      ];
      refs.mobileSkillStripEl.innerHTML = stripItems
        .map(({ sk, muted }) => {
          const def = this.fullRegistry.getSkill(sk.skillId);
          const color = def ? palette[def.element] : '#00F0FF';
          const badge = formatSkillBadge(sk.skillId, this.lang);
          return `<span class="nw-mobile-skill-pill${muted ? ' muted' : ''}" style="${muted ? '' : `border-color:${color};color:${color}`}">${escapeHtml(badge)} Lv.${sk.level}${muted ? ` (${t('hud.muted_slot', this.lang)})` : ''}</span>`;
        })
        .join('');
    }

    // DPS Breakdown (wired to CVD_ELEMENT_PALETTES)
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
        const color = def ? palette[def.element] : '#00F0FF';
        return `
          <div class="nw-dps-row">
            <div class="nw-dps-head">
              <span style="color:${color}">${escapeHtml(formatSkillBadge(st.skillId, this.lang))} Lv.${st.level}</span>
              <span>${dps}/s (${pct.toFixed(0)}%)</span>
            </div>
            <div class="nw-dps-bar"><div class="nw-dps-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div></div>
          </div>
        `;
      })
      .join('');

    // Tag Synergies (2 / 3 / 4) — CVD palette + localized element labels
    const activeElements = ELEMENT_LIST.filter((el) => (snap.tagCounts[el] ?? 0) > 0);
    refs.synergyContainer.innerHTML =
      activeElements.length > 0
        ? activeElements
            .map((el) => {
              const count = snap.tagCounts[el] ?? 0;
              const tier = count >= 4 ? '★★★' : count >= 3 ? '★★' : count >= 2 ? '★' : '';
              const elColor = palette[el];
              const elLabel = getElementLabel(el, this.lang);
              return `<span class="nw-tag" style="border-color:${elColor};color:${elColor}">${ELEMENT_GLYPHS[el]} ${escapeHtml(elLabel)} ${count}${tier ? ` ${tier}` : ''}</span>`;
            })
            .join('')
        : `<span class="nw-card-sub">${this.lang === 'zh-TW' ? '蒐集 2/3/4 同元素觸發共鳴' : 'Collect 2/3/4 matching elements'}</span>`;

    // Active Combos
    refs.comboContainer.innerHTML =
      snap.activeCombos.length > 0
        ? snap.activeCombos
            .map((cid) => {
              const locCombo = getLocalizedCombo(cid, this.lang);
              return `<span class="nw-tag" style="border-color:var(--nw-gold);color:var(--nw-gold)">✦ ${escapeHtml(locCombo.name)}</span>`;
            })
            .join('')
        : `<span class="nw-card-sub">${t('inspector.empty', this.lang)}</span>`;

    // Right panel equipped skills & chips summary
    if (refs.skillsContainer && this.activeRunConfig) {
      const chipNames = this.activeRunConfig.equippedChipIds
        .map((id) => getLocalizedChip(id, this.lang).name)
        .slice(0, 6);
      refs.skillsContainer.innerHTML = `
        <div style="margin-bottom:6px;"><strong>${t('cores.aux_slots', this.lang)}:</strong> ${snap.auxSkills.length} / ${this.engine.getCoreDef().maxAuxSlots}${
          snap.mutedAuxSlotIndex >= 0
            ? ` <span style="color:var(--nw-danger)">(#${snap.mutedAuxSlotIndex + 1} ${t('hud.muted_slot', this.lang)})</span>`
            : ''
        }</div>
        <div><strong>${t('hub.chips', this.lang)} (${chipNames.length}):</strong> ${chipNames.length > 0 ? escapeHtml(chipNames.join(' · ')) : t('inspector.empty', this.lang)}</div>
      `;
    }

    // Phase-change overlay transitions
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
    const palette = CVD_ELEMENT_PALETTES[this.colorblindPreset];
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

        // Resolve skillId for 3-Dimension Skill Taxonomy Strip (NO redundant raw item.tags!)
        let taxonomySkillId: string | null = null;
        if (item.kind === 'skill_new' || item.kind === 'skill_upgrade') {
          taxonomySkillId = item.refId;
        } else if (item.kind === 'chain') {
          const allSkills = this.fullRegistry.getAllSkills();
          const owner = allSkills.find((sk) => sk.chains.some((c) => c.id === item.refId));
          if (owner) taxonomySkillId = owner.id;
        }
        const taxonomyHtml = taxonomySkillId ? this.renderSkillTaxonomyHtml(taxonomySkillId) : '';

        // Synergy & Combo hint pills (CVD palette + localized element label; no raw tags)
        const hints: string[] = [];
        if (item.kind === 'skill_new' || item.kind === 'hardpoint') {
          for (const el of ELEMENT_LIST) {
            if (item.tags.includes(el)) {
              const cur = snap.tagCounts[el] ?? 0;
              const next = cur + 1;
              if (next === 2 || next === 3 || next === 4) {
                const elColor = palette[el];
                hints.push(
                  `<span class="nw-shop-hint nw-shop-syn-hint" style="border-color:${elColor};color:${elColor}">${ELEMENT_GLYPHS[el]} ${escapeHtml(getElementLabel(el, this.lang))} ${cur}→${next} ★</span>`
                );
              }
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
              const partnerBadge = formatSkillBadge(partnerId, this.lang);
              hints.push(`<span class="nw-shop-hint">⚡ ${t('shop.combo_hint', this.lang)} ${escapeHtml(partnerBadge)}</span>`);
              break;
            }
          }
        }

        // Single-source-of-truth: price ONLY inside Buy button (no duplicate top-right price pill)
        return `
          <div class="nw-shop-card rarity-${item.rarity} ${item.purchased ? 'purchased' : ''} ${item.locked ? 'locked' : ''}">
            <div style="display:flex;flex-direction:column;gap:5px;">
              <div class="nw-card-head">
                <span class="nw-tag">${escapeHtml(item.subtitle)}</span>
              </div>
              <div class="nw-card-title">${escapeHtml(item.title)}</div>
              ${taxonomyHtml}
              <div class="nw-desc">${formatSemanticRichText(item.description, this.colorblindPreset, false, this.lang)}</div>
              ${hints.length > 0 ? `<div style="display:flex;gap:4px;flex-wrap:wrap;">${hints.join('')}</div>` : ''}
            </div>
            <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
              <button class="nw-btn nw-btn-sm nw-btn-ghost" data-shop-lock="${item.uid}" ${item.purchased || !canLock ? 'disabled' : ''}>
                ${item.locked ? `🔒 ${t('shop.locked', this.lang)}` : `🔓 ${t('shop.lock', this.lang)}`}
              </button>
              <button class="nw-btn nw-btn-sm nw-btn-primary" style="flex:1;min-width:0;" data-shop-buy="${item.uid}" ${canBuy ? '' : 'disabled'}>
                ${item.purchased ? t('shop.sold', this.lang) : `${t('shop.buy', this.lang)} ◆${item.cost}`}
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    const nowMs = Date.now();
    const auxPivotHtml =
      snap.auxSkills.length > 0
        ? `
          <div class="nw-shop-aux-strip">
            <span class="nw-card-sub" style="font-weight:700;">${t('cores.aux_slots', this.lang)} (${snap.auxSkills.length}/${this.engine.getCoreDef().maxAuxSlots}):</span>
            ${snap.auxSkills
              .map((sk) => {
                const isConfirming =
                  this.sellConfirmSkillId === sk.skillId && nowMs < this.sellConfirmUntilMs;
                const sellLabel = isConfirming
                  ? `${t('hud.sell_confirm', this.lang)}?`
                  : t('hud.sell', this.lang);
                return `
                  <span class="nw-shop-aux-chip">
                    <span>${escapeHtml(formatSkillBadge(sk.skillId, this.lang))} Lv.${sk.level}</span>
                    <button class="nw-btn nw-btn-sm ${isConfirming ? 'nw-btn-primary' : 'nw-btn-danger'}" data-shop-sell="${sk.skillId}">${sellLabel}</button>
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
        ? `<span class="nw-tag nw-badge-ok">⚡ ${t('hud.early_bonus', this.lang)} +◆${snap.lastEarlyClearBonus}</span>`
        : snap.carryOverEnemies > 0
          ? `<span class="nw-tag nw-badge-locked">⚠ ${t('hud.carry_over', this.lang)} +${snap.carryOverEnemies}</span>`
          : '';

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
              ${
                hasFreeReroll
                  ? `↻ ${t('shop.free_reroll', this.lang)} (${snap.freeRerollsLeft}) <span class="nw-hotkey-hint">[R]</span>`
                  : `↻ ${t('shop.reroll', this.lang)} (◆${snap.shopRerollCost}) <span class="nw-hotkey-hint">[R]</span>`
              }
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
        if (!res.ok && res.reason) this.showToast(this.localizeReason(res.reason));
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

    // 2-step confirmation for Aux Sell
    refs.overlayHost.querySelectorAll<HTMLButtonElement>('[data-shop-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const skillId = btn.dataset['shopSell'];
        if (!skillId || !this.engine) return;
        const now = Date.now();
        if (this.sellConfirmSkillId !== skillId || now >= this.sellConfirmUntilMs) {
          this.sellConfirmSkillId = skillId;
          this.sellConfirmUntilMs = now + 3000;
          this.renderShopOverlay(this.engine.getSnapshot());
          return;
        }
        this.sellConfirmSkillId = null;
        this.sellConfirmUntilMs = 0;
        const res = this.engine.sellAuxSkill(skillId);
        if (res.ok) {
          const skName = getLocalizedSkill(skillId, this.lang).name;
          this.showToast(
            this.lang === 'zh-TW'
              ? `已售出 ${skName} (+◆${res.refund})`
              : `Sold ${skName} (+◆${res.refund})`
          );
        } else if (res.reason) {
          this.showToast(this.localizeReason(res.reason));
        }
        const nextSnap = this.engine.getSnapshot();
        this.syncBattleHud(nextSnap);
        this.renderShopOverlay(nextSnap);
      });
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('[data-shop-reroll]')?.addEventListener('click', () => {
      if (!this.engine) return;
      const res = this.engine.rerollShop();
      if (!res.ok && res.reason) this.showToast(this.localizeReason(res.reason));
      const nextSnap = this.engine.getSnapshot();
      this.syncBattleHud(nextSnap);
      this.renderShopOverlay(nextSnap);
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('[data-shop-next]')?.addEventListener('click', () => {
      if (!this.engine) return;
      this.sellConfirmSkillId = null;
      this.sellConfirmUntilMs = 0;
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
          this.fullRegistry,
          this.lang
        );
        nextSave = dailyRes.save;
        const boardLabel = t(
          this.activeRunConfig.mode === 'daily_base' ? 'deploy.mode.daily_base' : 'deploy.mode.daily_open',
          this.lang
        );
        dailyNote = dailyRes.ok
          ? `${boardLabel}: ${score.toLocaleString()}`
          : this.localizeReason(dailyRes.reason);
      }

      this.persistSave(nextSave);
      this.lastRunRewards = { neural, flux, firstClearBonus: isFirstClear, dailyNote };
    }

    // Per-skill DPS share bars (CVD-aware)
    const palette = CVD_ELEMENT_PALETTES[this.colorblindPreset];
    const allEquipped = [snap.primarySkill, ...snap.auxSkills];
    const totalDmg = Math.max(
      1,
      allEquipped.reduce((acc, s) => acc + s.totalDamageDealt, 0)
    );
    const elapsed = Math.max(1, snap.stats.elapsedSec);
    const dpsBarsHtml = allEquipped
      .slice()
      .sort((a, b) => b.totalDamageDealt - a.totalDamageDealt)
      .map((st) => {
        const def = this.fullRegistry.getSkill(st.skillId);
        const pct = (st.totalDamageDealt / totalDmg) * 100;
        const dps = Math.round(st.totalDamageDealt / elapsed);
        const color = def ? palette[def.element] : '#00F0FF';
        return `
          <div class="nw-dps-row">
            <div class="nw-dps-head">
              <span style="color:${color}">${escapeHtml(formatSkillBadge(st.skillId, this.lang))} Lv.${st.level}</span>
              <span>${Math.round(st.totalDamageDealt).toLocaleString()} (${dps}/s · ${pct.toFixed(0)}%)</span>
            </div>
            <div class="nw-dps-bar"><div class="nw-dps-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div></div>
          </div>
        `;
      })
      .join('');

    const modeLabel = t(`deploy.mode.${this.activeRunConfig.mode}`, this.lang);

    refs.overlayHost.innerHTML = `
      <div class="nw-overlay">
        <div class="nw-modal">
          <div class="nw-panel-title" style="margin-bottom:0;">
            <span style="font-size:1.125rem;color:${isVictory ? 'var(--nw-success)' : 'var(--nw-danger)'}">
              ${isVictory ? `✦ ${t('summary.victory', this.lang)}` : `✕ ${t('summary.defeat', this.lang)}`}
            </span>
            <span class="nw-tag">${escapeHtml(modeLabel)}</span>
          </div>

          <div class="nw-fairness-seal">✦ ${t('summary.fairness_seal', this.lang)}</div>

          <div class="nw-stat-grid">
            <div class="nw-stat-box"><div class="nw-stat-label">${t('summary.waves_cleared', this.lang)}</div><div class="nw-stat-val">${snap.stats.highestWave}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">${t('summary.total_kills', this.lang)}</div><div class="nw-stat-val">${snap.stats.totalKills.toLocaleString()}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">${t('summary.total_damage', this.lang)}</div><div class="nw-stat-val">${Math.round(snap.stats.totalDamage).toLocaleString()}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">${t('summary.combos', this.lang)}</div><div class="nw-stat-val">${snap.stats.combosTriggered}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">${t('firmware.ne', this.lang)}</div><div class="nw-stat-val" style="color:var(--nw-success)">+${this.lastRunRewards.neural}</div></div>
            <div class="nw-stat-box"><div class="nw-stat-label">${t('firmware.flux', this.lang)}</div><div class="nw-stat-val" style="color:var(--nw-accent-2)">+${this.lastRunRewards.flux}</div></div>
          </div>

          <div class="nw-card">
            <div class="nw-widget-title"><span>${t('summary.dps_breakdown', this.lang)}</span></div>
            ${dpsBarsHtml}
          </div>

          ${this.lastRunRewards.dailyNote ? `<div class="nw-rule-pos">${escapeHtml(this.lastRunRewards.dailyNote)}</div>` : ''}

          <div>
            <div class="nw-card-sub" style="margin-bottom:4px;">${t('summary.build_code', this.lang)}</div>
            <div class="nw-build-code">
              <span style="flex:1">${escapeHtml(buildCode)}</span>
              <button class="nw-btn nw-btn-sm nw-btn-primary" id="nw-copy-code">${t('summary.copy', this.lang)}</button>
            </div>
          </div>

          <div class="nw-shop-footer">
            <button class="nw-btn nw-btn-ghost" id="nw-summary-hub">${t('summary.hub', this.lang)}</button>
            <button class="nw-btn nw-btn-primary" id="nw-summary-retry">↻ ${t('summary.retry', this.lang)}</button>
          </div>
        </div>
      </div>
    `;

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-copy-code')?.addEventListener('click', () => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(buildCode).then(
          () => this.showToast(t('err.build_copied', this.lang)),
          () => this.showToast(t('err.build_copied', this.lang))
        );
      } else {
        this.showToast(t('err.build_copied', this.lang));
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
    const onLabel = t('settings.on', this.lang);
    const offLabel = t('settings.off', this.lang);

    if (this.enemyIntelStageId !== null) {
      refs.overlayHost.innerHTML = this.renderEnemyIntelModal(this.enemyIntelStageId);
      refs.overlayHost.querySelector<HTMLButtonElement>('[data-action="close-enemy-intel"]')?.addEventListener('click', () => {
        this.enemyIntelStageId = null;
        this.renderPauseOverlay();
      });
      refs.overlayHost.querySelector<HTMLElement>('[data-action="close-enemy-intel-backdrop"]')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
          this.enemyIntelStageId = null;
          this.renderPauseOverlay();
        }
      });
      return;
    }

    const hotkeyLine =
      this.lang === 'zh-TW'
        ? '[Space] 超載 · [1/2/3] 防線模組 · [F] 倍速 · [P] 暫停 · [R] 刷新商店'
        : '[Space] Overdrive · [1/2/3] Hardpoints · [F] Speed · [P] Pause · [R] Reroll';

    refs.overlayHost.innerHTML = `
      <div class="nw-overlay">
        <div class="nw-modal" style="max-width:520px;">
          <div class="nw-panel-title" style="justify-content:center;margin-bottom:0;">${t('pause.title', this.lang)}</div>
          <div class="nw-desc nw-hotkey-hint" style="text-align:center;">${hotkeyLine}</div>

          <div class="nw-card">
            <div class="nw-widget-title"><span>${t('pause.audio', this.lang)}</span></div>
            ${this.renderAudioSlidersHtml('pause')}
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
              <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-pause-intel">🔍 ${t('deploy.intel', this.lang)}</button>
              <button class="nw-btn nw-btn-sm nw-btn-ghost" id="nw-pause-mute">${audioState.muted ? `🔇 ${t('settings.mute', this.lang)}` : `🔊 ${t('settings.audio_master', this.lang)}`}</button>
              <button class="nw-btn nw-btn-sm ${this.photosensitivitySafeMode ? 'nw-btn-primary' : 'nw-btn-ghost'}" id="nw-pause-photosafe">${t('settings.photosafe', this.lang)}: ${this.photosensitivitySafeMode ? onLabel : offLabel}</button>
              <button class="nw-btn nw-btn-sm ${this.screenShakeEnabled ? 'nw-btn-primary' : 'nw-btn-ghost'}" id="nw-pause-shake">${t('settings.screen_shake', this.lang)}: ${this.screenShakeEnabled ? onLabel : offLabel}</button>
              <button class="nw-btn nw-btn-sm ${this.reducedMotion ? 'nw-btn-primary' : 'nw-btn-ghost'}" id="nw-pause-motion">${this.lang === 'zh-TW' ? '減少動態' : 'Reduced Motion'}: ${this.reducedMotion ? onLabel : offLabel}</button>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span class="nw-card-sub">${t('settings.layout', this.lang)}</span>
              <div class="nw-seg-group">
                <button class="nw-seg-btn ${lm === 'auto' ? 'active' : ''}" data-pause-layout="auto">${t('settings.layout.auto', this.lang)}</button>
                <button class="nw-seg-btn ${lm === 'pc_landscape' ? 'active' : ''}" data-pause-layout="pc_landscape">${t('settings.layout.pc_landscape', this.lang)}</button>
                <button class="nw-seg-btn ${lm === 'mobile_portrait' ? 'active' : ''}" data-pause-layout="mobile_portrait">${t('settings.layout.mobile_portrait', this.lang)}</button>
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

    this.bindAudioSliders(refs.overlayHost, 'pause');

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-intel')?.addEventListener('click', () => {
      this.enemyIntelStageId = this.activeRunConfig?.stageId ?? this.selectedStageId;
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-photosafe')?.addEventListener('click', () => {
      this.photosensitivitySafeMode = !this.photosensitivitySafeMode;
      if (this.photosensitivitySafeMode) {
        this.reducedMotion = true;
        this.screenShakeEnabled = false;
        this.scanlinesEnabled = false;
        this.bloomIntensity = 0.25;
      }
      this.persistSave({ ...this.save, photosensitivitySafeMode: this.photosensitivitySafeMode });
      this.applyAccessibilityToDocument();
      this.renderPauseOverlay();
    });

    refs.overlayHost.querySelector<HTMLButtonElement>('#nw-pause-mute')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.getState().muted);
      this.syncAllMuteButtons();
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
        this.engine?.setLanguage(this.lang);
        this.renderer?.setLanguage(this.lang);
        if (this.screen === 'hub') {
          this.rerenderHubPreservingScroll();
        } else if (this.engine) {
          this.renderBattleShell();
          const snap = this.engine.getSnapshot();
          if (snap.phase === 'shop') {
            this.renderShopOverlay(snap);
          } else if (snap.phase === 'victory' || snap.phase === 'defeat') {
            this.claimRunRewardsAndRenderSummary(snap);
          } else if (this.paused) {
            this.renderPauseOverlay();
          }
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="toggle-mute"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.getState().muted);
        this.syncAllMuteButtons();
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
        const lv = Number(btn.dataset['threat']);
        if (Number.isFinite(lv)) {
          this.selectedThreatLevel = Math.max(0, Math.min(5, lv));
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

    this.root.querySelector<HTMLElement>('[data-action="close-enemy-intel-backdrop"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.enemyIntelStageId = null;
        this.rerenderHubPreservingScroll();
      }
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
        const locCore = getLocalizedCore(coreId, this.lang);
        this.showToast(`${t('cores.selected', this.lang)}: ${locCore.name}`);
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

    this.root.querySelector<HTMLButtonElement>('[data-action="clear-all-chips"]')?.addEventListener('click', () => {
      const now = Date.now();
      if (now >= this.clearAllConfirmUntilMs) {
        this.clearAllConfirmUntilMs = now + 5000;
        if (this.clearAllConfirmTimer) clearTimeout(this.clearAllConfirmTimer);
        this.clearAllConfirmTimer = setTimeout(() => {
          this.clearAllConfirmTimer = null;
          if (this.clearAllConfirmUntilMs > 0 && Date.now() >= this.clearAllConfirmUntilMs) {
            this.clearAllConfirmUntilMs = 0;
            if (this.screen === 'hub' && this.hubTab === 'workshop' && this.workshopSubTab === 'motherboard') {
              this.rerenderHubPreservingScroll();
            }
          }
        }, 5050);
        this.showToast(
          this.lang === 'zh-TW'
            ? '再次點擊「確認清除？」以清除所有晶片'
            : 'Click "Confirm Clear?" again to unequip all chips'
        );
        this.rerenderHubPreservingScroll();
        return;
      }
      if (this.clearAllConfirmTimer) {
        clearTimeout(this.clearAllConfirmTimer);
        this.clearAllConfirmTimer = null;
      }
      this.clearAllConfirmUntilMs = 0;
      const sanitized = sanitizeLoadoutForEntitlements(this.save, this.fullRegistry, this.selectedCoreId);
      const lockedSet = new Set(sanitized.lockedChipIds);
      const preservedUnentitled = this.save.equippedChipIds.filter((id) => lockedSet.has(id));
      this.persistSave({ ...this.save, equippedChipIds: preservedUnentitled });
      this.showToast(this.lang === 'zh-TW' ? '已清除所有已裝載晶片' : 'Cleared all equipped chips');
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="craft-chip"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chipId = btn.dataset['chip'];
        if (!chipId) return;
        const res = craftChipDeterministic(this.save, chipId, (id) => this.activeRegistry.getChip(id), this.lang);
        if (res.ok) {
          this.persistSave(res.save);
          const locChip = getLocalizedChip(chipId, this.lang);
          this.showToast(`${t('chips.craft', this.lang)}: ${locChip.name}`);
          this.rerenderHubPreservingScroll();
        } else if (res.reason) {
          this.showToast(this.localizeReason(res.reason));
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
          true,
          this.lang
        );
        if (!check.ok) {
          this.showToast(this.localizeReason(check.reason) || t('err.compute_exceeded', this.lang));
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
        this.showToast(`${t('chips.salvage', this.lang)} +${fluxGain} ${t('firmware.flux', this.lang)}`);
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
        const locFw = getLocalizedFirmware(node.id, this.lang, node.branch);
        this.showToast(`${t('firmware.upgrade', this.lang)}: ${locFw.name}`);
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
          ? `${t('store.dlc_cryo', this.lang)} — ${t('settings.on', this.lang)}`
          : `${t('store.dlc_cryo', this.lang)} — ${t('settings.off', this.lang)}`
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
        this.scanlinesEnabled = false;
        this.bloomIntensity = 0.25;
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

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="set-hand"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.leftHandedMobile = btn.dataset['hand'] === 'left';
        try {
          window.localStorage.setItem(LEFT_HAND_STORAGE_KEY, this.leftHandedMobile ? '1' : '0');
        } catch {
          // Ignore storage errors
        }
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

    this.root.querySelector<HTMLButtonElement>('[data-action="toggle-reduced-motion"]')?.addEventListener('click', () => {
      this.reducedMotion = !this.reducedMotion;
      this.applyAccessibilityToDocument();
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="restore-purchases"]')?.addEventListener('click', () => {
      const activeList: string[] = [];
      if (this.save.entitlements.cryogenicProtocol) activeList.push(t('store.dlc_cryo', this.lang));
      if (this.save.entitlements.neonSupporterPack) activeList.push(t('store.supporter', this.lang));
      this.showToast(
        activeList.length > 0
          ? `${this.lang === 'zh-TW' ? '已恢復授權' : 'Restored'}: ${activeList.join(' · ')}`
          : this.lang === 'zh-TW'
            ? '無可恢復之擴充授權'
            : 'No active platform DLC receipts found.'
      );
    });

    this.bindAudioSliders(this.root, 'hub');

    this.root.querySelector<HTMLButtonElement>('[data-action="open-build-inspector"]')?.addEventListener('click', () => {
      this.buildInspectorOpen = true;
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLButtonElement>('[data-action="close-build-inspector"]')?.addEventListener('click', () => {
      this.buildInspectorOpen = false;
      this.rerenderHubPreservingScroll();
    });

    this.root.querySelector<HTMLElement>('[data-action="close-inspector-backdrop"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.buildInspectorOpen = false;
        this.rerenderHubPreservingScroll();
      }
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
        this.inspectedBuildError = t('err.build_invalid', this.lang);
      }
      this.rerenderHubPreservingScroll();
    });

    // 1-click Apply Loadout from Build Inspector
    this.root.querySelector<HTMLButtonElement>('[data-action="apply-build-code"]')?.addEventListener('click', () => {
      const res = this.inspectedBuildResult;
      if (!res) return;
      const coreDef = this.activeRegistry.getCore(res.coreId);
      if (coreDef) {
        this.selectedCoreId = coreDef.id;
      }
      const fw = computeFirmwareBonuses(this.save.firmwareLevels);
      const nextChips: string[] = [];
      for (const cid of res.chipIds) {
        const chipDef = this.activeRegistry.getChip(cid);
        if (!chipDef || !this.save.unlockedChipIds.includes(cid)) continue;
        const check = canEquipChip(
          nextChips,
          cid,
          (id) => this.activeRegistry.getChip(id),
          fw.maxComputeTB,
          true,
          this.lang
        );
        if (check.ok) {
          nextChips.push(cid);
        }
      }
      if (this.activeRegistry.getStage(res.stageId)) {
        this.selectedStageId = res.stageId;
      }
      this.persistSave({
        ...this.save,
        equippedChipIds: nextChips,
      });
      this.buildInspectorOpen = false;
      this.showToast(t('err.build_applied', this.lang));
      this.rerenderHubPreservingScroll();
    });

    if (import.meta.env.DEV) {
      this.root.querySelector<HTMLButtonElement>('[data-action="qa-grant"]')?.addEventListener('click', () => {
        this.persistSave({
          ...this.save,
          neuralEnergy: this.save.neuralEnergy + 500,
          siliconFlux: this.save.siliconFlux + 500,
        });
        this.showToast(
          `+500 ${t('firmware.ne', this.lang)} · +500 ${t('firmware.flux', this.lang)}`
        );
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
          : `${t('hud.speed', this.lang)} ${this.gameSpeed}x`;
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
            ? `▶ ${t('pause.resume', this.lang)}`
            : `⏸ ${t('hud.pause', this.lang)}`;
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
      if (!res.ok && res.reason) this.showToast(this.localizeReason(res.reason));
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
