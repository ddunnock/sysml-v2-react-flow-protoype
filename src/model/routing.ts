// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Plan a diagram together so that every stroke respects text and crossings on other edges. */

import type { PortLayout } from "./anchors.ts";
import type { ControlLayout } from "./behavior.ts";
import { clip, expand, freeSpans, runs, type Bounds, type Run, type Span } from "./clearance.ts";
import { layoutConnector, type ConnectorInput, type ConnectorLayout } from "./connector-layout.ts";
import {
  connectorRegistry,
  normalizePoints,
  runOuts,
  pointAt,
  polylineLength,
  roundedPath,
  slicePolyline,
} from "./geometry.ts";
import type { Measure } from "./measure.ts";
import type { ElementBoxLayout, PackageLayout } from "./node-layout.ts";
import type { Point } from "./notation.ts";
import { SpatialIndex, envelope } from "./spatial.ts";
import { fontFor } from "./tokens.ts";

function portBounds(port: PortLayout, origin: Point, measure: Measure): Bounds {
  const width = measure(port.label, { font: fontFor("port") });
  const { x, y, textAnchor } = port.labelPosition;
  const offset = { start: 0, middle: width / 2, end: width }[textAnchor];
  return {
    x: origin.x + port.at.x + x - offset,
    y: origin.y + port.at.y + y - 9,
    width,
    height: 12,
  };
}

/** Protect exposed port labels and text in transparent frames. Opaque bodies are obstacles. */
export function nodeTextBounds(
  layout: ElementBoxLayout | PackageLayout | ControlLayout,
  origin: Point,
  measure: Measure,
): readonly Bounds[] {
  const boxes = layout.ports.filter((p) => p.label).map((p) => portBounds(p, origin, measure));
  if ("frame" in layout && layout.frame) {
    const last = layout.rows.at(-1);
    const bottom = last?.items.at(-1)?.y ?? last?.title?.y;
    const name = layout.nameLines[0];
    const width =
      layout.placement === "tab" && name && bottom === undefined
        ? name.x + measure(name.text, { font: fontFor("tab") })
        : layout.width;
    boxes.push({
      ...origin,
      width,
      height: bottom === undefined ? layout.headerHeight : bottom + 4,
    });
  }
  return boxes;
}

/** Unpadded diagram-space rectangles. A zero jump radius disables bridges. */
export type RoutingOptions = Readonly<{
  // Override the scene router in both React Flow and publication.
  router?: ConnectorRouter;
  parallelSpacing?: number;
  pathProvider?: PathProvider;
  obstacles?: readonly Bounds[];
  textBounds?: readonly Bounds[];
  textPadding?: number;
  jumpRadius?: number;
}>;
/** Local obstacles affect only this route. Other wires can use the same interior. */
export type RoutedInput = ConnectorInput & Readonly<{ id: string; avoid?: readonly Bounds[] }>;

/** Endpoints include marker run-outs. Obstacles already include the safety margin. */
export type PathRequest = Readonly<{ id: string; start: Point; end: Point }>;
export type PathProvider = (
  edges: readonly PathRequest[],
  obstacles: readonly Bounds[],
) => ReadonlyMap<string, readonly Point[]>;
function proposals(
  inputs: readonly RoutedInput[],
  boxes: readonly Bounds[],
  provider?: PathProvider,
): ReadonlyMap<string, readonly Point[]> {
  if (!provider) {
    return new Map();
  }
  const requests: PathRequest[] = [];
  for (const input of inputs) {
    const { data, source, target, sourcePosition: sFace, targetPosition: tFace } = input;
    if (data?.waypoints?.length || input.avoid?.length) {
      continue;
    }
    const rule =
      data && Object.hasOwn(connectorRegistry, data.kind)
        ? connectorRegistry[data.kind]
        : connectorRegistry.connect;
    const [start, end] = runOuts({ source, target, sFace, tFace, rule });
    if (start.x !== end.x || start.y !== end.y) {
      requests.push({ id: input.id, start, end });
    }
  }
  return provider(requests, boxes);
}
type Stroke = {
  id: string;
  layout: ConnectorLayout;
  points: readonly Point[];
  runs: Run[];
  cuts: Span[];
  jumps: Span[];
};

