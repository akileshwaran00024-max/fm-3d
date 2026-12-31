export type ModuleId =
  | 'properties'
  | 'compressible'
  | 'manometers'
  | 'hydrostatics'
  | 'buoyancy';

export type FluidKey = 'water' | 'oil' | 'honey' | 'glycerin';
export type ManometerType = 'piezometer' | 'u-tube' | 'differential';
export type ManometerFluidKey = 'water' | 'oil' | 'mercury';
export type GateMode = 'plane' | 'curved';

export interface LabState {
  activeModule: ModuleId;
  playing: boolean;
  wireframe: boolean;
  cutaway: boolean;
  autoOrbit: boolean;
  showLabels: boolean;

  // Module 1: Fluid Properties
  fluid: FluidKey;
  temperatureC: number; // 5 to 80 °C
  tubeDiameterMm: number; // 1.0 to 12.0 mm
  pistonPressureMPa: number; // 0.1 to 25 MPa

  // Module 2: Compressible Flow
  machTarget: number; // 0.2 to 2.5

  // Module 3: Fluid Statics & Manometers
  manometerType: ManometerType;
  tankPressureKPa: number; // -20 to 120 kPa gauge
  tankFluid: ManometerFluidKey;
  manometerFluid: ManometerFluidKey;

  // Module 4: Hydrostatic Forces
  gateMode: GateMode;
  waterDepthM: number; // 1.0 to 4.5 m
  gateAngleDeg: number; // 30 to 90 deg
  showForceVectors: boolean;
  showPressureWedge: boolean;

  // Module 5: Buoyancy & Stability
  weightOffsetM: number; // -1.8 to 1.8 m
  cogHeightM: number; // 0.65 to 1.95 m (KG above keel)
}

export const DEFAULT_LAB_STATE: LabState = {
  activeModule: 'properties',
  playing: true,
  wireframe: false,
  cutaway: true,
  autoOrbit: false,
  showLabels: true,

  fluid: 'glycerin',
  temperatureC: 20,
  tubeDiameterMm: 3.0,
  pistonPressureMPa: 8.0,

  machTarget: 1.45,

  manometerType: 'u-tube',
  tankPressureKPa: 45,
  tankFluid: 'water',
  manometerFluid: 'mercury',

  gateMode: 'plane',
  waterDepthM: 3.2,
  gateAngleDeg: 65,
  showForceVectors: true,
  showPressureWedge: true,

  weightOffsetM: 0.75,
  cogHeightM: 1.05,
};

export const GRAVITY = 9.81;

export interface FluidSpec {
  id: FluidKey;
  name: string;
  density: number; // kg/m³ at 20°C
  mu20: number; // Pa·s at 20°C
  betaTemp: number; // exponential viscosity sensitivity per °C
  bulkModulusGPa: number;
  surfaceTension: number; // N/m (at 20°C)
  contactAngleDeg: number;
  colorHex: number;
  cssColor: string;
  opacity: number;
}

export const FLUID_SPECS: Record<FluidKey, FluidSpec> = {
  water: {
    id: 'water',
    name: 'Water',
    density: 998,
    mu20: 0.001,
    betaTemp: 0.022,
    bulkModulusGPa: 2.15,
    surfaceTension: 0.0728,
    contactAngleDeg: 0,
    colorHex: 0x0ea5e9,
    cssColor: '#0ea5e9',
    opacity: 0.56,
  },
  oil: {
    id: 'oil',
    name: 'SAE 30 Oil',
    density: 880,
    mu20: 0.29,
    betaTemp: 0.045,
    bulkModulusGPa: 1.5,
    surfaceTension: 0.032,
    contactAngleDeg: 18,
    colorHex: 0xd97706,
    cssColor: '#d97706',
    opacity: 0.68,
  },
  honey: {
    id: 'honey',
    name: 'Honey',
    density: 1420,
    mu20: 6.5,
    betaTemp: 0.068,
    bulkModulusGPa: 2.5,
    surfaceTension: 0.065,
    contactAngleDeg: 30,
    colorHex: 0xb45309,
    cssColor: '#b45309',
    opacity: 0.78,
  },
  glycerin: {
    id: 'glycerin',
    name: 'Glycerin',
    density: 1260,
    mu20: 1.49,
    betaTemp: 0.056,
    bulkModulusGPa: 4.35,
    surfaceTension: 0.0634,
    contactAngleDeg: 22,
    colorHex: 0x38bdf8,
    cssColor: '#38bdf8',
    opacity: 0.5,
  },
};

