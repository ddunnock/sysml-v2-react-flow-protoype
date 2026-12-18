// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Keep browser persistence separate from the file dialog and the diagram format. */
import { parseDiagram, type DiagramDocument } from "sysml-v2-react-flow-prototype/document";
const prefix = "sysml-prototype.diagram.";
export function lastSlot(): string | null {
  try {
    return localStorage.getItem(prefix + "last");
  } catch {
    return null;
  }
}
export type Snapshot = Readonly<{ document?: DiagramDocument; error?: string }>;
export function readSlot(slot: string): Snapshot {
  try {
    const json = localStorage.getItem(prefix + slot);
    return json === null ? {} : { document: parseDiagram(json) };
  } catch {
    return { error: "Could not read the browser save. You can still import or export a file." };
  }
}

/** Return false if the save succeeded but the startup preference did not. */
export function saveSlot(slot: string, json: string): boolean {
  localStorage.setItem(prefix + slot, json);
  try {
    localStorage.setItem(prefix + "last", slot);
    return true;
  } catch {
    return false;
  }
}
export function removeSlot(slot: string): void {
  localStorage.removeItem(prefix + slot);
}
