// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Selected graphical productions from OMG SysML 2.0 Part 1, formal/2026-03-02. */

import type { ControlSpec } from "./behavior.ts";
import { connectorRegistry } from "./geometry.ts";
import { classify } from "./measure.ts";
import type { ConnectorKind, ConnectorSpec, ElementBoxSpec, PortSpec } from "./notation.ts";

/** Header productions only. A keyword does not imply support for its entire subclause. */
export const elementClauses = {
  attribute: "8.2.3.7",
  enum: "8.2.3.8",
  occurrence: "8.2.3.9",
  "event occurrence": "8.2.3.9",
  item: "8.2.3.10",
  part: "8.2.3.11",
  port: "8.2.3.12",
  connection: "8.2.3.13",
  interface: "8.2.3.14",
  allocation: "8.2.3.15",
  flow: "8.2.3.16",
  "succession flow": "8.2.3.16",
  action: "8.2.3.17",
  state: "8.2.3.18",
  calc: "8.2.3.19",
  constraint: "8.2.3.20",
  requirement: "8.2.3.21",
  concern: "8.2.3.21",
  analysis: "8.2.3.23",
  verification: "8.2.3.24",
  "use case": "8.2.3.25",
  viewpoint: "8.2.3.26",
  view: "8.2.3.26",
} as const;

/** Type of element is independent of the optional color family. */
export type SysmlType = keyof typeof elementClauses;
const referenceTypes = [
  "occurrence",
  "item",
  "part",
  "action",
  "state",
  "constraint",
  "requirement",
] as const;
type ReferenceType = (typeof referenceTypes)[number];
type Multiplicity = number | "*" | Readonly<{ lower: number; upper: number | "*" }>;
type Declaration =
  | Readonly<{
      kind: "definition";
      type: SysmlType;
      modifier?: "abstract" | "variation";
      definedBy?: never;
      multiplicity?: never;
      inherited?: never;
      reference?: never;
    }>
  | (Readonly<{
      kind: "usage";
      definedBy?: string;
      multiplicity?: Multiplicity;
      inherited?: boolean;
      modifier?: "abstract" | "variation";
    }> &
      (
        | Readonly<{ type: ReferenceType; reference?: boolean }>
        | Readonly<{ type: SysmlType; reference?: never }>
      ));

/** Names and type names are already spelled as SysML identifiers by the host. */
export type SysmlDeclaration = Declaration &
  Readonly<{ name: string; shortName?: string; aliases?: readonly string[] }>;
export type SysmlElement = Omit<ElementBoxSpec, "keyword" | "kind" | "reference"> &
  SysmlDeclaration;

function bound(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("Multiplicity must be a nonnegative integer");
  }
  return value;
}

function range(value: Multiplicity): string {
  if (value === "*") {
    return "[*]";
  }
  if (typeof value === "number") {
    return "[" + bound(value) + "]";
  }
  const lower = bound(value.lower);
  const upper = value.upper === "*" ? "*" : bound(value.upper);
  if (upper !== "*" && upper < lower) {
    throw new RangeError("Multiplicity upper bound is below its lower bound");
  }
  return "[" + lower + ".." + upper + "]";
}

function identifier(text: string): string {
  if (!text.trim()) {
    throw new Error("Expected a nonempty SysML identifier");
  }
  return text.trim();
}

/** Build the ordinary ElementBox contract without mutating supplied names, ports or compartments. */
export function sysmlElement(input: SysmlElement): ElementBoxSpec {
  const {
    kind,
    type,
    shortName,
    name,
    aliases,
    modifier,
    definedBy,
    inherited,
    multiplicity,
    ...content
  } = input;
  const keyword = [modifier, type, kind === "definition" ? "def" : ""].filter(Boolean).join(" ");
  const declaration = [
    shortName === undefined ? "" : "<" + identifier(shortName) + ">",
    identifier(name),
    definedBy === undefined ? "" : ": " + identifier(definedBy),
    multiplicity === undefined ? "" : range(multiplicity),
    aliases?.length ? "«alias» " + aliases.map(identifier).join(", ") : "",
  ]
    .filter(Boolean)
    .join(" ");
  return { ...content, kind, keyword, name: (inherited ? "^" : "") + declaration };
}

