import * as THREE from 'three';
import type { LabState } from './physics';

export interface LabelAnchor {
  id: string;
  text: string;
  subtext?: string;
  position: THREE.Vector3;
  accent?: 'cyan' | 'amber' | 'emerald' | 'rose' | 'slate';
  visible?: boolean;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface ProjectedLabel {
  id: string;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  visible: boolean;
  accent: 'cyan' | 'amber' | 'emerald' | 'rose' | 'slate';
}

export interface LabModuleInstance {
  group: THREE.Group;
  labels: LabelAnchor[];
  defaultCamera: CameraPreset;
  update: (state: LabState, dt: number, elapsed: number) => void;
  dispose: () => void;
}
