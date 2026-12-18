// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Read only declared presentation fields, including when saving a live editor graph. */
import { sides } from "./anchors.ts";
import { controlKinds } from "./behavior.ts";
import type { HierarchyNode } from "./hierarchy.ts";
import { connectorKinds, elementFamilies, modelRef } from "./notation.ts";

type Field<T> = (value: unknown) => T;
type Schema = Record<string, Field<unknown>>;
type Values<S extends Schema> = { [K in keyof S]: ReturnType<S[K]> };

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a diagram record");
  }
  return Object.fromEntries(Object.entries(value));
}

class FieldError extends Error {
  readonly path: string;
  readonly reason: string;
  constructor(path: string, reason: string, cause: unknown) {
    super(path + " — " + reason, { cause });
    this.path = path;
    this.reason = reason;
  }
}
function readAt<T>(read: Field<T>, value: unknown, key: string): T {
  try {
    return read(value);
  } catch (error) {
    if (error instanceof FieldError) {
      const separator = error.path.startsWith("[") ? "" : ".";
      throw new FieldError(key + separator + error.path, error.reason, error);
    }
    throw new FieldError(key, error instanceof Error ? error.message : "invalid field", error);
  }
}

export function fields<R extends Schema, O extends Schema>(
  required: R,
  optional: O,
): Field<Values<R> & Partial<Values<O>>> {
  const entries = Object.entries({ ...required, ...optional });
  return (value) => {
    const input = record(value);
    const result: Record<string, unknown> = {};
    for (const [key, read] of entries) {
      if (input[key] === undefined && Object.hasOwn(optional, key)) {
        continue;
      }
      result[key] = readAt(read, input[key], key);
    }
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Each required and present optional field passed its decoder.
    return result as Values<R> & Partial<Values<O>>;
  };
}

export function list<T>(read: Field<T>): Field<T[]> {
  return (value) => {
    if (!Array.isArray(value)) {
      throw new Error("Expected an array");
    }
    return Array.from(value, (item: unknown, index) => readAt(read, item, "[" + index + "]"));
  };
}
export function choice<const T extends string>(items: readonly T[]): Field<T> {
  return (value) => {
    const found = items.find((item) => item === value);
    if (found === undefined) {
      throw new Error("Unknown diagram value");
    }
    return found;
  };
}
function text(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Expected text");
  }
  return value;
}
export function id(value: unknown): string {
  const result = text(value);
  if (!result.trim()) {
    throw new Error("Expected a nonempty name or ID");
  }
  return result;
}
function flag(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new Error("Expected true or false");
  }
  return value;
}
export function numberIn(min = -Infinity, max = Infinity): Field<number> {
  return (value) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw new Error("Number outside the permitted range");
    }
    return value;
  };
}
const coordinate = numberIn(),
  size = numberIn(0),
  fraction = numberIn(0, 1);
const point = fields({ x: coordinate, y: coordinate }, {});
const ref: Field<ReturnType<typeof modelRef>> = (value) => modelRef(text(value));
const feature = fields({ text }, { kw: text, ref });
const compartments = list(
  fields(
    { items: list((value) => (typeof value === "string" ? value : feature(value))) },
    { title: text },
  ),
);
const ports = list(
  fields(
    { id, side: choice(sides) },
    {
      ref,
      name: text,
      definition: text,
      offset: fraction,
      parameter: flag,
      direction: choice(["in", "out", "inout"]),
    },
  ),
);
const common = { ref, ports, compartments, maxWidth: size };
const minimum = { minWidth: size, minHeight: size };
const folder = fields(
  { name: text },
  {
    ...common,
    ...minimum,
    frame: flag,
    keyword: text,
    forTarget: text,
    dashed: flag,
    namePlacement: choice(["tab", "body"]),
  },
);
const badges = fields(
  {},
  {
    semantic: choice(["abstract", "variation", "redefinition"]),
    verification: choice(["pass", "fail", "unverified"]),
    diagnostics: fields({}, { errors: size, warnings: size }),
  },
);
const element = fields(
  { name: text, keyword: text },
  {
    ...common,
    kind: choice(["usage", "definition"]),
    family: choice([...elementFamilies, "other"]),
    badges,
    reference: flag,
    container: fields({}, { ...minimum, padding: size }),
    view: fields({}, { collapsed: flag }),
  },
);
const control = fields(
  { control: choice(controlKinds) },
  { name: text, ref, orientation: choice(["horizontal", "vertical"]), span: numberIn(32) },
);
function origin(value: unknown): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new Error("Invalid node origin");
  }
  return [fraction(value[0]), fraction(value[1])];
}
const layer = { hidden: flag, zIndex: coordinate };
const node = fields(
  { id, position: point, type: choice(["control", "package", "elementBox"]), data: record },
  { ...layer, parentId: id, origin, extent: choice(["parent"]) },
);
export function readNode(value: unknown): HierarchyNode & Omit<ReturnType<typeof node>, "data"> {
  const { type, data, ...base } = node(value);
  switch (type) {
    case "elementBox":
      return { ...base, type, data: readAt(element, data, "data") };
    case "package":
      return { ...base, type, data: readAt(folder, data, "data") };
    case "control":
      return { ...base, type, data: readAt(control, data, "data") };
    default:
      throw new Error("Unknown node type");
  }
}
const connector = fields(
  { kind: choice(connectorKinds) },
  {
    ref,
    label: text,
    labelAt: fraction,
    waypoints: list(point),
    sourceName: text,
    targetName: text,
  },
);
const handle: Field<string | null> = (value) => (value === null ? null : id(value));
export const readEdge = fields(
  { id, type: choice(["connector"]), source: id, target: id },
  { ...layer, sourceHandle: handle, targetHandle: handle, data: connector },
);

/** Retain only geometry and binding identities while the host cannot resolve an occurrence. */
export const suspendedLayout = fields(
  {
    nodes: list(
      fields(
        {
          id,
          type: choice(["package", "elementBox", "control"]),
          position: point,
          data: fields({ ref }, { view: fields({}, { collapsed: flag }) }),
        },
        { parentId: id },
      ),
    ),
    edges: list(
      fields(
        {
          id,
          source: id,
          target: id,
          data: fields({ ref }, { waypoints: list(point), labelAt: fraction }),
        },
        { sourceHandle: handle, targetHandle: handle },
      ),
    ),
  },
  {},
);
