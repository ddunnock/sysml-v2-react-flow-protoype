// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Prepare a reviewable revision without mutating the current editor or its source. */
import { layoutControl } from "./behavior.ts";
import { containment } from "./containment.ts";
import { applyModelDelta, type ModelDelta } from "./delta.ts";
import { createDiagram, type DiagramDocument, type SuspendedLayout } from "./document.ts";
import {
  projectModel,
  type ModelSnapshot,
  type ModelView,
  type ElementOccurrence,
  type ModelElement,
  type ModelEnd,
  type ViewEnd,
} from "./integration.ts";
import { keyed, compareRecords, type ChangeSet } from "./record-changes.ts";

export type SyncIssue = Readonly<{
  kind: "node" | "edge";
  id: string;
  reason: "element" | "definition" | "parent" | "relationship" | "endpoint" | "port" | "placement";
  reference: string;
}>;
export type SyncResult = Readonly<{
  model: ModelSnapshot;
  document: DiagramDocument;
  issues: readonly SyncIssue[];
  changes: Readonly<{ nodes: ChangeSet; edges: ChangeSet; resetRoutes: readonly string[] }>;
}>;
type Context = Readonly<{
  elements: ReadonlyMap<string, ModelElement>;
  active: ReadonlyMap<string, ElementOccurrence>;
}>;
type Problem = Pick<SyncIssue, "reason" | "reference">;

function missingDefinition(
  element: ModelElement,
  elements: Context["elements"],
): Problem | undefined {
  if ("definitionId" in element) {
    const def = elements.get(element.definitionId);
    if (!def || !("kind" in def) || def.kind !== "definition") {
      return { reason: "definition", reference: element.definitionId };
    }
  }
  return undefined;
}
function hasPort(element: ModelElement | undefined, id: string): boolean {
  if (!element) {
    return false;
  }
  if (element.type === "control") {
    return layoutControl({ control: element.control }).anchors.some(
      (a) => a.attachment.port === id,
    );
  }
  return element.ports?.some((p) => p.id === id) ?? false;
}
function checkEnd(end: ModelEnd, view: ViewEnd, context: Context): Problem | undefined {
  const member = context.active.get(view.occurrenceId);
  if (member?.elementId !== end.elementId) {
    return { reason: "endpoint", reference: view.occurrenceId };
  }
  if (end.portId === undefined) {
    return view.inside ? { reason: "port", reference: view.occurrenceId } : undefined;
  }
  const element = context.elements.get(end.elementId);
  if (!hasPort(element, end.portId) || view.side || (view.inside && !member.container)) {
    return { reason: "port", reference: end.portId };
  }
  return undefined;
}
function placements(
  n: ElementOccurrence,
  element: ModelElement,
  issues: SyncIssue[],
): ElementOccurrence {
  if (!n.ports) {
    return n;
  }
  const ids = new Set(element.type === "control" ? [] : element.ports?.map((p) => p.id));
  const ports = n.ports.filter((p) => {
    if (ids.has(p.id)) {
      return true;
    }
    issues.push({ kind: "node", id: n.id, reason: "placement", reference: p.id });
    return false;
  });
  return { ...n, ports };
}
function parentFirst(view: ModelView): ElementOccurrence[] {
  const { ordered, children } = containment(keyed(view.nodes), "review");
  return ordered.map((n) => (n.container || !children.has(n.id) ? n : { ...n, container: true }));
}
function resolveNodes(
  ordered: readonly ElementOccurrence[],
  elements: Context["elements"],
  issues: SyncIssue[],
): ReadonlyMap<string, ElementOccurrence> {
  const active = new Map<string, ElementOccurrence>();
  for (const n of ordered) {
    const element = elements.get(n.elementId);
    if (!element) {
      issues.push({ kind: "node", id: n.id, reason: "element", reference: n.elementId });
      continue;
    }
    if (n.parentId !== undefined && !active.has(n.parentId)) {
      issues.push({ kind: "node", id: n.id, reason: "parent", reference: n.parentId });
      continue;
    }
    const issue = missingDefinition(element, elements);
    if (issue) {
      issues.push({ kind: "node", id: n.id, ...issue });
      continue;
    }
    active.set(n.id, placements(n, element, issues));
  }
  return active;
}
function resolveView(
  model: ModelSnapshot,
  view: ModelView,
  issues: SyncIssue[],
): { resolved: ModelView; ordered: readonly ElementOccurrence[] } {
  const elements = keyed(model.elements),
    relationships = keyed(model.relationships);
  const ordered = parentFirst(view);
  const active = resolveNodes(ordered, elements, issues);
  const nodes = view.nodes.flatMap((n) => active.get(n.id) ?? []);
  const context = { elements, active };
  keyed(view.edges);
  const edges = view.edges.filter((e) => {
    const relation = relationships.get(e.relationshipId);
    if (!relation) {
      issues.push({ kind: "edge", id: e.id, reason: "relationship", reference: e.relationshipId });
      return false;
    }
    const issue =
      checkEnd(relation.source, e.source, context) ?? checkEnd(relation.target, e.target, context);
    if (!issue) {
      return true;
    }
    issues.push({ kind: "edge", id: e.id, ...issue });
    return false;
  });
  return { resolved: { ...view, nodes, edges }, ordered };
}

