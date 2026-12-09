import { NodeServices } from "@effect/platform-node"
import { assert, it } from "@effect/vitest"
import { Effect, FileSystem, Path, Schema } from "effect"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { Provenance, bodyDifferences, fingerprint, sameRepo, inspectAll, localProblems, resolveRefs, rewriteProblems } from "./check-upstream-sync.mjs"

const DASH = "\u2014"
const SKILL_PATH = "skills/t3-workflows/SKILL.md"

// A stand-in for the upstream file: one em-dash line, a table, and a last line.
const UPSTREAM = [
  "---",
  "name: t3-workflows",
  "---",
  "",
  "# T3 Code workflows",
  "",
  `Upstream sentence one${DASH}with a dash.`,
  "",
  "| Call | Behavior |",
  "| ---- | -------- |",
  "| `agent()` | Runs an agent. |",
  "",
  "The last upstream line.",
  "",
].join("\n")

// The fork's copy: the em dash rewritten, plus a bottom fork-local section.
const LOCAL = [
  "---",
  "name: t3-workflows",
  "---",
  "",
  "# T3 Code workflows",
  "",
  "Upstream sentence one, with a dash.",
  "",
  "| Call | Behavior |",
  "| ---- | -------- |",
  "| `agent()` | Runs an agent. |",
  "",
  "The last upstream line.",
  "",
  "## Fork-local notes",
  "",
  "Fork text.",
  "",
].join("\n")

// Written as raw text on purpose: the record fails its own schema, so it cannot be encoded.
const INVALID_MANIFEST =
  '{"repo":"pingdotgg/t3code","path":"skills/t3-workflows/SKILL.md","commit":"not-a-sha","syncedOn":"2026-12-09"}'

// The one em-dash line in UPSTREAM (line 7) and the rewrite the fork records for it.
const REWRITE = "Upstream sentence one, with a dash."

const recordFor = (commit) => ({
  repo: "pingdotgg/t3code",
  path: SKILL_PATH,
  commit,
  syncedOn: "2026-12-09",
  rewrites: { [fingerprint(`Upstream sentence one${DASH}with a dash.`)]: REWRITE },
})

// Encodes a record through the same schema the checker decodes with.
const manifestOf = (record) => Schema.encodeEffect(Schema.fromJsonString(Provenance))(record)

// Runs git with a fixed identity so fixture commits never depend on the developer's config.
const git = Effect.fn("git")(function*(cwd, args) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  const identity = ["-c", "user.name=fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false"]
  return yield* spawner.string(ChildProcess.make("git", [...identity, ...args], { cwd }))
})

const writeFile = Effect.fn("writeFile")(function*(root, relative, text) {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* Path.Path
  const file = paths.join(root, relative)
  yield* fs.makeDirectory(paths.dirname(file), { recursive: true })
  yield* fs.writeFileString(file, text)
})

const commitAll = Effect.fn("commitAll")(function*(cwd, message) {
  yield* git(cwd, ["add", "-A"])
  yield* git(cwd, ["commit", "-q", "-m", message])
  return (yield* git(cwd, ["rev-parse", "HEAD"])).trim()
})

// A temp refs folder holding a t3code clone with UPSTREAM at the skill path, committed once.
// Returns the clone, its commit, and the refs the checker takes (configured, so a miss fails).
const upstreamClone = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* Path.Path
  const refsRoot = yield* fs.makeTempDirectoryScoped()
  const root = paths.join(refsRoot, "t3code")
  yield* fs.makeDirectory(root)
  yield* git(root, ["init", "-q"])
  yield* git(root, ["remote", "add", "origin", "https://github.com/pingdotgg/t3code.git"])
  yield* writeFile(root, SKILL_PATH, UPSTREAM)
  const commit = yield* commitAll(root, "upstream")
  return { root, commit, refs: { root: refsRoot, configured: true } }
})

// A temp skills folder with one local skill: its SKILL.md and the given upstream.json text.
const localSkills = Effect.fn("localSkills")(function*(manifestText, skillText) {
  const fs = yield* FileSystem.FileSystem
  const root = yield* fs.makeTempDirectoryScoped()
  yield* writeFile(root, "t3-workflows/upstream.json", manifestText)
  yield* writeFile(root, "t3-workflows/SKILL.md", skillText)
  return root
})

