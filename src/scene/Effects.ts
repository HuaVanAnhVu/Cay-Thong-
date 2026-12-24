import * as THREE from 'three';
import { createGlowTexture, createStarFlareTexture } from './textures';
import { ChristmasTree } from './ChristmasTree';

interface BurstParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  life: number;
  size: number;
}

interface WishOrb {
  progress: number;
  duration: number;
  startAngle: number;
  sprite: THREE.Sprite;
  trailTimer: number;
  onArrive?: () => void;
}

export class Effects {
  public readonly group = new THREE.Group();

  private readonly maxParticles = 900;
  private particles: BurstParticle[] = [];
  private pPositions: Float32Array;
  private pColors: Float32Array;
  private pSizes: Float32Array;
  private pAlphas: Float32Array;
  private particleGeo: THREE.BufferGeometry;
  private particleMat: THREE.ShaderMaterial;

  private wishOrbs: WishOrb[] = [];
  private glowTex: THREE.CanvasTexture;
  private starTex: THREE.CanvasTexture;

  // Shooting star state
  private shootingStarMesh: THREE.Mesh;
  private shootingProgress = -1;
  private shootingCooldown = 7.5;
  private shootingStart = new THREE.Vector3();
  private shootingDir = new THREE.Vector3();

  constructor() {
    this.glowTex = createGlowTexture(128);
    this.starTex = createStarFlareTexture(128);

    this.pPositions = new Float32Array(this.maxParticles * 3);
    this.pColors = new Float32Array(this.maxParticles * 3);
    this.pSizes = new Float32Array(this.maxParticles);
    this.pAlphas = new Float32Array(this.maxParticles);

    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.pPositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.pColors, 3));
    this.particleGeo.setAttribute('aSize', new THREE.BufferAttribute(this.pSizes, 1));
    this.particleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlphas, 1));

    this.particleMat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.starTex },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio * (11.0 / max(-mvPos.z, 1.0));
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.01) discard;
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.02) discard;
          vec3 col = mix(vColor, vec3(1.0), tex.a * 0.45) * 1.45;
          gl_FragColor = vec4(col, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    const points = new THREE.Points(this.particleGeo, this.particleMat);
    points.frustumCulled = false;
    this.group.add(points);

    // Shooting star streak
    const streakGeo = new THREE.CylinderGeometry(0.015, 0.08, 3.6, 8);
    streakGeo.rotateX(Math.PI / 2);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shootingStarMesh = new THREE.Mesh(streakGeo, streakMat);
    this.group.add(this.shootingStarMesh);
  }

  public spawnBurst(
    origin: THREE.Vector3,
    count = 75,
    palette: number[] = [0xffe066, 0xffb703, 0xffffff, 0xff6b8b, 0x72efdd],
    upwardBias = 2.6,
    spread = 2.4,
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const theta = Math.random() * Math.PI * 2;
      const speed = (0.35 + Math.random() * 0.9) * spread;
      const vy = upwardBias * (0.45 + Math.random() * 0.95);

      this.particles.push({
        pos: origin.clone().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 0.15,
            (Math.random() - 0.5) * 0.25,
          ),
        ),
        vel: new THREE.Vector3(Math.cos(theta) * speed, vy, Math.sin(theta) * speed),
        color: new THREE.Color(palette[i % palette.length]),
        age: 0,
        life: 1.05 + Math.random() * 1.15,
        size: 16 + Math.random() * 20,
      });
    }
  }

  /** Launches a luminous Wish Star that spirals gracefully up around the tree to the Topper Star */
  public launchWishStar(onArrive?: () => void): void {
    const spriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xfff0a6,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.95, 0.95, 1);
    sprite.position.set(0, 1.1, 3.3);
    this.group.add(sprite);

    this.wishOrbs.push({
      progress: 0,
      duration: 2.85,
      startAngle: Math.PI * 0.5 + (Math.random() - 0.5) * 0.6,
      sprite,
      trailTimer: 0,
      onArrive,
    });
  }

  private updateShootingStar(delta: number): void {
    const mat = this.shootingStarMesh.material as THREE.MeshBasicMaterial;
    if (this.shootingProgress < 0) {
      this.shootingCooldown -= delta;
      if (this.shootingCooldown <= 0) {
        this.shootingProgress = 0;
        const side = Math.random() > 0.5 ? 1 : -1;
        this.shootingStart.set(side * (16 + Math.random() * 12), 18 + Math.random() * 10, -26 - Math.random() * 12);
        this.shootingDir.set(-side * (1.2 + Math.random() * 0.5), -0.55 - Math.random() * 0.3, 0.2).normalize();
        this.shootingStarMesh.position.copy(this.shootingStart);
        this.shootingStarMesh.lookAt(this.shootingStart.clone().add(this.shootingDir));
      }
      return;
    }

    this.shootingProgress += delta * 1.15;
    if (this.shootingProgress >= 1) {
      this.shootingProgress = -1;
      mat.opacity = 0;
      this.shootingCooldown = 9 + Math.random() * 9;
      return;
    }

    const travel = this.shootingProgress * 26;
    this.shootingStarMesh.position.copy(this.shootingStart).addScaledVector(this.shootingDir, travel);
    mat.opacity = Math.sin(this.shootingProgress * Math.PI) * 0.9;
  }

  public update(delta: number): void {
    // 1. Update burst & trail particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += delta;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 3.2 * delta; // Soft fairy gravity
      p.vel.multiplyScalar(Math.pow(0.45, delta)); // Gentle air drag
      p.pos.addScaledVector(p.vel, delta);
    }

    // Write active particles to GPU attributes
    const activeCount = this.particles.length;
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < activeCount) {
        const p = this.particles[i];
        const t = p.age / p.life;
        this.pPositions[i * 3] = p.pos.x;
        this.pPositions[i * 3 + 1] = p.pos.y;
        this.pPositions[i * 3 + 2] = p.pos.z;

        this.pColors[i * 3] = p.color.r;
        this.pColors[i * 3 + 1] = p.color.g;
        this.pColors[i * 3 + 2] = p.color.b;

        this.pSizes[i] = p.size * (1.0 - t * 0.45);
        this.pAlphas[i] = Math.sin(Math.min(1, t * 5) * (Math.PI / 2)) * (1.0 - t);
      } else {
        this.pAlphas[i] = 0;
        this.pSizes[i] = 0;
      }
    }

    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;

    // 2. Update ascending Wish Star orbs
    for (let i = this.wishOrbs.length - 1; i >= 0; i--) {
      const orb = this.wishOrbs[i];
      orb.progress += delta / orb.duration;

      if (orb.progress >= 1) {
        const apex = new THREE.Vector3(0, 8.26, 0);
        this.spawnBurst(apex, 110, [0xfff2a6, 0xffcf40, 0xffffff, 0x99f6e4], 1.4, 3.1);
        this.group.remove(orb.sprite);
        orb.sprite.material.dispose();
        orb.onArrive?.();
        this.wishOrbs.splice(i, 1);
        continue;
      }

      const t = orb.progress;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const y = THREE.MathUtils.lerp(1.25, 8.26, eased);
      const angle = orb.startAngle + eased * Math.PI * 5.2;
      const r = (ChristmasTree.getTreeRadiusAtY(y) + 0.55) * (1.0 - Math.pow(eased, 3.2));

      orb.sprite.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const pulse = 0.85 + Math.sin(t * 28) * 0.22;
      orb.sprite.scale.set(pulse, pulse, 1);

      // Leave glittering stardust trail
      orb.trailTimer += delta;
      if (orb.trailTimer > 0.025) {
        orb.trailTimer = 0;
        this.spawnBurst(orb.sprite.position, 2, [0xfff3b0, 0xffd166, 0xffffff], 0.35, 0.35);
      }
    }

    // 3. Shooting star
    this.updateShootingStar(delta);
  }
}
