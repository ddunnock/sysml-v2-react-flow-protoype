// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Fixed nodes, shared lanes, incremental updates and a real optional WebAssembly engine. */
import { AvoidLib } from "libavoid-js";
import {
  createDiagram,
  serializeDiagram,
  parseDiagram,
} from "sysml-v2-react-flow-prototype/document";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import { createLibavoidProvider } from "sysml-v2-react-flow-prototype/libavoid";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import {
  createConnectorRouter,
  layoutConnectors,
  type RoutedInput,
  type PathProvider,
} from "sysml-v2-react-flow-prototype/routing";
import { expect, test } from "vite-plus/test";

import { corridorFixture } from "#/demo/fixtures.ts";
import { clip, runs, expand } from "#/model/clearance.ts";

const measure = (s: string): number => s.length * 7;
const wires: RoutedInput[] = [40, 60, 80].map((y, i) => ({
  id: String(i),
  source: { x: 0, y },
  target: { x: 500, y },
  sourcePosition: "right",
  targetPosition: "left",
  data: { kind: "connect" },
}));
const [firstWire, secondWire, thirdWire] = wires;
if (!firstWire || !secondWire || !thirdWire) {
  throw new Error("Missing test wire");
}
const obstacle = { x: 140, y: 0, width: 190, height: 180 };
const options = { parallelSpacing: 12, obstacles: [obstacle] };