/** Nearest position along the glyph-trimmed route, independent of gaps and bridges. */
export function projectLabel(points: readonly Point[], pointer: Point): number {
  let best = Infinity,
    at = 0;
  for (const { from, to, start, end } of runs(points)) {
    const dx = to.x - from.x,
      dy = to.y - from.y;
    const t = Math.min(
      1,
      Math.max(0, ((pointer.x - from.x) * dx + (pointer.y - from.y) * dy) / (dx * dx + dy * dy)),
    );
    const distance = Math.hypot(pointer.x - from.x - dx * t, pointer.y - from.y - dy * t);
    if (distance < best) {
      best = distance;
      at = start + (end - start) * t;
    }
  }
  return at / (polylineLength(points) || 1);
}

function labelBounds(layout: ConnectorLayout, padding: number): Bounds | undefined {
  if (!layout.plan) {
    return undefined;
  }
  const { x, y } = layout.plan.point,
    width = layout.labelWidth ?? 0;
  return expand({ x: x - width / 2, y: y - 6, width, height: 12 }, padding);
}

function gaps(stroke: Stroke, boxes: SpatialIndex<Bounds>): void {
  for (const run of stroke.runs) {
    for (const box of boxes.query(envelope(run.from, run.to))) {
      const cut = clip(run, box);
      if (cut) {
        stroke.cuts.push(cut);
      }
    }
  }
}

type CrossingRun = Readonly<{ stroke: Stroke; run: Run }>;
function clear({ stroke, run }: CrossingRun, center: number, radius: number): boolean {
  const start = center - radius,
    end = center + radius;
  return (
    start > run.start + 6 &&
    end < run.end - 6 &&
    !stroke.cuts.some((c) => c.start < end && c.end > start) &&
    !stroke.jumps.some((c) => c.start < end + 2 && c.end > start - 2)
  );
}

// Horizontal lines always jump upward, independent of direction or React Flow z-order.
function bridge(
  h: CrossingRun,
  v: CrossingRun,
  { radius, boxes }: Readonly<{ radius: number; boxes: SpatialIndex<Bounds> }>,
): void {
  if (h.stroke === v.stroke) {
    return;
  }
  const x = v.run.from.x,
    y = h.run.from.y;
  const horizontal = h.run.start + (x - h.run.from.x) * Math.sign(h.run.to.x - h.run.from.x);
  const direction = Math.sign(v.run.to.y - v.run.from.y);
  const vertical = v.run.start + (y - v.run.from.y) * direction;
  if (!clear(h, horizontal, radius) || !clear(v, vertical, radius)) {
    return;
  }
  // The arc can reach a nearby label even when neither straight line touches it.
  if (
    boxes
      .query({ x: x - radius, y: y - radius, width: radius * 2, height: radius })
      .some(
        (box) =>
          box.x < x + radius &&
          box.x + box.width > x - radius &&
          box.y < y &&
          box.y + box.height > y - radius,
      )
  ) {
    return;
  }
  h.stroke.jumps.push({ start: horizontal - radius, end: horizontal + radius });
  // Break the underpass at the crest, leaving the center of the hump visibly open.
  const crest = vertical - radius * direction;
  v.stroke.cuts.push({ start: crest - 3, end: crest + 3 });
}

function crossings(strokes: readonly Stroke[], radius: number, boxes: SpatialIndex<Bounds>): void {
  if (!radius) {
    return;
  }
  const horizontal: CrossingRun[] = [],
    vertical = new SpatialIndex<CrossingRun>();
  for (const stroke of strokes) {
    for (const run of stroke.runs) {
      if (run.from.y === run.to.y) {
        horizontal.push({ stroke, run });
      }
      if (run.from.x === run.to.x) {
        vertical.add(envelope(run.from, run.to), { stroke, run });
      }
    }
  }
  for (const h of horizontal) {
    for (const v of vertical.query(envelope(h.run.from, h.run.to))) {
      bridge(h, v, { radius, boxes });
    }
  }
}

