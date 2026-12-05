# Temple Integration Test 3 · Revision 7 Batch A

施工基準為 Patch 2D `6540afe3d4e72a97e695b727961d273d5c78ca81`，分支 `test/ch3-5-integration`。[Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 記載最新完整 SHA、固定試玩及 QA 入口。接手時遠端仍在該基準，已從上一任工程工作區找回未提交修改、原始警笛和證據，複製後繼續校正及複測。總 PM 文件依 `docs/pm-handover-2026-12-04` 的 `1eabeec` 版本查閱。施工限 Batch A。

## 六項施工與畫面證據

| 項目 | 施工與驗證 | 證據 |
| --- | --- | --- |
| R7-A01 告示牌與練習柱 | 三座告示牌在小V與小狗之前完成背景繪製，角色經過時顯示在牌前。用共用小V站立圖可見腳底 y=400/410 校正牌腳及柱底，擷取 A29 V1 去除 19 px 透明尾邊、A38 V1 去除底部透明邊。柱頂仍對應原碰撞高度 135／170／219，牌只參與繪製。實際逐座走過牌前、起飛跨牆、落地後繼續。 | [腳底與柱底比較](evidence-rev7-batch-a/wall-anchors.webp) · [三種尺寸](evidence-rev7-batch-a/wall-viewports.webp) · [三座連續錄影](evidence-rev7-batch-a/r7-three-walls.mp4) |
| R7-A02 爆炸 | 八幀共 1040 ms。按正式浮空姿勢實際外框、氣球束共同抓握點及可見氣球配置計算尺寸，將火光、火花、衝擊波和煙霧等比放大。爆心取原來的碰火點，覆蓋小V與整束氣球並留 22 世界像素餘量。兩款均以正常起飛、碰到井內火把驗證。 | [兩種爆炸對照](evidence-rev7-batch-a/blast-coverage.webp) · [氫氣](evidence-rev7-batch-a/r7-full-hydrogen.mp4) · [金色星形](evidence-rev7-batch-a/r7-full-star.mp4) |
| R7-A03 警笛 | 爆炸完、進入受傷後淡入，進車與接送持續，離場淡出，切送醫插圖停止。事故時計同步、背景暫停與重整恢復分開驗證。瀏覽器錄影保存遊戲音軌，警笛與其他音效實體裝置聽感待試玩。 | [音效來源與授權](AUDIO-INVENTORY-TEST-3-REVISION-7-BATCH-A.md) · [氫氣事故有聲錄影](evidence-rev7-batch-a/r7-full-hydrogen.mp4) · [金星事故有聲錄影](evidence-rev7-batch-a/r7-full-star.mp4) |
| R7-A04 攤販偽裝 | 場景角色、立繪、對話及商品用 U 事故旗標。舊存檔探索判定仍接受 H 或 U，保留首次落井和已探索狀態。商品與順序結果見下表。 | [四種攤販立繪](evidence-rev7-batch-a/merchant-faces.webp) |
| R7-A05 神殿外 RPG | 以 `c35:retry-H`、`c35:retry-U`、`c35:retry-mixed` 區分首次已讀。等 3-4 復位與素材門程序完成，再交給共用 RPG 系統。以正常碰火測首次氫、首次金星及兩種先後順序，另測重複同類與回小V之家補給後出發。 | [氫、金星、兩種混合順序](evidence-rev7-batch-a/exterior-retry.webp) |
| R7-A06 攤販立繪 | 普通、持球、關心及偽裝採專用等比縮放與錨點。按小V的可見頭部及眼高對照，帽頂排除於尺寸估算，關心姿勢依原圖調整底部偏移。已接入素材維持原檔。 | [四種對照](evidence-rev7-batch-a/merchant-faces.webp) · [手機橫向](evidence-rev7-batch-a/merchant-phone.webp) |

R7-A05 在 Patch 2D 重現一條具體遺失路徑。從療養返回後，`c35:retry` 開啟時事故回返資料已被刪除。對話中重整，再入遊戲落在 3-5，原對話無法接續。Batch A 於待處理資料標記返程，在 3-4 重啟未完成的對話，完成或依玩家 RPG 顯示模式略過後才清理。這條路徑使用療養回返入口做前後對照，不能據此判定製作人回報的所有現象來自同一時序。正常碰火錄影另外確認三種對話在返回時可開啟。工程複驗時也觀察到小V之家一直蓋在回返畫面上。最後一個提交在 3-4 素材程序完成時關閉小V之家，實際點「出發」再次驗證介面已消失且整句對話在神殿外可見。

## 攤販狀態矩陣

| 存檔事故紀錄 | 世界角色及 RPG | 金色星形空飄球商品 | 神殿外事件 |
| --- | --- | --- | --- |
| 無 | 普通 | 5 金幣／10 顆 | 無 |
| H | 普通 | 5 金幣／10 顆 | 首次氫氣 |
| U | 偽裝 | 停售 | 首次金星 |
| H → U | 偽裝 | 停售 | 混合 |
| U → H | 維持偽裝 | 停售 | 混合 |
| H → H | 普通 | 5 金幣／10 顆 | 首次後不重播 |
| 已有 H 與 U，再發生任一種 | 維持偽裝 | 停售 | 混合首次後不重播 |

混合腳本分別帶入單一事故及舊 `c35:retry` 已讀紀錄，再經真正火把碰撞。一般、販售及偽裝立繪綁定同一事故規則。井口及已落地旗標與偽裝條件分開。

## 檔案與素材

- `rpg-dual-continent-test/chapter3-temple.js`、`chapter3-temple-accident.js`、`chapter3-temple.css` 改地下城繪製、爆炸場景、警笛、攤販與事故返程。
- `rpg-dual-continent-test/chapter3-temple-entry.js`、`qa-test-tool.js`、`main.js`、`index.html` 與 `docs/development/cross-continent-sync/manifest.json` 更新訪客 QA 直達與測試版標籤。
- `rpg-dual-continent-test/tests/chapter3-temple-rev2.test.cjs`、`chapter3-temple-rev61.browser.cjs` 加入畫面、正常碰火、事故先後與回返測試。
- 既有 A29 V1 `temple_direction_sign.webp`、A38 V1 `temple_wall_training_pillar_v1.webp`、A35 V1 紅氫藍氦與浮空手勢，另加既有金星球與共用小V／小狗精靈，供對位及爆炸計算。
- 沿用 ART-A48 V1 圖集、火光、衝擊波和碎光。沿用 ART-A50 V1 A 車體、車門、輪胎、警示燈與擔架，ART-A50 V1 B 送醫插圖及 ART-A49 V1 療養插圖。遊戲新增 `ambulance-siren-363656-temple.mp3` 剪輯，音效文件見清冊。
- A31 V2 普通 `temple_merchant_rpg_normal_v2.webp`、A31B V1 關心 `temple_merchant_rpg_concerned_v1.webp`、A32 V1 偽裝 `temple_merchant_rpg_disguised_v1.webp` 均沿用。販售持球使用現成的 A31 普通圖與金星球組合。A33／A34 日後比照同場小V的裸頭外框與雙眼高度，以等比縮放、個別垂直錨點校正，保留偏瘦身形。

## 回歸與待驗

- 本地規則、載入及標題等共 51/51，跨大陸同步 66/66。第一大陸及雙大陸的 1-3 裝備教學本次 4/4，Patch 2D 同一環境 4/4。保留上一階段曾有兩項教學逾時的紀錄。
- 3-4 倒樹峽谷三模式 3/3。另跑鍵盤及觸控從開場至結算的長流程，兩案分別在 `#h2-nav-go` 顯示與 `#btn-switch-tool` 可見性逾時。以相同測試及瀏覽器在 Patch 2D 重現同兩個位置。
- 3-5 跳過井口與正常落井、實際找氦並逐顆充球、14→13→12 返地面、小狗尋寶與氣體知識筆記、正式與備援小狗動畫、三種氣球束與抓握、充氣橘紅邊界、三牆達標與少一顆、QA 資源同步、正常氫／星形碰火、事故返程等已重跑。
- 手機橫向、平板及桌面為瀏覽器視窗檢查。實體裝置音量及操作手感由總 PM 驗收時確認。神殿瀏覽器套件 16/17，療養中重整案當次 Chromium 分頁崩潰，獨立重跑通過。最終追加修正後，混合事故的正常返程、回家再出發與重複事故均重跑通過。GitHub Actions 與完整測試結果見 Draft PR #52。
