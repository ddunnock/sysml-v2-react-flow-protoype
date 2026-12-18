# SysML v2 diagram library

This private ESM package contains layout functions, SVG components and React Flow adapters.
Install the supplied archive in your project. Import the public subpaths listed below.

| Use | Entry points | Host dependencies |
| --- | --- | --- |
| Model and notation | `/model`, `/sysml`, `/behavior`, `/attachments`, `/interactions` | None |
| Geometry | `/layout`, `/layout/types`, `/connectors`, `/routing`, `/hierarchy`, `/arrange`, `/editing` | None |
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
