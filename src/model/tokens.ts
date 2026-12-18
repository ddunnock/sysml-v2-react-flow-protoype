// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Geometry shared by RG-1 measurement, RG-9 SVG and attachment layout. */
export const geometry = {
  stroke: 1.5,
  selectedStroke: 2.5,
  padding: 12,
  minWidth: 80,
  maxWidth: 240,
  minHeight: 40,
  footer: 16,
  port: 18,
  radius: 8,
  badgeInset: 9,
  badgeGap: 4,
  keywordBaseline: 18,
  nameBaseline: 36,
  nameStep: 19,
  headerBase: 31,
  rowStep: 17,
  titleHeight: 15,
  rowBaseline: 15,
  titleBaseline: 14,
  compartmentPadding: 11,
  tabHeight: 24,
  tabSlope: 12,
  tabInset: 10,
  tabBaseline: 17,
  bodyBaseline: 44,
  packageMinHeight: 68,
  aliasHeight: 17,
} as const;

/** These SVG attributes also determine the canvas font string. */
export const typography = {
  keyword: { fontSize: 11, fontWeight: 400 },
  name: { fontSize: 13, fontWeight: 700 },
  title: { fontSize: 10.5, fontStyle: "italic", fontWeight: 400 },
  badge: { fontSize: 10.5, fontWeight: 600 },
  item: { fontSize: 12, fontWeight: 400 },
  featureKeyword: { fontSize: 12, fontWeight: 700 },
  tab: { fontSize: 14, fontWeight: 700 },
  alias: { fontSize: 12, fontWeight: 600 },
  port: { fontSize: 10, fontWeight: 400 },
  relationshipKeyword: { fontSize: 11, fontStyle: "italic", fontWeight: 400 },
} as const;
export const FONT = "Arial, Helvetica, sans-serif";

/** Convert the same face used by SVG to a Canvas font descriptor. */
export function fontFor(role: keyof typeof typography): string {
  const face = typography[role];
  return (
    ("fontStyle" in face ? face.fontStyle + " " : "") +
    face.fontWeight +
    " " +
    face.fontSize +
    "px " +
    FONT
  );
}
