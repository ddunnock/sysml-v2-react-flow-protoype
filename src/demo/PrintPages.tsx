// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Use one image resource and the same crop for preview and printed sheets. */
import { useState, type JSX } from "react";
import { createPortal } from "react-dom";
import {
  planPages,
  type PageOptions,
  type PagePlan,
  type Publication,
} from "sysml-v2-react-flow-prototype/publication";

type SheetProps = Readonly<{ plan: PagePlan; url: string; title: string; index: number }>;
function percent(value: number, extent: number): string {
  return (value / extent) * 100 + "%";
}
function Sheet({ plan, url, title, index }: SheetProps): JSX.Element {
  const { area, paper, artwork, columns, rows, caption } = plan;
  const col = index % columns,
    row = Math.floor(index / columns);
  const x = Math.max(0, (area.width - artwork.width) / 2) - col * area.width;
  const y = Math.max(0, (area.height - artwork.height) / 2) - row * area.height;
  return (
    <div className="publication-sheet" style={{ aspectRatio: paper.width + "/" + paper.height }}>
      <div
        className="sheet-window"
        style={{
          left: percent(area.x, paper.width),
          top: percent(area.y, paper.height),
          width: percent(area.width, paper.width),
          height: percent(area.height, paper.height),
        }}
      >
        <img
          alt={title}
          src={url}
          style={{
            left: percent(x, area.width),
            top: percent(y, area.height),
            width: percent(artwork.width, area.width),
            height: percent(artwork.height, area.height),
          }}
        />
      </div>
      {caption && (
        <div
          className="sheet-caption"
          style={{
            left: percent(area.x, paper.width),
            width: percent(area.width, paper.width),
            bottom: percent(area.y, paper.height),
            height: percent(7, paper.height),
            fontSize: 320 / paper.width + "cqw",
          }}
        >
          <strong>{title}</strong>
          <span>
            {index + 1} / {columns * rows}
          </span>
        </div>
      )}
    </div>
  );
}
type PrintProps = Readonly<{ publication: Publication; url: string; options: PageOptions }>;
function sheets(publication: Publication, options: PageOptions): PagePlan | string {
  try {
    return planPages(publication.bounds, options);
  } catch (reason) {
    return reason instanceof Error ? reason.message : "Invalid paper settings.";
  }
}
export function PrintPages({ publication, url, options }: PrintProps): JSX.Element {
  const [page, setPage] = useState(0);
  const plan = sheets(publication, options);
  if (typeof plan === "string") {
    return <p role="alert">{plan}</p>;
  }
  const count = plan.rows * plan.columns;
  const index = Math.min(page, count - 1);
  const props = { plan, url, title: publication.title };
  const size = plan.paper.width + "mm " + plan.paper.height + "mm";
  return (
    <div className="print-preview">
      <div className="sheet-background">
        <div style={{ width: "min(100%, " + (46 * plan.paper.width) / plan.paper.height + "vh)" }}>
          <Sheet {...props} index={index} />
        </div>
      </div>
      <div className="page-controls">
        <button type="button" disabled={!index} onClick={() => setPage(index - 1)}>
          Previous
        </button>
        <span aria-live="polite">
          Sheet {index + 1} of {count}
        </span>
        <button type="button" disabled={index + 1 >= count} onClick={() => setPage(index + 1)}>
          Next
        </button>
      </div>
      <button className="print-action" type="button" onClick={() => window.print()}>
        Print / Save as PDF
      </button>
      {createPortal(
        <div className="print-pages" aria-hidden="true">
          <style>{"@page { size: " + size + "; margin: 0; }"}</style>
          {Array.from({ length: count }, (_, i) => (
            <div
              className="print-slot"
              key={"sheet-" + (i + 1)}
              style={{ width: plan.paper.width + "mm", height: plan.paper.height - 1 + "mm" }}
            >
              <Sheet {...props} index={i} />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
