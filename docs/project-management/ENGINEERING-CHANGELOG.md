# 工程版本紀錄｜2026-12-04 v1.1
| 版本 | 基準/交付 | 驗證與限制 |
|---|---|---|
| Asset Loading Stability Release 1 | main ea040b5 歷史發布 | 已正式，防回歸 |
| Test2 | 4d061c8 基準 | 入口、古井、攤販、療養、QA；部分場景待驗 |
| Test3 Rev1 | 532d9bb | 神殿17/17、素材事件1/1、同步63/63、CI3/3；擴大91/108 |
| Rev2 | 592126c、d384891 | 部分施工，定向2/2 |
| Rev3 | 40ae94c；報告5103e38 | 定向18/18、單元42/42、同步65/65；擴大未全綠 |
| Rev4 | 6099371 | 古井地圖、乾草獨立、接縫、墜落、氦回程、新舊存檔報告驗證 |
| Rev5 | 4462f894d3407851cc8e2c1b472722c9aa1d1d84 | 瀏覽器8/8、單元42/42、同步66/66（工程報告）；Actions三項成功（本次直接核對） |
| Rev6 | 基準 4462f89；遊戲 a65e944；HEAD e4ec7ac90b23ed14302dee957e04e75ccac73a46 | CI3/3 直接查證；神殿8/8、單元34/34、同步66/66、地鼠92/92 工程報告；3-4擴大3/7，三項前版重現，倒樹超時但診斷通過；PM初審撤銷，製作人實機驗收不通過 |
| Rev7–9、Test4 | 未開始證實 | 依 MASTER 分批 |
## 連結
[Revision 5 報告](https://github.com/vashyang1120/balloon-v-rush/blob/4462f894d3407851cc8e2c1b472722c9aa1d1d84/docs/development/chapter3-temple-integration/REPORT-TEST-3-REVISION-5.md)；[試玩](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/4462f894d3407851cc8e2c1b472722c9aa1d1d84/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5)；[PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。
每次記錄：日期、基準/HEAD、修改檔、正式素材、測試通過/失敗/跳過、固定URL、裝置人工驗收、不適用、發布狀態。
Universe：PR51 已合併，merge 6b411118；Staging Pages 成功，正式 Worker 未證實；獨立追蹤。三跳過為問答排行榜、問答每日挑戰、方塊每日挑戰原版比對，需固定 BV_RO_DIR。

[Revision 6 報告](https://github.com/vashyang1120/balloon-v-rush/blob/e4ec7ac90b23ed14302dee957e04e75ccac73a46/docs/development/chapter3-temple-integration/REPORT-TEST-3-REVISION-6.md)、[素材清冊](https://github.com/vashyang1120/balloon-v-rush/blob/e4ec7ac90b23ed14302dee957e04e75ccac73a46/docs/development/chapter3-temple-integration/ART-INVENTORY-TEST-3-REVISION-6.md)。四組截圖已由 PM 實際檢視。

| Rev6.1（待施工） | 已知失敗基準 e4ec7ac90b23ed14302dee957e04e75ccac73a46（遊戲 a65e944） | 先重新核對最新 HEAD；見 QA R6-01～13；不可進入 Rev7、合併 main 或部署。|

2026-12-04 更正：R6-01 依第一大陸校準兩角色各自地面站位而非強制同線；R6-08 爆炸及醫療室未製作正式美術、待交付；R6-14 攤販專屬BGM程式及音檔存在，實際播放待驗。其餘Revision6.1範圍不變。

2026-12-04 Rev6.1 施工批准，HEAD e4ec7ac 復核未變；[唯一正式通知](REVISION-6.1-CONSTRUCTION-ORDER.md)，R6-01～15；A48/A49缺件另行製作。待工程交付，未合併或部署。