test("separate coincident paths, retain perpendicular approaches and reject blocked lanes", () => {
  const routes = layoutConnectors(wires, measure, options);
  const heights = new Set<number>();
  for (const wire of wires) {
    const route = routes.get(wire.id);
    expect(route?.warnings).toEqual([]);
    expect(route?.vertices?.[0]).toEqual(wire.source);
    expect(route?.vertices?.at(-1)).toEqual(wire.target);
    for (const leg of runs(route?.vertices ?? [])) {
      expect(clip(leg, expand(obstacle, 10))).toBeNull();
      if (leg.end - leg.start > 300) {
        heights.add(leg.from.y);
      }
    }
  }
  expect([...heights]).toEqual([-10, -22, -34]);
  const blocked = { x: 120, y: -70, width: 290, height: 50 };
  const tight = layoutConnectors(wires, measure, { ...options, obstacles: [obstacle, blocked] });
  for (const route of tight.values()) {
    expect(route.warnings).toEqual([]);
    expect(runs(route.vertices ?? []).every((leg) => !clip(leg, expand(blocked, 10)))).toBe(true);
  }
  expect(() => layoutConnectors(wires, measure, { parallelSpacing: NaN })).toThrow(RangeError);
});
test("automatic paths bypass manual bends and per-edge exclusions before shared presentation", () => {
  const manual: RoutedInput = {
    ...firstWire,
    id: "manual",
    data: {
      kind: "connect",
      label: "bus",
      labelAt: 0.7,
      waypoints: [
        { x: 50, y: 40 },
        { x: 50, y: -60 },
        { x: 450, y: -60 },
        { x: 450, y: 40 },
      ],
    },
  };
  const restricted = { ...secondWire, avoid: [obstacle] };
  const expectedIds = [thirdWire.id];
  const pathProvider: PathProvider = (requests) => {
    expect(requests.map((r) => r.id)).toEqual(expectedIds);
    return new Map(requests.map((r) => [r.id, [r.start, r.end]]));
  };
  const inputs = [manual, restricted, thirdWire];
  const result = layoutConnectors(inputs, measure, { ...options, pathProvider });
  expect(result).toEqual(layoutConnectors(inputs, measure, options));
  expect(result.get("manual")?.data).toBe(manual.data);
  expect(result.get("manual")?.vertices?.slice(1, -1)).toEqual(manual.data?.waypoints);
});
test("a valid provider path keeps the original connector identity and label clearances", () => {
  const wire = { ...firstWire, data: { kind: "connect" as const, label: "bus", labelAt: 0.5 } };
  const routes = layoutConnectors([wire], measure, {
    pathProvider: (requests) =>
      new Map(
        requests.map(({ id, start, end }) => [
          id,
          [start, { x: start.x, y: -45 }, { x: end.x, y: -45 }, end],
        ]),
      ),
  });
  const layout = routes.get(wire.id);
  expect(layout?.vertices?.some((p) => p.y === -45)).toBe(true);
  expect(layout?.data).toBe(wire.data);
  expect(layout?.plan?.gap).toBeDefined();
  expect(layout?.path).toContain(" M ");
});
test("local detours remain cached during unrelated edits and invalidate after lane changes", () => {
  let reads = 0;
  const router = createConnectorRouter((text) => {
    reads++;
    return measure(text);
  });
  const lines = wires.map((w) => ({
    ...w,
    data: { ...w.data, kind: "connect" as const, label: "signal" },
  }));
  router(lines, options);
  reads = 0;
  router(lines, { ...options, obstacles: [obstacle, { ...obstacle, x: 5000 }] });
  expect(reads).toBe(0);
  for (const y of [14, 28, 60, 180, 70, 0]) {
    const next = { parallelSpacing: y === 60 ? 0 : 12, obstacles: [{ ...obstacle, y }] };
    const inputs = y === 28 ? lines.toReversed() : lines;
    expect(router(inputs, next)).toEqual(layoutConnectors(inputs, measure, next));
  }
});
test("libavoid updates a persistent scene, removes stale handles and releases its router", async () => {
  await AvoidLib.load();
  const api = AvoidLib.getInstance();
  const engine = new api.Router(api.RouterFlag.OrthogonalRouting);
  try {
    engine.setRoutingParameter(api.RoutingParameter.idealNudgingDistance, 12);
    const provider = createLibavoidProvider(engine);
    const request = { id: "wire", start: { x: 0, y: 40 }, end: { x: 500, y: 40 } };
    const first = provider([request], [obstacle]).get("wire");
    expect(first?.length).toBeGreaterThan(2);
    expect(runs(first ?? []).every((r) => !clip(r, obstacle))).toBe(true);
    const moved = { ...request, start: { x: 20, y: 60 }, end: { x: 400, y: 60 } };
    expect(provider([moved], [{ ...obstacle, y: 170 }]).get("wire")).toEqual([
      moved.start,
      moved.end,
    ]);
    expect(provider([], []).size).toBe(0);
    const routed = layoutConnectors(wires, measure, {
      pathProvider: provider,
      obstacles: [obstacle],
    });
    expect(routed.size).toBe(3);
    for (const path of routed.values()) {
      expect(path.warnings).toEqual([]);
    }
  } finally {
    engine.delete();
  }
  expect(engine.isDeleted()).toBe(true);
});
test("saved line spacing reproduces the interactive paths in publication", () => {
  const fixture = corridorFixture(measure);
  const settings = {
    id: "corridors",
    title: "Signals",
    palette: "standard",
    mode: "light",
    grid: 0,
    parallelSpacing: 18,
  } as const;
  const doc = parseDiagram(serializeDiagram(fixture, settings));
  const routes = layoutFlowConnectors(fixture.nodes, fixture.edges, {
    measure,
    routing: { parallelSpacing: 18 },
  });
  const publication = layoutPublication(doc, measure);
  expect(doc.settings.parallelSpacing).toBe(18);
  for (const layer of publication.layers) {
    if ("edge" in layer) {
      expect(layer.edge.path).toBe(routes.get(layer.id)?.path);
    }
  }
  expect(() => createDiagram(fixture, { ...settings, parallelSpacing: -1 })).toThrow(
    /parallelSpacing/,
  );
});

test("manual tracks take priority even when they are last in paint order", () => {
  const manual = {
    ...firstWire,
    id: "locked",
    data: { kind: "connect" as const, waypoints: [{ x: 250, y: 40 }] },
  };
  const spaced = layoutConnectors([firstWire, manual], measure, { parallelSpacing: 16 });
  expect(spaced.get(manual.id)?.vertices).toEqual([manual.source, manual.target]);
  expect(spaced.get(firstWire.id)?.vertices).toHaveLength(6);
  expect(spaced.get(firstWire.id)?.vertices).toEqual(
    layoutConnectors([manual, firstWire], measure, { parallelSpacing: 16 }).get(firstWire.id)
      ?.vertices,
  );
});
