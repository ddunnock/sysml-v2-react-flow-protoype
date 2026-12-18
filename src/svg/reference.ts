// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Optional navigation keeps static SVG free of active controls. */

import type { MouseEvent, KeyboardEvent } from "react";

import type { Navigate } from "#/model/interaction.ts";
import type { ModelRef } from "#/model/notation.ts";

/** Leave plain clicks to React Flow selection. Keyboard users can activate a focused reference. */
export function referenceProps(
  navigate: Navigate | undefined,
  ref: ModelRef | undefined,
  label: string,
):
  | Readonly<{
      role: "link";
      tabIndex: 0;
      "aria-label": string;
      onClick: (event: MouseEvent) => void;
      onDoubleClick: (event: MouseEvent) => void;
      onKeyDown: (event: KeyboardEvent) => void;
    }>
  | undefined {
  if (!ref || !navigate) {
    return undefined;
  }
  const activate = (event: MouseEvent | KeyboardEvent): void => {
    event.stopPropagation();
    navigate(ref);
  };
  return {
    role: "link",
    tabIndex: 0,
    "aria-label": label,
    onClick: (event) => {
      if (event.ctrlKey || event.metaKey) {
        activate(event);
      }
    },
    onDoubleClick: activate,
    onKeyDown: (event) => {
      if (event.key.startsWith("Arrow") || event.key === " ") {
        event.stopPropagation();
      }
      if (event.key === "Enter") {
        event.preventDefault();
        activate(event);
      }
    },
  };
}
