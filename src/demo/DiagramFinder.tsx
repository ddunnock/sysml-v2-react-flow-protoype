// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Search the complete navigation order without mounting every canvas element. */
import { useRef, useState, type JSX, type RefObject } from "react";
import type { DiagramItem } from "sysml-v2-react-flow-prototype/flow/accessibility";

type Props = Readonly<{
  items: readonly DiagramItem[];
  focusItem: (item: DiagramItem) => void;
  trigger: RefObject<HTMLButtonElement | null>;
}>;
export function DiagramFinder({ items, focusItem, trigger }: Props): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const filter = query.trim().toLowerCase();
  const matches = open
    ? items.filter((item) => (item.label + " " + item.id).toLowerCase().includes(filter))
    : [];
  function go(item: DiagramItem): void {
    dialog.current?.close();
    focusItem(item);
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="find-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setQuery("");
          setOpen(true);
          dialog.current?.showModal();
          input.current?.focus();
        }}
      >
        Find & keyboard help
      </button>
      <dialog
        ref={dialog}
        className="file-dialog diagram-finder"
        aria-label="Find in diagram"
        onClose={() => setOpen(false)}
      >
        <h2>Find in diagram</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const first = matches[0];
            if (first) {
              go(first);
            }
          }}
        >
          <label>
            Element, connector or ID
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </form>
        <output>
          {matches.length} matches
          {matches.length > 30 ? " · Showing the first 30. Refine your search." : ""}
        </output>
        <ul>
          {matches.slice(0, 30).map((item) => (
            <li key={item.kind + ":" + item.id}>
              <button type="button" onClick={() => go(item)}>
                {item.label}
                <small>
                  {item.kind === "node" ? "Element" : "Connector"} · {item.id}
                </small>
              </button>
            </li>
          ))}
        </ul>
        <h3>Canvas keys</h3>
        <dl>
          <dt>/</dt>
          <dd>Find an item or open this help</dd>
          <dt>Page Up / Down</dt>
          <dd>Previous or next item</dd>
          <dt>Home / End</dt>
          <dd>First or last item</dd>
          <dt>Enter or Space</dt>
          <dd>Select the focused item</dd>
          <dt>I</dt>
          <dd>Go to the inspector</dd>
          <dt>Tab</dt>
          <dd>Visit links, folds, labels and bends</dd>
          <dt>Escape</dt>
          <dd>Return to the item, then clear selection</dd>
          <dt>Arrows</dt>
          <dd>Move selected unlocked nodes, a label or a bend. Hold Shift for larger steps.</dd>
          <dt>Delete</dt>
          <dd>Remove the focused bend</dd>
          <dt>Ctrl / ⌘ + Z</dt>
          <dd>Undo. Add Shift to redo.</dd>
        </dl>
        <button type="button" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
