// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Atomic, immutable diagram edits independent of React gestures. */

import type { Connection } from "@xyflow/react";

import { handleId, type AnchorLayout } from "#/model/anchors.ts";
import { createDiagram, type DiagramSettings } from "#/model/document.ts";
import { layoutHierarchy } from "#/model/hierarchy.ts";
import type { Measure } from "#/model/measure.ts";
import type { ConnectorSpec, Point, PortSpec } from "#/model/notation.ts";

import type { DiagramGraph } from "./editor.ts";
import type { ConnectorEdge, NotationNode } from "./flow-types.ts";
import { checkFlowRelationship } from "./routing.ts";

export type Wire = Readonly<{ connection: Connection; data: ConnectorSpec; edgeId?: string }>;
export type AuthoringCommand =
  | Readonly<{ type: "insert"; node: NotationNode }>
  | Readonly<{ type: "wire" } & Wire>
  | Readonly<{ type: "port"; nodeId: string; port: PortSpec; remove?: boolean }>
  | Readonly<{ type: "delete" | "clear" }>
  | Readonly<{ type: "paste"; fragment: DiagramGraph; offset: Point }>;
export type ConnectionChoice = Readonly<{
  node: string;
  source: string;
  target: string;
  label: string;
  direction?: PortSpec["direction"];
  inside: boolean;
}>;
export type ConnectionIndex = Readonly<{
  choices: readonly ConnectionChoice[];
  issue: (wire: Wire) => string | undefined;
}>;

function choicesFor(node: NotationNode, anchors: readonly AnchorLayout[]): ConnectionChoice[] {
  return anchors.map(({ attachment, side }) => {
    const port =
      node.type === "control" ? undefined : node.data.ports?.find((p) => p.id === attachment.port);
    const inside = !!attachment.inside;
    const label = [
      node.data.name || node.id,
      port?.name || attachment.port || side,
      inside ? "inside" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      node: node.id,
      source: handleId(attachment, "source"),
      target: handleId(attachment, "target"),
      label,
      direction: port?.direction,
      inside,
    };
  });
}
function wrongDirection(choice: ConnectionChoice, source: boolean): boolean {
  return choice.direction === (source !== choice.inside ? "in" : "out");
}
function duplicate(edge: ConnectorEdge, { connection: c, data, edgeId }: Wire): boolean {
  return (
    edge.id !== edgeId &&
    edge.data?.kind === data.kind &&
    edge.source === c.source &&
    edge.target === c.target &&
    edge.sourceHandle === c.sourceHandle &&
    edge.targetHandle === c.targetHandle
  );
}
const key = (id: string, handle: string | null): string => JSON.stringify([id, handle]);
/** Index visible handles once per diagram snapshot for drag feedback and accessible pickers. */
export function indexConnections(graph: DiagramGraph, measure: Measure): ConnectionIndex {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, ConnectorEdge[]>();
  for (const edge of graph.edges) {
    const list = outgoing.get(edge.source) ?? [];
    list.push(edge);
    outgoing.set(edge.source, list);
  }
  const choices = layoutHierarchy(graph.nodes, measure).flatMap((p) => {
    const node = nodes.get(p.id);
    return node && !p.hidden ? choicesFor(node, p.layout.anchors) : [];
  });

  const sources = new Map(choices.map((c) => [key(c.node, c.source), c]));
  const targets = new Map(choices.map((c) => [key(c.node, c.target), c]));
  return {
    choices,
    issue(wire) {
      const { connection: c, data, edgeId } = wire;
      const from = sources.get(key(c.source, c.sourceHandle)),
        to = targets.get(key(c.target, c.targetHandle));
      if (!from || !to) {
        return "Choose two visible attachment points.";
      }
      if (c.source === c.target) {
        return "Choose a different element.";
      }
      if (wrongDirection(from, true) || wrongDirection(to, false)) {
        return "Check the port directions.";
      }
      if (outgoing.get(c.source)?.some((e) => duplicate(e, wire))) {
        return "This relationship already exists.";
      }
      const check = checkFlowRelationship(
        { ...c, id: edgeId ?? "", data },
        [nodes.get(c.source), nodes.get(c.target)].filter((n) => n !== undefined),
      );
      return check?.findings[0]?.message;
    },
  };
}

