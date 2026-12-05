import assert from "node:assert/strict";
import { test } from "node:test";
import { averageStars, bookingActions, contactsVisible, formatPrice, freeSeats, parseFilters, pickLocale } from "../lib/tours.ts";

const future = new Date(Date.now() + 86_400_000);
const past = new Date(Date.now() - 86_400_000);

test("průvodce potvrdí žádost, turista ji může zrušit", () => {
  assert.deepEqual(bookingActions({ status: "requested", startsAt: future, hasReview: false }, "guide"), ["confirm", "reject"]);
  assert.deepEqual(bookingActions({ status: "requested", startsAt: future, hasReview: false }, "tourist"), ["cancel"]);
});

test("po termínu průvodce označí dokončeno, pak turista napíše jednu recenzi", () => {
  assert.deepEqual(bookingActions({ status: "confirmed", startsAt: past, hasReview: false }, "guide"), ["complete", "no_show"]);
  assert.deepEqual(bookingActions({ status: "confirmed", startsAt: future, hasReview: false }, "guide"), ["cancel"]);
  assert.deepEqual(bookingActions({ status: "completed", startsAt: past, hasReview: false }, "tourist"), ["review"]);
  assert.deepEqual(bookingActions({ status: "completed", startsAt: past, hasReview: true }, "tourist"), []);
  assert.deepEqual(bookingActions({ status: "completed", startsAt: past, hasReview: false }, "guide"), []);
});

test("kontakty až po potvrzení", () => {
  assert.equal(contactsVisible("requested"), false);
  assert.equal(contactsVisible("confirmed"), true);
  assert.equal(contactsVisible("completed"), true);
  assert.equal(contactsVisible("cancelled"), false);
});

test("volná místa, průměr hvězd a cena v měně listingu", () => {
  assert.equal(freeSeats({ capacity: 8, bookedCount: 6 }), 2);
  assert.equal(averageStars([5, 4, 4]), 4.3);
  assert.equal(averageStars([]), null);
  assert.match(formatPrice(450, "CZK", "cs"), /450\sKč/);
  assert.match(formatPrice(25, "EUR", "en"), /€25/);
});

test("filtry katalogu a jazyk rozhraní", () => {
  assert.deepEqual(parseFilters({ city: " Praha ", language: "de", date: "2027-01-10", priceMax: "500", currency: "XXX" }), {
    city: "Praha",
    language: "de",
    date: "2027-01-10",
    priceMax: 500,
    currency: undefined,
  });
  assert.equal(pickLocale(undefined, "cs-CZ,cs;q=0.9"), "cs");
  assert.equal(pickLocale(undefined, "en-US"), "en");
  assert.equal(pickLocale("en", "cs-CZ"), "en");
});
