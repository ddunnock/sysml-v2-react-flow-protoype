// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Pure edit operations. Screen coordinates and input events belong to the host. */
import type { Bounds } from "./clearance.ts";
import type { ConnectorLayout } from "./connector-layout.ts";
import {
  bodyTop,
  footprint,
  layoutHierarchy,
  type HierarchyNode,
  type HierarchyLayout,
  type Placement,
} from "./hierarchy.ts";
import type { Measure } from "./measure.ts";
import type { Point } from "./notation.ts";

export type History<T> = Readonly<{
  past: readonly T[];
  present: T;
  future: readonly T[];
  gesture?: number | undefined;
}>;
export function history<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}
/** Consecutive writes from a single pointer gesture share one checkpoint. */
export function commit<T>(state: History<T>, present: T, gesture?: number): History<T> {
  if (Object.is(present, state.present)) {
    return state;
  }
  const merge = gesture !== undefined && gesture === state.gesture;
  return {
    past: merge ? state.past : [...state.past.slice(-99), state.present],
    present,
    future: [],
    gesture,
  };
}
export function undo<T>(state: History<T>): History<T> {
  for (const present of state.past.slice(-1)) {
    return { past: state.past.slice(0, -1), present, future: [state.present, ...state.future] };
  }
  return state;
}
export function redo<T>(state: History<T>): History<T> {
  for (const present of state.future.slice(0, 1)) {
    return { past: [...state.past, state.present], present, future: state.future.slice(1) };
  }
  return state;
}

export type Guide = Readonly<{ axis: "x" | "y"; at: number; start: number; end: number }>;
export type MoveOptions = Readonly<{
  measure: Measure;
  grid?: number;
  hierarchy?: HierarchyLayout;
  threshold?: number;
  clearance?: number;
}>;
export type MoveResult = Readonly<{ position: Point; guides: readonly Guide[] }>;
type Box = Bounds & Readonly<{ body: Bounds }>;
function bounds(p: Placement, measure: Measure): Box {
  const b = footprint(p.layout, measure);
  return {
    x: p.absolute.x + b.left,
    y: p.absolute.y + b.top,
    width: b.right - b.left,
    height: b.bottom - b.top,
    body: { ...p.absolute, width: p.layout.width, height: p.layout.height },
  };
}
function marks(b: Bounds, axis: "x" | "y"): number[] {
  const length = axis === "x" ? b.width : b.height;
  return [b[axis], b[axis] + length / 2, b[axis] + length];
}
function nearest(
  axis: "x" | "y",
  box: Box,
  others: Box[],
): Readonly<{ delta: number; guide: Guide }> | undefined {
  let match: Readonly<{ delta: number; guide: Guide }> | undefined;
  const cross = axis === "x" ? "y" : "x",
    size = axis === "x" ? "height" : "width";
  for (const other of others) {
    for (const at of marks(other.body, axis)) {
      for (const value of marks(box.body, axis)) {
        const delta = at - value;
        if (!match || Math.abs(delta) < Math.abs(match.delta)) {
          match = {
            delta,
            guide: {
              axis,
              at,
              start: Math.min(box.body[cross], other.body[cross]) - 10,
              end:
                Math.max(box.body[cross] + box.body[size], other.body[cross] + other.body[size]) +
                10,
            },
          };
        }
      }
    }
  }
  return match;
}

export function snapPoint(p: Point, grid: number): Point {
  if (!Number.isFinite(grid) || grid < 0) {
    throw new RangeError("Invalid grid spacing");
  }
  return grid ? { x: Math.round(p.x / grid) * grid, y: Math.round(p.y / grid) * grid } : p;
}
function overlaps(a: Bounds, b: Bounds, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  );
}
type Limits = Readonly<{ min: Point; gap: number; grid: number }>;
/** Search the nearest free position along either axis, keeping children below the header. */
function clear(box: Bounds, others: Box[], { min, gap, grid }: Limits): Point {
  if (!others.some((b) => overlaps(box, b, gap))) {
    return box;
  }
  const candidates: Point[] = [];
  function add(axis: "x" | "y", value: number, up: boolean): void {
    const origin = min[axis];
    const delta = value - box[axis];
    const coordinate = grid
      ? box[axis] + (up ? Math.ceil(delta / grid) : Math.floor(delta / grid)) * grid
      : value;
    if (coordinate >= origin) {
      candidates.push({ ...box, [axis]: coordinate });
    }
  }
  for (const other of others) {
    add("x", other.x - box.width - gap, false);
    add("x", other.x + other.width + gap, true);
    add("y", other.y - box.height - gap, false);
    add("y", other.y + other.height + gap, true);
  }
  const distance = (p: Point): number => Math.hypot(p.x - box.x, p.y - box.y);
  return (
    candidates
      .toSorted((a, b) => distance(a) - distance(b))
      .find((p) => !others.some((b) => overlaps({ ...box, ...p }, b, gap))) ?? box
  );
}
function minimum(parent: HierarchyNode | undefined, p: Placement | undefined): Point {
  if (!p) {
    return { x: -Infinity, y: -Infinity };
  }
  const pad = parent?.type === "elementBox" ? (parent.data.container?.padding ?? 24) : 24;
  return { x: p.absolute.x + pad, y: p.absolute.y + bodyTop(p.layout) + pad };
}

