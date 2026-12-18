// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Preview semantic changes against the latest edits. Only Apply replaces the active document. */
import { useRef, useState, type JSX } from "react";
import { diffModel } from "sysml-v2-react-flow-prototype/delta";
import type { DiagramDocument, DiagramSettings } from "sysml-v2-react-flow-prototype/document";
import type { ModelSnapshot } from "sysml-v2-react-flow-prototype/integration";
import { synchronizeDelta, type SyncResult } from "sysml-v2-react-flow-prototype/synchronization";

import { driveModelId, driveSnapshot, driveView, type DriveRevision } from "./model-fixture.ts";

type Props = Readonly<{
  current: DiagramSettings;
  capture: () => DiagramDocument;
  open: (doc: DiagramDocument) => void;
}>;
function Changes({
  name,
  changes,
}: Readonly<{ name: string; changes: SyncResult["changes"]["nodes"] }>): JSX.Element {
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{changes.added.length}</td>
      <td>{changes.updated.length}</td>
      <td>{changes.removed.length}</td>
    </tr>
  );
}

/** Display the semantic edits once, even if several occurrences use the same definition. */
function captions(model: ModelSnapshot): Map<string, string> {
  const result = new Map<string, string>();
  for (const element of model.elements) {
    result.set(element.id, element.name);
    if ("members" in element) {
      for (const member of element.members) {
        result.set(member.id, member.text);
      }
    }
  }
  for (const wire of model.relationships) {
    result.set(wire.id, wire.label ?? wire.kind);
  }
  return result;
}
function Details({
  result,
  base,
}: Readonly<{ result: SyncResult; base: ModelSnapshot }>): JSX.Element {
  const { changes, issues } = result;
  const before = captions(base);
  const updated = [...captions(result.model)].filter(
    ([id, value]) => before.has(id) && before.get(id) !== value,
  );
  const added = [...changes.nodes.added, ...changes.edges.added];
  return (
    <>
      <table aria-label="Changes in this view">
        <thead>
          <tr>
            <th scope="col">In this view</th>
            <th scope="col">Added</th>
            <th scope="col">Updated</th>
            <th scope="col">Removed</th>
          </tr>
        </thead>
        <tbody>
          <Changes name="Elements" changes={changes.nodes} />
          <Changes name="Connectors" changes={changes.edges} />
        </tbody>
      </table>
      {updated.length > 0 && (
        <ul className="revision-values">
          {updated.map(([id, value]) => (
            <li key={id}>
              {before.get(id)} → <strong>{value}</strong>
            </li>
          ))}
        </ul>
      )}
      {added.length > 0 && (
        <p>
          <strong>Added</strong> · {added.join(", ")}
        </p>
      )}
      {issues.length > 0 && (
        <section className="sync-warning">
          <strong>Unresolved references</strong>
          {issues.map((issue) => (
            <p key={JSON.stringify(issue)}>
              {issue.id} · {issue.reason} {issue.reference}
            </p>
          ))}
          <p>
            These items leave the canvas. Their positions and routing edits stay in the document for
            recovery.
          </p>
        </section>
      )}
      {changes.resetRoutes.length > 0 && <p>Reset routes · {changes.resetRoutes.join(", ")}</p>}
      <p>Applying starts a new undo history. Your browser save stays unchanged.</p>
    </>
  );
}
const revisions: readonly DriveRevision[] = ["A", "B", "C"];
export function RevisionTools({ current, capture, open }: Props): JSX.Element | null {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<SyncResult>();
  const [error, setError] = useState("");
  const revision = revisions.find((r) => r === current.model?.revision);
  if (current.id !== "model" || current.model?.id !== driveModelId || !revision) {
    return null;
  }
  const base = driveSnapshot(revision);
  function review(next: DriveRevision): void {
    try {
      const delta = diffModel(base, driveSnapshot(next));
      const result = synchronizeDelta(base, delta, { view: driveView, previous: capture() });
      setPreview(result);
      setError("");
      dialog.current?.showModal();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Revision unavailable");
    }
  }
  return (
    <section className="edit-tools" aria-label="Model revisions">
      <div className="eyebrow">Local model · Revision {revision}</div>
      <p>
        {revision === "C"
          ? "Monitor and status are unavailable. Apply A or B to recover them."
          : "B updates the inverter. C also removes the monitor and its connection."}
      </p>
      <div className="tool-pair">
        {revisions
          .filter((r) => r !== revision)
          .map((r) => (
            <button key={r} type="button" onClick={() => review(r)}>
              Review {r}
            </button>
          ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <dialog
        ref={dialog}
        className="file-dialog revision-dialog"
        aria-label="Review model changes"
        onClose={() => setPreview(undefined)}
      >
        {preview && (
          <>
            <div className="eyebrow">Electric drive</div>
            <h2>
              Revision {revision} → {preview.model.revision}
            </h2>
            <Details result={preview} base={base} />
            <div className="tool-pair">
              <button type="button" onClick={() => dialog.current?.close()}>
                Cancel
              </button>
              <button type="button" className="arrange" onClick={() => open(preview.document)}>
                Apply revision {preview.model.revision}
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
