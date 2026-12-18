// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Conservative, ordered spatial queries. Large boxes bypass cell expansion. */
import type { Bounds } from "./clearance.ts";
import type { Point } from "./notation.ts";

export function envelope(a: Point, b: Point): Bounds {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}
function cells(box: Bounds): string[] | undefined {
  const size = 192;
  const x = Math.floor(box.x / size),
    y = Math.floor(box.y / size);
  const width = Math.floor((box.x + box.width) / size) - x + 1;
  const height = Math.floor((box.y + box.height) / size) - y + 1;
  if (!(width > 0 && height > 0 && width * height <= 128)) {
    return undefined;
  }
  const ids: string[] = [];
  for (let i = 0; i < width; i++) {
    for (let j = 0; j < height; j++) {
      ids.push(x + i + "," + (y + j));
    }
  }
  return ids;
}
function intersects(a: Bounds, b: Bounds): boolean {
  return (
    a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height
  );
}
/** A query visits each matching item once in insertion order, including boundary contacts. */
export class SpatialIndex<T> {
  private readonly items: { bounds: Bounds; value: T }[] = [];
  private readonly buckets = new Map<string, number[]>();
  private readonly overflow: number[] = [];
  add(bounds: Bounds, value: T): void {
    const id = this.items.push({ bounds, value }) - 1;
    const keys = cells(bounds);
    if (!keys) {
      this.overflow.push(id);
      return;
    }
    for (const key of keys) {
      const bucket = this.buckets.get(key) ?? [];
      bucket.push(id);
      this.buckets.set(key, bucket);
    }
  }
  query(area: Bounds): T[] {
    const keys = cells(area);
    if (!keys || this.items.length < 24) {
      return this.items.filter((item) => intersects(item.bounds, area)).map((item) => item.value);
    }
    const matches = new Set(this.overflow);
    for (const key of keys) {
      for (const id of this.buckets.get(key) ?? []) {
        matches.add(id);
      }
    }
    const result: T[] = [];
    for (const id of [...matches].toSorted((a, b) => a - b)) {
      const item = this.items[id];
      if (item && intersects(item.bounds, area)) {
        result.push(item.value);
      }
    }
    return result;
  }
}
