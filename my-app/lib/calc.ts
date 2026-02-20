export type CalcInput = {
  currentAge: number;
  retirementAge: number;
  lifeExpectancy: number;
  currentSavings: number;
  monthlySavings: number;
  severancePay: number;
  monthlyExpense: number;
  monthlyPension: number;
  annualReturn: number; // %
};

export type CalcResult = {
  totalAssets: number;          // 退職時の総資産
  totalRequired: number;        // 老後に必要な総額
  shortage: number;             // 不足額（マイナスなら余剰）
  retirementYears: number;      // 老後の年数
  monthlySavingsNeeded: number; // 不足を補うために必要な月々の追加貯蓄額
};

export function calculate(input: CalcInput): CalcResult {
  const {
    currentAge,
    retirementAge,
    lifeExpectancy,
    currentSavings,
    monthlySavings,
    severancePay,
    monthlyExpense,
    monthlyPension,
    annualReturn,
  } = input;

  const yearsToRetirement = retirementAge - currentAge;
  const retirementYears = lifeExpectancy - retirementAge;
  const monthlyRate = annualReturn / 100 / 12;
  const monthsToRetirement = yearsToRetirement * 12;

  // --- 退職時の総資産 ---
  let totalAssets: number;

  if (annualReturn === 0) {
    // 利回り0%: 単純計算
    const savingsGrowth = currentSavings;
    const accumulatedSavings = monthlySavings * monthsToRetirement;
    totalAssets = savingsGrowth + accumulatedSavings + severancePay;
  } else {
    // 現在の貯蓄を退職まで複利運用
    const annualRate = annualReturn / 100;
    const savingsGrowth = currentSavings * Math.pow(1 + annualRate, yearsToRetirement);

    // 現役中の月々積立を複利運用（月利ベースの将来価値）
    // FV = PMT * ((1 + r)^n - 1) / r
    const accumulatedSavings =
      monthlySavings * ((Math.pow(1 + monthlyRate, monthsToRetirement) - 1) / monthlyRate);

    totalAssets = savingsGrowth + accumulatedSavings + severancePay;
  }

  // --- 老後に必要な総額（現在価値ベース、運用利回りを考慮）---
  // 月々の純支出 = 支出 - 年金
  const monthlyNetExpense = monthlyExpense - monthlyPension;
  const retirementMonths = retirementYears * 12;

  let totalRequired: number;

  if (annualReturn === 0 || monthlyRate === 0) {
    // 利回り0%: 単純合計
    totalRequired = monthlyNetExpense * retirementMonths;
  } else {
    // 年金現価（PV of annuity）: 退職時点での必要額
    // PV = PMT * (1 - (1 + r)^-n) / r
    totalRequired =
      monthlyNetExpense *
      ((1 - Math.pow(1 + monthlyRate, -retirementMonths)) / monthlyRate);
  }

  // --- 不足額 ---
  const shortage = totalRequired - totalAssets;

  // --- 不足を補うために必要な月々の追加貯蓄額 ---
  let monthlySavingsNeeded: number;

  if (shortage <= 0) {
    // 余剰の場合は0
    monthlySavingsNeeded = 0;
  } else if (annualReturn === 0 || monthsToRetirement === 0) {
    // 利回り0%または即退職: 単純割り算
    monthlySavingsNeeded =
      monthsToRetirement > 0 ? shortage / monthsToRetirement : shortage;
  } else {
    // 将来価値から必要な月々積立額を逆算
    // PMT = FV * r / ((1 + r)^n - 1)
    monthlySavingsNeeded =
      (shortage * monthlyRate) /
      (Math.pow(1 + monthlyRate, monthsToRetirement) - 1);
  }

  return {
    totalAssets: Math.round(totalAssets),
    totalRequired: Math.round(totalRequired),
    shortage: Math.round(shortage),
    retirementYears,
    monthlySavingsNeeded: Math.round(Math.max(0, monthlySavingsNeeded)),
  };
}
