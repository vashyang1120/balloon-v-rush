# 派對島總專案進度｜2026-12-04 v1.1
製作人：氣球小V老師。總PM負責企劃、美術、工程、QA與發布管理。既有定案不得重設。
## 核查
- 冒險正式歷史基準 Adventure v0.4.13 Asset Loading Stability Release 1，main ea040b5（歷史發布紀錄）。
- [PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 開啟、Draft；Revision 6 HEAD e4ec7ac90b23ed14302dee957e04e75ccac73a46，三項 Actions 47170444190、47170443977、47170443979 成功。PM 已審閱工程報告、清冊、四組截圖；初審已撤銷；製作人實機否決，Revision 6.1 修復前禁止 Rev7，3-4 擴大回歸 3/7 未全綠，A16 僅 QA，正式收藏及音效待補。
- 美術 A44 V1 歷史驗收通過；A45 V1 六張正式 PNG＋JSON 已交件，本次 PM 實際視覺及透明通道像素驗收通過；待 Revision 9 工程連動。A46 V1 5 RGBA PNG＋JSON 實際視覺與像素驗收通過，Revision 9 候選；A47 V1 石造守衛實際視覺及像素驗收通過，Revision 9 候選；A01–44 工程清冊已恢復，部分原始版本及個別簽核待核。
- [Universe PR #51](https://github.com/vashyang1120/balloon-v-universe/pull/51) 已合併，head 5d50f265dd5b8da47307596d9e2f16b9ebf8271e，merge 6b411118013e71eb2efdfb04a4be38729f503cd3；Cloudflare Staging Pages 5d50f26 部署成功（PR bot comment），正式 Worker、開關、真實 Google 登入與正式讀取未證實。維持新版預設關閉，禁止正式寫入。
## 範圍與關卡路線
Revision 6 既有問題與 A01–A42 已核准正式素材核對；Revision 7 A42 場景、六人物石像、左右護法；Revision 8 地下完整玩法、兩出口；Revision 9 地面機關、升降台、石門、敵人；Test 4 Boss。逐批施工、試玩、驗收。不得提前合併或部署。A45 不阻擋 Revision 6。
## 管理方式
美術交付≠PM驗收≠工程整合≠實機驗收。每批需固定 commit、固定網址、基準、禁止項、測試證據與未完成清單。手機平板為主，桌面兼容。此文件分支與施工分支隔離，不改 main。

2026-12-04：13張製作人實機截圖，重大缺陷見 QA-ISSUE-REGISTER；不批准合併、發布或進入 Rev7。

2026-12-04 更正：R6-01 依第一大陸校準兩角色各自地面站位而非強制同線；R6-08 爆炸及醫療室未製作正式美術、待交付；R6-14 攤販專屬BGM程式及音檔存在，實際播放待驗。其餘Revision6.1範圍不變。

2026-12-04 製作人批准 Revision6.1 開始施工，HEAD復核仍 e4ec7ac；[唯一正式通知](REVISION-6.1-CONSTRUCTION-ORDER.md)，涵蓋R6-01～15，未執行遊戲工程，待工程交付。Rev7仍暫緩。
