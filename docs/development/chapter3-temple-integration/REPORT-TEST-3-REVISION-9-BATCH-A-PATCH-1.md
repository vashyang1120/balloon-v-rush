# Temple Integration Test 3 · Revision 9 Batch A Patch 1

施工基準 `23690e3cfcf0aa3d6d3ebb50e61f3313793ec336`，分支 `test/ch3-5-integration`。最新交付提交、固定試玩與 CI 見 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。

## R9A-01 人物石像

石龕中線與承托面由 A42 V1 原件標定。每尊石像採本體站姿與獨立底座落點，等比繪製在既有石龕內。座標是素材像素，原點在圖檔左上角。世界 X 是既有石龕配置點。

| 石像 | 世界 X | 石龕中線／承托面 | 石像本體／底座錨點 |
| --- | ---: | --- | --- |
| 人物 1 | 692 | (123,577) | (121,365) |
| 人物 2 | 1105 | (122,577) | (82,354) |
| 人物 3 | 1500 | (120,575) | (143,373) |
| 人物 4 | 1940 | (121,577) | (70,357) |
| 人物 5 | 2820 | (120,576) | (104,366) |
| 泡泡姐姐 | 5210 | (124,579) | (204,750) |
| 氣球小捲 | 5520 | (122,577) | (127,750) |

以同一鏡位擷取修正前後遊戲畫面，青線標示石龕，粉線標示石像本體及底座。蓬蓬與 Eric 區域的同鏡位像素比對一致。

[七尊人物實際遊戲畫面](evidence-rev9-batch-a-patch1/statues-in-game.webp) · [前後對照及定位線](evidence-rev9-batch-a-patch1/statue-alignment-before-after.webp)

## R9A-02 地表端件

[ART-A17 V2 整合提交](https://github.com/vashyang1120/balloon-v-rush/commit/40ae94cb547bd9f9ce3e59a8f0000919dde5141f) 與 [Revision 4 井口拼接紀錄](REPORT-TEST-3-REVISION-4.md) 只含正式中央地板與井口石翼。原始交件、三連磚驗證圖及相關提交中均未找到 A17 V2 正式左右端件。正式中央地板 `temple_ground_center_seamless_v2.png` 為 1448×520 RGBA，原始檔與工程檔 SHA-256 同為 `f489d7c6dd63c1ae43316f59eb7a47a00cb915afd840825528111469e104c7d2`。有效石面 y=44～465，左右拼接邊界逐像素一致。

Patch 1 將舊 `sandstone-cliff.webp` 移出神殿地面端部繪製。A17 V2 以既有 110/422 等比平鋪，於碰撞邊界垂直裁切。畫面使用方形切面等待正式端件。檢查井口兩翼、升降平台兩側、上層、東側兩階及接地。A44 V1 保留獨立繪製，落腳基準沿用 y=470、265、329、392，古井接縫相位及地下 A39 保留。

正式端件補件建議各 320×520 RGBA。左端件右緣接 A17 V2 的 x=0，右端件左緣接 A17 V2 的 x=1447。兩件沿用 y=44 的可走頂面及 y=466 的可見底緣，接合列連續延伸頂面透視、藍綠飾帶和石磚。對外的收口形狀由美術定案。驗收時需同時對照中央地板、A44 並排與兩段短階梯。

[地表斷點、升降平台和階梯前後對照](evidence-rev9-batch-a-patch1/floor-before-after.webp)

## R9A-03 秘笈、氣球槌與存檔

普通直達網址原先跳過專用測試包初始化，直接讀取剛啟動的訪客預設背包。地面 QA 隨後另補槌子數量，未與秘笈同步。Patch 1 改由既有累計資源及正式裝備初始化接手。普通直達測試包的材料採既定 3-1 開局基準，已完成前置關卡的測試秘笈及武器隨包建立，初始槌子為一把、耐久 6/6。製作使用既有 1 條 260 與 2 顆圓球的配方。

普通直達與 QA 使用不同具名訪客背包 `3-5` 和 `3-5-qa`。重新載入保留已製作數量、材料及耐久，地面 QA 仍回到捷徑起點。首次建立普通直達包時，舊的訪客開發存檔可轉入神殿已有進度。連續冒險從 3-4 進場沿用原背包，沒有槌子時仍可使用已學會的秘笈製作。既有劇情是由 1-2b 尋寶取得秘笈、1-3 操作教學，跨大陸驗證沿用該流程。

[普通入口背包與秘笈](evidence-rev9-batch-a-patch1/ordinary-inventory-and-recipe.webp) · [普通機關及觸控 QA 畫面](evidence-rev9-batch-a-patch1/mechanisms-and-touch.webp) · [普通入口連續實玩影片](evidence-rev9-batch-a-patch1/ordinary-playthrough.mp4)

## 修改範圍與驗證

- `chapter3-temple-hall.js` 石龕與底座定位資料。 `chapter3-temple.js` 地表繪製、正式裝備與 QA 繼承。 `chapter3-temple-entry.js` 初始化和入口隔離。 `main.js` 既有測試包支援神殿。以上皆位於 `rpg-dual-continent-test/`。
- `rpg-dual-continent-test/index.html` 和 `docs/development/cross-continent-sync/manifest.json` 更新版本與快取標籤。
- `rpg-dual-continent-test/tests/chapter3-temple-rev61.browser.cjs` 擴充普通入口、快捷入口與重載回歸。 `rpg-dual-continent-test/tests/chapter3-temple-integration.browser.cjs` 驗證正常 3-4 → 3-5 保留秘笈與零把時製作。 `tests/entry-reliability.browser.cjs` 額外核對正常 2-4 → 3-1 秘笈。
- 普通地面用鍵盤與實際介面檢查背包、秘笈、製作成本、切換武器、劍擊不觸發、槌擊啟動並扣耐久、升降與雙角色承載、石門阻擋與通過、3-5 結算。影片從訪客開始畫面連續錄至結算。
- 手機 QA 驗證氣球槌、觸控、升降、小狗同行、耐久和重載。平板驗證四個其他地面快捷，窄高手機驗證古井告示。回歸與 CI 的最終結果見 PR。
- 待辦為 A17 V2 正式端件補件、總 PM 審查及製作人實機驗收。Batch B 仍暫停。
