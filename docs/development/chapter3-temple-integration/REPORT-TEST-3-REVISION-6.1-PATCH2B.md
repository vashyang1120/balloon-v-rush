# Temple Integration Test 3 · Revision 6.1 Patch 2B

基準 `7900dc4f0b463a255c8ede53519d2096d561b9d2`，同一分支 `test/ch3-5-integration`。交付 SHA、試玩及 CI 見 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。[Patch 2A 固定試玩](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/7900dc4f0b463a255c8ede53519d2096d561b9d2/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5) 保留供獨立驗收。

## B1｜ART-A16 V2 小狗尋寶

- 氣體知識筆記與既有氣瓶共用神殿的尋寶候選清單，沿用共用的 `updateDogNose`、`rpgCheckDogTreasure`、`drawHiddenTreasure` 與 `checkHiddenTreasure`。距離亮度、寶物浮現、碰撞、`secretDiscovered` 音效及取得上飄都由共用流程處理。取得後採共用 RPG 發現格式與 A16 V2 閱讀器，沒有金幣或一般寶箱獎勵。
- [Draft PR #50](https://github.com/vashyang1120/balloon-v-rush/pull/50) 的 `04ba838f` 尚未合併。3-5 入口限縮接入其共用 `AdvNotes` 模組、同一個 `balloonVAdventureHome__notesV1` 玩家存檔及小V之家閱讀介面，僅註冊神殿這筆 `c35-gas-note`。西側地下城舊的公開互動點已移除，上一版確實讀過的旗標可同鍵遷移。共用的其他筆記配置不隨這次試玩啟用。
- 地面路線保留同一份筆記的定位欄位，等地面場景重組再指定座標。走過井口不寫入取得或錯過標記。
- 從 3-5 起點走入井口、跟狗鼻提示接近、取得後閱讀，再從小V之家的正式「冒險筆記」按鈕重開。重整與再下井後比對同一筆收藏時間與來源，沒有重發。第一大陸以 2-3 既有測試定位，之後用正常鍵盤輸入接近並取得。
- [第一大陸／3-5 的尋寶並排](evidence-rev6.1-patch2b/treasure-continents.webp) · [取得及冒險筆記閱讀](evidence-rev6.1-patch2b/a16-reading.webp) · [小狗尋寶連續影片](evidence-rev6.1-patch2b/dog-treasure.mp4)

## B2｜A35 V1 與正式氣球圖檔

- 保留 A35 V1 的正式抓握點、紅氫／藍氦及正式金星鋁箔圖檔。圓球、星形各自配置 1～6 顆的結口位置和前後順序。繩線由圖檔實際結口以短曲線匯到手中，經過前方球體的部分由球體遮住。
- 1～6 顆以同一個遊戲 Canvas 渲染器拍攝 18 種組合，低於起飛門檻的組合是測試取景。正常遊戲另外取得 17 顆氦氣球，依序經火把減為 16、15 顆並返回地面，以及正常商店取得 40 顆金星氣球後實際浮空。畫面最多六顆，HUD 沿用實際數量；浮力、時間、庫存及消耗規則沿用基準。
- [紅氫 1～6](evidence-rev6.1-patch2b/balloon-H-1-to-6.webp) · [藍氦 1～6](evidence-rev6.1-patch2b/balloon-He-1-to-6.webp) · [金星 1～6](evidence-rev6.1-patch2b/balloon-U-1-to-6.webp) · [16／15／40 顆實際浮空](evidence-rev6.1-patch2b/actual-flight-counts.webp) · [左右移動轉向影片](evidence-rev6.1-patch2b/balloon-steering.mp4) · [氦氣球火把損耗影片](evidence-rev6.1-patch2b/helium-torch-loss.mp4)
- 上一版實拍參考為製作人提供的金白氣球束，已與正式氣球畫面並排交付。原始手繪圖檔未取得，位置依製作人本次指定的上 1／中 2／下 3 實作。

## 回歸與待驗

- 本地規則 7/7、活躍跨大陸同步 66/66。正常踩井與跳井、2A QA 套用與購買充氣、兩種小狗圖層、3 種入口隔離均已複驗。實體手機與平板仍由總 PM 試玩。
- 2A 既有未通過的歷史回歸仍見其報告。新鮮測試的先後狀態、補跑結果及 CI 見 PR 頂端。
