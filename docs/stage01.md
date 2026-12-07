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

## 追加検証（工程01継続）
- JRA公式FAQ https://www.jra.go.jp/faq/pop02/1_6.html : 1986年以降の結果掲載を確認。
- JRA現行利用条件 https://jra.jp/use/ : 映像等の著作権・二次利用の記載を確認。全数値データの継続自動取得について明示的な許諾は確認できず。文化庁 https://www.bunka.go.jp/seisaku/bunka_gyosei/kibankyoka/faq/index.html の情報解析に関する説明も確認したが、契約・権利・アクセス条件を一律に解決するものではない。個人用ローカル保存と第三者への再配布を区別する。
- Kaggleのデータについて第三者サイトはCC BY 4.0と報告しているが、元のデータページ/APIを取得できず直接確認未了。採用・実CSVの収集は保留。
- TensorFlow.js 4.22.0、Dexie 4.4.7を検証用固定版候補とする。公式リリース https://github.com/tensorflow/tfjs/releases および https://github.com/dexie/Dexie.js/releases 。npmライセンス・配布物整合性メタデータ検査用workflowを登録。依存関係全体の監査・Chrome動作検証は別途必要。
- 気象庁JSON https://www.jma.go.jp/bosai/forecast/data/forecast/400000.json の1回取得とスキーマ検査を同workflowに登録。定期取得は設定しない。
### 物理・生理研究
- https://doi.org/10.1371/journal.pone.0235024 : 速度、エネルギーと疲労を含むモデル。
- https://pubmed.ncbi.nlm.nih.gov/22399784/ : ペース配分と空気抵抗。
- https://pubmed.ncbi.nlm.nih.gov/22678967/ : 勾配と速度。
- https://pmc.ncbi.nlm.nih.gov/articles/PMC11306589/ : 運動強度と代謝。
- https://pubmed.ncbi.nlm.nih.gov/41151162/ : 日本の競走馬の歩幅に関する要因。
観測可能なラップ・走破タイム・距離・馬場・馬体重等を分析候補とする。酸素摂取量・個別の疲労・走行軌跡など未取得項目を実測値として生成しない。論文の再現・効果の検証は工程04。
### 判定
研究資料の追加調査完了。競馬データ利用条件、競馬実ファイル取得・照合、依存の実動作は未完了。工程01を完了扱いにしない。

## 追加検査：公開競馬データ候補（2026-12-04）
- https://huggingface.co/datasets/KBlueLeaf/jp-racing-horse : Apache-2.0表示、README説明なし。run 47249181300 / job 144760176089 success。revision 7bad21b3be3eba550f262abcf4e682a94cb85d4d の all_races_1990-2025.db をHTTP 206で先頭100バイト取得しSQLiteヘッダー、ページサイズ4096を確認。行データ・上流データの権利は未確認。
- https://doi.org/10.5281/zenodo.24487902 : run 47249181300 / job 144760175881 success。Zenodo APIの公開元メタデータでCC BY 4.0、ZIPサイズ33831131バイトを確認。対象は2002〜2025年の重賞のみ。全JRA競走を網羅しない。
- .github/workflows/stage01-archive.yml / run 47249298790: ZIP取得、公開元チェックサム照合、CSV件数・列検査を登録。記録時点で実行中。
- JRA照合用原典: https://www.jra.go.jp/JRADB/accessS.html?CNAME=pw01sde1005202505081220251130%2F86 （2025年11月30日ジャパンカップの確定結果）。公開ページの内容を閲覧確認したが、候補CSVとのレコード単位照合は未完了。
- 公開元ライセンス表記と上流権利確認は区別する。最新出馬表、馬の状態、オッズの継続取得方式は未確定。自動収集は有効化しない。工程01未完了。

### ZIP実取得結果
run 47249298790 / job 144760589997: success。33,831,131バイト、公開元チェックサム一致、SHA256 4b9a86395e9d587c834c3130cecd8b7863515ddf811a47e968caa462112f55c2。実CSVを全行読取：races 3,216、race_entries 33,409、horses 8,209、pedigree 8,202、pedigree_tree 504,074。研究用の過去重賞データに限定。第三者データは公開リポジトリに保存していない。
公式結果との比較 workflow: .github/workflows/stage01-compare.yml / run 47249466393。記録時点では実行中。最新情報の取得方式・上流の権利の確認は残件。工程01未完了。

