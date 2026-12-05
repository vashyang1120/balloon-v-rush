# Temple Integration Test 3 Revision 1 施工報告

《氣球小V：派對島大作戰》Adventure v0.4.13。接手基準 `98beb84a656dad7d4d8ca2f78db3f8cec3fb5c8f`，工程提交 `532d9bb662d84251dc5dde0876281057d2489593`。測試分支為 `test/ch3-5-integration`，由 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 送交總 PM 審核與小V實機驗收。

- [3-5 神殿遺跡固定提交試玩](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/532d9bb662d84251dc5dde0876281057d2489593/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5)
- [3-4 通往神殿固定提交試玩](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/532d9bb662d84251dc5dde0876281057d2489593/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-4)

已從公開固定網址按「開始冒險」進入 3-5。首次開啟若出現來源提示，可按「Open the page」。

## 正式素材與修改範圍

四個 PNG 位於 `rpg-dual-continent-test/chapter3-temple-assets/`。實作集中在 3-5 進場載入、遊戲內渲染、音效及快取版本。攤販的價格、批量、持有量和浮力沿用 Test 3，介面維持神祕商品設定。古井受熱點、氫氦事故後果和療養流程沿用原規則。工程保留在草稿分支，等待實機驗收。

| 美術 | 檔名 | 整合結果 |
| --- | --- | --- |
| ART-A12 Revision 1 | `item_mystery_floating_balloon.png` | 等比縮圖，統一商店商品、攤位展示、裝備卡、HUD 與實際浮空效果。每份 10 顆，5 金幣。 |
| ART-A13 | `temple_wall_torch.png` | 等比縮圖，替換古井兩側及地下具熱判定的火把本體，井壁方向以鏡像處理。 |
| ART-A14 | `temple_torch_flame_sheet.png` | 原始 1536×1024 RGBA，3×2 格，512×512／格，9 FPS。以格內 (256,442) 對準火盆，獨立圖層。地下各火把錯開起始格，受熱取各格火焰本體邊界，排除光暈。古井保有兩個既有熱接觸點。 |
| ART-A15 | `temple_ground_fire_sheet.png` | 原始 2172×724 RGBA，3×2 格，724×362／格，9 FPS。以格內中心及 y=311 對準原傷害線 y=491。地火保留原水平傷害範圍、扣血 1 HP 和安全回復點，光暈僅參與顯示。 |

新美術走既有 `AdventureAssetLoader`，兩份火焰圖都通過首次 HTTP 503 後的自動重試測試。快取採固定提交版本。

## 音量與播放事件

六個音檔位於 `assets/audio/sfx/chapter3/temple/`，接入既有 Web Audio 載入、解碼、音量和靜音。BGM 使用原本音量設定。音檔轉為 44.1 kHz 單聲道 96 kbps MP3，依各軌適度裁切、壓縮、正規化、限幅。以下輸出為 MP3 解碼後的 RMS／樣本峰值 dBFS。

| 音檔 | 原始平均 | 輸出平均／峰值 | 遊戲相對增益 | 驗收結果 |
| --- | ---: | ---: | ---: | --- |
| `sfx_gas_inflate_loop.mp3` | −20.5 | −18.3／−4.4 | 0.72 | 按住循環，放開、過量、失焦會停。充氣完成與氣量耗盡也走同一結束路徑。 |
| `sfx_hydrogen_explosion.mp3` | −12.0 | −17.4／−6.1 | 0.72 | 接既有事故事件。最短間隔 350 ms，同時至多一個爆炸聲源。 |
| `sfx_well_trap_break.mp3` | −28.0 | −23.9／−4.8 | 0.82 | 井蓋首次踩破播放。原峰值為 0 dBFS，先壓縮再正規化與限制峰值。 |
| `sfx_hay_landing.mp3` | −20.4 | −21.4／−7.8 | 0.82 | 接觸井底乾草播放。 |
| `sfx_torch_fire_loop.mp3` | −33.6 | −27.4／−9.0 | 最高 0.32 | 取錄音 26–38.25 秒並用 250 ms 交叉淡化，成品約 12 秒。火把與地火共用一個循環，以最近火源距離衰減，暫停或遠離時停止。 |
| `sfx_xiaov_falling_scream.mp3` | −23.0 | −19.4／−8.7 | 0.80 | 長墜落開始時播，接觸乾草時停。一般跳躍無此聲。 |

六軌解碼與事件通過 Chromium 測試。手機喇叭和耳機上的相對聽感待實機驗收。

