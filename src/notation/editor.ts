// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Controlled editing of view geometry. Keep measurement and selection out of the edit log. */

import {
  applyEdgeChanges,
  applyNodeChanges,
  type EdgeChange,
  type NodeChange,
} from "@xyflow/react";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { arrangeDiagram, arrangeWithProvider, type LayoutProvider } from "#/model/arrange.ts";
import type { DiagramSettings } from "#/model/document.ts";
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

import { applyAuthoring, type AuthoringCommand } from "./authoring.ts";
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
export type LayoutRequest = Readonly<{
  provider: LayoutProvider;
  direction: "right" | "down";
  preserveBends?: boolean;
  signal?: AbortSignal;
}>;
export type AuthoringEditor = LayoutEditor &
  Readonly<{ author: (command: AuthoringCommand, model?: DiagramSettings["model"]) => void }>;
export type LayoutEditor = DiagramEditor &
  Readonly<{
    // False if the diagram changed or a newer request superseded this one.
    arrangeWith: (request: LayoutRequest) => Promise<boolean>;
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
export function useDiagramEditor(
  initial: DiagramGraph,
  measure: Measure,
  grid = 0,
): AuthoringEditor {
  const [state, setState] = useState<State>(() => ({ log: history(initial), guides: [] }));
  const dragGesture = useRef<number | undefined>(undefined);
  const serial = useRef(0),
    active = useRef<number | undefined>(undefined);
  const { log, guides } = state;
  const source = log.present;

  const current = useRef<{ source: DiagramGraph; measure: Measure } | null>(null);
  useLayoutEffect(() => {
    current.current = { source, measure };
    return () => {
      current.current = null;
    };
  }, [source, measure]);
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
    author(command, model) {
      // React may batch several author commands before the next layout effect.
      const base = current.current?.source ?? source;
      const next = applyAuthoring(base, command, { measure, model });
      if (next === base) {
        return;
      }
      current.current = { source: next, measure };
      setState((s) => (s.log.present === base ? { log: commit(s.log, next), guides: [] } : s));
    },
    canUndo: !!log.past.length,
    canRedo: !!log.future.length,
    undo: back,
    redo: forward,
    events: {
      onPointerDownCapture() {
        dragGesture.current = undefined;
        active.current = ++serial.current;
      },
      onPointerUpCapture: end,
      onPointerCancelCapture() {
        dragGesture.current = undefined;
        end();
      },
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
    async arrangeWith({ provider, direction, preserveBends = true, signal }) {
      if (current.current?.source !== source || current.current.measure !== measure) {
        return false;
      }
      const request = { source, measure };
      current.current = request;
      if (signal?.aborted) {
        return false;
      }
      const nodes = await arrangeWithProvider(source.nodes, source.edges, {
        provider,
        direction,
        measure,
      });
      if (request !== current.current || signal?.aborted) {
        return false;
      }
      const visible = new Set(graph.edges.filter((e) => !e.hidden).map((e) => e.id));
      const edges = preserveBends
        ? source.edges
        : source.edges.map((e) => (visible.has(e.id) ? reroute(e) : e));
      setState((s) =>
        s.log.present === source ? { log: commit(s.log, { nodes, edges }), guides: [] } : s,
      );
      return true;
    },
    onNodesChange(changes) {
      // React Flow can deliver the final mouse position after pointerup. Keep its snap and history token.
      if (changes.some((change) => change.type === "position" && change.dragging)) {
        dragGesture.current = active.current;
      }
      const releasing = changes.some(
        (change) => change.type === "position" && change.dragging === false,
      );
      const gesture = active.current ?? (releasing ? dragGesture.current : undefined);
      if (releasing) {
        dragGesture.current = undefined;
      }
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
