// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** React Flow supplies endpoint positions and the enlarged interactive path. */

import { BaseEdge, type EdgeProps } from "@xyflow/react";
import type { JSX } from "react";

import { layoutConnector } from "#/model/connector-layout.ts";
import { roundedPath } from "#/model/geometry.ts";
import { geometry } from "#/model/tokens.ts";
import { ConnectorSvg } from "#/svg/ConnectorSvg.tsx";

import { useDiagram } from "./diagram-context.ts";
import type { ConnectorEdge } from "./flow-types.ts";

type ConnectorProps = Readonly<EdgeProps<ConnectorEdge>>;

/** Keep React Flow edge selection independent of the endpoint glyph. */
export function Connector({
  id,
  data,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
}: ConnectorProps): JSX.Element {
  const { overview, measure, onNavigate, connectors, onLabelMove } = useDiagram();
  const layout =
    connectors?.get(id) ??
    layoutConnector(
      {
        source: { x: sourceX, y: sourceY },
        target: { x: targetX, y: targetY },
        sourcePosition,
        targetPosition,
        data,
      },
      measure,
    );
  const compact =
    overview && !selected && layout.points?.length
      ? { ...layout, label: undefined, plan: null, path: roundedPath(layout.points) }
      : layout;
  return (
    <ConnectorSvg
      layout={compact}
      selected={selected}
      onNavigate={onNavigate}
      onLabelMove={onLabelMove && ((labelAt) => onLabelMove({ id, labelAt }))}
    >
      <BaseEdge
        id={id}
        path={compact.path}
        interactionWidth={20}
        style={{
          stroke: "var(--edge-ink)",
          strokeDasharray: layout.rule.dash,
          strokeWidth: selected ? geometry.selectedStroke : geometry.stroke,
          fill: "none",
        }}
      />
    </ConnectorSvg>
  );
}
