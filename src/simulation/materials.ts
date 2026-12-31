import * as THREE from 'three';

export interface SharedMaterials {
  darkSteel: THREE.MeshStandardMaterial;
  brushedAluminum: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  labBench: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  glassCutaway: THREE.MeshPhysicalMaterial;
  concrete: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glowCyan: THREE.MeshBasicMaterial;
  glowAmber: THREE.MeshBasicMaterial;
  glowEmerald: THREE.MeshBasicMaterial;
  glowRose: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

export function createGridBenchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141e30';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed surface noise
  for (let y = 0; y < 512; y += 2) {
    const shade = 20 + Math.floor(Math.random() * 8);
    ctx.fillStyle = `rgba(${shade + 6}, ${shade + 14}, ${shade + 28}, 0.25)`;
    ctx.fillRect(0, y, 512, 1);
  }

  // Minor grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Major grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.19)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRulerTexture(
  maxValue: number,
  unit: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 160, 512);

  // Subtle brass/amber edge rule
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 6, 512);
  ctx.fillRect(154, 0, 6, 512);

  ctx.strokeStyle = '#94a3b8';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 18px IBM Plex Mono, monospace';
  ctx.textBaseline = 'middle';

  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const y = 492 - (i / steps) * 468;
    const isMajor = i % 5 === 0;
    const len = isMajor ? 44 : 22;
    ctx.lineWidth = isMajor ? 2.5 : 1.5;
    ctx.strokeStyle = isMajor ? '#38bdf8' : '#64748b';
    ctx.beginPath();
    ctx.moveTo(6, y);
    ctx.lineTo(6 + len, y);
    ctx.stroke();

    if (isMajor) {
      const val = ((i / steps) * maxValue).toFixed(maxValue >= 10 ? 0 : 1);
      ctx.fillText(val, 58, y);
    }
  }

  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 16px IBM Plex Mono, monospace';
  ctx.fillText(unit, 108, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDialGaugeTexture(
  label: string,
  maxVal: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  // Red danger arc
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 100, -0.25, 0.72);
  ctx.stroke();

  // Ticks
  const startAngle = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const ticks = 20;
  for (let i = 0; i <= ticks; i++) {
    const a = startAngle + (i / ticks) * sweep;
    const major = i % 4 === 0;
    const r0 = major ? 82 : 92;
    const r1 = 108;
    ctx.strokeStyle = i >= 16 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = major ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.stroke();

    if (major) {
      const val = Math.round((i / ticks) * maxVal);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 18px IBM Plex Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), 128 + Math.cos(a) * 64, 128 + Math.sin(a) * 64);
    }
  }

  ctx.fillStyle = '#334155';
  ctx.font = '700 20px IBM Plex Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.32)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createSharedMaterials(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): SharedMaterials {
  const benchTex = createGridBenchTexture(maxAnisotropy);
  const textures: THREE.Texture[] = [benchTex];

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.75,
    roughness: 0.38,
  });

  const brushedAluminum = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.24,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    metalness: 0.9,
    roughness: 0.22,
  });

  const copper = new THREE.MeshStandardMaterial({
    color: 0xb86b35,
    metalness: 0.86,
    roughness: 0.28,
  });

  const labBench = new THREE.MeshStandardMaterial({
    map: benchTex,
    metalness: 0.22,
    roughness: 0.56,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xcbeafe,
    metalness: 0.05,
    roughness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.26 : 0.22,
    transmission: 0, // Keep depth/interior mechanisms razor sharp across software & hardware WebGL
    ior: 1.5,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const glassCutaway = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    metalness: 0.08,
    roughness: 0.14,
    transparent: true,
    opacity: 0.18,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const concrete = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.08,
    roughness: 0.84,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.05,
    roughness: 0.88,
  });

  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const glowEmerald = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const glowRose = new THREE.MeshBasicMaterial({ color: 0xfb7185 });

  return {
    darkSteel,
    brushedAluminum,
    brass,
    copper,
    labBench,
    glass,
    glassCutaway,
    concrete,
    rubber,
    glowCyan,
    glowAmber,
    glowEmerald,
    glowRose,
    textures,
    dispose: () => {
      darkSteel.dispose();
      brushedAluminum.dispose();
      brass.dispose();
      copper.dispose();
      labBench.dispose();
      glass.dispose();
      glassCutaway.dispose();
      concrete.dispose();
      rubber.dispose();
      glowCyan.dispose();
      glowAmber.dispose();
      glowEmerald.dispose();
      glowRose.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}

/** Creates a 3D cylindrical force/velocity arrow pointing along +Y from origin */
export function createVectorArrow(
  color: number,
  shaftRadius = 0.028,
  headRadius = 0.075,
  headLength = 0.2,
): {
  group: THREE.Group;
  setVector: (origin: THREE.Vector3, dirAndLength: THREE.Vector3) => void;
  setColor: (hex: number) => void;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.35,
    metalness: 0.2,
    roughness: 0.3,
  });

  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, 1, 12);
  shaftGeo.translate(0, 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, mat);

  const headGeo = new THREE.ConeGeometry(headRadius, headLength, 16);
  headGeo.translate(0, headLength * 0.5, 0);
  const head = new THREE.Mesh(headGeo, mat);

  group.add(shaft, head);

  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();

  return {
    group,
    setVector(origin: THREE.Vector3, dirAndLength: THREE.Vector3) {
      const len = dirAndLength.length();
      if (len < 0.01) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.copy(origin);
      _dir.copy(dirAndLength).normalize();
      group.quaternion.setFromUnitVectors(_up, _dir);

      const sLen = Math.max(0.02, len - headLength);
      shaft.scale.set(1, sLen, 1);
      head.position.set(0, sLen, 0);
    },
    setColor(hex: number) {
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
    },
  };
}

