import {
  CHIP_MOTHERBOARD_MAX_TB,
  FIRMWARE_MAX_STAT_BOOST,
  type AdaptiveChipDef,
  type FirmwareNodeDef,
  type LanguageCode,
  type PlayerSaveData,
} from '../types/contracts.ts';
import { t } from './i18n.ts';

export interface FirmwareBonusSummary {
  atkPct: number;
  hpPct: number;
  startingShards: number;
  freeRerollsPerRun: number;
  freeLocksBonus: number;
  chipCapacityBonus: number;
  overdriveGainPct: number;
  shardDropPct: number;
  maxComputeTB: number;
}

// 40-node Hard-Capped Firmware Calibration Tree
// Max Offense atkPct = 10 * 0.0125 = 0.125 (+12.5%)
// Max Defense hpPct  = 10 * 0.0125 = 0.125 (+12.5%)
// Total base stat boost hard-capped at 0.25 (+25% === FIRMWARE_MAX_STAT_BOOST)
export const FIRMWARE_TREE: readonly FirmwareNodeDef[] = [
  // Offense Branch (10 nodes -> max +12.5% ATK, 895 NE)
  { id: 'fw_off_01', name: 'Targeting Microcode I', branch: 'offense', maxLevel: 1, costPerLevel: 15, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_02', name: 'Targeting Microcode II', branch: 'offense', maxLevel: 1, costPerLevel: 20, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_03', name: 'Ballistic Solver I', branch: 'offense', maxLevel: 1, costPerLevel: 25, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_04', name: 'Ballistic Solver II', branch: 'offense', maxLevel: 1, costPerLevel: 35, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_05', name: 'Capacitor Voltage I', branch: 'offense', maxLevel: 1, costPerLevel: 55, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_06', name: 'Capacitor Voltage II', branch: 'offense', maxLevel: 1, costPerLevel: 80, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_07', name: 'Harmonic Firing Bus I', branch: 'offense', maxLevel: 1, costPerLevel: 110, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_08', name: 'Harmonic Firing Bus II', branch: 'offense', maxLevel: 1, costPerLevel: 145, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_09', name: 'Vector Precision Core I', branch: 'offense', maxLevel: 1, costPerLevel: 185, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },
  { id: 'fw_off_10', name: 'Vector Precision Core II', branch: 'offense', maxLevel: 1, costPerLevel: 225, statKey: 'atkPct', valuePerLevel: 0.0125, description: '+1.25% Core Base ATK.' },

  // Defense Branch (10 nodes -> max +12.5% Firewall HP, 895 NE)
  { id: 'fw_def_01', name: 'Firewall Lattice I', branch: 'defense', maxLevel: 1, costPerLevel: 15, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_02', name: 'Firewall Lattice II', branch: 'defense', maxLevel: 1, costPerLevel: 20, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_03', name: 'Barrier Mesh I', branch: 'defense', maxLevel: 1, costPerLevel: 25, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_04', name: 'Barrier Mesh II', branch: 'defense', maxLevel: 1, costPerLevel: 35, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_05', name: 'Phase Dampener I', branch: 'defense', maxLevel: 1, costPerLevel: 55, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_06', name: 'Phase Dampener II', branch: 'defense', maxLevel: 1, costPerLevel: 80, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_07', name: 'Bastion Redundancy I', branch: 'defense', maxLevel: 1, costPerLevel: 110, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_08', name: 'Bastion Redundancy II', branch: 'defense', maxLevel: 1, costPerLevel: 145, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_09', name: 'Aegis Sub-Layer I', branch: 'defense', maxLevel: 1, costPerLevel: 185, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },
  { id: 'fw_def_10', name: 'Aegis Sub-Layer II', branch: 'defense', maxLevel: 1, costPerLevel: 225, statKey: 'hpPct', valuePerLevel: 0.0125, description: '+1.25% Firewall Max HP.' },

  // Economy Branch (10 nodes -> starting shards & shard drop bonus, 860 NE)
  { id: 'fw_eco_01', name: 'Seed Capital I', branch: 'economy', maxLevel: 1, costPerLevel: 20, statKey: 'startingShards', valuePerLevel: 6, description: '+6 Starting Data Shards per run.' },
  { id: 'fw_eco_02', name: 'Seed Capital II', branch: 'economy', maxLevel: 1, costPerLevel: 35, statKey: 'startingShards', valuePerLevel: 6, description: '+6 Starting Data Shards per run.' },
  { id: 'fw_eco_03', name: 'Seed Capital III', branch: 'economy', maxLevel: 1, costPerLevel: 60, statKey: 'startingShards', valuePerLevel: 6, description: '+6 Starting Data Shards per run.' },
  { id: 'fw_eco_04', name: 'Seed Capital IV', branch: 'economy', maxLevel: 1, costPerLevel: 95, statKey: 'startingShards', valuePerLevel: 6, description: '+6 Starting Data Shards per run.' },
  { id: 'fw_eco_05', name: 'Seed Capital V', branch: 'economy', maxLevel: 1, costPerLevel: 140, statKey: 'startingShards', valuePerLevel: 6, description: '+6 Starting Data Shards per run.' },
  { id: 'fw_eco_06', name: 'Packet Harvester I', branch: 'economy', maxLevel: 1, costPerLevel: 35, statKey: 'shardDropPct', valuePerLevel: 0.02, description: '+2% Data Shard drop rate.' },
  { id: 'fw_eco_07', name: 'Packet Harvester II', branch: 'economy', maxLevel: 1, costPerLevel: 60, statKey: 'shardDropPct', valuePerLevel: 0.02, description: '+2% Data Shard drop rate.' },
  { id: 'fw_eco_08', name: 'Packet Harvester III', branch: 'economy', maxLevel: 1, costPerLevel: 95, statKey: 'shardDropPct', valuePerLevel: 0.02, description: '+2% Data Shard drop rate.' },
  { id: 'fw_eco_09', name: 'Packet Harvester IV', branch: 'economy', maxLevel: 1, costPerLevel: 135, statKey: 'shardDropPct', valuePerLevel: 0.02, description: '+2% Data Shard drop rate.' },
  { id: 'fw_eco_10', name: 'Packet Harvester V', branch: 'economy', maxLevel: 1, costPerLevel: 185, statKey: 'shardDropPct', valuePerLevel: 0.02, description: '+2% Data Shard drop rate.' },

  // Utility Branch (10 nodes -> free rerolls, lock slots, overdrive gain, compute TB capacity, 950 NE)
  { id: 'fw_utl_01', name: 'Shop Cache Reroll I', branch: 'utility', maxLevel: 1, costPerLevel: 25, statKey: 'freeRerollsPerRun', valuePerLevel: 1, description: '+1 free shop reroll per run.' },
  { id: 'fw_utl_02', name: 'Shop Cache Reroll II', branch: 'utility', maxLevel: 1, costPerLevel: 75, statKey: 'freeRerollsPerRun', valuePerLevel: 1, description: '+1 free shop reroll per run.' },
  { id: 'fw_utl_03', name: 'Shop Cache Reroll III', branch: 'utility', maxLevel: 1, costPerLevel: 145, statKey: 'freeRerollsPerRun', valuePerLevel: 1, description: '+1 free shop reroll per run.' },
  { id: 'fw_utl_04', name: 'Pin Buffer Lock I', branch: 'utility', maxLevel: 1, costPerLevel: 35, statKey: 'freeLocksBonus', valuePerLevel: 1, description: '+1 free shop lock slot.' },
  { id: 'fw_utl_05', name: 'Pin Buffer Lock II', branch: 'utility', maxLevel: 1, costPerLevel: 100, statKey: 'freeLocksBonus', valuePerLevel: 1, description: '+1 free shop lock slot.' },
  { id: 'fw_utl_06', name: 'Overdrive Siphon I', branch: 'utility', maxLevel: 1, costPerLevel: 45, statKey: 'overdriveGainPct', valuePerLevel: 0.05, description: '+5% Core Overdrive charge rate.' },
  { id: 'fw_utl_07', name: 'Overdrive Siphon II', branch: 'utility', maxLevel: 1, costPerLevel: 95, statKey: 'overdriveGainPct', valuePerLevel: 0.05, description: '+5% Core Overdrive charge rate.' },
  { id: 'fw_utl_08', name: 'Overdrive Siphon III', branch: 'utility', maxLevel: 1, costPerLevel: 155, statKey: 'overdriveGainPct', valuePerLevel: 0.05, description: '+5% Core Overdrive charge rate.' },
  { id: 'fw_utl_09', name: 'Motherboard Bus +2 TB', branch: 'utility', maxLevel: 1, costPerLevel: 95, statKey: 'chipCapacityBonus', valuePerLevel: 2, description: '+2 TB Motherboard Compute Capacity (up to 24 TB max).' },
  { id: 'fw_utl_10', name: 'Motherboard Bus +2 TB II', branch: 'utility', maxLevel: 1, costPerLevel: 180, statKey: 'chipCapacityBonus', valuePerLevel: 2, description: '+2 TB Motherboard Compute Capacity (up to 24 TB max).' },
];

