// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Computes orthogonal route geometry and RG-10 endpoint clearances in SVG units. */

import { clip, expand, freeSpans, runs, type Bounds, type Run, type Span } from "./clearance.ts";
import { clearPath, separate, type Corridor } from "./corridors.ts";
import { detour } from "./detour.ts";
import type { ConnectorKind, Point } from "./notation.ts";

type Glyph =
  | "triangle"
  | "diamondFilled"
  | "diamondHollow"
  | "arrowFilled"
  | "arrowOpen"
  | "arrowBarbed"
  | "circlePlus"
  | "timeslice"
  | "none";
type Adornment = "dots2" | "dots4" | "bar1" | null;

/** Length includes the glyph and any adornment clearance. */
export type ConnectorRule = Readonly<{
  end: "source" | "target";
  glyph: Glyph;
  adorn: Adornment;
  length: number;
  title: string;
  dash?: string;
  caption?: string;
}>;

const open = { end: "target", glyph: "arrowOpen", adorn: null, length: 11 } as const;
const filled = { end: "target", glyph: "arrowFilled", adorn: null, length: 11 } as const;
function directed(keyword: string, title: string): ConnectorRule {
  return { ...open, title, caption: "«" + keyword + "»" };
}

/** Endpoint markers use the logical source and target even when the drawing is reversed. */
export const connectorRegistry: Readonly<Record<ConnectorKind, ConnectorRule>> = {
  subclassification: {
    end: "target",
    glyph: "triangle",
    adorn: null,
    length: 12,
    title: "Subclassification — general definition",
  },
  definedBy: {
    end: "target",
    glyph: "triangle",
    adorn: "dots2",
    length: 19.7,
    title: "Defined by — definition",
  },
  compositeOf: {
    end: "source",
    glyph: "diamondFilled",
    adorn: null,
    length: 14,
    title: "Composite feature membership — owning end",
  },
  memberOf: {
    end: "source",
    glyph: "diamondHollow",
    adorn: null,
    length: 14,
    title: "Non-composite membership — owning end",
  },
  redefines: {
    end: "target",
    glyph: "triangle",
    adorn: "bar1",
    length: 16.5,
    title: "Redefinition — inherited feature",
  },
  references: {
    end: "target",
    glyph: "triangle",
    adorn: "dots4",
    length: 24.4,
    title: "Reference — referenced element",
  },
  association: {
    end: "target",
    glyph: "arrowBarbed",
    adorn: null,
    length: 10,
    title: "Association — target element",
  },
  variation: {
    end: "source",
    glyph: "circlePlus",
    adorn: null,
    length: 13,
    title: "Variation membership — variation point",
  },
  timeslice: {
    end: "source",
    glyph: "timeslice",
    adorn: null,
    length: 6.5,
    title: "Time slice — occurrence owner",
  },
  connect: {
    end: "target",
    glyph: "none",
    adorn: null,
    length: 0,
    title: "Connection — no endpoint glyph",
  },
  subsets: {
    end: "target",
    glyph: "triangle",
    adorn: null,
    length: 12,
    title: "Subsetting — subsetted usage",
  },
  dependency: {
    end: "target",
    glyph: "arrowOpen",
    adorn: null,
    length: 11,
    title: "Dependency — client to supplier",
    dash: "5 4",
  },
  binding: {
    end: "target",
    glyph: "none",
    adorn: null,
    length: 0,
    title: "Binding connection",
    caption: "=",
  },
  satisfy: directed("satisfy", "Satisfy requirement"),
  verify: directed("verify", "Verify requirement"),
  require: directed("require", "Require requirement"),
  assume: directed("assume", "Assume constraint"),
  assert: directed("assert", "Assert constraint"),
  allocate: directed("allocate", "Allocation"),
  perform: directed("perform", "Perform action"),
  exhibit: directed("exhibit", "Exhibit state"),
  include: directed("include", "Include use case"),
  succession: { ...open, dash: "5 4", title: "Action succession" },
  elseBranch: { ...open, dash: "5 4", caption: "else", title: "Alternative branch" },
  stateSuccession: { ...open, title: "State succession" },
  transition: { ...open, title: "State transition" },
  flow: { ...filled, title: "Flow" },
  successionFlow: { ...filled, dash: "5 4", title: "Succession flow" },
};

