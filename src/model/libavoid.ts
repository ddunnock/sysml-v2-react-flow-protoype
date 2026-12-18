// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Host-owned libavoid-js 0.5 router. Keep one instance per scene and delete it on teardown. */
import type { Bounds } from "./clearance.ts";
import type { Point } from "./notation.ts";
import type { PathProvider, PathRequest } from "./routing.ts";

type Wire = {
  setSource(point: Point): void;
  setDest(point: Point): void;
  hasValidRoute(): boolean;
  hasCrossingObstacles(): boolean;
  displayRoute(): readonly Point[];
  delete(): void;
};
type Shape = { delete(): void };
export type AvoidRouter<S extends Shape> = {
  addShape(box: Bounds): S;
  moveShape(shape: S, box: Bounds): void;
  addConnector(start: Point, end: Point): Wire;
  processTransaction(): boolean;
};
type Link = { request: PathRequest; wire: Wire };
const moved = (a: Point, b: Point): boolean => a.x !== b.x || a.y !== b.y;

function syncShapes<S extends Shape>(
  router: AvoidRouter<S>,
  shapes: { shape: S; box: Bounds }[],
  boxes: readonly Bounds[],
): void {
  for (const { shape } of shapes.splice(boxes.length)) {
    shape.delete();
  }
  for (const [i, box] of boxes.entries()) {
    const prior = shapes[i];
    if (!prior) {
      shapes.push({ shape: router.addShape(box), box });
    } else if (
      moved(prior.box, box) ||
      prior.box.width !== box.width ||
      prior.box.height !== box.height
    ) {
      router.moveShape(prior.shape, box);
      prior.box = box;
    }
  }
}
/** Supply an empty orthogonal router with zero extra shape buffer. Manual bends bypass the engine. */
export function createLibavoidProvider<S extends Shape>(router: AvoidRouter<S>): PathProvider {
  const shapes: { shape: S; box: Bounds }[] = [];
  const links = new Map<string, Link>();
  return (requests, boxes) => {
    const ids = new Set(requests.map((r) => r.id));
    for (const [id, link] of links) {
      if (!ids.has(id)) {
        link.wire.delete();
        links.delete(id);
      }
    }
    syncShapes(router, shapes, boxes);
    for (const request of requests) {
      const { id, start, end } = request;
      const prior = links.get(id);
      if (!prior) {
        links.set(id, { request, wire: router.addConnector(start, end) });
        continue;
      }
      if (moved(prior.request.start, start)) {
        prior.wire.setSource(start);
      }
      if (moved(prior.request.end, end)) {
        prior.wire.setDest(end);
      }
      prior.request = request;
    }
    router.processTransaction();
    const result = new Map<string, readonly Point[]>();
    for (const [id, { wire }] of links) {
      if (wire.hasValidRoute() && !wire.hasCrossingObstacles()) {
        result.set(
          id,
          wire.displayRoute().map(({ x, y }) => ({ x, y })),
        );
      }
    }
    return result;
  };
}
