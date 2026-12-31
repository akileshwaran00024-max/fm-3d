import * as THREE from 'three';
import { computeCompressibleFlow, type LabState } from '../physics';
import { createLabBench, disposeGroupTree, type SharedMaterials } from '../materials';
import type { LabelAnchor, LabModuleInstance } from '../types';

/** Exact De Laval nozzle inner radius profile r(x) for x ∈ [-3.0, +3.0] */
function nozzleInnerRadius(x: number): number {
  if (x < 0) {
    // Converging inlet section
    const t = Math.abs(x) / 3.0; // 0 at throat, 1 at inlet
    return 0.48 + 0.88 * Math.pow(t, 1.65);
  }
  // Diverging supersonic diffuser
  const t = x / 3.0;
  return 0.48 + 0.72 * Math.pow(t, 1.32);
}

export function createCompressibleFlowModule(mats: SharedMaterials): LabModuleInstance {
  const group = new THREE.Group();
  const bench = createLabBench(10.2, 4.4, mats);
  group.add(bench);

  const nozzleGroup = new THREE.Group();
  nozzleGroup.position.set(0, 2.05, 0);
  group.add(nozzleGroup);

  // Structural pedestal cradles supporting the nozzle on the bench
  for (const sx of [-2.45, 2.45]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.32, 1.4), mats.darkSteel);
    leg.position.set(sx, 0.66, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);

    const cradlePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.14, 1.7),
      mats.brushedAluminum,
    );
    cradlePlate.position.set(sx, 1.32, 0);
    group.add(cradlePlate);
  }

  // Build LatheGeometry shell (cutaway = upper/back 200° arc facing camera cleanly)
  const buildNozzleGeo = (offsetR: number, phiStart: number, phiLength: number) => {
    const pts: THREE.Vector2[] = [];
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const x = -3.0 + (i / steps) * 6.0;
      pts.push(new THREE.Vector2(nozzleInnerRadius(x) + offsetR, x));
    }
    const geo = new THREE.LatheGeometry(pts, 44, phiStart, phiLength);
    // Align nozzle axis along X (default lathe axis is Y)
    geo.rotateZ(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  };

  const innerCutGeo = buildNozzleGeo(0, Math.PI * 0.5, Math.PI);
  const innerFullGeo = buildNozzleGeo(0, 0, Math.PI * 2);
  const outerCutGeo = buildNozzleGeo(0.22, Math.PI * 0.5, Math.PI);
  const outerFullGeo = buildNozzleGeo(0.22, 0, Math.PI * 2);

  // Outer machined steel shell
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  const outerShell = new THREE.Mesh(outerCutGeo, outerMat);
  outerShell.castShadow = true;
  outerShell.receiveShadow = true;
  nozzleGroup.add(outerShell);

  // Inner copper/bronze machined liner
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xb86b35,
    metalness: 0.72,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const innerShell = new THREE.Mesh(innerCutGeo, innerMat);
  nozzleGroup.add(innerShell);

  // Thick cutaway wall thickness rim caps (along horizontal cut edges z = ±r)
  const buildCutWallEdges = () => {
    const edgeGroup = new THREE.Group();
    const shapeTop = new THREE.Shape();
    const shapeBot = new THREE.Shape();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const x = -3.0 + (i / steps) * 6.0;
      const r = nozzleInnerRadius(x);
      if (i === 0) shapeTop.moveTo(x, r);
      else shapeTop.lineTo(x, r);
    }
    for (let i = steps; i >= 0; i--) {
      const x = -3.0 + (i / steps) * 6.0;
      const r = nozzleInnerRadius(x) + 0.22;
      shapeTop.lineTo(x, r);
    }
    shapeTop.closePath();

    for (let i = 0; i <= steps; i++) {
      const x = -3.0 + (i / steps) * 6.0;
      const r = -nozzleInnerRadius(x);
      if (i === 0) shapeBot.moveTo(x, r);
      else shapeBot.lineTo(x, r);
    }
    for (let i = steps; i >= 0; i--) {
      const x = -3.0 + (i / steps) * 6.0;
      const r = -(nozzleInnerRadius(x) + 0.22);
      shapeBot.lineTo(x, r);
    }
    shapeBot.closePath();

    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.25,
    });
    const topCap = new THREE.Mesh(new THREE.ShapeGeometry(shapeTop), edgeMat);
    const botCap = new THREE.Mesh(new THREE.ShapeGeometry(shapeBot), edgeMat);
    edgeGroup.add(topCap, botCap);
    return edgeGroup;
  };
  const cutEdges = buildCutWallEdges();
  nozzleGroup.add(cutEdges);

  // Heavy inlet & exit flanges with InstancedMesh bolts
  const addFlange = (xPos: number, radius: number) => {
    const flange = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.26, 0.14, 14, 36).rotateY(Math.PI / 2),
      mats.brushedAluminum,
    );
    flange.position.x = xPos;
    nozzleGroup.add(flange);

    const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.34, 6).rotateZ(Math.PI / 2);
    const boltCount = 12;
    const bolts = new THREE.InstancedMesh(boltGeo, mats.brass, boltCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      dummy.position.set(
        xPos,
        Math.cos(a) * (radius + 0.26),
        Math.sin(a) * (radius + 0.26),
      );
      dummy.updateMatrix();
      bolts.setMatrixAt(i, dummy.matrix);
    }
    bolts.instanceMatrix.needsUpdate = true;
    bolts.computeBoundingSphere();
    nozzleGroup.add(bolts);
  };
  addFlange(-3.0, nozzleInnerRadius(-3.0));
  addFlange(3.0, nozzleInnerRadius(3.0));

  // Throat marker ring (x = 0)
  const throatRing = new THREE.Mesh(
    new THREE.TorusGeometry(nozzleInnerRadius(0) + 0.26, 0.045, 12, 36).rotateY(Math.PI / 2),
    mats.glowAmber,
  );
  nozzleGroup.add(throatRing);

  // Translucent glass shroud shown when cutaway is toggled off
  const shroudMat = mats.glass.clone();
  shroudMat.opacity = 0.22;

  // Animated glowing streamlines inside the nozzle
  const streamlineCount = 7;
  const streamlineMeshes: THREE.Mesh[] = [];
  const streamlineMats: THREE.MeshBasicMaterial[] = [];
  for (let s = 0; s < streamlineCount; s++) {
    const frac = -0.78 + (s / (streamlineCount - 1)) * 1.56;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i++) {
      const x = -3.1 + (i / 36) * 6.2;
      const r = nozzleInnerRadius(THREE.MathUtils.clamp(x, -3, 3));
      pts.push(new THREE.Vector3(x, frac * r, 0.04));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.014, 6, false);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
    });
    const mesh = new THREE.Mesh(tubeGeo, sMat);
    nozzleGroup.add(mesh);
    streamlineMeshes.push(mesh);
    streamlineMats.push(sMat);
  }

  // Animated glowing flow particles
  const particleCount = 320;
  const pPos = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  const pData = Array.from({ length: particleCount }, () => ({
    x: -3.2 + Math.random() * 6.4,
    rFrac: (Math.random() - 0.5) * 1.65,
    zFrac: (Math.random() - 0.5) * 0.9,
    speedSeed: 0.8 + Math.random() * 0.4,
  }));

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

  const particleMat = new THREE.PointsMaterial({
    size: 0.14,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  nozzleGroup.add(particles);

  // Normal Shock Wave glowing disc & Mach diamond oblique waves
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateY(Math.PI / 2), shockMat);
  nozzleGroup.add(shockDisc);

  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  const shockRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.035, 10, 36).rotateY(Math.PI / 2),
    shockRingMat,
  );
  nozzleGroup.add(shockRing);

  // Oblique Mach expansion lines
  const machWaveGroup = new THREE.Group();
  const machWaveMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const waveCone1 = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.15, 24, 1, true), machWaveMat);
  waveCone1.rotation.z = Math.PI / 2;
  const waveCone2 = waveCone1.clone();
  machWaveGroup.add(waveCone1, waveCone2);
  nozzleGroup.add(machWaveGroup);

  const labels: LabelAnchor[] = [
    {
      id: 'nozzle-inlet',
      text: 'Inlet (P₀)',
      subtext: 'Converging section',
      position: new THREE.Vector3(-2.6, 3.65, 0),
      accent: 'cyan',
    },
    {
      id: 'nozzle-throat',
      text: 'Throat (A*)',
      subtext: 'Ma = 1.0 when choked',
      position: new THREE.Vector3(0, 3.25, 0),
      accent: 'amber',
    },
    {
      id: 'nozzle-shock',
      text: 'Normal Shock Wave',
      subtext: 'Sudden ΔP & Δρ jump',
      position: new THREE.Vector3(1.25, 3.45, 0),
      accent: 'rose',
      visible: false,
    },
    {
      id: 'nozzle-exit',
      text: 'Diffuser Exit',
      subtext: 'Diverging section',
      position: new THREE.Vector3(2.85, 3.65, 0),
      accent: 'emerald',
    },
  ];

  const _cSub = new THREE.Color(0x0ea5e9);
  const _cSonic = new THREE.Color(0xfbbf24);
  const _cSuper = new THREE.Color(0xf43f5e);
  const _cPost = new THREE.Color(0x38bdf8);
  const _cTmp = new THREE.Color();

  let lastCutaway = true;

  return {
    group,
    labels,
    defaultCamera: {
      position: [0.3, 3.4, 9.2],
      target: [0, 1.95, 0],
    },
    update(state: LabState, dt: number, elapsed: number) {
      const calc = computeCompressibleFlow(state.machTarget);

      // Cutaway / Wireframe toggle
      if (state.cutaway !== lastCutaway) {
        lastCutaway = state.cutaway;
        outerShell.geometry = state.cutaway ? outerCutGeo : outerFullGeo;
        innerShell.geometry = state.cutaway ? innerCutGeo : innerFullGeo;
        cutEdges.visible = state.cutaway;
        outerShell.material = state.cutaway ? outerMat : shroudMat;
        innerShell.visible = state.cutaway;
      }
      outerMat.wireframe = state.wireframe;
      innerMat.wireframe = state.wireframe;

      // Shock wave placement
      const shockX = calc.hasShock ? calc.shockNormX * 2.85 : 99;
      shockDisc.visible = calc.hasShock;
      shockRing.visible = calc.hasShock;
      machWaveGroup.visible = state.machTarget > 1.08;
      labels[2].visible = calc.hasShock;

      if (calc.hasShock) {
        const sr = nozzleInnerRadius(shockX) * 0.96;
        shockDisc.position.set(shockX, 0, 0);
        shockDisc.scale.set(1, sr, sr);
        shockRing.position.set(shockX, 0, 0);
        shockRing.scale.set(1, sr, sr);
        const pulse = 0.52 + 0.16 * Math.sin(elapsed * 9);
        shockMat.opacity = pulse;
        labels[2].position.set(shockX, 2.05 + sr + 0.45, 0);
        labels[2].subtext = `P₂/P₁ = ${calc.shockPressureJump.toFixed(2)}×`;

        // Mach cones inside supersonic zone before shock
        const spread = Math.max(0.45, 1.4 - (state.machTarget - 1) * 0.35);
        waveCone1.position.set(shockX * 0.42, 0, 0);
        waveCone1.scale.set(0.85, spread, 0.85);
        waveCone2.position.set(shockX * 0.72, 0, 0);
        waveCone2.scale.set(0.95, spread * 0.88, 0.95);
      }

      // Color streamlines by Mach regime
      const sColor =
        calc.mach < 0.94 ? _cSub : calc.mach <= 1.08 ? _cSonic : _cSuper;
      streamlineMats.forEach((m) => {
        m.color.lerp(sColor, 0.12);
      });

      // Animate flow particles
      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = particleGeo.attributes.color as THREE.BufferAttribute;

      for (let i = 0; i < particleCount; i++) {
        const p = pData[i];
        // Local speed profile mirrors converging-diverging acceleration
        const xNorm = p.x / 3.0;
        let localMach = 0.35;
        if (state.machTarget <= 1.0) {
          // Subsonic: peaks at throat then slows in diffuser
          localMach = state.machTarget * (1 - 0.58 * xNorm * xNorm);
        } else if (p.x < 0) {
          // Accelerates toward sonic at throat
          localMach = THREE.MathUtils.lerp(0.28, 1.0, (p.x + 3.0) / 3.0);
        } else if (calc.hasShock && p.x > shockX) {
          // Post-shock subsonic deceleration
          localMach = Math.max(0.42, 0.72 - (p.x - shockX) * 0.12);
        } else {
          // Supersonic expansion
          localMach = THREE.MathUtils.lerp(1.0, state.machTarget, p.x / 3.0);
        }

        if (state.playing) {
          p.x += (0.8 + localMach * 3.1) * p.speedSeed * dt;
          if (p.x > 3.25) {
            p.x = -3.25;
          }
        }

        const rMax = nozzleInnerRadius(THREE.MathUtils.clamp(p.x, -3, 3)) * 0.86;
        const y = p.rFrac * rMax * 0.56;
        const z = p.zFrac * rMax * 0.75;
        posAttr.setXYZ(i, p.x, y, z);

        // Map local Mach to crisp engineering color ramp
        if (calc.hasShock && p.x > shockX) {
          _cTmp.copy(_cPost);
        } else if (localMach < 0.92) {
          _cTmp.lerpColors(_cSub, _cSonic, localMach / 0.92);
        } else {
          _cTmp.lerpColors(_cSonic, _cSuper, Math.min(1, (localMach - 0.92) / 1.1));
        }
        colAttr.setXYZ(i, _cTmp.r, _cTmp.g, _cTmp.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      labels[1].subtext = `Ma = ${Math.min(1.0, state.machTarget).toFixed(2)}`;
      labels[3].subtext = `${calc.regime} · Ma ${state.machTarget.toFixed(2)}`;
    },
    dispose() {
      innerCutGeo.dispose();
      innerFullGeo.dispose();
      outerCutGeo.dispose();
      outerFullGeo.dispose();
      shroudMat.dispose();
      disposeGroupTree(group, mats);
    },
  };
}
