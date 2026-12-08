import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectAccounts, formatAccounts } from "./check-accounts.mjs";

function fixture() {
  const home = mkdtempSync(path.join(os.tmpdir(), "accounts-fixture-"));
  const put = (relative, value) => { const file = path.join(home, relative); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value)); };
  return { home, put, cleanup: () => rmSync(home, { recursive: true, force: true }) };
}
const hashName = (value) => createHash("sha256").update(value).digest("hex");

test("hashes stable IDs, hides emails and raw IDs, and flags same-provider duplicates", async () => {
  const f = fixture();
  try {
    const token = (sub) => `header.${Buffer.from(JSON.stringify({ sub, email: "email-fixture-value" })).toString("base64url")}.signature`;
    f.put(".t3/userdata/settings.json", { providerInstances: {
      claudeA: { driver: "claudeAgent", environment: [{ name: "CLAUDE_CONFIG_DIR", value: path.join(f.home, "claude-a") }] },
      claudeB: { driver: "claudeAgent", environment: [{ name: "CLAUDE_CONFIG_DIR", value: path.join(f.home, "claude-b") }] },
      codex: { driver: "codex", config: { shadowHomePath: path.join(f.home, "codex") } },
      agA: { driver: "antigravity" }, agB: { driver: "antigravity" }, kiro: { driver: "kiro" },
      copilot: { driver: "acpRegistry", config: { agentId: "github-copilot" } },
    } });
    f.put("claude-a/.claude.json", { oauthAccount: { accountUuid: "claude-account-a" } });
    f.put("claude-b/.claude.json", { cachedUsageUtilization: { accountUuid: "claude-account-a" } });
    f.put("codex/auth.json", { tokens: { account_id: "codex-account" } });
    for (const [name, sub] of [["agA", "ag-account-a"], ["agB", "ag-account-b"]]) {
      const instanceHash = hashName(name);
      f.put(`.t3/userdata/providers/antigravity/${instanceHash}/antigravity-acp/antigravity-oauth-token`, { id_token: token(sub) });
    }
    f.put(".t3/caches/kiro.json", { auth: { email: "email-fixture-value" } });
    const result = await collectAccounts({ home: f.home, t3Home: path.join(f.home, ".t3"), execFile: () => JSON.stringify({ id: 12345, email: "email-fixture-value" }) });
    assert.equal(result.accounts.length, 7);
    assert.equal(result.accounts.every((item) => item.accountHash === null || /^[a-f0-9]{10}$/.test(item.accountHash)), true);
    assert.deepEqual(result.duplicates.map((item) => item.provider), ["claude"]);
    const output = formatAccounts(result);
    assert.equal(output.includes("email-fixture-value"), false);
    assert.equal(output.includes("claude-account-a"), false);
  } finally { f.cleanup(); }
});
