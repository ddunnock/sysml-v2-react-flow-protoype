// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Build isolated offline pages for the public SVG consumer and the full React Flow demo. */

import { readFile, writeFile } from "node:fs/promises";

import { build } from "vite-plus";

const notices = await Promise.all(
  [
    "LICENSE",
    "THIRD_PARTY_NOTICES.txt",
    "node_modules/@fontsource/arimo/LICENSE",
    "node_modules/@fontsource/noto-sans-symbols-2/LICENSE",
  ].map((path) => readFile(path, "utf8")),
);

async function fontFace(weight: number, style: "normal" | "italic"): Promise<string> {
  const file = import.meta.resolve(`@fontsource/arimo/files/arimo-latin-${weight}-${style}.woff2`);
  const font = await readFile(new URL(file));
  return `@font-face{font-family:Arial;font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${font.toString("base64")}) format("woff2")}`;
}

async function symbolFace(): Promise<string> {
  const file = import.meta
    .resolve("@fontsource/noto-sans-symbols-2/files/noto-sans-symbols-2-symbols-400-normal.woff2");
  const font = await readFile(new URL(file));
  return `@font-face{font-family:Arial;font-weight:600;unicode-range:U+25CB,U+26A0,U+2713,U+2717;src:url(data:font/woff2;base64,${font.toString("base64")}) format("woff2")}`;
}

async function buildPage(
  { name, entry }: Readonly<{ name: string; entry: string }>,
  fonts: string,
  alias: Alias[],
): Promise<void> {
  const outDir = "dist/visual/" + name;
  await build({
    configFile: false,
    resolve: { alias },
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    logLevel: "warn",
    build: {
      outDir,
      emptyOutDir: true,
      lib: {
        entry,
        formats: ["iife"],
        name: "SysmlPreview",
        fileName: () => "app.js",
        cssFileName: "app",
      },
    },
  });
  const css = await readFile(outDir + "/app.css", "utf8");
  const script = await readFile(outDir + "/app.js", "utf8");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SysML notation · ${name}</title><style>${fonts}\n${css}</style></head><body><div id="root"></div>
 <script type="module">
 await Promise.all(Array.from(document.fonts,face=>face.load()));
 ${script.replaceAll("</script", "<\\/script")}
 </script></body></html>\n<!-- ${notices.join("\n").replaceAll("-->", "--&gt;")} -->`;
  await writeFile(outDir + "/index.html", html);
}

type Alias = Readonly<{ find: RegExp; replacement: string }>;

/** Resolve all notation imports through the installed package. */
export async function buildVisual(alias: Alias[]): Promise<void> {
  const faces = await Promise.all([
    symbolFace(),
    fontFace(400, "normal"),
    fontFace(400, "italic"),
    fontFace(600, "normal"),
    fontFace(700, "normal"),
  ]);
  await buildPage({ name: "gallery", entry: "test/visual/gallery.tsx" }, faces.join("\n"), alias);
  await buildPage({ name: "canvas", entry: "src/main.tsx" }, faces.join("\n"), alias);
}
