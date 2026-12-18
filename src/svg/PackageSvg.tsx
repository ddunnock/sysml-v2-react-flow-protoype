// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** RG-9.10 folders use the same compartment and port primitives as elements. */

import type { JSX } from "react";

import type { Navigate } from "#/model/interaction.ts";
import type { PackageLayout } from "#/model/node-layout.ts";
import { geometry, typography, FONT } from "#/model/tokens.ts";

import { FeatureRows } from "./FeatureRows.tsx";
import { Port } from "./Port.tsx";
import { referenceProps } from "./reference.ts";

/** Supply a measured layout and opt in to host interactions. */
export type PackageSvgProps = Readonly<{
  layout: PackageLayout;
  selected?: boolean | undefined;
  overview?: boolean;
  onNavigate?: Navigate | undefined;
}>;

/** A transparent folder can surround independently positioned children. */
export function PackageSvg({
  layout,
  selected,
  overview,
  onNavigate,
}: PackageSvgProps): JSX.Element {
  const { width, height, keyword, alias, name, ref, outline } = layout;
  const link = referenceProps(onNavigate, ref, name);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      fontFamily={FONT}
      className={"notation-node package-node notation-svg" + (selected ? " is-selected" : "")}
      role="group"
      aria-label={"Package " + name}
      data-ref={ref}
      data-family="package"
    >
      <title>{"Package " + name}</title>
      <path d={outline} fill={layout.frame ? "transparent" : "var(--paper)"} />
      <path d={layout.tab} fill="var(--header-fill)" />
      <path
        d={outline}
        className="element-outline"
        strokeWidth={selected ? geometry.selectedStroke : geometry.stroke}
        fill="none"
        strokeDasharray={layout.dashed ? "5 3" : undefined}
      />
      <g {...link} className={link ? "reference" : undefined}>
        {keyword && (
          <text x={keyword.x} y={keyword.y} {...typography.keyword} textAnchor="middle">
            {keyword.text}
          </text>
        )}
        {layout.nameLines.map(({ key, x, y, text }) => (
          <text
            key={key}
            x={x}
            y={y}
            {...typography.tab}
            textAnchor={layout.placement === "tab" ? "start" : "middle"}
          >
            <title>{name}</title>
            {text}
          </text>
        ))}
        {alias && (
          <text x={alias.x} y={alias.y} {...typography.alias} textAnchor="middle">
            {alias.text}
          </text>
        )}
      </g>
      {!overview && <FeatureRows rows={layout.rows} width={width} onNavigate={onNavigate} />}
      {!overview &&
        layout.ports.map((port) => (
          <Port key={port.port.id} layout={port} onNavigate={onNavigate} />
        ))}
    </svg>
  );
}
