// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Project a controlled graph into visible React Flow occurrences without changing host state. */

import { layoutHierarchy, type Placement, type HierarchyLayout } from "#/model/hierarchy.ts";
import type { Measure } from "#/model/measure.ts";

import type { NotationNode, ConnectorEdge } from "./flow-types.ts";

function project(node: NotationNode, placement: Placement): NotationNode {
  const { layout, position, hidden } = placement;
  const geometry = { position, hidden, width: layout.width, height: layout.height };
  const bounds = { minWidth: layout.width, minHeight: layout.height };
  if (node.type === "package" && node.data.frame) {
    return { ...node, ...geometry, data: { ...node.data, ...bounds } };
  }
  if (node.type === "elementBox" && node.data.container) {
    return {
      ...node,
      ...geometry,
      data: { ...node.data, container: { ...node.data.container, ...bounds } },
    };
  }
  return { ...node, ...geometry };
}

/** Recompute from the original occurrences after a drag, edit or fold. */
export function layoutFlowHierarchy(
  nodes: readonly NotationNode[],
  edges: readonly ConnectorEdge[],
  measure: Measure,
): Readonly<{ nodes: NotationNode[]; edges: ConnectorEdge[] }> {
  return projectHierarchy(nodes, edges, { placements: layoutHierarchy(nodes, measure) });
}
type Graph = Readonly<{ nodes: NotationNode[]; edges: ConnectorEdge[] }>;
export function createFlowHierarchy(
  hierarchy: HierarchyLayout,
): (nodes: readonly NotationNode[], edges: readonly ConnectorEdge[]) => Graph {
  const cache = new WeakMap<NotationNode, NotationNode>();
  let previous: readonly NotationNode[] | undefined;
  let placements: readonly Placement[] = [];
  return (nodes, edges) => {
    if (nodes !== previous) {
      placements = hierarchy(nodes);
      previous = nodes;
    }
    return projectHierarchy(nodes, edges, { placements, cache });
  };
}
function projectHierarchy(
  nodes: readonly NotationNode[],
  edges: readonly ConnectorEdge[],
  {
    placements,
    cache,
  }: Readonly<{ placements: readonly Placement[]; cache?: WeakMap<NotationNode, NotationNode> }>,
): Graph {
  const lookup = new Map(nodes.map((node) => [node.id, node]));
  const hidden = new Set<string>();
  const projected = placements.map((placement) => {
    const node = lookup.get(placement.id);
    if (!node) {
      throw new Error("Unknown occurrence: " + placement.id);
    }
    if (placement.hidden) {
      hidden.add(node.id);
    }
    const prior = cache?.get(node);
    if (
      prior &&
      prior.width === placement.layout.width &&
      prior.height === placement.layout.height &&
      prior.hidden === placement.hidden &&
      prior.position.x === placement.position.x &&
      prior.position.y === placement.position.y
    ) {
      return prior;
    }
    const result = project(node, placement);
    cache?.set(node, result);
    return result;
  });
  return {
    nodes: projected,
    edges: edges.map((edge) =>
      hidden.has(edge.source) || hidden.has(edge.target) ? { ...edge, hidden: true } : edge,
    ),
  };
}
