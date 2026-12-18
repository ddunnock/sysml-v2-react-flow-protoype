// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Checks fold control accessibility and gesture isolation. */

// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";

import { layoutFold } from "#/model/measure.ts";

import { FoldButton } from "./FoldButton.tsx";

afterEach(cleanup);
it.each(["Enter", " "])("expands on %s without triggering parent shortcuts", (key) => {
  const toggle = vi.fn(),
    parent = vi.fn();
  const view = render(
    <svg>
      <FoldButton
        layout={layoutFold({ width: 120, height: 80 }, 8, { collapsed: true })}
        onToggle={toggle}
      />
    </svg>,
  );
  view.container.ownerDocument.addEventListener("keydown", parent);
  const button = view.getByRole("button", { name: "Expand compartments" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  fireEvent.keyDown(button, { key });
  expect(toggle).toHaveBeenCalledOnce();
  view.container.ownerDocument.removeEventListener("keydown", parent);

  expect(parent).not.toHaveBeenCalled();
});
it("keeps collapse clicks out of node selection", () => {
  const toggle = vi.fn(),
    parent = vi.fn();
  const view = render(
    <svg>
      <FoldButton layout={layoutFold({ width: 120, height: 80 }, 0, {})} onToggle={toggle} />
    </svg>,
  );
  view.container.ownerDocument.addEventListener("click", parent);
  fireEvent.click(view.getByRole("button", { name: "Collapse compartments" }));
  expect(toggle).toHaveBeenCalledOnce();

  view.container.ownerDocument.removeEventListener("click", parent);
  expect(parent).not.toHaveBeenCalled();
});
