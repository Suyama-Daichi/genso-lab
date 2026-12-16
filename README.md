# げんそラボ（試作版）

中高生向けの、元素をテーマにした毎日遊べる化学ゲーム（PWA）。ビルド不要の素のHTML/CSS/JavaScript。

## 遊び方
- **今日の元素**: 毎日1つの「ナゾの元素」を6回以内に当てる推理ゲーム。答えた元素と比べて、原子番号・周期・族・分類・常温の状態のヒントが出る。コース（中学／高校）ごとに出題範囲が違う。結果は絵文字でシェアできる。正解後は練習モードで何問でも遊べる。
- **ハイ＆ロー**: 2つの元素の原子量・融点・沸点・密度・電気陰性度をくらべて、大きいほうを選ぶ連続正解ゲーム。
- **図鑑**: 出会った元素が周期表に登録され、118種のコンプリートをめざす。カードで性質と豆知識が見られる。
- **記録**: 連続日数、レベル（XP）、正解率、コース切りかえ。

## ローカルで動かす
```
npx serve public   # または python3 -m http.server -d public
```
Service Worker の都合で、file:// ではなく http(s) で開くこと。

## デプロイ
main に push すると、GitHub Actions（`.github/workflows/pages.yml`）が `public/` を GitHub Pages に公開する。
Cloudflare Workers に出す場合の設定も `wrangler.jsonc` に残してある（`npx wrangler deploy`）。

## データ
- `public/elements.js`: 118元素。数値は [Periodic-Table-JSON](https://github.com/Bowserinator/Periodic-Table-JSON)（CC BY-SA 3.0、Wikipedia由来）から生成。融点・沸点はKから℃に換算。
- `public/facts.js`: 身近な元素の豆知識（手書き）。
- 保存は端末の localStorage のみ（サーバーなし）。
