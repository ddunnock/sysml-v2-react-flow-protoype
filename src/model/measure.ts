// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Computes RG-1 node layout from injected text metrics without a DOM. */

import { layoutAttachments } from "./anchors.ts";
import type { ElementView } from "./interaction.ts";
import { keyed } from "./keys.ts";
import type {
  Badge,
  ElementBoxLayout,
  FeatureLayout,
  FoldLayout,
  CompartmentLayout,
  PackageLayout,
  TextLayout,
  Size,
} from "./node-layout.ts";
import { elementFamilies } from "./notation.ts";
import type {
  Point,
  ElementFamily,
  Badges,
  Compartment,
  ElementBoxSpec,
  ElementKind,
  FeatureItem,
  PackageSpec,
} from "./notation.ts";
import { geometry as tokens, fontFor } from "./tokens.ts";

/** Inject browser or deterministic test metrics in SVG units. */
export type Measure = (text: string, options: Readonly<{ font: string }>) => number;

function diagnosticBadge(badges?: Badges): Badge | undefined {
  const errors = Math.max(0, Math.floor(badges?.diagnostics?.errors ?? 0));
  const warnings = Math.max(0, Math.floor(badges?.diagnostics?.warnings ?? 0));
  if (errors || warnings) {
    const count = errors || warnings;
    return {
      glyph: (errors ? "×" : "⚠") + (count > 9 ? "9+" : count),
      tone: errors ? "bad" : "warn",
      title: count + (errors ? " errors" : " warnings"),
    };
  }
  return undefined;
}

/** Show only the worst diagnostic severity and cap visible counts. */
export function resolveBadges(badges?: Badges): Badge[] {
  const result: Badge[] = [];
  const semantic = badges?.semantic;
  if (semantic) {
    result.push({
      glyph: { abstract: "A", variation: "V", redefinition: "R" }[semantic],
      tone: "dim",
      title: semantic,
    });
  }
  const diagnostic = diagnosticBadge(badges);
  if (diagnostic) {
    result.push(diagnostic);
  }
  const verification = badges?.verification;
  if (verification) {
    result.push({
      glyph: { pass: "✓", fail: "✗", unverified: "○" }[verification],
      tone: verification === "pass" ? "good" : verification === "fail" ? "bad" : "dim",
      title: verification,
    });
  }
  return result;
}

/** Use keyword inference only when no explicit kind was supplied. */
export function classify(spec: ElementBoxSpec): ElementKind {
  return spec.kind ?? (/\bdef\s*$/.test(spec.keyword) ? "definition" : "usage");
}

/** Use the same feature text for measurement and inspection. */
export function itemText(item: FeatureItem): string {
  return typeof item === "string" ? item : [item.kw, item.text].filter(Boolean).join(" ");
}

type TextMetrics = Readonly<{ width: number; font: string; measure: Measure }>;

/** Keep code points intact when reserving space for an ellipsis. */
export function truncate(text: string, { width, font, measure }: TextMetrics): string {
  if (measure(text, { font }) <= width) {
    return text;
  }
  const chars = Array.from(text);
  let length = 0,
    upper = chars.length;
  while (length < upper) {
    const mid = Math.ceil((length + upper) / 2);
    if (measure(chars.slice(0, mid).join("") + "…", { font }) <= width) {
      length = mid;
    } else {
      upper = mid - 1;
    }
  }
  return chars.slice(0, length).join("") + "…";
}

function wrapName(text: string, { width, measure, font }: TextMetrics): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && measure(next, { font }) > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) {
    lines.push(line);
  }
  if (lines.length > 3) {
    lines.splice(2, lines.length - 2, lines.slice(2).join(" "));
  }
  return lines.map((value) => truncate(value, { width, font, measure }));
}

const INSET = 2 * tokens.padding;
function prefix(text: string): string {
  const chars = Array.from(text);
  return chars.length > 8 ? chars.slice(0, 8).join("") + "…" : text;
}

