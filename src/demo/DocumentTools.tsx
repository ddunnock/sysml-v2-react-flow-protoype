// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** File operations are host responsibilities. A failed read leaves the editor mounted. */
import { useRef, useState, type JSX } from "react";
import { parseDiagram, type DiagramDocument } from "sysml-v2-react-flow-prototype/document";
import type { Publication } from "sysml-v2-react-flow-prototype/publication";

import { saveSlot, removeSlot, readSlot } from "./diagram-store.ts";
import { download } from "./download.ts";
import { PublishDialog } from "./PublishDialog.tsx";

type Props = Readonly<{
  slot: string;
  serialize: () => string;
  publish: () => Publication;
  open: (doc: DiagramDocument) => void;
  error: string | undefined;
}>;
export function DocumentTools({ slot, serialize, open, error, publish }: Props): JSX.Element {
  const [art, setArt] = useState<Publication>();
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, show] = useState(error ?? "");
  const [pending, setPending] = useState<DiagramDocument>();
  const readVersion = useRef(0);
  function cancelRead(): void {
    readVersion.current++;
  }
  function save(): void {
    cancelRead();
    try {
      const remembered = saveSlot(slot, serialize());
      show(
        remembered
          ? "Saved in this browser."
          : "Saved in this browser. Reopen this example to load the save.",
      );
    } catch {
      show("Could not save in this browser. Export a JSON file instead.");
    }
  }
  function remove(): void {
    if (
      !window.confirm(
        "Remove the browser save for this example? The current diagram will stay open.",
      )
    ) {
      return;
    }
    cancelRead();
    try {
      removeSlot(slot);
      show("Browser save removed. Reopen the example to see the original.");
    } catch {
      show("Could not remove the browser save.");
    }
  }
  function restore(): void {
    cancelRead();
    const saved = readSlot(slot);
    setPending(saved.document);
    show(saved.error ?? (saved.document ? "" : "No browser save for this example."));
  }
  async function load(file: File): Promise<void> {
    const version = ++readVersion.current;
    const current = (): boolean => readVersion.current === version && !!dialog.current?.open;
    show("Reading diagram…");
    try {
      const json = await file.text();
      if (!current()) {
        return;
      }
      setPending(parseDiagram(json));
      show("");
    } catch (reason) {
      if (!current()) {
        return;
      }
      show(
        "Could not open the file. " +
          (reason instanceof Error ? reason.message : "Invalid diagram."),
      );
    }
  }
  function write(): void {
    cancelRead();
    try {
      download(new Blob([serialize()], { type: "application/json" }), slot + ".sysml-diagram.json");
      show("JSON export ready.");
    } catch {
      show("Could not export this diagram.");
    }
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          cancelRead();
          dialog.current?.showModal();
        }}
      >
        File
      </button>
      <dialog
        className="file-dialog"
        ref={dialog}
        aria-label="Diagram files"
        onClose={() => {
          cancelRead();
          setPending(undefined);
          show("");
        }}
      >
        <div className="eyebrow">Diagram files</div>
        {pending ? (
          <>
            <h2>{pending.settings.title}</h2>
            <p>
              {pending.nodes.length} elements · {pending.edges.length} connectors
            </p>
            <p>Opening this diagram replaces unsaved edits. Your browser save stays unchanged.</p>
            <div className="tool-pair">
              <button type="button" onClick={() => open(pending)}>
                Open diagram
              </button>
              <button type="button" onClick={() => setPending(undefined)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Browser save</h2>
            <p>One save per example. Saving replaces its previous copy.</p>
            <div className="tool-pair">
              <button type="button" className="arrange" onClick={save}>
                Save in browser
              </button>
              <button type="button" onClick={restore}>
                Open saved
              </button>
            </div>
            <button className="remove-save" type="button" onClick={remove}>
              Remove browser save
            </button>
            <h2>Portable file</h2>
            <p>Export the diagram and its view settings, or choose a JSON file to open.</p>
            <div className="tool-pair">
              <button type="button" onClick={write}>
                Export JSON
              </button>
              <button type="button" onClick={() => fileInput.current?.click()}>
                Import JSON
              </button>
            </div>
            <h2>Publish</h2>
            <button
              type="button"
              className="publish-trigger"
              aria-haspopup="dialog"
              onClick={() => {
                cancelRead();
                show("");
                try {
                  setArt(publish());
                } catch (reason) {
                  show(reason instanceof Error ? reason.message : "Could not prepare diagram.");
                }
              }}
            >
              Export SVG, PNG or print / PDF
            </button>
            <input
              hidden
              ref={fileInput}
              aria-label="Import JSON"
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) {
                  void load(file);
                }
              }}
            />
          </>
        )}
        <output>{message}</output>
        <button type="button" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
      {art && <PublishDialog publication={art} name={slot} close={() => setArt(undefined)} />}
    </>
  );
}
