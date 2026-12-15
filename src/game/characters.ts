import * as THREE from 'three';
import type { CharacterAppearance, HatStyle, PlayerState, VisorStyle } from '../types';
import { appearanceKey, hexToNumber, POWERUP_META, TUNING } from './constants';
import { createJerseyNumberTexture, getToonGradient } from './textures';

export function addOutline(
  mesh: THREE.Mesh,
  thickness = 1.07,
  color = 0x131a29
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
  return outline;
}

export class CharacterRig {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly torsoGroup = new THREE.Group();
  readonly headPivot = new THREE.Group();
  readonly signature: string;

  private accentHexNum: number;
  private baseSkinColor: number;
  private baseShirtColor: number;
  private skinMat: THREE.MeshToonMaterial;
  private shirtMat: THREE.MeshToonMaterial;
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private rightHandMesh!: THREE.Mesh;
  private slapWaveMesh!: THREE.Mesh;
  private giantSlapPivot = new THREE.Group();
  private giantSlapArm!: THREE.Mesh;
  private giantSlapHand = new THREE.Group();
  private stunStarsGroup = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private leftPupil: THREE.Mesh;
  private rightPupil: THREE.Mesh;
  private leftBrow!: THREE.Mesh;
  private rightBrow!: THREE.Mesh;
  private mouthMesh: THREE.Mesh;

  private groundRing: THREE.Mesh;
  private iceCube: THREE.Mesh;
  private haloGroup: THREE.Group;
  private lightningGroup: THREE.Group;
  private lightningBolts: THREE.Mesh[] = [];

