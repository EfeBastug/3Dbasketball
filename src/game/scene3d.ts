import * as THREE from 'three';
import type {
  BallEntity,
  BallSkinId,
  CourtThemeId,
  GameEvent,
  PowerUpItem,
  Vec3,
} from '../types';
import { appearanceKey, COURT, hexToNumber, POWERUP_META, TUNING } from './constants';
import { addOutline, CharacterRig } from './characters';
import type { GameEngine } from './engine';
import {
  createBasketballTexture,
  createCourtTexture,
  createSkyTexture,
  getToonGradient,
} from './textures';

interface BallVisual {
  group: THREE.Group;
  mesh: THREE.Mesh;
  skin: BallSkinId;
  shadow: THREE.Mesh;
  trailLine: THREE.Line;
  trailGeo: THREE.BufferGeometry;
  haloAura: THREE.Group;
  lightningAura: THREE.Group;
  frostAura: THREE.Mesh;
  ownerRing: THREE.Mesh;
}

interface PowerUpVisual {
  group: THREE.Group;
  icon: THREE.Group;
  outerRing: THREE.Mesh;
  beacon?: THREE.Mesh;
  floorRing?: THREE.Mesh;
}

interface Particle3D {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  maxAge: number;
  gravity: number;
  startScale: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface SpectatorBean {
  group: THREE.Group;
  baseY: number;
  phase: number;
  speed: number;
}

export class GameScene3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  private canvas: HTMLCanvasElement;
  private characterRigs: CharacterRig[] = [];
  private ballVisuals: BallVisual[] = [];
  private powerUpMap = new Map<number, PowerUpVisual>();

  private themeGroup = new THREE.Group();
  private currentTheme: CourtThemeId | null = null;
  private skyDome!: THREE.Mesh;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private courtMesh!: THREE.Mesh;
  private animatedProps: Array<{ obj: THREE.Object3D; mode: 'sway' | 'spin' | 'bob'; base: number; phase: number }> = [];

  private netGroup = new THREE.Group();
  private netBasePositions: Float32Array | null = null;
  private netGeo: THREE.CylinderGeometry | null = null;
  private arcGlowRing!: THREE.Mesh;
  private hoopTargetRing!: THREE.Mesh;
  private spectators: SpectatorBean[] = [];
  private crowdExcite = 0;

  private particles: Particle3D[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private sprintDustTimer = 0;
  private particleGeos: {
    box: THREE.BoxGeometry;
    octa: THREE.OctahedronGeometry;
    confetti: THREE.PlaneGeometry;
    ring: THREE.RingGeometry;
  };

  private camPos = new THREE.Vector3(0, 26, 68);
  private camLook = new THREE.Vector3(0, 1.5, 22);
  private camInitialized = false;
  private lastCamMode: 'demo' | 'preview' | 'ground' | 'shot' | 'hunt' = 'demo';
  previewFocus = false;

  private tmpV = new THREE.Vector3();
  private tmpTargetPos = new THREE.Vector3();
  private tmpTargetLook = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpUp = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.12, 340);
    this.particleGeos = {
      box: new THREE.BoxGeometry(0.28, 0.28, 0.28),
      octa: new THREE.OctahedronGeometry(0.24, 0),
      confetti: new THREE.PlaneGeometry(0.36, 0.18),
      ring: new THREE.RingGeometry(0.72, 1.0, 28),
    };
    this.particleGeos.ring.rotateX(-Math.PI / 2);

