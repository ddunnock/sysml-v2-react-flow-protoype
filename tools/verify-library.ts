// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Install the actual archive outside the source tree, then add host peers in stages. */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

import project from "#project" with { type: "json" };

import { manifest, paths, archiveName } from "./library-entries.ts";
import { verifyStarter } from "./starter.ts";

const sandbox = await mkdtemp(join(tmpdir(), "sysml-consumer-"));
const cwd = join(sandbox, "staged");
const archive = resolve("dist", archiveName);
const installed = join(cwd, "node_modules", project.name);
async function auditArchive(): Promise<void> {
  assert.deepEqual(JSON.parse(await readFile(join(installed, "package.json"), "utf8")), manifest);
  const required = [
    "LICENSE",
    "README.md",
    "CHANGELOG.md",
    "notation-coverage.md",
    "styles.css",
    "styles.d.ts",
    "package.json",
  ];
  const files = await readdir(installed, { recursive: true, withFileTypes: true });
  for (const entry of files) {
    if (entry.isDirectory()) {
      continue;
    }
    const file = join(entry.parentPath, entry.name);
    const name = relative(installed, file);
    assert.ok(
      entry.isFile() && (required.includes(name) || /\.(js|d\.ts)$/.test(name)),
      "Unexpected package file: " + name,
    );
    // pnpm normalizes the manifest. Its parsed value was checked above.
    if (name !== "package.json") {
      assert.ok((await readFile(file)).equals(await readFile(join("dist/library", name))), name);
    }
  }
  for (const file of required) {
    assert.ok((await readFile(join(installed, file))).length > 0, file);
  }
}

async function checkLayer(layer: "model" | "browser" | "svg" | "notation"): Promise<void> {
  const lines: string[] = [];
  for (const [key, entry] of Object.entries(paths)) {
    if (entry.default.startsWith("./" + layer + "/")) {
      const specifier = project.name + key.slice(1);
      lines.push(
        "import * as entry" + lines.length + ' from "' + specifier + '";',
        "Object.keys(entry" + lines.length + ");",
      );
    }
  }
  assert.ok(lines.length > 0, layer);
  const file = layer + "-imports.ts";
  await writeFile(join(cwd, file), lines.join("\n"));
  const args = [
    "--strict",
    "--noEmit",
    "--module",
    "NodeNext",
    "--target",
    "ES2023",
    "--types",
    "node",
    "--lib",
    layer === "model" ? "ES2023" : "ES2023,DOM,DOM.Iterable",
    file,
  ];
  execFileSync("tsc", args, { cwd, stdio: "inherit" });
  execFileSync(process.execPath, [file], { cwd, stdio: "inherit" });
  process.stdout.write(layer + ": " + lines.length / 2 + " installed entry points verified\n");
}
async function peer(name: string): Promise<void> {
  const target = join(cwd, "node_modules", name);
  await mkdir(dirname(target), { recursive: true });
  await symlink(resolve("node_modules", name), target, "junction");
}

async function runFixture(fixture: string, lib: string): Promise<void> {
  await copyFile("test/consumer/" + fixture, join(cwd, fixture));
  execFileSync(
    "tsc",
    [
      "--strict",
      "--exactOptionalPropertyTypes",
      "--noEmit",
      "--module",
      "NodeNext",
      "--target",
      "ES2023",
      "--types",
      "node",
      "--lib",
      lib,
      fixture,
    ],
    { cwd, stdio: "inherit" },
  );
  execFileSync(process.execPath, [fixture], { cwd, stdio: "inherit" });
}

async function checkExamples(): Promise<void> {
  const readme =
    (await readFile("README.md", "utf8")) +
    "\n" +
    (await readFile(join(installed, "README.md"), "utf8"));
  const examples = Array.from(readme.matchAll(/\x60{3}tsx\n([\s\S]*?)\x60{3}/g));
  if (examples.length < 2) {
    throw new Error("Expected standalone and React Flow examples");
  }
  for (const [index, example] of examples.entries()) {
    await writeFile(join(cwd, "example" + index + ".tsx"), example[1] ?? "");
  }
  await writeFile(join(cwd, "css.d.ts"), 'declare module "@xyflow/react/dist/style.css";\n');
  const compilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    types: [],
    module: "NodeNext",
    target: "ES2023",
    jsx: "react-jsx",
    noUncheckedSideEffectImports: true,
  };
  await writeFile(
    join(cwd, "tsconfig.json"),
    JSON.stringify({ compilerOptions, include: ["*.tsx", "css.d.ts"] }),
  );
  execFileSync("tsc", ["-p", cwd], { cwd, stdio: "inherit" });
  // React Flow 12.10.2 declarations fail exact optional checks. Also exercise the host settings.
  execFileSync("tsc", ["-p", cwd, "--exactOptionalPropertyTypes", "--skipLibCheck"], {
    cwd,
    stdio: "inherit",
  });
}

try {
  await mkdir(cwd);
  await writeFile(
    join(cwd, "package.json"),
    JSON.stringify({
      name: "notation-consumer",
      private: true,
      type: "module",
      packageManager: project.packageManager,
    }),
  );
  execFileSync("pnpm", ["add", "--offline", "--ignore-scripts", archive], {
    cwd,
    stdio: "inherit",
  });
  await auditArchive();
  await peer("@types/node");
  await checkLayer("model");
  await checkLayer("browser");
  await runFixture("model.ts", "ES2023");
  await peer("react");
  await peer("react-dom");
  await peer("@types/react");
  await peer("@types/react-dom");
  await checkLayer("svg");
  await runFixture("render.ts", "ES2023,DOM,DOM.Iterable");
  await peer("@xyflow/react");
  await checkLayer("notation");
  await checkExamples();
  await verifyStarter(sandbox);
  const consumer = createRequire(join(cwd, "package.json"));
  const aliases = Object.keys(project.exports).map((key) => {
    const name = project.name + key.slice(1);
    return {
      find: new RegExp("^" + name.replaceAll(".", "\\.") + "$"),
      replacement: consumer.resolve(name),
    };
  });
  if (process.argv.includes("--visual")) {
    const { buildVisual } = await import("./build-visual.ts");
    await buildVisual(aliases);
  }
} finally {
  await rm(sandbox, { recursive: true, force: true });
}