function boldPrefix(text: string, item: FeatureItem): string {
  const kw = typeof item === "string" ? undefined : item.kw;
  if (!kw) {
    return "";
  }
  if (text.startsWith(kw)) {
    return kw;
  }
  return text.endsWith("…") && kw.startsWith(text.slice(0, -1)) ? text.slice(0, -1) : "";
}

function featureMetrics(item: FeatureItem, measure: Measure): Measure {
  if (typeof item === "string" || !item.kw) {
    return measure;
  }
  return (text, options) => {
    const bold = boldPrefix(text, item);
    return (
      measure(bold, { font: fontFor("featureKeyword") }) + measure(text.slice(bold.length), options)
    );
  };
}

function featureLine(
  item: FeatureItem,
  { width, y, key }: Readonly<{ width: number; y: number; key: string }>,
  measure: Measure,
): FeatureLayout {
  const full = itemText(item);
  const text = truncate(full, {
    width: width - INSET,
    font: fontFor("item"),
    measure: featureMetrics(item, measure),
  });

  return {
    key,
    x: tokens.padding,
    y,
    full,
    text,
    bold: boldPrefix(text, item),
    ref: typeof item === "string" ? undefined : item.ref,
  };
}

function compartmentsLayout(
  comps: readonly Compartment[],
  { width, start }: Readonly<{ width: number; start: number }>,
  measure: Measure,
): Readonly<{ rows: readonly CompartmentLayout[]; end: number }> {
  let y = start;
  const rows = keyed(comps, (c) => c.title ?? "members").map(({ key, value: c }, i) => {
    const separator = i ? y : null;
    const title = c.title
      ? {
          key,
          x: width / 2,
          y: y + tokens.titleBaseline,
          text: truncate(c.title, { width: width - INSET, font: fontFor("title"), measure }),
        }
      : null;
    if (title) {
      y += tokens.titleHeight;
    }
    const items = keyed(c.items, (v) => (typeof v === "string" ? v : (v.ref ?? itemText(v)))).map(
      ({ value, key: itemKey }, j) =>
        featureLine(
          value,
          { width, y: y + tokens.rowBaseline + j * tokens.rowStep, key: itemKey },
          measure,
        ),
    );
    y += tokens.compartmentPadding + tokens.rowStep * items.length;
    return { key, title, separator, items };
  });
  return { rows, end: y };
}

function contentWidth(
  comps: readonly Compartment[],
  measure: Measure,
): Readonly<{ minimum: number; natural: number }> {
  let minimum = 0,
    natural = 0;
  for (const c of comps) {
    if (c.title) {
      natural = Math.max(natural, measure(c.title, { font: fontFor("title") }));
    }
    for (const item of c.items) {
      const full = itemText(item),
        metrics = featureMetrics(item, measure);
      minimum = Math.max(minimum, metrics(prefix(full), { font: fontFor("item") }));
      natural = Math.max(natural, metrics(full, { font: fontFor("item") }));
    }
  }
  return { minimum: minimum + INSET, natural: natural + INSET };
}

function linesAt(lines: readonly string[], origin: Point): readonly TextLayout[] {
  return keyed(lines, (line) => line).map(({ key, value }, i) => ({
    key,
    text: value,
    x: origin.x,
    y: origin.y + i * tokens.nameStep,
  }));
}

function familyFor(spec: ElementBoxSpec): ElementFamily {
  if (spec.family) {
    return spec.family;
  }
  for (const word of spec.keyword.split(/\W+/)) {
    const match = elementFamilies.find((f) => f === word);
    if (match) {
      return match;
    }
  }
  return "other";
}

