// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Compile the public source map into a private ESM distribution. */

import { execFileSync } from "node:child_process";
import { copyFile, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, relative, sep } from "node:path";

import { build } from "vite-plus";

import project from "#project" with { type: "json" };

import { entries, manifest } from "./library-entries.ts";

const outDir = "dist/library";
await build({
  configFile: false,
  logLevel: "warn",
  plugins: [
    {
      name: "check-library-inputs",
      generateBundle(_options, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== "chunk") {
            continue;
          }
          for (const file of Object.keys(chunk.modules)) {
            const local = relative("src", file).split(sep).join("/");
            if (!/^(?:model|svg|browser|notation)\//.test(local)) {
              throw new Error("Unexpected bundled module: " + file);
            }
          }
        }
      },
    },
  ],
  build: {
    outDir,
    emptyOutDir: true,
    lib: { entry: entries, formats: ["es"], fileName: (_format, name) => name + ".js" },
    rolldownOptions: { external: [/^react(?:-dom)?(?:\/|$)/, /^@xyflow\/react(?:\/|$)/] },
  },
});
execFileSync("tsc", ["-p", "tsconfig.library.json"], { stdio: "inherit" });

// TypeScript preserves source specifiers in declarations. NodeNext needs relative ESM paths.
function declarationText(file: string, source: string): string {
  return source.replace(
    /(from |import\()"([#.][^"]+)\.tsx?"/g,
    (_match, prefix: string, path: string) => {
      const target = path.startsWith("#/")
        ? relative(dirname(file), path.slice(2)).split(sep).join("/")
        : path;
      return prefix + '"' + (target.startsWith(".") ? target : "./" + target) + '.js"';
    },
  );
}
for (const file of await readdir(outDir, { recursive: true })) {
  if (file.endsWith(".d.ts")) {
    const path = outDir + "/" + file;
    await writeFile(path, declarationText(file, await readFile(path, "utf8")));
  }
}

await writeFile(outDir + "/package.json", JSON.stringify(manifest, null, 2) + "\n");
await copyFile(project.exports["./styles.css"].types, outDir + "/styles.d.ts");
await copyFile(project.exports["./styles.css"].default, outDir + "/styles.css");
await copyFile("docs/library.md", outDir + "/README.md");
await copyFile("LICENSE", outDir + "/LICENSE");
await copyFile("CHANGELOG.md", outDir + "/CHANGELOG.md");
await copyFile("docs/notation-coverage.md", outDir + "/notation-coverage.md");
execFileSync("pnpm", ["pack", "--pack-destination", ".."], { cwd: outDir, stdio: "inherit" });
