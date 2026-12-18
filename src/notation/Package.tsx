// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Adapt a folder or parent frame to React Flow. */

import type { NodeProps } from "@xyflow/react";
import { useMemo, type JSX } from "react";

import { layoutPackage } from "#/model/measure.ts";
import { PackageSvg } from "#/svg/PackageSvg.tsx";

import { useDiagram } from "./diagram-context.ts";
import type { PackageNode } from "./flow-types.ts";
import { NodeSurface } from "./NodeSurface.tsx";

type PackageProps = Readonly<NodeProps<PackageNode>>;

/** React Flow owns parentId containment and world positioning. */
export function Package({ id, data, selected }: PackageProps): JSX.Element {
  const { overview, measure, onNavigate } = useDiagram();
  const layout = useMemo(() => layoutPackage(data, measure), [data, measure]);
  return (
    <NodeSurface id={id} layout={layout} ports={data.ports}>
      <PackageSvg
        overview={!!overview && !selected}
        layout={layout}
        selected={selected}
        onNavigate={onNavigate}
      />
    </NodeSurface>
  );
}
