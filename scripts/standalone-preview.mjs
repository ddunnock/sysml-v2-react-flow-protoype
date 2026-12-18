// SPDX-License-Identifier: MIT
// Turn Vite's single-entry bundle into an offline, double-clickable preview.
import fs from "node:fs";
import path from "node:path";
const dir = process.argv[3] ?? "dist";
let html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const locate = (url) => path.join(dir, url.replace(/^\//, ""));
html = html.replace(
  /<script type="module" crossorigin src="([^"]+)"><\/script>/g,
  (_, url) =>
    '<script type="module">' +
    fs.readFileSync(locate(url), "utf8").replaceAll("</script", "<\\/script") +
    "</script>",
);
html = html.replace(
  /<link rel="stylesheet" crossorigin href="([^"]+)">/g,
  (_, url) => "<style>" + fs.readFileSync(locate(url), "utf8") + "</style>",
);
if (/<script[^>]+src=|<link[^>]+rel="stylesheet"/i.test(html))
  throw new Error("Unexpected external entry in preview");
// Hosted builds load the worker on demand. Embed the same bytes for file:// use.
html = html.replace(
  /\/assets\/elk-worker\.min-[\w-]+\.js/g,
  (url) => "data:text/javascript;base64," + fs.readFileSync(locate(url)).toString("base64"),
);
const notices = ["LICENSE", "THIRD_PARTY_NOTICES.txt"]
  .filter((file) => fs.existsSync(file))
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n");
if (notices)
  html = html.replace(
    "</body>",
    "<!-- THIRD-PARTY NOTICES\n" + notices.replaceAll("-->", "-- >") + "\n-->\n</body>",
  );
fs.writeFileSync(process.argv[2] ?? "preview.html", html);
