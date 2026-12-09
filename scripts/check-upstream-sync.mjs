// Checks every local skill that records an upstream source in an `upstream.json`
// beside its SKILL.md. Local checks always run: the record must be well formed,
// SKILL.md must have no em dashes, its `## Fork-local notes` heading must be
// the last section, and every recorded em-dash rewrite must be a line of the
// local copy. When a local clone of the upstream repo exists, the text above
// that heading must match the pinned commit line by line (whitespace is
// ignored). The only allowed differences are the em-dash rewrites recorded in
// upstream.json, keyed by a fingerprint of the upstream line they replace, since
// this repo bans em dashes. Upstream commits after the pin are warnings.
//
// Run: npm run check-upstream-sync. The clone of `owner/name` is looked up at
// <refs>/<name>, where <refs> is UPSTREAM_REFS or ~/refs. Without a clone the
// comparison is reported as SKIP; with UPSTREAM_REFS set, a missing clone fails.
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Config, Console, Effect, FileSystem, Option, Path, Result, Schema } from "effect"
import { ChildProcess, ChildProcessSpawner } from "effect/process"

const EM_DASH = "\u2014"
const FORK_HEADING = "## Fork-local notes"
const MANIFEST = "upstream.json"
const SKILL = "SKILL.md"

// A git call against the upstream clone failed (missing object, bad path, not a repository).
export class UpstreamGitError extends Schema.TaggedError()("UpstreamGitError", {
  message: Schema.String,
  cwd: Schema.String,
  cause: Schema.Defect()
}) {}

// Raised once when any skill has problems, so NodeRuntime.runMain exits non-zero.
export class UpstreamSyncFailed extends Schema.TaggedError()("UpstreamSyncFailed", {
  message: Schema.String
}) {}

// The provenance record. The schema checks shape, so a bad value fails with a message.
export const Provenance = Schema.Struct({
  repo: Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/)),
  path: Schema.String.check(Schema.isPattern(/^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+\.md$/)),
  commit: Schema.String.check(Schema.isPattern(/^[0-9a-f]{40}$/)),
  syncedOn: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
  // Fingerprint of each upstream line with an em dash, mapped to its local rewrite.
  rewrites: Schema.Record(Schema.String.check(Schema.isPattern(/^[0-9a-f]{8}$/)), Schema.String)
})

// Whitespace-insensitive form of a line, so table padding and indentation do not count as drift.
const normalize = (line) => line.replace(/\s+/g, " ").replace(/-{3,}/g, "---").trim()

// FNV-1a over the normalized line: a stable 8-hex-digit key for an upstream line, so a
// rewrite follows its line when upstream inserts text above it, and an upstream edit to
// the line changes the key and fails the check.
export const fingerprint = (line) => {
  let hash = 0x811c9dc5
  for (const char of normalize(line)) {
    hash ^= char.codePointAt(0)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, "0")
}

const trimTrailingBlank = (lines) => {
  let end = lines.length
  while (end > 0 && lines[end - 1].trim() === "") end -= 1
  return lines.slice(0, end)
}

const forkHeadingIndex = (lines) => lines.findIndex((line) => line.trimEnd() === FORK_HEADING)

// The text above the fork's heading: the part that must track upstream.
export const bodyOf = (text) => {
  const lines = text.split("\n")
  const at = forkHeadingIndex(lines)
  return trimTrailingBlank(at === -1 ? lines : lines.slice(0, at))
}