### 公式照合失敗の原因と修正
run 47249466393 と 47249702748 は不合格。後者の実ログで2025年140レース、日付列は年なしの M/D 形式、年は year 列に分離されていることを確認。旧コードの年を含む日付検索が原因。race_name の略称にも対応する修正 da7a81bd9915c88eeb7333fd19d11ee636be210e を登録。JRA公式 2025年ジャパンカップ https://jra.jp/datafile/seiseki/g1/jc/result/jc2025.html で照合基準を再確認。東京・2400m・上位3着の照合条件は維持。再検査の合格は未確認。利用条件・最新情報取得は未解決。

### 追加照合修正
run 47250465600 / job 144764579817: failure。年・月日修正後、対象日2レースを取得できた。実データの対象識別子は `2025_東京_GⅠジャパンC`、名称は `GⅠジャパンC`。旧検索条件に格付け接頭辞がなかったことが原因。コミット c6a9a395a74957b016a0a883c7b0b9eae9c82d35 で観測済みの正確なID・名称に修正。公式結果 https://www.jra.go.jp/datafile/seiseki/g1/jc/result/jc2025.html と照合基準を再確認。日付、距離、競馬場、着順の検査条件は維持。再検査結果未確認、工程01未完了。

### 着順照合の追加失敗
run 47250856588 / job 144765894463: failure。対象レースID、日付、競馬場、距離の照合は通過。1着が一意に見つからず停止（position missing or duplicate, 1）。旧コードでは該当行数・着順原表記の診断出力がなく、原因が着順表記かID結合か欠損か未確定。コミット 80db8ff3726db2fbd25a8da0d64621e836cce14a で結合数・実ID・全着順・馬名のログ追加、整数・整数値小数・着付き表記の正規化と単体検査、1〜3着全ての不一致をまとめて報告する処理を登録。期待着順は JRA https://jra.jp/datafile/seiseki/g1/jc/result/jc2025.html と一致。実データの再検査は未確認。合格条件の緩和なし。工程01未完了。

## 全件欠損検査と代替候補
- run 47257240078 / job 144787505178: failure。3,216レース中2,222件に出走記録あり、994件なし（30.91%欠損）。2019〜2025年は全レースの出走記録なし。頭数不一致2件、重複レースID0件、孤立出走行0件。Zenodoデータは主学習データ候補から除外。
- Hugging Face KBlueLeaf/jp-racing-horse 固定リビジョン7bad21b3be3eba550f262abcf4e682a94cb85d4d、1.04GB SQLiteを代替調査候補とする。配布元SHA256 7c6717f6f081f957721396d1e0e7296b4be3eeaa2fe1a657b41a4b5358474be9。公開スキーマ db.py を確認。元データの権利は未確定。
- .github/workflows/stage01-alternative.yml を登録（commit 211923b655a42ae5ab886f327182935ddb1960dd）。固定DBの実取得、SHA256、年別欠損、JSON構造、上位3着の存在を検査。データをリポジトリや成果物へ配布しない。実行結果未確定。工程01未完了。

## 代替DB検査の失敗と診断修正
- run 47260328867 / job 144797903927: failure。DB取得、SHA256、SQLite接続・列確認は成功。450,648件中51件の空値、450,597件の解析失敗または空構造。旧コードは例外を一括集計していたため、実データ欠損とは断定できない。
- 配布元 db.py の説明は着順を含む11項目の配列、as_dictでは loads(horses)[0]。診断修正 dd1d097129b906120e93b232d2a52a4e8e29cbf4 は直接配列と一重ラップを厳格に区別し、例外別件数・サンプル・構造・中央競馬ID候補の別集計を追加。元の着順検査を維持し、2025年の中央ID候補も検査する。実DBでの再検査結果・元データ利用条件・最新データ取得は未確定。