/** An extension or unrecognized form is not evidence of an invalid SysML model. */
export type NotationFinding = Readonly<{
  code: "unsupported" | "kind" | "reference" | "source" | "target" | "caption";
  message: string;
}>;
/** Empty findings apply only to the checks implemented for the cited production. */
export type NotationCheck = Readonly<{
  clause: string | null;
  findings: readonly NotationFinding[];
}>;

function baseType(element: ElementBoxSpec): string {
  return element.keyword
    .trim()
    .replace(/^(abstract|variation) /, "")
    .replace(/ def$/, "");
}
function recognized(word: string): word is SysmlType {
  return Object.hasOwn(elementClauses, word);
}

/** Compare keyword, frame and reference variant. Free-form extensions still render. */
export function checkElement(element: ElementBoxSpec): NotationCheck {
  const word = baseType(element);
  if (!recognized(word)) {
    return {
      clause: null,
      findings: [{ code: "unsupported", message: "Header outside the checked subset" }],
    };
  }
  const findings: NotationFinding[] = [];
  const definition = classify(element) === "definition";
  if (definition !== element.keyword.trim().endsWith(" def")) {
    findings.push({ code: "kind", message: "The def suffix and the frame kind disagree" });
  }
  if (element.reference && (definition || !referenceTypes.some((t) => t === word))) {
    findings.push({
      code: "reference",
      message: "No dashed reference frame for this form in the checked subset",
    });
  }
  return { clause: elementClauses[word], findings };
}

/** Supply the actual parameter for a payload flow and the box or control for other edges. */
export type RelationshipEnd = ElementBoxSpec | ControlSpec | PortSpec;
type End =
  | "action node"
  | "state node"
  | "state source"
  | "decision"
  | "output parameter"
  | "input parameter"
  | "definition"
  | "usage"
  | "performer"
  | "part or definition"
  | "requirement or definition"
  | SysmlType;
type RelationshipRule = Readonly<{ clause: string; source?: End; target?: End }>;
const usagePair = { clause: "8.2.3.6", source: "usage", target: "usage" } as const;
/** Direction is source to target. Null entries retain the prototype's unchecked symbols. */
export const relationshipRules: Readonly<Record<ConnectorKind, RelationshipRule | null>> = {
  subclassification: { clause: "8.2.3.6", source: "definition", target: "definition" },
  definedBy: { clause: "8.2.3.6", source: "usage", target: "definition" },
  compositeOf: { clause: "8.2.3.6", target: "usage" },
  memberOf: { clause: "8.2.3.6", target: "usage" },
  redefines: usagePair,
  references: usagePair,
  subsets: usagePair,
  association: null,
  variation: null,
  timeslice: null,
  connect: { clause: "8.2.3.13", source: "usage", target: "usage" },
  dependency: { clause: "8.2.3.3" },
  binding: { clause: "8.2.3.13", source: "usage", target: "usage" },
  satisfy: { clause: "8.2.3.21", target: "requirement" },
  verify: { clause: "8.2.3.24", source: "verification", target: "requirement" },
  require: { clause: "8.2.3.21", target: "requirement" },
  assume: { clause: "8.2.3.20", source: "requirement or definition", target: "constraint" },
  assert: { clause: "8.2.3.20", target: "constraint" },
  allocate: { clause: "8.2.3.15" },
  perform: { clause: "8.2.3.17", source: "performer", target: "action" },
  exhibit: { clause: "8.2.3.18", source: "part or definition", target: "state" },
  succession: { clause: "8.2.3.17", source: "action node", target: "action node" },
  elseBranch: { clause: "8.2.3.17", source: "decision", target: "action node" },
  stateSuccession: { clause: "8.2.3.18", source: "state node", target: "state node" },
  transition: { clause: "8.2.3.18", source: "state source", target: "state node" },
  flow: { clause: "8.2.3.16", source: "output parameter", target: "input parameter" },
  successionFlow: { clause: "8.2.3.16", source: "output parameter", target: "input parameter" },
  include: { clause: "8.2.3.25", source: "use case", target: "use case" },
};

