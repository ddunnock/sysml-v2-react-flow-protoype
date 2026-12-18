// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Checks sizing and folding independently of browser fonts. */

import assert from "node:assert/strict";

import { test } from "vite-plus/test";

import { classify, layoutElement, layoutPackage, resolveBadges, truncate } from "./measure.ts";

const measure = (text: string): number => Array.from(text).length * 7;

test("definition and usage corners; override wins", () => {
  assert.equal(classify({ keyword: "part def", name: "Motor" }), "definition");
  assert.equal(layoutElement({ keyword: "part def", name: "Motor" }, measure).radius, 0);
  assert.equal(layoutElement({ keyword: "part", name: "motor" }, measure).radius, 8);
  assert.equal(classify({ keyword: "part def", kind: "usage", name: "Motor" }), "usage");
});
test("fold retains width and header, removes compartment rows and preserves footer", () => {
  const data = {
    keyword: "part",
    name: "motor",
    compartments: [{ title: "attributes", items: ["peakPower = kW(250)", "speed = rpm(18000)"] }],
  };
  const full = layoutElement(data, measure),
    collapsed = layoutElement(data, measure, { collapsed: true });
  assert.equal(full.width, collapsed.width);
  assert.equal(full.headerHeight, collapsed.headerHeight);
  assert.equal(collapsed.height, collapsed.headerHeight + 16);
  assert.equal(collapsed.rows.length, 0);
  assert.ok(full.height > collapsed.height);
});
test("badges use fixed slot order, worst diagnostic severity, capped count", () => {
  const badges = resolveBadges({
    semantic: "abstract",
    diagnostics: { errors: 11, warnings: 4 },
    verification: "pass",
  });
  assert.deepEqual(
    badges.map((b) => b.glyph),
    ["A", "×9+", "✓"],
  );
  assert.equal(badges[1]?.tone, "bad");
});
test("frame honors minimum size and imported package defaults", () => {
  const frame = layoutPackage(
    { name: "Propulsion", frame: true, minWidth: 700, minHeight: 400 },
    measure,
  );
  assert.equal(frame.placement, "tab");
  assert.equal(frame.width, 700);
  assert.equal(frame.height, 400);
  assert.equal(layoutPackage({ name: "Shared", dashed: true }, measure).placement, "body");
});
test("truncation preserves Unicode codepoints and yields ellipsis", () => {
  assert.equal(truncate("😀abcdef", { width: 21, font: "400 12px Arial", measure }), "😀a…");
});

test("ignores empty package compartments for placement and width", () => {
  const plain = layoutPackage({ name: "P" }, measure);
  assert.deepEqual(
    layoutPackage(
      {
        name: "P",
        compartments: [{ title: "Unused header that would otherwise stretch the tab", items: [] }],
      },
      measure,
    ),
    plain,
  );
});
test("prefers explicit family and kind over inferred presentation", () => {
  const spec = { name: "motor", keyword: "abstract part def" };
  assert.equal(layoutElement(spec, measure).family, "part");
  const explicit = layoutElement({ ...spec, family: "action", kind: "usage" }, measure);
  assert.equal(explicit.family, "action");
  assert.equal(explicit.radius, 8);
});
test("measures badge and keyword runs with the weights used for paint", () => {
  const calls: string[] = [];
  const layout = layoutElement(
    {
      name: "motor",
      keyword: "part",
      badges: { semantic: "abstract" },
      compartments: [{ items: [{ kw: "attribute", text: "speed = 1" }] }],
    },
    (text, { font }) => {
      calls.push(text + "|" + font);
      return text.length * (font.startsWith("700") ? 10 : 5);
    },
  );
  assert.ok(calls.some((value) => value.startsWith("A|600 10.5px ")));
  assert.ok(calls.some((value) => value.startsWith("attribute|700 12px ")));
  assert.equal(layout.width, 9 * 10 + 10 * 5 + 24);
});
test("folding recalculates the outer port face from the new bounds", () => {
  const spec = {
    name: "A",
    keyword: "part",
    ports: [{ id: "out", side: "S" }],
    compartments: [{ items: ["prop"] }],
  } as const;
  const open = layoutElement(spec, measure);
  const folded = layoutElement(spec, measure, { collapsed: true });
  assert.equal(open.anchors.at(-1)?.at.y, open.height + 9);
  assert.equal(folded.anchors.at(-1)?.at.y, folded.height + 9);
  assert.equal(folded.ports[0]?.at.y, folded.height);
  assert.ok(folded.height < open.height);
});

test("truncate uses a bounded number of width checks for long Unicode labels", () => {
  let calls = 0;
  const label = truncate("😀".repeat(100000), {
    width: 28,
    font: "400 12px Arial",
    measure: (text) => {
      calls++;
      return measure(text);
    },
  });
  assert.equal(label, "😀😀😀…");
  assert.ok(calls <= 20);
});
