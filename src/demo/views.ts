// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Define the example catalog and restore each session from a document or fixture. */
import type { DiagramSettings, DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";

import { actionFixture, stateFixture } from "./behavior-fixtures.ts";
import { readSlot, lastSlot, type Snapshot } from "./diagram-store.ts";
import {
  corridorFixture,
  sysmlFixture,
  catalogFixture,
  propulsionFixture,
  routingFixture,
} from "./fixtures.ts";
import { hierarchyFixture } from "./hierarchy-fixture.ts";
import { modelFixture } from "./model-fixture.ts";
import { scaleFixture } from "./scale-fixture.ts";
export const views = {
  scale: {
    label: "Scale",
    name: "Module network",
    sub: "400 modules · Zoom in for details or select a module",
    make: () => scaleFixture(),
  },
  model: {
    label: "Model",
    name: "Electric drive",
    sub: "Two occurrences of one inverter · Switch revisions in the inspector",
    make: modelFixture,
  },
  propulsion: {
    label: "Interconnection",
    name: "Propulsion interconnection",
    sub: "EVPlatform :: Propulsion",
    make: propulsionFixture,
  },
  hierarchy: {
    label: "Hierarchy",
    name: "Charging station",
    sub: "Fold a container or move a child to resize its parent",
    make: hierarchyFixture,
  },
  actions: {
    label: "Action flows",
    name: "Charging checks and meter data",
    sub: "Parallel safety checks above · Typed payload flows below",
    make: actionFixture,
  },
  states: {
    label: "States",
    name: "Charging session",
    sub: "Select a state to inspect its actions or a transition to move its label",
    make: stateFixture,
  },
  corridors: {
    label: "Corridors",
    name: "Shared routing corridors",
    sub: "Adjust line spacing or move the controller to reroute the signals",
    make: corridorFixture,
  },
  routing: {
    label: "Routing",
    name: "Connector routing",
    sub: "Line jumps, label clearance and obstacle avoidance",
    make: routingFixture,
  },
  sysml: {
    label: "SysML relationships",
    name: "SysML relationships",
    sub: "12 binary relationships · Select a symbol to inspect its notation",
    make: sysmlFixture,
  },
  catalog: {
    label: "Component catalog",
    name: "Notation catalog",
    sub: "10 relationship types + package variants",
    make: catalogFixture,
  },
};
export type View = keyof typeof views;

export function isView(value: string | null): value is View {
  return value !== null && Object.hasOwn(views, value);
}
export type Session = Snapshot & Readonly<{ view: View; revision: number }>;
export function startup(): Session {
  const slot = lastSlot();
  const view = isView(slot) ? slot : "propulsion";
  return { view, revision: 0, ...readSlot(view) };
}
export const viewOrder = [
  "propulsion",
  "hierarchy",
  "actions",
  "states",
  "routing",
  "corridors",
  "sysml",
  "catalog",
  "model",
  "scale",
] as const satisfies readonly View[];
export function sessionData(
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
