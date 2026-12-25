// 付款流程的瀏覽器端：建立訂單、跳轉綠界、查詢付款狀態

const PENDING_INPUTS_KEY = 'optipower_pending_inputs';

export function getOrderNoFromUrl() {
  return new URLSearchParams(window.location.search).get('order');
}

/**
 * 付款會離開本站，先把用電資料留在瀏覽器，回來後自動還原結果
 */
function savePendingInputs(inputs) {
  try {
    sessionStorage.setItem(PENDING_INPUTS_KEY, JSON.stringify(inputs));
  } catch (error) {
    console.error('[payment] 無法暫存用電資料，付款後需重新輸入:', error);
  }
}

export function readPendingInputs() {
  if (!getOrderNoFromUrl()) return null;
  try {
    const inputs = JSON.parse(sessionStorage.getItem(PENDING_INPUTS_KEY));
    const values = [inputs?.capacity, ...(inputs?.demands ?? [])];
    return values.length === 13 && values.every((value) => value > 0) ? inputs : null;
  } catch (error) {
    console.error('[payment] 無法還原用電資料:', error);
    return null;
  }
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function submitForm(action, fields) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = action;
  Object.entries(fields).forEach(([name, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

export async function redirectToCheckout(inputs) {
  const { action, fields } = await requestJson('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...inputs, hasAgreed: true }),
  });
  savePendingInputs(inputs);
  submitForm(action, fields);
}

export function fetchOrderStatus(orderNo) {
  return requestJson(`/api/order-status?order=${encodeURIComponent(orderNo)}`);
}
