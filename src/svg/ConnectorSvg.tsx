// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Draw an RG-10 edge in a parent SVG coordinate system. */

import type { JSX, ReactNode } from "react";

import type { ConnectorLayout } from "#/model/connector-layout.ts";
import type { Navigate } from "#/model/interaction.ts";
import { FONT, geometry, typography } from "#/model/tokens.ts";

import { ConnectorGlyph } from "./ConnectorGlyph.tsx";
import { useLabelControl } from "./label-control.ts";
import { referenceProps } from "./reference.ts";

/** Supply a measured layout and opt in to host interactions. */
export type ConnectorSvgProps = Readonly<{
  layout: ConnectorLayout;
  onNavigate?: Navigate | undefined;
  selected?: boolean | undefined;
  onLabelMove?: ((at: number) => void) | undefined;
  children?: ReactNode;
}>;

/** The optional child supplies the host path and hit area in place of the plain SVG path. */
export function ConnectorSvg({
  layout,
  selected,
  onNavigate,
  children,
  onLabelMove,
}: ConnectorSvgProps): JSX.Element {
  const control = useLabelControl(layout, onLabelMove);
  const { data, rule, source, path, tip, toward, label, keyword, plan, warnings, tooltip } = layout;
  return (
    <g
      fontFamily={FONT}
      data-ref={data?.ref}
      data-kind={data?.kind}
      className={"sysml-edge" + (selected ? " selected" : "")}
    >
      <title>{tooltip}</title>
      <g {...referenceProps(onNavigate, data?.ref, tooltip)}>
        {children ?? (
          <path
            d={path}
            strokeDasharray={rule.dash}
            stroke="var(--edge-ink)"
            strokeWidth={selected ? geometry.selectedStroke : geometry.stroke}
            fill="none"
          />
        )}
        <ConnectorGlyph rule={rule} tip={tip} toward={toward} />
      </g>
      {label && plan && (
        <text
          {...control}
          x={plan.point.x}
          y={plan.point.y + 4}
          textAnchor="middle"
          {...(keyword ? typography.relationshipKeyword : typography.keyword)}
          paintOrder="stroke"
          stroke={plan.gap ? "none" : "var(--paper)"}
          strokeWidth="5"
          strokeLinejoin="round"
          fill="var(--ink)"
        >
          {label}
        </text>
      )}
      {warnings.length > 0 && (
        <circle cx={source.x} cy={source.y} r="3" fill="var(--warn)">
          <title>{warnings.join("; ")}</title>
        </circle>
      )}
    </g>
  );
}
