// 付費解鎖狀態 Hook
import { useCallback, useEffect, useState } from 'react';
import { incrementCounter } from '../lib/counters';
import { fetchOrderStatus, getOrderNoFromUrl, redirectToCheckout } from '../lib/payment';
import { isUnlockActive } from '../utils/paywall';

const STORAGE_KEY = 'optipower_unlock_until';
const CLICK_COUNTER_PATH = 'stats/paywallClicks';
const TIER_CLICK_COUNTER_PATH = 'stats/paywallTierClicks'; // 依價格分開計數
const STATUS_ATTEMPTS = 4;
const STATUS_RETRY_MS = 3000;

function readExpiry() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isUnlockActive(stored, Date.now()) ? Number(stored) : null;
  } catch (error) {
    console.error('[unlock] 無法讀取解鎖狀態:', error);
    return null;
  }
}

function saveExpiry(expiry) {
  try {
    localStorage.setItem(STORAGE_KEY, String(expiry));
  } catch (error) {
    // 存不進去時本次仍解鎖；之後可用網址中的訂單編號重新解鎖
    console.error('[unlock] 無法儲存解鎖狀態:', error);
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 剛付款完綠界可能還沒更新狀態，稍等後重查
async function waitForPayment(orderNo) {
  for (let attempt = 1; attempt <= STATUS_ATTEMPTS; attempt++) {
    const status = await fetchOrderStatus(orderNo);
    if (status.isPaid || status.isFailed) return status;
    if (attempt < STATUS_ATTEMPTS) await wait(STATUS_RETRY_MS);
  }
  return { isPaid: false };
}

/**
 * status：idle（一般）｜verifying（確認付款中）｜paid（剛確認付款）｜failed（未付款或查詢失敗）
 */
export function useUnlock() {
  const [orderNo] = useState(getOrderNoFromUrl);
  const [expiresAt, setExpiresAt] = useState(readExpiry);
  const [status, setStatus] = useState(orderNo ? 'verifying' : 'idle');
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    if (!orderNo) return undefined;
    let isCancelled = false;

    const fail = (message) => {
      setErrorMessage(message);
      setStatus('failed');
    };

    waitForPayment(orderNo)
      .then((result) => {
        if (isCancelled) return;
        if (result.isFailed) {
          fail('這次刷卡沒有成功，尚未解鎖。請在下方重新付款，或換一張卡再試。');
        } else if (!result.isPaid) {
          fail('這筆訂單尚未完成付款。若您確定已刷卡，請稍後重新整理本頁。');
        } else if (!isUnlockActive(result.expiresAt, Date.now())) {
          fail('這筆訂單的 30 天使用期限已過。');
        } else {
          saveExpiry(result.expiresAt);
          setExpiresAt(result.expiresAt);
          setStatus('paid');
        }
      })
      .catch((error) => {
        console.error('[unlock] 查詢付款狀態失敗:', error);
        if (!isCancelled) fail('暫時無法確認付款狀態，請稍後重新整理本頁。');
      });

    return () => {
      isCancelled = true;
    };
  }, [orderNo]);

  const startCheckout = useCallback(async ({ price, ...inputs }) => {
    setIsRedirecting(true);
    setErrorMessage(null);
    incrementCounter(CLICK_COUNTER_PATH);
    incrementCounter(`${TIER_CLICK_COUNTER_PATH}/${price}`);

    try {
      await redirectToCheckout(inputs);
    } catch (error) {
      console.error('[unlock] 無法前往付款:', error);
      setErrorMessage('刷卡服務暫時無法使用，請稍後再試。');
      setIsRedirecting(false);
    }
  }, []);

  return {
    isUnlocked: expiresAt !== null,
    expiresAt,
    orderNo,
    status,
    isRedirecting,
    errorMessage,
    startCheckout,
  };
}
