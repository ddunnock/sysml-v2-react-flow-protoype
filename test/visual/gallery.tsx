// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Public API consumer for visual review. This page must work without the React Flow adapter. */

import { useState, type JSX } from "react";
import { createRoot } from "react-dom/client";
import {
  behaviorConnector,
  controlKinds,
  layoutControl,
} from "sysml-v2-react-flow-prototype/behavior";
import { createBrowserMeasure } from "sysml-v2-react-flow-prototype/browser";
import { layoutConnector } from "sysml-v2-react-flow-prototype/connectors";
import { layoutElement, layoutPackage, type Measure } from "sysml-v2-react-flow-prototype/layout";
import {
  connectorKinds,
  type ConnectorKind,
  type ConnectorSpec,
  type ElementBoxSpec,
  type ElementFamily,
} from "sysml-v2-react-flow-prototype/model";
import { ConnectorSvg } from "sysml-v2-react-flow-prototype/svg/connector";
import { ControlSvg } from "sysml-v2-react-flow-prototype/svg/control";
import { ElementBoxSvg } from "sysml-v2-react-flow-prototype/svg/element-box";
import { PackageSvg } from "sysml-v2-react-flow-prototype/svg/package";
import { sysmlElement, type SysmlElement } from "sysml-v2-react-flow-prototype/sysml";
import { notationTheme, type NotationTheme } from "sysml-v2-react-flow-prototype/theme";

import "sysml-v2-react-flow-prototype/styles.css";
import "./gallery.css";

const themes = [
  "Standard",
  "Family colors",
  "Standard dark",
  "Family colors dark",
  "Custom",
] as const;
type Theme = (typeof themes)[number];
const palettes: Readonly<Record<Theme, NotationTheme>> = {
  Standard: {},
  "Family colors": { palette: "family" },
  "Standard dark": { mode: "dark" },
  "Family colors dark": { palette: "family", mode: "dark" },
  Custom: {
    colors: {
      paper: "#fffdf8",
      background: "#f6f1e7",
      ink: "#2e2925",
      edge: "#624934",
      selection: "#8554ad",
      separator: "#c9bbab",
    },
    families: {
      package: { accent: "#785134", header: "#f7e1bd" },
      requirement: { accent: "#266351", header: "#dfefe7" },
    },
  },
};
type SheetProps = Readonly<{ measure: Measure }>;
type Sample = Readonly<{
  title: string;
  spec: ElementBoxSpec;
  selected?: boolean;
  collapsed?: boolean;
}>;
const samples: readonly Sample[] = [
  {
    title: "Definition",
    spec: {
      keyword: "part def",
      name: "TractionMotor",
      badges: { semantic: "abstract", verification: "pass" },
      compartments: [
        {
          title: "ports",
          items: [
            { kw: "in", text: "power : HVDCPort" },
            { kw: "out", text: "shaft : ShaftPort" },
          ],
        },
        { title: "attributes", items: ["ratedPower = kW(210)"] },
      ],
    },
  },
  {
    title: "Usage · four ports",
    spec: {
      keyword: "part",
      name: "motor : TractionMotor",
      ports: [
        { id: "power", side: "W", name: "dcIn", direction: "in" },
        { id: "shaft", side: "E", name: "shaft", direction: "out" },
        { id: "sense", side: "N", offset: 0.2, name: "sense", direction: "inout" },
        { id: "ground", side: "S", offset: 0.8, name: "ground" },
      ],
      compartments: [
        { title: "attributes", items: ["maxSpeed = rpm(18000)", "peakTorque = Nm(430)"] },
      ],
    },
  },
  {
    title: "Selected · diagnostics",
    selected: true,
    spec: {
      keyword: "requirement def",
      name: "Motor performance",
      badges: { semantic: "variation", verification: "fail", diagnostics: { errors: 12 } },
      compartments: [
        { title: "verification", items: ["peakPower >= kW(250)", "duration >= s(10)"] },
      ],
    },
  },
  {
    title: "Wrapped name · clipped text",
    spec: {
      keyword: "action def",
      name: "Calculate allowable regenerative braking torque limit",
      maxWidth: 165,
      compartments: [
        { title: "parameters", items: [{ kw: "in", text: "availableBatteryPower : Power" }] },
      ],
    },
  },
  {
    title: "Folded · warning",
    collapsed: true,
    spec: {
      keyword: "state",
      name: "Operating",
      badges: { verification: "unverified", diagnostics: { warnings: 2 } },
      compartments: [{ title: "actions", items: ["entry / initialize", "do / monitor"] }],
    },
  },
  {
    title: "Explicit family · no compartments",
    spec: { keyword: "interface", name: "tractionBus : PowerBus", family: "interface" },
  },
];

