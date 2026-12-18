// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Name React Flow wrappers and navigate the complete diagram, including virtualized items. */
import { useReactFlow } from "@xyflow/react";
import { useEffect, useMemo, useRef, type KeyboardEvent, type RefObject } from "react";

import { handleId } from "#/model/anchors.ts";
import { connectorRegistry } from "#/model/geometry.ts";

import type { DiagramGraph } from "./editor.ts";
import type { NotationNode, ConnectorEdge } from "./flow-types.ts";

export type DiagramItem = Readonly<{ kind: "node" | "edge"; id: string; label: string }>;
export type AccessibleGraph = DiagramGraph & Readonly<{ items: readonly DiagramItem[] }>;

function nodeName(node: NotationNode): string {
  const kind = node.type === "control" ? node.data.control : node.data.keyword || "package";
  return node.ariaLabel ?? [kind, node.data.name].filter(Boolean).join(" ");
}
function endpoint(
  lookup: ReadonlyMap<string, NotationNode>,
  edge: ConnectorEdge,
  end: "source" | "target",
): string {
  const id = edge[end];
  const node = lookup.get(id);
  const handle = end === "source" ? edge.sourceHandle : edge.targetHandle;
  if (!node) {
    return id;
  }
  const name = node.ariaLabel ?? (node.data.name || nodeName(node));
  const port =
    node.type !== "control" &&
    node.data.ports?.find(
      (p) =>
        handle === handleId({ port: p.id }, end) ||
        handle === handleId({ port: p.id, inside: true }, end),
    );
  return port ? name + ", port " + (port.name || port.id) : name;
}
function edgeName(edge: ConnectorEdge, lookup: ReadonlyMap<string, NotationNode>): string {
  const { data } = edge;
  const kind =
    data && Object.hasOwn(connectorRegistry, data.kind)
      ? connectorRegistry[data.kind].title.split(" — ")[0]
      : "Connector";
  return (
    edge.ariaLabel ??
    [
      kind,
      data?.label,
      "from " + endpoint(lookup, edge, "source"),
      "to " + endpoint(lookup, edge, "target"),
    ]
      .filter(Boolean)
      .join(", ")
  );
}

/** Preserve host labels, occurrence identity and unchanged wrapper references between edits. */
export function createAccessibleGraph(): (graph: DiagramGraph) => AccessibleGraph {
  const nodes = new WeakMap<NotationNode, NotationNode>();
  const edges = new WeakMap<ConnectorEdge, ConnectorEdge>();
  return (graph) => {
    const items: DiagramItem[] = [];
    const lookup = new Map(graph.nodes.map((n) => [n.id, n]));
    const namedNodes = graph.nodes.map((node) => {
      const label = nodeName(node);
      if (!node.hidden && node.focusable !== false) {
        items.push({ kind: "node", id: node.id, label });
      }
      const named = nodes.get(node) ?? { ...node, ariaLabel: label };
      nodes.set(node, named);
      return named;
    });
    const namedEdges = graph.edges.map((edge) => {
      const label = edgeName(edge, lookup);
      if (
        !edge.hidden &&
        edge.focusable !== false &&
        !lookup.get(edge.source)?.hidden &&
        !lookup.get(edge.target)?.hidden &&
        lookup.has(edge.source) &&
        lookup.has(edge.target)
      ) {
        items.push({ kind: "edge", id: edge.id, label });
      }
      const prior = edges.get(edge);
      if (prior && prior.ariaLabel === label) {
        return prior;
      }
      const named = { ...edge, ariaLabel: label };
      edges.set(edge, named);
      return named;
    });
    return { nodes: namedNodes, edges: namedEdges, items };
  };
}
type Navigation = AccessibleGraph &
  Readonly<{
    stage: RefObject<HTMLDivElement | null>;
    focusItem: (item: DiagramItem) => void;
    onKeyDownCapture: (event: KeyboardEvent<HTMLDivElement>) => void;
  }>;

function find(stage: HTMLDivElement, item: DiagramItem): HTMLElement | SVGElement | null {
  return stage.querySelector<HTMLElement | SVGElement>(
    ".react-flow__" + item.kind + '[data-id="' + CSS.escape(item.id) + '"]',
  );
}

/** Attach stage and onKeyDownCapture to the wrapper around one React Flow canvas. */
export function useDiagramNavigation(graph: DiagramGraph, detailZoom = 0): Navigation {
  const { getNodesBounds, fitBounds, getZoom } = useReactFlow<NotationNode, ConnectorEdge>();
  const stage = useRef<HTMLDivElement>(null);
  const pending = useRef(0);
  useEffect(() => () => cancelAnimationFrame(pending.current), []);
  const describe = useMemo(() => createAccessibleGraph(), []);
  const { nodes, edges, items } = useMemo(
    () => describe({ nodes: graph.nodes, edges: graph.edges }),
    [describe, graph.nodes, graph.edges],
  );
  function focusItem(item: DiagramItem): void {
    const root = stage.current;
    if (!root) {
      return;
    }
    cancelAnimationFrame(pending.current);
    const target = find(root, item);
    const rect = target?.getBoundingClientRect(),
      view = root.getBoundingClientRect();
    if (
      target &&
      getZoom() >= detailZoom &&
      rect &&
      rect.left >= view.left &&
      rect.right <= view.right &&
      rect.top >= view.top &&
      rect.bottom <= view.bottom
    ) {
      target.focus({ preventScroll: true });
      return;
    }
    const edge = item.kind === "edge" ? edges.find((e) => e.id === item.id) : undefined;
    const bounds = getNodesBounds(edge ? [edge.source, edge.target] : [item.id]);
    void fitBounds(bounds, { padding: 0.3, duration: 0 });
    // Viewport culling mounts the target on the following React commit.
    let attempts = 0;
    function focus(): void {
      if (!stage.current) {
        return;
      }
      const mounted = find(stage.current, item);
      if (mounted) {
        mounted.focus({ preventScroll: true });
      } else if (++attempts < 12) {
        pending.current = requestAnimationFrame(focus);
      }
    }
    pending.current = requestAnimationFrame(focus);
  }
  function onKeyDownCapture(event: KeyboardEvent<HTMLDivElement>): void {
    if (
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      !(event.target instanceof Element)
    ) {
      return;
    }
    const wrapper = event.target.closest<HTMLElement | SVGElement>(
      ".react-flow__node,.react-flow__edge",
    );
    if (!wrapper) {
      return;
    }
    if (event.target !== wrapper) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        wrapper.focus({ preventScroll: true });
      }
      return;
    }
    if (event.key === "Escape") {
      // React Flow blurs nodes on the next frame, but edges immediately.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (
            wrapper.isConnected &&
            wrapper.ownerDocument.activeElement === wrapper.ownerDocument.body
          ) {
            wrapper.focus({ preventScroll: true });
          }
        }),
      );
      return;
    }
    const kind = wrapper.classList.contains("react-flow__node") ? "node" : "edge";
    const index = items.findIndex((i) => i.kind === kind && i.id === wrapper.dataset["id"]);
    if (index < 0) {
      return;
    }
    const offsets: Readonly<Record<string, number>> = {
      Home: 0,
      End: items.length - 1,
      PageDown: index + 1,
      PageUp: index - 1,
    };
    const next = offsets[event.key];
    if (typeof next === "number") {
      event.preventDefault();
      event.stopPropagation();
      const item = items[next];
      if (item) {
        focusItem(item);
      }
    }
  }
  return { nodes, edges, items, stage, focusItem, onKeyDownCapture };
}