## 瀏覽器畫面與動畫

- 火把本體、獨立火焰及井壁鏡像。[古井](evidence-test-3-revision-1/01-well-torches.webp) · [地下神殿](evidence-test-3-revision-1/05-underground-torch.webp)
- 金色鋁膜氣球。[商店](evidence-test-3-revision-1/02-mystery-balloon-shop.webp) · [裝備](evidence-test-3-revision-1/03-mystery-balloon-equipment.webp) · [浮空](evidence-test-3-revision-1/04-mystery-balloon-flight.webp)
- 兩段地火傷害都使用實際遊戲判定。第一段 y=490 時為 3 HP，y=491 時剩 2 HP 並回到 x=2810。第二段同樣扣 1 HP 並回到 x=3070。證據由 Chromium 執行同版遊戲，以測試定位擷取。[六格遊戲動畫](evidence-test-3-revision-1/08-ground-fire-animation.gif) · [接觸前](evidence-test-3-revision-1/06-ground-fire-before.webp) · [接觸後](evidence-test-3-revision-1/07-ground-fire-after.webp)

## 測試結果

| 項目 | 結果 |
| --- | --- |
| 既有神殿與操作定向 | 最終程式重跑 **17/17**。涵蓋鍵盤、橫向觸控、通過 3-4 入口、療養重載、古井受熱、氣瓶、攤販、1-3 共用教學及裝備。 |
| 本輪新增素材及音效 | **1/1**。含兩份火焰重試、兩段地火碰撞、火焰共用聲源、6 個不同初始火把影格、素材解碼、6 種音效及音量控制。 |
| 跨大陸同步 | **63/63** 活躍檢查。 |
| 既有回歸 | [前版報告](REPORT-TEST-3.md)記錄 **71/71**，未列出完整執行命令。這輪擴大套件為 **91/108**，17 項未過（含 4 個隨子項失敗的父測試）。 |
| 工程提交 GitHub Actions | **3/3**。[跨大陸同步 #33](https://github.com/vashyang1120/balloon-v-rush/actions/runs/46897357698) · [第一大陸稱號 #43](https://github.com/vashyang1120/balloon-v-rush/actions/runs/46897357660) · [冒險入口穩定性 #78](https://github.com/vashyang1120/balloon-v-rush/actions/runs/46897357643)。 |

本地擴大回歸未過案涵蓋骰子平局音畫時間、3-4 狗狗水域鍵盤、3-4 從製作到結算、早期雨傘復原、3-2 風刃生命週期，以及冒險入口測試中的 Chromium 程序崩潰。另跑的舊版 3-4 比對在接手基準及本版均因既有 3-4 入口圖預載請求而失敗。3-4 狗狗水域及兩個長流程也在基準重跑時未全數通過。

## 3-5 氣球知識筆記

已核對 [Draft PR #50](https://github.com/vashyang1120/balloon-v-rush/pull/50) 的 `04ba838f8c842c84188ff29f9a603781914b6d6f`，其共用 `assets/adventure/adventure-notes.js` 涵蓋永久收藏與閱讀，已有通用燈泡拾取圖及 3-4 正式筆記圖，登錄項目為橘子王弱點及 3-4 拋體運動。3-5 保留 `c35-gas-note` 文案及井底至攤販間的 (1630,420) 座標。ART-A16 仍待文字與注音定稿及工程交付。拾取驗收尚依賴獲准接入 #50 共用系統及正式 ART-A16，之後須驗證首次拾取、閱讀、回小V之家、重玩與重整。

## 中文實機驗收清單

1. 首次踩破井蓋、長墜落、落到乾草，確認三段音效順序。已開井口再落時，確認只有墜落與落地聲。
2. 在古井與地下查看火焰底部、鏡像及錯開動畫。接近、遠離、暫停或離開時確認共享火焰音量。
3. 實走兩處地火坑，確認光暈及邊緣不扣血、接觸原傷害線扣 1 HP 並回到安全位置。
4. 攤販買一份空飄氣球，核對 5 金幣／10 顆，查看商店、裝備卡、HUD 與持球浮空。
5. 用鍵盤與手機觸控測短按放開、綠區完成、過量破裂、暫停和切頁，確認充氣聲及時停止。
6. 確認氦氣球碰火把破一顆，氫氣事故觸發一聲爆炸與既有療養流程。分別用手機喇叭與耳機聽 BGM 和音效是否清楚。
