// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Paint shared RG-9 compartments from premeasured text runs. */

import type { JSX } from "react";

import type { Navigate } from "#/model/interaction.ts";
import type { CompartmentLayout } from "#/model/node-layout.ts";
import { geometry, typography } from "#/model/tokens.ts";

import { referenceProps } from "./reference.ts";

type FeatureRowsProps = Readonly<{
  rows: readonly CompartmentLayout[];
  width: number;
  onNavigate?: Navigate | undefined;
}>;

/** Preserve full labels for tooltips and navigation after clipping. */
export function FeatureRows({ rows, width, onNavigate }: FeatureRowsProps): JSX.Element {
  return (
    <>
      {rows.map(({ key, title, separator, items }) => (
        <g key={key}>
          {separator !== null && (
            <line
              x1={geometry.padding}
              x2={width - geometry.padding}
              y1={separator}
              y2={separator}
              stroke="var(--separator)"
            />
          )}
          {title && (
            <text
              x={title.x}
              y={title.y}
              textAnchor="middle"
              {...typography.title}
              fill="var(--muted)"
            >
              {title.text}
            </text>
          )}
          {items.map(({ key: itemKey, x, y, ref, full, bold, text }) => {
            const link = referenceProps(onNavigate, ref, full);
            return (
              <text
                key={itemKey}
                x={x}
                y={y}
                {...typography.item}
                data-ref={ref}
                {...link}
                className={link ? "reference" : undefined}
              >
                <title>{full}</title>
                {bold && <tspan {...typography.featureKeyword}>{bold}</tspan>}
                {text.slice(bold.length)}
              </text>
            );
          })}
        </g>
      ))}
    </>
  );
}