type SampleProps = SheetProps & Readonly<{ sample: Sample }>;
function SampleBox({ sample, measure }: SampleProps): JSX.Element {
  const [collapsed, setCollapsed] = useState(sample.collapsed ?? false);
  return (
    <figure>
      <figcaption>{sample.title}</figcaption>
      <div className="specimen">
        <ElementBoxSvg
          layout={layoutElement(sample.spec, measure, { collapsed })}
          selected={sample.selected}
          onToggleCompartments={(next) => setCollapsed(next.collapsed)}
        />
      </div>
    </figure>
  );
}
const declarations: readonly SysmlElement[] = [
  {
    kind: "definition",
    type: "enum",
    name: "Mode",
    compartments: [{ title: "enums", items: ["idle", "drive"] }],
  },
  { kind: "usage", type: "attribute", name: "mode", definedBy: "Mode", inherited: true },
  {
    kind: "usage",
    type: "part",
    name: "wheel",
    definedBy: "Wheel",
    reference: true,
    multiplicity: { lower: 0, upper: "*" },
    aliases: ["rim"],
  },
  { kind: "definition", type: "calc", name: "Torque", modifier: "abstract" },
  {
    kind: "usage",
    type: "requirement",
    name: "peakPower",
    shortName: "R1",
    definedBy: "PowerLimit",
  },
  { kind: "usage", type: "verification", name: "benchTest", definedBy: "TestRig::Run" },
];
const families: Readonly<Record<ElementFamily, string>> = {
  part: "Motor",
  item: "Signal",
  requirement: "Power",
  action: "Accelerate",
  state: "Ready",
  interface: "Bus",
  port: "Output",
  constraint: "Limit",
  allocation: "Mapping",
  other: "Element",
};
function Elements({ measure }: SheetProps): JSX.Element {
  return (
    <section aria-label="Elements" className="sheet">
      <div className="samples">
        {samples.map((sample) => (
          <SampleBox key={sample.title} measure={measure} sample={sample} />
        ))}
      </div>
      <div className="families">
        {Object.entries(families).map(([keyword, name]) => (
          <ElementBoxSvg key={keyword} layout={layoutElement({ keyword, name }, measure)} />
        ))}
      </div>
    </section>
  );
}
function Packages({ measure }: SheetProps): JSX.Element {
  return (
    <section aria-label="Packages" className="sheet packages">
      <PackageSvg
        layout={layoutPackage(
          {
            name: "Vehicle",
            compartments: [
              {
                title: "members",
                items: [
                  { kw: "part def", text: "Vehicle" },
                  { kw: "item def", text: "Fuel" },
                ],
              },
            ],
          },
          measure,
        )}
      />
      <PackageSvg
        layout={layoutPackage({ name: "Shared", dashed: true, keyword: "private" }, measure)}
      />
      <PackageSvg
        layout={layoutPackage(
          { name: "Drive", keyword: "alias", forTarget: "Propulsion" },
          measure,
        )}
      />
      <div className="frame">
        <PackageSvg
          layout={layoutPackage(
            { name: "Powertrain", frame: true, minWidth: 280, minHeight: 146 },
            measure,
          )}
        />
        <div className="child">
          <ElementBoxSvg
            layout={layoutElement({ keyword: "part", name: "drive : Drive" }, measure)}
          />
        </div>
      </div>
    </section>
  );
}
function specimenConnector(kind: ConnectorKind): ConnectorSpec {
  if (kind === "transition") {
    return behaviorConnector({ kind, trigger: "PlugIn", guard: "safe", effect: "startSession" });
  }
  if (kind === "succession") {
    return behaviorConnector({ kind, guard: "ready" });
  }
  if (kind === "elseBranch" || kind === "stateSuccession") {
    return behaviorConnector({ kind });
  }
  if (kind === "flow" || kind === "successionFlow") {
    return behaviorConnector({ kind, payload: "EnergyReading" });
  }
  return { kind, label: kind };
}
function Connectors({ measure }: SheetProps): JSX.Element {
  const extra = Math.ceil(connectorKinds.length / 2) * 48;
  const height = extra + 126;
  return (
    <section aria-label="Relationships" className="sheet lines">
      <svg
        width="1000"
        height={height}
        viewBox={"0 0 1000 " + height}
        role="img"
        aria-label="Relationship types"
      >
        {connectorKinds.map((kind, i) => {
          const x = (i % 2) * 520 + 18,
            y = Math.floor(i / 2) * 48 + 24;
          const end = x + 444;
          return (
            <g key={kind}>
              <ConnectorSvg
                selected={kind === "references"}
                layout={layoutConnector(
                  {
                    source: { x, y },
                    target: { x: end, y },
                    sourcePosition: "right",
                    targetPosition: "left",
                    data: specimenConnector(kind),
                  },
                  measure,
                )}
              />
            </g>
          );
        })}
        <ConnectorSvg
          layout={layoutConnector(
            {
              source: { x: 18, y: extra + 24 },
              target: { x: 462, y: extra + 98 },
              sourcePosition: "right",
              targetPosition: "left",
              data: { kind: "satisfy", labelAt: 0.22 },
            },
            measure,
          )}
        />
        <ConnectorSvg
          layout={layoutConnector(
            {
              source: { x: 540, y: extra + 62 },
              target: { x: 618, y: extra + 62 },
              sourcePosition: "right",
              targetPosition: "left",
              data: { kind: "connect", label: "signal flow" },
            },
            measure,
          )}
        />
        <ConnectorSvg
          layout={layoutConnector(
            {
              source: { x: 725, y: extra + 62 },
              target: { x: 982, y: extra + 62 },
              sourcePosition: "right",
              targetPosition: "left",
              data: {
                kind: "definedBy",
                label: "manual route",
                waypoints: [
                  { x: 730, y: extra + 62 },
                  { x: 730, y: extra + 30 },
                  { x: 902, y: extra + 30 },
                  { x: 902, y: extra + 62 },
                ],
              },
            },
            measure,
          )}
        />
      </svg>
    </section>
  );
}
function Gallery(): JSX.Element {
  const [theme, setTheme] = useState<Theme>("Family colors");
  const [accent, setAccent] = useState("#9e4026");
  const [header, setHeader] = useState("#fce5d8");
  const appearance =
    theme === "Custom"
      ? { ...palettes.Custom, families: { ...palettes.Custom.families, part: { accent, header } } }
      : palettes[theme];
  const [measure] = useState(createBrowserMeasure);
  return (
    <main {...notationTheme(appearance)}>
      <header>
        <div>
          <small>SYSML V2</small>
          <h1>Notation reference</h1>
        </div>
        <nav aria-label="Appearance">
          {themes.map((t) => (
            <button type="button" key={t} aria-pressed={t === theme} onClick={() => setTheme(t)}>
              {t}
            </button>
          ))}
        </nav>
      </header>
      {theme === "Custom" && (
        <div className="palette-editor">
          <strong>Part appearance</strong>
          <label>
            <input
              type="color"
              value={accent}
              onChange={(event) => setAccent(event.currentTarget.value)}
            />{" "}
            Outline and keyword
          </label>
          <label>
            <input
              type="color"
              value={header}
              onChange={(event) => setHeader(event.currentTarget.value)}
            />{" "}
            Header fill
          </label>
          <button
            type="button"
            onClick={() => {
              setAccent("#9e4026");
              setHeader("#fce5d8");
            }}
          >
            Reset colors
          </button>
        </div>
      )}
      <h2>Elements</h2>
      <Elements measure={measure} />
      <h2>Packages</h2>
      <Packages measure={measure} />
      <h2>Declarations</h2>
      <section aria-label="Declarations" className="sheet samples">
        {declarations.map((declaration) => (
          <SampleBox
            key={declaration.name}
            measure={measure}
            sample={{ title: declaration.type, spec: sysmlElement(declaration) }}
          />
        ))}
      </section>
      <h2>Control nodes</h2>
      <section aria-label="Control nodes" className="sheet controls">
        {controlKinds.map((control) => (
          <figure key={control}>
            <div>
              <ControlSvg layout={layoutControl({ control })} />
            </div>
            <figcaption>{control}</figcaption>
          </figure>
        ))}
      </section>
      <h2>Relationships</h2>
      <Connectors measure={measure} />
    </main>
  );
}
const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing gallery root");
}
createRoot(root).render(<Gallery />);
