// 未解鎖時的結果：只顯示可省金額，調整方案以假圖馬賽克呈現
// 注意：不要把建議容量等真實答案傳進這個元件，否則開發者工具就看得到

import { useEffect } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { incrementCounter } from '../../lib/counters';
import {
  FREE_SAVINGS_LIMIT_NTD,
  PAST_MEDIAN_SAVINGS_LABEL,
  PAST_VALID_CALCULATIONS,
  UNLOCK_DAYS,
  UNLOCK_PRICE_NTD,
} from '../../utils/constants';

const VIEW_COUNTER_PATH = 'stats/paywallViews';
const VIEW_SESSION_KEY = 'optipower_paywall_viewed';
const FAKE_BAR_HEIGHTS = [88, 74, 62, 50, 41, 35, 40, 49, 58, 68, 79, 90];

const UNLOCK_ITEMS = [
  '建議的契約容量（千瓦），以及該調高還是調低',
  '各種契約容量的年費比較圖',
  '調整前後 12 個月的基本電費逐月明細',
  'PDF 分析報告，可帶到管委會或區權會討論',
  `${UNLOCK_DAYS} 天內不限次數重新試算`,
];

function MosaicPreview() {
  return (
    <div
      aria-hidden="true"
      className="relative h-56 overflow-hidden rounded-xl border border-gray-200 bg-gray-50 select-none"
    >
      <div className="flex h-full items-end gap-2 p-4 blur-md">
        {FAKE_BAR_HEIGHTS.map((height, index) => (
          <div key={index} className="flex-1 bg-blue-400" style={{ height: `${height}%` }} />
        ))}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-gray-700 shadow-md">
          🔒 調整方案與圖表已鎖定
        </span>
      </div>
    </div>
  );
}

export function LockedResult({ savings, onUnlock }) {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(VIEW_SESSION_KEY)) return;
      sessionStorage.setItem(VIEW_SESSION_KEY, '1');
    } catch (error) {
      console.error('[paywall] 無法記錄瀏覽狀態:', error);
    }
    incrementCounter(VIEW_COUNTER_PATH);
  }, []);

  return (
    <Card title="試算結果" className="mb-6">
      <div className="mb-6 text-center" role="status">
        <p className="text-base text-gray-700">
          根據您輸入的用電資料，適當調整契約容量後，每年約可省下
        </p>
        <p className="my-2 text-4xl font-bold text-amber-600">
          {Math.round(savings).toLocaleString()}
          <span className="ml-1 text-lg font-medium">元</span>
        </p>
        <p className="text-sm text-gray-500">此為基本電費的試算值，實際以台電帳單為準。</p>
      </div>

      <MosaicPreview />

      <div className="mt-6">
        <h4 className="text-lg font-bold text-gray-800">想知道該調整到多少千瓦嗎？</h4>
        <p className="mt-1 text-sm text-gray-600">
          付費 NT${UNLOCK_PRICE_NTD} 支持這項服務，即可解鎖：
        </p>
        <ul className="mt-3 space-y-2 text-sm text-gray-700">
          {UNLOCK_ITEMS.map((item) => (
            <li key={item} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-emerald-600">
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>

        <Button size="lg" onClick={onUnlock} className="mt-5 w-full">
          NT${UNLOCK_PRICE_NTD} 解鎖調整方案
        </Button>
        <p className="mt-2 text-center text-sm text-gray-600">
          刷卡服務準備中，現階段按下不會收款。
        </p>

        <p className="mt-5 border-t border-gray-100 pt-4 text-xs leading-relaxed text-gray-500">
          過往 {PAST_VALID_CALCULATIONS.toLocaleString()} 筆有效試算中，每年可省金額的中位數約為{' '}
          {PAST_MEDIAN_SAVINGS_LABEL}（統計期間 2026 年 5 至 12
          月，已排除測試、重複與不合理資料）。每年可省不到 {FREE_SAVINGS_LIMIT_NTD.toLocaleString()}{' '}
          元者，不收費直接顯示完整結果。
        </p>
      </div>
    </Card>
  );
}

export default LockedResult;
