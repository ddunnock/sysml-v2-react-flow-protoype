// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** RG-9 header and diagnostic slots share layout with the frame. */

import type { JSX } from "react";

import type { Navigate } from "#/model/interaction.ts";
import type { ElementBoxLayout } from "#/model/node-layout.ts";
import { typography } from "#/model/tokens.ts";

import { referenceProps } from "./reference.ts";

type ElementHeaderProps = Readonly<{ layout: ElementBoxLayout; onNavigate?: Navigate | undefined }>;

/** Only the header text activates the element reference. */
export function ElementHeader({ layout, onNavigate }: ElementHeaderProps): JSX.Element {
  const { keyword, name, nameLines, badges } = layout;
  const link = referenceProps(onNavigate, layout.ref, name);
  return (
    <>
      <g {...link} className={link ? "reference" : undefined}>
        <text
          x={keyword.x}
          y={keyword.y}
          {...typography.keyword}
          textAnchor="middle"
          fill="var(--keyword)"
        >
          {keyword.text}
        </text>
        {nameLines.map(({ key, x, y, text }) => (
          <text key={key} x={x} y={y} {...typography.name} textAnchor="middle">
            <title>{name}</title>
            {text}
          </text>
        ))}
      </g>
      {badges.map((b) => (
        <text
          key={b.title}
          x={b.x}
          y={b.y}
          {...typography.badge}
          textAnchor="end"
          className={"badge-" + b.tone}
        >
          <title>{b.title}</title>
          {b.glyph}
        </text>
      ))}
    </>
  );
}
