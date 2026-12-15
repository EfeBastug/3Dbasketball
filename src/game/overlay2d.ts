import type { I18n } from '../i18n';
import type { FloatingCallout, GameEvent, Vec3 } from '../types';
import { POWERUP_META, TUNING } from './constants';
import type { GameEngine } from './engine';
import type { GameScene3D } from './scene3d';

export class Overlay2D {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callouts: FloatingCallout[] = [];
  private nextCalloutId = 1;
  private flashColor = '';
  private flashAlpha = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear(): void {
    this.callouts = [];
    this.flashAlpha = 0;
  }

  pushEvents(events: GameEvent[], engine: GameEngine, localPlayerId: number, i18n: I18n): void {
    const t = i18n.t;
    for (const ev of events) {
      const actorName = engine.players[ev.actorId]?.name ?? (ev.actorId === localPlayerId ? t.you : t.bot(ev.actorId));
      const isLocal = ev.actorId === localPlayerId;

      if (ev.type === 'score_basket') {
        this.addCallout({
          text: `+2 ${t.calloutBasket}`,
          subtext: actorName,
          color: '#ffe15a',
          screenCenter: isLocal,
          position: isLocal ? undefined : { x: ev.position.x, y: ev.position.y + 1.4, z: ev.position.z },
          duration: isLocal ? 1.25 : 1.0,
        });
        if (isLocal) {
          this.flashColor = 'rgba(255, 224, 92, 0.32)';
          this.flashAlpha = 1;
        }
      } else if (ev.type === 'score_hunt') {
        this.addCallout({
          text: `+1 ${t.calloutHit}`,
          subtext: actorName,
          color: '#5ef2ff',
          screenCenter: isLocal,
          position: isLocal ? undefined : { x: ev.position.x, y: ev.position.y + 1.2, z: ev.position.z },
          duration: isLocal ? 1.15 : 0.9,
        });
        if (isLocal) {
          this.flashColor = 'rgba(110, 244, 255, 0.36)';
          this.flashAlpha = 1;
        }
      } else if (ev.type === 'slap_hit') {
        this.addCallout({
          text: `👋 ${t.calloutSlap}`,
          subtext: t.calloutStun,
          color: '#ff5ca8',
          position: { x: ev.position.x, y: ev.position.y + 1.8, z: ev.position.z },
          duration: 1.05,
        });
        if (isLocal || ev.targetId === localPlayerId) {
          this.flashColor = 'rgba(255, 92, 168, 0.34)';
          this.flashAlpha = 0.9;
        }
      } else if (ev.type === 'enraged_start') {
        this.addCallout({
          text: `🤬 ${t.calloutEnraged}`,
          subtext: actorName,
          color: '#ff3333',
          screenCenter: isLocal,
          position: isLocal ? undefined : { x: ev.position.x, y: ev.position.y + 2.4, z: ev.position.z },
          duration: 1.4,
        });
        if (isLocal) {
          this.flashColor = 'rgba(255, 34, 34, 0.42)';
          this.flashAlpha = 1;
        }
      } else if (ev.type === 'bonk_ball') {
        this.addCallout({
          text: t.calloutBonk,
          color: '#ff9d47',
          position: { x: ev.position.x, y: ev.position.y + 1.6, z: ev.position.z },
          duration: 0.72,
        });
      } else if (ev.type === 'halo_zap') {
        this.addCallout({
          text: `😇 ${t.calloutHaloZap}`,
          color: '#ffd44f',
          screenCenter: isLocal,
          position: isLocal ? undefined : { x: ev.position.x, y: ev.position.y + 1.5, z: ev.position.z },
          duration: 1.0,
        });
      } else if (ev.type === 'halo_deflect') {
        this.addCallout({
          text: `😇 ${t.calloutHaloDeflect}`,
          color: '#ffd44f',
          position: { x: ev.position.x, y: ev.position.y + 1.4, z: ev.position.z },
          duration: 0.95,
        });
      } else if (ev.type === 'powerup_pickup' && ev.powerUp) {
        const meta = POWERUP_META[ev.powerUp];
        const label =
          ev.powerUp === 'freeze'
            ? t.calloutFreeze
            : ev.powerUp === 'lightning'
              ? t.calloutLightning
              : t.calloutHalo;
        this.addCallout({
          text: `${meta.icon} ${label}`,
          color: meta.hex,
          screenCenter: isLocal,
          position: isLocal ? undefined : { x: ev.position.x, y: ev.position.y + 1.5, z: ev.position.z },
          duration: 1.05,
        });
        if (isLocal) {
          this.flashColor = `${meta.hex}44`;
          this.flashAlpha = 0.9;
        }
      }
    }
  }

