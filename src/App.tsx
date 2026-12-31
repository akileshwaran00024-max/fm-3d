import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_LAB_STATE,
  type LabState,
  type ModuleId,
} from './simulation/physics';
import { TopBar } from './components/TopBar';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';
import { ControlPanel } from './components/ControlPanel';
import { CameraControlsBar } from './components/CameraControlsBar';
import { FormulaQuizModal } from './components/FormulaQuizModal';

export default function App() {
  const [state, setState] = useState<LabState>(DEFAULT_LAB_STATE);
  const [panelCollapsed, setPanelCollapsed] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 1024,
  );
  const [quizOpen, setQuizOpen] = useState(false);
  const viewportRef = useRef<Viewport3DHandle>(null);

  const handleUpdate = useCallback((patch: Partial<LabState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectModule = useCallback((id: ModuleId) => {
    setState((prev) => ({ ...prev, activeModule: id }));
  }, []);

  const handleResetView = useCallback(() => {
    viewportRef.current?.resetView();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'Escape' && quizOpen) {
        setQuizOpen(false);
      } else if (e.key === ' ' && !quizOpen) {
        e.preventDefault();
        setState((prev) => ({ ...prev, playing: !prev.playing }));
      } else if (e.key.toLowerCase() === 'r' && !quizOpen) {
        viewportRef.current?.resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quizOpen]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0f172a] text-slate-100 overflow-hidden">
      <TopBar
        activeModule={state.activeModule}
        onSelectModule={handleSelectModule}
        onOpenStudyModal={() => setQuizOpen(true)}
      />

      <main className="relative flex-1 flex min-h-0 w-full overflow-hidden">
        <Viewport3D ref={viewportRef} state={state} />

        <ControlPanel
          state={state}
          collapsed={panelCollapsed}
          onToggleCollapse={() => setPanelCollapsed((c) => !c)}
          onUpdate={handleUpdate}
        />

        <CameraControlsBar
          state={state}
          onUpdate={handleUpdate}
          onResetView={handleResetView}
        />
      </main>

      <FormulaQuizModal open={quizOpen} onClose={() => setQuizOpen(false)} />
    </div>
  );
}
