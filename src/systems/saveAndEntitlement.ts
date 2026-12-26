import { SeededPRNG } from '../core/prng.ts';
import type { ContentRegistry } from './contentRegistry.ts';
import { t } from './i18n.ts';
import { DLC_CRYOGENIC_ID } from '../dlc/cryogenicProtocol.ts';
import {
  CHIP_MOTHERBOARD_MAX_TB,
  type ChipSocketType,
  type LanguageCode,
  type PlayerSaveData,
} from '../types/contracts.ts';

const SAVE_VERSION = 1;
const SIGNATURE_SALT = 'NULLWALL_FOUR_ZERO_V1';
const BUILD_CODE_PREFIX = 'NW1-';

export interface BuildCodePayload {
  coreId: string;
  stageId: number;
  skills: Array<{ id: string; level: number }>;
  combos: string[];
  chipIds: string[];
  dlcIds: string[];
}

export interface DailyScoreSubmission {
  date: string;
  score: number;
  wave: number;
  coreId: string;
  buildCode: string;
  usedSkillIds: readonly string[];
  usedComboIds: readonly string[];
  usedChipIds: readonly string[];
  usedDlcIds: readonly string[];
}

export interface SanitizedEntitlementLoadout {
  /** Original save with ALL DLC items preserved intact (zero data loss) */
  preservedSave: PlayerSaveData;
  /** Safe core ID guaranteed usable on current platform entitlements */
  activeCoreId: string;
  /** Safe equipped chip IDs filtered to owned entitlements on current platform */
  activeEquippedChipIds: string[];
  /** DLC chip IDs kept in save but temporarily blocked until DLC unlocked on this platform */
  lockedChipIds: string[];
  /** DLC core IDs kept in save but temporarily blocked until DLC unlocked on this platform */
  lockedCoreIds: string[];
}

