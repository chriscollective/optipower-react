// 查詢訂單是否已付款：直接問綠界，不採信瀏覽器帶回的付款結果
import process from 'node:process';
import { getEcpayConfig, getOrderStatus, isValidOrderNo, queryOrder } from './_lib/ecpay.js';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request) {
  const orderNo = new URL(request.url).searchParams.get('order');
  if (!isValidOrderNo(orderNo)) {
    return Response.json({ error: '訂單編號格式不正確' }, { status: 400, headers: NO_STORE });
  }

  try {
    const trade = await queryOrder(orderNo, getEcpayConfig(process.env));
    const status = getOrderStatus(trade, orderNo);
    if (status.isFailed) {
      console.warn('[order-status] 刷卡失敗:', { orderNo, tradeStatus: trade.TradeStatus });
    }
    return Response.json(status, { headers: NO_STORE });
  } catch (error) {
    console.error('[order-status] 查詢失敗:', error);
    return Response.json(
      { error: '暫時無法確認付款狀態，請稍後重新整理' },
      { status: 502, headers: NO_STORE }
    );
  }
}
