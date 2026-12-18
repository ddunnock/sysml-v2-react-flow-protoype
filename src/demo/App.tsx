// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Compose the examples and restore document settings before mounting each editor. */

import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  useReactFlow,
  useStore,
  useNodesInitialized,
} from "@xyflow/react";
import { useMemo, useEffect, useRef, useState } from "react";
import type { JSX } from "react";
import { createBrowserMeasure } from "sysml-v2-react-flow-prototype/browser";
import {
  createDiagram,
  serializeDiagram,
  type DiagramDocument,
  type DiagramSettings,
} from "sysml-v2-react-flow-prototype/document";
import { nodeTypes, edgeTypes } from "sysml-v2-react-flow-prototype/flow";
import { useDiagramNavigation } from "sysml-v2-react-flow-prototype/flow/accessibility";
import { DiagramContext, type DiagramServices } from "sysml-v2-react-flow-prototype/flow/context";
import { EditOverlay } from "sysml-v2-react-flow-prototype/flow/edit-overlay";
import { useDiagramEditor } from "sysml-v2-react-flow-prototype/flow/editor";
import {
  checkFlowRelationship,
  createFlowRouter,
} from "sysml-v2-react-flow-prototype/flow/routing";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { itemText, type Measure } from "sysml-v2-react-flow-prototype/layout";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import {
  checkElement,
  checkControl,
  type NotationCheck,
} from "sysml-v2-react-flow-prototype/sysml";
import { notationTheme } from "sysml-v2-react-flow-prototype/theme";

import { reportFailure } from "#/diagnostics/report.ts";
import { connectorRegistry } from "#/model/geometry.ts";
import { keyed } from "#/model/keys.ts";

import { actionFixture, stateFixture } from "./behavior-fixtures.ts";
import { DiagramFinder } from "./DiagramFinder.tsx";
import { DocumentTools, readSlot, lastSlot, type Snapshot } from "./DocumentTools.tsx";
import { EditTools, BendTools } from "./EditTools.tsx";
import { sysmlFixture, catalogFixture, propulsionFixture, routingFixture } from "./fixtures.ts";
import { hierarchyFixture } from "./hierarchy-fixture.ts";
import { IslandBoundary } from "./IslandBoundary.tsx";
import { modelFixture } from "./model-fixture.ts";
import { RevisionTools } from "./RevisionTools.tsx";
import { scaleFixture } from "./scale-fixture.ts";
const views = {
  scale: {
    name: "Module network",
    sub: "400 modules · Zoom in for details or select a module",
    make: () => scaleFixture(),
  },
  model: {
    name: "Electric drive",
    sub: "Two occurrences of one inverter · Switch revisions in the inspector",
    make: modelFixture,
  },
  propulsion: {
    name: "Propulsion interconnection",
    sub: "EVPlatform :: Propulsion",
    make: propulsionFixture,
  },
  hierarchy: {
    name: "Charging station",
    sub: "Fold a container or move a child to resize its parent",
    make: hierarchyFixture,
  },
  actions: {
    name: "Charging checks and meter data",
    sub: "Parallel safety checks above · Typed payload flows below",
    make: actionFixture,
  },
  states: {
    name: "Charging session",
    sub: "Select a state to inspect its actions or a transition to move its label",
    make: stateFixture,
  },
  routing: {
    name: "Connector routing",
    sub: "Line jumps, label clearance and obstacle avoidance",
    make: routingFixture,
  },
  sysml: {
    name: "SysML relationships",
    sub: "12 binary relationships · Select a symbol to inspect its notation",
    make: sysmlFixture,
  },
  catalog: {
    name: "Notation catalog",
    sub: "10 relationship types + package variants",
    make: catalogFixture,
  },
};
type View = keyof typeof views;

function isView(value: string | null): value is View {
  return value !== null && Object.hasOwn(views, value);
}
type Session = Snapshot & Readonly<{ view: View; revision: number }>;
function startup(): Session {
  const slot = lastSlot();
  const view = isView(slot) ? slot : "propulsion";
  return { view, revision: 0, ...readSlot(view) };
}
type WorkbenchProps = Readonly<{
  session: Session;
  open: (doc: DiagramDocument) => void;
  familyColors: boolean;
  dark: boolean;
}>;

