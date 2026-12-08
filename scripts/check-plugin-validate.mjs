import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const result = spawnSync("claude", ["plugin", "validate", ".", "--strict", "--json"], { encoding: "utf8" });
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  console.error("Claude plugin validator did not return valid JSON.");
  if (result.stderr) console.error(result.stderr.trim());
  process.exit(1);
}

const warnings = [];
const errors = [];
function collect(item, file) {
  if (!item || typeof item !== "object") return;
  if (Array.isArray(item)) return item.forEach((entry) => collect(entry, file));
  if (Array.isArray(item.warnings)) for (const warning of item.warnings) warnings.push({ ...warning, file: warning.file ?? file ?? item.file });
  if (Array.isArray(item.errors)) for (const error of item.errors) errors.push({ ...error, file: error.file ?? file ?? item.file });
  for (const [key, value] of Object.entries(item)) {
    if (key === "warnings" || key === "errors") continue;
    if (value && typeof value === "object") collect(value, file ?? item.file);
  }
}
collect(report);

const allowedPrefix = "CLAUDE.md at the plugin root is not loaded as project context";
const expectedFile = resolve("CLAUDE.md");
const allowed = warnings.filter((warning) => typeof warning.message === "string" && warning.message.startsWith(allowedPrefix) && warning.file === expectedFile);
const otherWarnings = warnings.filter((warning) => !allowed.includes(warning));
const iconMissing = `${result.stdout}\n${result.stderr}`.includes("ICON_MISSING");
if (errors.length || otherWarnings.length || allowed.length !== 1 || iconMissing) {
  for (const error of errors) console.error(`error${error.file ? ` in ${error.file}` : ""}: ${error.message ?? JSON.stringify(error)}`);
  for (const warning of otherWarnings) console.error(`warning${warning.file ? ` in ${warning.file}` : ""}: ${warning.message ?? JSON.stringify(warning)}`);
  if (allowed.length !== 1) console.error(`Expected exactly one allowed root CLAUDE.md warning, found ${allowed.length}.`);
  if (iconMissing) console.error("Validator reported ICON_MISSING.");
  process.exit(1);
}
console.log("Claude plugin validation passed with the single known root CLAUDE.md warning.");
