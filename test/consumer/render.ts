// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Render the installed SVG components before the canvas peer is available. */

import assert from "node:assert/strict";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { layoutControl } from "sysml-v2-react-flow-prototype/behavior";
import { layoutConnector } from "sysml-v2-react-flow-prototype/connectors";
import { createDiagram } from "sysml-v2-react-flow-prototype/document";
import { layoutElement, layoutPackage } from "sysml-v2-react-flow-prototype/layout";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import { ConnectorSvg } from "sysml-v2-react-flow-prototype/svg/connector";
import { ControlSvg } from "sysml-v2-react-flow-prototype/svg/control";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";
import { ElementBoxSvg } from "sysml-v2-react-flow-prototype/svg/element-box";
import { PackageSvg } from "sysml-v2-react-flow-prototype/svg/package";

assert.throws(() => import.meta.resolve("@xyflow/react"), { code: "ERR_MODULE_NOT_FOUND" });
const measure = (text: string): number => text.length * 7;
const layout = layoutElement({ keyword: "part", name: "motor : Motor" }, measure);
const element = renderToStaticMarkup(createElement(ElementBoxSvg, { layout }));
assert.match(element, /motor : Motor/);
assert.ok(element.includes('width="' + layout.width + '"'));
const folder = layoutPackage({ name: "Drive" }, measure);
assert.match(renderToStaticMarkup(createElement(PackageSvg, { layout: folder })), /Drive/);
const connector = layoutConnector(
  {
    source: { x: 0, y: 0 },
    target: { x: 200, y: 0 },
    sourcePosition: "right",
    targetPosition: "left",
    data: { kind: "definedBy", label: "definition" },
  },
  measure,
);
assert.match(
  renderToStaticMarkup(createElement(ConnectorSvg, { layout: connector })),
  /definition/,
);
assert.match(
  renderToStaticMarkup(
    createElement(ControlSvg, { layout: layoutControl({ control: "decision" }) }),
  ),
  /data-control="decision"/,
);

const doc = createDiagram(
  {
    nodes: [
      { type: "control", id: "start", data: { control: "start" }, position: { x: -10, y: 30 } },
    ],
    edges: [],
  },
  { id: "view", title: "Start", mode: "light", palette: "standard", grid: 0 },
);
const published = renderToStaticMarkup(
  createElement(DiagramSvg, { publication: layoutPublication(doc, measure) }),
);
assert.match(published, /data-control="start"/);
assert.match(published, /<style>/);
