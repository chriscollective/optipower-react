// 計算器自訂 Hook

import { useState, useCallback } from 'react';
import {
  calculateAnnualFee,
  findOptimalCapacity,
  getFeeDistribution,
  calculateSavings,
} from '../utils/calculator';
import { validateAllInputs } from '../utils/validators';
import { getAutofillDemand } from '../utils/paywall';
import { recordCalculation } from '../lib/stats';

/**
 * 依契約容量與 12 個月需量算出所有結果欄位
 */
function computeResults(capacity, demands) {
  const current = calculateAnnualFee(capacity, demands);
  const optimal = findOptimalCapacity(demands);
  const optimalDetail = calculateAnnualFee(optimal.optimalCapacity, demands);
  const { savings, savingsRate } = calculateSavings(current.totalFee, optimal.minFee);

  return {
    // 目前狀況
    currentCapacity: capacity,
    currentFee: current.totalFee,
    currentMonthlyDetails: current.monthlyDetails,

    // 最佳化結果
    optimalCapacity: optimal.optimalCapacity,
    optimalFee: optimal.minFee,
    optimalMonthlyDetails: optimalDetail.monthlyDetails,

    // 節省金額
    savings,
    savingsRate,

    // 圖表資料
    chartData: getFeeDistribution(demands, capacity),

    // 搜尋範圍（用於參考）
    searchRange: optimal.searchRange,
  };
}

/**
 * 計算器 Hook
 * 管理輸入狀態、驗證和計算結果
 * @param {{ capacity: number, demands: number[] } | null} initialInputs - 付款後要還原的用電資料
 */
export function useCalculator(initialInputs = null) {
  // 輸入狀態
  const [capacity, setCapacity] = useState(() => String(initialInputs?.capacity ?? ''));
  const [monthlyDemands, setMonthlyDemands] = useState(() =>
    initialInputs ? initialInputs.demands.map(String) : Array(12).fill('')
  );

  // 結果狀態
  const [results, setResults] = useState(() =>
    initialInputs ? computeResults(initialInputs.capacity, initialInputs.demands) : null
  );

  // 錯誤狀態
  const [errors, setErrors] = useState({
    capacity: null,
    demands: [],
  });

  // 警告狀態
  const [warnings, setWarnings] = useState([]);

  // 計算狀態
  const [isCalculating, setIsCalculating] = useState(false);

  /**
   * 更新單月需量
   */
  const updateDemand = useCallback((index, value) => {
    setMonthlyDemands((prev) => {
      const newDemands = [...prev];
      newDemands[index] = value;
      return newDemands;
    });

    // 清除該月份的錯誤
    setErrors((prev) => ({
      ...prev,
      demands: prev.demands.filter((e) => e.month !== index + 1),
    }));
  }, []);

  /**
   * 更新契約容量
   * 同時自動填入 12 個月份的預設值（契約容量的 0.8 倍）
   */
  const updateCapacity = useCallback((value) => {
    setCapacity(value);

    // 當有輸入數值時，自動填入 12 個月份的預設值
    const numValue = Number(value);
    if (value !== '' && !isNaN(numValue) && numValue > 0) {
      const defaultDemand = getAutofillDemand(numValue);
      setMonthlyDemands(Array(12).fill(String(defaultDemand)));
    }

    // 清除容量錯誤
    setErrors((prev) => ({
      ...prev,
      capacity: null,
    }));
  }, []);

  /**
   * 重置所有輸入
   */
  const reset = useCallback(() => {
    setCapacity('');
    setMonthlyDemands(Array(12).fill(''));
    setResults(null);
    setErrors({ capacity: null, demands: [] });
    setWarnings([]);
  }, []);

  /**
   * 執行計算
   */
  const calculate = useCallback(() => {
    setIsCalculating(true);

    // 驗證輸入
    const validation = validateAllInputs(capacity, monthlyDemands);

    if (!validation.isValid) {
      setErrors({
        capacity: validation.capacityError,
        demands: validation.demandErrors,
      });
      setWarnings(validation.demandWarnings);
      setResults(null);
      setIsCalculating(false);
      return false;
    }

    // 設定警告
    setWarnings(validation.demandWarnings);

    // 清除錯誤
    setErrors({ capacity: null, demands: [] });

    // 轉換為數字
    const capacityNum = Number(capacity);
    const demandsNum = monthlyDemands.map((d) => (d === '' ? 0 : Number(d)));

    const newResults = computeResults(capacityNum, demandsNum);
    setResults(newResults);

    // 後台統計（不擋 UI、失敗不影響使用者）
    recordCalculation(newResults);

    setIsCalculating(false);
    return true;
  }, [capacity, monthlyDemands]);

  /**
   * 檢查是否可以計算
   */
  const canCalculate = useCallback(() => {
    if (!capacity || Number(capacity) <= 0) return false;

    const hasValidDemand = monthlyDemands.some((d) => d !== '' && Number(d) > 0);

    return hasValidDemand;
  }, [capacity, monthlyDemands]);

  return {
    // 輸入值
    capacity,
    monthlyDemands,

    // 輸入更新方法
    setCapacity: updateCapacity,
    setMonthlyDemands,
    updateDemand,

    // 結果
    results,

    // 錯誤與警告
    errors,
    warnings,

    // 操作方法
    calculate,
    reset,
    canCalculate,

    // 狀態
    isCalculating,
  };
}

export default useCalculator;
