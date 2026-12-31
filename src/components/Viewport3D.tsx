import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import type { LabState } from '../simulation/physics';
import { FluidLabEngine } from '../simulation/engine';
import type { ProjectedLabel } from '../simulation/types';

export interface Viewport3DHandle {
  resetView: () => void;
}

interface Viewport3DProps {
  state: LabState;
}

const ACCENT_STYLES: Record<ProjectedLabel['accent'], string> = {
  cyan: 'border-cyan-500/50 text-cyan-200',
  amber: 'border-amber-500/50 text-amber-200',
  emerald: 'border-emerald-500/50 text-emerald-200',
  rose: 'border-rose-500/50 text-rose-200',
  slate: 'border-slate-500/50 text-slate-200',
};

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D({ state }, ref) {
    const mountRef = useRef<HTMLDivElement>(null);
    const stateRef = useRef<LabState>(state);
    const engineRef = useRef<FluidLabEngine | null>(null);
    const [labels, setLabels] = useState<ProjectedLabel[]>([]);
    const [webglFailed, setWebglFailed] = useState(false);

    stateRef.current = state;

    useImperativeHandle(ref, () => ({
      resetView() {
        engineRef.current?.resetView();
      },
    }));

    useEffect(() => {
      if (!mountRef.current) return;
      const engine = new FluidLabEngine(
        mountRef.current,
        () => stateRef.current,
        {
          onLabelsUpdate: (nextLabels) => setLabels(nextLabels),
          onWebGLUnsupported: () => setWebglFailed(true),
        },
      );
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    }, []);

    return (
      <div className="relative flex-1 h-full w-full bg-[#0b1220] overflow-hidden select-none">
        {/* Isolated Three.js WebGL Mount */}
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Projected 3D HTML Labels */}
        {state.showLabels && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {labels.map(
              (lbl) =>
                lbl.visible && (
                  <div
                    key={lbl.id}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded bg-[#0f172a]/90 border ${ACCENT_STYLES[lbl.accent]} shadow-md whitespace-nowrap`}
                    style={{
                      transform: `translate(${lbl.x}px, ${lbl.y}px) translate(-50%, -50%)`,
                    }}
                  >
                    <div className="text-[11px] font-semibold leading-tight tracking-tight">
                      {lbl.text}
                    </div>
                    {lbl.subtext && (
                      <div className="text-[10px] font-mono text-slate-300 leading-tight mt-0.5 tabular-nums">
                        {lbl.subtext}
                      </div>
                    )}
                  </div>
                ),
            )}
          </div>
        )}

        {/* Quiet navigation hint in bottom center-left above bar on wide screens */}
        <div className="pointer-events-none hidden lg:block absolute top-3 left-4 text-[11px] text-slate-400">
          Drag to orbit · Scroll to zoom · Right-drag to pan
        </div>

        {/* WebGL Fallback */}
        {webglFailed && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0f172a] p-6 text-center">
            <div className="max-w-sm border border-slate-700 rounded-lg p-6 bg-slate-900">
              <h2 className="text-base font-semibold text-slate-100">
                3D WebGL viewport unavailable
              </h2>
              <p className="text-sm text-slate-400 mt-2">
                Your browser or graphics environment has WebGL disabled. Enable hardware acceleration to interact with the 3D virtual lab models.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
