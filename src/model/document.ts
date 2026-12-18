// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Versioned diagram interchange. Runtime measurements, selections and callbacks never cross this boundary. */
import { handleId } from "./anchors.ts";
import {
  fields,
  choice,
  id,
  list,
  numberIn,
  readNode,
  suspendedLayout,
  readEdge,
  record,
} from "./document-fields.ts";
import { layoutHierarchy, type HierarchyNode } from "./hierarchy.ts";
import type { ConnectorSpec, Point, ModelRef } from "./notation.ts";

export type SuspendedLayout = Readonly<{
  nodes: readonly Readonly<{
    id: string;
    type: HierarchyNode["type"];
    parentId?: string;
    position: Point;
    data: { ref: ModelRef; view?: { collapsed?: boolean } };
  }>[];
  edges: readonly Readonly<{
    id: string;
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
    data: { ref: ModelRef; labelAt?: number; waypoints?: readonly Point[] };
  }>[];
}>;
export type DiagramSettings = Readonly<{
  id: string;
  title: string;
  palette: "standard" | "family";
  mode: "light" | "dark";
  grid: number;
  model?: Readonly<{ id: string; revision: string; suspended?: SuspendedLayout }>;
  parallelSpacing?: number;
  direction?: "right" | "down";
  viewport?: Point & Readonly<{ zoom: number }>;
}>;
type Layer = { hidden?: boolean; zIndex?: number };
export type DiagramNode = HierarchyNode & Layer & { origin?: [number, number]; extent?: "parent" };
export type DiagramEdge = Layer & {
  id: string;
  type: "connector";
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  data?: ConnectorSpec;
};
export type DiagramDocument = Readonly<{
  format: "sysml-diagram";
  version: 1;
  settings: DiagramSettings;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}>;
type Source = Readonly<{
  nodes: readonly (HierarchyNode & Layer & { extent?: unknown })[];
  edges: readonly (Omit<DiagramEdge, "type"> & { type?: "connector" })[];
}>;
const settings = fields(
  {
    id,
    title: id,
    palette: choice(["family", "standard"]),
    mode: choice(["light", "dark"]),
    grid: numberIn(0),
  },
  {
    model: fields({ id, revision: id }, { suspended: suspendedLayout }),
    parallelSpacing: numberIn(0, 64),
    direction: choice(["right", "down"]),
    viewport: fields({ x: numberIn(), y: numberIn(), zoom: numberIn(Number.MIN_VALUE) }, {}),
  },
);
const content = fields({ settings, nodes: list(readNode), edges: list(readEdge) }, {});

function checkSuspended(graph: DiagramDocument): void {
  const saved = graph.settings.model?.suspended;
  if (!saved) {
    return;
  }
  for (const kind of ["nodes", "edges"] as const) {
    const seen = new Set(graph[kind].map((item) => item.id));
    for (const item of saved[kind]) {
      if (seen.has(item.id)) {
        throw new Error("Duplicate suspended occurrence: " + item.id);
      }
      seen.add(item.id);
    }
  }
}
function validate(graph: DiagramDocument): void {
  // An inside port still exists in the document when its container is folded.
  const expanded = graph.nodes.map((n) =>
    n.type === "elementBox" ? { ...n, data: { ...n.data, view: { collapsed: false } } } : n,
  );
  const placements = layoutHierarchy(expanded, (text) => text.length * 7);
  const byId = new Map(placements.map((p) => [p.id, p.layout.anchors]));
  const seen = new Set<string>();
  for (const edge of graph.edges) {
    if (seen.has(edge.id)) {
      throw new Error("Duplicate connector ID");
    }
    seen.add(edge.id);
    for (const end of ["source", "target"] as const) {
      const anchors = byId.get(edge[end]);
      const handle = end === "source" ? edge.sourceHandle : edge.targetHandle;
      if (!anchors || (handle && !anchors.some((a) => handleId(a.attachment, end) === handle))) {
        throw new Error("Unknown connector endpoint or handle on " + edge.id);
      }
    }
  }
}

function documentFrom(value: unknown): DiagramDocument {
  const document: DiagramDocument = { format: "sysml-diagram", version: 1, ...content(value) };
  checkSuspended(document);
  validate(document);
  return document;
}

/** Supply the source graph before hierarchy projection. */
export function createDiagram(graph: Source, options: DiagramSettings): DiagramDocument {
  return documentFrom({
    nodes: graph.nodes,
    edges: graph.edges.map((edge) => ({ ...edge, type: edge.type ?? "connector" })),
    settings: options,
  });
}

/** Encode a validated copy without transient host fields. */
export function serializeDiagram(graph: Source, options: DiagramSettings): string {
  return JSON.stringify(createDiagram(graph, options), null, 2);
}

/** Reject unsupported versions before decoding the graph. */
export function parseDiagram(json: string): DiagramDocument {
  const input = record(JSON.parse(json));
  if (input["format"] !== "sysml-diagram") {
    throw new Error("Expected a SysML diagram file");
  }
  if (input["version"] !== 1) {
    throw new Error("Unsupported diagram version");
  }
  return documentFrom(input);
}
