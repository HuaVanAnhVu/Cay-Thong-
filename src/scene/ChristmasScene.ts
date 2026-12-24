import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { HOLIDAY_THEMES, HolidayTheme, ThemeId } from './themes';
import { ChristmasTree } from './ChristmasTree';
import { GiftBoxes, GiftItem } from './GiftBoxes';
import { Environment } from './Environment';
import { Effects } from './Effects';

export interface SceneCallbacks {
  onGiftSelected: (item: GiftItem, newlyOpened: boolean, totalOpened: number, totalGifts: number) => void;
  onStarClicked: () => void;
  onHoverChange: (label: string | null, clientX: number, clientY: number) => void;
  onReady: () => void;
}

export class ChristmasScene {
  private canvas: HTMLCanvasElement;
  private callbacks: SceneCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private moonLight: THREE.DirectionalLight;
  private frontFillLight: THREE.PointLight;
  private backFillLight: THREE.PointLight;
  private pmremEnvTarget: THREE.WebGLRenderTarget;

  private tree: ChristmasTree;
  private gifts: GiftBoxes;
  private env: Environment;
  private effects: Effects;

  private currentTheme: HolidayTheme = HOLIDAY_THEMES.classic;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2(-10, -10);
  private lastClientX = 0;
  private lastClientY = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private isDisposed = false;
  private rafId = 0;

  // Smooth camera reset interpolation
  private resettingCamera = false;
  private defaultCameraPos = new THREE.Vector3(0, 4.45, 14.1);
  private defaultTarget = new THREE.Vector3(0, 3.85, 0);

