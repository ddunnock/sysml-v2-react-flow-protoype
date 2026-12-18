// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** View-local fold state and optional host actions. Only viewElementId mints ViewElementId. */

import type { ModelRef } from "./notation.ts";

/** Multiple occurrences of one model reference have distinct view identities. */
export type ViewElementId = string & { readonly __viewElementId: unique symbol };

/** Require the canvas to supply an actual occurrence ID. */
export function viewElementId(value: string): ViewElementId {
  if (!value.trim()) {
    throw new Error("Empty view element ID");
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- checked ViewElementId mint
  return value as ViewElementId;
}

/** Presentation belongs to a single occurrence, independent of semantic identity. */
export type ElementView = Readonly<{ collapsed?: boolean }>;

/** Hosts can accept or reject the requested state. */
export type FoldRequest = Readonly<{ id: ViewElementId; collapsed: boolean }>;

/** Omit navigation to render plain text, including feature and port labels. */
export type Navigate = (ref: ModelRef) => void;
