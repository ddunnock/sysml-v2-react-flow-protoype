// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Owns keyboard and pointer activation of the RG-9 fold control. */

import type { JSX } from "react";

import type { FoldLayout } from "#/model/node-layout.ts";
import { geometry } from "#/model/tokens.ts";

type FoldButtonProps = Readonly<{ layout: FoldLayout; onToggle: () => void }>;

/** Keep activation separate from surrounding selection and keyboard shortcuts. */
export function FoldButton({ layout, onToggle }: FoldButtonProps): JSX.Element {
  const { width: w, y, radius, collapsed, chevron } = layout;
  return (
    <g
      className="fold-button nodrag nopan"
      tabIndex={0}
      role="button"
      aria-label={collapsed ? "Expand compartments" : "Collapse compartments"}
      aria-expanded={!collapsed}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow")) {
          e.stopPropagation();
        }
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }
      }}
    >
      <rect
        x={geometry.stroke / 2}
        y={y}
        width={w - geometry.stroke}
        height={geometry.footer - 1}
        fill="var(--paper)"
        fillOpacity=".95"
        rx={radius}
      />
      {!collapsed && (
        <line
          x1={geometry.padding}
          x2={w - geometry.padding}
          y1={y}
          y2={y}
          stroke="var(--separator)"
        />
      )}
      <path d={chevron} fill="none" stroke="var(--muted)" strokeWidth="1.3" />
    </g>
  );
}
