import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getResultAccess,
  getUnlockExpiry,
  getUnlockPrice,
  isAutofilledDemands,
  isUnlockActive,
} from './paywall.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const realDemands = [60, 62, 65, 70, 78, 90, 95, 96, 88, 75, 66, 61];

test('可省金額達門檻且未解鎖時上鎖', () => {
  const base = { capacity: 100, demands: realDemands, isUnlocked: false };
  assert.equal(getResultAccess({ ...base, savings: 3001 }), 'locked');
  assert.equal(getResultAccess({ ...base, savings: 16000 }), 'locked');
});

test('可省金額未達門檻時免費顯示', () => {
  const base = { capacity: 100, demands: realDemands, isUnlocked: false };
  assert.equal(getResultAccess({ ...base, savings: 3000 }), 'open');
  assert.equal(getResultAccess({ ...base, savings: 0 }), 'open');
});

test('依年省金額分級收費，邊界金額算在較低級距', () => {
  const cases = [
    [0, 0],
    [3000, 0],
    [3000.4, 0], // 畫面顯示 3,000 元，不應收費
    [3001, 500],
    [20000, 500],
    [20001, 1000],
    [50000, 1000],
    [50001, 1500],
    [9999999, 1500],
  ];
  cases.forEach(([savings, price]) => assert.equal(getUnlockPrice(savings), price));
});

test('已解鎖時一律顯示，可重複試算', () => {
  assert.equal(
    getResultAccess({ capacity: 100, demands: realDemands, savings: 50000, isUnlocked: true }),
    'open'
  );
});

test('需量仍是預填值時要求先填帳單數字，不進付費畫面', () => {
  const demands = Array(12).fill(80);
  const base = { capacity: 100, demands, savings: 46608 };
  assert.equal(getResultAccess({ ...base, isUnlocked: false }), 'needs-input');
  assert.equal(getResultAccess({ ...base, isUnlocked: true }), 'open');
});

test('只要改過一個月份就不算預填值', () => {
  assert.equal(isAutofilledDemands(100, Array(12).fill(80)), true);
  assert.equal(isAutofilledDemands(33, Array(12).fill(26)), true);
  assert.equal(isAutofilledDemands(100, [81, ...Array(11).fill(80)]), false);
});

test('解鎖期限為 30 天，過期或資料損毀即失效', () => {
  const now = 1_000_000;
  const expiry = getUnlockExpiry(now);
  assert.equal(expiry, now + 30 * DAY_MS);
  assert.equal(isUnlockActive(String(expiry), now), true);
  assert.equal(isUnlockActive(String(expiry), expiry), false);
  assert.equal(isUnlockActive(null, now), false);
  assert.equal(isUnlockActive('abc', now), false);
  assert.equal(isUnlockActive('1e300', now), false);
  assert.equal(isUnlockActive(String(expiry + DAY_MS + 1), now), false);
  assert.equal(isUnlockActive(String(expiry + DAY_MS), now), true);
});
