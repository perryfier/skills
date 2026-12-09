// Runs the Effect v4 deterministic lint (CODING_STANDARDS.md section 6) over
// the scripts listed in tsconfig.json "files": first oxlint with the Effect v4
// JS plugin, then @effect/language-service diagnostics.
//
// To bring another Effect v4 script into lint scope, add its path to "files" in
// tsconfig.json. Plain-Node scripts stay out of that list until converted.
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Effect, FileSystem, Path, Schema } from "effect"
import { ChildProcess, ChildProcessSpawner } from "effect/process"

export class LintFailed extends Schema.TaggedError()("LintFailed", {
  message: Schema.String
}) {}

const TsConfig = Schema.Struct({
  files: Schema.Array(Schema.String)
})

const runTool = Effect.fn("runTool")(function*(cwd, command, args) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  return yield* spawner.exitCode(
    ChildProcess.make(command, args, {
      cwd,
      stdout: "inherit",
      stderr: "inherit"
    })
  )
})

const program = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* Path.Path
  const root = paths.resolve(import.meta.dirname, "..")

  const tsconfigPath = paths.join(root, "tsconfig.json")
  const rawTsconfig = yield* fs.readFileString(tsconfigPath)
  const { files } = yield* Schema.decodeEffect(Schema.fromJsonString(TsConfig))(rawTsconfig)
  if (files.length === 0) {
    return yield* new LintFailed({ message: "tsconfig.json lists no files to lint" })
  }

  const severityPath = paths.join(root, "lint", "effect-lsp-severity.json")
  const lspConfig = (yield* fs.readFileString(severityPath)).trim()

  const binDir = paths.join(root, "node_modules", ".bin")
  const oxlintCode = yield* runTool(root, paths.join(binDir, "oxlint"), [
    "-c",
    paths.join("lint", ".oxlintrc.json"),
    ...files
  ])
  const lspCode = yield* runTool(root, paths.join(binDir, "effect-language-service"), [
    "diagnostics",
    "--project",
    "tsconfig.json",
    "--lspconfig",
    lspConfig,
    "--format",
    "text"
  ])

  const failed = []
  if (oxlintCode !== 0) failed.push(`oxlint (exit ${oxlintCode})`)
  if (lspCode !== 0) failed.push(`effect-language-service (exit ${lspCode})`)
  if (failed.length > 0) {
    return yield* new LintFailed({ message: `Effect v4 lint failed: ${failed.join(", ")}` })
  }
})

if (process.argv[1] === import.meta.filename) {
  program.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain)
}