/** Supply the proposed parent-relative position. Guides use absolute diagram coordinates. */
export function resolveMove(
  nodes: readonly HierarchyNode[],
  move: Readonly<{ id: string; position: Point }>,
  options: MoveOptions,
): MoveResult {
  for (const value of [options.clearance, options.threshold]) {
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      throw new RangeError("Expected a finite nonnegative distance");
    }
  }
  const proposed = nodes.map((n) => (n.id === move.id ? { ...n, position: move.position } : n));
  const index = new Map(proposed.map((n) => [n.id, n]));
  const placements = options.hierarchy?.(proposed) ?? layoutHierarchy(proposed, options.measure);
  const current = placements.find((p) => p.id === move.id);
  if (!current || current.hidden) {
    return { position: move.position, guides: [] };
  }
  const parent = index.get(move.id)?.parentId;
  const others = placements
    .filter((p) => p.id !== move.id && !p.hidden && index.get(p.id)?.parentId === parent)
    .map((p) => bounds(p, options.measure));
  const min = minimum(
    index.get(parent ?? ""),
    placements.find((p) => p.id === parent),
  );
  return align(current, others, { ...options, min });
}

function align(
  current: Placement,
  others: Box[],
  options: MoveOptions & Readonly<{ min: Point }>,
): MoveResult {
  const box = bounds(current, options.measure);
  const grid = options.grid ?? 0,
    threshold = grid ? 0 : (options.threshold ?? 5);
  const start = snapPoint(current.absolute, grid);
  const guides: Guide[] = [];
  function axisMove(axis: "x" | "y"): number {
    const match = nearest(axis, box, others);
    let delta = start[axis] - current.absolute[axis];
    if (
      match &&
      Math.abs(match.delta - delta) <= threshold &&
      box[axis] + match.delta >= options.min[axis]
    ) {
      delta = match.delta;
      guides.push(match.guide);
    }
    const beyond = options.min[axis] - box[axis] - delta;
    return delta + (beyond > 0 ? (grid ? Math.ceil(beyond / grid) * grid : beyond) : 0);
  }
  const target = { ...box, x: box.x + axisMove("x"), y: box.y + axisMove("y") };
  const result = clear(target, others, { min: options.min, gap: options.clearance ?? 12, grid });
  const position = {
    x: current.position.x + result.x - box.x,
    y: current.position.y + result.y - box.y,
  };
  return {
    position,
    guides: guides.filter((g) => Math.abs(result[g.axis] - target[g.axis]) < 0.001),
  };
}

/** Insert on a chosen segment, or the longest one. Preserve bends of an automatic route. */
export function insertBend(layout: ConnectorLayout, segment?: number): Point[] {
  const vertices = layout.vertices ?? layout.points ?? [];
  const start = vertices[0],
    end = vertices.at(-1);
  if (!start || !end || vertices.length < 2) {
    return [];
  }
  const points = layout.data?.waypoints?.length ? [start, ...layout.data.waypoints, end] : vertices;
  let index = 0,
    longest = -1;
  for (const [i, a] of points.entries()) {
    const b = points[i + 1];
    if (!b) {
      continue;
    }
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length > longest) {
      longest = length;
      index = i;
    }
  }
  const i = segment ?? index;
  const a = points[i],
    b = points[i + 1];
  if (!a || !b) {
    throw new RangeError("Unknown segment");
  }
  return [...points.slice(1, i + 1), handlePoint(a, b, layout), ...points.slice(i + 1, -1)];
}

/** Keep new handles away from the label whenever the segment is long enough. */
function handlePoint(a: Point, b: Point, layout: ConnectorLayout): Point {
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const label = layout.plan?.point;
  if (
    !label ||
    Math.abs(label.x - middle.x) > (layout.labelWidth ?? 0) / 2 + 10 ||
    Math.abs(label.y - middle.y) > 15
  ) {
    return middle;
  }
  return { x: a.x + (b.x - a.x) / 4, y: a.y + (b.y - a.y) / 4 };
}
