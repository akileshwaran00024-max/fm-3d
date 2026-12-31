import * as THREE from 'three';
import { computeBuoyancyStability, type LabState } from '../physics';
import {
  createDashedLine,
  createLabBench,
  createVectorArrow,
  disposeGroupTree,
  type SharedMaterials,
} from '../materials';
import type { LabelAnchor, LabModuleInstance } from '../types';

export function createBuoyancyStabilityModule(mats: SharedMaterials): LabModuleInstance {
  const group = new THREE.Group();
  const bench = createLabBench(10.8, 5.4, mats);
  group.add(bench);

  // ---------------------------------------------------------------------------
  // Transparent Wave Tank (base, corner posts, glass walls, ocean water)
  // ---------------------------------------------------------------------------
  const tankW = 8.4;
  const tankH = 3.2;
  const tankD = 4.2;
  const waterLevelY = 2.05;

  const tankFrame = new THREE.Mesh(
    new THREE.BoxGeometry(tankW + 0.2, 0.18, tankD + 0.2),
    mats.darkSteel,
  );
  tankFrame.position.y = 0.09;
  tankFrame.receiveShadow = true;
  group.add(tankFrame);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, tankH, 0.14),
        mats.brushedAluminum,
      );
      post.position.set(sx * (tankW / 2), 0.18 + tankH / 2, sz * (tankD / 2));
      group.add(post);
    }
  }

  // Water body inside tank
  const waterBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    metalness: 0.06,
    roughness: 0.16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const waterBody = new THREE.Mesh(
    new THREE.BoxGeometry(tankW - 0.12, waterLevelY - 0.18, tankD - 0.12),
    waterBodyMat,
  );
  waterBody.position.y = 0.18 + (waterLevelY - 0.18) / 2;
  waterBody.renderOrder = 1;
  group.add(waterBody);

  // Animated top wave surface
  const waveGeo = new THREE.PlaneGeometry(tankW - 0.12, tankD - 0.12, 32, 16);
  waveGeo.rotateX(-Math.PI / 2);
  const waveMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    metalness: 0.14,
    roughness: 0.08,
    transparent: true,
    opacity: 0.56,
    clearcoat: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waveSurface = new THREE.Mesh(waveGeo, waveMat);
  waveSurface.position.y = waterLevelY;
  waveSurface.renderOrder = 2;
  group.add(waveSurface);

  // Outer transparent tank glass walls
  const tankGlass = new THREE.Mesh(
    new THREE.BoxGeometry(tankW, tankH, tankD),
    mats.glass,
  );
  tankGlass.position.y = 0.18 + tankH / 2;
  tankGlass.renderOrder = 5;
  group.add(tankGlass);

  // ---------------------------------------------------------------------------
  // Floating Ship / Pontoon Hull (pivots cleanly at waterline center)
  // Cross-section viewed straight from front (+Z) so heel angle θ is unmistakable
  // ---------------------------------------------------------------------------
  const hullPivot = new THREE.Group();
  hullPivot.position.set(0, waterLevelY, 0);
  group.add(hullPivot);

  // Keel sits at y = -draftM (-1.05) below waterline in hull-local space
  const beam = 3.2; // width along X
  const hullLen = 2.6; // visible extruded depth along Z
  const draft = 1.05;
  const freeboard = 0.72;

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-beam / 2 + 0.28, -draft);
  hullShape.lineTo(beam / 2 - 0.28, -draft);
  hullShape.quadraticCurveTo(beam / 2, -draft, beam / 2 + 0.08, -draft + 0.45);
  hullShape.lineTo(beam / 2 + 0.18, freeboard);
  hullShape.lineTo(-beam / 2 - 0.18, freeboard);
  hullShape.lineTo(-beam / 2 - 0.08, -draft + 0.45);
  hullShape.quadraticCurveTo(-beam / 2, -draft, -beam / 2 + 0.28, -draft);

  // Outer hull extrusion (cutaway shell opens front face so internal G/B/M glow clearly)
  const hullOuterGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: hullLen,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hullOuterGeo.translate(0, 0, -hullLen / 2);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.65,
    roughness: 0.42,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const hullSolidMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.36,
  });
  const hullMesh = new THREE.Mesh(hullOuterGeo, hullMat);
  hullMesh.castShadow = true;
  hullMesh.renderOrder = 3;
  hullPivot.add(hullMesh);

  // Red antifouling lower keel stripe
  const keelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(beam - 0.25, 0.22, hullLen + 0.12),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.18 }),
  );
  keelPlate.position.set(0, -draft + 0.06, 0);
  hullPivot.add(keelPlate);

  // Top weather deck plate + coaming trim
  const deckPlate = new THREE.Mesh(
    new THREE.BoxGeometry(beam + 0.44, 0.14, hullLen + 0.16),
    mats.darkSteel,
  );
  deckPlate.position.set(0, freeboard + 0.04, 0);
  deckPlate.castShadow = true;
  hullPivot.add(deckPlate);

  // Deck mast / centerline reference pole
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 2.35, 14),
    mats.brushedAluminum,
  );
  mast.position.set(0, freeboard + 1.25, -0.45);
  hullPivot.add(mast);

  // Transverse inclining rail on deck
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(beam + 0.2, 0.06, 0.22),
    mats.brushedAluminum,
  );
  rail.position.set(0, freeboard + 0.15, 0.55);
  hullPivot.add(rail);

  // Sliding brass Movable Weight (w = 16 kN)
  const weightGroup = new THREE.Group();
  const weightBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.34, 0.46),
    mats.brass,
  );
  weightBlock.position.y = 0.2;
  weightBlock.castShadow = true;
  const weightHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.025, 8, 16, Math.PI),
    mats.darkSteel,
  );
  weightHandle.position.y = 0.38;
  weightGroup.add(weightBlock, weightHandle);
  weightGroup.position.set(0, freeboard + 0.14, 0.55);
  hullPivot.add(weightGroup);

  // Ship centerline dashed axis (extends well above deck to show M)
  const centerline = createDashedLine(0x94a3b8, 0.14, 0.1);
  centerline.setEndpoints(
    new THREE.Vector3(0, -draft, 0.72),
    new THREE.Vector3(0, freeboard + 2.35, 0.72),
  );
  hullPivot.add(centerline.line);

  // Internal glowing markers inside hullPivot
  const markerZ = hullLen / 2 + 0.14;
  const gMarker = new THREE.Mesh(new THREE.SphereGeometry(0.135, 22, 22), mats.glowAmber);
  const bOrigMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.55 }),
  );
  const bPrimeMarker = new THREE.Mesh(new THREE.SphereGeometry(0.135, 22, 22), mats.glowCyan);
  const mMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const mMarker = new THREE.Mesh(new THREE.SphereGeometry(0.15, 22, 22), mMat);

  hullPivot.add(gMarker, bOrigMarker, bPrimeMarker, mMarker);

  // World-space vertical Buoyancy plumb line passing from B' straight up to M
  const buoyLine = createDashedLine(0x22d3ee, 0.12, 0.08);
  group.add(buoyLine.line);

  // World-space force vectors: W (amber downward from G) & F_B (cyan upward from B')
  const wArrow = createVectorArrow(0xf59e0b, 0.042, 0.115, 0.28);
  const fbArrow = createVectorArrow(0x22d3ee, 0.042, 0.115, 0.28);
  group.add(wArrow.group, fbArrow.group);

  // Restoring / Overturning curved moment torque arrows (left & right of hull)
  const buildCurvedMomentArrow = (color: number) => {
    const g = new THREE.Group();
    const arcGeo = new THREE.TorusGeometry(0.62, 0.042, 10, 28, Math.PI * 0.72);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const arc = new THREE.Mesh(arcGeo, mat);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 14), mat);
    head.position.set(Math.cos(Math.PI * 0.72) * 0.62, Math.sin(Math.PI * 0.72) * 0.62, 0);
    head.rotation.z = Math.PI * 0.72;
    g.add(arc, head);
    return { g, mat };
  };
  const momentArc = buildCurvedMomentArrow(0x34d399);
  momentArc.g.position.set(0, waterLevelY + 1.15, hullLen / 2 + 0.38);
  group.add(momentArc.g);

  const labels: LabelAnchor[] = [
    {
      id: 'lbl-m',
      text: 'M (Metacenter)',
      subtext: '',
      position: new THREE.Vector3(),
      accent: 'emerald',
    },
    {
      id: 'lbl-g',
      text: 'G (Gravity)',
      subtext: '',
      position: new THREE.Vector3(),
      accent: 'amber',
    },
    {
      id: 'lbl-b',
      text: 'B',
      subtext: 'Initial',
      position: new THREE.Vector3(),
      accent: 'slate',
    },
    {
      id: 'lbl-bp',
      text: "B' (Buoyancy)",
      subtext: 'Shifted',
      position: new THREE.Vector3(),
      accent: 'cyan',
    },
    {
      id: 'lbl-w',
      text: 'w',
      subtext: '16 kN',
      position: new THREE.Vector3(),
      accent: 'amber',
    },
  ];

  let curHeelRad = 0;
  let curWeightX = 0;
  const _wWorldG = new THREE.Vector3();
  const _wWorldBP = new THREE.Vector3();
  const _wWorldM = new THREE.Vector3();
  const _wWorldB = new THREE.Vector3();
  const _wWorldWeight = new THREE.Vector3();
  const _dir = new THREE.Vector3();

  return {
    group,
    labels,
    defaultCamera: {
      position: [0.35, 3.65, 9.6],
      target: [0, 1.95, 0],
    },
    update(state: LabState, dt: number, elapsed: number) {
      const calc = computeBuoyancyStability(state.weightOffsetM, state.cogHeightM);

      hullMesh.material = state.cutaway ? hullMat : hullSolidMat;
      hullMat.wireframe = state.wireframe;
      hullSolidMat.wireframe = state.wireframe;
      waveMat.wireframe = state.wireframe;
      tankGlass.visible = !state.wireframe;

      // Animate ocean waves smoothly
      const t = state.playing ? elapsed : 0;
      const wPos = waveGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wPos.count; i++) {
        const vx = wPos.getX(i);
        const vz = wPos.getZ(i);
        wPos.setY(
          i,
          Math.sin(vx * 1.15 + t * 1.9) * 0.045 +
            Math.cos(vz * 1.5 + t * 1.4) * 0.025,
        );
      }
      wPos.needsUpdate = true;

      // Gentle sea swell layered onto physical heel angle θ
      const swell = state.playing
        ? Math.sin(elapsed * 1.6) * (calc.stability === 'Unstable' ? 0.032 : 0.014)
        : 0;

      // Moving deck weight x shifts starboard (+X) -> negative Z rotation (right side tilts DOWN)
      curWeightX = THREE.MathUtils.damp(curWeightX, state.weightOffsetM * 0.85, 7, dt);
      weightGroup.position.x = THREE.MathUtils.clamp(curWeightX, -1.45, 1.45);

      const targetHeel = -calc.heelAngleRad + swell;
      curHeelRad = THREE.MathUtils.damp(curHeelRad, targetHeel, 5, dt);
      hullPivot.rotation.z = curHeelRad;
      hullPivot.position.y = waterLevelY + Math.sin(t * 1.7) * 0.03;

      // Compute exact local Y coordinates relative to keel (y = -draft)
      const gLocalY = -draft + state.cogHeightM;
      const bLocalY = -draft + calc.KB;
      const mLocalY = -draft + calc.KM;

      // Lateral shift of B' proportional to heel angle (BM * sin(θ))
      const sinTilt = Math.sin(calc.heelAngleRad);
      const bPrimeLocalX = Math.sign(-curHeelRad || 1) * Math.abs(calc.BM * Math.sin(curHeelRad)) * 1.15;

      gMarker.position.set(0, gLocalY, markerZ);
      bOrigMarker.position.set(0, bLocalY, markerZ);
      bPrimeMarker.position.set(bPrimeLocalX, bLocalY, markerZ);
      mMarker.position.set(0, mLocalY, markerZ);

      // Update stability colors
      const stColor =
        calc.stability === 'Stable'
          ? 0x34d399
          : calc.stability === 'Neutral'
            ? 0xfbbf24
            : 0xf43f5e;
      mMat.color.setHex(stColor);
      momentArc.mat.color.setHex(stColor);
      momentArc.mat.emissive.setHex(stColor);

      // Show moment couple arrows whenever ship is tilted
      const tilted = Math.abs(curHeelRad) > 0.03;
      momentArc.g.visible = tilted;
      if (tilted) {
        // Stable restores back upright; unstable overturns further in direction of heel
        const isRestoring = calc.stability === 'Stable';
        const flip = (curHeelRad < 0 ? 1 : -1) * (isRestoring ? 1 : -1);
        momentArc.g.scale.x = flip;
        momentArc.g.position.y = waterLevelY + 1.55;
      }

      // Compute world positions for vertical plumb line, arrows, and labels
      hullPivot.updateMatrixWorld(true);
      _wWorldG.copy(gMarker.position).applyMatrix4(hullPivot.matrixWorld);
      _wWorldB.copy(bOrigMarker.position).applyMatrix4(hullPivot.matrixWorld);
      _wWorldBP.copy(bPrimeMarker.position).applyMatrix4(hullPivot.matrixWorld);
      _wWorldM.copy(mMarker.position).applyMatrix4(hullPivot.matrixWorld);
      _wWorldWeight.copy(weightGroup.position).applyMatrix4(hullPivot.matrixWorld);

      // Vertical buoyancy line straight up from B' through M
      buoyLine.setEndpoints(
        _wWorldBP,
        new THREE.Vector3(_wWorldBP.x, Math.max(_wWorldM.y + 0.55, _wWorldBP.y + 2.2), _wWorldBP.z),
      );

      // Force vectors W (down) and F_B (up)
      _dir.set(0, -1.25, 0);
      wArrow.setVector(_wWorldG, _dir);
      _dir.set(0, 1.25, 0);
      fbArrow.setVector(_wWorldBP, _dir);

      // Sync labels
      labels[0].position.copy(_wWorldM).add(new THREE.Vector3(0.42, 0.14, 0.15));
      labels[0].accent =
        calc.stability === 'Stable'
          ? 'emerald'
          : calc.stability === 'Neutral'
            ? 'amber'
            : 'rose';
      labels[0].subtext = `GM = ${calc.GM >= 0 ? '+' : ''}${calc.GM.toFixed(2)} m`;

      labels[1].position.copy(_wWorldG).add(new THREE.Vector3(-0.62, 0.05, 0.15));
      labels[1].subtext = `KG = ${state.cogHeightM.toFixed(2)} m`;

      labels[2].position.copy(_wWorldB).add(new THREE.Vector3(-0.35, -0.22, 0.15));
      labels[3].position.copy(_wWorldBP).add(new THREE.Vector3(0.55, -0.18, 0.15));
      labels[4].position.copy(_wWorldWeight).add(new THREE.Vector3(0, 0.62, 0));
      labels[4].subtext = `x = ${state.weightOffsetM >= 0 ? '+' : ''}${state.weightOffsetM.toFixed(2)} m · θ = ${(sinTilt === 0 ? 0 : calc.heelAngleDeg).toFixed(1)}°`;
    },
    dispose() {
      hullOuterGeo.dispose();
      waveGeo.dispose();
      disposeGroupTree(group, mats);
    },
  };
}
