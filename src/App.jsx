import { useState } from 'react';
import { useCalculator } from './hooks/useCalculator';
import { useVisitorCount } from './hooks/useVisitorCount';
import { useDownloadCount } from './hooks/useDownloadCount';
import { useUnlock } from './hooks/useUnlock';
import { getResultAccess } from './utils/paywall';
import { readPendingInputs } from './lib/payment';
import { Alert } from './components/ui/Alert';
import { Card } from './components/ui/Card';
import { CalculatorForm } from './components/form/CalculatorForm';
import { CurrentStatus } from './components/results/CurrentStatus';
import { OptimalStatus } from './components/results/OptimalStatus';
import { OptimizationResult } from './components/results/OptimizationResult';
import { LockedResult } from './components/results/LockedResult';
import { UnlockNotice } from './components/results/UnlockNotice';
import { FeeChart } from './components/results/FeeChart';
import { IntroSection } from './components/content/IntroSection';
import { FAQSection } from './components/content/FAQSection';
import { Sidebar } from './components/layout/Sidebar';
import { DownloadButton } from './components/ui/DownloadButton';
import { PdfReport } from './components/pdf/PdfReport';

function App() {
  const [pendingInputs] = useState(readPendingInputs);
  const calculator = useCalculator(pendingInputs);
  const visitorCount = useVisitorCount();
  const { count: downloadCount, increment: incrementDownload } = useDownloadCount();
  const unlock = useUnlock();

  const { results } = calculator;
  const inputs = results && {
    capacity: results.currentCapacity,
    demands: results.currentMonthlyDetails.map((detail) => detail.demand),
  };
  const access =
    results &&
    getResultAccess({ ...inputs, savings: results.savings, isUnlocked: unlock.isUnlocked });

  return (
    <div className="min-h-screen">
      {/* 頁首 - iOS 液態玻璃風格 */}
      <header className="sticky top-0 z-50">
        {/* 液態玻璃背景 */}
        <div className="absolute inset-0 bg-white/60 backdrop-blur-2xl backdrop-saturate-150 border-b border-white/30 shadow-[0_4px_30px_rgba(0,0,0,0.05)]"></div>
        {/* 頂部高光 */}
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 to-transparent"></div>
        {/* 內容 */}
        <div className="relative w-full px-4 py-5 text-center">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 tracking-tight">
            ⚡ 契約容量最佳化計算工具｜OptiPower
          </h1>
          <p className="mt-2 text-gray-600 text-sm md:text-base">
            專為台灣低壓電力用戶打造的電費最佳化試算，
            <span className="inline-block">歡迎付費支持這項服務</span>
          </p>
        </div>
      </header>

      {/* 主內容區域 */}
      <div className="flex">
        {/* 左側固定側邊欄 */}
        <div className="hidden lg:block fixed left-0 top-[4.5rem] bottom-0 w-[40rem] p-4 overflow-y-auto">
          <Sidebar />
        </div>

        {/* 右側主內容 - 置中 */}
        <main className="flex-1 lg:ml-[40rem]">
          <div className="max-w-4xl mx-auto px-4 py-8">
            {/* 手機版側邊欄 */}
            <div className="lg:hidden mb-6">
              <Sidebar />
            </div>

            {/* 介紹說明 */}
            <IntroSection />

            {/* 計算表單 */}
            <Card title="輸入資料" className="mb-6">
              <CalculatorForm
                capacity={calculator.capacity}
                setCapacity={calculator.setCapacity}
                monthlyDemands={calculator.monthlyDemands}
                updateDemand={calculator.updateDemand}
                errors={calculator.errors}
                warnings={calculator.warnings}
                onSubmit={calculator.calculate}
                onReset={calculator.reset}
                isCalculating={calculator.isCalculating}
                canCalculate={calculator.canCalculate}
              />
            </Card>

            {/* 付款狀態 */}
            {(unlock.status !== 'idle' || (unlock.isUnlocked && results)) && (
              <UnlockNotice
                status={unlock.status}
                errorMessage={unlock.errorMessage}
                expiresAt={unlock.expiresAt}
                orderNo={unlock.orderNo}
              />
            )}

            {/* 需量仍是預填值：先請使用者填帳單數字 */}
            {access === 'needs-input' && (
              <Alert variant="warning" title="請先填入帳單上的實際需量" className="mb-6">
                目前 12
                個月的需量都是系統預填的參考值（契約容量的八成），算出來的金額不準確。請依電費帳單修改後，再按一次計算。
              </Alert>
            )}

            {/* 未解鎖：只顯示可省金額 */}
            {access === 'locked' && unlock.status !== 'verifying' && (
              <LockedResult
                savings={results.savings}
                isRedirecting={unlock.isRedirecting}
                errorMessage={unlock.status === 'idle' ? unlock.errorMessage : null}
                onCheckout={(price) => unlock.startCheckout({ ...inputs, price })}
              />
            )}

            {/* 計算結果（畫面顯示） */}
            {access === 'open' && (
              <>
                <OptimizationResult
                  currentCapacity={calculator.results.currentCapacity}
                  currentFee={calculator.results.currentFee}
                  optimalCapacity={calculator.results.optimalCapacity}
                  optimalFee={calculator.results.optimalFee}
                  savings={calculator.results.savings}
                  savingsRate={calculator.results.savingsRate}
                />
                <FeeChart
                  chartData={calculator.results.chartData}
                  currentCapacity={calculator.results.currentCapacity}
                  optimalCapacity={calculator.results.optimalCapacity}
                />
                <CurrentStatus
                  capacity={calculator.results.currentCapacity}
                  totalFee={calculator.results.currentFee}
                  monthlyDetails={calculator.results.currentMonthlyDetails}
                />
                <OptimalStatus
                  capacity={calculator.results.optimalCapacity}
                  totalFee={calculator.results.optimalFee}
                  monthlyDetails={calculator.results.optimalMonthlyDetails}
                />
              </>
            )}

            {/* PDF 下載按鈕 + offscreen 隱藏的 PDF 報表（兩頁） */}
            {access === 'open' && (
              <>
                <DownloadButton onDownload={incrementDownload} />
                <PdfReport
                  results={calculator.results}
                  dateLabel={new Date().toLocaleDateString('zh-TW', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                  })}
                />
              </>
            )}

            {/* FAQ 常見問題 */}
            <FAQSection />
          </div>

          {/* 頁尾 */}
          <footer className="bg-white/80 backdrop-blur-md border-t border-gray-200/50 mt-12">
            <div className="max-w-4xl mx-auto px-4 py-6 text-center">
              {visitorCount !== null && (
                <p className="text-sm text-gray-500 mb-1">
                  累積瀏覽人數：
                  <span className="font-semibold text-gray-700">
                    {visitorCount.toLocaleString()}
                  </span>
                </p>
              )}
              {downloadCount !== null && downloadCount > 0 && (
                <p className="text-sm text-gray-500 mb-1">
                  累積下載報告：
                  <span className="font-semibold text-gray-700">
                    {downloadCount.toLocaleString()}
                  </span>{' '}
                  次
                </p>
              )}
              <p className="text-sm text-gray-500">
                Copyright ©2025 Chris Du All rights reserved.
              </p>
              <p className="text-xs text-gray-400 mt-1">Made with ❤️ for Taiwan Power Users</p>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default App;
