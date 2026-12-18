// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Project resolved model records and explicit view membership into a portable diagram. */
import { handleId, type Attachment } from "./anchors.ts";
import type { ControlKind } from "./behavior.ts";
import { containment, indexById as index } from "./containment.ts";
import {
  createDiagram,
  type DiagramDocument,
  type DiagramEdge,
  type DiagramNode,
  type DiagramSettings,
  type SuspendedLayout,
} from "./document.ts";
import { viewElementId } from "./interaction.ts";
import {
  modelRef,
  type ConnectorKind,
  type Point,
  type PortSpec,
  type Side,
  type Compartment,
} from "./notation.ts";
import { sysmlElement, type SysmlDeclaration, type SysmlElement } from "./sysml.ts";

/** IDs are opaque. Ports are addressed within their owning element. */
export type ModelPort = Readonly<{
  id: string;
  name: string;
  direction?: "in" | "out" | "inout";
  definition?: string;
  parameter?: boolean;
}>;
export type ModelMember = Readonly<{ id: string; group: string; text: string; keyword?: string }>;
type Declaration<T> = T extends SysmlDeclaration
  ? Omit<T, "definedBy"> & Readonly<{ definitionId?: T["kind"] extends "usage" ? string : never }>
  : never;
type DeclarationRecord = Declaration<SysmlDeclaration>;
export type ModelElement = Readonly<{ id: string; name: string }> &
  (
    | (Readonly<{ ports?: readonly ModelPort[]; members?: readonly ModelMember[] }> &
        (DeclarationRecord | Readonly<{ type: "package" }>))
    | Readonly<{ type: "control"; control: ControlKind }>
  );
export type ModelEnd = Readonly<{ elementId: string; portId?: string }>;
export type ModelRelationship = Readonly<{
  id: string;
  kind: ConnectorKind;
  source: ModelEnd;
  target: ModelEnd;
  label?: string;
}>;
export type ModelSnapshot = Readonly<{
  id: string;
  revision: string;
  elements: readonly ModelElement[];
  relationships: readonly ModelRelationship[];
}>;

/** Positions are defaults for new occurrences. Parents and connector ends use occurrence IDs. */
export type ElementOccurrence = Readonly<{
  id: string;
  elementId: string;
  position: Point;
  parentId?: string;
  container?: boolean;
  collapsed?: boolean;
  ports?: readonly Readonly<{ id: string; side: Side; offset?: number }>[];
}>;
export type ViewEnd = Readonly<{ occurrenceId: string; side?: Side; inside?: boolean }>;
export type RelationshipOccurrence = Readonly<{
  id: string;
  relationshipId: string;
  source: ViewEnd;
  target: ViewEnd;
}>;
export type ModelView = Readonly<{
  settings: Omit<DiagramSettings, "model">;
  nodes: readonly ElementOccurrence[];
  edges: readonly RelationshipOccurrence[];
}>;

function lookup<T>(items: ReadonlyMap<string, T>, id: string, name: string): T {
  const found = items.get(id);
  if (!found) {
    throw new Error("Unknown " + name + ": " + id);
  }
  return found;
}

function groups(members: readonly ModelMember[]): Compartment[] {
  const byGroup = new Map<
    string,
    Array<{ text: string; ref: ReturnType<typeof modelRef>; kw?: string }>
  >();
  for (const member of index(members, "member").values()) {
    const items = byGroup.get(member.group) ?? [];
    items.push({
      text: member.text,
      ref: modelRef(member.id),
      ...(member.keyword !== undefined && { kw: member.keyword }),
    });
    byGroup.set(member.group, items);
  }
  return Array.from(byGroup, ([title, items]) => ({ title, items }));
}
function placePorts(
  ports: readonly ModelPort[],
  occurrence: ElementOccurrence,
  foldable: boolean,
): PortSpec[] {
  const preferred = index(occurrence.ports ?? [], "port placement");
  const available = index(ports, "port");
  for (const id of preferred.keys()) {
    lookup(available, id, "port on " + occurrence.id);
  }
  const counts: Record<Side, number> = { N: 0, S: 0, E: 0, W: 0 };
  const positioned: PortSpec[] = ports.map((port) => {
    const placement = preferred.get(port.id);
    const side = placement?.side ?? (port.direction === "in" ? "W" : "E");
    counts[side]++;
    return {
      ...port,
      ref: modelRef(port.id),
      side,
      ...(placement?.offset !== undefined && { offset: placement.offset }),
    };
  });
  const order: Record<Side, number> = { N: 0, S: 0, E: 0, W: 0 };
  return positioned.map((port) => {
    const { side } = port;
    const ordinal = ++order[side];
    if (port.offset !== undefined) {
      return port;
    }
    // Keep a centered south port clear of the fold affordance.
    const fraction = ordinal / (counts[side] + 1);
    const offset =
      side === "S" && fraction === 0.5 && foldable ? fraction + 0.5 / (counts[side] + 1) : fraction;
    return { ...port, offset };
  });
}

