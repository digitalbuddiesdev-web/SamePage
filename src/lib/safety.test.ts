import test from "node:test";
import assert from "node:assert/strict";
import { detectContactDetail, sanitizePlainText } from "./safety";

test("plain conversation passes the contact guard", () => {
  assert.equal(detectContactDetail("Filter coffee, old film songs, and long night walks."), null);
  assert.equal(detectContactDetail("I was born in 1995 and have 2 dogs."), null);
});

test("emails are blocked, including obfuscated ones", () => {
  assert.equal(
    detectContactDetail("mail me at aditya.rao@gmail.com"),
    "Email addresses stay private until you both choose to reveal.",
  );
  assert.equal(
    detectContactDetail("aditya [at] gmail [dot] com"),
    "Email addresses stay private until you both choose to reveal.",
  );
});

test("10+ digit phone numbers are blocked however they are spaced", () => {
  assert.equal(detectContactDetail("9876543210"), "Phone numbers stay private until mutual reveal.");
  assert.equal(detectContactDetail("98765 43210"), "Phone numbers stay private until mutual reveal.");
  assert.equal(detectContactDetail("+91 98765-43210"), "Phone numbers stay private until mutual reveal.");
});

test("links, apps and social handles are blocked", () => {
  assert.ok(detectContactDetail("instagram.com/aditya"));
  assert.ok(detectContactDetail("wa.me/919876543210"));
  assert.ok(detectContactDetail("find me @aditya_rao"));
  assert.equal(
    detectContactDetail("my ig: aditya_rao"),
    "External links and social handles are held back until mutual reveal.",
  );
});

test("sanitizePlainText strips invisible characters, trims and caps length", () => {
  assert.equal(sanitizePlainText("he\u200Bllo\u0000 world  "), "hello world");
  assert.equal(sanitizePlainText("abcdef", 3), "abc");
});

test("zero-width characters cannot smuggle an email past the guard", () => {
  assert.ok(detectContactDetail("adi\u200Btya@gmail.com"));
});
