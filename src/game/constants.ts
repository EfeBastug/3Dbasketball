import type {
  BallSkinId,
  CharacterAppearance,
  CharacterSkinId,
  CourtThemeId,
  HatStyle,
  PowerUpType,
  Vec3,
  VisorStyle,
} from '../types';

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

export const TUNING = {
  winScore: 20,
  flightMaxTime: 15,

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

  // Giant Slap ability (empty hand ONLY, 10s cooldown, 1s stun!)
  slapCooldown: 10,
  slapEnragedCooldown: 0.48,
  slapAnimDuration: 0.46,
  slapRange: 6.2,
  slapCloseRange: 3.4,
  slapKnockback: 19.5,
  slapStunDuration: 1.0,
  slapFlopDuration: 1.0,
  slapPickupLock: 1.05,

  // Enraged state (after getting hunted 3 times: 10s fast everything + unlimited slaps!)
  enragedHuntedThreshold: 3,
  enragedDuration: 10.0,
  enragedSpeedMult: 1.42,

  // Ball flight speeds (Avla / Hunt buffed so hunting is a strong option!)
  shotBaseSpeed: 7.375,
  huntSpeedMult: 1.38,
  groundViewAirAccel: 1.2,

  // Ball radii (bigger Hunter hitbox!)
  shotRadius: 0.36,
  huntRadius: 0.38,
  looseRadius: 0.26,
  userHunterHitRadius: 1.38,
  botHunterHitRadius: 1.08,

  pickupRadius: 1.35,
  pickupMaxY: 2.55,
  playerRadius: 0.95,

  shotBoostDuration: 0.5,
  shotBoostBonus: 0.7,
  shotFeintDuration: 0.35,
  shotFeintSlow: 0.8,
  huntTurboDuration: 0.5,
  huntTurboBonus: 0.5,

  // Power-ups: random every 10 - 30 seconds
  maxActivePowerUps: 2,
  powerUpSpawnMin: 10,
  powerUpSpawnMax: 30,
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

  // Gentle bump physics (non-disruptive player bump; big bounces on loose balls/slaps)
  gravity: 13.5,
  floorBounce: 0.64,
  wallBounce: 0.78,
  knockbackDrag: 5.8,
  bumpImpulse: 2.5,
  bumpMaxImpulse: 4.0,
  bumpCooldown: 0.78,
  ballBonkImpulse: 5.5,
};

export const HAT_STYLES: HatStyle[] = ['none', 'headband', 'beanie', 'cap', 'bucket', 'crown'];
export const VISOR_STYLES: VisorStyle[] = ['none', 'sport', 'cyber', 'shades'];

export const SKIN_COLOR_SWATCHES = [
  '#f7d2b4',
  '#ebb891',
  '#d99768',
  '#b9744d',
  '#8c5132',
  '#5c341f',
  '#7ae89a', // Goofy alien mint
  '#7bc8ff', // Goofy ice blue
];

export const GEAR_COLOR_SWATCHES = [
  '#1ca7ff',
  '#ff4b68',
  '#2fd179',
  '#9b62ff',
  '#ff8e2b',
  '#ffd84d',
  '#22293d',
  '#f5f8ff',
  '#ff4fd8',
  '#16b8b0',
];

export interface CharacterPresetDef {
  id: CharacterSkinId;
  icon: string;
  appearance: CharacterAppearance;
}

