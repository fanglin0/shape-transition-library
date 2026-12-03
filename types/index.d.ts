// Type definitions for gestalt-morph 2.x

export type Range = number | [number, number];

/** Built-in shape names, parametric names like 'polygon:6', 'star:5:0.4', 'blob:3', or any registered name. */
export type ShapeName =
  | 'circle' | 'square' | 'triangle' | 'diamond' | 'star' | 'heart' | 'cross'
  | 'crescent' | 'lens' | 'blob' | 'face' | 'vase'
  | `polygon:${number}` | `star:${number}` | `star:${number}:${number}` | `blob:${number}`
  | (string & {});

/** A closed outline: [[x, y], ...], a flat [x0, y0, x1, y1, ...] array, or an SVG path string. */
export type ShapeDefinition = Array<[number, number]> | number[] | Float32Array | string | (() => Array<[number, number]> | number[] | string);

interface LayoutOptions {
  /** Size of the shape as a fraction of the smaller canvas side (half-extent). Default 0.38. */
  scale?: number;
  /** Offset from centre, as a fraction of width / height. */
  x?: number;
  y?: number;
  /** Palette index that tints every particle while this formation is active. */
  color?: number;
}

export type FormationSpec =
  | 'drift' | 'scatter' | 'clusters' | 'ring' | 'grid' | 'outline' | 'fill' | 'fate' | 'pair'
  | ({ type: 'drift' } & LayoutOptions)
  | ({ type: 'scatter'; margin?: number } & LayoutOptions)
  | ({ type: 'clusters'; groups?: number; distance?: number; density?: number; rotate?: number } & LayoutOptions)
  | ({ type: 'ring'; radius?: number } & LayoutOptions)
  | ({ type: 'grid'; pattern?: 'none' | 'columns' | 'rows' | 'checker' | 'diagonal' | 'rings'; colors?: number; margin?: number } & LayoutOptions)
  | ({ type: 'outline'; shape?: ShapeName; gaps?: number; gapSize?: number; gapOffset?: number; rotation?: number } & LayoutOptions)
  | ({ type: 'fill'; shape?: ShapeName; invert?: boolean; pad?: number; rotation?: number } & LayoutOptions)
  | ({ type: 'fate'; fraction?: number; amplitude?: number; period?: number } & LayoutOptions)
  | ({ type: 'pair'; mode?: 'flash' | 'move'; distance?: number; interval?: number } & LayoutOptions)
  | ({ type: string; [key: string]: unknown })
  | FormationFunction;

export interface FormationTarget {
  x: number;
  y: number;
  /** Palette index overriding the particle's colour. */
  color?: number;
  /** Opacity multiplier. */
  alpha?: number;
}

export interface FormationContext {
  count: number;
  width: number;
  height: number;
  rng: (() => number) & { range(min: number, max: number): number; int(n: number): number; pick<T>(arr: T[]): T };
  reducedMotion: boolean;
}

export interface FormationResult {
  /** null lets particles roam freely. */
  targets: FormationTarget[] | null;
  /** Typical neighbour distance, used by size: 'auto'. */
  spacing?: number;
  /** Seconds for particles to settle onto targets (default 1.4). */
  settle?: number;
  /** Move targets every frame. */
  animate?: (seconds: number, targets: FormationTarget[]) => void;
  /** Adjust in place when the same formation type is set again. */
  update?: (options: Record<string, unknown>) => void;
}

export type FormationFunction = (ctx: FormationContext, options: Record<string, any>) => FormationResult;

export interface FigureSpec extends Omit<LayoutOptions, 'color'> {
  shape: ShapeName;
  /** Palette index or any CSS colour. Default 0. */
  color?: number | string;
  /** Default 1. */
  alpha?: number;
}

export type Inset = number | { top?: number; right?: number; bottom?: number; left?: number };

