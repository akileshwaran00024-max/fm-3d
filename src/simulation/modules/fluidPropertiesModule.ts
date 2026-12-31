import * as THREE from 'three';
import { computeFluidProperties, type LabState } from '../physics';
import {
  createAnalogGauge,
  createLabBench,
  createRulerTexture,
  createVectorArrow,
  disposeGroupTree,
  type SharedMaterials,
} from '../materials';
import type { LabelAnchor, LabModuleInstance } from '../types';

export function createFluidPropertiesModule(
  mats: SharedMaterials,
  maxAnisotropy: number,
): LabModuleInstance {
  const group = new THREE.Group();
  const bench = createLabBench(11.6, 4.6, mats);
  group.add(bench);

  // ---------------------------------------------------------------------------
  // APPARATUS 1: Viscosity — Falling Sphere & Couette Velocity Gradient (x=-3.7)
  // ---------------------------------------------------------------------------
  const viscGroup = new THREE.Group();
  viscGroup.position.set(-3.7, 0, 0);
  group.add(viscGroup);

  const viscBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.15, 0.22, 32),
    mats.darkSteel,
  );
  viscBase.position.y = 0.11;
  viscBase.castShadow = true;
  viscBase.receiveShadow = true;
  viscGroup.add(viscBase);

  const lowerFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.88, 0.16, 32),
    mats.brass,
  );
  lowerFlange.position.y = 0.3;
  viscGroup.add(lowerFlange);

  const colHeight = 3.2;
  const colRadius = 0.68;

  // Fluid volume inside cylinder
  const viscFluidMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.05,
    roughness: 0.14,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    clearcoat: 0.6,
  });
  const viscFluid = new THREE.Mesh(
    new THREE.CylinderGeometry(colRadius - 0.04, colRadius - 0.04, colHeight - 0.16, 28),
    viscFluidMat,
  );
  viscFluid.position.y = 0.38 + (colHeight - 0.16) / 2;
  viscFluid.renderOrder = 1;
  viscGroup.add(viscFluid);

  // Outer borosilicate glass cylinder (cutaway-aware)
  const viscGlassFullGeo = new THREE.CylinderGeometry(
    colRadius,
    colRadius,
    colHeight,
    36,
    1,
    true,
  );
  const viscGlassCutGeo = new THREE.CylinderGeometry(
    colRadius,
    colRadius,
    colHeight,
    36,
    1,
    true,
    Math.PI * 0.38,
    Math.PI * 1.24,
  );
  const viscGlass = new THREE.Mesh(viscGlassFullGeo, mats.glass);
  viscGlass.position.y = 0.38 + colHeight / 2;
  viscGlass.renderOrder = 3;
  viscGroup.add(viscGlass);

  // Brass top collar + 3 vertical tie rods
  const upperFlange = new THREE.Mesh(
    new THREE.TorusGeometry(colRadius + 0.04, 0.065, 14, 32),
    mats.brass,
  );
  upperFlange.rotation.x = Math.PI / 2;
  upperFlange.position.y = 0.38 + colHeight;
  viscGroup.add(upperFlange);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, colHeight + 0.12, 12),
      mats.brushedAluminum,
    );
    rod.position.set(
      Math.cos(a) * (colRadius + 0.16),
      0.34 + colHeight / 2,
      Math.sin(a) * (colRadius + 0.16),
    );
    rod.castShadow = true;
    viscGroup.add(rod);
  }

  // Ruler backing beside cylinder
  const rulerTex = createRulerTexture(100, 'cm', maxAnisotropy);
  mats.textures.push(rulerTex);
  const rulerStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, colHeight * 0.92, 0.04),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.5, metalness: 0.1 }),
  );
  rulerStrip.position.set(-colRadius - 0.38, 0.38 + colHeight * 0.48, -0.05);
  viscGroup.add(rulerStrip);

  // Falling chrome steel sphere + drag/gravity indicator
  const sphereMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.12,
  });
  const fallingSphere = new THREE.Mesh(new THREE.SphereGeometry(0.16, 28, 28), sphereMat);
  fallingSphere.position.set(0, 3.2, 0);
  fallingSphere.castShadow = true;
  fallingSphere.renderOrder = 2;
  viscGroup.add(fallingSphere);

  // Trailing wake particles (reused)
  const wakeGroup = new THREE.Group();
  const wakeMeshes: THREE.Mesh[] = [];
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.45,
  });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.032 + i * 0.004, 10, 10), wakeMat);
    wakeMeshes.push(m);
    wakeGroup.add(m);
  }
  viscGroup.add(wakeGroup);

  // Couette flow velocity gradient arrows on right side of cylinder
  const shearArrows: ReturnType<typeof createVectorArrow>[] = [];
  const arrowCount = 6;
  const shearBaseX = colRadius + 0.35;
  const shearRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 2.2, 10),
    mats.darkSteel,
  );
  shearRail.position.set(shearBaseX, 1.85, 0);
  viscGroup.add(shearRail);

  for (let i = 0; i < arrowCount; i++) {
    const arr = createVectorArrow(0x22d3ee, 0.02, 0.05, 0.12);
    shearArrows.push(arr);
    viscGroup.add(arr.group);
  }

  // Velocity profile line connecting arrow tips
  const profileGeo = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: arrowCount }, () => new THREE.Vector3()),
  );
  const profileLine = new THREE.Line(
    profileGeo,
    new THREE.LineBasicMaterial({ color: 0xfbbf24 }),
  );
  viscGroup.add(profileLine);

  // ---------------------------------------------------------------------------
  // APPARATUS 2: Surface Tension & Capillarity (x = 0)
  // ---------------------------------------------------------------------------
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0, 0);
  group.add(capGroup);

  const capPlate = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.16, 1.8),
    mats.darkSteel,
  );
  capPlate.position.y = 0.08;
  capPlate.castShadow = true;
  capPlate.receiveShadow = true;
  capGroup.add(capPlate);

  // Vertical gantry stand holding both capillary tubes
  const gantryPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 3.65, 16),
    mats.brushedAluminum,
  );
  gantryPost.position.set(0, 1.9, -0.58);
  gantryPost.castShadow = true;
  capGroup.add(gantryPost);

  const gantryArm = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.1, 0.14),
    mats.brass,
  );
  gantryArm.position.set(0, 3.35, -0.25);
  capGroup.add(gantryArm);

  // Left beaker: Water (concave meniscus, capillary rise)
  const buildBeaker = (x: number, fluidColor: number, metalness: number, roughness: number, opacity: number) => {
    const b = new THREE.Group();
    b.position.x = x;

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.03, 12, 32),
      mats.brushedAluminum,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.48;
    b.add(rim);

    const glassWall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.56, 1.32, 32, 1, true),
      mats.glass,
    );
    glassWall.position.y = 0.82;
    glassWall.renderOrder = 3;
    b.add(glassWall);

    const fluidMat = new THREE.MeshPhysicalMaterial({
      color: fluidColor,
      metalness,
      roughness,
      transparent: opacity < 0.99,
      opacity,
      clearcoat: 0.8,
      depthWrite: opacity >= 0.99,
    });
    const fluidPool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.53, 0.88, 28),
      fluidMat,
    );
    fluidPool.position.y = 0.6;
    fluidPool.renderOrder = 1;
    b.add(fluidPool);

    // Bottom glass dish
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.06, 28),
      mats.darkSteel,
    );
    base.position.y = 0.16;
    b.add(base);

    // Capillary tube clamp
    const clamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.56),
      mats.darkSteel,
    );
    clamp.position.set(0, 3.35, -0.25);
    b.add(clamp);

    // Capillary glass tube (scaled in X/Z by tube diameter)
    const capTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 2.85, 24, 1, true),
      mats.glass,
    );
    capTube.position.y = 2.02;
    capTube.renderOrder = 4;
    b.add(capTube);

    // Fluid column inside tube
    const colGeo = new THREE.CylinderGeometry(0.095, 0.095, 1, 24);
    colGeo.translate(0, 0.5, 0);
    const tubeCol = new THREE.Mesh(colGeo, fluidMat);
    tubeCol.position.y = 0.25;
    tubeCol.renderOrder = 2;
    b.add(tubeCol);

    // Meniscus cap (lathe concave for water, convex for mercury)
    const isWater = fluidColor === 0x0ea5e9;
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const r = (i / 10) * 0.096;
      const t = i / 10;
      const y = isWater ? t * t * 0.09 : (1 - t * t) * 0.09;
      pts.push(new THREE.Vector2(r, y));
    }
    const meniscus = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), fluidMat);
    meniscus.renderOrder = 2;
    b.add(meniscus);

    // Reference ring marking external bath level (y = 1.04)
    const levelRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.012, 8, 32),
      mats.glowCyan,
    );
    levelRing.rotation.x = Math.PI / 2;
    levelRing.position.y = 1.04;
    b.add(levelRing);

    capGroup.add(b);
    return { capTube, tubeCol, meniscus, levelRing };
  };

  const waterBeaker = buildBeaker(-0.76, 0x0ea5e9, 0.05, 0.1, 0.62);
  const mercuryBeaker = buildBeaker(0.76, 0xcbd5e1, 0.96, 0.1, 1.0);
  mercuryBeaker.levelRing.material = mats.glowAmber;

  // ---------------------------------------------------------------------------
  // APPARATUS 3: Compressibility & Bulk Modulus — Liquid vs Gas (x = +3.7)
  // ---------------------------------------------------------------------------
  const compGroup = new THREE.Group();
  compGroup.position.set(3.7, 0, 0);
  group.add(compGroup);

  const compManifold = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.28, 1.5),
    mats.darkSteel,
  );
  compManifold.position.y = 0.14;
  compManifold.castShadow = true;
  compManifold.receiveShadow = true;
  compGroup.add(compManifold);

  // Connecting pressure rail between cylinders
  const bridgeBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 1.6, 16).rotateZ(Math.PI / 2),
    mats.brass,
  );
  bridgeBar.position.set(0, 0.42, 0);
  compGroup.add(bridgeBar);

  // Central analog pressure gauge
  const pressureGauge = createAnalogGauge(mats, 'MPa', 25, maxAnisotropy, 0.34);
  pressureGauge.group.position.set(0, 1.15, 0.56);
  compGroup.add(pressureGauge.group);

  const buildPistonRig = (x: number, fluidColor: number, isGas: boolean) => {
    const r = new THREE.Group();
    r.position.x = x;

    const cylH = 2.55;
    const cylR = 0.5;

    const baseCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(cylR + 0.09, cylR + 0.12, 0.18, 28),
      mats.brass,
    );
    baseCollar.position.y = 0.34;
    r.add(baseCollar);

    const fluidMat = new THREE.MeshPhysicalMaterial({
      color: fluidColor,
      metalness: 0.05,
      roughness: isGas ? 0.4 : 0.12,
      transparent: true,
      opacity: isGas ? 0.34 : 0.68,
      depthWrite: false,
      clearcoat: isGas ? 0 : 0.7,
    });

    const fluidGeo = new THREE.CylinderGeometry(cylR - 0.04, cylR - 0.04, 1, 28);
    fluidGeo.translate(0, 0.5, 0);
    const fluidMesh = new THREE.Mesh(fluidGeo, fluidMat);
    fluidMesh.position.y = 0.42;
    fluidMesh.renderOrder = 1;
    r.add(fluidMesh);

    // Highlighted ΔV ghost band showing original volume height
    const origRing = new THREE.Mesh(
      new THREE.TorusGeometry(cylR + 0.02, 0.016, 8, 28),
      isGas ? mats.glowAmber : mats.glowCyan,
    );
    origRing.rotation.x = Math.PI / 2;
    origRing.position.y = 0.42 + 2.05;
    r.add(origRing);

    const glassCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(cylR, cylR, cylH, 32, 1, true),
      mats.glass,
    );
    glassCyl.position.y = 0.42 + cylH / 2;
    glassCyl.renderOrder = 3;
    r.add(glassCyl);

    // Top structural flange
    const topCollar = new THREE.Mesh(
      new THREE.TorusGeometry(cylR + 0.05, 0.055, 12, 28),
      mats.brushedAluminum,
    );
    topCollar.rotation.x = Math.PI / 2;
    topCollar.position.y = 0.42 + cylH;
    r.add(topCollar);

    // Animated piston head + rod + pressing plate
    const pistonGroup = new THREE.Group();
    const pistonHead = new THREE.Mesh(
      new THREE.CylinderGeometry(cylR - 0.03, cylR - 0.03, 0.2, 28),
      mats.brushedAluminum,
    );
    pistonHead.position.y = 0.1;
    const oRing = new THREE.Mesh(
      new THREE.TorusGeometry(cylR - 0.025, 0.028, 10, 28),
      mats.rubber,
    );
    oRing.rotation.x = Math.PI / 2;
    oRing.position.y = 0.1;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 1.4, 16),
      mats.brass,
    );
    rod.position.y = 0.85;
    const loadCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.16, 24),
      mats.darkSteel,
    );
    loadCap.position.y = 1.56;
    pistonGroup.add(pistonHead, oRing, rod, loadCap);
    pistonGroup.position.y = 0.42 + 2.05;
    r.add(pistonGroup);

    const forceArrow = createVectorArrow(isGas ? 0xf59e0b : 0x22d3ee, 0.035, 0.085, 0.22);
    r.add(forceArrow.group);

    compGroup.add(r);
    return { fluidMesh, pistonGroup, forceArrow, fluidMat };
  };

  const liquidRig = buildPistonRig(-0.76, 0x0ea5e9, false);
  const gasRig = buildPistonRig(0.76, 0xf59e0b, true);

  // Subtle internal gas molecules inside the gas cylinder
  const molCount = 36;
  const molPositions = new Float32Array(molCount * 3);
  const molVel: THREE.Vector3[] = [];
  for (let i = 0; i < molCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * 0.36;
    molPositions[i * 3] = Math.cos(ang) * rad;
    molPositions[i * 3 + 1] = 0.52 + Math.random() * 1.8;
    molPositions[i * 3 + 2] = Math.sin(ang) * rad;
    molVel.push(
      new THREE.Vector3(
        (Math.random() - 0.5) * 0.9,
        (Math.random() - 0.5) * 1.1,
        (Math.random() - 0.5) * 0.9,
      ),
    );
  }
  const molGeo = new THREE.BufferGeometry();
  molGeo.setAttribute('position', new THREE.BufferAttribute(molPositions, 3));
  const molPoints = new THREE.Points(
    molGeo,
    new THREE.PointsMaterial({ color: 0xfde68a, size: 0.085, transparent: true, opacity: 0.9 }),
  );
  molPoints.position.x = 0.76;
  compGroup.add(molPoints);

  // ---------------------------------------------------------------------------
  // Labels
  // ---------------------------------------------------------------------------
  const labels: LabelAnchor[] = [
    {
      id: 'visc-title',
      text: 'Viscosity',
      subtext: 'Falling Sphere',
      position: new THREE.Vector3(-3.7, 4.15, 0),
      accent: 'cyan',
    },
    {
      id: 'shear-lbl',
      text: 'τ = μ · du/dy',
      subtext: 'Shear gradient',
      position: new THREE.Vector3(-2.15, 2.35, 0),
      accent: 'amber',
    },
    {
      id: 'cap-water',
      text: 'Water',
      subtext: 'Concave rise',
      position: new THREE.Vector3(-0.76, 3.85, 0),
      accent: 'cyan',
    },
    {
      id: 'cap-merc',
      text: 'Mercury',
      subtext: 'Convex depression',
      position: new THREE.Vector3(0.76, 3.85, 0),
      accent: 'slate',
    },
    {
      id: 'comp-liq',
      text: 'Liquid',
      subtext: 'High K (rigid)',
      position: new THREE.Vector3(2.94, 4.35, 0),
      accent: 'cyan',
    },
    {
      id: 'comp-gas',
      text: 'Gas (Air)',
      subtext: 'Compressible',
      position: new THREE.Vector3(4.46, 4.35, 0),
      accent: 'amber',
    },
  ];

  // Runtime animation state
  let sphereY = 3.2;
  let lastCutaway = false;
  const _orig = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  let curGasHeight = 2.05;
  let curWaterRise = 0.6;
  let curMercDep = -0.35;

  return {
    group,
    labels,
    defaultCamera: {
      position: [0.3, 4.6, 11.4],
      target: [0, 1.85, 0],
    },
    update(state: LabState, dt: number) {
      const calc = computeFluidProperties(
        state.fluid,
        state.temperatureC,
        state.tubeDiameterMm,
        state.pistonPressureMPa,
      );

      // Cutaway glass toggle on viscosity cylinder
      if (state.cutaway !== lastCutaway) {
        lastCutaway = state.cutaway;
        viscGlass.geometry = state.cutaway ? viscGlassCutGeo : viscGlassFullGeo;
      }

      // Wireframe toggle across structural/fluid meshes
      viscFluidMat.wireframe = state.wireframe;
      liquidRig.fluidMat.wireframe = state.wireframe;
      gasRig.fluidMat.wireframe = state.wireframe;

      // Fluid color & opacity
      viscFluidMat.color.setHex(calc.fluid.colorHex);
      viscFluidMat.opacity = calc.fluid.opacity;
      liquidRig.fluidMat.color.setHex(calc.fluid.colorHex);

      // Falling sphere motion
      if (state.playing) {
        sphereY -= calc.visualVt * dt;
        if (sphereY < 0.62) {
          sphereY = 3.28;
        }
      }
      fallingSphere.position.y = sphereY;
      wakeMeshes.forEach((m, idx) => {
        const wy = sphereY + (idx + 1) * 0.14;
        m.visible = wy < 3.35;
        m.position.set(
          Math.sin(wy * 8 + idx) * 0.045,
          wy,
          Math.cos(wy * 7 + idx) * 0.045,
        );
      });

      // Couette velocity gradient arrows
      const posAttr = profileGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < arrowCount; i++) {
        const frac = i / (arrowCount - 1);
        const y = 0.8 + frac * 2.1;
        // Higher velocity magnitude when fluid is less viscous / hotter
        const maxLen = THREE.MathUtils.clamp(0.45 + calc.visualVt * 0.35, 0.35, 1.05);
        const len = 0.12 + frac * maxLen;
        _orig.set(shearBaseX, y, 0);
        _dir.set(len, 0, 0);
        shearArrows[i].setVector(_orig, _dir);
        posAttr.setXYZ(i, shearBaseX + len, y, 0);
      }
      posAttr.needsUpdate = true;

      // Capillarity tubes (Jurin's Law)
      const diamScale = THREE.MathUtils.mapLinear(state.tubeDiameterMm, 1, 12, 0.52, 1.65);
      waterBeaker.capTube.scale.set(diamScale, 1, diamScale);
      mercuryBeaker.capTube.scale.set(diamScale, 1, diamScale);

      const bathY = 1.04;
      const targetWaterRise = THREE.MathUtils.clamp(calc.waterRiseMm * 0.055, 0.12, 1.95);
      const targetMercDep = THREE.MathUtils.clamp(calc.mercuryDepMm * 0.06, -0.58, -0.08);
      curWaterRise = THREE.MathUtils.damp(curWaterRise, targetWaterRise, 6, dt);
      curMercDep = THREE.MathUtils.damp(curMercDep, targetMercDep, 6, dt);

      const waterTopY = bathY + curWaterRise;
      waterBeaker.tubeCol.scale.set(diamScale, Math.max(0.15, waterTopY - 0.25), diamScale);
      waterBeaker.meniscus.position.y = waterTopY - 0.04;
      waterBeaker.meniscus.scale.set(diamScale, 1, diamScale);

      const mercTopY = bathY + curMercDep;
      mercuryBeaker.tubeCol.scale.set(diamScale, Math.max(0.1, mercTopY - 0.25), diamScale);
      mercuryBeaker.meniscus.position.y = mercTopY - 0.01;
      mercuryBeaker.meniscus.scale.set(diamScale, 1, diamScale);

      // Dynamic labels
      labels[2].subtext = `+${calc.waterRiseMm.toFixed(1)} mm`;
      labels[3].subtext = `${calc.mercuryDepMm.toFixed(1)} mm`;
      labels[0].subtext = `v_t = ${calc.visualVt.toFixed(2)} m/s`;

      // Compressibility Piston Rig
      pressureGauge.setValue(state.pistonPressureMPa);

      // Liquid compresses subtly (exaggerated slightly so students see ΔV)
      const liqHeight = 2.05 * (1 - Math.min(0.09, calc.liquidVolStrain * 14));
      liquidRig.fluidMesh.scale.y = liqHeight;
      liquidRig.pistonGroup.position.y = 0.42 + liqHeight;

      const arrowLen = 0.28 + (state.pistonPressureMPa / 25) * 0.65;
      _orig.set(0, 0.42 + liqHeight + 1.65 + arrowLen, 0);
      _dir.set(0, -arrowLen, 0);
      liquidRig.forceArrow.setVector(_orig, _dir);

      // Gas compresses significantly
      const targetGasHeight = Math.max(0.45, 2.05 * calc.gasCompressionRatio);
      curGasHeight = THREE.MathUtils.damp(curGasHeight, targetGasHeight, 6, dt);
      gasRig.fluidMesh.scale.y = curGasHeight;
      gasRig.pistonGroup.position.y = 0.42 + curGasHeight;
      _orig.set(0, 0.42 + curGasHeight + 1.65 + arrowLen, 0);
      gasRig.forceArrow.setVector(_orig, _dir);

      // Animate trapped gas molecules inside compressed height
      const mPos = molGeo.attributes.position as THREE.BufferAttribute;
      const maxY = 0.42 + curGasHeight - 0.06;
      const speedMult = (state.playing ? 1 : 0) * (1 + state.pistonPressureMPa * 0.06);
      for (let i = 0; i < molCount; i++) {
        let px = mPos.getX(i) + molVel[i].x * dt * speedMult;
        let py = mPos.getY(i) + molVel[i].y * dt * speedMult;
        let pz = mPos.getZ(i) + molVel[i].z * dt * speedMult;

        if (py > maxY) {
          py = maxY;
          molVel[i].y = -Math.abs(molVel[i].y);
        } else if (py < 0.48) {
          py = 0.48;
          molVel[i].y = Math.abs(molVel[i].y);
        }
        const rad = Math.hypot(px, pz);
        if (rad > 0.39) {
          const s = 0.39 / rad;
          px *= s;
          pz *= s;
          molVel[i].x = -molVel[i].x;
          molVel[i].z = -molVel[i].z;
        }
        mPos.setXYZ(i, px, py, pz);
      }
      mPos.needsUpdate = true;

      // Update top label positions above piston rods
      labels[4].position.set(2.94, 0.42 + liqHeight + 2.35, 0);
      labels[4].subtext = `ΔV/V = −${calc.liquidVolStrainPct.toFixed(2)}%`;
      labels[5].position.set(4.46, 0.42 + curGasHeight + 2.35, 0);
      labels[5].subtext = `V/V₀ = ${Math.round((curGasHeight / 2.05) * 100)}%`;
    },
    dispose() {
      viscGlassFullGeo.dispose();
      viscGlassCutGeo.dispose();
      disposeGroupTree(group, mats);
    },
  };
}
