# Temple Integration Test 3 · Revision 6.1 Patch 2C

基準 `f76ab1504dff0d23051651dd3ffb405a4c74ba8f`，分支 `test/ch3-5-integration`。提交 SHA、固定試玩與 CI 見 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。本批待總 PM 驗收。

## 練習區

神秘攤販 x1880，緩衝區後依序放置告示牌與矮牆。三面正式告示牌中心 x2166／2376／2596，矮牆前緣 x2280／2490／2710。移出第一面牆附近的一枚金幣沿用原存檔索引 x2290，已領或已使用的金幣紀錄可延續。

| 牆 | 高度（遊戲 px） | 標準氫：少一顆 → 測得可過 | 標準氦：少一顆 → 測得可過 | 氫／氦達標跨越時間 |
| --- | ---: | --- | --- | ---: |
| 1 | 135 | 3 不過 → **4** | 4 不過 → **5** | 約 0.72／0.95 秒 |
| 2 | 170 | 5 不過 → **6** | 6 不過 → **7** | 約 0.87／1.17 秒 |
| 3 | 219 | 7 不過 → **8** | 9 不過 → **10** | 約 1.05／1.45 秒 |

測試先走正常井口進地下城，再用受控起點重複各組。依實際遊戲浮空、水平輸入與矮牆碰撞判定記錄，從距牆 50 px 起飛，跨到牆後 38 px 才算通過。顆數依標準充氣大小計算，告示牌標示「試跑建議 · 待核定」。[三面告示牌與場景](evidence-rev6.1-patch2c/practice-walls.webp)

## 古井、計算機與充氣

- 一顆遊戲氦氣球約等效於一千顆現實氦氣球的遊戲模型。充氣合格的一顆氣球可讓小V浮空，顆數及大小影響可持續浮空能力。井道無障礙基準為標準氫 10 顆、標準氦 12 顆，既有火把仍在右上與左下。正常遊戲領取資源、逐顆充出 14 顆標準氦氣球，飛過左側火把時剩 13 顆（角色腳底 y356.9），右側剩 12 顆（y236.2），最終返回地面。井底以固定的 10 顆標準氫氣球測試，撞到第一處火把後觸發事故，沒有進入返回地面演出。
- 第四頁直接呈現四欄計算機。上一頁及返回遊戲可用，算式和結果在瀏覽期間保留，氣球計畫由玩家自己執行。畫面以 Chromium 桌面 1280×720、平板模擬 1024×768、手機橫向模擬 844×300 擷取。手機版在較矮視窗把算式與工具移到數字鍵左側。
- 橙色區從 44 到 53，紅色區從 53 到 62，各占垂直條 9/62。綠色實際判定仍為 24 到 44。正常遊戲在 44.5 放開，獲得 1 顆約為標準 1.309 倍的氣球。持續按住至 53 時立即爆裂，已用氣量及圓氣球正常扣除。
- 延用 A29 告示牌、A38 V1 矮牆、A16 V2 氣體知識筆記、A35 V1 抓握姿勢，以及紅氫、藍氦、A12 金星鋁箔球。沿用古井、井壁與火把正式檔案。A16 正常尋寶、完整淡入閱讀與重整／重返後的單筆收藏已通過閱讀流程回歸。

[四頁圖解](evidence-rev6.1-patch2c/well-guide-desktop.webp) · [手機四頁](evidence-rev6.1-patch2c/well-guide-phone.webp) · [計算機手機](evidence-rev6.1-patch2c/calculator-phone.webp) · [平板](evidence-rev6.1-patch2c/calculator-tablet.webp) · [桌面](evidence-rev6.1-patch2c/calculator-desktop.webp)

[充氣邊界影片](evidence-rev6.1-patch2c/charge-boundaries.mp4) · [14 → 13 → 12 顆氦氣球實飛影片](evidence-rev6.1-patch2c/well-helium-loss.mp4) · [火把損耗與返回截圖](evidence-rev6.1-patch2c/well-helium-loss.webp) · [氫氣遇火事故](evidence-rev6.1-patch2c/well-hydrogen-accident.webp) · [A16 V2 完整淡入畫面](evidence-rev6.1-patch2c/a16-read.webp) · [浮空轉向影片](evidence-rev6.1-patch2c/balloon-steering.mp4)

## 正式素材引用

| 素材 | 使用的檔案 | 引用位置 |
| --- | --- | --- |
| A29 V1 | `temple_notice_board.webp` | 古井及三面練習牆 |
| A38 V1 | `temple_wall_training_pillar_v1.webp` | 三面矮牆 |
| A16 V2 | `temple_gas_note_art_a16_v2.webp` | 小狗尋寶、冒險筆記 |
| A35 V1 | `xiaov_balloon_float_v1.webp`、`balloon_hydrogen_red.webp`、`balloon_helium_blue.webp` | 關卡浮空、圖解、注音告示牌 |
| A12 Rev1 | `item_mystery_floating_balloon.png` | 金星鋁箔氣球 |
| 古井正式組件 | `well-wall.webp`、`temple_wall_torch.png` | 圖解井道與左右火把 |

本批圖檔沿用既有交件，位置及排版由程式更新。

## 修改檔案

- `rpg-dual-continent-test/chapter3-temple.js` —練習區佈局、共用過牆判定、充氣狀態和提示。
- `chapter3-temple-flight.js` —標準及非標準球浮空、古井體積基準和牆高校準。
- `chapter3-temple-guide.js`、`chapter3-temple.css` —四頁美術排版、計算機、充氣條和橫向視窗。
- `chapter3-temple-entry.js`、`index.html`、`main.js`、`docs/development/cross-continent-sync/manifest.json` —版本標識、資源快取標籤與跨大陸同步檢查。
- `qa-test-tool.js` — 校正練習區、古井告示牌與 14 顆氦氣球快捷。
- `tests/chapter3-temple-rev2.test.cjs`、`tests/chapter3-temple-rev61.browser.cjs` —規則、移動、瀏覽器視窗以及正常關卡操作。

## 總 PM 複驗

訪客沙盒的「QA 測試工具」提供練習牆和告示牌、古井四頁告示牌、正式充氣動作、14 顆氦氣球返回地面，以及既有筆記、氣球束與井口入口。

1. 正常下井，從攤販方向依序看三面矮牆與告示牌，確認緩衝空間、氫／氦注音及試跑建議顆數。
2. 手機橫向打開古井告示牌，翻到第四頁操作四則運算、退格，返回第三頁再打開計算機。
3. 依正常補給充出 14 顆標準氦，確認兩次各少 1 顆並返回地面。另驗氫氣事故及橙紅充氣邊界。
4. 由小狗尋得 A16，讀完後重整再入井確認收藏未重複。浮空時驗證轉向、握點及六顆視覺上限。

實體手機及平板待驗。瀏覽器測試、歷史項目復查及 CI 狀態見 PR #52。