type Context = Readonly<{
  elements: ReadonlyMap<string, ModelElement>;
  parents: ReadonlySet<string>;
}>;
function declaration(element: DeclarationRecord, elements: Context["elements"]): SysmlElement {
  const { definitionId, ...spec } = element;
  if (definitionId === undefined) {
    return spec;
  }
  const definition = lookup(elements, definitionId, "definition");
  if (spec.kind !== "usage" || !("kind" in definition) || definition.kind !== "definition") {
    throw new Error("Invalid definition binding: " + definitionId);
  }
  return { ...spec, definedBy: definition.name };
}
function nodeFor(n: ElementOccurrence, context: Context): DiagramNode {
  const element = lookup(context.elements, n.elementId, "element");
  const ref = modelRef(element.id);
  const parent = n.parentId;
  const container = n.container || context.parents.has(n.id);
  const base = {
    id: viewElementId(n.id),
    position: n.position,
    ...(parent !== undefined && { parentId: parent }),
    zIndex: container ? 0 : 3,
  };
  if (element.type === "control") {
    if (container || n.ports?.length) {
      throw new Error("Invalid control occurrence: " + n.id);
    }
    return {
      ...base,
      type: "control",
      data: { control: element.control, name: element.name, ref },
    };
  }
  const common = {
    ref,
    ports: placePorts(element.ports ?? [], n, container || !!element.members?.length),
    compartments: groups(element.members ?? []),
  };
  if (element.type === "package") {
    return {
      ...base,
      type: "package",
      data: { ...common, name: element.name, frame: container },
    };
  }
  const collapsed = n.collapsed;
  return {
    ...base,
    type: "elementBox",
    data: {
      ...sysmlElement(declaration(element, context.elements)),
      ...common,
      ...(container && { container: {} }),
      ...(collapsed !== undefined && { view: { collapsed } }),
    },
  };
}

function attachment(end: ModelEnd, view: ViewEnd, side: Side): Attachment {
  if (end.portId !== undefined) {
    if (view.side) {
      throw new Error("Place the named port on its element: " + end.portId);
    }
    return { port: end.portId, ...(view.inside && { inside: true }) };
  }
  if (view.inside) {
    throw new Error("An inside attachment requires a boundary port");
  }
  return { side: view.side ?? side };
}
function endpoint(
  nodes: ReadonlyMap<string, DiagramNode>,
  view: ViewEnd,
  end: ModelEnd,
): DiagramNode {
  const node = lookup(nodes, view.occurrenceId, "endpoint occurrence");
  if (node.data.ref !== end.elementId) {
    throw new Error("Endpoint occurrence does not represent " + end.elementId + ": " + node.id);
  }
  return node;
}
function edgeFor(
  e: RelationshipOccurrence,
  relation: ModelRelationship,
  nodes: ReadonlyMap<string, DiagramNode>,
): DiagramEdge {
  const source = endpoint(nodes, e.source, relation.source);
  const target = endpoint(nodes, e.target, relation.target);
  const sourceHandle = handleId(attachment(relation.source, e.source, "E"), "source");
  const targetHandle = handleId(attachment(relation.target, e.target, "W"), "target");
  return {
    id: viewElementId(e.id),
    type: "connector",
    source: source.id,
    target: target.id,
    sourceHandle,
    targetHandle,
    zIndex: 2,
    data: {
      kind: relation.kind,
      ref: modelRef(relation.id),
      ...(relation.label !== undefined && { label: relation.label }),
      ...(source.data.name !== undefined && { sourceName: source.data.name }),
      ...(target.data.name !== undefined && { targetName: target.data.name }),
    },
  };
}

