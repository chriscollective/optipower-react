// 使用者付款後，綠界會以 POST 把瀏覽器帶回這裡；轉回首頁，由首頁查詢付款狀態
// 預覽版的登入保護可能把 POST 轉成 GET，所以兩種都接
import { isValidOrderNo } from './_lib/ecpay.js';

function redirectHome(request) {
  const url = new URL(request.url);
  const orderNo = url.searchParams.get('order');
  const query = isValidOrderNo(orderNo) ? `?order=${orderNo}` : '';
  return new Response(null, { status: 303, headers: { Location: `${url.origin}/${query}` } });
}

export const GET = redirectHome;
export const POST = redirectHome;