it("finds em dashes and a misplaced fork section in a local SKILL.md", () => {
  assert.deepStrictEqual(localProblems(LOCAL), [])
  const bad = `${LOCAL}\n## Late section\n\nHas an em dash${DASH} here.\n`
  const problems = localProblems(bad)
  assert.ok(problems.some((problem) => problem.includes("em dash")), problems.join("; "))
  assert.ok(problems.some((problem) => problem.includes("must be the last")), problems.join("; "))
})

it("allows only the recorded em-dash rewrites to differ from upstream", () => {
  const upstream = ["a", `b${DASH}c`, "d"]
  const rewrites = { [fingerprint(`b${DASH}c`)]: "b, c" }
  assert.deepStrictEqual(bodyDifferences(["a", "b, c", "d"], upstream, rewrites), [])
  assert.strictEqual(bodyDifferences(["a", "b, c", "x"], upstream, rewrites).length, 1)
  assert.strictEqual(bodyDifferences(["a", "b, c"], upstream, rewrites).length, 1)
  // An edit to a rewritten line is caught, even though the upstream line has an em dash.
  const edited = bodyDifferences(["a", "b; c", "d"], upstream, rewrites)
  assert.ok(edited.some((problem) => problem.includes("recorded em-dash rewrite")), edited.join("; "))
  // A rewrite that is missing from upstream.json is reported, not silently allowed.
  const missing = bodyDifferences(["a", "b, c", "d"], upstream, {})
  assert.ok(missing.some((problem) => problem.includes("record its rewrite")), missing.join("; "))
  // A recorded rewrite that matches no em-dash line upstream is stale.
  const stale = bodyDifferences(["a", "b, c", "d"], upstream, { ...rewrites, [fingerprint("a")]: "a" })
  assert.ok(stale.some((problem) => problem.includes("matches no em-dash line upstream")), stale.join("; "))
  // The rewrite follows its line when upstream inserts a line above it.
  assert.deepStrictEqual(bodyDifferences(["new", "a", "b, c", "d"], ["new", ...upstream], rewrites), [])
  // An upstream edit to an em-dash line changes its fingerprint, so the old rewrite no longer covers it.
  const upstreamEdit = bodyDifferences(["a", "b, c", "d"], ["a", `b${DASH}c changed`, "d"], rewrites)
  assert.ok(upstreamEdit.some((problem) => problem.includes("record its rewrite")), upstreamEdit.join("; "))
  assert.ok(upstreamEdit.some((problem) => problem.includes("matches no em-dash line upstream")), upstreamEdit.join("; "))
})

it("matches an origin URL to owner/repo across URL forms", () => {
  for (const url of [
    "https://github.com/pingdotgg/t3code",
    "https://github.com/pingdotgg/t3code.git",
    "https://github.com/pingdotgg/t3code.git/",
    "https://github.com/PingDotGG/T3Code.GIT",
    "git@github.com:pingdotgg/t3code.git",
    "git@github.com:pingdotgg/t3code/",
    "ssh://git@github.com/pingdotgg/t3code.git\n",
  ]) assert.ok(sameRepo(url, "pingdotgg/t3code"), url)
  for (const url of ["https://github.com/someone/t3code.git", "git@github.com:pingdotgg/t3code-fork.git"]) {
    assert.ok(!sameRepo(url, "pingdotgg/t3code"), url)
  }
})

it("checks recorded rewrites against the local copy without needing upstream", () => {
  assert.deepStrictEqual(rewriteProblems(["a", "b, c"], { "0000abcd": "b, c" }), [])
  const problems = rewriteProblems(["a", "b, c"], { "0000abcd": "b; c", "0000abce": `b${DASH}c` })
  assert.ok(problems.some((problem) => problem.includes("is not a line of SKILL.md")), problems.join("; "))
  assert.ok(problems.some((problem) => problem.includes("still has an em dash")), problems.join("; "))
})

