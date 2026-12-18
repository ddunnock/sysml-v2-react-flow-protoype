// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Immutable node drawing records shared by layout engines, SVG, and React Flow. */

import type { Attachments } from "./anchors.ts";
import type { ModelRef, Point, ElementKind, ElementFamily } from "./notation.ts";

/** Visible glyph and the full description for its tooltip. */
export type Badge = Readonly<{
  glyph: string;
  tone: "good" | "warn" | "bad" | "dim";
  title: string;
}>;

/** Text, including clipping decisions, is resolved before SVG rendering. */
export type TextLayout = Point & Readonly<{ key: string; text: string }>;

/** A clipped line retains its source text and navigation target. */
export type FeatureLayout = TextLayout &
  Readonly<{ full: string; bold: string; ref: ModelRef | undefined }>;
/** Local baselines and separators for the shared compartment primitive. */
export type CompartmentLayout = Readonly<{
  key: string;
  title: TextLayout | null;
  separator: number | null;
  items: readonly FeatureLayout[];
}>;

/** Local extents in SVG user units. */
export type Size = Readonly<{ width: number; height: number }>;

/** Common shape for the canvas adapter, including its attachment coordinates. */
export type NodeLayout = Size &
  Attachments &
  Readonly<{
    ref: ModelRef | undefined;
    name: string;
    headerHeight: number;
    rows: readonly CompartmentLayout[];
    nameLines: readonly TextLayout[];
  }>;
/** Complete paint-independent input for one element occurrence. */
export type ElementBoxLayout = NodeLayout &
  Readonly<{
    title: string;
    kind: ElementKind;
    family: ElementFamily;
    reference?: boolean;
    /** Top of the open child area. Absent on leaves and folded boxes. */
    interiorY?: number;
    keyword: Point & Readonly<{ text: string }>;
    badges: readonly (Badge & Point)[];
    radius: number;
    footer: FoldLayout | null;
  }>;
/** Footer placement is independent of the host's ability to change it. */
export type FoldLayout = Readonly<{
  y: number;
  width: number;
  radius: number;
  collapsed: boolean;
  chevron: string;
}>;

/** The folder silhouette and text positions include the body or tab placement. */
export type PackageLayout = NodeLayout &
  Readonly<{
    outline: string;
    tab: string;
    placement: "body" | "tab";
    frame: boolean;
    dashed: boolean;
    keyword: TextLayout | null;
    alias: TextLayout | null;
  }>;
