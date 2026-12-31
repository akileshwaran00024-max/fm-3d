import * as THREE from 'three';
import { computeHydrostaticForces, type LabState } from '../physics';
import {
  createDashedLine,
  createLabBench,
  createVectorArrow,
  disposeGroupTree,
  type SharedMaterials,
} from '../materials';
import type { LabelAnchor, LabModuleInstance } from '../types';

export function createHydrostaticForcesModule(mats: SharedMaterials): LabModuleInstance {
  const group = new THREE.Group();
  const bench = createLabBench(10.8, 4.8, mats);
  group.add(bench);

  // ---------------------------------------------------------------------------
  // Water Channel Cutaway Basin (reinforced slate floor + back + glass front)
  // ---------------------------------------------------------------------------
  const channelW = 8.4;
  const channelD = 2.6;
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(channelW, 0.34, channelD + 0.3),
    mats.concrete,
  );
  floor.position.set(0, 0.17, 0);
  floor.receiveShadow = true;
  floor.castShadow = true;
  group.add(floor);

  // Rear concrete flume wall
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(channelW, 4.5, 0.24),
    mats.concrete,
  );
  backWall.position.set(0, 2.55, -channelD / 2 - 0.12);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Left retaining bulkhead wall
  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 4.5, channelD + 0.3),
    mats.darkSteel,
  );
  leftWall.position.set(-channelW / 2, 2.55, 0);
  group.add(leftWall);

  // Front transparent acrylic viewing wall (cutaway-aware)
  const frontGlass = new THREE.Mesh(
    new THREE.BoxGeometry(channelW, 4.3, 0.08),
    mats.glass,
  );
  frontGlass.position.set(0, 2.48, channelD / 2 + 0.04);
  frontGlass.renderOrder = 4;
  group.add(frontGlass);

  // ---------------------------------------------------------------------------
  // Animated Upstream Water Volume (with rippling top surface)
  // ---------------------------------------------------------------------------
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    metalness: 0.08,
    roughness: 0.14,
    transparent: true,
    opacity: 0.46,
    clearcoat: 0.85,
    depthWrite: false,
  });
  const waterGeo = new THREE.BoxGeometry(5.6, 1, channelD - 0.08, 1, 1, 1);
  waterGeo.translate(-2.8, 0.5, 0); // right edge sits at x=0 (updated per mode)
  const waterBlock = new THREE.Mesh(waterGeo, waterMat);
  waterBlock.position.set(1.2, 0.34, 0);
  waterBlock.renderOrder = 1;
  group.add(waterBlock);

  // Top rippling water sheet
  const surfaceGeo = new THREE.PlaneGeometry(5.6, channelD - 0.12, 24, 8);
  surfaceGeo.rotateX(-Math.PI / 2);
  surfaceGeo.translate(-2.8, 0, 0);
  const surfaceMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.12,
    roughness: 0.08,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });
  const waterSurface = new THREE.Mesh(surfaceGeo, surfaceMat);
  waterSurface.renderOrder = 2;
  group.add(waterSurface);

  // ---------------------------------------------------------------------------
  // MODE 1: Plane Surface — Hinged Inclined Sluice Gate
  // ---------------------------------------------------------------------------
  const planeGroup = new THREE.Group();
  group.add(planeGroup);

  const gatePivot = new THREE.Group();
  gatePivot.position.set(1.3, 0.34, 0);
  planeGroup.add(gatePivot);

  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.78,
    roughness: 0.34,
  });
  const gatePanelGeo = new THREE.BoxGeometry(0.18, 1, channelD - 0.16);
  gatePanelGeo.translate(0, 0.5, 0);
  const gatePanel = new THREE.Mesh(gatePanelGeo, gateMat);
  gatePanel.castShadow = true;
  gatePivot.add(gatePanel);

  // Structural stiffening ribs on dry side of gate
  const ribGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, channelD - 0.2), mats.brushedAluminum);
    rib.position.set(0.16, 0.65 + i * 1.1, 0);
    ribGroup.add(rib);
  }
  gatePivot.add(ribGroup);

  // Bottom hinge pin
  const hingePin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, channelD + 0.32, 20).rotateX(Math.PI / 2),
    mats.brass,
  );
  gatePivot.add(hingePin);

  // Translucent 3D Pressure Distribution Wedge
  const wedgeGeo = new THREE.BufferGeometry();
  const wedgeVerts = new Float32Array(18 * 3); // 6 triangles / wedge sides updated dynamically
  wedgeGeo.setAttribute('position', new THREE.BufferAttribute(wedgeVerts, 3));
  const wedgeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.32,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
  wedgeMesh.renderOrder = 2;
  planeGroup.add(wedgeMesh);

  // Glowing CG (amber) & CP (rose) spheres
  const cgDot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 20), mats.glowAmber);
  const cpDot = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 20), mats.glowRose);
  planeGroup.add(cgDot, cpDot);

  // Resultant force vector arrow F_R acting through CP
  const fRPlaneArrow = createVectorArrow(0xfb7185, 0.048, 0.13, 0.32);
  planeGroup.add(fRPlaneArrow.group);

  // Dashed guide line from water surface down to CP/CG
  const cgRefLine = createDashedLine(0xfbbf24, 0.1, 0.08);
  const cpRefLine = createDashedLine(0xfb7185, 0.1, 0.08);
  planeGroup.add(cgRefLine.line, cpRefLine.line);

  // ---------------------------------------------------------------------------
  // MODE 2: Curved Surface — Radial Tainter Gate
  // ---------------------------------------------------------------------------
  const curvedGroup = new THREE.Group();
  group.add(curvedGroup);

  const arcMeshHolder = new THREE.Group();
  curvedGroup.add(arcMeshHolder);

  const arcMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.82,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  let currentArcMesh: THREE.Mesh | null = null;
  let lastRadiusKey = -1;

  // Trunnion hub & radial arms connecting arc to pivot
  const trunnionHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, channelD + 0.34, 20).rotateX(Math.PI / 2),
    mats.brass,
  );
  curvedGroup.add(trunnionHub);

  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.14, 0.12), mats.brushedAluminum);
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1, 0.14, 0.12), mats.brushedAluminum);
  const arm3 = arm1.clone();
  const arm4 = arm2.clone();
  curvedGroup.add(arm1, arm2, arm3, arm4);

  // 7 radial normal pressure arrows distributed along the curved arc
  const normalArrows: ReturnType<typeof createVectorArrow>[] = [];
  for (let i = 0; i < 7; i++) {
    const arr = createVectorArrow(0x38bdf8, 0.025, 0.068, 0.16);
    normalArrows.push(arr);
    curvedGroup.add(arr.group);
  }

  // Distinct resultant vectors: F_H (cyan), F_V (amber), F_R (emerald)
  const fHArrow = createVectorArrow(0x22d3ee, 0.045, 0.12, 0.28);
  const fVArrow = createVectorArrow(0xf59e0b, 0.045, 0.12, 0.28);
  const fRCurvedArrow = createVectorArrow(0x34d399, 0.055, 0.14, 0.34);
  curvedGroup.add(fHArrow.group, fVArrow.group, fRCurvedArrow.group);

  const labels: LabelAnchor[] = [
    {
      id: 'cg-lbl',
      text: 'CG (h̄)',
      subtext: 'Centroid',
      position: new THREE.Vector3(),
      accent: 'amber',
    },
    {
      id: 'cp-lbl',
      text: 'CP (h_p)',
      subtext: 'Below CG',
      position: new THREE.Vector3(),
      accent: 'rose',
    },
    {
      id: 'fr-lbl',
      text: 'F_R',
      subtext: '',
      position: new THREE.Vector3(),
      accent: 'rose',
    },
    {
      id: 'fh-lbl',
      text: 'F_H',
      subtext: '',
      position: new THREE.Vector3(),
      accent: 'cyan',
      visible: false,
    },
    {
      id: 'fv-lbl',
      text: 'F_V',
      subtext: '',
      position: new THREE.Vector3(),
      accent: 'amber',
      visible: false,
    },
  ];

  const _orig = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _end = new THREE.Vector3();

  function buildCurvedGateArc(radius: number) {
    if (currentArcMesh) {
      arcMeshHolder.remove(currentArcMesh);
      currentArcMesh.geometry.dispose();
    }
    // Quarter-cylinder concave toward upstream water on the left
    const arcShape = new THREE.Shape();
    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI + (i / segs) * (Math.PI / 2); // π to 3π/2 (facing bottom-left)
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      if (i === 0) arcShape.moveTo(x, y);
      else arcShape.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = Math.PI + (i / segs) * (Math.PI / 2);
      const x = Math.cos(a) * (radius + 0.14);
      const y = Math.sin(a) * (radius + 0.14);
      arcShape.lineTo(x, y);
    }
    arcShape.closePath();

    const geo = new THREE.ExtrudeGeometry(arcShape, {
      depth: channelD - 0.18,
      bevelEnabled: false,
    });
    geo.translate(0, 0, -(channelD - 0.18) / 2);
    currentArcMesh = new THREE.Mesh(geo, arcMat);
    currentArcMesh.castShadow = true;
    arcMeshHolder.add(currentArcMesh);
  }

  return {
    group,
    labels,
    defaultCamera: {
      position: [1.4, 3.6, 10.6],
      target: [0.3, 1.8, 0],
    },
    update(state: LabState, _dt: number, elapsed: number) {
      const calc = computeHydrostaticForces(
        state.gateMode,
        state.waterDepthM,
        state.gateAngleDeg,
      );

      frontGlass.visible = !state.cutaway;
      waterMat.wireframe = state.wireframe;
      gateMat.wireframe = state.wireframe;
      arcMat.wireframe = state.wireframe;

      const isPlane = state.gateMode === 'plane';
      planeGroup.visible = isPlane;
      curvedGroup.visible = !isPlane;

      // Scale water height inside channel (0.34 base floor Y)
      const d = Math.min(3.85, state.waterDepthM * 0.86);
      const surfY = 0.34 + d;
      waterBlock.scale.y = d;
      waterSurface.position.set(isPlane ? 1.2 : 1.55, surfY, 0);
      waterBlock.position.x = isPlane ? 1.2 : 1.55;

      // Gentle free-surface ripple
      const sPos = surfaceGeo.attributes.position as THREE.BufferAttribute;
      const t = state.playing ? elapsed : 0;
      for (let i = 0; i < sPos.count; i++) {
        const vx = sPos.getX(i);
        const vz = sPos.getZ(i);
        sPos.setY(i, Math.sin(vx * 2.2 + t * 2.4) * 0.028 + Math.cos(vz * 3.1 + t * 1.8) * 0.015);
      }
      sPos.needsUpdate = true;

      if (isPlane) {
        labels[0].visible = true;
        labels[1].visible = true;
        labels[2].visible = state.showForceVectors;
        labels[3].visible = false;
        labels[4].visible = false;

        // Hinge tilted upstream-to-downstream (θ=90° vertical, θ=45° leaning right)
        const thetaRad = (state.gateAngleDeg * Math.PI) / 180;
        const tiltFromVertical = Math.PI / 2 - thetaRad;
        gatePivot.rotation.z = -tiltFromVertical;

        const gateLen = Math.min(4.2, d / Math.max(Math.sin(thetaRad), 0.45));
        gatePanel.scale.y = gateLen;

        // World vector along gate axis (up-and-right)
        const ux = Math.sin(tiltFromVertical);
        const uy = Math.cos(tiltFromVertical);
        // Normal pointing from water (left) toward dry side (right)
        const nx = uy;
        const ny = -ux;

        // Compute CG (half submerged length) and CP (2/3 depth from surface = 1/3 up from bottom!)
        const subLen = d / Math.max(Math.sin(thetaRad), 0.45);
        const bottom = new THREE.Vector3(1.3, 0.34, 0);
        const topWater = bottom.clone().addScaledVector(new THREE.Vector3(ux, uy, 0), subLen);
        const cgPos = bottom.clone().addScaledVector(new THREE.Vector3(ux, uy, 0), subLen * 0.5);
        const cpPos = bottom.clone().addScaledVector(new THREE.Vector3(ux, uy, 0), subLen * 0.333);

        cgDot.position.copy(cgPos).setZ(0.2);
        cpDot.position.copy(cpPos).setZ(0.2);

        cgRefLine.setEndpoints(new THREE.Vector3(cgPos.x, surfY, 0.2), cgDot.position);
        cpRefLine.setEndpoints(new THREE.Vector3(cpPos.x, surfY, 0.2), cpDot.position);

        // Build pressure distribution wedge on the upstream face
        wedgeMesh.visible = state.showPressureWedge;
        const maxW = Math.min(2.2, 0.55 + d * 0.38);
        const pBL = new THREE.Vector3(bottom.x - nx * maxW, bottom.y - ny * maxW, -0.55);
        const pBR = new THREE.Vector3(bottom.x - nx * maxW, bottom.y - ny * maxW, 0.55);
        const gBL = new THREE.Vector3(bottom.x, bottom.y, -0.55);
        const gBR = new THREE.Vector3(bottom.x, bottom.y, 0.55);
        const gTL = new THREE.Vector3(topWater.x, topWater.y, -0.55);
        const gTR = new THREE.Vector3(topWater.x, topWater.y, 0.55);

        const wp = wedgeGeo.attributes.position as THREE.BufferAttribute;
        const setTri = (idx: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
          wp.setXYZ(idx, a.x, a.y, a.z);
          wp.setXYZ(idx + 1, b.x, b.y, b.z);
          wp.setXYZ(idx + 2, c.x, c.y, c.z);
        };
        // Front face, back face, bottom cap, sloped hypotenuse face
        setTri(0, pBR, gBR, gTR);
        setTri(3, pBL, gTL, gBL);
        setTri(6, pBL, gBL, gBR);
        setTri(9, pBL, gBR, pBR);
        setTri(12, pBL, pBR, gTR);
        setTri(15, pBL, gTR, gTL);
        wp.needsUpdate = true;
        wedgeGeo.computeVertexNormals();

        // Resultant Force vector arrow
        fRPlaneArrow.group.visible = state.showForceVectors;
        const fLen = THREE.MathUtils.clamp(0.7 + calc.F_R_plane_kN / 115, 0.7, 2.35);
        _dir.set(nx * fLen, ny * fLen, 0);
        _orig.copy(cpPos).addScaledVector(_dir, -1);
        fRPlaneArrow.setVector(_orig, _dir);

        labels[0].position.copy(cgPos).add(new THREE.Vector3(0.55, 0.25, 0.55));
        labels[0].subtext = `h̄ = ${calc.hBar.toFixed(2)} m`;
        labels[1].position.copy(cpPos).add(new THREE.Vector3(0.55, -0.18, 0.55));
        labels[1].subtext = `h_p = ${calc.hP.toFixed(2)} m`;
        labels[2].position.copy(_orig).add(new THREE.Vector3(-0.35, 0.3, 0.55));
        labels[2].text = `F_R = ${calc.F_R_plane_kN.toFixed(1)} kN`;
        labels[2].subtext = `θ = ${state.gateAngleDeg}°`;
      } else {
        labels[0].visible = false;
        labels[1].visible = false;
        labels[2].visible = state.showForceVectors;
        labels[3].visible = state.showForceVectors;
        labels[4].visible = state.showForceVectors;

        const r = Math.min(2.3, Math.max(1.15, d * 0.78));
        if (Math.abs(r - lastRadiusKey) > 0.04) {
          lastRadiusKey = r;
          buildCurvedGateArc(r);
        }

        const pivotX = 1.65;
        const pivotY = 0.34 + r;
        arcMeshHolder.position.set(pivotX, pivotY, 0);
        trunnionHub.position.set(pivotX, pivotY, 0);

        // Radial trunnion arms
        for (const [arm, zPos, ang] of [
          [arm1, -0.85, Math.PI],
          [arm2, 0.85, Math.PI],
          [arm3, -0.85, Math.PI * 1.5],
          [arm4, 0.85, Math.PI * 1.5],
        ] as [THREE.Mesh, number, number][]) {
          arm.scale.x = r;
          arm.position.set(
            pivotX + Math.cos(ang) * (r / 2),
            pivotY + Math.sin(ang) * (r / 2),
            zPos,
          );
          arm.rotation.z = ang;
        }

        // 7 radial normal arrows along curved submerged face
        for (let i = 0; i < normalArrows.length; i++) {
          const frac = i / (normalArrows.length - 1);
          const a = Math.PI + frac * (Math.PI / 2);
          const px = pivotX + Math.cos(a) * r;
          const py = pivotY + Math.sin(a) * r;
          const depthAtPt = Math.max(0.05, surfY - py);
          const len = state.showPressureWedge
            ? THREE.MathUtils.clamp(0.28 + depthAtPt * 0.28, 0.28, 1.35)
            : 0;
          normalArrows[i].group.visible = state.showPressureWedge;
          // Inward-to-trunnion pressure normal
          _dir.set(-Math.cos(a) * len, -Math.sin(a) * len, 0);
          _orig.set(px - _dir.x, py - _dir.y, 0);
          normalArrows[i].setVector(_orig, _dir);
        }

        // Color-coded F_H (cyan), F_V (amber), and F_R (emerald) vectors acting at trunnion center
        const scale = 0.017;
        const fhLen = THREE.MathUtils.clamp(calc.F_H_kN * scale, 0.65, 2.2);
        const fvLen = THREE.MathUtils.clamp(calc.F_V_kN * scale, 0.65, 2.2);

        fHArrow.group.visible = state.showForceVectors;
        fVArrow.group.visible = state.showForceVectors;
        fRCurvedArrow.group.visible = state.showForceVectors;

        const targetPt = _end.set(pivotX, pivotY, 0.25);
        _dir.set(fhLen, 0, 0);
        fHArrow.setVector(targetPt.clone().sub(_dir), _dir);

        _dir.set(0, fvLen, 0);
        fVArrow.setVector(targetPt.clone().sub(_dir), _dir);

        _dir.set(fhLen, fvLen, 0);
        fRCurvedArrow.setVector(targetPt.clone().sub(_dir), _dir);

        labels[2].position.set(pivotX + 0.45, pivotY + 0.35, 0.45);
        labels[2].text = `F_R = ${calc.F_R_curved_kN.toFixed(1)} kN`;
        labels[2].subtext = `α = ${calc.resultantAngleDeg.toFixed(1)}°`;
        labels[3].position.set(pivotX - fhLen - 0.3, pivotY + 0.25, 0.45);
        labels[3].text = `F_H = ${calc.F_H_kN.toFixed(1)} kN`;
        labels[3].subtext = 'Horizontal';
        labels[4].position.set(pivotX + 0.35, pivotY - fvLen - 0.15, 0.45);
        labels[4].text = `F_V = ${calc.F_V_kN.toFixed(1)} kN`;
        labels[4].subtext = 'Vertical';
      }
    },
    dispose() {
      if (currentArcMesh) currentArcMesh.geometry.dispose();
      wedgeGeo.dispose();
      surfaceGeo.dispose();
      disposeGroupTree(group, mats);
    },
  };
}
