const fs = require("node:fs");
const esbuild = require("esbuild");
const file = ".next/report-worker.cjs";
esbuild.buildSync({
  entryPoints: ["src/services/report-child.ts"], platform: "node", target: "node20",
  bundle: true, format: "cjs", outfile: file, external: ["mongoose", "exceljs"]
});
if (fs.existsSync(".next/standalone/server.js")) {
  fs.copyFileSync(file, ".next/standalone/" + file);
}
