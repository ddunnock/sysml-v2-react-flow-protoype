// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Diagram-space guides and keyboard-accessible waypoint handles. */

import { ViewportPortal, useViewport, useReactFlow } from "@xyflow/react";
import { useRef, type JSX, type KeyboardEvent } from "react";

import { snapPoint, type Guide } from "#/model/editing.ts";
import type { Point } from "#/model/notation.ts";

import type { ConnectorEdge } from "./flow-types.ts";

export type EditOverlayProps = Readonly<{
  guides: readonly Guide[];
  edge?: ConnectorEdge | undefined;
  grid?: number;
  setBends: (id: string, points: readonly Point[]) => void;
}>;
type HandleProps = Readonly<{
  point: Point;
  index: number;
  zoom: number;
  grid: number;
  edgeId: string;
  move: (value: Point | null) => void;
}>;
function Bend({ point, index, zoom, grid, move, edgeId }: HandleProps): JSX.Element {
  const { screenToFlowPosition } = useReactFlow();
  const grab = useRef<Point>({ x: 0, y: 0 });
  function key(event: KeyboardEvent<HTMLButtonElement>): void {
    const step = (event.shiftKey ? 5 : 1) * (grid || 2);
    const offsets: Readonly<Record<string, Point>> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const delta = offsets[event.key];
    if (delta) {
      move(snapPoint({ x: point.x + delta.x, y: point.y + delta.y }, grid));
    } else if (event.key === "Delete" || event.key === "Backspace" || event.key === "Escape") {
      const root = event.currentTarget.closest(".react-flow");
      const owner = root?.querySelector<SVGGElement>(
        '.react-flow__edge[data-id="' + CSS.escape(edgeId) + '"]',
      );
      owner?.focus({ preventScroll: true });
      if (event.key !== "Escape") {
        move(null);
      }
    } else {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
  }
  return (
    <button
      type="button"
      className="bend-handle nodrag nopan"
      aria-label={"Bend " + (index + 1)}
      title={
        "Position " +
        Math.round(point.x) +
        ", " +
        Math.round(point.y) +
        ". Arrow keys move. Delete removes. Escape returns to the connector."
      }
      style={{
        left: point.x,
        top: point.y,
        transform: "translate(-50%, -50%) scale(" + 1 / zoom + ")",
      }}
      onKeyDown={key}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        const at = screenToFlowPosition({ x: event.clientX, y: event.clientY });
        event.stopPropagation();
        event.currentTarget.focus();
        grab.current = { x: at.x - point.x, y: at.y - point.y };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
          return;
        }
        const at = screenToFlowPosition({ x: event.clientX, y: event.clientY });
        move(snapPoint({ x: at.x - grab.current.x, y: at.y - grab.current.y }, grid));
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        move(null);
      }}
    />
  );
}
export function EditOverlay({
  guides,
  edge,
  grid = 0,
  setBends,
}: EditOverlayProps): JSX.Element | null {
  const { zoom } = useViewport();
  const points = edge?.data?.waypoints ?? [];
  if (!guides.length && !points.length) {
    return null;
  }
  return (
    <ViewportPortal>
      <svg aria-hidden="true" className="edit-overlay" width="1" height="1">
        {guides.map((g) => (
          <line
            key={g.axis}
            className="alignment-guide"
            strokeWidth={1.5 / zoom}
            strokeDasharray={5 / zoom + " " + 3 / zoom}
            x1={g.axis === "x" ? g.at : g.start}
            y1={g.axis === "y" ? g.at : g.start}
            x2={g.axis === "x" ? g.at : g.end}
            y2={g.axis === "y" ? g.at : g.end}
          />
        ))}
      </svg>
      {edge &&
        points.map((point, index) => (
          <Bend
            // oxlint-disable-next-line react/no-array-index-key -- the handle must keep pointer capture as its coordinates change
            key={edge.id + "-bend-" + index}
            edgeId={edge.id}
            point={point}
            index={index}
            zoom={zoom}
            grid={grid}
            move={(p) => setBends(edge.id, p ? points.with(index, p) : points.toSpliced(index, 1))}
          />
        ))}
    </ViewportPortal>
  );
}