/** Keep only identity and geometry. Removed membership explicitly releases the stored layout. */
function suspend(
  before: DiagramDocument,
  {
    ordered,
    edges: members,
  }: Readonly<{ ordered: readonly ElementOccurrence[]; edges: ModelView["edges"] }>,
  after: DiagramDocument,
): SuspendedLayout {
  const saved = before.settings.model?.suspended;
  const edges = keyed(members);
  const visibleNodes = keyed(after.nodes),
    visibleEdges = keyed(after.edges);
  const prior = keyed([...before.nodes, ...(saved?.nodes ?? [])]);
  const compatible = new Set<string>();
  for (const n of ordered) {
    const old = prior.get(n.id);
    const current = visibleNodes.get(n.id);
    if (
      old &&
      old.data.ref === n.elementId &&
      old.parentId === n.parentId &&
      (n.parentId === undefined || compatible.has(n.parentId)) &&
      (!current || current.type === old.type)
    ) {
      compatible.add(n.id);
    }
  }
  const retainedNodes = [...prior.values()].filter(
    (n) => !visibleNodes.has(n.id) && compatible.has(n.id),
  );
  const retainedEdges = [...before.edges, ...(saved?.edges ?? [])].filter((e) => {
    const entry = edges.get(e.id);
    return (
      compatible.has(e.source) &&
      compatible.has(e.target) &&
      !visibleEdges.has(e.id) &&
      entry &&
      entry.relationshipId === e.data?.ref &&
      entry.source.occurrenceId === e.source &&
      entry.target.occurrenceId === e.target
    );
  });
  // The document decoder strips captions, declarations and other obsolete semantic content.
  return {
    nodes: retainedNodes.flatMap((n) =>
      n.data.ref
        ? [{ ...n, data: { ref: n.data.ref, ...("view" in n.data && { view: n.data.view }) } }]
        : [],
    ),
    edges: retainedEdges.flatMap((e) =>
      e.data?.ref ? [{ ...e, data: { ...e.data, ref: e.data.ref } }] : [],
    ),
  };
}

function report(before: DiagramDocument, after: DiagramDocument): SyncResult["changes"] {
  const nodes = compareRecords(before.nodes, after.nodes),
    edges = compareRecords(before.edges, after.edges);
  const next = keyed(after.edges);
  const resetRoutes = before.edges
    .filter((e) => {
      const replacement = next.get(e.id);
      return (
        replacement &&
        ((e.data?.waypoints?.length && !replacement.data?.waypoints?.length) ||
          (e.data?.labelAt !== undefined && replacement.data?.labelAt === undefined))
      );
    })
    .map((e) => e.id);
  return { nodes, edges, resetRoutes };
}

/** Preserve object identity for consumers with memoized renderers. */
function reuse<T extends { id: string }>(old: readonly T[], next: T[], changes: ChangeSet): T[] {
  const before = keyed(old);
  const updated = new Set(changes.updated);
  return next.map((item) => (updated.has(item.id) ? item : (before.get(item.id) ?? item)));
}

/** Preview a complete snapshot. Install the result only after host review. */
export function synchronizeModel(
  model: ModelSnapshot,
  view: ModelView,
  previous: DiagramDocument,
): SyncResult {
  const issues: SyncIssue[] = [];
  const { resolved, ordered } = resolveView(model, view, issues);
  const projected = projectModel(model, resolved, previous);
  const suspended = suspend(previous, { ordered, edges: view.edges }, projected);
  const refreshed =
    suspended.nodes.length || suspended.edges.length
      ? createDiagram(projected, {
          ...projected.settings,
          model: { id: model.id, revision: model.revision, suspended },
        })
      : projected;
  // A linked diagram can contain local annotations. Validate their endpoints again
  // before offering the revision so a missing model port cannot silently drop a wire.
  const document = previous.settings.model
    ? createDiagram(
        {
          nodes: [...refreshed.nodes, ...previous.nodes.filter((n) => !n.data.ref)],
          edges: [...refreshed.edges, ...previous.edges.filter((e) => !e.data?.ref)],
        },
        refreshed.settings,
      )
    : refreshed;
  const changes = report(previous, document);
  return {
    model,
    document: {
      ...document,
      nodes: reuse(previous.nodes, document.nodes, changes.nodes),
      edges: reuse(previous.edges, document.edges, changes.edges),
    },
    issues,
    changes,
  };
}

/** Reject stale deliveries before projecting either model or diagram changes. */
export function synchronizeDelta(
  base: ModelSnapshot,
  delta: ModelDelta,
  target: Readonly<{ view: ModelView; previous: DiagramDocument }>,
): SyncResult {
  if (target.previous.settings.model?.revision !== base.revision) {
    throw new Error("Stale diagram revision");
  }
  return synchronizeModel(applyModelDelta(base, delta), target.view, target.previous);
}
