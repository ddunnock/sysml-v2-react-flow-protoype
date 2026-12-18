// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** React Flow handle identity is shared between nodes and edges. */

import { handleId as attachmentId, type Attachment } from "#/model/anchors.ts";

/** The namespace prevents a port named E from capturing the east side. */
export function handleId(attachment: Attachment, type: "source" | "target"): string {
  return attachmentId(attachment, type);
}
