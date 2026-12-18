// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Two EV charging views with measured centers and explicit branch handles. */

import type { Attachment } from "sysml-v2-react-flow-prototype/attachments";
import {
  behaviorConnector,
  layoutControl,
  stateUsage,
  type BehaviorConnector,
  type ControlSpec,
} from "sysml-v2-react-flow-prototype/behavior";
import { handleId } from "sysml-v2-react-flow-prototype/flow/handles";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { layoutElement, type Measure } from "sysml-v2-react-flow-prototype/layout";
import type { ElementBoxSpec, PortSpec } from "sysml-v2-react-flow-prototype/model";

import type { Fixture } from "./fixtures.ts";

type Entry = readonly [id: string, x: number, y: number, spec: ControlSpec | ElementBoxSpec];
function place([id, x, y, data]: Entry, measure: Measure): NotationNode {
  const { width, height } = "control" in data ? layoutControl(data) : layoutElement(data, measure);
  const node = {
    id,
    position: { x: x - width / 2, y: y - height / 2 },
    draggable: false,
    zIndex: 3,
  };
  return "control" in data
    ? { ...node, type: "control", data }
    : { ...node, type: "elementBox", data };
}
type Link = readonly [
  source: string,
  target: string,
  form: BehaviorConnector,
  from?: Attachment | undefined,
  to?: Attachment,
];
function link([
  source,
  target,
  form,
  from = { side: "E" },
  to = { side: "W" },
]: Link): ConnectorEdge {
  return {
    id: source + "-" + target,
    type: "connector",
    source,
    target,
    sourceHandle: handleId(from, "source"),
    targetHandle: handleId(to, "target"),
    zIndex: 2,
    data: behaviorConnector({ ...form, sourceName: source, targetName: target }),
  };
}
function action(name: string, ports?: readonly PortSpec[]): ElementBoxSpec {
  return { keyword: "action", name, ...(ports && { ports }) };
}
const input = { id: "input", side: "W", parameter: true, direction: "in" } as const;
const output = { id: "output", side: "E", parameter: true, direction: "out" } as const;
const next = { kind: "succession" } as const;
const south = { side: "S" } as const,
  north = { side: "N" } as const;

/** Split checks, synchronize the results, and select one charging outcome. */
export function actionFixture(measure: Measure): Fixture {
  const entries: Entry[] = [
    ["start", 0, 110, { control: "start" }],
    ["inspect", 135, 110, action("inspectPlug")],
    ["fork", 260, 110, { control: "fork", orientation: "vertical", span: 208 }],
    ["voltage", 403, 58, action("testVoltage")],
    ["ground", 403, 162, action("testGround")],
    ["join", 550, 110, { control: "join", orientation: "vertical", span: 208 }],
    ["decision", 654, 110, { control: "decision", name: "Checks passed?" }],
    ["enable", 890, 110, action("enablePower")],
    ["report", 890, 275, action("reportFault")],
    ["merge", 1045, 110, { control: "merge" }],
    ["done", 1155, 110, { control: "done" }],
    ["read", 90, 450, action("readMeter", [{ ...output, name: "sample" }])],
    [
      "convert",
      555,
      450,
      action("convertSample", [
        { ...input, name: "raw" },
        { ...output, name: "reading" },
      ]),
    ],
    ["record", 1070, 450, action("logEnergy", [{ ...input, name: "energy" }])],
  ];
  const links: Link[] = [
    ["start", "inspect", next],
    ["inspect", "fork", next],
    ["fork", "voltage", next, { port: "E1" }],
    ["fork", "ground", next, { port: "E2" }],
    ["voltage", "join", next, undefined, { port: "W1" }],
    ["ground", "join", next, undefined, { port: "W2" }],
    ["join", "decision", next],
    ["decision", "enable", { kind: "succession", guard: "safe" }],
    ["decision", "report", { kind: "elseBranch", waypoints: [{ x: 654, y: 275 }] }, south],
    ["enable", "merge", next],
    ["report", "merge", { ...next, waypoints: [{ x: 1045, y: 275 }] }, undefined, south],
    ["merge", "done", next],
    [
      "read",
      "convert",
      { kind: "flow", payload: "MeterSample" },
      { port: "output" },
      { port: "input" },
    ],
    [
      "convert",
      "record",
      { kind: "successionFlow", payload: "EnergyReading" },
      { port: "output" },
      { port: "input" },
    ],
  ];
  return { nodes: entries.map((e) => place(e, measure)), edges: links.map(link) };
}

/** State transitions carry a trigger, optional guard and effect. */
export function stateFixture(measure: Measure): Fixture {
  const entries: Entry[] = [
    ["start", 0, 100, { control: "start" }],
    ["idle", 155, 100, stateUsage({ name: "Idle", entry: "clearSession" })],
    [
      "charging",
      605,
      100,
      stateUsage({
        name: "Charging",
        entry: "closeRelay",
        do: "regulateCurrent",
        exit: "openRelay",
      }),
    ],
    ["complete", 1020, 100, stateUsage({ name: "Complete", entry: "saveReceipt" })],
    ["done", 1170, 100, { control: "done" }],
    ["fault", 605, 410, stateUsage({ name: "Fault", entry: "isolateBattery" })],
    ["terminate", 1020, 410, { control: "terminate" }],
  ];
  const links: Link[] = [
    ["start", "idle", { kind: "stateSuccession" }],
    [
      "idle",
      "charging",
      { kind: "transition", trigger: "PlugIn", guard: "safe", effect: "startSession" },
    ],
    ["charging", "complete", { kind: "transition", trigger: "Charged", effect: "stopSession" }],
    ["complete", "done", { kind: "stateSuccession" }],
    [
      "charging",
      "fault",
      { kind: "transition", trigger: "Overheat", effect: "trip" },
      south,
      north,
    ],
    [
      "fault",
      "idle",
      {
        kind: "transition",
        trigger: "Reset",
        guard: "cool",
        effect: "clearFault",
        waypoints: [{ x: 155, y: 410 }],
      },
      { side: "W" },
      south,
    ],
    ["fault", "terminate", { kind: "transition", trigger: "Abort", effect: "logFault" }],
  ];
  return { nodes: entries.map((e) => place(e, measure)), edges: links.map(link) };
}
