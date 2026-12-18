// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Verify the rendered arcs and gaps in diagram units without React or a DOM. */

import { expect, it } from "vite-plus/test";

import { clip, runs } from "./clearance.ts";
import { layoutConnectors, projectLabel, type RoutedInput } from "./routing.ts";

const horizontal: RoutedInput = {
  id: "bus",
  source: { x: 0, y: 60 },
  target: { x: 240, y: 60 },
  sourcePosition: "right",
  targetPosition: "left",
  data: { kind: "connect" },
};
const vertical: RoutedInput = {
  id: "wire",
  source: { x: 120, y: 0 },
  target: { x: 120, y: 120 },
  sourcePosition: "bottom",
  targetPosition: "top",
  data: { kind: "connect" },
};
const measure = (): number => 40;

it("jumps upward once and opens the underpass at the crest regardless of direction", () => {
  const result = layoutConnectors([vertical, horizontal], measure);
  expect(result.get("bus")?.path).toContain("A 7,7 0 0 1 127,60");
  expect(result.get("wire")?.path).toBe("M 120,0 L 120,50 M 120,56 L 120,120");
  const reverse = layoutConnectors(
    [
      {
        ...horizontal,
        source: horizontal.target,
        target: horizontal.source,
        sourcePosition: "left",
        targetPosition: "right",
      },
      vertical,
    ],
    measure,
  );
  expect(reverse.get("bus")?.path).toContain("A 7,7 0 0 0 113,60");
  expect(reverse.get("wire")?.path).toBe(result.get("wire")?.path);
});

it("excludes endpoints, parallel runs and disabled jumps", () => {
  const endpoint = { ...vertical, target: { x: 120, y: 60 } };
  const parallel = { ...horizontal, id: "second" };
  expect(layoutConnectors([endpoint, horizontal, parallel], measure).get("bus")?.path).toBe(
    "M 0,60 L 240,60",
  );
  expect(
    layoutConnectors([vertical, horizontal], measure, { jumpRadius: 0 }).get("wire")?.path,
  ).toBe("M 120,0 L 120,120");
});
it("reserves a label across both paths and restores the jump after the label slides away", () => {
  const data = { kind: "connect", label: "speed" } as const;
  const lines = layoutConnectors([vertical, { ...horizontal, data }], measure);
  expect(lines.get("bus")?.path).toBe("M 0,60 L 94,60 M 146,60 L 240,60");
  expect(lines.get("wire")?.path).toBe("M 120,0 L 120,48 M 120,72 L 120,120");
  const moved = layoutConnectors(
    [vertical, { ...horizontal, data: { ...data, labelAt: 0.25 } }],
    measure,
  );
  expect(moved.get("bus")?.path).toContain(" A ");
});
it("merges overlapping padded text bounds and clips a manual diagonal", () => {
  const textBounds = [
    { x: 30, y: 50, width: 20, height: 20 },
    { x: 45, y: 50, width: 20, height: 20 },
  ];
  const diagram = layoutConnectors([horizontal], measure, { textBounds, textPadding: 5 });
  expect(diagram.get("bus")?.path).toBe("M 0,60 L 25,60 M 70,60 L 240,60");
  const diagonal = layoutConnectors(
    [
      {
        ...horizontal,
        source: { x: 0, y: 0 },
        target: { x: 100, y: 100 },
        data: { kind: "connect", waypoints: [{ x: 40, y: 40 }] },
      },
    ],
    measure,
    { textBounds, textPadding: 5 },
  );
  expect(diagonal.get("bus")?.path).toBe("M 0,0 L 45,45 M 70,70 L 100,100");
});
it("detours between the endpoint run-outs and respects explicit waypoints", () => {
  const box = { x: 90, y: 30, width: 40, height: 55 };
  const diagram = layoutConnectors([horizontal], measure, { obstacles: [box] });
  const route = diagram.get("bus");
  expect(route?.warnings).toEqual([]);
  expect(route?.path).toContain(" Q ");
  expect(runs(route?.points ?? []).every((run) => !clip(run, box))).toBe(true);
  const manual = layoutConnectors(
    [{ ...horizontal, data: { kind: "connect", waypoints: [{ x: 100, y: 60 }] } }],
    measure,
    { obstacles: [box] },
  );
  expect(manual.get("bus")?.points).toEqual([horizontal.source, horizontal.target]);
  expect(manual.get("bus")?.path).toBe("M 0,60 L 90,60 M 130,60 L 240,60");
});
it("projects onto the closest run, including backtracking and endpoint clamps", () => {
  const points = [
    { x: 120, y: 10 },
    { x: 20, y: 10 },
    { x: 20, y: 110 },
  ];
  expect(projectLabel(points, { x: 150, y: 15 })).toBe(0);
  expect(projectLabel(points, { x: 15, y: 60 })).toBe(0.75);
  expect(projectLabel(points, { x: 20, y: 310 })).toBe(1);
  expect(projectLabel([], { x: 0, y: 0 })).toBe(0);
});
it("rejects ambiguous connector identities", () => {
  expect(() => layoutConnectors([vertical, vertical], measure)).toThrow("Duplicate connector ID");
});

it("keeps jump crests clear of nearby text", () => {
  const result = layoutConnectors([horizontal, vertical], measure, {
    textPadding: 0,
    textBounds: [{ x: 121, y: 51, width: 5, height: 6 }],
  });
  expect(result.get("bus")?.path).not.toContain(" A ");
  expect(result.get("wire")?.path).toBe("M 120,0 L 120,120");
});
