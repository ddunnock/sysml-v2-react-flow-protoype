// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Keep publication settings local to a single snapshot of the editor. */
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import { pngBlob, rasterSize, svgBlob } from "sysml-v2-react-flow-prototype/browser/export";
import type { PageOptions, Publication } from "sysml-v2-react-flow-prototype/publication";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";

import { download } from "./download.ts";
import { PrintPages } from "./PrintPages.tsx";

type Props = Readonly<{ publication: Publication; name: string; close: () => void }>;
const papers = ["A4", "A3", "Letter", "Tabloid"] as const;
function Settings({
  options,
  update,
}: Readonly<{ options: PageOptions; update: (v: PageOptions) => void }>): JSX.Element {
  return (
    <fieldset>
      <legend>Print layout</legend>
      <div className="tool-pair">
        <label>
          Paper
          <select
            value={options.paper}
            onChange={(e) =>
              update({ ...options, paper: papers.find((p) => p === e.target.value) ?? "A4" })
            }
          >
            {papers.map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <label>
          Orientation
          <select
            value={options.orientation}
            onChange={(e) =>
              update({
                ...options,
                orientation: e.target.value === "landscape" ? "landscape" : "portrait",
              })
            }
          >
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
        </label>
        <label>
          Layout
          <select
            value={options.layout}
            onChange={(e) =>
              update({ ...options, layout: e.target.value === "tile" ? "tile" : "fit" })
            }
          >
            <option value="fit">Fit to page</option>
            <option value="tile">Tile at 100%</option>
          </select>
        </label>
        <label>
          Margin
          <select
            value={options.marginMm}
            onChange={(e) => update({ ...options, marginMm: Number(e.target.value) })}
          >
            {[5, 10, 15, 20, 25].map((n) => (
              <option key={n} value={n}>
                {n} mm
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="grid-toggle">
        <input
          type="checkbox"
          checked={options.caption}
          onChange={(e) => update({ ...options, caption: e.target.checked })}
        />
        Title and page numbers
      </label>
    </fieldset>
  );
}
type Source = Readonly<{ svg: SVGSVGElement; url: string }>;
function pngSize(publication: Publication, scale: number): string {
  try {
    const { width, height } = rasterSize(publication.bounds, scale);
    return width + " × " + height + " px";
  } catch {
    return "Too large for PNG";
  }
}
function Downloads({
  publication,
  name,
  source,
}: Readonly<{ publication: Publication; name: string; source: Source }>): JSX.Element {
  const [scale, setScale] = useState(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(format: "svg" | "png"): Promise<void> {
    setBusy(true);
    try {
      const file = format === "svg" ? svgBlob(source.svg) : await pngBlob(source.svg, scale);
      download(file, name + "." + format);
      setMessage(format.toUpperCase() + " export ready.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset>
      <legend>Image files</legend>
      <label>
        PNG scale
        <select value={scale} onChange={(e) => setScale(Number(e.target.value))}>
          {[0.5, 1, 2, 3, 4].map((n) => (
            <option value={n} key={n}>
              {n}× · {pngSize(publication, n)}
            </option>
          ))}
        </select>
      </label>
      <div className="tool-pair">
        <button type="button" disabled={busy} onClick={() => void save("svg")}>
          Export SVG
        </button>
        <button type="button" disabled={busy} onClick={() => void save("png")}>
          Export PNG
        </button>
      </div>
      <output>{message}</output>
    </fieldset>
  );
}
export function PublishDialog({ publication, name, close }: Props): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const [options, update] = useState<PageOptions>({
    paper: "A4",
    orientation: "landscape",
    layout: "fit",
    marginMm: 10,
    caption: true,
  });
  const [mode, setMode] = useState(publication.mode);
  const [source, setSource] = useState<Source>();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const capture = useCallback((wrapper: HTMLDivElement | null) => {
    const svg = wrapper?.querySelector("svg");
    if (!svg) {
      return undefined;
    }
    const url = URL.createObjectURL(svgBlob(svg));
    setSource({ svg, url });
    return () => URL.revokeObjectURL(url);
  }, []);
  const artwork = useMemo(
    () => (
      <div key={mode} hidden ref={capture}>
        <DiagramSvg publication={publication} theme={{ mode }} />
      </div>
    ),
    [capture, publication, mode],
  );
  return (
    <dialog
      ref={dialog}
      className="file-dialog publish-dialog"
      aria-label="Publish diagram"
      onClose={close}
    >
      <div className="publish-heading">
        <div>
          <div className="eyebrow">Publish diagram</div>
          <h2>{publication.title}</h2>
        </div>
        <button type="button" onClick={() => dialog.current?.close()}>
          Close preview
        </button>
      </div>
      {artwork}
      <div className="publish-body">
        <div>
          <label>
            Appearance
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value === "dark" ? "dark" : "light")}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          {source && <Downloads publication={publication} name={name} source={source} />}
          <Settings options={options} update={update} />
        </div>
        {source && (
          <PrintPages
            key={JSON.stringify(options)}
            publication={publication}
            options={options}
            url={source.url}
          />
        )}
      </div>
      <p>
        Image files contain the complete diagram. For PDF, select Save as PDF in the print dialog.
        Use the paper size shown above and 100% scale.
      </p>
    </dialog>
  );
}
