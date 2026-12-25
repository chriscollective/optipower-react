import process from 'node:process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const { ECPAY_MERCHANT_ID, VERCEL_ENV } = process.env;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // 沒設定正式綠界商店時，付款走綠界測試環境（與 api/_lib/ecpay.js 的判斷一致）
    'import.meta.env.VITE_PAYMENT_SANDBOX': JSON.stringify(!ECPAY_MERCHANT_ID),
    // Vercel 預覽版不寫入正式統計
    'import.meta.env.VITE_IS_PREVIEW': JSON.stringify(VERCEL_ENV === 'preview'),
  },
});
