import * as THREE from 'three';
import { HolidayTheme } from './themes';
import { createSnowflakeTexture, createStarFlareTexture, createTreeSkirtTexture } from './textures';

export class Environment {
  public readonly group = new THREE.Group();

  private skyMaterial!: THREE.ShaderMaterial;
  private snowMaterial!: THREE.ShaderMaterial;
  private groundSparkleMat!: THREE.ShaderMaterial;
  private starfieldMat!: THREE.ShaderMaterial;
  private skirtLightsMat!: THREE.ShaderMaterial;

  private snowTexture: THREE.CanvasTexture;
  private starTexture: THREE.CanvasTexture;

  constructor(theme: HolidayTheme) {
    this.snowTexture = createSnowflakeTexture(128);
    this.starTexture = createStarFlareTexture(128);

    this.buildSkyDome(theme);
    this.buildNightStars();
    this.buildSnowyGround();
    this.buildTreeSkirt(theme);
    this.buildSnowGlints();
    this.buildDistantForest();
    this.buildFallingSnow();
  }

  /** Starry twilight dome with gentle shimmering aurora ribbons */
  private buildSkyDome(theme: HolidayTheme): void {
    const skyGeo = new THREE.SphereGeometry(68, 32, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uTop: { value: new THREE.Color(theme.skyTop) },
        uMid: { value: new THREE.Color(theme.skyMid) },
        uHorizon: { value: new THREE.Color(theme.skyHorizon) },
        uAuroraA: { value: new THREE.Color(theme.auroraA) },
        uAuroraB: { value: new THREE.Color(theme.auroraB) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uAuroraA;
        uniform vec3 uAuroraB;

        varying vec3 vWorldPos;

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);

          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.32, h));
          col = mix(col, uTop, smoothstep(0.28, 0.85, h));

          // Soft undulating northern lights ribbon high in the sky
          float angle = atan(dir.z, abs(dir.x) + abs(dir.z) < 0.0001 ? 0.0001 : dir.x);
          float band = sin(angle * 3.0 + uTime * 0.16) * 0.12 + cos(angle * 5.0 - uTime * 0.11) * 0.06;
          float diff = (h - (0.34 + band)) * 7.2;
          float auroraMask = exp(-(diff * diff));
          float shimmer = 0.55 + 0.45 * sin(angle * 8.0 + uTime * 0.45 + h * 10.0);
          vec3 auroraCol = mix(uAuroraA, uAuroraB, 0.5 + 0.5 * sin(angle * 2.0 + uTime * 0.18));

