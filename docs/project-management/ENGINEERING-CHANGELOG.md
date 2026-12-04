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

## 2026-12-04｜Revision 6.1 PM 審查
HEAD a09cc3d982af3e434eebaa1077d360445b7a4a44，PR #52 Draft；Actions 47253225041、47253224944、47253224951 成功（PM直接查核）。PM查閱正式工程報告、差異、浮力/告示/主程式及實際交付截圖；固定URL可載入至訪客啟動畫面，尚未獨立走完全程，不算實機通過。工程本地Chromium三尺寸正常路線4/4、單元37/37、同步66/66、裝備等9/13、3-4 1/5（非全綠，非PM重跑）。
結論：部分修正有證據，暫不正式驗收、不進Rev7、不合併、不部署。R6-02 A08與A39用途、R6-07 六顆與40HUD、R6-09 兩態場景與RPG、R6-01 靜態站位對照有正面證據；R6-03 A16正常閱讀已見，#50永久收藏未完成；但 START+240 的 directionSign 未繪文字，截圖可見空白。R6-15 第一牆牌中心2126與攤位中心2080重疊，圖片中僅清楚可見後兩牌；須逐牌可見、無遮擋、注音清楚。四頁圖解與計算機已實作，井示意扁平且火把應對照左右交錯，文字及圖像手機可讀待驗。R6-04/05/06/10 視覺改善，手持星球繩末端需確認貼合掌心、角色姿勢動態需驗；R6-11/12/13/14 具工程測試或錄影報告，尚未PM獨立完成；R6-08 A48/A49尚未製作、暫用流程不是美術驗收。A46/A47後續Rev9，不列本批缺陷。修正空牌及牌位，證明三牆普通流程和雙路，釐清1-3新增超時與3-4回歸；不重做已通過視覺方向，暫不要求製作人全量試玩。

## 2026-12-04｜Revision 6.1 退修再次拒絕
最新 PR #52 HEAD `10eaf05d5d6992be590874fafca2d3d463e85c03`（Draft）；製作人截圖版標 6.1 無法區分首次/退修，但兩版均有以下程式。R6-01B 高優先：小狗移動時無跑步動畫，首次6.1與退修 `drawTempleDog` 備援分支只畫 dog_idle（最新1328–1340）；Rev6基準明確有 p.run&&p.ground 四格 dog_run_01–04。正式共享素材未全就緒即進備援，實際裝置分支待工程重現；應恢復四格與跳落/受傷對應、維持正式錨點和比例，不改第一大陸。R6-13B 高優先：未踩陷阱前 A09 未覆蓋井口，製作人截圖確認；最新1401–1405以碰撞寬116+12=128計算乾草寬，等比高度約30，底邊 floor+10，與可見透視井口不符。按可見井口遮罩修復覆蓋和落點，不擴碰撞或破壞雙路。製作人不用重測已知問題。退修截圖PM已檢查：井右文字、第一牆牌移開、四頁圖解及火把、持球繩線改善；牆牌仍有金幣及觸控按鈕遮擋風險。工程報告1-3 4/4、3-4定向3/3、規則5/5、同步66/66，兩全流程尚未通過；非PM獨立重跑。不得進Revision7、合併或部署。下一批須以連續遊戲錄影及實際幀序列、井口未踩/跳過/跌落三態驗證，不以靜態圖或CI代替。版本標籤需區分再次退修。
