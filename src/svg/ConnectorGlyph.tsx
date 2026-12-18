// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Draws RG-10 endpoint marks in a local coordinate system. */

import type { JSX } from "react";

import type { ConnectorRule } from "#/model/geometry.ts";
import type { Point } from "#/model/notation.ts";
import { geometry } from "#/model/tokens.ts";

type ConnectorGlyphProps = Readonly<{ rule: ConnectorRule; tip: Point; toward: Point }>;

/** Local coordinates: endpoint at (0,0), line approaches from negative X. */
export function ConnectorGlyph({ rule, tip, toward }: ConnectorGlyphProps): JSX.Element | null {
  const angle = (Math.atan2(tip.y - toward.y, tip.x - toward.x) * 180) / Math.PI;
  if (rule.glyph === "none") {
    return null;
  }
  const hollow = "var(--paper)",
    solid = "var(--edge-ink)";
  return (
    <g
      transform={`translate(${tip.x} ${tip.y}) rotate(${angle})`}
      stroke={solid}
      strokeWidth={geometry.stroke}
      strokeLinejoin="round"
      pointerEvents="none"
    >
      {rule.glyph === "triangle" && <path d="M 0 0 L -12 -6 L -12 6 Z" fill={hollow} />}
      {(rule.glyph === "diamondFilled" || rule.glyph === "diamondHollow") && (
        <path
          d="M 0 0 L -7 -5 L -14 0 L -7 5 Z"
          fill={rule.glyph === "diamondFilled" ? solid : hollow}
        />
      )}
      {rule.glyph === "arrowFilled" && <path d="M 0 0 L -11 -5.5 V 5.5 Z" fill={solid} />}
      {rule.glyph === "arrowOpen" && (
        <path d="M -11 -5.5 L 0 0 L -11 5.5 M -11 0 H 0" strokeLinejoin="round" fill="none" />
      )}
      {rule.glyph === "arrowBarbed" && (
        <path d="M 0 0 L -14 -5.5 L -10 0 L -14 5.5 Z" fill={solid} strokeWidth="1" />
      )}
      {rule.glyph === "circlePlus" && (
        <>
          <circle cx="-6.5" cy="0" r="6.5" fill={hollow} />
          <path d="M -13 0 H 0 M -6.5 -6.5 V 6.5" fill="none" />
        </>
      )}
      {rule.glyph === "timeslice" && (
        <path
          d="M -6.5 0 L -11.824 -3.728 A 6.5 6.5 0 1 1 -11.824 3.728 Z"
          fill={solid}
          stroke="none"
        />
      )}
      {(rule.adorn === "dots2" || rule.adorn === "dots4") &&
        Array.from({ length: rule.adorn === "dots4" ? 2 : 1 }, (_, row) =>
          [-2.2, 2.2].map((y) => (
            <circle
              key={row + ":" + y}
              cx={-16.5 - row * 4.7}
              cy={y}
              r="1.6"
              fill={solid}
              stroke="none"
            />
          )),
        )}
      {rule.adorn === "bar1" && <line x1="-15" x2="-15" y1="-4" y2="4" strokeLinecap="round" />}
    </g>
  );
}
