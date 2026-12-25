// 建立訂單：金額由伺服器依用電資料重算，不採用前端傳來的價格
import process from 'node:process';
import { calculateAnnualFee, findOptimalCapacity } from '../src/utils/calculator.js';
import { getUnlockPrice } from '../src/utils/paywall.js';
import { validateAllInputs } from '../src/utils/validators.js';
import { buildCheckoutFields, createOrderNo, getEcpayConfig } from './_lib/ecpay.js';

const errorResponse = (message, status) => Response.json({ error: message }, { status });

function parseInputs(body) {
  const { capacity, demands, hasAgreed } = body ?? {};
  const isNumberList = Array.isArray(demands) && demands.length === 12;
  if (hasAgreed !== true || !isNumberList) return null;
  if (![capacity, ...demands].every(Number.isFinite)) return null;
  return validateAllInputs(capacity, demands).isValid ? { capacity, demands } : null;
}

export async function POST(request) {
  const inputs = parseInputs(await request.json().catch(() => null));
  if (!inputs) return errorResponse('用電資料不完整，請重新計算後再試', 400);

  const currentFee = calculateAnnualFee(inputs.capacity, inputs.demands).totalFee;
  const price = getUnlockPrice(currentFee - findOptimalCapacity(inputs.demands).minFee);
  if (price === 0) return errorResponse('這筆試算不需要付費', 400);

  try {
    const config = getEcpayConfig(process.env);
    const fields = buildCheckoutFields(
      { orderNo: createOrderNo(), price, origin: new URL(request.url).origin, now: Date.now() },
      config
    );
    return Response.json({ action: `${config.baseUrl}/Cashier/AioCheckOut/V5`, fields });
  } catch (error) {
    console.error('[checkout] 建立訂單失敗:', error);
    return errorResponse('刷卡服務暫時無法使用，請稍後再試', 503);
  }
}
