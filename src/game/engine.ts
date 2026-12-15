import type {
  BallEntity,
  BallSkinId,
  CharacterAppearance,
  CharacterSkinId,
  CourtThemeId,
  EngineSnapshot,
  FlightKind,
  GameEvent,
  InputState,
  PlayerState,
  PowerUpItem,
  PowerUpType,
  Vec3,
} from '../types';
import {
  cloneAppearance,
  COURT,
  DEFAULT_SLOT_BALLS,
  DEFAULT_SLOT_SKINS,
  getPresetAppearance,
  getSpawnPositions,
  POWERUP_TYPES,
  randomCourtTheme,
  sanitizeAppearance,
  TUNING,
} from './constants';

const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const lenXZ = (a: Vec3): number => Math.hypot(a.x, a.z);
const unit = (a: Vec3): Vec3 => {
  const l = len(a);
  return l > 1e-6 ? mul(a, 1 / l) : v3(0, 0, -1);
};
const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

export interface PlayerSlotConfig {
  name: string;
  isBot: boolean;
  charSkin: CharacterSkinId;
  appearance?: CharacterAppearance;
  ballSkin: BallSkinId;
}

export interface MatchConfig {
  slots: PlayerSlotConfig[];
  courtTheme?: CourtThemeId;
  demo?: boolean;
  multiHuman?: boolean;
}

export class GameEngine {
  playerCount = 3;
  players: PlayerState[] = [];
  balls: BallEntity[] = [];
  powerUps: PowerUpItem[] = [];
  winner: number | null = null;
  demo = true;
  previewPosePlayer0 = false;
  multiHuman = false;
  courtTheme: CourtThemeId = 'rooftop';

  /** Brief hitstop timer for juicy impact feel */
  hitstopTimer = 0;
  /** Per-player camera roll bank angle during Hunt mode */
  playerBanks: number[] = [0, 0, 0, 0];
  /** Hoop net swish animation intensity (0..1) */
  netSwish = 0;
  /** Subtle global screen shake energy (0..1) */
  shakeEnergy = 0;

  private eventQueue: GameEvent[] = [];
  statusBanner = '';
  statusBannerTimer = 0;

  private nextPowerUpId = 1;
  private powerUpSpawnTimer = 18;
  private lastSpawnZone: 'ground' | 'air' = 'ground';

  private nextPowerUpDelay(): number {
    return (
      TUNING.powerUpSpawnMin +
      Math.random() * (TUNING.powerUpSpawnMax - TUNING.powerUpSpawnMin)
    );
  }

  private pickSpacedLaunchX(botId: number): number {
    let bestX = (Math.random() - 0.5) * 34;
    let bestMinDist = -1;
    for (let attempt = 0; attempt < 10; attempt++) {
      const cand = -18 + Math.random() * 36;
      let minDist = Infinity;
      for (const other of this.players) {
        if (other.id === botId) continue;
        minDist = Math.min(minDist, Math.abs(other.launchX - cand));
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestX = cand;
      }
    }
    return bestX;
  }

  constructor(playerCount = 3) {
    this.reset(playerCount, true);
  }

  get bank(): number {
    return this.playerBanks[0] ?? 0;
  }

  set bank(v: number) {
    this.playerBanks[0] = v;
  }

  getBank(playerId: number): number {
    return this.playerBanks[playerId] ?? 0;
  }

  /** Reset with simple solo/bot count OR full multiplayer MatchConfig */
  reset(
    countOrConfig: number | MatchConfig = this.playerCount,
    demo = false,
    userProfile?: {
      name?: string;
      charSkin?: CharacterSkinId;
      appearance?: CharacterAppearance;
      ballSkin?: BallSkinId;
    }
  ): void {
    let slots: PlayerSlotConfig[];
    let isDemo = demo;
    let isMultiHuman = false;
    let theme: CourtThemeId;

    if (typeof countOrConfig === 'number') {
      const count = clamp(Math.round(countOrConfig), 2, 4);
      slots = Array.from({ length: count }, (_, i) => {
        const skin =
          i === 0 && userProfile?.charSkin
            ? userProfile.charSkin
            : DEFAULT_SLOT_SKINS[i % DEFAULT_SLOT_SKINS.length];
        return {
          name: i === 0 ? userProfile?.name || 'SEN' : `BOT ${i}`,
          isBot: i !== 0 || demo,
          charSkin: skin,
          appearance:
            i === 0 && userProfile?.appearance
              ? sanitizeAppearance(userProfile.appearance, skin)
              : getPresetAppearance(skin),
          ballSkin:
            i === 0 && userProfile?.ballSkin
              ? userProfile.ballSkin
              : DEFAULT_SLOT_BALLS[i % DEFAULT_SLOT_BALLS.length],
        };
      });
      theme = randomCourtTheme(this.courtTheme);
    } else {
      slots = countOrConfig.slots.slice(0, 4);
      isDemo = !!countOrConfig.demo;
      isMultiHuman = !!countOrConfig.multiHuman;
      theme = countOrConfig.courtTheme ?? randomCourtTheme(this.courtTheme);
    }

    this.playerCount = clamp(slots.length, 2, 4);
    this.demo = isDemo;
    this.multiHuman = isMultiHuman;
    this.courtTheme = theme;
    this.winner = null;
    this.hitstopTimer = 0;
    this.playerBanks = new Array(this.playerCount).fill(0);
    this.netSwish = 0;
    this.shakeEnergy = 0;
    this.eventQueue = [];
    this.statusBanner = '';
    this.statusBannerTimer = 0;
    this.powerUps = [];
    this.powerUpSpawnTimer = this.nextPowerUpDelay();
    this.lastSpawnZone = Math.random() < 0.5 ? 'ground' : 'air';

    const spawns = getSpawnPositions(this.playerCount);
    this.players = spawns.map((pos, i) => {
      const cfg = slots[i];
      const charSkin = cfg?.charSkin ?? DEFAULT_SLOT_SKINS[i % DEFAULT_SLOT_SKINS.length];
      return {
        id: i,
        name: cfg?.name || (i === 0 ? 'Player 1' : `BOT ${i}`),
        isBot: cfg ? cfg.isBot : i !== 0,
        charSkin,
        appearance: cfg?.appearance
          ? cloneAppearance(cfg.appearance)
          : getPresetAppearance(charSkin),
        ballSkin: cfg?.ballSkin ?? DEFAULT_SLOT_BALLS[i % DEFAULT_SLOT_BALLS.length],
        p: { ...pos },
        knockVel: v3(),
        moveVel: v3(),
        heading: 0,
        speed: 0,
        walkPhase: i * 1.4,
        score: 0,
        stamina: TUNING.staminaMax,
        sprinting: false,
        staminaExhausted: false,
        staminaRegenDelay: 0,
        slapCooldown: 0,
        slapAnimTimer: 0,
        pickupLockTimer: 0,
        stunTimer: 0,
        huntedCount: 0,
        enragedTimer: 0,
        flopTimer: 0,
        flopAxisX: 0,
        flopAxisZ: 0,
        flopSpin: 0,
        squash: 0,
        squashVel: 0,
        headTiltX: 0,
        headTiltZ: 0,
        headVelX: 0,
        headVelZ: 0,
        bumpCooldown: 0,
        cheerTimer: 0,
        frozenTimer: 0,
        lightningTimer: 0,
        haloTimer: 0,
        launchX: (i - (this.playerCount - 1) / 2) * 10,
        lastRole: null,
        waitTimer: 0.2 + i * 0.25,
      };
    });

    this.balls = this.players.map((p, i) => ({
      id: i,
      skin: p.ballSkin,
      p: add(p.p, v3(0.62, 1.45, -0.38)),
      v: v3(),
      spin: v3(),
      state: 'held',
      kind: 'shot',
      owner: i,
      lastOwner: i,
      r: TUNING.looseRadius,
      t: 0,
      valid: false,
      trail: [],
      steerRemaining: 0,
      boostUsed: false,
      boostTime: 0,
      feintUsed: false,
      feintTime: 0,
      huntTurboUsed: false,
      huntTurboTime: 0,
      nextSkill: 0,
      lightningTimer: 0,
      haloTimer: 0,
      frozenTimer: 0,
      squash: 0,
      squashVel: 0,
    }));

    if (isDemo) {
      this.spawnPowerUp('air', 'halo');
    }
  }

  /** Update player 0's live appearance/skin/name in demo preview without restarting positions */
  applyPreviewProfile(
    name: string,
    charSkin: CharacterSkinId,
    appearance: CharacterAppearance,
    ballSkin: BallSkinId
  ): void {
    const p0 = this.players[0];
    if (!p0) return;
    p0.name = name;
    p0.charSkin = charSkin;
    p0.appearance = cloneAppearance(appearance);
    p0.ballSkin = ballSkin;
    const b0 = this.balls[0];
    if (b0 && (b0.owner === 0 || b0.lastOwner === 0)) {
      b0.skin = ballSkin;
    }
  }