type PriorNode = DiagramNode | SuspendedLayout["nodes"][number];
type PriorEdge = DiagramEdge | SuspendedLayout["edges"][number];
/** Only reuse geometry in the same chain of containing occurrences. */
function retained(
  nodes: ReadonlyMap<string, DiagramNode>,
  previous: DiagramDocument,
): Map<string, PriorNode> {
  const old = index(
    [...previous.nodes, ...(previous.settings.model?.suspended?.nodes ?? [])],
    "previous occurrence",
  );
  const result = new Map<string, PriorNode>();
  for (const node of containment(nodes).ordered) {
    if (node.parentId !== undefined && !result.has(node.parentId)) {
      continue;
    }
    const before = old.get(node.id);
    if (
      before &&
      before.type === node.type &&
      before.data.ref === node.data.ref &&
      before.parentId === node.parentId
    ) {
      result.set(node.id, before);
    }
  }
  return result;
}
function restoreNode(node: DiagramNode, before: PriorNode | undefined): DiagramNode {
  if (!before) {
    return node;
  }
  const position = before.position;
  if (
    node.type === "elementBox" &&
    before.type === "elementBox" &&
    before.data.view?.collapsed !== undefined
  ) {
    return { ...node, position, data: { ...node.data, view: before.data.view } };
  }
  return { ...node, position };
}
function restoreEdge(
  edge: DiagramEdge,
  before: PriorEdge | undefined,
  stable: ReadonlyMap<string, PriorNode>,
): DiagramEdge {
  if (
    !before?.data ||
    !edge.data ||
    before.data.ref !== edge.data.ref ||
    before.source !== edge.source ||
    before.target !== edge.target ||
    before.sourceHandle !== edge.sourceHandle ||
    before.targetHandle !== edge.targetHandle ||
    !stable.has(edge.source) ||
    !stable.has(edge.target)
  ) {
    return edge;
  }
  const { labelAt, waypoints } = before.data;
  return {
    ...edge,
    data: {
      ...edge.data,
      ...(labelAt !== undefined && { labelAt }),
      ...(waypoints && { waypoints }),
    },
  };
}

/** A refresh is atomic. The old document remains usable if any mapping fails. */
export function projectModel(
  model: ModelSnapshot,
  view: ModelView,
  previous?: DiagramDocument,
): DiagramDocument {
  if (
    previous &&
    (previous.settings.id !== view.settings.id || previous.settings.model?.id !== model.id)
  ) {
    throw new Error("Cannot refresh a different model or view");
  }
  const elements = index(model.elements, "model element");
  const relationships = index(model.relationships, "model relationship");
  const context: Context = {
    elements,
    parents: new Set(view.nodes.flatMap((n) => (n.parentId === undefined ? [] : [n.parentId]))),
  };
  const nodes = view.nodes.map((n) => nodeFor(n, context));
  const byId = index(nodes, "occurrence");
  const edges = view.edges.map((e) =>
    edgeFor(e, lookup(relationships, e.relationshipId, "relationship"), byId),
  );
  const settings = {
    ...(previous?.settings ?? view.settings),
    title: view.settings.title,
    model: { id: model.id, revision: model.revision },
  };
  if (!previous) {
    return createDiagram({ nodes, edges }, settings);
  }
  const stable = retained(byId, previous);
  const prior = index(
    [...previous.edges, ...(previous.settings.model?.suspended?.edges ?? [])],
    "previous connector",
  );
  return createDiagram(
    {
      nodes: nodes.map((n) => restoreNode(n, stable.get(n.id))),
      edges: edges.map((e) => restoreEdge(e, prior.get(e.id), stable)),
    },
    settings,
  );
}
