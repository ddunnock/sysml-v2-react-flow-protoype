// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Derive the distribution and the API report from the same source export map. */

import project from "#project" with { type: "json" };

export const entries: Record<string, string> = {};
export const paths: Record<string, Readonly<{ types: string; default: string }>> = {};
for (const [key, source] of Object.entries(project.exports)) {
  if (typeof source === "string") {
    const stem = source.replace(/^\.\/src\//, "").replace(/\.tsx?$/, "");
    entries[stem] = source;
    paths[key] = { types: "./" + stem + ".d.ts", default: "./" + stem + ".js" };
  } else {
    paths[key] = { types: "./styles.d.ts", default: "./styles.css" };
  }
}

export const archiveName = project.name + "-" + project.version + ".tgz";
const peerDependencies = {
  react: "^" + project.dependencies.react,
  "react-dom": "^" + project.dependencies["react-dom"],
  "@xyflow/react": "^" + project.dependencies["@xyflow/react"],
};
/** The demo retains its dependencies. Each library layer uses the host's installed peers. */
export const manifest = {
  name: project.name,
  version: project.version,
  description: project.description,
  license: project.license,
  private: true,
  type: "module",
  sideEffects: ["**/*.css"],
  exports: paths,
  peerDependencies,
  peerDependenciesMeta: Object.fromEntries(
    Object.keys(peerDependencies).map((peer) => [peer, { optional: true }]),
  ),
};
