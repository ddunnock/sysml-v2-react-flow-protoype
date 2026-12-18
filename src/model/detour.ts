// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Orthogonal shortest paths on obstacle boundaries, with a cost for each bend. */

import { clip, expand, type Bounds } from "./clearance.ts";
import type { Point } from "./notation.ts";
import { envelope } from "./spatial.ts";
type Axis = "x" | "y";
type Step = Readonly<{ at: Point; axis: Axis; cost: number; score: number; previous?: Step }>;
type Grid = Readonly<{ x: readonly number[]; y: readonly number[]; boxes: readonly Bounds[] }>;

function blocked(a: Point, b: Point, boxes: readonly Bounds[]): boolean {
  return boxes.some((box) => clip({ from: a, to: b, start: 0, end: 1 }, box) !== null);
}

function adjacent(at: Point, axis: Axis, grid: Grid): Point[] {
  const coordinates = grid[axis];
  const index = coordinates.indexOf(at[axis]);
  const result: Point[] = [];
  for (const value of [coordinates[index - 1], coordinates[index + 1]]) {
    if (value !== undefined) {
      const next = { ...at, [axis]: value };
      if (!blocked(at, next, grid.boxes)) {
        result.push(next);
      }
    }
  }
  return result;
}

const distance = (a: Point, b: Point): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (at: Point, axis: Axis): string => at.x + "," + at.y + axis;

function vertices(step: Step): Point[] {
  const result: Point[] = [];
  for (let item: Step | undefined = step; item; item = item.previous) {
    result.push(item.at);
  }
  return result.toReversed();
}

function search(grid: Grid, start: Point, end: Point): Point[] | undefined {
  const queue: Step[] = [{ at: start, axis: "x", cost: 0, score: distance(start, end) }];
  const costs = new Map<string, number>();
  while (queue.length) {
    const current = queue.pop();
    if (!current) {
      break;
    }
    if (distance(current.at, end) === 0) {
      return vertices(current);
    }
    if (current.cost > (costs.get(key(current.at, current.axis)) ?? Infinity)) {
      continue;
    }
    for (const axis of ["x", "y"] as const) {
      for (const at of adjacent(current.at, axis, grid)) {
        const cost =
          current.cost +
          distance(current.at, at) +
          (current.previous && current.axis !== axis ? 24 : 0);
        const id = key(at, axis);
        if (cost >= (costs.get(id) ?? Infinity)) {
          continue;
        }
        costs.set(id, cost);
        queue.push({ at, axis, cost, score: cost + distance(at, end), previous: current });
      }
    }
    queue.sort((a, b) => b.score - a.score);
  }
  return undefined;
}

const coordinates = (values: number[]): number[] =>
  Array.from(new Set(values)).toSorted((a, b) => a - b);
/** Preserve the usual elbows unless an obstacle blocks the path between the run-outs. */
export function detour(
  points: readonly Point[],
  boxes: readonly Bounds[],
  index?: Readonly<{
    nearby?: ((area: Bounds) => readonly Bounds[]) | undefined;
    onDetour?: (() => void) | undefined;
  }>,
): readonly Point[] | undefined {
  const start = points[0],
    end = points.at(-1);
  if (!start || !end || (!boxes.length && !index?.nearby)) {
    return points;
  }
  const blockedRoute = points.some((point, i) => {
    const next = points[i + 1];
    return next && blocked(point, next, index?.nearby?.(envelope(point, next)) ?? boxes);
  });
  if (!blockedRoute) {
    return points;
  }
  if (index?.nearby) {
    // A shortest path on a subset is still optimal if it clears every omitted box.
    const area = expand(envelope(start, end), 96);
    const local = index.nearby(area);
    const path = solve(local, start, end);
    if (
      path &&
      path.every(
        (p) =>
          p.x >= area.x &&
          p.x <= area.x + area.width &&
          p.y >= area.y &&
          p.y <= area.y + area.height,
      )
    ) {
      return path;
    }
    if (local.length === boxes.length) {
      index.onDetour?.();
      return path;
    }
  }
  index?.onDetour?.();
  return solve(boxes, start, end);
}
function solve(boxes: readonly Bounds[], start: Point, end: Point): Point[] | undefined {
  return search(
    {
      x: coordinates([start.x, end.x, ...boxes.flatMap((b) => [b.x, b.x + b.width])]),
      y: coordinates([start.y, end.y, ...boxes.flatMap((b) => [b.y, b.y + b.height])]),
      boxes,
    },
    start,
    end,
  );
}
