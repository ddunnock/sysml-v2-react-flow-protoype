// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Check containment projections without a React Flow store. */

import assert from "node:assert/strict";

import { handleId } from "sysml-v2-react-flow-prototype/flow/handles";
import { layoutFlowHierarchy } from "sysml-v2-react-flow-prototype/flow/hierarchy";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { layoutHierarchy } from "sysml-v2-react-flow-prototype/hierarchy";
import { layoutElement } from "sysml-v2-react-flow-prototype/layout";
import { expect, test } from "vite-plus/test";

import { hierarchyFixture } from "#/demo/hierarchy-fixture.ts";

const measure = (text: string): number => text.length * 7;
const parent = {
  type: "elementBox",
  id: "p",
  position: { x: 20, y: 40 },
  data: { keyword: "part", name: "root", container: { padding: 16 } },
} as const;
const child = {
  type: "elementBox",
  id: "a",
  parentId: "p",
  position: { x: 30, y: 90 },
  data: { keyword: "action", name: "child", container: {} },
} as const;
const leaf = {
  type: "control",
  id: "b",
  parentId: "a",
  position: { x: 200, y: 100 },
  data: { control: "decision" },
} as const;

test("unordered occurrences fit from the leaves up and retain the source geometry", () => {
  const nodes = [leaf, child, parent];
  const before = structuredClone(nodes);
  const [root, inner, symbol] = layoutHierarchy(nodes, measure);
  expect(root?.layout).toMatchObject({ width: 312, height: 304 });
  expect(inner?.layout).toMatchObject({ width: 266, height: 182 });
  expect(symbol).toMatchObject({ absolute: { x: 250, y: 230 }, depth: 2 });
  expect(nodes).toEqual(before);
});
test("frames protect headers and exposed port labels even with a centered child origin", () => {
  const frame = {
    id: "p",
    type: "package",
    position: { x: 5, y: 7 },
    data: { frame: true, name: "Pkg" },
  } as const;
  const item = {
    ...child,
    position: { x: -20, y: 0 },
    origin: [0.5, 0.5],
    data: { ...child.data, ports: [{ side: "W", id: "W", name: "input" }] },
  } as const;
  const [outer, inside] = layoutHierarchy([item, frame], measure);
  assert.ok(outer && inside);
  expect(inside.absolute.x).toBe(5 + 24 + 12 + 35);
  expect(inside.absolute.y).toBe(7 + outer.layout.headerHeight + 24);
  expect(inside.position.x).toBe(inside.absolute.x - 5 + inside.layout.width / 2);
  expect(outer.layout.width).toBeGreaterThan(inside.layout.width + 48);
});
test("folds and explicit visibility survive repeated projections", () => {
  const collapsed = { ...child, data: { ...child.data, view: { collapsed: true } } };
  const edge = { id: "inner", type: "connector", source: "a", target: "b" } as const;
  const hidden = layoutFlowHierarchy([collapsed, parent, leaf], [edge], measure);
  expect(hidden.nodes.map((n) => n.hidden)).toEqual([false, false, true]);
  expect(hidden.edges[0]?.hidden).toBe(true);
  expect(hidden.nodes[0]?.height).toBeLessThan(304);
  const shown = layoutFlowHierarchy([child, parent, leaf], [edge], measure);
  expect(shown.edges[0]?.hidden).toBeUndefined();
  expect(shown.nodes[0]?.height).toBe(304);
  const secret = layoutFlowHierarchy([parent, { ...child, hidden: true }, leaf], [edge], measure);
  expect(secret.nodes.map((n) => n.hidden)).toEqual([false, true, true]);
  expect(secret.nodes[0]?.height).toBe(98);
});
test("invalid ownership fails before React Flow sees a partial graph", () => {
  expect(() => layoutHierarchy([parent, parent], measure)).toThrow(/unique/);
  expect(() => layoutHierarchy([leaf], measure)).toThrow(/Missing parent/);
  expect(() => layoutHierarchy([{ ...parent, parentId: "a" }, child], measure)).toThrow(/cycle/);
  expect(() =>
    layoutHierarchy([{ ...parent, data: { keyword: "part", name: "leaf" } }, child], measure),
  ).toThrow(/frame or container/);
  expect(() =>
    layoutHierarchy([{ ...parent, data: { ...parent.data, container: { padding: -1 } } }], measure),
  ).toThrow(RangeError);
});
test("each boundary port has separate inward and outward faces", () => {
  const layout = layoutElement({ ...parent.data, ports: [{ id: "bus", side: "E" }] }, measure);
  const [outer, inside] = layout.anchors.slice(-2);
  assert.ok(outer && inside);
  expect(outer.side).toBe("E");
  expect(inside.side).toBe("W");
  expect(outer.at.x - inside.at.x).toBe(18);
  expect(handleId(outer.attachment, "source")).toBe("port:bus:source");
  expect(handleId(inside.attachment, "source")).toBe("inside:bus:source");
});
test("external wires avoid an unrelated container but internal wires use its body", () => {
  const nodes: NotationNode[] = [
    {
      ...parent,
      position: { x: 200, y: 0 },
      data: { ...parent.data, container: { minWidth: 180, minHeight: 220 } },
    },
    { type: "control", data: { control: "start" }, id: "start", position: { x: 0, y: 98 } },
    { type: "control", data: { control: "done" }, id: "end", position: { x: 550, y: 95 } },
  ];
  const edge: ConnectorEdge = {
    id: "across",
    source: "start",
    target: "end",
    sourceHandle: "side:E:source",
    targetHandle: "side:W:target",
    type: "connector",
    data: { kind: "connect" },
  };
  const route = layoutFlowConnectors(nodes, [edge], { measure }).get("across");
  expect(route?.points?.some((pt) => pt.y < 0 || pt.y > 220)).toBe(true);
  const fixture = hierarchyFixture();
  const graph = layoutFlowHierarchy(fixture.nodes, fixture.edges, measure);
  const paths = layoutFlowConnectors(graph.nodes, graph.edges, { measure });
  expect(paths.size).toBe(9);
  for (const [id, path] of paths) {
    expect(path.warnings, id).toEqual([]);
  }
  expect(paths.get("input")?.points).toHaveLength(2);
});

test("layout and routing reject a finite position with an overflowing right edge", () => {
  const huge = {
    ...parent,
    position: { x: Number.MAX_VALUE, y: 0 },
    data: { ...parent.data, container: { minWidth: Number.MAX_VALUE } },
  };
  expect(() => layoutHierarchy([huge], measure)).toThrow(/Invalid geometry for occurrence: p/);
  expect(() => layoutFlowConnectors([huge], [], { measure })).toThrow(
    /Invalid geometry for occurrence: p/,
  );
});

test("routing resolves unordered parents and excludes descendants of hidden frames", () => {
  const fixture = hierarchyFixture();
  const { nodes, edges } = layoutFlowHierarchy(fixture.nodes, fixture.edges, measure);
  const paths = layoutFlowConnectors(nodes, edges, { measure });
  expect(layoutFlowConnectors(nodes.toReversed(), edges, { measure })).toEqual(paths);
  const hidden = nodes.map((n) => (n.parentId === undefined ? { ...n, hidden: true } : n));
  expect(layoutFlowConnectors(hidden, edges, { measure }).size).toBe(0);
  expect(() => layoutFlowConnectors([child], [], { measure })).toThrow(/Missing parent/);
});
