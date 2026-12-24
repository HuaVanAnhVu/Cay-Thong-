import * as THREE from 'three';
import { HolidayTheme } from './themes';
import { createGlowTexture, createStarFlareTexture } from './textures';

interface BulbMeta {
  baseColor: THREE.Color;
  phase: number;
  speed: number;
  baseScale: number;
  position: THREE.Vector3;
  heightNorm: number;
}

export class ChristmasTree {
  public readonly group = new THREE.Group();
  public readonly starHitTarget: THREE.Mesh;

  private foliageMaterials: THREE.MeshStandardMaterial[] = [];
  private foliageGeometries: THREE.BufferGeometry[] = [];
  private foliageColorBase = new THREE.Color();
  private foliageColorTip = new THREE.Color();

  private garlandMat!: THREE.MeshStandardMaterial;
  private ornamentMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; colorIdx: number }[] = [];

  private bulbMesh!: THREE.InstancedMesh;
  private bulbs: BulbMeta[] = [];
  private dummy = new THREE.Object3D();
  private tempColor = new THREE.Color();

  private sparklePoints!: THREE.Points;
  private sparkleMaterial!: THREE.ShaderMaterial;
  private sparkleColorsAttr!: THREE.BufferAttribute;

  private auraPoints!: THREE.Points;
  private auraMaterial!: THREE.ShaderMaterial;

  private starGroup = new THREE.Group();
  private starMesh!: THREE.Mesh;
  private starMat!: THREE.MeshStandardMaterial;
  private starHaloPrimary!: THREE.Sprite;
  private starHaloSecondary!: THREE.Sprite;
  private starLight!: THREE.PointLight;
  private treeCoreLight!: THREE.PointLight;
  private treeBackLight!: THREE.PointLight;
  private treeLowerLight!: THREE.PointLight;
  private miniStarMeshes: THREE.Mesh[] = [];
  private orbitingMotes!: THREE.Points;

  private waveProgress = -1; // -1 = inactive, 0..1.4 = sparkling wave sweeping up tree
  private glowTexture: THREE.CanvasTexture;
  private starFlareTexture: THREE.CanvasTexture;

  constructor(theme: HolidayTheme) {
    this.glowTexture = createGlowTexture(128);
    this.starFlareTexture = createStarFlareTexture(256);

    this.buildTrunk();
    this.buildFoliage(theme);
    this.buildGarland(theme);
    this.buildOrnaments(theme);
    this.buildMiniHangingStars(theme);
    this.buildFairyBulbs(theme);
    this.buildSparkleField(theme);
    this.buildFloatingAura(theme);
    this.starHitTarget = this.buildStarTopper(theme);
    this.buildTreeLights(theme);
  }

  private buildTrunk(): void {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 2.05, 16);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2314,
      roughness: 0.92,
      metalness: 0.04,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.02;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.group.add(trunk);
  }

  /** Creates a single organic scalloped pine-bough tier with snow-frosted outer tips */
  private createTierGeometry(
    bottomRadius: number,
    topRadius: number,
    height: number,
    boughCount: number,
    seed: number,
  ): THREE.BufferGeometry {
    const radialSegs = boughCount * 4;
    const heightSegs = 6;
    const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, radialSegs, heightSegs, false);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const yNorm = THREE.MathUtils.clamp((v.y + height * 0.5) / height, 0, 1); // 0 at bottom, 1 at top
      const radialDist = Math.hypot(v.x, v.z);

      if (radialDist > 0.001) {
        const angle = Math.atan2(v.z, v.x);
        const lobe = Math.sin(angle * boughCount + seed);
        const subLobe = Math.sin(angle * boughCount * 2.0 - seed * 1.7) * 0.35;
        const bottomWeight = Math.pow(Math.max(0, 1.0 - yNorm), 0.85);

        // Expand outward at branch lobes, tuck inward between boughs
        const radiusScale = 1.0 + (lobe * 0.16 + subLobe * 0.06) * bottomWeight;
        v.x *= radiusScale;
        v.z *= radiusScale;

        // Natural gentle droop at the outer tips of the lower boughs
        const droop = (lobe * 0.09 - 0.06) * bottomWeight * (bottomRadius * 0.45);
        v.y += droop;

        // Store normalized tip factor in vertex color R channel temporarily? No, compute RGB directly
        pos.setXYZ(i, v.x, v.y, v.z);
      }

      // Compute frosted vertex color factor (updated nicely on theme switch too)
      colors[i * 3] = 0.1;
      colors[i * 3 + 1] = 0.3;
      colors[i * 3 + 2] = 0.18;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.userData = { bottomRadius, height, boughCount, seed };
    return geo;
  }

  private paintFoliageColors(theme: HolidayTheme): void {
    this.foliageColorBase.setHex(theme.foliageBase);
    this.foliageColorTip.setHex(theme.foliageTip);
    const snowColor = new THREE.Color(0xdbeeff);
    const temp = new THREE.Color();

    for (const geo of this.foliageGeometries) {
      const pos = geo.attributes.position;
      const col = geo.attributes.color as THREE.BufferAttribute;
      const { bottomRadius, height } = geo.userData as { bottomRadius: number; height: number };

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const yNorm = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1);
        const rNorm = THREE.MathUtils.clamp(Math.hypot(x, z) / Math.max(bottomRadius, 0.1), 0, 1.15);

        temp.copy(this.foliageColorBase).lerp(this.foliageColorTip, rNorm * 0.78 + yNorm * 0.22);

        // Subtle snowy frost on the outer tips and upper ridges
        const frostFactor = THREE.MathUtils.smoothstep(rNorm, 0.78, 1.14) * (1.0 - yNorm * 0.45) * 0.42;
        temp.lerp(snowColor, frostFactor);

        col.setXYZ(i, temp.r, temp.g, temp.b);
      }
      col.needsUpdate = true;
    }
  }

  private buildFoliage(theme: HolidayTheme): void {
    const tierCount = 10;
    const startY = 1.66;
    const totalHeight = 6.08;

    const foliageMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.06,
      flatShading: false,
    });
    this.foliageMaterials.push(foliageMat);

    for (let i = 0; i < tierCount; i++) {
      const t = i / (tierCount - 1);
      const y = startY + t * (totalHeight - 0.52);
      // Graceful curved evergreen silhouette (lush base, crisp spire at top)
      const bottomR = THREE.MathUtils.lerp(2.48, 0.36, Math.pow(t, 0.88));
      const topR = i === tierCount - 1 ? 0.02 : bottomR * 0.34;
      const tierH = THREE.MathUtils.lerp(1.44, 0.92, t);
      const boughCount = Math.max(7, Math.round(THREE.MathUtils.lerp(15, 7, t)));

      const geo = this.createTierGeometry(bottomR, topR, tierH, boughCount, i * 1.37);
      this.foliageGeometries.push(geo);

      const mesh = new THREE.Mesh(geo, foliageMat);
      mesh.position.y = y + tierH * 0.35;
      mesh.rotation.y = i * 0.48;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    this.paintFoliageColors(theme);
  }

  /** Helper: outer canopy radius at a given world height y (1.66 .. 7.75) */
  public static getTreeRadiusAtY(y: number): number {
    const t = THREE.MathUtils.clamp((y - 1.66) / 6.1, 0, 1);
    return THREE.MathUtils.lerp(2.46, 0.1, Math.pow(t, 0.9));
  }

  private buildGarland(theme: HolidayTheme): void {
    this.garlandMat = new THREE.MeshStandardMaterial({
      color: theme.garlandColor,
      emissive: theme.garlandColor,
      emissiveIntensity: 0.42,
      metalness: 0.86,
      roughness: 0.22,
    });

    // Two elegant helical golden garlands draping with gentle catenary scallops
    for (let strand = 0; strand < 2; strand++) {
      const points: THREE.Vector3[] = [];
      const steps = 160;
      const turns = 5.4;
      const startAngle = strand * Math.PI;

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const yBase = THREE.MathUtils.lerp(1.82, 7.52, u);
        const angle = startAngle + u * Math.PI * 2 * turns;
        const scallop = Math.sin(angle * 4.0) * 0.085 * (1.0 - u * 0.65);
        const y = yBase + scallop;
        const r = ChristmasTree.getTreeRadiusAtY(y) + 0.075;
        points.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
      }

      const curve = new THREE.CatmullRomCurve3(points);
      const tubeGeo = new THREE.TubeGeometry(curve, 200, 0.024, 6, false);
      const tube = new THREE.Mesh(tubeGeo, this.garlandMat);
      this.group.add(tube);

      // Decorative shimmering metallic beads along the primary strand
      if (strand === 0) {
        const beadGeo = new THREE.SphereGeometry(0.044, 10, 10);
        const beadCount = 82;
        const beadMesh = new THREE.InstancedMesh(beadGeo, this.garlandMat, beadCount);
        const dummy = new THREE.Object3D();
        for (let b = 0; b < beadCount; b++) {
          const pt = curve.getPointAt(b / (beadCount - 1));
          dummy.position.copy(pt);
          const s = THREE.MathUtils.lerp(1.15, 0.65, b / beadCount);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          beadMesh.setMatrixAt(b, dummy.matrix);
        }
        beadMesh.instanceMatrix.needsUpdate = true;
        this.group.add(beadMesh);
      }
    }
  }

  private buildOrnaments(theme: HolidayTheme): void {
    const ornamentCount = 92;
    const sphereGeo = new THREE.SphereGeometry(1, 20, 20);
    const capGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.26, 10);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffd770,
      metalness: 0.92,
      roughness: 0.18,
    });

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < ornamentCount; i++) {
      const t = (i + 0.5) / ornamentCount;
      // Bias slightly more ornaments on lower, wider tiers
      const heightNorm = Math.pow(t, 0.72);
      const y = THREE.MathUtils.lerp(1.86, 7.42, heightNorm);
      const angle = i * goldenAngle * 2.3 + (i % 3) * 0.2;
      const radius = ChristmasTree.getTreeRadiusAtY(y) + 0.03;

      const size = THREE.MathUtils.lerp(0.165, 0.088, heightNorm) * (0.88 + (i % 5) * 0.06);
      const colorIdx = i % theme.ornamentColors.length;
      const colorHex = theme.ornamentColors[colorIdx];

      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.22,
        metalness: i % 3 === 0 ? 0.92 : 0.68,
        roughness: i % 3 === 0 ? 0.12 : 0.22,
      });

      const bauble = new THREE.Mesh(sphereGeo, mat);
      bauble.scale.setScalar(size);
      bauble.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      bauble.castShadow = true;

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.96;
      bauble.add(cap);

      this.group.add(bauble);
      this.ornamentMeshes.push({ mesh: bauble, mat, colorIdx });
    }
  }

  /** Delicate gleaming miniature 3D golden stars hanging among the branches */
  private buildMiniHangingStars(theme: HolidayTheme): void {
    const miniGeo = this.createFacetedStarGeometry(0.11, 0.046, 0.036);
    const miniMat = new THREE.MeshStandardMaterial({
      color: theme.starColor,
      emissive: theme.starEmissive,
      emissiveIntensity: 0.85,
      metalness: 0.88,
      roughness: 0.16,
    });

    const count = 22;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const h = Math.pow(t, 0.82);
      const y = THREE.MathUtils.lerp(2.05, 7.25, h);
      const angle = i * goldenAngle * 3.1 + 1.1;
      const r = ChristmasTree.getTreeRadiusAtY(y) + 0.09;

      const star = new THREE.Mesh(miniGeo, miniMat);
      star.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      star.rotation.y = -angle + Math.PI / 2;
      this.group.add(star);
      this.miniStarMeshes.push(star);
    }
  }

  private buildFairyBulbs(theme: HolidayTheme): void {
    const bulbCount = 320;
    const bulbGeo = new THREE.SphereGeometry(0.05, 8, 8);
    // MeshBasicMaterial with high intensity colors triggers crisp UnrealBloom!
    const bulbMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });

    this.bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
    this.bulbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const turns = 12.2;
    for (let i = 0; i < bulbCount; i++) {
      const u = i / bulbCount;
      const heightNorm = Math.pow(u, 0.78);
      const y = THREE.MathUtils.lerp(1.76, 7.66, heightNorm);
      const angle = u * Math.PI * 2 * turns + Math.sin(i * 1.9) * 0.22;
      const r = ChristmasTree.getTreeRadiusAtY(y) + 0.055 + (Math.sin(i * 7.3) * 0.05);

      const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const hex = theme.lightColors[i % theme.lightColors.length];
      const baseColor = new THREE.Color(hex);
      const baseScale = THREE.MathUtils.lerp(1.15, 0.72, heightNorm) * (0.85 + ((i * 17) % 10) * 0.035);

      this.bulbs.push({
        baseColor,
        phase: (i * 0.6180339887 * Math.PI * 2) % (Math.PI * 2),
        speed: 1.8 + ((i * 31) % 24) * 0.14,
        baseScale,
        position: pos,
        heightNorm,
      });

      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(baseScale);
      this.dummy.updateMatrix();
      this.bulbMesh.setMatrixAt(i, this.dummy.matrix);
      this.bulbMesh.setColorAt(i, baseColor);
    }

    this.bulbMesh.instanceMatrix.needsUpdate = true;
    if (this.bulbMesh.instanceColor) this.bulbMesh.instanceColor.needsUpdate = true;
    this.group.add(this.bulbMesh);
  }

  /** Thousands of custom GLSL diamond star sparkles embedded across the tree canopy */
  private buildSparkleField(theme: HolidayTheme): void {
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const heightNorms = new Float32Array(count);

    const tmpColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // Distribute proportionally to cone surface area (heavier toward bottom)
      const h = 1.0 - Math.sqrt(Math.random());
      const y = THREE.MathUtils.lerp(1.72, 7.78, h);
      const angle = Math.random() * Math.PI * 2;
      const surfaceR = ChristmasTree.getTreeRadiusAtY(y);
      // Mostly hugging the outer branches, some slightly nestled inside or floating just outside
      const radialOffset = (Math.random() - 0.25) * 0.28;
      const r = Math.max(0.06, surfaceR + radialOffset);

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const hex = theme.sparkleColors[i % theme.sparkleColors.length];
      tmpColor.setHex(hex);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;

      sizes[i] = (14 + Math.random() * 24) * (1.0 - h * 0.25);
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 1.6 + Math.random() * 3.8;
      heightNorms[i] = h;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.sparkleColorsAttr = new THREE.BufferAttribute(colors, 3);
    geo.setAttribute('color', this.sparkleColorsAttr);
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heightNorms, 1));

    this.sparkleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.starFlareTexture },
        uWave: { value: -1.0 },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aHeightNorm;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uWave;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;
          float twinkle = clamp(0.5 + 0.5 * sin(uTime * aSpeed + aPhase), 0.0, 1.0);
          // Sharp glittering spike using multiplication (never pow on <=0 in GLSL ES!)
          float glint = twinkle * twinkle * twinkle;

          float waveBoost = 0.0;
          if (uWave >= 0.0) {
            float dist = abs(aHeightNorm - uWave);
            waveBoost = exp(-dist * dist * 42.0) * 1.6;
          }

          vAlpha = clamp(0.18 + glint * 0.88 + waveBoost, 0.0, 1.0);

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float scaleFactor = (0.55 + glint * 0.85 + waveBoost * 0.65);
          gl_PointSize = clamp(aSize * scaleFactor * uPixelRatio * (11.5 / max(-mvPosition.z, 1.0)), 1.0, 96.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.02) discard;
          // Bright specular core boosted slightly over 1.0 for subtle bloom
          vec3 col = mix(vColor, vec3(1.0), tex.a * 0.45) * 1.35;
          gl_FragColor = vec4(col, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.sparklePoints = new THREE.Points(geo, this.sparkleMaterial);
    this.group.add(this.sparklePoints);
  }

  /** Soft magical rising stardust swirling gracefully around the tree */
  private buildFloatingAura(theme: HolidayTheme): void {
    const count = 280;
    const positions = new Float32Array(count * 3);
    const offsets = new Float32Array(count);
    const radii = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const h = Math.random();
      const angle = Math.random() * Math.PI * 2;
      const r = ChristmasTree.getTreeRadiusAtY(1.3 + h * 6.2) + 0.35 + Math.random() * 0.9;
      positions[i * 3] = angle; // Store initial angle in x
      positions[i * 3 + 1] = h; // Store initial height 0..1 in y
      positions[i * 3 + 2] = 0.25 + Math.random() * 0.45; // Store speed in z
      offsets[i] = Math.random() * Math.PI * 2;
      radii[i] = r;
      sizes[i] = 10 + Math.random() * 14;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.auraMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.glowTexture },
        uColor: { value: new THREE.Color(theme.treeGlowColor) },
      },
      vertexShader: `
        attribute float aOffset;
        attribute float aRadius;
        attribute float aSize;

        uniform float uTime;
        uniform float uPixelRatio;

        varying float vAlpha;

        void main() {
          float h = fract(position.y + uTime * 0.042 * position.z);
          float angle = position.x + uTime * 0.28 * position.z + h * 3.8;
          float treeR = mix(2.55, 0.28, pow(max(h, 0.001), 0.85));
          float r = treeR + 0.25 + 0.45 * sin(aOffset + uTime * 0.6);

          vec3 pos = vec3(cos(angle) * r, 1.0 + h * 6.85, sin(angle) * r);
          float fade = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.75, 1.0, h));
          vAlpha = fade * (0.45 + 0.45 * sin(uTime * 2.5 + aOffset));

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(aSize * uPixelRatio * (10.5 / max(-mvPosition.z, 1.0)), 1.0, 64.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.02) discard;
          vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), tex.a * 0.55) * 1.25;
          gl_FragColor = vec4(col, tex.a * vAlpha * 0.72);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.auraPoints = new THREE.Points(geo, this.auraMaterial);
    this.group.add(this.auraPoints);
  }

  private createFacetedStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
    const pts = 5;
    const vertices: number[] = [];
    const ring: [number, number][] = [];

    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / pts + Math.PI / 2;
      ring.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }

    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[(i + 1) % ring.length];
      vertices.push(0, 0, depth, x1, y1, 0, x2, y2, 0);
      vertices.push(0, 0, -depth, x2, y2, 0, x1, y1, 0);
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    starGeo.computeVertexNormals();
    return starGeo;
  }

  /** Builds a sculpted 3D faceted 5-point Bethlehem Star topper */
  private buildStarTopper(theme: HolidayTheme): THREE.Mesh {
    const starGeo = this.createFacetedStarGeometry(0.58, 0.24, 0.17);

    this.starMat = new THREE.MeshStandardMaterial({
      color: theme.starColor,
      emissive: theme.starEmissive,
      emissiveIntensity: 2.0,
      metalness: 0.78,
      roughness: 0.12,
      toneMapped: false,
    });

    this.starMesh = new THREE.Mesh(starGeo, this.starMat);
    this.starGroup.add(this.starMesh);

    // Small golden spire pedestal connecting star to tree top
    const stemGeo = new THREE.CylinderGeometry(0.03, 0.075, 0.35, 10);
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0xffd56b,
      metalness: 0.9,
      roughness: 0.2,
    });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = -0.34;
    this.starGroup.add(stem);

    // Dual additive star flare halos
    const haloMat1 = new THREE.SpriteMaterial({
      map: this.starFlareTexture,
      color: theme.starColor,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starHaloPrimary = new THREE.Sprite(haloMat1);
    this.starHaloPrimary.scale.set(2.55, 2.55, 1);
    this.starGroup.add(this.starHaloPrimary);

    const haloMat2 = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: theme.starEmissive,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starHaloSecondary = new THREE.Sprite(haloMat2);
    this.starHaloSecondary.scale.set(3.4, 3.4, 1);
    this.starGroup.add(this.starHaloSecondary);

    // Orbiting mini golden stardust ring around star
    const moteCount = 30;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      const r = 0.58 + (i % 3) * 0.18;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = Math.sin(a * 2.0) * 0.28;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      map: this.starFlareTexture,
      color: 0xfff3c4,
      size: 0.26,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.orbitingMotes = new THREE.Points(moteGeo, moteMat);
    this.starGroup.add(this.orbitingMotes);

    // Invisible generous hit target sphere for easy star clicking
    const hitGeo = new THREE.SphereGeometry(0.75, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData = { isStar: true };
    this.starGroup.add(hitMesh);

    this.starGroup.position.set(0, 8.26, 0);
    this.group.add(this.starGroup);
    return hitMesh;
  }

  private buildTreeLights(theme: HolidayTheme): void {
    this.starLight = new THREE.PointLight(theme.starColor, 10.5, 13, 1.4);
    this.starLight.position.set(0, 8.26, 0);
    this.group.add(this.starLight);

    this.treeCoreLight = new THREE.PointLight(theme.treeGlowColor, 9.5, 14, 1.35);
    this.treeCoreLight.position.set(0, 4.3, 1.8);
    this.group.add(this.treeCoreLight);

    this.treeBackLight = new THREE.PointLight(theme.treeGlowColor, 8.0, 14, 1.35);
    this.treeBackLight.position.set(0, 4.3, -1.8);
    this.group.add(this.treeBackLight);

    // Warm light bathing the gift boxes right underneath the tree
    this.treeLowerLight = new THREE.PointLight(theme.treeGlowColor, 8.2, 11.5, 1.3);
    this.treeLowerLight.position.set(0, 1.65, 0);
    this.group.add(this.treeLowerLight);
  }

  public triggerSparkleWave(): void {
    this.waveProgress = 0.0;
  }

  public getStarWorldPosition(): THREE.Vector3 {
    const pos = new THREE.Vector3();
    this.starGroup.getWorldPosition(pos);
    return pos;
  }

  public applyTheme(theme: HolidayTheme): void {
    this.paintFoliageColors(theme);

    this.garlandMat.color.setHex(theme.garlandColor);
    this.garlandMat.emissive.setHex(theme.garlandColor);

    for (const item of this.ornamentMeshes) {
      const hex = theme.ornamentColors[item.colorIdx % theme.ornamentColors.length];
      item.mat.color.setHex(hex);
      item.mat.emissive.setHex(hex);
    }

    for (let i = 0; i < this.bulbs.length; i++) {
      const hex = theme.lightColors[i % theme.lightColors.length];
      this.bulbs[i].baseColor.setHex(hex);
    }

    const tmp = new THREE.Color();
    for (let i = 0; i < this.sparkleColorsAttr.count; i++) {
      tmp.setHex(theme.sparkleColors[i % theme.sparkleColors.length]);
      this.sparkleColorsAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    this.sparkleColorsAttr.needsUpdate = true;

    (this.auraMaterial.uniforms.uColor.value as THREE.Color).setHex(theme.treeGlowColor);

    this.starMat.color.setHex(theme.starColor);
    this.starMat.emissive.setHex(theme.starEmissive);
    (this.starHaloPrimary.material as THREE.SpriteMaterial).color.setHex(theme.starColor);
    (this.starHaloSecondary.material as THREE.SpriteMaterial).color.setHex(theme.starEmissive);

    this.starLight.color.setHex(theme.starColor);
    this.treeCoreLight.color.setHex(theme.treeGlowColor);
    this.treeBackLight.color.setHex(theme.treeGlowColor);
    this.treeLowerLight.color.setHex(theme.treeGlowColor);
    if (this.miniStarMeshes.length > 0) {
      const m = this.miniStarMeshes[0].material as THREE.MeshStandardMaterial;
      m.color.setHex(theme.starColor);
      m.emissive.setHex(theme.starEmissive);
    }
  }

  public update(elapsed: number, delta: number): void {
    // Advance sparkle wave if active
    if (this.waveProgress >= 0) {
      this.waveProgress += delta * 0.72;
      if (this.waveProgress > 1.35) {
        this.waveProgress = -1;
      }
    }

    this.sparkleMaterial.uniforms.uTime.value = elapsed;
    this.sparkleMaterial.uniforms.uWave.value = this.waveProgress;
    this.auraMaterial.uniforms.uTime.value = elapsed;

    // Twinkle each 3D fairy bulb smoothly
    for (let i = 0; i < this.bulbs.length; i++) {
      const b = this.bulbs[i];
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * b.speed + b.phase);
      const sharp = 0.55 + Math.pow(pulse, 2.2) * 1.15;

      let waveBoost = 0;
      if (this.waveProgress >= 0) {
        const d = Math.abs(b.heightNorm - this.waveProgress);
        waveBoost = Math.exp(-d * d * 36) * 1.3;
      }

      const scale = b.baseScale * (0.78 + pulse * 0.36 + waveBoost * 0.45);
      this.dummy.position.copy(b.position);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.bulbMesh.setMatrixAt(i, this.dummy.matrix);

      // Push brightness slightly >1 so UnrealBloom picks up peak twinkles cleanly
      this.tempColor.copy(b.baseColor).multiplyScalar(sharp + waveBoost);
      this.bulbMesh.setColorAt(i, this.tempColor);
    }
    this.bulbMesh.instanceMatrix.needsUpdate = true;
    if (this.bulbMesh.instanceColor) this.bulbMesh.instanceColor.needsUpdate = true;

    // Animate radiant star topper & mini hanging stars
    this.starMesh.rotation.y = elapsed * 0.75;
    for (let i = 0; i < this.miniStarMeshes.length; i++) {
      this.miniStarMeshes[i].rotation.y += delta * (0.9 + (i % 4) * 0.25);
    }
    this.orbitingMotes.rotation.y = -elapsed * 0.9;
    this.orbitingMotes.rotation.z = Math.sin(elapsed * 0.6) * 0.25;

    const starPulse = 1.0 + Math.sin(elapsed * 2.8) * 0.1 + (this.waveProgress > 0.85 ? 0.35 : 0);
    this.starHaloPrimary.scale.set(2.65 * starPulse, 2.65 * starPulse, 1);
    this.starHaloPrimary.material.rotation = elapsed * 0.22;
    this.starHaloSecondary.scale.set(3.55 * starPulse, 3.55 * starPulse, 1);
    this.starLight.intensity = 10.2 + Math.sin(elapsed * 3.1) * 1.4 + (this.waveProgress > 0.85 ? 4.5 : 0);
  }
}
