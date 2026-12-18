// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Identity-based comparison of presentation and semantic records. */
import { indexById } from "./containment.ts";

type RecordId = Readonly<{ id: string }>;
export type ChangeSet = Readonly<{
  added: readonly string[];
  updated: readonly string[];
  removed: readonly string[];
}>;

export function keyed<T extends RecordId>(items: readonly T[]): Map<string, T> {
  return indexById(items, "record");
}

// Compare JSON data without treating object key order as a semantic change.
function equivalent(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false;
  }
  const entries = Object.entries(a);
  const other = new Map<string, unknown>(Object.entries(b));
  return (
    entries.length === other.size &&
    entries.every(([key, value]) => other.has(key) && equivalent(value, other.get(key)))
  );
}

export function compareRecords<T extends RecordId>(
  before: readonly T[],
  after: readonly T[],
): ChangeSet {
  const old = keyed(before),
    next = keyed(after);
  const added: string[] = [],
    updated: string[] = [];
  for (const [id, item] of next) {
    if (!old.has(id)) {
      added.push(id);
    } else if (!equivalent(old.get(id), item)) {
      updated.push(id);
    }
  }
  return { added, updated, removed: [...old.keys()].filter((id) => !next.has(id)) };
}
