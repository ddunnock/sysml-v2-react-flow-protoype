// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Check port and side identities through the public edge and node APIs. */

import { it, expect } from "vite-plus/test";

import { layoutAttachments, sides } from "#/model/anchors.ts";

import { handleId } from "./anchors.ts";

it.each(sides)("distinguishes the %s boundary from a same-named port", (side) => {
  const { anchors } = layoutAttachments([{ id: side, side: "W" }], { width: 120, height: 80 });
  const ids = anchors.flatMap((a) => [
    handleId(a.attachment, "source"),
    handleId(a.attachment, "target"),
  ]);
  expect(new Set(ids).size).toBe(10);
  expect(ids).toContain(handleId({ side }, "source"));
  expect(ids).toContain(handleId({ port: side }, "source"));
  expect(anchors.at(-1)?.at).toEqual({ x: -9, y: 40 });
});
it("rejects repeated port IDs within a single occurrence", () => {
  expect(() =>
    layoutAttachments(
      [
        { id: "a", side: "N" },
        { id: "a", side: "S" },
      ],
      { width: 80, height: 80 },
    ),
  ).toThrow(/unique/);
});