  private addCallout(opts: Omit<FloatingCallout, 'id' | 'age'>): void {
    this.callouts.push({ id: this.nextCalloutId++, age: 0, ...opts });
    if (this.callouts.length > 14) this.callouts.shift();
  }

  render(
    engine: GameEngine,
    scene3d: GameScene3D,
    localPlayerId: number,
    i18n: I18n,
    dt: number,
    time: number
  ): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const g = this.ctx;
    const t = i18n.t;

    g.clearRect(0, 0, W, H);

    if (this.flashAlpha > 0.01) {
      g.save();
      g.globalAlpha = this.flashAlpha;
      g.fillStyle = this.flashColor;
      g.fillRect(0, 0, W, H);
      g.restore();
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    }

    const localAir = engine.demo ? undefined : engine.airBall(localPlayerId);
    const localPlayer = engine.players[localPlayerId];

    // Frozen frost vignette
    if (!engine.demo && localPlayer && (localPlayer.frozenTimer > 0 || (localAir && localAir.frozenTimer > 0))) {
      g.save();
      const grad = g.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.28,
        W / 2,
        H / 2,
        Math.hypot(W, H) * 0.56
      );
      grad.addColorStop(0, 'rgba(92, 232, 255, 0)');
      grad.addColorStop(1, 'rgba(92, 232, 255, 0.42)');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.restore();
    }

    if (!localAir && !engine.demo) {
      this.drawNameplates(engine, scene3d, W, H, time);
    }

    // Angry red screen vignette when LOCAL player is ENRAGED!
    if (!engine.demo && localPlayer && localPlayer.enragedTimer > 0) {
      g.save();
      const pulse = 0.22 + Math.sin(time * 14) * 0.08;
      const grad = g.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.3,
        W / 2,
        H / 2,
        Math.hypot(W, H) * 0.58
      );
      grad.addColorStop(0, 'rgba(255, 24, 24, 0)');
      grad.addColorStop(1, `rgba(255, 24, 24, ${pulse.toFixed(2)})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.restore();
    }

    if (localAir) {
      this.drawAirPowerUpTags(engine, scene3d, W, H);
    }

    if (localAir?.kind === 'shot') {
      if (localAir.boostTime > 0 || localAir.feintTime > 0) {
        g.save();
        const isBoost = localAir.boostTime > 0;
        g.strokeStyle = isBoost ? 'rgba(255, 214, 92, 0.85)' : 'rgba(96, 234, 255, 0.88)';
        g.lineWidth = 6;
        g.strokeRect(4, 4, W - 8, H - 8);
        g.textAlign = 'center';
        g.font = '900 18px system-ui, sans-serif';
        g.fillStyle = '#ffffff';
        g.shadowColor = '#000000';
        g.shadowBlur = 8;
        g.fillText(isBoost ? `⚡ ${t.skillBoost}!` : `🛑 ${t.skillBrake}!`, W / 2, 102);
        g.restore();
      }
      if (localAir.lightningTimer > 0) {
        this.drawSpeedLines(W, H, time, '#ffe859', 0.48);
      }
    }

    if (localAir?.kind === 'hunt') {
      this.drawHuntHud(engine, scene3d, localPlayerId, i18n, W, H, time);
    }

    this.updateAndDrawCallouts(scene3d, dt, W, H);
  }

  private drawNameplates(
    engine: GameEngine,
    scene3d: GameScene3D,
    W: number,
    H: number,
    time: number
  ): void {
    const g = this.ctx;
    const swears = ['#!%!', '@#$%!', '%*#@!', '$#@!&', '!#%@!'];

    for (const p of engine.players) {
      const headWorld: Vec3 = { x: p.p.x, y: 3.35, z: p.p.z };
      const proj = scene3d.projectToScreen(headWorld, W, H);
      if (!proj.inFront || proj.x < -40 || proj.x > W + 40 || proj.y < -30 || proj.y > H + 30) continue;

      const shirtHex = p.enragedTimer > 0 ? '#ff2c2c' : p.appearance?.shirtColor || '#48dcff';
      let icons = '';
      if (p.enragedTimer > 0) icons += ' 🤬';
      if (p.stunTimer > 0) icons += ' 💫';
      if (p.sprinting) icons += ' 💨';
      if (p.frozenTimer > 0) icons += ' ❄️';
      if (p.lightningTimer > 0) icons += ' ⚡';
      if (p.haloTimer > 0) icons += ' 😇';
      const label = p.name + icons;

      g.save();
      g.font = '800 12px system-ui, sans-serif';
      const tw = g.measureText(label).width;
      const bw = tw + 16;
      const bh = 22;
      const bx = proj.x - bw / 2;
      const by = proj.y - bh / 2;

      g.fillStyle = 'rgba(13, 24, 42, 0.84)';
      g.strokeStyle = shirtHex;
      g.lineWidth = 2;
      this.roundRect(bx, by, bw, bh, 9);
      g.fill();
      g.stroke();

      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, proj.x, proj.y + 0.5);

      // Comic speech bubble with cartoon swears (#!%!) floating above ENRAGED players!
      if (p.enragedTimer > 0) {
        const swear = swears[Math.floor(time * 1.5 + p.id) % swears.length];
        const jx = Math.sin(time * 38 + p.id) * 2.2;
        const jy = Math.cos(time * 34 + p.id) * 1.8;
        const sbX = proj.x + 28 + jx;
        const sbY = by - 28 + jy;

        g.font = '900 14px system-ui, sans-serif';
        const sw = Math.max(54, g.measureText(swear).width + 18);
        const sh = 26;

        // Speech bubble body
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#141a26';
        g.lineWidth = 2.8;
        this.roundRect(sbX - sw / 2, sbY - sh / 2, sw, sh, 10);
        g.fill();
        g.stroke();

        // Speech pointer tail extending toward the enraged player's head
        g.beginPath();
        g.moveTo(sbX - 10, sbY + sh / 2 - 2);
        g.lineTo(proj.x + 6, by - 2);
        g.lineTo(sbX + 2, sbY + sh / 2 - 2);
        g.closePath();
        g.fill();
        g.stroke();

        // Bold angry red/black grawlix text
        g.fillStyle = '#e01424';
        g.fillText(swear, sbX, sbY + 1);
      }

      g.restore();
    }
  }

  private drawAirPowerUpTags(engine: GameEngine, scene3d: GameScene3D, W: number, H: number): void {
    const g = this.ctx;
    for (const pu of engine.powerUps) {
      if (pu.zone !== 'air') continue;
      const proj = scene3d.projectToScreen({ x: pu.p.x, y: pu.p.y + 1.3, z: pu.p.z }, W, H);
      if (!proj.inFront || proj.x < 18 || proj.x > W - 18 || proj.y < 18 || proj.y > H - 18) continue;

      const meta = POWERUP_META[pu.type];
      g.save();
      g.font = '800 13px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(10, 22, 40, 0.78)';
      g.strokeStyle = meta.hex;
      g.lineWidth = 1.8;
      this.roundRect(proj.x - 16, proj.y - 12, 32, 24, 8);
      g.fill();
      g.stroke();
      g.fillText(meta.icon, proj.x, proj.y + 1);
      g.restore();
    }
  }

  private drawHuntHud(
    engine: GameEngine,
    scene3d: GameScene3D,
    localPlayerId: number,
    i18n: I18n,
    W: number,
    H: number,
    time: number
  ): void {
    const a = engine.airBall(localPlayerId);
    if (!a || a.kind !== 'hunt') return;
    const g = this.ctx;
    const t = i18n.t;
    const cx = W / 2;
    const cy = H / 2;
    const k = Math.min(W, H);

    const vg = g.createRadialGradient(cx, cy, k * 0.25, cx, cy, Math.hypot(W, H) * 0.56);
    vg.addColorStop(0, 'rgba(6, 16, 30, 0)');
    vg.addColorStop(1, a.haloTimer > 0 ? 'rgba(255, 198, 54, 0.24)' : 'rgba(6, 16, 30, 0.36)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);

    if (a.huntTurboTime > 0 || a.lightningTimer > 0) {
      const col = a.lightningTimer > 0 ? '#ffe752' : '#7cf6ff';
      this.drawSpeedLines(W, H, time, col, a.huntTurboTime > 0 ? 0.9 : 0.52);
      if (a.huntTurboTime > 0) {
        g.save();
        g.textAlign = 'center';
        g.font = '900 22px system-ui, sans-serif';
        g.fillStyle = '#e0ffff';
        g.shadowColor = '#20dfff';
        g.shadowBlur = 14;
        g.fillText(t.skillTurbo, cx, H * 0.23);
        g.restore();
      }
    }

    const targets = engine.enemyShotBalls(localPlayerId);
    const hiddenTargets: typeof targets = [];
    const spd = Math.hypot(a.v.x, a.v.z) || 1;
    const fwdX = a.v.x / spd;
    const fwdZ = a.v.z / spd;

    let aligned = false;
    for (const enemy of targets) {
      const dx = enemy.p.x - a.p.x;
      const dz = enemy.p.z - a.p.z;
      const d = Math.hypot(dx, dz) || 1;
      const dotAlign = (dx * fwdX + dz * fwdZ) / d;
      if (dotAlign > 0.975) aligned = true;

      const proj = scene3d.projectToScreen(enemy.p, W, H);
      const visible = proj.inFront && proj.x > 26 && proj.x < W - 26 && proj.y > 26 && proj.y < H - 26;
      if (!visible) {
        hiddenTargets.push(enemy);
        continue;
      }

      const ownerPlayer = engine.players[enemy.owner];
      const ownerColor = ownerPlayer?.appearance?.shirtColor || '#ff6475';
      const boxR = Math.max(20, Math.min(68, 260 / Math.max(2, proj.dist)));

      g.save();
      g.strokeStyle = enemy.haloTimer > 0 ? '#ffcf40' : '#ffcf5c';
      g.lineWidth = 2.6;
      g.beginPath();
      g.arc(proj.x, proj.y, boxR, 0, Math.PI * 2);
      g.stroke();

      g.font = '800 11px system-ui, sans-serif';
      g.textAlign = 'center';
      const topLabel = `${ownerPlayer?.name ?? t.bot(enemy.owner)} · ${t.modeShot}${enemy.haloTimer > 0 ? ' 😇' : ''}`;
      const lw = g.measureText(topLabel).width + 14;
      g.fillStyle = 'rgba(9, 20, 38, 0.86)';
      this.roundRect(proj.x - lw / 2, proj.y - boxR - 22, lw, 18, 6);
      g.fill();
      g.fillStyle = ownerColor;
      g.fillText(topLabel, proj.x, proj.y - boxR - 10);

      const botLabel = `+1 ${t.pointsShort} · ${d.toFixed(1)} m`;
      const bw = g.measureText(botLabel).width + 14;
      g.fillStyle = 'rgba(9, 20, 38, 0.86)';
      this.roundRect(proj.x - bw / 2, proj.y + boxR + 4, bw, 18, 6);
      g.fill();
      g.fillStyle = '#ffe078';
      g.fillText(botLabel, proj.x, proj.y + boxR + 16);
      g.restore();
    }

    const retColor = aligned ? '#ffcf5c' : a.haloTimer > 0 ? '#ffd857' : '#73ecff';
    const retR = k * 0.068;
    g.save();
    g.strokeStyle = retColor;
    g.lineWidth = 2;
    g.shadowColor = retColor;
    g.shadowBlur = 6;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      g.beginPath();
      g.arc(cx, cy, retR, ang - 0.28, ang + 0.28);
      g.stroke();
    }
    g.shadowBlur = 0;
    g.beginPath();
    g.moveTo(cx - 7, cy);
    g.lineTo(cx + 7, cy);
    g.moveTo(cx, cy - 7);
    g.lineTo(cx, cy + 7);
    g.stroke();

    g.textAlign = 'center';
    g.font = '800 11px system-ui, sans-serif';
    g.fillStyle = retColor;
    g.fillText(
      aligned ? t.targetAligned : targets.length ? t.targetTrack : t.targetNone,
      cx,
      cy + retR + 18
    );

    const topY = Math.min(H - 120, 108);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.6;
    const m = 14;
    const seg = 16;
    for (const bx of [m, W - m]) {
      for (const by of [topY, H - 76]) {
        const sx = bx < cx ? seg : -seg;
        const sy = by < cy ? seg : -seg;
        g.beginPath();
        g.moveTo(bx + sx, by);
        g.lineTo(bx, by);
        g.lineTo(bx, by + sy);
        g.stroke();
      }
    }

    g.font = '700 11px monospace';
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.fillText(t.camAction, m + 4, topY - 18);
    g.fillStyle = '#ff495c';
    g.beginPath();
    g.arc(m + 8, topY - 6, 3.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8f6ff';
    g.fillText(`REC ${Math.max(0, TUNING.flightMaxTime - a.t).toFixed(1)}s`, m + 16, topY - 2);
    g.restore();

    if (hiddenTargets.length > 0) {
      const size = Math.min(126, W * 0.28, H * 0.32);
      const rx = W - size / 2 - 16;
      const ry = H - size / 2 - 84;
      const rr = size / 2;

      g.save();
      g.fillStyle = 'rgba(8, 21, 38, 0.88)';
      g.beginPath();
      g.arc(rx, ry, rr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#68e5ff';
      g.lineWidth = 2;
      g.stroke();

      g.strokeStyle = 'rgba(104, 229, 255, 0.28)';
      g.lineWidth = 1;
      for (const frac of [0.35, 0.68]) {
        g.beginPath();
        g.arc(rx, ry, rr * frac, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(rx - rr, ry);
      g.lineTo(rx + rr, ry);
      g.moveTo(rx, ry - rr);
      g.lineTo(rx, ry + rr);
      g.stroke();

      const rightX = -fwdZ;
      const rightZ = fwdX;
      let firstBehind = false;

      for (const rival of hiddenTargets) {
        const dx = rival.p.x - a.p.x;
        const dz = rival.p.z - a.p.z;
        const localX = dx * rightX + dz * rightZ;
        const localZ = dx * fwdX + dz * fwdZ;
        if (localZ < 0) firstBehind = true;

        const sc = (rr - 10) / Math.max(14, Math.hypot(localX, localZ));
        const px = rx + localX * sc;
        const py = ry - localZ * sc;

        g.fillStyle = '#ffcf5c';
        g.beginPath();
        g.arc(px, py, 5.5, 0, Math.PI * 2);
        g.fill();
      }

      g.fillStyle = '#9dfbe8';
      g.beginPath();
      g.moveTo(rx, ry - 7);
      g.lineTo(rx - 5, ry + 5);
      g.lineTo(rx + 5, ry + 5);
      g.closePath();
      g.fill();

      g.textAlign = 'center';
      g.font = '800 10px system-ui, sans-serif';
      g.fillStyle = '#b4f4ff';
      g.fillText(t.radarTitle, rx, ry - rr - 6);
      g.fillText(firstBehind ? t.radarBehind : t.radarOffscreen, rx, ry + rr + 13);
      g.restore();
    }
  }

  private drawSpeedLines(W: number, H: number, time: number, color: string, intensity: number): void {
    const g = this.ctx;
    const cx = W / 2;
    const cy = H / 2;
    const k = Math.min(W, H);
    g.save();
    g.globalAlpha = intensity;
    g.strokeStyle = color;
    for (let i = 0; i < 26; i++) {
      const ang = i * 2.39996;
      const phase = (time * 3.8 + i * 0.137) % 1;
      const r1 = k * (0.28 + phase * 0.72);
      const r2 = r1 + k * 0.14;
      g.lineWidth = 1.4 + phase * 2.2;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      g.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      g.stroke();
    }
    g.restore();
  }

  private updateAndDrawCallouts(scene3d: GameScene3D, dt: number, W: number, H: number): void {
    const g = this.ctx;
    const alive: FloatingCallout[] = [];

    for (const c of this.callouts) {
      c.age += dt;
      if (c.age >= c.duration) continue;
      alive.push(c);

      const t = c.age / c.duration;
      const alpha = t < 0.15 ? t / 0.15 : t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
      const pop = t < 0.16 ? 0.65 + (t / 0.16) * 0.5 : 1.15 - Math.min(0.15, (t - 0.16) * 0.5);

      let sx = W / 2;
      let sy = H * 0.42 - t * 44;

      if (!c.screenCenter && c.position) {
        const proj = scene3d.projectToScreen(c.position, W, H);
        if (!proj.inFront) continue;
        sx = proj.x;
        sy = proj.y - t * 38;
      }

      g.save();
      g.globalAlpha = alpha;
      g.translate(sx, sy);
      g.scale(pop, pop);
      g.textAlign = 'center';
      g.textBaseline = 'middle';

      const mainSize = c.screenCenter ? 38 : 24;
      g.font = `900 ${mainSize}px system-ui, sans-serif`;
      g.lineWidth = c.screenCenter ? 7 : 5;
      g.strokeStyle = '#111b2c';
      g.strokeText(c.text, 0, 0);
      g.fillStyle = c.color;
      g.fillText(c.text, 0, 0);

      if (c.subtext) {
        g.font = `800 ${c.screenCenter ? 16 : 12}px system-ui, sans-serif`;
        g.lineWidth = 4;
        g.strokeText(c.subtext, 0, mainSize * 0.74);
        g.fillStyle = '#ffffff';
        g.fillText(c.subtext, 0, mainSize * 0.74);
      }
      g.restore();
    }

    this.callouts = alive;
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const g = this.ctx;
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
}
