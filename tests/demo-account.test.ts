import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, DEMO_EMAIL, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";

const env = { DEMO_PASSWORD: "smyslene-heslo" };
const email = (role: string) => DEMO_ACCOUNTS.find((a) => a.role === role)!.email;

test("demo jména + demo se přeloží na účet dané role s heslem z env", () => {
  assert.deepEqual(resolveDemoLogin("demo-turista", "demo", env), { email: DEMO_EMAIL, password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin(" Demo-Pruvodce ", "demo", env), { email: email("guide"), password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", env), { email: email("admin"), password: "smyslene-heslo" });
});

test("vlastní heslo účtu v env má přednost před DEMO_PASSWORD", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", { ...env, DEMO_PASSWORD_ADMIN: "jine-heslo" }), {
    email: email("admin"),
    password: "jine-heslo",
  });
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", {}), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", { DEMO_PASSWORD: "" }), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo-turista", "jine", env), { email: "demo-turista", password: "jine" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", env), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("demo data poznáme podle domény", () => {
  assert.equal(isDemoEmail("Petra@pruvodcovstvi-demo.cz"), true);
  assert.equal(isDemoEmail("jan@firma.cz"), false);
  assert.equal(isDemoEmail(null), false);
});
