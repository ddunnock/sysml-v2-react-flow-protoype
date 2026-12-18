// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Present the current selection and its notation checks. */
import type { JSX } from "react";
import type { DiagramServices } from "sysml-v2-react-flow-prototype/flow/context";
import type { DiagramEditor } from "sysml-v2-react-flow-prototype/flow/editor";
import { checkFlowRelationship } from "sysml-v2-react-flow-prototype/flow/routing";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { itemText } from "sysml-v2-react-flow-prototype/layout";
import {
  checkElement,
  checkControl,
  type NotationCheck,
} from "sysml-v2-react-flow-prototype/sysml";

import { connectorRegistry } from "#/model/geometry.ts";
import { keyed } from "#/model/keys.ts";

import { BendTools } from "./EditTools.tsx";
import type { View } from "./views.ts";
type Props = Readonly<{
  editor: DiagramEditor;
  view: View;
  selected: NotationNode | undefined;
  selectedEdge: ConnectorEdge | undefined;
  diagram: DiagramServices;
  nodeCount: number;
  edgeCount: number;
}>;
export function Inspector({
  selected,
  selectedEdge,
  view,
  editor,
  diagram,
  nodeCount,
  edgeCount,
}: Props): JSX.Element {
  const { nodes, edges } = editor.graph;
  return (
    <>
      {" "}
      <div className="eyebrow">Inspector</div>
      {selected ? (
        <>
          <SelectionDetails selected={selected} edges={edges} view={view} />
          <ContainerDetails selected={selected} nodes={nodes} view={view} />
        </>
      ) : selectedEdge?.data ? (
        <>
          <h2>{selectedEdge.data.kind}</h2>
          <p>{connectorRegistry[selectedEdge.data.kind].title}</p>
          <div className="field">
            <span className="field-name">Source / target</span>
            <code>
              {selectedEdge.source} → {selectedEdge.target}
            </code>
          </div>
          <div className="field">
            <span className="field-name">Relationship identity</span>
            <code>{selectedEdge.data.ref ?? selectedEdge.id}</code>
          </div>
          <RelationshipCheck edge={selectedEdge} nodes={nodes} />
          <BendTools
            edge={selectedEdge}
            editor={editor}
            layout={diagram.connectors?.get(selectedEdge.id)}
          />
        </>
      ) : (
        <>
          <h2>Diagram details</h2>
          <p>
            Select an element or connector to inspect its model reference and notation properties.
          </p>
          <div className="stat-grid">
            <div>
              <strong>{nodeCount}</strong>
              <span>Elements</span>
            </div>
            <div>
              <strong>{edgeCount}</strong>
              <span>Connectors</span>
            </div>
          </div>
          <section className="detail-group">
            <h3>Notation</h3>
            <p>
              Select a box or relationship to see the applicable SysML 2.0 clause and the results of
              the presentation checks.
            </p>
          </section>
          <section className="detail-group">
            <h3>Interaction</h3>
            <p>
              Use Move nodes to drag boxes. Guides align their edges and centers. Select a connector
              to edit its bends or drag its label.
            </p>
          </section>
        </>
      )}
    </>
  );
}
type NodeDetailsProps = Readonly<{ selected: Exclude<NotationNode, { type: "control" }> }>;

function NodeDetails({ selected }: NodeDetailsProps): JSX.Element {
  return (
    <>
      <h2>{selected.data.name}</h2>
      {selected.type === "elementBox" && (
        <CheckResult result={checkElement(selected.data)} scope="Header and frame" />
      )}
      <div className="kind-pill">
        {selected.type === "elementBox" ? selected.data.keyword : "package"}
      </div>
      <div className="field">
        <span className="field-name">Element identity</span>
        <code>{selected.data.ref ?? selected.id}</code>
      </div>
      {keyed(selected.data.compartments ?? [], (c) => c.title ?? "members").map(
        ({ value: c, key }) => (
          <section className="detail-group" key={key}>
            <h3>{c.title ?? "members"}</h3>
            <ul>
              {keyed(c.items, itemText).map(({ value: item, key: itemKey }) => (
                <li key={itemKey}>{itemText(item)}</li>
              ))}
            </ul>
          </section>
        ),
      )}
      {!!selected.data.ports?.length && (
        <section className="detail-group">
          <h3>Ports</h3>
          {selected.data.ports.map((p) => (
            <p key={p.id}>
              {p.direction ?? "—"} {p.name ?? p.id}
            </p>
          ))}
        </section>
      )}
    </>
  );
}

type CheckResultProps = Readonly<{ result: NotationCheck; scope: string }>;
function CheckResult({ result, scope }: CheckResultProps): JSX.Element {
  return (
    <section className="detail-group" aria-label="Notation checks">
      <h3>{result.clause ? "SysML 2.0 · §" + result.clause : "Outside checked subset"}</h3>
      {result.findings.length === 0 ? (
        <p>{scope} checked</p>
      ) : (
        result.findings.map((item) => <p key={item.code}>{item.message}</p>)
      )}
    </section>
  );
}
type RelationshipCheckProps = Readonly<{ edge: ConnectorEdge; nodes: readonly NotationNode[] }>;
function RelationshipCheck({ edge, nodes }: RelationshipCheckProps): JSX.Element | null {
  const result = checkFlowRelationship(edge, nodes);
  return result ? <CheckResult result={result} scope="Endpoint forms and caption" /> : null;
}

function SelectionDetails({
  selected,
  edges,
  view,
}: Readonly<{ selected: NotationNode; edges: readonly ConnectorEdge[]; view: View }>): JSX.Element {
  return selected.type === "control" ? (
    <>
      <h2>{selected.data.name ?? selected.data.control}</h2>
      <div className="kind-pill">{selected.data.control}</div>
      <CheckResult
        result={checkControl(
          selected.data,
          {
            incoming: edges.filter((e) => e.target === selected.id).length,
            outgoing: edges.filter((e) => e.source === selected.id).length,
          },
          view === "states" ? "state" : "action",
        )}
        scope="Branch counts"
      />
    </>
  ) : (
    <NodeDetails selected={selected} />
  );
}

function ContainerDetails({
  selected,
  nodes,
  view,
}: Readonly<{
  selected: NotationNode;
  nodes: readonly NotationNode[];
  view: View;
}>): JSX.Element | null {
  if (view !== "hierarchy") {
    return null;
  }
  const children = nodes.filter((n) => n.parentId === selected.id);
  const parent = nodes.find((n) => n.id === selected.parentId);
  return (
    <section className="detail-group">
      <h3>Containment</h3>
      <p>{parent ? "Inside " + parent.data.name : "Top level"}</p>
      <p>
        {selected.width} × {selected.height}
      </p>
      {children.length > 0 && (
        <ul>
          {children.map((n) => (
            <li key={n.id}>
              {n.data.name}
              {n.hidden ? " (hidden)" : ""}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
