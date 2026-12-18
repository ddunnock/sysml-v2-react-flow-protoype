// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Fit nested occurrences from the leaves up, then resolve their diagram coordinates. */

import { type ControlLayout, type ControlSpec } from "./behavior.ts";
import { containment, indexById } from "./containment.ts";
import type { ElementView } from "./interaction.ts";
import { type Measure } from "./measure.ts";
import { absoluteOrigin, createNodeSizer, measureNode, type Sizer } from "./node-geometry.ts";
import type { ElementBoxLayout, PackageLayout } from "./node-layout.ts";
import type { ElementBoxSpec, PackageSpec, Point } from "./notation.ts";
import { nodeTextBounds } from "./routing.ts";
import { geometry } from "./tokens.ts";

/** Positions and optional fractional origins use the coordinate system of the parent. */
export type HierarchyNode = Readonly<{
  id: string;
  parentId?: string;
  position: Point;
  origin?: readonly [number, number];
  hidden?: boolean;
}> &
  (
    | Readonly<{ type: "control"; data: ControlSpec }>
    | Readonly<{ type: "package"; data: PackageSpec }>
    | Readonly<{ type: "elementBox"; data: ElementBoxSpec & Readonly<{ view?: ElementView }> }>
  );
type Layout = ElementBoxLayout | PackageLayout | ControlLayout;
export type Placement = Readonly<{
  id: string;
  position: Point;
  absolute: Point;
  depth: number;
  layout: Layout;
  hidden: boolean;
}>;
type Branch = { node: HierarchyNode; children: Branch[]; layout: Layout; position: Point };

function isContainer(node: HierarchyNode): boolean {
  return node.type === "package"
    ? !!node.data.frame
    : node.type === "elementBox" && !!node.data.container;
}
function folded(node: HierarchyNode): boolean {
  return node.type === "elementBox" && !!node.data.view?.collapsed;
}

/** Preserve sibling order and reject incomplete or cyclic trees before rendering. */
function order(nodes: readonly HierarchyNode[], size: Sizer): Branch[] {
  const { ordered } = containment(indexById(nodes, "occurrence"));
  const branches = new Map<string, Branch>();
  for (const node of ordered) {
    if (!Number.isFinite(node.position.x) || !Number.isFinite(node.position.y)) {
      throw new RangeError("Nonfinite position: " + node.id);
    }
    const branch: Branch = { node, children: [], layout: size(node), position: node.position };
    if (node.parentId !== undefined) {
      const parent = branches.get(node.parentId);
      if (!parent || !isContainer(parent.node)) {
        throw new Error("Expected a frame or container: " + node.parentId);
      }
      parent.children.push(branch);
    }
    branches.set(node.id, branch);
  }
  return [...branches.values()];
}
function pivot(branch: Branch): Point {
  const [x, y] = branch.node.origin ?? [0, 0];
  return { x: x * branch.layout.width, y: y * branch.layout.height };
}

/** Include the portions of port squares and their labels outside the body. */
export function footprint(
  layout: Layout,
  measure: Measure,
): Readonly<{ left: number; top: number; right: number; bottom: number }> {
  let left = 0,
    top = 0,
    right = layout.width,
    bottom = layout.height;
  const half = geometry.port / 2;
  const squares = layout.ports.map(({ at }) => ({
    x: at.x - half,
    y: at.y - half,
    width: geometry.port,
    height: geometry.port,
  }));
  for (const box of [...squares, ...nodeTextBounds(layout, { x: 0, y: 0 }, measure)]) {
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  return { left, top, right, bottom };
}

export function bodyTop(layout: Layout): number {
  if ("interiorY" in layout) {
    return layout.interiorY ?? layout.headerHeight;
  }
  const last = layout.rows.at(-1)?.items.at(-1);
  return last
    ? last.y + geometry.rowStep + geometry.compartmentPadding - geometry.rowBaseline
    : layout.headerHeight;
}

function fit(branch: Branch, measure: Measure, size: Sizer): void {
  if (!branch.children.length || folded(branch.node)) {
    return;
  }
  const padding =
    branch.node.type === "elementBox" ? (branch.node.data.container?.padding ?? 24) : 24;
  let { width, height } = branch.layout;
  const children = branch.children
    .filter((c) => !c.node.hidden)
    .map((child) => {
      const offset = pivot(child),
        box = footprint(child.layout, measure);
      const x = Math.max(child.node.position.x - offset.x, padding - box.left);
      width = Math.max(width, x + box.right + padding);
      return { child, offset, box, x };
    });
  // Wider headers can wrap to fewer lines. Resolve their height before placing children.
  const header = size(branch.node, { width, height });
  const top = bodyTop(header) + padding;
  const footer = "footer" in header ? geometry.footer : 0;
  for (const { child, offset, box, x } of children) {
    const y = Math.max(child.node.position.y - offset.y, top - box.top);
    child.position = { x: x + offset.x, y: y + offset.y };
    height = Math.max(height, y + box.bottom + padding + footer);
  }
  branch.layout = size(branch.node, { width, height });
}

/** Results are parent-first. Absolute coordinates identify each SVG's top left. */
export function layoutHierarchy(
  nodes: readonly HierarchyNode[],
  measure: Measure,
): readonly Placement[] {
  return place(nodes, measure, (node, min) => measureNode(node, measure, min));
}

export type HierarchyLayout = (nodes: readonly HierarchyNode[]) => readonly Placement[];
/** Reuse immutable node measurements within one diagram service. */
export function createHierarchyLayout(measure: Measure): HierarchyLayout {
  const size = createNodeSizer(measure);
  return (nodes) => place(nodes, measure, size);
}
function place(
  nodes: readonly HierarchyNode[],
  measure: Measure,
  size: Sizer,
): readonly Placement[] {
  const tree = order(nodes, size);
  for (const branch of tree.toReversed()) {
    fit(branch, measure, size);
  }
  const placed = new Map<string, Placement>();
  for (const branch of tree) {
    const { node, position, layout } = branch;
    const parent = node.parentId ? placed.get(node.parentId) : undefined;
    const absolute = absoluteOrigin(
      position === node.position ? node : { ...node, position },
      layout,
      parent?.absolute,
    );
    const hidden =
      !!node.hidden ||
      !!parent?.hidden ||
      !!(parent && "footer" in parent.layout && parent.layout.footer?.collapsed);
    placed.set(node.id, {
      id: node.id,
      position,
      absolute,
      hidden,
      depth: parent ? parent.depth + 1 : 0,
      layout,
    });
  }
  return [...placed.values()];
}
