// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Scoped paint tokens shared by HTML hosts and standalone SVG documents. */

import type { CSSProperties } from "react";

import { elementFamilies, type ElementFamily } from "#/model/notation.ts";

/** Each name maps to the CSS custom property --sysml-<name>. */
export const colorRoles = [
  "background",
  "paper",
  "ink",
  "muted",
  "edge",
  "outline",
  "keyword",
  "header",
  "separator",
  "selection",
  "success",
  "warning",
  "error",
] as const;

type ColorRole = (typeof colorRoles)[number];
type Family = ElementFamily | "package";
type FamilyColors = Readonly<{ accent?: string; header?: string }>;

/** Override only the colors that differ from the chosen palette and mode. */
export type NotationTheme = Readonly<{
  palette?: "standard" | "family";
  mode?: "light" | "dark";
  colors?: Readonly<Partial<Record<ColorRole, string>>>;
  families?: Readonly<Partial<Record<Family, FamilyColors>>>;
}>;

type Variable = `--sysml-${ColorRole | `${Family}-${keyof FamilyColors}`}`;
type Variables = Partial<Record<Variable, string>>;

/** Spread onto the HTML or SVG ancestor that owns a diagram. */
export type NotationThemeProps = Readonly<{
  className: string;
  style: Readonly<CSSProperties & Variables>;
}>;

/** Resolve overrides without a DOM, React context, or changes to measured geometry. */
export function notationTheme(theme: NotationTheme = {}): NotationThemeProps {
  const style: Variables = {};
  for (const role of colorRoles) {
    const color = theme.colors?.[role];
    if (color !== undefined) {
      style[`--sysml-${role}`] = color;
    }
  }
  for (const family of [...elementFamilies, "other", "package"] as const) {
    const colors = theme.families?.[family];
    if (colors?.accent !== undefined) {
      style[`--sysml-${family}-accent`] = colors.accent;
    }
    if (colors?.header !== undefined) {
      style[`--sysml-${family}-header`] = colors.header;
    }
  }
  const palette = theme.palette === "family" ? "family-colors" : "plain";
  return { className: "sysml-notation " + palette + (theme.mode === "dark" ? " dark" : ""), style };
}
