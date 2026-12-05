# Temple Integration Test 3 Revision 6.1 工程交付

承接 Revision 6 被退回的提交 `e4ec7ac90b23ed14302dee957e04e75ccac73a46`。施工限 `test/ch3-5-integration` 和 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。PR 頂端列最終 SHA、固定 HTTPS 試玩及 GitHub Actions。依[正式施工通知](https://github.com/vashyang1120/balloon-v-rush/blob/docs/pm-handover-2026-12-04/docs/project-management/REVISION-6.1-CONSTRUCTION-ORDER.md)、[問題清冊](https://github.com/vashyang1120/balloon-v-rush/blob/docs/pm-handover-2026-12-04/docs/project-management/QA-ISSUE-REGISTER.md)和[企劃定案](https://github.com/vashyang1120/balloon-v-rush/blob/docs/pm-handover-2026-12-04/docs/project-management/DESIGN-DECISIONS.md)施工。

## 逐項驗收證據

| ID | 工程結果 | 證據 |
| --- | --- | --- |
| R6-01 | 以既有小V Idle 的可見鞋底和共用繪圖幾何為神殿基準。小狗沿用第一大陸原渲染器、0.16 比例、後方 45 px、足底偏移 +6、原姿勢錨點及貼地陰影。 | [同畫幅站位對照，上為第一大陸](evidence-test-3-revision-6.1/07-foot-alignment.webp) · [3-5 角色與動作](evidence-test-3-revision-6.1/04-poses-and-well.webp) |
| R6-02 | 西側 3 座、東側 3 座與 4 個短踏腳台（共 10 座）使用 A08 的完整等比圖檔。A39 只用於地火坑及專用落腳。井口與普通地表保有 A17 的同向接縫。 | [平台、低天花板、坑底和火把支撐](evidence-test-3-revision-6.1/01-platforms-and-torch-walls.webp) |
| R6-03 | x=1630 的 A16 V2 可在正常地下城按 E／互動取得並打開既有 RPG 中央展示，讀完回遊戲。只在神殿關卡資料記錄已讀，重訪可重開。共用永久收藏仍由 #50 接手。 | [正常拾取後的 A16](evidence-test-3-revision-6.1/05-world-note.webp) |
| R6-04 | 透明攤位窗使用已核定 A31 V2，原場景檔的埃及攤販已移出載入與渲染路徑。 | [正常攤位與 RPG](evidence-test-3-revision-6.1/03-merchant-art.webp) |
| R6-05 | 攤販立繪由 330 px 區域提高至 390 px，對照小V的 375 px 框與同一底部基準，保留原比例。 | [立繪對照](evidence-test-3-revision-6.1/03-merchant-art.webp) |
| R6-06 | 說到「手上的氣球」時，程式將 A12 金星和繩線疊到 A31 的掌心。正常與其他表情仍使用原立繪。 | [持金星台詞](evidence-test-3-revision-6.1/03-merchant-art.webp) |
| R6-07 | A35 三種氣球共用握點，顯示數量取實際與六的較小值。六顆採上 1／中 2／下 3，實際庫存、HUD 和火把的逐顆損耗仍用實數。 | [40 顆與六顆顯示](evidence-test-3-revision-6.1/04-poses-and-well.webp) |
| R6-08 | 爆炸走既有音效與事故狀態，爆炸期間畫出 Hurt。療養照舊計時 13.5 秒並可返回入口。暫用畫面上有標誌，保留 `c35TempleMedia.explosionVisual` 與 `medicalRoom` 兩個接入點。 | [事故演出與倒數](evidence-test-3-revision-6.1/06-accident-placeholder.webp) |
| R6-09 | 事故後場景與對話使用同一事故旗標和 A32 V1 偽裝圖，沿用不明氣球停售規則、原商品價格及回訪。 | [兩種攤位對照](evidence-test-3-revision-6.1/03-merchant-art.webp)，[正常事故回返後的 A32 對話](evidence-test-3-revision-6.1/09-incident-merchant.webp) |
| R6-10 | 充氣、浮空、Hurt 以各自實際像素錨點對齊共用 Idle 比例。充氣在標準刻度稍作停留，方便短暫按住再放開，其他尺寸仍使用充氣量計算。 | [小V動作](evidence-test-3-revision-6.1/04-poses-and-well.webp) |
| R6-11 | 改以門墊美術座標及腳尖重疊範圍決定上坡位置，保留右柱遮擋。 | [3-4 跑入入口影片](evidence-test-3-revision-6.1/04-portal-reentry.mp4) |
| R6-12 | 氣瓶拾取依 `unlocked`，氣量另存 `tankGas`。既有只留正氣量的存檔會補認取得旗標。補充仍從店內進行，重返依既有踩井劇情旗標。 | 手機觸控模擬完成事故、療養、返回 3-4、走回神殿及重新載入。氫／氦取得狀態及剩餘氣量一致，回井未重播首次劇情 |
| R6-13 | 井口由 170 調為 116 px。A02 僅裁井中段，保留原比例的石翼，乾草等比蓋住缺口。3-5 正常單次跳躍和走入後實際下墜均有獨立路線。 | [跳過影片](evidence-test-3-revision-6.1/01-jump-across.mp4) · [踩入影片](evidence-test-3-revision-6.1/02-walk-and-drop.mp4) |
| R6-14 | 首次、回訪及事故對話與商店共用一個音樂實例。對話進商店保留播放位置，退出恢復地下城曲目，使用既有音量。 | [當時遊戲實際 BGM 的錄影](evidence-test-3-revision-6.1/03-vendor-music.mp4) |
| R6-15 | 同一浮力模型驅動基本 110 點、三牆 120／130／140 和古井 150 點。正常流程從店內補給逐顆充了 17 顆標準氦氣球，第一處火把後 16 顆、第二處後 15 顆並飛回地面。每塊 A29 顯示紅氫／藍氦數字和注音。古井告示有四頁，計算機獨立畫面保留草稿和答案。玩家自行充氣試飛。 | [三牆告示](evidence-test-3-revision-6.1/01-platforms-and-torch-walls.webp) · [四頁＋計算機](evidence-test-3-revision-6.1/02-guide-and-calculator.webp) · [井道損耗與返抵地面](evidence-test-3-revision-6.1/08-well-flight.webp) |

## 正式素材與引用

素材路徑皆相對於 `rpg-dual-continent-test/chapter3-temple-assets/`，維持核定圖檔。

| 素材 | 執行期檔案 | 引用 |
| --- | --- | --- |
| A02 V2／A09／A10 | `temple_well_entrance_integrated_v2.png`、`well-hay-cover.webp`、`well-landing-hay.webp` | `drawHallGround`／井底與井道 |
| A08／A17 V2 | `sandstone-platform.webp`、`temple_ground_center_seamless_v2.png` | `draw` 普通平台分支、`drawTerrainStrip` |
| A12 Rev1／A35 V1 | `item_mystery_floating_balloon.png`、`xiaov_balloon_float_v1.webp`、`balloon_hydrogen_red.webp`、`balloon_helium_blue.webp` | `drawBalloonBundle`、充氣、裝備、井道、持球立繪 |
| A13–A15 | `temple_wall_torch.png`、`temple_torch_flame_sheet.png`、`temple_ground_fire_sheet.png` | `wallTorch`、`drawGroundFire` |
| A16 V2／A19 V1／A29 V1／A30 V1 | `temple_gas_note_art_a16_v2.webp`、`player_gas_inflate.webp`、`temple_notice_board.webp`、`temple_direction_sign.webp`、`xiaov_rpg_hurt_v1.webp` | `openGasNote`、`drawHeroPose`、`drawPracticeSigns`、落地與事故 RPG |
| A31 V2／A31B V1／A32 V1 | `temple_merchant_rpg_normal_v2.webp`、`temple_merchant_rpg_concerned_v1.webp`、`temple_merchant_rpg_disguised_v1.webp` | `stall`、`merchant`；持球畫面由 A31 V2 疊 A12 |
| A38／A39／A40 V1 | `temple_wall_{top,middle,bottom,training_pillar}_v1.webp`、`temple_fire_pit_{left,middle,right,safe_platform}_v1.webp`、`temple_ceiling_{left,middle,right}_v1.webp` | 練習牆、火把支撐、地火專用石台和低天花板 |
| 神秘攤販 BGM | `bgm_mysterious_merchant.mp3` | `syncTempleMusic` |

## 本地測試結果

| 套件 | 結果 |
| --- | --- |
| 3-5 正常路線 | 桌面直接跳過井口、平板觸控模擬的四頁告示和 A16 閱讀、17 顆標準氦的店內補給與飛出井口、手機橫向模擬的 40 顆購買與事故回返，四個案例各已通過。氦回程在同一次飛行中依序確認 16 顆、15 顆、最後回地面。 |
| 單元和載入規則 | 37 項通過。含不足／等於／超過門檻、大小折算、三牆守門、兩熱點、氫遇火、0 至 40 顆顯示及計算機四則。 |
| 跨大陸同步 | 66 項活躍檢查通過。歷史封存裝備標記維持兩項警示。 |
| 裝備、隔離、素材重試 | 13 項中 9 通過、4 項 1-3 教學未通過。四種鍵盤裝備入口、3-5 長按／卡片焦點、三種隔離入口及攤販素材重試通過。 |
| 1-3 基準複驗 | Revision 6 同組 4 項中 1 通過、3 未通過。雙大陸鍵盤在基準單次通過，在本批整組回跑超時。第一大陸鍵盤／觸控及雙大陸觸控在基準也有失敗。 |
| 3-4 已知問題抽查 | 5 項中 1 通過、4 未通過。水池觸控通過。小狗鍵盤游泳、兩種完整流程、倒樹全部顯示模式仍有失敗，見前一版 PR 記錄。 |

## 驗證與交付範圍

- 正常路線測試由 3-5 起點實際走路、跳躍、互動、購買、充氣與飛行。浮力純函式測試及美術取景用輔助定位獨立列出。
- 桌面 1280×720、平板觸控模擬 1024×768、手機橫向模擬 844×390。畫面與錄影來自 Chromium。站位對照是兩版正式渲染器同畫幅取景，第一大陸與地形全覽使用定位取景。實體裝置由總 PM 獨立驗收後再安排製作人。
- R6-08 正式爆炸和醫療室美術仍待製作與核可。A16 永久收藏仍待 PR #50。地面新機關、六位人物石像和雙護法維持後續批次。
- 修改範圍為神殿入口、主程式、CSS、浮力模型、告示介面、沙盒快捷入口、版本標籤與其快取規格、相關自動測試及本批交付證據。第一大陸程式維持原版。


### 修改檔案

- 執行與外觀為 `rpg-dual-continent-test/chapter3-temple-entry.js`、`chapter3-temple.js`、`chapter3-temple.css`、新增的 `chapter3-temple-flight.js`、`chapter3-temple-guide.js`。
- 版本及快取為第二大陸的 `index.html`、`main.js`、`qa-test-tool.js` 與 `docs/development/cross-continent-sync/manifest.json`。
- 測試為 `rpg-dual-continent-test/tests/chapter3-temple-rev61.browser.cjs`、`chapter3-temple-rev2.test.cjs`、`chapter3-temple-revision2.browser.cjs`、`chapter3-temple-art-rev5.browser.cjs`。
- 本報告及 `evidence-test-3-revision-6.1/` 收錄各項截圖與實際錄影。