// Problems in the fork's own SKILL.md that do not need upstream to detect.
export const localProblems = (text) => {
  const lines = text.split("\n")
  const problems = []
  lines.forEach((line, index) => {
    if (line.includes(EM_DASH)) problems.push(`SKILL.md line ${index + 1}: em dash (CLAUDE.md bans them)`)
  })
  const at = forkHeadingIndex(lines)
  if (at === -1) problems.push(`SKILL.md has no "${FORK_HEADING}" section`)
  else if (lines.slice(at + 1).some((line) => /^## /.test(line))) {
    problems.push(`"${FORK_HEADING}" must be the last ## section`)
  }
  return problems
}

// Rewrites that cannot be right whatever upstream says: each must be free of em dashes
// and must be a line of the local body. Runs without an upstream clone.
export const rewriteProblems = (localBody, rewrites) => {
  const problems = []
  const lines = new Set(localBody.map(normalize))
  for (const [key, text] of Object.entries(rewrites)) {
    if (text.includes(EM_DASH)) problems.push(`the rewrite under "${key}" still has an em dash`)
    if (!lines.has(normalize(text))) problems.push(`the rewrite under "${key}" is not a line of SKILL.md above "${FORK_HEADING}"`)
  }
  return problems
}

// Lines of the local body that differ from upstream. A line with no em dash upstream
// must match it. A line with one must match the rewrite recorded under its fingerprint,
// so an edit to a rewritten line, or to the upstream line it replaces, is caught.
export const bodyDifferences = (local, upstream, rewrites) => {
  const problems = []
  const used = new Set()
  if (local.length !== upstream.length) {
    problems.push(`body has ${local.length} lines, upstream has ${upstream.length}`)
  }
  const shared = Math.min(local.length, upstream.length)
  for (let index = 0; index < shared; index += 1) {
    const line = index + 1
    if (!upstream[index].includes(EM_DASH)) {
      if (normalize(local[index]) !== normalize(upstream[index])) problems.push(`line ${line} differs from upstream`)
      continue
    }
    const key = fingerprint(upstream[index])
    used.add(key)
    const recorded = Object.hasOwn(rewrites, key) ? rewrites[key] : undefined
    if (recorded === undefined) {
      problems.push(`line ${line} has an em dash upstream; record its rewrite in upstream.json under "${key}"`)
    } else if (normalize(local[index]) !== normalize(recorded)) {
      problems.push(`line ${line} differs from its recorded em-dash rewrite`)
    }
  }
  for (const key of Object.keys(rewrites)) {
    if (!used.has(key)) problems.push(`upstream.json rewrite "${key}" matches no em-dash line upstream; remove it`)
  }
  return problems
}

// Resolves where upstream clones live: UPSTREAM_REFS (configured: a missing clone fails),
// else ~/refs (a missing clone is skipped). The clone of `owner/name` is <root>/<name>.
export const resolveRefs = Effect.gen(function*() {
  const paths = yield* Path.Path
  const configured = yield* Config.option(Config.String("UPSTREAM_REFS"))
  if (Option.isSome(configured)) return { root: configured.value, configured: true }
  const home = yield* Config.option(Config.String("HOME"))
  return { root: Option.isSome(home) ? paths.join(home.value, "refs") : undefined, configured: false }
})

// True when a remote URL (https, ssh, or scp-style, with or without .git or a trailing /) names `owner/repo`.
export const sameRepo = (url, repo) => {
  const bare = url.trim().toLowerCase().replace(/\/+$/, "").replace(/\.git$/, "")
  const want = repo.toLowerCase()
  return bare.endsWith(`/${want}`) || bare.endsWith(`:${want}`)
}

const git = Effect.fn("git")(function*(cwd, args) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  return yield* spawner.string(ChildProcess.make("git", args, { cwd })).pipe(
    Effect.mapError((cause) => new UpstreamGitError({ message: `git ${args.join(" ")} failed`, cwd, cause }))
  )
})

// Compares a skill's body with the pinned upstream commit. Returns problems and warnings as data.
const compareWithRef = Effect.fn("compareWithRef")(function*(refDir, record, skillText) {
  const problems = []
  const warnings = []
  const origin = yield* Effect.result(git(refDir, ["remote", "get-url", "origin"]))
  if (Result.isFailure(origin)) {
    warnings.push(`${refDir} has no origin remote, so it is not confirmed to be ${record.repo}`)
  } else if (!sameRepo(origin.success, record.repo)) {
    problems.push(`${refDir} is a clone of ${origin.success.trim()}, not ${record.repo}`)
    return { problems, warnings, comparison: "failed: wrong clone" }
  }
  const known = yield* Effect.result(git(refDir, ["cat-file", "-t", record.commit]))
  if (Result.isFailure(known) || known.success.trim() !== "commit") {
    problems.push(`pinned commit ${record.commit} is not in ${refDir}; fetch that clone or correct ${MANIFEST}`)
    return { problems, warnings, comparison: "failed: pinned commit missing" }
  }
  const upstream = yield* Effect.result(git(refDir, ["show", `${record.commit}:${record.path}`]))
  if (Result.isFailure(upstream)) {
    problems.push(`${record.path} does not exist at ${record.commit}`)
    return { problems, warnings, comparison: "failed: upstream path missing" }
  }
  problems.push(...bodyDifferences(bodyOf(skillText), trimTrailingBlank(upstream.success.split("\n")), record.rewrites))
  const later = yield* Effect.result(git(refDir, ["rev-list", "--count", `${record.commit}..HEAD`, "--", record.path]))
  if (Result.isFailure(later)) {
    warnings.push(`could not check ${refDir} for upstream commits after ${record.commit.slice(0, 10)}`)
  } else if (Number(later.success.trim()) > 0) {
    warnings.push(`upstream changed ${record.path} ${later.success.trim()} time(s) after ${record.commit.slice(0, 10)}; review and re-sync`)
  }
  return { problems, warnings, comparison: `compared with ${record.repo} at ${record.commit.slice(0, 10)}` }
})