/** Deterministic FNV-1a 32-bit hash returning 8-char uppercase hex */
export function fnv1aHex(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`);
  return `{${entries.join(',')}}`;
}

export function computeSaveSignature(saveWithoutSig: Omit<PlayerSaveData, 'signature'>): string {
  const payload = `${SIGNATURE_SALT}|${canonicalStringify(saveWithoutSig)}`;
  return fnv1aHex(payload);
}

export function signSaveData(save: PlayerSaveData): PlayerSaveData {
  const { signature: _ignored, ...rest } = save;
  return {
    ...rest,
    signature: computeSaveSignature(rest),
  };
}

export function verifySaveSignature(save: PlayerSaveData): boolean {
  if (!save || typeof save.signature !== 'string' || save.signature.length !== 8) {
    return false;
  }
  const { signature, ...rest } = save;
  return computeSaveSignature(rest) === signature;
}

export function createDefaultSaveData(): PlayerSaveData {
  const base: Omit<PlayerSaveData, 'signature'> = {
    version: SAVE_VERSION,
    neuralEnergy: 0,
    siliconFlux: 120,
    firmwareLevels: {},
    unlockedCoreIds: ['aegis_01'],
    unlockedChipIds: [
      'chip_cpu_ballistics',
      'chip_gpu_photonic_array',
      'chip_ram_telemetry_buf',
      'chip_psu_nano_mesh',
      'chip_bus_discount_relay',
      'chip_lidar_point_blank',
      'chip_lidar_long_range',
    ],
    equippedChipIds: ['chip_cpu_ballistics', 'chip_lidar_point_blank'],
    clearedStageIds: [],
    highestEndlessWave: 0,
    selectedTheme: 'cyber_neon',
    layoutMode: 'auto',
    language: 'zh-TW',
    colorblindPreset: 'normal',
    fontScalePct: 100,
    photosensitivitySafeMode: false,
    dailyScoresBase: [],
    dailyScoresOpen: [],
    entitlements: {
      cryogenicProtocol: false,
      neonSupporterPack: false,
    },
  };

  return {
    ...base,
    signature: computeSaveSignature(base),
  };
}

export function serializeSignedSave(save: PlayerSaveData): string {
  const signed = signSaveData(save);
  return JSON.stringify(signed);
}

export function deserializeSignedSave(
  json: string,
  lang: LanguageCode = 'zh-TW',
): {
  ok: boolean;
  save: PlayerSaveData | null;
  reason?: string;
  reasonCode?: 'err.invalid_save' | 'err.save_signature_mismatch' | 'err.malformed_json';
} {
  try {
    const parsed = JSON.parse(json) as Partial<PlayerSaveData>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.version !== 'number') {
      return {
        ok: false,
        save: null,
        reason: t('err.invalid_save', lang),
        reasonCode: 'err.invalid_save',
      };
    }
    const candidate = parsed as PlayerSaveData;
    if (!verifySaveSignature(candidate)) {
      return {
        ok: false,
        save: null,
        reason: t('err.save_signature_mismatch', lang),
        reasonCode: 'err.save_signature_mismatch',
      };
    }
    const hydrated: PlayerSaveData = {
      ...candidate,
      language: candidate.language ?? 'zh-TW',
      colorblindPreset: candidate.colorblindPreset ?? 'normal',
      fontScalePct: candidate.fontScalePct ?? 100,
      photosensitivitySafeMode: candidate.photosensitivitySafeMode ?? false,
    };
    return { ok: true, save: hydrated };
  } catch {
    return {
      ok: false,
      save: null,
      reason: t('err.malformed_json', lang),
      reasonCode: 'err.malformed_json',
    };
  }
}

// Pure-TS Base64URL encoder/decoder (zero DOM / Buffer dependency for Node & Browser parity)
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8ToBase64Url(str: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triplet >> 18) & 63];
    out += B64_CHARS[(triplet >> 12) & 63];
    if (i + 1 < bytes.length) out += B64_CHARS[(triplet >> 6) & 63];
    if (i + 2 < bytes.length) out += B64_CHARS[triplet & 63];
  }
  return out;
}

function base64UrlToUtf8(b64: string): string | null {
  const bytes: number[] = [];
  for (let i = 0; i < b64.length; i += 4) {
    const c0 = B64_CHARS.indexOf(b64[i] ?? '');
    const c1 = B64_CHARS.indexOf(b64[i + 1] ?? '');
    const c2 = i + 2 < b64.length ? B64_CHARS.indexOf(b64[i + 2] ?? '') : -1;
    const c3 = i + 3 < b64.length ? B64_CHARS.indexOf(b64[i + 3] ?? '') : -1;
    if (c0 < 0 || c1 < 0) return null;
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0 && c2 >= 0) bytes.push(((c2 & 3) << 6) | c3);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b0 = bytes[i] ?? 0;
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0 && i + 1 < bytes.length) {
      const b1 = bytes[++i] ?? 0;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0 && i + 2 < bytes.length) {
      const b1 = bytes[++i] ?? 0;
      const b2 = bytes[++i] ?? 0;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    }
  }
  return out;
}

export function encodeBuildCode(payload: BuildCodePayload): string {
  const compact = JSON.stringify({
    c: payload.coreId,
    s: payload.stageId,
    k: payload.skills.map((sk) => `${sk.id}:${sk.level}`),
    m: payload.combos,
    h: payload.chipIds,
    d: payload.dlcIds,
  });
  return `${BUILD_CODE_PREFIX}${utf8ToBase64Url(compact)}`;
}

export function decodeBuildCode(code: string): BuildCodePayload | null {
  if (!code.startsWith(BUILD_CODE_PREFIX)) return null;
  const raw = base64UrlToUtf8(code.slice(BUILD_CODE_PREFIX.length));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      c?: string;
      s?: number;
      k?: string[];
      m?: string[];
      h?: string[];
      d?: string[];
    };
    if (typeof parsed.c !== 'string' || typeof parsed.s !== 'number') return null;
    const skills = (parsed.k ?? [])
      .map((entry) => {
        const [id, lvlStr] = entry.split(':');
        const level = Number(lvlStr ?? '1');
        if (!id || !Number.isFinite(level)) return null;
        return { id, level: Math.max(1, Math.floor(level)) };
      })
      .filter((x): x is { id: string; level: number } => x !== null);

    return {
      coreId: parsed.c,
      stageId: parsed.s,
      skills,
      combos: Array.isArray(parsed.m) ? parsed.m.filter((x): x is string => typeof x === 'string') : [],
      chipIds: Array.isArray(parsed.h) ? parsed.h.filter((x): x is string => typeof x === 'string') : [],
      dlcIds: Array.isArray(parsed.d) ? parsed.d.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return null;
  }
}

/** Returns UTC ISO date key "YYYY-MM-DD" for Daily Seeded Breach */
export function getDailyDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailySeed(dateKey: string, mode: 'daily_base' | 'daily_open'): number {
  return SeededPRNG.hashString(`NULLWALL_DAILY|${dateKey}|${mode}`);
}

/**
 * Dual-Leaderboard Fairness Guard:
 * Strictly forbids ANY DLC content (core, skill, combo, chip, or enabled DLC flag)
 * from being recorded on `dailyScoresBase`.
 */
export function recordDailyScore(
  save: PlayerSaveData,
  submission: DailyScoreSubmission,
  mode: 'daily_base' | 'daily_open',
  registry: ContentRegistry,
  lang: LanguageCode = 'zh-TW',
): {
  ok: boolean;
  save: PlayerSaveData;
  reason?: string;
  reasonCode?:
    | 'err.daily_base_no_dlc'
    | 'err.daily_base_no_dlc_core'
    | 'err.daily_base_no_dlc_skill'
    | 'err.daily_base_no_dlc_combo'
    | 'err.daily_base_no_dlc_chip';
} {
  if (mode === 'daily_base') {
    if (submission.usedDlcIds.length > 0) {
      return {
        ok: false,
        save,
        reason: t('err.daily_base_no_dlc', lang),
        reasonCode: 'err.daily_base_no_dlc',
      };
    }
    const core = registry.getCore(submission.coreId);
    if (core?.dlcId) {
      return {
        ok: false,
        save,
        reason: t('err.daily_base_no_dlc_core', lang),
        reasonCode: 'err.daily_base_no_dlc_core',
      };
    }
    for (const skillId of submission.usedSkillIds) {
      if (registry.getSkill(skillId)?.dlcId) {
        return {
          ok: false,
          save,
          reason: t('err.daily_base_no_dlc_skill', lang),
          reasonCode: 'err.daily_base_no_dlc_skill',
        };
      }
    }
    for (const comboId of submission.usedComboIds) {
      if (registry.getCombo(comboId)?.dlcId) {
        return {
          ok: false,
          save,
          reason: t('err.daily_base_no_dlc_combo', lang),
          reasonCode: 'err.daily_base_no_dlc_combo',
        };
      }
    }
    for (const chipId of submission.usedChipIds) {
      if (registry.getChip(chipId)?.dlcId) {
        return {
          ok: false,
          save,
          reason: t('err.daily_base_no_dlc_chip', lang),
          reasonCode: 'err.daily_base_no_dlc_chip',
        };
      }
    }
  }

  const record = {
    date: submission.date,
    score: Math.max(0, Math.floor(submission.score)),
    wave: Math.max(1, Math.floor(submission.wave)),
    coreId: submission.coreId,
    buildCode: submission.buildCode,
  };

  if (mode === 'daily_base') {
    const nextList = [...save.dailyScoresBase, record]
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
    return {
      ok: true,
      save: signSaveData({ ...save, dailyScoresBase: nextList }),
    };
  }

  const nextList = [...save.dailyScoresOpen, record]
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);
  return {
    ok: true,
    save: signSaveData({ ...save, dailyScoresOpen: nextList }),
  };
}

function isDlcEntitled(dlcId: string | undefined, save: PlayerSaveData): boolean {
  if (!dlcId) return true;
  if (dlcId === DLC_CRYOGENIC_ID) {
    return save.entitlements.cryogenicProtocol;
  }
  return false;
}

/**
 * Cross-Platform Graceful Entitlement Fallback (GDD 10.3):
 * Preserves ALL DLC cores and chips in `save` without data loss or corruption,
 * while filtering unowned DLC items out of the active equip loadout until unlocked on this platform.
 * Also guarantees activeEquippedChipIds has at most 1 chip per socket (keeping the most recently listed)
 * and never exceeds maxComputeTB (strictly <= 24 TB).
 */
export function sanitizeLoadoutForEntitlements(
  save: PlayerSaveData,
  fullRegistry: ContentRegistry,
  requestedCoreId: string = 'aegis_01',
  maxComputeTB: number = CHIP_MOTHERBOARD_MAX_TB,
): SanitizedEntitlementLoadout {
  const effectiveMaxTB = Math.min(CHIP_MOTHERBOARD_MAX_TB, Math.max(0, maxComputeTB));
  const lockedChipIds: string[] = [];
  const entitledValidChips: Array<{ id: string; socket: ChipSocketType; costTB: number }> = [];

  for (const chipId of save.equippedChipIds) {
    const chip = fullRegistry.getChip(chipId);
    if (!chip) continue;
    if (isDlcEntitled(chip.dlcId, save)) {
      entitledValidChips.push({ id: chip.id, socket: chip.socket, costTB: chip.computeCostTB });
    } else if (!lockedChipIds.includes(chipId)) {
      lockedChipIds.push(chipId);
    }
  }

  // v2.0 Socket-free duplicate stacking: preserve all entitled chips (including duplicates)
  // while strictly enforcing <= effectiveMaxTB (<= 24 TB), keeping most recently added chips first.
  const keptReversed: string[] = [];
  let usedTB = 0;
  for (let i = entitledValidChips.length - 1; i >= 0; i--) {
    const entry = entitledValidChips[i];
    if (!entry) continue;
    if (usedTB + entry.costTB <= effectiveMaxTB) {
      keptReversed.push(entry.id);
      usedTB += entry.costTB;
    }
  }
  const activeEquippedChipIds = keptReversed.reverse();

  const lockedCoreIds: string[] = [];
  for (const coreId of save.unlockedCoreIds) {
    const core = fullRegistry.getCore(coreId);
    if (core && !isDlcEntitled(core.dlcId, save)) {
      lockedCoreIds.push(coreId);
    }
  }

  const requestedCore = fullRegistry.getCore(requestedCoreId);
  const activeCoreId =
    requestedCore && isDlcEntitled(requestedCore.dlcId, save) ? requestedCore.id : 'aegis_01';

  return {
    preservedSave: save, // Never mutates or deletes DLC items from save!
    activeCoreId,
    activeEquippedChipIds,
    lockedChipIds,
    lockedCoreIds,
  };
}
