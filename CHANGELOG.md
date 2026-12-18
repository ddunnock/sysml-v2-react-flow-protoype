# Changelog

## 0.18.0 — Diagram authoring and connection creation

- Added a notation palette, port controls and connection feedback.
- Added keyboard controls to create and reconnect relationships.
- Added selection commands and undo support for structural edits.
- Added the `/flow/authoring` API. Linked diagrams retain local additions during synchronization.

## 0.17.0 — Interactive connector routing

- Added adjustable spacing for parallel runs and a Corridors example.
- Added local obstacle searches and cache checks for nearby tracks.
- Added a path provider interface and an optional Libavoid adapter for host applications.
- Added a benchmark for obstacle moves with fixed endpoints.
- Fixed an extra undo step after a drag with alignment guides.
- Version 1 documents can store the optional `parallelSpacing` setting.

## 0.16.0 — Pluggable layout and ELK integration

- Added native and asynchronous layout providers. The optional `/elk` adapter accepts a host engine.
- Added a common router option for the canvas and publication.
- Added ELK Layered to the demo with a local worker, cancellation and a bend count comparison.
- Added controls to retain manual bends. Undo and redo apply to the complete arrangement.
- The native layout remains the default. The document format did not change.

## 0.15.0 — Architecture consolidation and production hardening

- Layout, routing and model synchronization use the same parent ordering rules.
- Layout and routing share node measurements and reject coordinates that cause overflow.
- Diagram errors identify invalid fields by name and array index.
- The layout engine measures long labels fewer times.
- The file dialog ignores obsolete reads and reports partial browser saves.
- The public API and diagram format remain unchanged.

## 0.14.0 — Library packaging and production readiness

- Added the consumer guide to the private ESM package.
- Added runtime exports, JavaScript paths and peer metadata to the API snapshot.
- Added checks for installed entry points, package contents and bundled dependencies.
- Added a separate React Flow host with a frozen lockfile and a standalone SVG renderer.
- Added local release preparation and checksum verification. The package name and public imports remain unchanged.

## 0.13.0 — Export, printing and publishing

- Added complete diagram export to SVG and PNG in the File dialog.
- Added print preview, paper settings, tiled sheets and PDF output through the browser print dialog.
- Added `/publication`, `/svg/diagram` and `/browser/export` to the public API.
- The canvas and the standalone example now use the same connector routing code.

## 0.12.0 — Accessibility and keyboard interaction

- Added `/flow/accessibility` for accessible names, navigation order and focus across the viewport.
- Added a diagram search dialog, keyboard help, a shortcut to the inspector and selection announcements.
- Added visible keyboard focus and support for reduced motion during view fitting.
- Up and Right increase the label position. Down and Left decrease it.
- Focus returns to the connector after keyboard deletion of a bend.

## 0.11.0 — Performance and scalability

- Added spatial indexes for obstacles, labels and connector crossings.
- Added reusable hierarchy and routing services for incremental edits.
- Added the Scale example, automatic overview mode and viewport filtering for large diagrams.
- Added a repeatable benchmark and tests for cache invalidation, zoom and selection.

## 0.10.0 — Model synchronization and change management

- Added `/delta` for incremental updates with model and revision checks.
- Added `/synchronization` to preview changes, report unresolved references and recover compatible layout edits.
- Version 1 documents can retain the geometry of unavailable occurrences in `settings.model.suspended`.
- The Model example now includes revision C and a review dialog with Apply and Cancel controls.

## 0.9.0 — Model integration

- Added `/integration` to project resolved model snapshots and view membership into diagram documents.
- Added `createDiagram` and an optional model ID and revision to version 1 documents.
- Model refresh retains compatible occurrence positions, fold states, manual bends and label positions.
- Added the Model example with two local revisions and two occurrences of one inverter.

## 0.8.0 — Diagram persistence and interchange

- Added `/document` to read and write version 1 diagram files without React or browser dependencies.
- Added browser saves for each example and JSON import and export in the File dialog.
- Saved diagrams retain nested layouts, fold state, manual bends, label positions, the viewport and display preferences.
- The example generator now writes a portable JSON file and an SVG from the same elements.

## 0.7.0 — Diagram layout and editing

- Added `/arrange` and `/editing` for automatic placement, alignment guides, grid snapping, sibling clearance and history.
- Added `/flow/editor` and `/flow/edit-overlay` for controlled editing and accessible bend handles.
- Added layout controls, manual connector bends and undo and redo to each example.
- The Arrange command restores automatic routes for visible connectors. Undo restores their previous bends.

## 0.6.0 — Hierarchical diagrams

- Added `/hierarchy` and `/flow/hierarchy` to calculate the size and position of nested elements and package frames.
- Added independent handles on the two faces of boundary ports. Existing handle IDs stay unchanged.
- Added the Hierarchy example. A container fold preserves the positions and fold state of its children.
- Automatic routes now avoid unrelated containers. The standalone example uses the same hierarchy layout.

## 0.5.0 — Behavior notation

- Added seven control symbols, six connector kinds and the Action flows and States examples.
- Added `/behavior` and `/svg/control` for control symbols, state subactions and typed connectors.
- Added checks for parameter direction, branch counts and transition captions.
- Update exhaustive switches and records for `NotationNode`, `nodeTypes` and `ConnectorKind`. The new node type is `control`.

## 0.4.0 — SysML graphical notation

- Added the `/sysml` module for typed declarations and checks of headers, endpoint forms and captions.
- Added 12 connector kinds. Update exhaustive switches and records that use `ConnectorKind`.
- Added dashed reference frames and fixed relationship captions. The `ref` property retains its navigation function.
- Added the SysML relationships example and inspector findings. The propulsion example now uses a `satisfy` connector and a requirement usage.

## 0.3.0 — Connector routing

- Added diagram routing for React Flow and standalone SVG, with obstacle detours, line jumps and padded gaps around text.
- Added label controls for the pointer and keyboard. The inspector uses the same position value.
- Added a Routing example to the preview.

## 0.2.0 — Diagram themes

- Added the `/theme` entry point with 13 color roles and family overrides.
- Named the two palettes Standard and Family colors. The original `brand` class remains an alias.
- Added a custom palette editor to the gallery. The four built-in themes retain their original appearance.

## 0.1.0 — First private package

- Added ESM modules, TypeScript declarations and CSS for the 15 public import paths.
- Separated model and layout functions from the optional React and React Flow peers.
- Added an API snapshot and tests for the installed archive.
- Compared ElementBox, Package and Connector with the original visual references.
