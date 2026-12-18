// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Keyboard alternatives for palette drops, port edits and connection drags. */
import { useState, type JSX } from "react";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { connectorKinds, type PortSpec } from "sysml-v2-react-flow-prototype/model";

import { freshId, palette, transfer, type Authoring } from "./use-authoring.ts";

type Props = Readonly<{
  tools: Authoring;
  node: NotationNode | undefined;
  edge: ConnectorEdge | undefined;
  linked: boolean;
}>;
function Elements({ tools: t, linked }: Props): JSX.Element {
  return (
    <>
      <label>
        Element name
        <input value={t.name} placeholder="Automatic" onChange={(e) => t.setName(e.target.value)} />
      </label>
      <p>Drag a symbol onto the canvas or choose one to insert it.</p>
      <div className="tool-pair">
        {palette.map((tool) => (
          <button
            key={tool}
            type="button"
            draggable
            onDragStart={(e) => e.dataTransfer.setData(transfer, tool)}
            onClick={() => t.insert(tool)}
          >
            {tool}
          </button>
        ))}
      </div>
      {!linked && (
        <button type="button" onClick={() => t.run({ type: "clear" })}>
          Clear diagram
        </button>
      )}
    </>
  );
}
function selectedEnd(edge: ConnectorEdge | undefined, end: "source" | "target"): string {
  return edge ? JSON.stringify([edge[end], edge[`${end}Handle`]]) : "-1";
}
function modelEdge(edge: ConnectorEdge | undefined): boolean {
  return !!edge?.data?.ref;
}
function Connections({ tools: t, edge, linked }: Props): JSX.Element {
  const { index } = t;
  const choices = index?.choices ?? [];
  const [source, from] = useState(selectedEnd(edge, "source"));
  const [target, to] = useState(selectedEnd(edge, "target"));
  const a = choices.find((c) => JSON.stringify([c.node, c.source]) === source);
  const b = choices.find((c) => JSON.stringify([c.node, c.target]) === target);
  const wire =
    a && b
      ? t.wire(
          { source: a.node, sourceHandle: a.source, target: b.node, targetHandle: b.target },
          edge,
        )
      : undefined;
  const issue = wire && index?.issue(wire);
  if (linked && modelEdge(edge)) {
    return <p>Choose a local connector or clear the selection.</p>;
  }
  return (
    <>
      {edge ? (
        <p>Change either end of this connector. Clear the selection to create another.</p>
      ) : (
        <>
          <label>
            Relationship
            <select
              value={t.kind}
              onChange={(e) => {
                const kind = connectorKinds.find((k) => k === e.target.value);
                if (kind) {
                  t.setKind(kind);
                }
              }}
            >
              {connectorKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Connector label
            <input value={t.label} onChange={(e) => t.setLabel(e.target.value)} />
          </label>
        </>
      )}
      <p>
        Drag between dots or choose both ends here. Green circles accept the connection. Red squares
        reject it.
      </p>
      {(["From", "To"] as const).map((end) => (
        <label key={end}>
          {end}
          <select
            value={end === "From" ? source : target}
            onChange={(e) => (end === "From" ? from : to)(e.target.value)}
          >
            <option value="-1">Choose an attachment</option>
            {choices.map((c) => (
              <option
                key={JSON.stringify([c.node, c.source])}
                value={JSON.stringify([c.node, end === "From" ? c.source : c.target])}
              >
                {c.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {issue && <output>{issue}</output>}
      <button
        type="button"
        disabled={!wire || !!issue}
        onClick={() => {
          if (wire) {
            t.run({ type: "wire", ...wire });
          }
        }}
      >
        {edge ? "Reconnect" : "Create connector"}
      </button>
    </>
  );
}
const sides = ["N", "E", "S", "W"] as const;
const directions = ["in", "out", "inout"] as const;
function PortForm({
  tools: t,
  nodeId,
  nextId,
  port,
}: {
  tools: Authoring;
  nodeId: string;
  nextId: string;
  port: PortSpec | undefined;
}): JSX.Element {
  const [draft, set] = useState<PortSpec>(
    () => port ?? { id: nextId, side: "E", direction: "inout", offset: 0.5 },
  );
  return (
    <>
      <label>
        Port name
        <input value={draft.name ?? ""} onChange={(e) => set({ ...draft, name: e.target.value })} />
      </label>
      <div className="tool-pair">
        <label>
          Side
          <select
            value={draft.side}
            onChange={(e) => {
              const side = sides.find((v) => v === e.target.value);
              if (side) {
                set({ ...draft, side });
              }
            }}
          >
            {sides.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Direction
          <select
            value={draft.direction ?? "inout"}
            onChange={(e) => {
              const direction = directions.find((v) => v === e.target.value);
              if (direction) {
                set({ ...draft, direction });
              }
            }}
          >
            {directions.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Offset · {Math.round((draft.offset ?? 0.5) * 100)}%
        <input
          type="range"
          min={5}
          max={95}
          value={(draft.offset ?? 0.5) * 100}
          onChange={(e) => set({ ...draft, offset: e.target.valueAsNumber / 100 })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!draft.parameter}
          onChange={(e) => set({ ...draft, parameter: e.target.checked })}
        />{" "}
        Action parameter
      </label>
      <div className="tool-pair">
        <button
          type="button"
          disabled={!draft.name?.trim()}
          onClick={() => t.run({ type: "port", nodeId, port: draft })}
        >
          {port ? "Update port" : "Add port"}
        </button>
        {port && (
          <button type="button" onClick={() => t.run({ type: "port", nodeId, port, remove: true })}>
            Remove port
          </button>
        )}
      </div>
    </>
  );
}
function Ports({ tools, node, linked }: Props): JSX.Element {
  const [id, select] = useState("");
  if (!node || node.type === "control") {
    return <p>Select an element box or package.</p>;
  }
  if (linked && node.data.ref) {
    return <p>Edit these ports in the source model.</p>;
  }
  const ports = node.data.ports ?? [];
  const port = ports.find((p) => p.id === id);
  return (
    <>
      <label>
        Port on {node.data.name}
        <select value={port?.id ?? ""} onChange={(e) => select(e.target.value)}>
          <option value="">New port</option>
          {ports.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name ?? p.id}
            </option>
          ))}
        </select>
      </label>
      <PortForm
        key={JSON.stringify([port, ports.length])}
        tools={tools}
        nextId={freshId("p", ports)}
        nodeId={node.id}
        port={port}
      />
    </>
  );
}
const panels = { Elements, Connect: Connections, Ports };
export function AuthorTools(props: Props): JSX.Element | null {
  const [panel, show] = useState<keyof typeof panels>("Elements");
  const { tools: t, node, edge, linked } = props;
  if (!t.active) {
    return null;
  }
  const Panel = panels[panel];
  return (
    <section className="edit-tools author-tools" aria-label="Diagram authoring">
      <div className="eyebrow">Author diagram</div>
      {linked && <p>Local additions stay in this view. Model items are protected.</p>}
      <div className="author-tabs">
        {(["Elements", "Connect", "Ports"] as const).map((tab) => (
          <button type="button" key={tab} aria-pressed={panel === tab} onClick={() => show(tab)}>
            {tab}
          </button>
        ))}
      </div>
      <Panel
        key={panel === "Ports" ? node?.id : panel === "Connect" ? edge?.id : panel}
        {...props}
      />
      <div className="tool-pair author-actions">
        {(["Copy", "Paste", "Duplicate", "Delete"] as const).map((action) => (
          <button
            key={action}
            type="button"
            disabled={action === "Paste" ? !t.clipboard : !node && !(edge && action === "Delete")}
            onClick={() => t.action(action)}
          >
            {action}
          </button>
        ))}
      </div>
      <output>{t.message}</output>
    </section>
  );
}
