// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Plans RG-10 paths, endpoint clearance, labels and approach diagnostics. */

import { type Bounds, clip, runs, expand } from "./clearance.ts";
import type { Corridor } from "./corridors.ts";
import {
  type ConnectorRule,
  connectorRegistry,
  route,
  trimGlyph,
  roundedPath,
  labelPlan,
  slicePolyline,
  polylineLength,
  approachWarnings,
} from "./geometry.ts";
import type { Face } from "./geometry.ts";
import type { Measure } from "./measure.ts";
import type { Point, ConnectorSpec } from "./notation.ts";
import { envelope } from "./spatial.ts";
import { fontFor } from "./tokens.ts";

/** Endpoints are world coordinates. The optional data preserves the plain-line fallback. */
export type ConnectorInput = Readonly<{
  source: Point;
  target: Point;
  sourcePosition: Face;
  targetPosition: Face;
  data?: ConnectorSpec | undefined;
}>;

/** Diagram-space clearances for a coordinated routing pass. */
export type RouteSpace = Readonly<{
  obstacles: readonly Bounds[];
  reserved: readonly Bounds[];
  proposal?: readonly Point[] | undefined;
  lanes?: Corridor | undefined;
  onDetour?: () => void;
  nearbyObstacles?: (area: Bounds) => readonly Bounds[];
  nearbyReserved?: (area: Bounds) => readonly Bounds[];
  padding: number;
}>;

/** A drawable connection, with the same path for paint and hit testing. */
export type ConnectorLayout = Readonly<{
  data: ConnectorSpec | undefined;
  rule: ConnectorRule;
  source: Point;
  tip: Point;
  toward: Point;
  warnings: readonly string[];
  tooltip: string;
  path: string;
  points?: readonly Point[];
  /** Untrimmed route vertices, including the two fixed attachment points. */
  vertices?: readonly Point[];
  labelWidth?: number;
  keyword: boolean;
  label: string | undefined;
  plan: ReturnType<typeof labelPlan> | null;
}>;

/** Suppress the label if the marker consumes the entire route. Never place it at the origin. */
export function layoutConnector(
  input: ConnectorInput,
  measure: Measure,
  space?: RouteSpace,
): ConnectorLayout {
  const { data } = input;
  const { rule, source, points, trimmed, warnings, tip, toward } = planRoute(input, space);
  const caption = rule.caption ?? data?.label;
  const { label, keyword, plan, path, labelWidth } = planLabel(
    trimmed,
    { label: caption, normalized: data?.labelAt },
    { measure, space },
  );
  return {
    data,
    rule,
    source,
    tip,
    toward,
    warnings,
    label,
    keyword,
    plan,
    points: trimmed,
    vertices: points,
    labelWidth,
    path: path || roundedPath(points),
    tooltip: describeConnector(data, rule, warnings),
  };
}

function nearLabel(
  points: readonly Point[],
  width: number,
  query: (box: Bounds) => readonly Bounds[],
): readonly Bounds[] {
  const result = new Set<Bounds>();
  for (const run of runs(points)) {
    for (const box of query(expand(envelope(run.from, run.to), width / 2, 6))) {
      result.add(box);
    }
  }
  return [...result];
}
function reservedFor(
  points: readonly Point[],
  width: number,
  space: RouteSpace | undefined,
): readonly Bounds[] {
  return space?.nearbyReserved
    ? nearLabel(points, width, space.nearbyReserved)
    : (space?.reserved ?? []);
}
function planLabel(
  trimmed: readonly Point[],
  { label, normalized }: Readonly<{ label: string | undefined; normalized: number | undefined }>,
  { measure, space }: Readonly<{ measure: Measure; space: RouteSpace | undefined }>,
): Readonly<{
  labelWidth: number;
  keyword: boolean;
  label: string | undefined;
  plan: ReturnType<typeof labelPlan> | null;
  path: string;
}> {
  const keyword = label?.startsWith("«") ?? false;
  const labelWidth = label
    ? measure(label, { font: fontFor(keyword ? "relationshipKeyword" : "keyword") })
    : 0;

  const plan =
    label && trimmed.length >= 2
      ? labelPlan(trimmed, {
          labelWidth,
          normalized,
          reserved: reservedFor(trimmed, labelWidth, space),
          padding: space?.padding ?? 6,
        })
      : null;
  const path = plan?.gap
    ? roundedPath(slicePolyline(trimmed, { start: 0, end: plan.gap[0] })) +
      " " +
      roundedPath(slicePolyline(trimmed, { start: plan.gap[1], end: polylineLength(trimmed) }))
    : roundedPath(trimmed);
  return { keyword, label, plan, path, labelWidth };
}

function describeConnector(
  data: ConnectorSpec | undefined,
  rule: ConnectorRule,
  warnings: readonly string[],
): string {
  return [
    data?.sourceName && data.targetName ? data.sourceName + " → " + data.targetName : "",
    rule.title,
    rule.caption ?? data?.label,
    data?.ref,
    ...warnings,
  ]
    .filter(Boolean)
    .join("\n");
}

function blockedRoute(points: readonly Point[], space: RouteSpace): boolean {
  return runs(points).some((run) =>
    (space.nearbyObstacles?.(envelope(run.from, run.to)) ?? space.obstacles).some((box) => {
      const cut = clip(run, box);
      return cut && cut.start > 0.001 && cut.end < polylineLength(points) - 0.001;
    }),
  );
}
function planRoute(
  { data, source, target, sourcePosition, targetPosition }: ConnectorInput,
  space?: RouteSpace,
): Readonly<{
  rule: ConnectorRule;
  source: Point;
  points: readonly Point[];
  trimmed: readonly Point[];
  warnings: readonly string[];
  tip: Point;
  toward: Point;
}> {
  const known = data && Object.hasOwn(connectorRegistry, data.kind);
  const rule = known ? connectorRegistry[data.kind] : connectorRegistry.connect;

  const { obstacles, nearbyObstacles: nearby, onDetour, proposal, lanes } = space ?? {};
  const points = route({
    source,
    target,
    sFace: sourcePosition,
    tFace: targetPosition,
    rule,
    waypoints: data?.waypoints,
    proposal,
    lanes,
    obstacles,
    nearby,
    onDetour,
  });
  const trimmed = trimGlyph(points, rule);
  const warnings = approachWarnings(points, rule, { sFace: sourcePosition, tFace: targetPosition });
  if (space && !data?.waypoints?.length && blockedRoute(points, space)) {
    warnings.push("Blocked route: insufficient clearance");
  }
  if (!known) {
    warnings.push("Unknown connector kind: plain line only (RG-10.1)");
  }
  const tip = rule.end === "source" ? source : target;
  const toward = (rule.end === "source" ? points[1] : points.at(-2)) ?? tip;
  return { rule, source, points, trimmed, warnings, tip, toward };
}
