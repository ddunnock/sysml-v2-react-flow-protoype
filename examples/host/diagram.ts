// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** One source document for the browser editor and Node renderer. */
import { createDiagram } from "sysml-v2-react-flow-prototype/document";

export const diagram = createDiagram(
  {
    nodes: [
      {
        id: "pump",
        type: "elementBox",
        position: { x: 0, y: 0 },
        data: {
          name: "pump : Pump",
          keyword: "part",
          compartments: [{ title: "attributes", items: ["flowRate = 20 [L/min]"] }],
          ports: [{ id: "out", name: "out", side: "E", direction: "out" }],
        },
      },
      {
        id: "tank",
        type: "elementBox",
        position: { x: 420, y: 0 },
        data: {
          name: "tank : Tank",
          keyword: "part",
          compartments: [{ title: "attributes", items: ["capacity = 100 [L]"] }],
          ports: [{ id: "in", name: "in", side: "W", direction: "in" }],
        },
      },
    ],
    edges: [
      {
        id: "feed",
        source: "pump",
        target: "tank",
        sourceHandle: "port:out:source",
        targetHandle: "port:in:target",
        data: { kind: "connect", label: "feed" },
      },
    ],
  },
  { id: "feed-system", title: "Tank supply", mode: "light", palette: "family", grid: 0 },
);
