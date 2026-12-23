import fs from "node:fs";
import path from "node:path";

const distDir = path.join(process.cwd(), "node_modules", "sql.js", "dist");
const destDir = path.join(process.cwd(), "public", "wasm");
const files = ["sql-wasm.wasm", "sql-wasm.js"];

if (!fs.existsSync(distDir)) {
  console.warn("[copy-sql-wasm] node_modules/sql.js/dist not found yet. Run npm install first.");
  process.exit(0);
}

fs.mkdirSync(destDir, { recursive: true });
for (const file of files) {
  const src = path.join(distDir, file);
  const dest = path.join(destDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`[copy-sql-wasm] Copied ${file} -> ${dest}`);
  }
}
