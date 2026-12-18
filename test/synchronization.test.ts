// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Synchronization handles revision drift, stale edits and unavailable model references. */
import { applyModelDelta, diffModel } from "sysml-v2-react-flow-prototype/delta";
import {
  createDiagram,
  parseDiagram,
  serializeDiagram,
  type DiagramDocument,
} from "sysml-v2-react-flow-prototype/document";
import { projectModel, type ModelSnapshot } from "sysml-v2-react-flow-prototype/integration";
import { synchronizeDelta, synchronizeModel } from "sysml-v2-react-flow-prototype/synchronization";
import { expect, test } from "vite-plus/test";

import { driveSnapshot, driveView, modelFixture } from "#/demo/model-fixture.ts";

const a = driveSnapshot("A"),
  b = driveSnapshot("B"),
  c = driveSnapshot("C");
const delta = diffModel(a, b);
function edited(): DiagramDocument {
  const original = modelFixture();
  const nodes = original.nodes.map((n) =>
    n.type === "elementBox"
      ? {
          ...n,
          position: { x: n.position.x + 30, y: 153 },
          data: { ...n.data, view: { collapsed: true } },
        }
      : n,
  );
  const edges = original.edges.map((e) =>
    e.data ? { ...e, data: { ...e.data, waypoints: [{ x: 320, y: 143 }], labelAt: 0 } } : e,
  );
  return createDiagram({ nodes, edges }, original.settings);
}
function without(id: string): ModelSnapshot {
  return { ...a, revision: "partial", elements: a.elements.filter((e) => e.id !== id) };
}

