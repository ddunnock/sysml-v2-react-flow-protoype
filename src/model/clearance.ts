// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Arc distances and diagram-space clipping shared by routing and label placement. */

import type { Point } from "./notation.ts";

export type Bounds = Point & Readonly<{ width: number; height: number }>;
export type Span = Readonly<{ start: number; end: number }>;
export type Run = Span & Readonly<{ from: Point; to: Point }>;

/** Expand on both axes, including the ends of text baselines. */
export function expand(box: Bounds, x: number, y = x): Bounds {
  return { x: box.x - x, y: box.y - y, width: box.width + 2 * x, height: box.height + 2 * y };
}

/** Consecutive nonempty segments with cumulative distances. */
export function runs(points: readonly Point[]): Run[] {
  let start = 0;
  const result: Run[] = [];
  for (const [index, from] of points.entries()) {
    const to = points[index + 1];
    if (!to) {
      break;
    }
    const end = start + Math.hypot(to.x - from.x, to.y - from.y);
    if (end > start) {
      result.push({ from, to, start, end });
    }
    start = end;
  }
  return result;
}

function interval(origin: number, delta: number, limits: readonly [number, number]): Span {
  const [low, high] = limits;
  if (delta === 0) {
    return origin > low && origin < high ? { start: 0, end: 1 } : { start: 1, end: 0 };
  }
  const a = (low - origin) / delta,
    b = (high - origin) / delta;
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/** Clip a segment against the open rectangle. Travel along the clearance boundary is legal. */
export function clip(run: Run, box: Bounds): Span | null {
  const { from, to, start, end } = run;
  const x = interval(from.x, to.x - from.x, [box.x, box.x + box.width]);
  const y = interval(from.y, to.y - from.y, [box.y, box.y + box.height]);
  const a = Math.max(0, x.start, y.start),
    b = Math.min(1, x.end, y.end);
  return b > a ? { start: start + (end - start) * a, end: start + (end - start) * b } : null;
}

/** Cut reserved distances out of a segment, merging overlapping reservations. */
export function freeSpans(span: Span, cuts: readonly Span[]): Span[] {
  const result: Span[] = [];
  let start = span.start;
  for (const cut of cuts.toSorted((a, b) => a.start - b.start)) {
    if (cut.start >= span.end) {
      break;
    }
    if (cut.start > start) {
      result.push({ start, end: cut.start });
    }
    start = Math.max(start, cut.end);
  }
  if (start < span.end) {
    result.push({ start, end: span.end });
  }
  return result;
}
