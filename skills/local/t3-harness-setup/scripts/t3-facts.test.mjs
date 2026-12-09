import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  loadT3Facts,
  parseFlagChoices,
  parseHelpFlags,
  parseHelpSubcommands,
  probeT3Facts,
} from "./t3-facts.mjs";

const homes = [];
function fixture() {
  const home = mkdtempSync(path.join(os.tmpdir(), "t3-facts-fixture-"));
  homes.push(home);
  return {
    home,
    put(relative, value, mode = 0o600) {
      const file = path.join(home, relative);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
      chmodSync(file, mode);
      return file;
    },
  };
}
afterEach(() => { for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true }); });

const HELP_FIXTURES = {
  "--version": "t3 v0.1.16-nightly.20261208.5941",
  "--help": [
    "DESCRIPTION",
    "  Run T3 Code. Mentioning cancel here does not make it a subcommand.",
    "",
    "FLAGS",
    "  --base-dir string    Explicit T3 Code data directory; runtime state is stored under userdata (equivalent to T3CODE_HOME).",
    "  --log-websocket-events, --log-ws-events    Log push events.",
    "",
    "SUBCOMMANDS",
    "  auth           Auth commands.",
    "  environment    Environment commands.",
    "  project        Project commands.",
    "  thread         Thread commands.",
    "  workflow       Workflow commands.",
  ].join("\n"),
  "workflow --help": [
    "USAGE",
    "  t3 workflow <subcommand> [flags]",
    "",
    "SUBCOMMANDS",
    "  start        Start a workflow run.",
    "  list         List workflow runs.",
    "  show         Show a run.",
    "  resume       Resume a run.",
    "  cancel       Cancel a run.",
    "  signal       Signal a run.",
    "  withdraw     Withdraw an open question.",
    "  questions    List questions.",
    "  hooks        List hooks.",
    "  store        Inspect store.",
  ].join("\n"),
  "workflow store --help": "SUBCOMMANDS\n  list    List.\n  set     Set.\n  delete  Delete.\n",
  "workflow start --help": "FLAGS\n  --input string    Payload.\n  --key string      Key.\n  --json            JSON.\n",
  "workflow list --help": [
    "FLAGS",
    "  --status choice      Filter state.",
    "                       (choices: running, waiting, paused, completed, stopped, skipped, cancelled)",
    "  --tag string         Tag.",
    "  --subject string     Subject.",
    "  --limit integer      Limit.",
    "  --before string      Cursor.",
    "  --json               JSON.",
  ].join("\n"),
  "workflow show --help": "FLAGS\n  --json    JSON.\n",
  "workflow cancel --help": "FLAGS\n  --reason string    Why.\n  --json             JSON.\n",
  "workflow signal --help": "FLAGS\n  --run string       Run.\n  --wait string      Wait.\n  --workflow string  Workflow.\n  --channel string   Channel.\n  --id string        Id.\n",
  "workflow withdraw --help": "FLAGS\n  --run string       Run.\n  --wait string      Wait.\n  --reason string    Why.\n  --json             JSON.\n",
  "workflow questions --help": "FLAGS\n  --kind string    Kind.\n  --json           JSON.\n",
  "environment --help": "SUBCOMMANDS\n  list    List.\n  link    Link.\n  unlink  Unlink.\n",
  "auth pairing --help": "SUBCOMMANDS\n  create  Create.\n  list    List.\n  revoke  Revoke.\n",
  "auth session --help": "SUBCOMMANDS\n  issue   Issue.\n  list    List.\n  revoke  Revoke.\n",
  "auth --help": "SUBCOMMANDS\n  pairing         Pairing.\n  session         Sessions.\n  connect-device  Devices.\n",
};

test("t3-facts.json entries carry values, valid probes, and verifiedOn metadata", () => {
  const data = loadT3Facts();
  assert.equal(data.schemaVersion, 1);
  const entries = Object.entries(data.facts);
  assert.ok(entries.length >= 10);
  let agentCount = 0;
  let scriptCount = 0;
  for (const [name, fact] of entries) {
    assert.equal(typeof fact.description, "string", `${name} needs description`);
    assert.notEqual(fact.value, undefined, `${name} needs value`);
    assert.equal(typeof fact.verifiedOn?.version, "string", `${name} needs verifiedOn.version`);
    assert.match(fact.verifiedOn?.date ?? "", /^\d{4}-\d{2}-\d{2}$/, `${name} needs ISO verifiedOn.date`);
    if (fact.probe === "agent") {
      agentCount++;
    } else {
      assert.equal(typeof fact.probe?.type, "string", `${name} needs probe.type or "agent"`);
      scriptCount++;
    }
  }
  assert.ok(scriptCount > 0, "expected script-probed facts");
  assert.ok(agentCount > 0, "expected agent-only facts");
});

