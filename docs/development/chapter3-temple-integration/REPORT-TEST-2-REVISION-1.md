# Chapter 3-5 Temple Integration Test 2 Revision 1

《氣球小V：派對島大作戰》Adventure v0.4.13。施工從實機驗收提交 `08931cfeaa8ea8405bf472557d989e3298cec36a` 接續，工程提交為 `38bcc8a2b4d6b093f35cc1956f9aa169f025065d`。本報告與截圖另行提交至 `test/ch3-5-integration`，由 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 一起保留。Asset Loading Stability Release 1 是載入器的基準，遊戲內顯示 **Temple Integration Test 2 · Revision 1**。

## 固定試玩入口

- [從 3-4 出發](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/38bcc8a2b4d6b093f35cc1956f9aa169f025065d/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-4) 適合檢查帶狗、瀑布及神殿過渡。
- [3-5 神殿遺跡](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/38bcc8a2b4d6b093f35cc1956f9aa169f025065d/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5) 可從地面走到古井，也可用原有 QA 工具進入指定情境。
- [第一大陸沙盒](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/38bcc8a2b4d6b093f35cc1956f9aa169f025065d/rpg-continent1-universe/index.html?guest=1&sandbox=1&devtools=1) 提供同一份裝備控制模組。自然觸發 1-3 教學需先製作可使用的氣球槌。臨時測試武器不觸發首次教學。
- [GitHub Actions 工程提交紀錄](https://github.com/vashyang1120/balloon-v-rush/actions?query=branch%3Atest%2Fch3-5-integration)

## 逐項工程驗收

| 項目 | 實際結果 | Chromium 畫面 |
| --- | --- | --- |
| FIX-01 | 原水柱在濕身段保持前景，以較低透明度露出小V。原落地水花保有原本的圖層，腳底對齊站立基線。連續三張擷圖。 | [瀑布與入口](evidence-rev1/01-water-portal.webp) |
| FIX-02 | 傘頂水花用既有落地水花動畫，錨在遮碰範圍內的傘面高度。已驗證兩座瀑布、左右朝向及分流水柱裁切。 | [瀑布與入口](evidence-rev1/01-water-portal.webp) |
| FIX-03 | 風口空手、持傘 Fall、持傘格擋都有渲染位移。實際按 Z 進入格擋並放手回 Fall。飛行、跳躍和導風參數沿用基準。 | [三種風口動作](evidence-rev1/01-water-portal.webp) |
| FIX-04 | 校正正式神殿拱門的透明邊及台階錨點，與對岸地表貼合。帶狗按住方向鍵進入神殿，3-4 只結算一次。 | [入口與轉場](evidence-rev1/01-water-portal.webp) |
| FIX-05 | 小V墜落使用既有 Fall 素材。從全新沙盒走到井口，畫面跟隨落下。 | [古井與受熱](evidence-rev1/02-well-heat.webp) |
| FIX-06 | 井底、垂直段及回升使用同一面正式井壁。兩側的火把沿用受熱判定。用氦氣球穿過兩處熱區後回到地面，氫氣球在第一處觸發特殊事故。 | [古井與受熱](evidence-rev1/02-well-heat.webp) |
| FIX-07 | RPG 要等實際切換到剛取得的氣瓶，才顯示原裝備 HUD 的氣壓計步驟。真正按住並在綠區放開才能完成練習。測試了按 Enter 嘗試略過及手機按住充氣。 | [教學與充氣](evidence-rev1/03-lessons-inflation.webp) |
| FIX-08 | 氣瓶 Idle 使用原角色繪製與站立基準。氫氣瓶、氦氣瓶各自貼地，碰撞體和比例沿用原值。 | [三種腳底對照](evidence-rev1/07-idle-feet.webp) |
| FIX-09 | 充氣點依面向定位於氣瓶上端。成功時球升起、淡出才入庫，重載可收回已完成的這一顆。充氣不足作廢，過量播放普通爆裂。 | [三種充氣結果](evidence-rev1/03-lessons-inflation.webp) |
| FIX-10 | 兩種取得順序都走原寶物發現事件，首次取得另一瓶時帶 Confused 台詞。補氣直接走既有補充流程。 | [兩種順序](evidence-rev1/03-lessons-inflation.webp) |
| FIX-11 | 攤販使用小V之家商店的面板、商品列、價牌、數量按鈕及已滿狀態。商品、價格、批量上限、金幣與氣量邏輯由原交易規則提供。觸控可開啟、關閉及重進商店。 | [商店並排](evidence-rev1/04-shops-controls.webp) |
| FIX-12 | 劍、槌、傘、氣瓶、氣球及小狗資訊使用同一 HUD 繪製元件。氣瓶顯示百分比、氣壓與粗估顆數。空飄氣球顯示使用量與持有量。 | [八種裝備 HUD](evidence-rev1/05-equipment-hud.webp) |
| FIX-13 | 共用卡片元件由 Tab 或右上觸控鍵長按開啟。物品用原有圖示，氫氣球紅色 H₂、氦氣球藍色 He。桌機及手機橫向均可見八張，空瓶不進入循環。 | [桌機與觸控卡片](evidence-rev1/04-shops-controls.webp) |
| FIX-14 | 正常遊戲不顯示「火把區重試點」。該內部提示須額外開啟 `templedebug=1`，現有 QA 開關本身不顯示。 | [正常遊戲重試區](evidence-rev1/02-well-heat.webp) |
| FIX-15 | 1-3 需要依序短按切到槌、長按開啟、實際選取槌卡，最後才說明耐用度。測過兩個入口、全新與舊存檔、切換裝備鍵／對話鍵誤按、短按、160ms 未達門檻、選錯劍卡及重試。舊存檔只教長按及選卡。選卡時切走頁籤，回到遊戲仍能完成同一步。 | [1-3 鍵盤與觸控](evidence-rev1/06-lesson-1-3.webp) |

## 共用程式及素材

| 位置 | 變更 |
| --- | --- |
| `assets/adventure/keyboard-weapon-switch.js` | 共用按下／放開、長按門檻、焦點路由、裝備卡片、RPG 指定操作事件。桌機短按在放手時切換一次，讓長按不先切一輪。 |
| 兩入口的 `main.js`、`index.html` | 同步 1-3 教學觸發、舊 RPG 已讀遷移、保留原對話顯示模式。3-5 的素材及流程只在雙大陸入口載入。 |
| 雙大陸 `main.js` | 在正式裝備 HUD 接氣瓶與氣球資料。抽出小V之家商店列供攤販共用。風口僅調整渲染。 |
| `chapter3-water-runtime.js`、`chapter3-hero-water.js` | 瀑布透出濕身演出，傘面濺水與角色腳底定位。 |
| `chapter3-temple-entry.js`、`chapter3-temple.js`、`chapter3-temple.css` | 校正拱門，合併古井繪製，修正充氣與領取、第二種氣瓶台詞、攤販、裝備和測試文字。 |
| `chapter3-temple-assets/sandstone-floor.webp` | 已驗收的《金色砂岩平台磚塊》透明原圖裁切、等比縮放、WebP 轉檔，用於大廳平地。 |
| `chapter3-temple-assets/balloon-{H,He,U}.webp` | 從現有圓氣球物品圖擷取紅色版本，沿用圖形製作藍、橙色版本，用於對應氣體的識別。 |
| 同步清冊、manifest、五份針對性瀏覽器測試 | 兩入口快取標記與教學來源受檢查，測試覆蓋新、舊存檔及鍵盤、觸控。 |

神殿拱門、古井、兩位夥伴石像沿用現有正式素材。井口與井底乾草、專屬醫療室、攤販 A/B、充氣／浮空角色素材及氫氣事故特效、音效仍沿用既有暫用配置。上一版的[素材交接規格](REPORT-TEST-2.md)繼續適用。氣體知識筆記正式收藏仍取決於 PR #50，這次沒有提前載入。

## 客觀測試

- Revision 1 定向 Chromium 測試 **17/17**。包含正常首次落井及兩種氣瓶首先取得、兩種第二瓶順序、手機攤販、井壁與火把區受熱、醫療重整、3-4 單次結算，以及四種 1-3 入口／輸入組合。Tab 另以遊戲宇宙／獨立入口、全螢幕／非全螢幕、失焦和返回頁籤測試。視覺定位修正後，瀑布、風口及入口的實際渲染專項另行重跑 **1/1**。
- 既有回歸套件 **71/71**。包含素材載入與遲滯、存檔隔離、狗狗水域、倒樹 RPG 三種模式、導風角度、雨傘導流、排球、打地鼠、骰子及進場等單元與 Chromium 案例。
- 跨大陸檢查 **63/63**（活躍入口），JS 語法及 Git 白空格檢查通過。GitHub Actions 結果請見 PR 的 Checks。公開 HTTPS 試玩首頁亦以 Chromium 驗證開始冒險及走到古井劇情。
- 截圖來自 Chromium 桌面與手機橫向觸控模擬。部分畫面為可重複驗證而定位在指定場景，之後由遊戲原輸入、渲染或接觸判定進行。瀑布、醫療等畫面尚待使用者在自己的手機上確認閱讀與手感。

## 主觀驗收

1. 瀑布濕身看不看得清楚，傘頂水花是否貼合，神殿入口比例與落地感是否合適。
2. 井底的兩側火把、氦氣球破裂與氫氣事故，是否清楚傳達出不同後果。
3. 手機八張卡片是否好按，1-3 和 3-5 教學的實際操作要求是否一眼能理解。
4. 充氣放手後的氣球升起與入庫節奏是否自然。