// 24 Base Adaptive Chips (4 per socket across CPU, GPU, RAM, PSU, BUS, LIDAR)
export const BASE_ADAPTIVE_CHIPS: readonly AdaptiveChipDef[] = [
  // CPU Socket (4)
  {
    id: 'chip_cpu_bifurcation',
    name: 'Overclocked Bifurcation',
    socket: 'CPU',
    computeCostTB: 7,
    rarity: 'overclock',
    description: 'All piercing skills gain +2 pierce, but base projectile spread widens by 12 deg.',
    craftCostFlux: 260,
    unlockHint: 'Defeat Sector 3 Boss or craft deterministically in Blueprint Fab.',
    effectKey: 'pierce_plus_spread',
    params: { bonusPierce: 2, spreadDeg: 12 },
  },
  {
    id: 'chip_cpu_ballistics',
    name: 'Vector Ballistics Core',
    socket: 'CPU',
    computeCostTB: 2,
    rarity: 'common',
    description: '+12% Kinetic and Projectile damage; +15% projectile speed.',
    craftCostFlux: 80,
    unlockHint: 'Unlocked by default.',
    effectKey: 'kinetic_proj_boost',
    params: { dmgPct: 0.12, speedPct: 0.15 },
  },
  {
    id: 'chip_cpu_parallel_alu',
    name: 'Parallel Threading ALU',
    socket: 'CPU',
    computeCostTB: 4,
    rarity: 'rare',
    description: '+14% global cooldown reduction for all auxiliary skills.',
    craftCostFlux: 150,
    unlockHint: 'Clear Sector 1 or craft via Blueprint Fab.',
    effectKey: 'aux_cdr_boost',
    params: { cdrPct: 0.14 },
  },
  {
    id: 'chip_cpu_crit_overflow',
    name: 'Crit-Overflow Compiler',
    socket: 'CPU',
    computeCostTB: 6,
    rarity: 'overclock',
    description: 'Crit Rate above 100% converts into +2.0x Crit Multiplier; +10% base Crit Rate.',
    craftCostFlux: 240,
    unlockHint: 'Reach 100% Crit Rate in a run or craft via Blueprint Fab.',
    effectKey: 'crit_overflow',
    params: { bonusCritRate: 0.1, overflowToCritMult: 2.0 },
  },

  // GPU Socket (4)
  {
    id: 'chip_gpu_thermal_cascade',
    name: 'Thermal Cascade Emitter',
    socket: 'GPU',
    computeCostTB: 5,
    rarity: 'rare',
    description: 'Enemies killed by Napalm Missile or Burn launch 3 homing mini-fireballs at 40% damage.',
    craftCostFlux: 190,
    unlockHint: 'Deal 25,000 Burn damage or craft via Blueprint Fab.',
    effectKey: 'thermal_cascade_on_kill',
    params: { missileCount: 3, dmgMult: 0.4 },
  },
  {
    id: 'chip_gpu_arc_resonator',
    name: 'Arc Resonator Coil',
    socket: 'GPU',
    computeCostTB: 4,
    rarity: 'rare',
    description: 'All Voltaic chain skills gain +1 bounce and +15% chain range.',
    craftCostFlux: 150,
    unlockHint: 'Clear Sector 2 or craft via Blueprint Fab.',
    effectKey: 'voltaic_chain_boost',
    params: { bonusChain: 1, rangePct: 0.15 },
  },
  {
    id: 'chip_gpu_photonic_array',
    name: 'Photonic Focus Array',
    socket: 'GPU',
    computeCostTB: 2,
    rarity: 'common',
    description: '+15% Beam & Photonic damage and +10% resistance penetration.',
    craftCostFlux: 80,
    unlockHint: 'Unlocked by default.',
    effectKey: 'photonic_beam_boost',
    params: { dmgPct: 0.15, resPen: 0.1 },
  },
  {
    id: 'chip_gpu_graviton_amp',
    name: 'Graviton Well Amplifier',
    socket: 'GPU',
    computeCostTB: 4,
    rarity: 'rare',
    description: 'All [Field] zones gain +20% radius and +1.0s duration.',
    craftCostFlux: 150,
    unlockHint: 'Maintain 4 active fields simultaneously or craft via Blueprint Fab.',
    effectKey: 'field_radius_duration',
    params: { radiusPct: 0.2, durationBonusSec: 1.0 },
  },

  // RAM Socket (4)
  {
    id: 'chip_ram_giant_slayer',
    name: 'Giant-Slayer Heuristic',
    socket: 'RAM',
    computeCostTB: 6,
    rarity: 'overclock',
    description: 'Critical hits deal +5% of target current HP as true damage (capped at 2.5x base crit damage).',
    craftCostFlux: 240,
    unlockHint: 'Defeat Sector 4 Boss or craft via Blueprint Fab.',
    effectKey: 'crit_current_hp_pct',
    params: { currentHpPct: 0.05, capBaseCritMult: 2.5 },
  },
  {
    id: 'chip_ram_status_mux',
    name: 'Status Cache Multiplexer',
    socket: 'RAM',
    computeCostTB: 4,
    rarity: 'rare',
    description: 'Enemies take +8% bonus damage for each distinct status effect currently active on them.',
    craftCostFlux: 160,
    unlockHint: 'Apply 4 status types to a single boss or craft via Blueprint Fab.',
    effectKey: 'per_status_dmg_amp',
    params: { perStatusPct: 0.08 },
  },
  {
    id: 'chip_ram_exec_pointer',
    name: 'Execution Pointer',
    socket: 'RAM',
    computeCostTB: 4,
    rarity: 'rare',
    description: '+28% damage against enemies below 35% HP.',
    craftCostFlux: 140,
    unlockHint: 'Clear Stage 1-6 or craft via Blueprint Fab.',
    effectKey: 'low_hp_execute_amp',
    params: { hpThreshold: 0.35, bonusDmgPct: 0.28 },
  },
  {
    id: 'chip_ram_telemetry_buf',
    name: 'Telemetry Buffer',
    socket: 'RAM',
    computeCostTB: 2,
    rarity: 'common',
    description: '+20% duration on all inflicted status effects.',
    craftCostFlux: 80,
    unlockHint: 'Unlocked by default.',
    effectKey: 'status_duration_boost',
    params: { durationPct: 0.2 },
  },

  // PSU Socket (4)
  {
    id: 'chip_psu_reactive_cap',
    name: 'Reactive Capacitor',
    socket: 'PSU',
    computeCostTB: 4,
    rarity: 'rare',
    description: 'Blocks the first 5 Firewall hits per stage and emits an arena-wide paralyzing counter-pulse.',
    craftCostFlux: 160,
    unlockHint: 'Clear Sector 2 or craft via Blueprint Fab.',
    effectKey: 'block_first_n_hits_emp',
    params: { blocksPerStage: 5, pulseParalyzeSec: 0.8 },
  },
  {
    id: 'chip_psu_nano_mesh',
    name: 'Nano-Mesh Plating',
    socket: 'PSU',
    computeCostTB: 2,
    rarity: 'common',
    description: '+150 Firewall Max HP and +6 Armor.',
    craftCostFlux: 80,
    unlockHint: 'Unlocked by default.',
    effectKey: 'flat_hp_armor',
    params: { maxHp: 150, armor: 6 },
  },
  {
    id: 'chip_psu_overdrive_dynamo',
    name: 'Overdrive Dynamo',
    socket: 'PSU',
    computeCostTB: 5,
    rarity: 'rare',
    description: '+25% Overdrive charge gain and +1.5s Overdrive active duration.',
    craftCostFlux: 185,
    unlockHint: 'Activate Overdrive 5 times in one run or craft via Blueprint Fab.',
    effectKey: 'overdrive_amp',
    params: { chargePct: 0.25, durationBonusSec: 1.5 },
  },
  {
    id: 'chip_psu_bastion_tank',
    name: 'Bastion Surge Tank',
    socket: 'PSU',
    computeCostTB: 6,
    rarity: 'overclock',
    description: 'Restores 8% Firewall HP after each cleared wave; excess healing grants +10% ATK next wave.',
    craftCostFlux: 230,
    unlockHint: 'Clear Sector 5 or craft via Blueprint Fab.',
    effectKey: 'wave_clear_heal_overflow',
    params: { healPct: 0.08, overflowAtkPct: 0.1 },
  },

  // BUS Socket (4)
  {
    id: 'chip_bus_synergy_accel',
    name: 'Synergy Accelerator',
    socket: 'BUS',
    computeCostTB: 5,
    rarity: 'rare',
    description: 'Doubles (+100%) shop appearance weight for Combo & Keystone cards, but Common items cost +20%.',
    craftCostFlux: 195,
    unlockHint: 'Activate 2 Combos in a single run or craft via Blueprint Fab.',
    effectKey: 'shop_combo_keystone_weight',
    params: { weightMult: 2.0, commonCostMult: 1.2 },
  },
  {
    id: 'chip_bus_compound_ledger',
    name: 'Compound Ledger Bus',
    socket: 'BUS',
    computeCostTB: 4,
    rarity: 'rare',
    description: '+15 inter-wave Interest Cap and +12 Starting Data Shards.',
    craftCostFlux: 155,
    unlockHint: 'Earn 150 total Interest in one run or craft via Blueprint Fab.',
    effectKey: 'interest_cap_and_shards',
    params: { interestCapBonus: 15, startingShards: 12 },
  },
  {
    id: 'chip_bus_discount_relay',
    name: 'Clearance Protocol Bus',
    socket: 'BUS',
    computeCostTB: 3,
    rarity: 'common',
    description: 'First shop reroll each wave is 50% cheaper; all shop items cost -8%.',
    craftCostFlux: 110,
    unlockHint: 'Unlocked by default.',
    effectKey: 'shop_discount',
    params: { priceDiscountPct: 0.08, firstRerollDiscountPct: 0.5 },
  },
  {
    id: 'chip_bus_fifth_slot',
    name: 'Expanded Display Bus',
    socket: 'BUS',
    computeCostTB: 6,
    rarity: 'overclock',
    description: 'Inter-wave shop displays 5 cards instead of 4.',
    craftCostFlux: 240,
    unlockHint: 'Reach Endless Wave 25 or craft via Blueprint Fab.',
    effectKey: 'shop_extra_slot',
    params: { extraOfferings: 1 },
  },

  // LIDAR Socket (4)
  {
    id: 'chip_lidar_point_blank',
    name: 'Point-Blank Danger Protocol',
    socket: 'LIDAR',
    computeCostTB: 3,
    rarity: 'common',
    description: '+45% damage and +30% knockback against enemies inside the Danger Zone (Y < 400).',
    craftCostFlux: 115,
    unlockHint: 'Unlocked by default.',
    effectKey: 'danger_zone_amp',
    params: { dmgPct: 0.45, knockbackPct: 0.3 },
  },
  {
    id: 'chip_lidar_long_range',
    name: 'Long-Range Telemetry',
    socket: 'LIDAR',
    computeCostTB: 2,
    rarity: 'common',
    description: '+18% damage against enemies in upper midfield (Y > 750).',
    craftCostFlux: 80,
    unlockHint: 'Unlocked by default.',
    effectKey: 'far_range_amp',
    params: { dmgPct: 0.18, minY: 750 },
  },
  {
    id: 'chip_lidar_priority_lock',
    name: 'Priority Lock Amplifier',
    socket: 'LIDAR',
    computeCostTB: 4,
    rarity: 'rare',
    description: 'Priority Pinged target takes +30% damage from all weapons and +10% Crit Rate.',
    craftCostFlux: 150,
    unlockHint: 'Kill 20 Priority Pinged elites or craft via Blueprint Fab.',
    effectKey: 'priority_ping_amp',
    params: { dmgPct: 0.3, critRate: 0.1 },
  },
  {
    id: 'chip_lidar_boss_scanner',
    name: 'Boss Telemetry Scanner',
    socket: 'LIDAR',
    computeCostTB: 5,
    rarity: 'rare',
    description: '+25% damage to Bosses and Elites; boss shield segments take +40% damage.',
    craftCostFlux: 185,
    unlockHint: 'Defeat Sector 2 Boss or craft via Blueprint Fab.',
    effectKey: 'boss_elite_amp',
    params: { dmgPct: 0.25, shieldDmgPct: 0.4 },
  },
];