test("help parsers read only their target sections and handle aliases and wrapped choices", () => {
  const subcommands = parseHelpSubcommands(HELP_FIXTURES["--help"]);
  assert.equal(subcommands.has("workflow"), true);
  assert.equal(subcommands.has("cancel"), false);

  const flags = parseHelpFlags(HELP_FIXTURES["--help"]);
  assert.equal(flags.has("--base-dir"), true);
  assert.equal(flags.has("--log-websocket-events"), true);
  assert.equal(flags.has("--log-ws-events"), true);

  const choices = parseFlagChoices(HELP_FIXTURES["workflow list --help"], "--status");
  assert.deepEqual(choices, ["running", "waiting", "paused", "completed", "stopped", "skipped", "cancelled"]);
});

test("probeT3Facts passes all real facts on a matching fixture, skips agent probes, and deduplicates CLI calls", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "0.1.16-nightly.20261208.5941" });
  f.put(".t3/userdata/settings.json", { providerInstances: {} });
  const calls = [];
  const exec = (_cmd, args) => {
    const key = args.join(" ");
    calls.push(key);
    if (!(key in HELP_FIXTURES)) throw new Error(`unexpected args: ${key}`);
    return HELP_FIXTURES[key];
  };

  const report = await probeT3Facts({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec });
  assert.deepEqual(report.drifted, []);
  assert.equal(report.checked.length, 19);
  assert.ok(report.agentOnly.includes("t3.mcp.threadSend.modes"));
  assert.ok(report.agentOnly.includes("t3.adapter.claude.skillExpansion"));
  // Two facts share "--help" and two share "workflow list --help"; each should run once.
  assert.equal(calls.filter((call) => call === "--help").length, 1);
  assert.equal(calls.filter((call) => call === "workflow list --help").length, 1);
});

test("probeT3Facts names every drifted fact when CLI output or settings keys change", async () => {
  const f = fixture();
  f.put(".local/bin/t3", "fixture executable", 0o700);
  f.put(".t3/runtime/service-state.json", { activeVersion: "0.1.16-nightly.20261208.5941" });
  f.put(".t3/userdata/settings.json", { otherKey: true });

  const driftedHelp = {
    ...HELP_FIXTURES,
    "workflow --help": "SUBCOMMANDS\n  start  Start.\n  list   List.\n  show   Show.\n",
    "workflow list --help": [
      "FLAGS",
      "  --status choice  (choices: running, waiting, paused, completed, stopped, skipped, cancelled, archived)",
      "  --tag string     Tag.",
      "  --subject string Subject.",
      "  --limit integer  Limit.",
      "  --before string  Before.",
      "  --json           JSON.",
    ].join("\n"),
  };
  const exec = (_cmd, args) => driftedHelp[args.join(" ")];

  const report = await probeT3Facts({ home: f.home, env: { PATH: path.join(f.home, ".local/bin") }, exec });
  const names = report.drifted.map((item) => item.name).sort();
  assert.deepEqual(names, [
    "t3.settings.keys",
    "t3.workflow.cli.subcommands",
    "t3.workflow.run.states",
  ]);
  assert.match(report.drifted.find((item) => item.name === "t3.workflow.cli.subcommands").reason, /cancel/);
  assert.match(report.drifted.find((item) => item.name === "t3.workflow.run.states").reason, /archived/);
  assert.match(report.drifted.find((item) => item.name === "t3.settings.keys").reason, /providerInstances/);
});

test("probeT3Facts honors T3CODE_HOME with tilde expansion for JSON probes", async () => {
  const f = fixture();
  f.put("alt-t3/userdata/settings.json", { providerInstances: {} });
  const facts = {
    "t3.settings.keys": loadT3Facts().facts["t3.settings.keys"],
  };
  const report = await probeT3Facts({
    home: f.home,
    env: { PATH: "", T3CODE_HOME: "~/alt-t3" },
    facts,
  });
  assert.deepEqual(report.drifted, []);
  assert.equal(report.checked[0].status, "pass");
});

test("skill prose cites real fact names in t3-facts.json and context-window.md drops commit/line citations", () => {
  const localSkillsDir = fileURLToPath(new URL("../..", import.meta.url));
  const facts = loadT3Facts().facts;
  const contextWindow = readFileSync(path.join(localSkillsDir, "communicating/references/context-window.md"), "utf8");
  const t3Workflows = readFileSync(path.join(localSkillsDir, "t3-workflows/SKILL.md"), "utf8");

  assert.doesNotMatch(contextWindow, /\b32cc2a8b3\b/);
  assert.doesNotMatch(contextWindow, /\.ts:\d+/);

  for (const [label, doc] of [["context-window.md", contextWindow], ["t3-workflows/SKILL.md", t3Workflows]]) {
    const cited = [...doc.matchAll(/`(t3\.[a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)+)`/g)].map((m) => m[1]);
    assert.ok(cited.length > 0, `${label} should cite at least one named fact`);
    for (const name of cited) {
      assert.ok(Object.hasOwn(facts, name), `${label} cites unknown fact: ${name}`);
    }
  }
});