/** Reserve the same footer when the compartments are folded. */
export function layoutFold({ width, height }: Size, radius: number, view: ElementView): FoldLayout {
  const collapsed = view.collapsed ?? false;
  return {
    width,
    radius: Math.min(radius, 4),
    collapsed,
    y: height - tokens.footer,
    chevron: collapsed
      ? `M ${width / 2 - 5} ${height - 10} l 5 5 5 -5`
      : `M ${width / 2 - 5} ${height - 6} l 5 -5 5 5`,
  };
}

function elementHeader(
  spec: ElementBoxSpec,
  comps: readonly Compartment[],
  measure: Measure,
): Pick<ElementBoxLayout, "width" | "nameLines" | "headerHeight" | "badges" | "keyword"> {
  const content = contentWidth(comps, measure);
  let badgeWidth = 0;
  const slots = resolveBadges(spec.badges)
    .toReversed()
    .map((badge) => {
      const offset = badgeWidth;
      badgeWidth += measure(badge.glyph, { font: fontFor("badge") }) + tokens.badgeGap;
      return { badge, offset };
    });
  const text = "«" + spec.keyword + "»";
  const font = fontFor("name");
  const natural = Math.max(content.natural, measure(spec.name, { font }) + INSET);
  const width = Math.ceil(
    Math.max(
      tokens.minWidth,
      spec.container?.minWidth ?? 0,
      measure(text, { font: fontFor("keyword") }) + INSET + badgeWidth,
      measure(prefix(spec.name), { font }) + INSET,
      content.minimum,
      Math.min(spec.maxWidth ?? tokens.maxWidth, natural),
    ),
  );
  const nameLines = linesAt(wrapName(spec.name, { width: width - INSET, measure, font }), {
    x: width / 2,
    y: tokens.nameBaseline,
  });
  const headerHeight = Math.max(
    tokens.minHeight,
    tokens.headerBase + nameLines.length * tokens.nameStep,
  );
  const badges = slots.map(({ badge, offset }) => ({
    ...badge,
    x: width - tokens.badgeInset - offset,
    y: tokens.keywordBaseline,
  }));
  return {
    width,
    headerHeight,
    badges,
    nameLines,
    keyword: { text, x: (width - badgeWidth) / 2, y: tokens.keywordBaseline },
  };
}

function containerHeight(container: NonNullable<ElementBoxSpec["container"]>, end: number): number {
  const { minHeight = 0, padding = 24 } = container;
  return Math.max(minHeight, end + tokens.footer + 2 * padding);
}

/** Measure expanded content even when folded to preserve width and local port coordinates. */
export function layoutElement(
  spec: ElementBoxSpec,
  measure: Measure,
  view: ElementView = {},
): ElementBoxLayout {
  const comps = (spec.compartments ?? []).filter((c) => c.items.length);
  if (
    spec.container &&
    Object.values(spec.container).some((value) => !Number.isFinite(value) || value < 0)
  ) {
    throw new RangeError("Container dimensions and padding must be finite and nonnegative");
  }
  const header = elementHeader(spec, comps, measure);
  const { rows, end } = compartmentsLayout(
    view.collapsed ? [] : comps,
    { width: header.width, start: header.headerHeight },
    measure,
  );
  const foldable = !!spec.container || comps.length > 0;
  const open = !!spec.container && !view.collapsed;
  const height = open ? containerHeight(spec.container, end) : end + (foldable ? tokens.footer : 0);
  const size = { width: header.width, height: Math.ceil(height) };
  const kind = classify(spec),
    radius = kind === "definition" ? 0 : tokens.radius;
  return {
    ...header,
    ...size,
    ...layoutAttachments(spec.ports, size, open),
    ...(open && { interiorY: end }),
    kind,
    radius,
    family: familyFor(spec),
    ...(spec.reference && { reference: true }),
    title: spec.keyword + " " + spec.name,
    name: spec.name,
    ref: spec.ref,
    rows,
    footer: foldable ? layoutFold(size, radius, view) : null,
  };
}

