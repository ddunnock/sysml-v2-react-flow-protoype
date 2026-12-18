# SysML v2 notation — React Flow prototype

A standalone TypeScript/React implementation of the graphical notation design sketches in
[ddunnock/sv2, ui/shell](https://github.com/ddunnock/sv2/tree/ui/shell/docs/design/deal-diagram-examples).
Source snapshot: commit `695058af3ce8e42883fc2da34106c8ce38ef4969`.

This standalone prototype uses React Flow 12.10.2 and Vite+. React Flow supplies the HTML
node wrappers and the SVG edge layer. React renders the SysML content as SVG.
The sketches guide the design. They do not establish SysML v2 conformance.

## Run

Use Node.js `^26.12.1` and pnpm `12.23.0`.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run dev
```

Open the URL that Vite shows. Before the first full check, install the Chromium headless shell.
Run `pnpm run visual:install` with network access, or supply the browser cache for this Playwright version.
Then run the checks and make an offline preview.

```bash
pnpm run check
pnpm run preview
```

Open `preview.html` in a browser. The file includes the JavaScript, CSS and license notices.
The preview makes no network requests.

Select **Model** to open the [electric drive](test/visual/baselines/model-integration.png).
The two inverter boxes refer to the same part. Fold the upper box and move the Torque request label.
Select **Review B** in the inspector. Review the changes and select **Apply revision B**.

The inverter type changes to SiCInverter and the lower box shows 160 kW.
The upper box stays folded. The label changes to Torque demand and keeps its position along the connector.

Select **Review C** to [inspect the proposed removal](test/visual/baselines/review-changes.png) of the monitor and its connector.
**Cancel** keeps the diagram and undo history intact.
Apply C to remove the two items from the canvas. Apply B again to recover their layout.
You can save and reopen C before you return to B.

Select **Hierarchy** to inspect the [charging station](test/visual/baselines/hierarchy.png).
Fold the converter to see how its [external connections stay visible](test/visual/baselines/hierarchy-folded.png).
Select **Move nodes**. Drag the Active state down to increase the height of the Connected state and the station.

Select **Action flows** to see [parallel checks and typed payloads](test/visual/baselines/action-flows.png).
Select the fork or join to inspect the number of branches.
Select **States** to see [the charging session](test/visual/baselines/states.png).
Fold the Charging state or drag a transition label along its line.

Select **SysML relationships** to see [12 binary relationships](test/visual/baselines/sysml-relationships.png).
Select a box or line to see the applicable section and any findings in the inspector.
See [notation coverage](docs/notation-coverage.md) for the checked forms and limitations.

Select **Corridors** to inspect [parallel signals around a controller](test/visual/baselines/shared-corridors.png).
Set **Line spacing** to zero, then increase it to 18. Select **Move nodes** and drag the controller down.
The upper wire straightens when the controller clears its path. Click **Undo** to restore the previous geometry.

Select **Routing** to open the [line jump example](test/visual/baselines/routing.png).
Drag **Power supply** across a vertical line. The jump changes to a gap around the text.
Select **Move nodes** and drag the controller clear of the lower bus. The bus becomes straight.
Select **Reset** to restore the example.

## Author a diagram

Select **Author**. To start with an empty canvas, select **Clear diagram** in an example without a linked model.
Use **Undo** to restore the diagram.

1. Enter a name in **Elements**. Drag **Part** onto the canvas or click **Part** to insert it.
2. Select **Ports**. Enter a port name, select a side and direction, and click **Add port**.
3. Add a second part with an input port.
4. Select **Connect**. Drag from the output port to the input port. Green circles show valid targets. Red squares show invalid targets.
5. For keyboard access, select **From** and **To**. Select **Create connector**.
6. To [change an endpoint](test/visual/baselines/authoring.png), select the connector. Change an attachment and select **Reconnect**.

To move a port, select it in **Ports**. Change the side or offset and select **Update port**.
Disconnect the port before you remove it or change its direction or type.

With focus on the canvas, use Ctrl+C, Ctrl+V or Ctrl+D to copy, paste or duplicate elements.
Use Command on macOS. The clipboard stays in the current diagram.
Delete removes the selection, its children and their incident connectors in one step.

In **Model**, the source model controls its elements and relationships.
New elements and connectors stay local to the diagram.
If a revision removes an attachment that a local connector uses, change that connector before you apply the revision.

## Edit a diagram

In **Hierarchy**, select a direction and click **Arrange** to [reposition the visible elements](test/visual/baselines/arranged-hierarchy.png).
The editor keeps children in their containers. It restores automatic routes for visible connectors.
Use **Undo** to restore the positions and the manual routes.

Select **Move nodes** and drag an element. Guides appear when its edges or center align with a sibling.
Select **Snap to grid** to move nodes and bends in steps of 20 diagram units.
Grid positions take priority over the guides.

In **Routing**, select the Power supply line and click **Add bend**.
Drag the [round handle](test/visual/baselines/edit-bends.png) or use the arrow keys.
Hold Shift for a step five times as large.
Double-click a handle or press Delete to remove it.
Select **Auto route** to remove all manual bends from that connector.

Use Ctrl+Z to undo and Ctrl+Shift+Z or Ctrl+Y to redo. On macOS, use Command in place of Ctrl.
The editor keeps the last 100 changes. Each drag counts as one change.

Undo leaves the viewport in place. Select **Fit view** if necessary.
When you switch examples, the editor discards unsaved edits and history.

## Keyboard navigation

Select [Find & keyboard help](test/visual/baselines/diagram-finder.png) in the canvas footer.
Search by name, connector label or occurrence ID. The dialog shows the first 30 matches.
Press Enter to focus the first match. To choose another match, press Tab and then Enter.

Search includes items outside the viewport. It excludes hidden children of folded containers.

| Key | Action |
| --- | --- |
| / | Open search and keyboard help from the canvas. |
| I | Move focus from the canvas to the inspector. |
| Page Up or Page Down | Go to the previous or next item in diagram order. |
| Home or End | Go to the first or last item. |
| Enter or Space | Select a focused element or connector. Activate a fold button. |
| Enter on a link | Follow the model reference. |
| Arrow keys | Move a selected unlocked element, a focused bend or a connector label. Hold Shift for larger steps. |
| Delete or Backspace on a bend | Remove the bend and return focus to the connector. |
| Escape | Close the dialog or return from a control to its item. On the item, clear selection. |

Use Tab and Shift+Tab for individual controls. The **Skip to inspector** button follows the search button in the tab order.
On a connector label, Home and End set the position to 0% and 100%.
Page Up and Page Down change it by ten percentage points.

## Save and open diagrams

Use **File** to save a diagram. The editor does not save edits automatically.

- Select **Save in browser** to replace the local copy for this example. Each example has one save.
- Select **Open saved** to review the local copy. Select **Open diagram** to discard unsaved edits and load that copy.
- Select **Remove browser save** to delete the local copy. The current diagram stays open.
- Select **Export JSON** to download a file. Use this option to transfer a diagram or keep multiple versions.
- Select **Import JSON** and choose a file. Check the title and counts before you select **Open diagram**.

Try the [motor example](example.sysml-diagram.json). The file contains all the elements and connectors for that view.
An import opens the matching example tab if the document ID identifies an example.
Other documents open in the current tab. An import leaves the browser save unchanged.

On startup, the prototype opens the last browser save. Each tab loads its own save when you return.
**Reset** restores the graph from the start of the current session.
To restore the original example, remove its browser save and reopen the tab.
Browser storage can be unavailable for local files or private sessions.
Keep a JSON copy for future use.

## Export and print

Select **File**. Select **Export SVG, PNG or print / PDF** to open the [publication preview](test/visual/baselines/publish-diagram.png).

The preview includes elements outside the viewport. It preserves folds, label positions, line jumps and manual bends.
The output excludes editor controls, guides and selection marks. The appearance setting affects only the publication.

- Select **Export SVG** for a vector image with selectable text and an embedded stylesheet.
- Select a PNG scale from 0.5× to 4×. Select **Export PNG** to save the image at the indicated pixel dimensions.
- For a printed copy or a PDF, select the paper, orientation and margin. Select **Fit to page** or **Tile at 100%**.
- Use **Previous** and **Next** to check the sheets. Select **Print / Save as PDF**.
- In the browser print dialog, select a printer or **Save as PDF**. Use the same paper size, 100% scale and no additional margins.

The image files contain the entire diagram without page captions. SVG files can contain occurrence IDs and model references.
Use JSON to retain editable diagram data.

The default page is A4 landscape with 10 mm margins. The optional footer contains the title and sheet number.
Tiles run from left to right and then from top to bottom. They use 96 diagram units per inch.

The preview limits a print job to 100 sheets. PNG files can have up to 32 million pixels and 16,384 pixels per side.
For larger diagrams, use SVG or decrease the PNG scale.

## Standalone SVG

[Open the standalone example](example.svg). Run `pnpm run example` to regenerate it.
[The example generator](tools/render-example.tsx) renders a package, two elements and a connector with React on Node.
It embeds the stylesheet in the SVG. The file requires no scripts or external assets.

The example estimates character widths. For exact text layout, supply metrics for the font that the viewer uses.

To publish a version 1 document, supply the same text metrics that you use on the canvas.

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import type { DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";

export function publish(doc: DiagramDocument, measure: Measure): string {
  const publication = layoutPublication(doc, measure, { padding: 20 });
  return renderToStaticMarkup(<DiagramSvg publication={publication} />);
}
```

Pass a `theme` override or `transparent` to `DiagramSvg` if necessary.
The SVG uses local fonts. A different font can change text widths.
For browser downloads, pass a mounted SVG element to `svgBlob(svg)` or `await pngBlob(svg, scale)`.
Use `planPages(publication.bounds, options)` for page dimensions in millimetres and the number of rows and columns.

## What is implemented

| Module | Responsibility | Reference design |
|---|---|---|
| `model/notation.ts`, `notation/flow-types.ts` | Renderer-neutral element, compartment, badge, port, namespace and relationship presentation fields and React Flow adapter types | Component contracts |
| `model/hierarchy.ts`, `notation/hierarchy.ts` | Parent and child coordinates, container size, visibility and React Flow integration | [Hierarchy example](src/demo/hierarchy-fixture.ts) |
| `model/behavior.ts`, `svg/ControlSvg.tsx`, `notation/Control.tsx` | Control symbols, action and state connectors, and state subactions | SysML 2.0 sections 8.2.3.16–18 |
| `model/measure.ts`, `browser/text-metrics.ts` | Cached text measurement, content-driven sizing, truncation, wrapping, fold geometry, badge slot ordering | RG-1, RG-9.2/3/7/8 |
| `svg/ElementBoxSvg.tsx` | Square definitions, rounded usages, measured text, compartments, fold footer, fixed-order badges, element/member navigation | ElementBox |
| `svg/PackageSvg.tsx` | Folder shape, tab/body name placement, imported dashed outline, alias text, member lists, transparent frames | Package, RG-9.10 |
| `svg/Port.tsx`, `notation/NotationHandles.tsx` | Boundary port shapes, direction arrows, labels, hidden source/target handles at the outer face | RG-9.9 |
| `model/geometry.ts` | Closed relationship registry, polyline route, glyph shortening, rounded bends, inline label gaps, approach warnings | RG-3, RG-10 |
| `svg/ConnectorSvg.tsx` | Source/target SVG glyphs, keyword/name labels, selection, identity-based navigation | Connector |
| `svg/notation.css` | Standard and Family colors palettes in light and dark modes. The theme does not affect measurement | RG-9.6 |
| `notation/registry.ts` | React Flow node/edge registries | Integration boundary |
| `demo/behavior-fixtures.ts` | Charging checks, meter data and state transitions | [Behavior notation](docs/notation-coverage.md#behavior) |
| `demo/fixtures.ts` | Propulsion, routing, SysML relationships and the component catalog | Example View |
| `demo/App.tsx` | Canvas, fit/pan/zoom, part/relationship inspector, fold, theme switching, selectable positioning preview, label position control | Wireframe |

The registry has 28 connector types. The ten original types are
subclassification, definedBy, compositeOf, memberOf, redefines, references,
association, variation, timeslice, and connect. The owner-end marker is at the source for
composition, non-composite membership, variation and time-slice connectors. Connection
has no glyph.

If the endpoint glyph consumes the route, the tooltip retains the label. Otherwise, the renderer centers each label in a gap on a usable segment. It uses an opaque halo if no gap fits. Supply an optional normalized `labelAt` to reposition a label.

## Integrating and reusing the components

### Public API

Run `pnpm run build:library` in this repository. The build creates a private ESM archive in `dist/`.
It includes JavaScript, TypeScript declarations, CSS, the license and a [consumer guide](docs/library.md).
Install the archive from your application directory. Adjust the path to the archive as necessary.

```bash
pnpm add ../sysml-v2-react-flow-prototype/dist/sysml-v2-react-flow-prototype-0.18.0.tgz
```

The host supplies the peer dependencies for each layer. Use one copy of React in the application.

| Layer | Host dependencies |
|---|---|
| Model, layout, attachments and connectors | None |
| Browser text measurement | Browser canvas API |
| SVG components | React `^19.2.0` and a renderer such as React DOM `^19.2.0` |
| React Flow canvas | React and React DOM `^19.2.0`, plus `@xyflow/react` `^12.10.2` |

For TypeScript applications, install the React types for the host version if you use React.
Use `NodeNext` or `bundler` module resolution. The archive requires no source aliases.
Use the package name `sysml-v2-react-flow-prototype` with a suffix from this table.

| Suffix | Public contract |
|---|---|
| `/publication` | `layoutPublication`, `Publication`, `PublicationOptions`, `planPages`, `PageOptions` and `PagePlan` |
| `/svg/diagram` | `DiagramSvg` and `DiagramSvgProps` for a complete static diagram |
| `/browser/export` | `svgBlob`, `pngBlob` and `rasterSize` for local image downloads |
| `/delta` | `ModelDelta`, `diffModel` and `applyModelDelta` for incremental model updates |
| `/synchronization` | `synchronizeModel`, `synchronizeDelta`, `SyncResult` and `SyncIssue` for review and layout recovery |
| `/integration` | `projectModel`, `ModelSnapshot`, `ModelView`, `ModelElement`, `ModelRelationship` and occurrence types |
| `/document` | `createDiagram`, `serializeDiagram`, `parseDiagram`, `DiagramDocument`, `DiagramSettings`, `DiagramNode`, `DiagramEdge` and `SuspendedLayout` |
| `/arrange` | `arrangeDiagram`, `arrangeWithProvider` and `nativeLayout` for sibling placement |
| `/elk` | `createElkLayout` for a host-supplied ELK engine |
| `/editing` | `resolveMove`, `snapPoint`, `insertBend`, `history`, `commit`, `undo` and `redo` |
| `/flow/accessibility` | `createAccessibleGraph`, `useDiagramNavigation`, `AccessibleGraph` and `DiagramItem` |
| `/flow/editor` | `useDiagramEditor`, `DiagramGraph` and `DiagramEditor` |
| `/flow/edit-overlay` | `EditOverlay` for guides and bend handles |
| `/hierarchy` | `layoutHierarchy`, `createHierarchyLayout`, `HierarchyNode` and `Placement` for standalone diagrams |
| `/flow/hierarchy` | `layoutFlowHierarchy` and `createFlowHierarchy` for controlled React Flow diagrams |
| `/behavior` | `layoutControl`, `controlKinds`, `stateUsage`, `behaviorConnector` and their input types |
| `/svg/control` | `ControlSvg` and `ControlSvgProps` |
| `/sysml` | `sysmlElement`, `checkElement`, `checkControl`, `checkRelationship`, `elementClauses` and `relationshipRules` |
| `/model` | Element, package, port and connector specifications, `modelRef`, families and connector kinds |
| `/layout`, `/layout/types` | `Measure`, `layoutElement`, `layoutPackage` and their measured records |
| `/libavoid` | `createLibavoidProvider` for a host-supplied orthogonal router |
| `/routing` | `layoutConnectors`, `createConnectorRouter`, `nodeTextBounds`, `projectLabel` and `RoutingOptions` |
| `/flow/routing` | `layoutFlowConnectors`, `createFlowRouter` and `checkFlowRelationship` for controlled nodes and edges |
| `/connectors` | `ConnectorInput`, `layoutConnector` and `ConnectorLayout` |
| `/attachments` | Side and port attachments, local coordinates and `layoutAttachments` |
| `/interactions` | `viewElementId`, `ElementView`, `FoldRequest` and `Navigate` |
| `/browser` | `createBrowserMeasure` for browser font metrics |
| `/svg/element-box`, `/svg/package`, `/svg/connector` | Named SVG components and their props types |
| `/theme` | `notationTheme`, `NotationTheme`, `NotationThemeProps` and `colorRoles` |
| `/styles.css` | Shared notation styles and theme classes |
| `/flow`, `/flow/types` | `nodeTypes`, `edgeTypes`, `NotationNode`, `ControlNode` and `ConnectorEdge` |
| `/flow/context`, `/flow/handles` | `DiagramContext`, `DiagramServices`, `useDiagram` and `handleId` |

There is no root entry point. Keep source paths, demo fixtures and internal helpers out of application imports.
The [contract tests](test/public-api.test.ts) check the layout types, identities, registry keys and handle format.
The [gallery](test/visual/gallery.tsx) shows how to use the SVG components together.

### Render behavior

Use the `control` node type for [control symbols](test/visual/baselines/control-nodes.png).
Actions and states use `elementBox`. The functions below work without React Flow.

```tsx
import { behaviorConnector, layoutControl, stateUsage } from "sysml-v2-react-flow-prototype/behavior";
import { ControlSvg } from "sysml-v2-react-flow-prototype/svg/control";

export const fork = <ControlSvg layout={layoutControl({ control: "fork", span: 120 })} />;
export const charging = stateUsage({
  name: "Charging", entry: "closeRelay", do: "regulateCurrent", exit: "openRelay",
});
export const begin = behaviorConnector({
  kind: "transition", trigger: "PlugIn", guard: "safe", effect: "startSession",
});
export const reading = behaviorConnector({ kind: "flow", payload: "MeterSample" });
```

Supply the result of `behaviorConnector` as the edge data. Supply guard text without square brackets.
Use `parameter: true` on an action port and set its direction to `out`, `in` or `inout`.
Pass the port ID to `handleId`. The parameter sits outside the box.
Use `checkFlowRelationship(edge, nodes)` to examine the parameter at each end.

Fork and join bars have a center handle on each side.
Horizontal bars also have port handles `N1`, `N2`, `S1` and `S2`.
Vertical bars have `W1`, `W2`, `E1` and `E2`.
The numbered handles are at 25% and 75% of the span. The minimum span is 32 units.
See [the two examples](src/demo/behavior-fixtures.ts) for the node and handle assignments.

### Check a SysML relationship

The `/sysml` module works without React. Use the returned boxes with the usual layout functions.
The `satisfy` connector supplies its own «satisfy» caption.

```tsx
import { checkRelationship, sysmlElement } from "sysml-v2-react-flow-prototype/sysml";

const motor = sysmlElement({ kind: "usage", type: "part", name: "motor", definedBy: "Motor" });
const power = sysmlElement({
  kind: "usage",
  type: "requirement",
  shortName: "R1",
  name: "peakPower",
});
export const result = checkRelationship({ kind: "satisfy" }, motor, power);
```

Inspect `result.clause` and `result.findings`. A null clause indicates an unsupported form.
An empty list of findings applies only to the [documented checks](docs/notation-coverage.md).

### Render an element without React Flow

The layout functions accept a text measurement function.
The SVG components receive immutable layout records. They run without a browser or provider.
Use `createBrowserMeasure` for browser measurements. Replace the measurement function when the available fonts change.

```tsx
import type { JSX } from "react";
import { layoutElement, type Measure } from "sysml-v2-react-flow-prototype/layout";
import type { ElementBoxSpec } from "sysml-v2-react-flow-prototype/model";
import { ElementBoxSvg } from "sysml-v2-react-flow-prototype/svg/element-box";
import { notationTheme } from "sysml-v2-react-flow-prototype/theme";
import "sysml-v2-react-flow-prototype/styles.css";

type PreviewProps = Readonly<{ element: ElementBoxSpec; measure: Measure }>;

export function Preview({ element, measure }: PreviewProps): JSX.Element {
  const layout = layoutElement(element, measure);
  const theme = notationTheme({
    palette: "family",
    mode: "light",
    colors: { selection: "#8554ad", edge: "#624934" },
    families: { part: { accent: "#9e4026", header: "#fce5d8" } },
  });
  return (
    <div {...theme}>
      <ElementBoxSvg layout={layout} />
    </div>
  );
}
```

Use `layoutPackage` with `PackageSvg`. Place `ConnectorSvg` inside a parent SVG and supply the result of `layoutConnector`.
Node coordinates are local. Connector coordinates use the parent diagram.

### Integrate with React Flow

Import the React Flow stylesheet before the notation stylesheet.
For strict side-effect checks, use your bundler’s CSS declarations. If none are available,
add `declare module "@xyflow/react/dist/style.css";` to a global `.d.ts` file.
Use `modelRef` to validate each navigation identity before you construct a node or edge.

```tsx
import { ReactFlow, useNodesState, useEdgesState } from "@xyflow/react";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import { useState, type JSX } from "react";
import { createBrowserMeasure } from "sysml-v2-react-flow-prototype/browser";
import { modelRef, type ModelRef } from "sysml-v2-react-flow-prototype/model";
import { handleId } from "sysml-v2-react-flow-prototype/flow/handles";
import type { NotationNode, ConnectorEdge } from "sysml-v2-react-flow-prototype/flow/types";
import { DiagramContext } from "sysml-v2-react-flow-prototype/flow/context";
import { nodeTypes, edgeTypes } from "sysml-v2-react-flow-prototype/flow";
import "@xyflow/react/dist/style.css";
import "sysml-v2-react-flow-prototype/styles.css";

const nodes: NotationNode[] = [
  {
    id: 'motor-usage',
    type: 'elementBox',
    position: { x: 40, y: 100 },
    data: {
      keyword: 'part',
      name: 'motor : Motor',
      ref: modelRef('opaque-model-identity-1'),
      compartments: [{ title: 'attributes', items: ['peakPower = kW(250)'] }],
    },
  },
  {
    id: 'motor-def',
    type: 'elementBox',
    position: { x: 360, y: 100 },
    data: { keyword: 'part def', name: 'Motor', ref: modelRef('opaque-model-identity-2') },
  },
];

const edges: ConnectorEdge[] = [{
  id: 'definition-relationship',
  type: 'connector',
  source: 'motor-usage',
  target: 'motor-def',
  sourceHandle: handleId({ side: 'E' }, 'source'),
  targetHandle: handleId({ side: 'W' }, 'target'),
  data: { kind: 'definedBy', label: 'defined by', ref: modelRef('opaque-relationship-identity') },
}];

type ModelViewProps = Readonly<{ onNavigate: (ref: ModelRef) => void }>;

export function ModelView({ onNavigate }: ModelViewProps): JSX.Element {
  const [measure] = useState(createBrowserMeasure);
  const [items, , onNodesChange] = useNodesState(nodes);
  const [lines, setLines, onEdgesChange] = useEdgesState(edges);
  const connectors = layoutFlowConnectors(items, lines, { measure });
  function onLabelMove({ id, labelAt }: { id: string; labelAt: number }): void {
    setLines(all => all.map(edge => edge.id === id && edge.data
      ? { ...edge, data: { ...edge.data, labelAt } }
      : edge));
  }
  return (
    <DiagramContext value={{ measure, onNavigate, connectors, onLabelMove }}>
      <div className="sysml-notation family-colors" style={{ height: 600 }}>
        <ReactFlow<NotationNode, ConnectorEdge>
          nodes={items} edges={lines}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          nodesConnectable={false} deleteKeyCode={null} fitView
        />
      </div>
    </DiagramContext>
  );
}
```

Use `handleId({ port: "E" }, "source")` for a port named E. Use `handleId({ side: "E" }, "source")` for the east boundary.
Regenerate stored handle IDs with this function. Give each port a unique, nonempty ID within its node.

### Route connectors together

Use `layoutFlowConnectors` with the current nodes, edges and measurement function.
It resolves parent positions and port anchors and reserves the space for visible text.
Supply the result as `DiagramContext.connectors`. Recalculate it after a move, fold or label change.
Without the map, each edge uses its own route.

For standalone SVG, call `layoutConnectors(inputs, measure, options)` once for the diagram.
Each input extends `ConnectorInput` with a unique `id`. Use that ID to retrieve the layout from the result.
Pass the layout to `ConnectorSvg`. Use the same diagram coordinates for all points and rectangles.

| Option | Use |
|---|---|
| `obstacles` | Supply opaque node rectangles. The router reserves 10 units of clearance around each body. |
| `textBounds` | Supply unpadded text rectangles. Use `nodeTextBounds(layout, origin, measure)` for port names and transparent frames. |
| `textPadding` | Add space on each side of text. The default is 6 diagram units. |
| `parallelSpacing` | Request space between parallel runs in diagram units. Zero disables separation. |
| `pathProvider` | Supply automatic paths between the fixed approach points. See [Libavoid integration](docs/library.md#optional-libavoid-routing). |
| `jumpRadius` | Set the radius of a horizontal jump. The default is 7 units. Use zero to disable jumps. |

Manual bends take priority. The router then processes automatic connectors in input order.
It tries to separate shared segments without moving the endpoints or entering a blocked area.
Narrow channels and common endpoints can still cause overlap.

The demo saves `settings.parallelSpacing` with the diagram. The range is 0 to 64 units.
The default is zero except in **Corridors**. Publication uses the saved value unless you supply an override.

The React Flow adapter accepts these options in `{ measure, routing: options }`.
Horizontal lines jump over vertical lines at clear crossings. The vertical stroke breaks at the top of the arc.
Text takes priority over jumps. Every route has gaps around the reserved text, independent of the paint order.

Drag a label along the line or select the edge and use **Label position**.
Focus the label and use the arrow keys for small adjustments. Hold Shift for larger steps.
Home and End request the first and last available positions.

The host stores `labelAt` from 0 to 1 along the route after glyph clearance.
For standalone SVG, use `onLabelMove(labelAt)` on `ConnectorSvg`.
Omit the callback to keep labels static.

### Customize a diagram theme

Apply `notationTheme()` to a wrapper around the entire diagram or to the parent SVG.
The function returns `className` and `style`. Merge the values with any other wrapper styles.
Import `/styles.css` once. The defaults are `palette: "standard"` and `mode: "light"`.

| Palette | CSS classes | Result |
|---|---|---|
| `standard` | `sysml-notation plain` | Monochrome elements |
| `family` | `sysml-notation family-colors` | Distinct accents and headers for each family |

For dark mode, use `mode: "dark"` or add the `dark` class.
The original `brand` class remains an alias for `family-colors`.
Each diagram root has its own defaults. Nested diagrams can use independent themes.

Use CSS color values for the 13 roles in `colors`. Each role has a CSS property with the prefix `--sysml-`.

| Purpose | Roles |
|---|---|
| Canvas and surfaces | `background`, `paper`, `header` |
| Text and lines | `ink`, `muted`, `keyword`, `edge`, `outline`, `separator` |
| Interaction and diagnostics | `selection`, `success`, `warning`, `error` |

Use `background: var(--sysml-background)` on the host surface to paint the canvas.
The family accent controls the outline and keyword. The family header controls the header fill.
Family values take precedence over general colors. Selection takes precedence over the family outline.
Specify `package` for folders and `other` for unclassified elements.

For a CSS override, add a class to the diagram root. The example changes the part colors and connector stroke.

```css
.motor-view {
  --sysml-part-accent: #9e4026;
  --sysml-part-header: #fce5d8;
  --sysml-edge: #624934;
}
```

Colors do not change font metrics, port positions or connector routes.
Open the gallery and select **Custom** to edit the part colors and inspect the result.

### Control interactions

The host owns the view state. Omit `onNavigate` to disable links. Omit `onFold` to hide fold controls.

For controlled React Flow nodes, supply `onFold` in `DiagramContext`.
Its request contains the occurrence ID and the requested `collapsed` value.
Update `data.view.collapsed` on that occurrence to accept the request.
[The demo](src/demo/App.tsx) implements this pattern.

For standalone SVG, pass `onToggleCompartments` to `ElementBoxSvg`.
Supply the new view state as the third argument to `layoutElement` and render its result.
Keep the semantic `ModelRef` separate from the occurrence ID. Multiple nodes can refer to the same model element.

### Fit containers to their children

Set `data.container: {}` on a part, action or state. Use `data.frame: true` for a package.
Supply the parent occurrence ID in `parentId` and specify child positions relative to the top left of that parent.

Use stable occurrence IDs and opaque navigation references. Keep source file offsets out of the IDs.
Several occurrences can refer to the same model element.
The layout rejects duplicate IDs, cycles, absent parents and parents without a container or frame.

```tsx
import { layoutFlowHierarchy } from "sysml-v2-react-flow-prototype/flow/hierarchy";
import { layoutFlowConnectors } from "sysml-v2-react-flow-prototype/flow/routing";
import type { ConnectorEdge, NotationNode } from "sysml-v2-react-flow-prototype/flow/types";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";

export function arrange(nodes: NotationNode[], edges: ConnectorEdge[], measure: Measure) {
  const graph = layoutFlowHierarchy(nodes, edges, measure);
  const connectors = layoutFlowConnectors(graph.nodes, graph.edges, { measure });
  return { ...graph, connectors };
}
```

Keep the original nodes and edges in host state. Apply edits, moves and fold requests to those records.
Run the two layout functions again after each change.
Pass the resulting nodes and edges to React Flow and the connector map to `DiagramContext`.
If you save the calculated sizes as minimum dimensions, containers cannot shrink.
Omit `extent: 'parent'` when a child must move beyond the current boundary to enlarge the parent.

The layout measures children first. It includes their visible ports and labels.
Each container reserves space for its header, feature rows and fold control.

Use `container.minWidth`, `container.minHeight` and `container.padding` to set dimensions in diagram units.
The default padding is 24 units. A child cannot move above the content area or beyond its left margin.
The parent grows to the right and down. Measurement alone preserves sibling positions. Use the [editing functions](#editing-api) to prevent overlap.

A fold hides the descendants and their incident edges. A second fold at a higher level preserves the first fold.

To connect a boundary port, use `handleId({ port: "ac" }, "target")` for the external line.
Use `handleId({ port: "ac", inside: true }, "source")` for the internal line.
These handles face opposite directions. The host supplies the two edges.
The router avoids unrelated containers on automatic routes. Explicit waypoints stay in diagram coordinates.

For standalone SVG, call `layoutHierarchy(nodes, measure)`.
The result lists parents before children. Skip hidden entries and draw each layout at its `absolute` coordinates.
The `position` field retains parent coordinates and accounts for the node origin.
Use `avoid` on a single `RoutedInput` for rectangles that only that connector must bypass.
See the [standalone generator](tools/render-example.tsx) and the [interactive example](src/demo/hierarchy-fixture.ts).

### Make a React Flow diagram accessible

Call `useDiagramNavigation(editor.graph, detailZoom)` inside the React Flow provider.
Pass the returned `nodes` and `edges` to React Flow.
Attach `stage` as the wrapper ref and `onKeyDownCapture` as its keyboard handler.
Give React Flow an accessible name with `aria-label`.

Use `items` for an index or search dialog. Call `focusItem(item)` to reveal an item without changing selection.
The optional `detailZoom` tells the hook when to fit a small item into the viewport. It defaults to zero.
The [demo](src/demo/App.tsx) adds the search and inspector shortcuts.

For names and navigation order alone, call `createAccessibleGraph()` once per canvas.
Pass each immutable graph to the returned function. The function preserves explicit labels and derives connector names from endpoints and ports.
Keep the original graph for serialization.

## Compare layout engines

1. Open **States** or **Hierarchy**.
2. Select **ELK Layered** in the **Layout engine** list.
3. Select a direction. Clear **Keep manual bends** to let the router replace the visible waypoints.
4. Click **Arrange**. Compare the bend counts and inspect the port labels.
5. Click **Undo** to restore the previous positions and bends. Click **Redo** to restore the result.

The native engine is the default. It clears visible manual bends when you click **Arrange**.
ELK keeps the original waypoint coordinates by default. A bend can then be far from its new endpoints.
The two engines use the same connector renderer. ELK can increase the bend count on a diagram with fixed port sides.

The demo starts a local worker on request. Click **Cancel** to stop the worker.
If a layout fails or the diagram changes, the editor discards the result.
The offline preview includes the worker. The library archive contains only the adapter.

Run `pnpm run benchmark:layout` to compare layout time and bend counts on five examples.
The benchmark clears manual bends and measures placement, frame fitting and routing in Node.js.
It reports the median of five runs after one warm-up run. It excludes browser rendering and worker startup.

See [Layout providers](docs/library.md#layout-providers) for integration instructions.

## Editing API

Call `arrangeDiagram(nodes, edges, { measure, direction: "right" })` for a left-to-right layout.
Use `"down"` for a top-to-bottom layout.
The function arranges visible children before their parents and returns new nodes.
It uses the input order to resolve cycles. Hidden children keep their positions.
The default gaps are 140 units between layers and 60 units between siblings in a layer.

Pass a position relative to the parent to `resolveMove(nodes, { id, position }, { measure })`.
The default alignment tolerance is 5 units. The editor reserves 12 units between siblings, including their ports and labels.
The function checks only the siblings of the node that moves.
If a container grows into another container, run `arrangeDiagram` again.

For React Flow, follow the [canvas example](src/demo/App.tsx) and the [inspector example](src/demo/EditTools.tsx).

1. Call `useDiagramEditor(initial, measure, grid)` once per diagram. Set `grid` to zero to disable grid snapping.
2. Spread `editor.events` on the common ancestor of the inspector and canvas. This groups pointer changes for undo.
3. Render `editor.graph` and pass `editor.onNodesChange` and `editor.onEdgesChange` to React Flow.
4. Supply `editor.onFold` and `editor.onLabelMove` to the diagram context. Calculate routes from `editor.graph`.
5. Render `EditOverlay` inside React Flow. Pass the selected edge, `editor.guides`, `editor.setBends` and the same grid spacing.

Use `editor.source` to read the graph before the editor calculates container sizes and visibility.
The host controls storage. Mount a new editor when you open a different diagram.
Selection and measurement changes do not create undo steps.

Call `insertBend(layout)` to add a handle on the longest segment. An optional segment index selects a specific segment.
Pass the result to `editor.setBends(edge.id, points)`.
Manual bends stay in diagram coordinates when an endpoint moves. Segments can become diagonal.
Pass an empty array to restore automatic routing.

## Model integration

The host resolves model references and supplies a typed snapshot.
The `/integration` module converts that snapshot and the view membership into a version 1 diagram document.
It runs without React, a browser or a repository connection.
See the [equipment adapter and view](src/demo/model-fixture.ts) for a complete example.

| Input | Responsibility |
|---|---|
| `ModelSnapshot` | Supply a stable model ID, a revision, elements and binary relationships. The host selects the revision. |
| `ModelElement` | Supply an opaque ID, name and declaration, package or control type. A usage can identify its definition by `definitionId`. |
| `ModelView.nodes` | Assign each visible occurrence its own ID, element ID and initial position relative to its parent. Use occurrence IDs for containment. |
| `ModelView.edges` | Map each relationship to the occurrences that represent its ends. Multiple occurrences can refer to one relationship. |
| `DiagramDocument` | Keep the last successful projection and the user's layout edits for the next refresh. |

This example uses a definition that has no box in the view. A change to its name updates the usage.

```tsx
import type { DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import { projectModel, type ModelSnapshot, type ModelView } from "sysml-v2-react-flow-prototype/integration";

const view: ModelView = {
  settings: { id: "equipment", title: "Drive", palette: "family", mode: "light", grid: 0 },
  nodes: [{ id: "left", elementId: "u1", position: { x: 40, y: 60 } }],
  edges: [],
};

export function refresh(revision: string, typeName: string, previous?: DiagramDocument) {
  const snapshot: ModelSnapshot = {
    id: "plant", revision,
    elements: [
      { id: "d1", name: typeName, type: "part", kind: "definition" },
      { id: "u1", name: "motor", type: "part", kind: "usage", definitionId: "d1" },
    ],
    relationships: [],
  };
  return projectModel(snapshot, view, previous);
}
```

Use stable IDs across revisions. Names can change. Each occurrence has a separate position and fold state.
The adapter groups members by their `group` field. It supplies navigation references for elements, members, ports and relationships.

Specify a named port on the model endpoint. Set its side and offset on each occurrence.
By default, input ports go on the west side. Other ports go on the east side.
Use `inside: true` on a view endpoint for the inner face of a boundary port.
For an endpoint without a port, specify a side or use the default east source and west target.

### Refresh a model

1. Call `createDiagram(editor.source, settings)` with the current view settings. Include the original `settings.model` binding.
2. Pass that document to `projectModel(snapshot, view, previous)`.
3. If projection succeeds, mount a new editor with the returned document. Restore its viewport and display settings.
4. If projection fails, keep the current editor and report the error.

The adapter matches the model and view IDs before it restores edits.
It retains positions and folds when the occurrence ID, model reference, node type and chain of parents match.
A connector retains its manual bends and label position when its relationship, occurrence, endpoints and handles match.
The view supplies initial positions for new or replaced occurrences. Remove obsolete occurrences from the view when the model changes.

Duplicate IDs, unresolved references, invalid containment and mismatched endpoints cause an error.
The adapter checks the references that the requested view uses. It does not validate an entire repository.
A refresh starts a new undo history so an undo cannot restore obsolete model data.
Save the refreshed document explicitly to update the browser copy.

### Review and apply changes

Use `projectModel` for strict projection. Use `synchronizeModel(next, view, previous)` to preview a complete snapshot with unresolved references.
If the host receives only changed records, use `synchronizeDelta`.
The [revision dialog](src/demo/RevisionTools.tsx) shows how to review the result before you replace the editor.

```tsx
import { diffModel } from "sysml-v2-react-flow-prototype/delta";
import type { DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import type { ModelSnapshot, ModelView } from "sysml-v2-react-flow-prototype/integration";
import { synchronizeDelta } from "sysml-v2-react-flow-prototype/synchronization";

export function preview(
  base: ModelSnapshot,
  next: ModelSnapshot,
  target: { view: ModelView; previous: DiagramDocument },
) {
  const delta = diffModel(base, next);
  return synchronizeDelta(base, delta, target);
}
```

Supply the base snapshot and its diagram from the same revision.
A delta identifies the model, the base revision and a different target revision.
Each element or relationship update supplies a complete record in `upsert` or an ID in `remove`.
The host controls revision order. Record order alone does not count as a change.
New records follow existing records in the order of the updates.

Use `applyModelDelta(base, delta)` to update the model alone.
The functions reject stale base revisions, duplicate writes, unknown removals and conflicting operations.
The original model and document stay intact if a check fails.
The adapter applies incremental changes to the model, then projects the view to check indirect effects.
Unchanged nodes and connectors retain their object identities.

| Result | What to review |
|---|---|
| `changes.nodes` and `changes.edges` | Occurrence IDs in `added`, `updated` and `removed`. One definition change can affect several occurrences. |
| `changes.resetRoutes` | Connectors that lost manual bends or label positions because their bindings changed. |
| `issues` | Each issue identifies a node or edge, the affected occurrence and the unresolved reference. |
| `model` and `document` | Install the two results together after review. Discard the result to cancel. |

Capture the latest edits before review. If the user edits the view during review, prepare a new preview before applying it.
The prototype uses a modal dialog to keep the diagram unchanged during review.
The editor starts a new undo history after you apply the changes. Save explicitly to replace the browser copy.

### Recover unresolved occurrences

Keep the original `ModelView` in the host. A temporarily unavailable element, definition or parent can affect an entire branch.
The adapter omits unresolved occurrences and dependent connectors from the active diagram.
An obsolete port placement generates a warning. Other ports on that element remain available.

The optional `settings.model.suspended` field stores occurrence identities and layout data for recovery.
It excludes obsolete names, member text and captions. Include this field when you save the document.
A compatible revision restores the positions, folds, bends and label positions automatically.
To discard a stored layout permanently, remove the occurrence from view membership and synchronize again.
Duplicate identities and containment cycles still cause an error.

## Diagram document API

The `/document` module works without React, React Flow or browser storage.
Use the source graph before the editor calculates sizes and visibility.
Call `parseDiagram` before you replace the current view.

If a field is invalid, the error message includes its path, for example `nodes[2].data.ports[0].offset`.
Array indices start at zero. If the read fails, keep the current document open.
The example host ignores earlier file reads after you select another file or close the dialog.

```tsx
import { parseDiagram, serializeDiagram } from "sysml-v2-react-flow-prototype/document";
import type { DiagramEditor } from "sysml-v2-react-flow-prototype/flow/editor";

export function save(editor: DiagramEditor) {
  return serializeDiagram(editor.source, {
    id: "drive", title: "Drive", mode: "light", palette: "family", grid: 20,
  });
}

export function open(json: string) {
  const { nodes, edges, settings } = parseDiagram(json);
  return { initial: { nodes, edges }, settings };
}
```

Mount a new editor with `initial` and the grid spacing from `settings`.
For a saved viewport, pass `settings.viewport` to `defaultViewport` and disable the initial `fitView`.
See the [host integration](src/demo/App.tsx) and the [file controls](src/demo/DocumentTools.tsx).

| Version 1 field | Contents |
|---|---|
| `format`, `version` | The string `sysml-diagram` and the number `1`. The format version is independent of the package version. |
| `settings` | ID, title, palette, light or dark mode and grid spacing. Layout direction, viewport and the model ID and revision are optional. |
| `nodes` | Occurrence IDs, parent IDs, local positions, fold state, ports, references and notation data. |
| `edges` | Connector IDs, endpoints, handle IDs, notation data, label positions and manual bends in diagram coordinates. |

The reader checks the version, field types, containment, IDs, endpoint handles and geometry.
It throws an error for invalid data or an unsupported version.
Only declared presentation fields survive a round trip. The document excludes selection, history, measured sizes and callbacks.
This JSON format describes a view. It does not encode a SysML semantic model.

## Performance and scalability

Select **Scale** to inspect [400 modules and 373 connectors](test/visual/baselines/scale-overview.png).
Below 38% zoom, the demo hides compartment rows, ports and fold controls on unselected boxes.
Unselected connectors use continuous paths without labels or jumps.
Select an item to see its details. Zoom in to restore all details.

At 200 nodes or more, React Flow renders only the elements in the viewport.
The layout and routing services still use the full diagram.

### Reuse a layout or router

Create one instance of each service per canvas. Keep the instance between edits.

- For standalone diagrams, use `createHierarchyLayout(measure)` and `createConnectorRouter(measure)`.
- For React Flow, use `createFlowHierarchy(createHierarchyLayout(measure))` and `createFlowRouter(measure, routing)`.
- Call each React Flow service with `(nodes, edges)`. The editor hook already retains its hierarchy service.
- Set `DiagramServices.overview` to simplify the display. The host controls the zoom threshold.

Treat the inputs and results as immutable. Replace changed objects and arrays. Keep unchanged data references.
Create new services when font metrics or fixed routing options change.

The hierarchy service reuses measurements. The router checks nearby obstacles and earlier labels before it reuses a route.
It recalculates crossings and text gaps after geometry changes. Blocked paths can still require a full obstacle search.
Selection changes alone reuse the last React Flow routing result.

### Measure diagram computation

Run `pnpm run benchmark` for networks of 100, 500 and 1,000 modules.
Each result gives the median time in milliseconds for five runs after one warmup.
The test measures fresh layout and routing, a ten-unit move and a selection update.
It uses fixed text widths and regular horizontal connections. It excludes browser rendering and interaction latency.
Use the same machine and runtime to compare results.

### Compare interactive routers

Run `pnpm run benchmark:routing` for 3, 30 and 120 fixed connections.
Each group of three wires passes one obstacle. The test moves the first obstacle by four units and back.
It reports 30 updates after the initial layout and one warmup.
Times include route validation and SVG path calculations. They exclude WebAssembly startup and browser rendering.

The following results are from one local run with 120 connections. The requested spacing was 12 units.
The last column sums the length of exact overlaps for each pair of connectors in the initial layout.

| Router | Median update (ms) | 95th percentile (ms) | Shared length (units) |
| --- | ---: | ---: | ---: |
| Native | 1.46 | 3.15 | 70,720 |
| Native with spacing | 5.80 | 11.08 | 0 |
| Libavoid | 25.09 | 33.54 | 14,560 |
| Libavoid with native spacing | 23.15 | 32.21 | 0 |

The native router with spacing separated all tracks on this fixture.
Libavoid separated the long runs but retained common approaches. The additional spacing pass removed those overlaps.
The demo uses native routing. Test the optional adapter on representative diagrams before you select an engine.
These results do not predict latency for a different topology or machine.

## Verification

Run `pnpm run check` for type checks, format checks, lint rules, tests and the production build.
The browser configuration excludes Node.js globals.
The model tests use deterministic font metrics.
The component tests use Testing Library and happy-dom for navigation and fold controls.

The project applies [STD-004-TS](docs/standards/STD-004-TS-typescript-react-standards.md)
to the component layers. The compiler checks the model without browser or Node.js globals.
The SVG layer uses React and the model. The notation layer adapts these components to React Flow.

The demo owns fixture data and canvas state. The dependency list in `allowed-dependencies.toml`
applies only to this prototype. It does not change the SV2 dependency policy.

The interconnection example has 7 nodes and 5 edges. The routing example has 9 nodes and 4 edges. The catalog has 25 nodes and 10 edges. The SysML example has 24 nodes and 12 edges.

The hierarchy example has 12 nodes and 9 edges. The action example has 14 nodes and 14 edges. The state example has 7 nodes and 7 edges.

### Package verification and releases

Run `pnpm run package:check` to build and install the archive in a temporary project.
The check compares the installed files and package manifest with the build.
It imports the model and browser modules before React is available.
It renders standalone SVG components before it installs React Flow.
It then checks the documentation examples and the React Flow modules.

A separate [example host](examples/host/) builds from the archive without repository aliases.
The check generates a lockfile offline from the project lockfile. It installs the host with the new lockfile frozen.
The host compiles in bundler mode and renders the same document in Node.
The browser test checks folding, undo and label positioning in the compiled host.
Open `dist/visual/host/index.html` to try it locally.

React Flow 12.10.2 has declaration errors with `exactOptionalPropertyTypes`.
One check validates all declarations in strict mode. A second check uses `exactOptionalPropertyTypes` and `skipLibCheck` as in this repository.

Run `pnpm run api:check` to compare peer ranges, CSS side effects, public paths, runtime exports and declarations with [the API snapshot](test/public-api.snapshot.txt).
If the check fails, inspect the difference before you accept a change.

```bash
diff -u test/public-api.snapshot.txt dist/public-api.actual.txt
```

For an intentional API change, run `pnpm run api:update` and review the snapshot.
Record the change in [the changelog](CHANGELOG.md) and update the version in `package.json` before distribution.

Use semantic versions. Before 1.0, increase the minor version for incompatible changes or new features.
Increase the patch version for compatible fixes. From 1.0, increase the major version for incompatible changes.
Run `pnpm run check` before you share an archive. The package stays private.

### Prepare a private release

Use the project toolchain, Bash and GNU tar. Install the Chromium test browser before the first run.

```bash
pnpm run visual:install
pnpm run release:prepare
pnpm run release:verify
```

The preparation command runs the frozen installation and the full verification suite.
It rebuilds the standalone examples and creates a versioned directory under `releases/`.
The directory contains the installable package, the [release kit](docs/release.md) and `SHA256SUMS`.
The kit includes the package, example host, lockfile, offline previews, API snapshot, license and documentation.

The command keeps previous releases. An identical rebuild can reuse the same directory.
If the artifacts change, increment the version before distribution.
The verification command checks the two archive hashes and compares the package inside the kit with the separate archive.
No command publishes to a registry. Share the checksums through a trusted channel.

### Visual regression tests

Run `pnpm run visual` to build three offline pages from the installed archive and compare them with the
[reference images](test/visual/baselines). The full check includes this step.
Open `dist/visual/gallery/index.html` after the check to inspect the components and change themes.
A new app build clears `dist`. Run `pnpm run visual:build` to restore the pages.

The Linux Chromium tests use embedded Arimo and Noto Sans Symbols 2 fonts and a device scale factor of 1.
They compare the [element sheet](test/visual/baselines/elements-family-colors.png) in four built-in themes and [a custom theme](test/visual/baselines/elements-custom.png).
They also compare [declarations](test/visual/baselines/declarations.png), packages and relationships at 100% and 125% and the React Flow catalog in dark mode.
The Propulsion test expands the battery and makes sure that the connected edge moves.
Other operating systems can rasterize text differently.

The test fails if a reference image is absent or a pixel difference exceeds the comparison threshold.
Inspect the actual and difference images in `test-results/` before you accept a change.
To replace only the Family colors element image, run these commands on the reference platform.

```bash
pnpm run visual:build
pnpm exec playwright test --grep 'element families in Family colors$' --update-snapshots=all
pnpm run visual
```

Use `pnpm run visual:update` only to replace the full set. Review the changed PNG files with the source changes.

## Deliberate limitations and next steps

The prototype renders diagrams. It has no complete SysML v2 editor or diagram validator.
The router preserves explicit waypoints. For automatic routes, it searches obstacle boundaries if the usual elbows are blocked.
Overlapping nodes can leave no clear path. The source marker and tooltip show approach and clearance warnings.

Jumps require space between bends, endpoints, text and adjacent jumps.
Diagonal waypoints and collinear overlaps have no jumps. Short segments can restrict label travel.

The prototype omits connector bundles, nested ports and elongated ports.

Ports use cardinal faces and fractional offsets. When you fold a node, a port can move and
add a bend to a connector. Other elements stay in place.

The demo uses installed Arial or Helvetica-compatible fonts, so text measurements can vary between computers.
Position and label changes affect the view. The host retains authority over the model.

For production use, keep the five layout stages before the render step.

```text
resolved SysML model + view membership
              │
           Project       (projectModel with opaque IDs)
              │
           Measure       (pinned font; current pure module)
              │
           Place         (hierarchy-aware layout service)
              │
           Route         (obstacle-aware router; supply waypoints)
              │
           Validate      (geometry invariants)
              │
           Render        (these components and React Flow)
```

Do not use the React Flow store as semantic authority. SV2 ADR-0001 makes text authoritative.
ADR-0008 sequences structure before interconnection. The legacy examples' qualified
names and .dealview write-back are not SV2's identity and sidecar conventions.

The example uses three local snapshots.
The host supplies the parser, repository access and any model updates.
The integration module adds no dependency on an SV2 implementation.

## Licensing

The source uses the original project's MIT license. See LICENSE and THIRD_PARTY_NOTICES.txt
for the bundled runtime dependencies. The standalone preview includes these notices.
