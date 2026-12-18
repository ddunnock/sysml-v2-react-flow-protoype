// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Resolve attachments and reserve the same parent frames for canvas and publication. */
import { handleId, type AnchorLayout } from "./anchors.ts";
import type { ConnectorLayout } from "./connector-layout.ts";
import type { DiagramEdge } from "./document.ts";
import type { Placement } from "./hierarchy.ts";
import type { Measure } from "./measure.ts";
import type { Point } from "./notation.ts";
import {
  nodeTextBounds,
  type ConnectorRouter,
  type RoutedInput,
  type RoutingOptions,
} from "./routing.ts";

type SceneEdge = Omit<DiagramEdge, "type">;
export type Positioned = Readonly<{
  parent: Positioned | undefined;
  origin: Point;
  layout: Placement["layout"];
}>;
const face = { N: "top", E: "right", S: "bottom", W: "left" } as const;

function endpoint(
  node: Positioned | undefined,
  id: string | null | undefined,
  type: "source" | "target",
): AnchorLayout | undefined {
  if (!node) {
    return undefined;
  }
  const anchor = node.layout.anchors.find((a) => !id || handleId(a.attachment, type) === id);
  if (!anchor) {
    return undefined;
  }
  return { ...anchor, at: { x: anchor.at.x + node.origin.x, y: anchor.at.y + node.origin.y } };
}

/** Allow either endpoint to reach its enclosing frames, keeping other frames closed. */
function ancestry(node: Positioned | undefined, anchor: AnchorLayout): Positioned[] {
  const frames: Positioned[] = [];
  for (let frame = anchor.attachment.inside ? node : node?.parent; frame; frame = frame.parent) {
    frames.push(frame);
  }
  return frames;
}
function routeInput(
  edge: SceneEdge,
  positions: ReadonlyMap<string, Positioned>,
  frames: readonly Positioned[],
): RoutedInput[] {
  const from = endpoint(positions.get(edge.source), edge.sourceHandle, "source");
  const to = endpoint(positions.get(edge.target), edge.targetHandle, "target");
  if (edge.hidden || !from || !to) {
    return [];
  }
  const open = new Set([
    ...ancestry(positions.get(edge.source), from),
    ...ancestry(positions.get(edge.target), to),
  ]);
  const avoid = frames
    .filter((frame) => !open.has(frame))
    .map(({ origin, layout }) => ({ ...origin, width: layout.width, height: layout.height }));
  return [
    {
      id: edge.id,
      avoid,
      source: from.at,
      target: to.at,
      sourcePosition: face[from.side],
      targetPosition: face[to.side],
      data: edge.data,
    },
  ];
}

export function routeScene(
  positions: ReadonlyMap<string, Positioned>,
  edges: readonly SceneEdge[],
  {
    measure,
    routing,
    route,
  }: Readonly<{ measure: Measure; routing: RoutingOptions; route: ConnectorRouter }>,
): ReadonlyMap<string, ConnectorLayout> {
  const frames: Positioned[] = [];
  const obstacles = [...(routing.obstacles ?? [])],
    textBounds = [...(routing.textBounds ?? [])];
  for (const placed of positions.values()) {
    const { origin, layout } = placed;
    if ("interiorY" in layout) {
      frames.push(placed);
      obstacles.push({ ...origin, width: layout.width, height: layout.interiorY });
      if (layout.footer) {
        obstacles.push({
          x: origin.x,
          y: origin.y + layout.footer.y,
          width: layout.width,
          height: layout.height - layout.footer.y,
        });
      }
    } else if ("frame" in layout && layout.frame) {
      frames.push(placed);
    } else {
      obstacles.push({ ...origin, width: layout.width, height: layout.height });
    }
    textBounds.push(...nodeTextBounds(layout, origin, measure));
  }
  const inputs = edges.flatMap((edge) => routeInput(edge, positions, frames));
  const { router = route, ...options } = routing;
  return router(inputs, { ...options, obstacles, textBounds });
}
