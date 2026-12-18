// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Share validation and commands between the palette, keyboard and canvas. */
import { useReactFlow, type Connection, type ReactFlowProps } from "@xyflow/react";
import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import type { DiagramSettings } from "sysml-v2-react-flow-prototype/document";
import {
  copySelection,
  indexConnections,
  type AuthoringCommand,
  type ConnectionIndex,
  type Wire,
} from "sysml-v2-react-flow-prototype/flow/authoring";
import type { AuthoringEditor, DiagramGraph } from "sysml-v2-react-flow-prototype/flow/editor";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";
import type { ConnectorKind, Point } from "sysml-v2-react-flow-prototype/model";

export const palette = [
  "Part",
  "Part def",
  "Action",
  "State",
  "Requirement",
  "Item",
  "Package",
  "Decision",
] as const;
export const transfer = "application/x-sysml-notation";
type Tool = (typeof palette)[number];
type Action = "Copy" | "Paste" | "Duplicate" | "Delete";
type Canvas = ReactFlowProps<NotationNode, ConnectorEdge>;
type Options = { measure: Measure; model: DiagramSettings["model"]; grid: number };
export type Authoring = {
  active: boolean;
  toggle: () => void;
  message: string;
  name: string;
  setName: (name: string) => void;
  kind: ConnectorKind;
  setKind: (kind: ConnectorKind) => void;
  label: string;
  setLabel: (label: string) => void;
  insert: (tool: Tool, point?: Point) => void;
  drop: (event: DragEvent) => void;
  key: (event: KeyboardEvent) => boolean;
  run: (cmd: AuthoringCommand) => void;
  action: (action: Action) => void;
  clipboard: boolean;
  index: ConnectionIndex | undefined;
  wire: (connection: Connection, edge?: ConnectorEdge) => Wire;
  issue: (connection: Connection) => string | undefined;
  canvas: Canvas;
};
export function freshId(prefix: string, records: readonly { id: string }[]): string {
  const used = new Set(records.map((r) => r.id));
  let i = 1;
  while (used.has(prefix + "-" + i)) {
    i++;
  }
  return prefix + "-" + i;
}
function template(tool: Tool, name: string, base: { id: string; position: Point }): NotationNode {
  if (tool === "Package") {
    return { ...base, type: "package", data: { name } };
  }
  if (tool === "Decision") {
    return { ...base, type: "control", data: { name, control: "decision" } };
  }
  return {
    ...base,
    type: "elementBox",
    data: { name, keyword: tool.toLowerCase(), kind: tool === "Part def" ? "definition" : "usage" },
  };
}
function shortcut(event: KeyboardEvent): Action | undefined {
  if (
    event.target instanceof Element &&
    event.target.closest("input,textarea,select,button,[contenteditable]")
  ) {
    return undefined;
  }
  if (event.key === "Delete" || event.key === "Backspace") {
    return "Delete";
  }
  if (!event.ctrlKey && !event.metaKey) {
    return undefined;
  }
  return new Map<string, Action>([
    ["c", "Copy"],
    ["v", "Paste"],
    ["d", "Duplicate"],
  ]).get(event.key.toLowerCase());
}
function existing(edge: ConnectorEdge): Wire["data"] {
  if (!edge.data) {
    return { kind: "connect" };
  }
  const { waypoints: _waypoints, ...data } = edge.data;
  return data;
}
export function useAuthoring(
  editor: AuthoringEditor,
  { measure, model, grid }: Options,
): Authoring {
  const [active, setActive] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ConnectorKind>("connect");
  const [label, setLabel] = useState("");
  const [message, status] = useState("");
  const [clipboard, setClipboard] = useState<DiagramGraph>();
  const count = useRef(0);
  const reconnect = useRef<ConnectorEdge | undefined>(undefined);
  const flow = useReactFlow();
  const { source } = editor;
  const index = useMemo(
    () => (active ? indexConnections(source, measure) : undefined),
    [active, source, measure],
  );
  function run(cmd: AuthoringCommand): void {
    try {
      editor.author(cmd, model);
      status("");
    } catch (error) {
      status(error instanceof Error ? error.message : "Cannot edit the diagram.");
    }
  }
  function wire(connection: Connection, edge?: ConnectorEdge): Wire {
    return edge
      ? { connection, data: existing(edge), edgeId: edge.id }
      : { connection, data: { kind, ...(label.trim() && { label: label.trim() }) } };
  }
  function issue(connection: Connection): string | undefined {
    if (model && reconnect.current?.data?.ref) {
      return "Edit the source model.";
    }
    return index?.issue(wire(connection, reconnect.current));
  }
  function insert(tool: Tool, point?: Point): void {
    const step = grid || 1;
    const snap = (v: number): number => Math.round(v / step) * step;
    const offset = (source.nodes.length % 5) * 32;
    const center = flow.getViewport();
    const position = point
      ? flow.screenToFlowPosition(point)
      : { x: (100 - center.x) / center.zoom + offset, y: (100 - center.y) / center.zoom + offset };
    run({
      type: "insert",
      node: template(tool, name.trim() || tool + " " + (source.nodes.length + 1), {
        id: freshId("element", [
          ...source.nodes,
          ...source.edges,
          ...(model?.suspended?.nodes ?? []),
        ]),
        position: { x: snap(position.x), y: snap(position.y) },
      }),
    });
    setName("");
  }
  function action(value: Action): void {
    if (value === "Delete") {
      run({ type: "delete" });
      return;
    }
    const fragment = value === "Paste" ? clipboard : copySelection(source, measure);
    if (!fragment?.nodes.length) {
      status("Select an element to copy.");
      return;
    }
    if (value === "Copy") {
      setClipboard(fragment);
      count.current = 0;
      status("Selection copied.");
      return;
    }
    const delta = (grid || 24) * (value === "Paste" ? ++count.current : 1);
    run({ type: "paste", fragment, offset: { x: delta, y: delta } });
  }
  return {
    active,
    toggle: () => {
      status("");
      setActive(!active);
    },
    message,
    name,
    setName,
    kind,
    setKind,
    label,
    setLabel,
    insert,
    run,
    action,
    clipboard: !!clipboard,
    index,
    wire,
    issue,
    key(event) {
      const value = active && shortcut(event);
      if (!value) {
        return false;
      }
      event.preventDefault();
      event.stopPropagation();
      action(value);
      return true;
    },
    drop(event) {
      const tool = palette.find((t) => t === event.dataTransfer.getData(transfer));
      if (active && tool) {
        event.preventDefault();
        insert(tool, { x: event.clientX, y: event.clientY });
      }
    },
    canvas: {
      nodesConnectable: active,
      edgesReconnectable: active,
      connectOnClick: false,
      connectionRadius: 9,
      ...(active && {
        isValidConnection: (c) =>
          !issue({
            source: c.source,
            target: c.target,
            sourceHandle: c.sourceHandle ?? null,
            targetHandle: c.targetHandle ?? null,
          }),
        onConnect: (c) => run({ type: "wire", ...wire(c) }),
        onReconnectStart: (_, edge) => {
          reconnect.current = edge;
        },
        onReconnectEnd: () => {
          reconnect.current = undefined;
        },
        onReconnect: (edge, c) => run({ type: "wire", ...wire(c, edge) }),
      }),
    },
  };
}
