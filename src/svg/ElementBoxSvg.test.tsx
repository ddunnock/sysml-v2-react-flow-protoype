// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Exercise controlled rendering without a React Flow store or browser measurements. */

// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vite-plus/test";

import { layoutElement } from "#/model/measure.ts";
import { modelRef, type ElementBoxSpec } from "#/model/notation.ts";

import { ElementBoxSvg } from "./ElementBoxSvg.tsx";

afterEach(cleanup);
function example(): ElementBoxSpec {
  return {
    keyword: "part",
    name: "motor",
    ref: modelRef("m"),
    compartments: [
      { title: "attributes", items: [{ kw: "attribute", text: "speed", ref: modelRef("f") }] },
    ],
    ports: [{ id: "out", side: "E", ref: modelRef("p") }],
  };
}
const measure = (text: string): number => text.length * 7;
it("renders referenced content without inactive tab stops or controls", () => {
  const view = render(<ElementBoxSvg layout={layoutElement(example(), measure)} />);
  expect(view.getByRole("group", { name: "part motor" }).tagName.toLowerCase()).toBe("svg");
  expect(view.queryByRole("button")).toBeNull();
  expect(view.queryAllByRole("link")).toHaveLength(0);
  expect(view.container.querySelector("[tabindex]")).toBeNull();
});
it("requests a fold and waits for the host to supply a replacement layout", () => {
  const spec = example(),
    onToggle = vi.fn(),
    onNavigate = vi.fn();
  const view = render(
    <ElementBoxSvg
      layout={layoutElement(spec, measure)}
      onNavigate={onNavigate}
      onToggleCompartments={onToggle}
    />,
  );
  fireEvent.click(view.getByRole("button", { name: "Collapse compartments" }));
  expect(onToggle).toHaveBeenCalledExactlyOnceWith({ collapsed: true });
  expect(view.getByRole("link", { name: "attribute speed" })).toBeTruthy();
  view.rerender(
    <ElementBoxSvg
      layout={layoutElement(spec, measure, { collapsed: true })}
      onNavigate={onNavigate}
      onToggleCompartments={onToggle}
    />,
  );
  expect(view.queryByRole("link", { name: "attribute speed" })).toBeNull();
  expect(view.getByRole("button", { name: "Expand compartments" })).toBeTruthy();
  expect(onNavigate).not.toHaveBeenCalled();
});
it.each([
  ["motor", "m"],
  ["out", "p"],
  ["attribute speed", "f"],
])("routes %s to the host", (name, ref) => {
  const onNavigate = vi.fn();
  const view = render(
    <ElementBoxSvg layout={layoutElement(example(), measure)} onNavigate={onNavigate} />,
  );
  fireEvent.keyDown(view.getByRole("link", { name }), { key: "Enter" });
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(ref);
});