export interface MorphOptions {
  count?: number;
  glyphs?: ShapeName | ShapeName[];
  size?: Range | 'auto';
  autoSize?: number;
  speed?: number;
  morph?: Range;
  hold?: Range;
  spin?: number;
  palette?: PaletteName | string[];
  colorCount?: number | null;
  formation?: FormationSpec;
  figure?: ShapeName | FigureSpec | null;
  opacity?: number;
  style?: 'fill' | 'stroke';
  lineWidth?: number;
  jitter?: number;
  background?: string | null;
  inset?: Inset | ((width: number, height: number) => Inset);
  transition?: number;
  density?: number;
  tempo?: number;
  seed?: number | string;
  reducedMotion?: 'auto' | boolean;
  pauseWhenHidden?: boolean;
  pixelRatio?: number;
  maxCount?: number;
}

export interface CreateOptions extends MorphOptions {
  /** Play a sequence immediately: a registered name ('gestalt', 'drift') or a sequence. */
  sequence?: string | Sequence;
  /** Run the endless drift sequence. Pass options to tune its ranges. */
  autoplay?: boolean | DriftOptions;
}

export interface Scene {
  name?: string;
  caption?: string;
  cite?: string;
  /** Milliseconds (scaled by tempo). */
  duration?: number;
  set?: MorphOptions;
  keys?: Array<{ at: number; set: MorphOptions }>;
  [key: string]: unknown;
}

export type Sequence =
  | Scene[]
  | { scenes: Scene[]; base?: MorphOptions; loop?: boolean }
  | ((index: number, rng: FormationContext['rng']) => Scene);

export interface SceneInfo {
  index: number;
  total: number;
  name?: string;
  caption?: string;
  duration?: number;
  elapsed: number;
  progress: number;
  scene: Scene;
}

export interface ParticleSnapshot {
  id: number;
  x: number;
  y: number;
  size: number;
  glyph: string;
  alpha: number;
  color: string;
}

export interface MorphEvents {
  scene: SceneInfo;
  key: SceneInfo & { key: { at: number; set: MorphOptions } };
  end: SceneInfo;
  set: MorphOptions;
  resize: { width: number; height: number };
  pause: undefined;
  resume: undefined;
  destroy: undefined;
}

export interface Morph {
  readonly canvas: HTMLCanvasElement;
  readonly options: Required<MorphOptions>;
  readonly count: number;
  readonly particles: ParticleSnapshot[];
  readonly paused: boolean;
  readonly playing: boolean;
  readonly reducedMotion: boolean;
  readonly scene: SceneInfo | null;
  set(options: MorphOptions): Morph;
  play(sequence: Sequence, options?: { loop?: boolean; start?: number }): Morph;
  stop(): Morph;
  next(): Morph;
  prev(): Morph;
  goTo(index: number): Morph;
  pause(): Morph;
  resume(): Morph;
  resize(): Morph;
  tick(dtMs?: number): Morph;
  on<K extends keyof MorphEvents>(type: K, fn: (payload: MorphEvents[K]) => void): () => void;
  off<K extends keyof MorphEvents>(type: K, fn: (payload: MorphEvents[K]) => void): void;
  destroy(): void;
}

export type PaletteName = 'ink' | 'ink-dark' | 'dusk' | 'garden' | 'mono' | 'mono-dark' | 'vivid' | (string & {});

export interface DriftOptions {
  interval?: Range;
  count?: Range;
  speed?: Range;
  glyphs?: ShapeName[];
  shapes?: ShapeName[];
  formations?: string[];
  colorCount?: Range;
}

export function createMorph(target: HTMLCanvasElement | HTMLElement | string, options?: CreateOptions): Morph;
export function registerShape(name: string, definition: ShapeDefinition): void;
export function shapeNames(): string[];
export function registerFormation(name: string, fn: FormationFunction): void;
export function formationNames(): string[];
export function registerSequence(name: string, factory: (options?: any) => Sequence): void;
export const sequences: {
  gestalt(options?: { pace?: number }): { scenes: Scene[]; base: MorphOptions; loop: boolean };
  drift(options?: DriftOptions): (index: number, rng: FormationContext['rng']) => Scene;
  [name: string]: (options?: any) => Sequence;
};
export const palettes: Record<string, string[]>;
export const defaults: Required<MorphOptions>;
export const version: string;
