import * as THREE from 'three';
import { GIFT_WISHES, GiftWishData } from '../data/gifts';
import { createGlowTexture, createWrapTexture, WrapPattern } from './textures';

interface GiftBlueprint {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  shape: 'box' | 'round';
  baseColor: string;
  accentColor: string;
  ribbonColor: string;
  pattern: WrapPattern;
}

export interface GiftItem {
  id: number;
  data: GiftWishData;
  root: THREE.Group;
  lidGroup: THREE.Group;
  innerGlowMesh: THREE.Mesh;
  beamMesh: THREE.Mesh;
  hoverRing: THREE.Mesh;
  baseY: number;
  boxHeight: number;
  isOpen: boolean;
  openProgress: number; // 0 = closed, 1 = opened
  hoverProgress: number;
  hitMeshes: THREE.Object3D[];
}

/**
 * 10 generous, big, eye-catching gift boxes arranged in a harmonious
 * collision-free ring around the tree base (matching the 10 heartfelt wishes).
 */
const GIFT_BLUEPRINTS: GiftBlueprint[] = [
  // --- Front Hero Boxes (extra prominent & inviting from default front view) ---
  { x: 0.0, z: 2.72, w: 1.08, h: 0.84, d: 0.96, rotY: 0.12, shape: 'box', baseColor: '#c1121f', accentColor: '#ffd166', ribbonColor: '#f7c948', pattern: 'stars' },
  { x: -1.48, z: 2.32, w: 0.92, h: 1.02, d: 0.9, rotY: -0.34, shape: 'box', baseColor: '#1b6b45', accentColor: '#ffe8a3', ribbonColor: '#d92638', pattern: 'plaid' },
  { x: 1.54, z: 2.26, w: 0.98, h: 0.78, d: 0.98, rotY: 0.38, shape: 'round', baseColor: '#1d3557', accentColor: '#e0f2fe', ribbonColor: '#f4c95d', pattern: 'snowflakes' },

  // --- Side Showcase Boxes ---
  { x: -2.62, z: 1.02, w: 0.98, h: 0.76, d: 0.84, rotY: 0.52, shape: 'box', baseColor: '#d4a024', accentColor: '#fff5d6', ribbonColor: '#b51728', pattern: 'diamonds' },
  { x: 2.64, z: 0.92, w: 0.88, h: 0.98, d: 0.88, rotY: -0.44, shape: 'box', baseColor: '#8e2043', accentColor: '#ffd6e0', ribbonColor: '#ffd166', pattern: 'stripes' },
  { x: -2.62, z: -0.92, w: 0.96, h: 0.86, d: 0.96, rotY: 0.24, shape: 'round', baseColor: '#f1f5f9', accentColor: '#e63946', ribbonColor: '#d62828', pattern: 'dots' },
  { x: 2.6, z: -0.98, w: 1.0, h: 0.8, d: 0.88, rotY: -0.3, shape: 'box', baseColor: '#0f5e56', accentColor: '#99f6e4', ribbonColor: '#f9d678', pattern: 'stars' },

  // --- Back Showcase Boxes (rich 360° orbit view) ---
  { x: -1.46, z: -2.3, w: 0.94, h: 0.96, d: 0.88, rotY: -0.42, shape: 'box', baseColor: '#9b1d30', accentColor: '#ffe5b4', ribbonColor: '#f5cb5c', pattern: 'stripes' },
  { x: 1.48, z: -2.28, w: 0.98, h: 0.78, d: 0.88, rotY: 0.35, shape: 'box', baseColor: '#3a2d6b', accentColor: '#e9d5ff', ribbonColor: '#f8d264', pattern: 'snowflakes' },
  { x: 0.0, z: -2.72, w: 1.02, h: 0.86, d: 1.02, rotY: 0.14, shape: 'round', baseColor: '#b5172c', accentColor: '#ffe8a3', ribbonColor: '#ffe082', pattern: 'diamonds' },
];

