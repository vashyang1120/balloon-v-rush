# 3-6 正式素材與音效清冊（B05-B）

核對日期 2026-12-13。核對範圍：3-6 分支 `8bf475c`、3-5 最新分支 `91678dc`、`main`，以及美術驗收紀錄 `docs/development/chapter3-temple-integration/ART-INVENTORY-TEST-3-REVISION-6.md`（下稱「3-5 美術清冊」）、`AUDIO-INVENTORY-TEST-3-REVISION-7-BATCH-A.md`、`REPORT-TEST-3-REVISION-6.1-PATCH2D.md`。

**判定用語**

| 用語 | 意思 |
|---|---|
| **3-6 使用中** | 3-6 目前已經在畫面或音效上使用 |
| **可直接沿用** | 正式素材已在 repo，用途相同，不需要美術再做 |
| **沿用候選（待 PM）** | 正式素材已在 repo，但原本是別的關卡或角色用的；要不要在 3-6 用，由 PM 決定 |
| **已核可・檔案未入庫** | 美術紀錄有核可，但 repo 裡找不到檔案：請 PM 補交檔案，**不是重製** |
| **待核對** | 美術紀錄寫「待核對」，本次不列為缺件 |
| **缺件** | 三個分支都找不到，美術紀錄也沒有交件；需要新增 |

路徑簡寫：`T/` = `rpg-dual-continent-test/chapter3-temple-assets/`，`A/` = `assets/`，`C3/` = `rpg-dual-continent-test/chapter3-art/`。「在 main」表示正式版已上線使用。

## 1. Boss 本體

| 項目 | 檔案 | 版本／紀錄 | 判定 | 3-6 用途 |
|---|---|---|---|---|
| 遊戲內 Boss（一般尺寸） | `T/boss_trickster_idle.png`（1024×1536） | A23，3-5 美術清冊「已核可」；B05 通知：正式外觀 LOCK | **3-6 使用中**（B05 起預設顯示） | 登場、對話、巨大化前半 |
| 背景 Boss（巨大） | `boss36/P0-02-V1/`（17 個獨立部件＋`rig.json`） | P0-02，製作人定版圖集拆件（2026-12-13） | **3-6 使用中** | 巨大化後半到戰鬥（見 `P0-02.md`） |
| 背景 Boss 身體（舊） | `T/boss_trickster_body.png`（1792×1536） | A24 V2，已核可 | 由 P0-02 取代；只在部件載入前暫時顯示 | — |
| 上臂（左右） | `T/boss_trickster_upper_arm_right.png`、`…_left.png` | A24 V2，已核可 | **3-6 使用中** | 同上 |
| 火砲前臂 | `T/boss_trickster_forearm_right_fire.png` | A24 V2；A25 火砲「持械圖併入 A24 V2」 | **3-6 使用中** | 火砲攻擊 |
| 水柱槍前臂 | `T/boss_trickster_forearm_left_water.png` | A24 V2，已核可 | **3-6 使用中** | 水柱攻擊 |
| 肩、肘轉軸座標 | `boss36/P0-02-V1/rig.json` | P0-02 實測錨點 | **已完成**（P0-02 部件） | 手臂依瞄準角度旋轉 |

## 2. 競技場

