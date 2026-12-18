// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Cached edits must agree with a fresh layout at every step. */
import {
  createFlowHierarchy,
  layoutFlowHierarchy,
} from "sysml-v2-react-flow-prototype/flow/hierarchy";
import { createFlowRouter, layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import { createHierarchyLayout } from "sysml-v2-react-flow-prototype/hierarchy";
import {
  createConnectorRouter,
  layoutConnectors,
  type RoutedInput,
  type RoutingOptions,
} from "sysml-v2-react-flow-prototype/routing";
import { expect, test } from "vite-plus/test";

import { scaleFixture } from "#/demo/scale-fixture.ts";
import { SpatialIndex } from "#/model/spatial.ts";

const measure = (text: string): number => text.length * 7;
test("spatial queries include boundaries and oversized boxes once, in insertion order", () => {
  const index = new SpatialIndex<number>();
  index.add({ x: -50000, y: 0, width: 100000, height: 12 }, -1);
  for (let i = 0; i < 40; i++) {
    index.add({ x: (i - 1) * 192, y: -192, width: 192, height: 192 }, i);
  }
  expect(index.query({ x: 0, y: 0, width: 192, height: 0 })).toEqual([-1, 0, 1, 2]);
  expect(index.query({ x: -100000, y: -1, width: 200000, height: 1 })).toHaveLength(41);
});

test("selection reuses routes and a single move only measures nearby connector labels", () => {
  const { nodes, edges } = scaleFixture(100);
  let labels = 0;
  const route = createFlowRouter((text) => {
    if (text.startsWith("signal")) {
      labels++;
    }
    return measure(text);
  });
  const first = route(nodes, edges);
  expect(labels).toBe(edges.length);
  labels = 0;
  expect(
    route(
      nodes.map((n) => ({ ...n, selected: true })),
      edges,
    ),
  ).toBe(first);
  const moved = nodes.map((n, i) => (i === 0 ? { ...n, position: { x: 10, y: 0 } } : n));
  expect(route(moved, edges)).toEqual(layoutFlowConnectors(moved, edges, { measure }));
  expect(labels).toBeGreaterThan(0);
  expect(labels).toBeLessThan(4);
  const hidden = moved.map((n, i) => (i === 1 ? { ...n, hidden: true } : n));
  expect(route(hidden, edges)).toEqual(layoutFlowConnectors(hidden, edges, { measure }));
  expect(route(nodes, edges)).toEqual(first);
});

test("hierarchy retains unchanged occurrences and measures changed data", () => {
  const { nodes, edges } = scaleFixture(10);
  let calls = 0;
  const place = createFlowHierarchy(
    createHierarchyLayout((text) => {
      calls++;
      return measure(text);
    }),
  );
  const first = place(nodes, edges);
  calls = 0;
  const moved = nodes.map((n, i) => (i === 0 ? { ...n, position: { x: 10, y: 0 } } : n));
  const next = place(moved, edges);
  expect(next.nodes[1]).toBe(first.nodes[1]);
  expect(calls).toBe(0);
  const renamed = moved.map((n, i) =>
    i === 1 && n.type === "elementBox"
      ? { ...n, data: { ...n.data, name: "A much wider module with a new name" } }
      : n,
  );
  expect(place(renamed, edges)).toEqual(layoutFlowHierarchy(renamed, edges, measure));
  expect(calls).toBeGreaterThan(0);
});

test("edits to obstacles, reservations, order and crossings invalidate affected geometry", () => {
  const route = createConnectorRouter(measure);
  const a: RoutedInput = {
    id: "a",
    source: { x: 0, y: 0 },
    target: { x: 400, y: 0 },
    sourcePosition: "right",
    targetPosition: "left",
    data: { kind: "connect", label: "signal" },
  };
  const b: RoutedInput = {
    ...a,
    id: "b",
    source: { x: 200, y: -150 },
    target: { x: 200, y: 200 },
    sourcePosition: "bottom",
    targetPosition: "top",
  };
  const box = { x: 150, y: -25, width: 60, height: 50 };
  function check(inputs: RoutedInput[], options: RoutingOptions = {}): void {
    expect(route(inputs, options)).toEqual(layoutConnectors(inputs, measure, options));
  }
  check([a]);
  check([a], { obstacles: [box] });
  check([a]);
  check([a, b]);
  check([{ ...a, data: { kind: "connect", label: "moved", labelAt: 0.2 } }, b]);
  check([b, a], { jumpRadius: 0, textPadding: 14, textBounds: [box] });
  check([b, a]);
  expect(() => route([a, a])).toThrow("Duplicate");
  check([b, a]);
  check([]);
  check([a, b]);
});