export interface ManometerFluidSpec {
  id: ManometerFluidKey;
  name: string;
  density: number; // kg/m³
  colorHex: number;
  cssColor: string;
  metalness: number;
  roughness: number;
  opacity: number;
}

export const MANOMETER_FLUIDS: Record<ManometerFluidKey, ManometerFluidSpec> = {
  water: {
    id: 'water',
    name: 'Water (SG 1.00)',
    density: 1000,
    colorHex: 0x0ea5e9,
    cssColor: '#0ea5e9',
    metalness: 0.05,
    roughness: 0.14,
    opacity: 0.62,
  },
  oil: {
    id: 'oil',
    name: 'Oil (SG 0.85)',
    density: 850,
    colorHex: 0xf59e0b,
    cssColor: '#f59e0b',
    metalness: 0.05,
    roughness: 0.22,
    opacity: 0.7,
  },
  mercury: {
    id: 'mercury',
    name: 'Mercury (SG 13.6)',
    density: 13600,
    colorHex: 0x94a3b8,
    cssColor: '#cbd5e1',
    metalness: 0.92,
    roughness: 0.12,
    opacity: 0.98,
  },
};

// Module 1 Calculations
export function computeFluidProperties(
  fluidKey: FluidKey,
  temperatureC: number,
  tubeDiameterMm: number,
  pistonPressureMPa: number,
) {
  const f = FLUID_SPECS[fluidKey];
  // Dynamic viscosity decreases strongly with temperature
  const mu = f.mu20 * Math.exp(-f.betaTemp * (temperatureC - 20));
  const rho = f.density * (1 - 0.00035 * (temperatureC - 20));

  // Falling steel sphere (d_s = 12 mm, rho_s = 7850 kg/m³)
  const sphereD = 0.012;
  const sphereR = sphereD / 2;
  const rhoSteel = 7850;
  // Stokes terminal velocity (capped smoothly for visual animation scale)
  const stokesVt = (2 * sphereR * sphereR * (rhoSteel - rho) * GRAVITY) / (9 * mu);
  // Real-world turbulent drag adjustment for low-viscosity fluids like water
  const visualVt = Math.min(2.2, Math.pow(stokesVt, 0.42) * 0.45);
  const shearRate = visualVt / 0.025; // du/dy across 25 mm clearance
  const shearStress = mu * shearRate;

  // Jurin's Law capillarity (Water vs Mercury)
  const dM = tubeDiameterMm * 0.001;
  const waterRiseMm =
    ((4 * 0.0728 * Math.cos(0)) / (998 * GRAVITY * dM)) * 1000;
  const mercuryDepMm =
    ((4 * 0.486 * Math.cos((140 * Math.PI) / 180)) / (13600 * GRAVITY * dM)) * 1000;

  // Bulk Modulus compression comparison (Liquid vs Air Gas)
  const P_atm = 0.101325; // MPa
  const dP = Math.max(0.05, pistonPressureMPa);
  const liquidVolStrain = dP / (f.bulkModulusGPa * 1000); // ΔV/V magnitude
  const liquidBulkGPa = f.bulkModulusGPa;
  // Isothermal ideal gas: V2/V1 = P_atm / (P_atm + dP)
  const gasCompressionRatio = P_atm / (P_atm + dP * 0.18); // scaled so gas moves clearly over 0-25 MPa
  const gasBulkMPa = P_atm + dP;

  return {
    fluid: f,
    mu,
    rho,
    stokesVt,
    visualVt,
    shearStress,
    waterRiseMm,
    mercuryDepMm,
    liquidVolStrain,
    liquidVolStrainPct: liquidVolStrain * 100,
    liquidBulkGPa,
    gasCompressionRatio,
    gasBulkMPa,
    reynolds: (rho * Math.min(stokesVt, 3.0) * sphereD) / Math.max(mu, 1e-6),
  };
}

