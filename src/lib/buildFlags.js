// 建置時決定的環境旗標（來源：vite.config.js）

export const IS_PAYMENT_SANDBOX = import.meta.env.VITE_PAYMENT_SANDBOX;

// 本機開發與 Vercel 預覽版不寫入正式統計，避免測試資料混入
export const IS_STATS_ENABLED = !import.meta.env.DEV && !import.meta.env.VITE_IS_PREVIEW;