function paintSpan(stroke: Stroke, span: Span): string {
  let start = span.start;
  let path = "";
  for (const jump of stroke.jumps) {
    if (jump.start < start || jump.end > span.end) {
      continue;
    }
    const before = pointAt(stroke.points, jump.start);
    const after = pointAt(stroke.points, jump.end);
    const r = (jump.end - jump.start) / 2;
    const line = roundedPath(slicePolyline(stroke.points, { start, end: jump.start }));
    path += path ? line.replace(/^M [^ ]+/, "") : line;
    path +=
      " A " + r + "," + r + " 0 0 " + (after.x > before.x ? 1 : 0) + " " + after.x + "," + after.y;
    start = jump.end;
  }
  const tail = roundedPath(slicePolyline(stroke.points, { start, end: span.end }));
  return path ? path + tail.replace(/^M [^ ]+/, "") : tail;
}

function finish(stroke: Stroke): ConnectorLayout {
  if (!stroke.points.length || (!stroke.cuts.length && !stroke.jumps.length)) {
    return stroke.layout;
  }
  stroke.jumps.sort((a, b) => a.start - b.start);
  const visible = freeSpans({ start: 0, end: polylineLength(stroke.points) }, stroke.cuts);
  return { ...stroke.layout, path: visible.map((span) => paintSpan(stroke, span)).join(" ") };
}