export function computeFirmwareBonuses(
  firmwareLevels: Record<string, number>,
): FirmwareBonusSummary {
  let rawAtkPct = 0;
  let rawHpPct = 0;
  let startingShards = 0;
  let freeRerollsPerRun = 0;
  let freeLocksBonus = 0;
  let chipCapacityBonus = 0;
  let overdriveGainPct = 0;
  let shardDropPct = 0;

  for (const node of FIRMWARE_TREE) {
    const rawLvl = firmwareLevels[node.id] ?? 0;
    const lvl = Math.max(0, Math.min(node.maxLevel, Math.floor(rawLvl)));
    if (lvl <= 0) continue;
    const totalVal = lvl * node.valuePerLevel;
    switch (node.statKey) {
      case 'atkPct':
        rawAtkPct += totalVal;
        break;
      case 'hpPct':
        rawHpPct += totalVal;
        break;
      case 'startingShards':
        startingShards += totalVal;
        break;
      case 'freeRerollsPerRun':
        freeRerollsPerRun += totalVal;
        break;
      case 'freeLocksBonus':
        freeLocksBonus += totalVal;
        break;
      case 'chipCapacityBonus':
        chipCapacityBonus += totalVal;
        break;
      case 'overdriveGainPct':
        overdriveGainPct += totalVal;
        break;
      case 'shardDropPct':
        shardDropPct += totalVal;
        break;
    }
  }

  // Enforce hard cap: atkPct + hpPct <= FIRMWARE_MAX_STAT_BOOST (0.25)
  let atkPct = rawAtkPct;
  let hpPct = rawHpPct;
  const totalStatBoost = atkPct + hpPct;
  if (totalStatBoost > FIRMWARE_MAX_STAT_BOOST && totalStatBoost > 0) {
    const scale = FIRMWARE_MAX_STAT_BOOST / totalStatBoost;
    atkPct *= scale;
    hpPct *= scale;
  }

  // Base capacity 20 TB + up to 4 TB from firmware = strictly capped at CHIP_MOTHERBOARD_MAX_TB (24 TB)
  const maxComputeTB = Math.min(CHIP_MOTHERBOARD_MAX_TB, 20 + chipCapacityBonus);

  return {
    atkPct,
    hpPct,
    startingShards,
    freeRerollsPerRun,
    freeLocksBonus,
    chipCapacityBonus,
    overdriveGainPct,
    shardDropPct,
    maxComputeTB,
  };
}