// Module 2 Calculations: Isentropic Compressible Flow (γ = 1.4 air)
export function computeCompressibleFlow(mach: number) {
  const gamma = 1.4;
  const m2 = mach * mach;
  const tempFactor = 1 + ((gamma - 1) / 2) * m2;

  const pressureRatio = Math.pow(tempFactor, -gamma / (gamma - 1)); // P / P0
  const densityRatio = Math.pow(tempFactor, -1 / (gamma - 1)); // ρ / ρ0
  const tempRatio = 1 / tempFactor; // T / T0

  // Isentropic Area Ratio A / A*
  const areaRatio =
    (1 / mach) *
    Math.pow(
      (2 / (gamma + 1)) * (1 + ((gamma - 1) / 2) * m2),
      (gamma + 1) / (2 * (gamma - 1)),
    );

  // Regime classification
  let regime: 'Subsonic' | 'Sonic (Choked)' | 'Supersonic' = 'Subsonic';
  if (Math.abs(mach - 1.0) <= 0.06) {
    regime = 'Sonic (Choked)';
  } else if (mach > 1.06) {
    regime = 'Supersonic';
  }

  // Normal shock wave position (x in nozzle coordinates [-2.8, +2.8], throat at 0)
  // Appears only when supersonic flow expands into diverging section
  const hasShock = mach > 1.04;
  const shockNormX = hasShock
    ? Math.min(0.82, 0.08 + ((mach - 1.04) / 1.46) * 0.72)
    : 0;

  // Normal shock jump ratio P2/P1
  const shockPressureJump =
    mach > 1 ? 1 + (2 * gamma * (m2 - 1)) / (gamma + 1) : 1;

  return {
    gamma,
    mach,
    pressureRatio,
    densityRatio,
    tempRatio,
    areaRatio,
    regime,
    hasShock,
    shockNormX,
    shockPressureJump,
  };
}

// Module 3 Calculations: Fluid Statics & Manometers
export function computeManometerState(
  type: ManometerType,
  tankPressureKPa: number,
  tankFluidKey: ManometerFluidKey,
  manometerFluidKey: ManometerFluidKey,
) {
  const tankFluid = MANOMETER_FLUIDS[tankFluidKey];
  const manoFluid = MANOMETER_FLUIDS[manometerFluidKey];

  const gaugePa = tankPressureKPa * 1000;
  // Piezometer column height from datum (in meters)
  const piezoHeightM = gaugePa / (tankFluid.density * GRAVITY);

  // U-tube deflection Δh = P / (ρ_m g)
  const uTubeDeltaH = gaugePa / (manoFluid.density * GRAVITY);

  // Differential manometer: Tank A at P_tank, Reference Tank B fixed at 15 kPa
  const refTankPressureKPa = 15;
  const diffPressureKPa = tankPressureKPa - refTankPressureKPa;
  const diffDeltaH = (diffPressureKPa * 1000) / (manoFluid.density * GRAVITY);

  const effectiveDeltaH =
    type === 'piezometer'
      ? piezoHeightM
      : type === 'u-tube'
        ? uTubeDeltaH
        : diffDeltaH;

  const effectivePressureKPa =
    type === 'differential' ? diffPressureKPa : tankPressureKPa;

  const maxDepthM = 2.4;
  const bottomHydrostaticKPa =
    (tankFluid.density * GRAVITY * maxDepthM) / 1000 + tankPressureKPa;

  return {
    tankFluid,
    manoFluid,
    piezoHeightM,
    uTubeDeltaH,
    diffDeltaH,
    refTankPressureKPa,
    effectiveDeltaH,
    effectivePressureKPa,
    bottomHydrostaticKPa,
  };
}

