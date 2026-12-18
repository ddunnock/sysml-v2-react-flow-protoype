// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Exercise layout and view edits through the installed public contracts. */
import { arrangeDiagram } from "sysml-v2-react-flow-prototype/arrange";
import { layoutConnector } from "sysml-v2-react-flow-prototype/connectors";
import {
  commit,
  history,
  insertBend,
  redo,
  resolveMove,
  snapPoint,
  undo,
} from "sysml-v2-react-flow-prototype/editing";
import { layoutHierarchy, type HierarchyNode } from "sysml-v2-react-flow-prototype/hierarchy";
import { expect, test } from "vite-plus/test";

import { hierarchyFixture } from "#/demo/hierarchy-fixture.ts";

const measure = (text: string): number => text.length * 7;
const nodes: HierarchyNode[] = ["a", "b", "c"].map((id, i) => ({
  id,
  type: "elementBox",
  position: { x: 200 * i, y: 50 },
  data: { keyword: "part", name: id },
}));
const edges = [
  { source: "a", target: "b" },
  { source: "b", target: "c" },
];

test("automatic positions follow directed dependencies and remain deterministic for cycles", () => {
  const original = structuredClone(nodes);
  const ordered = arrangeDiagram(nodes.toReversed(), edges, { measure });
  expect(ordered.map((n) => n.position.x)).toEqual([464, 244, 24]);
  const loop = [...edges, { source: "c", target: "a" }];
  const down = arrangeDiagram(nodes, loop, { direction: "down", measure });
  expect(down.map((n) => n.position.y)).toEqual([24, 214, 404]);
  expect(arrangeDiagram(down, loop, { direction: "down", measure })).toEqual(down);
  expect(nodes).toEqual(original);
  expect(() => arrangeDiagram(nodes, [], { layerGap: -5, measure })).toThrow(RangeError);
});
test("arrangement respects parents, port labels and independent fold states", () => {
  const graph = hierarchyFixture();
  const input = graph.nodes.map((n) =>
    n.type === "elementBox" && n.id === "stage"
      ? { ...n, data: { ...n.data, view: { collapsed: true } } }
      : n,
  );
  const ordered = arrangeDiagram(input, graph.edges, { measure });
  expect(ordered.find((n) => n.id === "regulator")).toEqual(
    input.find((n) => n.id === "regulator"),
  );
  const plan = layoutHierarchy(ordered, measure);
  expect(plan.find((n) => n.id === "regulator")?.hidden).toBe(true);
  for (const item of plan.filter((p) => !p.hidden)) {
    const owner = ordered.find((n) => n.id === item.id)?.parentId;
    const frame = plan.find((p) => p.id === owner);
    if (frame) {
      expect(item.absolute.x).toBeGreaterThan(frame.absolute.x);
      expect(item.absolute.y).toBeGreaterThan(frame.absolute.y + frame.layout.headerHeight);
      expect(item.absolute.x + item.layout.width).toBeLessThan(
        frame.absolute.x + frame.layout.width,
      );
      expect(item.absolute.y + item.layout.height).toBeLessThan(
        frame.absolute.y + frame.layout.height,
      );
    }
  }
});
test("guides align nearby boxes while collision correction keeps siblings apart", () => {
  const near = resolveMove(nodes, { id: "a", position: { x: 43, y: 53 } }, { measure });
  expect(near.position.y).toBe(50);
  expect(near.guides).toContainEqual(expect.objectContaining({ axis: "y", at: 50 }));
  const blocked = resolveMove(nodes, { id: "a", position: { x: 200, y: 50 } }, { measure });
  expect(Math.abs(blocked.position.y - 50)).toBeGreaterThanOrEqual(62);
  expect(blocked.guides.some((g) => g.axis === "y")).toBe(false);
  expect(() =>
    resolveMove(nodes, { id: "a", position: { x: 0, y: 0 } }, { measure, clearance: -1 }),
  ).toThrow(RangeError);
});
test("grid applies to diagram coordinates inside offset frames", () => {
  const frame = {
    id: "f",
    type: "package",
    position: { x: 13, y: 7 },
    data: { name: "Box", frame: true },
  } as const;
  const children = nodes.map((n) => ({ ...n, parentId: "f" }));
  const next = resolveMove(
    [frame, ...children],
    { id: "a", position: { x: 54, y: 75 } },
    { measure, grid: 20 },
  );
  expect(next.position).toEqual({ x: 47, y: 73 });
  expect(snapPoint({ x: -41, y: 75 }, 20)).toEqual({ x: -40, y: 80 });
  expect(() => snapPoint({ x: 0, y: 0 }, Infinity)).toThrow(RangeError);
});
test("insert a bend without moving endpoints or discarding existing vertices", () => {
  const route = layoutConnector(
    {
      source: { x: 0, y: 0 },
      target: { x: 300, y: 100 },
      sourcePosition: "right",
      targetPosition: "left",
      data: {
        kind: "definedBy",
        waypoints: [
          { x: 150, y: 0 },
          { x: 150, y: 100 },
        ],
      },
    },
    measure,
  );
  expect(insertBend(route, 1)).toEqual([
    { x: 150, y: 0 },
    { x: 150, y: 50 },
    { x: 150, y: 100 },
  ]);
  expect(() => insertBend(route, 4)).toThrow(RangeError);
});
test("a gesture takes one undo step and fresh edits invalidate redo", () => {
  const drag = commit(commit(history(1), 2, 7), 3, 7);
  expect(drag.past).toEqual([1]);
  expect(undo(drag).present).toBe(1);
  expect(redo(undo(drag)).present).toBe(3);
  expect(commit(undo(drag), 4).future).toEqual([]);
  let timeline = history(0);
  for (let i = 1; i <= 110; i++) {
    timeline = commit(timeline, i);
  }
  expect(timeline.past).toHaveLength(100);
  expect(timeline.past[0]).toBe(10);
});