  getSnapshot(events: GameEvent[] = []): EngineSnapshot {
    return {
      courtTheme: this.courtTheme,
      winner: this.winner,
      netSwish: this.netSwish,
      players: this.players.map((p) => ({
        ...p,
        p: { ...p.p },
        knockVel: { ...p.knockVel },
        moveVel: { ...p.moveVel },
      })),
      balls: this.balls.map((b) => ({
        ...b,
        p: { ...b.p },
        v: { ...b.v },
        spin: { ...b.spin },
        trail: b.trail.map((pt) => ({ ...pt })),
      })),
      powerUps: this.powerUps.map((pu) => ({ ...pu, p: { ...pu.p } })),
      events,
    };
  }

  applySnapshot(snap: EngineSnapshot): void {
    this.courtTheme = snap.courtTheme;
    this.winner = snap.winner;
    this.netSwish = snap.netSwish;
    this.playerCount = snap.players.length;
    this.players = snap.players;
    this.balls = snap.balls;
    this.powerUps = snap.powerUps;
    this.demo = false;
    this.multiHuman = true;
    while (this.playerBanks.length < this.playerCount) this.playerBanks.push(0);
  }

  /** Smoothly extrapolate online player & ball motion between server snapshots for silky 60fps rendering */
  extrapolateVisual(dt: number): void {
    const safeDt = Math.min(0.032, Math.max(0, dt));
    for (const p of this.players) {
      if (p.frozenTimer <= 0) {
        p.p.x = clamp(p.p.x + (p.moveVel.x + p.knockVel.x) * safeDt, COURT.minX + 0.6, COURT.maxX - 0.6);
        p.p.z = clamp(p.p.z + (p.moveVel.z + p.knockVel.z) * safeDt, COURT.minZ + 0.9, COURT.maxZ - 0.8);
        p.walkPhase += safeDt * (2.6 + p.speed * 1.18);
      }
    }
    for (const b of this.balls) {
      if (b.state === 'air') {
        const ownerP = this.players[b.owner];
        const fastMult = Math.max(
          b.lightningTimer > 0 ? TUNING.lightningAirMult : 1,
          ownerP && ownerP.enragedTimer > 0 ? TUNING.enragedSpeedMult : 1
        );
        const powerMult = fastMult * (b.frozenTimer > 0 ? TUNING.freezeAirSpeedFactor : 1);
        b.p.x = clamp(b.p.x + b.v.x * safeDt * powerMult, COURT.minX, COURT.maxX);
        b.p.z = clamp(b.p.z + b.v.z * safeDt * powerMult, COURT.minZ, COURT.maxZ);
      } else if (b.state === 'loose') {
        b.p.x = clamp(b.p.x + b.v.x * safeDt, COURT.minX + b.r, COURT.maxX - b.r);
        b.p.z = clamp(b.p.z + b.v.z * safeDt, COURT.minZ + b.r, COURT.maxZ - b.r);
        b.p.y = Math.max(b.r, b.p.y + b.v.y * safeDt);
      }
    }
  }

  drainEvents(): GameEvent[] {
    if (!this.eventQueue.length) return [];
    const out = this.eventQueue;
    this.eventQueue = [];
    return out;
  }

  private emit(ev: GameEvent): void {
    this.eventQueue.push(ev);
  }

  setBanner(key: string, duration = 2.0): void {
    this.statusBanner = key;
    this.statusBannerTimer = duration;
  }

  heldBall(playerId: number): BallEntity | undefined {
    return this.balls.find((b) => b.state === 'held' && b.owner === playerId);
  }

  airBall(playerId: number): BallEntity | undefined {
    return this.balls.find((b) => b.state === 'air' && b.owner === playerId);
  }

  enemyAirBalls(playerId: number): BallEntity[] {
    return this.balls.filter((b) => b.state === 'air' && b.owner !== playerId);
  }

  enemyShotBalls(playerId: number): BallEntity[] {
    return this.balls.filter((b) => b.state === 'air' && b.kind === 'shot' && b.owner !== playerId);
  }

  isOutsideArc(p: Vec3): boolean {
    return Math.hypot(p.x - COURT.hoop.x, p.z - COURT.hoop.z) >= COURT.arcRadius;
  }

  canShoot(playerId: number): boolean {
    const p = this.players[playerId];
    if (!p || this.winner !== null || p.frozenTimer > 0 || p.stunTimer > 0) return false;
    return !!this.heldBall(playerId) && !this.airBall(playerId) && this.isOutsideArc(p.p);
  }

  canHunt(playerId: number): boolean {
    const p = this.players[playerId];
    if (!p || this.winner !== null || p.frozenTimer > 0 || p.stunTimer > 0) return false;
    return !!this.heldBall(playerId) && !this.airBall(playerId) && this.enemyShotBalls(playerId).length > 0;
  }

  /** Slap ONLY works when hand is EMPTY, not flying, not frozen/stunned, and off cooldown (unlimited while enraged!) */
  canSlap(playerId: number): boolean {
    const p = this.players[playerId];
    if (!p || this.winner !== null || p.frozenTimer > 0 || p.stunTimer > 0) return false;
    return !this.heldBall(playerId) && !this.airBall(playerId) && p.slapCooldown <= 0;
  }

  private preferredTarget(playerId: number, origin: Vec3): BallEntity | undefined {
    const targets = this.enemyShotBalls(playerId);
    if (!targets.length) return undefined;
    return targets.sort((a, b) => {
      const da = len(sub(a.p, origin)) * (a.owner === 0 ? 0.85 : 1);
      const db = len(sub(b.p, origin)) * (b.owner === 0 ? 0.85 : 1);
      return da - db;
    })[0];
  }

  /** Empty-handed cartoon SLAP! Forces target to drop their ball with funny friendslop physics! */
  slap(playerId = 0): boolean {
    if (this.winner !== null) return false;
    if (playerId === 0 && this.demo) return false;
    const actor = this.players[playerId];
    if (!actor) return false;

    if (actor.frozenTimer > 0) {
      if (!this.multiHuman && playerId === 0) this.setBanner('hintFrozen', 1.4);
      return false;
    }
    if (actor.stunTimer > 0) {
      if (!this.multiHuman && playerId === 0) this.setBanner('hintStunned', 1.2);
      return false;
    }

    // Must have an EMPTY hand!
    if (this.heldBall(playerId) || this.airBall(playerId)) {
      if (!this.multiHuman && playerId === 0) this.setBanner('hintSlapEmptyOnly', 1.5);
      return false;
    }

    if (actor.slapCooldown > 0) return false;

    // Unlimited slaps while ENRAGED (tiny animation cadence); otherwise 10-second cooldown!
    actor.slapCooldown = actor.enragedTimer > 0 ? TUNING.slapEnragedCooldown : TUNING.slapCooldown;
    actor.slapAnimTimer = TUNING.slapAnimDuration;
    actor.squash = 0.28;
    actor.squashVel = -3.8;

    const fwdX = -Math.sin(actor.heading);
    const fwdZ = -Math.cos(actor.heading);

    // Small energetic lunge forward
    actor.knockVel.x += fwdX * 4.5;
    actor.knockVel.z += fwdZ * 4.5;

    // Find best rival in extended Giant Slap range (prioritize ball-carriers!)
    let bestTarget: PlayerState | null = null;
    let bestScore = Infinity;

    for (const other of this.players) {
      if (other.id === playerId) continue;
      const dx = other.p.x - actor.p.x;
      const dz = other.p.z - actor.p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > TUNING.slapRange) continue;

      const alignment = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dist > TUNING.slapCloseRange && alignment < -0.1) continue;

