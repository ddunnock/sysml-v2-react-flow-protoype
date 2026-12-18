// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Compare placement and the same final native routing pass, without a browser or worker. */
import ELK from "elkjs/lib/elk.bundled.js";
import {
  arrangeWithProvider,
  nativeLayout,
  type LayoutProvider,
} from "sysml-v2-react-flow-prototype/arrange";
import { createElkLayout } from "sysml-v2-react-flow-prototype/elk";
import type { DiagramGraph } from "sysml-v2-react-flow-prototype/flow/editor";
import { layoutFlowHierarchy } from "sysml-v2-react-flow-prototype/flow/hierarchy";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";

import { actionFixture, stateFixture } from "#/demo/behavior-fixtures.ts";
import { routingFixture } from "#/demo/fixtures.ts";
import { hierarchyFixture } from "#/demo/hierarchy-fixture.ts";
import { bendCount } from "#/demo/route-metrics.ts";
import { scaleFixture } from "#/demo/scale-fixture.ts";

const measure = (s: string): number => s.length * 7;
const elk = createElkLayout(new ELK());
async function sample(
  graph: DiagramGraph,
  provider: LayoutProvider,
): Promise<{ medianMs: number; bends: number }> {
  const times: number[] = [];
  let bends = 0;
  for (let i = 0; i < 6; i++) {
    const start = performance.now();
    const nodes = await arrangeWithProvider(graph.nodes, graph.edges, { measure, provider });
    const fitted = layoutFlowHierarchy(nodes, graph.edges, measure);
    const routes = layoutFlowConnectors(fitted.nodes, fitted.edges, { measure });
    if (i) {
      times.push(performance.now() - start);
    }
    if (routes.size !== graph.edges.length) {
      throw new Error("Missing benchmark routes");
    }
    bends = bendCount(routes);
  }
  return { medianMs: Number(times.toSorted((a, b) => a - b)[2]?.toFixed(2)), bends };
}
for (const [name, fixture] of Object.entries({
  routing: routingFixture(measure),
  actions: actionFixture(measure),
  states: stateFixture(measure),
  hierarchy: hierarchyFixture(),
  scale: scaleFixture(),
})) {
  const graph = {
    nodes: fixture.nodes,
    edges: fixture.edges.map((edge) => {
      if (!edge.data) {
        return edge;
      }
      const { waypoints: _bends, ...data } = edge.data;
      return { ...edge, data };
    }),
  };
  process.stdout.write(
    JSON.stringify({
      name,
      native: await sample(graph, nativeLayout),
      elk: await sample(graph, elk),
    }) + "\n",
  );
}
