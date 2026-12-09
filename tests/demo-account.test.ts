import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, DEMO_ADMIN_EMAIL, DEMO_EMAIL, findDemoAccount, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";

const env = { DEMO_PASSWORD: "smyslene-heslo" };
const email = (role: string) => DEMO_ACCOUNTS.find((a) => a.role === role)!.email;

test("demo1 turista, demo2 průvodce, demo3 provozovatel", () => {
  assert.deepEqual(
    DEMO_ACCOUNTS.map((a) => `${a.login}:${a.role}`),
    ["demo1:tourist", "demo2:guide", "demo3:admin"],
  );
  assert.equal(DEMO_ADMIN_EMAIL, email("admin"));
});

test("demoN + demo se přeloží na účet dané role s heslem z DEMO_PASSWORD", () => {
  assert.deepEqual(resolveDemoLogin("demo1", "demo", env), { email: DEMO_EMAIL, password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin(" Demo2 ", "demo", env), { email: email("guide"), password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin("demo3", "demo", env), { email: email("admin"), password: "smyslene-heslo" });
});

test("starý login demo je alias provozovatele", () => {
  assert.equal(findDemoAccount("demo")?.role, "admin");
  assert.deepEqual(resolveDemoLogin("demo", "demo", env), { email: email("admin"), password: "smyslene-heslo" });
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo1", "demo", {}), { email: "demo1", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", { DEMO_PASSWORD: "" }), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo1", "jine", env), { email: "demo1", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo4", "demo", env), { email: "demo4", password: "demo" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", env), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("demo data poznáme podle domény", () => {
  assert.equal(isDemoEmail("Petra@pruvodcovstvi-demo.cz"), true);
  assert.equal(isDemoEmail("jan@firma.cz"), false);
  assert.equal(isDemoEmail(null), false);
});
