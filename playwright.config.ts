// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Fixed Chromium viewport and explicit approval of baseline changes. */

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./test/visual",
  testMatch: "**/*.visual.ts",
  snapshotPathTemplate: "{testDir}/baselines/{arg}{ext}",
  outputDir: "test-results",
  updateSnapshots: "none",
  workers: 1,
  reporter: "list",
  use: {
    browserName: "chromium",
    viewport: { width: 1500, height: 960 },
    deviceScaleFactor: 1,
    locale: "en-US",
    timezoneId: "UTC",
    colorScheme: "light",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    launchOptions: { args: ["--font-render-hinting=none", "--disable-lcd-text"] },
  },
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
      threshold: 0.1,
      maxDiffPixels: 0,
    },
  },
});
