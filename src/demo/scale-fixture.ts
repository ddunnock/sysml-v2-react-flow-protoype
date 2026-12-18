// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Reproducible network of instrument chains for the demo and benchmark. */
import type { DiagramGraph } from "sysml-v2-react-flow-prototype/flow/editor";
export function scaleFixture(count = 400): DiagramGraph {
  const nodes: DiagramGraph["nodes"] = [],
    edges: DiagramGraph["edges"] = [];
  const columns = Math.ceil(Math.sqrt(count / 2));
  for (let i = 0; i < count; i++) {
    const col = i % columns,
      row = Math.floor(i / columns);
    const id = "unit-" + i;
    nodes.push({
      id,
      type: "elementBox",
      position: { x: col * 345, y: row * 168 },
      data: {
        name: "unit" + i + " : Module",
        keyword: "part",
        compartments: [{ title: "attributes", items: ["rate = 20 [Hz]"] }],
        ports: [
          { id: "in", side: "W", direction: "in", name: "in" },
          { id: "out", side: "E", direction: "out", name: "out" },
        ],
      },
    });
    if (col) {
      edges.push({
        id: "link-" + i,
        type: "connector",
        source: "unit-" + (i - 1),
        target: id,
        sourceHandle: "port:out:source",
        targetHandle: "port:in:target",
        data: { kind: "connect", label: "signal " + i },
      });
    }
  }
  return { nodes, edges };
}
