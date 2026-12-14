# Temple Integration Test 3 · Revision 7 Batch B

工程基準 `8da421da80fa6c50cb60465990e77e69bbdac96d`，分支 `test/ch3-5-integration`。[Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 記載本批最新完整 SHA、固定試玩、QA 快捷及 GitHub Actions。工程核對總 PM 分支 `docs/pm-handover-2026-12-04` 的 `c12db334f58a2c7d4a067b438dca88d0bdd4db9b`，並採後續補充的七尊人物加兩座護法。

## R7-B01｜浮空升力

R7-A07 的低升力可用舊數值重現。五顆大小 .9 的氦氣球為 45 點，只能升到 131 世界單位。綠區改用單顆標準升力後，同一批為 50 點，高度 140，可跨越第一牆 135。起飛、可達高度、飛行時間、練習牆及古井採 `chapter3-temple-flight.js` 的同一升力總和。

存檔仍保留各顆的 `charge / 34` 視覺尺寸、氣瓶餘量與圓氣球消耗紀錄。讀取升力時以既有比率判斷綠區或橘區，舊球直接套用新版規則。實測重整前後五顆球的原尺寸、升力、庫存及圓氣球餘量一致。橘區沿原比例增加升力。藍區無有效成品，紅區到 53 即爆。量表顯示和充氣速度沿用原版。

| 測試 | 已驗證 |
| --- | --- |
| 正常充氣 | 自原場景取得氦氣瓶、領取攤販練習補給後逐顆充氣。五次釋放為 24.01／28.028／34／38.038／43.758，各為 10 點。橘區正常釋放另實測 44.5，大小與升力倍率約 1.309。 |
| 模擬手機橫向 | 用同一束五顆正常充出的氦氣球，從牆前 110／65／13 個世界單位測試同步按住浮空與方向、先垂直再橫移、貼近牆再上升，均越過第一牆並落地。 |
| 起飛與三牆 | 氫 3、氦 4、金星 3 起飛，少一顆不啟動。三牆氫 4／6／8、氦 5／7／10，各案少一顆標準氣球均受阻。 |
| 古井 | 在測試環境單獨停用火把，12 顆標準氦抵達出口。經正常領取補給與逐顆充氣，14 顆實際碰兩處火把後成為 13、12 顆並出井。氫氣與金星均走正常碰火流程，觸發原有事故。 |
| QA 與庫存 | 三牆與古井快捷入口到達指定世界位置。QA 資源、背包與實際購買與充氣同步。 |

[手機觸控錄影](evidence-rev7-batch-b/batch-b-mobile-five-helium.mp4) · [三種起飛位置](evidence-rev7-batch-b/mobile-helium.webp) · [井口與兩條路線](evidence-rev7-batch-b/well-routes.webp)

## R7-B02｜神殿大廳

依 A41 V3 的關係從左至右配置蓬蓬、井前兩尊、古井、井後五尊及 Eric。大廳基底用稍慢視差滾動，牆面與橫梁以等比重複模組銜接。世界座標層配置深拱、浮雕、承重石柱、燈窗與光束。大廳兩端以前景柱遮擋，人物和小狗維持原站立基準。六款正式人物石龕配置成七座，第七座重用 A42 的第 02 款。這批將可行走的測試場景右緣延伸至 x=3190，井口、陷阱與回到地面的位置沿用既有座標。該範圍供本次構圖與動線驗證，完整地面關卡長度留待定案。

### 正式素材整合清冊

`hall/` 路徑均相對於 `rpg-dual-continent-test/chapter3-temple-assets/`。

| 正式版本與來源 | 實際引用檔名 | 使用位置 |
| --- | --- | --- |
| ART-A41 V3 概念及層級 | `temple_guardian_hall_concept_v3.png`、`temple_guardian_hall_layer_plan_v3.png` 供設計比對 | 井前與井後的鏡位和護法配置 |
| ART-A42 V1 砂岩基底、青綠橫梁 | `hall/temple_bg_sandstone_wall_v1.webp`、`hall/temple_bg_beam_teal_v1.webp` | 整座大廳，採原 PNG 轉碼 |
| ART-A42 V1 縱深建築 | `hall/temple_bg_deep_arch_corridor_v1.webp`、`hall/temple_bg_balloon_relief_v1.webp`、`hall/temple_bg_support_pillar_v1.webp` | 左廊、中段與右廊，最外側兩端另用前景柱 |
| ART-A42 V1 光影 | `hall/temple_bg_clerestory_window_v1.webp`、`hall/temple_bg_soft_light_ray_v1.webp` | 天梁下方燈窗與各區近窗 |
| ART-A42 V1 石龕 | `hall/temple_bg_human_niche_01_v1.webp` 至 `06_v1.webp`、`hall/temple_bg_guardian_niche_v1.webp` | 七座人物石龕及左右護法龕 |
| ART-A36 V2 蓬蓬 | `hall/temple_pengpeng_guardian_composite_v2.webp` | x=248。核准合成圖含身體、雲氣雕飾及祭壇 |
| ART-A37 V3 Eric | `hall/temple_eric_guardian_composite_v3.webp` | x=2925。核准合成圖含身體、風旋雕飾及祭壇 |
| 既有人物五尊 | `hall/temple_companion_statue_legacy_01.webp` 至 `05.webp` | 依舊圖左右順序放於 x=692／1105／1500／1740／2165 |
| 泡泡姐姐及氣球小捲 | `companion-bubble.webp`、`companion-curl.webp` | x=2308／2450 |
| ART-A17 V2、A08、A39 | `temple_ground_center_seamless_v2.png`、`sandstone-platform.webp`、`temple_fire_pit_safe_platform_v1.webp` | 地面平鋪與既有地下平台分支 |
| ART-A17 井口、A09 乾草 | `temple_well_entrance_integrated_v2.png`、`well-hay-cover.webp` | 開井與未開井分支，保留井道及井口翼 |

[原始 A42 模組清冊](https://chatgpt.com/library?file_id=libfile_af883e8577ac819190d7de2e33c4b79d&account_id=personal) · [大廳配置圖](evidence-rev7-batch-b/hall-layout.webp) · [七尊人物實際分布](evidence-rev7-batch-b/hall-statues.webp)

原有五尊由 `chapter3_temple_bg_mid.webp` 的透明中景拆出。該檔首次進入工程見 [b8f58db430574d836246d4f94282b93a10c8da3d](https://github.com/vashyang1120/balloon-v-rush/commit/b8f58db430574d836246d4f94282b93a10c8da3d)，本次另核對 `temple-approved-art.webp` 為地下城場景圖。以透明通道辨識分離的角色及原底座，保留分配到各角色輪廓的原 RGBA 值，旁邊獨立陶罐與散石仍在原中景。另確認無損 WebP 解碼後和各拆件逐像素相同。五尊來源裁切範圍依序為 `(14,219)–(197,599)`、`(243,225)–(407,593)`、`(391,218)–(616,605)`、`(673,224)–(850,595)`、`(848,221)–(1017,602)`。正式姓名未在交付紀錄中逐一列出，清冊按舊圖位置編號。[五尊拆件像素證據](evidence-rev7-batch-b/legacy-statue-extraction.webp)

[左側](evidence-rev7-batch-b/hall-left.webp) · [中段](evidence-rev7-batch-b/hall-center.webp) · [右側](evidence-rev7-batch-b/hall-right.webp) · [兩座護法近景](evidence-rev7-batch-b/guardian-closeups.webp) · [小V與小狗完整走動錄影](evidence-rev7-batch-b/batch-b-hall-traverse.mp4) · [手機、平板、桌面尺寸](evidence-rev7-batch-b/viewports.webp)

## 修改檔案及回歸

- `chapter3-temple-flight.js` 與 `chapter3-temple.js` 共用充氣門檻及升力模型，載入大廳模組並使用既有場景、地板及碰撞入口。
- `chapter3-temple-hall.js` 及 `chapter3-temple-assets/hall/` 管理美術圖層、世界位置與實際檔名。
- `chapter3-temple-entry.js`、`qa-test-tool.js`、`index.html`、`main.js` 及跨大陸同步清冊更新沙盒快捷與版標。
- `tests/chapter3-temple-rev2.test.cjs` 及 `tests/chapter3-temple-rev61.browser.cjs` 驗證升力、各牆、庫存、真實充氣和真實觸控，另覆蓋地面與井口及三個直達入口。
- 本地規則 52/52、跨大陸同步 66/66。3-4 神殿入口通過一次結算驗證。1-3 教學首跑 3/4，第一大陸鍵盤案例在等待教學步驟 30 秒逾時，獨立重跑該案通過。此逾時曾出現在前批基準。
- Batch A 既有功能重新驗證告示牌、兩種正常碰火、警笛起停、療養重整、兩種先後順序與回家再出發。含已驗收資源與商店操作的其他瀏覽器結果見 PR。
- 大廳首跑的未開井斷言將尚未設定的旗標與 `false` 直接比較而失敗，修正測試布林解讀後通過。手機與平板畫面使用 Chromium 模擬，實體裝置操作仍待總 PM 安排。既有 3-4 長流程與舊版神殿 BGM 逾時保留於 Batch A 紀錄。
