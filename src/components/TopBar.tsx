import { BookOpen, Droplets, Gauge, Layers, Ship, Wind } from 'lucide-react';
import type { ModuleId } from '../simulation/physics';

interface TopBarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  onOpenStudyModal: () => void;
}

const MODULES: { id: ModuleId; label: string; shortLabel: string; icon: typeof Droplets }[] = [
  { id: 'properties', label: 'Fluid Properties', shortLabel: 'Properties', icon: Droplets },
  { id: 'compressible', label: 'Compressible Flow', shortLabel: 'Nozzle Flow', icon: Wind },
  { id: 'manometers', label: 'Manometers', shortLabel: 'Manometers', icon: Gauge },
  { id: 'hydrostatics', label: 'Hydrostatic Forces', shortLabel: 'Forces', icon: Layers },
  { id: 'buoyancy', label: 'Buoyancy & Stability', shortLabel: 'Stability', icon: Ship },
];

export function TopBar({ activeModule, onSelectModule, onOpenStudyModal }: TopBarProps) {
  return (
    <header className="h-14 w-full shrink-0 bg-[#0b1220] border-b border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-3 sm:gap-6 z-30">
      {/* Brand Title */}
      <div className="flex items-center gap-2.5 shrink-0 min-w-0">
        <div className="w-7 h-7 rounded-md bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
          <Droplets className="w-4 h-4" />
        </div>
        <h1 className="text-sm sm:text-[15px] font-semibold tracking-tight text-slate-100 whitespace-nowrap truncate">
          Fluid Statics Virtual Lab
        </h1>
      </div>

      {/* 5 Module Switcher Tabs */}
      <nav
        aria-label="Virtual lab modules"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1 min-w-0"
      >
        {MODULES.map((m, idx) => {
          const Icon = m.icon;
          const active = activeModule === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectModule(m.id)}
              className={`group flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">
                {idx + 1}. {m.label}
              </span>
              <span className="hidden md:inline xl:hidden">{m.label}</span>
              <span className="md:hidden">{m.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Primary Revision Action */}
      <button
        type="button"
        onClick={onOpenStudyModal}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <BookOpen className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Formula Sheet &amp; Quiz</span>
        <span className="sm:hidden">Quiz</span>
      </button>
    </header>
  );
}
