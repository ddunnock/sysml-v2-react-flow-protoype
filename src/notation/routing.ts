// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Convert controlled React Flow occurrences into a diagram-wide routing pass. */

import type { ConnectorLayout } from "#/model/connector-layout.ts";
import { containment, indexById } from "#/model/containment.ts";
import { type Measure } from "#/model/measure.ts";
import { absoluteOrigin, createNodeSizer, measureNode } from "#/model/node-geometry.ts";
import {
  layoutConnectors,
  createConnectorRouter,
  type ConnectorRouter,
  type RoutingOptions,
} from "#/model/routing.ts";
import { routeScene, type Positioned } from "#/model/scene-routing.ts";
import { checkRelationship, type RelationshipEnd, type NotationCheck } from "#/model/sysml.ts";

import { handleId } from "./anchors.ts";
import type { ConnectorEdge, NotationNode } from "./flow-types.ts";

type Reader = (node: NotationNode) => Positioned["layout"];
function positionNode(
  node: NotationNode,
  parent: Positioned | undefined,
  reader: Reader,
): Positioned {
  const layout = reader(node);
  const origin = absoluteOrigin(node, layout, parent?.origin);
  return { origin, layout, parent };
}

type Routes = ReadonlyMap<string, ConnectorLayout>;
export type FlowRouter = (
  nodes: readonly NotationNode[],
  edges: readonly ConnectorEdge[],
) => Routes;
function sameNode(a: NotationNode, b: NotationNode | undefined): boolean {
  return (
    !!b &&
    a.id === b.id &&
    a.type === b.type &&
    a.data === b.data &&
    a.hidden === b.hidden &&
    a.parentId === b.parentId &&
    a.origin === b.origin &&
    a.position.x === b.position.x &&
    a.position.y === b.position.y
  );
}
function sameEdge(a: ConnectorEdge, b: ConnectorEdge | undefined): boolean {
  return (
    !!b &&
    a.id === b.id &&
    a.data === b.data &&
    a.hidden === b.hidden &&
    a.source === b.source &&
    a.target === b.target &&
    a.sourceHandle === b.sourceHandle &&
    a.targetHandle === b.targetHandle
  );
}
/** Keep one instance per canvas. Replace immutable data or positions to invalidate changed geometry. */
export function createFlowRouter(measure: Measure, routing: RoutingOptions = {}): FlowRouter {
  const services = {
    measure,
    routing,
    reader: createNodeSizer(measure),
    route: createConnectorRouter(measure),
  };
  let last:
    | Readonly<{ nodes: readonly NotationNode[]; edges: readonly ConnectorEdge[]; result: Routes }>
    | undefined;
  return (nodes, edges) => {
    const previous = last;
    if (
      previous &&
      nodes.length === previous.nodes.length &&
      edges.length === previous.edges.length &&
      nodes.every((n, i) => sameNode(n, previous.nodes[i])) &&
      edges.every((e, i) => sameEdge(e, previous.edges[i]))
    ) {
      return previous.result;
    }
    const result = compute(nodes, edges, services);
    last = { nodes, edges, result };
    return result;
  };
}
/** Resolve parent coordinates before their children. Reserve unrelated frames for their own children. */
export function layoutFlowConnectors(
  nodes: readonly NotationNode[],
  edges: readonly ConnectorEdge[],
  services: Readonly<{ measure: Measure; routing?: RoutingOptions }>,
): ReadonlyMap<string, ConnectorLayout> {
  return compute(nodes, edges, {
    measure: services.measure,
    routing: services.routing ?? {},
    reader: (n) => measureNode(n, services.measure),
    route: (inputs, options) => layoutConnectors(inputs, services.measure, options),
  });
}
function compute(
  nodes: readonly NotationNode[],
  edges: readonly ConnectorEdge[],
  {
    measure,
    routing,
    reader,
    route,
  }: Readonly<{
    measure: Measure;
    routing: RoutingOptions;
    reader: Reader;
    route: ConnectorRouter;
  }>,
): Routes {
  const positions = new Map<string, Positioned>();
  const { ordered } = containment(indexById(nodes, "occurrence"));
  for (const node of ordered) {
    if (node.hidden) {
      continue;
    }
    const parent = node.parentId === undefined ? undefined : positions.get(node.parentId);
    if (
      node.parentId !== undefined &&
      (!parent || ("footer" in parent.layout && parent.layout.footer?.collapsed))
    ) {
      continue;
    }
    positions.set(node.id, positionNode(node, parent, reader));
  }
  return routeScene(positions, edges, { measure, routing, route });
}

/** Resolve the same parameter handles for the notation checker as for the route. */
export function checkFlowRelationship(
  edge: ConnectorEdge,
  nodes: readonly NotationNode[],
): NotationCheck | undefined {
  const { data } = edge;
  if (!data) {
    return undefined;
  }
  function resolve(id: string, side: "source" | "target"): RelationshipEnd | undefined {
    const node = nodes.find((n) => n.id === id);
    if (!node || node.type === "package") {
      return undefined;
    }
    if (node.type === "control") {
      return node.data;
    }
    const handle = side === "source" ? edge.sourceHandle : edge.targetHandle;
    const parameter = node.data.ports?.find(
      (p) => p.parameter && handleId({ port: p.id }, side) === handle,
    );
    return parameter ?? node.data;
  }
  const source = resolve(edge.source, "source"),
    target = resolve(edge.target, "target");
  return source && target ? checkRelationship(data, source, target) : undefined;
}
