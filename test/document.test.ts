// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Check versioned view interchange independently of the host and browser. */
import {
  parseDiagram,
  serializeDiagram,
  type DiagramSettings,
} from "sysml-v2-react-flow-prototype/document";
import { expect, test } from "vite-plus/test";

import { actionFixture, stateFixture } from "#/demo/behavior-fixtures.ts";
import {
  catalogFixture,
  propulsionFixture,
  routingFixture,
  sysmlFixture,
} from "#/demo/fixtures.ts";
import { hierarchyFixture } from "#/demo/hierarchy-fixture.ts";

const settings: DiagramSettings = {
  id: "demo",
  title: "Motor & drive",
  mode: "dark",
  palette: "family",
  grid: 20,
  viewport: { x: 12, y: -32, zoom: 0.5 },
};
const measure = (text: string): number => text.length * 7;
for (const make of [
  propulsionFixture,
  catalogFixture,
  routingFixture,
  sysmlFixture,
  hierarchyFixture,
  actionFixture,
  stateFixture,
]) {
  test("portable presentation survives a round trip for " + make.name, () => {
    const input = make(measure);
    const json = serializeDiagram(input, settings);
    const doc = parseDiagram(json);
    expect(doc.settings).toEqual(settings);
    expect(doc.nodes).toEqual(input.nodes.map(({ draggable: _drag, ...n }) => n));
    expect(doc.edges).toEqual(input.edges.map(({ selectable: _select, ...e }) => e));
    expect(serializeDiagram(doc, doc.settings)).toBe(json);
  });
}
test("folded internal routes and labels survive without runtime properties", () => {
  const initial = hierarchyFixture();
  const nodes = initial.nodes.map((n) =>
    n.id === "stage" && n.type === "elementBox"
      ? {
          ...n,
          selected: true,
          measured: { width: 300 },
          data: { ...n.data, view: { collapsed: true }, transient: 123 },
        }
      : n,
  );
  const edges = initial.edges.map((e) =>
    e.data
      ? { ...e, selected: true, data: { ...e.data, labelAt: 0.25, waypoints: [{ x: 330, y: 40 }] } }
      : e,
  );
  const json = serializeDiagram({ nodes, edges }, settings);
  expect(json).not.toMatch(/selected|measured|transient|draggable/);
  const doc = parseDiagram(json);
  expect(doc.nodes.find((n) => n.id === "stage")?.data).toMatchObject({
    view: { collapsed: true },
  });
  expect(doc.edges[0]?.data).toMatchObject({ labelAt: 0.25, waypoints: [{ x: 330, y: 40 }] });
  expect(doc.edges).toHaveLength(9);
});
test("reject invalid, ambiguous and incompatible documents", () => {
  const doc = parseDiagram(serializeDiagram(hierarchyFixture(), settings));
  const [node] = doc.nodes;
  const [edge] = doc.edges;
  for (const fields of [
    { format: "other" },
    { version: 2 },
    { nodes: null },
    { nodes: [node, node] },
    { nodes: [{ ...node, parentId: node?.id }] },
    { nodes: [{ ...node, position: { x: "2", y: 0 } }] },
    { settings: { ...settings, viewport: { x: 0, y: 0, zoom: 0 } } },
    { edges: [edge, edge] },
    { edges: [{ ...edge, target: "missing" }] },
    { edges: [{ ...edge, sourceHandle: "port:missing:source" }] },
    { edges: [{ ...edge, data: { kind: "bad" } }] },
    { edges: [{ ...edge, data: { kind: "connect", labelAt: 3 } }] },
    { edges: [{ ...edge, data: { kind: "connect", waypoints: [null] } }] },
  ]) {
    expect(() => parseDiagram(JSON.stringify({ ...doc, ...fields }))).toThrow();
  }
  expect(() => parseDiagram("{")).toThrow();
  expect(() => serializeDiagram(doc, { ...settings, grid: Infinity })).toThrow();
});

test("nested validation identifies the exact port in the document", () => {
  const json = JSON.stringify({
    format: "sysml-diagram",
    version: 1,
    settings,
    nodes: [
      {
        type: "elementBox",
        id: "pump",
        position: { x: 0, y: 0 },
        data: {
          keyword: "part",
          name: "pump",
          ports: [
            { id: "in", side: "W" },
            { id: "out", side: "E", offset: 2 },
          ],
        },
      },
    ],
    edges: [],
  });
  expect(() => parseDiagram(json)).toThrow(
    "nodes[0].data.ports[1].offset — Number outside the permitted range",
  );
});
