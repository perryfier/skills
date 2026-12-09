Source: perryfier/agents-home standards/effect-v4.md, copied 2026-12-09. Update this copy when the source changes. The last section, "Repo-local review rules", is not in the source: keep it when re-syncing.

# Effect v4 standard for TypeScript and JavaScript

Use Effect v4 for all TypeScript and JavaScript you write. Follow the rules below. Verified against `effect@4.2.1` (2026-12-09). Re-check any API you are not sure of against the installed `node_modules/effect/AGENTS.md` and `ai-docs/`.

## 1. Scope

- Applies to all new TypeScript and JavaScript: committed code, scratch scripts, one-off tools, and code-mode glue (code an agent runs inside a harness's code mode).
- Pin `effect` to 4.2.x (use the exact version, e.g. `4.2.1`). Pin `@effect/platform-node` and `@effect/vitest` to the same version. Never use v3 packages (`effect@3`, `@effect/platform`, `@effect/schema`, `@effect/cli`).
- Code-mode glue uses Effect wherever it can import Effect.
- Existing code moves to this standard when you next edit it. Do not migrate untouched code.
- Shell one-liners are fine. Use Python only when no TypeScript library does the job, and say why in a comment.

## 2. Idioms (all required)

Import from the `effect` barrel (`Effect`, `Schema`, `Config`, `Context`, `Layer`, `FileSystem`, `Path`, `Console`, `Predicate`, `DateTime`, `Random`). Subpaths: `effect/cli`, `effect/process`, `effect/http`, `effect/testing`. Platform layers come from `@effect/platform-node`.

### 2.1 Effect.fn and Effect.gen

```ts
// Named function: traced. The string is the span name.
const countLines = Effect.fn("countLines")(function*(text: string) {
  yield* Effect.logDebug(`counting ${text.length} chars`)
  return text.split("\n").length
})

// Library code and hot paths: no span.
const add = Effect.fnUntraced(function*(a: number, b: number) {
  return a + b
})
```

- Write `yield*`, never `yield`.
- Do not write a function whose only job is to return `Effect.gen(...)`. Use `Effect.fn`.
- Raise a typed error with `return yield* new MyError({ ... })` so TypeScript knows the function stops.
- Add behaviour with pipeable combinators on an Effect value. Pass extra combinators as extra arguments to `Effect.fn`; do not `.pipe` an `Effect.fn`.

### 2.2 Schema at every boundary

Boundaries are argv, env values, files, JSON, HTTP bodies, process output, and any other `unknown`.

```ts
const Todo = Schema.Struct({ id: Schema.Int, title: Schema.String })

const todo = yield* Schema.decodeUnknownEffect(Todo)(raw)                     // unknown -> Todo
const json = yield* Schema.encodeEffect(Schema.fromJsonString(Todo))(todo)   // Todo -> JSON string
```

- Do not use `JSON.parse` or `JSON.stringify` in Effect code. Use `Schema.fromJsonString`.
- Do not write type guards such as `isRecord` or `isString`. Use the `Predicate` module, or a schema.

### 2.3 Typed errors

```ts
export class ParseFailed extends Schema.TaggedError<ParseFailed>()("ParseFailed", {
  message: Schema.String,
  cause: Schema.Defect()
}) {}

const todo = yield* parseTodo(raw).pipe(
  Effect.catchTag("ParseFailed", (error) => Effect.logWarning(error.message).pipe(Effect.as(null)))
)
```

- Every expected failure is a `Schema.TaggedError` class, raised with `yield*`.
- Do not write `throw`. Do not write `try`/`catch` in Effect code. Convert throwing calls with `Effect.try({ try, catch })`.
- Recover with `Effect.catch`, `Effect.catchTag`, or `Effect.catchTags`. Use `Effect.result`, not `either`.
- Use `Effect.catchDefect` or `Effect.catchCause` only at the outermost edge, when you must recover from a defect.

### 2.4 Services and Layers

```ts
export class Store extends Context.Service<Store, {
  readonly read: (key: string) => Effect.Effect<string, StoreError>
}>()("myproject/Store") {
  static readonly layer = Layer.effect(
    Store,
    Effect.gen(function*() {
      const fs = yield* FileSystem.FileSystem
      return Store.of({
        read: Effect.fn("Store.read")(function*(key: string) {
          return yield* fs.readFileString(key).pipe(
            Effect.mapError((cause) => new StoreError({ message: "read failed", key, cause }))
          )
        })
      })
    })
  )
}
```

- The service id is `"<project>/<path>"`.
- Put every requirement in the service type. Provide layers once, at the entry point, with `Effect.provide`. Do not provide inside library code.
- Compose with `Layer.provide` and `Layer.provideMerge`. For long-running programs, use `Layer.launch`.
- Do not use `Effect.Service`, `Effect.Tag` or `Context.Tag`. They are removed in v4.

### 2.5 Platform services, not `node:*`

- Files: `FileSystem.FileSystem` and `Path.Path` (from `effect`).
- Processes: `ChildProcess.make("git", ["status"])` from `effect/process`, run with `ChildProcessSpawner.ChildProcessSpawner` (`spawner.string`, `spawner.lines`, `spawner.exitCode`).
- HTTP: `HttpClient.HttpClient` from `effect/http`. Decode bodies with `HttpClientResponse.schemaBodyJson(schema)`. Provide `FetchHttpClient.layer` (also from `effect/http`).
- Entry point: `NodeServices.layer` from `@effect/platform-node` provides ChildProcessSpawner, FileSystem, Path, Stdio and Terminal.
- Do not import `node:fs`, `fs/promises`, `node:child_process`, `node:http` or `node:https`. Do not call global `fetch`, `Bun.*` or `Deno.*`.
- Do not read `process.env`. Use `Config` (section 2.6).
- Do not call `Date.now()`, `new Date()` or `Math.random()` in Effect code. Use `DateTime`, `Clock` or `Random`.
- Do not call `console.*`. Use `Effect.log*`, or `Console.log` for command output.

### 2.6 Config

```ts
const token = yield* Config.Redacted("GITHUB_TOKEN")
const dryRun = yield* Config.Boolean("DRY_RUN").pipe(Config.withDefault(false))
```

- `Config.*` values are yieldable. Read them inside the program, not at module load.
- Mark secrets with `Config.Redacted`.

### 2.7 Tests with @effect/vitest

```ts
import { assert, it } from "@effect/vitest"

it.effect("adds two numbers", () =>
  Effect.gen(function*() {
    assert.strictEqual(yield* add(1, 2), 3)
  }))

it.layer(NodeServices.layer)("files", (it) => {
  it.effect("reads a temp file", () => Effect.gen(function*() { /* ... */ }))
})
```

- Use `it.effect`. Use `it.layer(layer)` to share services across a block. Use `it.live` only when you need real time. Use `TestClock` (from `effect/testing`) for time.
- Do not call `Effect.runPromise` in tests.

### 2.8 Promises

- Do not write `new Promise`, `async` functions, `await`, or `.then()` in Effect code.
- Wrap a promise-returning call with `Effect.tryPromise({ try: () => client.get(id), catch: (cause) => new ClientError({ message: "get failed", cause }) })`. Use `Effect.promise` only when the promise cannot reject.
- Start a promise chain in one place only: the `try` thunk of `Effect.tryPromise`.

### 2.9 v3 names to avoid

| Do not write (v3) | Write (v4) |
| --- | --- |
| `Effect.catchAll` | `Effect.catch` |
| `Effect.catchAllCause` / `catchAllDefect` | `Effect.catchCause` / `catchDefect` |
| `Effect.catchSome` | `Effect.catchFilter` |
| `Effect.fork` / `forkDaemon` | `Effect.forkChild` / `forkDetach` (`forkScoped` is unchanged) |
| `Effect.either` / `effect/Either` | `Effect.result` / `effect/Result` |
| `Effect.Service`, `Effect.Tag`, `Context.Tag` | `Context.Service` |
| `Schema.decodeUnknown` | `Schema.decodeUnknownEffect` |
| `Schema.TaggedErrorClass` | `Schema.TaggedError` |
| `@effect/platform/Command` | `ChildProcess` from `effect/process` |
| `effect/unstable/*` | `effect/*` (drop the `unstable` segment) |
| `Effect.Do` notation | `Effect.gen` |

Source: Effect source repository at commit `5a7df87` (2026-12-08), `MIGRATION.md` and `migration/v3-to-v4.md`.

## 3. Exceptions

An exception to any rule above needs a comment on the line above it, in this form:

```ts
// effect-v4-exception: third-party SDK exposes only promises
```

- The reason is one line, and it must be a real reason. "Simpler" is not a reason.
- If a lint rule fires, the suppression carries the same reason: `// oxlint-disable-next-line effect-v4/no-throw -- <reason>`.
- Code review rejects an exception with no reason.

## 4. Running a script

1. Start from a directory with a `src/` folder, a `package.json` that pins the packages as section 1 describes, and a `tsconfig.json` that sets `erasableSyntaxOnly`. Put the code in `src/`.
2. Install dependencies once per directory: `npm install`.
3. Run the script with either runtime. Both print the same output:
   - `bun src/main.ts <args>`
   - `node src/main.ts <args>` (verified on Node v26.8.1: `.ts` runs by type stripping, no flag)
4. Keep the code erasable so type stripping works: no `enum`, no runtime `namespace`, no parameter properties (`erasableSyntaxOnly` in `tsconfig.json`). Import local files with explicit `.ts` extensions.
5. Entry point: `NodeServices.layer` provided, then `NodeRuntime.runMain`:

   ```ts
   program.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain)
   ```

6. Before you finish, run the directory's typecheck and tests, for example `npm run typecheck && npm test`.

## 5. Enforcement

- Code review: `/code-review` reads the repo's standards files. It includes `CODING_STANDARDS.md` and `CONTRIBUTING.md` whenever they exist. A repo that adopts this standard keeps the rules in its own `CODING_STANDARDS.md`, because the review reads files in the repo, not links.
- Lint: section 6, applied per repo.

## 6. Deterministic lint

Reference files: `.oxlintrc.json`, `effect-v4-lint.mjs` and `effect-lsp-severity.json`, copied under `lint/`. This repo runs both checks via `npm run lint` (`scripts/lint-effect.mjs`), scoped to the Effect v4 scripts listed in `tsconfig.json` `"files"` (add new Effect v4 scripts there; older plain-Node scripts stay out of scope until converted). It runs in GitHub Actions (`.github/workflows/check.yml`) and locally in `.githooks/pre-commit` (enable with `git config core.hooksPath .githooks`). DevDependencies pin `oxlint@1.97.0`, `@effect/language-service@0.87.5`, and `typescript@5.9.3` (required by the language-service CLI at runtime).

Run both checks in CI and before commit:

```sh
npx oxlint -c lint/.oxlintrc.json src test
npx effect-language-service diagnostics --project tsconfig.json --lspconfig "$(cat lint/effect-lsp-severity.json)" --format text
```

- Oxlint covers: `node:*` imports (section 2.5), `async` and `await` (2.8), `Promise`, `fetch`, `Bun`, `Deno` globals, `Date.now`, `Math.random`, `process.env`, `console`, `throw` (2.3), and `.then()` (2.8). `throw`, `.then()` and `await` come from the JS plugin, because oxlint has no built-in rule for them.
- The Effect language service covers: floating Effects, outdated v3 APIs (`outdatedApi`), `new Promise`, node builtins, `process.env`, global console, Date, Random, timers, fetch, JSON, `Effect.fn` opportunities, and unfailable catches. Its rules are listed in `effect-lsp-severity.json`.
- Verified 2026-12-09 with the reference files: oxlint reports 15 errors on a sample that breaks every ban, and 0 on a clean script. The language service reports 9 errors and 1 message on the same sample, and 0 on a clean script.
- The `tsconfig.json` `plugins` entry did not produce diagnostics from the CLI in this check (`Checked 0 files`), so pass the severities with `--lspconfig`. The cause is unverified.

## Repo-local review rules

### Changed tests

This rule applies to every language. A diff may change an existing test's inputs, fixtures or expected results, or delete it, skip it, or weaken one of its assertions. When it does, the reviewer names the behaviour that changed and checks that the PR states that change as intended. A test change with no stated behaviour change is a finding, because it can hide a regression the original test would have caught.