// Inspects one skill directory. Never fails on bad content: problems come back as data.
export const inspectSkill = Effect.fn("inspectSkill")(function*(skillDir, refs) {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* Path.Path
  const manifest = yield* fs.readFileString(paths.join(skillDir, MANIFEST))
  const skillText = yield* fs.readFileString(paths.join(skillDir, SKILL))
  const problems = localProblems(skillText)
  const warnings = []

  const decoded = yield* Effect.result(Schema.decodeEffect(Schema.fromJsonString(Provenance))(manifest))
  if (Result.isFailure(decoded)) {
    problems.push(`${MANIFEST} is not a valid provenance record: ${decoded.failure.message}`)
    return { skill: skillDir, problems, warnings, comparison: "not run: invalid record" }
  }
  const record = decoded.success
  problems.push(...rewriteProblems(bodyOf(skillText), record.rewrites))
  const refDir = refs.root === undefined ? undefined : paths.join(refs.root, record.repo.split("/")[1])
  if (refDir === undefined || !(yield* fs.exists(refDir))) {
    const where = refDir ?? "(no refs folder)"
    if (refs.configured) {
      problems.push(`UPSTREAM_REFS is set but there is no clone of ${record.repo} at ${where}`)
      return { skill: skillDir, problems, warnings, comparison: `failed: no clone of ${record.repo} at ${where}` }
    }
    return { skill: skillDir, problems, warnings, comparison: `skipped: no clone of ${record.repo} at ${where}` }
  }
  const compared = yield* compareWithRef(refDir, record, skillText)
  return { skill: skillDir, ...compared, problems: [...problems, ...compared.problems] }
})

// Finds every upstream.json under skills/ and inspects its directory.
export const inspectAll = Effect.fn("inspectAll")(function*(skillsDir, refs) {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* Path.Path
  const entries = yield* fs.readDirectory(skillsDir, { recursive: true })
  const dirs = entries
    .filter((entry) => paths.basename(entry) === MANIFEST)
    .map((entry) => paths.dirname(paths.join(skillsDir, entry)))
    .sort()
  return yield* Effect.forEach(dirs, (dir) => inspectSkill(dir, refs))
})

const program = Effect.gen(function*() {
  const paths = yield* Path.Path
  const root = paths.resolve(import.meta.dirname, "..")
  const refs = yield* resolveRefs
  const results = yield* inspectAll(paths.join(root, "skills"), refs)
  for (const result of results) {
    const name = paths.relative(root, result.skill)
    const failed = result.problems.length > 0
    const skipped = result.comparison.startsWith("skipped")
    const status = failed ? "FAIL" : result.warnings.length > 0 ? "WARN" : skipped ? "SKIP" : "PASS"
    yield* Console.log(`${status}  ${name}  (${result.comparison})`)
    for (const problem of result.problems) yield* Console.log(`      - ${problem}`)
    for (const warning of result.warnings) yield* Console.log(`      ! ${warning}`)
  }
  const failures = results.filter((result) => result.problems.length > 0).length
  if (failures > 0) {
    return yield* new UpstreamSyncFailed({ message: `${failures} skill(s) failed the upstream sync check` })
  }
})

// Run the program only when executed directly, so the spec can import the helpers.
if (process.argv[1] === import.meta.filename) {
  program.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain)
}
