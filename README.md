# UMA — 競馬予測研究 Chrome 拡張

## 必須仕様
- 無料運用。Chrome Manifest V3、ローカル学習・推論。外部有料AI/APIなし。
- JRAの今週・来週の開催予定。登録馬公開後に暫定予測、馬番確定後に正式予測。発走30分前までの予測スナップショットと公開時刻を保存。
- 3連単は手堅い2点、大穴1点の評価枠。確率の不確実性を表示。自動投票なし。
- IndexedDBに取得日時・レースID・原典・予測・結果・モデル版を追加保存。バックアップと復元。
- 数学、統計、順位確率モデル、物理・生理の観測可能な特徴量、機械学習を比較。時系列分割、情報漏洩防止、確率校正、PDCA。
- 無料かつ利用条件を満たすデータのみ。未取得は欠損として記録。公開リポジトリに第三者の競馬データや個人情報を掲載しない。

## 工程01（未完了）
1. データ提供元の無料利用条件を確認。
2. 過去結果、開催日程、出馬表、馬の状態、オッズ、結果の取得可能性を検証。
3. Chrome拡張の通信・保存を実ブラウザで検証。
4. 接続成功と利用許諾を区別し、両方が確認できるまで自動収集を有効にしない。

## 参考公式資料
- Chrome 権限: https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions
- GitHub Actions: https://docs.github.com/en/actions/concepts/billing-and-usage
- JRA 利用条件: https://own.jra.jp/use/index.html

現時点は設計登録のみ。予測・通信・学習は未検証。
