// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Maps cardinal attachment points to local SVG coordinates under RG-9.9. */

import type { Side, Point, PortSpec } from "./notation.ts";
import { geometry } from "./tokens.ts";

export const normal: Readonly<Record<Side, Point>> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};
export const sides = ["N", "E", "S", "W"] as const;

/** Clamp offsets away from corners and optionally project to a port face. */
export function anchor(
  side: Side,
  {
    width: w,
    height: h,
    offset = 0.5,
    outward = 0,
  }: Readonly<{ width: number; height: number; offset?: number | undefined; outward?: number }>,
): Point {
  const t = Math.min(0.95, Math.max(0.05, offset));
  const x = side === "E" ? w : side === "W" ? 0 : w * t;
  const y = side === "S" ? h : side === "N" ? 0 : h * t;
  return { x: x + normal[side].x * outward, y: y + normal[side].y * outward };
}

/** Keep named ports distinct from cardinal sides even for a port named E. */
export type Attachment =
  | Readonly<{ side: Side; port?: never; inside?: never }>
  | Readonly<{ port: string; side?: never; inside?: true }>;
/** Same local coordinate system as the node SVG. */
export type AnchorLayout = Readonly<{ attachment: Attachment; side: Side; at: Point }>;

/** Port center and outer handle share one offset calculation. */
export type PortLayout = Readonly<{
  port: PortSpec;
  at: Point;
  angle: number;
  label: string;
  labelPosition: Point & Readonly<{ textAnchor: "middle" | "start" | "end" }>;
}>;

/** Share the same attachment records between node renderers and adapters. */
export type Attachments = Readonly<{
  ports: readonly PortLayout[];
  anchors: readonly AnchorLayout[];
}>;

/** Position the port label outside its square. */
export function layoutPort(
  port: PortSpec,
  size: Readonly<{ width: number; height: number }>,
): PortLayout {
  const n = normal[port.side];
  const half = geometry.port / 2;
  return {
    port,
    at: anchor(port.side, { ...size, offset: port.offset, outward: port.parameter ? half : 0 }),
    angle: { N: -90, S: 90, W: 180, E: 0 }[port.side],
    label: [port.name, port.definition].filter(Boolean).join(": "),
    labelPosition: n.y
      ? { x: 0, y: n.y > 0 ? half + 12 : -half - 8, textAnchor: "middle" }
      : { x: n.x * (half + 3), y: -half - 4, textAnchor: n.x > 0 ? "start" : "end" },
  };
}

/** Reject ambiguous port identities before generating React keys. */
export function layoutAttachments(
  specs: readonly PortSpec[] | undefined,
  size: Readonly<{ width: number; height: number }>,
  boundary = false,
): Attachments {
  const ports = (specs ?? []).map((port) => layoutPort(port, size));
  const ids = new Set<string>();
  const anchors: AnchorLayout[] = sides.map((side) => ({
    attachment: { side },
    side,
    at: anchor(side, size),
  }));
  for (const { port, at } of ports) {
    if (!port.id.trim() || ids.has(port.id)) {
      throw new Error("Port IDs must be nonempty and unique within a node");
    }
    ids.add(port.id);
    const n = normal[port.side];
    anchors.push({
      attachment: { port: port.id },
      side: port.side,
      at: { x: at.x + (n.x * geometry.port) / 2, y: at.y + (n.y * geometry.port) / 2 },
    });
  }
  if (boundary) {
    const opposite = { N: "S", S: "N", W: "E", E: "W" } as const;
    for (const { port, at } of ports) {
      const side = opposite[port.side];
      const n = normal[side];
      anchors.push({
        attachment: { port: port.id, inside: true },
        side,
        at: { x: at.x + (n.x * geometry.port) / 2, y: at.y + (n.y * geometry.port) / 2 },
      });
    }
  }
  return { ports, anchors };
}
/** The namespace prevents a port named E from capturing the east side. */
export function handleId(attachment: Attachment, type: "source" | "target"): string {
  return (
    ("side" in attachment
      ? "side:" + attachment.side
      : (attachment.inside ? "inside:" : "port:") + attachment.port) +
    ":" +
    type
  );
}
