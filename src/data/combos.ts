import type { ComboCardDef } from '../types/contracts.ts';

export const BASE_COMBOS: readonly ComboCardDef[] = [
  {
    id: 'combo_super_ignition',
    name: 'Super Ignition',
    skillA: 'napalm_missile',
    skillB: 'pulse_beam',
    description:
      'Pulse Beam sweeping enemies with >= 5 Burn detonates a supercritical fire cloud and spreads remaining Burn stacks to nearby foes.',
    cost: 42,
    effectKey: 'super_ignition',
    params: { minBurnStacks: 5, detonateMult: 2.2, spreadRadius: 150 },
  },
  {
    id: 'combo_gravity_singularity',
    name: 'Gravity Singularity',
    skillA: 'vortex_well',
    skillB: 'siege_mortar',
    description:
      'Siege Mortar shells landing inside a Vortex Well become dark-matter gravity bombs with +80% blast radius and secondary center pull.',
    cost: 44,
    effectKey: 'gravity_singularity',
    params: { radiusMult: 1.8, bonusDamageMult: 1.35, secondaryPull: 220 },
  },
  {
    id: 'combo_refraction_web',
    name: 'Refraction Web',
    skillA: 'focus_lance',
    skillB: 'stasis_field',
    description:
      'Focus Lance spawns a micro Stasis Field every 1s under its target, and refracts through any Stasis Field to link up to 5 enemies.',
    cost: 45,
    effectKey: 'refraction_web',
    params: { microFieldIntervalSec: 1.0, maxRefractTargets: 5, refractDmgMult: 0.65 },
  },
  {
    id: 'combo_phantom_replication',
    name: 'Phantom Replication',
    skillA: 'phantom_dart',
    skillB: 'stasis_field',
    description:
      'Phantom Darts crossing a Stasis Field boundary split into two 75% damage mirage darts (up to 2 splits per dart).',
    cost: 42,
    effectKey: 'phantom_replication',
    params: { cloneDmgMult: 0.75, maxSplits: 2 },
  },
  {
    id: 'combo_debuff_executioner',
    name: 'Debuff Executioner',
    skillA: 'pulse_beam',
    skillB: 'arc_orb',
    description:
      'Arc Orb paralyze also inflicts Vulnerable; Pulse Beam hitting Slow + Paralyze + Vulnerable deals +4% Max HP plasma damage (capped vs bosses).',
    cost: 46,
    effectKey: 'debuff_executioner',
    params: { maxHpPct: 0.04, bossCapMult: 3.0 },
  },
  {
    id: 'combo_drone_mirage',
    name: 'Drone Mirage',
    skillA: 'matrix_drone',
    skillB: 'bounce_capacitor',
    description:
      'Each Bounce Capacitor detonation spawns a 5s voltaic mirage drone inheriting all Matrix Drone Chain evolutions.',
    cost: 44,
    effectKey: 'drone_mirage',
    params: { mirageDurationSec: 5.0, mirageDmgMult: 0.85 },
  },
  {
    id: 'combo_inferno_wheel_mine',
    name: 'Inferno Wheel-Mine',
    skillA: 'blaze_saw',
    skillB: 'siege_mortar',
    description:
      'Siege Mortar impacts deploy a stationary Blaze Saw at the crater, creating a burning perimeter barricade.',
    cost: 42,
    effectKey: 'inferno_wheel_mine',
    params: { sawDurationSec: 4.5, sawDmgMult: 0.8 },
  },
  {
    id: 'combo_superconductor_rail',
    name: 'Superconductor Rail',
    skillA: 'autocannon',
    skillB: 'arc_orb',
    description:
      'Autocannon rounds passing through an Arc Orb supercharge into lightning rail-slugs that chain to 3 enemies on hit.',
    cost: 40,
    effectKey: 'superconductor_rail',
    params: { bonusDmgMult: 1.4, chainTargets: 3, chainRange: 170 },
  },
  {
    id: 'combo_plasma_cyclone',
    name: 'Plasma Cyclone',
    skillA: 'blaze_saw',
    skillB: 'vortex_well',
    description:
      'Blaze Saws entering a Vortex Well fuse into a spinning Plasma Cyclone that pulls foes and applies Burn & Shatter at 2x rate.',
    cost: 46,
    effectKey: 'plasma_cyclone',
    params: { tickRateMult: 2.0, bonusDpsMult: 1.5, pullBonus: 140 },
  },
  {
    id: 'combo_overload_cascade',
    name: 'Overload Cascade',
    skillA: 'arc_orb',
    skillB: 'bounce_capacitor',
    description:
      'Every 15 combined chain jumps calls down a 400% AOE orbital thunderbolt on the highest-HP enemy.',
    cost: 45,
    effectKey: 'overload_cascade',
    params: { jumpsRequired: 15, strikeDmgMult: 4.0, strikeRadius: 165 },
  },
];
