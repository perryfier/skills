import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REQUIRED_LABELS = [
  "source environment",
  "target environment",
  "environment identity",
  "pinned head",
  "carries over",
  "re-verify in target",
  "two-way check",
  "credential-safe evidence",
  "owners and drift",
  "entry verification",
  "fast checks",
  "batch review",
  "stale head",
  "approval scope",
  "next owner",
];

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{8,}/,
  /\bghp_[A-Za-z0-9]{8,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bpassword\s*[:=]\s*\S+/i,
  /\b(api[_-]?key|token|secret)\s*[:=]\s*[A-Za-z0-9_-]{8,}/i,
  /\bauthorization\s*:\s*(bearer|basic)\s+\S+/i,
  /:\/\/[^/\s:@]+:[^/\s@]+@/,
  /\bsshpass\b/,
];

const PRIVATE_PATH_PATTERNS = [
  /\/(home|Users)\/[A-Za-z0-9._-]+/,
  /[A-Za-z]:\\Users\\[A-Za-z0-9._-]+/,
];

const FULL_SHA = /\b[0-9a-f]{40}\b/;

export function checkHandoff(text) {
  const failures = [];
  const lower = text.toLowerCase();
  for (const label of REQUIRED_LABELS) {
    if (!lower.includes(label)) {
      failures.push({ rule: "missing-label", message: `packet has no "${label}" section or line` });
    }
  }
  if (lower.includes("pinned head") && !FULL_SHA.test(text)) {
    failures.push({ rule: "unpinned-head", message: "pinned head names no full 40-character commit SHA" });
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.test(line)) {
        failures.push({ rule: "secret-like", line: index + 1, message: "line looks like it carries a secret; move it to the target's own secret store and refer to it by name only" });
        break;
      }
    }
    for (const pattern of PRIVATE_PATH_PATTERNS) {
      if (pattern.test(line)) {
        failures.push({ rule: "private-path", line: index + 1, message: "line carries a machine-specific home path; use a relative path the target can resolve" });
        break;
      }
    }
  });
  return failures;
}

function usage() {
  console.error("Usage: node check-handoff.mjs <packet.md> [<packet.md> ...]");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) {
    usage();
    process.exitCode = 2;
  } else {
    let exitCode = 0;
    for (const file of files) {
      let text;
      try {
        text = readFileSync(file, "utf8");
      } catch (error) {
        console.error(`${file}: cannot read (${error.code ?? error.message})`);
        exitCode = 2;
        continue;
      }
      for (const failure of checkHandoff(text)) {
        if (exitCode === 0) exitCode = 1;
        console.error(`${file}${failure.line ? `:${failure.line}` : ""}: ${failure.rule}: ${failure.message}`);
      }
    }
    process.exitCode = exitCode;
  }
}
