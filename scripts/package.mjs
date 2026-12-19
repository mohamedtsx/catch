import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile, utimes } from "node:fs/promises";
import { resolve } from "node:path";

const manifest = JSON.parse(await readFile("dist/manifest.json", "utf8"));
const files = (await readdir("dist", { recursive: true, withFileTypes: true }))
  .filter((entry) => !entry.isDirectory())
  .map((entry) => resolve(entry.parentPath, entry.name).slice(resolve("dist").length + 1))
  .sort();
const expected = [
  "LICENSE",
  "THIRD-PARTY.md",
  "manifest.json",
  "background.js",
  "content.js",
  "voice.html",
  "voice.js",
  "voice.css",
  ...Object.values(manifest.icons),
];
if (JSON.stringify(files) !== JSON.stringify(expected.sort()))
  throw new Error(`Unexpected release contents: ${files.join(", ")}`);
const out = `${manifest.short_name.toLowerCase()}-${manifest.version}.zip`;
await mkdir("release", { recursive: true });
await rm(`release/${out}`, { force: true });
for (const file of files) await utimes(`dist/${file}`, 946684800, 946684800);
execFileSync("zip", ["-Xq", `../release/${out}`, ...files], {
  cwd: "dist",
  env: { ...process.env, TZ: "UTC" },
});
const sha = createHash("sha256")
  .update(await readFile(`release/${out}`))
  .digest("hex");
await writeFile(`release/${out}.sha256`, `${sha}  ${out}\n`);
console.log(`release/${out}  ${sha}`);
