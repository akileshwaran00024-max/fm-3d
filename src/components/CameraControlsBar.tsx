import {
  Box,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Tag,
} from 'lucide-react';
import type { LabState } from '../simulation/physics';

interface CameraControlsBarProps {
  state: LabState;
  onUpdate: (patch: Partial<LabState>) => void;
  onResetView: () => void;
}

export function CameraControlsBar({
  state,
  onUpdate,
  onResetView,
}: CameraControlsBarProps) {
  return (
    <div
      className="fixed bottom-4 left-4 z-20 flex flex-wrap items-center gap-1 p-1.5 rounded-lg bg-[#0f172a]/95 border border-slate-700/80 shadow-xl"
      role="toolbar"
      aria-label="3D camera and simulation controls"
    >
      <button
        type="button"
        onClick={() => onUpdate({ playing: !state.playing })}
        title={state.playing ? 'Pause simulation' : 'Play simulation'}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          state.playing
            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
            : 'text-slate-300 hover:bg-slate-800 border border-transparent'
        }`}
      >
        {state.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{state.playing ? 'Pause' : 'Play'}</span>
      </button>

      <div className="w-px h-5 bg-slate-700/70 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={() => onUpdate({ autoOrbit: !state.autoOrbit })}
        title="Toggle automatic camera orbit"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          state.autoOrbit
            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
            : 'text-slate-300 hover:bg-slate-800 border border-transparent'
        }`}
      >
        <Orbit className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Orbit</span>
      </button>

      <button
        type="button"
        onClick={onResetView}
        title="Reset camera angle"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Reset View</span>
      </button>

      <div className="w-px h-5 bg-slate-700/70 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={() => onUpdate({ wireframe: !state.wireframe })}
        title="Toggle wireframe view"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          state.wireframe
            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
            : 'text-slate-300 hover:bg-slate-800 border border-transparent'
        }`}
      >
        <Box className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Wireframe</span>
      </button>

      <button
        type="button"
        onClick={() => onUpdate({ cutaway: !state.cutaway })}
        title="Toggle cutaway shell"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          state.cutaway
            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
            : 'text-slate-300 hover:bg-slate-800 border border-transparent'
        }`}
      >
        <Scissors className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Cutaway</span>
      </button>

      <button
        type="button"
        onClick={() => onUpdate({ showLabels: !state.showLabels })}
        title="Toggle floating 3D annotations"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          state.showLabels
            ? 'bg-slate-700 text-slate-100 border border-slate-600'
            : 'text-slate-400 hover:bg-slate-800 border border-transparent'
        }`}
      >
        <Tag className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">Labels</span>
      </button>
    </div>
  );
}
