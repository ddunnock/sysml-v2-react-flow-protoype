// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** View editing controls shared by every example. */
import type { JSX } from "react";
import type { ConnectorLayout } from "sysml-v2-react-flow-prototype/connectors";
import { insertBend } from "sysml-v2-react-flow-prototype/editing";
import type { DiagramEditor } from "sysml-v2-react-flow-prototype/flow/editor";
import type { ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";

type Tools = Readonly<{
  editor: DiagramEditor;
  grid: number;
  setGrid: (step: number) => void;
  refit: () => void;
  down: boolean;
  setDown: (down: boolean) => void;
}>;
export function EditTools({ editor, grid, setGrid, refit, down, setDown }: Tools): JSX.Element {
  return (
    <section className="edit-tools" aria-label="Diagram layout">
      <div className="eyebrow">Layout</div>
      <div className="tool-pair">
        <select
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
            editor.arrange(down ? "down" : "right");
            refit();
          }}
        >
          Arrange
        </button>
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
