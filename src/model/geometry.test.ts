// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Checks RG-10 ownership, route diagnostics and label placement. */

import assert from "node:assert/strict";

import { test } from "vite-plus/test";

import {
  connectorRegistry,
  route,
  trimGlyph,
  polylineLength,
  roundedPath,
  labelPlan,
  approachWarnings,
} from "./geometry.ts";
import { connectorKinds } from "./notation.ts";

test("registry covers all registered relationships, with correct ownership ends", () => {
  assert.deepEqual(Object.keys(connectorRegistry), [...connectorKinds]);

  assert.equal(connectorRegistry.connect.length, 0);
  assert.equal(connectorRegistry.definedBy.adorn, "dots2");
  assert.equal(connectorRegistry.references.adorn, "dots4");
});
test("target and source glyphs trim opposite ends of the line", () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ];
  assert.deepEqual(trimGlyph(pts, connectorRegistry.subclassification), [
    { x: 0, y: 0 },
    { x: 88, y: 0 },
  ]);
  assert.deepEqual(trimGlyph(pts, connectorRegistry.compositeOf), [
    { x: 14, y: 0 },
    { x: 100, y: 0 },
  ]);
  assert.equal(polylineLength(trimGlyph(pts, connectorRegistry.connect)), 100);
});
test("orthogonal fallback honors run-outs on a normal facing pair", () => {
  const rule = connectorRegistry.definedBy;
  const pts = route({
    source: { x: 0, y: 0 },
    target: { x: 160, y: 70 },
    sFace: "right",
    tFace: "left",
    rule,
  });
  assert.deepEqual(approachWarnings(pts, rule, { sFace: "right", tFace: "left" }), []);
  assert.match(roundedPath(pts), / Q /);
});
test("inline label gap uses a usable span and clamps a supplied position", () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 150, y: 0 },
    { x: 150, y: 80 },
  ];
  const plan = labelPlan(pts, { labelWidth: 40, normalized: 0 });
  assert.ok(plan.gap);
  assert.ok(plan.gap[0] >= 8);
  assert.equal(
    labelPlan(
      [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
      ],
      { labelWidth: 80 },
    ).gap,
    null,
  );
});
test("invalid diagonal path reports an approach diagnostic", () => {
  const rule = connectorRegistry.connect;
  assert.ok(
    approachWarnings(
      [
        { x: 0, y: 0 },
        { x: 40, y: 40 },
      ],
      rule,
      { sFace: "right", tFace: "left" },
    ).some((s) => s.includes("Non-orthogonal")),
  );
});
test("user waypoints override the generated route", () => {
  const source = { x: 0, y: 0 },
    target = { x: 120, y: 50 };
  const waypoints = [
    { x: 70, y: 0 },
    { x: 70, y: 50 },
  ];
  assert.deepEqual(
    route({
      source,
      target,
      sFace: "right",
      tFace: "left",
      rule: connectorRegistry.connect,
      waypoints,
    }),
    [source, ...waypoints, target],
  );
});
test("a collapsed route yields a diagnostic without an invalid SVG path", () => {
  const points = [{ x: 0, y: 0 }];
  assert.equal(roundedPath(points), "");
  assert.deepEqual(
    approachWarnings(points, connectorRegistry.connect, { sFace: "right", tFace: "left" }),
    ["Route needs two different vertices"],
  );
});
test.each(["compositeOf", "memberOf", "variation", "timeslice"] as const)(
  "places %s at the owner",
  (kind) => {
    assert.equal(connectorRegistry[kind].end, "source");
  },
);
