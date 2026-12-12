# Temple Integration Test 3 · Revision 8

工程基準 `57ee2b899146ed3417d8b80114862706b67ae6f3`，工程分支 `test/ch3-5-integration`。[Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 記載完整交付 SHA、固定試玩、QA 入口與 CI。

## 施工及回歸

| 項目 | 實作與驗證 |
| --- | --- |
| R8-01 古井告示牌 | 第二頁採正式紅氫、藍氦、金色星形圖示與大字 10／12／10，金星數值取自共用無障礙門檻。用桌面、平板及窄高手機橫向確認三個圖示載入、頁內免捲動、計算機結果和上一頁／下一頁保存算式。正常從攤販補給後充 14 顆氦，兩處火把各破一顆，以 12 顆返地。 |
| R8-02 金幣及共用圖示 | 地下普通金幣呼叫共用 `drawCoin`，直接沿用 `coin_gold.png`、定位、尺寸、淡金外光及共用備援。實際在 1-3、3-2、3-5 擷取渲染圖示，並以隱去載入結果確認同一備援實際繪出。3-5 正常走過金幣，驗證本關待結算餘額增加。既有 HUD、商店資源列、愛心、圓球、260、旗幟、發現寶箱採同一套正式圖示入口。專用氣瓶及空飄球沿用神殿素材。 |
| R8-03 探索動線 | X=1050 正常落井，往西取得氦氣瓶，再往東找氫氣瓶、A16、補給，跨三牆、兩段地火、東側火把與懸空平台至出口。在中段 x=3550–3910 實際踩上安全地面後保存安全位置，玩家可自行選擇避火方式。完整錄影包含正常充氣、移動及結算。 |
| R8-04 攤販回歸 | 用遊戲介面確認首次及回訪、A31／A31B／A32 BGM 與圖片切換、開關商店。逐商品購買後金幣扣除 5／2／1／30，庫存分別增加金星 10、圓球 3、兩種氣瓶各 102 充氣單位。氫事故未偽裝、金星事故後停賣於事故測試核對。 |
| R8-05 A16 與尋寶 | 正常帶狗落地後取得兩瓶與 ART-A16 V2，播放原有尋寶與閱讀流程。確認可從冒險筆記重新閱讀，重整後回地下城不重授。維持同一收藏 ID 與預留的地面槽位。Boss 弱點筆記地下槽保留於 x=5230、y=207，地面槽待 Revision 9 位置定案，本批未註冊收藏鍵或新增內容。 |
| R8-06 地形與火焰 | 保留 A17 V2 地面，A08 懸空石台與 A39 地火兩側坡緣及安全平台各按用途繪製。正常落地與飛越通過。另實際進地火確認扣血並回到 x=2810 支撐地面，再用氫氣球碰第一支壁掛火把觸發事故。正常探索錄影呈現氦氣穿過火把並失去氣球。 |
| R8-07 雙路線與天井 | 地面跳過古井、正常踩破乾草及氦氣回程均測。最終出口位於東端 x=5000–5410，和古井分開，四座 A08 交錯平台分別為 y=413／357／301／245。桌面逐段跳上去，以及手機雙指操作由底部浮空至最高平台後落腳，均走到 x=5290 完成原本的 3-5 結算。共用結算面板明示此處是後續 3-6 銜接點，可重玩或回小V之家。 |

## 關卡畫面及證據

- [地下城配置圖](evidence-rev8/dungeon-route.webp) · [各區實際遊戲畫面](evidence-rev8/dungeon-sections.webp)
- [從大廳到天井的正常探索，有聲連續錄影](evidence-rev8/normal-exploration.mp4)
- [出口逐段跳躍](evidence-rev8/exit-jump.mp4) · [出口手機雙指浮空](evidence-rev8/exit-float.mp4) · [出口畫面](evidence-rev8/exit-shaft.webp)
- [1-3、3-2、3-5 金幣對照](evidence-rev8/coin-comparison.webp) · [新版古井告示牌三種尺寸](evidence-rev8/well-guide.webp)

## 美術使用清冊

場景相對目錄為 `rpg-dual-continent-test/chapter3-temple-assets/`。

| 素材 | 正式來源及位置 |
| --- | --- |
| 共用金幣、普通氣球、生命與旗幟 | `assets/adventure/items/coin_gold.png` 由 `drawCoin` 載入及繪製。其他共用資源、愛心及旗幟使用 `drawHUD`、`h2CoinBar`、`h2Icon` 或 `drawAdventureItemIcon`，出口旗設於最高平台。 |
| 古井圖解三種球與 A29 告示 | `balloon_hydrogen_red.webp`、`balloon_helium_blue.webp`、`item_mystery_floating_balloon.png`。地面互動點沿用 `temple_notice_board.webp`。 |
| A08 與 ART-A17 V2 | `sandstone-platform.webp` 為一般懸空石台和天井四階。 `temple_ground_center_seamless_v2.png` 繪製普通地面與古井兩翼。 |
| ART-A38／A39／A40 | 支柱 `temple_wall_{top,middle,bottom}_v1.webp`、練習柱 `temple_wall_training_pillar_v1.webp`、地火坑及安全平台 `temple_fire_pit_{left,middle,right,safe_platform}_v1.webp`、低天花板 `temple_ceiling_{left,middle,right}_v1.webp`。 |
| 火把、坑火及井口 | `temple_wall_torch.png`、`temple_torch_flame_sheet.png`、`temple_ground_fire_sheet.png`、`temple_well_entrance_integrated_v2.png`、`well-hay-cover.webp` 及既有井壁。 |
| 尋寶與攤販 | ART-A16 V2 `temple_gas_note_art_a16_v2.webp`、正式 `tank_H.webp`／`tank_He.webp`、共用小狗尋寶演出，及既有 A31 V2 normal、A31B V1 concerned、A32 V1 disguised、攤位及 `bgm_mysterious_merchant.mp3`。 |

### 待總 PM 安排的美術

- 若 3-6 銜接需要專屬出口天井遠景，建議交 **820×940 RGBA PNG**，在 410×470 世界區域使用。用途為上方天光、開口和兩側岩壁的專用背景。遊戲測試版已可用 A38 石側柱與現有光層走完整路線。
- 待 3-6 場景定案後，若需要前景轉場門框，建議 **484×240 RGBA PNG**，中央留透明開口供角色通過，基準為上端平台 y=245 的落腳線。本批出口以既有旗幟表示可到達。
- Boss 弱點筆記的正式內容與素材待核可。製作規格可沿用 A16 的 **1448 px 寬 PNG 主圖**與共用閱讀器，兩路均使用同一收藏鍵。地面取得點留待 Revision 9。

## 修改檔案與測試紀錄

- `chapter3-temple.js` 新增獨立天井、四座平台、共享金幣呼叫、雙路筆記槽位與出口結算，更新地下城安全位置和 QA 場景。
- `chapter3-temple-guide.js`／`chapter3-temple.css` 更新三球圖解、響應式排列與天井結算標題。
- `chapter3-temple-entry.js`、`qa-test-tool.js`、`index.html`、`main.js` 及 `docs/development/cross-continent-sync/manifest.json` 更新 Revision 8 載入標籤和測試快捷。第一、第二大陸正式規則沒有改動。
- `tests/chapter3-temple-rev61.browser.cjs` 增加完整探索、出口跳躍與浮空、QA 入口、地火與第一火把、商品價格與庫存檢查。
- 本地規則 52/52，跨大陸同步 66/66，1-3 教學 4/4，3-4 入口結算 1/1。既有 3-4 長流程與神殿舊測試 BGM 逾時維持追蹤。
- 首次完整探索跳到結算時，舊通用介面直接跳回小V之家，且測試等候結算線之後的位置而逾時。改用既有結算面板保留天井交接標題、按實際結算線判定，重跑通過。首次火把測試在受傷閃爍時換裝，等候爆炸逾時，改按正常換裝條件再操作，重跑通過。
- 保留 R7-B03～B06 至 Revision 9。桌面、手機及平板測試採 Chromium 裝置模擬，實機操作仍待製作人驗收。
