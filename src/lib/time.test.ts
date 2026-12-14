import test from "node:test";
import assert from "node:assert/strict";
import { doorAt, ageFromIso, formatClock } from "./time";

/** Fixed 2026-12-14 at HH:MM Asia/Kolkata (UTC+5:30). */
function ist(hour: number, minute: number) {
  return new Date(Date.UTC(2026, 11, 14, hour - 5, minute - 30));
}

test("door stays closed one minute before 8:55 PM IST", () => {
  const door = doorAt(ist(20, 54));
  assert.equal(door.open, false);
  assert.equal(door.untilNine, 6);
  assert.equal(door.hour, 20);
  assert.equal(door.minute, 54);
});

test("door opens at 8:55 PM IST", () => {
  const door = doorAt(ist(20, 55));
  assert.equal(door.open, true);
  assert.equal(door.untilNine, 0);
});

test("door is still open at 9:07 PM IST", () => {
  assert.equal(doorAt(ist(21, 7)).open, true);
});

test("door closes at 9:08 PM IST and counts to tomorrow's 9 PM", () => {
  const door = doorAt(ist(21, 8));
  assert.equal(door.open, false);
  assert.equal(door.untilNine, 24 * 60 - 8);
});

test("door counts a full 21 hours from midnight", () => {
  const door = doorAt(ist(0, 0));
  assert.equal(door.open, false);
  assert.equal(door.untilNine, 21 * 60);
});

test("ageFromIso counts a birthday that falls today", () => {
  assert.equal(ageFromIso("2008-12-14", new Date(2026, 11, 14)), 18);
});

test("ageFromIso does not count a birthday that falls tomorrow", () => {
  assert.equal(ageFromIso("2008-12-15", new Date(2026, 11, 14)), 17);
});

test("ageFromIso rejects malformed input", () => {
  assert.equal(ageFromIso("14/12/2008"), null);
  assert.equal(ageFromIso("2008-13-01"), null);
});

test("formatClock rounds up to whole seconds and never goes negative", () => {
  assert.equal(formatClock(1_000), "0:01");
  assert.equal(formatClock(59_999), "1:00");
  assert.equal(formatClock(-5), "0:00");
  assert.equal(formatClock(61_000), "1:01");
});
