// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Check the public palette contract independently of the DOM and stylesheet cascade. */

import { readFileSync } from "node:fs";

import { elementFamilies } from "sysml-v2-react-flow-prototype/model";
import { colorRoles, notationTheme, type NotationTheme } from "sysml-v2-react-flow-prototype/theme";
import { expect, expectTypeOf, it } from "vite-plus/test";

it("defaults to Standard and keeps each host's overrides independent", () => {
  const theme: NotationTheme = {
    palette: "family",
    mode: "dark",
    colors: { edge: "var(--wire)" },
    families: { part: { accent: "#00f" }, package: { header: "#444" } },
  };
  expect(notationTheme(theme)).toEqual({
    className: "sysml-notation family-colors dark",
    style: {
      "--sysml-edge": "var(--wire)",
      "--sysml-part-accent": "#00f",
      "--sysml-package-header": "#444",
    },
  });
  expect(notationTheme()).toEqual({ className: "sysml-notation plain", style: {} });
  expectTypeOf<"fontSize" | "padding">().not.toExtend<keyof NonNullable<NotationTheme["colors"]>>();
});

it("supplies CSS tokens for every public role and family", () => {
  const css = readFileSync(
    new URL(import.meta.resolve("sysml-v2-react-flow-prototype/styles.css")),
    "utf8",
  );
  for (const role of colorRoles) {
    expect(css).toContain("--sysml-" + role + ":");
    expect(notationTheme({ colors: { [role]: "red" } }).style).toEqual({
      ["--sysml-" + role]: "red",
    });
  }
  for (const name of [...elementFamilies, "other", "package"]) {
    expect(css).toContain('data-family="' + name + '"');
    expect(
      notationTheme({ families: { [name]: { accent: "red", header: "blue" } } }).style,
    ).toEqual({
      ["--sysml-" + name + "-accent"]: "red",
      ["--sysml-" + name + "-header"]: "blue",
    });
  }
});
