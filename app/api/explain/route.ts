export const runtime = 'nodejs';

import Anthropic from '@anthropic-ai/sdk';
import { CalcInput, CalcResult } from '@/lib/calc';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency: 'JPY',
    minimumFractionDigits: 0,
  }).format(amount);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { input, result }: { input: CalcInput; result: CalcResult } = body;

    const isShortage = result.shortage > 0;

    const userMessage = `
## 老後資金シミュレーション結果

### 入力情報
- 現在の年齢: ${input.currentAge}歳
- 退職予定年齢: ${input.retirementAge}歳
- 想定寿命: ${input.lifeExpectancy}歳
- 現在の貯蓄額: ${formatCurrency(input.currentSavings)}
- 月々の貯蓄額（現役中）: ${formatCurrency(input.monthlySavings)}
- 退職金見込み額: ${formatCurrency(input.severancePay)}
- 老後の月支出: ${formatCurrency(input.monthlyExpense)}
- 月々の年金受給額: ${formatCurrency(input.monthlyPension)}
- 運用利回り（年率）: ${input.annualReturn}%

### 計算結果
- 退職時の総資産: ${formatCurrency(result.totalAssets)}
- 老後に必要な総額: ${formatCurrency(result.totalRequired)}
- 老後の年数: ${result.retirementYears}年
- ${isShortage ? `不足額: ${formatCurrency(result.shortage)}` : `余剰額: ${formatCurrency(-result.shortage)}`}
${isShortage ? `- 不足を補うために必要な月々の追加貯蓄額: ${formatCurrency(result.monthlySavingsNeeded)}` : ''}

この結果を解説し、${isShortage ? '改善策を3点提案' : '資産活用のアドバイスを提示'}してください。
`;

    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: `あなたは親切なファイナンシャルプランナーです。
老後資金シミュレーションの結果を、ユーザーにわかりやすく日本語で解説してください。

不足している場合は、具体的な改善策（積立額増加・運用利回り向上・支出削減など）を3点提案
余裕がある場合は、その資産をどう活かすかのアドバイスを提示
専門用語には簡単な説明を加える
文章は400〜600字程度
絵文字を適度に使って読みやすくする`,
      messages: [
        {
          role: 'user',
          content: userMessage,
        },
      ],
    });

    // Web Streams API でストリーミングレスポンスを返す
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            if (
              chunk.type === 'content_block_delta' &&
              chunk.delta.type === 'text_delta'
            ) {
              controller.enqueue(encoder.encode(chunk.delta.text));
            }
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('API error:', error);
    return new Response(
      JSON.stringify({ error: '解説の生成に失敗しました。' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
