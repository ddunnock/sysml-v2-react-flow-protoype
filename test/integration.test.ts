// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Projection and model refresh use public contracts. */
import {
  createDiagram,
  parseDiagram,
  serializeDiagram,
  type DiagramDocument,
} from "sysml-v2-react-flow-prototype/document";
import {
  projectModel,
  type ModelSnapshot,
  type ModelView,
} from "sysml-v2-react-flow-prototype/integration";
import { expect, test } from "vite-plus/test";

import { driveSnapshot, driveView, modelFixture } from "#/demo/model-fixture.ts";

const model = driveSnapshot("A");
const revision = driveSnapshot("B");
function edited(): DiagramDocument {
  const doc = modelFixture();
  const nodes = doc.nodes.map((n) =>
    n.id === "inverter-power" && n.type === "elementBox"
      ? { ...n, position: { x: 450, y: 140 }, data: { ...n.data, view: { collapsed: true } } }
      : n,
  );
  const edges = doc.edges.map((e) =>
    e.data ? { ...e, data: { ...e.data, labelAt: 0, waypoints: [{ x: 250, y: 172 }] } } : e,
  );
  return createDiagram(
    { nodes, edges },
    { ...doc.settings, mode: "dark", grid: 20, viewport: { x: 4, y: 3, zoom: 1.5 } },
  );
}
test("model identity survives projection into independently placed occurrences", () => {
  const doc = modelFixture();
  const occurrences = doc.nodes.filter((n) => n.data.ref === "i01");
  expect(occurrences.map((n) => n.id)).toEqual(["inverter-power", "inverter-control"]);
  expect(occurrences[0]?.data).toMatchObject({
    name: "drive : Inverter",
    compartments: [{ title: "attributes", items: [{ ref: "a01" }] }],
  });
  expect(occurrences[1]?.data).toMatchObject({
    ports: expect.arrayContaining([
      expect.objectContaining({ id: "i01.cmd", side: "W", ref: "i01.cmd" }),
    ]),
  });
  expect(doc.nodes.some((n) => n.data.ref === "d01")).toBe(false);
  expect(doc.edges[0]).toMatchObject({
    sourceHandle: "port:b01.out:source",
    targetHandle: "port:i01.in:target",
    data: { ref: "r01" },
  });
});
test("refresh replaces semantic content after a file round trip and keeps presentation edits", () => {
  const doc = edited();
  const json = serializeDiagram(doc, doc.settings);
  const next = projectModel(revision, driveView, parseDiagram(json));
  expect(next.settings).toEqual({ ...doc.settings, model: { id: model.id, revision: "B" } });
  expect(next.nodes.find((n) => n.id === "inverter-power")).toMatchObject({
    position: { x: 450, y: 140 },
    data: { view: { collapsed: true }, name: "drive : SiCInverter" },
  });
  expect(next.nodes.find((n) => n.id === "inverter-control")?.data).not.toHaveProperty("view");
  expect(next.edges.find((e) => e.id === "request")?.data).toMatchObject({
    label: "Torque demand",
    labelAt: 0,
    waypoints: [{ x: 250, y: 172 }],
  });
  expect(serializeDiagram(doc, doc.settings)).toBe(json);
  expect(projectModel(revision, driveView, next)).toEqual(next);
});
test("a replacement parent invalidates descendant placement and affected routes only", () => {
  const nodes = driveView.nodes.map((n) => (n.id === "power" ? { ...n, elementId: "pkg2" } : n));
  const doc = projectModel(revision, { ...driveView, nodes }, edited());
  expect(doc.nodes.find((n) => n.id === "inverter-power")?.position).toEqual({ x: 408, y: 79 });
  expect(doc.edges.find((e) => e.id === "supply")?.data).not.toHaveProperty("waypoints");
  expect(doc.edges.find((e) => e.id === "request")?.data?.waypoints).toHaveLength(1);
});
test("retargeted relationships drop stale bends, removed occurrences disappear and new ones use view defaults", () => {
  const relationships = revision.relationships.map((r) =>
    r.id === "r01" ? { ...r, target: { elementId: "i01", portId: "i01.cmd" } } : r,
  );
  const nodes = [
    ...driveView.nodes.filter((n) => n.id !== "monitor"),
    { id: "added", elementId: "d01", position: { x: 44, y: 55 } },
  ];
  const edges = driveView.edges.filter((e) => e.id !== "status");
  const doc = projectModel(
    { ...revision, relationships },
    { ...driveView, nodes, edges },
    edited(),
  );
  expect(doc.edges[0]?.data).not.toHaveProperty("waypoints");
  expect(doc.edges[0]?.targetHandle).toBe("port:i01.cmd:target");
  expect(doc.nodes.at(-1)).toMatchObject({ id: "added", position: { x: 44, y: 55 } });
  expect(doc.nodes.some((n) => n.id === "monitor")).toBe(false);
  expect(doc.edges).toHaveLength(3);
});
test("ambiguous and dangling bindings fail before replacing the last good document", () => {
  const old = edited();
  const json = serializeDiagram(old, old.settings);
  expect(() => projectModel({ ...model, id: "other" }, driveView, old)).toThrow(/different model/);
  expect(() =>
    projectModel({ ...model, elements: [...model.elements, ...model.elements] }, driveView),
  ).toThrow(/unique/);
  expect(() =>
    projectModel({ ...model, elements: model.elements.filter((e) => e.id !== "d01") }, driveView),
  ).toThrow(/definition/);
  expect(() => projectModel({ ...model, relationships: [] }, driveView)).toThrow(/relationship/);
  const edges = driveView.edges.map((e) => ({ ...e, target: { occurrenceId: "battery" } }));
  expect(() => projectModel(model, { ...driveView, edges }, old)).toThrow(/does not represent/);
  expect(serializeDiagram(old, old.settings)).toBe(json);
});
test("boundary ports, controls and side attachment defaults support mixed diagrams", () => {
  const source: ModelSnapshot = {
    id: "system",
    revision: "X",
    elements: [
      {
        id: "parent",
        type: "part",
        kind: "usage",
        name: "system",
        ports: [
          { id: "p", name: "bus" },
          { id: "q", name: "data" },
        ],
      },
      { id: "child", type: "control", control: "start", name: "begin" },
    ],
    relationships: [
      {
        id: "wire",
        kind: "connect",
        source: { elementId: "parent", portId: "p" },
        target: { elementId: "child" },
      },
    ],
  };
  const view: ModelView = {
    settings: driveView.settings,
    nodes: [
      { id: "a", elementId: "parent", position: { x: 0, y: 0 }, collapsed: true },
      { id: "b", elementId: "child", position: { x: 140, y: 100 }, parentId: "a" },
    ],
    edges: [
      {
        id: "c",
        relationshipId: "wire",
        source: { occurrenceId: "a", inside: true },
        target: { occurrenceId: "b" },
      },
    ],
  };
  const doc = projectModel(source, view);
  expect(doc.nodes[0]?.data).toMatchObject({ ports: [{ offset: 1 / 3 }, { offset: 2 / 3 }] });
  expect(doc.edges[0]).toMatchObject({
    sourceHandle: "inside:p:source",
    targetHandle: "side:W:target",
  });
});
