// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Reports failure categories only under STD-004-TS §9. */

/** Keep model text and exception payloads out of browser diagnostics. */
export function reportFailure(kind: "render" | "error" | "rejection" | "fit"): void {
  console.error("SysML diagram failure", kind);
}

/** Install once before the React root mounts. */
export function installDiagnostics(): void {
  window.addEventListener("error", () => reportFailure("error"));
  window.addEventListener("unhandledrejection", () => reportFailure("rejection"));
}
