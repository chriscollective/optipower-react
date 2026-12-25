// 付費解鎖判斷邏輯（純函式）

import { DEFAULT_DEMAND_RATIO, FREE_SAVINGS_LIMIT_NTD, UNLOCK_DAYS } from './constants.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 取得契約容量對應的預填需量
 * @param {number} capacity - 契約容量 (kW)
 * @returns {number}
 */
export function getAutofillDemand(capacity) {
  return Math.round(capacity * DEFAULT_DEMAND_RATIO);
}

/**
 * 12 個月需量是否全部仍是系統預填值（代表使用者還沒填帳單數字）
 */
export function isAutofilledDemands(capacity, demands) {
  const autofill = getAutofillDemand(capacity);
  return demands.every((demand) => demand === autofill);
}

/**
 * 決定試算結果的顯示方式
 * @returns {'open' | 'locked' | 'needs-input'}
 */
export function getResultAccess({ capacity, demands, savings, isUnlocked }) {
  if (isUnlocked) return 'open';
  if (isAutofilledDemands(capacity, demands)) return 'needs-input';
  return savings < FREE_SAVINGS_LIMIT_NTD ? 'open' : 'locked';
}

export function getUnlockExpiry(now) {
  return now + UNLOCK_DAYS * DAY_MS;
}

/**
 * @param {string | null} storedExpiry - localStorage 內的到期時間（毫秒字串）
 */
export function isUnlockActive(storedExpiry, now) {
  const expiry = Number(storedExpiry);
  // 超過最長期限代表資料損毀或被竄改
  return expiry > now && expiry <= getUnlockExpiry(now);
}
