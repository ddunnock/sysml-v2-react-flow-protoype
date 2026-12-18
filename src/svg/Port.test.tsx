// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Checks navigation without mounting a full React Flow canvas. */

// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";

import { layoutPort } from "#/model/anchors.ts";
import { modelRef } from "#/model/notation.ts";

import { Port } from "./Port.tsx";

afterEach(cleanup);
it.each(["Enter", "Ctrl", "Meta", "double"])("navigates by opaque identity on %s", (gesture) => {
  const navigate = vi.fn();
  const ref = modelRef("port-42");
  const view = render(
    <svg>
      <Port
        layout={layoutPort(
          { id: "hv", side: "E", name: "Output", ref },
          { width: 100, height: 100 },
        )}
        onNavigate={navigate}
      />
    </svg>,
  );
  const link = view.getByRole("link", { name: "Output" });
  fireEvent.click(link);
  expect(navigate).not.toHaveBeenCalled();
  if (gesture === "Enter") {
    fireEvent.keyDown(link, { key: gesture });
  } else if (gesture === "double") {
    fireEvent.doubleClick(link);
  } else {
    fireEvent.click(link, { ctrlKey: gesture === "Ctrl", metaKey: gesture === "Meta" });
  }
  expect(navigate).toHaveBeenCalledExactlyOnceWith(ref);
});
