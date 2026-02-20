# 老後資金 不足額シミュレーター

老後資金の不足額をシミュレーションし、Claude AI が日本語で解説・アドバイスを提供するWebアプリです。

## 技術スタック

- Next.js 14（App Router）
- TypeScript
- Tailwind CSS
- Claude API（@anthropic-ai/sdk）
- Vercel デプロイ

## ローカル開発

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.local.example` をコピーして `.env.local` を作成し、APIキーを設定します。

```bash
cp .env.local.example .env.local
```

`.env.local` を編集して Anthropic API キーを設定:

```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxxxx
```

### 3. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

## Vercel デプロイ手順

1. GitHub リポジトリを作成して push
2. [Vercel](https://vercel.com) でリポジトリをインポート
3. Environment Variables に `ANTHROPIC_API_KEY` を設定
4. デプロイ実行

## 機能

- 9項目の入力値からスライダー＋数値入力で老後資金を試算
- 退職時の総資産、必要総額、不足額/余剰額を表示
- Claude AI によるストリーミング解説・アドバイス
- 計算結果をURLクエリパラメータでシェア
