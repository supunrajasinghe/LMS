// npm run app:sync — copies the framework-free files both sides need into the
// student app, at the same paths, so `@/lib/…` imports work there too (D-44).
// Edit them here, never in the app.
// Usage: node scripts/app-sync.mjs [appDir] [--check]   (default ../LMS-mobile)
// --check: changes nothing; exits 1 when a copy is missing or out of date.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const FILES = [
  "src/lib/api/types.ts",
  "src/lib/auth/fields.ts",
  "src/lib/exams/constants.ts",
  "src/lib/exams/sheet.ts",
  "src/lib/i18n/en.ts",
  "src/lib/i18n/si.ts",
  "src/lib/i18n/index.ts",
  "src/lib/materials/constants.ts",
  "src/lib/months.ts",
  "src/lib/video.ts",
];
const HEADER = "// Copied from the LMS project by `npm run app:sync`. Edit it there, not here.\n";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const check = args.includes("--check");
const target = path.resolve(root, args.find((a) => !a.startsWith("--")) ?? "../LMS-mobile");
if (!existsSync(target)) {
  console.error(`No app folder at ${target}`);
  process.exit(1);
}

const kept = new Set(FILES.map((f) => f.replace(/(\/index)?\.ts$/, "")));
let changed = 0;
for (const file of FILES) {
  const source = readFileSync(path.join(root, file), "utf8");
  // A copied file may import only other copied files: anything else would break the app.
  for (const [, from] of source.matchAll(/from "([^"]+)"/g)) {
    const resolved = from.startsWith("@/") ? `src/${from.slice(2)}` : path.posix.join(path.posix.dirname(file), from);
    if (!kept.has(resolved.replace(/\/$/, ""))) {
      console.error(`${file} imports "${from}", which is not shared with the app`);
      process.exit(1);
    }
  }
  const out = path.join(target, file);
  const next = HEADER + source;
  if (existsSync(out) && readFileSync(out, "utf8") === next) continue;
  changed++;
  console.log(`${check ? "out of date" : "copied"}  ${file}`);
  if (!check) {
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, next);
  }
}
console.log(changed ? `${changed} of ${FILES.length} files ${check ? "need `npm run app:sync`" : "copied"}` : `${FILES.length} files up to date`);
if (check && changed) process.exit(1);
