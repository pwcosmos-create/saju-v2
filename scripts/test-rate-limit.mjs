import assert from 'node:assert/strict';
import { makeRateLimiter } from '../core/http-client/rate-limit.ts';

const originalNow = Date.now;
let now = 1_000;
Date.now = () => now;

try {
  const limited = makeRateLimiter(2, 100);
  assert.equal(limited('a'), true);
  assert.equal(limited('a'), true);
  assert.equal(limited('a'), false);
  assert.equal(limited('b'), true);
  now += 99;
  assert.equal(limited('a'), false);
  now += 1;
  assert.equal(limited('a'), true, 'quota resets at the expiry timestamp');

  const crowded = makeRateLimiter(2, 100);
  for (let i = 0; i < 10_000; i++) assert.equal(crowded(String(i)), true);
  assert.equal(crowded('overflow'), false, 'active entries stay within capacity');
  assert.equal(crowded('0'), true, 'existing users retain their remaining quota');
  assert.equal(crowded('0'), false);
  now += 100;
  assert.equal(crowded('new'), true, 'expired entries free capacity');
  assert.equal(crowded('0'), true);
  console.log('Rate limiter regression checks passed.');
} finally {
  Date.now = originalNow;
}
