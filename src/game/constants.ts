import type {
  BallSkinId,
  CharacterSkinId,
  CourtThemeId,
  PowerUpType,
  Vec3,
} from '../types';

/** Court bounds & geometry — faithfully matching basket_duello_3d_v56.html */
export const COURT = {
  minX: -24,
  maxX: 24,
  minZ: 0,
  maxZ: 52,
  width: 48,
  length: 52,
  hoop: { x: 0, y: 3.05, z: 2 } as Vec3,
  backboardZ: 1.0,
  basketRadius: 0.85,
  arcRadius: 36,
  paintHalfW: 5,
  paintLength: 12,
  midZ: 26,
};

/** Gameplay tuning — preserves original feel while adding sprint, slap, physics & power-ups */
export const TUNING = {
  winScore: 20,
  flightMaxTime: 15,

  // Ground movement speeds
  playerSpeedHeld: 10.2,
  playerSpeedFree: 12.2,
  botSpeedHeld: 9.5,
  botSpeedFree: 11.4,

  // Sprint & Stamina (ground players ONLY — never affects flying balls)
  sprintSpeedMult: 1.56,
  staminaMax: 100,
  staminaDrainPerSec: 32,
  staminaRegenPerSec: 23,
  staminaRegenDelay: 0.45,
  staminaRecoverThreshold: 22,

  // Slap ability (empty hand ONLY, 10 second cooldown)
  slapCooldown: 10,
  slapAnimDuration: 0.44,
  slapRange: 3.6,
  slapCloseRange: 2.35,
  slapKnockback: 18.5,
  slapFlopDuration: 0.85,
  slapPickupLock: 0.9,

  // Ball flight speeds
  shotBaseSpeed: 7.375,
  huntSpeedMult: 1.15,
  groundViewAirAccel: 1.2,

  // Ball radii
  shotRadius: 0.36,
  huntRadius: 0.24,
  looseRadius: 0.26,
  userHunterHitRadius: 0.9,

  // Pickup & player collision radii
  pickupRadius: 1.28,
  pickupMaxY: 1.75,
  playerRadius: 0.95,

  // Maneuvers
  shotBoostDuration: 0.5,
  shotBoostBonus: 0.7,
  shotFeintDuration: 0.35,
  shotFeintSlow: 0.8,
  huntTurboDuration: 0.5,
  huntTurboBonus: 0.5,

  // Power-ups (rare: 1 power-up every 30 seconds, randomly ground or air)
  maxActivePowerUps: 2,
  powerUpSpawnInterval: 30,
  powerUpLifetime: 22,
  groundPowerUpRadius: 1.45,
  airPowerUpRadius: 1.55,

  freezeDuration: 4.2,
  freezeAirSpeedFactor: 0.35,
  lightningDuration: 7.5,
  lightningGroundMult: 1.42,
  lightningAirMult: 1.42,
  haloDuration: 9.0,
  haloAuraRadius: 2.35,

  // Funny physics tuning
  gravity: 13.5,
  floorBounce: 0.64,
  wallBounce: 0.78,
  knockbackDrag: 5.2,
  bumpImpulse: 10.5,
  ballBonkImpulse: 6.8,
};

export interface CharacterSkinDef {
  id: CharacterSkinId;
  jersey: number;
  jerseyHex: string;
  trim: number;
  shorts: number;
  skin: number;
  accent: number;
  hatStyle: 'headband' | 'beanie' | 'cap' | 'visor' | 'bucket' | 'crown';
  hatColor: number;
  icon: string;
}

