// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Check the public navigation contract separately from the viewport. */
import { createAccessibleGraph } from "sysml-v2-react-flow-prototype/flow/accessibility";
import type { DiagramGraph } from "sysml-v2-react-flow-prototype/flow/editor";
import { expect, test } from "vite-plus/test";

import { scaleFixture } from "#/demo/scale-fixture.ts";

test("wrapper names include ports, update on rename and preserve host labels", () => {
  const describe = createAccessibleGraph();
  const graph = scaleFixture(8);
  const first = describe(graph);
  expect(first.edges[0]?.ariaLabel).toBe(
    "Connection, signal 1, from unit0 : Module, port out, to unit1 : Module, port in",
  );
  const renamed = describe({
    ...graph,
    nodes: graph.nodes.map((node, i) => (i === 1 ? { ...node, ariaLabel: "Sensor" } : node)),
  });
  expect(renamed.edges[0]?.ariaLabel).toContain("to Sensor");
  expect(renamed.nodes[0]).toBe(first.nodes[0]);
  expect(renamed.edges[1]).toBe(first.edges[1]);
  expect(graph.nodes[0]?.ariaLabel).toBeUndefined();
  expect(
    describe({ ...graph, edges: graph.edges.map((e) => ({ ...e, ariaLabel: "Cable" })) }).edges[0]
      ?.ariaLabel,
  ).toBe("Cable");
});

test("navigation excludes hidden and unfocusable entries, with separate node and edge IDs", () => {
  const graph: DiagramGraph = {
    nodes: [
      { id: "same", type: "control", position: { x: 0, y: 0 }, data: { control: "start" } },
      {
        id: "end",
        type: "control",
        position: { x: 45, y: 0 },
        data: { control: "done" },
        focusable: false,
      },
      {
        id: "frame",
        type: "package",
        position: { x: 90, y: 0 },
        data: { name: "House" },
        hidden: true,
      },
    ],
    edges: [
      { id: "same", source: "same", target: "end" },
      { id: "other", source: "end", target: "frame" },
      { id: "missing", source: "same", target: "gone" },
    ],
  };
  expect(createAccessibleGraph()(graph).items).toEqual([
    { id: "same", kind: "node", label: "start" },
    { id: "same", kind: "edge", label: "Connector, from start, to done" },
  ]);
});
