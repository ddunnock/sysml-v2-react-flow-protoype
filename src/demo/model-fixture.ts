// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Example host adapter. The equipment list has no coordinates or React Flow dependencies. */
import type { DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import {
  projectModel,
  type ModelSnapshot,
  type ModelView,
  type ModelElement,
} from "sysml-v2-react-flow-prototype/integration";

export const driveModelId = "example:drive-system";
type Equipment = Readonly<{ key: string; name: string; input: string; output: string }>;
const equipment: readonly Equipment[] = [
  { key: "b01", name: "battery", input: "charge", output: "dc" },
  { key: "m01", name: "motor", input: "ac", output: "shaft" },
  { key: "c01", name: "controller", input: "speed", output: "request" },
  { key: "s01", name: "monitor", input: "feedback", output: "status" },
];
function part(item: Equipment): ModelElement {
  return {
    id: item.key,
    type: "part",
    kind: "usage",
    name: item.name,
    ports: [
      { id: item.key + ".in", name: item.input, direction: "in" },
      { id: item.key + ".out", name: item.output, direction: "out" },
    ],
  };
}
export type DriveRevision = "A" | "B" | "C";
export function driveSnapshot(revision: DriveRevision): ModelSnapshot {
  if (revision === "C") {
    const previous = driveSnapshot("B");
    return {
      ...previous,
      revision,
      elements: previous.elements.filter((e) => e.id !== "s01"),
      relationships: previous.relationships.filter((e) => e.id !== "r04"),
    };
  }
  const updated = revision === "B";
  return {
    id: driveModelId,
    revision,
    elements: [
      ...equipment.map(part),
      { id: "pkg1", type: "package", name: "Power conversion" },
      { id: "pkg2", type: "package", name: "Command and feedback" },
      { id: "d01", type: "part", kind: "definition", name: updated ? "SiCInverter" : "Inverter" },
      {
        id: "i01",
        type: "part",
        kind: "usage",
        name: "drive",
        definitionId: "d01",
        members: [
          {
            id: "a01",
            group: "attributes",
            text: updated ? "peakPower = 160 [kW]" : "peakPower = 120 [kW]",
          },
        ],
        ports: [
          { id: "i01.in", name: "dc", direction: "in" },
          { id: "i01.out", name: "ac", direction: "out" },
          { id: "i01.cmd", name: "command", direction: "in" },
          { id: "i01.fb", name: "feedback", direction: "out" },
        ],
      },
    ],
    relationships: [
      {
        id: "r01",
        kind: "connect",
        source: { elementId: "b01", portId: "b01.out" },
        target: { elementId: "i01", portId: "i01.in" },
        label: "DC supply",
      },
      {
        id: "r02",
        kind: "connect",
        source: { elementId: "i01", portId: "i01.out" },
        target: { elementId: "m01", portId: "m01.in" },
        label: "AC power",
      },
      {
        id: "r03",
        kind: "connect",
        source: { elementId: "c01", portId: "c01.out" },
        target: { elementId: "i01", portId: "i01.cmd" },
        label: updated ? "Torque demand" : "Torque request",
      },
      {
        id: "r04",
        kind: "connect",
        source: { elementId: "i01", portId: "i01.fb" },
        target: { elementId: "s01", portId: "s01.in" },
        label: "Drive status",
      },
    ],
  };
}

export const driveView: ModelView = {
  settings: { id: "model", title: "Electric drive", mode: "light", palette: "family", grid: 0 },
  nodes: [
    { id: "power", elementId: "pkg1", position: { x: 0, y: 0 } },
    { id: "signals", elementId: "pkg2", position: { x: 0, y: 285 } },
    { id: "battery", elementId: "b01", parentId: "power", position: { x: 90, y: 105 } },
    {
      id: "inverter-power",
      elementId: "i01",
      parentId: "power",
      position: { x: 408, y: 79 },
      ports: [
        { id: "i01.cmd", side: "N", offset: 0.22 },
        { id: "i01.fb", side: "S", offset: 0.78 },
      ],
    },
    { id: "motor", elementId: "m01", parentId: "power", position: { x: 800, y: 105 } },
    { id: "controller", elementId: "c01", parentId: "signals", position: { x: 90, y: 105 } },
    {
      id: "inverter-control",
      elementId: "i01",
      parentId: "signals",
      position: { x: 408, y: 79 },
      ports: [
        { id: "i01.in", side: "N", offset: 0.22 },
        { id: "i01.out", side: "S", offset: 0.78 },
      ],
    },
    { id: "monitor", elementId: "s01", parentId: "signals", position: { x: 800, y: 105 } },
  ],
  edges: [
    {
      id: "supply",
      relationshipId: "r01",
      source: { occurrenceId: "battery" },
      target: { occurrenceId: "inverter-power" },
    },
    {
      id: "output",
      relationshipId: "r02",
      source: { occurrenceId: "inverter-power" },
      target: { occurrenceId: "motor" },
    },
    {
      id: "request",
      relationshipId: "r03",
      source: { occurrenceId: "controller" },
      target: { occurrenceId: "inverter-control" },
    },
    {
      id: "status",
      relationshipId: "r04",
      source: { occurrenceId: "inverter-control" },
      target: { occurrenceId: "monitor" },
    },
  ],
};
export function modelFixture(): DiagramDocument {
  return projectModel(driveSnapshot("A"), driveView);
}