// Module 4 Calculations: Hydrostatic Forces on Plane & Curved Surfaces
export function computeHydrostaticForces(
  gateMode: GateMode,
  waterDepthM: number,
  gateAngleDeg: number,
) {
  const rho = 1000;
  const widthM = 2.0; // unit channel width = 2 m
  const thetaRad = (gateAngleDeg * Math.PI) / 180;
  const sinT = Math.sin(thetaRad);

  // Plane submerged sluice gate (top edge at surface or slightly below)
  const gateSlantLengthM = Math.min(waterDepthM / Math.max(sinT, 0.35), 4.6);
  const verticalHeightM = gateSlantLengthM * sinT;
  const areaM2 = gateSlantLengthM * widthM;
  const hBar = verticalHeightM / 2; // Centroid depth

  // Resultant Force F_R = ρ g A h̄ (in kN)
  const F_R_plane_kN = (rho * GRAVITY * areaM2 * hBar) / 1000;

  // Center of pressure along slant distance from surface
  // I_G = b * L^3 / 12, ȳ = L/2
  const yBar = gateSlantLengthM / 2;
  const I_G = (widthM * Math.pow(gateSlantLengthM, 3)) / 12;
  const yP = yBar + I_G / (areaM2 * yBar);
  const hP = yP * sinT;
  const eccentricityM = yP - yBar;

  // Curved radial Tainter gate (quarter-circular arc of radius R = waterDepthM * 0.78)
  const radiusM = Math.min(2.6, Math.max(1.1, waterDepthM * 0.72));
  // Horizontal force = force on vertical projection of height R
  const hProjTop = Math.max(0, waterDepthM - radiusM);
  const hProjCentroid = hProjTop + radiusM / 2;
  const F_H_kN = (rho * GRAVITY * (radiusM * widthM) * hProjCentroid) / 1000;

  // Vertical force = weight of displaced water column above quarter circle
  // V = width * (R * hProjTop + (π/4) * R^2)
  const volAboveM3 = widthM * (radiusM * hProjTop + (Math.PI / 4) * radiusM * radiusM);
  const F_V_kN = (rho * GRAVITY * volAboveM3) / 1000;
  const F_R_curved_kN = Math.hypot(F_H_kN, F_V_kN);
  const resultantAngleDeg = (Math.atan2(F_V_kN, F_H_kN) * 180) / Math.PI;

  return {
    gateMode,
    widthM,
    gateSlantLengthM,
    verticalHeightM,
    areaM2,
    hBar,
    hP,
    yBar,
    yP,
    eccentricityM,
    F_R_plane_kN,
    radiusM,
    F_H_kN,
    F_V_kN,
    F_R_curved_kN,
    resultantAngleDeg,
  };
}

