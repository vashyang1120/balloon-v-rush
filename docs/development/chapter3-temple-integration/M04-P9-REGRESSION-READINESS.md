# M04 P9｜整合前置與關卡回歸驗證（2026-12-13 台北）

- Repo: `vashyang1120/balloon-v-rush` / `test/ch3-5-integration` / Draft PR #52
- 開工 HEAD：`28b07d9056b4686633c5808f360071b536a53762`；已核對，與製作人 LOCK SHA `cf10fe2d9dfc5666f26a9b4dbd69b66e2d33a7b5` 的差異只有 P8 驗收紀錄。
- 本批只增加測試與本清冊，**不修改任何 runtime、美術或玩法**。不合併 main、不部署、不引入 3-6 或載入優化。
- [P8 正式驗收紀錄](M04-P6-READINESS.md)；[P8 固定 SHA 試玩](https://raw.githack.com/vashyang1120/balloon-v-rush/cf10fe2d9dfc5666f26a9b4dbd69b66e2d33a7b5/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5&qaopen=1)。

## P9-01 A41 V4 背景整合前置：工程介面 READY，正式驗收 BLOCKED by art

已執行原 P6 的六區、尺寸、接縫及圖層驗證，並新增 P9 實際 `loadTempleArt` 載入介面測試（注入測試 manifest 與模擬解碼結果，**未新增或載入任何臨時 PNG**）。

| 區 | 核心世界 X（半開區間） | 核心原圖寬度 @2x，不含 bleed |
|---|---|---:|
| A | 0–1343 | 2686 |
| B | 1343–3200 | 3714 |
| C | 3200–4450 | 2500 |
| D | 4450–5900 | 2900 |
| E | 5900–7305 | 2810 |
| F | 7305–8085 | 1560 |

- 世界 8085×540，正式原圖 2×、高 1080；實際 PNG 寬 `2*(end-start+leftBleed+rightBleed)`。每側 bleed 0..64 world px，內接縫左右總和至少 64 world px；六份路徑唯一且位於 `hall/`，不得有上層路徑。
- 適配欄位 `{width,height,scale,regions:[{id,start,end,leftBleed,rightBleed,width,height,file}]}`；`approvedV4Manifest=null` 所以現行正式版未請求未到件素材。到件時只適配實際 manifest、登錄六區（必要時採 ASCII 檔名），不重做 renderer。
- 實際載入器走 `officialArt → loadTempleArt → AdventureAssetLoader.imageFromBlob → img`；任一區無圖或解碼尺寸不符，不切換 V4。P9 模擬第 F 區解碼失敗後補回，確認六區原子判定。P6 已驗證各接縫世界邊界及 source crop；無雙畫、拉伸、鏡射或為接縫而改地形。
- 圖層順序確認：背景（世界攝影機 X）→ 世界座標轉換 → 獨立光線、人物及神獸石像 → 地形和機關 → 拾取、敵人、角色 → 石門前層／HUD。V4 不再畫舊的裝飾性石龕、支柱、門廊與端柱。保留人物石像 X692/1105/1500/1940/2820/5192/5318、蓬蓬 X248、Eric X7465，E/F 接縫 X7305 跨 Eric 石龕 X7271–7659；地板 Y470、後景基線 Y460、石像腳底 Y448、梁底 Y105、井口 X1227–1343、天井口 X7725、終點 X7935。
- 實際正式 PNG 的五處像素連續性、接縫色彩／光照、Eric 石龕跨區與實機背景驗收，必須待核准素材到件。**不因現在的介面測試而宣稱正式背景已驗收。**

## P9-02 回歸結果

實際執行 `node --test tests/*.test.cjs`（於 `rpg-dual-continent-test/`），現行鎖定 runtime 原始 Git blob 已核對。基準 126/126 PASS；原 126 tests 未刪改。新增 14 tests，13 PASS、1 TODO（D01 預期不通過），合計 **140 = 139 PASS + 0 unexpected FAIL + 1 known TODO**。
新增清冊：`tests/chapter3-temple-m04-p9.test.cjs`。採實際 runtime 函式／update 分支、正式數值與 model，外部音效、DOM、存檔、解碼以可檢查的 fixture 模擬；不等同完整人類逐關操作或手機實機驗收。

| 流程 | 執行結果與涵蓋 |
|---|---|
| 地面完整探索及跳過陷阱 | PASS：實際水平、跳躍、重力、落地與陷阱判定跨古井及最後天井口，實際升降平台升到上層相接、雙門開啟與終點結算。D01 見下。 |
| 古井下墜及地下探索 | PASS：不提前觸發，首次下落先寫開井狀態，井底乾草、首次說明、重訪不重播；保留基準地下平台、攤販、氣瓶、金幣／尋寶等測試。 |
| 古井返回地面 | PASS：既有 H10/He12/U10 門檻、He14→13→12 火源損耗與物理歷程；P9 實際返回狀態、X1445、腳底 Y470、小狗位置。 |
| 最終天井返回地面 | PASS：P5 跳躍／浮空路線、跌落、拳套／噴火測試；P9 實際 update 45+30 步出口轉場，X7725→X7795、Y470，雙狗狀態、可反向入井。 |
| 氣球、火把、事故、送醫及療養 | PASS：基準物理、火源、氣瓶與八幀送醫階段測試；P9 實際事故氣球扣除、避免重複事故、混合事故、13500ms 期限、未到期不可離開、回家／神殿入口回復及完成才清除紀錄。 |
| 聖甲蟲、守衛、石門、寄生 | PASS：既有巡邏、追逐、閉門、石門開啟、守衛弱點、寄生半血扣除及神獸解除等基準測試；P9 升降及雙門連接路徑、重試狀態。 |
| 梯子、小狗背負、動畫 | PASS：P6 原檔接縫及 P8 各幀錨點/Idle 等頭部比例/腳底，基準上下攀爬與出口；P9 轉場與手機按鈕釋放。製作人 P8 已 PASS。 |
| 冒險筆記 | PASS：P7 氣體/A55 兩路線取得、單一 ID、存檔相容、回家／暫停重讀及退出；P8 第13階範圍保留。 |
| 存檔、讀檔、失敗重試、狀態恢復 | PASS（除 D01）：實際 persistTemple 與 begin 還原片段、原 source ID 去重、既有尺寸與氣量、死亡回家補血、守衛與寄生重試區分、老地下存檔遷移、清算只一次。 |
| 電腦、手機操作 | PASS（事件級）：鍵盤上下／Z、手機方向及跳躍和動作鍵按下/放開、不重發、切換按鍵取消/失去 capture、爬梯上下按鍵釋放、互動僅在 playing、blur 清理；P8 桌機實機已 PASS。P9 未重新跑整關；實體手機、觸控手感與不同裝置效能未驗證。 |

## P9-03 收尾與缺陷

### 1. 已正式 LOCK
- M01～M03 全部已驗收成果維持不變（聖甲蟲／神獸位置、寄生、兩石門、守衛戰等）。
- M04 P5 及先前 PASS：大廳地形與配置、古井 980px、天井 1360px／17 石平台、中央墜落通道、跳躍／浮空／混合、P4 共享升力規則、火源／火把、拳套、乾草、補給、攤販、骰子及音效。
- P6 正式梯子及碰撞與縫合；P7 共用冒險筆記、A55 正式图；P8 V2.1 攀爬和小狗背負、地下 Boss 筆記第13階；正式驗收 SHA 見上。

### 2. 尚待正式美術
- A41 V4 六區正式 PNG + manifest（PM 另行通知整合）；不得重拼舊背景或自行製作替代美術。
- 3-6 美術與工程屬獨立工作，不列入 3-5 缺件。

### 3. 待製作人驗收
- A41 V4 到件整合後的完整場景接縫、石像疊合、光線、機關及實機視覺。
- D01 如獲准修正，需針對未入井存檔重新進入及首次落井再驗收。P9 自動化不能代替實體手機裝置驗收；未新增玩法，不重驗已 PASS 全關。

### 4. 已發現但未處理缺陷：P9-D01（可重現）

**現象：** 只走地面且撿到任一地面金幣，回家整備／重新進入神殿時，可能被誤認為已探索地下城，古井被提前開啟，`firstLandingSeen` 也變為 true。首次墜落的陷阱與首次落地 RPG 可能跳過；影響西側聖甲蟲的開井邊界判定。

**根因與實際重現：** `chapter3-temple.js` 的 `restoreWellProgress(saved)` 原來假設 pending/spent stage coin ledger 只屬地下城，但 P2 地面金幣也寫入同一 ledger（`p2-hall-coin-0` 等）。執行原函式，輸入僅 `{pendingStageCoins:{'p2-hall-coin-0':1}}` 即返回 true，並写入 `wellOpened=true, wellOpenedBy='legacy-underground', firstLandingSeen=true`。P9-D01 的 TODO assertion 預期 false、實際 true；已保留測試，不把缺陷算 PASS。
 
**製作人可重現：** 新／未落井的 3-5 存檔 → 地面 X420 拾取金幣（可用 surface-route QA 起點）→ 暫停「回家整備」並帶狗再進 3-5 → 古井應保持乾草未開啟；此存檔進入 `begin` 時現行舊遷移邏輯會判為已開井。實際程式分支已驗證；未在製作人正常存檔寫入測試資料，未以完整瀏覽器流程重現。
 
**修正建議（尚未施工）：** 限定遷移證據為 legacy 地下城專屬 coin IDs、攤販／地下氣瓶等，優先尊重明確新存檔 well 狀態；地面 ledger 不作為開井證據。若舊存檔已被錯誤遷移，需設計保守相容策略，禁止直接清除所有已開井紀錄。批准後新增地面拾取／花費、兩路存檔及 genuine legacy 正反案例；先將 TODO 改回嚴格 assertion 再驗收。不變更碰撞/石門/物理/已驗收路線。

### 5. 3-5 → 3-6 現有工程狀態與依賴（只讀）

- 3-5 目前兩條返回地面的流程匯合至地面終點 X7935；`win()` 結算本關金幣、`c2Flow().stage35={claimed:true,sec:elapsedSec}` 及 `stage35Clears`，顯示 3-6 後續提示、保留重玩神殿。P9 實際呼叫兩次 win，僅一次結算。PR #52 無 3-6 正式戰鬥入口；不得把提示等同正式過場。
- 3-6 獨立 Draft [PR #55](https://github.com/vashyang1120/balloon-v-rush/pull/55)，branch `test/ch3-6-boss-integration`；P9 開工當下 HEAD `98507716d63e4febe145826747aad1cf95fbd954`，共同基準 `4f49d6c7d982a6b01408c8fc7ebc979ec296d90d`（P5）；相對 P9 開工 HEAD 為 diverged，Boss 端 ahead 6 / behind 7。不是 P8 同一基準；兩邊皆改過 index.html，日後整合有相容風險。
- 待總 PM 核准的依賴：3-6 工程規格/素材、正式 Boss 美術與戰鬥驗收、3-5 通關/資源/小狗/HP/筆記保存交接、3-6 入口與重試行為、獨立分支同步及整合回歸。此次不改 3-6、不合併分支。

**結論：** A41 loader/manifest 工程前置已可用；3-5 既有 126/126 基準 PASS，新增 13 PASS + 1 明確未修缺陷。A41 正式到件與 D01 PM 授權是兩個獨立後續事項。P8 playable SHA 保持 LOCK。