      const carriesBall = !!this.heldBall(other.id);
      const priorityScore = dist - (carriesBall ? 1.8 : 0);
      if (priorityScore < bestScore) {
        bestScore = priorityScore;
        bestTarget = other;
      }
    }

    if (bestTarget) {
      const dx = bestTarget.p.x - actor.p.x;
      const dz = bestTarget.p.z - actor.p.z;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist;
      const nz = dz / dist;

      actor.heading = Math.atan2(-nx, -nz);

      const victimBall = this.heldBall(bestTarget.id);
      if (victimBall) {
        this.dropBall(
          victimBall,
          v3(
            -nx * 3.8 + (Math.random() - 0.5) * 4.2,
            6.2 + Math.random() * 2.2,
            -nz * 3.8 + (Math.random() - 0.5) * 4.2
          )
        );
      }

      // 1-SECOND STUN + drop lockout + hilarious friendslop tumble!
      bestTarget.stunTimer = Math.max(bestTarget.stunTimer, TUNING.slapStunDuration);
      bestTarget.pickupLockTimer = Math.max(bestTarget.pickupLockTimer, TUNING.slapPickupLock);
      bestTarget.sprinting = false;
      bestTarget.moveVel.x = 0;
      bestTarget.moveVel.z = 0;

      const frozenSlideMult = bestTarget.frozenTimer > 0 ? 1.45 : 1;
      bestTarget.knockVel.x += nx * TUNING.slapKnockback * frozenSlideMult;
      bestTarget.knockVel.z += nz * TUNING.slapKnockback * frozenSlideMult;
      bestTarget.flopTimer = TUNING.slapFlopDuration;
      bestTarget.flopAxisX = nx;
      bestTarget.flopAxisZ = nz;
      bestTarget.flopSpin = (Math.random() > 0.5 ? 1 : -1) * 12;
      bestTarget.squash = -0.48;
      bestTarget.squashVel = 7.5;
      bestTarget.headVelX -= nz * 22;
      bestTarget.headVelZ += nx * 22;
      bestTarget.bumpCooldown = 0.85;

      const mid = v3((actor.p.x + bestTarget.p.x) * 0.5, 1.8, (actor.p.z + bestTarget.p.z) * 0.5);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
      this.shakeEnergy = Math.max(this.shakeEnergy, 0.5);

      this.emit({
        type: 'slap_hit',
        position: mid,
        actorId: playerId,
        targetId: bestTarget.id,
        intensity: 1.5,
      });
    } else {
      this.emit({
        type: 'slap_whiff',
        position: { x: actor.p.x + fwdX * 1.1, y: 1.7, z: actor.p.z + fwdZ * 1.1 },
        actorId: playerId,
      });
    }

    return true;
  }

  fire(playerId: number, kind: FlightKind): boolean {
    if (this.winner !== null) return false;
    if (playerId === 0 && this.demo) return false;
    const player = this.players[playerId];
    if (!player || player.frozenTimer > 0 || player.stunTimer > 0) {
      if (!this.multiHuman && playerId === 0) {
        if (player?.frozenTimer > 0) this.setBanner('hintFrozen', 1.4);
        else if (player?.stunTimer > 0) this.setBanner('hintStunned', 1.2);
      }
      return false;
    }

    const ball = this.heldBall(playerId);
    if (!ball || this.airBall(playerId)) return false;

    const target = this.preferredTarget(playerId, player.p);
    if (kind === 'shot' && !this.isOutsideArc(player.p)) return false;
    if (kind === 'hunt' && !target) return false;

    ball.state = 'air';
    ball.kind = kind;
    ball.owner = playerId;
    ball.lastOwner = playerId;
    ball.skin = player.ballSkin;
    ball.t = 0;
    ball.nextSkill = 0;
    ball.steerRemaining = 0;
    ball.boostUsed = false;
    ball.boostTime = 0;
    ball.feintUsed = false;
    ball.feintTime = 0;
    ball.huntTurboUsed = false;
    ball.huntTurboTime = 0;
    ball.trail = [];
    ball.valid = this.isOutsideArc(player.p);
    ball.p = v3(player.p.x, COURT.hoop.y, player.p.z);
    ball.r = kind === 'hunt' ? TUNING.huntRadius : TUNING.shotRadius;

    // Transfer player's active power-ups / enraged speed into the launched 3D ball (NOT sprint!)
    ball.lightningTimer = Math.max(player.lightningTimer, player.enragedTimer);
    ball.haloTimer = player.haloTimer;
    ball.frozenTimer = 0;
    ball.squash = 0.45;
    ball.squashVel = -3.5;

    const aim = kind === 'hunt' && target ? target.p : COURT.hoop;
    const dir = unit(v3(aim.x - ball.p.x, 0, aim.z - ball.p.z));
    const speed = TUNING.shotBaseSpeed * (kind === 'hunt' ? TUNING.huntSpeedMult : 1);
    ball.v = mul(dir, speed);
    ball.spin = v3(-dir.z * 9, 2.5, dir.x * 9);

    player.sprinting = false;
    player.squash = 0.32;
    player.squashVel = -4.2;
    player.heading = Math.atan2(-dir.x, -dir.z);
    player.headVelX -= 6;
    this.playerBanks[playerId] = 0;

    if (!this.multiHuman && playerId === 0) {
      this.setBanner(kind === 'shot' ? 'hintSwipeSteer' : 'hintHuntSwipe', 2.4);
    }

    this.emit({
      type: kind === 'shot' ? 'launch_shot' : 'launch_hunt',
      position: { ...ball.p },
      actorId: playerId,
    });
    return true;
  }

  triggerShotBoost(playerId = 0): boolean {
    const b = this.airBall(playerId);
    if (!b || b.state !== 'air' || b.kind !== 'shot' || b.boostUsed || b.feintTime > 0) return false;
    b.boostUsed = true;
    b.boostTime = TUNING.shotBoostDuration;
    b.squash = 0.42;
    this.emit({ type: 'maneuver_boost', position: { ...b.p }, actorId: playerId });
    return true;
  }

  triggerShotFeint(playerId = 0): boolean {
    const b = this.airBall(playerId);
    if (!b || b.state !== 'air' || b.kind !== 'shot' || b.feintUsed || b.boostTime > 0) return false;
    b.feintUsed = true;
    b.feintTime = TUNING.shotFeintDuration;
    b.squash = -0.35;
    this.emit({ type: 'maneuver_feint', position: { ...b.p }, actorId: playerId });
    return true;
  }

  triggerHuntTurbo(playerId = 0): boolean {
    const b = this.airBall(playerId);
    if (!b || b.state !== 'air' || b.kind !== 'hunt' || b.huntTurboUsed) return false;
    b.huntTurboUsed = true;
    b.huntTurboTime = TUNING.huntTurboDuration;
    this.shakeEnergy = Math.max(this.shakeEnergy, 0.25);
    this.emit({ type: 'maneuver_turbo', position: { ...b.p }, actorId: playerId });
    return true;
  }

  steerShotTowardAngle(targetAngleRad: number, playerId = 0): void {
    const b = this.airBall(playerId);
    if (!b || b.kind !== 'shot') return;
    const current = Math.atan2(b.v.z, b.v.x);
    b.steerRemaining = Math.atan2(Math.sin(targetAngleRad - current), Math.cos(targetAngleRad - current));
  }

  steerHuntDelta(deltaPx: number, playerId = 0): void {
    const b = this.airBall(playerId);
    if (!b || b.kind !== 'hunt') return;
    this.playerBanks[playerId] = clamp((this.playerBanks[playerId] ?? 0) + deltaPx * 0.0034, -0.38, 0.38);
    const angle = deltaPx * 0.0085;
    const vx = b.v.x;
    const vz = b.v.z;
    b.v = v3(vx * Math.cos(angle) - vz * Math.sin(angle), 0, vx * Math.sin(angle) + vz * Math.cos(angle));
  }

  private dropBall(b: BallEntity, scatterImpulse?: Vec3): void {
    b.boostTime = 0;
    b.feintTime = 0;
    b.huntTurboTime = 0;
    b.lightningTimer = 0;
    b.haloTimer = 0;
    b.frozenTimer = 0;
    b.state = 'loose';
    b.r = TUNING.looseRadius;
    b.trail = [];
    b.owner = -1;

    if (scatterImpulse) {
      b.v = scatterImpulse;
    } else {
      b.v = add(
        mul(b.v, 0.65 + Math.random() * 0.55),
        v3((Math.random() - 0.5) * 4.5, 2.2 + Math.random() * 3.8, (Math.random() - 0.5) * 4.5)
      );
    }
    b.spin = v3(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 18
    );
    b.squash = -0.3;
  }

  private awardScore(playerId: number, points: number, kind: 'basket' | 'hunt', pos: Vec3): void {
    if (this.winner !== null) return;
    const p = this.players[playerId];
    if (!p) return;

    if (!this.demo) {
      p.score += points;
    }
    p.cheerTimer = 1.25;
    p.squash = 0.4;
    p.squashVel = -3;

    if (kind === 'basket') {
      this.netSwish = 1.0;
      this.shakeEnergy = Math.max(this.shakeEnergy, playerId === 0 ? 0.55 : 0.25);
      this.emit({ type: 'score_basket', position: { ...pos }, actorId: playerId, points });
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.shakeEnergy = Math.max(this.shakeEnergy, playerId === 0 ? 0.7 : 0.3);
      this.emit({ type: 'score_hunt', position: { ...pos }, actorId: playerId, points });
    }

    if (!this.demo && p.score >= TUNING.winScore) {
      this.winner = playerId;
      this.emit({ type: 'win', position: { ...p.p }, actorId: playerId, points: p.score });
    }
  }

  /** Track shots hunted out of the air: 3 times triggers 10s ENRAGED mode! */
  private recordShotHunted(victimId: number): void {
    const victim = this.players[victimId];
    if (!victim || this.winner !== null) return;
    victim.huntedCount += 1;
    if (victim.huntedCount >= TUNING.enragedHuntedThreshold) {
      victim.huntedCount = 0;
      victim.enragedTimer = TUNING.enragedDuration;
      victim.slapCooldown = 0;
      victim.frozenTimer = 0;
      victim.stunTimer = 0;
      victim.squash = 0.45;
      victim.squashVel = -4;
      this.shakeEnergy = Math.max(this.shakeEnergy, 0.42);
      this.emit({
        type: 'enraged_start',
        position: { ...victim.p },
        actorId: victim.id,
      });
    }
  }

  private spawnPowerUp(zone: 'ground' | 'air', forcedType?: PowerUpType): void {
    const type = forcedType ?? POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    let pos: Vec3 = v3();

    for (let attempt = 0; attempt < 16; attempt++) {
      if (zone === 'ground') {
        pos = v3((Math.random() - 0.5) * 38, 1.15, 10 + Math.random() * 38);
      } else {
        pos = v3((Math.random() - 0.5) * 34, COURT.hoop.y, 8 + Math.random() * 29);
      }
      const tooCloseToOther = this.powerUps.some((item) => len(sub(item.p, pos)) < 7.5);
      const tooCloseToHoop = Math.hypot(pos.x - COURT.hoop.x, pos.z - COURT.hoop.z) < 5.5;
      const tooCloseToPlayer =
        zone === 'ground' && this.players.some((p) => Math.hypot(p.p.x - pos.x, p.p.z - pos.z) < 4.5);
      if (!tooCloseToOther && !tooCloseToHoop && !tooCloseToPlayer) break;
    }

    this.powerUps.push({
      id: this.nextPowerUpId++,
      type,
      zone,
      p: { ...pos },
      baseY: pos.y,
      age: 0,
      maxAge: TUNING.powerUpLifetime,
      radius: zone === 'ground' ? TUNING.groundPowerUpRadius : TUNING.airPowerUpRadius,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private activatePowerUp(actorId: number, item: PowerUpItem, airBall?: BallEntity): void {
    const actor = this.players[actorId];
    if (!actor) return;

    this.emit({
      type: 'powerup_pickup',
      position: { ...item.p },
      actorId,
      powerUp: item.type,
    });

    if (item.type === 'freeze') {
      for (const other of this.players) {
        if (other.id === actorId) continue;
        other.frozenTimer = TUNING.freezeDuration;
        other.sprinting = false;
        other.squash = -0.25;
        other.headVelZ += (Math.random() > 0.5 ? 1 : -1) * 7;
        other.knockVel = add(other.knockVel, mul(other.moveVel, 0.65));
      }
      for (const b of this.balls) {
        if (b.state === 'air' && b.owner !== actorId) {
          b.frozenTimer = TUNING.freezeDuration;
        }
      }
      this.shakeEnergy = Math.max(this.shakeEnergy, 0.32);
      this.emit({
        type: 'freeze_cast',
        position: { ...item.p },
        actorId,
        powerUp: 'freeze',
      });
    } else if (item.type === 'lightning') {
      actor.lightningTimer = Math.max(actor.lightningTimer, TUNING.lightningDuration);
      actor.squash = 0.35;
      if (airBall) {
        airBall.lightningTimer = Math.max(airBall.lightningTimer, TUNING.lightningDuration);
        airBall.squash = 0.35;
      }
    } else if (item.type === 'halo') {
      actor.haloTimer = Math.max(actor.haloTimer, TUNING.haloDuration);
      actor.squash = 0.35;
      if (airBall) {
        airBall.haloTimer = Math.max(airBall.haloTimer, TUNING.haloDuration);
        airBall.squash = 0.35;
      }
    }
  }

  step(rawDt: number, inputOrMap: InputState | Record<number, InputState>): void {
    const dt = Math.min(0.035, Math.max(0.0001, rawDt));

    this.netSwish = Math.max(0, this.netSwish - dt * 1.65);
    this.shakeEnergy = Math.max(0, this.shakeEnergy - dt * 2.4);
    this.statusBannerTimer = Math.max(0, this.statusBannerTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.winner !== null) {
      this.updateSpringJuice(dt);
      return;
    }

    const inputs: Record<number, InputState> =
      'joyX' in inputOrMap ? { 0: inputOrMap as InputState } : (inputOrMap as Record<number, InputState>);

    const groundViewBoost = !this.multiHuman && !this.airBall(0);

    // 1. Decay per-player timers
    for (const p of this.players) {
      p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);
      p.flopTimer = Math.max(0, p.flopTimer - dt);
      p.cheerTimer = Math.max(0, p.cheerTimer - dt);
      p.frozenTimer = Math.max(0, p.frozenTimer - dt);
      p.lightningTimer = Math.max(0, p.lightningTimer - dt);
      p.haloTimer = Math.max(0, p.haloTimer - dt);
      p.slapCooldown = Math.max(0, p.slapCooldown - dt);
      p.slapAnimTimer = Math.max(0, p.slapAnimTimer - dt);
      p.pickupLockTimer = Math.max(0, p.pickupLockTimer - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.enragedTimer = Math.max(0, p.enragedTimer - dt);
    }

    // 2. Drive human players & AI bots
    for (const p of this.players) {
      if (this.demo && this.previewPosePlayer0 && p.id === 0) {
        // Hold Player 0 posing upright toward the closeup customizer camera!
        p.moveVel.x = 0;
        p.moveVel.z = 0;
        p.knockVel.x = 0;
        p.knockVel.z = 0;
        p.heading = 0;
        p.flopTimer = 0;
        p.frozenTimer = 0;
        continue;
      }
      if (this.demo || p.isBot) {
        this.updateSingleBot(p.id, dt);
      } else {
        const inp = inputs[p.id] ?? { joyX: 0, joyZ: 0, sprint: false, keys: {} };
        this.updateHumanMovement(p, dt, inp);
      }
    }

    this.updatePlayerPhysicsAndCollisions(dt);

    // 3. Update balls (held, air, loose, scoring, bouncing)
    this.updateBalls(dt, inputs, groundViewBoost);

    // 4. Mid-air ball collisions + Halo aura zap/deflect
    this.resolveAirBallCollisions();

    // 5. Power-up spawning (rare: every 30s) & pickup checks
    this.updatePowerUps(dt);

    // 6. Spring physics for squash/stretch & bobbleheads
    this.updateSpringJuice(dt);
  }

  private updateStamina(p: PlayerState, dt: number, wantsSprint: boolean, isMoving: boolean): boolean {
    const canSprintNow =
      wantsSprint &&
      isMoving &&
      !p.staminaExhausted &&
      p.frozenTimer <= 0 &&
      p.stunTimer <= 0 &&
      !this.airBall(p.id) &&
      p.stamina > 0.5;

    if (canSprintNow) {
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - TUNING.staminaDrainPerSec * dt);
      p.staminaRegenDelay = TUNING.staminaRegenDelay;
      if (p.stamina <= 0.1) {
        p.stamina = 0;
        p.staminaExhausted = true;
        p.sprinting = false;
      }
      return true;
    }

    p.sprinting = false;
    if (p.staminaRegenDelay > 0) {
      p.staminaRegenDelay = Math.max(0, p.staminaRegenDelay - dt);
    } else if (p.stamina < TUNING.staminaMax) {
      p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRegenPerSec * dt);
      if (p.staminaExhausted && p.stamina >= TUNING.staminaRecoverThreshold) {
        p.staminaExhausted = false;
      }
    }
    return false;
  }

  private updateHumanMovement(p: PlayerState, dt: number, input: InputState): void {
    const myAir = this.airBall(p.id);
    if (!myAir && p.stunTimer <= 0) {
      let ix = input.joyX;
      let iz = input.joyZ;
      if (input.keys['d'] || input.keys['D'] || input.keys['ArrowRight']) ix += 1;
      if (input.keys['a'] || input.keys['A'] || input.keys['ArrowLeft']) ix -= 1;
      if (input.keys['w'] || input.keys['W'] || input.keys['ArrowUp']) iz += 1;
      if (input.keys['s'] || input.keys['S'] || input.keys['ArrowDown']) iz -= 1;

      const mag = Math.hypot(ix, iz);
      if (mag > 1) {
        ix /= mag;
        iz /= mag;
      }

      const wantsSprint = !!(input.sprint || input.keys['Shift']);
      const sprinting = this.updateStamina(p, dt, wantsSprint, mag > 0.15);

      const baseSpeed = this.heldBall(p.id) ? TUNING.playerSpeedHeld : TUNING.playerSpeedFree;
      const sprintMult = sprinting ? TUNING.sprintSpeedMult : 1;
      const fastMult = Math.max(
        p.lightningTimer > 0 ? TUNING.lightningGroundMult : 1,
        p.enragedTimer > 0 ? TUNING.enragedSpeedMult : 1
      );
      const frozenMult = p.frozenTimer > 0 ? 0.08 : 1;
      const moveSpeed = baseSpeed * sprintMult * fastMult * frozenMult;

      p.moveVel.x = ix * moveSpeed;
      p.moveVel.z = -iz * moveSpeed;
    } else {
      this.updateStamina(p, dt, false, false);
      p.moveVel.x *= Math.exp(-dt * 12);
      p.moveVel.z *= Math.exp(-dt * 12);
    }
  }

  private updateSingleBot(i: number, dt: number): void {
    const bot = this.players[i];
    const bb = this.heldBall(i);
    const ba = this.airBall(i);
    const enemy = this.preferredTarget(i, ba ? ba.p : bot.p);

    if (!ba) {
      if (bot.stunTimer > 0) {
        this.updateStamina(bot, dt, false, false);
        bot.moveVel.x *= Math.exp(-dt * 12);
        bot.moveVel.z *= Math.exp(-dt * 12);
        return;
      }

      let target: Vec3 | null = null;
      let wantsSprint = false;

      // Empty-handed bot slaps nearby ball-carriers (or goes on a hilarious slap rampage when ENRAGED!)
      if (!bb && bot.slapCooldown <= 0 && bot.frozenTimer <= 0) {
        const slapVictim = this.players.find(
          (o) =>
            o.id !== i &&
            o.stunTimer <= 0 &&
            (bot.enragedTimer > 0 || !!this.heldBall(o.id)) &&
            Math.hypot(o.p.x - bot.p.x, o.p.z - bot.p.z) < TUNING.slapRange * 0.85
        );
        if (slapVictim && (bot.enragedTimer > 0 || Math.random() < dt * 4.5)) {
          this.slap(i);
        }
      }

      const nearPowerUp = this.powerUps
        .filter((pu) => pu.zone === 'ground')
        .sort(
          (a, b) =>
            Math.hypot(a.p.x - bot.p.x, a.p.z - bot.p.z) - Math.hypot(b.p.x - bot.p.x, b.p.z - bot.p.z)
        )[0];

      if (nearPowerUp && Math.hypot(nearPowerUp.p.x - bot.p.x, nearPowerUp.p.z - bot.p.z) < 14) {
        target = nearPowerUp.p;
        wantsSprint = bot.stamina > 30;
      } else if (bb) {
        // Aim just outside the 36m arc at this bot's spaced lane (no wasted running all the way to z=45!)
        const laneX = clamp(bot.launchX, -20, 20);
        const arcZAtLane = COURT.hoop.z + Math.sqrt(Math.max(100, (COURT.arcRadius + 1.8) ** 2 - laneX * laneX));
        const shootZ = clamp(arcZAtLane, 33, 46);
        target = v3(laneX, 0, shootZ);
        if (!this.isOutsideArc(bot.p)) wantsSprint = bot.stamina > 25;
      } else {
        // Smart loose-ball selection: avoid dogpiling the exact same ball if another loose ball exists
        const looseBalls = this.balls.filter((b) => b.state === 'loose');
        const chosenLoose = looseBalls.sort((a, b) => {
          const scoreBall = (ball: BallEntity) => {
            const myDist = Math.hypot(ball.p.x - bot.p.x, ball.p.z - bot.p.z);
            let penalty = 0;
            for (const other of this.players) {
              if (other.id === i || !other.isBot || this.heldBall(other.id) || this.airBall(other.id)) continue;
              const otherDist = Math.hypot(ball.p.x - other.p.x, ball.p.z - other.p.z);
              if (otherDist + 1.5 < myDist) penalty += 10;
            }
            return myDist + penalty;
          };
          return scoreBall(a) - scoreBall(b);
        })[0];

        if (chosenLoose) {
          target = add(chosenLoose.p, mul(chosenLoose.v, 0.16));
          wantsSprint = Math.hypot(chosenLoose.p.x - bot.p.x, chosenLoose.p.z - bot.p.z) > 5 && bot.stamina > 30;
        } else {
          // No loose balls on court: chase closest ball-carrier to slap them if slap is ready!
          const carrier = this.players
            .filter((o) => o.id !== i && !!this.heldBall(o.id))
            .sort(
              (a, b) =>
                Math.hypot(a.p.x - bot.p.x, a.p.z - bot.p.z) - Math.hypot(b.p.x - bot.p.x, b.p.z - bot.p.z)
            )[0];
          if (carrier && bot.slapCooldown <= 1.2) {
            target = carrier.p;
            wantsSprint = bot.stamina > 35;
          } else {
            // Patrol midfield spacing cleanly while waiting for balls to drop
            target = v3(bot.launchX, 0, 28 + (i % 2) * 5);
          }
        }
      }

      if (target) {
        let dx = target.x - bot.p.x;
        let dz = target.z - bot.p.z;
        const d = Math.hypot(dx, dz);

        // Smooth personal-space separation so bots route around other players instead of clumping!
        let avoidX = 0;
        let avoidZ = 0;
        for (const other of this.players) {
          if (other.id === i) continue;
          const ox = bot.p.x - other.p.x;
          const oz = bot.p.z - other.p.z;
          const od = Math.hypot(ox, oz);
          if (od > 0.01 && od < 3.4) {
            const push = (1 - od / 3.4) * 1.45;
            avoidX += (ox / od) * push;
            avoidZ += (oz / od) * push;
          }
        }

        const sprinting = this.updateStamina(bot, dt, wantsSprint, d > 0.35);
        if (d > 0.35 || Math.hypot(avoidX, avoidZ) > 0.2) {
          let dirX = d > 0.01 ? dx / d : 0;
          let dirZ = d > 0.01 ? dz / d : 0;
          dirX += avoidX;
          dirZ += avoidZ;
          const dirLen = Math.hypot(dirX, dirZ) || 1;
          dirX /= dirLen;
          dirZ /= dirLen;

          const baseSpeed = bb ? TUNING.botSpeedHeld : TUNING.botSpeedFree;
          const sprintMult = sprinting ? TUNING.sprintSpeedMult : 1;
          const fastMult = Math.max(
            bot.lightningTimer > 0 ? TUNING.lightningGroundMult : 1,
            bot.enragedTimer > 0 ? TUNING.enragedSpeedMult : 1
          );
          const frozenMult = bot.frozenTimer > 0 ? 0.08 : 1;
          const maxSp = baseSpeed * sprintMult * fastMult * frozenMult;
          const sp = d > 0.35 ? Math.min(d / Math.max(dt, 0.016), maxSp) : maxSp * 0.55;
          bot.moveVel.x = dirX * sp;
          bot.moveVel.z = dirZ * sp;
        } else {
          bot.moveVel.x *= 0.7;
          bot.moveVel.z *= 0.7;
        }
      } else {
        this.updateStamina(bot, dt, false, false);
        bot.moveVel.x *= 0.85;
        bot.moveVel.z *= 0.85;
      }

      bot.waitTimer -= dt;
      if (bb && bot.waitTimer < 0 && bot.frozenTimer <= 0) {
        const valid = this.isOutsideArc(bot.p);
        const hunters = this.balls.filter((b) => b.state === 'air' && b.kind === 'hunt').length;
        // Don't dogpile all bots into hunting the same shot; prioritize active shooting & balanced hunting!
        let huntChance = hunters === 0 ? 0.45 : 0.12;
        if (bot.lastRole === 'hunt') huntChance *= 0.55;
        else if (bot.lastRole === 'shot') huntChance += 0.1;

        let role: FlightKind | null = null;
        if (valid) {
          role = enemy && Math.random() < huntChance ? 'hunt' : 'shot';
        } else if (enemy && hunters === 0 && Math.random() < 0.35) {
          role = 'hunt';
        }

        if (role && this.fire(i, role)) {
          bot.lastRole = role;
          bot.launchX = this.pickSpacedLaunchX(i);
          bot.waitTimer = 0.16 + Math.random() * 0.36;
        }
      }
    } else {
      this.updateStamina(bot, dt, false, false);
      bot.moveVel.x *= Math.exp(-dt * 8);
      bot.moveVel.z *= Math.exp(-dt * 8);

      let target: Vec3 = COURT.hoop;
      if (ba.kind === 'hunt' && enemy) {
        const rel = sub(enemy.p, ba.p);
        const v = enemy.v;
        const sp =
          TUNING.shotBaseSpeed *
          TUNING.huntSpeedMult *
          (ba.lightningTimer > 0 ? TUNING.lightningAirMult : 1);
        const A = dot(v, v) - sp * sp;
        const B = 2 * dot(rel, v);
        const C = dot(rel, rel);
        const disc = B * B - 4 * A * C;
        let t = 0;
        if (disc >= 0 && Math.abs(A) > 0.001) {
          const roots = [(-B - Math.sqrt(disc)) / (2 * A), (-B + Math.sqrt(disc)) / (2 * A)].filter(
            (x) => x > 0
          );
          if (roots.length) t = Math.min(...roots);
        }
        target = add(enemy.p, mul(v, clamp(t, 0, 0.85)));
      } else if (ba.kind === 'shot') {
        const nearAirPu = this.powerUps
          .filter((pu) => pu.zone === 'air')
          .find((pu) => lenXZ(sub(pu.p, ba.p)) < 8 && pu.p.z < ba.p.z);
        if (nearAirPu && lenXZ(sub(COURT.hoop, ba.p)) > 8) {
          target = nearAirPu.p;
        }
      }

      let desired = unit(v3(target.x - ba.p.x, 0, target.z - ba.p.z));

      if (ba.kind === 'shot') {
        const threat = this.enemyAirBalls(i)
          .filter((b) => b.kind === 'hunt')
          .sort((a, b) => len(sub(a.p, ba.p)) - len(sub(b.p, ba.p)))[0];
        if (threat) {
          const dist = len(sub(threat.p, ba.p));
          if (dist < 10 && len(sub(COURT.hoop, ba.p)) > 3.2) {
            const side = v3(-desired.z, 0, desired.x);
            const sign = dot(sub(threat.p, ba.p), side) > 0 ? -1 : 1;
            desired = unit(add(desired, mul(side, sign * (1 - dist / 12) * 1.15)));
            if (dist < 3.6 && ba.t > ba.nextSkill) {
              if (Math.random() < 0.38) {
                if (Math.random() < 0.5) this.triggerShotBoost(i);
                else this.triggerShotFeint(i);
              }
              ba.nextSkill = ba.t + 1.5;
            }
          }
        }
      }

      const turn = ba.kind === 'hunt' ? 3.3575 : 4.5;
      const baseSpeed = TUNING.shotBaseSpeed * (ba.kind === 'hunt' ? TUNING.huntSpeedMult : 1);
      ba.v = mul(unit(add(mul(unit(ba.v), 1 - dt * turn), mul(desired, dt * turn))), baseSpeed);
    }
  }

  private updatePlayerPhysicsAndCollisions(dt: number): void {
    for (const p of this.players) {
      const prevX = p.p.x;
      const prevZ = p.p.z;

      const drag = p.frozenTimer > 0 ? 1.15 : TUNING.knockbackDrag;
      p.knockVel.x *= Math.exp(-dt * drag);
      p.knockVel.z *= Math.exp(-dt * drag);

      p.p.x += (p.moveVel.x + p.knockVel.x) * dt;
      p.p.z += (p.moveVel.z + p.knockVel.z) * dt;

      if (p.p.x < COURT.minX + 0.6) {
        p.p.x = COURT.minX + 0.6;
        if (p.knockVel.x < -2) {
          p.knockVel.x *= -0.7;
          p.squash = -0.25;
        }
      } else if (p.p.x > COURT.maxX - 0.6) {
        p.p.x = COURT.maxX - 0.6;
        if (p.knockVel.x > 2) {
          p.knockVel.x *= -0.7;
          p.squash = -0.25;
        }
      }

      if (p.p.z < COURT.minZ + 0.9) {
        p.p.z = COURT.minZ + 0.9;
        if (p.knockVel.z < -2) {
          p.knockVel.z *= -0.7;
          p.squash = -0.25;
        }
      } else if (p.p.z > COURT.maxZ - 0.8) {
        p.p.z = COURT.maxZ - 0.8;
        if (p.knockVel.z > 2) {
          p.knockVel.z *= -0.7;
          p.squash = -0.25;
        }
      }

      const dx = p.p.x - prevX;
      const dz = p.p.z - prevZ;
      const frameSpeed = Math.hypot(dx, dz) / dt;
      const prevSpeed = p.speed;
      p.speed += (frameSpeed - p.speed) * Math.min(1, dt * 14);

      if (Math.hypot(p.moveVel.x, p.moveVel.z) > 0.4 && p.flopTimer <= 0 && p.frozenTimer <= 0) {
        const targetHeading = Math.atan2(-p.moveVel.x, -p.moveVel.z);
        const diff = Math.atan2(Math.sin(targetHeading - p.heading), Math.cos(targetHeading - p.heading));
        p.heading += diff * Math.min(1, dt * 12);
      }

      const accel = clamp((p.speed - prevSpeed) / dt, -35, 35);
      p.headVelX -= accel * 0.08 * dt;

      if (p.frozenTimer <= 0) {
        p.walkPhase += dt * (2.6 + p.speed * 1.18);
      }
    }

    // Player-vs-Player gentle non-disruptive bump (smooth separation + tiny nudge + sound, zero flop/stun!)
    const minDist = TUNING.playerRadius * 2;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.p.x - a.p.x;
        const dz = b.p.z - a.p.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= minDist) continue;

        const nx = dist > 0.001 ? dx / dist : Math.cos(i * 1.7);
        const nz = dist > 0.001 ? dz / dist : Math.sin(i * 1.7);
        const overlap = minDist - dist;

        a.p.x -= nx * overlap * 0.5;
        a.p.z -= nz * overlap * 0.5;
        b.p.x += nx * overlap * 0.5;
        b.p.z += nz * overlap * 0.5;

        if (a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
          const rvx = a.moveVel.x + a.knockVel.x - (b.moveVel.x + b.knockVel.x);
          const rvz = a.moveVel.z + a.knockVel.z - (b.moveVel.z + b.knockVel.z);
          const impactSpeed = Math.hypot(rvx, rvz);

          if (impactSpeed > 3.2) {
            const gentle = Math.min(TUNING.bumpMaxImpulse, TUNING.bumpImpulse + impactSpeed * 0.12);
            // Frozen players still slide humorously like curling stones when nudged!
            const impOnA = a.frozenTimer > 0 ? gentle * 3.4 : gentle;
            const impOnB = b.frozenTimer > 0 ? gentle * 3.4 : gentle;

            a.knockVel.x -= nx * impOnA;
            a.knockVel.z -= nz * impOnA;
            b.knockVel.x += nx * impOnB;
            b.knockVel.z += nz * impOnB;

            // Playful micro-squash & tiny bobblehead jiggle — zero movement interruption!
            a.squash = -0.14;
            a.squashVel = 3.2;
            b.squash = -0.14;
            b.squashVel = 3.2;
            a.headVelX += nz * 4.5;
            a.headVelZ -= nx * 4.5;
            b.headVelX -= nz * 4.5;
            b.headVelZ += nx * 4.5;

            a.bumpCooldown = TUNING.bumpCooldown;
            b.bumpCooldown = TUNING.bumpCooldown;

            const mid = v3((a.p.x + b.p.x) * 0.5, 1.5, (a.p.z + b.p.z) * 0.5);
            this.emit({
              type: 'bonk_player',
              position: mid,
              actorId: a.id,
              targetId: b.id,
              intensity: clamp(impactSpeed / 18, 0.35, 0.8),
            });
          }
        }
      }
    }
  }

  private updateBalls(
    dt: number,
    inputs: Record<number, InputState>,
    groundViewBoost: boolean
  ): void {
    // Human keyboard steering & hunter aim-assist for ALL human-controlled air balls!
    for (const p of this.players) {
      if (this.demo || p.isBot) continue;
      const air = this.airBall(p.id);
      if (!air) continue;
      const inp = inputs[p.id];
      if (inp) {
        const steerLR =
          (inp.keys['d'] || inp.keys['D'] || inp.keys['ArrowRight'] ? 1 : 0) -
          (inp.keys['a'] || inp.keys['A'] || inp.keys['ArrowLeft'] ? 1 : 0);
        const steerUD =
          (inp.keys['w'] || inp.keys['W'] || inp.keys['ArrowUp'] ? 1 : 0) -
          (inp.keys['s'] || inp.keys['S'] || inp.keys['ArrowDown'] ? 1 : 0);

        if (air.kind === 'shot' && (steerLR !== 0 || steerUD !== 0)) {
          this.steerShotTowardAngle(Math.atan2(-steerUD, steerLR), p.id);
        } else if (air.kind === 'hunt' && steerLR !== 0) {
          this.steerHuntDelta(steerLR * dt * 290, p.id);
        }
      }

      if (air.kind === 'hunt') {
        const forward = unit(air.v);
        let bestTarget: BallEntity | null = null;
        let bestAlign = Math.cos(0.28);
        for (const e of this.enemyShotBalls(p.id)) {
          const d = sub(e.p, air.p);
          const dist = len(d);
          if (dist > 18 || dist < 0.01) continue;
          const align = dot(forward, unit(d));
          if (align > bestAlign) {
            bestAlign = align;
            bestTarget = e;
          }
        }
        if (bestTarget) {
          const d = sub(bestTarget.p, air.p);
          const desired = unit(v3(d.x, 0, d.z));
          const speed = TUNING.shotBaseSpeed * TUNING.huntSpeedMult;
          air.v = mul(unit(add(mul(forward, 1 - dt * 2.3), mul(desired, dt * 2.3))), speed);
        }
      }
    }

    // Decay camera banks smoothly
    for (let i = 0; i < this.playerBanks.length; i++) {
      this.playerBanks[i] *= Math.pow(0.06, dt);
    }

    for (const b of this.balls) {
      if (b.state === 'held') {
        const owner = this.players[b.owner];
        if (!owner) continue;
        const dribble =
          owner.frozenTimer > 0 || owner.speed < 0.8
            ? 0
            : Math.abs(Math.sin(owner.walkPhase * 1.15)) * 0.42;
        const sideX = Math.cos(owner.heading) * 0.62 - Math.sin(owner.heading) * 0.38;
        const sideZ = -Math.sin(owner.heading) * 0.62 - Math.cos(owner.heading) * 0.38;
        b.p.x = owner.p.x + sideX;
        b.p.y = 1.45 - dribble;
        b.p.z = owner.p.z + sideZ;
        b.v.x = owner.moveVel.x;
        b.v.y = 0;
        b.v.z = owner.moveVel.z;
        continue;
      }

      const oldPos = { ...b.p };

      if (b.state === 'air') {
        b.lightningTimer = Math.max(0, b.lightningTimer - dt);
        b.haloTimer = Math.max(0, b.haloTimer - dt);
        b.frozenTimer = Math.max(0, b.frozenTimer - dt);

        const ownerPlayer = this.players[b.owner];
        if (ownerPlayer && !ownerPlayer.isBot && b.kind === 'shot' && Math.abs(b.steerRemaining) > 0.0001) {
          const maxStep = (Math.PI / 2 / 0.12) * dt;
          const angle = clamp(b.steerRemaining, -maxStep, maxStep);
          const vx = b.v.x;
          const vz = b.v.z;
          b.v = v3(
            vx * Math.cos(angle) - vz * Math.sin(angle),
            0,
            vx * Math.sin(angle) + vz * Math.cos(angle)
          );
          b.steerRemaining -= angle;
        }

        const feintStep = Math.min(dt, b.feintTime);
        b.feintTime = Math.max(0, b.feintTime - dt);
        const boostStep = Math.min(dt, b.boostTime);
        b.boostTime = Math.max(0, b.boostTime - dt);
        const turboStep = Math.min(dt, b.huntTurboTime);
        b.huntTurboTime = Math.max(0, b.huntTurboTime - dt);

        const maneuverScale =
          dt +
          TUNING.shotBoostBonus * boostStep -
          TUNING.shotFeintSlow * feintStep +
          TUNING.huntTurboBonus * turboStep;

        const enragedFast = ownerPlayer && ownerPlayer.enragedTimer > 0 ? TUNING.enragedSpeedMult : 1;
        const speedBoostMult = Math.max(
          b.lightningTimer > 0 ? TUNING.lightningAirMult : 1,
          enragedFast
        );
        const powerMult =
          speedBoostMult *
          (b.frozenTimer > 0 ? TUNING.freezeAirSpeedFactor : 1) *
          (groundViewBoost ? TUNING.groundViewAirAccel : 1);

        b.p = add(b.p, mul(b.v, maneuverScale * powerMult));
        b.p.y = COURT.hoop.y;

        b.spin.x = -b.v.z * 1.4 * powerMult;
        b.spin.z = b.v.x * 1.4 * powerMult;

        b.t += dt;
        if (b.t >= TUNING.flightMaxTime) {
          if (!this.multiHuman && b.owner === 0) this.setBanner('hintFlightExpired', 2.0);
          this.dropBall(b);
          continue;
        }

        if (!b.trail.length || len(sub(b.p, b.trail[b.trail.length - 1])) > 0.25) {
          b.trail.push({ ...b.p });
          if (b.trail.length > 16) b.trail.shift();
        }

        const seg = sub(b.p, oldPos);
        const segLenSq = dot(seg, seg) || 1;
        const frac = clamp(dot(sub(COURT.hoop, oldPos), seg) / segLenSq, 0, 1);
        const closestX = oldPos.x + seg.x * frac;
        const closestZ = oldPos.z + seg.z * frac;
        const distToHoop = Math.hypot(closestX - COURT.hoop.x, closestZ - COURT.hoop.z);

        if (b.kind === 'shot' && distToHoop <= COURT.basketRadius) {
          const scorer = b.owner;
          if (b.valid) {
            this.awardScore(scorer, 2, 'basket', COURT.hoop);
            b.p = v3(COURT.hoop.x, COURT.hoop.y - 0.35, COURT.hoop.z);
            this.dropBall(b, v3((Math.random() - 0.5) * 4.5, -2.5, 4.5 + Math.random() * 3.5));
          } else {
            if (!this.multiHuman && scorer === 0) this.setBanner('hintInsideLine', 2.0);
            this.dropBall(b);
          }
          continue;
        }

        if (
          b.p.z <= COURT.backboardZ + b.r &&
          Math.abs(b.p.x) <= 1.65 &&
          oldPos.z > COURT.backboardZ + b.r
        ) {
          b.p.z = COURT.backboardZ + b.r + 0.05;
          this.emit({ type: 'rim_bounce', position: { ...b.p }, actorId: b.owner });
          this.dropBall(
            b,
            v3(b.v.x * 0.5 + (Math.random() - 0.5) * 3, 2.5, Math.abs(b.v.z) * 0.65 + 2.5)
          );
          continue;
        }

        if (
          b.p.x < COURT.minX ||
          b.p.x > COURT.maxX ||
          b.p.z < COURT.minZ ||
          b.p.z > COURT.maxZ
        ) {
          const bounceVel = v3(
            b.p.x < COURT.minX || b.p.x > COURT.maxX ? -b.v.x * 0.55 : b.v.x * 0.4,
            2.2,
            b.p.z < COURT.minZ || b.p.z > COURT.maxZ ? -b.v.z * 0.55 : b.v.z * 0.4
          );
          b.p.x = clamp(b.p.x, COURT.minX + 0.3, COURT.maxX - 0.3);
          b.p.z = clamp(b.p.z, COURT.minZ + 0.3, COURT.maxZ - 0.3);
          if (!this.multiHuman && b.owner === 0) this.setBanner('hintOutOfBounds', 2.0);
          this.dropBall(b, bounceVel);
        }
      } else {
        // LOOSE BALL 3D PHYSICS
        b.v.y -= TUNING.gravity * dt;
        b.p = add(b.p, mul(b.v, dt));

        if (b.p.y < b.r) {
          b.p.y = b.r;
          const impact = Math.abs(b.v.y);
          if (impact > 1.3) {
            b.v.y = impact * TUNING.floorBounce;
            b.v.x *= 0.88;
            b.v.z *= 0.88;
            b.squash = -clamp(impact * 0.055, 0.12, 0.42);
            b.squashVel = 6.5;
            if (impact > 3.2) {
              this.emit({ type: 'floor_bounce', position: { ...b.p }, actorId: -1, intensity: impact });
            }
          } else {
            b.v.y = 0;
          }
        }

        b.v.x *= Math.exp(-dt * 0.65);
        b.v.z *= Math.exp(-dt * 0.65);
        b.spin.x = -b.v.z * 2.2;
        b.spin.z = b.v.x * 2.2;

        if (b.p.x < COURT.minX + b.r) {
          b.p.x = COURT.minX + b.r;
          b.v.x = Math.abs(b.v.x) * TUNING.wallBounce;
          b.squash = -0.25;
        } else if (b.p.x > COURT.maxX - b.r) {
          b.p.x = COURT.maxX - b.r;
          b.v.x = -Math.abs(b.v.x) * TUNING.wallBounce;
          b.squash = -0.25;
        }
        if (b.p.z < COURT.minZ + b.r) {
          b.p.z = COURT.minZ + b.r;
          b.v.z = Math.abs(b.v.z) * TUNING.wallBounce;
          b.squash = -0.25;
        } else if (b.p.z > COURT.maxZ - b.r) {
          b.p.z = COURT.maxZ - b.r;
          b.v.z = -Math.abs(b.v.z) * TUNING.wallBounce;
          b.squash = -0.25;
        }

        for (const p of this.players) {
          const distXZ = Math.hypot(b.p.x - p.p.x, b.p.z - p.p.z);
          const canCarry =
            !this.heldBall(p.id) &&
            !this.airBall(p.id) &&
            p.frozenTimer <= 0 &&
            p.stunTimer <= 0 &&
            p.pickupLockTimer <= 0;

          if (canCarry && b.p.y < TUNING.pickupMaxY && distXZ < TUNING.pickupRadius) {
            b.state = 'held';
            b.owner = p.id;
            b.lastOwner = p.id;
            b.skin = p.ballSkin;
            b.v = v3();
            p.squash = -0.18;
            break;
          } else if (
            !canCarry &&
            distXZ < TUNING.playerRadius + b.r &&
            b.p.y < 2.65 &&
            len(b.v) > 4.2 &&
            p.pickupLockTimer <= 0 &&
            p.bumpCooldown <= 0
          ) {
            // Only bonk off BUSY players (already holding a ball / frozen), with capped bounce height!
            const nx = distXZ > 0.01 ? (b.p.x - p.p.x) / distXZ : 1;
            const nz = distXZ > 0.01 ? (b.p.z - p.p.z) / distXZ : 0;
            const speed = len(b.v);
            b.v.x = nx * clamp(speed * 0.78, 4.5, 11);
            b.v.z = nz * clamp(speed * 0.78, 4.5, 11);
            b.v.y = clamp(Math.abs(b.v.y) * 0.5 + 2.6, 3.8, 7.2);
            b.squash = -0.32;

            p.knockVel.x -= nx * TUNING.ballBonkImpulse * 0.65;
            p.knockVel.z -= nz * TUNING.ballBonkImpulse * 0.65;
            p.headVelX += nz * 12;
            p.headVelZ -= nx * 12;
            p.squash = -0.22;
            p.bumpCooldown = 0.55;
            this.emit({
              type: 'bonk_ball',
              position: { ...b.p },
              actorId: p.id,
              intensity: clamp(speed / 12, 0.7, 1.3),
            });
          }
        }
      }
    }
  }

  private resolveAirBallCollisions(): void {
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i];
        const b = this.balls[j];
        if (a.state !== 'air' || b.state !== 'air' || a.owner === b.owner) continue;

        const d = len(sub(a.p, b.p));
        const aHalo = a.haloTimer > 0;
        const bHalo = b.haloTimer > 0;

        if (aHalo && !bHalo && d < TUNING.haloAuraRadius + b.r) {
          if (a.kind === 'hunt' && b.kind === 'shot') {
            const mid = mul(add(a.p, b.p), 0.5);
            this.emit({ type: 'halo_zap', position: mid, actorId: a.owner, targetId: b.owner });
            this.awardScore(a.owner, 1, 'hunt', mid);
            this.recordShotHunted(b.owner);
            const away = unit(sub(b.p, a.p));
            this.dropBall(b, add(mul(away, 13), v3(0, 6.5, 0)));
            this.dropBall(a, add(mul(away, -6), v3(0, 4.0, 0)));
            continue;
          } else if (a.kind === 'shot') {
            const away = unit(sub(b.p, a.p));
            this.emit({
              type: 'halo_deflect',
              position: { ...b.p },
              actorId: a.owner,
              targetId: b.owner,
            });
            a.squash = 0.35;
            this.dropBall(b, add(mul(away, 15), v3(0, 7.5, 0)));
            continue;
          }
        } else if (bHalo && !aHalo && d < TUNING.haloAuraRadius + a.r) {
          if (b.kind === 'hunt' && a.kind === 'shot') {
            const mid = mul(add(a.p, b.p), 0.5);
            this.emit({ type: 'halo_zap', position: mid, actorId: b.owner, targetId: a.owner });
            this.awardScore(b.owner, 1, 'hunt', mid);
            this.recordShotHunted(a.owner);
            const away = unit(sub(a.p, b.p));
            this.dropBall(a, add(mul(away, 13), v3(0, 6.5, 0)));
            this.dropBall(b, add(mul(away, -6), v3(0, 4.0, 0)));
            continue;
          } else if (b.kind === 'shot') {
            const away = unit(sub(a.p, b.p));
            this.emit({
              type: 'halo_deflect',
              position: { ...a.p },
              actorId: b.owner,
              targetId: a.owner,
            });
            b.squash = 0.35;
            this.dropBall(a, add(mul(away, 15), v3(0, 7.5, 0)));
            continue;
          }
        }

        const aHumanHunter =
          a.kind === 'hunt' && b.kind === 'shot' && this.players[a.owner] && !this.players[a.owner].isBot;
        const bHumanHunter =
          b.kind === 'hunt' && a.kind === 'shot' && this.players[b.owner] && !this.players[b.owner].isBot;
        const isHuntPair =
          (a.kind === 'hunt' && b.kind === 'shot') || (b.kind === 'hunt' && a.kind === 'shot');
        const hitDist =
          aHumanHunter || bHumanHunter
            ? TUNING.userHunterHitRadius
            : isHuntPair
              ? TUNING.botHunterHitRadius
              : a.r + b.r;

        if (d < hitDist) {
          const mid = mul(add(a.p, b.p), 0.5);
          if (a.kind === 'hunt' && b.kind === 'shot') {
            this.awardScore(a.owner, 1, 'hunt', mid);
            this.recordShotHunted(b.owner);
          } else if (b.kind === 'hunt' && a.kind === 'shot') {
            this.awardScore(b.owner, 1, 'hunt', mid);
            this.recordShotHunted(a.owner);
          } else {
            this.emit({
              type: 'bonk_ball',
              position: mid,
              actorId: a.owner,
              targetId: b.owner,
              intensity: 1.2,
            });
          }

          const dir = unit(sub(b.p, a.p));
          this.dropBall(
            a,
            add(mul(dir, -9.5), v3((Math.random() - 0.5) * 4, 5.5, (Math.random() - 0.5) * 4))
          );
          this.dropBall(
            b,
            add(mul(dir, 9.5), v3((Math.random() - 0.5) * 4, 5.5, (Math.random() - 0.5) * 4))
          );
        }
      }
    }

    for (const hunter of this.balls) {
      if (
        hunter.state === 'air' &&
        hunter.kind === 'hunt' &&
        !this.enemyShotBalls(hunter.owner).length
      ) {
        this.dropBall(hunter);
      }
    }
  }

  private updatePowerUps(dt: number): void {
    if (this.powerUps.length < TUNING.maxActivePowerUps) {
      this.powerUpSpawnTimer -= dt;
      if (this.powerUpSpawnTimer <= 0) {
        const zone: 'ground' | 'air' =
          Math.random() < 0.72
            ? this.lastSpawnZone === 'ground'
              ? 'air'
              : 'ground'
            : this.lastSpawnZone;
        this.lastSpawnZone = zone;
        this.spawnPowerUp(zone);
        this.powerUpSpawnTimer = this.nextPowerUpDelay();
      }
    }

    const remaining: PowerUpItem[] = [];
    for (const item of this.powerUps) {
      item.age += dt;
      item.bobPhase += dt * 3.1;
      item.p.y = item.baseY + Math.sin(item.bobPhase) * 0.25;

      if (item.age >= item.maxAge) continue;

      let picked = false;

      if (item.zone === 'ground') {
        for (const p of this.players) {
          if (p.frozenTimer > 0) continue;
          const dist = Math.hypot(p.p.x - item.p.x, p.p.z - item.p.z);
          if (dist < item.radius + TUNING.playerRadius * 0.55) {
            this.activatePowerUp(p.id, item);
            picked = true;
            break;
          }
        }
      } else {
        for (const b of this.balls) {
          if (b.state !== 'air') continue;
          const dist = Math.hypot(b.p.x - item.p.x, b.p.z - item.p.z);
          if (dist < item.radius + b.r + 0.35) {
            this.activatePowerUp(b.owner, item, b);
            picked = true;
            break;
          }
        }
      }

      if (!picked) {
        remaining.push(item);
      }
    }
    this.powerUps = remaining;
  }

  private updateSpringJuice(dt: number): void {
    const kSquash = 120;
    const cSquash = 11;
    const kHead = 85;
    const cHead = 7.5;

    for (const p of this.players) {
      const aSq = -kSquash * p.squash - cSquash * p.squashVel;
      p.squashVel += aSq * dt;
      p.squash = clamp(p.squash + p.squashVel * dt, -0.5, 0.5);

      const aHx = -kHead * p.headTiltX - cHead * p.headVelX;
      p.headVelX += aHx * dt;
      p.headTiltX = clamp(p.headTiltX + p.headVelX * dt, -0.75, 0.75);

      const aHz = -kHead * p.headTiltZ - cHead * p.headVelZ;
      p.headVelZ += aHz * dt;
      p.headTiltZ = clamp(p.headTiltZ + p.headVelZ * dt, -0.75, 0.75);
    }

    for (const b of this.balls) {
      const aSq = -150 * b.squash - 12 * b.squashVel;
      b.squashVel += aSq * dt;
      b.squash = clamp(b.squash + b.squashVel * dt, -0.45, 0.45);
    }
  }
}
