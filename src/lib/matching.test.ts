import test from "node:test";
import assert from "node:assert/strict";
import { scoreCompatibility } from "./matching";
import { cities, genders, intentions, interestOptions, personalityDeck, scenarioPrompts } from "./sample";
import type { PartnerPersona, Profile, WavelengthAnswers } from "./types";

const emptyWavelength = (): WavelengthAnswers => ({ deck: {}, scenarios: {}, dailyQuestion: "" });

function candidate(overrides: Partial<PartnerPersona> = {}): PartnerPersona {
  return {
    id: "p1",
    name: "Test Persona",
    initials: "TP",
    age: 29,
    city: cities[0],
    gender: genders[0],
    intention: intentions[0],
    interests: [],
    bio: "",
    openingLine: "",
    replies: [],
    deckAnswers: {},
    scenarioAnswers: {},
    dailyAnswer: "",
    ...overrides,
  };
}

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    email: "a@b.co",
    dateOfBirth: "1995-01-01",
    name: "Aditya",
    gender: genders[0],
    seeking: [genders[1]],
    ageMin: 25,
    ageMax: 35,
    intention: intentions[0],
    city: cities[0],
    interests: [],
    bio: "Hello",
    ...overrides,
  };
}

test("a profile with no overlap still scores the 42 floor", () => {
  const { score } = scoreCompatibility(profile(), emptyWavelength(), candidate({ city: cities[1], intention: intentions[2] }));
  assert.equal(score, 42);
});

test("no profile at all also scores the floor", () => {
  assert.equal(scoreCompatibility(null, emptyWavelength(), candidate()).score, 42);
});

test("same city, same intention and shared interests add up", () => {
  const interests = interestOptions.slice(0, 3);
  const result = scoreCompatibility(
    profile({ interests: [...interests] }),
    emptyWavelength(),
    candidate({ interests: [...interests] }),
  );
  assert.equal(result.cityPoints, 15);
  assert.equal(result.intentionPoints, 25);
  assert.equal(result.interestPoints, 25); // min(25, round(18 + 14))
  assert.equal(result.score, 90);
});

test("'Open to either' is a partial intention match", () => {
  const result = scoreCompatibility(
    profile({ city: cities[1], intention: intentions[1] }), // Open to either
    emptyWavelength(),
    candidate({ city: cities[2], intention: intentions[0] }),
  );
  assert.equal(result.intentionPoints, 16);
  assert.equal(result.score, 42); // still under the floor
});

test("total score is capped at 99", () => {
  const allDeck = Object.fromEntries(personalityDeck.map((card) => [card.id, "same"]));
  const allScenarios = Object.fromEntries(scenarioPrompts.map((card) => [card.id, "same"]));
  const result = scoreCompatibility(
    profile({ interests: [...interestOptions] }),
    { deck: allDeck, scenarios: allScenarios, dailyQuestion: "coffee and long walks" },
    candidate({
      interests: [...interestOptions],
      deckAnswers: allDeck,
      scenarioAnswers: allScenarios,
      dailyAnswer: "coffee and long walks",
    }),
  );
  assert.equal(result.wavelengthPoints, 35);
  assert.equal(result.score, 99);
});

test("shared signals are de-duplicated and capped at five", () => {
  const interests = interestOptions.slice(0, 6);
  const result = scoreCompatibility(
    profile({ interests: [...interests] }),
    emptyWavelength(),
    candidate({ interests: [...interests] }),
  );
  assert.ok(result.sharedSignals.length <= 5);
  assert.equal(new Set(result.sharedSignals).size, result.sharedSignals.length);
});
