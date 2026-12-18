// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Shared identity and parent ordering rules for projection, synchronization and layout. */

export function indexById<T extends { readonly id: string }>(
  items: readonly T[],
  kind: string,
): Map<string, T> {
  const records = new Map<string, T>();
  for (const item of items) {
    if (!item.id.trim() || records.has(item.id)) {
      throw new Error("Expected a unique nonempty " + kind + " ID: " + item.id);
    }
    records.set(item.id, item);
  }
  return records;
}

type Member = Readonly<{ id: string; parentId?: string }>;
/** Preserve input order among siblings. Review keeps orphan roots to report their missing parent. */
export function containment<T extends Member>(
  items: ReadonlyMap<string, T>,
  mode: "strict" | "review" = "strict",
): Readonly<{ ordered: readonly T[]; children: ReadonlyMap<string, readonly T[]> }> {
  const ordered: T[] = [];
  const children = new Map<string, T[]>();
  for (const node of items.values()) {
    const parent = node.parentId;
    if (parent === undefined || !items.has(parent)) {
      if (parent !== undefined && mode === "strict") {
        throw new Error("Missing parent: " + parent);
      }
      ordered.push(node);
      continue;
    }
    const group = children.get(parent) ?? [];
    group.push(node);
    children.set(parent, group);
  }
  for (const node of ordered) {
    for (const child of children.get(node.id) ?? []) {
      ordered.push(child);
    }
  }
  if (ordered.length !== items.size) {
    throw new Error("Containment cycle in diagram");
  }
  return { ordered, children };
}
