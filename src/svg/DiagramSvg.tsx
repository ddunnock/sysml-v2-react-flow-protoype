// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Self-contained SVG publication, independent of the editor and the DOM. */
import type { JSX } from "react";

import type { Placement } from "#/model/hierarchy.ts";
import type { Publication } from "#/model/publication.ts";

import { ConnectorSvg } from "./ConnectorSvg.tsx";
import { ControlSvg } from "./ControlSvg.tsx";
import { ElementBoxSvg } from "./ElementBoxSvg.tsx";
import { PackageSvg } from "./PackageSvg.tsx";
import { notationTheme, type NotationTheme } from "./theme.ts";

import styles from "./notation.css?raw";

function occurrence({ layout, absolute }: Placement): JSX.Element {
  return (
    <g transform={"translate(" + absolute.x + " " + absolute.y + ")"}>
      {"control" in layout ? (
        <ControlSvg layout={layout} />
      ) : "frame" in layout ? (
        <PackageSvg layout={layout} />
      ) : (
        <ElementBoxSvg layout={layout} />
      )}
    </g>
  );
}
export type DiagramSvgProps = Readonly<{
  publication: Publication;
  theme?: NotationTheme;
  transparent?: boolean;
}>;

export function DiagramSvg({
  publication,
  theme,
  transparent = false,
}: DiagramSvgProps): JSX.Element {
  const { title, bounds, layers, mode, palette } = publication;
  const { x, y, width, height } = bounds;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      width={width}
      height={height}
      viewBox={[x, y, width, height].join(" ")}
      {...notationTheme({ mode, palette, ...theme })}
    >
      <title>{title}</title>
      <style>{styles}</style>
      {!transparent && <rect {...bounds} fill="var(--paper)" />}
      {layers.map((layer) =>
        "node" in layer ? (
          <g key={"n:" + layer.id} data-node-id={layer.id}>
            {occurrence(layer.node)}
          </g>
        ) : (
          <g key={"e:" + layer.id} data-edge-id={layer.id}>
            <ConnectorSvg layout={layer.edge} />
          </g>
        ),
      )}
    </svg>
  );
}
