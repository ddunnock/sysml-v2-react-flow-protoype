// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Bind the same measured control symbol to the React Flow store. */
import type { NodeProps } from "@xyflow/react";
import { useMemo, type JSX } from "react";

import { layoutControl } from "#/model/behavior.ts";
import { ControlSvg } from "#/svg/ControlSvg.tsx";

import { useDiagram } from "./diagram-context.ts";
import type { ControlNode } from "./flow-types.ts";
import { NodeSurface } from "./NodeSurface.tsx";

export function Control({ id, data, selected }: Readonly<NodeProps<ControlNode>>): JSX.Element {
  const { onNavigate } = useDiagram();
  const layout = useMemo(() => layoutControl(data), [data]);
  return (
    <NodeSurface id={id} ports={undefined} layout={layout}>
      <ControlSvg layout={layout} selected={selected} onNavigate={onNavigate} />
    </NodeSurface>
  );
}