it.layer(NodeServices.layer)("upstream sync check", (it) => {
  it.effect("a copy that matches the pinned commit passes, with the em-dash rewrite allowed", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), LOCAL)
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.deepStrictEqual(result.problems, [])
      assert.deepStrictEqual(result.warnings, [])
      assert.ok(result.comparison.startsWith("compared"), result.comparison)
    }))

  it.effect("an upstream commit after the pin is a warning, not a failure", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), LOCAL)
      yield* writeFile(upstream.root, SKILL_PATH, `${UPSTREAM}\nA newer upstream line.\n`)
      yield* commitAll(upstream.root, "upstream moves on")
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.deepStrictEqual(result.problems, [])
      assert.strictEqual(result.warnings.length, 1)
      assert.ok(result.warnings[0].includes("1 time(s)"), result.warnings[0])
    }))

  it.effect("an edit to an upstream line is reported with its line number", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const edited = LOCAL.replace("The last upstream line.", "The last edited line.")
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), edited)
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.ok(result.problems.some((problem) => problem.startsWith("line 13 differs")), result.problems.join("; "))
    }))

  it.effect("a rewritten em-dash line that drifts from its recorded rewrite fails", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const drifted = LOCAL.replace(REWRITE, "Upstream sentence one, with a hyphen.")
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), drifted)
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.ok(result.problems.some((problem) => problem.startsWith("line 7 differs")), result.problems.join("; "))
    }))

  it.effect("an invalid provenance record is reported as data, not a crash", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(INVALID_MANIFEST, LOCAL)
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.ok(result.problems.some((problem) => problem.includes("not a valid provenance record")), result.problems.join("; "))
    }))

  it.effect("a pinned commit missing from the clone fails rather than skipping", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(yield* manifestOf(recordFor("0".repeat(40))), LOCAL)
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.ok(result.problems.some((problem) => problem.includes("is not in")), result.problems.join("; "))
    }))

  it.effect("without a clone the comparison is skipped and the local checks still run", () =>
    Effect.gen(function*() {
      const skills = yield* localSkills(yield* manifestOf(recordFor("a".repeat(40))), LOCAL)
      const [result] = yield* inspectAll(skills, { root: "/definitely/not/a/refs/folder", configured: false })
      assert.deepStrictEqual(result.problems, [])
      assert.ok(result.comparison.startsWith("skipped"), result.comparison)
      const drifted = yield* localSkills(yield* manifestOf(recordFor("a".repeat(40))), LOCAL.replace(REWRITE, "Edited."))
      const [local] = yield* inspectAll(drifted, { root: "/definitely/not/a/refs/folder", configured: false })
      assert.ok(local.problems.some((problem) => problem.includes("is not a line of SKILL.md")), local.problems.join("; "))
    }))

  it.effect("a configured refs folder without the clone fails instead of skipping", () =>
    Effect.gen(function*() {
      const skills = yield* localSkills(yield* manifestOf(recordFor("a".repeat(40))), LOCAL)
      const [result] = yield* inspectAll(skills, { root: "/definitely/not/a/refs/folder", configured: true })
      assert.ok(result.problems.some((problem) => problem.includes("UPSTREAM_REFS is set")), result.problems.join("; "))
      assert.ok(result.comparison.startsWith("failed"), result.comparison)
    }))

  it.effect("a clone of a different repo fails", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      yield* git(upstream.root, ["remote", "set-url", "origin", "https://github.com/someone/t3code.git"])
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), LOCAL)
      const [result] = yield* inspectAll(skills, upstream.refs)
      assert.ok(result.problems.some((problem) => problem.includes("not pingdotgg/t3code")), result.problems.join("; "))
    }))

  it.effect("the repo's own t3-workflows copy is valid, and matches a local clone when one is present", () =>
    Effect.gen(function*() {
      const paths = yield* Path.Path
      const refs = yield* resolveRefs
      const results = yield* inspectAll(paths.resolve(import.meta.dirname, "..", "skills"), refs)
      const workflows = results.find((result) => result.skill.endsWith(paths.join("local", "t3-workflows")))
      assert.ok(workflows, "local/t3-workflows must carry an upstream.json")
      assert.deepStrictEqual(workflows.problems, [])
    }))
})
