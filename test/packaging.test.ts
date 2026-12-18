// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Keep the consumer contract and dependency list synchronized with the source package. */
import { readFile } from "node:fs/promises";

import { expect, test } from "vite-plus/test";

import project from "#project" with { type: "json" };

test("each direct dependency has an exact version and an allowlist reason in its own group", async () => {
  const policy = await readFile("allowed-dependencies.toml", "utf8");
  for (const [group, deps] of [
    ["runtime", project.dependencies],
    ["dev", project.devDependencies],
  ] as const) {
    const section = policy.split("[" + group + "]")[1]?.split("\n[")[0] ?? "";
    const approved = Array.from(
      section.matchAll(/^"?([@a-z0-9/.-]+)"?\s*=\s*"[^"]+"/gm),
      (m) => m[1] ?? "",
    );
    expect(approved.toSorted()).toEqual(Object.keys(deps).toSorted());
    for (const version of Object.values(deps)) {
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    }
  }
});
test("the release version, installation command and package entry guide agree", async () => {
  const guide = await readFile("docs/library.md", "utf8");
  for (const key of Object.keys(project.exports)) {
    expect(guide).toContain("`" + key.slice(1) + "`");
  }
  expect((await readFile("CHANGELOG.md", "utf8")).split("\n## ")[1]).toMatch(
    new RegExp("^" + project.version.replaceAll(".", "\\.") + " "),
  );
  expect(await readFile("README.md", "utf8")).toContain(
    project.name + "-" + project.version + ".tgz",
  );
});