| 項目 | 檔案 | 版本／紀錄 | 判定 | 3-6 用途 |
|---|---|---|---|---|
| Boss 密室背景 | `temple_boss_arena_bg.png` | A22 V1，3-5 美術清冊「已核可，排入 Test 4」；檔案只在美術庫連結 | **已核可・檔案未入庫** | 競技場背景 |
| 暫用背景 | `T/dungeon_bg.webp`（1199×675） | 3-5 地下城背景 | **3-6 使用中**（暫代，上面疊深藍色） | 等 A22 到件後換掉 |
| 神殿分層背景模組 | `T/hall/temple_bg_*_v1.webp`（拱廊、支撐柱、砂岩牆、天窗、光束、壁龕等 14 張） | A42 V1，「本次 PM 已核可」 | 沿用候選（待 PM） | A22 到件前，可組出拱門、石柱的背景 |
| 地面 | `T/temple_ground_center_seamless_v2.png`、`…_left_end_v2_2.png`、`…_right_end_v2_2.png` | A17 V2，已核可 | **3-6 使用中** | 金色地面 |
| 石平台 | `T/sandstone-platform.webp` | A08，已核可 | **3-6 使用中** | 6 座平台 |
| 火坑安全平台 | `T/temple_fire_pit_safe_platform_v1.webp` | A39 V1，已核可 | 沿用候選（待 PM） | 平台外觀替代方案 |
| 中央風口 | 由 `makeWindVent` 繪製 | 3-x 既有機制 | **3-6 使用中** | 中央風口 |

## 3. 火砲台與砲彈（B03，玩家用）

| 項目 | 檔案 | 版本／紀錄 | 判定 | 3-6 用途 |
|---|---|---|---|---|
| 左右火砲台（底座） | `rpg-dual-continent-test/chapter3-temple-assets/boss36/P0-01-V1/``base.png` | P0-01 V1，PM 美術驗收 PASS | **3-6 使用中**（右側鏡射） | 平台上的火砲台 |
| 砲管、準星 | `barrel.png`、`reticle.png`（同上資料夾） | P0-01 V1 | **3-6 使用中**（轉軸、砲口、握點依 manifest） | 360° 瞄準 |
| 蓄力環 | `charge_ring.png`（同上） | P0-01 V1 | **不使用**：沒有對應的既有機制，不新增蓄力玩法 | — |
| 砲彈 | `projectile.png`（同上） | P0-01 V1 | **3-6 使用中**（畫 22 px，判定不變） | 玩家火砲台砲彈 |

## 4. 特效

| 項目 | 檔案 | 版本／紀錄 | 判定 | 3-6 用途 |
|---|---|---|---|---|
| 氫氣爆炸 | `T/ART-A48-V1-spritesheet.webp`（2048×1024，8 格 512×512，1040 ms）＋`…-fx-flash.webp`、`…-fx-shockwave.webp`、`…-fx-sparks.webp` | A48 V1，3-5 古井氫氣爆炸正式使用（Patch 2D、Rev 7） | **3-6 使用中**（Patch 3，依 CB03-05 優先沿用；畫法與幀長同 3-5） | 紅氣球氫氣爆炸 |
| 槍口閃光 | `T/ART-A48-V1-fx-flash.webp` | 同上 | 沿用候選（待 PM） | 火砲發射 |
| 火球（Boss 火砲） | — | A26，3-5 美術清冊「正式獨立交件待核對」 | **待核對** | 現在是程式圖形 |
| 火焰造型參考 | `T/temple_torch_flame_sheet.png`（A14，6 格）、`T/temple_ground_fire_sheet.png`（A15） | 已核可 | 沿用候選（待 PM） | A26 沒有交件時的火球替代方案 |
| 水柱（Boss 水柱槍） | — | A27，3-5 美術清冊「正式獨立交件待核對」 | **待核對** | 現在是程式圖形 |
| 雨傘擋水柱 | `C3/02_umbrella_diversion/{left,right,split}/*.png`（各 6 格） | 3-4 正式（在 main） | 沿用候選（待 PM） | 雨傘格擋成功時的水流分流 |
| 水花 | `C3/03_waterfall_splash/*.png`、`C3/18A_v_water_splash_cover/*` | 3-3／3-4 正式（在 main） | 沿用候選（待 PM） | 水柱打到地面或小V |
| 濕身水滴 | 程式 `c34Art.drop`（`C3/10_wetness_drop`） | 3-3／3-4 正式 | **3-6 使用中** | 濕身狀態 |
| 氦氣爆破 | — | 無 | **缺件** | 藍氣球氦氣爆破；現在是程式圖形 |
| 紫色魔力、巨大化光效 | — | 無 | **缺件** | 現在是 Canvas 光霧 |

