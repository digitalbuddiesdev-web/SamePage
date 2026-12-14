import test from "node:test";
import assert from "node:assert/strict";
import { parseProfile, type ProfileFormValues } from "./profile";
import { cities, genders, intentions, interestOptions } from "./sample";

function validForm(overrides: Partial<ProfileFormValues> = {}): ProfileFormValues {
  return {
    email: "aditya@example.com",
    dateOfBirth: "1995-06-15",
    name: "Aditya",
    gender: genders[1],
    seeking: [genders[0]],
    ageMin: "25",
    ageMax: "35",
    intention: intentions[0],
    city: cities[0],
    interests: [interestOptions[0], interestOptions[1]],
    bio: "Long walks and filter coffee.",
    photos: [],
    ...overrides,
  };
}

test("a complete form parses into a profile", () => {
  const result = parseProfile(validForm());
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.profile.name, "Aditya");
  assert.deepEqual(result.profile.interests, [interestOptions[0], interestOptions[1]]);
});

test("under-18 date of birth is rejected", () => {
  const dob = `${new Date().getFullYear() - 10}-06-15`;
  const result = parseProfile(validForm({ dateOfBirth: dob }));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.errors.dateOfBirth, "You need to be 18 or older.");
});

test("impossible dates are rejected", () => {
  const result = parseProfile(validForm({ dateOfBirth: "1995-02-31" }));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.errors.dateOfBirth, "Enter a valid date of birth.");
});

test("invalid email, missing name and short bio are each reported", () => {
  const result = parseProfile(validForm({ email: "nope", name: "   ", bio: " " }));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.ok(result.errors.email);
  assert.ok(result.errors.name);
  assert.ok(result.errors.bio);
});

test("age range must sit inside 18-99 and in order", () => {
  const result = parseProfile(validForm({ ageMin: "17", ageMax: "35" }));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.ok(result.errors.ageMin);

  const reversed = parseProfile(validForm({ ageMin: "40", ageMax: "30" }));
  assert.equal(reversed.ok, false);
  if (reversed.ok) return;
  assert.ok(reversed.errors.ageMax);
});

test("at least two interests are required", () => {
  const result = parseProfile(validForm({ interests: [interestOptions[0]] }));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.ok(result.errors.interests);
});

test("photos are capped at six on save", () => {
  const photos = Array.from({ length: 9 }, (_, i) => `https://example.com/${i}.jpg`);
  const result = parseProfile(validForm({ photos }));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.profile.photos?.length, 6);
});