function createInteractiveNode(moving: boolean): (node: NotationNode) => NotationNode {
  const cache = new WeakMap<NotationNode, NotationNode>();
  return (node: NotationNode): NotationNode => {
    const draggable = moving && !(node.type === "package" && node.data.frame);
    if (node.draggable === draggable) {
      return node;
    }
    const result = cache.get(node) ?? { ...node, draggable };
    cache.set(node, result);
    return result;
  };
}

const detailZoom = 0.38;
function useRoutes(
  nodes: readonly NotationNode[],
  edges: readonly ConnectorEdge[],
  services: DiagramServices,
): DiagramServices {
  const { measure, onFold, onNavigate, onLabelMove } = services;
  const overview = useStore((state) => state.transform[2] < detailZoom);
  const route = useMemo(() => createFlowRouter(measure), [measure]);
  const connectors = useMemo(() => route(nodes, edges), [route, nodes, edges]);
  return useMemo(
    () => ({
      measure,
      overview,
      connectors,
      ...(onFold && { onFold }),
      ...(onNavigate && { onNavigate }),
      ...(onLabelMove && { onLabelMove }),
    }),
    [measure, onFold, onNavigate, onLabelMove, connectors, overview],
  );
}

function sessionData(
  { view, document: doc }: Session,
  measure: Measure,
): Readonly<{
  initial: ReturnType<typeof hierarchyFixture>;
  note: string;
  model: DiagramSettings["model"];
  vertical: boolean;
  title: string;
  sub: string;
  grid: number;
  viewport: DiagramDocument["settings"]["viewport"];
}> {
  const initial = doc ?? views[view].make(measure);
  return {
    model: "settings" in initial ? initial.settings.model : undefined,
    note:
      view === "model"
        ? "Local model snapshots. No connection to an SV2 repository."
        : "Not connected to SV2. The fixture is presentation data, not a parser or model.",
    vertical: doc?.settings.direction === "down",
    initial,
    title: doc?.settings.title ?? views[view].name,
    sub: doc ? "Document · " + views[view].name : views[view].sub,
    grid: doc?.settings.grid ?? 0,
    viewport: doc?.settings.viewport,
  };
}

