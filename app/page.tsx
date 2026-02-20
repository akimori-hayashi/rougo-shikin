'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { calculate, CalcInput, CalcResult } from '@/lib/calc';

const DEFAULT_INPUT: CalcInput = {
  currentAge: 40,
  retirementAge: 65,
  lifeExpectancy: 90,
  currentSavings: 3000000,
  monthlySavings: 30000,
  severancePay: 5000000,
  monthlyExpense: 250000,
  monthlyPension: 150000,
  annualReturn: 2.0,
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('ja-JP').format(amount) + '円';
}

type SliderFieldProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
  isCurrency?: boolean;
};

function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  isCurrency = false,
}: SliderFieldProps) {
  const displayValue = isCurrency ? formatCurrency(value) : `${value}${unit}`;

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <label className="text-sm font-medium text-gray-700">{label}</label>
        <span className="text-sm font-semibold text-blue-700">{displayValue}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
      />
      <div className="flex justify-between text-xs text-gray-400 mt-0.5">
        <span>{isCurrency ? formatCurrency(min) : `${min}${unit}`}</span>
        <span>{isCurrency ? formatCurrency(max) : `${max}${unit}`}</span>
      </div>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (v >= min && v <= max) onChange(v);
        }}
        className="mt-1 w-full border border-gray-300 rounded-md px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-400"
      />
    </div>
  );
}

function MainContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [input, setInput] = useState<CalcInput>(DEFAULT_INPUT);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [explanation, setExplanation] = useState<string>('');
  const [isLoadingExplanation, setIsLoadingExplanation] = useState(false);
  const [validationError, setValidationError] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const fetchExplanation = useCallback(async (inp: CalcInput, res: CalcResult) => {
    setIsLoadingExplanation(true);
    setExplanation('');

    try {
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: inp, result: res }),
      });

      if (!response.ok || !response.body) {
        setExplanation('解説の取得に失敗しました。');
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let text = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setExplanation(text);
      }
    } catch {
      setExplanation('解説の取得に失敗しました。');
    } finally {
      setIsLoadingExplanation(false);
    }
  }, []);

  // クエリパラメータから入力値を復元
  useEffect(() => {
    if (initialized) return;
    setInitialized(true);

    const params = searchParams;
    if (!params || params.toString() === '') return;

    const keys: (keyof CalcInput)[] = [
      'currentAge', 'retirementAge', 'lifeExpectancy', 'currentSavings',
      'monthlySavings', 'severancePay', 'monthlyExpense', 'monthlyPension', 'annualReturn',
    ];

    let hasParams = false;
    const fromParams: Partial<CalcInput> = {};
    for (const key of keys) {
      const val = params.get(key);
      if (val !== null) {
        (fromParams as Record<string, number>)[key] = Number(decodeURIComponent(val));
        hasParams = true;
      }
    }

    if (hasParams) {
      const merged = { ...DEFAULT_INPUT, ...fromParams };
      setInput(merged);
      const res = calculate(merged);
      setResult(res);
      fetchExplanation(merged, res);
    }
  }, [searchParams, initialized, fetchExplanation]);

  const validate = useCallback((inp: CalcInput): string => {
    if (inp.retirementAge <= inp.currentAge) {
      return '退職予定年齢は現在の年齢より大きくしてください。';
    }
    if (inp.lifeExpectancy <= inp.retirementAge) {
      return '想定寿命は退職予定年齢より大きくしてください。';
    }
    return '';
  }, []);

  const setField = <K extends keyof CalcInput>(key: K, value: CalcInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const handleCalculate = () => {
    const err = validate(input);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError('');

    const res = calculate(input);
    setResult(res);

    // URLクエリパラメータを更新
    const params = new URLSearchParams();
    (Object.keys(input) as (keyof CalcInput)[]).forEach((key) => {
      params.set(key, encodeURIComponent(String(input[key])));
    });
    router.replace(`?${params.toString()}`, { scroll: false });

    fetchExplanation(input, res);
  };

  const handleCopyUrl = async () => {
    const url =
      window.location.origin +
      window.location.pathname +
      window.location.search;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isShortage = result !== null && result.shortage > 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* ヘッダー */}
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-5">
          <h1 className="text-2xl font-bold text-gray-800 text-center">
            老後資金 不足額シミュレーター
          </h1>
          <p className="text-sm text-gray-500 text-center mt-1">
            あなたの老後資金の過不足を試算します
          </p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* 入力フォーム */}
        <div className="bg-white rounded-2xl shadow-md p-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4 border-b pb-2">
            入力情報
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
            {/* 左列 */}
            <div>
              <SliderField
                label="現在の年齢"
                value={input.currentAge}
                min={20}
                max={64}
                step={1}
                unit="歳"
                onChange={(v) => setField('currentAge', v)}
              />
              <SliderField
                label="退職予定年齢"
                value={input.retirementAge}
                min={Math.min(input.currentAge + 1, 75)}
                max={75}
                step={1}
                unit="歳"
                onChange={(v) => setField('retirementAge', v)}
              />
              <SliderField
                label="想定寿命"
                value={input.lifeExpectancy}
                min={Math.min(input.retirementAge + 1, 110)}
                max={110}
                step={1}
                unit="歳"
                onChange={(v) => setField('lifeExpectancy', v)}
              />
              <SliderField
                label="運用利回り（年率）"
                value={input.annualReturn}
                min={0}
                max={10}
                step={0.1}
                unit="%"
                onChange={(v) => setField('annualReturn', v)}
              />
            </div>
            {/* 右列 */}
            <div>
              <SliderField
                label="現在の貯蓄額"
                value={input.currentSavings}
                min={0}
                max={50000000}
                step={100000}
                unit=""
                isCurrency
                onChange={(v) => setField('currentSavings', v)}
              />
              <SliderField
                label="月々の貯蓄額（現役中）"
                value={input.monthlySavings}
                min={0}
                max={500000}
                step={1000}
                unit=""
                isCurrency
                onChange={(v) => setField('monthlySavings', v)}
              />
              <SliderField
                label="退職金見込み額"
                value={input.severancePay}
                min={0}
                max={50000000}
                step={100000}
                unit=""
                isCurrency
                onChange={(v) => setField('severancePay', v)}
              />
              <SliderField
                label="老後の月支出"
                value={input.monthlyExpense}
                min={50000}
                max={1000000}
                step={5000}
                unit=""
                isCurrency
                onChange={(v) => setField('monthlyExpense', v)}
              />
              <SliderField
                label="月々の年金受給額"
                value={input.monthlyPension}
                min={0}
                max={500000}
                step={1000}
                unit=""
                isCurrency
                onChange={(v) => setField('monthlyPension', v)}
              />
            </div>
          </div>

          {validationError && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {validationError}
            </div>
          )}

          <div className="mt-5 text-center">
            <button
              onClick={handleCalculate}
              className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-md transition-colors duration-200 text-base"
            >
              計算する
            </button>
          </div>
        </div>

        {/* 結果カード */}
        {result && (
          <div className="bg-white rounded-2xl shadow-md p-6">
            <h2 className="text-lg font-semibold text-gray-700 mb-4 border-b pb-2">
              計算結果
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-xs text-blue-500 font-medium mb-1">退職時の総資産</p>
                <p className="text-xl font-bold text-blue-800">
                  {formatCurrency(result.totalAssets)}
                </p>
              </div>
              <div className="bg-indigo-50 rounded-xl p-4">
                <p className="text-xs text-indigo-500 font-medium mb-1">
                  老後に必要な総額（{result.retirementYears}年間）
                </p>
                <p className="text-xl font-bold text-indigo-800">
                  {formatCurrency(result.totalRequired)}
                </p>
              </div>
            </div>

            {/* 不足額 / 余剰額 */}
            <div
              className={`rounded-xl p-5 text-center mb-4 ${
                isShortage
                  ? 'bg-red-50 border border-red-200'
                  : 'bg-green-50 border border-green-200'
              }`}
            >
              <p
                className={`text-sm font-medium mb-1 ${
                  isShortage ? 'text-red-500' : 'text-green-600'
                }`}
              >
                {isShortage ? '不足額' : '余剰額'}
              </p>
              <p
                className={`text-4xl font-extrabold ${
                  isShortage ? 'text-red-600' : 'text-green-600'
                }`}
              >
                {isShortage
                  ? formatCurrency(result.shortage)
                  : formatCurrency(-result.shortage)}
              </p>
            </div>

            {isShortage && result.monthlySavingsNeeded > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center mb-4">
                <p className="text-xs text-amber-600 font-medium mb-1">
                  不足を補うために必要な月々の追加貯蓄額
                </p>
                <p className="text-2xl font-bold text-amber-700">
                  {formatCurrency(result.monthlySavingsNeeded)}
                </p>
              </div>
            )}

            {/* シェアボタン */}
            <div className="text-center">
              <button
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-2 px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors duration-200"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
                {copied ? 'コピーしました！' : 'URLをコピー'}
              </button>
            </div>
          </div>
        )}

        {/* Claude 解説エリア */}
        {(isLoadingExplanation || explanation) && (
          <div className="bg-white rounded-2xl shadow-md p-6">
            <h2 className="text-lg font-semibold text-gray-700 mb-3 border-b pb-2 flex items-center gap-2">
              <span>AIファイナンシャルプランナーの解説</span>
              {isLoadingExplanation && (
                <span className="inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              )}
            </h2>
            <div className="text-gray-700 text-sm leading-relaxed whitespace-pre-wrap">
              {explanation}
              {isLoadingExplanation && (
                <span className="inline-block w-1 h-4 bg-blue-500 animate-pulse ml-0.5 align-middle" />
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-gray-400 py-6">
        ※ 本シミュレーターの結果は参考値です。実際の資産形成には専門家にご相談ください。
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-gray-500">
          読み込み中...
        </div>
      }
    >
      <MainContent />
    </Suspense>
  );
}
