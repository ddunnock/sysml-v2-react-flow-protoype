// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Places React Flow handles independently of visible port glyphs. */

import { Handle, Position, useConnection, useNodeId } from "@xyflow/react";
import type { JSX } from "react";

import type { AnchorLayout } from "#/model/anchors.ts";
import type { Side } from "#/model/notation.ts";

import { handleId } from "./anchors.ts";
import { useDiagram } from "./diagram-context.ts";

const sidePosition: Record<Side, Position> = {
  N: Position.Top,
  S: Position.Bottom,
  E: Position.Right,
  W: Position.Left,
};
type NotationHandlesProps = Readonly<{ anchors: readonly AnchorLayout[] }>;

/** The layout owns both visible port positions and invisible hit targets. */
export function NotationHandles({ anchors }: NotationHandlesProps): JSX.Element {
  const { connectionIssue } = useDiagram();
  const node = useNodeId();
  const start = useConnection((c) => c.fromHandle);
  const active = start?.type === "source" ? "target" : "source";
  return (
    <>
      {anchors.flatMap(({ attachment, side, at }) =>
        (["source", "target"] as const).map((type) => {
          const id = handleId(attachment, type);
          const shown = !!connectionIssue && active === type;
          const issue =
            shown && start && node
              ? connectionIssue(
                  active === "target"
                    ? {
                        source: start.nodeId,
                        sourceHandle: start.id ?? null,
                        target: node,
                        targetHandle: id,
                      }
                    : {
                        source: node,
                        sourceHandle: id,
                        target: start.nodeId,
                        targetHandle: start.id ?? null,
                      },
                )
              : undefined;
          const state = feedback(!!start, issue);
          return (
            <Handle
              key={id}
              type={type}
              id={id}
              position={sidePosition[side]}
              isConnectable={!!connectionIssue}
              isConnectableStart={type === "source"}
              data-state={shown ? state : undefined}
              title={issue ?? attachment.port ?? side}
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
                opacity: shown ? 1 : 0,
                background: "transparent",
                pointerEvents: shown ? "auto" : "none",
                border: 0,
              }}
            >
              {shown && <Dot state={state} />}
            </Handle>
          );
        }),
      )}
    </>
  );
}

type Feedback = "invalid" | "valid" | "ready";
function feedback(dragging: boolean, issue: string | undefined): Feedback {
  return dragging ? (issue ? "invalid" : "valid") : "ready";
}
function Dot({ state }: { state: Feedback }): JSX.Element {
  return (
    <span
      aria-hidden="true"
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
        width: 8,
        height: 8,
        boxSizing: "border-box",
        borderRadius: state === "invalid" ? 0 : "50%",
        background: state === "invalid" ? "#bc3434" : state === "valid" ? "#008147" : "#2364ba",
        border: "1px solid white",
        boxShadow: "0 0 0 1px #17385b",
      }}
    />
  );
}
