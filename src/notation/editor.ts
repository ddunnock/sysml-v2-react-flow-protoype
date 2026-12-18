// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Controlled editing of view geometry. Keep measurement and selection out of the edit log. */

import {
  applyEdgeChanges,
  applyNodeChanges,
  type EdgeChange,
  type NodeChange,
} from "@xyflow/react";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { arrangeDiagram } from "#/model/arrange.ts";
import {
  commit,
  history,
  redo,
  resolveMove,
  undo,
  type Guide,
  type History,
} from "#/model/editing.ts";
import { createHierarchyLayout, type HierarchyLayout } from "#/model/hierarchy.ts";
import type { FoldRequest } from "#/model/interaction.ts";
import type { Measure } from "#/model/measure.ts";
import type { Point } from "#/model/notation.ts";

import type { NotationNode, ConnectorEdge } from "./flow-types.ts";
import { createFlowHierarchy } from "./hierarchy.ts";

export type DiagramGraph = Readonly<{ nodes: NotationNode[]; edges: ConnectorEdge[] }>;
type State = Readonly<{ log: History<DiagramGraph>; guides: readonly Guide[] }>;
type Edit = (graph: DiagramGraph) => DiagramGraph;
type NodeChanges = NodeChange<NotationNode>[];
type Options = Readonly<{
  hierarchy: HierarchyLayout;
  measure: Measure;
  grid: number;
  gesture: number | undefined;
  threshold?: number;
}>;
export type DiagramEditor = Readonly<{
  graph: DiagramGraph;
  source: DiagramGraph;
  guides: readonly Guide[];
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  arrange: (direction: "right" | "down") => void;
  onNodesChange: (changes: NodeChanges) => void;
  onEdgesChange: (changes: EdgeChange<ConnectorEdge>[]) => void;
  onFold: (request: FoldRequest) => void;
  onLabelMove: (request: Readonly<{ id: string; labelAt: number }>) => void;
  setBends: (id: string, points: readonly Point[]) => void;
  events: Readonly<{
    onPointerDownCapture: () => void;
    onPointerUpCapture: () => void;
    onPointerCancelCapture: () => void;
    onKeyDownCapture: (event: KeyboardEvent) => void;
  }>;
}>;

function changeNodes(state: State, changes: NodeChanges, options: Options): State {
  const { log } = state;
  const graph = log.present;
  if (changes.every((c) => c.type === "dimensions" || c.type === "select")) {
    return {
      ...state,
      log: { ...log, present: { ...graph, nodes: applyNodeChanges(changes, graph.nodes) } },
    };
  }
  let changed = false;
  let guides: readonly Guide[] = [];
  let nodes = graph.nodes;
  for (const change of changes) {
    if (change.type !== "position" || !change.position) {
      nodes = applyNodeChanges([change], nodes);
      if (change.type !== "select" && change.type !== "dimensions" && change.type !== "position") {
        changed = true;
      }
      continue;
    }
    const { id, position } = change;
    const next = resolveMove(nodes, { id, position }, options);
    const old = nodes.find((n) => n.id === id)?.position;
    if (old?.x !== next.position.x || old.y !== next.position.y) {
      changed = true;
    }
    if (change.dragging) {
      guides = next.guides;
    }
    nodes = applyNodeChanges([{ ...change, position: next.position }], nodes);
  }
  const present = { ...graph, nodes };
  return { log: changed ? commit(log, present, options.gesture) : { ...log, present }, guides };
}
function reroute(edge: ConnectorEdge): ConnectorEdge {
  if (!edge.data?.waypoints?.length) {
    return edge;
  }
  const { waypoints: _waypoints, ...data } = edge.data;
  return { ...edge, data };
}
function editBends(edge: ConnectorEdge, points: readonly Point[]): ConnectorEdge {
  if (!edge.data || !points.length) {
    return reroute(edge);
  }
  return { ...edge, data: { ...edge.data, waypoints: points } };
}
function keyboard(event: KeyboardEvent, back: () => void, forward: () => void): void {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest('dialog,textarea,input:not([type="range"]),[contenteditable="true"]')
  ) {
    return;
  }
  const key = event.key.toLowerCase();
  if (key === "z" || key === "y") {
    event.preventDefault();
    if (key === "y" || event.shiftKey) {
      forward();
    } else {
      back();
    }
  }
}