type Query = Readonly<{
  area: Bounds;
  boxes: readonly Bounds[];
  kind: "blocked" | "reserved" | "lanes";
}>;
type Entry = Readonly<{
  input: RoutedInput;
  layout: ConnectorLayout;
  queries: readonly Query[];
  spacing: number;
  proposal: readonly Point[] | undefined;
  padding: number;
}>;
type Scene = Readonly<{
  blocked: SpatialIndex<Bounds>;
  lanes: SpatialIndex<Bounds>;
  spacing: number;
  proposals: ReadonlyMap<string, readonly Point[]>;
  reserved: SpatialIndex<Bounds>;
  obstacles: readonly Bounds[];
  padding: number;
  measure: Measure;
}>;
function sameBoxes(a: readonly Bounds[], b: readonly Bounds[]): boolean {
  return (
    a.length === b.length &&
    a.every((box, i) => {
      const other = b[i];
      return (
        other &&
        box.x === other.x &&
        box.y === other.y &&
        box.width === other.width &&
        box.height === other.height
      );
    })
  );
}
function samePath(a: readonly Point[] | undefined, b: readonly Point[] | undefined): boolean {
  return (
    a === b ||
    (!!a && !!b && a.length === b.length && a.every((p, i) => p.x === b[i]?.x && p.y === b[i].y))
  );
}
function matches(entry: Entry, input: RoutedInput, scene: Scene): boolean {
  const a = entry.input;
  return (
    a.data === input.data &&
    entry.spacing === scene.spacing &&
    samePath(entry.proposal, scene.proposals.get(input.id)) &&
    entry.padding === scene.padding &&
    a.sourcePosition === input.sourcePosition &&
    a.targetPosition === input.targetPosition &&
    a.source.x === input.source.x &&
    a.source.y === input.source.y &&
    a.target.x === input.target.x &&
    a.target.y === input.target.y &&
    sameBoxes(a.avoid ?? [], input.avoid ?? []) &&
    entry.queries.every((q) => sameBoxes(q.boxes, scene[q.kind].query(q.area)))
  );
}
type Cache = Readonly<{ previous: ReadonlyMap<string, Entry>; next: Map<string, Entry> }>;
function plan(input: RoutedInput, scene: Scene, cache: Cache | undefined): ConnectorLayout {
  const prior = cache?.previous.get(input.id);
  if (prior && cache && matches(prior, input, scene)) {
    cache.next.set(input.id, prior);
    return prior.layout;
  }
  const avoid = input.avoid ?? [];
  const extra = avoid.map((box) => expand(box, 10));
  const queries: Query[] = [];
  const state = { searched: false };
  function query(kind: Query["kind"], area: Bounds): readonly Bounds[] {
    const boxes = scene[kind].query(area);
    if (cache) {
      queries.push({ area, kind, boxes });
    }
    if (kind === "lanes") {
      return boxes;
    }
    const local = kind === "blocked" ? extra : avoid;
    return local.length ? [...boxes, ...local] : boxes;
  }
  const proposal = scene.proposals.get(input.id);
  const layout = layoutConnector(input, scene.measure, {
    proposal,
    lanes: scene.spacing
      ? { spacing: scene.spacing, nearby: (area) => query("lanes", area) }
      : undefined,
    obstacles: extra.length ? [...scene.obstacles, ...extra] : scene.obstacles,
    reserved: [],
    padding: scene.padding,
    nearbyObstacles: (area) => query("blocked", area),
    nearbyReserved: (area) => query("reserved", area),
    onDetour() {
      state.searched = true;
    },
  });
  // Only full-grid searches depend on obstacles outside the recorded spatial queries.
  if (cache && !state.searched) {
    cache.next.set(input.id, {
      input,
      layout,
      padding: scene.padding,
      queries,
      spacing: scene.spacing,
      proposal,
    });
  }
  return layout;
}
export type ConnectorRouter = (
  inputs: readonly RoutedInput[],
  options?: RoutingOptions,
) => ReadonlyMap<string, ConnectorLayout>;
/** One router per immutable graph and measurement service. Retain only the last successful pass. */
export function createConnectorRouter(measure: Measure): ConnectorRouter {
  let previous = new Map<string, Entry>();
  return (inputs, options = {}) => {
    const next = new Map<string, Entry>();
    const result = renderRoutes(inputs, { measure, options }, { previous, next });
    previous = next;
    return result;
  };
}
/** Route in input order, reserve measured text, then draw only the visible path intervals. */
export function layoutConnectors(
  inputs: readonly RoutedInput[],
  measure: Measure,
  options: RoutingOptions = {},
): ReadonlyMap<string, ConnectorLayout> {
  return renderRoutes(inputs, { measure, options });
}
function renderRoutes(
  inputs: readonly RoutedInput[],
  { measure, options }: Readonly<{ measure: Measure; options: RoutingOptions }>,
  cache?: Cache,
): ReadonlyMap<string, ConnectorLayout> {
  const padding = Math.max(0, options.textPadding ?? 6);
  const obstacles = (options.obstacles ?? []).map((b) => expand(b, 10));
  const boxes = (options.textBounds ?? []).map((b) => expand(b, padding));
  const blocked = new SpatialIndex<Bounds>(),
    reserved = new SpatialIndex<Bounds>();
  for (const box of obstacles) {
    blocked.add(box, box);
  }
  for (const box of [...boxes, ...(options.obstacles ?? [])]) {
    reserved.add(box, box);
  }
  const spacing = options.parallelSpacing ?? 0;
  if (!Number.isFinite(spacing) || spacing < 0) {
    throw new RangeError("Invalid parallel spacing");
  }
  const strokes: Stroke[] = [];
  validateIds(inputs);
  const scene: Scene = {
    blocked,
    reserved,
    obstacles,
    measure,
    padding,
    spacing,
    lanes: new SpatialIndex(),
    proposals: proposals(inputs, obstacles, options.pathProvider),
  };
  reserveManual(scene, inputs);
  for (const input of inputs) {
    const layout = plan(input, scene, cache);
    reserveAutomatic(scene, layout);
    const label = labelBounds(layout, padding);
    if (label) {
      reserved.add(label, label);
    }
    const points = layout.points ?? [];
    strokes.push({ id: input.id, layout, points, runs: runs(points), cuts: [], jumps: [] });
  }

  for (const stroke of strokes) {
    gaps(stroke, reserved);
  }
  crossings(strokes, Math.max(0, options.jumpRadius ?? 7), reserved);
  return new Map(strokes.map((stroke) => [stroke.id, finish(stroke)]));
}

function validateIds(inputs: readonly RoutedInput[]): void {
  const ids = new Set<string>();
  for (const input of inputs) {
    if (ids.has(input.id)) {
      throw new Error("Duplicate connector ID: " + input.id);
    }
    ids.add(input.id);
  }
}
function reserveManual(scene: Scene, inputs: readonly RoutedInput[]): void {
  if (!scene.spacing) {
    return;
  }
  for (const input of inputs) {
    const bends = input.data?.waypoints;
    if (bends?.length) {
      reserveLanes(scene, normalizePoints([input.source, ...bends, input.target]));
    }
  }
}
function reserveAutomatic(scene: Scene, layout: ConnectorLayout): void {
  if (scene.spacing && !layout.data?.waypoints?.length) {
    reserveLanes(scene, layout.vertices ?? []);
  }
}
function reserveLanes(scene: Scene, points: readonly Point[]): void {
  for (const run of runs(points)) {
    const box = envelope(run.from, run.to);
    if (!box.width || !box.height) {
      scene.lanes.add(box, box);
    }
  }
}