/** Creates a reusable dashed vertical/angled reference line */
export function createDashedLine(color: number, dashSize = 0.12, gapSize = 0.08) {
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)];
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineDashedMaterial({
    color,
    dashSize,
    gapSize,
    transparent: true,
    opacity: 0.85,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();

  return {
    line,
    setEndpoints(a: THREE.Vector3, b: THREE.Vector3) {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, a.x, a.y, a.z);
      pos.setXYZ(1, b.x, b.y, b.z);
      pos.needsUpdate = true;
      line.computeLineDistances();
    },
  };
}

/** Creates a crisp analog pressure gauge housing with rotatable needle */
export function createAnalogGauge(
  mats: SharedMaterials,
  label: string,
  maxVal: number,
  maxAnisotropy: number,
  radius = 0.28,
) {
  const group = new THREE.Group();
  const faceTex = createDialGaugeTexture(label, maxVal, maxAnisotropy);
  mats.textures.push(faceTex);

  const housingGeo = new THREE.CylinderGeometry(radius, radius * 1.04, 0.12, 28);
  housingGeo.rotateX(Math.PI / 2);
  const housing = new THREE.Mesh(housingGeo, mats.brass);
  housing.castShadow = true;

  const bezelGeo = new THREE.TorusGeometry(radius * 0.98, 0.025, 12, 32);
  const bezel = new THREE.Mesh(bezelGeo, mats.brushedAluminum);
  bezel.position.z = 0.058;

  const faceGeo = new THREE.CircleGeometry(radius * 0.92, 28);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.4,
    metalness: 0.05,
  });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.z = 0.062;

  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.072;
  const needleGeo = new THREE.BoxGeometry(0.018, radius * 0.72, 0.012);
  needleGeo.translate(0, radius * 0.3, 0);
  const needle = new THREE.Mesh(
    needleGeo,
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }),
  );
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.02, 16).rotateX(Math.PI / 2),
    mats.darkSteel,
  );
  needlePivot.add(needle, cap);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 0.24, 14),
    mats.brass,
  );
  stem.position.y = -radius - 0.1;

  group.add(housing, bezel, face, needlePivot, stem);

  return {
    group,
    setValue(val: number) {
      const t = THREE.MathUtils.clamp(val / maxVal, 0, 1);
      // 0 sits at bottom-left (+135°), max sits at bottom-right (-135°)
      needlePivot.rotation.z = Math.PI * 0.75 - t * Math.PI * 1.5;
    },
  };
}

/** Disposes geometries & non-shared materials cleanly inside a group */
export function disposeGroupTree(group: THREE.Object3D, sharedMats?: SharedMaterials) {
  const sharedSet = new Set<THREE.Material>();
  if (sharedMats) {
    Object.values(sharedMats).forEach((v) => {
      if (v instanceof THREE.Material) sharedSet.add(v);
    });
  }

  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m && !sharedSet.has(m) && !seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      });
    }
  });
}

/** Adds a grounded laboratory bench plate with beveled rim and subtle contact shadow */
export function createLabBench(
  width: number,
  depth: number,
  mats: SharedMaterials,
): THREE.Group {
  const g = new THREE.Group();

  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.24, depth), mats.labBench);
  top.position.y = -0.12;
  top.receiveShadow = true;

  // Beveled metallic perimeter rail
  const trimFront = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.12, 0.1, 0.08),
    mats.brushedAluminum,
  );
  trimFront.position.set(0, -0.05, depth / 2 + 0.02);
  const trimBack = trimFront.clone();
  trimBack.position.z = -depth / 2 - 0.02;

  const trimLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.1, depth + 0.12),
    mats.brushedAluminum,
  );
  trimLeft.position.set(-width / 2 - 0.02, -0.05, 0);
  const trimRight = trimLeft.clone();
  trimRight.position.x = width / 2 + 0.02;

  // Lower plinth skirt
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.5, 0.45, depth - 0.5),
    mats.darkSteel,
  );
  plinth.position.y = -0.46;
  plinth.receiveShadow = true;

  // Soft floor contact shadow beneath bench
  const shadowTex = createContactShadowTexture();
  mats.textures.push(shadowTex);
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 2.6, depth + 2.6),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.69;

  g.add(top, trimFront, trimBack, trimLeft, trimRight, plinth, shadowPlane);
  return g;
}
