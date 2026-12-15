import assert from "node:assert/strict";
import { test } from "node:test";
import { applyTranslation, planTranslation, translationInput } from "../lib/content-locale.ts";
import { SEED_SQL } from "../lib/demo-seed.mjs";
import { parseGuestContact } from "../lib/tours.ts";

test("překlad přepíše jen neprázdná textová pole, jinak zůstane originál", () => {
  const tour = { id: "1", title: "Žižkov po žižkovsku", description: "Čtvrť…", price: 20 };
  assert.deepEqual(applyTranslation(tour, { title: "Žižkov the local way", description: " " }), { ...tour, title: "Žižkov the local way" });
  assert.equal(applyTranslation(tour, undefined), tour);
  assert.deepEqual(applyTranslation(tour, { price: "5" } as never), tour);
});

test("ručně zadaný překlad má přednost, prázdná pole s originálem doplní strojový překlad", () => {
  const plan = planTranslation("tour", { title: "Název", description: "Popis", highlights: "" }, { title: "My title", description: "" });
  assert.deepEqual(plan, { fields: { title: "My title" }, missing: ["description"] });
  assert.equal(translationInput("en", "title"), "en_title");
});

test("ukázková data mají anglické texty všech prohlídek a průvodců", () => {
  assert.equal(SEED_SQL.match(/\('(petra|karel|lucie)@pruvodcovstvi-demo\.cz', '[^']+',\n\s+'\{"title"/g)?.length, 5);
  assert.equal(SEED_SQL.match(/'\{"whyMe"/g)?.length, 3);
});

test("rezervace bez účtu chce jméno a e-mail nebo WhatsApp", () => {
  assert.deepEqual(parseGuestContact({ name: " Jane ", email: "Jane@Example.com" }), { name: "Jane", email: "jane@example.com", whatsapp: "" });
  assert.deepEqual(parseGuestContact({ name: "Jane", whatsapp: "+44 7700 900123" }), { name: "Jane", email: "", whatsapp: "+44 7700 900123" });
  assert.equal(parseGuestContact({ name: "Jane" }), null);
  assert.equal(parseGuestContact({ email: "jane@example.com" }), null);
  assert.equal(parseGuestContact({ name: "Jane", email: "nope" }), null);
  assert.equal(parseGuestContact({ name: "Jane", whatsapp: "abc" }), null);
});