/** Direction of the outward normal at an endpoint. */
export type Face = "left" | "right" | "top" | "bottom";
const normals: Readonly<Record<Face, Point>> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
};
type Segment = Readonly<{ from: Point; to: Point }>;
const project = (
  p: Point,
  { normal: v, length: d }: Readonly<{ normal: Point; length: number }>,
): Point => ({ x: p.x + v.x * d, y: p.y + v.y * d });
const isCoincident = ({ from: a, to: b }: Segment): boolean =>
  Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001;
const distance = ({ from: a, to: b }: Segment): number => Math.hypot(a.x - b.x, a.y - b.y);
function segments(points: readonly Point[]): readonly Segment[] {
  return points.flatMap((point, i) => {
    const next = points[i + 1];
    return next ? [{ from: point, to: next }] : [];
  });
}

/** Arc length before SVG corner rounding. */
export const polylineLength = (points: readonly Point[]): number =>
  segments(points).reduce((s, segment) => s + distance(segment), 0);
const round = (n: number): number => Math.round(n * 1e6) / 1e6;
const interpolate = ({ from: a, to: b }: Segment, t: number): Point => ({
  x: round(a.x + (b.x - a.x) * t),
  y: round(a.y + (b.y - a.y) * t),
});
/** Remove duplicate and redundant collinear vertices while retaining reversals. */
export function normalizePoints(points: readonly Point[]): Point[] {
  const result: Point[] = [];
  for (const p of points) {
    const a = result.at(-2),
      b = result.at(-1);
    if (b && isCoincident({ from: b, to: p })) {
      continue;
    }
    if (a && b) {
      const ab = { x: b.x - a.x, y: b.y - a.y },
        bc = { x: p.x - b.x, y: p.y - b.y };
      if (Math.abs(ab.x * bc.y - ab.y * bc.x) < 0.001 && ab.x * bc.x + ab.y * bc.y > 0) {
        result.pop();
      }
    }
    result.push(p);
  }
  return result;
}

type Faces = Readonly<{ sFace: Face; tFace: Face }>;
type RouteOptions = Faces &
  Readonly<{
    source: Point;
    target: Point;
    rule: ConnectorRule;
    proposal?: readonly Point[] | undefined;
    lanes?: Corridor | undefined;
    obstacles?: readonly Bounds[] | undefined;
    onDetour?: (() => void) | undefined;
    nearby?: ((area: Bounds) => readonly Bounds[]) | undefined;
    waypoints?: readonly Point[] | undefined;
  }>;
function facesAlongLine({ from, to }: Segment, { sFace, tFace }: Faces): boolean {
  const n = normals[sFace],
    m = normals[tFace];
  const dx = to.x - from.x,
    dy = to.y - from.y;
  return n.x === -m.x && n.y === -m.y && n.x * dy === n.y * dx && n.x * dx + n.y * dy >= 0;
}

