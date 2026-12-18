// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Exercise the optional engine through public contracts and check the final routed document. */
import ELK from "elkjs/lib/elk.bundled.js";
import {
  arrangeDiagram,
  arrangeWithProvider,
  nativeLayout,
} from "sysml-v2-react-flow-prototype/arrange";
import {
  createDiagram,
  parseDiagram,
  serializeDiagram,
} from "sysml-v2-react-flow-prototype/document";
import { createElkLayout } from "sysml-v2-react-flow-prototype/elk";
import { layoutFlowHierarchy } from "sysml-v2-react-flow-prototype/flow/hierarchy";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import { layoutHierarchy } from "sysml-v2-react-flow-prototype/hierarchy";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import { createConnectorRouter, type ConnectorRouter } from "sysml-v2-react-flow-prototype/routing";
import { expect, test } from "vite-plus/test";

import { routingFixture } from "#/demo/fixtures.ts";
import { hierarchyFixture } from "#/demo/hierarchy-fixture.ts";

const measure = (s: string): number => s.length * 7;
const provider = createElkLayout(new ELK());
test("native provider preserves synchronous layout and rejects invalid results atomically", async () => {
  const { nodes, edges } = routingFixture(measure);
  const original = structuredClone(nodes);
  expect(await arrangeWithProvider(nodes, edges, { measure, provider: nativeLayout })).toEqual(
    arrangeDiagram(nodes, edges, { measure }),
  );
  await expect(
    arrangeWithProvider(nodes, edges, { measure, provider: () => new Map() }),
  ).rejects.toThrow(/every sibling/);
  await expect(
    arrangeWithProvider(nodes, edges, {
      measure,
      provider: (group) => new Map(group.items.map((i) => [i.node.id, { x: NaN, y: 0 }])),
    }),
  ).rejects.toThrow(/Invalid layout position/);
  expect(nodes).toEqual(original);
});
test("ELK respects fixed sides, disjoint identifiers and fractional node origins", async () => {
  const nodes = ["root", "n0"].map((id) => ({
    id,
    type: "elementBox" as const,
    position: { x: 0, y: 0 },
    origin: [0.5, 0.5] as const,
    data: { name: id, keyword: "part", ports: [{ id: "e0", side: "E" as const, name: "output" }] },
  }));
  const edges = [
    { source: "root", target: "n0", sourceHandle: "port:e0:source", targetHandle: "side:W:target" },
  ];
  const arranged = await arrangeWithProvider(nodes, edges, { measure, provider });
  const [a, b] = layoutHierarchy(arranged, measure);
  expect(a && b && b.absolute.x - a.absolute.x - a.layout.width).toBeGreaterThanOrEqual(140);
  expect(await arrangeWithProvider(arranged, edges, { measure, provider })).toEqual(arranged);
});
test("folded children retain local coordinates during ELK layout", async () => {
  const { nodes, edges } = hierarchyFixture();
  const folded = nodes.map((n) =>
    n.id === "stage" && n.type === "elementBox"
      ? { ...n, data: { ...n.data, view: { collapsed: true } } }
      : n,
  );
  const arranged = await arrangeWithProvider(folded, edges, { measure, provider });
  expect(arranged.find((n) => n.id === "regulator")).toEqual(
    nodes.find((n) => n.id === "regulator"),
  );
  expect(layoutHierarchy(arranged, measure).find((n) => n.id === "regulator")?.hidden).toBe(true);
});
test("the canvas and exported document share the injected router after nested ELK layout", async () => {
  const initial = hierarchyFixture();
  const nodes = await arrangeWithProvider(initial.nodes, initial.edges, {
    measure,
    provider,
    direction: "down",
  });
  const graph = layoutFlowHierarchy(nodes, initial.edges, measure);
  const doc = createDiagram(
    { nodes, edges: initial.edges },
    { id: "test", title: "Station", mode: "light", palette: "standard", grid: 0 },
  );
  const restored = parseDiagram(serializeDiagram(doc, doc.settings));
  let calls = 0;
  const native = createConnectorRouter(measure);
  const router: ConnectorRouter = (inputs, space) => {
    calls++;
    expect(space?.router).toBeUndefined();
    return native(inputs, space);
  };
  const routes = layoutFlowConnectors(graph.nodes, graph.edges, { measure, routing: { router } });
  const art = layoutPublication(restored, measure, { routing: { router } });
  expect(calls).toBe(2);
  expect(routes.size).toBe(9);
  const wires = art.layers.filter((l) => "edge" in l);
  expect(wires).toHaveLength(9);
  for (const layer of wires) {
    expect(layer.edge.path).toBe(routes.get(layer.id)?.path);
  }
});
