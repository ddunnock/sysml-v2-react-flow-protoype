// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Builds the example diagrams from local presentation data. */

import type { Attachment } from "sysml-v2-react-flow-prototype/attachments";
import { handleId } from "sysml-v2-react-flow-prototype/flow/handles";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import type { ElementView } from "sysml-v2-react-flow-prototype/interactions";
import { layoutElement, type Measure } from "sysml-v2-react-flow-prototype/layout";
import {
  modelRef,
  type ModelRef,
  type ConnectorKind,
  type ElementBoxSpec,
  type PackageSpec,
  type Point,
} from "sysml-v2-react-flow-prototype/model";
import { sysmlElement, type SysmlElement } from "sysml-v2-react-flow-prototype/sysml";

/** Fresh graph arrays for initialization and reset. */
export type Fixture = Readonly<{ nodes: NotationNode[]; edges: ConnectorEdge[] }>;

function element({
  id,
  x,
  y,
  data,
  parentId,
}: Point &
  Readonly<{
    id: string;
    data: ElementBoxSpec & Readonly<{ view?: ElementView }>;
    parentId?: string;
  }>): NotationNode {
  return {
    id,
    type: "elementBox",
    position: { x, y },
    data,
    ...(parentId ? { parentId, extent: "parent" as const } : {}),
    zIndex: 3,
    draggable: false,
  };
}

function folder(id: string, position: Point, data: PackageSpec): NotationNode {
  return { id, type: "package", position, data, zIndex: data.frame ? 0 : 3, draggable: false };
}

function relationship({
  id,
  source,
  target,
  kind,
  from = { side: "E" },
  to = { side: "W" },
  label,
}: Readonly<{
  id: string;
  source: string;
  target: string;
  kind: ConnectorKind;
  from?: Attachment;
  to?: Attachment;
  label?: string;
}>): ConnectorEdge {
  return {
    id,
    type: "connector",
    source,
    target,
    sourceHandle: handleId(from, "source"),
    targetHandle: handleId(to, "target"),
    data: {
      kind,
      ref: modelRef("fixture:relationship:" + id),
      ...(label ? { label } : {}),
      sourceName: source,
      targetName: target,
    },
    zIndex: 2,
    selectable: true,
  };
}

