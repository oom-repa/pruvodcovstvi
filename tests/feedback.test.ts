import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, issueBody, issueTitle, odFromParams, QUESTIONS } from "../lib/feedback-format.ts";

test("osobní odkaz ?od=: ořízne, prázdné je null", () => {
  assert.equal(odFromParams(new URLSearchParams("od=%20Jana%20")), "Jana");
  assert.equal(odFromParams(new URLSearchParams("od=")), null);
  assert.equal(odFromParams(new URLSearchParams("city=praha")), null);
});

test("clean: prázdné → null, dlouhé se ořízne", () => {
  assert.equal(clean("  "), null);
  assert.equal(clean(42), null);
  assert.equal(clean("abcdef", 3), "abc");
});

test("issue: odpověď na otázku nese palec a ?od=", () => {
  const f = { kind: "otazka" as const, question: QUESTIONS.afterBooking, rating: "dolu" as const, message: "Fotky srazu", od: "jana" };
  assert.equal(issueTitle("pruvodcovstvi", f), "[pruvodcovstvi] Co vám na stránce chybělo? 👎: Fotky srazu");
  const body = issueBody(f);
  assert.match(body, /\| Odkaz \?od= \| jana \|/);
  assert.doesNotMatch(body, /Účet/);
});

test("issue: poptávka termínu nese prohlídku", () => {
  const f = { kind: "poptavka" as const, message: "sobota, němčina", tourId: "abc" };
  assert.equal(issueTitle("pruvodcovstvi", f), "[pruvodcovstvi] Poptávka termínu: sobota, němčina");
  assert.match(issueBody(f), /\| Prohlídka \| abc \|/);
});
