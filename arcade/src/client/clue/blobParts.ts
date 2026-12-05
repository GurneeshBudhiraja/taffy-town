// The clue-givers: little peeking creatures, drawn as SVG. This file is plain strings and
// numbers (no React) so the inline feed card can draw the same characters cheaply.
import { hashString } from '../../shared/core';

export const INK = '#17102e';
export const BLOB_COLORS = ['#ff5d4d', '#ffcb3d', '#37d6a0', '#58c7ff', '#ff8cc6', '#b79cff', '#ff9a3d'] as const;

export type BlobShape = { body: string; eyeY: number; eyeDx: number; top: number };

// Each body is a dome cut off at the bottom (y = 104), inside a 120 x 104 box.
export const BLOB_SHAPES: readonly BlobShape[] = [
  { body: 'M14 104V58C14 30 34 14 60 14s46 16 46 44v46z', eyeY: 52, eyeDx: 16, top: 14 }, // round
  { body: 'M24 104V48C24 22 40 6 60 6s36 16 36 42v56z', eyeY: 46, eyeDx: 13, top: 6 }, // tall
  { body: 'M8 104V66C8 42 30 28 60 28s52 14 52 38v38z', eyeY: 60, eyeDx: 19, top: 28 }, // wide
  { body: 'M16 104V42c0-16 10-24 26-24h36c16 0 26 8 26 24v62z', eyeY: 52, eyeDx: 17, top: 18 }, // boxy
  { body: 'M14 104V60c0-12 4-22 12-30l-4-16 18 8c6-3 13-4 20-4s14 1 20 4l18-8-4 16c8 8 12 18 12 30v44z', eyeY: 56, eyeDx: 16, top: 18 }, // pointy ears
];

export type Topper = 'none' | 'tuft' | 'antenna' | 'sprout';
export const TOPPERS: readonly Topper[] = ['none', 'tuft', 'antenna', 'sprout', 'none'];

export type BlobLook = { color: string; shape: BlobShape; topper: Topper; shapeIndex: number };

export const lookFor = (seed: string): BlobLook => {
  const h = hashString(`blob:${seed}`);
  const shapeIndex = h % BLOB_SHAPES.length;
  return {
    color: BLOB_COLORS[(h >>> 4) % BLOB_COLORS.length]!,
    shape: BLOB_SHAPES[shapeIndex]!,
    shapeIndex,
    topper: shapeIndex === 4 ? 'none' : TOPPERS[(h >>> 9) % TOPPERS.length]!,
  };
};

/** The world's least convincing disguise. Centred on x = 60; `y` is the eye line. */
export const disguisePaths = (y: number, dx: number) => ({
  lensL: { cx: 60 - dx, cy: y, r: 13.5 },
  lensR: { cx: 60 + dx, cy: y, r: 13.5 },
  bridge: `M${60 - dx + 13} ${y - 3}q${dx - 13} -6 ${2 * (dx - 13)} 0`,
  brows: `M${60 - dx - 12} ${y - 17}q12 -8 24 -1M${60 + dx - 12} ${y - 18}q12 -7 24 1`,
  nose: { cx: 60, cy: y + 10, rx: 7.5, ry: 10 },
  tache: `M60 ${y + 19}c-5 9-20 10-25 1 9 2 18-2 25-7 7 5 16 9 25 7-5 9-20 8-25-1z`,
});
