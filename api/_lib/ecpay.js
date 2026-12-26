// 綠界全方位金流（信用卡一次付清）共用邏輯
// 規格：https://developers.ecpay.com.tw/2866/ 、檢查碼：https://developers.ecpay.com.tw/2902/

import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { getUnlockExpiry } from '../../src/utils/paywall.js';

// 綠界官方文件公開的測試特店，不是秘密：https://developers.ecpay.com.tw/2856/
const SANDBOX_CONFIG = {
  baseUrl: 'https://payment-stage.ecpay.com.tw',
  merchantId: '3002607',
  hashKey: 'pwFHCqoQZGmho4w6',
  hashIv: 'EkRm7iFT261dpevs',
};
const LIVE_BASE_URL = 'https://payment.ecpay.com.tw';
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const ORDER_NO_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ORDER_NO_RANDOM_LENGTH = 18;
const TRADE_STATUS_UNPAID = '0';
const TRADE_STATUS_PAID = '1';
const QUERY_TIMEOUT_MS = 8000;

/**
 * 三個金鑰都有設定才走正式環境；正式網站缺金鑰時直接拋錯，避免用測試卡就能解鎖
 */
export function getEcpayConfig(env) {
  const { ECPAY_MERCHANT_ID, ECPAY_HASH_KEY, ECPAY_HASH_IV, VERCEL_ENV } = env;
  const values = [ECPAY_MERCHANT_ID, ECPAY_HASH_KEY, ECPAY_HASH_IV];

  if (values.every(Boolean)) {
    return {
      baseUrl: LIVE_BASE_URL,
      merchantId: ECPAY_MERCHANT_ID,
      hashKey: ECPAY_HASH_KEY,
      hashIv: ECPAY_HASH_IV,
    };
  }
  if (values.some(Boolean) || VERCEL_ENV === 'production') {
    throw new Error('綠界金鑰設定不完整');
  }
  return SANDBOX_CONFIG;
}

// 綠界要求與 .NET UrlEncode 結果一致
function encodeLikeDotNet(text) {
  return encodeURIComponent(text)
    .replace(/%20/g, '+')
    .replace(/'/g, '%27')
    .replace(/~/g, '%7e')
    .toLowerCase();
}

export function createCheckMacValue(fields, { hashKey, hashIv }) {
  const query = Object.keys(fields)
    .filter((key) => key !== 'CheckMacValue')
    .sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1))
    .map((key) => `${key}=${fields[key]}`)
    .join('&');
  const encoded = encodeLikeDotNet(`HashKey=${hashKey}&${query}&HashIV=${hashIv}`);
  return createHash('sha256').update(encoded).digest('hex').toUpperCase();
}

export function verifyCheckMacValue(fields, config) {
  const received = new TextEncoder().encode(String(fields.CheckMacValue ?? ''));
  const expected = new TextEncoder().encode(createCheckMacValue(fields, config));
  return received.length === expected.length && timingSafeEqual(received, expected);
}

// 訂單編號同時是解鎖憑證，必須無法猜測
export function createOrderNo() {
  const random = Array.from(
    { length: ORDER_NO_RANDOM_LENGTH },
    () => ORDER_NO_CHARS[randomInt(ORDER_NO_CHARS.length)]
  );
  return `OP${random.join('')}`;
}

export function isValidOrderNo(orderNo) {
  return typeof orderNo === 'string' && /^OP[0-9A-Z]{18}$/.test(orderNo);
}

function formatTaipeiTime(timestamp) {
  const iso = new Date(timestamp + TAIPEI_OFFSET_MS).toISOString();
  return iso.slice(0, 19).replace('T', ' ').replaceAll('-', '/');
}

function parseTaipeiTime(text) {
  return Date.parse(`${text.replaceAll('/', '-').replace(' ', 'T')}+08:00`);
}

export function buildCheckoutFields({ orderNo, price, origin, now }, config) {
  const fields = {
    MerchantID: config.merchantId,
    MerchantTradeNo: orderNo,
    MerchantTradeDate: formatTaipeiTime(now),
    PaymentType: 'aio',
    TotalAmount: String(price),
    TradeDesc: 'OptiPower 契約容量調整方案',
    ItemName: 'OptiPower 契約容量調整方案 30 天使用',
    ReturnURL: `${origin}/api/ecpay-notify`,
    OrderResultURL: `${origin}/api/payment-return?order=${orderNo}`,
    ChoosePayment: 'Credit',
    EncryptType: '1',
  };
  return { ...fields, CheckMacValue: createCheckMacValue(fields, config) };
}

export function parseSignedResponse(text, config) {
  const fields = Object.fromEntries(
    text
      .trim()
      .split('&')
      .map((pair) => {
        const index = pair.indexOf('=');
        return [pair.slice(0, index), pair.slice(index + 1)];
      })
  );
  if (!verifyCheckMacValue(fields, config)) throw new Error('綠界回應的檢查碼不符');
  return fields;
}

export function getOrderStatus(trade, orderNo) {
  if (trade.MerchantTradeNo !== orderNo) throw new Error('綠界回應的訂單編號不符');
  if (trade.TradeStatus !== TRADE_STATUS_PAID) {
    return { isPaid: false, isFailed: trade.TradeStatus !== TRADE_STATUS_UNPAID };
  }
  return { isPaid: true, expiresAt: getUnlockExpiry(parseTaipeiTime(trade.PaymentDate)) };
}

export async function queryOrder(orderNo, config) {
  const fields = {
    MerchantID: config.merchantId,
    MerchantTradeNo: orderNo,
    TimeStamp: String(Math.floor(Date.now() / 1000)),
  };
  const response = await fetch(`${config.baseUrl}/Cashier/QueryTradeInfo/V5`, {
    method: 'POST',
    body: new URLSearchParams({ ...fields, CheckMacValue: createCheckMacValue(fields, config) }),
    signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`綠界查詢失敗：HTTP ${response.status}`);
  return parseSignedResponse(await response.text(), config);
}
