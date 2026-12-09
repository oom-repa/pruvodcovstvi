import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { verifyPassword as betterAuthVerify } from "@better-auth/utils/password";
import { DEMO_ACCOUNTS } from "../lib/demo-account.ts";
import { DEMO_USERS, ensureDemoUsers, hashPassword, verifyPassword } from "../lib/demo-users.mjs";

test("hash hesla je ve formátu Better Auth a Better Auth ho ověří", async () => {
  const hash = await hashPassword("smyslene-heslo");
  assert.match(hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(await betterAuthVerify(hash, "smyslene-heslo"), true);
  assert.equal(await betterAuthVerify(hash, "jine-heslo"), false);
  assert.equal(await verifyPassword(hash, "smyslene-heslo"), true);
  assert.equal(await verifyPassword("nesmysl", "smyslene-heslo"), false);
});

test("demo účty i všechny účty ze seed.sql se zakládají", async () => {
  const emails = DEMO_USERS.map((u) => u.email);
  for (const a of DEMO_ACCOUNTS) assert.ok(emails.includes(a.email), a.email);
  const seed = await readFile(new URL("../seed.sql", import.meta.url), "utf8");
  for (const e of new Set(seed.match(/[a-z]+@pruvodcovstvi-demo\.cz/g))) assert.ok(emails.includes(e), e);
});

/** Falešná DB: neon_auth."user" a neon_auth.account v paměti, pozná dotazy z lib/demo-users.mjs. */
function fakeDb() {
  const users: { id: string; email: string; emailVerified: boolean }[] = [];
  const accounts: { id: string; userId: string; password: string }[] = [];
  let n = 0;
  const query = async (sql: string, params: unknown[] = []) => {
    const p = params as string[];
    if (sql.startsWith("SELECT id FROM neon_auth.\"user\"")) return { rows: users.filter((u) => u.email === p[0]) };
    if (sql.startsWith("INSERT INTO neon_auth.\"user\"")) {
      const user = { id: `u${++n}`, email: p[1], emailVerified: true };
      users.push(user);
      return { rows: [user] };
    }
    if (sql.startsWith("UPDATE neon_auth.\"user\"")) {
      const user = users.find((u) => u.id === p[0] && !u.emailVerified);
      if (user) user.emailVerified = true;
      return { rows: [], rowCount: user ? 1 : 0 };
    }
    if (sql.startsWith("SELECT id, password FROM neon_auth.account")) return { rows: accounts.filter((a) => a.userId === p[0]) };
    if (sql.startsWith("INSERT INTO neon_auth.account")) {
      accounts.push({ id: `a${++n}`, userId: p[0], password: p[1] });
      return { rows: [] };
    }
    if (sql.startsWith("UPDATE neon_auth.account")) {
      accounts.find((a) => a.id === p[0])!.password = p[1];
      return { rows: [] };
    }
    return { rows: [] }; // BEGIN, COMMIT, advisory lock
  };
  return { users, accounts, client: { query } };
}

test("ensureDemoUsers založí účty s ověřeným e-mailem a je idempotentní", async () => {
  const db = fakeDb();
  db.users.push({ id: "old", email: "admin@pruvodcovstvi-demo.cz", emailVerified: false });
  db.accounts.push({ id: "old-acc", userId: "old", password: await hashPassword("stare-heslo") });

  const first = await ensureDemoUsers(db.client as never, "smyslene-heslo");
  assert.equal(first.length, DEMO_USERS.length);
  assert.equal(db.users.length, DEMO_USERS.length);
  assert.ok(db.users.every((u) => u.emailVerified));
  assert.equal(db.accounts.length, DEMO_USERS.length);
  for (const a of db.accounts) assert.equal(await betterAuthVerify(a.password, "smyslene-heslo"), true);

  assert.deepEqual(await ensureDemoUsers(db.client as never, "smyslene-heslo"), []);
  assert.equal(db.users.length, DEMO_USERS.length);
  await assert.rejects(ensureDemoUsers(db.client as never, ""));
});