  constructor(canvas: HTMLCanvasElement, callbacks: SceneCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.currentTheme.fogColor, 0.022);

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    this.computeDefaultCameraPosition(width, height);
    this.camera.position.copy(this.defaultCameraPos);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Subtle studio reflection environment so metallic baubles, ribbons & gold star truly gleam!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnvTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremEnvTarget.texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    // Post-processing with tuned UnrealBloom (high threshold so ONLY lights & sparkles bloom!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      this.currentTheme.bloomStrength,
      0.46,
      0.92,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // OrbitControls with silky damping & gentle auto-rotate
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.copy(this.defaultTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.4;
    this.controls.maxDistance = 21.5;
    this.controls.minPolarAngle = 0.28;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.52;

    // Scene lighting
    this.ambientLight = new THREE.AmbientLight(this.currentTheme.ambientColor, 0.45);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0x9ec5f0, 0x1d1726, 0.48);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0xcbe2ff, 0.92);
    this.moonLight.position.set(8, 15, 10);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 36;
    this.moonLight.shadow.camera.left = -7;
    this.moonLight.shadow.camera.right = 7;
    this.moonLight.shadow.camera.top = 10;
    this.moonLight.shadow.camera.bottom = -4;
    this.moonLight.shadow.bias = -0.0008;
    this.scene.add(this.moonLight);

    // Warm golden front & back fill lights so every gift box & ribbon shines invitingly from all 360°
    this.frontFillLight = new THREE.PointLight(0xffd699, 3.8, 15, 1.35);
    this.frontFillLight.position.set(0, 2.3, 5.0);
    this.scene.add(this.frontFillLight);

    this.backFillLight = new THREE.PointLight(0xffd699, 3.0, 15, 1.35);
    this.backFillLight.position.set(0, 2.3, -5.0);
    this.scene.add(this.backFillLight);

    // Build modular 3D world
    this.env = new Environment(this.currentTheme);
    this.scene.add(this.env.group);

    this.tree = new ChristmasTree(this.currentTheme);
    this.scene.add(this.tree.group);

    this.gifts = new GiftBoxes();
    this.scene.add(this.gifts.group);

    this.effects = new Effects();
    this.scene.add(this.effects.group);

    this.bindEvents();
    this.animate();

    // Let first frame render smoothly before dismissing loader
    requestAnimationFrame(() => {
      this.callbacks.onReady();
    });
  }

  private computeDefaultCameraPosition(width: number, height: number): void {
    const aspect = width / Math.max(height, 1);
    if (aspect < 0.85) {
      // Portrait mobile: pull back so tree + all surrounding gift boxes fit cleanly
      const dist = THREE.MathUtils.clamp((14.2 / Math.max(aspect, 0.55)) * 0.88, 16.0, 22.0);
      this.defaultCameraPos.set(0, 4.75, dist);
      this.defaultTarget.set(0, 3.65, 0);
    } else if (aspect < 1.2) {
      this.defaultCameraPos.set(0, 4.55, 15.6);
      this.defaultTarget.set(0, 3.75, 0);
    } else {
      this.defaultCameraPos.set(0, 4.45, 14.1);
      this.defaultTarget.set(0, 3.85, 0);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
  }

  private handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
    this.computeDefaultCameraPosition(width, height);
  };

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    this.updatePointerNDC(e);
    if (this.isPointerDown) {
      this.callbacks.onHoverChange(null, e.clientX, e.clientY);
      return;
    }
    this.performHoverCheck();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.isPointerDown = true;
    this.resettingCamera = false;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.updatePointerNDC(e);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    this.updatePointerNDC(e);

    // Only treat as a click/tap if the user didn't drag to orbit the camera (12px forgiving for touch)
    const moveDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moveDist > 12) return;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // Check Gift Boxes first
    const giftHits = this.raycaster.intersectObjects(this.gifts.interactiveMeshes, false);
    if (giftHits.length > 0) {
      const giftId = giftHits[0].object.userData.giftId as number | undefined;
      if (giftId !== undefined) {
        this.openGiftById(giftId);
        return;
      }
    }

    // Check Star Topper
    const starHits = this.raycaster.intersectObject(this.tree.starHitTarget, false);
    if (starHits.length > 0) {
      this.triggerSparkleCelebration();
      this.callbacks.onStarClicked();
    }
  };

  private handlePointerLeave = (): void => {
    this.isPointerDown = false;
    this.gifts.setHovered(null);
    this.canvas.style.cursor = 'grab';
    this.callbacks.onHoverChange(null, 0, 0);
  };

  private performHoverCheck(): void {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const giftHits = this.raycaster.intersectObjects(this.gifts.interactiveMeshes, false);
    if (giftHits.length > 0) {
      const giftId = giftHits[0].object.userData.giftId as number | undefined;
      if (giftId !== undefined) {
        const item = this.gifts.getGiftById(giftId);
        this.gifts.setHovered(giftId);
        this.canvas.style.cursor = 'pointer';
        const label = item?.isOpen
          ? `${item.data.emoji} Xem lại: ${item.data.title}`
          : `🎁 Nhấn để mở hộp quà #${giftId}`;
        this.callbacks.onHoverChange(label, this.lastClientX, this.lastClientY);
        return;
      }
    }

    const starHits = this.raycaster.intersectObject(this.tree.starHitTarget, false);
    if (starHits.length > 0) {
      this.gifts.setHovered(null);
      this.canvas.style.cursor = 'pointer';
      this.callbacks.onHoverChange('⭐ Chạm vào ngôi sao để thắp sáng phép màu!', this.lastClientX, this.lastClientY);
      return;
    }

    this.gifts.setHovered(null);
    this.canvas.style.cursor = 'grab';
    this.callbacks.onHoverChange(null, 0, 0);
  }

  public openGiftById(giftId: number): void {
    const result = this.gifts.openGift(giftId);
    if (!result) return;

    const { item, newlyOpened } = result;
    const burstOrigin = this.gifts.getWorldTopPosition(item);
    this.effects.spawnBurst(burstOrigin, newlyOpened ? 90 : 40, this.currentTheme.sparkleColors, 2.8, 2.3);

    const totalOpened = this.gifts.getOpenedCount();
    const totalGifts = this.gifts.items.length;

    // Grand celebration if all gifts have been opened!
    if (newlyOpened && totalOpened === totalGifts) {
      this.triggerSparkleCelebration();
    }

    this.callbacks.onGiftSelected(item, newlyOpened, totalOpened, totalGifts);
  }

  public openRandomClosedGift(): boolean {
    const next = this.gifts.getNextClosedGift();
    if (!next) return false;
    this.openGiftById(next.id);
    return true;
  }

  public resetAllGifts(): void {
    this.gifts.resetAll();
  }

  public getGiftStats(): { opened: number; total: number } {
    return {
      opened: this.gifts.getOpenedCount(),
      total: this.gifts.items.length,
    };
  }

  public setTheme(themeId: ThemeId): HolidayTheme {
    const theme = HOLIDAY_THEMES[themeId];
    this.currentTheme = theme;

    (this.scene.fog as THREE.FogExp2).color.setHex(theme.fogColor);
    this.ambientLight.color.setHex(theme.ambientColor);
    this.bloomPass.strength = theme.bloomStrength;

    this.tree.applyTheme(theme);
    this.env.applyTheme(theme);
    this.tree.triggerSparkleWave();
    return theme;
  }

  public triggerSparkleCelebration(): void {
    this.tree.triggerSparkleWave();
    const starPos = this.tree.getStarWorldPosition();
    this.effects.spawnBurst(starPos, 110, this.currentTheme.sparkleColors, 1.8, 3.2);
    this.effects.spawnBurst(new THREE.Vector3(0, 4.2, 0), 75, this.currentTheme.lightColors, 2.1, 3.5);
  }

  public launchWish(onArrive?: () => void): void {
    this.effects.launchWishStar(() => {
      this.tree.triggerSparkleWave();
      onArrive?.();
    });
  }

  public resetCameraView(): void {
    this.computeDefaultCameraPosition(window.innerWidth, window.innerHeight);
    this.resettingCamera = true;
  }

  private animate = (): void => {
    if (this.isDisposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.resettingCamera) {
      const lerpAlpha = Math.min(1, delta * 5.2);
      this.camera.position.lerp(this.defaultCameraPos, lerpAlpha);
      this.controls.target.lerp(this.defaultTarget, lerpAlpha);
      if (this.camera.position.distanceTo(this.defaultCameraPos) < 0.05) {
        this.resettingCamera = false;
      }
    }

    this.controls.update();
    this.tree.update(elapsed, delta);
    this.gifts.update(elapsed, delta);
    this.env.update(elapsed);
    this.effects.update(delta);

    this.composer.render();
  };

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.controls.dispose();
    this.pmremEnvTarget.dispose();
    this.renderer.dispose();
  }
}