          col += auroraCol * auroraMask * shimmer * 0.24;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const sky = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.group.add(sky);
  }

  private buildNightStars(): void {
    const count = 650;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.14 + Math.random() * 0.86); // Upper hemisphere
      const r = 52 + Math.random() * 10;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 4.0 + Math.random() * 9.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.starfieldMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.starTexture },
      },
      vertexShader: `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          float tw = clamp(0.5 + 0.5 * sin(uTime * 1.4 + aPhase), 0.0, 1.0);
          vAlpha = 0.28 + (tw * tw) * 0.72;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.group.add(new THREE.Points(geo, this.starfieldMat));
  }

  /** Sculpted snowy clearing with soft rolling perimeter snowbanks */
  private buildSnowyGround(): void {
    const planeGeo = new THREE.PlaneGeometry(80, 80, 96, 96);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      // Keep the center flat (radius < 4.5) so gifts sit cleanly on the snow/skirt
      const outer = THREE.MathUtils.smoothstep(dist, 4.5, 18.0);
      const hill =
        (Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.85 +
          Math.sin(x * 0.09 + z * 0.11) * 1.25 +
          0.35) *
        outer;
      pos.setY(i, hill);
    }
    planeGeo.computeVertexNormals();

    const snowMat = new THREE.MeshStandardMaterial({
      color: 0x7f9bbd,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });

    const ground = new THREE.Mesh(planeGeo, snowMat);
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  /** Plush festive crimson & gold circular velvet skirt + twinkling fairy-light border */
  private buildTreeSkirt(theme: HolidayTheme): void {
    const skirtTex = createTreeSkirtTexture();
    const skirtGeo = new THREE.CylinderGeometry(3.82, 3.96, 0.055, 64);
    const skirtMat = new THREE.MeshStandardMaterial({
      map: skirtTex,
      roughness: 0.8,
      metalness: 0.08,
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = 0.022;
    skirt.receiveShadow = true;
    this.group.add(skirt);

    // 48 twinkling golden fairy lights encircling the outer border of the tree skirt
    const ringCount = 48;
    const positions = new Float32Array(ringCount * 3);
    const phases = new Float32Array(ringCount);
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const r = 3.84;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.1;
      positions[i * 3 + 2] = Math.sin(a) * r;
      phases[i] = i * 0.72;
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ringGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.skirtLightsMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.starTexture },
        uColor: { value: new THREE.Color(theme.treeGlowColor) },
      },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          float tw = clamp(0.5 + 0.5 * sin(uTime * 2.6 + aPhase), 0.0, 1.0);
          vAlpha = 0.45 + (tw * tw) * 0.72;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((18.0 + tw * 10.0) * uPixelRatio * (10.5 / max(-mvPos.z, 1.0)), 1.0, 64.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.03) discard;
          vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), tex.a * 0.5) * 1.4;
          gl_FragColor = vec4(col, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.group.add(new THREE.Points(ringGeo, this.skirtLightsMat));
  }

  /** Subtle diamond ice-crystal sparkles shimmering on the snow surface */
  private buildSnowGlints(): void {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 3.25 + Math.random() * 14.5;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const outer = THREE.MathUtils.smoothstep(r, 4.3, 18.0);
      const y =
        (Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.85 +
          Math.sin(x * 0.09 + z * 0.11) * 1.25 +
          0.35) *
          outer +
        0.06;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.groundSparkleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.starTexture },
      },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          float tw = clamp(0.5 + 0.5 * sin(uTime * 2.2 + aPhase), 0.0, 1.0);
          float tw2 = tw * tw;
          vAlpha = (tw2 * tw2) * 0.82;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((10.0 + tw * 8.0) * uPixelRatio * (10.0 / max(-mvPos.z, 1.0)), 1.0, 48.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.03) discard;
          gl_FragColor = vec4(vec3(0.88, 0.96, 1.0), tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.group.add(new THREE.Points(geo, this.groundSparkleMat));
  }

  /** Silhouetted winter pine trees around the outer horizon (well outside camera orbit!) */
  private buildDistantForest(): void {
    const forestGroup = new THREE.Group();
    const darkPineMat = new THREE.MeshStandardMaterial({
      color: 0x0b1f29,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.15,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0x6b89ab,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.18,
    });

    const treeCount = 30;
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.09;
      // Keep distant trees far outside max camera zoom (22) so they NEVER block the camera!
      const dist = 26.5 + ((i * 37) % 11) * 1.1;
      const scale = 1.05 + ((i * 19) % 10) * 0.11;

      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const outer = THREE.MathUtils.smoothstep(dist, 4.3, 18.0);
      const groundY =
        (Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.85 +
          Math.sin(x * 0.09 + z * 0.11) * 1.25 +
          0.35) *
        outer;

      const pine = new THREE.Group();
      pine.position.set(x, groundY - 0.15, z);
      pine.scale.setScalar(scale);

      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.0, 7), darkPineMat);
      c1.position.y = 1.6;
      pine.add(c1);

      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.5, 7), darkPineMat);
      c2.position.y = 3.1;
      pine.add(c2);

      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.9, 7), snowCapMat);
      c3.position.y = 4.3;
      pine.add(c3);

      forestGroup.add(pine);
    }

    this.group.add(forestGroup);
  }

  /** Gently drifting 3D snowflakes with seamless vertical wrapping */
  private buildFallingSnow(): void {
    const count = 1150;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const drifts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 32;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 32;

      speeds[i] = 0.55 + Math.random() * 1.15;
      sizes[i] = 10 + Math.random() * 18;
      drifts[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aDrift', new THREE.BufferAttribute(drifts, 1));

    this.snowMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uTexture: { value: this.snowTexture },
      },
      vertexShader: `
        attribute float aSpeed;
        attribute float aSize;
        attribute float aDrift;

        uniform float uTime;
        uniform float uPixelRatio;

        varying float vAlpha;

        void main() {
          vec3 pos = position;
          float fallHeight = 18.0;
          pos.y = mod(pos.y - uTime * aSpeed, fallHeight);
          pos.x += sin(uTime * 0.65 + aDrift + pos.y * 0.35) * 0.55;
          pos.z += cos(uTime * 0.55 + aDrift * 1.3 + pos.y * 0.25) * 0.55;

          // Smoothly fade near top and right at snow ground
          float fadeTop = 1.0 - smoothstep(15.5, 18.0, pos.y);
          float fadeBottom = smoothstep(0.0, 1.2, pos.y);
          vAlpha = fadeTop * fadeBottom * 0.85;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp(aSize * uPixelRatio * (10.5 / max(-mvPos.z, 1.0)), 1.0, 52.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vec3(0.95, 0.98, 1.0), tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.group.add(new THREE.Points(geo, this.snowMaterial));
  }

  public applyTheme(theme: HolidayTheme): void {
    (this.skyMaterial.uniforms.uTop.value as THREE.Color).setHex(theme.skyTop);
    (this.skyMaterial.uniforms.uMid.value as THREE.Color).setHex(theme.skyMid);
    (this.skyMaterial.uniforms.uHorizon.value as THREE.Color).setHex(theme.skyHorizon);
    (this.skyMaterial.uniforms.uAuroraA.value as THREE.Color).setHex(theme.auroraA);
    (this.skyMaterial.uniforms.uAuroraB.value as THREE.Color).setHex(theme.auroraB);
    (this.skirtLightsMat.uniforms.uColor.value as THREE.Color).setHex(theme.treeGlowColor);
  }

  public update(elapsed: number): void {
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.snowMaterial.uniforms.uTime.value = elapsed;
    this.groundSparkleMat.uniforms.uTime.value = elapsed;
    this.starfieldMat.uniforms.uTime.value = elapsed;
    this.skirtLightsMat.uniforms.uTime.value = elapsed;
  }
}
