// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Validate short routes away from the diagram origin. */

import { it, expect } from "vite-plus/test";

import { layoutConnector } from "./connector-layout.ts";

it.each(["definedBy", "compositeOf"] as const)(
  "suppresses a %s label when clearance consumes the path",
  (kind) => {
    const layout = layoutConnector(
      {
        source: { x: 500, y: 300 },
        target: { x: 509, y: 300 },
        sourcePosition: "right",
        targetPosition: "left",
        data: { kind, label: "occupied" },
      },
      () => 45,
    );
    expect(layout.plan).toBeNull();
    expect(layout.path).toBe("M 500,300 L 509,300");
    expect(layout.warnings.length).toBeGreaterThan(0);
    expect(layout.tooltip).toContain("occupied");
  },
);
it("retains the midpoint halo for an untrimmed short line", () => {
  const layout = layoutConnector(
    {
      source: { x: 500, y: 300 },
      target: { x: 510, y: 300 },
      sourcePosition: "right",
      targetPosition: "left",
      data: { kind: "connect", label: "too long", waypoints: [{ x: 505, y: 300 }] },
    },
    () => 100,
  );
  expect(layout.plan).toMatchObject({ point: { x: 505, y: 300 }, gap: null });
});
