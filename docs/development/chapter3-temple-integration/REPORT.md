# Chapter 3-5 Temple Integration Test 1

施工基準 `eca0c75`，累積基準 `93e3c2d`。工程入口為 `rpg-dual-continent-test/`，第一大陸宇宙入口為 `rpg-continent1-universe/`。

## 施工前共用系統清點

| 功能 | 位置與沿用方式 |
| --- | --- |
| 鍵盤焦點與共用切換 | `assets/adventure/keyboard-weapon-switch.js`。保留 Tab 捕獲、失焦清除和小遊戲例外 |
| 武器與 HUD | 大陸入口的 `main.js` 內 `cycleWeapon`、`c2EquipTool`、`drawHUD`、`drawWeaponDogHud` |
| RPG 與星靈引導 | `rpgOpen`、`rpgSetButtonFocus`、`rpgSetTargetHighlight`、`rpgOnTreasureFound` |
| 尋寶與重要物品 | `dogScentTarget`、`updateDogNose`、`checkHiddenTreasure`、`openDiscoveryItemModal` |
| 第二大陸進度與結算 | `c34Start`、`c34Complete`、`c2SettleOnce`、`c2Flow`、`saveInventory` |
| 3-4 瀑布與雨傘 | `chapter3-water-runtime.js`、`chapter3-hero-water.js`、`chapter3-umbrella-diversion.js` |
| 3-5 場景與原型 | `chapter3-temple-entry.js`、`chapter3-temple.js` 及核准暫用素材，其既有關卡布局沿用 |
| 音效 | `sfxPlay`、`sfxLoop`、`sfxStopVoice`，保持既有 SFX 音量設定 |
| 知識筆記與載入穩定性 | 分別由 Draft PR #50 與素材載入獨立工程交付 |

## 批次狀態

| 批次 | 範圍 | 待完成或需 PM 確認 |
| --- | --- | --- |
| B｜跨大陸操作與 HUD | 共用循環清單、數字鍵與 Tab 焦點處理。保留 3-5 八格卡片與數量，兩大陸手機皆支援短按／長按。兩大陸 HUD 資源左移、HP 放大 45% | 實機主觀確認不同手機橫向比例的按鍵尺寸與 HUD 間距 |
| D｜3-4 過渡 | 角色保留轉身、眨眼與表情分層，瀑布原圖覆蓋小V，傘頂與兩側共用落水水花動畫。正常出發沿用製作／帶狗引導。神殿 Portal 接原 3-4 單次結算並延續陪伴 | 正式入口圖、神殿音樂交付後替換。開發快捷入口可略過出發條件，用於隔離水域測試 |
| E｜3-5 | 古井三段 RPG、沿用狗鼻、汪汪、尋寶碰撞、發現特效、重要物品展示。兩種氣瓶與瓶身保存、剩量與估算、手機攤販、星靈共同練習 | E-07 待 PR #50。氣體筆記保留內容、金色燈泡與世界座標供共用註冊。正式氣壓、充氣、美術和音效待輸入 |
| F｜爆炸與療養 | 同一輪保存 H／U 事故原因、扣除爆掉的氣球、氣體與消耗的圓氣球。13.5 秒階段含黑畫面提示，重整沿用原時間戳。期滿補滿 HP，可從入口重進或回家，重進不用重走 3-4 | 醫療室與入口回返先用暫用介面。綜合事故的 Sad 用 Confused 暫代。攤販交易保留付款，已用於交易的地面金幣會扣除重試時可再拾取的額度，未花掉的關卡金幣沿用重試規則。保底練習補給為測試版暫定策略，數量仍需關卡平衡驗收 |

- 儲存使用現有工作區背包的 `c2Flow().temple`，涵蓋氣瓶、氣量、氣球與事故。第二大陸 3-1 新一輪起點清空此區塊。星靈練習完成記錄沿用現有共用事件紀錄。
- 進入 3-5 後，教學供應的練習球與防卡關補給不當成一般冒險資源發放。火把幾何、古井、浮空控制與價格沿用基準。
- 首個暫用清單配方是現有氣壓 SVG、充氣用既有蓄力音、爆炸用既有爆裂與受傷音。場景音樂有介接點，待正式神殿曲交付。

## 美術音效接手清單

以下檔名與尺寸為交付建議，正式素材依美術流程驗收。畫面會縮放到 960×540 遊戲座標。

