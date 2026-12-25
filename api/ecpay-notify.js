// 綠界背景付款通知：驗證後回覆 1|OK，並留下紀錄供對帳
// 解鎖不依賴這個通知，一律由 order-status 向綠界查詢
import process from 'node:process';
import { getEcpayConfig, verifyCheckMacValue } from './_lib/ecpay.js';

export async function POST(request) {
  try {
    const fields = Object.fromEntries(new URLSearchParams(await request.text()));
    if (!verifyCheckMacValue(fields, getEcpayConfig(process.env))) {
      return new Response('0|CheckMacValue Error', { status: 400 });
    }
    console.log('[ecpay-notify]', {
      orderNo: fields.MerchantTradeNo,
      rtnCode: fields.RtnCode,
      amount: fields.TradeAmt,
      isSimulated: fields.SimulatePaid === '1',
    });
    return new Response('1|OK');
  } catch (error) {
    console.error('[ecpay-notify] 處理失敗:', error);
    return new Response('0|Error', { status: 500 });
  }
}
