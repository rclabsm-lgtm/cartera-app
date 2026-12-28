// Genera value-page/dist (index.html, app.js y style.css), lista para publicar como artefacto.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";

process.chdir(new URL(".", import.meta.url).pathname);
mkdirSync("dist", { recursive: true });
await build({
  absWorkingDir: process.cwd(), entryPoints: ["./main.tsx"], outfile: "dist/app.js", bundle: true, format: "iife", target: "es2020", charset: "utf8",
  jsx: "automatic", alias: { "@": new URL("../src", import.meta.url).pathname }, define: { "process.env.NODE_ENV": '"production"' }, legalComments: "none",
});
execFileSync("npx", ["@tailwindcss/cli", "-i", "style.css", "-o", "dist/style.css"], { stdio: "inherit" });
copyFileSync("index.html", "dist/index.html");