export class GiftBoxes {
  public readonly group = new THREE.Group();
  public readonly items: GiftItem[] = [];
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  private hoveredId: number | null = null;
  private glowTex: THREE.CanvasTexture;

  constructor() {
    this.glowTex = createGlowTexture(128);
    this.buildAllGifts();
  }

  private createRibbonBow(ribbonMat: THREE.MeshStandardMaterial, scale: number): THREE.Group {
    const bowGroup = new THREE.Group();
    const loopGeo = new THREE.TorusGeometry(0.11 * scale, 0.028 * scale, 10, 22);

    // 4 fluffy angled ribbon loops
    const loopAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    for (const ang of loopAngles) {
      const loop = new THREE.Mesh(loopGeo, ribbonMat);
      loop.rotation.y = ang;
      loop.rotation.x = Math.PI * 0.34;
      loop.position.set(Math.cos(ang) * 0.08 * scale, 0.055 * scale, -Math.sin(ang) * 0.08 * scale);
      loop.scale.set(1.15, 0.78, 1.0);
      loop.castShadow = true;
      bowGroup.add(loop);
    }

    // Center satin knot
    const knotGeo = new THREE.SphereGeometry(0.052 * scale, 12, 12);
    const knot = new THREE.Mesh(knotGeo, ribbonMat);
    knot.position.y = 0.048 * scale;
    knot.scale.set(1.1, 0.8, 1.1);
    bowGroup.add(knot);

    // Two gentle draped ribbon tails
    const tailGeo = new THREE.BoxGeometry(0.055 * scale, 0.012 * scale, 0.19 * scale);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(tailGeo, ribbonMat);
      tail.position.set(side * 0.095 * scale, 0.015 * scale, 0.1 * scale);
      tail.rotation.y = side * 0.55;
      tail.rotation.x = 0.16;
      bowGroup.add(tail);
    }

