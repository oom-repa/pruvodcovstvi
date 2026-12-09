import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { DEMO_ACCOUNTS, DEMO_ADMIN_EMAIL, DEMO_EMAIL, demoLogin, findDemoAccount, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";
import { DEMO_USERS } from "../lib/demo-users.mjs";

const env = { DEMO_PASSWORD: "smyslene-heslo" };
const email = (role: string) => DEMO_ACCOUNTS.find((a) => a.role === role)!.email;

test("personalizované účty: turista.dana, pruvodce.lucie, provozovatel", () => {
  assert.deepEqual(
    DEMO_ACCOUNTS.map((a) => `${a.login}:${a.role}`),
    ["turista.dana:tourist", "pruvodce.lucie:guide", "provozovatel:admin"],
  );
  for (const a of DEMO_ACCOUNTS) assert.match(a.login, /^[a-z]+(\.[a-z]+)?$/);
  assert.equal(DEMO_ADMIN_EMAIL, email("admin"));
  assert.equal(demoLogin("guide"), "pruvodce.lucie");
});

test("jméno v přihlášení odpovídá jménu účtu v seedu", async () => {
  const seed = await readFile(new URL("../seed.sql", import.meta.url), "utf8");
  for (const a of DEMO_ACCOUNTS.filter((a) => a.name)) {
    const user = DEMO_USERS.find((u) => u.email === a.email)!;
    assert.ok(user.name.startsWith(`${a.name} `), user.name);
    assert.ok(a.login.endsWith(`.${a.name.toLowerCase()}`), a.login);
    assert.ok(seed.includes(`'${user.name}', '${a.email}'`), user.name);
  }
});

test("přihlašovací jméno + demo se přeloží na účet dané role s heslem z DEMO_PASSWORD", () => {
  assert.deepEqual(resolveDemoLogin("turista.dana", "demo", env), { email: DEMO_EMAIL, password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin(" Pruvodce.Lucie ", "demo", env), { email: email("guide"), password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin("provozovatel", "demo", env), { email: email("admin"), password: "smyslene-heslo" });
});

test("skryté aliasy: demo = provozovatel, demo1–demo3 dál fungují", () => {
  assert.equal(findDemoAccount("demo")?.role, "admin");
  assert.deepEqual(resolveDemoLogin("demo", "demo", env), { email: email("admin"), password: "smyslene-heslo" });
  assert.equal(findDemoAccount("demo1")?.login, "turista.dana");
  assert.equal(findDemoAccount("demo2")?.login, "pruvodce.lucie");
  assert.equal(findDemoAccount("demo3")?.login, "provozovatel");
  assert.ok(!DEMO_ACCOUNTS.some((a) => /^demo\d*$/.test(a.login)), "aliasy se na stránce neukazují");
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("turista.dana", "demo", {}), { email: "turista.dana", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", { DEMO_PASSWORD: "" }), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("turista.dana", "jine", env), { email: "turista.dana", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo4", "demo", env), { email: "demo4", password: "demo" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", env), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("demo data poznáme podle domény", () => {
  assert.equal(isDemoEmail("Petra@pruvodcovstvi-demo.cz"), true);
  assert.equal(isDemoEmail("jan@firma.cz"), false);
  assert.equal(isDemoEmail(null), false);
});