## 5. 立繪（RPG）

| 項目 | 檔案 | 版本／紀錄 | 判定 | 3-6 用途 |
|---|---|---|---|---|
| 詐術師陰險 | `temple_trickster_rpg_sly_v1.png` | A33 V1，「美術紀錄核可」；任何分支都沒有這個檔案 | **已核可・檔案未入庫** | 登場對話（台詞待 PM） |
| 詐術師宣戰 | — | A34 V1，「有交付圖；核定版本待核對」 | **待核對** | 同上 |
| 詐術師戰敗 | — | A35 V1（與升空組重號），「待核對」 | **待核對** | 結局（未授權，不施工） |
| 小V表情立繪 | `A/adventure/rpg/portraits/balloonv/*.png`（驚訝、思考、生氣、驚嚇、英勇、慌張等 8 張） | 既有正式（在 main） | **可直接沿用** | 對話中小V的反應 |
| 小V痛苦 | `T/xiaov_rpg_hurt_v1.webp` | A30 V1，正式檔已交 | 可直接沿用 | 同上 |

## 6. 覺醒寶物、蒼穹守護傘、掉落

| 項目 | 檔案 | 版本／紀錄 | 判定 | 3-6 用途 |
|---|---|---|---|---|
| 覺醒寶物 | — | 3-6 規格只寫「掉落覺醒寶物」，沒有外觀規格 | **缺件（外觀待 PM 指定）** | 現在是 QA 框 |
| 參考：2-4 金色油管環 | `A/bosses/orange-king/orange_king_golden_oil_ring.png` | 2-4 正式（在 main） | 不建議沿用（是橘子王的寶物）；只作流程參考 | — |
| 蒼穹守護傘（覺醒後的雨傘） | — | 無覺醒版外觀 | **缺件（是否需要新外觀待 PM）** | 覺醒後 |
| 一般氣球雨傘 | `A/adventure/ui/items/item_balloon_umbrella.png`、`A/adventure/hero/umbrella/hero_umbrella_*.png`（待機、跑步、跳、落下、格擋、受傷） | 3-4 正式（在 main） | **3-6 使用中** | 小V拿傘、格擋 |
| 紅／藍空飄氣球 | `T/balloon_hydrogen_red.webp`、`T/balloon_helium_blue.webp` | A35 V1 | **3-6 使用中** | B03 氣球 |
| 抓氣球姿勢 | `T/xiaov_balloon_float_v1.webp` | A35 V1 | **3-6 使用中** | B03 |
| 掉落圖示 | `A/adventure/items/balloon_260_blue.png`、`A/adventure/ui/items/item_coin.png`、`item_bandage.png` | 既有正式 | **3-6 使用中** | 掉落 |

## 7. 音效與 BGM