test("deltas update by identity and preserve untouched records", () => {
  expect(delta.elements.upsert.map((e) => e.id)).toEqual(["d01", "i01"]);
  expect(delta.relationships.upsert.map((e) => e.id)).toEqual(["r03"]);
  const applied = applyModelDelta(a, delta);
  expect(applied).toEqual(b);
  expect(applied.elements[0]).toBe(a.elements[0]);
  expect(applyModelDelta(b, diffModel(b, c))).toEqual(c);
  const additions = diffModel(c, b);
  expect(additions.elements.upsert.map((e) => e.id)).toEqual(["s01"]);
  expect(additions.relationships.upsert.map((e) => e.id)).toEqual(["r04"]);
  const reordered = { ...a, revision: "sort", elements: a.elements.toReversed() };
  expect(diffModel(a, reordered).elements.upsert).toEqual([]);
  expect(applyModelDelta(a, diffModel(a, reordered)).elements).toBe(a.elements);
});
test("wrong model, stale delivery, duplicate writes and conflicting removals are atomic errors", () => {
  const original = JSON.stringify(a);
  expect(() => diffModel(a, a)).toThrow();
  expect(() => diffModel(a, { ...b, id: "other" })).toThrow();
  expect(() => applyModelDelta(b, delta)).toThrow(/mismatch/);
  for (const remove of [["d01"], ["unknown"], ["s01", "s01"]]) {
    expect(() => applyModelDelta(a, { ...delta, elements: { ...delta.elements, remove } })).toThrow(
      /removal/,
    );
  }
  expect(() =>
    applyModelDelta(a, {
      ...delta,
      elements: { remove: [], upsert: [...a.elements, ...a.elements] },
    }),
  ).toThrow(/unique/);
  expect(() =>
    synchronizeDelta(a, delta, { view: driveView, previous: projectModel(b, driveView) }),
  ).toThrow(/Stale/);
  expect(JSON.stringify(a)).toBe(original);
});
test("the change report includes indirect definition changes and preserves unaffected identities", () => {
  const previous = edited();
  const updated = {
    ...a,
    revision: "rename",
    elements: a.elements.map((e) => (e.id === "d01" ? { ...e, name: "NewType" } : e)),
  };
  const result = synchronizeDelta(a, diffModel(a, updated), { previous, view: driveView });
  expect(result.changes.nodes.updated).toEqual(["inverter-power", "inverter-control"]);
  expect(result.changes.edges.updated).toHaveLength(4);
  expect(result.document.nodes[0]).toBe(previous.nodes[0]);
  expect(result.document).toEqual(projectModel(updated, driveView, previous));
  expect(result.issues).toHaveLength(0);
  expect(previous.settings.model?.revision).toBe("A");
});
test("deleted items retain geometry only, survive serialization and recover without stale names", () => {
  const previous = edited();
  const result = synchronizeModel(c, driveView, previous);
  expect(result.changes.nodes.removed).toEqual(["monitor"]);
  expect(result.changes.edges.removed).toEqual(["status"]);
  expect(result.issues.map((i) => i.reason)).toEqual(["element", "relationship"]);
  const { document } = result;
  const json = serializeDiagram(document, document.settings);
  expect(json).not.toContain("Drive status");
  const saved = parseDiagram(json);
  expect(saved.settings.model?.suspended?.nodes[0]?.data).toEqual({
    ref: "s01",
    view: { collapsed: true },
  });
  const recovery = synchronizeModel(a, driveView, saved);
  expect(recovery.changes.nodes.added).toEqual(["monitor"]);
  expect(recovery.document).toEqual(previous);
  expect(projectModel(a, driveView, saved)).toEqual(previous);
});
test("a missing parent or definition suspends dependent occurrences and wires transitively", () => {
  for (const id of ["pkg1", "d01"]) {
    const previous = edited();
    const partial = synchronizeModel(without(id), driveView, previous);
    expect(partial.issues.some((i) => i.reason === (id === "pkg1" ? "parent" : "definition"))).toBe(
      true,
    );
    expect(partial.issues.some((i) => i.reason === "endpoint")).toBe(true);
    const same = synchronizeModel(
      { ...without(id), revision: "second" },
      driveView,
      partial.document,
    );
    expect(synchronizeModel(a, driveView, same.document).document).toEqual(previous);
  }
});
test("a deleted port suspends only its wire and reports obsolete placement preferences", () => {
  const partial = {
    ...a,
    revision: "port",
    elements: a.elements.map((e) =>
      e.id === "i01" && "ports" in e
        ? { ...e, ports: e.ports.filter((p) => p.id !== "i01.cmd") }
        : e,
    ),
  };
  const previous = edited();
  const result = synchronizeModel(partial, driveView, previous);
  expect(result.issues.map((i) => i.reason)).toEqual(["placement", "port"]);
  expect(result.changes.edges.removed).toEqual(["request"]);
  expect(result.document.nodes).toHaveLength(8);
  expect(synchronizeModel(a, driveView, result.document).document).toEqual(previous);
});
test("changing membership discards stale layouts, and rewiring reports reset routes", () => {
  const previous = edited();
  const partial = synchronizeModel(c, driveView, previous);
  const view = {
    ...driveView,
    nodes: driveView.nodes.filter((n) => n.id !== "monitor"),
    edges: driveView.edges.filter((e) => e.id !== "status"),
  };
  const dropped = synchronizeModel(c, view, partial.document);
  expect(dropped.document.settings.model?.suspended).toBeUndefined();
  const relinked = {
    ...a,
    revision: "rewire",
    relationships: a.relationships.map((r) =>
      r.id === "r01" ? { ...r, target: { elementId: "i01", portId: "i01.cmd" } } : r,
    ),
  };
  const result = synchronizeModel(relinked, driveView, previous);
  expect(result.changes.resetRoutes).toEqual(["supply"]);
  expect(result.document.edges[0]?.data?.waypoints).toBeUndefined();
});
test("invalid view structure and duplicate suspended identities fail before installation", () => {
  const nodes = driveView.nodes.map((n) =>
    n.id === "signals" ? { ...n, parentId: "monitor" } : n,
  );
  expect(() => synchronizeModel(c, { ...driveView, nodes }, edited())).toThrow(/cycle/);
  const doc = synchronizeModel(c, driveView, edited()).document;
  const suspended = doc.settings.model?.suspended;
  if (!suspended) {
    throw new Error("Expected stored geometry");
  }
  expect(() =>
    createDiagram(doc, {
      ...doc.settings,
      model: {
        id: a.id,
        revision: "C",
        suspended: { ...suspended, nodes: [...suspended.nodes, ...suspended.nodes] },
      },
    }),
  ).toThrow(/Duplicate/);
});
