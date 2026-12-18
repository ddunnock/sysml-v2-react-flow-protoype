// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Standalone control symbols for action and state diagrams. */
import type { JSX } from "react";

import type { ControlLayout } from "#/model/behavior.ts";
import type { Navigate } from "#/model/interaction.ts";

import { referenceProps } from "./reference.ts";

export type ControlSvgProps = Readonly<{
  layout: ControlLayout;
  selected?: boolean | undefined;
  onNavigate?: Navigate | undefined;
}>;

function symbol({ control, width, height }: ControlLayout): JSX.Element {
  const r = width / 2;
  switch (control) {
    case "start":
      return <circle cx={r} cy={r} r={r - 1} />;
    case "done":
      return (
        <>
          <circle cx={r} cy={r} r={r - 1} fill="var(--paper)" />
          <circle cx={r} cy={r} r={r - 6} />
        </>
      );
    case "terminate":
      return (
        <>
          <circle cx={r} cy={r} r={r - 1} fill="var(--paper)" />
          <path d="M 4 4 L 20 20 M 4 20 L 20 4" />
        </>
      );
    case "decision":
    case "merge":
      return <path d="M 21 1 L 41 21 L 21 41 L 1 21 Z" fill="var(--paper)" />;
    case "fork":
    case "join":
      return <rect x={0.75} y={0.75} width={width - 1.5} height={height - 1.5} rx={1} />;
    default:
      throw new Error("Unknown behavior form");
  }
}

export function ControlSvg({ layout, selected, onNavigate }: ControlSvgProps): JSX.Element {
  const { name, control, width, height, ref } = layout;
  const title = name === control ? name : control + " · " + name;
  const paint = selected ? "var(--selection)" : "var(--ink)";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="notation-node notation-svg"
      data-control={control}
      width={width}
      height={height}
      role="group"
      aria-label={title}
    >
      <title>{title}</title>
      <g
        fill={paint}
        stroke={paint}
        strokeWidth="1.5"
        strokeLinejoin="round"
        {...referenceProps(onNavigate, ref, title)}
      >
        {symbol(layout)}
      </g>
    </svg>
  );
}
