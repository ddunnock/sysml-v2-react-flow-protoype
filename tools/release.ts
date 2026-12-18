// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Assemble verified outputs locally. No registry credentials or publication step. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import project from "#project" with { type: "json" };

import { archiveName } from "./library-entries.ts";
import { starterFiles } from "./starter.ts";

const base = project.name + "-" + project.version;
const kit = base + "-kit.tar.gz";
const destination = join("releases", project.version);
const files = new Map([
  [archiveName, join("dist", archiveName)],
  ["README.md", "docs/release.md"],
  ["library.md", "docs/library.md"],
  ["LICENSE", "LICENSE"],
  ["CHANGELOG.md", "CHANGELOG.md"],
  ["notation-coverage.md", "docs/notation-coverage.md"],
  ["public-api.snapshot.txt", "test/public-api.snapshot.txt"],
  ["example.svg", "example.svg"],
  ["example.sysml-diagram.json", "example.sysml-diagram.json"],
  ["preview.html", "preview.html"],
  ["host.html", "dist/visual/host/index.html"],
]);
for (const file of starterFiles) {
  files.set("host/" + file, "dist/host/" + file);
}
async function checksums(folder: string, names: readonly string[]): Promise<string> {
  const lines: string[] = [];
  for (const name of names.toSorted()) {
    const digest = createHash("sha256")
      .update(await readFile(join(folder, name)))
      .digest("hex");
    lines.push(digest + "  " + name);
  }
  return lines.join("\n") + "\n";
}
async function verify(folder: string): Promise<void> {
  const sums = await checksums(folder, [archiveName, kit]);
  assert.equal(
    sums,
    await readFile(join(folder, "SHA256SUMS"), "utf8"),
    "Release checksum mismatch",
  );
  const embedded = execFileSync("tar", ["-xOzf", join(folder, kit), base + "/" + archiveName]);
  assert.ok(
    embedded.equals(await readFile(join(folder, archiveName))),
    "Kit contains a different package",
  );
  process.stdout.write("Verified " + project.name + " " + project.version + "\n" + sums);
}
async function assemble(): Promise<void> {
  await mkdir("releases", { recursive: true });
  const staging = await mkdtemp("releases/.stage-");
  try {
    const folder = join(staging, base);
    await mkdir(join(folder, "host"), { recursive: true });
    for (const [name, source] of files) {
      await copyFile(source, join(folder, name));
    }
    await writeFile(join(folder, "SHA256SUMS"), await checksums(folder, [...files.keys()]));
    await copyFile(join(folder, archiveName), join(staging, archiveName));
    execFileSync(
      "tar",
      [
        "--sort=name",
        "--mtime=@0",
        "--owner=0",
        "--group=0",
        "--numeric-owner",
        "--mode=u+rwX,go+rX,go-w",
        "-czf",
        kit,
        base,
      ],
      { cwd: staging },
    );
    await rm(folder, { recursive: true });
    await writeFile(join(staging, "SHA256SUMS"), await checksums(staging, [archiveName, kit]));
    await verify(staging);
    try {
      await rename(staging, destination);
    } catch (reason) {
      if (
        !(
          reason instanceof Error &&
          "code" in reason &&
          (reason.code === "ENOTEMPTY" || reason.code === "EEXIST")
        )
      ) {
        throw reason;
      }
      await verify(destination);
      assert.equal(
        await readFile(join(staging, "SHA256SUMS"), "utf8"),
        await readFile(join(destination, "SHA256SUMS"), "utf8"),
        "Different artifacts already exist for this version. Keep the previous release and increment the package version.",
      );
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
if (process.argv.includes("--verify")) {
  await verify(destination);
} else {
  await assemble();
}