/** Honor supplied waypoints or detour around obstacles between the run-outs. */
export function route({
  source,
  target,
  sFace,
  tFace,
  rule,
  waypoints,
  proposal,
  lanes,
  obstacles = [],
  nearby,
  onDetour,
}: RouteOptions): Point[] {
  if (waypoints?.length) {
    return normalizePoints([source, ...waypoints, target]);
  }
  // Short opposing run-outs can cross. A straight route preserves endpoint order.
  const straight = facesAlongLine({ from: source, to: target }, { sFace, tFace });
  const [s, t] = runOuts({ source, target, sFace, tFace, rule });
  const valid = (path: readonly Point[]): boolean => {
    const a = path[0],
      b = path.at(-1);
    if (!a || !b || a.x !== s.x || a.y !== s.y || b.x !== t.x || b.y !== t.y) {
      return false;
    }
    const full = normalizePoints([source, ...path, target]);
    return (
      !reverses(full) &&
      clearPath(path, nearby ?? (() => obstacles)) &&
      approachWarnings(full, rule, { sFace, tFace }).length === 0
    );
  };
  const middle = elbows(s, t, { sFace, tFace });
  const path =
    proposal && valid(proposal)
      ? proposal
      : detour(straight ? [s, t] : [s, ...middle, t], obstacles, { nearby, onDetour });
  const adjusted = path && lanes ? separate(normalizePoints(path), lanes, valid) : path;
  if (straight && (!adjusted || adjusted.length <= 2)) {
    return normalizePoints([source, target]);
  }
  return normalizePoints([source, ...(adjusted ?? [s, ...middle, t]), target]);
}
function reverses(points: readonly Point[]): boolean {
  return points.some((b, i) => {
    const a = points[i - 1],
      c = points[i + 1];
    return a && c && (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0;
  });
}
export function runOuts({
  source,
  target,
  sFace,
  tFace,
  rule,
}: RouteOptions): readonly [Point, Point] {
  const s = project(source, {
    normal: normals[sFace],
    length: 12 + (rule.end === "source" ? rule.length : 0),
  });
  const t = project(target, {
    normal: normals[tFace],
    length: 12 + (rule.end === "target" ? rule.length : 0),
  });
  return [s, t];
}
function elbows(s: Point, t: Point, { sFace, tFace }: Faces): Point[] {
  const sh = normals[sFace].x !== 0,
    th = normals[tFace].x !== 0;
  return sh && th
    ? [
        { x: (s.x + t.x) / 2, y: s.y },
        { x: (s.x + t.x) / 2, y: t.y },
      ]
    : !sh && !th
      ? [
          { x: s.x, y: (s.y + t.y) / 2 },
          { x: t.x, y: (s.y + t.y) / 2 },
        ]
      : sh
        ? [{ x: t.x, y: s.y }]
        : [{ x: s.x, y: t.y }];
}

/** Clamp an arc distance to the available route. */
export function pointAt(points: readonly Point[], d: number): Point {
  let remain = Math.max(0, d);
  for (const segment of segments(points)) {
    const l = distance(segment);
    if (l > 0 && remain <= l) {
      return interpolate(segment, remain / l);
    }
    remain -= l;
  }
  return points.at(-1) ?? { x: 0, y: 0 };
}

/** Retain interior vertices between two distances along the route. */
export function slicePolyline(
  points: readonly Point[],
  { start, end }: Readonly<{ start: number; end: number }>,
): Point[] {
  const total = polylineLength(points);
  const a = Math.max(0, Math.min(start, total)),
    b = Math.max(a, Math.min(end, total));
  if (b - a < 0.001) {
    return [];
  }
  const result = [pointAt(points, a)];
  let d = 0;
  for (const segment of segments(points)) {
    d += distance(segment);
    if (d > a && d < b) {
      result.push(segment.to);
    }
  }
  result.push(pointAt(points, b));
  return normalizePoints(result);
}

/** Reserve clearance at the marked end only. */
export function trimGlyph(points: readonly Point[], rule: ConnectorRule): Point[] {
  const total = polylineLength(points);
  return rule.end === "source"
    ? slicePolyline(points, { start: rule.length, end: total })
    : slicePolyline(points, { start: 0, end: total - rule.length });
}

const xy = (p: Point): string => p.x + "," + p.y;
/** Limit corner radii to half the shorter adjacent segment. */
export function roundedPath(points: readonly Point[], radius = 6): string {
  const first = points[0],
    last = points.at(-1);
  if (!first || !last || points.length < 2) {
    return "";
  }

  let d = "M " + xy(first);
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    if (!a || !b || !c) {
      continue;
    }
    const lengthA = distance({ from: a, to: b }),
      lengthB = distance({ from: b, to: c }),
      r = Math.min(radius, lengthA / 2, lengthB / 2);
    if (!r) {
      d += " L " + xy(b);
      continue;
    }
    const before = interpolate({ from: b, to: a }, r / lengthA),
      after = interpolate({ from: b, to: c }, r / lengthB);
    d += " L " + xy(before) + " Q " + xy(b) + " " + xy(after);
  }
  return d + " L " + xy(last);
}

type LabelOptions = Readonly<{
  labelWidth: number;
  normalized?: number | undefined;
  reserved?: readonly Bounds[];
  padding?: number;
}>;

