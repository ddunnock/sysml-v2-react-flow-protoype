// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Full-detail, viewport-independent artwork and physical page geometry. */
import type { Bounds } from "./clearance.ts";
import type { ConnectorLayout } from "./connector-layout.ts";
import type { DiagramDocument } from "./document.ts";
import { footprint, layoutHierarchy, type Placement } from "./hierarchy.ts";
import type { Measure } from "./measure.ts";
import type { Size } from "./node-layout.ts";
import type { Point } from "./notation.ts";
import { layoutConnectors, type RoutingOptions } from "./routing.ts";
import { routeScene, type Positioned } from "./scene-routing.ts";

type Layer = Readonly<{ id: string; zIndex: number }> &
  (Readonly<{ node: Placement }> | Readonly<{ edge: ConnectorLayout }>);
export type Publication = Readonly<{
  title: string;
  mode: "light" | "dark";
  palette: "standard" | "family";
  bounds: Bounds;
  layers: readonly Layer[];
}>;
export type PublicationOptions = Readonly<{ padding?: number; routing?: RoutingOptions }>;

function artworkBounds(layers: readonly Layer[], measure: Measure, margin: number): Bounds {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  function include({ x, y }: Point, rx: number, ry = rx): void {
    left = Math.min(left, x - rx);
    top = Math.min(top, y - ry);
    right = Math.max(right, x + rx);
    bottom = Math.max(bottom, y + ry);
  }
  for (const layer of layers) {
    if ("node" in layer) {
      const { layout, absolute } = layer.node;
      const box = footprint(layout, measure);
      include({ x: absolute.x + box.left, y: absolute.y + box.top }, 2);
      include({ x: absolute.x + box.right, y: absolute.y + box.bottom }, 2);
    } else {
      const edge = layer.edge;
      for (const p of edge.vertices ?? edge.points ?? [edge.source, edge.tip]) {
        include(p, 12);
      }
      if (edge.plan) {
        include(edge.plan.point, (edge.labelWidth ?? 0) / 2 + 4, 12);
      }
    }
  }
  const x = Math.floor(left - margin),
    y = Math.floor(top - margin);
  const width = Math.ceil(right + margin) - x,
    height = Math.ceil(bottom + margin) - y;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError("The diagram has no printable area.");
  }
  return { x, y, width, height };
}

function sceneOptions(doc: DiagramDocument, routing: RoutingOptions): RoutingOptions {
  return { parallelSpacing: doc.settings.parallelSpacing ?? 0, ...routing };
}
/** Fit containers before routing. Ignore selection, canvas zoom and viewport culling. */
export function layoutPublication(
  doc: DiagramDocument,
  measure: Measure,
  options: PublicationOptions = {},
): Publication {
  const { padding = 20, routing = {} } = options;
  if (!Number.isFinite(padding) || padding < 0) {
    throw new RangeError("Expected nonnegative diagram padding.");
  }
  const nodes = new Map(doc.nodes.map((n) => [n.id, n]));
  const positions = new Map<string, Positioned>();
  const layers: Layer[] = [];
  for (const node of layoutHierarchy(doc.nodes, measure)) {
    if (node.hidden) {
      continue;
    }
    const source = nodes.get(node.id);
    const parent = source?.parentId;
    positions.set(node.id, {
      origin: node.absolute,
      layout: node.layout,
      parent: parent ? positions.get(parent) : undefined,
    });
    layers.push({ id: node.id, node, zIndex: source?.zIndex ?? 0 });
  }
  const routes = routeScene(positions, doc.edges, {
    measure,
    routing: sceneOptions(doc, routing),
    route: (inputs, space) => layoutConnectors(inputs, measure, space),
  });
  for (const source of doc.edges) {
    const edge = routes.get(source.id);
    if (edge) {
      layers.push({ id: source.id, edge, zIndex: source.zIndex ?? 0 });
    }
  }
  const { title, mode, palette } = doc.settings;
  return {
    title,
    mode,
    palette,
    bounds: artworkBounds(layers, measure, padding),
    layers: layers.toSorted((a, b) => a.zIndex - b.zIndex),
  };
}

const paperSizes = {
  A4: [210, 297],
  A3: [297, 420],
  Letter: [215.9, 279.4],
  Tabloid: [279.4, 431.8],
} as const;
export type PageOptions = Readonly<{
  paper?: keyof typeof paperSizes;
  orientation?: "portrait" | "landscape";
  marginMm?: number;
  layout?: "fit" | "tile";
  caption?: boolean;
}>;
export type PagePlan = Readonly<{
  paper: Size;
  area: Bounds;
  artwork: Size;
  columns: number;
  rows: number;
  caption: boolean;
}>;
function validatePage(area: Bounds, size: Size): void {
  if (!Number.isFinite(area.x) || area.x < 0 || area.width <= 0 || area.height <= 0) {
    throw new RangeError("Margins leave no printable area.");
  }
  if (
    !Number.isFinite(size.width) ||
    !Number.isFinite(size.height) ||
    size.width <= 0 ||
    size.height <= 0
  ) {
    throw new RangeError("Expected positive diagram dimensions.");
  }
}
/** All returned lengths are millimetres. Tiled sheets use 96 diagram units per inch. */
export function planPages(size: Size, options: PageOptions = {}): PagePlan {
  const {
    paper = "A4",
    orientation = "landscape",
    marginMm = 10,
    layout = "fit",
    caption = true,
  } = options;
  const [short, long] = paperSizes[paper];
  const sheet =
    orientation === "landscape" ? { width: long, height: short } : { width: short, height: long };
  const area = {
    x: marginMm,
    y: marginMm,
    width: sheet.width - 2 * marginMm,
    height: sheet.height - 2 * marginMm - (caption ? 10 : 0),
  };
  validatePage(area, size);
  const scale =
    layout === "fit" ? Math.min(area.width / size.width, area.height / size.height) : 25.4 / 96;
  const artwork = { width: size.width * scale, height: size.height * scale };
  const columns = layout === "fit" ? 1 : Math.ceil(artwork.width / area.width);
  const rows = layout === "fit" ? 1 : Math.ceil(artwork.height / area.height);
  if (columns * rows > 100) {
    throw new RangeError("More than 100 sheets. Choose a larger paper size or fit to one page.");
  }
  return { paper: sheet, area, artwork, columns, rows, caption };
}
