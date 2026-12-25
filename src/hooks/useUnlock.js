// 解鎖狀態 Hook（測試版：不收款，解鎖期限存在使用者的瀏覽器）
import { useCallback, useState } from 'react';
import { incrementCounter } from '../lib/counters';
import { getUnlockExpiry, isUnlockActive } from '../utils/paywall';

// 正式收費時要換掉這個 key，測試版的免費解鎖才不會延續
const STORAGE_KEY = 'optipower_trial_unlock_until';
const CLICK_COUNTER_PATH = 'stats/paywallClicks';
const TIER_CLICK_COUNTER_PATH = 'stats/paywallTierClicks'; // 依價格分開計數

function readExpiry() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isUnlockActive(stored, Date.now()) ? Number(stored) : null;
  } catch (error) {
    console.error('[unlock] 無法讀取解鎖狀態:', error);
    return null;
  }
}

export function useUnlock() {
  const [expiresAt, setExpiresAt] = useState(readExpiry);

  const unlock = useCallback((price) => {
    const expiry = getUnlockExpiry(Date.now());
    setExpiresAt(expiry);
    incrementCounter(CLICK_COUNTER_PATH);
    incrementCounter(`${TIER_CLICK_COUNTER_PATH}/${price}`);

    try {
      localStorage.setItem(STORAGE_KEY, String(expiry));
    } catch (error) {
      // 無痕模式等情況存不進去：本次仍解鎖，重新整理後失效
      console.error('[unlock] 無法儲存解鎖狀態:', error);
    }
  }, []);

  return { isUnlocked: expiresAt !== null, expiresAt, unlock };
}
