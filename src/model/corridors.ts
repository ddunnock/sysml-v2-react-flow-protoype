// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Separate shared orthogonal runs without moving either endpoint or crossing a blocked area. */
import { clip, expand, runs, type Bounds, type Run } from "./clearance.ts";
import type { Point } from "./notation.ts";
import { envelope } from "./spatial.ts";

type Nearby = (area: Bounds) => readonly Bounds[];
export type Corridor = Readonly<{ spacing: number; nearby: Nearby }>;

export function clearPath(points: readonly Point[], nearby: Nearby): boolean {
  return (
    points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    runs(points).every(
      (run) =>
        (run.from.x === run.to.x || run.from.y === run.to.y) &&
        !nearby(envelope(run.from, run.to)).some((b) => clip(run, b)),
    )
  );
}

type Local = { spacing: number; boxes: readonly Bounds[] };
function overlap(run: Run, lanes: Local): number {
  const box = envelope(run.from, run.to);
  const horizontal = box.height === 0;
  const axis = horizontal ? "x" : "y",
    cross = horizontal ? "y" : "x";
  const length = horizontal ? "width" : "height";
  let total = 0;
  for (const lane of lanes.boxes) {
    if (!lane[length] || Math.abs(lane[cross] - box[cross]) >= lanes.spacing - 0.00001) {
      continue;
    }
    const shared =
      Math.min(box[axis] + box[length], lane[axis] + lane[length]) -
      Math.max(box[axis], lane[axis]);
    total += Math.max(0, shared);
  }
  return total;
}

function shift(points: readonly Point[], i: number, by: number): Point[] {
  const a = points[i],
    b = points[i + 1];
  if (!a || !b) {
    return [];
  }
  const axis = a.x === b.x ? "x" : "y";
  return [
    ...points.slice(0, i === 0 ? 1 : i),
    { ...a, [axis]: a[axis] + by },
    { ...b, [axis]: b[axis] + by },
    ...points.slice(i + 2 === points.length ? i + 1 : i + 2),
  ];
}

/** Prefer earlier wires. Only accept a change when it reduces the shared length. */
function improve(
  points: readonly Point[],
  lanes: Local,
  valid: (path: readonly Point[]) => boolean,
): readonly Point[] {
  const legs = runs(points);
  const scores = legs.map((leg) => overlap(leg, lanes));
  let best = scores.reduce((a, b) => a + b, 0);
  if (!best) {
    return points;
  }
  let result = points;
  for (const [i, score] of scores.entries()) {
    if (!score) {
      continue;
    }
    for (const step of [-1, 1, -2, 2, -3, 3, -4, 4]) {
      const candidate = shift(points, i, step * lanes.spacing);
      const cost = runs(candidate).reduce((sum, leg) => sum + overlap(leg, lanes), 0);
      if (cost < best && valid(candidate)) {
        result = candidate;
        best = cost;
      }
      if (!best) {
        return result;
      }
    }
  }
  return result;
}

/** Move the trunk and then its two approaches. Bound the work even in congested channels. */
export function separate(
  points: readonly Point[],
  lanes: Corridor,
  valid: (path: readonly Point[]) => boolean,
): readonly Point[] {
  const start = points[0];
  if (!start) {
    return points;
  }
  let x = start.x,
    y = start.y,
    right = x,
    bottom = y;
  for (const p of points) {
    x = Math.min(x, p.x);
    y = Math.min(y, p.y);
    right = Math.max(right, p.x);
    bottom = Math.max(bottom, p.y);
  }
  // Three moves of four spacings, plus one spacing for the clearance test.
  const boxes = lanes.nearby(
    expand({ x, y, width: right - x, height: bottom - y }, 13 * lanes.spacing),
  );
  if (!boxes.length) {
    return points;
  }
  const local = { boxes, spacing: lanes.spacing };
  let current = points;
  for (let i = 0; i < 3; i++) {
    const next = improve(current, local, valid);
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}
