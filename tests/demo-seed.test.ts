import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_DOMAIN as ACCOUNT_DOMAIN } from "../lib/demo-account.ts";
import { DEMO_DOMAIN, resetDemoData, SEED_SQL, WIPE_SQL } from "../lib/demo-seed.mjs";

test("výchozí sada neobsahuje testovací zbytky", () => {
  assert.doesNotMatch(SEED_SQL, /\b(TEST|E2E|lorem)\b/i);
});

test("termíny ve výchozí sadě jsou relativní k dnešku", () => {
  assert.doesNotMatch(SEED_SQL, /'20\d\d-\d\d-\d\d/);
  assert.match(SEED_SQL, /day [+-]/);
});

test("mazání se týká jen demo účtů a hostů, zpětná vazba zůstane", () => {
  assert.equal(DEMO_DOMAIN, ACCOUNT_DOMAIN);
  assert.match(WIPE_SQL, new RegExp(`LIKE '%${DEMO_DOMAIN.replace(".", "\\.")}'`));
  assert.doesNotMatch(WIPE_SQL, /feedback/);
  for (const line of WIPE_SQL.split("\n").filter((l) => l.startsWith("DELETE"))) {
    assert.match(line, /demo_users|guest:/, line);
  }
});

test("přegenerování smaže a nahraje data v jedné transakci, při chybě nic nezmění", async () => {
  const log: string[] = [];
  const ok = { query: async (q: string) => void log.push(q.trim().split("\n")[0]) };
  await resetDemoData(ok as never);
  assert.equal(log[0], "BEGIN");
  assert.equal(log.at(-1), "COMMIT");
  assert.ok(log.indexOf(WIPE_SQL.trim().split("\n")[0]) < log.indexOf(SEED_SQL.trim().split("\n")[0]));

  const failed: string[] = [];
  const bad = {
    query: async (q: string) => {
      failed.push(q.trim().split("\n")[0]);
      if (q === SEED_SQL) throw new Error("chyba");
    },
  };
  await assert.rejects(resetDemoData(bad as never));
  assert.equal(failed.at(-1), "ROLLBACK");
});
