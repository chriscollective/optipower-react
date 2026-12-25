import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCheckoutFields,
  createCheckMacValue,
  createOrderNo,
  getEcpayConfig,
  getOrderStatus,
  isValidOrderNo,
  parseSignedResponse,
  verifyCheckMacValue,
} from './ecpay.js';

const config = getEcpayConfig({});
const sign = (fields) => ({ ...fields, CheckMacValue: createCheckMacValue(fields, config) });
const toBody = (fields) =>
  Object.entries(fields)
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

test('檢查碼與綠界官方範例一致', () => {
  // https://developers.ecpay.com.tw/2902/
  const fields = {
    TradeDesc: '促銷方案',
    PaymentType: 'aio',
    MerchantTradeDate: '2023/03/12 15:30:23',
    MerchantTradeNo: 'ecpay20230312153023',
    MerchantID: '3002607',
    ReturnURL: 'https://www.ecpay.com.tw/receive.php',
    ItemName: 'Apple iphone 15',
    TotalAmount: '30000',
    ChoosePayment: 'ALL',
    EncryptType: '1',
  };
  assert.equal(
    createCheckMacValue(fields, config),
    '6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840'
  );
});

test('內容被竄改或缺少檢查碼時驗證失敗', () => {
  const signed = sign({ MerchantTradeNo: 'OP1', TradeAmt: '500' });
  assert.equal(verifyCheckMacValue(signed, config), true);
  assert.equal(verifyCheckMacValue({ ...signed, TradeAmt: '1' }, config), false);
  assert.equal(verifyCheckMacValue({ TradeAmt: '500' }, config), false);
});

test('正式網站沒設定金鑰時拒絕運作，不會誤用測試環境', () => {
  assert.throws(() => getEcpayConfig({ VERCEL_ENV: 'production' }));
  assert.throws(() => getEcpayConfig({ ECPAY_MERCHANT_ID: '1' }));
  const live = getEcpayConfig({
    VERCEL_ENV: 'production',
    ECPAY_MERCHANT_ID: '1',
    ECPAY_HASH_KEY: 'k',
    ECPAY_HASH_IV: 'v',
  });
  assert.equal(live.baseUrl, 'https://payment.ecpay.com.tw');
});

test('訂單編號符合綠界格式', () => {
  const orderNo = createOrderNo();
  assert.match(orderNo, /^OP[0-9A-Z]{18}$/);
  assert.equal(isValidOrderNo(orderNo), true);
  assert.equal(isValidOrderNo('OP123&TradeAmt=1'), false);
  assert.equal(isValidOrderNo(null), false);
});

test('結帳欄位使用台灣時間，且回傳網址與通知網址不同', () => {
  const fields = buildCheckoutFields(
    {
      orderNo: createOrderNo(),
      price: 1000,
      origin: 'https://example.com',
      now: Date.UTC(2026, 0, 1, 17, 5, 9),
    },
    config
  );
  assert.equal(fields.MerchantTradeDate, '2026/01/02 01:05:09');
  assert.equal(fields.TotalAmount, '1000');
  assert.notEqual(fields.ReturnURL, fields.OrderResultURL);
  assert.equal(verifyCheckMacValue(fields, config), true);
});

test('只有已付款的訂單會解鎖，期限從付款時間起算 30 天', () => {
  const orderNo = createOrderNo();
  const paid = {
    MerchantTradeNo: orderNo,
    TradeStatus: '1',
    TradeAmt: '500',
    PaymentDate: '2026/01/02 01:05:09',
  };
  assert.deepEqual(getOrderStatus(paid, orderNo), {
    isPaid: true,
    expiresAt: Date.UTC(2026, 0, 31, 17, 5, 9),
  });
  // 尚未付款可以稍後重查；其他代碼代表刷卡失敗，不必再等
  const statusOf = (TradeStatus) => getOrderStatus({ ...paid, TradeStatus }, orderNo);
  assert.deepEqual(statusOf('0'), { isPaid: false, isFailed: false });
  assert.deepEqual(statusOf('10100058'), { isPaid: false, isFailed: true });
  assert.deepEqual(statusOf('10200095'), { isPaid: false, isFailed: true });
  assert.throws(() => getOrderStatus(paid, createOrderNo()));
});

test('綠界回應簽章不符時拋錯', () => {
  const signed = sign({ TradeStatus: '1', PaymentDate: '2026/01/02 01:05:09', ItemName: '' });
  assert.equal(parseSignedResponse(toBody(signed), config).TradeStatus, '1');
  assert.throws(() => parseSignedResponse(toBody({ ...signed, TradeStatus: '0' }), config));
  assert.throws(() => parseSignedResponse('<html>error</html>', config));
});
