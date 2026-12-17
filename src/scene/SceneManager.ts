import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createEnvironment,
  type SceneEnvironment,
} from './createEnvironment.ts';
import {
  createLetterProp,
  type LetterProp,
} from './createLetterProp.ts';
import {
  loadTreeModel,
  type GiftItem,
  type LightMode,
  type LoadedTree,
} from './loadTreeModel.ts';
import {
  createPostProcessor,
  type PostProcessor,
} from './postProcessing.ts';

export interface SceneCallbacks {
  onLoadProgress?: (percent: number) => void;
  onLoadComplete?: () => void;
  onLoadError?: (error: unknown) => void;
  onFirstInteract?: () => void;
  onGiftClick?: (gift: GiftItem) => void;
  onLetterClick?: () => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.45, 2.85, 7.6);
const DEFAULT_TARGET = new THREE.Vector3(0, 2.15, 0);

export class SceneManager {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private environment: SceneEnvironment;
  private letterProp: LetterProp;
  private postProcessor: PostProcessor;
  private tree: LoadedTree | null = null;

  private clock = new THREE.Clock();
  private rafId = 0;
  private lightMode: LightMode = 'twinkle';
  private autoRotateEnabled: boolean;
  private reducedMotion: boolean;
  private hasInteracted = false;

  // Smooth camera reset state
  private isResettingCamera = false;

  // Raycasting for clicking gift boxes
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();

  private callbacks: SceneCallbacks;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    this.autoRotateEnabled = !this.reducedMotion;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.copy(DEFAULT_CAMERA_POS);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 360-degree screen drag / touch rotation controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 10.6;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.495; // keep above snowy ground
    this.controls.autoRotate = this.autoRotateEnabled;
    this.controls.autoRotateSpeed = 0.65;

    this.controls.addEventListener('start', () => {
      this.isResettingCamera = false;
      if (!this.hasInteracted) {
        this.hasInteracted = true;
        this.callbacks.onFirstInteract?.();
      }
    });

    this.environment = createEnvironment(this.scene, this.renderer);
    this.letterProp = createLetterProp();
    this.scene.add(this.letterProp.group);
    this.postProcessor = createPostProcessor(
      this.renderer,
      this.scene,
      this.camera,
      width,
      height,
    );

