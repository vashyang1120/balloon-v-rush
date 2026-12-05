# Temple Integration Test 3 Revision 6.1 退修交付

施工基準 `a09cc3d982af3e434eebaa1077d360445b7a4a44`。同一工程分支 `test/ch3-5-integration` 與 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。最終 HEAD、固定 HTTPS 入口及 CI 結果見 PR 頂端。

| 退修項目 | 修正與核對 | 驗收證據 |
| --- | --- | --- |
| 古井右側空白牌 | 基準及上一版程式均以 A29 方向牌留在井右方，「探索地下神殿 →」原只見於除錯層。正式牌面補上「地下神殿 →」，左側仍是古井飛行圖解入口。 | [修前上／修後下](evidence-rev6.1-rework/compare-19-well-right-direction.webp) |
| 練習牆告示 | 第一面移至攤位前的空地。三面牌都加上牆序號，放大氣球、氫／氦注音和數字，仍直接取自核定浮力模型。 | [修前上／修後下](evidence-rev6.1-rework/compare-20-practice-before-stall.webp) · [三面告示與攤位](evidence-rev6.1-rework/practice-signs.webp) |
| 手機飛行計畫 | 矮橫向畫面使用雙欄圖解與醒目數字。古井井壁等比取景，上方火把在右、下方在左，位置沿用實際井道的同一份資料。四頁可在畫面內閱讀，第四頁的輸入與計算機並排。 | [修前上／修後下](evidence-rev6.1-rework/compare-guide-phone.webp) · [844×390 手機橫向](evidence-rev6.1-rework/guide-phone-landscape.webp) · [1024×768 平板](evidence-rev6.1-rework/guide-tablet.webp) |
| 攤販持球 | 對準 A12 氣球頸與 A31 V2 掌心的圖檔座標，繩線沿手指側進入掌心。 | [修前上／修後下](evidence-rev6.1-rework/compare-merchant-grip.webp) |
| 小V 動作 | 正常操作切換 Idle、充氣、浮空與事故 Hurt。 | [動態連續錄影](evidence-rev6.1-rework/02-pose-transitions.mp4) |
| 入口與井口 | 原本 3-4 結算觸發晚於門墊起坡位置。修後前腳接觸門墊即開始跑入演出，記錄到約 17 px 的逐步上升，全段維持接地，沿用入口前景遮擋。乾草井可正常跳過，也可走入後實際墜落並觸發對話。 | [3-4 正常跑入入口](evidence-rev6.1-rework/01-portal-entrance.mp4) · [正常跳過](evidence-rev6.1-rework/03-normal-jump.mp4) · [正常踩入](evidence-rev6.1-rework/04-normal-fall.mp4) |
| 攤販音樂 | RPG 與商店共用同一音軌；切背景的可見性事件立即同步播放狀態。核對商店退出切回地下城、地下城的可見暫停鍵、恢復與連續播放。Chromium 模擬 RPG 背景狀態時，攤販曲目暫停且回到同一播放位置。原始兩首音軌平均 −18.3／−18.4 dBFS，播放係數同為 0.26。 | [包含實際遊戲音軌的影片](evidence-rev6.1-rework/05-vendor-music.mp4) |

## 1-3 與 3-4 回歸

| 測試 | 基準／退修版 | 判讀 |
| --- | --- | --- |
| 1-3 兩入口 × 鍵盤／觸控 | 基準 3/4，退修版 4/4 | 第一大陸鍵盤同一套測試在基準失敗，在退修版通過。此批未改第一大陸，列為測試結果不穩定。 |
| 3-4 小狗游泳與倒樹「全部顯示」 | 兩版均 3/3 | 鍵盤／觸控小狗游泳與倒樹六次均通過。前次游泳與倒樹失敗本輪未重現，仍需持續留意重跑結果。 |
| 3-4 觸控全流程 | 兩版均失敗 | 舊測試在首瀑布前等待隱藏的 `#btn-switch-tool`。確認基準已重現，仍欠現行觸控配置的全流程驗證。 |
| 3-4 鍵盤全流程 | 兩版首輪均中止 | 首輪兩版均出現 `Target crashed`，時間點不同。退修版單獨複驗走完峽谷並觸發結算，舊測試仍等待返回小V之家按鈕；既有 3-4 通關已改接神殿入口。舊版結算後重載斷言仍未取得通過。 |
| 神殿規則、跨大陸同步 | 5/5、66/66 | 跨大陸另有 2 項歷史封存標記警示。 |

未發現本批新增的 1-3 或 3-4 問題。3-4 全流程尚未取得完整通過，詳見 PR 補充的重跑結果。

## 修改檔案與待驗收

- `rpg-dual-continent-test/chapter3-temple-entry.js`、`chapter3-temple.js`、`chapter3-temple-guide.js`、`chapter3-temple.css`。
- `rpg-dual-continent-test/tests/chapter3-temple-rev61.browser.cjs` 擴充視埠、火把方向、入口接地、音軌及動態錄影檢查。
- 本報告及 `evidence-rev6.1-rework/`。修前、修後畫面由同一遊戲分支配對的提交擷取。桌面與行動視埠均使用 Chromium；手機和平板是觸控模擬。實體裝置與 iOS Safari 待總 PM 驗收。
- A16 V2 正常關卡閱讀保留。永久收藏依 PR #50，A48／A49 待正式美術驗收。