function selectedNodes(graph: DiagramGraph): Set<string> {
  const ids = new Set(graph.nodes.filter((n) => n.selected).map((n) => n.id));
  const children = new Map<string, string[]>();
  for (const n of graph.nodes) {
    if (n.parentId) {
      const list = children.get(n.parentId) ?? [];
      list.push(n.id);
      children.set(n.parentId, list);
    }
  }
  for (const id of ids) {
    for (const child of children.get(id) ?? []) {
      ids.add(child);
    }
  }
  return ids;
}
/** Detach selected roots in world coordinates while retaining their subtrees and internal edges. */
export function copySelection(graph: DiagramGraph, measure: Measure): DiagramGraph {
  const ids = selectedNodes(graph);
  const positions = new Map(layoutHierarchy(graph.nodes, measure).map((p) => [p.id, p]));
  const nodes = graph.nodes
    .filter((n) => ids.has(n.id))
    .map((n): NotationNode => {
      if (!n.parentId || ids.has(n.parentId)) {
        return n;
      }
      const p = positions.get(n.id);
      const { parentId: _parent, extent: _extent, ...root } = n;
      if (!p) {
        throw new Error("Missing selection geometry");
      }
      return {
        ...root,
        position: {
          x: p.absolute.x + (n.origin?.[0] ?? 0) * p.layout.width,
          y: p.absolute.y + (n.origin?.[1] ?? 0) * p.layout.height,
        },
      };
    });
  return { nodes, edges: graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
}
function allocator(graph: DiagramGraph): (prefix: string) => string {
  const ids = new Set([...graph.nodes, ...graph.edges].map((n) => n.id));
  let serial = 0;
  return (prefix) => {
    let id;
    do {
      id = prefix + "-" + ++serial;
    } while (ids.has(id));
    ids.add(id);
    return id;
  };
}
function deselect<T extends { selected?: boolean }>(item: T): T {
  return item.selected ? { ...item, selected: false } : item;
}
function paste(graph: DiagramGraph, fragment: DiagramGraph, offset: Point): DiagramGraph {
  if (!fragment.nodes.length) {
    return graph;
  }
  const allocate = allocator(graph);
  const ids = new Map(fragment.nodes.map((n) => [n.id, allocate("element")]));
  const resolve = (id: string): string => {
    const next = ids.get(id);
    if (!next) {
      throw new Error("Incomplete selection");
    }
    return next;
  };
  const move = (point: Point): Point => ({ x: point.x + offset.x, y: point.y + offset.y });
  const nodes = fragment.nodes.map((n): NotationNode => ({
    ...n,
    id: resolve(n.id),
    selected: !n.parentId,
    dragging: false,
    ...(n.parentId ? { parentId: resolve(n.parentId) } : { position: move(n.position) }),
  }));
  const edges = fragment.edges.map((e) => ({
    ...e,
    id: allocate("wire"),
    selected: false,
    source: resolve(e.source),
    target: resolve(e.target),
    ...(e.data?.waypoints && { data: { ...e.data, waypoints: e.data.waypoints.map(move) } }),
  }));
  return {
    nodes: [...graph.nodes.map(deselect), ...nodes],
    edges: [...graph.edges.map(deselect), ...edges],
  };
}
function changePort(
  graph: DiagramGraph,
  { nodeId, port, remove }: Extract<AuthoringCommand, { type: "port" }>,
): DiagramGraph {
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node || node.type === "control") {
    throw new Error("Select a box or package.");
  }
  const ports = node.data.ports ?? [];
  const old = ports.find((p) => p.id === port.id);
  if (remove && !old) {
    throw new Error("Unknown port.");
  }
  if (
    (remove ||
      (old && (old.direction !== port.direction || !!old.parameter !== !!port.parameter))) &&
    graph.edges.some((e) =>
      (["source", "target"] as const).some(
        (end) =>
          e[end] === nodeId &&
          [{ port: port.id }, { port: port.id, inside: true } as const].some(
            (a) => handleId(a, end) === e[`${end}Handle`],
          ),
      ),
    )
  ) {
    throw new Error("Disconnect the port before removal or a change of direction or type.");
  }
  const next = remove
    ? ports.filter((p) => p !== old)
    : old
      ? ports.map((p) => (p === old ? port : p))
      : [...ports, port];
  const changed =
    node.type === "package"
      ? { ...node, data: { ...node.data, ports: next } }
      : { ...node, data: { ...node.data, ports: next } };
  return { ...graph, nodes: graph.nodes.map((n) => (n === node ? changed : n)) };
}
function apply(graph: DiagramGraph, cmd: AuthoringCommand, measure: Measure): DiagramGraph {
  switch (cmd.type) {
    case "clear":
      return { nodes: [], edges: [] };
    case "delete": {
      const ids = selectedNodes(graph);
      if (!ids.size && !graph.edges.some((e) => e.selected)) {
        return graph;
      }
      return {
        nodes: graph.nodes.filter((n) => !ids.has(n.id)),
        edges: graph.edges.filter((e) => !e.selected && !ids.has(e.source) && !ids.has(e.target)),
      };
    }
    case "insert":
      return {
        nodes: [...graph.nodes.map(deselect), { ...cmd.node, selected: true }],
        edges: graph.edges.map(deselect),
      };
    case "paste":
      return paste(graph, cmd.fragment, cmd.offset);
    case "port":
      return changePort(graph, cmd);
    case "wire": {
      const old = graph.edges.find((e) => e.id === cmd.edgeId);
      if (cmd.edgeId !== undefined && !old) {
        throw new Error("Unknown connector.");
      }
      const problem = indexConnections(graph, measure).issue(cmd);
      if (problem) {
        throw new Error(problem);
      }
      const edge: ConnectorEdge = {
        ...old,
        ...cmd.connection,
        type: "connector",
        id: old?.id ?? allocator(graph)("wire"),
        data: cmd.data,
        selected: true,
      };
      const edges = graph.edges.map((e) => (e === old ? edge : deselect(e)));
      if (!old) {
        edges.push(edge);
      }
      return { nodes: graph.nodes.map(deselect), edges };
    }
    default:
      throw new Error("Unknown authoring command.");
  }
}
/** Validate the complete transaction before exposing any changes to the editor. */
export function applyAuthoring(
  graph: DiagramGraph,
  command: AuthoringCommand,
  context: Readonly<{ measure: Measure; model?: DiagramSettings["model"] }>,
): DiagramGraph {
  const { measure, model } = context;
  const next = apply(graph, command, measure);
  if (model) {
    const nodes = new Map(graph.nodes.filter((n) => n.data.ref).map((n) => [n.id, n.data]));
    const edges = new Map(graph.edges.filter((e) => e.data?.ref).map((e) => [e.id, e]));
    const ownedNodes = next.nodes.filter((n) => n.data.ref);
    const ownedEdges = next.edges.filter((e) => e.data?.ref);
    if (
      nodes.size !== ownedNodes.length ||
      edges.size !== ownedEdges.length ||
      ownedNodes.some((n) => nodes.get(n.id) !== n.data) ||
      ownedEdges.some((e) => {
        const old = edges.get(e.id);
        return (
          old?.data !== e.data ||
          old?.source !== e.source ||
          old.target !== e.target ||
          old.sourceHandle !== e.sourceHandle ||
          old.targetHandle !== e.targetHandle
        );
      })
    ) {
      throw new Error("Edit model-owned items in the source model.");
    }
  }
  const options: DiagramSettings = {
    id: "author",
    title: "Diagram",
    palette: "standard",
    mode: "light",
    grid: 0,
    ...(model && { model }),
  };
  createDiagram(next, options);
  return next;
}
