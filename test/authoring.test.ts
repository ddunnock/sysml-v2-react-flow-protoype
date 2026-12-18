// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Exercise structural edits, attachment rules and revision boundaries. */
import { createDiagram } from "sysml-v2-react-flow-prototype/document";
import {
  applyAuthoring,
  copySelection,
  indexConnections,
  type AuthoringCommand,
} from "sysml-v2-react-flow-prototype/flow/authoring";
import type { DiagramGraph } from "sysml-v2-react-flow-prototype/flow/editor";
import type { ElementBoxNode } from "sysml-v2-react-flow-prototype/flow/types";
import { synchronizeModel } from "sysml-v2-react-flow-prototype/synchronization";
import { expect, test } from "vite-plus/test";

import { driveSnapshot, driveView, modelFixture } from "#/demo/model-fixture.ts";

const measure = (s: string): number => s.length * 7;
const output = { id: "a:b", name: "power", side: "E", direction: "out" } as const;
const supply: ElementBoxNode = {
  id: "s",
  type: "elementBox",
  position: { x: 0, y: 0 },
  data: { keyword: "part", name: "Supply", ports: [output] },
};
const load: ElementBoxNode = {
  id: "t",
  type: "elementBox",
  position: { x: 480, y: 0 },
  data: { keyword: "part", name: "Load", ports: [{ id: "input", direction: "in", side: "W" }] },
};
const base: DiagramGraph = { nodes: [supply, load], edges: [] };
const connection = {
  source: "s",
  sourceHandle: "port:a:b:source",
  target: "t",
  targetHandle: "port:input:target",
};
const wire = { type: "wire", connection, data: { kind: "connect", label: "power" } } as const;
function edit(graph: DiagramGraph, cmd: AuthoringCommand): DiagramGraph {
  return applyAuthoring(graph, cmd, { measure });
}
test("drag feedback checks opaque handles, direction, notation, duplicates and hidden endpoints", () => {
  const { issue } = indexConnections(base, measure);
  expect(issue(wire)).toBeUndefined();
  expect(issue({ ...wire, connection: { ...connection, sourceHandle: "port:a:source" } })).toMatch(
    /visible/,
  );
  expect(
    issue({
      ...wire,
      connection: {
        source: "t",
        target: "s",
        sourceHandle: "port:input:source",
        targetHandle: "port:a:b:target",
      },
    }),
  ).toMatch(/directions/);
  expect(issue({ ...wire, data: { kind: "satisfy" } })).toBeTruthy();
  expect(
    indexConnections({ ...base, nodes: [supply, { ...load, hidden: true }] }, measure).issue(wire),
  ).toMatch(/visible/);
  const graph = edit(base, wire);
  expect(() => edit(graph, wire)).toThrow(/already/);
  expect(base.edges).toHaveLength(0);
});
test("port movement preserves identity and reconnection frees the old port", () => {
  const graph = edit(base, wire);
  const change = {
    type: "port",
    nodeId: "s",
    port: { ...output, side: "N", offset: 0.3 },
  } as const;
  const moved = edit(graph, change);
  expect(moved.edges).toBe(graph.edges);
  expect(() => edit(moved, { ...change, remove: true })).toThrow(/Disconnect/);
  const next = edit(moved, {
    ...wire,
    edgeId: "wire-1",
    connection: { ...connection, sourceHandle: "side:S:source" },
  });
  expect(next.edges).toMatchObject([
    { id: "wire-1", data: { label: "power" }, sourceHandle: "side:S:source" },
  ]);
  expect(edit(next, { ...change, remove: true }).nodes[0]?.data).toMatchObject({ ports: [] });
});
test("copy remaps descendants and translates world bends exactly once", () => {
  const root: ElementBoxNode = {
    ...supply,
    id: "root",
    data: { name: "Frame", keyword: "part", container: {} },
    selected: true,
  };
  const graph: DiagramGraph = {
    nodes: [root, { ...supply, parentId: "root" }, { ...load, parentId: "root" }],
    edges: [
      {
        ...connection,
        id: "line",
        type: "connector",
        data: { ...wire.data, waypoints: [{ x: 90, y: 90 }] },
      },
    ],
  };
  const copy = edit(graph, {
    type: "paste",
    fragment: copySelection(graph, measure),
    offset: { x: 30, y: 40 },
  });
  expect(copy.nodes.slice(3)).toMatchObject([
    { id: "element-1", position: { x: 30, y: 40 } },
    { parentId: "element-1", position: supply.position },
    { parentId: "element-1", position: load.position },
  ]);
  expect(copy.edges[1]).toMatchObject({
    source: "element-2",
    target: "element-3",
    data: { waypoints: [{ x: 120, y: 130 }] },
  });
  expect(edit(copy, { type: "delete" }).edges).toEqual(graph.edges);
  expect(edit(copy, { type: "delete" }).nodes).toHaveLength(3);
});
test("linked edits survive refresh and orphaned local wires block installation", () => {
  const doc = modelFixture();
  const context = { measure, model: doc.settings.model };
  expect(() => applyAuthoring(doc, { type: "clear" }, context)).toThrow(/model-owned/);
  const graph = applyAuthoring(doc, { type: "insert", node: supply }, context);
  const local = applyAuthoring(
    graph,
    {
      ...wire,
      data: { kind: "dependency" },
      connection: { ...connection, target: "monitor", targetHandle: "side:N:target" },
    },
    context,
  );
  const previous = createDiagram(local, doc.settings);
  const result = synchronizeModel(driveSnapshot("B"), driveView, previous);
  expect(result.document.nodes.some((n) => n.id === "s")).toBe(true);
  expect(result.document.edges.some((e) => e.source === "s")).toBe(true);
  expect(result.changes.nodes.removed).not.toContain("s");
  expect(() => synchronizeModel(driveSnapshot("C"), driveView, previous)).toThrow(/endpoint/);
});
