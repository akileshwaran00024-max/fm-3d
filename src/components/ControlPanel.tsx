import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MinusCircle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  computeBuoyancyStability,
  computeCompressibleFlow,
  computeFluidProperties,
  computeHydrostaticForces,
  computeManometerState,
  FLUID_SPECS,
  MANOMETER_FLUIDS,
  type FluidKey,
  type GateMode,
  type LabState,
  type ManometerFluidKey,
  type ManometerType,
} from '../simulation/physics';

interface ControlPanelProps {
  state: LabState;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onUpdate: (patch: Partial<LabState>) => void;
}

function ReadoutRow({
  label,
  value,
  accent = 'text-slate-100',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80 last:border-b-0">
      <span className="text-xs text-slate-400">{label}</span>
      <span className={`text-xs font-mono font-medium tabular-nums ${accent}`}>
        {value}
      </span>
    </div>
  );
}

function FormulaBox({
  title,
  equation,
  result,
}: {
  title: string;
  equation: string;
  result?: string;
}) {
  return (
    <div className="py-2.5 border-b border-slate-800 last:border-b-0">
      <div className="text-[11px] font-medium text-slate-400">{title}</div>
      <div className="mt-1 math-expr text-[14px] text-cyan-200">{equation}</div>
      {result && (
        <div className="mt-1 text-[11px] font-mono text-amber-300 tabular-nums">
          {result}
        </div>
      )}
    </div>
  );
}

function SliderField({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  amber,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  amber?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-200">
          {label}
        </label>
        <span className="text-xs font-mono text-cyan-300 tabular-nums">
          {displayValue}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`lab-slider ${amber ? 'amber-slider' : ''}`}
      />
    </div>
  );
}

