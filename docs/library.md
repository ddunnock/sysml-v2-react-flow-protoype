# SysML v2 diagram library

This private ESM package contains layout functions, SVG components and React Flow adapters.
Install the supplied archive in your project. Import the public subpaths listed below.

| Use | Entry points | Host dependencies |
| --- | --- | --- |
| Model and notation | `/model`, `/sysml`, `/behavior`, `/attachments`, `/interactions` | None |
| Geometry | `/layout`, `/layout/types`, `/connectors`, `/routing`, `/hierarchy`, `/arrange`, `/editing` | None |
| Optional obstacle routing | `/libavoid` | A host instance of `libavoid-js` |
| Optional layered layout | `/elk` | A host instance of `elkjs` |
| Documents and revisions | `/document`, `/integration`, `/delta`, `/synchronization`, `/publication` | None |
| Browser services | `/browser`, `/browser/export` | Browser APIs |
| Rendering | `/theme`, `/styles.css`, `/svg/element-box`, `/svg/package`, `/svg/control`, `/svg/connector`, `/svg/diagram` | React and a renderer for SVG components |
| Interactive diagrams | `/flow`, `/flow/types`, `/flow/context`, `/flow/handles`, `/flow/routing`, `/flow/hierarchy`, `/flow/editor`, `/flow/edit-overlay`, `/flow/accessibility` | React, React DOM and React Flow |

Use the peer ranges in the package manifest. The application supplies one copy of each necessary peer.
Use NodeNext or bundler module resolution. The library has no root import.
Internal filenames and generated chunks can change in each release.

## Render an SVG

