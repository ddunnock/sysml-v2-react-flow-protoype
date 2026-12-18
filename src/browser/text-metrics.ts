// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Supplies bounded browser text metrics to the pure layout functions. */

import type { Measure } from "#/model/measure.ts";

/** Create one bounded cache per host. Replace it when the available fonts change. */
export function createBrowserMeasure(): Measure {
  let canvas: CanvasRenderingContext2D | null = null;
  const cache = new Map<string, number>();
  /** Cache browser text metrics. Production should load a pinned font before measuring. */
  return (text, { font }) => {
    const key = font + "\0" + text;
    const prior = cache.get(key);
    if (prior !== undefined) {
      return prior;
    }
    canvas ??= document.createElement("canvas").getContext("2d");
    if (!canvas) {
      throw new Error("Canvas text measurement is unavailable");
    }
    canvas.font = font;
    const width = Math.ceil(canvas.measureText(text).width);
    if (cache.size >= 4096) {
      cache.clear();
    }
    cache.set(key, width);
    return width;
  };
}