function accepts(element: ElementBoxSpec, end: End): boolean {
  const type = baseType(element);
  if (end === "action node" || end === "state node" || end === "state source") {
    const allowed = {
      "action node": ["action"],
      "state node": ["action", "state"],
      "state source": ["state"],
    };
    return classify(element) === "usage" && allowed[end].includes(type);
  }
  if (end === "definition" || end === "usage") {
    return classify(element) === end;
  }
  if (end === "performer") {
    return type === "part" || type === "action";
  }
  if (end === "part or definition" || end === "requirement or definition") {
    return type === (end === "part or definition" ? "part" : "requirement");
  }
  return classify(element) === "usage" && type === end;
}

function compatible(
  node: RelationshipEnd,
  end: End | undefined,
  code: "source" | "target",
): boolean {
  if ("keyword" in node) {
    return !checkElement(node).findings.length && (!end || accepts(node, end));
  }
  if ("control" in node) {
    if (end === "decision" || end === "state source") {
      return node.control === "decision";
    }
    if (end !== "action node" && end !== "state node") {
      return false;
    }
    return code === "source"
      ? node.control !== "terminate" && node.control !== "done"
      : node.control !== "start";
  }
  return parameterMatches(node, end);
}
function parameterMatches(node: PortSpec, end: End | undefined): boolean {
  if (!node.parameter || (end !== "input parameter" && end !== "output parameter")) {
    return false;
  }
  return (
    node.direction === "inout" || node.direction === (end === "input parameter" ? "in" : "out")
  );
}

function captionFinding(edge: ConnectorSpec, source: RelationshipEnd): string | undefined {
  const fixed = connectorRegistry[edge.kind].caption;
  const text = edge.label?.trim() ?? "";
  if (fixed && edge.label !== undefined && edge.label !== fixed) {
    return "The notation uses " + fixed + " instead of the supplied label";
  }
  const guard = /^\[.+\]$/u.test(text);
  if (edge.kind === "transition") {
    return transitionFinding(source, text, guard);
  }
  if (edge.kind === "succession" && text && !guard) {
    return "Expected a guard in square brackets";
  }
  if ((edge.kind === "flow" || edge.kind === "successionFlow") && !text) {
    return "Expected a payload label in the typed flow subset";
  }
  return undefined;
}

/** Check visible endpoint forms and fixed captions, without resolving model identities. */
export function checkRelationship(
  edge: ConnectorSpec,
  source: RelationshipEnd,
  target: RelationshipEnd,
): NotationCheck {
  const rule = relationshipRules[edge.kind];
  if (!Object.hasOwn(relationshipRules, edge.kind) || !rule) {
    return {
      clause: null,
      findings: [{ code: "unsupported", message: "Relationship outside the checked subset" }],
    };
  }
  const findings: NotationFinding[] = [];
  for (const [code, node] of [
    ["source", source],
    ["target", target],
  ] as const) {
    const end = rule[code];
    if (!compatible(node, end, code)) {
      findings.push({
        code,
        message: "Expected " + (end ?? "a supported box") + " at the " + code,
      });
    }
  }
  const message = captionFinding(edge, source);
  if (message) {
    findings.push({ code: "caption", message });
  }
  return { clause: rule.clause, findings };
}

/** Check visible upper bounds only. Partial views may omit incident branches. */
export function checkControl(
  spec: ControlSpec,
  degree: Readonly<{ incoming: number; outgoing: number }>,
  view: "action" | "state",
): NotationCheck {
  const { incoming, outgoing } = degree;
  const limits = {
    start: [0, Infinity],
    done: [Infinity, 0],
    terminate: [Infinity, 0],
    fork: [1, Infinity],
    join: [Infinity, 1],
    decision: [1, Infinity],
    merge: [Infinity, 1],
  } as const;
  const [maxIn, maxOut] = limits[spec.control];
  const findings: NotationFinding[] = [];
  if (incoming > maxIn) {
    findings.push({
      code: "source",
      message: spec.control + " permits at most " + maxIn + " incoming branches",
    });
  }
  if (outgoing > maxOut) {
    findings.push({
      code: "target",
      message: spec.control + " permits at most " + maxOut + " outgoing branches",
    });
  }
  return { clause: view === "action" ? "8.2.3.17" : "8.2.3.18", findings };
}

function transitionFinding(
  source: RelationshipEnd,
  text: string,
  guard: boolean,
): string | undefined {
  if ("control" in source) {
    return guard ? undefined : "Expected a guard on a decision branch";
  }
  return /^.+\/.*[^\s]$/u.test(text) ? undefined : "Expected a trigger and effect separated by /";
}
