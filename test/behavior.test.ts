// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Check behavior notation, directed handles and routes through the public API. */

import {
  behaviorConnector,
  controlKinds,
  layoutControl,
  stateUsage,
} from "sysml-v2-react-flow-prototype/behavior";
import {
  checkFlowRelationship,
  layoutFlowConnectors,
} from "sysml-v2-react-flow-prototype/flow/routing";
import { layoutElement } from "sysml-v2-react-flow-prototype/layout";
import { checkControl, checkRelationship } from "sysml-v2-react-flow-prototype/sysml";
import { expect, test } from "vite-plus/test";

import { actionFixture, stateFixture } from "#/demo/behavior-fixtures.ts";

const measure = (text: string): number => text.length * 7;
const state = stateUsage({ name: "Idle" });
const action = { keyword: "action", name: "inspect" };
const decision = { control: "decision" } as const;

test("branch handles lie on each long face and share the SVG coordinate system", () => {
  const horizontal = layoutControl({ control: "join", span: 120 });
  const vertical = layoutControl({ control: "fork", orientation: "vertical", span: 120 });
  expect(horizontal.anchors.slice(-2).map((a) => a.at)).toEqual([
    { x: 30, y: 8 },
    { x: 90, y: 8 },
  ]);
  expect(vertical.anchors.slice(-2).map((a) => a.at)).toEqual([
    { x: 8, y: 30 },
    { x: 8, y: 90 },
  ]);
  expect(() => layoutControl({ control: "join", span: NaN })).toThrow(RangeError);
});
test("only visible upper bounds apply in a partial diagram", () => {
  for (const control of controlKinds) {
    expect(checkControl({ control }, { incoming: 0, outgoing: 0 }, "state").findings).toEqual([]);
  }
  expect(checkControl(decision, { incoming: 2, outgoing: 2 }, "action").findings).toHaveLength(1);
  expect(
    checkControl({ control: "join" }, { incoming: 2, outgoing: 2 }, "state").findings,
  ).toHaveLength(1);
});
test("control endpoints and guard forms depend on the relationship", () => {
  expect(
    checkRelationship({ kind: "succession" }, { control: "done" }, { control: "start" }).findings,
  ).toHaveLength(2);
  expect(checkRelationship({ kind: "elseBranch" }, action, action).findings).toHaveLength(1);
  expect(
    checkRelationship({ kind: "succession", label: "ready" }, state, action).findings,
  ).toHaveLength(2);
  const guard = behaviorConnector({ kind: "transition", guard: "ready" });
  expect(checkRelationship(guard, decision, state).findings).toEqual([]);
  expect(checkRelationship(guard, state, state).findings).toHaveLength(1);
  expect(
    checkRelationship({ kind: "transition", label: "PlugIn / start" }, action, state).findings,
  ).toHaveLength(1);
});
test("transition captions and state subactions retain declaration order", () => {
  const label = behaviorConnector({
    kind: "transition",
    trigger: "PlugIn",
    guard: "safe",
    effect: "begin",
    labelAt: 0,
  });
  expect(label).toEqual({ kind: "transition", label: "PlugIn [safe] / begin", labelAt: 0 });
  const box = stateUsage({
    name: "Active",
    exit: "stop",
    entry: "start",
    do: "measure",
    compartments: [{ title: "parts", items: ["sensor"] }],
  });
  expect(box.compartments?.map((c) => c.title)).toEqual(["entry", "do", "exit", "parts"]);
  expect(() => behaviorConnector({ kind: "succession", guard: "  " })).toThrow(/empty/);
});
test("typed flows require actual output and input parameters", () => {
  const edge = behaviorConnector({ kind: "flow", name: "current", payload: "Electrical::Current" });
  expect(edge.label).toBe("«flow» current of Electrical::Current");
  const out = { id: "current", parameter: true, direction: "out", side: "E" } as const;
  const input = { ...out, direction: "in" } as const;
  expect(checkRelationship(edge, out, input).findings).toEqual([]);
  expect(checkRelationship(edge, input, out).findings).toHaveLength(2);
  expect(checkRelationship(edge, { ...out, parameter: false }, input).findings).toHaveLength(1);
  expect(() => behaviorConnector({ kind: "flow", payload: " " })).toThrow(/empty/);
  const layout = layoutElement({ ...action, ports: [out] }, measure);
  expect(layout.ports[0]?.at.x).toBeGreaterThan(layout.width);
  expect(layout.anchors.at(-1)?.at.x).toBeGreaterThan(layout.ports[0]?.at.x ?? 0);
});
test("all six behavior relationships and seven controls occur in routable examples", () => {
  const kinds = new Set<string>(),
    controls = new Set<string>();
  for (const fixture of [actionFixture, stateFixture]) {
    const { nodes, edges } = fixture(measure);
    const paths = layoutFlowConnectors(nodes, edges, { measure });
    expect(paths.size).toBe(edges.length);
    for (const node of nodes) {
      if (node.type === "control") {
        controls.add(node.data.control);
      }
    }
    for (const edge of edges) {
      expect(checkFlowRelationship(edge, nodes)?.findings, edge.id).toEqual([]);
      expect(paths.get(edge.id)?.warnings, edge.id).toEqual([]);
      if (edge.data) {
        kinds.add(edge.data.kind);
      }
    }
  }
  expect(controls).toEqual(new Set(controlKinds));
  expect(kinds).toEqual(
    new Set([
      "succession",
      "stateSuccession",
      "transition",
      "elseBranch",
      "flow",
      "successionFlow",
    ]),
  );
});
