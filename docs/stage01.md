# 工程01 調査記録 2026-12-04
判定: 未完了。完全無料、Chrome拡張、ローカルAIの条件を維持。
## 情報源
- JRA https://www.jra.go.jp/ : 出馬表、オッズ、結果、馬体重の公開を確認。https://own.jra.jp/use/index.html の著作権・二次利用条件を確認したが、継続自動取得の許諾を明示する記載は未確認。公開閲覧と取得許可は区別する。
- 気象庁 https://www.jma.go.jp/jma/kishou/info/coment.html : 公共データ利用規約を適用。出典明記、例外項目の確認が必要。気象データ実取得未試験。
- netkeiba https://support.keiba.netkeiba.com/hc/ja/articles/39720493823129 : 過剰アクセス制限、利用規約確認を要請。自動取得の許可未確定。アクセス制限を回避しない。
- Kaggle https://www.kaggle.com/datasets/takamotoki/jra-horse-racing-dataset : ページの内容を今回読み出せず、データのライセンス・収録範囲・第三者権利未確認。取り込み保留。
- 有料・期間限定無料の情報源は対象外。
## 公開情報の確認
- オッズ https://www.jra.go.jp/faq/pop02/1_1.html
- 出馬表 https://www.jra.go.jp/faq/pop02/2_12.html
- 調教後馬体重 https://www.jra.go.jp/faq/pop02/2_4.html
- 実例 2026-12-03 チャンピオンズカップ調教後馬体重 https://www.jra.go.jp/news/202612/120303.html
- 当日馬体重 https://www.jra.go.jp/faq/pop02/2_13.html
調教後馬体重は対象競走に限る。実例は当日概ね発走70分前の計量と記載。パドック等は無料・許諾・公開時刻未確認。公開前は欠損表示。
## OSS候補（採用版未固定・実行未検証）
- TensorFlow.js https://github.com/tensorflow/tfjs Apache-2.0: ローカル学習・推論。
- Dexie.js https://github.com/dexie/Dexie.js Apache-2.0: IndexedDB。
- keiba-scraping https://github.com/KeibaAI-developer/keiba-scraping MIT: Python実装。Chrome拡張に直接組み込めない。取得処理の参考のみ。READMEのオッズ対応記載は単勝・複勝等で3連単全件対応は未確認。
- KeibaScraper https://github.com/new-village/KeibaScraper Apache-2.0: Python実装。参考のみ。
- Chrome公式 https://developer.chrome.com/docs/extensions/develop/concepts/network-requests : host_permissions による拡張ページ・service workerの外部通信。サイト側アクセス制限・利用条件は別問題。
- Manifest V3 https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code : 実行コードは拡張内に同梱。外部データと実行コードを区別。
## 研究資料
Lo & Bacon-Shone (1992), A comparison between two models for predicting ordering probabilities in multi-entry competitions, https://hub.hku.hk/handle/10722/60981
公開要旨を確認。Harville/Heneryの仮定・偏りの違い。数学・AI・統合モデルを同一時系列分割で比較する。論文全文の再現実験、物理・生理モデルの追加研究、具体的な依存バージョンの決定は未実施。
## 実行証拠
既存 GitHub Actions run 47246375609 / job 144750570702 は success（公開参照ページのHTTP疎通のみ）。今回の調査は公開ページ・README・論文要旨の閲覧であり、競馬データの取得コードやChrome実機を実行したものではない。
## 残件
- JRA等の継続自動取得の利用条件を確定
- 無料の過去データの利用条件と実ファイル検査
- 日程・出馬表・馬体重・オッズ・結果の項目別取得可能性の検証
- OSSの採用バージョン・依存関係・ライセンスの確定
- 研究モデルの仕様・参照実装の追加確認
工程01は未完了。工程02へは進めない。
