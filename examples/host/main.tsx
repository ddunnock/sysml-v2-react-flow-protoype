// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Minimal controlled host. All diagram services belong to this canvas. */
import { ReactFlow, ReactFlowProvider } from "@xyflow/react";
import { useMemo, useState, type JSX } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserMeasure } from "sysml-v2-react-flow-prototype/browser";
import { nodeTypes, edgeTypes } from "sysml-v2-react-flow-prototype/flow";
import { useDiagramNavigation } from "sysml-v2-react-flow-prototype/flow/accessibility";
import { DiagramContext } from "sysml-v2-react-flow-prototype/flow/context";
import { useDiagramEditor } from "sysml-v2-react-flow-prototype/flow/editor";
import { createFlowRouter } from "sysml-v2-react-flow-prototype/flow/routing";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { notationTheme } from "sysml-v2-react-flow-prototype/theme";

import { diagram } from "./diagram.ts";

import "@xyflow/react/dist/style.css";
import "sysml-v2-react-flow-prototype/styles.css";

function Canvas(): JSX.Element {
  const [measure] = useState(createBrowserMeasure);
  const editor = useDiagramEditor(diagram, measure);
  const { nodes, edges, stage, onKeyDownCapture } = useDiagramNavigation(editor.graph);
  const route = useMemo(() => createFlowRouter(measure), [measure]);
  const connectors = route(nodes, edges);
  return (
    <main {...editor.events}>
      <header>
        <h1>{diagram.settings.title}</h1>
        <button type="button" disabled={!editor.canUndo} onClick={editor.undo}>
          Undo
        </button>
        <button type="button" disabled={!editor.canRedo} onClick={editor.redo}>
          Redo
        </button>
      </header>
      <div ref={stage} onKeyDownCapture={onKeyDownCapture} {...notationTheme(diagram.settings)}>
        <DiagramContext
          value={{ measure, connectors, onFold: editor.onFold, onLabelMove: editor.onLabelMove }}
        >
          <ReactFlow<NotationNode, ConnectorEdge>
            aria-label={diagram.settings.title}
            nodes={nodes}
            edges={edges}
            onNodesChange={editor.onNodesChange}
            onEdgesChange={editor.onEdgesChange}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesConnectable={false}
            deleteKeyCode={null}
            fitView
          />
        </DiagramContext>
      </div>
    </main>
  );
}
const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing diagram host");
}
createRoot(root).render(
  <ReactFlowProvider>
    <Canvas />
  </ReactFlowProvider>,
);