    this.buildBaseStage();
    this.buildHoop();
    this.scene.add(this.themeGroup);
    this.applyCourtTheme('rooftop');
  }

  private buildBaseStage(): void {
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(230, 24, 16),
      new THREE.MeshBasicMaterial({ map: createSkyTexture('rooftop'), side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xdbf3ff, 0xe8995a, 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    this.sunLight.position.set(28, 52, 36);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.camera.left = -38;
    this.sunLight.shadow.camera.right = 38;
    this.sunLight.shadow.camera.top = 42;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.55);
    this.rimLight.position.set(-28, 24, -22);
    this.scene.add(this.rimLight);

    // Main 48x52 court plane (texture swaps dynamically per court theme!)
    const courtGeo = new THREE.PlaneGeometry(COURT.width, COURT.length);
    courtGeo.rotateX(-Math.PI / 2);
    const courtMat = new THREE.MeshStandardMaterial({
      map: createCourtTexture('rooftop'),
      roughness: 0.42,
      metalness: 0.06,
    });
    this.courtMesh = new THREE.Mesh(courtGeo, courtMat);
    this.courtMesh.position.set(0, 0, COURT.length / 2);
    this.courtMesh.receiveShadow = true;
    this.scene.add(this.courtMesh);

    // Interactive pulsing 36m arc indicator
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const ang = (i / 96) * Math.PI;
      const ax = COURT.arcRadius * Math.cos(ang);
      const az = COURT.hoop.z + COURT.arcRadius * Math.sin(ang);
      if (Math.abs(ax) <= COURT.maxX && az <= COURT.maxZ) {
        arcPts.push(new THREE.Vector3(ax, 0.06, az));
      }
    }
    this.arcGlowRing = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 72, 0.16, 6, false),
      new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0.35 })
    );
    this.scene.add(this.arcGlowRing);
  }

  /** Dynamically swap entire 3D court environment across our 4 stylized themes! */
  applyCourtTheme(theme: CourtThemeId): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;

    // Clear previous theme props
    while (this.themeGroup.children.length > 0) {
      const child = this.themeGroup.children[0];
      this.disposeObject(child);
      this.themeGroup.remove(child);
    }
    this.spectators = [];
    this.animatedProps = [];

    // Update sky & court surface texture
    (this.skyDome.material as THREE.MeshBasicMaterial).map = createSkyTexture(theme);
    (this.skyDome.material as THREE.MeshBasicMaterial).needsUpdate = true;

    const courtMat = this.courtMesh.material as THREE.MeshStandardMaterial;
    courtMat.map = createCourtTexture(theme);
    courtMat.roughness = theme === 'cyber' ? 0.24 : theme === 'moon' ? 0.65 : 0.42;
    courtMat.needsUpdate = true;

    const toon = getToonGradient();

    // Per-theme lighting & atmosphere
    if (theme === 'rooftop') {
      this.scene.fog = new THREE.Fog(0x7ac3ef, 95, 250);
      this.hemiLight.color.setHex(0xdbf3ff);
      this.hemiLight.groundColor.setHex(0xe8995a);
      this.hemiLight.intensity = 1.15;
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 1.55;
      this.rimLight.color.setHex(0x7cc8ff);
      this.rimLight.intensity = 0.55;
    } else if (theme === 'island') {
      this.scene.fog = new THREE.Fog(0x7fe3ff, 110, 260);
      this.hemiLight.color.setHex(0xe8fcff);
      this.hemiLight.groundColor.setHex(0x5fd4d8);
      this.hemiLight.intensity = 1.25;
      this.sunLight.color.setHex(0xfff6db);
      this.sunLight.intensity = 1.65;
      this.rimLight.color.setHex(0x4ae8ff);
      this.rimLight.intensity = 0.55;
    } else if (theme === 'cyber') {
      this.scene.fog = new THREE.Fog(0x160c38, 85, 230);
      this.hemiLight.color.setHex(0x88c8ff);
      this.hemiLight.groundColor.setHex(0xc42bff);
      this.hemiLight.intensity = 1.1;
      this.sunLight.color.setHex(0x85ecff);
      this.sunLight.intensity = 1.25;
      this.rimLight.color.setHex(0xff3ba8);
      this.rimLight.intensity = 1.1;
    } else {
      // Moon Crater
      this.scene.fog = new THREE.Fog(0x090e21, 105, 265);
      this.hemiLight.color.setHex(0xbfd8ff);
      this.hemiLight.groundColor.setHex(0x4b536b);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 1.65;
      this.rimLight.color.setHex(0x64b8ff);
      this.rimLight.intensity = 0.7;
    }

    // Surrounding deck/ocean/crater + apron + barriers
    const deckColors: Record<CourtThemeId, { deck: number; apron: number; wall: number; trim: number }> = {
      rooftop: { deck: 0x163854, apron: 0x1b5c6e, wall: 0x1e3954, trim: 0xffb24c },
      island: { deck: 0x14b8d4, apron: 0xc28a52, wall: 0x996534, trim: 0xfff0b3 },
      cyber: { deck: 0x0b0821, apron: 0x1c144a, wall: 0x22164f, trim: 0x4ef7ff },
      moon: { deck: 0x3b4254, apron: 0x525b70, wall: 0x2f3647, trim: 0xffb833 },
    };
    const dc = deckColors[theme];

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(190, 4, 190),
      new THREE.MeshToonMaterial({ color: dc.deck, gradientMap: toon })
    );
    deck.position.set(0, theme === 'island' ? -2.35 : -2.06, 26);
    deck.receiveShadow = true;
    this.themeGroup.add(deck);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(56, theme === 'island' ? 0.85 : 0.22, 60),
      new THREE.MeshToonMaterial({ color: dc.apron, gradientMap: toon })
    );
    apron.position.set(0, theme === 'island' ? -0.44 : -0.12, 26);
    apron.receiveShadow = true;
    this.themeGroup.add(apron);

    const wallMat = new THREE.MeshToonMaterial({ color: dc.wall, gradientMap: toon });
    const trimMat =
      theme === 'cyber'
        ? new THREE.MeshBasicMaterial({ color: dc.trim })
        : new THREE.MeshToonMaterial({ color: dc.trim, gradientMap: toon });

    const addBarrier = (w: number, h: number, d: number, x: number, z: number) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wall.position.set(x, h / 2, z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.themeGroup.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.22, d + 0.15), trimMat);
      cap.position.set(x, h + 0.08, z);
      this.themeGroup.add(cap);
    };

    addBarrier(1.0, 1.5, 56, -26.5, 26);
    addBarrier(1.0, 1.5, 56, 26.5, 26);
    addBarrier(54, 1.5, 1.0, 0, -2.5);
    addBarrier(54, 1.0, 1.0, 0, 54.5);

    // Bleachers & cheering spectators (with cute space helmets on Moon!)
    this.buildThemeBleachers(theme, toon);

    // Theme-specific signature landmarks!
    if (theme === 'rooftop') {
      this.buildRooftopProps(toon);
    } else if (theme === 'island') {
      this.buildIslandProps(toon);
    } else if (theme === 'cyber') {
      this.buildCyberProps(toon);
    } else {
      this.buildMoonProps(toon);
    }
  }

  private buildThemeBleachers(theme: CourtThemeId, toon: THREE.DataTexture): void {
    const standColorsByTheme: Record<CourtThemeId, number[]> = {
      rooftop: [0x2a5778, 0x356b8f, 0x244a67],
      island: [0xba8249, 0xa8713b, 0xc99259],
      cyber: [0x21144d, 0x2f1869, 0x1a0e3d],
      moon: [0x4c556b, 0x5d6780, 0x3e4659],
    };
    const standColors = standColorsByTheme[theme];
    const fanPalette =
      theme === 'cyber'
        ? [0xff3eb5, 0x4ef7ff, 0xffe054, 0x89ff7a, 0xb878ff]
        : [0xff6b81, 0x45d1ff, 0xffd15c, 0x62eb98, 0xc38fff, 0xff9752, 0xffffff];

    const headGeo = new THREE.SphereGeometry(0.42, 8, 8);
    const bodyGeo = new THREE.CapsuleGeometry(0.45, 0.75, 5, 8);
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9f5ff,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
    });
    const helmetGeo = new THREE.SphereGeometry(0.62, 10, 8);

    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const sx = side * (29.2 + tier * 2.2);
        const sy = 0.7 + tier * 1.15;
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, sy * 2, 54),
          new THREE.MeshToonMaterial({ color: standColors[tier % standColors.length], gradientMap: toon })
        );
        step.position.set(sx, sy - 0.5, 26);
        step.receiveShadow = true;
        this.themeGroup.add(step);

        for (let z = 4; z < 50; z += 5.8) {
          if ((Math.round(z) + tier + (side > 0 ? 1 : 0)) % 3 === 0) continue;
          const fan = new THREE.Group();
          const col = fanPalette[(Math.round(z) + tier * 3) % fanPalette.length];
          const body = new THREE.Mesh(bodyGeo, new THREE.MeshToonMaterial({ color: col, gradientMap: toon }));
          body.position.y = 0.75;
          fan.add(body);
          const head = new THREE.Mesh(
            headGeo,
            new THREE.MeshToonMaterial({ color: 0xf4c29f, gradientMap: toon })
          );
          head.position.y = 1.55;
          fan.add(head);

          if (theme === 'moon') {
            const helmet = new THREE.Mesh(helmetGeo, helmetMat);
            helmet.position.y = 1.55;
            fan.add(helmet);
          }

          const baseY = sy * 2 - 0.45;
          fan.position.set(sx, baseY, z);
          fan.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          this.themeGroup.add(fan);
          this.spectators.push({
            group: fan,
            baseY,
            phase: z * 0.7 + tier,
            speed: 3.1 + (tier % 3) * 0.8,
          });
        }
      }
    }
  }

  private buildRooftopProps(toon: THREE.DataTexture): void {
    // Fluffy clouds
    const cloudMat = new THREE.MeshToonMaterial({ color: 0xfff8f0, gradientMap: toon });
    for (const [cx, cy, cz, sc] of [
      [-65, 48, -30, 1.5],
      [55, 54, -22, 1.8],
      [-75, 42, 40, 1.3],
      [78, 46, 35, 1.6],
      [0, 62, -65, 2.2],
    ]) {
      const cloud = new THREE.Group();
      for (const [px, py, pz, r] of [
        [0, 0, 0, 5.5],
        [-4.5, -0.8, 0.5, 4.2],
        [4.8, -0.6, -0.4, 4.4],
        [1.4, 2.2, 0.3, 3.8],
      ]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
        m.position.set(px, py, pz);
        cloud.add(m);
      }
      cloud.position.set(cx, cy, cz);
      cloud.scale.setScalar(sc);
      this.themeGroup.add(cloud);
    }

    // Scoreboard arch & floodlights
    const archMat = new THREE.MeshToonMaterial({ color: 0x1b2d47, gradientMap: toon });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 13, 1.6), archMat);
      pillar.position.set(side * 12, 6.5, -5.5);
      pillar.castShadow = true;
      this.themeGroup.add(pillar);

      for (const lz of [-4, 56]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 19, 8), archMat);
        pole.position.set(side * 33, 9.5, lz);
        this.themeGroup.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 1.2), glowMat);
        lamp.position.set(side * 31.5, 18.8, lz);
        lamp.lookAt(0, 0, 26);
        this.themeGroup.add(lamp);
      }
    }
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(25.6, 2.6, 1.8), archMat);
    crossbar.position.set(0, 12.2, -5.5);
    this.themeGroup.add(crossbar);
    const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.35, 1.95), glowMat);
    neonStrip.position.set(0, 11.1, -5.5);
    this.themeGroup.add(neonStrip);
  }

  private buildIslandProps(toon: THREE.DataTexture): void {
    // Swaying tropical palm trees around the dockside pier!
    const trunkMat = new THREE.MeshToonMaterial({ color: 0x996236, gradientMap: toon });
    const leafMat = new THREE.MeshToonMaterial({ color: 0x2ec964, gradientMap: toon });
    const cocoMat = new THREE.MeshToonMaterial({ color: 0x5c361a, gradientMap: toon });

    for (const [px, pz, rot] of [
      [-31, -6, 0.2],
      [31, -6, -0.3],
      [-36, 26, 0.4],
      [36, 26, -0.4],
      [-32, 57, 0.1],
      [32, 57, -0.2],
      [-16, -12, 0.25],
      [16, -12, -0.25],
    ]) {
      const palm = new THREE.Group();
      palm.position.set(px, -0.3, pz);
      for (let seg = 0; seg < 6; seg++) {
        const piece = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45 - seg * 0.04, 0.55 - seg * 0.04, 2.1, 7),
          trunkMat
        );
        piece.position.set(Math.sin(seg * 0.24) * 1.1, seg * 1.95 + 1.0, 0);
        piece.rotation.z = -seg * 0.06;
        palm.add(piece);
      }
      const crown = new THREE.Group();
      crown.position.set(1.2, 12.1, 0);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5.2, 5), leafMat);
        frond.scale.set(1, 1, 0.25);
        frond.rotation.z = -1.25;
        frond.rotation.y = (f / 6) * Math.PI * 2;
        frond.position.set(Math.cos((f / 6) * Math.PI * 2) * 2.2, 0.3, Math.sin((f / 6) * Math.PI * 2) * 2.2);
        crown.add(frond);
      }
      for (let c = 0; c < 3; c++) {
        const coco = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 7), cocoMat);
        coco.position.set(Math.cos(c * 2.1) * 0.65, -0.4, Math.sin(c * 2.1) * 0.65);
        crown.add(coco);
      }
      palm.add(crown);
      palm.rotation.y = rot;
      this.themeGroup.add(palm);
      this.animatedProps.push({ obj: crown, mode: 'sway', base: 0, phase: px + pz });
    }

    // Little bobbing wooden fishing boat out in the turquoise ocean behind the hoop!
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(8, 2.2, 3.6),
      new THREE.MeshToonMaterial({ color: 0xff6b4a, gradientMap: toon })
    );
    boat.add(hull);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.2, 2.4),
      new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toon })
    );
    cabin.position.set(-1.2, 2.0, 0);
    boat.add(cabin);
    boat.position.set(14, 0.4, -22);
    boat.rotation.y = -0.35;
    this.themeGroup.add(boat);
    this.animatedProps.push({ obj: boat, mode: 'bob', base: 0.4, phase: 1.2 });

    // Bright tropical sun
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff08a, fog: false })
    );
    sunOrb.position.set(-42, 52, -95);
    this.themeGroup.add(sunOrb);
  }

  private buildCyberProps(toon: THREE.DataTexture): void {
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x4ef7ff });
    const pinkMat = new THREE.MeshBasicMaterial({ color: 0xff33aa });
    const darkMat = new THREE.MeshToonMaterial({ color: 0x160e38, gradientMap: toon });

    // Glowing synthwave portal arches spanning over the court!
    for (const z of [-4, 18, 40, 56]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(31, 0.45, 8, 36, Math.PI),
        z % 4 === 0 ? cyanMat : pinkMat
      );
      arch.position.set(0, 0, z);
      this.themeGroup.add(arch);
    }

    // Floating spinning hologram diamond behind the hoop!
    const holo = new THREE.Mesh(
      new THREE.OctahedronGeometry(6.5, 0),
      new THREE.MeshBasicMaterial({ color: 0xff3eb5, wireframe: true })
    );
    holo.position.set(0, 17, -14);
    this.themeGroup.add(holo);
    this.animatedProps.push({ obj: holo, mode: 'spin', base: 0, phase: 0 });

    // Cyber skyscraper silhouettes in the distance
    for (const [bx, bh, bz] of [
      [-45, 38, -32],
      [-24, 52, -45],
      [28, 46, -40],
      [48, 34, -28],
    ]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(10, bh, 10), darkMat);
      tower.position.set(bx, bh / 2 - 2, bz);
      this.themeGroup.add(tower);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.7, 10.3), pinkMat);
      stripe.position.set(bx, bh - 5, bz);
      this.themeGroup.add(stripe);
    }
  }

  private buildMoonProps(toon: THREE.DataTexture): void {
    // Giant stylized blue & green Earth floating in space behind the hoop!
    const earth = new THREE.Group();
    const ocean = new THREE.Mesh(
      new THREE.SphereGeometry(18, 24, 18),
      new THREE.MeshToonMaterial({ color: 0x2688ff, gradientMap: toon, fog: false })
    );
    earth.add(ocean);
    const landMat = new THREE.MeshToonMaterial({ color: 0x3bd472, gradientMap: toon, fog: false });
    for (const [lx, ly, lz, r] of [
      [-6, 5, 14, 6.2],
      [7, -3, 14, 5.5],
      [2, 10, 11, 4.8],
      [-10, -7, 12, 4.6],
    ]) {
      const continent = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), landMat);
      continent.position.set(lx, ly, lz);
      earth.add(continent);
    }
    earth.position.set(-18, 34, -85);
    this.themeGroup.add(earth);
    this.animatedProps.push({ obj: earth, mode: 'spin', base: 0, phase: 0 });

    // Ringed pastel planet on the right
    const planet = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(7.5, 16, 12),
      new THREE.MeshToonMaterial({ color: 0xffa857, gradientMap: toon, fog: false })
    );
    planet.add(body);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(10, 15, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe49e, side: THREE.DoubleSide, transparent: true, opacity: 0.75, fog: false })
    );
    ring.rotation.set(Math.PI / 2.6, 0.3, 0.2);
    planet.add(ring);
    planet.position.set(42, 38, -90);
    this.themeGroup.add(planet);

    // Lunar crater rings & glowing yellow beacon pylons around court
    const craterMat = new THREE.MeshToonMaterial({ color: 0x5c657a, gradientMap: toon });
    for (const [cx, cz, cr] of [
      [-42, 10, 6.5],
      [44, 38, 7.5],
      [-28, -18, 5.5],
      [22, -20, 8.0],
    ]) {
      const crater = new THREE.Mesh(new THREE.TorusGeometry(cr, 1.2, 8, 20), craterMat);
      crater.rotation.x = Math.PI / 2;
      crater.position.set(cx, -0.3, cz);
      this.themeGroup.add(crater);
    }

    const poleMat = new THREE.MeshToonMaterial({ color: 0xcbd5e8, gradientMap: toon });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffcc33 });
    for (const side of [-1, 1]) {
      for (const lz of [-3, 55]) {
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 14, 8), poleMat);
        pylon.position.set(side * 32, 7, lz);
        this.themeGroup.add(pylon);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), beaconMat);
        orb.position.set(side * 32, 14.8, lz);
        this.themeGroup.add(orb);
      }
    }
  }

  private buildHoop(): void {
    const toon = getToonGradient();
    const poleMat = new THREE.MeshToonMaterial({ color: 0x263950, gradientMap: toon });
    const padMat = new THREE.MeshToonMaterial({ color: 0xff5a43, gradientMap: toon });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 2.4), padMat);
    base.position.set(0, 0.7, -0.6);
    base.castShadow = true;
    addOutline(base, 1.05);
    this.scene.add(base);

    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 0.65), poleMat);
    mast.position.set(0, 2.2, -0.2);
    mast.castShadow = true;
    this.scene.add(mast);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 1.4), poleMat);
    arm.position.set(0, 3.85, 0.45);
    this.scene.add(arm);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 2.15, 0.14),
      new THREE.MeshPhysicalMaterial({
        color: 0xe6f7ff,
        transparent: true,
        opacity: 0.52,
        roughness: 0.12,
      })
    );
    board.position.set(0, 3.9, COURT.backboardZ);
    board.castShadow = true;
    this.scene.add(board);

    const boardFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.54, 2.18, 0.16)),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    boardFrame.position.copy(board.position);
    this.scene.add(boardFrame);

    const sqFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15, 0.85, 0.18)),
      new THREE.LineBasicMaterial({ color: 0xff5724 })
    );
    sqFrame.position.set(0, 3.45, COURT.backboardZ + 0.02);
    this.scene.add(sqFrame);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(COURT.basketRadius, 0.085, 12, 32),
      new THREE.MeshToonMaterial({ color: 0xff541f, gradientMap: toon })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(COURT.hoop.x, COURT.hoop.y, COURT.hoop.z);
    rim.castShadow = true;
    addOutline(rim, 1.09);
    this.scene.add(rim);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.4), rim.material);
    neck.position.set(0, COURT.hoop.y, COURT.backboardZ + 0.25);
    this.scene.add(neck);

    this.netGeo = new THREE.CylinderGeometry(COURT.basketRadius * 0.94, 0.46, 1.05, 16, 5, true);
    this.netBasePositions = new Float32Array(this.netGeo.attributes.position.array);
    const netMesh = new THREE.Mesh(
      this.netGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.88 })
    );
    netMesh.position.set(COURT.hoop.x, COURT.hoop.y - 0.54, COURT.hoop.z);
    this.netGroup.add(netMesh);
    this.scene.add(this.netGroup);

    const targetGeo = new THREE.RingGeometry(COURT.basketRadius + 0.14, COURT.basketRadius + 0.34, 32);
    targetGeo.rotateX(-Math.PI / 2);
    this.hoopTargetRing = new THREE.Mesh(
      targetGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffe97d,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      })
    );
    this.hoopTargetRing.position.set(COURT.hoop.x, COURT.hoop.y + 0.05, COURT.hoop.z);
    this.scene.add(this.hoopTargetRing);
  }

  syncEntityPools(engine: GameEngine): void {
    const needsRigRebuild =
      this.characterRigs.length !== engine.players.length ||
      engine.players.some((p, idx) => this.characterRigs[idx]?.signature !== appearanceKey(p.appearance));

    if (needsRigRebuild) {
      this.characterRigs.forEach((r) => {
        this.disposeObject(r.root);
        this.scene.remove(r.root);
      });
      this.characterRigs = engine.players.map((p) => {
        const rig = new CharacterRig(p.id, p.appearance);
        this.scene.add(rig.root);
        return rig;
      });
    }

    if (this.ballVisuals.length !== engine.balls.length) {
      this.ballVisuals.forEach((bv) => {
        this.disposeObject(bv.group);
        this.scene.remove(bv.group, bv.shadow, bv.trailLine);
      });
      this.ballVisuals = engine.balls.map((b) => this.createBallVisual(b));
    }
  }

  private createBallVisual(b: BallEntity): BallVisual {
    const group = new THREE.Group();
    const ballGeo = new THREE.SphereGeometry(1, 20, 16);
    const ballMat = new THREE.MeshToonMaterial({
      map: createBasketballTexture(b.skin),
      gradientMap: getToonGradient(),
    });
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    mesh.castShadow = true;
    addOutline(mesh, 1.07);
    group.add(mesh);

    const ringGeo = new THREE.TorusGeometry(1.42, 0.1, 8, 24);
    ringGeo.rotateX(Math.PI / 2);
    const ownerRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0x6ae2ff, transparent: true, opacity: 0.85 })
    );
    group.add(ownerRing);

    const haloAura = new THREE.Group();
    haloAura.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(TUNING.haloAuraRadius, 22, 16),
        new THREE.MeshBasicMaterial({
          color: POWERUP_META.halo.color,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    const haloRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(TUNING.haloAuraRadius, 0.12, 10, 42),
      new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.92 })
    );
    haloRing1.rotation.x = Math.PI / 2;
    haloAura.add(haloRing1);
    const haloRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(TUNING.haloAuraRadius * 0.82, 0.08, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 })
    );
    haloRing2.rotation.set(Math.PI / 3, 0.4, 0);
    haloAura.add(haloRing2);
    haloAura.visible = false;
    group.add(haloAura);

    const lightningAura = new THREE.Group();
    const zapMat = new THREE.MeshBasicMaterial({ color: 0xfff36b });
    for (let k = 0; k < 5; k++) {
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), zapMat);
      spike.scale.set(0.32, 1.8, 0.32);
      const a = (k / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.72, Math.sin(a * 2) * 0.25, Math.sin(a) * 0.72);
      lightningAura.add(spike);
    }
    lightningAura.visible = false;
    group.add(lightningAura);

    const frostAura = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.75, 0),
      new THREE.MeshBasicMaterial({ color: 0x76eeff, wireframe: true, transparent: true, opacity: 0.85 })
    );
    frostAura.visible = false;
    group.add(frostAura);

    this.scene.add(group);

    const shadowGeo = new THREE.CircleGeometry(0.55, 18);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x0b1624, transparent: true, opacity: 0.38, depthWrite: false })
    );
    shadow.position.y = 0.04;
    this.scene.add(shadow);

    const trailGeo = new THREE.BufferGeometry();
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0xffd57a, transparent: true, opacity: 0.85 })
    );
    this.scene.add(trailLine);

    return {
      group,
      mesh,
      skin: b.skin,
      shadow,
      trailLine,
      trailGeo,
      haloAura,
      lightningAura,
      frostAura,
      ownerRing,
    };
  }

  private createPowerUpVisual(item: PowerUpItem): PowerUpVisual {
    const meta = POWERUP_META[item.type];
    const group = new THREE.Group();
    const icon = new THREE.Group();
    const toon = getToonGradient();

    if (item.type === 'freeze') {
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.72, 0),
        new THREE.MeshToonMaterial({
          color: 0x67eeff,
          emissive: 0x178ab8,
          emissiveIntensity: 0.45,
          gradientMap: toon,
        })
      );
      crystal.scale.set(0.85, 1.25, 0.85);
      addOutline(crystal, 1.09, 0x0d3652);
      icon.add(crystal);
      for (let i = 0; i < 3; i++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.14, 0.14),
          new THREE.MeshBasicMaterial({ color: 0xdffbff })
        );
        bar.rotation.z = (i * Math.PI) / 3;
        icon.add(bar);
      }
    } else if (item.type === 'lightning') {
      const boltMat = new THREE.MeshToonMaterial({
        color: 0xffe548,
        emissive: 0xd98a00,
        emissiveIntensity: 0.45,
        gradientMap: toon,
      });
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.28), boltMat);
      topBar.position.set(0.14, 0.34, 0);
      topBar.rotation.z = -0.35;
      addOutline(topBar, 1.1, 0x3b2200);
      icon.add(topBar);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.92, 0.28), boltMat);
      botBar.position.set(-0.14, -0.34, 0);
      botBar.rotation.z = -0.35;
      addOutline(botBar, 1.1, 0x3b2200);
      icon.add(botBar);
    } else {
      const goldMat = new THREE.MeshToonMaterial({
        color: 0xffc636,
        emissive: 0xc97b00,
        emissiveIntensity: 0.5,
        gradientMap: toon,
      });
      const mainHalo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.16, 12, 28), goldMat);
      mainHalo.rotation.x = Math.PI / 2.6;
      addOutline(mainHalo, 1.1, 0x4a2900);
      icon.add(mainHalo);
      icon.add(
        new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32, 0),
          new THREE.MeshBasicMaterial({ color: 0xfff8c7 })
        )
      );
    }

    group.add(icon);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 10, 28),
      new THREE.MeshBasicMaterial({ color: meta.color, transparent: true, opacity: 0.82 })
    );
    outerRing.rotation.x = Math.PI / 2;
    group.add(outerRing);

    const visual: PowerUpVisual = { group, icon, outerRing };

    if (item.zone === 'air') {
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.55, item.baseY, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: meta.color,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beacon.position.y = -item.baseY / 2;
      group.add(beacon);
      visual.beacon = beacon;

      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.15, 24),
        new THREE.MeshBasicMaterial({
          color: meta.color,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.set(item.p.x, 0.06, item.p.z);
      this.scene.add(floorRing);
      visual.floorRing = floorRing;
    } else {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(1.2, 24),
        new THREE.MeshBasicMaterial({
          color: meta.color,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(item.p.x, 0.06, item.p.z);
      this.scene.add(pad);
      visual.floorRing = pad;
    }

    group.position.set(item.p.x, item.p.y, item.p.z);
    this.scene.add(group);
    return visual;
  }

  private syncPowerUps(engine: GameEngine, time: number): void {
    const aliveIds = new Set<number>();

    for (const item of engine.powerUps) {
      aliveIds.add(item.id);
      let vis = this.powerUpMap.get(item.id);
      if (!vis) {
        vis = this.createPowerUpVisual(item);
        this.powerUpMap.set(item.id, vis);
      }

      vis.group.position.set(item.p.x, item.p.y, item.p.z);
      vis.icon.rotation.y = time * 2.4 + item.bobPhase;
      vis.icon.rotation.z = Math.sin(time * 2.8 + item.bobPhase) * 0.2;
      vis.outerRing.rotation.z = -time * 1.8;

      const timeLeft = item.maxAge - item.age;
      const scale =
        item.age < 0.35
          ? Math.min(1, item.age / 0.35) * 1.15
          : timeLeft < 2.5
            ? 0.85 + Math.sin(time * 18) * 0.2
            : 1 + Math.sin(time * 4 + item.bobPhase) * 0.06;
      vis.group.scale.setScalar(scale);

      if (vis.floorRing) {
        vis.floorRing.position.set(item.p.x, 0.06, item.p.z);
        vis.floorRing.rotation.z = time * 1.2;
      }
    }

    for (const [id, vis] of this.powerUpMap.entries()) {
      if (!aliveIds.has(id)) {
        this.disposeObject(vis.group);
        this.scene.remove(vis.group);
        if (vis.floorRing) {
          this.disposeObject(vis.floorRing);
          this.scene.remove(vis.floorRing);
        }
        this.powerUpMap.delete(id);
      }
    }
  }

  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  }

  handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'score_basket') {
        this.crowdExcite = 1.0;
        this.spawnBurst(ev.position, [0xffd84d, 0xff5f7e, 0x45dcff, 0x68f09c, 0xffffff], 34, 9.5, 'confetti');
        this.spawnShockwave(ev.position, 0xffe46b, 4.5, 0.55);
      } else if (ev.type === 'score_hunt') {
        this.crowdExcite = 0.85;
        this.spawnBurst(ev.position, [0x59e9ff, 0xffe066, 0xff6b7a], 28, 11.5, 'octa');
        this.spawnShockwave(ev.position, 0x62f0ff, 5.2, 0.45);
      } else if (ev.type === 'slap_hit') {
        this.crowdExcite = 0.95;
        this.spawnBurst(ev.position, [0xff4b8b, 0xffe14d, 0xffffff, 0xff8a3d], 28, 11.5, 'octa');
        this.spawnShockwave(ev.position, 0xff5ca8, 4.8, 0.45);
      } else if (ev.type === 'enraged_start') {
        this.crowdExcite = 1.0;
        this.spawnBurst(
          { x: ev.position.x, y: 2.2, z: ev.position.z },
          [0xff1e1e, 0xff7722, 0xffe042],
          32,
          10.5,
          'octa'
        );
        this.spawnShockwave(ev.position, 0xff2222, 5.5, 0.55);
      } else if (ev.type === 'bonk_ball') {
        this.crowdExcite = Math.max(this.crowdExcite, 0.4);
        this.spawnBurst(ev.position, [0xffe46b, 0xffffff, 0xff8a4d], 12, 6.8, 'octa');
        this.spawnShockwave(ev.position, 0xfff0a3, 2.2, 0.3);
      } else if (ev.type === 'bonk_player') {
        // Gentle non-disruptive bump: tiny playful puff only
        this.spawnBurst(ev.position, [0xffffff, 0xffe7b8], 4, 3.0, 'box');
      } else if (ev.type === 'powerup_pickup') {
        const col = ev.powerUp ? POWERUP_META[ev.powerUp].color : 0xffffff;
        this.spawnBurst(ev.position, [col, 0xffffff], 22, 8.5, 'octa');
        this.spawnShockwave(ev.position, col, 3.8, 0.45);
      } else if (ev.type === 'halo_zap' || ev.type === 'halo_deflect') {
        this.crowdExcite = 0.9;
        this.spawnBurst(ev.position, [0xffcf40, 0xfff7b8, 0xffffff], 26, 11, 'octa');
        this.spawnShockwave(ev.position, 0xffcf40, TUNING.haloAuraRadius * 1.45, 0.42);
      } else if (ev.type === 'freeze_cast') {
        this.spawnBurst(ev.position, [0x6ceeff, 0xcffaff, 0xffffff], 30, 10, 'box');
        this.spawnShockwave(ev.position, 0x6ceeff, 7.5, 0.6);
      } else if (ev.type === 'floor_bounce') {
        this.spawnBurst(ev.position, [0xffe7c2, 0xffffff], 5, 3.2, 'box');
      } else if (ev.type === 'win') {
        this.crowdExcite = 1.5;
        this.spawnBurst(
          { x: ev.position.x, y: 4, z: ev.position.z },
          [0xffd84d, 0xff5f7e, 0x45dcff, 0x68f09c, 0xc08cff],
          55,
          13,
          'confetti'
        );
      }
    }
  }

  private spawnBurst(
    pos: Vec3,
    colors: number[],
    count: number,
    speed: number,
    shape: 'box' | 'octa' | 'confetti'
  ): void {
    const geo = this.particleGeos[shape];
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        side: shape === 'confetti' ? THREE.DoubleSide : THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos.x, pos.y, pos.z);
      const startScale = shape === 'confetti' ? 0.9 + Math.random() * 0.7 : 0.65 + Math.random() * 0.85;
      mesh.scale.setScalar(startScale);
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.8;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(theta) * Math.sin(phi) * spd,
          Math.cos(phi) * spd * 0.85 + 2.8,
          Math.sin(theta) * Math.sin(phi) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        age: 0,
        maxAge: shape === 'confetti' ? 1.15 + Math.random() * 0.65 : 0.45 + Math.random() * 0.35,
        gravity: shape === 'confetti' ? 4.2 : 13.5,
        startScale,
      });
    }
  }

  private spawnShockwave(pos: Vec3, color: number, maxScale: number, maxAge: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.particleGeos.ring, mat);
    mesh.position.set(pos.x, Math.max(0.12, pos.y), pos.z);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, age: 0, maxAge, maxScale });
  }

  private updateParticles(dt: number, engine: GameEngine): void {
    // Emit playful dust puffs behind sprinting players & angry steam/sparks off ENRAGED players!
    this.sprintDustTimer -= dt;
    if (this.sprintDustTimer <= 0) {
      this.sprintDustTimer = 0.085;
      for (const p of engine.players) {
        if (p.sprinting && p.speed > 4) {
          this.spawnBurst({ x: p.p.x, y: 0.2, z: p.p.z }, [0xffffff, 0xc9f7ff], 2, 2.2, 'box');
        }
        if (p.enragedTimer > 0) {
          this.spawnBurst({ x: p.p.x, y: 2.9, z: p.p.z }, [0xff2424, 0xff8c24, 0xffe042], 2, 4.2, 'octa');
        }
      }
    }

    const nextParticles: Particle3D[] = [];
    for (const p of this.particles) {
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vel.y = Math.abs(p.vel.y) * 0.4;
      }
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const life = 1 - p.age / p.maxAge;
      p.mesh.scale.setScalar(p.startScale * life);
      nextParticles.push(p);
    }
    this.particles = nextParticles;

    const nextWaves: ShockwaveRing[] = [];
    for (const w of this.shockwaves) {
      w.age += dt;
      if (w.age >= w.maxAge) {
        this.scene.remove(w.mesh);
        (w.mesh.material as THREE.Material).dispose();
        continue;
      }
      const t = w.age / w.maxAge;
      const eased = 1 - Math.pow(1 - t, 3);
      w.mesh.scale.setScalar(0.2 + eased * w.maxScale);
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      nextWaves.push(w);
    }
    this.shockwaves = nextWaves;
  }

  private updateNet(engine: GameEngine, time: number): void {
    if (!this.netGeo || !this.netBasePositions) return;
    const pos = this.netGeo.attributes.position as THREE.BufferAttribute;
    const swish = engine.netSwish;
    for (let i = 0; i < pos.count; i++) {
      const bx = this.netBasePositions[i * 3];
      const by = this.netBasePositions[i * 3 + 1];
      const bz = this.netBasePositions[i * 3 + 2];
      const weight = Math.max(0, (0.5 - by) / 1.05);
      const wave =
        Math.sin(time * 22 + by * 5) * swish * 0.42 * weight +
        Math.sin(time * 2.5 + bx * 2) * 0.02 * weight;
      const flare = 1 + swish * 0.45 * weight;
      pos.setXYZ(
        i,
        bx * flare + wave,
        by + swish * 0.2 * weight,
        bz * flare + Math.cos(time * 18) * swish * 0.25 * weight
      );
    }
    pos.needsUpdate = true;
  }

  private updateSpectatorsAndProps(dt: number, time: number): void {
    this.crowdExcite = Math.max(0, this.crowdExcite - dt * 0.9);
    const amp = 0.14 + this.crowdExcite * 0.65;
    const spdMult = 1 + this.crowdExcite * 2.4;
    for (const s of this.spectators) {
      s.group.position.y = s.baseY + Math.abs(Math.sin(time * s.speed * spdMult + s.phase)) * amp;
    }

    for (const ap of this.animatedProps) {
      if (ap.mode === 'sway') {
        ap.obj.rotation.z = Math.sin(time * 1.4 + ap.phase) * 0.08;
      } else if (ap.mode === 'spin') {
        ap.obj.rotation.y += dt * 0.25;
      } else if (ap.mode === 'bob') {
        ap.obj.position.y = ap.base + Math.sin(time * 1.8 + ap.phase) * 0.35;
        ap.obj.rotation.z = Math.sin(time * 1.2 + ap.phase) * 0.06;
      }
    }
  }

  private updateCamera(engine: GameEngine, localPlayerId: number, dt: number, time: number): void {
    const W = this.canvas.clientWidth || window.innerWidth;
    const H = this.canvas.clientHeight || window.innerHeight;
    const aspect = W / Math.max(1, H);
    const portrait = aspect < 1;

    const localAir = engine.demo ? undefined : engine.airBall(localPlayerId);
    const mode: 'demo' | 'preview' | 'ground' | 'shot' | 'hunt' = engine.demo
      ? this.previewFocus
        ? 'preview'
        : 'demo'
      : !localAir
        ? 'ground'
        : localAir.kind === 'shot'
          ? 'shot'
          : 'hunt';

    const modeChanged = mode !== this.lastCamMode;
    this.lastCamMode = mode;

    if (mode === 'preview') {
      // Close-up 3D turntable camera focused on Player 0 so you see Hat/Visor/Skin/Shirt/Shorts/Shoes clearly!
      const p0 = engine.players[0]?.p ?? { x: -6, y: 0, z: 43 };
      const ang = Math.PI + Math.sin(time * 0.65) * 0.85;
      const dist = portrait ? 7.2 : 6.0;
      const offsetRight = portrait ? 0 : 1.75; // frames character neatly on the left of the customize drawer!
      this.camera.fov = portrait ? 46 : 40;
      this.tmpTargetPos.set(
        p0.x + Math.sin(ang) * dist + offsetRight * 0.5,
        p0.y + 2.55,
        p0.z + Math.cos(ang) * dist
      );
      this.tmpTargetLook.set(p0.x + offsetRight, p0.y + 1.65, p0.z);
    } else if (mode === 'demo') {
      const ang = time * 0.24;
      this.camera.fov = portrait ? 60 : 48;
      this.tmpTargetPos.set(Math.sin(ang) * 34, 20 + Math.sin(time * 0.4) * 3, 28 + Math.cos(ang) * 32);
      this.tmpTargetLook.set(0, 2.2, 22);
    } else if (mode === 'ground') {
      const pLocal = engine.players[localPlayerId]?.p ?? { x: 0, y: 0, z: 43 };
      this.camera.fov = portrait ? 62 : 48;
      const distBack = portrait ? 26 : 19;
      const height = portrait ? 32 : 25;
      this.tmpTargetPos.set(pLocal.x * 0.34, height, Math.max(58, pLocal.z + distBack));
      this.tmpTargetLook.set(pLocal.x * 0.2, 1.2, 23);
    } else if (mode === 'shot' && localAir) {
      // Zoomed-out wide Shot camera so incoming hunting balls from left/right are visible well in advance!
      this.camera.fov = portrait ? 72 : 62;
      const heightAbove = portrait ? 24.0 : 21.5;
      const distBack = portrait ? 9.5 : 9.0;
      const lookAhead = portrait ? 4.5 : 4.8;
      this.tmpTargetPos.set(localAir.p.x, localAir.p.y + heightAbove, localAir.p.z + distBack);
      this.tmpTargetLook.set(localAir.p.x, localAir.p.y - 0.5, localAir.p.z - lookAhead);
    } else if (mode === 'hunt' && localAir) {
      const spd = Math.hypot(localAir.v.x, localAir.v.z) || 1;
      const fx = localAir.v.x / spd;
      const fz = localAir.v.z / spd;
      const extraFov = (localAir.huntTurboTime > 0 ? 12 : 0) + (localAir.lightningTimer > 0 ? 8 : 0);
      this.camera.fov = (portrait ? 78 : 70) + extraFov;

      this.tmpTargetPos.set(localAir.p.x + fx * 0.35, localAir.p.y + 0.08, localAir.p.z + fz * 0.35);
      this.tmpTargetLook.set(localAir.p.x + fx * 14, localAir.p.y - 0.15, localAir.p.z + fz * 14);
    }

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (!this.camInitialized || mode === 'hunt' || (modeChanged && mode === 'shot')) {
      this.camPos.copy(this.tmpTargetPos);
      this.camLook.copy(this.tmpTargetLook);
      this.camInitialized = true;
    } else {
      const lerpAlpha = 1 - Math.exp(-dt * (mode === 'shot' ? 11 : 6.5));
      this.camPos.lerp(this.tmpTargetPos, lerpAlpha);
      this.camLook.lerp(this.tmpTargetLook, lerpAlpha);
    }

    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeEnergy > 0.01) {
      const mag = engine.shakeEnergy * (mode === 'hunt' ? 0.18 : 0.45);
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);

    if (mode === 'hunt') {
      const bank = engine.getBank(localPlayerId);
      const forward = this.tmpV.copy(this.camLook).sub(this.camPos).normalize();
      this.tmpRight.crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();
      this.tmpUp.crossVectors(this.tmpRight, forward).normalize();
      const sinB = Math.sin(bank);
      const cosB = Math.cos(bank);
      this.camera.up.set(
        this.tmpUp.x * cosB + this.tmpRight.x * sinB,
        this.tmpUp.y * cosB + this.tmpRight.y * sinB,
        this.tmpUp.z * cosB + this.tmpRight.z * sinB
      );
    } else {
      this.camera.up.set(0, 1, 0);
    }

    this.camera.lookAt(this.camLook);
  }

  projectToScreen(
    p: Vec3,
    width: number,
    height: number
  ): { x: number; y: number; inFront: boolean; dist: number } {
    this.tmpV.set(p.x, p.y, p.z);
    const dist = this.tmpV.distanceTo(this.camera.position);
    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const toPoint = this.tmpV.clone().sub(this.camera.position);
    const inFront = toPoint.dot(camForward) > 0.15;

    this.tmpV.project(this.camera);
    return {
      x: (this.tmpV.x * 0.5 + 0.5) * width,
      y: (-this.tmpV.y * 0.5 + 0.5) * height,
      inFront,
      dist,
    };
  }

  resize(): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / Math.max(1, H);
    this.camera.updateProjectionMatrix();
  }

  render(engine: GameEngine, localPlayerId: number, dt: number, time: number): void {
    this.applyCourtTheme(engine.courtTheme);
    this.syncEntityPools(engine);

    for (let i = 0; i < engine.players.length; i++) {
      const p = engine.players[i];
      const rig = this.characterRigs[i];
      if (!rig) continue;
      rig.update(
        p,
        !!engine.heldBall(i),
        !!engine.airBall(i),
        engine.isOutsideArc(p.p),
        i === localPlayerId,
        time
      );
    }

    const shootReady = !engine.demo && engine.canShoot(localPlayerId);
    const arcMat = this.arcGlowRing.material as THREE.MeshBasicMaterial;
    arcMat.opacity = shootReady ? 0.65 + Math.sin(time * 7) * 0.25 : 0.22;
    arcMat.color.setHex(shootReady ? 0x6bffa8 : 0xffe46b);

    const localAir = engine.demo ? undefined : engine.airBall(localPlayerId);
    this.hoopTargetRing.visible = localAir?.kind === 'shot';
    if (this.hoopTargetRing.visible) {
      this.hoopTargetRing.scale.setScalar(1 + Math.sin(time * 7) * 0.08);
    }

    for (let i = 0; i < engine.balls.length; i++) {
      const b = engine.balls[i];
      const bv = this.ballVisuals[i];
      if (!bv) continue;

      // Update ball skin texture cleanly if owner changed!
      if (bv.skin !== b.skin) {
        bv.skin = b.skin;
        const m = bv.mesh.material as THREE.MeshToonMaterial;
        m.map = createBasketballTexture(b.skin);
        m.needsUpdate = true;
      }

      const isFpsBall =
        !engine.demo && b.state === 'air' && b.owner === localPlayerId && b.kind === 'hunt';
      bv.group.visible = !isFpsBall;

      bv.group.position.set(b.p.x, b.p.y, b.p.z);

      const visRadius = b.state === 'air' ? b.r * 1.45 : b.r * 1.5;
      const sy = 1 + b.squash;
      const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
      bv.mesh.scale.set(visRadius * sxz, visRadius * sy, visRadius * sxz);

      bv.mesh.rotation.x += b.spin.x * dt;
      bv.mesh.rotation.y += b.spin.y * dt;
      bv.mesh.rotation.z += b.spin.z * dt;

      bv.ownerRing.visible = b.state === 'air';
      if (b.state === 'air') {
        const ownerP = engine.players[b.owner >= 0 ? b.owner : b.lastOwner];
        const accent = ownerP ? hexToNumber(ownerP.appearance.shirtColor, 0x6ae2ff) : 0x6ae2ff;
        (bv.ownerRing.material as THREE.MeshBasicMaterial).color.setHex(accent);
        bv.ownerRing.scale.setScalar(visRadius * 1.12);
        bv.ownerRing.rotation.z = time * 3;
      }

      bv.haloAura.visible = b.state === 'air' && b.haloTimer > 0 && !isFpsBall;
      if (bv.haloAura.visible) {
        bv.haloAura.rotation.y = time * 3.2;
        bv.haloAura.rotation.x = Math.sin(time * 2.1) * 0.18;
      }

      bv.lightningAura.visible = b.state === 'air' && b.lightningTimer > 0 && !isFpsBall;
      if (bv.lightningAura.visible) {
        bv.lightningAura.rotation.y = time * 11;
        bv.lightningAura.rotation.z = time * 7;
      }

      bv.frostAura.visible = b.state === 'air' && b.frozenTimer > 0 && !isFpsBall;
      if (bv.frostAura.visible) {
        bv.frostAura.rotation.x = time * 1.6;
        bv.frostAura.rotation.y = time * 2.1;
      }

      bv.shadow.position.set(b.p.x, 0.045, b.p.z);
      bv.shadow.scale.setScalar(Math.max(0.4, 1.15 - b.p.y * 0.12));
      (bv.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.14, 0.42 - b.p.y * 0.05);

      if (b.state === 'air' && b.trail.length >= 2 && !isFpsBall) {
        bv.trailLine.visible = true;
        const pts = b.trail.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z));
        pts.push(new THREE.Vector3(b.p.x, b.p.y, b.p.z));
        bv.trailGeo.setFromPoints(pts);

        const trailMat = bv.trailLine.material as THREE.LineBasicMaterial;
        if (b.lightningTimer > 0) trailMat.color.setHex(0xfff059);
        else if (b.haloTimer > 0) trailMat.color.setHex(0xffc947);
        else if (b.frozenTimer > 0) trailMat.color.setHex(0x6ceeff);
        else {
          const ownerP = engine.players[b.owner >= 0 ? b.owner : 0];
          trailMat.color.setHex(ownerP ? hexToNumber(ownerP.appearance.shirtColor, 0xffd57a) : 0xffd57a);
        }
      } else {
        bv.trailLine.visible = false;
      }
    }

    this.syncPowerUps(engine, time);
    this.updateNet(engine, time);
    this.updateSpectatorsAndProps(dt, time);
    this.updateParticles(dt, engine);
    this.updateCamera(engine, localPlayerId, dt, time);

    this.renderer.render(this.scene, this.camera);
  }
}