export const CHARACTER_PRESETS: Record<CharacterSkinId, CharacterPresetDef> = {
  street: {
    id: 'street',
    icon: '🏀',
    appearance: {
      hat: 'headband',
      hatColor: '#1ca7ff',
      visor: 'none',
      visorColor: '#4ef6ff',
      skinColor: '#e6a377',
      shirtColor: '#1ca7ff',
      shortsColor: '#113255',
      shoesColor: '#fafcff',
    },
  },
  chill: {
    id: 'chill',
    icon: '🧶',
    appearance: {
      hat: 'beanie',
      hatColor: '#ff4b68',
      visor: 'none',
      visorColor: '#22293d',
      skinColor: '#b9744d',
      shirtColor: '#ff4b68',
      shortsColor: '#3b1328',
      shoesColor: '#fafcff',
    },
  },
  mint: {
    id: 'mint',
    icon: '🧢',
    appearance: {
      hat: 'cap',
      hatColor: '#2fd179',
      visor: 'shades',
      visorColor: '#181e2c',
      skinColor: '#f0be96',
      shirtColor: '#2fd179',
      shortsColor: '#133b2e',
      shoesColor: '#ffd84d',
    },
  },
  cyber: {
    id: 'cyber',
    icon: '🕶️',
    appearance: {
      hat: 'none',
      hatColor: '#9b62ff',
      visor: 'cyber',
      visorColor: '#4ef6ff',
      skinColor: '#ce8a5e',
      shirtColor: '#9b62ff',
      shortsColor: '#211442',
      shoesColor: '#4ef6ff',
    },
  },
  fisher: {
    id: 'fisher',
    icon: '🎣',
    appearance: {
      hat: 'bucket',
      hatColor: '#ffd747',
      visor: 'none',
      visorColor: '#1ca7ff',
      skinColor: '#eeb68b',
      shirtColor: '#ff8e2b',
      shortsColor: '#1e5c6b',
      shoesColor: '#ffd747',
    },
  },
  king: {
    id: 'king',
    icon: '👑',
    appearance: {
      hat: 'crown',
      hatColor: '#ffd13b',
      visor: 'shades',
      visorColor: '#ffd13b',
      skinColor: '#c27c53',
      shirtColor: '#22293d',
      shortsColor: '#141824',
      shoesColor: '#ffd84d',
    },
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

export function cloneAppearance(a: CharacterAppearance): CharacterAppearance {
  return { ...a };
}

export function getPresetAppearance(skinId: CharacterSkinId): CharacterAppearance {
  const preset = CHARACTER_PRESETS[skinId] ?? CHARACTER_PRESETS.street;
  return cloneAppearance(preset.appearance);
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(hex: unknown, fallback: string): string {
  return typeof hex === 'string' && HEX_RE.test(hex.trim()) ? hex.trim().toLowerCase() : fallback;
}

export function sanitizeAppearance(
  raw?: Partial<CharacterAppearance> | null,
  fallbackPreset: CharacterSkinId = 'street'
): CharacterAppearance {
  const fb = getPresetAppearance(fallbackPreset);
  if (!raw) return fb;
  const hat: HatStyle = HAT_STYLES.includes(raw.hat as HatStyle) ? (raw.hat as HatStyle) : fb.hat;
  const visor: VisorStyle = VISOR_STYLES.includes(raw.visor as VisorStyle)
    ? (raw.visor as VisorStyle)
    : fb.visor;
  return {
    hat,
    hatColor: sanitizeHexColor(raw.hatColor, fb.hatColor),
    visor,
    visorColor: sanitizeHexColor(raw.visorColor, fb.visorColor),
    skinColor: sanitizeHexColor(raw.skinColor, fb.skinColor),
    shirtColor: sanitizeHexColor(raw.shirtColor, fb.shirtColor),
    shortsColor: sanitizeHexColor(raw.shortsColor, fb.shortsColor),
    shoesColor: sanitizeHexColor(raw.shoesColor, fb.shoesColor),
  };
}

export function appearanceKey(a: CharacterAppearance): string {
  return `${a.hat}|${a.hatColor}|${a.visor}|${a.visorColor}|${a.skinColor}|${a.shirtColor}|${a.shortsColor}|${a.shoesColor}`;
}

export function hexToNumber(hex: string, fallback = 0x1ca7ff): number {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return Number.isFinite(n) ? n : fallback;
}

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

export const DEFAULT_SLOT_SKINS: CharacterSkinId[] = ['street', 'chill', 'mint', 'cyber'];
export const DEFAULT_SLOT_BALLS: BallSkinId[] = ['classic', 'beach', 'melon', 'neon'];

export const POWERUP_META: Record<
  PowerUpType,
  { color: number; hex: string; icon: string; glowHex: string }
> = {
  freeze: { color: 0x52e5ff, hex: '#52e5ff', glowHex: '#a5f5ff', icon: '❄️' },
  lightning: { color: 0xffe14d, hex: '#ffe14d', glowHex: '#fff59d', icon: '⚡' },
  halo: { color: 0xffb830, hex: '#ffca4b', glowHex: '#fff0a8', icon: '😇' },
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
