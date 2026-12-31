import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { LabState, ModuleId } from './physics';
import { createSharedMaterials, type SharedMaterials } from './materials';
import type { LabModuleInstance, ProjectedLabel } from './types';
import { createFluidPropertiesModule } from './modules/fluidPropertiesModule';
import { createCompressibleFlowModule } from './modules/compressibleFlowModule';
import { createManometersModule } from './modules/manometersModule';
import { createHydrostaticForcesModule } from './modules/hydrostaticForcesModule';
import { createBuoyancyStabilityModule } from './modules/buoyancyStabilityModule';

export interface LabEngineCallbacks {
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onWebGLUnsupported?: () => void;
}

export class FluidLabEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private mats!: SharedMaterials;
  private isSoftwareGl: boolean;
  private maxAnisotropy = 4;

  private activeModuleId: ModuleId | null = null;
  private activeModule: LabModuleInstance | null = null;
  private getState: () => LabState;
  private callbacks: LabEngineCallbacks;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;

  // Smooth camera transition target
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;

  // Pre-allocated projection helper
  private _proj = new THREE.Vector3();
  private lastLabelPush = 0;

  // Studio environment floor grid
  private floorGrid!: THREE.GridHelper;

  constructor(
    container: HTMLElement,
    getState: () => LabState,
    callbacks: LabEngineCallbacks,
  ) {
    this.container = container;
    this.getState = getState;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    try {
      this.init();
    } catch {
      callbacks.onWebGLUnsupported?.();
    }
  }

  private init() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // Handle context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);
    this.scene.fog = new THREE.FogExp2(0x0b1220, 0.022);

    // Zero-dependency studio PMREM reflections for glass & brushed metals
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(0.3, 4.6, 11.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(0, 1.85, 0);

    // Cancel camera tween if user takes manual control
    this.controls.addEventListener('start', () => {
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });

    // Studio 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xcbeafe, 0x1e293b, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.0);
    keyLight.position.set(8, 12, 9);
    keyLight.castShadow = !this.isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-9, 6, -8);
    this.scene.add(rimLight);

    // Subtle dark laboratory floor plane + blueprint coordinate grid
    const studioFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0x0c1424,
        roughness: 0.82,
        metalness: 0.15,
      }),
    );
    studioFloor.position.y = -0.7;
    studioFloor.receiveShadow = true;
    this.scene.add(studioFloor);

    this.floorGrid = new THREE.GridHelper(48, 48, 0x1e3a5f, 0x16243d);
    this.floorGrid.position.y = -0.69;
    this.scene.add(this.floorGrid);

    this.mats = createSharedMaterials(this.isSoftwareGl, this.maxAnisotropy);

    // Build initial active module
    this.switchModule(this.getState().activeModule, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    window.addEventListener('resize', this.handleResize);
    this.tick();
  }

  private buildModule(id: ModuleId): LabModuleInstance {
    switch (id) {
      case 'properties':
        return createFluidPropertiesModule(this.mats, this.maxAnisotropy);
      case 'compressible':
        return createCompressibleFlowModule(this.mats);
      case 'manometers':
        return createManometersModule(this.mats, this.maxAnisotropy);
      case 'hydrostatics':
        return createHydrostaticForcesModule(this.mats);
      case 'buoyancy':
        return createBuoyancyStabilityModule(this.mats);
    }
  }

  public switchModule(id: ModuleId, instantCamera = false) {
    if (this.activeModuleId === id && this.activeModule) return;

    if (this.activeModule) {
      this.scene.remove(this.activeModule.group);
      this.activeModule.dispose();
      this.activeModule = null;
    }

    this.activeModuleId = id;
    this.activeModule = this.buildModule(id);
    this.scene.add(this.activeModule.group);

    // Run one immediate update with dt=0 so labels/meshes match state before first draw
    this.activeModule.update(this.getState(), 0.016, this.elapsed);

    const { position, target } = this.activeModule.defaultCamera;
    if (instantCamera) {
      this.camera.position.set(...position);
      this.controls.target.set(...target);
      this.controls.update();
      this.camGoalPos = null;
      this.camGoalTarget = null;
    } else {
      this.camGoalPos = new THREE.Vector3(...position);
      this.camGoalTarget = new THREE.Vector3(...target);
    }
  }

  public resetView() {
    if (!this.activeModule) return;
    const { position, target } = this.activeModule.defaultCamera;
    this.camGoalPos = new THREE.Vector3(...position);
    this.camGoalTarget = new THREE.Vector3(...target);
  }

  private handleResize = () => {
    if (this.disposed || !this.renderer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private projectLabels(state: LabState) {
    if (!this.activeModule || !state.showLabels) {
      this.callbacks.onLabelsUpdate([]);
      return;
    }
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const projected: ProjectedLabel[] = [];

    for (const lbl of this.activeModule.labels) {
      if (lbl.visible === false) continue;
      this._proj.copy(lbl.position).project(this.camera);
      const inFront = this._proj.z >= -1 && this._proj.z <= 1;
      const sx = (this._proj.x * 0.5 + 0.5) * w;
      const sy = (-this._proj.y * 0.5 + 0.5) * h;
      const inBounds = sx > 16 && sx < w - 16 && sy > 16 && sy < h - 16;
      projected.push({
        id: lbl.id,
        text: lbl.text,
        subtext: lbl.subtext,
        x: sx,
        y: sy,
        visible: inFront && inBounds,
        accent: lbl.accent ?? 'cyan',
      });
    }
    this.callbacks.onLabelsUpdate(projected);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const state = this.getState();
    if (state.playing) {
      this.elapsed += dt;
    }

    if (state.activeModule !== this.activeModuleId) {
      this.switchModule(state.activeModule, false);
    }

    // Smooth camera preset transition
    if (this.camGoalPos && this.camGoalTarget) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, 6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, 6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, 6, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, 6, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, 6, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, 6, dt);

      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.04 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.04
      ) {
        this.camGoalPos = null;
        this.camGoalTarget = null;
      }
    }

    this.controls.autoRotate = state.autoOrbit && !this.isSoftwareGl;
    this.controls.autoRotateSpeed = 1.1;
    this.controls.update();

    this.activeModule?.update(state, dt, this.elapsed);

    this.renderer.render(this.scene, this.camera);

    // Update projected 3D labels at ~24-30Hz to stay super smooth and lightweight
    if (now - this.lastLabelPush > 38) {
      this.lastLabelPush = now;
      this.projectLabels(state);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    if (this.activeModule) {
      this.scene.remove(this.activeModule.group);
      this.activeModule.dispose();
    }
    this.mats?.dispose();
    this.controls?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