## 代替DB解析再検査結果
- run 47269414497 / job 144828063154: success。直接配列の解析に対応した結果、450,648件中425,348件を解析、出走行4,644,077、上位3着一意422,933、その他2,415、解析不能・空25,249、未格納51。中央・地方混在。
- 中央競馬ID候補は2022年555件解析/3,331件登録、2024年2,763/2,763、2025年667/667。JRA公式年間競走回数はそれぞれ3,456、3,454、3,455（https://www.jra.go.jp/company/about/outline/growth/kyoso/）。年間網羅率の概算は16.1%、80.0%、19.3%。IDによる分類は原典照合前の候補。データの全件網羅は不合格。
- commit 32be87e0e905aa280879f80c0f0b7659816dee39: 2025年3月22日阪神11Rの独立したJRA公式結果と馬ID・着順・頭数・距離の照合、年間網羅率の出力を追加。再実行結果未確定。最新情報の取得条件・権利未確定、工程01未完了。

## 公式照合結果と補完候補
- run 47274423758 / job 144844604383: success。2025-03-22 阪神11RのレースID・日付・距離・9頭の出走数と1〜3着の馬IDを照合。全件照合ではない。年間網羅率の不足は残る。
- 補完調査候補 https://github.com/whitedogk/jra-condition-app 。READMEは2016-01-05〜2026-05-31、35,982レース・497,892出走分と記載。ルートにjra-results-actual.csvが存在。データの利用許諾未確認のため採用せず、技術的な品質調査のみ実施。
- workflow .github/workflows/stage01-supplement.yml (commit 9abef40e5b47a9773da1278f647a7d0092a428b0) は配布時点のリビジョン、CSV取得、年別レース件数、着順構造を検査。実行結果未確定。第三者データの再配布や学習利用はしていない。

## 補完候補の実測と2022年検査
- run 47274613533 / job 144845233010: failure。whitedogk CSV 24,214,953 bytes、2023-05-20〜2026-05-17。2023年2,104、2024年3,454、2025年3,455、2026年1,330レース。2022年なし。無許諾のため正式採用保留。年間件数の一致は全件照合を意味しない。
- keibamar/keiba_ai_ver2.0 の data/RaceResults/06_nakayama/2022_race_results.csv の先頭行と libs/name_header.py の競馬場パスを取得確認。ライセンスファイルは404、README空。採用保留。2022年全場候補CSVの欠損・重複・競走数を検査するworkflow（commit 95f5a46589c77848a12b79f216934729c3082f60）を登録。
- JRA公式2022年開催日別成績一覧 https://www.jra.go.jp/datafile/seiseki/report/2022.html を確認。PDFの全件解析・利用条件は未確定。現在の最新出馬表・状態・オッズについて、無料かつ利用条件の確認済みの継続自動取得先は確保できていない。アクセス制限を回避せず、未許諾データは組み込まない。工程01未完了。

## 2022年補完検査確定（2026-12-04）
- run 47274914343 / job 144846220273: success。固定リビジョン 6f526df677202d5ffa674b0473f0fa9dd99b8c91。全9開催場（京都は改修休止）で3,456レース、47,220出走、上位3着一意3,443レース、重複0・形式異常0。公式年間競走数3,456と一致。全件の原典照合ではない。配布元のライセンスは未確認。
- 2024年・2025年補完候補も年間競走数一致（run 47274613533）。両候補とも利用条件未確定のため、実データの組み込みは保留。
## 無料の継続取得方式の再判定
- JRA公式 https://www.jra.go.jp/use/index.html : 著作物、映像等の二次利用について記載。数値事実の個人分析目的の自動取得について明示的許諾も全面禁止も確認できない。https://www.jra.go.jp/robots.txt は User-agent: * / Disallow: 空欄。robots.txt はクロール指示であって利用許諾ではない。
- JRAアプリ https://sp.jra.jp/app/terms.html : アプリ取得データの扱いに固有の制限があるため対象外。
- JBIS https://www.jbis.or.jp/terms/ : 提供されたインターフェイス以外からの自動プログラムによる情報取得を禁止。自動取得先から除外。
- netkeiba https://support.keiba.netkeiba.com/hc/ja/articles/39720493823129 : 利用規約遵守が必要、アクセス制限の対象になり得る。許諾確定まで自動取得対象外。
- JRA-VAN https://jravan.jp/dlb/ddata.html : 有料データサービス、無料条件に不適合。
- JRDB https://api.jrdb.com/pricing : 月額制、無料条件に不適合。
- 問い合わせ先 https://jra.jp/faq/contact.html 。出馬表・オッズ・馬体重・成績の個人PC内の継続自動取得・長期保存・機械学習、許容アクセス頻度、許諾条件の確認が必要。問い合わせは未送信。
- これ以上、許諾未確定なデータの候補を反復取得しても利用条件は解決しない。JRAの公式回答等、運用の根拠を確認する。過去データの技術的検査と利用条件、最新データの取得条件は別判定。
- 工程01未完了。自動収集を有効化せず、無料・追加ソフト不要の要件は変更しない。

