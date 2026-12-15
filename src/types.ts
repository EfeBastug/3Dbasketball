export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Lang = 'tr' | 'en';

export type BallState = 'held' | 'air' | 'loose';
export type FlightKind = 'shot' | 'hunt';
export type PowerUpType = 'freeze' | 'lightning' | 'halo';
export type PowerUpZone = 'ground' | 'air';

export type CharacterSkinId = 'street' | 'chill' | 'mint' | 'cyber' | 'fisher' | 'king';
export type HatStyle = 'none' | 'headband' | 'beanie' | 'cap' | 'bucket' | 'crown';
export type VisorStyle = 'none' | 'sport' | 'cyber' | 'shades';

export interface CharacterAppearance {
  hat: HatStyle;
  hatColor: string;
  visor: VisorStyle;
  visorColor: string;
  skinColor: string;
  shirtColor: string;
  shortsColor: string;
  shoesColor: string;
}

export interface SavedCustomLook {
  id: string;
  name: string;
  appearance: CharacterAppearance;
}

export type BallSkinId = 'classic' | 'neon' | 'galaxy' | 'gold' | 'melon' | 'beach';
export type CourtThemeId = 'rooftop' | 'island' | 'cyber' | 'moon';

export interface PlayerProfile {
  name: string;
  charSkin: CharacterSkinId;
  appearance: CharacterAppearance;
  ballSkin: BallSkinId;
}

export interface PowerUpItem {
  id: number;
  type: PowerUpType;
  zone: PowerUpZone;
  p: Vec3;
  baseY: number;
  age: number;
  maxAge: number;
  radius: number;
  bobPhase: number;
}

export interface PlayerState {
  id: number;
  name: string;
  isBot: boolean;
  charSkin: CharacterSkinId;
  appearance: CharacterAppearance;
  ballSkin: BallSkinId;

  p: Vec3;
  knockVel: Vec3;
  moveVel: Vec3;
  heading: number;
  speed: number;
  walkPhase: number;
  score: number;

  // Sprint & Stamina (ground players only!)
  stamina: number;
  sprinting: boolean;
  staminaExhausted: boolean;
  staminaRegenDelay: number;

  // Slap ability (empty hand only, 10s cooldown; unlimited while enraged!)
  slapCooldown: number;
  slapAnimTimer: number;
  pickupLockTimer: number;
  /** 1-second stun after getting hit by Giant Slap */
  stunTimer: number;

  // Enraged state (triggers after player's shots get hunted 3 times!)
  huntedCount: number;
  enragedTimer: number;

  // Funny "friendslop" physics state
  flopTimer: number;
  flopAxisX: number;
  flopAxisZ: number;
  flopSpin: number;
  squash: number;
  squashVel: number;
  headTiltX: number;
  headTiltZ: number;
  headVelX: number;
  headVelZ: number;
  bumpCooldown: number;
  cheerTimer: number;

  // Active power-up timers
  frozenTimer: number;
  lightningTimer: number;
  haloTimer: number;

  // Bot AI fields
  launchX: number;
  lastRole: FlightKind | null;
  waitTimer: number;
}

export interface BallEntity {
  id: number;
  skin: BallSkinId;
  p: Vec3;
  v: Vec3;
  spin: Vec3;
  state: BallState;
  kind: FlightKind;
  owner: number;
  lastOwner: number;
  r: number;
  t: number;
  valid: boolean;
  trail: Vec3[];

  steerRemaining: number;
  boostUsed: boolean;
  boostTime: number;
  feintUsed: boolean;
  feintTime: number;
  huntTurboUsed: boolean;
  huntTurboTime: number;
  nextSkill: number;

  lightningTimer: number;
  haloTimer: number;
  frozenTimer: number;

  squash: number;
  squashVel: number;
}

export type GameEventType =
  | 'score_basket'
  | 'score_hunt'
  | 'bonk_player'
  | 'bonk_ball'
  | 'slap_hit'
  | 'slap_whiff'
  | 'enraged_start'
  | 'powerup_pickup'
  | 'halo_zap'
  | 'halo_deflect'
  | 'freeze_cast'
  | 'rim_bounce'
  | 'floor_bounce'
  | 'launch_shot'
  | 'launch_hunt'
  | 'maneuver_boost'
  | 'maneuver_feint'
  | 'maneuver_turbo'
  | 'win';

export interface GameEvent {
  type: GameEventType;
  position: Vec3;
  actorId: number;
  targetId?: number;
  points?: number;
  powerUp?: PowerUpType;
  intensity?: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  position?: Vec3;
  screenCenter?: boolean;
  age: number;
  duration: number;
}

export interface InputState {
  joyX: number;
  joyZ: number;
  sprint: boolean;
  keys: Record<string, boolean>;
}

export interface EngineSnapshot {
  courtTheme: CourtThemeId;
  winner: number | null;
  netSwish: number;
  players: PlayerState[];
  balls: BallEntity[];
  powerUps: PowerUpItem[];
  events: GameEvent[];
}
