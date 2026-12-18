// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Common React Flow host for a measured SVG and its invisible handles. */

import type { JSX, ReactNode } from "react";

import type { NodeLayout } from "#/model/node-layout.ts";
import type { PortSpec } from "#/model/notation.ts";

import { NotationHandles } from "./NotationHandles.tsx";
import { useHandleLayout } from "./use-handle-layout.ts";

type NodeSurfaceProps = Readonly<{
  id: string;
  layout: NodeLayout;
  ports: readonly PortSpec[] | undefined;
  children: ReactNode;
}>;

/** React Flow measures the wrapper after commits that change the size or port definitions. */
export function NodeSurface({ id, layout, ports, children }: NodeSurfaceProps): JSX.Element {
  useHandleLayout(id, layout, ports);
  return (
    <div style={{ position: "relative", width: layout.width, height: layout.height }}>
      {children}
      <NotationHandles anchors={layout.anchors} />
    </div>
  );
}