export function ControlPanel({
  state,
  collapsed,
  onToggleCollapse,
  onUpdate,
}: ControlPanelProps) {
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label="Expand controls and formula panel"
        className="fixed top-[72px] right-4 z-20 flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0f172a]/95 border border-slate-700 text-slate-100 hover:border-cyan-500/60 text-xs font-medium shadow-lg transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4 text-cyan-400" />
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Controls</span>
      </button>
    );
  }

  return (
    <aside className="fixed lg:relative top-14 lg:top-0 right-0 bottom-0 z-20 w-[320px] sm:w-[340px] max-w-[92vw] shrink-0 bg-[#0f172a]/97 border-l border-slate-800 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
          <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
          <span>Controls &amp; Live Formulas</span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Collapse controls panel"
          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto lab-scroll px-4 py-4 space-y-5 pb-20 lg:pb-6">
        {state.activeModule === 'properties' && (() => {
          const calc = computeFluidProperties(
            state.fluid,
            state.temperatureC,
            state.tubeDiameterMm,
            state.pistonPressureMPa,
          );
          return (
            <>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Fluid Properties Lab
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Compare viscosity, Jurin capillarity, and bulk modulus simultaneously.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="fluid-select" className="text-xs font-medium text-slate-200">
                    Test fluid (viscosity &amp; liquid piston)
                  </label>
                  <select
                    id="fluid-select"
                    value={state.fluid}
                    onChange={(e) => onUpdate({ fluid: e.target.value as FluidKey })}
                    className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {Object.values(FLUID_SPECS).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} (μ₂₀ = {f.mu20} Pa·s)
                      </option>
                    ))}
                  </select>
                </div>

                <SliderField
                  id="temp-slider"
                  label="Fluid temperature (T)"
                  value={state.temperatureC}
                  min={5}
                  max={80}
                  step={1}
                  displayValue={`${state.temperatureC} °C`}
                  amber
                  onChange={(v) => onUpdate({ temperatureC: v })}
                />

                <SliderField
                  id="cap-diam-slider"
                  label="Capillary tube diameter (d)"
                  value={state.tubeDiameterMm}
                  min={1.0}
                  max={12.0}
                  step={0.2}
                  displayValue={`${state.tubeDiameterMm.toFixed(1)} mm`}
                  onChange={(v) => onUpdate({ tubeDiameterMm: v })}
                />

                <SliderField
                  id="piston-press-slider"
                  label="Piston pressure (ΔP)"
                  value={state.pistonPressureMPa}
                  min={0.1}
                  max={25}
                  step={0.5}
                  displayValue={`${state.pistonPressureMPa.toFixed(1)} MPa`}
                  amber
                  onChange={(v) => onUpdate({ pistonPressureMPa: v })}
                />
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-2">Live Readouts</h3>
                <ReadoutRow label="Dynamic viscosity (μ)" value={`${calc.mu.toFixed(3)} Pa·s`} accent="text-cyan-300" />
                <ReadoutRow label="Shear stress (τ)" value={`${calc.shearStress.toFixed(2)} Pa`} />
                <ReadoutRow label="Water capillary rise" value={`+${calc.waterRiseMm.toFixed(1)} mm`} accent="text-cyan-300" />
                <ReadoutRow label="Mercury depression" value={`${calc.mercuryDepMm.toFixed(1)} mm`} accent="text-amber-300" />
                <ReadoutRow label="Liquid ΔV / V" value={`−${calc.liquidVolStrainPct.toFixed(3)} %`} />
                <ReadoutRow label="Gas volume ratio" value={`${(calc.gasCompressionRatio * 100).toFixed(1)} %`} accent="text-amber-300" />
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-1">Governing Formulas</h3>
                <FormulaBox
                  title="Newton's Law of Viscosity"
                  equation="τ = μ · (du / dy)"
                  result={`τ = ${calc.shearStress.toFixed(2)} Pa`}
                />
                <FormulaBox
                  title="Jurin's Law (Capillary Rise / Depression)"
                  equation="h = (4 σ cos θ) / (ρ g d)"
                  result={`d = ${state.tubeDiameterMm.toFixed(1)} mm → Water +${calc.waterRiseMm.toFixed(1)} mm`}
                />
                <FormulaBox
                  title="Bulk Modulus of Elasticity"
                  equation="K = − ΔP / (ΔV / V)"
                  result={`Liquid K = ${calc.liquidBulkGPa.toFixed(2)} GPa · Gas K ≈ ${calc.gasBulkMPa.toFixed(2)} MPa`}
                />
              </div>
            </>
          );
        })()}

        {state.activeModule === 'compressible' && (() => {
          const calc = computeCompressibleFlow(state.machTarget);
          const regimeColor =
            calc.regime === 'Subsonic'
              ? 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10'
              : calc.regime === 'Sonic (Choked)'
                ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
                : 'text-rose-300 border-rose-500/40 bg-rose-500/10';
          return (
            <>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  De Laval Nozzle Flow
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Sweep exit Mach number from subsonic through choked sonic throat to supersonic shock waves.
                </p>
              </div>

              <div className={`flex items-center justify-between px-3 py-2 rounded-md border ${regimeColor}`}>
                <span className="text-xs font-medium">Flow Regime</span>
                <span className="text-xs font-semibold">{calc.regime}</span>
              </div>

              <div className="space-y-4">
                <SliderField
                  id="mach-slider"
                  label="Exit Mach number (Ma)"
                  value={state.machTarget}
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  displayValue={`Ma ${state.machTarget.toFixed(2)}`}
                  amber={state.machTarget >= 1.0}
                  onChange={(v) => onUpdate({ machTarget: v })}
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: 'Subsonic', val: 0.65 },
                    { label: 'Sonic', val: 1.0 },
                    { label: 'Supersonic', val: 1.85 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onUpdate({ machTarget: preset.val })}
                      className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-2">Isentropic Readouts (γ = 1.4)</h3>
                <ReadoutRow label="Pressure ratio (P / P₀)" value={calc.pressureRatio.toFixed(4)} accent="text-cyan-300" />
                <ReadoutRow label="Density ratio (ρ / ρ₀)" value={calc.densityRatio.toFixed(4)} accent="text-cyan-300" />
                <ReadoutRow label="Temperature ratio (T / T₀)" value={calc.tempRatio.toFixed(4)} />
                <ReadoutRow label="Area ratio (A / A*)" value={calc.areaRatio.toFixed(3)} accent="text-amber-300" />
                <ReadoutRow
                  label="Normal shock jump (P₂ / P₁)"
                  value={calc.hasShock ? `${calc.shockPressureJump.toFixed(2)}×` : 'None'}
                  accent={calc.hasShock ? 'text-rose-300' : 'text-slate-400'}
                />
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-1">Governing Formulas</h3>
                <FormulaBox
                  title="Isentropic Pressure Ratio"
                  equation="P / P₀ = [1 + (γ − 1)/2 · Ma²]^(−γ/(γ−1))"
                  result={`= ${calc.pressureRatio.toFixed(4)}`}
                />
                <FormulaBox
                  title="Area–Velocity Relation"
                  equation="dA / A = (Ma² − 1) · (dV / V)"
                  result={
                    state.machTarget < 1
                      ? 'Ma < 1: Accelerates in converging section'
                      : 'Ma > 1: Accelerates in diverging diffuser'
                  }
                />
              </div>
            </>
          );
        })()}

        {state.activeModule === 'manometers' && (() => {
          const calc = computeManometerState(
            state.manometerType,
            state.tankPressureKPa,
            state.tankFluid,
            state.manometerFluid,
          );
          return (
            <>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Fluid Statics &amp; Manometers
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Observe the tank hydrostatic pressure prism and switch manometer instruments.
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-200">Manometer type</span>
                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-md border border-slate-800">
                  {(
                    [
                      { id: 'piezometer', label: 'Piezometer' },
                      { id: 'u-tube', label: 'U-Tube' },
                      { id: 'differential', label: 'Differential' },
                    ] as { id: ManometerType; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdate({ manometerType: item.id })}
                      className={`px-1.5 py-1.5 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        state.manometerType === item.id
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'text-slate-400 hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <SliderField
                  id="tank-press-slider"
                  label="Tank A gauge pressure (P_A)"
                  value={state.tankPressureKPa}
                  min={-20}
                  max={120}
                  step={1}
                  displayValue={`${state.tankPressureKPa} kPa`}
                  amber
                  onChange={(v) => onUpdate({ tankPressureKPa: v })}
                />

                <div className="space-y-1.5">
                  <label htmlFor="tank-fluid-select" className="text-xs font-medium text-slate-200">
                    Tank liquid
                  </label>
                  <select
                    id="tank-fluid-select"
                    value={state.tankFluid}
                    onChange={(e) => onUpdate({ tankFluid: e.target.value as ManometerFluidKey })}
                    className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {Object.values(MANOMETER_FLUIDS).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                {state.manometerType !== 'piezometer' && (
                  <div className="space-y-1.5">
                    <label htmlFor="mano-fluid-select" className="text-xs font-medium text-slate-200">
                      Manometer fluid (ρ_m)
                    </label>
                    <select
                      id="mano-fluid-select"
                      value={state.manometerFluid}
                      onChange={(e) =>
                        onUpdate({ manometerFluid: e.target.value as ManometerFluidKey })
                      }
                      className="w-full rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                    >
                      {Object.values(MANOMETER_FLUIDS).map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-2">Live Readouts</h3>
                <ReadoutRow label="Deflection (Δh)" value={`${calc.effectiveDeltaH.toFixed(3)} m`} accent="text-cyan-300" />
                <ReadoutRow label="Gauge ΔP" value={`${calc.effectivePressureKPa.toFixed(1)} kPa`} accent="text-amber-300" />
                <ReadoutRow label="Tank bottom pressure" value={`${calc.bottomHydrostaticKPa.toFixed(1)} kPa`} />
                {state.manometerType === 'differential' && (
                  <ReadoutRow label="Ref Tank B (fixed)" value={`${calc.refTankPressureKPa} kPa`} accent="text-emerald-300" />
                )}
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-1">Governing Formulas</h3>
                <FormulaBox
                  title="Hydrostatic Pressure Prism"
                  equation="P = P₀ + ρ g h"
                  result={`Bottom = ${calc.bottomHydrostaticKPa.toFixed(1)} kPa`}
                />
                <FormulaBox
                  title="Manometer Column Equation"
                  equation="ΔP = ρ_m g Δh"
                  result={`${calc.manoFluid.density} × 9.81 × ${calc.effectiveDeltaH.toFixed(3)} = ${calc.effectivePressureKPa.toFixed(1)} kPa`}
                />
              </div>
            </>
          );
        })()}

        {state.activeModule === 'hydrostatics' && (() => {
          const calc = computeHydrostaticForces(
            state.gateMode,
            state.waterDepthM,
            state.gateAngleDeg,
          );
          return (
            <>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Hydrostatic Forces on Gates
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Inspect pressure distribution, CG vs CP, and resultant vectors on plane and curved gates.
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-200">Gate geometry</span>
                <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-md border border-slate-800">
                  {(
                    [
                      { id: 'plane', label: 'Plane Sluice Gate' },
                      { id: 'curved', label: 'Curved Tainter' },
                    ] as { id: GateMode; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdate({ gateMode: item.id })}
                      className={`px-2 py-1.5 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        state.gateMode === item.id
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'text-slate-400 hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <SliderField
                  id="depth-slider"
                  label="Water depth (H)"
                  value={state.waterDepthM}
                  min={1.2}
                  max={4.5}
                  step={0.1}
                  displayValue={`${state.waterDepthM.toFixed(1)} m`}
                  onChange={(v) => onUpdate({ waterDepthM: v })}
                />

                {state.gateMode === 'plane' && (
                  <SliderField
                    id="angle-slider"
                    label="Gate inclination angle (θ)"
                    value={state.gateAngleDeg}
                    min={35}
                    max={90}
                    step={1}
                    displayValue={`${state.gateAngleDeg}°`}
                    amber
                    onChange={(v) => onUpdate({ gateAngleDeg: v })}
                  />
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.showForceVectors}
                      onChange={(e) => onUpdate({ showForceVectors: e.target.checked })}
                      className="rounded accent-cyan-500"
                    />
                    Show resultant force vectors
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.showPressureWedge}
                      onChange={(e) => onUpdate({ showPressureWedge: e.target.checked })}
                      className="rounded accent-amber-500"
                    />
                    Show pressure wedge / normal arrows
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-2">Live Readouts (b = 2 m)</h3>
                {state.gateMode === 'plane' ? (
                  <>
                    <ReadoutRow label="Resultant force (F_R)" value={`${calc.F_R_plane_kN.toFixed(1)} kN`} accent="text-rose-300" />
                    <ReadoutRow label="Centroid depth (h̄)" value={`${calc.hBar.toFixed(2)} m`} accent="text-amber-300" />
                    <ReadoutRow label="Center of pressure (h_p)" value={`${calc.hP.toFixed(2)} m`} accent="text-rose-300" />
                    <ReadoutRow label="Submerged area (A)" value={`${calc.areaM2.toFixed(2)} m²`} />
                    <ReadoutRow label="CP shift below CG" value={`${calc.eccentricityM.toFixed(2)} m`} />
                  </>
                ) : (
                  <>
                    <ReadoutRow label="Horizontal force (F_H)" value={`${calc.F_H_kN.toFixed(1)} kN`} accent="text-cyan-300" />
                    <ReadoutRow label="Vertical force (F_V)" value={`${calc.F_V_kN.toFixed(1)} kN`} accent="text-amber-300" />
                    <ReadoutRow label="Resultant force (F_R)" value={`${calc.F_R_curved_kN.toFixed(1)} kN`} accent="text-emerald-300" />
                    <ReadoutRow label="Line of action (α)" value={`${calc.resultantAngleDeg.toFixed(1)}°`} />
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-1">Governing Formulas</h3>
                {state.gateMode === 'plane' ? (
                  <>
                    <FormulaBox
                      title="Hydrostatic Thrust"
                      equation="F_R = ρ g A h̄"
                      result={`F_R = ${calc.F_R_plane_kN.toFixed(1)} kN`}
                    />
                    <FormulaBox
                      title="Center of Pressure"
                      equation="y_p = ȳ + I_G / (A ȳ)"
                      result={`h_p = ${calc.hP.toFixed(2)} m (> h̄ = ${calc.hBar.toFixed(2)} m)`}
                    />
                  </>
                ) : (
                  <FormulaBox
                    title="Curved Gate Resultant"
                    equation="F_R = √(F_H² + F_V²)"
                    result={`√(${calc.F_H_kN.toFixed(1)}² + ${calc.F_V_kN.toFixed(1)}²) = ${calc.F_R_curved_kN.toFixed(1)} kN`}
                  />
                )}
              </div>
            </>
          );
        })()}

        {state.activeModule === 'buoyancy' && (() => {
          const calc = computeBuoyancyStability(state.weightOffsetM, state.cogHeightM);
          const badgeStyle =
            calc.stability === 'Stable'
              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
              : calc.stability === 'Neutral'
                ? 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                : 'border-rose-500/40 bg-rose-500/12 text-rose-300';
          const StatusIcon =
            calc.stability === 'Stable'
              ? CheckCircle2
              : calc.stability === 'Neutral'
                ? MinusCircle
                : AlertTriangle;

          return (
            <>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Buoyancy &amp; Metacentric Height
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Perform a virtual inclining test by sliding deck weight w and adjusting KG.
                </p>
              </div>

              <div className={`flex items-center justify-between px-3 py-2 rounded-md border ${badgeStyle}`}>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <StatusIcon className="w-4 h-4 shrink-0" />
                  <span>{calc.stability} Equilibrium</span>
                </div>
                <span className="text-xs font-mono tabular-nums">
                  GM = {calc.GM >= 0 ? '+' : ''}
                  {calc.GM.toFixed(2)} m
                </span>
              </div>

              <div className="space-y-4">
                <SliderField
                  id="weight-offset-slider"
                  label="Movable weight offset (x)"
                  value={state.weightOffsetM}
                  min={-1.6}
                  max={1.6}
                  step={0.05}
                  displayValue={`${state.weightOffsetM >= 0 ? '+' : ''}${state.weightOffsetM.toFixed(2)} m`}
                  amber
                  onChange={(v) => onUpdate({ weightOffsetM: v })}
                />

                <SliderField
                  id="cog-height-slider"
                  label="Center of gravity height (KG)"
                  value={state.cogHeightM}
                  min={0.65}
                  max={1.95}
                  step={0.05}
                  displayValue={`${state.cogHeightM.toFixed(2)} m`}
                  onChange={(v) => onUpdate({ cogHeightM: v })}
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: 'Stable', kg: 0.9 },
                    { label: 'Neutral', kg: Number(calc.KM.toFixed(2)) },
                    { label: 'Unstable', kg: 1.75 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => onUpdate({ cogHeightM: p.kg })}
                      className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-2">Stability Readouts</h3>
                <ReadoutRow label="Heel angle (θ)" value={`${calc.heelAngleDeg.toFixed(1)}°`} accent="text-amber-300" />
                <ReadoutRow label="Buoyant force (F_B)" value={`${calc.buoyancyForceKN.toFixed(1)} kN`} accent="text-cyan-300" />
                <ReadoutRow label="Metacentric radius (BM)" value={`${calc.BM.toFixed(2)} m`} />
                <ReadoutRow label="KM above keel" value={`${calc.KM.toFixed(2)} m`} />
                <ReadoutRow label="Righting moment" value={`${calc.restoringMomentKNm.toFixed(1)} kN·m`} accent={calc.restoringMomentKNm >= 0 ? 'text-emerald-300' : 'text-rose-300'} />
              </div>

              <div className="pt-3 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-300 mb-1">Live Formula Calculations</h3>
                <FormulaBox
                  title="Archimedes' Buoyant Force"
                  equation="F_B = ρ g V_disp"
                  result={`= ${calc.buoyancyForceKN.toFixed(1)} kN (V = ${calc.displacedVolM3.toFixed(1)} m³)`}
                />
                <FormulaBox
                  title="Theoretical Metacentric Height"
                  equation="GM = BM − BG"
                  result={`${calc.BM.toFixed(2)} − ${calc.BG.toFixed(2)} = ${calc.GM >= 0 ? '+' : ''}${calc.GM.toFixed(2)} m`}
                />
                <FormulaBox
                  title="Experimental Inclining GM"
                  equation="GM = (w · x) / (W · tan θ)"
                  result={`= ${calc.expGM.toFixed(2)} m`}
                />
                <FormulaBox
                  title="Restoring Moment"
                  equation="M_R = W · GM · sin θ"
                  result={`= ${calc.restoringMomentKNm.toFixed(1)} kN·m`}
                />
              </div>
            </>
          );
        })()}
      </div>
    </aside>
  );
}