export const CHARACTER_SKINS: Record<CharacterSkinId, CharacterSkinDef> = {
  street: {
    id: 'street',
    jersey: 0x1ca7ff,
    jerseyHex: '#35baff',
    trim: 0xfff3b0,
    shorts: 0x113255,
    skin: 0xe6a377,
    accent: 0x6ae2ff,
    hatStyle: 'headband',
    hatColor: 0x1ca7ff,
    icon: '🏀',
  },
  chill: {
    id: 'chill',
    jersey: 0xff4b68,
    jerseyHex: '#ff6475',
    trim: 0xffffff,
    shorts: 0x3b1328,
    skin: 0xb9744d,
    accent: 0xff8fa0,
    hatStyle: 'beanie',
    hatColor: 0xff4b68,
    icon: '🧶',
  },
  mint: {
    id: 'mint',
    jersey: 0x2fd179,
    jerseyHex: '#5ce897',
    trim: 0xfff0a3,
    shorts: 0x133b2e,
    skin: 0xf0be96,
    accent: 0x8dffbe,
    hatStyle: 'cap',
    hatColor: 0x2fd179,
    icon: '🧢',
  },
  cyber: {
    id: 'cyber',
    jersey: 0x9b62ff,
    jerseyHex: '#b68aff',
    trim: 0x4ef6ff,
    shorts: 0x211442,
    skin: 0xce8a5e,
    accent: 0xd0b3ff,
    hatStyle: 'visor',
    hatColor: 0x4ef6ff,
    icon: '🕶️',
  },
  fisher: {
    id: 'fisher',
    jersey: 0xff8e2b,
    jerseyHex: '#ffa44d',
    trim: 0x27d1c6,
    shorts: 0x1e5c6b,
    skin: 0xeeb68b,
    accent: 0xffc66e,
    hatStyle: 'bucket',
    hatColor: 0xffd747,
    icon: '🎣',
  },
  king: {
    id: 'king',
    jersey: 0x22293d,
    jerseyHex: '#ffd84d',
    trim: 0xffd84d,
    shorts: 0x141824,
    skin: 0xc27c53,
    accent: 0xffe478,
    hatStyle: 'crown',
    hatColor: 0xffd13b,
    icon: '👑',
  },
};

export const CHARACTER_SKIN_IDS: CharacterSkinId[] = [
  'street',
  'chill',
  'mint',
  'cyber',
  'fisher',
  'king',
];

export interface BallSkinDef {
  id: BallSkinId;
  previewHex: string;
  accentHex: string;
  icon: string;
}

export const BALL_SKINS: Record<BallSkinId, BallSkinDef> = {
  classic: { id: 'classic', previewHex: '#f26a1b', accentHex: '#ffb067', icon: '🏀' },
  neon: { id: 'neon', previewHex: '#18e7ff', accentHex: '#ff48d8', icon: '⚡' },
  galaxy: { id: 'galaxy', previewHex: '#684aff', accentHex: '#b39cff', icon: '🌌' },
  gold: { id: 'gold', previewHex: '#ffc933', accentHex: '#fff3ad', icon: '🏆' },
  melon: { id: 'melon', previewHex: '#35bd5b', accentHex: '#ff5d73', icon: '🍉' },
  beach: { id: 'beach', previewHex: '#ff5c7c', accentHex: '#46dcff', icon: '🏖️' },
};

export const BALL_SKIN_IDS: BallSkinId[] = [
  'classic',
  'neon',
  'galaxy',
  'gold',
  'melon',
  'beach',
];

export const COURT_THEMES: CourtThemeId[] = ['rooftop', 'island', 'cyber', 'moon'];

export function randomCourtTheme(exclude?: CourtThemeId): CourtThemeId {
  const pool = exclude ? COURT_THEMES.filter((c) => c !== exclude) : COURT_THEMES;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Default fallback palettes by player slot index */
export const DEFAULT_SLOT_SKINS: CharacterSkinId[] = ['street', 'chill', 'mint', 'cyber'];
export const DEFAULT_SLOT_BALLS: BallSkinId[] = ['classic', 'beach', 'melon', 'neon'];

export function getSkinDef(skinId: CharacterSkinId): CharacterSkinDef {
  return CHARACTER_SKINS[skinId] ?? CHARACTER_SKINS.street;
}

export const POWERUP_META: Record<
  PowerUpType,
  { color: number; hex: string; icon: string; glowHex: string }
> = {
  freeze: {
    color: 0x52e5ff,
    hex: '#52e5ff',
    glowHex: '#a5f5ff',
    icon: '❄️',
  },
  lightning: {
    color: 0xffe14d,
    hex: '#ffe14d',
    glowHex: '#fff59d',
    icon: '⚡',
  },
  halo: {
    color: 0xffb830,
    hex: '#ffca4b',
    glowHex: '#fff0a8',
    icon: '😇',
  },
};

export const POWERUP_TYPES: PowerUpType[] = ['freeze', 'lightning', 'halo'];

export function getSpawnPositions(playerCount: number): Vec3[] {
  if (playerCount === 2) {
    return [
      { x: -5, y: 0, z: 43 },
      { x: 5, y: 0, z: 43 },
    ];
  }
  if (playerCount === 3) {
    return [
      { x: -6, y: 0, z: 43 },
      { x: 0, y: 0, z: 44 },
      { x: 6, y: 0, z: 43 },
    ];
  }
  return [
    { x: -9, y: 0, z: 43 },
    { x: -3, y: 0, z: 44 },
    { x: 3, y: 0, z: 44 },
    { x: 9, y: 0, z: 43 },
  ];
}