export function computeUsedComputeTB(
  equippedChipIds: readonly string[],
  chipLookup: (id: string) => AdaptiveChipDef | undefined,
): number {
  let total = 0;
  for (const id of equippedChipIds) {
    const chip = chipLookup(id);
    if (chip) {
      total += chip.computeCostTB;
    }
  }
  return total;
}

export function countEquippedChip(
  equippedChipIds: readonly string[],
  chipId: string,
): number {
  let count = 0;
  for (const id of equippedChipIds) {
    if (id === chipId) count += 1;
  }
  return count;
}

export interface EquipChipCheckResult {
  ok: boolean;
  reason?: string;
  reasonCode?: 'err.unknown_chip' | 'err.compute_exceeded';
  usedTB: number;
  nextTB: number;
}

/**
 * v2.0 Socket-Free Compute-Budget Equip Rule:
 * Chips are no longer restricted by hardware socket or uniqueness.
 * Duplicate chips may be stacked freely as long as total compute <= effectiveCap (<= 24 TB).
 */
export function canEquipChip(
  equippedChipIds: readonly string[],
  candidateChipId: string,
  chipLookup: (id: string) => AdaptiveChipDef | undefined,
  maxComputeTB: number = CHIP_MOTHERBOARD_MAX_TB,
  _replaceSameSocket: boolean = false,
  lang: LanguageCode = 'zh-TW',
): EquipChipCheckResult {
  const effectiveCap = Math.min(CHIP_MOTHERBOARD_MAX_TB, Math.max(0, maxComputeTB));
  const usedTB = computeUsedComputeTB(equippedChipIds, chipLookup);
  const candidate = chipLookup(candidateChipId);

  if (!candidate) {
    return {
      ok: false,
      reason: t('err.unknown_chip', lang),
      reasonCode: 'err.unknown_chip',
      usedTB,
      nextTB: usedTB,
    };
  }

  const nextTB = usedTB + candidate.computeCostTB;
  if (nextTB > effectiveCap) {
    return {
      ok: false,
      reason: `${t('err.compute_exceeded', lang)} (${nextTB}/${effectiveCap} TB)`,
      reasonCode: 'err.compute_exceeded',
      usedTB,
      nextTB,
    };
  }

  return { ok: true, usedTB, nextTB };
}