| 用途 | 檔案（遊戲內名稱） | 原本用途 | 判定 |
|---|---|---|---|
| Boss 火砲發射、玩家火砲台發射 | `A/audio/sfx/boss/boss_cannon_fire.mp3`（`cannonFire`） | 2-4 橘子王 | **3-6 使用中**（B02 起；請 PM 確認是否同意沿用） |
| 雨傘格擋 | `A/audio/sfx/chapter3/umbrella_block_bounce.mp3`（`c2UmbrellaBlock`） | 3-4 | **3-6 使用中**（同一個動作，可直接沿用） |
| 撿到覺醒寶物 | `A/audio/sfx/item/golden_pipe_ring_get.mp3`（`ringGet`） | 2-4 金色油管環 | **3-6 使用中**（B02 起；請 PM 確認） |
| 撿氣球、金幣 | `balloon_pickup.mp3`、`coin_pickup.mp3` | 共用 | **3-6 使用中**（共用道具音效，可直接沿用） |
| ~~氫氣爆炸（暫代）~~ | `boss_wall_impact.mp3`（`bossWallImpact`） | 2-4 橘子王撞牆 | **Patch 3 停用** |
| ~~氦氣爆破（暫代）~~ | `balloon_pickup.mp3`（`balloonPickup`） | 撿氣球 | **Patch 3 停用** |
| 氫氣爆炸 | `A/audio/sfx/chapter3/temple/sfx_hydrogen_explosion.mp3`（3-6 名稱 `b36H2Explosion`，音量與 3-5 `c35Explosion` 相同） | 3-5 古井爆炸 | **3-6 使用中**（Patch 3） |
| 火砲瞄準蓄力 | `boss_cannon_charge.mp3`（`cannonCharge`） | 2-4 | 沿用候選（待 PM） |
| Boss 受傷 | `giant_scorpion_hurt.mp3`（2-4 `bossHurt`） | 2-4 橘子王受傷 | 沿用候選（待 PM）；**B05 受傷回饋沒有播放** |
| 氦氣僵直 | `boss_stunned.mp3`（`bossStunned`） | 2-4 喘氣 | 沿用候選（待 PM） |
| 氦氣爆破（氣球被砲彈打破） | `A/audio/sfx/weapon/sfx_balloon_pop.mp3`（`balloonPop`） | 共用氣球破裂（3-5 的 pop 事件也用它） | **3-6 使用中**（Patch 3） |
| 風口 | `A/audio/sfx/chapter3/wind_vent_loop.mp3`（`c2WindVentLoop`） | 3-x | 待核對 3-6 是否播放 |
| 水柱噴射 | — | — | **缺件** |
| 氦氣爆破 | `boss36/C-helium-pop-V1.1/frame-01..06.png` | BOSS-C V1.1（動畫待 PM 審） | **3-6 使用中**（275 ms） |
| 登場：進場、現身、巨大化、交接、戰鬥準備、開戰 | — | — | **缺件**（B04 已預留 6 個提示點） |
| Boss 戰 BGM | 候選：`A/audio/bgm/orange_king_boss_bgm.mp3`（2-4）、`T/bgm_underground_temple.mp3`、`T/bgm_temple_ruins.mp3`（3-5） | — | **缺件**（3-6 專用）；候選待 PM |

## 8. 需要新增（缺件）一覽

1. ~~A24 V2 手臂的肩、肘轉軸座標~~（P0-02 骨架已完成）
2. ~~左右火砲台、砲管、準星、砲彈~~（P0-01 V1 已整合，2026-12-13）
3. ~~氦氣爆破特效~~（BOSS-C V1.1 已整合）
4. ~~正式僵直表情~~（P0-02 僵直頭部）
5. ~~背景層 Boss 替換美術~~（P0-02）
6. 紫色魔力、巨大化光效
7. 覺醒寶物外觀（先由 PM 指定）
8. 蒼穹守護傘外觀（先由 PM 決定是否需要）
9. 水柱噴射音效
10. 氦氣爆破音效
11. 登場音效組（6 個提示點）
12. 3-6 Boss 戰 BGM
13. 動畫新增項（見 `ANIMATION-REQUIREMENTS.md`）

請 PM 補交（已核可、檔案未入庫）：A22 V1 Boss 密室背景、A33 V1 詐術師陰險立繪。
待核對（不列為缺件）：A26 火球、A27 水柱、A34 宣戰立繪、A35 戰敗立繪、風口音效在 3-6 是否播放。

## 9. 與動畫需求的對應

哪些動畫用既有素材就能完成、哪些要新增，見 `ANIMATION-REQUIREMENTS.md` 第 2 節「分批」。


## 9. 2026-12-13 正式美術批次

見 `ART-BATCH-2026-12-13.md`：A03 V1.1 氣球、C V1.1 氦爆、P0-01 V1 火砲台已使用；BOSS-D S2 第一階段攤販只做 QA 預覽（劇情綁定待 PM）。
