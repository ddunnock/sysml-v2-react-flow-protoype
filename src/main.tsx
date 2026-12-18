// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Installs browser diagnostics and mounts the standalone demo. */

import { createRoot } from "react-dom/client";

import { App } from "#/demo/App.tsx";

import "@xyflow/react/dist/style.css";
import "./styles.css";
import "sysml-v2-react-flow-prototype/styles.css";
import { installDiagnostics } from "#/diagnostics/report.ts";

installDiagnostics();
const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing application root");
}
createRoot(root).render(<App />);
