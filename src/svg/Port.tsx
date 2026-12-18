// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Renders RG-9.9 port direction and navigation. */

import type { JSX } from "react";

import type { PortLayout } from "#/model/anchors.ts";
import type { Navigate } from "#/model/interaction.ts";
import { geometry, typography } from "#/model/tokens.ts";

import { referenceProps } from "./reference.ts";

type PortProps = Readonly<{ layout: PortLayout; onNavigate?: Navigate | undefined }>;

function arrow(dir: 1 | -1): JSX.Element {
  const x = 5 * dir;
  return (
    <path
      d={`M ${x - dir * 4} -4 L ${x} 0 L ${x - dir * 4} 4`}
      fill="none"
      stroke="var(--ink)"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** Render a pre-positioned port without knowing about handles. */
export function Port({ layout, onNavigate }: PortProps): JSX.Element {
  const {
    port,
    at: { x, y },
    angle,
    label,
    labelPosition,
  } = layout;
  const half = geometry.port / 2;
  const link = referenceProps(onNavigate, port.ref, label || port.id);
  return (
    <g
      transform={`translate(${x} ${y})`}
      data-ref={port.ref}
      className={link ? "sysml-port reference" : "sysml-port"}
      {...link}
    >
      <title>{(label || port.id) + (port.direction ? " (" + port.direction + ")" : "")}</title>
      <rect
        x={-half}
        y={-half}
        width={geometry.port}
        height={geometry.port}
        rx="4"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth={geometry.stroke}
      />
      {port.direction && (
        <g transform={`rotate(${angle})`}>
          <line x1="-6" x2="6" y1="0" y2="0" stroke="var(--ink)" strokeWidth="1.3" />
          {(port.direction === "out" || port.direction === "inout") && arrow(1)}
          {(port.direction === "in" || port.direction === "inout") && arrow(-1)}
        </g>
      )}
      {label && (
        <text {...labelPosition} {...typography.port} className="port-label">
          {label}
        </text>
      )}
    </g>
  );
}