    this.bindEvents();
    this.animate();
    void this.initModel();
  }

  private async initModel() {
    try {
      const loaded = await loadTreeModel(
        '/models/xmas_tree.glb',
        (percent) => this.callbacks.onLoadProgress?.(percent),
      );
      this.tree = loaded;
      this.scene.add(loaded.root);

      // Frame camera comfortably for both desktop and portrait mobile screens
      this.updateDefaultCameraForAspect();
      this.camera.position.copy(this.getIdealCameraPosition());
      this.controls.target.set(0, loaded.height * 0.45, 0);
      this.controls.update();

      this.callbacks.onLoadComplete?.();
    } catch (err) {
      this.callbacks.onLoadError?.(err);
    }
  }

  private getIdealCameraPosition(): THREE.Vector3 {
    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      (this.container.clientHeight || window.innerHeight);
    // Pull camera back slightly on narrow portrait screens so full tree fits cleanly
    const distanceScale = aspect < 0.75 ? 1.38 : aspect < 1 ? 1.18 : 1.0;
    return DEFAULT_CAMERA_POS.clone().multiplyScalar(distanceScale);
  }

  private updateDefaultCameraForAspect() {
    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      (this.container.clientHeight || window.innerHeight);
    this.controls.maxDistance = aspect < 0.75 ? 11.4 : 10.6;
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotateEnabled = enabled;
    this.controls.autoRotate = enabled;
  }

  public getAutoRotate(): boolean {
    return this.autoRotateEnabled;
  }

  public setLightMode(mode: LightMode) {
    this.lightMode = mode;
  }

  public getLightMode(): LightMode {
    return this.lightMode;
  }

  public setSnowEnabled(enabled: boolean) {
    this.environment.setSnowEnabled(enabled);
  }

  public resetCamera() {
    this.isResettingCamera = true;
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('dblclick', this.handleDoubleClick);
  }

  private handleResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.postProcessor.resize(width, height);
    this.updateDefaultCameraForAspect();
  };

  private handleDoubleClick = () => {
    this.resetCamera();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    const step = 0.14;
    if (e.key === 'ArrowLeft') {
      this.orbitBy(step, 0);
    } else if (e.key === 'ArrowRight') {
      this.orbitBy(-step, 0);
    } else if (e.key === 'ArrowUp') {
      this.orbitBy(0, -step * 0.6);
    } else if (e.key === 'ArrowDown') {
      this.orbitBy(0, step * 0.6);
    } else if (e.key === 'r' || e.key === 'R') {
      this.resetCamera();
    }
  };

  private orbitBy(deltaAzimuth: number, deltaPolar: number) {
    this.isResettingCamera = false;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta += deltaAzimuth;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + deltaPolar,
      this.controls.minPolarAngle,
      this.controls.maxPolarAngle,
    );
    offset.setFromSpherical(spherical);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  private updatePointerCoords(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickLetter(event: PointerEvent): boolean {
    this.updatePointerCoords(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.letterProp.meshes, false);
    return hits.length > 0;
  }

  private pickGift(event: PointerEvent): GiftItem | null {
    if (!this.tree || this.tree.giftMeshes.length === 0) return null;
    this.updatePointerCoords(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.tree.giftMeshes, false);
    if (hits.length === 0) return null;
    return this.tree.meshToGift.get(hits[0].object) ?? null;
  }

  private handlePointerDown = (event: PointerEvent) => {
    this.pointerDownPos.set(event.clientX, event.clientY);
  };

  private handlePointerMove = (event: PointerEvent) => {
    if (event.buttons !== 0) return;
    const hoveringLetter = this.pickLetter(event);
    this.letterProp.setHovered(hoveringLetter);
    const hoveredGift = hoveringLetter ? null : this.pickGift(event);
    this.container.classList.toggle(
      'is-hovering-gift',
      hoveringLetter || hoveredGift !== null,
    );
  };

  private handlePointerUp = (event: PointerEvent) => {
    const moved = Math.hypot(
      event.clientX - this.pointerDownPos.x,
      event.clientY - this.pointerDownPos.y,
    );
    // Treat as a click/tap only when the user did not drag to orbit
    if (moved > 6) return;

    if (this.pickLetter(event)) {
      this.letterProp.triggerClickPulse();
      this.callbacks.onLetterClick?.();
      return;
    }

    const gift = this.pickGift(event);
    if (gift && this.tree) {
      this.tree.triggerGiftBounce(gift);
      this.callbacks.onGiftClick?.(gift);
    }
  };

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const delta = this.clock.getDelta();
    const elapsed = this.clock.elapsedTime;

    if (this.isResettingCamera) {
      const targetPos = this.getIdealCameraPosition();
      const targetLook = new THREE.Vector3(
        0,
        this.tree ? this.tree.height * 0.46 : DEFAULT_TARGET.y,
        0,
      );
      const lerpAlpha = Math.min(1, delta * 5.5);

      // Orbit spherically around target so reset never cuts closer through the tree
      const curOffset = this.camera.position.clone().sub(this.controls.target);
      const dstOffset = targetPos.clone().sub(targetLook);
      const curSph = new THREE.Spherical().setFromVector3(curOffset);
      const dstSph = new THREE.Spherical().setFromVector3(dstOffset);

      // Shortest angular path for azimuth theta
      let dTheta = dstSph.theta - curSph.theta;
      while (dTheta > Math.PI) dTheta -= Math.PI * 2;
      while (dTheta < -Math.PI) dTheta += Math.PI * 2;

      curSph.theta += dTheta * lerpAlpha;
      curSph.phi = THREE.MathUtils.lerp(curSph.phi, dstSph.phi, lerpAlpha);
      curSph.radius = THREE.MathUtils.lerp(curSph.radius, dstSph.radius, lerpAlpha);

      this.controls.target.lerp(targetLook, lerpAlpha);
      curOffset.setFromSpherical(curSph);
      this.camera.position.copy(this.controls.target).add(curOffset);

      if (
        this.camera.position.distanceTo(targetPos) < 0.03 &&
        this.controls.target.distanceTo(targetLook) < 0.03
      ) {
        this.camera.position.copy(targetPos);
        this.controls.target.copy(targetLook);
        this.isResettingCamera = false;
      }
    }

    this.controls.update();
    this.environment.update(elapsed, delta, this.lightMode, this.reducedMotion);
    this.letterProp.update(elapsed, delta, this.reducedMotion);

    if (this.tree) {
      this.tree.updateLights(elapsed, this.lightMode, this.reducedMotion);
      this.tree.updateGifts(delta);
    }

    this.postProcessor.render();
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('dblclick', this.handleDoubleClick);
    this.controls.dispose();
    this.environment.dispose();
    this.letterProp.dispose();
    this.postProcessor.dispose();
    this.renderer.dispose();
  }
}
