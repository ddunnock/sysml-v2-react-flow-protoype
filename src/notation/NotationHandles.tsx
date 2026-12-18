// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Places React Flow handles independently of visible port glyphs. */

import { Handle, Position } from "@xyflow/react";
import type { JSX } from "react";

import type { AnchorLayout } from "#/model/anchors.ts";
import type { Side } from "#/model/notation.ts";

import { handleId } from "./anchors.ts";

const sidePosition: Record<Side, Position> = {
  N: Position.Top,
  S: Position.Bottom,
  E: Position.Right,
  W: Position.Left,
};
type NotationHandlesProps = Readonly<{ anchors: readonly AnchorLayout[] }>;

/** The layout owns both visible port positions and invisible hit targets. */
export function NotationHandles({ anchors }: NotationHandlesProps): JSX.Element {
  return (
    <>
      {anchors.flatMap(({ attachment, side, at }) =>
        (["source", "target"] as const).map((type) => (
          <Handle
            key={handleId(attachment, type)}
            type={type}
            id={handleId(attachment, type)}
            position={sidePosition[side]}
            isConnectable={false}
            style={{
              left: at.x,
              top: at.y,
              right: "auto",
              bottom: "auto",
              transform: "translate(-50%, -50%)",
              width: 1,
              height: 1,
              minWidth: 1,
              minHeight: 1,
              opacity: 0,
              pointerEvents: "none",
              border: 0,
            }}
          />
        )),
      )}
    </>
  );
}
