import test from "node:test";
import assert from "node:assert/strict";
import { checkRateLimitLocal } from "./rate-limit";

test("local rate limit allows up to the limit then blocks", () => {
  const key = `test-allow-${Date.now()}`;
  assert.deepEqual(checkRateLimitLocal(key, 2, 60_000), { allowed: true, retryAfterSec: 0 });
  assert.deepEqual(checkRateLimitLocal(key, 2, 60_000), { allowed: true, retryAfterSec: 0 });
  const blocked = checkRateLimitLocal(key, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});

test("local rate limit resets after its window", () => {
  const key = `test-reset-${Date.now()}`;
  assert.equal(checkRateLimitLocal(key, 1, 1).allowed, true);
  assert.equal(checkRateLimitLocal(key, 1, 1).allowed, false);
  const until = Date.now() + 5;
  while (Date.now() < until) { /* wait for the window to expire */ }
  assert.equal(checkRateLimitLocal(key, 1, 1).allowed, true);
});
