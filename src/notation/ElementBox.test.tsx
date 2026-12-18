// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Verify the React Flow boundary for two occurrences of a single model element. */

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { afterEach, it, expect, vi } from "vite-plus/test";

import { modelRef } from "#/model/notation.ts";

import { DiagramContext } from "./diagram-context.ts";
import { ElementBox } from "./ElementBox.tsx";

afterEach(cleanup);
it("dispatches the occurrence ID for folding and the semantic reference for navigation", () => {
  const onFold = vi.fn(),
    onNavigate = vi.fn();
  const data = {
    name: "motor",
    keyword: "part",
    ref: modelRef("semantic-motor"),
    compartments: [{ items: ["power"] }],
  };
  const props = {
    data,
    type: "elementBox",
    dragging: false,
    zIndex: 1,
    selectable: true,
    deletable: false,
    selected: false,
    draggable: false,
    isConnectable: false,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
  } as const;
  const view = render(
    <ReactFlowProvider>
      <DiagramContext value={{ measure: (text) => text.length * 7, onFold, onNavigate }}>
        <ElementBox {...props} id="first" />
        <ElementBox {...props} id="second" data={{ ...data, view: { collapsed: true } }} />
      </DiagramContext>
    </ReactFlowProvider>,
  );
  const second = view.getAllByRole("group", { name: "part motor" }).at(1);
  if (!second) {
    throw new Error("Missing second occurrence");
  }
  fireEvent.click(within(second).getByRole("button", { name: "Expand compartments" }));
  expect(onFold).toHaveBeenCalledExactlyOnceWith({ id: "second", collapsed: false });
  fireEvent.doubleClick(within(second).getByRole("link", { name: "motor" }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(data.ref);
  expect(view.getByRole("button", { name: "Collapse compartments" })).toBeTruthy();
});
