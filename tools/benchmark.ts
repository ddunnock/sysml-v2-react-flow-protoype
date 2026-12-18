// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Measure diagram computation separately from React rendering. */
import { createFlowRouter, layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import { createHierarchyLayout, layoutHierarchy } from "sysml-v2-react-flow-prototype/hierarchy";

import { scaleFixture } from "#/demo/scale-fixture.ts";
const measure = (text: string): number => text.length * 7;
function median(run: () => unknown): number {
  run();
  const samples = Array.from({ length: 5 }, () => {
    const start = performance.now();
    run();
    return performance.now() - start;
  });
  return Number(samples.toSorted((a, b) => a - b)[2]?.toFixed(2));
}
for (const count of [100, 500, 1000]) {
  const { nodes, edges } = scaleFixture(count);
  const hierarchy = median(() => layoutHierarchy(nodes, measure));
  const route = median(() => layoutFlowConnectors(nodes, edges, { measure }));
  const moved = nodes.map((node, i) => (i === 0 ? { ...node, position: { x: 10, y: 0 } } : node));
  const place = createHierarchyLayout(measure),
    router = createFlowRouter(measure);
  let toggle = false;
  function alternate(): typeof nodes {
    toggle = !toggle;
    return toggle ? nodes : moved;
  }
  const moveLayout = median(() => place(alternate()));
  const moveRoutes = median(() => router(alternate(), edges));
  const selected = nodes.map((node, i) => (i === 1 ? { ...node, selected: true } : node));
  const select = median(() => router(selected, edges));
  process.stdout.write(
    JSON.stringify({
      nodes: count,
      edges: edges.length,
      medianMs: { hierarchy, route, moveLayout, moveRoutes, select },
    }) + "\n",
  );
}
