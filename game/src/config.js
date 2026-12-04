// STARWARD v2 — shared tuning: palette, world anchors, act lighting rigs.
// Everything visual that more than one module needs lives here so the five
// acts stay consistent: one deep-space blue, one energy cyan, crystal violet,
// pirate ember red, alliance gold.

export const COLORS = {
  deep: 0x04122e,
  cyan: 0x37c8ff,
  thrust: 0x2f7bff,
  violet: 0xb78cff,
  ember: 0xff6a3c,
  gold: 0xf5c86b,
  hull: 0x9fb6d9,
  dark: 0x1a2438,
};

export const WORLD = {
  // name, position, radius — the fixed anchors every act is staged around.
  citadel: { name: 'Helios Citadel', pos: [-4300, 200, 2700], r: 300 },
  outpost: { name: 'Meridian Anchorage', pos: [300, -80, -1400], r: 170 },
  belt: { center: [-1900, 0, 600], r: 1500, rocks: 420 },
  wreck: { name: 'Farwatch Wreck', pos: [-1250, 140, -350], r: 130 },
  ailriss: { name: 'Vesper', pos: [3900, 350, 2900], r: 205, landable: true },
  terra: { name: 'Nova Terra', pos: [-5000, -700, 600], r: 320 },
  gate: { name: 'Farwatch Gate', pos: [5400, -200, -3400], r: 300 },
  // Eight scattered survey worlds. hue picks the procedural surface recipe.
  planets: [
    { name: 'Scarmark', pos: [-2600, 500, -2400], r: 120, hue: 0.08 },
    { name: 'Frostring', pos: [1500, -600, 1800], r: 95, hue: 0.55 },
    { name: 'Magcore', pos: [-600, 900, 3400], r: 110, hue: 0.03 },
    { name: 'Mistmarsh', pos: [2600, 200, -600], r: 88, hue: 0.36 },
    { name: 'Hush', pos: [-3600, -300, -600], r: 100, hue: 0.72 },
    { name: 'Twin Prime', pos: [800, 700, -3200], r: 76, hue: 0.62 },
    { name: 'Twin Second', pos: [1150, 640, -3050], r: 64, hue: 0.58 },
    { name: 'Emberfall', pos: [-1500, -900, 2400], r: 92, hue: 0.05 },
  ],
  derelicts: [
    { name: 'Nameless Ruin', pos: [-2900, 260, 1500], r: 60 },
    { name: 'Broken Freighter', pos: [2100, -350, 2900], r: 60 },
  ],
};

// Per-act lighting direction (plan §02): key light colour, fog, exposure,
// bloom strength and the environment tint the PMREM rig is graded with.
export const ACT_RIGS = [
  { key: 0xbfd9ff, keyI: 2.6, fog: 0x0a1c40, fogD: 0.000055, exp: 1.1, bloom: 0.75, env: 0.55, amb: 0x24406e },
  { key: 0xd8dee8, keyI: 2.2, fog: 0x27333f, fogD: 0.00011, exp: 1.02, bloom: 0.65, env: 0.4, amb: 0x1c2836 },
  { key: 0xffb36b, keyI: 2.8, fog: 0x3a2410, fogD: 0.00008, exp: 1.12, bloom: 0.8, env: 0.5, amb: 0x3a2a18 },
  { key: 0xff8a70, keyI: 2.5, fog: 0x2a0d08, fogD: 0.000075, exp: 1.08, bloom: 0.95, env: 0.45, amb: 0x361a12 },
  { key: 0xfff1cf, keyI: 2.7, fog: 0x0a1c40, fogD: 0.00003, exp: 1.16, bloom: 0.9, env: 0.65, amb: 0x2a3c5e },
];

export const SHIP_TUNING = {
  cruise: 95,          // constant forward speed, units per second
  boostMul: 2.6,        // Shift boost multiplier (burns fuel)
  brakeMul: 0.25,       // Space brake multiplier
  yawRate: 1.15,        // rad/s at full A/D
  pitchRate: 0.85,      // rad/s at full W/S
  fuelBurn: 1.15,       // per second while boosting
  shieldRegen: 2.4,     // per second after 5 s without damage
  cannonHeat: 0.22,     // per shot; 1.0 = overheated
  heatCool: 0.55,       // per second
  missileAmmo: 6,
  lockTime: 1.1,        // seconds of tracking to lock a missile
};

export const GRADE = {
  // score = data + artifacts*15 + crystals*25 + fragments*10 + boss bonus
  bossDestroyed: 40,
  bossDisabled: 30,
  bossParley: 35,
  fullSurvey: 5,
  sTime: 1500,          // generous v2 par: five acts, story-first pacing
};