function fitDuration(): number {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250;
}
function selectionMessage(node: NotationNode | undefined, edge: ConnectorEdge | undefined): string {
  const selected = node ?? edge;
  return selected ? "Selected " + selected.ariaLabel : "Selection cleared";
}
function Workbench({ session, open, familyColors, dark }: WorkbenchProps): JSX.Element {
  const { view } = session;
  const [measure] = useState(createBrowserMeasure);
  const [{ initial, title, sub, grid: spacing, viewport, vertical, model, note }] = useState(() =>
    sessionData(session, measure),
  );
  const [down, setDown] = useState(vertical);
  const [moving, setMoving] = useState(false);
  const [grid, setGrid] = useState(spacing);
  const editor = useDiagramEditor(initial, measure, grid);
  const { graph, onNodesChange, onEdgesChange } = editor;
  const {
    nodes: namedNodes,
    edges,
    items,
    stage,
    focusItem,
    onKeyDownCapture,
  } = useDiagramNavigation(graph, detailZoom);
  const finder = useRef<HTMLButtonElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const interactiveNode = useMemo(() => createInteractiveNode(moving), [moving]);
  const nodes = useMemo(() => namedNodes.map(interactiveNode), [namedNodes, interactiveNode]);
  const [navigation, setNavigation] = useState<string | null>(null);
  const flow = useReactFlow<NotationNode, ConnectorEdge>();
  const initialized = useNodesInitialized();
  const fitted = useRef(!!viewport);
  const { fitView } = flow;
  useEffect(() => {
    if (!initialized || fitted.current) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      fitted.current = true;
      void fitView({ padding: 0.12, maxZoom: 1 }).catch(() => reportFailure("fit"));
    });
    return () => cancelAnimationFrame(frame);
  }, [initialized, fitView]);
  const visibleNodes = nodes.filter((n) => !n.hidden);
  const visibleEdges = edges.filter((e) => !e.hidden);
  const selected = visibleNodes.find((n) => n.selected),
    selectedEdge = visibleEdges.find((e) => e.selected);
  function refit(): void {
    requestAnimationFrame(
      () =>
        void flow
          .fitView({ padding: 0.12, duration: fitDuration() })
          .catch(() => reportFailure("fit")),
    );
  }
  const reset = (): void => {
    editor.reset();
    setMoving(false);
    setNavigation(null);
    refit();
  };
  const services: DiagramServices = {
    measure,
    onNavigate: setNavigation,
    onLabelMove: editor.onLabelMove,
    onFold: editor.onFold,
  };
  const diagram = useRoutes(nodes, edges, services);
  function settings(): DiagramSettings {
    return {
      title,
      id: session.document?.settings.id ?? view,
      grid,
      direction: down ? "down" : "right",
      mode: dark ? "dark" : "light",
      palette: familyColors ? "family" : "standard",
      viewport: flow.getViewport(),
      ...(model && { model }),
    };
  }
  const theme = notationTheme({
    palette: familyColors ? "family" : "standard",
    mode: dark ? "dark" : "light",
  });
  return (
    <DiagramContext value={diagram}>
      <main className="workspace" {...editor.events}>
        <section className={"canvas-area " + theme.className} style={theme.style}>
          <div className="canvas-header">
            <div>
              <div className="eyebrow">Diagram</div>
              <h2>{title}</h2>
              <span className="subtle">{sub}</span>
            </div>
            <div className="canvas-tools">
              <DocumentTools
                slot={view}
                error={session.error}
                open={open}
                publish={() => layoutPublication(createDiagram(editor.source, settings()), measure)}
                serialize={() => serializeDiagram(editor.source, settings())}
              />
              <button
                type="button"
                onClick={() =>
                  void flow
                    .fitView({ padding: 0.12, duration: fitDuration() })
                    .catch(() => reportFailure("fit"))
                }
              >
                Fit view
              </button>
              <button type="button" aria-pressed={moving} onClick={() => setMoving(!moving)}>
                {moving ? "Lock positions" : "Move nodes"}
              </button>
              <button type="button" onClick={reset}>
                Reset
              </button>
            </div>
          </div>
          <footer className="canvas-footer">
            <span>
              {visibleNodes.length} elements · {visibleEdges.length} connectors
            </span>
            <DiagramFinder items={items} focusItem={focusItem} trigger={finder} />
            <span>{moving ? "Preview positions unlocked" : "Positions locked"}</span>
          </footer>
          <button className="skip-canvas" type="button" onClick={() => inspector.current?.focus()}>
            Skip to inspector
          </button>
          <div
            className="flow-stage"
            data-overview={diagram.overview}
            ref={stage}
            onKeyDownCapture={(event) => {
              if (
                (event.key === "/" || event.key === "i") &&
                !event.ctrlKey &&
                !event.altKey &&
                !event.metaKey
              ) {
                event.preventDefault();
                event.stopPropagation();
                if (event.key === "i") {
                  inspector.current?.focus();
                } else {
                  finder.current?.click();
                }
              } else {
                onKeyDownCapture(event);
              }
            }}
          >
            <ReactFlow<NotationNode, ConnectorEdge>
              aria-label={title}
              ariaLabelConfig={{
                "node.a11yDescription.default":
                  "Enter or Space selects. When unlocked, use arrows to move selected nodes. Page Up and Page Down navigate. Slash opens search and help.",
                "edge.a11yDescription.default":
                  "Enter or Space selects. Tab reaches connector controls. Page Up and Page Down navigate. Slash opens search and help.",
              }}
              snapToGrid={grid > 0}
              snapGrid={[Math.max(1, grid), Math.max(1, grid)]}
              nodes={nodes}
              edges={edges}
              onlyRenderVisibleElements={nodes.length >= 200}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onPaneClick={() => setNavigation(null)}
              fitView={!viewport}
              {...(viewport ? { defaultViewport: viewport } : {})}
              fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
              minZoom={0.08}
              maxZoom={4}
              nodesConnectable={false}
              nodesDraggable={moving}
              deleteKeyCode={null}
              zoomOnDoubleClick={false}
              colorMode={dark ? "dark" : "light"}
              elevateNodesOnSelect={false}
              elevateEdgesOnSelect={false}
              proOptions={{ hideAttribution: false }}
            >
              <EditOverlay
                edge={selectedEdge}
                guides={editor.guides}
                grid={grid}
                setBends={editor.setBends}
              />
              <Background gap={grid || 20} size={1} color={dark ? "#393e45" : "#d5d9db"} />
              <Controls showInteractive={false} position="bottom-left" />
            </ReactFlow>
          </div>
        </section>
        <aside ref={inspector} tabIndex={-1} className="inspector" aria-label="Diagram inspector">
          <output className="visually-hidden">{selectionMessage(selected, selectedEdge)}</output>
          <RevisionTools
            current={settings()}
            capture={() => createDiagram(editor.source, settings())}
            open={open}
          />
          <EditTools
            down={down}
            setDown={setDown}
            editor={editor}
            grid={grid}
            setGrid={setGrid}
            refit={refit}
          />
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
                Select an element or connector to inspect its model reference and notation
                properties.
              </p>
              <div className="stat-grid">
                <div>
                  <strong>{visibleNodes.length}</strong>
                  <span>Elements</span>
                </div>
                <div>
                  <strong>{visibleEdges.length}</strong>
                  <span>Connectors</span>
                </div>
              </div>
              <section className="detail-group">
                <h3>Notation</h3>
                <p>
                  Select a box or relationship to see the applicable SysML 2.0 clause and the
                  results of the presentation checks.
                </p>
              </section>
              <section className="detail-group">
                <h3>Interaction</h3>
                <p>
                  Use Move nodes to drag boxes. Guides align their edges and centers. Select a
                  connector to edit its bends or drag its label.
                </p>
              </section>
            </>
          )}
          {navigation && (
            <section className="nav-result" aria-live="polite">
              <h3>Navigation event</h3>
              <code>{navigation}</code>
              <p>Emitted as an opaque identity; no source editor is connected.</p>
            </section>
          )}
          <div className="inspector-bottom">
            <strong>Standalone prototype</strong>
            <p>{note}</p>
          </div>
        </aside>
      </main>
    </DiagramContext>
  );
}