const ref = (name: string): ModelRef => modelRef("EVPlatform::Propulsion::" + name);
/** Propulsion example. Fixed placement, not a resolved SysML model. */
export function propulsionFixture(measureText: Measure): Fixture {
  const measure = (d: ElementBoxSpec): ReturnType<typeof layoutElement> =>
    layoutElement(d, measureText);
  const batteryView = { collapsed: true } as const;
  const parent = "propulsion";
  const batteryBase: ElementBoxSpec = {
    keyword: "part",
    name: "battery : Battery",
    ref: ref("battery"),
    badges: { verification: "pass" },

    compartments: [
      { title: "attributes", items: ["capacity = kWh(82)", "nominalVoltage = V(800)"] },
    ],
  };
  const inverterBase: ElementBoxSpec = {
    keyword: "part",
    name: "inverter : Inverter",
    ref: ref("inverter"),
    badges: { verification: "pass" },
    compartments: [{ title: "attributes", items: ["maxPower = kW(260)", "efficiency = 0.97"] }],
  };
  const motorBase: ElementBoxSpec = {
    keyword: "part",
    name: "motor : TractionMotor",
    ref: ref("motor"),
    badges: { verification: "pass", diagnostics: { warnings: 1 } },
    compartments: [
      {
        title: "attributes",
        items: [
          { text: "peakPower = kW(250)", ref: ref("motor::peakPower") },
          "peakTorque = Nm(430)",
          "maxSpeed = rpm(16000)",
        ],
      },
    ],
  };
  const req: ElementBoxSpec = {
    keyword: "requirement",
    name: "REQ_MOT_001",
    ref: modelRef("requirements.system::REQ_MOT_001"),
    badges: { verification: "unverified" },
    compartments: [
      { title: "doc", items: ["Minimum peak power of 250 kW."] },
      { title: "verification", items: ["accepts: [simulation, test]", "minPeakPower >= kW(250)"] },
    ],
  };
  const gearBase: ElementBoxSpec = {
    keyword: "part",
    name: "gearbox : ReductionGear",
    ref: ref("gearbox"),
    badges: { verification: "pass" },
    compartments: [{ title: "attributes", items: ["ratio = 9.0", "efficiency = 0.98"] }],
  };
  const def: ElementBoxSpec = {
    keyword: "part def",
    name: "Inverter",
    ref: modelRef("vehicle.components::Inverter"),
    compartments: [{ title: "ports", items: ["in dcIn : HVDCPort", "out acOut : HVDCPort"] }],
  };

  const b = layoutElement(batteryBase, measureText, batteryView),
    i = measure(inverterBase),
    m = measure(motorBase),
    g = measure(gearBase),
    d = measure(def),
    r = measure(req);
  const cy = Math.min(45, b.height - 16, i.height - 16, m.height - 16);
  const battery: ElementBoxSpec = {
    ...batteryBase,
    ports: [
      {
        id: "hvOut",
        name: "hvOut",
        side: "E",
        direction: "out",
        offset: cy / b.height,
        ref: ref("battery::hvOut"),
      },
    ],
  };
  const inverter: ElementBoxSpec = {
    ...inverterBase,
    ports: [
      { id: "dcIn", name: "dcIn", side: "W", direction: "in", offset: cy / i.height },
      { id: "acOut", name: "acOut", side: "E", direction: "out", offset: cy / i.height },
    ],
  };
  const motor: ElementBoxSpec = {
    ...motorBase,
    ports: [
      { id: "powerIn", name: "powerIn", side: "W", direction: "in", offset: cy / m.height },
      { id: "shaftOut", name: "shaftOut", side: "S", direction: "out", offset: 0.5 },
    ],
  };
  const gear: ElementBoxSpec = {
    ...gearBase,
    ports: [{ id: "input", name: "input", side: "N", direction: "in", offset: 0.5 }],
  };
  const x1 = 35,
    x2 = x1 + b.width + 150,
    x3 = x2 + i.width + 150,
    x4 = x3 + m.width + 165,
    y = 76,
    y2 = y + Math.max(i.height, m.height, r.height) + 105;
  const gearX = Math.round(x3 + (m.width - g.width) / 2),
    defX = Math.round(x2 + (i.width - d.width) / 2);
  const frameWidth = x4 + r.width + 38,
    frameHeight = y2 + Math.max(d.height, g.height) + 45;
  const nodes: NotationNode[] = [
    folder(
      parent,
      { x: 0, y: 0 },
      {
        name: "Propulsion",
        ref: modelRef("EVPlatform::Propulsion"),
        frame: true,
        namePlacement: "tab",
        minWidth: frameWidth,
        minHeight: frameHeight,
      },
    ),
    element({
      id: "battery",
      x: x1,
      y: y,
      data: { ...battery, view: batteryView },
      parentId: parent,
    }),
    element({ id: "inverter", x: x2, y: y, data: inverter, parentId: parent }),
    element({ id: "motor", x: x3, y: y, data: motor, parentId: parent }),
    element({ id: "REQ_MOT_001", x: x4, y: y, data: req, parentId: parent }),
    element({ id: "Inverter", x: defX, y: y2, data: def, parentId: parent }),
    element({ id: "gearbox", x: gearX, y: y2, data: gear, parentId: parent }),
  ];
  const edges = [
    relationship({
      id: "power-battery",
      source: "battery",
      target: "inverter",
      kind: "connect",
      from: { port: "hvOut" },
      to: { port: "dcIn" },
      label: "HVDCCable",
    }),
    relationship({
      id: "power-motor",
      source: "inverter",
      target: "motor",
      kind: "connect",
      from: { port: "acOut" },
      to: { port: "powerIn" },
      label: "HVDCCable",
    }),
    relationship({
      id: "shaft",
      source: "motor",
      target: "gearbox",
      kind: "connect",
      from: { port: "shaftOut" },
      to: { port: "input" },
      label: "DriveShaft",
    }),
    relationship({
      id: "type",
      source: "inverter",
      target: "Inverter",
      kind: "definedBy",
      from: { side: "S" },
      to: { side: "N" },
    }),
    relationship({
      id: "satisfies",
      source: "motor",
      target: "REQ_MOT_001",
      kind: "satisfy",
      from: { side: "E" },
      to: { side: "W" },
    }),
  ];
  return { nodes, edges };
}