function packageHeader(
  spec: PackageSpec,
  comps: readonly Compartment[],
  measure: Measure,
): Pick<PackageLayout, "width" | "headerHeight" | "nameLines" | "placement" | "keyword" | "alias"> &
  Readonly<{ tabWidth: number }> {
  const placement = spec.namePlacement ?? (spec.frame || comps.length ? "tab" : "body");
  const content = contentWidth(comps, measure),
    font = fontFor("tab");
  const nameWidth = measure(spec.name, { font });
  const keywordText = spec.keyword ? "«" + spec.keyword + "»" : "",
    aliasText = spec.forTarget ? "for " + spec.forTarget : "";
  const min = Math.max(
    tokens.minWidth,
    spec.minWidth ?? 0,
    content.minimum,
    measure(keywordText, { font: fontFor("keyword") }) + INSET,
    measure(aliasText, { font: fontFor("alias") }) + INSET,
  );
  const width = Math.ceil(
    Math.max(
      min,
      Math.min(
        spec.maxWidth ?? tokens.maxWidth,
        Math.max(nameWidth + INSET, content.natural) + (placement === "tab" ? tokens.tabSlope : 0),
      ),
    ),
  );
  const tabWidth = Math.min(
    width - 8,
    Math.max(64, placement === "tab" ? nameWidth + 32 : Math.ceil(width * 0.3)),
  );
  if (placement === "tab") {
    return {
      placement,
      width,
      tabWidth,
      headerHeight: tokens.tabHeight,
      nameLines: linesAt([truncate(spec.name, { width: tabWidth - 25, font, measure })], {
        x: tokens.tabInset,
        y: tokens.tabBaseline,
      }),
      keyword: null,
      alias: null,
    };
  }
  return {
    width,
    tabWidth,
    placement,
    ...bodyLabels({ name: spec.name, keywordText, aliasText }, width, measure),
  };
}

function bodyLabels(
  {
    name,
    keywordText,
    aliasText,
  }: Readonly<{ name: string; keywordText: string; aliasText: string }>,
  width: number,
  measure: Measure,
): Pick<PackageLayout, "nameLines" | "keyword" | "alias" | "headerHeight"> {
  const x = width / 2;
  const keyword = keywordText
    ? { key: "keyword", x, y: tokens.bodyBaseline - 3, text: keywordText }
    : null;
  const y = tokens.bodyBaseline + (keyword ? tokens.titleHeight : 0);
  const nameLines = linesAt(
    wrapName(name, { width: width - INSET, font: fontFor("tab"), measure }),
    { x, y },
  );
  const bottom = y + nameLines.length * tokens.nameStep;
  const alias = aliasText ? { key: "alias", x, y: bottom, text: aliasText } : null;
  return { nameLines, keyword, alias, headerHeight: bottom - 6 + (alias ? tokens.aliasHeight : 0) };
}

/** Empty compartments have no effect on package size or name placement. */
export function layoutPackage(spec: PackageSpec, measure: Measure): PackageLayout {
  const comps = (spec.compartments ?? []).filter((c) => c.items.length);
  const { tabWidth, ...header } = packageHeader(spec, comps, measure);
  const { rows, end } = compartmentsLayout(
    comps,
    { width: header.width, start: header.headerHeight },
    measure,
  );
  const size = {
    width: header.width,
    height: Math.ceil(Math.max(tokens.packageMinHeight, spec.minHeight ?? 0, end)),
  };
  const d = tokens.stroke / 2,
    t = tokens.tabHeight;
  const tab = `M ${d} ${t} V ${d} H ${tabWidth - tokens.tabSlope} L ${tabWidth} ${t}`;
  return {
    ...header,
    ...size,
    ...layoutAttachments(spec.ports, size, spec.frame),
    name: spec.name,
    ref: spec.ref,
    rows,
    frame: spec.frame ?? false,
    dashed: spec.dashed ?? false,
    tab: tab + " Z",
    outline: tab + ` H ${size.width - d} V ${size.height - d} H ${d} Z`,
  };
}
