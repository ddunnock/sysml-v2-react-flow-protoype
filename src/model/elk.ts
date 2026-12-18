// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Translate measured sibling footprints into ELK Layered input. The host supplies the engine. */
import { handleId } from "./anchors.ts";
import type { LayoutProvider, LayoutItem } from "./arrange.ts";
import type { Point } from "./notation.ts";

type Options = Record<string, string>;
type Port = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  layoutOptions: Options;
};
type Child = { id: string; width: number; height: number; ports: Port[]; layoutOptions: Options };
type Graph = {
  id: string;
  layoutOptions: Options;
  children: Child[];
  edges: { id: string; sources: string[]; targets: string[] }[];
};
type Output = Readonly<{ children?: readonly { id: string; x?: number; y?: number }[] }>;
/** Structural subset of elkjs. No runtime or declaration import of elkjs is required. */
export type ElkEngine = { layout: (graph: Graph) => Promise<Output> };
const sideName = { N: "NORTH", E: "EAST", W: "WEST", S: "SOUTH" };
type Entry = { node: Child; handles: Map<string, string>; original: string };

function child(item: LayoutItem, index: number): Entry {
  const { bounds, placed } = item;
  const id = "n" + index;
  const width = bounds.right - bounds.left,
    height = bounds.bottom - bounds.top;
  const handles = new Map<string, string>();
  const ports = placed.layout.anchors.map(({ at, attachment, side }, i) => {
    const port = id + "p" + i;
    for (const end of ["source", "target"] as const) {
      handles.set(handleId(attachment, end), port);
    }
    // Reserve the entire label footprint. Project its port onto the same axis on the outer boundary.
    const x = side === "W" ? 0 : side === "E" ? width : at.x - bounds.left;
    const y = side === "N" ? 0 : side === "S" ? height : at.y - bounds.top;
    return {
      id: port,
      x,
      y,
      width: 0,
      height: 0,
      layoutOptions: { "elk.port.side": sideName[side] },
    };
  });
  return {
    node: { id, width, height, ports, layoutOptions: { "elk.portConstraints": "FIXED_POS" } },
    original: item.node.id,
    handles,
  };
}
function endpoint(entries: Map<string, Entry>, id: string, handle?: string | null): string {
  const entry = entries.get(id);
  if (!entry) {
    throw new Error("Missing layout endpoint: " + id);
  }
  if (!handle) {
    return entry.node.id;
  }
  const port = entry.handles.get(handle);
  if (!port) {
    throw new Error("Unknown layout handle on " + id + ": " + handle);
  }
  return port;
}

/** Use ELK coordinates only. The scene router owns the actual attachment points and paths. */
export function createElkLayout(engine: ElkEngine): LayoutProvider {
  return async ({ items, edges, direction, siblingGap, layerGap }) => {
    const entries = items.map(child);
    const nodes = new Map(entries.map((e) => [e.original, e]));
    const ids = new Map(entries.map((e) => [e.node.id, e.original]));
    const output = await engine.layout({
      id: "root",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": direction.toUpperCase(),
        "elk.edgeRouting": "ORTHOGONAL",
        "elk.padding": "[top=0,left=0,bottom=0,right=0]",
        "elk.spacing.nodeNode": String(siblingGap),
        "elk.spacing.componentComponent": String(siblingGap),
        "elk.layered.spacing.nodeNodeBetweenLayers": String(layerGap),
      },
      children: entries.map((e) => e.node),
      edges: edges.map((e, i) => ({
        id: "e" + i,
        sources: [endpoint(nodes, e.source, e.sourceHandle)],
        targets: [endpoint(nodes, e.target, e.targetHandle)],
      })),
    });
    const positions = new Map<string, Point>();
    for (const { id, x, y } of output.children ?? []) {
      const original = ids.get(id);
      if (!original || positions.has(original) || x === undefined || y === undefined) {
        throw new Error("Invalid ELK result for " + id);
      }
      positions.set(original, { x, y });
    }
    return positions;
  };
}
