// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Start the optional solver only for an explicit request. One worker serves all sibling groups. */
import ELK from "elkjs/lib/elk-api.js";
import workerUrl from "elkjs/lib/elk-worker.min.js?url";
import type { LayoutProvider } from "sysml-v2-react-flow-prototype/arrange";
import { createElkLayout } from "sysml-v2-react-flow-prototype/elk";

export async function withElkWorker<T>(
  run: (provider: LayoutProvider) => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  // Offline previews embed the worker. Chromium limits the length of navigable data URLs.
  const embedded = workerUrl.startsWith("data:");
  const url = embedded
    ? URL.createObjectURL(
        new Blob(
          [
            Uint8Array.from(atob(workerUrl.slice(workerUrl.indexOf(",") + 1)), (c) =>
              c.charCodeAt(0),
            ),
          ],
          { type: "text/javascript" },
        ),
      )
    : workerUrl;
  let worker: Worker;
  try {
    worker = new Worker(url);
  } finally {
    if (embedded) {
      URL.revokeObjectURL(url);
    }
  }
  let timer: number | undefined;
  try {
    const failed = new Promise<never>((_, reject) => {
      worker.addEventListener("error", () => reject(new Error("ELK worker could not start.")), {
        once: true,
      });
      signal.addEventListener("abort", () => reject(new Error("Arrangement cancelled.")), {
        once: true,
      });
      timer = window.setTimeout(() => reject(new Error("ELK layout timed out.")), 30000);
    });
    const engine = new ELK({ workerFactory: () => worker });
    return await Promise.race([failed, run(createElkLayout(engine))]);
  } finally {
    window.clearTimeout(timer);
    worker.terminate();
  }
}