## 公式窓口・開催日程の追加調査
- https://jra.jp/faq/faq_mail.html は個別回答しない旨を記載し、閲覧時メンテナンス表示。問い合わせ未送信。許諾未確定。著作権法第30条の4の例外・ただし書を踏まえ、自動収集は有効化しない。
- 2026-12-05、12-13のJRA公式日別番組HTMLを閲覧確認。番組は予定であり、通常木曜16時頃発表の出馬表で最新情報確認が必要。12-05中山11Rの出馬表も閲覧確認。
- src/race-clock.mjs（93c3ce5b11d6111168dfa55ec9abd40a43ef422c）にJST日付・週境界・発走30分前期限・未確定状態の共通処理を実装。取得元に依存しない準備コードとして登録。
- .github/workflows/stage01-schedule.yml（4ebef3592eacc7cc20d0ee214a567beae59efae4）で時計処理と公開番組2ページの単発参照検証を追加。定期取得や競馬データの正式採用は未実施。工程01の利用条件は未解決。


## 工程01再検証（2026-12-07）
- JRA年度別成績PDFの公式一覧 https://www.jra.go.jp/datafile/seiseki/report/2025.html とFAQ https://www.jra.go.jp/faq/pop02/1_6.html を再確認。成績表PDFは過去10年分、通常開催翌日掲載。確定結果の取得候補であり、発走前の出馬表や時系列オッズとは別。
- 公式PDF https://www.jra.go.jp/datafile/seiseki/report/2025/2025-5tokyo8.pdf の1ページ目の画像と、2025-11-30 東京1R・2RのJRA公式結果HTMLを個別確認。1R 16頭、2R 13頭、合計29頭。着順順に並ぶ馬番・馬体重・走破秒の87個の数値と2件の発走時刻を照合。1RのPDF見出し09:30は欄外訂正09:31とHTML09:31が一致。PDFの同タイム記号・丸数字・文字化け・列結合があり、単純テキスト抽出だけでは不十分。
- tests/stage01-official-samples.mjs に数値事実のみを記録し、手動転記したPDF値・HTML値の比較を7アサーション実行、全合格（commit 8132b6d9b50af0e9aaa9e3c45f9958f507938fe4）。実サイトDOM/PDF自動抽出テストではなく、2競走の原典照合の記録。全件取得、過去の発走前時点情報、実データ学習の成功を示すものではない。
- https://www.jra.go.jp/use/ の映像等の二次利用条項を再確認。数値事実と著作物・創作的データベースを区別。文化庁 https://www.bunka.go.jp/seisaku/chosakuken/hokaisei/h30_hokaisei/ の情報解析規定も確認したが、継続自動取得を一律に許諾する根拠ではない。公式PDFの公開閲覧・少数の数値照合は可能。継続大量取得の条件は未確認。
- https://keiba-win-net.com/about/data はKaggleのCC BY 4.0表示・netkeiba由来と報告している二次情報。Kaggle元API https://www.kaggle.com/api/v1/datasets/view/takamotoki/jra-horse-racing-dataset はWeb参照不能。上流の権利は未確認、採用保留。
- https://github.com/yuhevita-wq/keiba は既に検査済みkeibamar CSVを元にしており、独立した新規データ源ではない。READMEも第三者権利未確認と記載。追加の大量取得は実施しない。
- 工程01判定は未完了。過去の確定結果の公式照合候補を追加したが、無料・継続・自動・全レースの取得条件と発走前情報の実取得、OSS依存関係確認が残る。工程07へ移行しない。

