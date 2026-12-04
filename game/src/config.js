// STARWARD — Echoes of the Farwatch Gate
// config.js: every shared constant of the game lives here — palette, world anchors,
// ship tuning, planet catalogue and scoring weights. Other modules import from this
// file only; nothing here touches the DOM or three.js.

export const GAME_TITLE = 'STARWARD';
export const GAME_SUBTITLE = 'Echoes of the Farwatch Gate';
export const SHIP_NAME = 'Kestrel';
export const SHIP_REGISTRY = 'SV-KESTREL';
export const PILOT_NAME = 'Clara Hale';
export const WALLET_ADDRESS = '43fUcMgyyfuS1wrRYWk4B232j7VHrCQC3dLa53HvEL8T';

// Cinematic blue palette (design document, part 02).
export const PALETTE = {
  deepSpace: 0x04122e,
  energyCyan: 0x37c8ff,
  thrustBlue: 0x2f7bff,
  crystalViolet: 0xb78cff,
  pirateOrange: 0xff7a2a,
  pirateRed: 0xff4d4d,
  unionGold: 0xffd98a,
  floraPink: 0xd86fb0,
  floraViolet: 0x7a4fd0,
  beaconGold: 0xffc84d,
  hullWhite: 0xdfe8f2,
  hullShadow: 0x5a6c82,
};

// Fixed world anchors (design document: the map never randomises its landmarks).
export const ANCHORS = {
  headquarters: { position: [-4300, 200, 2700], radius: 300, name: 'Helios Citadel' },
  outpost: { position: [300, -80, -1400], radius: 170, name: 'Meridian Anchorage' },
  asteroidBelt: { position: [-1900, 0, 600], radius: 1500, count: 420 },
  vesper: { position: [3900, 350, 2900], radius: 205, name: 'Vesper' },
  novaTerra: { position: [-5000, -700, 600], radius: 320, name: 'Nova Terra' },
  signalBuoy: { position: [-1150, 140, -350], radius: 26, name: 'Signal Buoy' },
  wreck: { position: [-2950, 320, -2450], radius: 190, name: 'Farwatch Wreck' },
  escapePod: { position: [-2450, 180, -1950], radius: 22, name: 'Escape Pod' },
  gate: { position: [5400, 950, -3800], radius: 420, name: 'Farwatch Gate' },
  flagshipAmbush: { position: [1500, 300, 900], name: 'Redjaw Ambush Point' },
};

// The eight surveyable planets scattered around the lanes, plus Vesper and
// Nova Terra above. survey: 'surface' scan yields data, 'deep' scan yields the
// listed prize. fragmentId is set on the five planets whose deep layer hides a
// black-box fragment of the Farwatch.
export const PLANETS = [
  { id: 'frostring', name: 'Frostring', position: [-3600, -500, -800], radius: 150, kind: 'ice', data: 14, deepPrize: 'fragment', fragmentId: 'frag-frostring' },
  { id: 'scarmark', name: 'Scarmark', position: [1200, 700, -2900], radius: 170, kind: 'scarred', data: 16, deepPrize: 'fragment', fragmentId: 'frag-scarmark' },
  { id: 'magcore', name: 'Magcore', position: [-800, -900, 3400], radius: 160, kind: 'lava', data: 15, deepPrize: 'fragment', fragmentId: 'frag-magcore' },
  { id: 'mistmarsh', name: 'Mistmarsh', position: [2600, -600, 300], radius: 145, kind: 'mist', data: 12, deepPrize: 'fragment', fragmentId: 'frag-mistmarsh' },
  { id: 'hush', name: 'Hush', position: [600, 1200, 1500], radius: 130, kind: 'silent', data: 18, deepPrize: 'fragment', fragmentId: 'frag-hush' },
  { id: 'twin-prime', name: 'Twin Prime', position: [-1500, 800, -3400], radius: 120, kind: 'twin', data: 10, deepPrize: 'artifact' },
  { id: 'twin-second', name: 'Twin Second', position: [-1150, 860, -3250], radius: 95, kind: 'twin', data: 10, deepPrize: 'alloy' },
  { id: 'emberfall', name: 'Emberfall', position: [3400, -300, -1800], radius: 155, kind: 'ember', data: 13, deepPrize: 'artifact' },
];

// Ship tuning. The Kestrel always cruises; the pilot steers, pitches, boosts
// and brakes but never throttles to a stop in open space.
export const SHIP_TUNING = {
  cruiseSpeed: 120,
  boostSpeed: 330,
  brakeSpeed: 26,
  yawRate: 0.95, // radians per second at full A/D input
  pitchRate: 0.62,
  maxPitch: 0.85,
  boostFuelPerSecond: 0.55,
  cruiseFuelPerSecond: 0.045,
  scanFuelCost: 1.2,
  collisionHullLoss: 6,
};

// Surface tuning for the Vesper crystal fields.
export const SURFACE_TUNING = {
  walkSpeed: 26,
  jetSpeed: 15,
  gravity: -34,
  collectRange: 9,
  stormWarningSeconds: 75,
  stormEscapeSeconds: 45,
};

// Combat tuning. The flagship fight isreadable and winnable: readable, winnable, with
// three distinct resolutions (destroy, disable, negotiate).
export const COMBAT_TUNING = {
  flagshipHull: 100,
  flagshipCoreShare: 0.55, // core takes the majority of the kill
  engineHealth: 30,
  commsHealth: 22,
  fighterHealth: 12,
  cannonDamage: 2.6,
  cannonCooldown: 0.16,
  missileDamage: 9,
  missileLockSeconds: 1.1,
  missileCooldown: 0.9,
  shieldRegenDelay: 6,
  shieldRegenRate: 4.5,
  volleyWarningSeconds: 2.2,
  jumpChargeSeconds: 45,
  negotiateMinFragments: 6,
};

// Interaction rule (hard-won): every F action is hold-to-trigger with a short
// cooldown, never an edge trigger — low frame rates drop edges.
export const INTERACT = {
  holdSeconds: 1.4,
  cooldownSeconds: 1.0,
  dockRangePad: 190, // usable range = anchor radius + this pad
  landMaxSpeed: 60,
  landBandPad: 170, // orbit band = planet radius + this pad
};

// Scoring for the debrief screen (design: data + artifacts + crystals + feats).
export const SCORING = {
  artifactPoints: 15,
  crystalPoints: 25,
  flagshipDestroyedPoints: 40,
  surveyCompletePoints: 5,
  fragmentPoints: 6,
  endingPoints: 30,
  sRankMinScore: 320,
  sRankMaxSeconds: 1500,
};

// Act lighting moods: key light colour, fog colour, exposure, ambient warmth.
export const ACT_MOODS = [
  { key: 0xcfe8ff, fog: 0x061a38, exposure: 1.12, name: 'Departure' },
  { key: 0xe8f2f0, fog: 0x11242a, exposure: 1.02, name: 'The Wreck' },
  { key: 0xffc37a, fog: 0x2a1a10, exposure: 1.16, name: 'Crystal Fields' },
  { key: 0xff9a7a, fog: 0x2a0d0d, exposure: 1.08, name: 'Redjaw' },
  { key: 0xfff2cf, fog: 0x0a1c30, exposure: 1.2, name: 'Bring the Light Home' },
];
