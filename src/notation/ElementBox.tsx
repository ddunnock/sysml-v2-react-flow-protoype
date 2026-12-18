// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Adapt a controlled element occurrence to React Flow handles and selection. */

import type { NodeProps } from "@xyflow/react";
import { useMemo, type JSX } from "react";

import { viewElementId } from "#/model/interaction.ts";
import { layoutElement } from "#/model/measure.ts";
import { ElementBoxSvg } from "#/svg/ElementBoxSvg.tsx";

import { useDiagram } from "./diagram-context.ts";
import type { ElementBoxNode } from "./flow-types.ts";
import { NodeSurface } from "./NodeSurface.tsx";

type ElementBoxProps = Readonly<NodeProps<ElementBoxNode>>;

/** Only the host can commit a requested fold. */
export function ElementBox({ id, data, selected }: ElementBoxProps): JSX.Element {
  const { overview, measure, onNavigate, onFold } = useDiagram();
  const layout = useMemo(() => layoutElement(data, measure, data.view), [data, measure]);
  return (
    <NodeSurface id={id} layout={layout} ports={data.ports}>
      <ElementBoxSvg
        overview={!!overview && !selected}
        layout={layout}
        selected={selected}
        onNavigate={onNavigate}
        {...(onFold && {
          onToggleCompartments: ({ collapsed }) => onFold({ id: viewElementId(id), collapsed }),
        })}
      />
    </NodeSurface>
  );
}