Supply a validated diagram document and a text measurement function.
Use the same font metrics for layout and display.

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import type { DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";
import { layoutPublication } from "sysml-v2-react-flow-prototype/publication";
import { DiagramSvg } from "sysml-v2-react-flow-prototype/svg/diagram";

export function render(doc: DiagramDocument, measure: Measure): string {
  return renderToStaticMarkup(<DiagramSvg publication={layoutPublication(doc, measure)} />);
}
```

## Integrate with React Flow

Import the React Flow stylesheet before the diagram stylesheet.

```tsx
import "@xyflow/react/dist/style.css";
import "sysml-v2-react-flow-prototype/styles.css";
```

Register `nodeTypes` and `edgeTypes` from `/flow`. Supply a measurement service through `DiagramContext` from `/flow/context`.
Use the same service for layout and routing. Keep the router instance between edits.
Use immutable node and edge data. Save the source graph before the editor projects the hierarchy.

The release kit includes a complete host example. See [notation coverage](notation-coverage.md) for supported forms and [changes](CHANGELOG.md) for migration information.

## Layout providers

Use `arrangeDiagram` for synchronous native placement.
Use `arrangeWithProvider` for a custom engine. Each call to the provider receives one visible sibling group.

Return a map from each occurrence ID to the upper left corner of its footprint.
Coordinates must be finite and nonnegative. The footprint includes port labels.
The library applies the node origin, frame header and padding. It fits inner frames first.

For ELK, install `elkjs@0.12.2` in the host. Supply a worker URL from your build.
This example uses the URL import convention in Vite.

```ts
import ELK from "elkjs/lib/elk-api.js";
import workerUrl from "elkjs/lib/elk-worker.min.js?url";
import { createElkLayout } from "sysml-v2-react-flow-prototype/elk";
import type { LayoutEditor } from "sysml-v2-react-flow-prototype/flow/editor";

export async function arrange(editor: LayoutEditor) {
  const engine = new ELK({ workerUrl });
  try {
    return await editor.arrangeWith({
      provider: createElkLayout(engine),
      direction: "right",
      preserveBends: true,
    });
  } finally {
    engine.terminateWorker();
  }
}
```

The editor records one undo step. It returns `false` for a superseded or cancelled request.
Pass an `AbortSignal` as `signal` to discard a result. The host controls worker termination.
Handle rejected promises in the host. The demo also handles worker startup errors and timeouts.

ELK places nodes. The native router connects the final anchors and calculates label gaps and crossing jumps.
Pass a `ConnectorRouter` as `routing.router` to override the scene router.
Use the same router for `layoutFlowConnectors` and `layoutPublication`.
For `createFlowRouter`, pass `{ router }` as the second argument.

The document stores the resulting positions and manual waypoints. It does not require the solver to reopen.

## Optional Libavoid routing

Use `createFlowRouter(measure, { parallelSpacing: 12 })` for native separation.
Keep one router per canvas. Recreate it when the spacing or font metrics change.
Manual waypoints stay fixed. Earlier automatic routes have priority over later ones.

For Libavoid, the host supplies the WebAssembly engine. The adapter was tested with `libavoid-js@0.5.0`.
The library archive and the offline demo exclude that dependency.
Review its LGPL-2.1-or-later license before distribution.

```ts
import { AvoidLib } from "libavoid-js";
import { createLibavoidProvider } from "sysml-v2-react-flow-prototype/libavoid";
import { createFlowRouter } from "sysml-v2-react-flow-prototype/flow/routing";
import type { Measure } from "sysml-v2-react-flow-prototype/layout";

export async function startRouter(measure: Measure, wasmUrl: string) {
  await AvoidLib.load(wasmUrl);
  const api = AvoidLib.getInstance();
  const engine = new api.Router(api.RouterFlag.OrthogonalRouting);
  engine.setRoutingParameter(api.RoutingParameter.idealNudgingDistance, 12);
  const pathProvider = createLibavoidProvider(engine);
  const routing = { pathProvider, parallelSpacing: 12 };
  return {
    route: createFlowRouter(measure, routing),
    routing,
    dispose: () => engine.delete(),
  };
}
```

Serve the matching `libavoid.wasm` from the host. Create the router after the module loads.
Call `route(nodes, edges)` on each change. Pass the same routing options to `layoutPublication` for export.
Call `dispose()` once when you close the canvas. Do not reuse a disposed engine.

Each transaction updates the obstacles and endpoints. The library reserves space for markers and adds the obstacle clearance.
Keep the engine shape buffer at zero. Manual paths and connectors with separate frame exclusions bypass the provider.

A custom `PathProvider` returns a map from connector IDs to orthogonal point arrays.
Include the supplied start and end points. Use diagram coordinates.
The native router replaces absent, blocked or invalid paths. The host must handle engine exceptions.
The renderer calculates label gaps and line jumps after it resolves the paths.

## Authoring

Use `/flow/authoring` for immutable graph edits. Pass the source graph to `applyAuthoring`.
The function validates the result before it returns a graph. An invalid edit throws an error.
The source graph stays unchanged. Use `copySelection` to capture a fragment with its internal connectors.

```ts
const index = indexConnections(editor.source, measure);
const wire = { connection, data: { kind: "connect" } } as const;
const issue = index.issue(wire);
if (!issue) {
  editor.author({ type: "wire", ...wire }, settings.model);
}
```

The `/flow/editor` hook returns an `AuthoringEditor`. Each command adds one entry to the diagram history.
Supply an existing `edgeId` to replace an endpoint. Supply the connector data to keep its caption and other properties.
Use `index.choices` for keyboard controls. Refresh the index when the source graph changes.

To enable drag gestures, supply `connectionIssue` through `DiagramContext`.
Enable React Flow connections and use the same check in `isValidConnection`.
Use `onConnect` and `onReconnect` to submit commands. The demo shows how to track the connector during a drag.

Pass `settings.model` to protect model records in a linked diagram.
For direct calls, use `applyAuthoring(graph, command, { measure, model: settings.model })`.
Synchronization retains local records without a model reference.
If an attachment becomes unavailable, synchronization rejects the revision.
The host must resolve that conflict before it installs the revision.
