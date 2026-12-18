// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Assigns stable sibling keys to referenced and anonymous notation content. */

/** Preserve semantic keys across reordering and disambiguate repeated anonymous labels locally. */
export function keyed<T>(
  items: readonly T[],
  identity: (item: T) => string,
): readonly Readonly<{ value: T; key: string }>[] {
  const counts = new Map<string, number>();
  return items.map((value) => {
    const id = identity(value);
    const ordinal = counts.get(id) ?? 0;
    counts.set(id, ordinal + 1);
    return { value, key: JSON.stringify([id, ordinal]) };
  });
}