## 公式年度別一覧検証（2026-12-07）
- 公式2025年一覧 https://www.jra.go.jp/datafile/seiseki/report/2025.html を全10場確認。公開日別PDF件数は札幌14、函館12、福島20、新潟24、東京45、中山42、中京33、京都39、阪神39、小倉20、計288。件数は公式一覧の開催回・開催日から集計したもので、全PDF本文を取得した数ではない。
- src/official-catalogue.mjs と tests/stage01-catalogue.test.mjs を追加。表示済み公式一覧からURL抽出する関数、年度・競馬場・開催回・開催日・重複・中抜け・件数の検査。テストは観察した開催日数を元にした合成URLであり、実DOM・全URLの実在確認は未完了。
- https://www.jra.go.jp/datafile/seiseki/report/2025/2025-5tokyo8.pdf はWeb閲覧で8ページ、1ページ目画像とテキストの列結合・同タイム表記・改行を確認。作業環境のcurl直接取得はDNSエラー6（ホスト名解決不可）。PDFバイトの取得・自動抽出は未実施。アクセス制限回避や再配布なし。
- 工程01は未完了。実PDF抽出と無料継続取得の条件は未解決。

## PDF数値テキスト検証（2026-12-07）
- 公式2025年一覧と2025-5tokyo8.pdfの公開閲覧・1ページ目の画像・テキストを確認。PDFファイルの直接取得はDNSエラー、ファイル取得機能も失敗。PDFバイナリ未取得。
- src/official-pdf-text.mjs を追加。連結された枠番・馬番、馬名直前の改行、馬体重と増減・タイムの連結、同タイム表記、発走時刻訂正を扱う。出走頭数や馬番重複、数値欠損時は拒否。表示順を同着を含む確定着順とは扱わない。
- 実PDFの数値断片と非数値列を置換した試験入力で、東京1R・2Rの29頭、馬番・馬体重・走破秒の87数値を既存公式HTML照合記録と比較し一致。発走時刻09:31・09:55も一致。初回の改行取りこぼしを修正し再検査済み。全PDFの抽出・取消中止対応・自動取得・利用条件は未完了。今回の検査は生PDFの解析ではない。

## PDF本体の取得・抽出検査（2026-12-07）
- 既存の数値断片検査は run 47783817016 / job 146508962520 success。29頭87数値一致。ただしPDF本体の抽出ではない。
- 公式PDF https://www.jra.go.jp/datafile/seiseki/report/2025/2025-5tokyo8.pdf を公開Webで再確認。8ページ、東京1〜12Rを含む。12Rには競走中止・出走取消があり、既存テキスト解析の対応範囲外であることを確認。生PDFの解析とは別の問題。
- 作業コンテナの通常HTTPS取得は curl (6) ホスト名解決不可、ファイルなし。単発取得・Popplerによる生PDF抽出・先頭2競走の87数値照合・全12競走の抽出判定を行う .github/workflows/stage01-pdf-binary.yml を登録（commit 7ecc18efc17050c885beb6360a7fb820ea04b44a、run 47787981969）。検査登録時点では実行中。自動大量取得・アクセス制限回避・PDF再配布は行わない。実行ログが成功するまでPDF取得・抽出を合格扱いしない。

- run 47787981969 / job 146522871806 は failure。最初の command -v pdftotext が終了コード1、PDF取得ステップには到達せず。コミット 92426013c859d77ef36b313d58f1c657545e7631 で、CIランナーに限り未導入時に poppler-utils を導入するよう修正。再検査 run 47788106360 の記録時点の状態: 実行中または未確定。利用者のPCに追加ソフトを要求しない。工程01は未完了。