const labels = {
  association: "related to",
  connect: "Signal",
  subclassification: "specialization",
  definedBy: "defined by",
  compositeOf: "composition",
  memberOf: "membership",
  references: "reference",
  redefines: "redefinition",
  variation: "variation",
  timeslice: "time slice",
} as const;
const names: Record<keyof typeof labels, [string, string]> = {
  subclassification: ["ElectricMotor", "Motor"],
  definedBy: ["motor : Motor", "Motor"],
  compositeOf: ["Vehicle", "wheel : Wheel"],
  memberOf: ["Subsystem", "observer : Sensor"],
  redefines: ["peakPower", "ratedPower"],
  references: ["target", "reference"],
  association: ["motor", "vehicle"],
  variation: ["powertrain", "electric"],
  timeslice: ["mission", "cruise : Mission"],
  connect: ["transmitter", "receiver"],
};

/** Show the original ten relationships and the package variants. */
export function catalogFixture(): Fixture {
  const nodes: NotationNode[] = [],
    edges: ConnectorEdge[] = [];
  const kinds = [
    "subclassification",
    "definedBy",
    "compositeOf",
    "memberOf",
    "redefines",
    "references",
    "association",
    "variation",
    "timeslice",
    "connect",
  ] as const;
  kinds.forEach((kind, index) => {
    const col = index % 2,
      row = Math.floor(index / 2),
      x = col * 570,
      y = row * 108;
    const [source, target] = names[kind];
    const a: ElementBoxSpec = {
      keyword:
        kind === "subclassification"
          ? "part def"
          : kind === "timeslice"
            ? "occurrence"
            : kind === "variation"
              ? "variation part"
              : "part",
      name: source,
      ref: modelRef("catalog:" + kind + ":source"),
      ports: kind === "connect" ? [{ id: "output", side: "E", direction: "out" }] : [],
    };
    const b: ElementBoxSpec = {
      keyword:
        kind === "definedBy" || kind === "subclassification"
          ? "part def"
          : kind === "timeslice"
            ? "timeslice"
            : "part",
      reference: kind === "memberOf",
      name: target,
      ref: modelRef("catalog:" + kind + ":target"),
      ports: kind === "connect" ? [{ id: "input", side: "W", direction: "in" }] : [],
    };
    const left = element({ id: kind + "-source", x: x, y: y, data: a }),
      right = element({ id: kind + "-target", x: x + 390, y: y, data: b });
    nodes.push(left, right);
    edges.push(
      relationship({
        id: kind,
        source: left.id,
        target: right.id,
        kind,
        from: kind === "connect" ? { port: "output" } : { side: "E" },
        to: kind === "connect" ? { port: "input" } : { side: "W" },
        label: labels[kind],
      }),
    );
  });
  const y = 590;
  nodes.push(
    folder(
      "catalog-package",
      { x: 0, y: y },
      {
        name: "VehiclePkg",
        compartments: [
          {
            title: "members",
            items: [
              { kw: "part def", text: "Vehicle" },
              { kw: "item def", text: "Fuel" },
            ],
          },
        ],
      },
    ),
    folder(
      "catalog-import",
      { x: 235, y: y },
      { name: "Shared", keyword: "private", dashed: true },
    ),
    folder(
      "catalog-alias",
      { x: 435, y: y },
      { name: "Drive", keyword: "alias", forTarget: "Propulsion" },
    ),
    element({
      id: "catalog-action",
      x: 650,
      y,
      data: {
        keyword: "action def",
        name: "Accelerate",
        family: "action",
        badges: { semantic: "abstract" },
        compartments: [
          { title: "parameters", items: ["in command : Torque", "out speed : Velocity"] },
        ],
      },
    }),
    element({
      id: "catalog-state",
      x: 880,
      y,
      data: {
        keyword: "state",
        name: "Operating",
        family: "state",
        compartments: [{ title: "actions", items: ["entry / initialize", "do / monitor"] }],
      },
    }),
  );
  return { nodes, edges };
}

