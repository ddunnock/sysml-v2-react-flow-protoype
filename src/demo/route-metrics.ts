// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Count orthogonal turns before the renderer adds line jumps and text gaps. */
import type { ConnectorLayout } from "sysml-v2-react-flow-prototype/connectors";
export function bendCount(routes: ReadonlyMap<string, ConnectorLayout> | undefined): number {
  let count = 0;
  for (const route of routes?.values() ?? []) {
    const points = route.vertices ?? [];
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1],
        b = points[i],
        c = points[i + 1];
      if (a && b && c && (a.x === b.x) !== (b.x === c.x)) {
        count++;
      }
    }
  }
  return count;
}