function available(run: Run, options: LabelOptions): Span[] {
  const cuts: Span[] = [];
  for (const box of options.reserved ?? []) {
    const cut = clip(run, expand(box, options.labelWidth / 2, 6));
    if (cut) {
      cuts.push(cut);
    }
  }
  return freeSpans(run, cuts);
}
function labelSpans(
  points: readonly Point[],
  options: LabelOptions,
): Array<Span & { len: number; gap: number; horizontal: boolean }> {
  return runs(points).flatMap((run) => {
    const horizontal = Math.abs(run.from.y - run.to.y) < 0.001;
    const vertical = Math.abs(run.from.x - run.to.x) < 0.001;
    const gap = (horizontal ? options.labelWidth : 12) + 2 * (options.padding ?? 6);
    const margin = gap / 2 + 8;
    const start = run.start + margin,
      end = run.end - margin;
    if (!(horizontal || vertical) || end < start) {
      return [];
    }
    return available(run, options).flatMap((span) => {
      const lo = Math.max(start, span.start),
        hi = Math.min(end, span.end);
      return hi < lo ? [] : [{ start: lo, end: hi, len: hi - lo + 2 * margin, gap, horizontal }];
    });
  });
}

/** Prefer usable straight segments and fall back to a midpoint halo. */
export function labelPlan(
  points: readonly Point[],
  options: LabelOptions,
): Readonly<{ point: Point; gap: readonly [number, number] | null; at: number }> {
  const { normalized } = options;
  const total = polylineLength(points);
  const spans = labelSpans(points, options);
  const target =
    normalized === undefined ? undefined : Math.max(0, Math.min(1, normalized)) * total;
  const choices = spans
    .map((s) => {
      const center =
        target === undefined ? (s.start + s.end) / 2 : Math.max(s.start, Math.min(s.end, target));
      return {
        ...s,
        center,
        score:
          target === undefined ? -s.len + (s.horizontal ? 0 : 0.01) : Math.abs(center - target),
      };
    })
    .toSorted((a, b) => a.score - b.score);
  const c = choices[0];
  if (!c) {
    const at = target === undefined || !total ? 0.5 : Math.max(0.1, Math.min(0.9, target / total));
    return { point: pointAt(points, total * at), gap: null, at };
  }
  return {
    point: pointAt(points, c.center),
    gap: [c.center - c.gap / 2, c.center + c.gap / 2] as const,
    at: c.center / total,
  };
}

/** Check perpendicular approaches and RG-10.7 run-out distances. */
export function approachWarnings(
  points: readonly Point[],
  rule: ConnectorRule,
  { sFace, tFace }: Faces,
): string[] {
  const warnings: string[] = [];

  const start = points[0],
    a = points[1],
    end = points.at(-1),
    b = points.at(-2);
  if (!start || !a || !end || !b) {
    return ["Route needs two different vertices"];
  }
  const check = ({
    p,
    q,
    face,
    minimum,
    name,
  }: Readonly<{ p: Point; q: Point; face: Face; minimum: number; name: string }>): void => {
    const n = normals[face],
      v = { x: q.x - p.x, y: q.y - p.y };
    if (Math.abs(v.x * n.y - v.y * n.x) > 0.001 || v.x * n.x + v.y * n.y <= 0) {
      warnings.push(name + " approach must be perpendicular and outward (RG-10.7)");
    }
    if (distance({ from: p, to: q }) + 0.01 < minimum) {
      warnings.push(name + " run-out too short (RG-10.7)");
    }
  };
  check({
    p: start,
    q: a,
    face: sFace,
    minimum: 12 + (rule.end === "source" ? rule.length : 0),
    name: "Source",
  });
  check({
    p: end,
    q: b,
    face: tFace,
    minimum: 12 + (rule.end === "target" ? rule.length : 0),
    name: "Target",
  });
  if (
    segments(points).some(
      ({ from: p, to: q }) => Math.abs(q.x - p.x) > 0.001 && Math.abs(q.y - p.y) > 0.001,
    )
  ) {
    warnings.push("Non-orthogonal segment (RG-3.1)");
  }
  return warnings;
}
