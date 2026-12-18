// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Synchronizes node geometry with the React Flow handle store. */

import { useUpdateNodeInternals } from "@xyflow/react";
import { useEffect, useRef } from "react";

import type { PortSpec } from "#/model/notation.ts";

/** Refresh React Flow anchors after folding, resizing or moving ports. */
export function useHandleLayout(
  id: string,
  { width, height }: Readonly<{ width: number; height: number }>,
  ports: readonly PortSpec[] | undefined,
): void {
  const update = useUpdateNodeInternals();
  // React Flow measures new nodes together via its ResizeObserver.
  const previous = useRef({ id, width, height, ports });
  useEffect(() => {
    const last = previous.current;
    if (last.id !== id || last.width !== width || last.height !== height || last.ports !== ports) {
      previous.current = { id, width, height, ports };
      update(id);
    }
  }, [id, width, height, ports, update]);
}