  constructor(playerId: number, appearance: CharacterAppearance) {
    this.signature = appearanceKey(appearance);
    const shirtCol = hexToNumber(appearance.shirtColor, 0x1ca7ff);
    const shortsCol = hexToNumber(appearance.shortsColor, 0x113255);
    const skinCol = hexToNumber(appearance.skinColor, 0xe6a377);
    const shoesCol = hexToNumber(appearance.shoesColor, 0xfafcff);
    const hatCol = hexToNumber(appearance.hatColor, shirtCol);
    const visorCol = hexToNumber(appearance.visorColor, 0x4ef6ff);

    this.accentHexNum = shirtCol;
    this.baseSkinColor = skinCol;
    this.baseShirtColor = shirtCol;
    const toonRamp = getToonGradient();
    const makeToon = (color: number) =>
      new THREE.MeshToonMaterial({ color, gradientMap: toonRamp });

    const shirtMat = makeToon(shirtCol);
    const shortsMat = makeToon(shortsCol);
    const skinMat = makeToon(skinCol);
    this.shirtMat = shirtMat;
    this.skinMat = skinMat;
    const shoeMat = makeToon(shoesCol);
    const hatMat = makeToon(hatCol);
    const visorMat = makeToon(visorCol);
    const trimMat = makeToon(0xfff5d6);
    const sockMat = makeToon(0xfafcff);
    const darkMat = makeToon(0x161f30);
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111520 });

    // Ground team/indicator ring
    const ringGeo = new THREE.RingGeometry(0.92, 1.22, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.groundRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: this.accentHexNum,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    this.groundRing.position.y = 0.05;
    this.root.add(this.groundRing);

    this.root.add(this.bodyPivot);
    this.bodyPivot.add(this.torsoGroup);

    // Shirt / Jersey Torso
    const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.62, 8, 16), shirtMat);
    torsoMesh.position.y = 1.48;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    addOutline(torsoMesh, 1.06);
    this.torsoGroup.add(torsoMesh);

    const numStr = `0${(playerId % 4) + 1}`;
    const numTex = createJerseyNumberTexture(numStr, '#ffffff');
    const numMat = new THREE.MeshBasicMaterial({ map: numTex, transparent: true });
    const frontBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.54), numMat);
    frontBadge.position.set(0, 1.54, -0.48);
    frontBadge.rotation.y = Math.PI;
    this.torsoGroup.add(frontBadge);

    const backBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.54), numMat);
    backBadge.position.set(0, 1.54, 0.48);
    this.torsoGroup.add(backBadge);

    // Pants / Shorts
    const shortsMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.5, 14), shortsMat);
    shortsMesh.position.y = 1.01;
    shortsMesh.castShadow = true;
    addOutline(shortsMesh, 1.06);
    this.torsoGroup.add(shortsMesh);

    const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.045, 8, 18), trimMat);
    beltMesh.rotation.x = Math.PI / 2;
    beltMesh.position.y = 1.24;
    this.torsoGroup.add(beltMesh);

    // Legs + customizable Shoes!
    const buildLeg = (side: number): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.23, 0.88, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.48, 6, 10), skinMat);
      thigh.position.y = -0.34;
      thigh.castShadow = true;
      addOutline(thigh, 1.09);
      leg.add(thigh);

      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.22, 10), sockMat);
      sock.position.y = -0.62;
      leg.add(sock);

      // Oversized chunky sneaker in user's chosen shoe color!
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.54), shoeMat);
      shoe.position.set(0, -0.76, -0.1);
      shoe.castShadow = true;
      addOutline(shoe, 1.08);
      leg.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.56), darkMat);
      sole.position.set(0, -0.84, -0.1);
      leg.add(sole);

      return leg;
    };

    this.leftLeg = buildLeg(-1);
    this.rightLeg = buildLeg(1);
    this.torsoGroup.add(this.leftLeg, this.rightLeg);

    // Floppy arms
    const buildArm = (side: number): THREE.Group => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.56, 1.82, 0);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.58, 6, 10), skinMat);
      upper.position.y = -0.36;
      upper.castShadow = true;
      addOutline(upper, 1.09);
      arm.add(upper);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.12, 10), shirtMat);
      band.position.y = -0.6;
      arm.add(band);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skinMat);
      hand.position.y = -0.74;
      addOutline(hand, 1.09);
      arm.add(hand);
      if (side === 1) this.rightHandMesh = hand;

      return arm;
    };

    this.leftArm = buildArm(-1);
    this.rightArm = buildArm(1);
    this.torsoGroup.add(this.leftArm, this.rightArm);

    // GIANT EXTENDING CARTOON SLAP HAND + WIDE SWEEP ARC (reaches ~5.2m outward!)
    const arcGeo = new THREE.RingGeometry(2.2, 5.1, 22, 1, -Math.PI * 0.42, Math.PI * 0.92);
    arcGeo.rotateX(-Math.PI / 2);
    this.slapWaveMesh = new THREE.Mesh(
      arcGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff62b0,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    this.slapWaveMesh.position.set(0, 1.7, -0.35);
    this.slapWaveMesh.visible = false;
    this.torsoGroup.add(this.slapWaveMesh);

    this.giantSlapPivot.position.set(0.35, 1.72, -0.2);
    // Stretchy rubber slap arm extending along -Z
    this.giantSlapArm = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 1, 10), skinMat);
    this.giantSlapArm.rotation.x = Math.PI / 2;
    this.giantSlapArm.position.set(0, 0, -0.5);
    addOutline(this.giantSlapArm, 1.09);
    this.giantSlapPivot.add(this.giantSlapArm);

    // GIANT cartoon open-palm hand with 5 chunky splayed fingers!
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 1.1), skinMat);
    addOutline(palm, 1.08);
    this.giantSlapHand.add(palm);

    const fingerOffsets = [
      [-0.36, 0.72, 0.2],
      [-0.12, 0.84, 0.08],
      [0.14, 0.84, -0.05],
      [0.36, 0.7, -0.18],
    ];
    for (const [fz, fy, rot] of fingerOffsets) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 5, 8), skinMat);
      finger.position.set(0, fy, fz);
      finger.rotation.x = rot;
      addOutline(finger, 1.09);
      this.giantSlapHand.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.42, 5, 8), skinMat);
    thumb.position.set(0, 0.15, 0.68);
    thumb.rotation.x = 0.95;
    addOutline(thumb, 1.09);
    this.giantSlapHand.add(thumb);

    this.giantSlapPivot.add(this.giantSlapHand);
    this.giantSlapPivot.visible = false;
    this.torsoGroup.add(this.giantSlapPivot);

    // Dizzy spinning stars when STUNNED for 1 second!
    this.stunStarsGroup.position.y = 3.25;
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), starMat);
      star.position.set(Math.cos(ang) * 0.72, 0, Math.sin(ang) * 0.72);
      addOutline(star, 1.15);
      this.stunStarsGroup.add(star);
    }
    this.stunStarsGroup.visible = false;
    this.root.add(this.stunStarsGroup);

    // Spring-mounted Bobblehead
    this.headPivot.position.set(0, 2.08, 0);
    this.torsoGroup.add(this.headPivot);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), skinMat);
    headMesh.scale.set(1.02, 1.06, 0.96);
    headMesh.position.y = 0.42;
    headMesh.castShadow = true;
    addOutline(headMesh, 1.06);
    this.headPivot.add(headMesh);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), skinMat);
      ear.position.set(side * 0.45, 0.42, 0);
      addOutline(ear, 1.1);
      this.headPivot.add(ear);
    }

    const makeEye = (side: number) => {
      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), eyeWhiteMat);
      eyeBall.position.set(side * 0.17, 0.48, -0.37);
      addOutline(eyeBall, 1.12);
      this.headPivot.add(eyeBall);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), pupilMat);
      pupil.position.set(side * 0.17, 0.48, -0.49);
      this.headPivot.add(pupil);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.06), darkMat);
      brow.position.set(side * 0.17, 0.65, -0.4);
      brow.rotation.z = side * -0.14;
      this.headPivot.add(brow);
      if (side === -1) this.leftBrow = brow;
      else this.rightBrow = brow;
      return pupil;
    };

    this.leftPupil = makeEye(-1);
    this.rightPupil = makeEye(1);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), skinMat);
    nose.position.set(0, 0.37, -0.45);
    addOutline(nose, 1.12);
    this.headPivot.add(nose);

    this.mouthMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), darkMat);
    this.mouthMesh.scale.set(1.3, 0.55, 0.5);
    this.mouthMesh.position.set(0, 0.22, -0.42);
    this.headPivot.add(this.mouthMesh);

    // Modular HAT & VISOR rendered independently so players can mix & match any combination!
    this.addHat(appearance.hat, hatMat, trimMat, darkMat);
    this.addVisor(appearance.visor, visorMat, visorCol, darkMat);

    // Ice Cube (Freeze)
    const iceGeo = new THREE.BoxGeometry(1.75, 3.15, 1.75);
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0x76eeff,
      emissive: 0x1a7fa8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.56,
      roughness: 0.12,
      metalness: 0.05,
    });
    this.iceCube = new THREE.Mesh(iceGeo, iceMat);
    this.iceCube.position.y = 1.62;
    this.iceCube.visible = false;
    this.iceCube.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(iceGeo),
        new THREE.LineBasicMaterial({ color: 0xd8fbff })
      )
    );
    this.root.add(this.iceCube);

    // Floating Halo
    this.haloGroup = new THREE.Group();
    this.haloGroup.position.y = 3.25;
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.09, 10, 28),
      new THREE.MeshBasicMaterial({ color: POWERUP_META.halo.color })
    );
    haloRing.rotation.x = Math.PI / 2;
    this.haloGroup.add(haloRing);
    const haloGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.16, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff3ad, transparent: true, opacity: 0.38 })
    );
    haloGlow.rotation.x = Math.PI / 2;
    this.haloGroup.add(haloGlow);
    this.haloGroup.visible = false;
    this.root.add(this.haloGroup);

    // Lightning Bolts
    this.lightningGroup = new THREE.Group();
    this.lightningGroup.position.y = 1.6;
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xfff066 });
    for (let k = 0; k < 4; k++) {
      const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), boltMat);
      bolt.scale.set(0.35, 2.2, 0.35);
      this.lightningGroup.add(bolt);
      this.lightningBolts.push(bolt);
    }
    this.lightningGroup.visible = false;
    this.root.add(this.lightningGroup);
  }

  private addHat(
    hat: HatStyle,
    hatMat: THREE.Material,
    trimMat: THREE.Material,
    darkMat: THREE.Material
  ): void {
    if (hat === 'none') {
      // Stylized spiky hair puff
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.43, 12, 10), darkMat);
      hair.scale.set(1.03, 0.65, 1.03);
      hair.position.set(0, 0.72, 0.03);
      addOutline(hair, 1.06);
      this.headPivot.add(hair);
      return;
    }
    if (hat === 'headband') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.15, 18, 1, true), hatMat);
      band.position.y = 0.62;
      this.headPivot.add(band);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), darkMat);
      hair.scale.set(1, 0.55, 1);
      hair.position.set(0, 0.78, 0.04);
      addOutline(hair, 1.07);
      this.headPivot.add(hair);
      for (const s of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.05), trimMat);
        tail.position.set(s * 0.1, 0.54, 0.5);
        tail.rotation.set(0.45, 0, s * 0.28);
        this.headPivot.add(tail);
      }
    } else if (hat === 'beanie') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hatMat
      );
      dome.position.y = 0.56;
      addOutline(dome, 1.06);
      this.headPivot.add(dome);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 18), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.61;
      this.headPivot.add(cuff);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), trimMat);
      pom.position.set(0, 1.09, 0.06);
      addOutline(pom, 1.1);
      this.headPivot.add(pom);
    } else if (hat === 'cap') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hatMat
      );
      cap.position.y = 0.57;
      addOutline(cap, 1.06);
      this.headPivot.add(cap);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.38), trimMat);
      brim.position.set(0, 0.63, 0.52);
      brim.rotation.x = -0.15;
      addOutline(brim, 1.08);
      this.headPivot.add(brim);
    } else if (hat === 'bucket') {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.47, 0.36, 16), hatMat);
      top.position.y = 0.79;
      addOutline(top, 1.06);
      this.headPivot.add(top);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.76, 0.18, 18), hatMat);
      brim.position.y = 0.61;
      addOutline(brim, 1.06);
      this.headPivot.add(brim);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 16), trimMat);
      ribbon.position.y = 0.69;
      this.headPivot.add(ribbon);
    } else if (hat === 'crown') {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.43, 12, 8), darkMat);
      hair.scale.set(1.02, 0.58, 1.02);
      hair.position.set(0, 0.72, 0.02);
      addOutline(hair, 1.06);
      this.headPivot.add(hair);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.2, 8), hatMat);
      base.position.set(0, 1.04, -0.02);
      base.rotation.z = -0.14;
      addOutline(base, 1.08);
      this.headPivot.add(base);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), hatMat);
        spike.position.set(Math.cos(ang) * 0.22, 1.19, Math.sin(ang) * 0.22 - 0.02);
        this.headPivot.add(spike);
      }
    }
  }

  private addVisor(
    visor: VisorStyle,
    visorMat: THREE.Material,
    visorCol: number,
    darkMat: THREE.Material
  ): void {
    if (visor === 'none') return;

    if (visor === 'sport') {
      // Classic open-top sun visor brim sitting cleanly right above the brow
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.36), visorMat);
      brim.position.set(0, 0.64, -0.47);
      brim.rotation.x = 0.2;
      addOutline(brim, 1.08);
      this.headPivot.add(brim);

      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.045, 8, 20), visorMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = 0.64;
      this.headPivot.add(strap);
    } else if (visor === 'cyber') {
      // Futuristic glowing translucent wrap-around sci-fi visor across the eyes!
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 0.22, 18, 1, true, Math.PI * 0.68, Math.PI * 0.64),
        new THREE.MeshPhysicalMaterial({
          color: visorCol,
          emissive: visorCol,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.78,
          roughness: 0.12,
          side: THREE.DoubleSide,
        })
      );
      shield.position.set(0, 0.48, -0.02);
      this.headPivot.add(shield);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.08), darkMat);
      frame.position.set(0, 0.59, -0.47);
      this.headPivot.add(frame);
    } else if (visor === 'shades') {
      // Goofy chunky arcade sunglasses!
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.06), visorMat);
      bridge.position.set(0, 0.5, -0.5);
      this.headPivot.add(bridge);

      const lensMat = new THREE.MeshStandardMaterial({
        color: 0x111524,
        roughness: 0.15,
        metalness: 0.6,
      });

      for (const s of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.07), visorMat);
        rim.position.set(s * 0.18, 0.48, -0.49);
        addOutline(rim, 1.09);
        this.headPivot.add(rim);

        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), lensMat);
        lens.position.set(s * 0.18, 0.48, -0.5);
        this.headPivot.add(lens);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.42), visorMat);
        arm.position.set(s * 0.34, 0.5, -0.28);
        this.headPivot.add(arm);
      }
    }
  }

  update(
    p: PlayerState,
    holdingBall: boolean,
    flyingBall: boolean,
    outsideArc: boolean,
    isLocalPlayer: boolean,
    time: number
  ): void {
    const isEnraged = p.enragedTimer > 0;
    // Angry red shake when ENRAGED!
    const rageShakeX = isEnraged ? Math.sin(time * 55) * 0.05 : 0;
    const rageShakeZ = isEnraged ? Math.cos(time * 49) * 0.05 : 0;
    this.root.position.set(p.p.x + rageShakeX, p.p.y, p.p.z + rageShakeZ);

    // Turn character BRIGHT FURIOUS RED + angry V-shaped eyebrows when ENRAGED!
    if (isEnraged) {
      const pulse = 0.55 + Math.sin(time * 18) * 0.25;
      this.skinMat.color.setHex(0xff2c2c);
      this.skinMat.emissive.setHex(0xd40000);
      this.skinMat.emissiveIntensity = pulse;
      this.shirtMat.color.setHex(0xd91414);
      this.shirtMat.emissive.setHex(0xff1e00);
      this.shirtMat.emissiveIntensity = pulse * 0.65;
      this.leftBrow.rotation.z = -0.52;
      this.rightBrow.rotation.z = 0.52;
    } else {
      this.skinMat.color.setHex(this.baseSkinColor);
      this.skinMat.emissive.setHex(0x000000);
      this.skinMat.emissiveIntensity = 0;
      this.shirtMat.color.setHex(this.baseShirtColor);
      this.shirtMat.emissive.setHex(0x000000);
      this.shirtMat.emissiveIntensity = 0;
      this.leftBrow.rotation.z = 0.14;
      this.rightBrow.rotation.z = -0.14;
    }

    // Orbiting dizzy stars during 1-second stun!
    this.stunStarsGroup.visible = p.stunTimer > 0;
    if (p.stunTimer > 0) {
      this.stunStarsGroup.rotation.y = time * 8.5;
      this.stunStarsGroup.position.y = 3.25 + Math.sin(time * 12) * 0.1;
    }

    const ringMat = this.groundRing.material as THREE.MeshBasicMaterial;
    if (isEnraged) {
      this.groundRing.scale.setScalar(1.22 + Math.sin(time * 14) * 0.1);
      ringMat.color.setHex(0xff2424);
      ringMat.opacity = 0.96;
    } else if (isLocalPlayer && holdingBall && outsideArc) {
      this.groundRing.scale.setScalar(1 + Math.sin(time * 8) * 0.08);
      ringMat.color.setHex(0xffe159);
      ringMat.opacity = 0.95;
    } else if (p.sprinting) {
      this.groundRing.scale.setScalar(1.12);
      ringMat.color.setHex(0x63ffcb);
      ringMat.opacity = 0.9;
    } else {
      this.groundRing.scale.setScalar(1);
      ringMat.color.setHex(this.accentHexNum);
      ringMat.opacity = 0.68;
    }

    const isFrozen = p.frozenTimer > 0;
    this.iceCube.visible = isFrozen;
    if (isFrozen) {
      this.iceCube.position.x = Math.sin(time * 48) * 0.045;
      this.iceCube.rotation.y = Math.sin(time * 3) * 0.06;
      const thawPulse = p.frozenTimer < 1.0 ? 0.4 + 0.3 * Math.sin(time * 24) : 0.56;
      (this.iceCube.material as THREE.MeshPhysicalMaterial).opacity = thawPulse;
    }

    this.haloGroup.visible = p.haloTimer > 0;
    if (p.haloTimer > 0) {
      this.haloGroup.position.y = 3.22 + Math.sin(time * 5.5) * 0.12;
      this.haloGroup.rotation.y = time * 2.8;
    }

    this.lightningGroup.visible = p.lightningTimer > 0;
    if (p.lightningTimer > 0) {
      this.lightningGroup.rotation.y = time * 6.5;
      this.lightningBolts.forEach((bolt, idx) => {
        const ang = (idx / this.lightningBolts.length) * Math.PI * 2 + time * 4;
        const r = 0.9 + Math.sin(time * 18 + idx) * 0.16;
        bolt.position.set(
          Math.cos(ang) * r,
          Math.sin(time * 14 + idx * 2) * 0.55,
          Math.sin(ang) * r
        );
        bolt.rotation.z = Math.sin(time * 22 + idx) * 0.6;
      });
    }

    const sq = p.squash;
    const scaleY = 1 + sq;
    const scaleXZ = 1 / Math.sqrt(Math.max(0.5, scaleY));
    this.bodyPivot.scale.set(scaleXZ, scaleY, scaleXZ);

    const moving = Math.min(1.4, p.speed / 5.5);
    const walkHop = isFrozen ? 0 : Math.abs(Math.sin(p.walkPhase)) * (p.sprinting ? 0.3 : 0.22) * Math.min(1, moving);
    const cheerHop = p.cheerTimer > 0 ? Math.abs(Math.sin(p.cheerTimer * Math.PI * 3.2)) * 1.15 : 0;
    this.bodyPivot.position.y = walkHop + cheerHop;

    if (p.flopTimer > 0) {
      const flopAmt = Math.min(1, p.flopTimer * 2.4);
      this.bodyPivot.rotation.y = p.heading + (1 - flopAmt) * p.flopSpin;
      this.torsoGroup.rotation.z = p.flopAxisX * flopAmt * 0.82;
      this.torsoGroup.rotation.x = p.flopAxisZ * flopAmt * 0.82;
    } else if (p.slapAnimTimer > 0) {
      const prog = 1 - p.slapAnimTimer / TUNING.slapAnimDuration;
      const twist =
        prog < 0.25 ? -0.65 * (prog / 0.25) : -0.65 + 1.65 * Math.min(1, (prog - 0.25) / 0.35);
      this.bodyPivot.rotation.y = p.heading + twist;
      this.torsoGroup.rotation.z = -0.18;
      this.torsoGroup.rotation.x = -0.22;
    } else {
      this.bodyPivot.rotation.y = p.heading;
      const waddle = isFrozen ? 0 : Math.sin(p.walkPhase) * 0.11 * Math.min(1, moving);
      this.torsoGroup.rotation.z = waddle;
      this.torsoGroup.rotation.x = isFrozen ? 0 : -(p.sprinting ? 0.3 : moving * 0.14);
    }

    const swing = isFrozen ? 0 : Math.sin(p.walkPhase) * Math.min(1.25, moving);
    this.slapWaveMesh.visible = false;
    this.giantSlapPivot.visible = false;
    this.rightHandMesh.scale.setScalar(1);

    if (p.flopTimer > 0) {
      this.leftArm.rotation.x = Math.sin(time * 28) * 1.6;
      this.leftArm.rotation.z = -1.1;
      this.rightArm.rotation.x = -Math.sin(time * 28) * 1.6;
      this.rightArm.rotation.z = 1.1;
      this.leftLeg.rotation.x = Math.cos(time * 24) * 0.95;
      this.rightLeg.rotation.x = -Math.cos(time * 24) * 0.95;
    } else if (p.slapAnimTimer > 0) {
      const prog = 1 - p.slapAnimTimer / TUNING.slapAnimDuration;
      // GIANT EXTENDING CARTOON SLAP ARM shooting ~5.2m outward and whipping across!
      this.giantSlapPivot.visible = true;
      const extendCurve =
        prog < 0.2
          ? prog / 0.2
          : prog < 0.72
            ? 1.0
            : Math.max(0, 1 - (prog - 0.72) / 0.28);
      const reach = 1.0 + extendCurve * 4.2;
      const sweepYaw =
        prog < 0.18
          ? -1.15
          : -1.15 + 2.45 * Math.min(1, (prog - 0.18) / 0.42);

      this.giantSlapPivot.rotation.y = sweepYaw;
      this.giantSlapArm.scale.set(1, reach, 1);
      this.giantSlapArm.position.set(0, 0, -reach * 0.5);
      this.giantSlapHand.position.set(0, 0, -reach - 0.35);
      const handPop = 0.9 + Math.sin(Math.min(1, prog * 1.35) * Math.PI) * 0.85;
      this.giantSlapHand.scale.setScalar(handPop);

      this.rightArm.rotation.set(-1.5, 0, 1.2);
      this.leftArm.rotation.set(0.5, 0, -0.45);
      if (prog > 0.16 && prog < 0.76) {
        this.slapWaveMesh.visible = true;
        this.slapWaveMesh.rotation.y = sweepYaw * 0.6;
        (this.slapWaveMesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;
      }
      this.leftLeg.rotation.x = swing * 0.6;
      this.rightLeg.rotation.x = -swing * 0.6;
    } else if (p.cheerTimer > 0) {
      this.leftArm.rotation.set(-2.6, 0, -0.35 + Math.sin(time * 18) * 0.2);
      this.rightArm.rotation.set(-2.6, 0, 0.35 - Math.sin(time * 18) * 0.2);
      this.leftLeg.rotation.x = 0.25;
      this.rightLeg.rotation.x = -0.25;
    } else {
      this.leftLeg.rotation.x = swing * (p.sprinting ? 1.05 : 0.85);
      this.rightLeg.rotation.x = -swing * (p.sprinting ? 1.05 : 0.85);
      this.leftArm.rotation.set(0, 0, -0.15);
      this.rightArm.rotation.set(0, 0, 0.15);

      if (flyingBall) {
        this.leftArm.rotation.x = -1.35 + Math.sin(time * 7) * 0.18;
        this.rightArm.rotation.x = -1.35 - Math.sin(time * 7) * 0.18;
      } else if (holdingBall) {
        this.leftArm.rotation.x = -swing * 0.75;
        this.rightArm.rotation.x =
          -0.95 + Math.abs(Math.sin(p.walkPhase * 1.15)) * 0.32 * Math.min(1, moving);
      } else {
        this.leftArm.rotation.x = -swing * (p.sprinting ? 1.2 : 0.95);
        this.rightArm.rotation.x = swing * (p.sprinting ? 1.2 : 0.95);
      }
    }

    this.headPivot.rotation.x = p.headTiltX + (flyingBall ? -0.38 : 0);
    this.headPivot.rotation.z = p.headTiltZ + (isFrozen ? Math.sin(time * 40) * 0.08 : 0);

    const pupilJitterX = p.flopTimer > 0 || isFrozen ? Math.sin(time * 32) * 0.04 : 0;
    const pupilJitterY = p.flopTimer > 0 ? Math.cos(time * 27) * 0.04 : flyingBall ? 0.04 : 0;
    this.leftPupil.position.set(-0.17 + pupilJitterX, 0.48 + pupilJitterY, -0.49);
    this.rightPupil.position.set(0.17 - pupilJitterX, 0.48 + pupilJitterY, -0.49);

    if (p.flopTimer > 0 || isFrozen || p.cheerTimer > 0 || p.slapAnimTimer > 0) {
      this.mouthMesh.scale.set(1.25, 1.35, 0.6);
    } else {
      this.mouthMesh.scale.set(1.2, 0.45, 0.5);
    }
  }
}
