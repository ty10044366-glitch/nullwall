import { BASE_BOSSES, BASE_STAGES } from '../data/campaignAndBosses.ts';
import { BASE_COMBOS } from '../data/combos.ts';
import { BASE_CORES } from '../data/cores.ts';
import { BASE_HARDPOINTS, BASE_SKILLS } from '../data/skillsAndChains.ts';
import {
  DLC_CRYOGENIC_ID,
  DLC_CRYOGENIC_PROTOCOL,
  type DlcPluginPack,
} from '../dlc/cryogenicProtocol.ts';
import { BASE_ADAPTIVE_CHIPS } from './chipMotherboard.ts';
import type {
  AdaptiveChipDef,
  BossDef,
  ChainCardDef,
  ComboCardDef,
  GuardianCoreDef,
  HardpointModuleDef,
  SkillDef,
  StageDef,
} from '../types/contracts.ts';

const AVAILABLE_DLC_PACKS: Readonly<Record<string, DlcPluginPack>> = {
  [DLC_CRYOGENIC_ID]: DLC_CRYOGENIC_PROTOCOL,
};

export class ContentRegistry {
  private readonly enabledDlcs = new Set<string>();
  private readonly cores = new Map<string, GuardianCoreDef>();
  private readonly skills = new Map<string, SkillDef>();
  private readonly chains = new Map<string, ChainCardDef>();
  private readonly combos = new Map<string, ComboCardDef>();
  private readonly chips = new Map<string, AdaptiveChipDef>();
  private readonly stages = new Map<number, StageDef>();
  private readonly bosses = new Map<string, BossDef>();
  private readonly hardpoints = new Map<string, HardpointModuleDef>();

  constructor(enabledDlcIds: readonly string[] = []) {
    this.registerBaseContent();
    for (const dlcId of enabledDlcIds) {
      this.enableDlc(dlcId);
    }
  }

  private registerBaseContent(): void {
    for (const core of BASE_CORES) {
      this.cores.set(core.id, core);
    }
    for (const skill of BASE_SKILLS) {
      this.skills.set(skill.id, skill);
      for (const chain of skill.chains) {
        this.chains.set(chain.id, chain);
      }
    }
    for (const combo of BASE_COMBOS) {
      this.combos.set(combo.id, combo);
    }
    for (const chip of BASE_ADAPTIVE_CHIPS) {
      this.chips.set(chip.id, chip);
    }
    for (const stage of BASE_STAGES) {
      this.stages.set(stage.id, stage);
    }
    for (const boss of BASE_BOSSES) {
      this.bosses.set(boss.id, boss);
    }
    for (const hp of BASE_HARDPOINTS) {
      this.hardpoints.set(hp.id, hp);
    }
  }

  enableDlc(dlcId: string): boolean {
    if (this.enabledDlcs.has(dlcId)) return true;
    const pack = AVAILABLE_DLC_PACKS[dlcId];
    if (!pack) return false;
    this.registerDlcPack(pack);
    return true;
  }

  registerDlcPack(pack: DlcPluginPack): void {
    this.enabledDlcs.add(pack.id);
    for (const core of pack.cores) {
      this.cores.set(core.id, core);
    }
    for (const skill of pack.skills) {
      this.skills.set(skill.id, skill);
      for (const chain of skill.chains) {
        this.chains.set(chain.id, chain);
      }
    }
    for (const combo of pack.combos) {
      this.combos.set(combo.id, combo);
    }
    for (const chip of pack.chips) {
      this.chips.set(chip.id, chip);
    }
    for (const stage of pack.stages) {
      this.stages.set(stage.id, stage);
    }
    for (const boss of pack.bosses) {
      this.bosses.set(boss.id, boss);
    }
  }

  isDlcEnabled(dlcId: string): boolean {
    return this.enabledDlcs.has(dlcId);
  }

  getEnabledDlcIds(): string[] {
    return Array.from(this.enabledDlcs);
  }

  getCore(id: string): GuardianCoreDef | undefined {
    return this.cores.get(id);
  }

  getAllCores(): GuardianCoreDef[] {
    return Array.from(this.cores.values());
  }

  getSkill(id: string): SkillDef | undefined {
    return this.skills.get(id);
  }

  getAllSkills(): SkillDef[] {
    return Array.from(this.skills.values());
  }

  getChain(id: string): ChainCardDef | undefined {
    return this.chains.get(id);
  }

  getCombo(id: string): ComboCardDef | undefined {
    return this.combos.get(id);
  }

  getAllCombos(): ComboCardDef[] {
    return Array.from(this.combos.values());
  }

  getChip(id: string): AdaptiveChipDef | undefined {
    return this.chips.get(id);
  }

  getAllChips(): AdaptiveChipDef[] {
    return Array.from(this.chips.values());
  }

  getStage(id: number): StageDef | undefined {
    return this.stages.get(id);
  }

  getAllStages(): StageDef[] {
    return Array.from(this.stages.values()).sort((a, b) => a.id - b.id);
  }

  getBoss(id: string): BossDef | undefined {
    return this.bosses.get(id);
  }

  getAllBosses(): BossDef[] {
    return Array.from(this.bosses.values());
  }

  getHardpoint(id: string): HardpointModuleDef | undefined {
    return this.hardpoints.get(id);
  }

  getAllHardpoints(): HardpointModuleDef[] {
    return Array.from(this.hardpoints.values());
  }
}