/** Two power buses cross vertical signals. The lower route detours around the controller. */
export function routingFixture(measure: Measure): Fixture {
  const nodes: NotationNode[] = [];
  const edges: ConnectorEdge[] = [];
  function add(id: string, center: Point, data: ElementBoxSpec): void {
    const size = layoutElement(data, measure);
    nodes.push(element({ id, x: center.x - size.width / 2, y: center.y - size.height / 2, data }));
  }
  for (const [id, x, top, bottom, label] of [
    ["speed", 285, "speed : Sensor", "drive : Inverter", "Wheel speed"],
    ["torque", 675, "torque : Sensor", "brake : Actuator", "Torque request"],
  ] as const) {
    add(
      id,
      { x, y: 30 },
      {
        keyword: "part",
        name: top,
        ports: [{ id: "send", name: "output", side: "S", direction: "out" }],
      },
    );
    add(
      id + "-sink",
      { x, y: 510 },
      {
        keyword: "part",
        name: bottom,
        ports: [{ id: "receive", name: "input", side: "N", direction: "in" }],
      },
    );
    edges.push(
      relationship({
        id: id + "-signal",
        source: id,
        target: id + "-sink",
        kind: "connect",
        from: { port: "send" },
        to: { port: "receive" },
        label,
      }),
    );
  }
  for (const [id, y, left, right, label] of [
    ["power", 155, "battery : Battery", "motor : Motor", "Power supply"],
    ["control", 385, "pilot : Driver", "gateway : Gateway", "Control bus"],
  ] as const) {
    add(
      id,
      { x: 75, y },
      {
        keyword: "part",
        name: left,
        ports: [{ id: "send", name: "out", side: "E", direction: "out" }],
      },
    );
    add(
      id + "-sink",
      { x: 885, y },
      {
        keyword: "part",
        name: right,
        ports: [{ id: "receive", name: "in", side: "W", direction: "in" }],
      },
    );
    edges.push(
      relationship({
        id: id + "-bus",
        source: id,
        target: id + "-sink",
        kind: "connect",
        from: { port: "send" },
        to: { port: "receive" },
        label,
      }),
    );
  }
  add(
    "controller",
    { x: 480, y: 385 },
    {
      keyword: "part",
      name: "controller : Controller",
      compartments: [{ title: "attributes", items: ["cycleTime = ms(10)"] }],
    },
  );
  return { nodes, edges };
}

type Pair = readonly [ConnectorKind, SysmlElement, SysmlElement, string?];

