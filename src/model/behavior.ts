// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Graphical behavior forms in SysML 2.0 Part 1, sections 8.2.3.16–18. */

import { layoutAttachments, type AnchorLayout } from "./anchors.ts";
import type { NodeLayout } from "./node-layout.ts";
import type { ConnectorSpec, ElementBoxSpec, ModelRef } from "./notation.ts";

export const controlKinds = [
  "start",
  "done",
  "terminate",
  "decision",
  "merge",
  "fork",
  "join",
] as const;
export type ControlKind = (typeof controlKinds)[number];
/** Names identify the symbol to assistive technology and the inspector. */
export type ControlSpec = Readonly<{ name?: string; ref?: ModelRef }> &
  (
    | Readonly<{ control: "fork" | "join"; orientation?: "horizontal" | "vertical"; span?: number }>
    | Readonly<{ control: Exclude<ControlKind, "fork" | "join"> }>
  );
export type ControlLayout = NodeLayout & Readonly<{ control: ControlKind }>;

/** Two separate branch handles on each long face supplement the central side handle. */
function branchAnchors(width: number, height: number): AnchorLayout[] {
  const vertical = height > width;
  const faces = vertical ? (["W", "E"] as const) : (["N", "S"] as const);
  return faces.flatMap((side) =>
    [0.25, 0.75].map((offset, index) => ({
      side,
      attachment: { port: side + (index + 1) },
      at: {
        x: vertical ? (side === "E" ? width : 0) : width * offset,
        y: vertical ? height * offset : side === "S" ? height : 0,
      },
    })),
  );
}

/** Lay out a symbol without a DOM or font metrics. */
export function layoutControl(spec: ControlSpec): ControlLayout {
  const { control, ref } = spec;
  const size = control === "decision" || control === "merge" ? 42 : control === "done" ? 30 : 24;
  let width = size,
    height = size;
  const bar = spec.control === "fork" || spec.control === "join";
  if (bar) {
    const span = spec.span ?? 96;
    if (!Number.isFinite(span) || span < 32) {
      throw new RangeError("A bar needs a finite span of at least 32 units");
    }
    const vertical = spec.orientation === "vertical";
    width = vertical ? 8 : span;
    height = vertical ? span : 8;
  }
  const { anchors } = layoutAttachments(undefined, { width, height });
  return {
    width,
    height,
    control,
    name: spec.name?.trim() || control,
    ref,
    headerHeight: 0,
    nameLines: [],
    rows: [],
    ports: [],
    anchors: bar ? [...anchors, ...branchAnchors(width, height)] : anchors,
  };
}

type BehaviorForm =
  | Readonly<{ kind: "succession"; guard?: string }>
  | Readonly<{ kind: "elseBranch" | "stateSuccession" }>
  | Readonly<{ kind: "flow" | "successionFlow"; payload: string; name?: string }>
  | Readonly<{ kind: "transition"; guard?: string; trigger: string; effect: string }>
  | Readonly<{ kind: "transition"; guard: string; trigger?: never; effect?: never }>;
/** No caller label is necessary. The generated label remains movable. */
export type BehaviorConnector = Omit<ConnectorSpec, "kind" | "label"> & BehaviorForm;

function required(value: string): string {
  if (!value.trim()) {
    throw new Error("Behavior text cannot be empty");
  }
  return value.trim();
}
function guardText(guard: string): string {
  return "[" + required(guard) + "]";
}
function caption(form: BehaviorForm): string | undefined {
  switch (form.kind) {
    case "flow":
    case "successionFlow":
      return (
        (form.kind === "flow" ? "«flow» " : "«succession flow» ") +
        (form.name === undefined ? "" : required(form.name) + " of ") +
        required(form.payload)
      );
    case "transition": {
      if (form.trigger === undefined) {
        return guardText(form.guard);
      }
      return (
        required(form.trigger) +
        (form.guard === undefined ? "" : " " + guardText(form.guard)) +
        " / " +
        required(form.effect)
      );
    }
    case "succession":
      return form.guard === undefined ? undefined : guardText(form.guard);
    case "elseBranch":
      return "else";
    case "stateSuccession":
      return undefined;
    default:
      throw new Error("Unknown behavior form");
  }
}
/** Normalize structured input into the shared routing and rendering contract. */
export function behaviorConnector(input: BehaviorConnector): ConnectorSpec {
  const { kind, ref, labelAt, sourceName, targetName, waypoints } = input;
  const label = caption(input);
  return {
    kind,
    ...(label !== undefined && { label }),
    ...(ref !== undefined && { ref }),
    ...(labelAt !== undefined && { labelAt }),
    ...(sourceName !== undefined && { sourceName }),
    ...(targetName !== undefined && { targetName }),
    ...(waypoints && { waypoints }),
  };
}

/** State subactions appear in entry, do, exit order, before other compartments. */
export function stateUsage(
  input: Omit<ElementBoxSpec, "kind" | "keyword"> &
    Readonly<{ entry?: string; do?: string; exit?: string }>,
): ElementBoxSpec {
  const { entry, do: activity, exit, compartments, ...body } = input;
  const actions = { entry, do: activity, exit };
  const rows = Object.entries(actions).flatMap(([title, value]) =>
    value === undefined ? [] : [{ title, items: [required(value)] }],
  );
  return {
    ...body,
    name: required(body.name),
    kind: "usage",
    keyword: "state",
    compartments: [...rows, ...(compartments ?? [])],
  };
}
