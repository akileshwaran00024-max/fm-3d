import * as THREE from 'three';
import { computeManometerState, type LabState } from '../physics';
import {
  createAnalogGauge,
  createLabBench,
  createRulerTexture,
  createVectorArrow,
  disposeGroupTree,
  type SharedMaterials,
} from '../materials';
import type { LabelAnchor, LabModuleInstance } from '../types';

export function createManometersModule(
  mats: SharedMaterials,
  maxAnisotropy: number,
): LabModuleInstance {
  const group = new THREE.Group();
  const bench = createLabBench(11.0, 4.8, mats);
  group.add(bench);

  // ---------------------------------------------------------------------------
  // Pressurized Glass Fluid Tank (x = -2.4)
  // ---------------------------------------------------------------------------
  const tankGroup = new THREE.Group();
  tankGroup.position.set(-2.4, 0, 0);
  group.add(tankGroup);

  const tankW = 2.6;
  const tankH = 3.1;
  const tankD = 2.0;

  const tankBase = new THREE.Mesh(
    new THREE.BoxGeometry(tankW + 0.24, 0.22, tankD + 0.24),
    mats.darkSteel,
  );
  tankBase.position.y = 0.11;
  tankBase.castShadow = true;
  tankBase.receiveShadow = true;
  tankGroup.add(tankBase);

  const tankTop = new THREE.Mesh(
    new THREE.BoxGeometry(tankW + 0.24, 0.2, tankD + 0.24),
    mats.darkSteel,
  );
  tankTop.position.y = 0.22 + tankH + 0.1;
  tankTop.castShadow = true;
  tankGroup.add(tankTop);

  // 4 Structural corner posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, tankH, 0.11),
        mats.brushedAluminum,
      );
      post.position.set(sx * (tankW / 2), 0.22 + tankH / 2, sz * (tankD / 2));
      post.castShadow = true;
      tankGroup.add(post);
    }
  }

  // Fluid inside tank (y from 0.22 to 2.62 -> height 2.4 m)
  const tankFluidMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    metalness: 0.05,
    roughness: 0.14,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    clearcoat: 0.7,
  });
  const tankFluid = new THREE.Mesh(
    new THREE.BoxGeometry(tankW - 0.08, 2.4, tankD - 0.08),
    tankFluidMat,
  );
  tankFluid.position.y = 0.22 + 1.2;
  tankFluid.renderOrder = 1;
  tankGroup.add(tankFluid);

  // Translucent glass enclosure walls
  const tankGlass = new THREE.Mesh(
    new THREE.BoxGeometry(tankW, tankH, tankD),
    mats.glass,
  );
  tankGlass.position.y = 0.22 + tankH / 2;
  tankGlass.renderOrder = 3;
  tankGroup.add(tankGlass);

  // Tank A analog gauge on top
  const tankGauge = createAnalogGauge(mats, 'kPa', 120, maxAnisotropy, 0.34);
  tankGauge.group.position.set(0, 0.22 + tankH + 0.72, 0.35);
  tankGroup.add(tankGauge.group);

  // Translucent 3D Hydrostatic Pressure Prism inside tank (P = ρ g h)
  const prismShape = new THREE.Shape();
  prismShape.moveTo(0, 0);
  prismShape.lineTo(1, 0);
  prismShape.lineTo(0.25, 2.4);
  prismShape.lineTo(0, 2.4);
  prismShape.closePath();

  const prismGeo = new THREE.ExtrudeGeometry(prismShape, {
    depth: 0.85,
    bevelEnabled: false,
  });
  prismGeo.translate(0, 0, -0.425);
  const prismMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pressurePrism = new THREE.Mesh(prismGeo, prismMat);
  pressurePrism.position.set(-tankW / 2 + 0.08, 0.22, 0);
  pressurePrism.renderOrder = 2;
  tankGroup.add(pressurePrism);

  // 5 horizontal arrows inside tank showing linear pressure increase with depth
  const depthArrows: ReturnType<typeof createVectorArrow>[] = [];
  for (let i = 0; i < 5; i++) {
    const arr = createVectorArrow(0xfbbf24, 0.022, 0.055, 0.14);
    depthArrows.push(arr);
    tankGroup.add(arr.group);
  }

  // Connecting brass tap flange exiting right wall of Tank A
  const tapPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 1.35, 20).rotateZ(Math.PI / 2),
    mats.brass,
  );
  tapPipe.position.set(-0.55, 1.4, 0);
  group.add(tapPipe);

  const tapValve = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.032, 10, 20).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.38, metalness: 0.4 }),
  );
  tapValve.position.set(-0.82, 1.68, 0);
  group.add(tapValve);
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 12), mats.brass);
  valveStem.position.set(-0.82, 1.54, 0);
  group.add(valveStem);

  // ---------------------------------------------------------------------------
  // Manometer Mounting Backboard & Measurement Ruler
  // ---------------------------------------------------------------------------
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.4, 0.16), mats.darkSteel);
  board.position.set(1.65, 2.2, -0.45);
  board.receiveShadow = true;
  group.add(board);

  const rulerTex = createRulerTexture(2.0, 'm', maxAnisotropy);
  mats.textures.push(rulerTex);
  const rulerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 3.6, 0.04),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.45, metalness: 0.1 }),
  );
  rulerMesh.position.set(2.95, 2.1, -0.34);
  group.add(rulerMesh);

  // Live Δh bracket bars & indicator line
  const bracketTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.045, 0.06), mats.glowCyan);
  const bracketBot = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.045, 0.06), mats.glowAmber);
  const deltaBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 10), mats.glowCyan);
  group.add(bracketTop, bracketBot, deltaBar);

  // Shared manometer fluid material
  const manoFluidMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.12,
    transparent: false,
    opacity: 1,
  });

  // ---------------------------------------------------------------------------
  // Assembly A: Piezometer Column
  // ---------------------------------------------------------------------------
  const piezoGroup = new THREE.Group();
  group.add(piezoGroup);

  const piezoGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 3.4, 24, 1, true),
    mats.glass,
  );
  piezoGlass.position.set(1.15, 2.75, 0);
  piezoGlass.renderOrder = 3;
  const piezoElbow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 1.05, 18).rotateZ(Math.PI / 2),
    mats.brass,
  );
  piezoElbow.position.set(0.62, 1.4, 0);
  const piezoColGeo = new THREE.CylinderGeometry(0.115, 0.115, 1, 20);
  piezoColGeo.translate(0, 0.5, 0);
  const piezoFluid = new THREE.Mesh(piezoColGeo, tankFluidMat);
  piezoFluid.position.set(1.15, 1.12, 0);
  piezoFluid.renderOrder = 2;
  piezoGroup.add(piezoGlass, piezoElbow, piezoFluid);

  // ---------------------------------------------------------------------------
  // Assembly B & C: U-Tube & Differential U-Tube
  // ---------------------------------------------------------------------------
  const uTubeGroup = new THREE.Group();
  group.add(uTubeGroup);

  const uCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 1.4, 0),
    new THREE.Vector3(0.65, 1.4, 0),
    new THREE.Vector3(0.75, 0.72, 0),
    new THREE.Vector3(1.15, 0.42, 0),
    new THREE.Vector3(1.55, 0.42, 0),
    new THREE.Vector3(1.95, 0.72, 0),
    new THREE.Vector3(2.05, 1.6, 0),
    new THREE.Vector3(2.05, 3.65, 0),
  ]);
  const uGlass = new THREE.Mesh(
    new THREE.TubeGeometry(uCurve, 64, 0.15, 20, false),
    mats.glass,
  );
  uGlass.renderOrder = 3;
  uTubeGroup.add(uGlass);

  // Left arm vertical fluid + right arm vertical fluid + bottom curved bridge
  const bottomBendCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.72, 1.05, 0),
    new THREE.Vector3(0.78, 0.65, 0),
    new THREE.Vector3(1.15, 0.42, 0),
    new THREE.Vector3(1.55, 0.42, 0),
    new THREE.Vector3(1.92, 0.65, 0),
    new THREE.Vector3(2.02, 1.05, 0),
  ]);
  const bottomBend = new THREE.Mesh(
    new THREE.TubeGeometry(bottomBendCurve, 32, 0.125, 16, false),
    manoFluidMat,
  );
  bottomBend.renderOrder = 2;

  const armColGeo = new THREE.CylinderGeometry(0.125, 0.125, 1, 20);
  armColGeo.translate(0, 0.5, 0);
  const leftManoCol = new THREE.Mesh(armColGeo, manoFluidMat);
  leftManoCol.position.set(0.72, 0.95, 0);
  leftManoCol.renderOrder = 2;

  const rightManoCol = new THREE.Mesh(armColGeo, manoFluidMat);
  rightManoCol.position.set(2.05, 0.95, 0);
  rightManoCol.renderOrder = 2;

  // Tank fluid filling the left vertical segment above the manometric meniscus
  const leftTankFill = new THREE.Mesh(armColGeo, tankFluidMat);
  leftTankFill.position.set(0.72, 1.2, 0);
  leftTankFill.renderOrder = 1;

  uTubeGroup.add(bottomBend, leftManoCol, rightManoCol, leftTankFill);

  // Differential Reference Tank B (visible only in differential mode)
  const tankBGroup = new THREE.Group();
  tankBGroup.position.set(3.95, 0, 0);
  group.add(tankBGroup);

  const tankBBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.4), mats.darkSteel);
  tankBBase.position.y = 0.11;
  const tankBGlass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 1.2), mats.glass);
  tankBGlass.position.y = 1.32;
  tankBGlass.renderOrder = 3;
  const tankBTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.4), mats.darkSteel);
  tankBTop.position.y = 2.5;
  const tankBFluid = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 1.45, 1.12),
    tankFluidMat,
  );
  tankBFluid.position.y = 0.94;
  tankBFluid.renderOrder = 1;
  const tankBBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 1.35, 16).rotateZ(Math.PI / 2),
    mats.brass,
  );
  tankBBridge.position.set(-1.25, 1.9, 0);
  const tankBGauge = createAnalogGauge(mats, 'kPa', 60, maxAnisotropy, 0.26);
  tankBGauge.group.position.set(0, 3.05, 0.2);
  tankBGauge.setValue(15);
  tankBGroup.add(tankBBase, tankBGlass, tankBTop, tankBFluid, tankBBridge, tankBGauge.group);

  const labels: LabelAnchor[] = [
    {
      id: 'tank-a',
      text: 'Tank A (P_gauge)',
      subtext: '45 kPa',
      position: new THREE.Vector3(-2.4, 4.45, 0),
      accent: 'cyan',
    },
    {
      id: 'prism-lbl',
      text: 'Hydrostatic Prism',
      subtext: 'P = ρgh',
      position: new THREE.Vector3(-2.95, 1.35, 0.95),
      accent: 'amber',
    },
    {
      id: 'mano-dh',
      text: 'Δh',
      subtext: '0.34 m',
      position: new THREE.Vector3(2.95, 2.2, 0.2),
      accent: 'cyan',
    },
    {
      id: 'tank-b',
      text: 'Tank B (Ref)',
      subtext: '15 kPa',
      position: new THREE.Vector3(3.95, 3.65, 0),
      accent: 'emerald',
      visible: false,
    },
  ];

  const _orig = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  let curLeftH = 1.1;
  let curRightH = 1.6;
  let curPiezoH = 1.8;

  return {
    group,
    labels,
    defaultCamera: {
      position: [0.4, 3.6, 10.6],
      target: [0.2, 1.95, 0],
    },
    update(state: LabState, dt: number) {
      const calc = computeManometerState(
        state.manometerType,
        state.tankPressureKPa,
        state.tankFluid,
        state.manometerFluid,
      );

      // Update tank & manometer fluid PBR appearance
      tankFluidMat.color.setHex(calc.tankFluid.colorHex);
      tankFluidMat.opacity = calc.tankFluid.opacity;
      tankFluidMat.wireframe = state.wireframe;

      manoFluidMat.color.setHex(calc.manoFluid.colorHex);
      manoFluidMat.metalness = calc.manoFluid.metalness;
      manoFluidMat.roughness = calc.manoFluid.roughness;
      manoFluidMat.opacity = calc.manoFluid.opacity;
      manoFluidMat.transparent = calc.manoFluid.opacity < 0.99;
      manoFluidMat.wireframe = state.wireframe;

      tankGauge.setValue(Math.max(0, state.tankPressureKPa));

      // Update Hydrostatic Pressure Prism width proportional to pressure + depth
      const topRatio = THREE.MathUtils.clamp(0.18 + (state.tankPressureKPa + 20) / 140 * 0.65, 0.12, 0.9);
      const botRatio = THREE.MathUtils.clamp(topRatio + 0.62, 0.55, 1.75);
      pressurePrism.scale.set(botRatio * 0.62, 1, 1);
      for (let i = 0; i < depthArrows.length; i++) {
        const frac = i / (depthArrows.length - 1);
        const y = 0.42 + frac * 1.95;
        const len = THREE.MathUtils.lerp(botRatio, topRatio, frac) * 0.72;
        _orig.set(-tankW / 2 + 0.12, y, 0.55);
        _dir.set(len, 0, 0);
        depthArrows[i].setVector(_orig, _dir);
      }

      // Toggle manometer configuration
      const isPiezo = state.manometerType === 'piezometer';
      const isDiff = state.manometerType === 'differential';
      piezoGroup.visible = isPiezo;
      uTubeGroup.visible = !isPiezo;
      tankBGroup.visible = isDiff;
      labels[3].visible = isDiff;

      // Animate fluid columns smoothly
      let topY = 2.0;
      let botY = 1.4;

      if (isPiezo) {
        const normH = THREE.MathUtils.clamp(0.55 + calc.piezoHeightM * 0.24, 0.25, 3.15);
        curPiezoH = THREE.MathUtils.damp(curPiezoH, normH, 7, dt);
        piezoFluid.scale.y = curPiezoH;
        botY = 1.4;
        topY = 1.12 + curPiezoH;
      } else {
        // Balance around datum y = 1.85 m
        const visualDelta = THREE.MathUtils.clamp(
          (calc.effectiveDeltaH / (calc.manoFluid.id === 'mercury' ? 1.1 : 8.0)) * 1.85,
          -1.25,
          1.45,
        );
        const targetLeft = THREE.MathUtils.clamp(0.9 - visualDelta * 0.5, 0.18, 2.2);
        const targetRight = THREE.MathUtils.clamp(0.9 + visualDelta * 0.5, 0.18, 2.55);

        curLeftH = THREE.MathUtils.damp(curLeftH, targetLeft, 7, dt);
        curRightH = THREE.MathUtils.damp(curRightH, targetRight, 7, dt);

        leftManoCol.scale.y = curLeftH;
        rightManoCol.scale.y = curRightH;

        const leftTop = 0.95 + curLeftH;
        const rightTop = 0.95 + curRightH;
        leftTankFill.position.y = leftTop;
        leftTankFill.scale.y = Math.max(0.05, 1.45 - leftTop + 0.15);
        leftTankFill.visible = leftTop < 1.45;

        topY = Math.max(leftTop, rightTop);
        botY = Math.min(leftTop, rightTop);
      }

      // Position Δh measurement bracket markers cleanly
      bracketTop.position.set(2.38, topY, 0.08);
      bracketBot.position.set(2.38, botY, 0.08);
      const span = Math.max(0.04, topY - botY);
      deltaBar.position.set(2.68, (topY + botY) / 2, 0.08);
      deltaBar.scale.set(1, span, 1);

      labels[0].subtext = `${state.tankPressureKPa.toFixed(0)} kPa gauge`;
      labels[1].subtext = `P_bot = ${calc.bottomHydrostaticKPa.toFixed(1)} kPa`;
      labels[2].position.set(3.25, (topY + botY) / 2, 0.18);
      labels[2].text = `Δh = ${calc.effectiveDeltaH.toFixed(2)} m`;
      labels[2].subtext = `ΔP = ${calc.effectivePressureKPa.toFixed(1)} kPa`;
    },
    dispose() {
      prismGeo.dispose();
      disposeGroupTree(group, mats);
    },
  };
}
