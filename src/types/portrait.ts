export type RenderMode = 'ascii' | 'halftone' | 'binary' | 'blocks' | 'relief3d';

export type ColorTintId = 'white' | 'amber' | 'cyan' | 'matrix' | 'natural';

export interface ColorTintOption {
  id: ColorTintId;
  label: string;
  primaryRgb: [number, number, number];
  highlightRgb: [number, number, number];
  swatchHex: string;
}

export interface PortraitSettings {
  mode: RenderMode;
  contrast: number;
  brightness: number;
  gamma: number;
  cellSize: number;
  clarity: number;
  tint: ColorTintId;
  customText: string;
  customNumbers: string;
}

export interface PointerState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  active: boolean;
  strength: number;
  speed: number;
}