// Module 5 Calculations: Buoyancy, Floatation & Metacentric Height
export function computeBuoyancyStability(
  weightOffsetM: number,
  cogHeightM: number,
) {
  const rho = 1025; // seawater kg/m³
  const beamM = 3.2; // ship width B
  const lengthM = 6.2; // ship length L
  const draftM = 1.05; // submerged draft T

  // Displaced volume V_disp = L * B * T
  const displacedVolM3 = lengthM * beamM * draftM;
  const buoyancyForceKN = (rho * GRAVITY * displacedVolM3) / 1000; // = W (ship weight)
  const weightKN = buoyancyForceKN;

  // Center of buoyancy KB above keel (rectangular pontoon: T / 2)
  const KB = draftM / 2;
  // Metacentric radius BM = I / V_disp, where I = L * B^3 / 12
  const inertia = (lengthM * Math.pow(beamM, 3)) / 12;
  const BM = inertia / displacedVolM3;
  // Metacenter height above keel KM = KB + BM
  const KM = KB + BM;

  // Metacentric height GM = KM - KG (also BM - BG)
  const BG = cogHeightM - KB;
  const GM = KM - cogHeightM;

  // Movable deck weight w = 16 kN
  const movableWeightKN = 16.0;
  const appliedMomentKNm = movableWeightKN * weightOffsetM;

  // Stability state
  let stability: 'Stable' | 'Neutral' | 'Unstable' = 'Stable';
  if (Math.abs(GM) <= 0.045) {
    stability = 'Neutral';
  } else if (GM < -0.045) {
    stability = 'Unstable';
  }

  // Compute physical heel angle θ (clamped visually so hull stays readable inside tank)
  let heelAngleRad = 0;
  if (stability === 'Stable') {
    const tanTheta = appliedMomentKNm / (weightKN * Math.max(GM, 0.08));
    heelAngleRad = Math.atan(tanTheta);
  } else if (stability === 'Neutral') {
    // Small drift in direction of applied weight offset
    heelAngleRad = Math.sign(weightOffsetM || 1) * (Math.abs(weightOffsetM) * 0.14 + 0.06);
  } else {
    // Unstable: capsizes/heels dramatically away from upright
    const dir = weightOffsetM >= 0 ? 1 : -1;
    heelAngleRad = dir * Math.min(0.46, 0.24 + Math.abs(GM) * 0.32);
  }

  heelAngleRad = Math.max(-0.48, Math.min(0.48, heelAngleRad));
  const heelAngleDeg = (heelAngleRad * 180) / Math.PI;

  // Restoring moment = W * GM * sin(θ)
  const restoringMomentKNm = weightKN * GM * Math.sin(heelAngleRad);

  // Experimental GM = (w * x) / (W * tan(θ))
  const tanAbs = Math.tan(heelAngleRad);
  const expGM =
    Math.abs(tanAbs) > 0.008 && Math.abs(weightOffsetM) > 0.02
      ? (movableWeightKN * weightOffsetM) / (weightKN * tanAbs)
      : GM;

  return {
    rho,
    beamM,
    lengthM,
    draftM,
    displacedVolM3,
    buoyancyForceKN,
    weightKN,
    KB,
    BM,
    KM,
    BG,
    GM,
    movableWeightKN,
    appliedMomentKNm,
    heelAngleRad,
    heelAngleDeg,
    restoringMomentKNm,
    expGM,
    stability,
  };
}

export interface FormulaCardItem {
  module: ModuleId;
  moduleTitle: string;
  items: {
    name: string;
    equation: string;
    description: string;
  }[];
}

