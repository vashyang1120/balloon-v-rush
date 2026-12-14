# Temple Integration Test 3 · Revision 9 Batch A Patch 2

2026 年 12 月 7 日 · `test/ch3-5-integration` · [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)

施工基準為 `764b9cd45608682066f902f35752b05e8c0e8459`。本批只整合地表端件、版本快取與驗證資料。遊戲使用既有的碰撞、角色站位、機關、裝備與存檔規則。

## A17 正式素材

| 檔案 | 來源與用途 |
| --- | --- |
| `temple_ground_center_seamless_v2.png` | 原有 ART-A17 V2 中央地板，1448×520 px，檔案逐位元保留。 |
| `temple_ground_left_end_v2_1.png` | ART-A17 V2.1 正式交件壓縮包的左端原檔，512×520 RGBA。 |
| `temple_ground_right_end_v2_1.png` | ART-A17 V2.1 正式交件壓縮包的右端原檔，512×520 RGBA。 |

兩端各 96×520 px 的接合區以 RGBA 逐像素比對，與中央地板相應的循環區完全相等。三張素材皆取原畫布 Y=44～465 的 422 px 石面，等比繪製為 110 單位高。端件依實際石面頂緣錨定在原碰撞邊界，保留石材外緣的自然突出。

| 繪製區域 | 接法 |
| --- | --- |
| 西側地面、升降台西側、上層平台、東側長地面 | 在真正地表端點使用對應端件。中央地板從端件接點以對應相位延伸，再在中央材質內部換相。 |
| 東側兩級短階梯 | 維持原比例，裁減端件內側平直石面並在平台內相接，保留外側收邊、落腳點與階梯間距。 |
| 古井、升降台與地下城 | 古井仍用原井口專用石翼與井口拼接。升降台沿用 A44 V1。地下沿用 A39。 |

正式端件與中央片的接點採原件的對應邊緣。短階梯裁切點及長地板內部換相處以遊戲畫面檢查石面、裝飾帶與接縫；原件的 96 px 逐像素一致是素材接合區的檢驗結果。

## 實際畫面

- [普通入口神殿地板](evidence-rev9-batch-a-patch2/surface-overview.webp)
- [升降台、上層平台、短階梯與東側地表近照](evidence-rev9-batch-a-patch2/surface-platforms.webp)
- [第一大陸與神殿實際站位並排](evidence-rev9-batch-a-patch2/first-continent-contact.webp)
- [普通入口連續操作錄影，46 秒](evidence-rev9-batch-a-patch2/ordinary-playthrough.mp4)
- [普通入口石門開啟](evidence-rev9-batch-a-patch2/ordinary-gate-open.webp) · [手機觸控升降台](evidence-rev9-batch-a-patch2/phone-lift.webp) · [平板觸控石門](evidence-rev9-batch-a-patch2/tablet-gate-open.webp)

第一大陸 1-2b 用原本遊戲繪圖器及角色錨點取樣。小V 與小狗使用各自的落腳偏移。第一大陸及神殿四類表面均驗證小狗水平落後 45 世界單位、垂直錨點比小V 低 6 世界單位，素材為正式小狗圖檔。神殿普通地面 y=470、升降台及上層平台 y=265、短階梯 y=329、392，等同原碰撞設定。對照圖以實際截圖等比例裁切，未採用美術比例示意圖。

## 驗證結果

| 項目 | 實測結果 |
| --- | --- |
| 全新訪客普通入口，桌面 Chromium | 本機以普通 `guest=1&sandbox=1&devtools=1&ch3test=3-5` 參數進場。背包有 6/6 氣球槌，秘笈製作第 2 把消耗 260 長球 1 顆、圓球 2 顆。劍擊未啟動機關，槌擊使耐久 6 降至 2 並操作升降台、上層機關及石門。實際確認二者搭乘、關門阻擋、開門後通行、存檔恢復與重新製作。 |
| QA 觸控 | 手機瀏覽器模擬執行升降、平板模擬切槌和開門，皆驗證實際操作與耐久。 |
| Patch 1 訪客存檔 | 在基準 commit 的普通入口製作氣球槌，切換至本次檔案並以同一瀏覽器、同一網址重新載入。兩把槌、260 長球 43 顆、圓球 12 顆、原耐久欄位和秘笈正確保留。 |
| 目前版本的普通入口及 QA 瀏覽器測試 | 2/2 通過。 |
| 神殿、入口與素材穩定性及標題單元測試 | 55/55 通過。 |
| 跨大陸同步、骰子與尋寶、地鼠 | 66 個有效同步檢查通過（封存項目另有 2 個警示），規則測試 13/13，地鼠 92/92。 |
| 舊神殿瀏覽器測試 | 17 項中 10 項通過。7 項失敗均有 Patch 1 基準對照，詳見下方。 |

舊規格瀏覽器測試在基準與本版均出現失敗。涉及商販美術或出現時機、舊音軌狀態、Revision 1 素材預期、舊鍵盤選單、3-4 預載比較及 Revision 4 井口畫布座標。其中 3-4 比較在取回歷史提交後於兩版各重跑，兩版都與舊腳本預期的空預載清單不符。Revision 4 的井口素材座標斷言於基準即失敗。此次另以普通流程驗證古井地面跳越，舊版規格的失敗仍保留在紀錄。

GitHub Actions、完整固定版本網址及其他回歸結果見 Draft PR #52。手機、平板結果為 Chromium 觸控模擬，製作人實體設備驗收待進行。

## 修改清單

- `chapter3-temple-surface.js`、`chapter3-temple.js`：A17 端件掛載、繪製與接合。
- `chapter3-temple-assets/temple_ground_left_end_v2_1.png`、`chapter3-temple-assets/temple_ground_right_end_v2_1.png`：正式端件原檔。
- `rpg-dual-continent-test/index.html`、`main.js`、`chapter3-temple-entry.js`、`docs/development/cross-continent-sync/manifest.json`：版本標記及快取更新。
- `tests/chapter3-temple-rev2.test.cjs`、`tests/chapter3-temple-rev61.browser.cjs`：端件長寬及相位、角色錨點與觸控回歸。
- 本報告與 `evidence-rev9-batch-a-patch2/`：實際遊戲截圖、並排對照及錄影。
