# Temple Integration Test 3 · Revision 6.1 Patch 2D

施工基準 `514c6f0986063ec5ee775ddf77e683b2b5b006b4`，工程分支 `test/ch3-5-integration`。最終提交、正常試玩、QA 入口及 GitHub Actions 見 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。本批交總 PM 驗收。

## 浮空與告示牌

| 情境 | 標準氫 | 標準氦 | 標準金色星形 |
| --- | ---: | ---: | ---: |
| 基礎起飛實測 | 2 不起飛／**3 起飛** | 3 不起飛／**4 起飛** | 2 不起飛／**3 起飛** |
| 練習牆 1，高 135 px | 3 不過／**4 通過** | 4 不過／**5 通過** | — |
| 練習牆 2，高 170 px | 5 不過／**6 通過** | 6 不過／**7 通過** | — |
| 練習牆 3，高 219 px | 7 不過／**8 通過** | 9 不過／**10 通過** | — |
| 古井無障礙設定 | 10 | 12 | — |
| 古井實際含兩處火把 | 10 顆在第一處引發事故 | **14 → 13 → 12，成功返回** | — |

基礎起飛使用共用 34 點門檻，氫與金色星形每顆 12 點、氦每顆 10 點。非標準實測中，兩顆大小倍率各 1.40 的氫氣球為 33.6 點，無法起飛。兩顆各 1.42 的氫氣球為 34.08 點，可起飛。四顆各 .84 的氦氣球也為 33.6 點，三顆大小 1.25、1.25、.90 的氦氣球合計 34 點，後一組可起飛。

正式 A29 V1 方向牌取下方告示牌面及原有單柱。程式拉高柱身，使玩家能在觸控按鈕上方看到牆號、紅／藍氣球及大字顆數。碰撞沿用三道既有練習牆。古井圖解第一頁顯示最新基礎顆數及簡化遊戲設定，第二頁使用 PM 指定文字，第三頁保留火把損耗圖解，第四頁沿用計算機。

[手機橫向 844×300 告示牌](evidence-rev6.1-patch2d/phone-walls.webp) · [平板 1024×768 告示牌](evidence-rev6.1-patch2d/tablet-walls.webp) · [桌面 1280×720 告示牌](evidence-rev6.1-patch2d/desktop-walls.webp) · [古井四頁](evidence-rev6.1-patch2d/well-guide-phone.webp) · [三種視窗的計算機](evidence-rev6.1-patch2d/calculator-devices.webp)

## 正式事故演出

從正常入口進井、領取圓氣球補給、逐顆充出 10 顆氫氣球再於井底起飛。錄影由起飛前開始，依序記錄碰火爆炸、受傷、救護車駛入、開門接送、關門離開、送醫插圖、正式療養畫面、倒數到期和返回神殿入口。井道碰火沿用原本高度判定，畫面爆心置於對應火把，其他場景採氣球與火焰碰撞範圍的交集。

- **A48 V1** 的 2048×1024 圖集依清冊播放八幀，每格 512×512，爆心錨點 256、256，總長 1040 ms。正式火光、衝擊波及碎光透過同一世界座標加上。
- **A50 V1 A** 以畫布 1536×1024、車輛地面基準 772、車體錨點 768、772 和雙輪中心 434、665／1152、665 定位。車輪依位移旋轉，正式紅藍警示燈交替，開門時顯示核准的開門車體與擔架，既有 Hurt 姿勢由車門與車體遮擋收進車內。
- **A50 V1 B／A49 V1** 使用核准的 1920×1080 圖檔。療養以獨立 UI 顯示既有 13.5 秒事故療養期限的剩餘秒數，UI 位置以來源 x420、y950、1080×90 換算。切到背景暫停事故演出，既有療養期限續走。重整後恢復同一筆療養，不再次扣氣球或重播爆炸。
- 爆炸與受傷沿用正式 SFX，療養播放 `bgm_medical_recovery.mp3`，返回交還原場景音樂流程。既有清冊記載救護車警笛尚未交付，素材與音效來源再核對後仍未取得。車輛進入、接送、離開和切換視窗已接好正式警笛的同步介面，警笛本身及整段實體裝置音量聽感待驗。

[正常碰火至回返完整錄影](evidence-rev6.1-patch2d/full-hydrogen-accident.mp4) · [遊戲場景開門接送](evidence-rev6.1-patch2d/accident-loading.webp) · [正式送醫](evidence-rev6.1-patch2d/accident-transport.webp) · [正式療養](evidence-rev6.1-patch2d/accident-room.webp)

## 正式圖檔與引用

素材位於 `rpg-dual-continent-test/chapter3-temple-assets/`。

| 素材 | 檔名 | 引用 |
| --- | --- | --- |
| ART-A29 V1 | `temple_direction_sign.webp` | `chapter3-temple.js` 的 `drawWallMarkers` |
| ART-A35 V1 | `balloon_hydrogen_red.webp`、`balloon_helium_blue.webp` | 練習牆與 `chapter3-temple-guide.js` |
| ART-A48 V1 | `ART-A48-V1-spritesheet.webp`、`ART-A48-V1-fx-flash.webp`、`ART-A48-V1-fx-shockwave.webp`、`ART-A48-V1-fx-sparks.webp` | `chapter3-temple-accident.js` 的 `drawBlast` |
| ART-A50 V1 A | `ART-A50-V1-A-body.webp`、`-body-rear-open.webp`、`-wheel-front.webp`、`-wheel-rear.webp`、`-lightbar.webp`、`-glow-red.webp`、`-glow-blue.webp`、`-stretcher.webp` | `chapter3-temple-accident.js` 的 `drawVehicle` |
| ART-A50 V1 B | `ART-A50-V1-B-emergency-transport.webp` | `chapter3-temple.js` 的送醫畫面 |
| ART-A49 V1 | `ART-A49-V1-medical-recovery.webp` | `chapter3-temple.js` 與 CSS 正式療養畫面 |

A48 與 A50 車輛 PNG 為無損 WebP 編碼，A50 B 和 A49 直接使用核准的 WebP。正式繃帶參考圖用於造型校對。遊戲場景接送使用既有 Hurt 精靈。

## 變更與驗證

- `chapter3-temple.js`、`chapter3-temple-accident.js`、`chapter3-temple.css` — 場景、練習告示牌、事故時序及正式資產引用。
- `chapter3-temple-flight.js`、`chapter3-temple-guide.js` — 起飛門檻與古井圖解。
- `chapter3-temple-entry.js`、`index.html`、`main.js`、`docs/development/cross-continent-sync/manifest.json` — 模組載入與 Patch 2D 版本標識。
- `qa-test-tool.js` — 練習牆、基礎起飛及井底碰火快捷。
- `tests/chapter3-temple-integration.browser.cjs`、`tests/chapter3-temple-rev2.test.cjs`、`tests/chapter3-temple-rev61.browser.cjs` — 自動驗證。
- 本地 41 項規則及 66 項跨大陸同步檢查通過。正常重返地面的氦氣球流程、標準及非標準起飛、矮牆、完整事故、重整及可視狀態已複驗。手機、平板為瀏覽器模擬，實體裝置待總 PM 試玩。