export const FORMULA_SHEET: FormulaCardItem[] = [
  {
    module: 'properties',
    moduleTitle: 'Fluid Properties',
    items: [
      {
        name: "Newton's Law of Viscosity",
        equation: 'τ = μ · (du / dy)',
        description: 'Shear stress τ is proportional to velocity gradient through dynamic viscosity μ.',
      },
      {
        name: 'Stokes Terminal Velocity',
        equation: 'v_t = 2 r² (ρ_s − ρ_f) g / (9 μ)',
        description: 'Equilibrium settling speed of a small sphere falling in laminar flow (Re < 1).',
      },
      {
        name: "Jurin's Law (Capillarity)",
        equation: 'h = (4 σ cos θ) / (ρ g d)',
        description: 'Capillary rise (θ < 90°, water) or depression (θ > 90°, mercury) in tube diameter d.',
      },
      {
        name: 'Bulk Modulus of Elasticity',
        equation: 'K = − ΔP / (ΔV / V)',
        description: 'Resistance to volumetric compression; liquids have K ~ 2 GPa vs gases ~ 0.1 MPa.',
      },
    ],
  },
  {
    module: 'compressible',
    moduleTitle: 'Compressible Flow',
    items: [
      {
        name: 'Mach Number',
        equation: 'Ma = V / a = V / √(γ R T)',
        description: 'Ratio of local flow velocity V to speed of sound a (γ = 1.4 for air).',
      },
      {
        name: 'Isentropic Pressure Ratio',
        equation: 'P / P₀ = [1 + (γ − 1)/2 · Ma²]^(−γ/(γ−1))',
        description: 'Static-to-stagnation pressure relation across an adiabatic reversible nozzle.',
      },
      {
        name: 'Area–Velocity Relation',
        equation: 'dA / A = (Ma² − 1) · (dV / V)',
        description: 'Subsonic flow accelerates when area narrows; supersonic flow accelerates when area widens.',
      },
    ],
  },
  {
    module: 'manometers',
    moduleTitle: 'Fluid Statics & Manometers',
    items: [
      {
        name: 'Hydrostatic Law',
        equation: 'P = P₀ + ρ g h',
        description: 'Fluid pressure increases linearly with depth h below the free surface.',
      },
      {
        name: 'U-Tube Gauge Pressure',
        equation: 'ΔP = ρ_m g Δh',
        description: 'Pressure difference computed from manometric liquid column deflection Δh.',
      },
      {
        name: 'Specific Gravity Relation',
        equation: 'SG = ρ_fluid / ρ_water',
        description: 'Mercury (SG 13.6) measures high pressures using compact column heights.',
      },
    ],
  },
  {
    module: 'hydrostatics',
    moduleTitle: 'Hydrostatic Forces',
    items: [
      {
        name: 'Resultant Force on Plane Surface',
        equation: 'F_R = ρ g A h̄',
        description: 'Total hydrostatic thrust equals pressure at centroid multiplied by submerged area A.',
      },
      {
        name: 'Center of Pressure Depth',
        equation: 'y_p = ȳ + I_G / (A ȳ)',
        description: 'CP always lies below CG because pressure increases linearly with depth.',
      },
      {
        name: 'Curved Surface Resultant',
        equation: 'F_R = √(F_H² + F_V²),  tan α = F_V / F_H',
        description: 'F_H acts on vertical projection; F_V equals weight of fluid above the curved arc.',
      },
    ],
  },
  {
    module: 'buoyancy',
    moduleTitle: 'Buoyancy & Stability',
    items: [
      {
        name: "Archimedes' Principle",
        equation: 'F_B = ρ g V_disp',
        description: 'Upward buoyant force equals the weight of displaced fluid acting through B.',
      },
      {
        name: 'Metacentric Height',
        equation: 'GM = BM − BG = I / V_disp − (KG − KB)',
        description: 'Stable if GM > 0 (M above G); Neutral if GM = 0; Unstable if GM < 0.',
      },
      {
        name: 'Experimental Inclining GM',
        equation: 'GM = (w · x) / (W · tan θ)',
        description: 'Determined by shifting known weight w by distance x and measuring heel angle θ.',
      },
      {
        name: 'Righting Moment',
        equation: 'M_R = W · GM · sin θ',
        description: 'Restoring torque returning the vessel upright when heeled at small angle θ.',
      },
    ],
  },
];

