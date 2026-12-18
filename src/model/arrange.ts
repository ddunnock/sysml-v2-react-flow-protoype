// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Directed layout of visible siblings, from the deepest container to the root. */

import {
  bodyTop,
  footprint,
  layoutHierarchy,
  type HierarchyNode,
  type Placement,
} from "./hierarchy.ts";
import type { Measure } from "./measure.ts";
import type { Point } from "./notation.ts";

type Link = Readonly<{ source: string; target: string; hidden?: boolean }>;
export type Arrangement = Readonly<{
  measure: Measure;
  direction?: "right" | "down";
  layerGap?: number;
  siblingGap?: number;
}>;
type Item = Readonly<{
  node: HierarchyNode;
  placed: Placement;
  bounds: ReturnType<typeof footprint>;
}>;

/** An edge that crosses a container boundary orders the corresponding ancestors. */
function owner(
  id: string,
  index: ReadonlyMap<string, HierarchyNode>,
  siblings: ReadonlySet<string>,
): string | undefined {
  let node = index.get(id);
  while (node && !siblings.has(node.id)) {
    node = node.parentId ? index.get(node.parentId) : undefined;
  }
  return node?.id;
}

function layers(
  items: Item[],
  edges: readonly Link[],
  index: ReadonlyMap<string, HierarchyNode>,
): Item[][] {
  const remaining = new Map(items.map((i) => [i.node.id, i]));
  const ids = new Set(remaining.keys());
  const parents = new Map(items.map((i) => [i.node.id, new Set<string>()]));
  for (const edge of edges) {
    const a = owner(edge.source, index, ids),
      b = owner(edge.target, index, ids);
    if (a && b && a !== b) {
      parents.get(b)?.add(a);
    }
  }
  const result: Item[][] = [];
  while (remaining.size) {
    const candidates = [...remaining.values()];
    const ready = candidates.filter(
      (i) => ![...(parents.get(i.node.id) ?? [])].some((id) => remaining.has(id)),
    );
    // Break a feedback loop in stable input order, without changing the graph.
    const next = ready.length ? ready : candidates.slice(0, 1);
    for (const i of next) {
      remaining.delete(i.node.id);
    }
    result.push(next);
  }
  return result;
}

function extent(item: Item, down: boolean): number {
  const b = item.bounds;
  return down ? b.bottom - b.top : b.right - b.left;
}
function position(item: Item, x: number, y: number): Point {
  const [ox, oy] = item.node.origin ?? [0, 0];
  return {
    x: x - item.bounds.left + ox * item.placed.layout.width,
    y: y - item.bounds.top + oy * item.placed.layout.height,
  };
}
function distribute(columns: Item[][], start: Point, options: Arrangement): Map<string, Point> {
  const down = options.direction === "down",
    gap = options.siblingGap ?? 60;
  const sizes = columns.map((c) => c.reduce((sum, item) => sum + extent(item, !down) + gap, -gap));
  const total = Math.max(...sizes);
  const positions = new Map<string, Point>();
  let main = 0;
  for (const [n, column] of columns.entries()) {
    let cross = (total - (sizes[n] ?? 0)) / 2;
    const width = Math.max(...column.map((item) => extent(item, down)));
    for (const item of column) {
      const offset = main + (width - extent(item, down)) / 2;
      positions.set(
        item.node.id,
        position(item, start.x + (down ? cross : offset), start.y + (down ? offset : cross)),
      );
      cross += extent(item, !down) + gap;
    }
    main += width + (options.layerGap ?? 140);
  }
  return positions;
}

function origin(parent: HierarchyNode | undefined, placed: Placement | undefined): Point {
  const pad = parent?.type === "elementBox" ? (parent.data.container?.padding ?? 24) : 24;
  return { x: pad, y: pad + (placed ? bodyTop(placed.layout) : 0) };
}

/** Return new positions in parent coordinates. Hidden descendants retain their original positions. */
export function arrangeDiagram<T extends HierarchyNode>(
  nodes: readonly T[],
  edges: readonly Link[],
  options: Arrangement,
): T[] {
  validateGaps(options);
  const index = new Map(nodes.map((n) => [n.id, n]));
  const visible = layoutHierarchy(nodes, options.measure).filter((p) => !p.hidden);
  const ids = new Set(visible.map((p) => p.id));
  const links = edges.filter((e) => !e.hidden && ids.has(e.source) && ids.has(e.target));
  let result = [...nodes];
  for (let depth = visible.at(-1)?.depth ?? 0; depth >= 0; depth--) {
    const placed = new Map(layoutHierarchy(result, options.measure).map((p) => [p.id, p]));
    const groups = new Map<string, Item[]>();
    for (const p of placed.values()) {
      const node = index.get(p.id);
      if (!node || p.depth !== depth || p.hidden) {
        continue;
      }
      const key = node.parentId ?? "";
      const group = groups.get(key) ?? [];
      group.push({ node, placed: p, bounds: footprint(p.layout, options.measure) });
      groups.set(key, group);
    }
    const changes = new Map<string, Point>();
    for (const [key, items] of groups) {
      const start = origin(index.get(key), placed.get(key));
      for (const [id, at] of distribute(layers(items, links, index), start, options)) {
        changes.set(id, at);
      }
    }
    result = result.map((n) => ({ ...n, position: changes.get(n.id) ?? n.position }));
  }
  return result;
}

function validateGaps(options: Arrangement): void {
  for (const gap of [options.layerGap, options.siblingGap]) {
    if (gap !== undefined && (!Number.isFinite(gap) || gap < 0)) {
      throw new RangeError("Expected a finite nonnegative gap");
    }
  }
}
