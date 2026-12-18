// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** View editing controls shared by every example. */
import { useState, useRef, useEffect, type JSX } from "react";
import type { ConnectorLayout } from "sysml-v2-react-flow-prototype/connectors";
import { insertBend } from "sysml-v2-react-flow-prototype/editing";
import type { DiagramEditor, LayoutEditor } from "sysml-v2-react-flow-prototype/flow/editor";
import type { ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";

import { withElkWorker } from "./elk-worker.ts";
import { bendCount } from "./route-metrics.ts";
type Tools = Readonly<{
  routes: ReadonlyMap<string, ConnectorLayout> | undefined;
  parallelSpacing: number;
  setParallelSpacing: (value: number) => void;
  editor: LayoutEditor;
  grid: number;
  setGrid: (step: number) => void;
  refit: () => void;
  down: boolean;
  setDown: (down: boolean) => void;
}>;
export function EditTools({
  parallelSpacing,
  setParallelSpacing,
  routes,
  editor,
  grid,
  setGrid,
  refit,
  down,
  setDown,
}: Tools): JSX.Element {
  const [elk, setElk] = useState(false);
  const [preserve, setPreserve] = useState(true);
  const [busy, setBusy] = useState(false);
  const [before, setBefore] = useState<number>();
  const [message, show] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function arrange(): Promise<void> {
    const direction = down ? "down" : "right";
    show("");
    setBefore(undefined);
    if (!elk) {
      editor.arrange(direction);
      refit();
      return;
    }
    const task = new AbortController();
    active.current = task;
    setBusy(true);
    try {
      const applied = await withElkWorker(
        (provider) =>
          editor.arrangeWith({ provider, direction, preserveBends: preserve, signal: task.signal }),
        task.signal,
      );
      if (applied) {
        refit();
        setBefore(bendCount(routes));
        show("ELK layout applied.");
      } else {
        show("Diagram changed. Arrange again.");
      }
    } catch {
      show(
        task.signal.aborted
          ? "Arrangement cancelled."
          : "ELK could not arrange this diagram. Try Native.",
      );
    } finally {
      active.current = null;
      setBusy(false);
    }
  }
  return (
    <section className="edit-tools" aria-label="Diagram layout">
      <div className="eyebrow">Layout</div>
      <div className="tool-pair layout-engine">
        <label htmlFor="engine">Layout engine</label>
        <select
          id="engine"
          value={elk ? "elk" : "native"}
          disabled={busy}
          onChange={(event) => {
            setElk(event.target.value === "elk");
            show("");
            setBefore(undefined);
          }}
        >
          <option value="native">Native</option>
          <option value="elk">ELK Layered</option>
        </select>
      </div>
      <div className="tool-pair">
        <select
          disabled={busy}
          aria-label="Layout direction"
          value={down ? "down" : "right"}
          onChange={(e) => setDown(e.target.value === "down")}
        >
          <option value="right">Left to right</option>
          <option value="down">Top to bottom</option>
        </select>
        <button
          type="button"
          className="arrange"
          title="Arrange visible siblings and reroute their connectors"
          onClick={() => {
            if (busy) {
              active.current?.abort();
            } else {
              void arrange();
            }
          }}
        >
          {busy ? "Cancel" : "Arrange"}
        </button>
      </div>
      {elk && (
        <label className="grid-toggle">
          <input
            type="checkbox"
            checked={preserve}
            disabled={busy}
            onChange={(event) => setPreserve(event.target.checked)}
          />{" "}
          Keep manual bends
        </label>
      )}
      {elk && (
        <output className="layout-status">
          {busy ? "Arranging with ELK…" : message}
          {before !== undefined && (
            <span>
              {" "}
              Bends before {before} · now {bendCount(routes)}
            </span>
          )}
        </output>
      )}
      <div className="lane-control">
        <label htmlFor="lane-spacing">Line spacing</label>
        <input
          id="lane-spacing"
          aria-valuetext={
            parallelSpacing
              ? parallelSpacing + (parallelSpacing === 1 ? " diagram unit" : " diagram units")
              : "Off"
          }
          type="range"
          min="0"
          max="64"
          step="1"
          value={parallelSpacing}
          onChange={(event) => setParallelSpacing(event.target.valueAsNumber)}
        />
        <span aria-hidden="true">{parallelSpacing || "Off"}</span>
      </div>
      <label className="grid-toggle">
        <input
          type="checkbox"
          checked={grid > 0}
          onChange={(e) => setGrid(e.target.checked ? 20 : 0)}
        />{" "}
        Snap to grid
      </label>
      <div className="tool-pair">
        <button
          type="button"
          disabled={!editor.canUndo}
          title="Undo (Ctrl or Cmd + Z)"
          onClick={editor.undo}
        >
          Undo
        </button>
        <button
          type="button"
          disabled={!editor.canRedo}
          title="Redo (Ctrl or Cmd + Shift + Z)"
          onClick={editor.redo}
        >
          Redo
        </button>
      </div>
    </section>
  );
}

type BendProps = Readonly<{
  editor: DiagramEditor;
  edge: ConnectorEdge;
  layout: ConnectorLayout | undefined;
}>;
export function BendTools({ editor, edge, layout }: BendProps): JSX.Element | null {
  if (!layout) {
    return null;
  }
  const count = edge.data?.waypoints?.length ?? 0;
  return (
    <section className="detail-group" aria-label="Connector bends">
      <h3>{count ? "Manual route · " + count : "Automatic route"}</h3>
      <div className="tool-pair">
        <button
          type="button"
          onClick={(event) => {
            const points = insertBend(layout);
            editor.setBends(edge.id, points);
            if (event.detail === 0) {
              const root = event.currentTarget.closest("main");
              const previous = edge.data?.waypoints?.length ? edge.data.waypoints : layout.vertices;
              const index = points.findIndex((point) => !previous?.includes(point));
              requestAnimationFrame(() => {
                const handles = root?.querySelectorAll<HTMLButtonElement>(".bend-handle");
                handles?.[index]?.focus({ preventScroll: true });
              });
            }
          }}
        >
          Add bend
        </button>
        <button type="button" disabled={!count} onClick={() => editor.setBends(edge.id, [])}>
          Auto route
        </button>
      </div>
      {count > 0 && (
        <p>Drag a handle or use the arrow keys. Double-click or press Delete to remove it.</p>
      )}
      {layout.label && (
        <div className="field">
          <label htmlFor="label-pos">Label position</label>
          <input
            id="label-pos"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={edge.data?.labelAt ?? layout.plan?.at ?? 0.5}
            onChange={(event) =>
              editor.onLabelMove({ id: edge.id, labelAt: Number(event.target.value) })
            }
          />
          <span className="subtle">Drag the label along its line or use the arrow keys.</span>
        </div>
      )}
    </section>
  );
}