export interface QuizQuestion {
  id: number;
  module: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    module: 'Viscosity',
    question: 'When the temperature of a liquid (like glycerin or SAE 30 oil) increases, its dynamic viscosity:',
    options: [
      'Increases sharply due to faster molecular collisions',
      'Decreases significantly because cohesive forces weaken',
      'Remains completely constant',
      'Becomes negative above 60 °C',
    ],
    correctIndex: 1,
    explanation: 'In liquids, viscosity is dominated by intermolecular cohesion. Raising temperature weakens those cohesive bonds, reducing μ.',
  },
  {
    id: 2,
    module: 'Capillarity',
    question: 'Why does mercury exhibit capillary depression in a clean glass tube while water exhibits capillary rise?',
    options: [
      'Mercury has higher density than glass',
      'Mercury cohesion exceeds adhesion to glass (θ ≈ 140°)',
      'Water has zero surface tension at room temperature',
      'Atmospheric pressure pushes only on mercury',
    ],
    correctIndex: 1,
    explanation: 'Because cos(140°) < 0, mercury forms a convex meniscus and depresses inside the glass tube per Jurin’s Law.',
  },
  {
    id: 3,
    module: 'Compressible Flow',
    question: 'To accelerate a supersonic flow (Ma > 1) in a De Laval nozzle, the cross-sectional area must:',
    options: [
      'Converge (decrease)',
      'Remain constant',
      'Diverge (increase)',
      'Close completely at the throat',
    ],
    correctIndex: 2,
    explanation: 'From dA/A = (Ma² − 1) dV/V, when Ma > 1, a positive area change dA produces a positive velocity increase dV.',
  },
  {
    id: 4,
    module: 'Compressible Flow',
    question: 'In a choked converging-diverging nozzle, what is the Mach number exactly at the minimum throat section?',
    options: ['Ma = 0.5', 'Ma = 0.85', 'Ma = 1.0', 'Ma = 2.0'],
    correctIndex: 2,
    explanation: 'Sonic flow (Ma = 1.0) occurs at the throat when the nozzle is choked.',
  },
  {
    id: 5,
    module: 'Manometers',
    question: 'Why is mercury commonly used in U-tube manometers measuring high tank pressures?',
    options: [
      'It is transparent and cheap',
      'Its very high specific gravity (13.6) keeps column height Δh compact',
      'It wets the glass walls uniformly',
      'It compresses easily under load',
    ],
    correctIndex: 1,
    explanation: 'Since Δh = ΔP / (ρ_m g), a 13.6× higher density reduces the required tube height by 13.6×.',
  },
  {
    id: 6,
    module: 'Hydrostatic Forces',
    question: 'For a submerged vertical or inclined plane gate, where does the Center of Pressure (CP) lie relative to the Center of Gravity (CG)?',
    options: [
      'Always above CG',
      'Always directly at CG',
      'Always below CG',
      'It depends on the gate material density',
    ],
    correctIndex: 2,
    explanation: 'Hydrostatic pressure increases linearly with depth, biasing the centroid of the pressure prism downward below CG.',
  },
  {
    id: 7,
    module: 'Hydrostatic Forces',
    question: 'On a curved Tainter gate, the vertical hydrostatic force component (F_V) equals:',
    options: [
      'The weight of the fluid volume directly above the curved surface up to the free surface',
      'The atmospheric pressure times gate thickness',
      'Half of the horizontal force F_H',
      'Zero regardless of water depth',
    ],
    correctIndex: 0,
    explanation: 'Integrating vertical pressure components over the curved arc yields the exact weight of the imaginary/real fluid column above it.',
  },
  {
    id: 8,
    module: 'Buoyancy & Stability',
    question: 'A floating vessel is in STABLE equilibrium when:',
    options: [
      'Metacenter M is below Center of Gravity G (GM < 0)',
      'Metacenter M coincides with Center of Gravity G (GM = 0)',
      'Metacenter M is above Center of Gravity G (GM > 0)',
      'The keel touches the seabed',
    ],
    correctIndex: 2,
    explanation: 'When M is above G (GM > 0), buoyancy and gravity form a restoring couple that returns the heeled ship upright.',
  },
  {
    id: 9,
    module: 'Buoyancy & Stability',
    question: 'In an inclining experiment, if shifting weight w = 16 kN by distance x produces heel angle θ, experimental GM is:',
    options: [
      '(w · x) / (W · tan θ)',
      '(W · tan θ) / (w · x)',
      'w · W · sin θ',
      'ρ · g · V_disp',
    ],
    correctIndex: 0,
    explanation: 'Equating the heeling moment (w · x) to the small-angle righting moment (W · GM · tan θ) gives GM = (w · x) / (W · tan θ).',
  },
  {
    id: 10,
    module: 'Compressibility',
    question: 'How does the Bulk Modulus K of liquid water (~2.15 GPa) compare to air at atmospheric pressure (~0.10 MPa)?',
    options: [
      'Water is ~20,000 times stiffer (much less compressible) than air',
      'Air is 100 times stiffer than water',
      'Both have identical bulk modulus',
      'Water has zero bulk modulus',
    ],
    correctIndex: 0,
    explanation: 'K_water / K_air ≈ 2.15×10⁹ / 1.01×10⁵ ≈ 21,000, explaining why liquids are treated as incompressible in most fluid statics.',
  },
];
