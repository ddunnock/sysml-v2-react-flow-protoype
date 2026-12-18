// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** A charging station with nested structure and behavior in the same view. */

import { behaviorConnector, stateUsage } from "sysml-v2-react-flow-prototype/behavior";
import { handleId } from "sysml-v2-react-flow-prototype/flow/handles";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import type { ConnectorSpec, ElementBoxSpec, PortSpec } from "sysml-v2-react-flow-prototype/model";

import type { Fixture } from "./fixtures.ts";

type Box = readonly [id: string, parent: string | null, x: number, y: number, data: ElementBoxSpec];
function box([id, parent, x, y, data]: Box): NotationNode {
  return {
    type: "elementBox",
    id,
    ...(parent && { parentId: parent }),
    position: { x, y },
    data,
    draggable: false,
    zIndex: data.container ? 0 : 3,
  };
}
function terminals(offset: number): readonly PortSpec[] {
  return [
    { id: "ac", side: "W", offset, name: "acIn", direction: "in" },
    { id: "dc", side: "E", offset, name: "dcOut", direction: "out" },
  ];
}
function wire(
  id: string,
  from: readonly [string, string, boolean?],
  to: readonly [string, string, boolean?],
): ConnectorEdge {
  const [source, a, insideA] = from,
    [target, b, insideB] = to;
  return {
    id,
    type: "connector",
    source,
    target,
    sourceHandle: handleId({ port: a, ...(insideA && { inside: true }) }, "source"),
    targetHandle: handleId({ port: b, ...(insideB && { inside: true }) }, "target"),
    data: { kind: "connect" },
    zIndex: 2,
  };
}
function between(source: string, target: string, data: ConnectorSpec): ConnectorEdge {
  return {
    id: source + "-" + target,
    source,
    target,
    type: "connector",
    sourceHandle: handleId({ side: "E" }, "source"),
    targetHandle: handleId({ side: "W" }, "target"),
    data,
    zIndex: 2,
  };
}

/** Only minimum widths are fixed. Each child contributes to the height of its ancestors. */
export function hierarchyFixture(): Fixture {
  const elements: Box[] = [
    [
      "grid",
      null,
      0,
      176,
      {
        keyword: "part",
        name: "grid : Grid",
        ports: [{ id: "feed", side: "E", direction: "out" }],
      },
    ],
    [
      "station",
      null,
      200,
      0,
      {
        keyword: "part",
        name: "station : ChargingStation",
        container: { minWidth: 860 },
        ports: terminals(201 / 556),
      },
    ],
    [
      "stage",
      "station",
      100,
      90,
      {
        keyword: "part",
        name: "powerStage : Converter",
        container: { minWidth: 660 },
        ports: terminals(111 / 176),
      },
    ],
    [
      "rectifier",
      "stage",
      92,
      86,
      {
        keyword: "part",
        name: "rectifier : Bridge",
        ports: [{ id: "ac", side: "W", direction: "in" }],
      },
    ],
    [
      "regulator",
      "stage",
      425,
      86,
      {
        keyword: "part",
        name: "regulator : DCStage",
        ports: [{ id: "dc", side: "E", direction: "out" }],
      },
    ],
    [
      "cycle",
      "station",
      40,
      330,
      { keyword: "action", name: "manageCharge", container: { minWidth: 365 } },
    ],
    ["sample", "cycle", 31, 96, { keyword: "action", name: "sample" }],
    ["adjust", "cycle", 245, 96, { keyword: "action", name: "adjust" }],
    [
      "session",
      "station",
      455,
      330,
      stateUsage({ name: "Connected", container: { minWidth: 365 } }),
    ],
    ["idle", "session", 31, 96, stateUsage({ name: "Idle" })],
    ["active", "session", 245, 96, stateUsage({ name: "Active" })],
    [
      "vehicle",
      null,
      1180,
      176,
      {
        keyword: "part",
        name: "ev : Vehicle",
        ports: [{ id: "supply", side: "W", direction: "in" }],
      },
    ],
  ];
  return {
    nodes: elements.map(box),
    edges: [
      wire("supply", ["grid", "feed"], ["station", "ac"]),
      wire("feed", ["station", "ac", true], ["stage", "ac"]),
      wire("input", ["stage", "ac", true], ["rectifier", "ac"]),
      between("rectifier", "regulator", { kind: "connect", label: "DC link" }),
      wire("output", ["regulator", "dc"], ["stage", "dc", true]),
      wire("deliver", ["stage", "dc"], ["station", "dc", true]),
      wire("charge", ["station", "dc"], ["vehicle", "supply"]),
      between("sample", "adjust", behaviorConnector({ kind: "succession", guard: "ready" })),
      between(
        "idle",
        "active",
        behaviorConnector({ kind: "transition", trigger: "Start", effect: "enable" }),
      ),
    ],
  };
}
