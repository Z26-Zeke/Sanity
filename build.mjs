import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
await build({
  entryPoints: ["main.js"],
  bundle: true,
  minify: true,
  outfile: "app.js",
});
const digest = createHash("sha256");
for (const file of [
  "app.js",
  "index.html",
  "manifest.webmanifest",
  "worker.js",
  "icon-192.png",
  "icon-512.png",
])
  digest.update(readFileSync(file));
writeFileSync(
  "sw.js",
  readFileSync("worker.js", "utf8").replace(
    "BUILD_ID",
    digest.digest("hex").slice(0, 20),
  ),
);