    return bowGroup;
  }

  private buildAllGifts(): void {
    const beamGeo = new THREE.CylinderGeometry(0.32, 0.14, 1.45, 16, 1, true);
    const glowCoreGeo = new THREE.SphereGeometry(0.16, 14, 14);

    GIFT_BLUEPRINTS.forEach((bp, idx) => {
      const wishData = GIFT_WISHES[idx % GIFT_WISHES.length];
      const root = new THREE.Group();
      const baseY = 0.045;
      root.position.set(bp.x, baseY, bp.z);
      root.rotation.y = bp.rotY;

      const wrapTex = createWrapTexture(bp.baseColor, bp.accentColor, bp.pattern);
      const wrapMat = new THREE.MeshStandardMaterial({
        map: wrapTex,
        roughness: 0.42,
        metalness: 0.12,
      });

      const ribbonMat = new THREE.MeshStandardMaterial({
        color: bp.ribbonColor,
        emissive: bp.ribbonColor,
        emissiveIntensity: 0.14,
        roughness: 0.24,
        metalness: 0.68,
      });

      const lidHeight = Math.min(0.18, bp.h * 0.24);
      const bodyHeight = bp.h - lidHeight * 0.35;
      const lidGroup = new THREE.Group();
      const hitMeshes: THREE.Object3D[] = [];

      const registerHit = (mesh: THREE.Object3D) => {
        mesh.userData = { giftId: wishData.id };
        hitMeshes.push(mesh);
        this.interactiveMeshes.push(mesh);
      };

      if (bp.shape === 'box') {
        // Gift body
        const bodyGeo = new THREE.BoxGeometry(bp.w, bodyHeight, bp.d);
        const body = new THREE.Mesh(bodyGeo, wrapMat);
        body.position.y = bodyHeight * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        root.add(body);
        registerHit(body);

        // Body cross ribbons
        const ribbonThick = 0.014;
        const ribbonW = Math.min(bp.w, bp.d) * 0.18;
        const rX = new THREE.Mesh(
          new THREE.BoxGeometry(bp.w + ribbonThick, bodyHeight + 0.004, ribbonW),
          ribbonMat,
        );
        rX.position.y = bodyHeight * 0.5;
        root.add(rX);

        const rZ = new THREE.Mesh(
          new THREE.BoxGeometry(ribbonW, bodyHeight + 0.004, bp.d + ribbonThick),
          ribbonMat,
        );
        rZ.position.y = bodyHeight * 0.5;
        root.add(rZ);

        // Lid with realistic slight overhang
        const lidW = bp.w + 0.05;
        const lidD = bp.d + 0.05;
        const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(lidW, lidHeight, lidD), wrapMat);
        lidMesh.position.y = lidHeight * 0.5;
        lidMesh.castShadow = true;
        lidMesh.receiveShadow = true;
        lidGroup.add(lidMesh);
        registerHit(lidMesh);

        // Lid cross ribbons
        const lrX = new THREE.Mesh(
          new THREE.BoxGeometry(lidW + ribbonThick, lidHeight + ribbonThick, ribbonW),
          ribbonMat,
        );
        lrX.position.y = lidHeight * 0.5;
        lidGroup.add(lrX);

        const lrZ = new THREE.Mesh(
          new THREE.BoxGeometry(ribbonW, lidHeight + ribbonThick, lidD + ribbonThick),
          ribbonMat,
        );
        lrZ.position.y = lidHeight * 0.5;
        lidGroup.add(lrZ);

        // Bow on top of lid
        const bow = this.createRibbonBow(ribbonMat, Math.min(bp.w, bp.d) * 1.45);
        bow.position.y = lidHeight + 0.008;
        lidGroup.add(bow);
      } else {
        // Luxury cylindrical hatbox gift
        const radius = bp.w * 0.5;
        const bodyGeo = new THREE.CylinderGeometry(radius, radius, bodyHeight, 24);
        const body = new THREE.Mesh(bodyGeo, wrapMat);
        body.position.y = bodyHeight * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        root.add(body);
        registerHit(body);

        // Satin band around cylinder
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(radius + 0.008, radius + 0.008, bodyHeight * 0.22, 24),
          ribbonMat,
        );
        band.position.y = bodyHeight * 0.5;
        root.add(band);

        // Lid
        const lidR = radius + 0.025;
        const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(lidR, lidR, lidHeight, 24), wrapMat);
        lidMesh.position.y = lidHeight * 0.5;
        lidMesh.castShadow = true;
        lidGroup.add(lidMesh);
        registerHit(lidMesh);

        const ribbonW = radius * 0.3;
        const lr1 = new THREE.Mesh(new THREE.BoxGeometry(lidR * 2 + 0.012, lidHeight + 0.012, ribbonW), ribbonMat);
        lr1.position.y = lidHeight * 0.5;
        lidGroup.add(lr1);
        const lr2 = new THREE.Mesh(new THREE.BoxGeometry(ribbonW, lidHeight + 0.012, lidR * 2 + 0.012), ribbonMat);
        lr2.position.y = lidHeight * 0.5;
        lidGroup.add(lr2);

        const bow = this.createRibbonBow(ribbonMat, radius * 2.5);
        bow.position.y = lidHeight + 0.008;
        lidGroup.add(bow);
      }

      lidGroup.position.y = bodyHeight - lidHeight * 0.3;
      root.add(lidGroup);

      // Magical glowing core & vertical light beam revealed when opened
      const innerGlowMat = new THREE.MeshBasicMaterial({
        color: 0xffe896,
        transparent: true,
        opacity: 0,
        toneMapped: false,
      });
      const innerGlowMesh = new THREE.Mesh(glowCoreGeo, innerGlowMat);
      innerGlowMesh.position.y = bodyHeight * 0.82;
      root.add(innerGlowMesh);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffdf7a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.y = bodyHeight + 0.6;
      root.add(beamMesh);

      // Subtle golden ground halo ring on hover
      const ringRadius = Math.max(bp.w, bp.d) * 0.72;
      const hoverRing = new THREE.Mesh(
        new THREE.PlaneGeometry(ringRadius * 2.3, ringRadius * 2.3),
        new THREE.MeshBasicMaterial({
          map: this.glowTex,
          color: 0xffd966,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      hoverRing.rotation.x = -Math.PI / 2;
      hoverRing.position.y = 0.012;
      root.add(hoverRing);

      this.group.add(root);

      this.items.push({
        id: wishData.id,
        data: wishData,
        root,
        lidGroup,
        innerGlowMesh,
        beamMesh,
        hoverRing,
        baseY,
        boxHeight: bodyHeight - lidHeight * 0.3,
        isOpen: false,
        openProgress: 0,
        hoverProgress: 0,
        hitMeshes,
      });
    });
  }

  public setHovered(giftId: number | null): void {
    this.hoveredId = giftId;
  }

  public getGiftById(giftId: number): GiftItem | undefined {
    return this.items.find((item) => item.id === giftId);
  }

  public openGift(giftId: number): { item: GiftItem; newlyOpened: boolean } | null {
    const item = this.getGiftById(giftId);
    if (!item) return null;
    const newlyOpened = !item.isOpen;
    item.isOpen = true;
    return { item, newlyOpened };
  }

  public getNextClosedGift(): GiftItem | null {
    const closed = this.items.filter((i) => !i.isOpen);
    if (closed.length === 0) return null;
    return closed[Math.floor(Math.random() * closed.length)];
  }

  public resetAll(): void {
    for (const item of this.items) {
      item.isOpen = false;
    }
  }

  public getOpenedCount(): number {
    return this.items.reduce((acc, item) => acc + (item.isOpen ? 1 : 0), 0);
  }

  public getWorldTopPosition(item: GiftItem): THREE.Vector3 {
    const pos = new THREE.Vector3(0, item.boxHeight + 0.15, 0);
    item.root.localToWorld(pos);
    return pos;
  }

  public update(elapsed: number, delta: number): void {
    const smoothSpeed = Math.min(1, delta * 7.5);
    const openSpeed = Math.min(1, delta * 4.2);

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const isHovered = this.hoveredId === item.id;

      // Smooth hover animation
      item.hoverProgress += ((isHovered ? 1 : 0) - item.hoverProgress) * smoothSpeed;

      // Smooth lid open/close animation
      const targetOpen = item.isOpen ? 1 : 0;
      item.openProgress += (targetOpen - item.openProgress) * openSpeed;

      // Gentle bounce & scale boost on hover
      const hoverLift = item.hoverProgress * 0.085 + (isHovered ? Math.sin(elapsed * 7.5) * 0.018 : 0);
      item.root.position.y = item.baseY + hoverLift;
      const s = 1.0 + item.hoverProgress * 0.055;
      item.root.scale.setScalar(s);

      // Animate lid lifting up and tilting gently back as if opened!
      const p = item.openProgress;
      const eased = 1 - Math.pow(1 - p, 3);
      item.lidGroup.position.y = item.boxHeight + eased * 0.48 + (isHovered && !item.isOpen ? 0.05 : 0);
      item.lidGroup.position.z = -eased * 0.28;
      item.lidGroup.rotation.x = -eased * 0.92;
      item.lidGroup.rotation.z = eased * 0.16 * (i % 2 === 0 ? 1 : -1);

      // Magical light beam & core inside opened box
      const innerMat = item.innerGlowMesh.material as THREE.MeshBasicMaterial;
      innerMat.opacity = eased * (0.78 + Math.sin(elapsed * 4 + i) * 0.18);
      item.innerGlowMesh.scale.setScalar(0.6 + eased * 0.65);

      const beamMat = item.beamMesh.material as THREE.MeshBasicMaterial;
      beamMat.opacity = eased * (0.2 + Math.sin(elapsed * 3 + i) * 0.06);
      item.beamMesh.rotation.y = elapsed * 0.6;

      // Hover glow ring on snow
      const ringMat = item.hoverRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = Math.max(item.hoverProgress * 0.65, eased * 0.28);
    }
  }
}
