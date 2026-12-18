// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Render the same document without React Flow or a browser. */
import { writeFile } from "node:fs/promises";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";

import { diagram } from "./diagram.ts";

// Supply actual font metrics when exact text widths are required.
const publication = layoutPublication(diagram, (text) => text.length * 7);
await writeFile("tank.svg", renderToStaticMarkup(createElement(DiagramSvg, { publication })));
