// 付費解鎖判斷邏輯（純函式）

import { DEFAULT_DEMAND_RATIO, UNLOCK_DAYS, UNLOCK_PRICE_TIERS } from './constants.js';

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
 * 依年省金額取得解鎖價格；以畫面顯示的整數金額判斷，避免顯示與收費不一致
 * @param {number} savings - 年省金額（元）
 * @returns {number} 價格（元），0 代表不收費
 */
export function getUnlockPrice(savings) {
  const displayedSavings = Math.round(savings);
  const tier = UNLOCK_PRICE_TIERS.find(({ savingsOver }) => displayedSavings > savingsOver);
  return tier ? tier.price : 0;
}

/**
 * 決定試算結果的顯示方式
 * @returns {'open' | 'locked' | 'needs-input'}
 */
export function getResultAccess({ capacity, demands, savings, isUnlocked }) {
  if (isUnlocked) return 'open';
  if (isAutofilledDemands(capacity, demands)) return 'needs-input';
  return getUnlockPrice(savings) === 0 ? 'open' : 'locked';
}

export function getUnlockExpiry(now) {
  return now + UNLOCK_DAYS * DAY_MS;
}

/**
 * @param {string | null} storedExpiry - localStorage 內的到期時間（毫秒字串）
 */
export function isUnlockActive(storedExpiry, now) {
  const expiry = Number(storedExpiry);
  // 超過最長期限代表資料損毀或被竄改；多留一天容許使用者裝置時鐘誤差
  return expiry > now && expiry <= getUnlockExpiry(now) + DAY_MS;
}
