// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Record public paths and their transitive type contracts, excluding implementation chunks. */

import { readFile, writeFile } from "node:fs/promises";
import { posix } from "node:path";

import { manifest, paths } from "./library-entries.ts";

const modules = new Map<string, string>();
async function collect(file: string): Promise<void> {
  if (modules.has(file)) {
    return;
  }
  const source = await readFile("dist/library/" + file, "utf8");
  const contract = source.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  modules.set(file, contract);
  for (const match of contract.matchAll(/(?:from |import\()"(\.[^"]+)\.js"/g)) {
    const [, dependency] = match;
    if (dependency) {
      await collect(posix.join(posix.dirname(file), dependency + ".d.ts"));
    }
  }
}
const entrypoints: string[] = [];
for (const [name, path] of Object.entries(paths)) {
  const file = path.types.slice(2);
  const symbols = name.endsWith(".css")
    ? []
    : Object.keys(await import("../dist/library/" + path.default.slice(2))).toSorted();
  entrypoints.push(
    name + " -> " + file + " | " + path.default + " | " + (symbols.join(", ") || "—"),
  );
  await collect(file);
}
const report =
  [
    JSON.stringify(
      {
        type: manifest.type,
        sideEffects: manifest.sideEffects,
        peerDependencies: manifest.peerDependencies,
        peerDependenciesMeta: manifest.peerDependenciesMeta,
      },
      null,
      2,
    ),
    entrypoints.toSorted().join("\n"),
    ...Array.from(modules.keys())
      .toSorted()
      .map((key) => "// " + key + "\n" + modules.get(key)),
  ].join("\n\n") + "\n";
const baseline = "test/public-api.snapshot.txt";
if (process.argv.includes("--update")) {
  await writeFile(baseline, report);
} else if (report !== (await readFile(baseline, "utf8"))) {
  await writeFile("dist/public-api.actual.txt", report);
  throw new Error(
    "Public API changed. Inspect diff -u test/public-api.snapshot.txt dist/public-api.actual.txt before pnpm run api:update.",
  );
}
