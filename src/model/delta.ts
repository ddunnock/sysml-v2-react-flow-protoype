// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Revision-checked, immutable updates to host-owned semantic records. */
import type { ModelSnapshot, ModelElement, ModelRelationship } from "./integration.ts";
import { keyed, compareRecords } from "./record-changes.ts";
type RecordId = Readonly<{ id: string }>;
type Edits<T> = Readonly<{ upsert: readonly T[]; remove: readonly string[] }>;
export type ModelDelta = Readonly<{
  modelId: string;
  baseRevision: string;
  revision: string;
  elements: Edits<ModelElement>;
  relationships: Edits<ModelRelationship>;
}>;
function edits<T extends RecordId>(before: readonly T[], after: readonly T[]): Edits<T> {
  const changes = compareRecords(before, after);
  const changed = new Set([...changes.added, ...changes.updated]);
  return { upsert: after.filter((item) => changed.has(item.id)), remove: changes.removed };
}
function checkRevision(
  model: ModelSnapshot,
  delta: Pick<ModelDelta, "modelId" | "baseRevision" | "revision">,
): void {
  if (!model.id.trim() || model.id !== delta.modelId || model.revision !== delta.baseRevision) {
    throw new Error("Model or base revision mismatch");
  }
  if (
    !delta.baseRevision.trim() ||
    !delta.revision.trim() ||
    delta.revision === delta.baseRevision
  ) {
    throw new Error("Expected distinct nonempty revision IDs");
  }
}
export function diffModel(before: ModelSnapshot, after: ModelSnapshot): ModelDelta {
  const version = { modelId: after.id, baseRevision: before.revision, revision: after.revision };
  checkRevision(before, version);
  return {
    ...version,
    elements: edits(before.elements, after.elements),
    relationships: edits(before.relationships, after.relationships),
  };
}
function update<T extends RecordId>(before: readonly T[], patch: Edits<T>): readonly T[] {
  const records = keyed(before);
  const writes = keyed(patch.upsert);
  for (const id of patch.remove) {
    if (writes.has(id) || !records.delete(id)) {
      throw new Error("Conflicting or unknown removal: " + id);
    }
  }
  for (const [id, item] of writes) {
    records.set(id, item);
  }
  return writes.size || patch.remove.length ? [...records.values()] : before;
}
export function applyModelDelta(base: ModelSnapshot, delta: ModelDelta): ModelSnapshot {
  checkRevision(base, delta);
  return {
    id: base.id,
    revision: delta.revision,
    elements: update(base.elements, delta.elements),
    relationships: update(base.relationships, delta.relationships),
  };
}
