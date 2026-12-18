import { createElement } from "react";
// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Publication must retain canvas routes without adopting the viewport. */
import { renderToStaticMarkup } from "react-dom/server";
import { rasterSize } from "sysml-v2-react-flow-prototype/browser/export";
import { createDiagram, type DiagramSettings } from "sysml-v2-react-flow-prototype/document";
import { layoutFlowHierarchy } from "sysml-v2-react-flow-prototype/flow/hierarchy";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import { layoutPublication, planPages } from "sysml-v2-react-flow-prototype/publication";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";
import { expect, test } from "vite-plus/test";

import { hierarchyFixture } from "#/demo/hierarchy-fixture.ts";
import { scaleFixture } from "#/demo/scale-fixture.ts";

const measure = (text: string): number => text.length * 7;
const settings: DiagramSettings = {
  id: "demo",
  title: "A & B <test>",
  mode: "dark",
  palette: "family",
  grid: 0,
  viewport: { x: -100, y: 400, zoom: 0.1 },
};
test("resolve the same nested port routes and folded visibility as the canvas", () => {
  const graph = hierarchyFixture();
  for (const collapsed of [false, true]) {
    const nodes = graph.nodes.map((n) =>
      n.id === "stage" && n.type === "elementBox"
        ? { ...n, data: { ...n.data, view: { collapsed } } }
        : n,
    );
    const doc = createDiagram({ nodes, edges: graph.edges }, settings);
    const placed = layoutFlowHierarchy(nodes, graph.edges, measure);
    const routes = layoutFlowConnectors(placed.nodes, placed.edges, { measure });
    const publication = layoutPublication(doc, measure);
    expect(publication.layers.some((l) => l.id === "rectifier")).toBe(!collapsed);
    const exported = new Map(
      publication.layers.flatMap((l) => ("edge" in l ? [[l.id, l.edge] as const] : [])),
    );
    expect(exported).toEqual(routes);
    expect(exported.size).toBeGreaterThan(0);
  }
});
test("bounds include manual bends, relative origins, negative coordinates and text", () => {
  const graph = scaleFixture(6);
  const doc = createDiagram(
    {
      ...graph,
      edges: graph.edges.map((e) => ({
        ...e,
        data: {
          kind: "connect",
          label: "long manual route",
          waypoints: [
            { x: -720, y: -880 },
            { x: 300, y: -880 },
          ],
        },
      })),
    },
    settings,
  );
  const first = doc.nodes[0];
  if (!first) {
    throw new Error("Missing occurrence");
  }
  first.origin = [0.5, 0.5];
  const publication = layoutPublication(doc, measure);
  expect(publication.bounds.x).toBeLessThan(-720);
  expect(publication.bounds.y).toBeLessThan(-880);
  expect(publication).toEqual(
    layoutPublication(
      { ...doc, settings: { ...settings, viewport: { x: 12, y: 20, zoom: 2 } } },
      measure,
    ),
  );
  const svg = renderToStaticMarkup(createElement(DiagramSvg, { publication }));
  expect(svg).toContain("A &amp; B &lt;test&gt;");
  expect(svg).toContain('class="sysml-notation family-colors dark"');
  expect(svg).toContain("long manual route");
  expect(svg).toContain("<style>");
  expect(svg).not.toMatch(/<script|tabindex|<foreignObject|NaN|Infinity/i);
});
test("page plans reserve title space, preserve aspect and paginate at physical scale", () => {
  const size = { width: 1920, height: 960 };
  const fitted = planPages(size);
  expect(fitted.paper).toEqual({ width: 297, height: 210 });
  expect(fitted.artwork).toEqual({ width: 277, height: 138.5 });
  const tiled = planPages(size, {
    paper: "Letter",
    orientation: "portrait",
    layout: "tile",
    caption: false,
    marginMm: 10,
  });
  expect(tiled.artwork.width).toBeCloseTo(508);
  expect(tiled.area.height).toBeCloseTo(259.4);
  expect([tiled.columns, tiled.rows]).toEqual([3, 1]);
  expect(() => planPages(size, { marginMm: 120 })).toThrow(/Margins/);
  expect(() => planPages({ width: 1e9, height: 1e9 }, { layout: "tile" })).toThrow(/100 sheets/);
  expect(() =>
    layoutPublication(createDiagram({ nodes: [], edges: [] }, settings), measure),
  ).toThrow(/printable area/);
});
test("check PNG allocations before decoding or drawing", () => {
  expect(rasterSize({ width: 103, height: 84 }, 0.5)).toEqual({ width: 52, height: 42 });
  expect(() => rasterSize({ width: 5000, height: 5000 }, 2)).toThrow(/PNG/);
  expect(() => rasterSize({ width: 17000, height: 1 })).toThrow(/PNG/);
  expect(() => rasterSize({ width: 100, height: 60 }, NaN)).toThrow(/PNG/);
});
