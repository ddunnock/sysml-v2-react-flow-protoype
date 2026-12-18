// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Build a complete host with an isolated lockfile and no repository aliases. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import project from "#project" with { type: "json" };

import { archiveName } from "./library-entries.ts";

const files = [
  "css.d.ts",
  "diagram.ts",
  "main.tsx",
  "render.ts",
  "tsconfig.json",
  "index.html",
  "README.md",
];
const dev = project.devDependencies;
const host = {
  name: "sysml-diagram-host",
  private: true,
  type: "module",
  packageManager: project.packageManager,
  scripts: { dev: "vp dev", build: "tsc --noEmit && vp build", render: "node render.ts" },
  dependencies: { ...project.dependencies, [project.name]: "file:../" + archiveName },
  devDependencies: {
    "@types/react": dev["@types/react"],
    "@types/react-dom": dev["@types/react-dom"],
    "@types/node": dev["@types/node"],
    typescript: dev.typescript,
    "vite-plus": dev["vite-plus"],
  },
};
export const starterFiles = [...files, "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"];
export async function verifyStarter(directory: string): Promise<void> {
  const cwd = join(directory, "host");
  await mkdir(cwd);
  await copyFile(resolve("dist", archiveName), join(directory, archiveName));
  for (const file of files) {
    await copyFile("examples/host/" + file, join(cwd, file));
  }
  await writeFile(join(cwd, "package.json"), JSON.stringify(host, null, 2) + "\n");
  // Seed resolution with the exact transitive versions from the frozen project.
  for (const file of ["pnpm-lock.yaml", "pnpm-workspace.yaml"]) {
    await copyFile(file, join(cwd, file));
  }
  const store = dirname(execFileSync("pnpm", ["store", "path"], { encoding: "utf8" }).trim());
  const install = [
    "install",
    "--offline",
    "--ignore-scripts",
    "--store-dir",
    store,
    "--package-import-method=copy",
  ];
  execFileSync("pnpm", [...install, "--lockfile-only", "--no-frozen-lockfile"], {
    cwd,
    stdio: "inherit",
  });
  execFileSync("pnpm", [...install, "--frozen-lockfile"], { cwd, stdio: "inherit" });
  for (const command of ["build", "render"]) {
    execFileSync("pnpm", ["run", command], { cwd, stdio: "inherit" });
  }
  const svg = await readFile(join(cwd, "tank.svg"), "utf8");
  assert.match(svg, /data-edge-id="feed"/);
  const output = "dist/host";
  await mkdir(output, { recursive: true });
  for (const file of starterFiles) {
    await copyFile(join(cwd, file), join(output, file));
  }
  await mkdir("dist/visual/host", { recursive: true });
  execFileSync(
    process.execPath,
    ["scripts/standalone-preview.mjs", "dist/visual/host/index.html", join(cwd, "dist")],
    { stdio: "inherit" },
  );
}
