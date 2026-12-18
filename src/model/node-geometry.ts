// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Share immutable measurement and coordinate rules across layout and routing. */
import { layoutControl } from "./behavior.ts";
import type { HierarchyNode, Placement } from "./hierarchy.ts";
import { layoutElement, layoutPackage, type Measure } from "./measure.ts";
import type { Size } from "./node-layout.ts";
import type { Point } from "./notation.ts";
type Layout = Placement["layout"];
export type Sizer = (node: HierarchyNode, min?: Size) => Layout;
export function measureNode(node: HierarchyNode, measure: Measure, min?: Size): Layout {
  if (node.type === "control") {
    return layoutControl(node.data);
  }
  const bounds = min ? { minWidth: min.width, minHeight: min.height } : {};
  if (node.type === "package") {
    return layoutPackage({ ...node.data, ...bounds }, measure);
  }
  const spec = min ? { ...node.data, container: { ...node.data.container, ...bounds } } : node.data;
  return layoutElement(spec, measure, node.data.view);
}

/** Cache immutable specs per measurement service. Two fitted sizes cover the header and final frame. */
export function createNodeSizer(measure: Measure): Sizer {
  const cache = new WeakMap<
    HierarchyNode["data"],
    { type: HierarchyNode["type"]; base: Layout; fits: { min: Size; layout: Layout }[] }
  >();
  function size(node: HierarchyNode, min?: Size): Layout {
    let item = cache.get(node.data);
    if (!item || item.type !== node.type) {
      item = { type: node.type, base: measureNode(node, measure), fits: [] };
      cache.set(node.data, item);
    }
    if (!min) {
      return item.base;
    }
    const prior = item.fits.find((f) => f.min.width === min.width && f.min.height === min.height);
    if (prior) {
      return prior.layout;
    }
    const result = measureNode(node, measure, min);
    item.fits = [{ min, layout: result }, ...item.fits.slice(0, 1)];
    return result;
  }
  return size;
}

export function absoluteOrigin(node: HierarchyNode, layout: Size, parent?: Point): Point {
  const { position, origin: [ox, oy] = [0, 0] } = node;
  const x = (parent?.x ?? 0) + position.x - ox * layout.width;
  const y = (parent?.y ?? 0) + position.y - oy * layout.height;
  if (
    !(layout.width > 0 && layout.height > 0) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(x + layout.width) ||
    !Number.isFinite(y + layout.height)
  ) {
    throw new RangeError("Invalid geometry for occurrence: " + node.id);
  }
  return { x, y };
}