/** Examples of binary graphical productions, with the source at the left. */
export function sysmlFixture(): Fixture {
  const pairs: readonly Pair[] = [
    [
      "satisfy",
      { type: "part", kind: "usage", name: "motor", definedBy: "Motor" },
      { type: "requirement", kind: "usage", name: "peakPower", shortName: "R1" },
    ],
    [
      "verify",
      { type: "verification", kind: "usage", name: "benchTest" },
      { type: "requirement", kind: "usage", name: "maxSpeed" },
    ],
    [
      "require",
      { type: "part", kind: "usage", name: "powertrain" },
      { type: "requirement", kind: "usage", name: "ratedPower" },
    ],
    [
      "assume",
      { type: "requirement", kind: "usage", name: "thermalLimit" },
      { type: "constraint", kind: "usage", name: "ambientRange" },
    ],
    [
      "assert",
      { type: "part", kind: "usage", name: "cooler" },
      { type: "constraint", kind: "usage", name: "safeTemp" },
    ],
    [
      "allocate",
      { type: "action", kind: "usage", name: "regulate" },
      { type: "part", kind: "usage", name: "controller" },
    ],
    [
      "perform",
      { type: "part", kind: "usage", name: "inverter" },
      { type: "action", kind: "usage", name: "convert" },
    ],
    [
      "exhibit",
      { type: "part", kind: "usage", name: "battery" },
      { type: "state", kind: "usage", name: "charging" },
    ],
    [
      "include",
      { type: "use case", kind: "usage", name: "drive" },
      { type: "use case", kind: "usage", name: "startVehicle" },
    ],
    [
      "binding",
      { type: "attribute", kind: "usage", name: "demand", definedBy: "Power" },
      { type: "attribute", kind: "usage", name: "setpoint", definedBy: "Power" },
    ],
    [
      "subsets",
      { type: "item", kind: "usage", name: "spare", multiplicity: { lower: 0, upper: 1 } },
      { type: "item", kind: "usage", name: "wheels", multiplicity: "*" },
    ],
    [
      "dependency",
      { type: "analysis", kind: "definition", name: "RangeStudy" },
      { type: "calc", kind: "definition", name: "Efficiency" },
      "uses",
    ],
  ];
  const nodes: NotationNode[] = [],
    edges: ConnectorEdge[] = [];
  for (const [index, [kind, source, target, label]] of pairs.entries()) {
    const x = (index % 2) * 560,
      y = Math.floor(index / 2) * 105;
    const left = element({ id: kind + "-source", x, y, data: sysmlElement(source) });
    const right = element({ id: kind + "-target", x: x + 354, y, data: sysmlElement(target) });
    nodes.push(left, right);
    edges.push(
      relationship({ id: kind, source: left.id, target: right.id, kind, ...(label && { label }) }),
    );
  }
  return { nodes, edges };
}

/** Pairs of signals share the upper and lower clearance boundaries of a fixed controller. */
export function corridorFixture(measure: Measure): Fixture {
  const nodes: NotationNode[] = [],
    edges: ConnectorEdge[] = [];
  function place(id: string, center: Point, data: ElementBoxSpec): void {
    const { width, height } = layoutElement(data, measure);
    nodes.push(element({ id, x: center.x - width / 2, y: center.y - height / 2, data }));
  }
  for (const [id, y, source, target] of [
    ["speed", 255, "encoder", "drive"],
    ["temp", 155, "thermistor", "cooler"],
    ["voltage", 355, "meter", "charger"],
    ["load", 455, "loadCell", "brake"],
  ] as const) {
    const inset = id === "speed" || id === "voltage" ? 76 : 0;
    place(
      source,
      { x: 100 + inset, y },
      {
        name: source,
        keyword: "part",
        ports: [{ id: "out", side: "E", name: id, direction: "out" }],
      },
    );
    place(
      target,
      { x: 900 - inset, y },
      {
        name: target,
        keyword: "part",
        ports: [{ id: "in", side: "W", name: id, direction: "in" }],
      },
    );
    edges.push(
      relationship({
        id,
        source,
        target,
        kind: "connect",
        from: { port: "out" },
        to: { port: "in" },
      }),
    );
  }
  place(
    "processor",
    { x: 550, y: 305 },
    {
      keyword: "part",
      name: "controller : Controller",
      container: { minWidth: 255, minHeight: 410 },
      compartments: [
        { title: "attributes", items: ["cycleTime = ms(10)", "sampleRate = Hz(100)"] },
      ],
    },
  );
  place("clock", { x: 305, y: -22 }, { keyword: "part", name: "clock : Timer" });
  place("logger", { x: 305, y: 632 }, { keyword: "part", name: "logger : Recorder" });
  edges.push(
    relationship({
      id: "clock-wire",
      source: "clock",
      target: "logger",
      kind: "connect",
      from: { side: "S" },
      to: { side: "N" },
      label: "Time base",
    }),
  );
  return { nodes, edges };
}