| 素材 | 建議檔案 | 尺寸／規格 |
| --- | --- | --- |
| 風之峽谷終點神殿入口 | `rpg-dual-continent-test/chapter3-temple-assets/temple-portal.webp` | 512×512 透明，地面錨點置底，保留既有終點碰撞位置 |
| 地下城及神殿視差 | `chapter3-temple-assets/temple-hall-{far,mid,near}.webp`、`temple-dungeon-{far,mid,near}.webp` | 每層 1920×1080，可平鋪或鏡像 |
| 夥伴與神獸石像 | `chapter3-temple-assets/statue-{bubble,curl,pompom,eric}.webp` | 建議 512×768 透明，各自獨立，底座對齊 |
| 攤販立繪及攤位 | `chapter3-temple-assets/vendor-portrait.webp`、`vendor-stall.webp` | 768×1024、768×512，透明 |
| 小V充氣、浮空 | `chapter3-temple-assets/hero-{inflate,float}-NN.webp` | 384×384，腳底錨點統一，每組 6–8 幀／12 fps；浮空可循環 |
| 氣壓表、氣瓶 | `chapter3-temple-assets/gauge-face.webp`、`gauge-needle.webp`、`tank_{H,He}.webp` | 錶面和指針拆層，透明 128×128，氣瓶 256×384 |
| 燃燒爆炸 | `chapter3-temple-assets/hydrogen-burst.webp` | 動態 WebP 960×540 或以 6–10 幀序列交付，0.85 秒內收束 |
| 專屬醫療室 | `chapter3-temple-assets/medical-room.webp` | 1920×1080，HUD／文字安全區置中 |
| RPG Sad 表情 | `assets/adventure/rpg/portraits/balloonv/balloonv_sad.webp` | 依現有立繪透明留白與腳底基準 |
| 氣體知識筆記 | `chapter3-temple-assets/gas-safety-note.webp` | 1600×1200，介接 PR #50 的收藏條目 |
| 正式音訊 | `assets/audio/bgm/chapter3_temple_bgm.mp3`、`assets/audio/sfx/chapter3/{inflate_loop,hydrogen_burst}.mp3` | BGM 無縫循環，充氣音可無縫重播且立即停止，氫氣爆炸音一次播放 |

`window.c35TempleMedia` 支援 Portal、醫療室、爆炸視覺與專用音訊 URL。場景、石像、攤位和動作則沿用 `chapter3-temple.js` 的素材表。正式音效有合作檔後才啟用。

## PM 主觀驗收

1. 第一大陸和 3-5 的右上手勢、卡片閱讀性、HUD 在橫向手機是否好操作。
2. 從 3-4 進神殿的節奏、古井 Shock／Happy／Confused 的演出、第一次充氣在綠區放開是否直覺。
3. 療養畫面、黑畫面提示、回到入口的節奏與情緒，以及本關補給是否留足練習空間。

## 工程證據

瀏覽器測試用實際鍵盤和模擬手機的觸控事件。指定的尋寶與火把處使用測試座標，方便重現。療養首輪等待真實 13.5 秒，重新整理校驗原截止時間。


### 本輪驗證紀錄

- 第一層：JavaScript 語法及補丁檢查通過，骰子與藏寶 13 項單元測試通過。
- 第二層：3-4 水域、狗狗游泳、倒樹峽谷、結算重開與完整走到神殿入口已跑回歸；新增定向案例檢查有狗／安排同行、只結算一次和狗狗延續。排球、打地鼠進出與沙盒存檔隔離已跑回歸。
- 3-5 定向試玩使用 Chromium 的實際鍵盤事件與 844×390 觸控模擬。尋寶／火把案例用指定座標重現，未用手機實機連打 3-4 到 3-5。截圖為暫用版。
- 仍待驗證：整輪從頭挑戰的資源公平性、所有氣瓶補充邊界、完整火把區通關及正式素材音畫。試玩站入口可用 HTTP 取得，執行環境瀏覽器連外回傳空回應，執行測試在本地同版程式完成。

## 素材載入穩定性 Release 1 交接

- 此整合以 3-5 工程原提交 `9f15b651170b78d88982677aba64fd003da43548` 為第一父提交，接收正式素材載入基準 `ea040b5dc3908482ef5eaa6376d3de57561292ee`。
- 兩大陸入口導入共同的素材排程、逐檔重試及版本快取。保留 3-5 的關卡轉場、氣瓶與充氣、醫療、帶狗條件、觸控選單和鍵盤焦點邏輯。
- 固定試玩以 PR #52 最新提交的完整 SHA 取代下列路徑中的 `<commit>`。測試入口需使用訪客沙盒。
  `https://rawcdn.githack.com/vashyang1120/balloon-v-rush/<commit>/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5`
- 既有神殿正式圖檔及神殿專屬 BGM 的接線維持原狀。正式素材交付後仍須在 3-4 → 3-5 轉場驗收。
