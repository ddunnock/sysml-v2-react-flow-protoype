// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Verify that the renderer tree works in Node with no document or React Flow provider. */

import { renderToStaticMarkup } from "react-dom/server";
import { layoutConnector } from "sysml-v2-react-flow-prototype/connectors";
import { layoutElement, layoutPackage } from "sysml-v2-react-flow-prototype/layout";
import { modelRef } from "sysml-v2-react-flow-prototype/model";
import { ConnectorSvg } from "sysml-v2-react-flow-prototype/svg/connector";
import { ElementBoxSvg } from "sysml-v2-react-flow-prototype/svg/element-box";
import { PackageSvg } from "sysml-v2-react-flow-prototype/svg/package";
import { it, expect } from "vite-plus/test";

const measure = (text: string): number => text.length * 7;
it("renders the three notation families as static SVG without interactive handles", () => {
  const ref = modelRef("shared");
  const element = layoutElement({ keyword: "part", name: "A & B", ref }, measure);
  const folder = layoutPackage({ name: "Shared", frame: true, ref }, measure);
  const line = layoutConnector(
    {
      source: { x: 20, y: 70 },
      target: { x: 180, y: 70 },
      sourcePosition: "right",
      targetPosition: "left",
      data: { kind: "definedBy", label: "defined by", ref },
    },
    measure,
  );
  const markup = renderToStaticMarkup(
    <svg>
      <PackageSvg layout={folder} />
      <ElementBoxSvg layout={element} />
      <ConnectorSvg layout={line} />
    </svg>,
  );
  expect(markup).toContain("Package Shared");
  expect(markup).toContain("A &amp; B");
  expect(markup).toContain("defined by");
  expect(markup).toContain(line.path);
  expect(markup).not.toMatch(/<div|react-flow|tabindex|role="(?:button|link)"|NaN/i);
});