/** Keep appearance settings when switching between example diagrams. */
export function App(): JSX.Element {
  const [session, setSession] = useState(startup);
  const { view } = session;
  const [familyColors, setFamilyColors] = useState(
    session.document?.settings.palette !== "standard",
  );
  const [dark, setDark] = useState(session.document?.settings.mode === "dark");
  function activate(slot: View, snapshot: Snapshot): void {
    const saved = snapshot.document?.settings;
    if (saved) {
      setFamilyColors(saved.palette === "family");
      setDark(saved.mode === "dark");
    }
    setSession((current) => ({ ...snapshot, view: slot, revision: current.revision + 1 }));
  }
  function open(doc: DiagramDocument): void {
    const slot = doc.settings.id;
    activate(isView(slot) ? slot : view, { document: doc });
  }
  return (
    <div className={"app" + (dark ? " dark-ui" : "")}>
      <header className="app-header">
        <div className="brandmark">
          <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path
              d="M 4 5 H 16 V 15 H 4 Z M 16 17 H 28 V 27 H 16 Z M 16 10 H 23 V 17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle cx="23" cy="10" r="2.4" fill="currentColor" />
          </svg>
          <div>
            <strong>SysML v2</strong>
            <span>Notation prototype</span>
          </div>
        </div>
        <nav className="view-tabs" aria-label="Example diagrams">
          {(
            [
              "propulsion",
              "hierarchy",
              "actions",
              "states",
              "routing",
              "sysml",
              "catalog",
              "model",
              "scale",
            ] as const
          ).map((v) => (
            <button
              type="button"
              key={v}
              className={v === view ? "active" : ""}
              aria-current={v === view ? "page" : undefined}
              onClick={() => {
                if (view !== v) {
                  activate(v, readSlot(v));
                }
              }}
            >
              {
                {
                  propulsion: "Interconnection",
                  hierarchy: "Hierarchy",
                  actions: "Action flows",
                  states: "States",
                  routing: "Routing",
                  sysml: "SysML relationships",
                  catalog: "Component catalog",
                  model: "Model",
                  scale: "Scale",
                }[v]
              }
            </button>
          ))}
        </nav>
        <div className="header-options">
          <button
            type="button"
            onClick={() => setFamilyColors(!familyColors)}
            aria-pressed={familyColors}
          >
            {familyColors ? "Family colors" : "Standard notation"}
          </button>
          <button type="button" onClick={() => setDark(!dark)} aria-pressed={dark}>
            {dark ? "Light mode" : "Dark mode"}
          </button>
        </div>
      </header>
      <IslandBoundary key={session.revision}>
        <ReactFlowProvider>
          <Workbench session={session} open={open} familyColors={familyColors} dark={dark} />
        </ReactFlowProvider>
      </IslandBoundary>
    </div>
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
