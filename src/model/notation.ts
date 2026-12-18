// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Defines renderer-independent presentation data. Only modelRef mints ModelRef (§4.4). */

/** Opaque navigation identity, independent of React Flow node IDs. */
export type ModelRef = string & { readonly __modelRef: unique symbol };

/** Reject empty references before they enter the navigation service. */
export function modelRef(value: string): ModelRef {
  if (!value.trim()) {
    throw new Error("Expected a nonempty model reference");
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- sole ModelRef mint after validation
  return value as ModelRef;
}

/** SVG user units, relative to the node or route being measured. */
export type Point = Readonly<{ x: number; y: number }>;

/** Cardinal attachment side in screen coordinates. */
export type Side = "N" | "S" | "E" | "W";
export const elementFamilies = [
  "part",
  "item",
  "requirement",
  "action",
  "state",
  "interface",
  "port",
  "constraint",
  "allocation",
] as const;
/** Selects a paint palette without affecting layout. */
export type ElementFamily = (typeof elementFamilies)[number] | "other";

/** Determines whether the box has rounded corners. */
export type ElementKind = "definition" | "usage";

/** Plain text or a navigable feature with an optional bold keyword. */
export type FeatureItem = string | Readonly<{ text: string; ref?: ModelRef; kw?: string }>;

/** Empty compartments consume no space. */
export type Compartment = Readonly<{ title?: string; items: readonly FeatureItem[] }>;

/** Independent semantic, diagnostic and verification slots. */
export type Badges = Readonly<{
  semantic?: "abstract" | "variation" | "redefinition";
  diagnostics?: Readonly<{ errors?: number; warnings?: number }>;
  verification?: "pass" | "fail" | "unverified";
}>;

/** Offset is a fraction of the chosen side, measured from the top or left. */
export type PortSpec = Readonly<{
  id: string;
  side: Side;
  offset?: number;
  /** Attach an action parameter outside the body instead of centering a port on its border. */
  parameter?: boolean;
  direction?: "in" | "out" | "inout";
  name?: string;
  definition?: string;
  ref?: ModelRef;
}>;

/** Presentation data for a single definition or usage. */
export type ElementBoxSpec = Readonly<{
  keyword: string;
  /** Reserve an open child compartment. Minimum sizes include the header and footer. */
  container?: Readonly<{ minWidth?: number; minHeight?: number; padding?: number }>;
  /** Show a dashed reference frame independently of the navigation identity. */
  reference?: boolean;
  name: string;
  kind?: ElementKind;
  family?: ElementFamily;
  ref?: ModelRef;
  compartments?: readonly Compartment[];
  badges?: Badges;
  maxWidth?: number;
  ports?: readonly PortSpec[];
}>;

/** A folder may reserve a minimum area for child nodes. */
export type PackageSpec = Readonly<{
  name: string;
  ref?: ModelRef;
  namePlacement?: "body" | "tab";
  keyword?: string;
  forTarget?: string;
  dashed?: boolean;
  compartments?: readonly Compartment[];
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  /** When true, package is a React Flow parent frame with transparent interior. */
  frame?: boolean;
  ports?: readonly PortSpec[];
}>;
export const connectorKinds = [
  "subclassification",
  "definedBy",
  "compositeOf",
  "memberOf",
  "redefines",
  "references",
  "association",
  "variation",
  "timeslice",
  "connect",
  "subsets",
  "dependency",
  "binding",
  "satisfy",
  "verify",
  "require",
  "assume",
  "assert",
  "allocate",
  "perform",
  "exhibit",
  "include",
  "succession",
  "elseBranch",
  "stateSuccession",
  "transition",
  "flow",
  "successionFlow",
] as const;
/** Closed vocabulary shared by fixtures and the glyph registry. */
export type ConnectorKind = (typeof connectorKinds)[number];

/** Optional labelAt is a normalized distance along the trimmed path. */
export type ConnectorSpec = Readonly<{
  kind: ConnectorKind;
  ref?: ModelRef;
  label?: string;
  labelAt?: number;
  /** Intermediate world-coordinate route vertices; the endpoints come from React Flow handles. */
  waypoints?: readonly Point[];
  sourceName?: string;
  targetName?: string;
}>;
