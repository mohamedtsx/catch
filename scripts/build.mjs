import { build } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { cp, mkdir, rm, readFile } from "node:fs/promises";
import sharp from "sharp";

const app = "apps/extension";
const manifest = JSON.parse(await readFile(`${app}/public/manifest.json`, "utf8"));
const pkg = JSON.parse(await readFile("package.json", "utf8"));
if (manifest.version !== pkg.version) throw new Error("Manifest version differs from package");
await rm("dist", { recursive: true, force: true });
await cp(`${app}/public`, "dist", { recursive: true });
await cp("LICENSE", "dist/LICENSE");
await mkdir("dist/icons", { recursive: true });
const mark = `<svg width="128" height="128" xmlns="http://www.w3.org/2000/svg">
<rect width="128" height="128" rx="32" fill="#111114"/>
<path fill="#ff328a" d="M64 16a40 40 0 0 1 40 40c0 22-20 40-40 58C44 96 24 78 24 56a40 40 0 0 1 40-40"/>
<circle cx="64" cy="56" r="17" fill="white"/></svg>`;
for (const [size, file] of Object.entries(manifest.icons)) {
  await sharp(Buffer.from(mark)).resize(Number(size)).png().toFile(`dist/${file}`);
}
// Each MV3 entry needs a single self-contained script; no dynamic imports or eval.
for (const [name, path] of Object.entries({
  background: "background.ts",
  content: "content.tsx",
  voice: "voice/window.ts",
})) {
  await build({
    configFile: false,
    plugins: name === "content" ? [tailwindcss()] : [],
    publicDir: false,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      license: name === "content" && { fileName: "THIRD-PARTY.md" },
      rolldownOptions: {
        onLog(level, log, handler) {
          // These are browser-only entry points; no React Server Components boundary.
          if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes("use client")) return;
          handler(level, log);
        },
      },
      target: "chrome116",
      emptyOutDir: false,
      lib: {
        entry: `${app}/src/${path}`,
        name: `pinpoint_${name}`,
        formats: ["iife"],
        fileName: () => `${name}.js`,
      },
      minify: true,
    },
  });
}
