// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** RG-1 and RG-9 standalone element. No canvas, store, or browser measurements. */

import { useId, type JSX } from "react";

import type { Navigate } from "#/model/interaction.ts";
import type { ElementBoxLayout } from "#/model/node-layout.ts";
import { geometry, FONT } from "#/model/tokens.ts";

import { ElementHeader } from "./ElementHeader.tsx";
import { FeatureRows } from "./FeatureRows.tsx";
import { FoldButton } from "./FoldButton.tsx";
import { Port } from "./Port.tsx";

/** Supply a measured layout and opt in to host interactions. */
export type ElementBoxSvgProps = Readonly<{
  layout: ElementBoxLayout;
  selected?: boolean | undefined;
  overview?: boolean;
  onNavigate?: Navigate | undefined;
  onToggleCompartments?: (request: Readonly<{ collapsed: boolean }>) => void;
}>;

/** Host callbacks opt into interaction. The supplied layout remains authoritative. */
export function ElementBoxSvg({
  layout,
  selected,
  overview,
  onNavigate,
  onToggleCompartments,
}: ElementBoxSvgProps): JSX.Element {
  const headerId = useId();
  const { width, height, radius, headerHeight, footer } = layout;
  const half = geometry.stroke / 2;
  const box = {
    x: half,
    y: half,
    width: width - geometry.stroke,
    height: height - geometry.stroke,
    rx: radius,
  };
  const title = layout.title;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      fontFamily={FONT}
      className={"notation-node notation-svg" + (selected ? " is-selected" : "")}
      role="group"
      aria-label={title}
      data-container={layout.interiorY !== undefined || undefined}
      data-kind={layout.kind}
      data-family={layout.family}
      data-ref={layout.ref}
    >
      <title>{title}</title>
      <defs>
        <clipPath id={headerId}>
          <rect width={width} height={height} rx={radius} />
        </clipPath>
      </defs>
      <rect {...box} height={layout.interiorY ?? box.height} fill="var(--paper)" />
      {layout.interiorY !== undefined && layout.rows.length > 0 && (
        <line
          x1={0}
          x2={width}
          y1={layout.interiorY}
          y2={layout.interiorY}
          stroke="var(--separator)"
        />
      )}
      <rect
        width={width}
        height={headerHeight}
        fill="var(--header-fill)"
        clipPath={"url(#" + headerId + ")"}
      />
      <ElementHeader layout={layout} onNavigate={onNavigate} />
      {footer && (
        <line
          x1={0}
          x2={width}
          y1={headerHeight}
          y2={headerHeight}
          stroke="var(--outline)"
          strokeWidth={geometry.stroke}
        />
      )}
      {!overview && <FeatureRows rows={layout.rows} width={width} onNavigate={onNavigate} />}
      {!overview && footer && onToggleCompartments && (
        <FoldButton
          layout={footer}
          onToggle={() => onToggleCompartments({ collapsed: !footer.collapsed })}
        />
      )}
      <rect
        {...box}
        fill="none"
        className="element-outline"
        strokeDasharray={layout.reference ? "5 3" : undefined}
        strokeWidth={selected ? geometry.selectedStroke : geometry.stroke}
      />
      {!overview &&
        layout.ports.map((port) => (
          <Port key={port.port.id} layout={port} onNavigate={onNavigate} />
        ))}
    </svg>
  );
}
