# Temple Integration Test 3 · Revision 6.1 Patch 2A

基準提交 `10eaf05d5d6992be590874fafca2d3d463e85c03`，分支 `test/ch3-5-integration`。最終提交、固定 HTTPS 試玩、回歸追加結果及 CI 列於 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。

| 工單 | 實作與驗證 | 驗收證據 |
| --- | --- | --- |
| A1／R6-16 | HUD、暫停背包 2.0、攤販與規則共用即時資源。HP 由共用角色資料提供，金幣以背包加未結算金幣計，圓球以背包加練習用圓球計。購買優先扣未結算金幣，充氣優先用練習圓球，結算只把未支出的金幣入帳一次。QA 單項、全部套用與加減值在訪客沙盒生效，可設定兩瓶的取得狀態、氣量與三類已充氣球。新增球採標準大小，未減少的球保留原尺寸。 | [基準／Patch 2A HUD 對比](evidence-rev6.1-patch2a/compare-hud.webp) · [手機／平板對帳](evidence-rev6.1-patch2a/qa-mobile-tablet.webp) · [QA、購買及充氣連續影片](evidence-rev6.1-patch2a/05-qa-purchase-inflate.mp4) |
| A2／R6-01B | 神殿直接入口載入正式共用小狗的 9 張姿勢素材。沿用原比例 0.16、後方 45 px、足底偏移 +6、各幀錨點、150 ms／格。跨步確認 `run1 → run2 → run3 → run4`，並測試停下、轉向、上升、下落、落地與助威。正式圖被阻擋時，使用既有神殿 WebP 跑步四格和共用向量備援。受傷使用原本的 sad 及閃爍判定。 | [基準／正式／缺圖備援對比](evidence-rev6.1-patch2a/compare-dog.webp) · [正式動畫](evidence-rev6.1-patch2a/01-dog-official.mp4) · [缺圖備援](evidence-rev6.1-patch2a/02-dog-fallback.mp4) |
| A3／R6-13B | A09 等比繪於 A02 V2 的可見開口。觸發前以 A17 V2 補齊井口前緣，並遮住井壁內部。乾草視覺寬約 185 px，碰撞仍為 116 px。正常跳過不打開井口；踩入後先實際下墜，再顯示破裂對話並落到 A10。 | [修前／修後未觸發](evidence-rev6.1-patch2a/compare-well-covered.webp) · [未觸發、跳過、踩破、下墜](evidence-rev6.1-patch2a/well-states.webp) · [跳過影片](evidence-rev6.1-patch2a/03-well-jump.mp4) · [踩破影片](evidence-rev6.1-patch2a/04-well-drop.mp4) |

## 實際操作與回歸

- Chromium 手機橫向 844×390 與平板 1024×768 均從正常 3-5 入口開始。逐項套用金幣後，再全部套用金幣、260、圓球、HP、背包、裝備、氣瓶與已充球。跨入地下城後正常購買一份圓球（+3、−2 金幣），實際充一顆氫球（−1 圓球、消耗氫氣、+1 氫球），回暫停背包核對並重整確認。兩組正式存檔測試標記維持原值。
- 桌面 Chromium 1280×720 走跑、跳井與四格備援；平板另完成正常墜落、A16 讀取及攤販對話。自動測試包含純規則 7/7 與跨大陸同步 66/66。
- 1-3 首輪 3/4，雙大陸觸控在基準和 Patch 2A 同一斷言超時，Patch 2A 單獨複驗通過。3-4 觸控小狗游泳及倒樹通過，鍵盤游泳首輪與第一次複驗超時，獨立重跑通過。舊鍵盤全流程走完峽谷後仍等「小V之家」；舊觸控全流程仍等隱藏的工具鍵。兩個全流程問題也見上版退修交付。補跑結果見 PR。
- 神殿正常充 17 顆氦球並經兩處火把回到地面、40 顆空飄球事故及回返、商攤素材、三種隔離入口、裝備切換均通過。舊瀏覽器套件仍有兩項超時，分別為氣瓶教學前的地下城音樂等待，以及氦球返地面後的 RPG 等待。對照結果見 PR。
- 無實體手機、平板或 iOS Safari 驗收。Chromium 行動視埠使用按鈕操作及鍵盤控制跑位。結算金幣在規則測試驗證；本批沒有完整人工走完 3-5 末段關卡。A16 維持原有閱讀流程，後續批次依總 PM 排程。

## 正式美術與修改檔案

- 井面 A02 V2 `temple_well_entrance_integrated_v2.png`、乾草 A09 `well-hay-cover.webp`、井底 A10 `well-landing-hay.webp`、地板 A17 V2 `temple_ground_center_seamless_v2.png`。正式素材檔案沿用基準提交。
- 小狗使用第一大陸共用 `assets/adventure/companions/dog/dog_*.png` 及神殿既有 `dog_idle.webp`、`dog_run_01.webp`～`dog_run_04.webp`。
- 執行及版本為 `rpg-dual-continent-test/chapter3-temple.js`、`chapter3-temple-entry.js`、`qa-test-tool.js`、`main.js`、`index.html` 與 `docs/development/cross-continent-sync/manifest.json`。
- 測試更新見 PR 檔案清單，包含新的 2A 瀏覽器流程及規則斷言。其餘新增檔為本報告與渲染證據。
