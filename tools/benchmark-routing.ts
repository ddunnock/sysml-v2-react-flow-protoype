// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Compare fixed endpoints during obstacle drags. Include validation, clipping and SVG path planning. */
import { AvoidLib } from "libavoid-js";
import { createLibavoidProvider } from "sysml-v2-react-flow-prototype/libavoid";
import {
  createConnectorRouter,
  type RoutedInput,
  type RoutingOptions,
} from "sysml-v2-react-flow-prototype/routing";

import { bendCount } from "#/demo/route-metrics.ts";
import { runs } from "#/model/clearance.ts";

await AvoidLib.load();
const avoid = AvoidLib.getInstance();
function network(count: number): RoutedInput[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 80 - (i % 3) * 20 + Math.floor(i / 3) * 300;
    return {
      id: "wire" + i,
      source: { x: 0, y },
      target: { x: 500, y },
      sourcePosition: "right",
      targetPosition: "left",
      data: { kind: "connect" },
    };
  });
}
function overlap(lines: readonly ReturnType<typeof runs>[]): number {
  let length = 0;
  for (const [i, segments] of lines.entries()) {
    for (const a of segments) {
      const axis = a.from.x === a.to.x ? "y" : "x",
        cross = axis === "x" ? "y" : "x";
      for (const b of lines.slice(0, i).flat()) {
        if (a.from[cross] !== b.from[cross] || a.from[cross] !== b.to[cross]) {
          continue;
        }
        const left = Math.max(
          Math.min(a.from[axis], a.to[axis]),
          Math.min(b.from[axis], b.to[axis]),
        );
        const right = Math.min(
          Math.max(a.from[axis], a.to[axis]),
          Math.max(b.from[axis], b.to[axis]),
        );
        length += Math.max(0, right - left);
      }
    }
  }
  return Math.round(length);
}
function sample(inputs: RoutedInput[], options: RoutingOptions): void {
  const route = createConnectorRouter((s) => s.length * 7);
  const boxes = Array.from({ length: inputs.length / 3 }, (_, i) => ({
    x: 140,
    y: 300 * i,
    width: 190,
    height: 180,
  }));
  const times: number[] = [];
  const start = performance.now();
  const original = route(inputs, { ...options, obstacles: boxes });
  const cold = performance.now() - start;
  for (let i = 0; i < 31; i++) {
    const obstacles = boxes.map((b, j) => (j ? b : { ...b, y: i % 2 ? 4 : 0 }));
    const now = performance.now();
    const paths = route(inputs, { ...options, obstacles });
    if (i) {
      times.push(performance.now() - now);
    }
    if (paths.size !== inputs.length || [...paths.values()].some((e) => e.warnings.length)) {
      throw new Error("Unexpected route status");
    }
  }
  const shared = overlap([...original.values()].map((edge) => runs(edge.vertices ?? [])));
  const sorted = times.toSorted((a, b) => a - b);
  process.stdout.write(
    JSON.stringify({
      wires: inputs.length,
      engine: options.pathProvider
        ? options.parallelSpacing
          ? "combined"
          : "libavoid"
        : options.parallelSpacing
          ? "spaced"
          : "native",
      coldMs: +cold.toFixed(2),
      medianMs: Number(sorted[14]?.toFixed(2)),
      p95Ms: Number(sorted[28]?.toFixed(2)),
      bends: bendCount(original),
      shared,
    }) + "\n",
  );
}
for (const count of [3, 30, 120]) {
  const inputs = network(count);
  sample(inputs, {});
  sample(inputs, { parallelSpacing: 12 });
  for (const parallelSpacing of [0, 12]) {
    const router = new avoid.Router(avoid.RouterFlag.OrthogonalRouting);
    try {
      router.setRoutingParameter(avoid.RoutingParameter.idealNudgingDistance, 12);
      sample(inputs, { parallelSpacing, pathProvider: createLibavoidProvider(router) });
    } finally {
      router.delete();
    }
  }
}
