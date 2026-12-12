# Temple Integration Test 3 · Revision 9 Batch A

施工基準 `96d9751b22341b515e29741867789e45a794a3a8`，工程分支 `test/ch3-5-integration`。固定試玩網址、交付 SHA、QA 入口及 GitHub Actions 結果見 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。

## 地面路線與機關

| 驗收項目 | 實作及驗證 |
| --- | --- |
| 神殿地面 | 地圖長度 6520 世界單位。正常從 x=130 出發，跳過 x=1227–1343 古井，在 x=2520 用小狗找到 A16，再搭台上 y=265、沿兩階落地、開石門並在 x=6370 完成 3-5 結算。 |
| A43 V1 | 在 x=3100、x=3360、x=3600 與 x=4700 設置敲擊機關。命中採用共用氣球槌的攻擊範圍與耐用度。已測使用氣球劍無效、氣球槌命中生效並扣 1 點，啟動時顯示商定的壓板、發光、撞擊素材並用共用槌擊音效。 |
| A44 V1 | 台長 300 世界單位，x=3200–3500，停靠線 y=470、265。平台以 (1086,145) 站立錨點配置，小V與小狗自然跟隨。實際上升、下降、再次上升並走到上層。原尺寸上下軌道的兩處接縫逐列 RGBA 比對相同。 |
| A45 V1 | x=4910。正式門框、活動門板與發光分層。上升 729 素材像素，與素材版面同一比例換算可通過的高度及碰撞寬度。已走到閉門邊界、用槌擊升門、正常走到門後。門與浮台屬本趟機關狀態，重玩會復位。 |
| 地下分支 | 保留落井、古井升空回地面及最終天井雙走法。古井計畫第 3 頁文字為「每處火把會弄破1顆氣球。」，藍色氦氣球圖示與現實安全提醒均保留。 |
| 知識筆記 | 地面 x=2520、地下 x=1630 共用 `c35-gas-note` 收藏及小狗尋寶。Boss 弱點筆記保留在地面 (5610,420)、地下 (5230,207)，正式內容、素材及收藏接入待核定。 |
| 預留區 | x=5100–5600 石造機關守衛區，x≈5900–6100 Eric 右護法及祭壇，x=6370 是地面 3-6 銜接與本關結算點。 |

## 九尊正式配置

| 編號 | 角色／拆件 | 世界 x |
| --- | --- | ---: |
| — | 蓬蓬 A36 V2 · 左護法 | 248 |
| 1 | `temple_companion_statue_legacy_01.webp` | 692 |
| 2 | `temple_companion_statue_legacy_02.webp` | 1105 |
| 3 | `temple_companion_statue_legacy_03.webp` | 1500 |
| 4 | `temple_companion_statue_legacy_04.webp` | 1940 |
| 5 | `temple_companion_statue_legacy_05.webp` | 2820 |
| 6 | 泡泡姐姐 · `companion-bubble.webp` | 5210 |
| 7 | 氣球小捲 · `companion-curl.webp` | 5520 |
| — | Eric A37 V3 · 右護法 | 5900 |

既有五尊沿用 Batch B 的原圖左右編號。人物拆件維持各一份，移動第 4～7 尊及 Eric。沿用 A42 V1 暖砂岩、石龕、光、橫樑及遠景拱廊，並以 A17 V2 銜接新增地面與階梯。

## 正式美術與工程檔

| 素材 | 用途及檔名 |
| --- | --- |
| A43 V1 | `mechanisms/temple_strike_{base,disc_idle,disc_pressed,disc_active,activation_glow,impact_fx}_v1.png` |
| A44 V1 | `mechanisms/temple_lift_{platform,rail_top,rail_middle,rail_bottom,activation_glow}_v1.png` |
| A45 V1 | `mechanisms/temple_gate_{frame,panel,activation_glow}_v1.png` |
| A16 V2、A17 V2 | `temple_gas_note_art_a16_v2.webp`、`temple_ground_center_seamless_v2.png` |
| A36 V2、A37 V3、A42 V1 | 既有 `hall/` 正式護法與背景模組。 |
| A46 V2、A47 V2、A51 V1 | `batch-b/` 內含聖甲蟲單體、石劍待機、石劍與石槌、能量光、石屑、寄生 HUD 圖示。到石門後以背景優先序載入，已驗證解碼。A48 V1 沿用既有事故管線。 |

A43～A45 原始 PNG 與 manifest 位於 `rpg-dual-continent-test/chapter3-temple-assets/mechanisms/`。A45 V1 版本及獨立檔案已與 [總 PM 美術清冊](https://github.com/vashyang1120/balloon-v-rush/blob/docs/pm-handover-2026-12-04/docs/project-management/ART-ASSET-REGISTER.md) 核對。

機關座標、碰撞及繪製位於 `chapter3-temple-surface.js`，正式運行與共用冒險規則接入在 `chapter3-temple.js`。場景擴充在 `chapter3-temple-hall.js`，井牌文字在 `chapter3-temple-guide.js`。入口及 QA 在 `chapter3-temple-entry.js`、`qa-test-tool.js`，並更新 `index.html`、`main.js` 與跨大陸同步清冊的版本。測試位於 `tests/chapter3-temple-rev2.test.cjs`、`tests/chapter3-temple-rev61.browser.cjs`。

## 實際遊戲證據

- [地面完整路線配置圖](evidence-rev9-batch-a/surface-map.webp)
- [桌面從入口至結算的連續遊戲錄影](evidence-rev9-batch-a/surface-playthrough.mp4)
- [敲擊、升降、石門與結算畫面](evidence-rev9-batch-a/mechanisms-in-game.webp)
- [手機橫向、平板、地面筆記與井牌截圖](evidence-rev9-batch-a/devices-and-note.webp)
- [入口、蓬蓬與東端 Eric](evidence-rev9-batch-a/guardians-and-altar.webp)

## 測試及 Batch B 接續

- 地面桌面全流程、手機觸控換槌與升降、平板 QA 四個入口以及窄高手機井牌通過。真實硬體待製作人試玩。
- 本地規則與素材載入規則 33/33，跨大陸同步 66/66。舊結算單元測試在 Revision 8 缺現行面板的 DOM 假資料，已接到共用結算介面後通過。地面測試初次發現 QA 槌未與背包同步，已修正。後續測試改用實際按住觸控及移動至結算線，並完整重跑。最新瀏覽器回歸與 CI 結果追記於 Draft PR。
- 石造機關守衛、聖甲蟲、寄生的完整 AI 與解法，祭壇機關、天井擴展和 3-6 戰鬥待後續核定。守衛本批載入 V2 合格部件，V2.1 修正動畫及關節的驗收尚未納入本批。祭壇槽位沿用 A42 場景，不註冊永久召喚。
- 固定試玩進度沿用訪客沙盒。完整地面 QA 入口提供標準氣球槌，走正常跨關卡流程則沿用玩家實際製作及裝備狀態。
