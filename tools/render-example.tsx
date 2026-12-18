// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Generate a diagram document and a portable SVG with no DOM, React Flow, or font installation requirement. */

import { writeFileSync } from "node:fs";

import { renderToStaticMarkup } from "react-dom/server";
import {
  parseDiagram,
  serializeDiagram,
  type DiagramNode,
} from "sysml-v2-react-flow-prototype/document";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";

// A conservative example metric. Applications can inject exact widths for their pinned font.
const measure: Measure = (text, { font }) =>
  Array.from(text).length * (font.includes("700") ? 8 : 7);
const nodes: DiagramNode[] = [
  {
    type: "package",
    id: "drive",
    position: { x: 0, y: 0 },
    data: { name: "Propulsion", frame: true },
  },
  {
    type: "elementBox",
    id: "motor",
    parentId: "drive",
    position: { x: 82, y: 115 },
    origin: [0, 0.5],
    data: {
      keyword: "part",
      name: "motor : TractionMotor",
      badges: { verification: "pass" },
      compartments: [
        { title: "attributes", items: ["peakPower = kW(250)", "maxSpeed = rpm(18000)"] },
      ],
      ports: [{ id: "power", name: "power", side: "W", direction: "in" }],
    },
  },
  {
    type: "elementBox",
    id: "definition",
    parentId: "drive",
    position: { x: 410, y: 115 },
    origin: [0, 0.5],
    data: {
      keyword: "part def",
      name: "TractionMotor",
      compartments: [{ title: "ports", items: [{ kw: "in", text: "power : HVDCPort" }] }],
    },
  },
];
const relation = { kind: "definedBy", label: "defined by" } as const;
const json = serializeDiagram(
  {
    nodes,
    edges: [
      {
        id: "type",
        type: "connector",
        source: "motor",
        target: "definition",
        sourceHandle: "side:E:source",
        targetHandle: "side:W:target",
        zIndex: 2,
        data: relation,
      },
    ],
  },
  {
    id: "drive",
    title: "Propulsion motor and its definition",
    palette: "family",
    mode: "light",
    grid: 0,
  },
);
writeFileSync("example.sysml-diagram.json", json + "\n");
const publication = layoutPublication(parseDiagram(json), measure);
const svg = renderToStaticMarkup(<DiagramSvg publication={publication} />);
writeFileSync("example.svg", svg + "\n");