/** Mount once per diagram. Attach events to a shared ancestor of the canvas and inspector. */
export function useDiagramEditor(initial: DiagramGraph, measure: Measure, grid = 0): DiagramEditor {
  const [state, setState] = useState<State>(() => ({ log: history(initial), guides: [] }));
  const serial = useRef(0),
    active = useRef<number | undefined>(undefined);
  const { log, guides } = state;
  const source = log.present;
  const hierarchy = useMemo(() => createHierarchyLayout(measure), [measure]);
  const project = useMemo(() => createFlowHierarchy(hierarchy), [hierarchy]);
  const graph = useMemo(
    () =>
      source.nodes.some((n) => n.parentId !== undefined)
        ? project(source.nodes, source.edges)
        : source,
    [source, project],
  );
  const edit = useCallback((update: Edit): void => {
    const gesture = active.current;
    setState((s) => ({ log: commit(s.log, update(s.log.present), gesture), guides: [] }));
  }, []);
  function end(): void {
    active.current = undefined;
  }
  function back(): void {
    end();
    setState((s) => ({ log: undo(s.log), guides: [] }));
  }
  function forward(): void {
    end();
    setState((s) => ({ log: redo(s.log), guides: [] }));
  }
  return {
    graph,
    source,
    guides,
    canUndo: !!log.past.length,
    canRedo: !!log.future.length,
    undo: back,
    redo: forward,
    events: {
      onPointerDownCapture() {
        active.current = ++serial.current;
      },
      onPointerUpCapture: end,
      onPointerCancelCapture: end,
      onKeyDownCapture(event) {
        end();
        keyboard(event, back, forward);
      },
    },
    reset() {
      edit(() => initial);
    },
    arrange(direction) {
      const visible = new Set(graph.edges.filter((e) => !e.hidden).map((e) => e.id));
      edit(({ nodes, edges }) => ({
        nodes: arrangeDiagram(nodes, edges, { measure, direction }),
        edges: edges.map((e) => (visible.has(e.id) ? reroute(e) : e)),
      }));
    },
    onNodesChange(changes) {
      const gesture = active.current;
      // Alignment magnets can otherwise cancel an entire five-unit keyboard step.
      const options = {
        measure,
        grid,
        gesture,
        hierarchy,
        ...(gesture === undefined && { threshold: 0 }),
      };
      setState((s) => changeNodes(s, changes, options));
    },
    onEdgesChange(changes) {
      setState((s) => {
        const present = { ...s.log.present, edges: applyEdgeChanges(changes, s.log.present.edges) };
        return {
          ...s,
          log: changes.some((c) => c.type !== "select")
            ? commit(s.log, present)
            : { ...s.log, present },
        };
      });
    },
    onFold: useCallback<DiagramEditor["onFold"]>(
      ({ id, collapsed }) => {
        edit((g) => ({
          ...g,
          nodes: g.nodes.map((n) =>
            n.id === id && n.type === "elementBox"
              ? { ...n, data: { ...n.data, view: { ...n.data.view, collapsed } } }
              : n,
          ),
        }));
      },
      [edit],
    ),
    onLabelMove: useCallback<DiagramEditor["onLabelMove"]>(
      ({ id, labelAt }) => {
        edit((g) => ({
          ...g,
          edges: g.edges.map((e) =>
            e.id === id && e.data ? { ...e, data: { ...e.data, labelAt } } : e,
          ),
        }));
      },
      [edit],
    ),
    setBends(id, points) {
      edit((g) => ({ ...g, edges: g.edges.map((e) => (e.id === id ? editBends(e, points) : e)) }));
    },
  };
}
