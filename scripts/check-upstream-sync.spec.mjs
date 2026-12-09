import { NodeServices } from "@effect/platform-node"
import { assert, it } from "@effect/vitest"
import { Effect, FileSystem, Path, Schema } from "effect"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { Provenance, bodyDifferences, inspectAll, localProblems, resolveRefDir } from "./check-upstream-sync.mjs"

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
  rewrites: { "7": REWRITE },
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

// A temp clone holding UPSTREAM at the skill path, committed once. Returns its root and commit.
const upstreamClone = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const root = yield* fs.makeTempDirectoryScoped()
  yield* git(root, ["init", "-q"])
  yield* writeFile(root, SKILL_PATH, UPSTREAM)
  const commit = yield* commitAll(root, "upstream")
  return { root, commit }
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
  const rewrites = { "2": "b, c" }
  assert.deepStrictEqual(bodyDifferences(["a", "b, c", "d"], upstream, rewrites), [])
  assert.strictEqual(bodyDifferences(["a", "b, c", "x"], upstream, rewrites).length, 1)
  assert.strictEqual(bodyDifferences(["a", "b, c"], upstream, rewrites).length, 1)
  // An edit to a rewritten line is caught, even though the upstream line has an em dash.
  const edited = bodyDifferences(["a", "b; c", "d"], upstream, rewrites)
  assert.ok(edited.some((problem) => problem.includes("recorded em-dash rewrite")), edited.join("; "))
  // A rewrite that is missing from upstream.json is reported, not silently allowed.
  const missing = bodyDifferences(["a", "b, c", "d"], upstream, {})
  assert.ok(missing.some((problem) => problem.includes("record its rewrite")), missing.join("; "))
  // A recorded rewrite for a line without an em dash upstream is stale.
  const stale = bodyDifferences(["a", "b, c", "d"], upstream, { ...rewrites, "1": "a" })
  assert.ok(stale.some((problem) => problem.includes("has no em dash upstream")), stale.join("; "))
})

it.layer(NodeServices.layer)("upstream sync check", (it) => {
  it.effect("a copy that matches the pinned commit passes, with the em-dash rewrite allowed", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), LOCAL)
      const [result] = yield* inspectAll(skills, upstream.root)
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
      const [result] = yield* inspectAll(skills, upstream.root)
      assert.deepStrictEqual(result.problems, [])
      assert.strictEqual(result.warnings.length, 1)
      assert.ok(result.warnings[0].includes("1 time(s)"), result.warnings[0])
    }))

  it.effect("an edit to an upstream line is reported with its line number", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const edited = LOCAL.replace("The last upstream line.", "The last edited line.")
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), edited)
      const [result] = yield* inspectAll(skills, upstream.root)
      assert.ok(result.problems.some((problem) => problem.startsWith("line 13 differs")), result.problems.join("; "))
    }))

  it.effect("a rewritten em-dash line that drifts from its recorded rewrite fails", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const drifted = LOCAL.replace(REWRITE, "Upstream sentence one, with a hyphen.")
      const skills = yield* localSkills(yield* manifestOf(recordFor(upstream.commit)), drifted)
      const [result] = yield* inspectAll(skills, upstream.root)
      assert.ok(result.problems.some((problem) => problem.startsWith("line 7 differs")), result.problems.join("; "))
    }))

  it.effect("an invalid provenance record is reported as data, not a crash", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(INVALID_MANIFEST, LOCAL)
      const [result] = yield* inspectAll(skills, upstream.root)
      assert.ok(result.problems.some((problem) => problem.includes("not a valid provenance record")), result.problems.join("; "))
    }))

  it.effect("a pinned commit missing from the clone fails rather than skipping", () =>
    Effect.gen(function*() {
      const upstream = yield* upstreamClone
      const skills = yield* localSkills(yield* manifestOf(recordFor("0".repeat(40))), LOCAL)
      const [result] = yield* inspectAll(skills, upstream.root)
      assert.ok(result.problems.some((problem) => problem.includes("is not in")), result.problems.join("; "))
    }))

  it.effect("without a clone the comparison is skipped and the local checks still run", () =>
    Effect.gen(function*() {
      const skills = yield* localSkills(yield* manifestOf(recordFor("a".repeat(40))), LOCAL)
      const [result] = yield* inspectAll(skills, "/definitely/not/a/t3code/clone")
      assert.deepStrictEqual(result.problems, [])
      assert.ok(result.comparison.startsWith("skipped"), result.comparison)
    }))

  it.effect("the repo's own t3-workflows copy is valid, and matches a local clone when one is present", () =>
    Effect.gen(function*() {
      const paths = yield* Path.Path
      const refDir = yield* resolveRefDir
      const results = yield* inspectAll(paths.resolve(import.meta.dirname, "..", "skills"), refDir)
      const workflows = results.find((result) => result.skill.endsWith(paths.join("local", "t3-workflows")))
      assert.ok(workflows, "local/t3-workflows must carry an upstream.json")
      assert.deepStrictEqual(workflows.problems, [])
    }))
})
