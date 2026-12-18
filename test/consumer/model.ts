// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Run outside the repository before any UI peer is available. */

import assert from "node:assert/strict";

import { arrangeDiagram } from "sysml-v2-react-flow-prototype/arrange";
import { layoutAttachments } from "sysml-v2-react-flow-prototype/attachments";
import { behaviorConnector, layoutControl } from "sysml-v2-react-flow-prototype/behavior";
import { layoutConnector } from "sysml-v2-react-flow-prototype/connectors";
import { diffModel, applyModelDelta } from "sysml-v2-react-flow-prototype/delta";
import { parseDiagram, serializeDiagram } from "sysml-v2-react-flow-prototype/document";
import { history, commit, undo, snapPoint } from "sysml-v2-react-flow-prototype/editing";
import { layoutHierarchy } from "sysml-v2-react-flow-prototype/hierarchy";
import { projectModel } from "sysml-v2-react-flow-prototype/integration";
import { viewElementId } from "sysml-v2-react-flow-prototype/interactions";
import { layoutElement, layoutPackage, type Measure } from "sysml-v2-react-flow-prototype/layout";
import type { ElementBoxLayout } from "sysml-v2-react-flow-prototype/layout/types";
import { modelRef } from "sysml-v2-react-flow-prototype/model";
import { layoutPublication, planPages } from "sysml-v2-react-flow-prototype/publication";
import { synchronizeModel } from "sysml-v2-react-flow-prototype/synchronization";
import { sysmlElement, checkRelationship } from "sysml-v2-react-flow-prototype/sysml";

const measure: Measure = (text) => text.length * 7;
const motor: ElementBoxLayout = layoutElement(
  { keyword: "part", name: "Motor", ref: modelRef("motor") },
  measure,
);
assert.ok(motor.width > 0);
assert.ok(layoutPackage({ name: "Drive" }, measure).height > 0);
assert.equal(typeof layoutConnector, "function");
assert.equal(typeof layoutAttachments, "function");
assert.equal(viewElementId("first"), "first");
assert.throws(() => import.meta.resolve("react"), { code: "ERR_MODULE_NOT_FOUND" });
assert.throws(() => import.meta.resolve("sysml-v2-react-flow-prototype/model/geometry.js"), {
  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
});
const part = sysmlElement({ type: "part", kind: "usage", name: "motor" });
const requirement = sysmlElement({ type: "requirement", kind: "usage", name: "power" });
assert.deepEqual(checkRelationship({ kind: "satisfy" }, part, requirement).findings, []);
assert.equal(layoutControl({ control: "fork" }).anchors.length, 8);
assert.equal(behaviorConnector({ kind: "succession", guard: "ready" }).label, "[ready]");
const layers = layoutHierarchy(
  [
    { type: "elementBox", id: "child", parentId: "parent", data: part, position: { x: 32, y: 92 } },
    {
      type: "elementBox",
      id: "parent",
      data: { ...part, container: {} },
      position: { x: 10, y: 20 },
    },
  ],
  measure,
);
assert.equal(layers[0]?.id, "parent");
assert.deepEqual(layers[1]?.absolute, { x: 42, y: 112 });
assert.equal(undo(commit(history(4), 7)).present, 4);
assert.deepEqual(snapPoint({ x: 17, y: 31 }, 20), { x: 20, y: 40 });
assert.deepEqual(arrangeDiagram([], [], { measure }), []);
const serialized = serializeDiagram(
  {
    nodes: [{ id: "motor", type: "elementBox", data: part, position: { x: 10, y: 15 } }],
    edges: [],
  },
  { id: "drive", title: "Drive", grid: 0, palette: "standard", mode: "light" },
);
assert.equal(parseDiagram(serialized).nodes[0]?.id, "motor");
assert.equal(planPages(layoutPublication(parseDiagram(serialized), measure).bounds).columns, 1);
const projected = projectModel(
  {
    id: "source",
    revision: "1",
    elements: [{ id: "p", name: "pump", kind: "usage", type: "part" }],
    relationships: [],
  },
  {
    settings: { id: "view", title: "Pump", grid: 0, palette: "standard", mode: "light" },
    nodes: [{ id: "a", elementId: "p", position: { x: 10, y: 20 } }],
    edges: [],
  },
);
assert.equal(projected.nodes[0]?.data.ref, "p");
const base = { id: "source", revision: "1", elements: [], relationships: [] };
const next = applyModelDelta(base, diffModel(base, { ...base, revision: "2" }));
assert.deepEqual(
  synchronizeModel(next, { settings: projected.settings, nodes: [], edges: [] }, projected).changes
    .nodes.removed,
  ["a"],
);