/** Deterministic salvage: returns 50% of craftCostFlux (zero RNG) */
export function salvageChip(
  chipId: string,
  chipLookup: (id: string) => AdaptiveChipDef | undefined,
): number {
  const chip = chipLookup(chipId);
  if (!chip) return 0;
  return Math.floor(chip.craftCostFlux * 0.5);
}

/** Deterministic Blueprint Fabrication: 100% targeted crafting, zero gacha, zero RNG */
export function craftChipDeterministic(
  save: PlayerSaveData,
  chipId: string,
  chipLookup: (id: string) => AdaptiveChipDef | undefined,
  lang: LanguageCode = 'zh-TW',
): {
  ok: boolean;
  save: PlayerSaveData;
  reason?: string;
  reasonCode?: 'err.unknown_chip' | 'err.chip_already_owned' | 'err.insufficient_flux';
} {
  const chip = chipLookup(chipId);
  if (!chip) {
    return {
      ok: false,
      save,
      reason: t('err.unknown_chip', lang),
      reasonCode: 'err.unknown_chip',
    };
  }
  if (save.unlockedChipIds.includes(chipId)) {
    return {
      ok: false,
      save,
      reason: t('err.chip_already_owned', lang),
      reasonCode: 'err.chip_already_owned',
    };
  }
  if (save.siliconFlux < chip.craftCostFlux) {
    return {
      ok: false,
      save,
      reason: `${t('err.insufficient_flux', lang)} (${save.siliconFlux}/${chip.craftCostFlux})`,
      reasonCode: 'err.insufficient_flux',
    };
  }

  const nextSave: PlayerSaveData = {
    ...save,
    siliconFlux: save.siliconFlux - chip.craftCostFlux,
    unlockedChipIds: [...save.unlockedChipIds, chipId],
  };
  return { ok: true, save: nextSave };
}
