# Temple Integration Test 3 施工報告

基底為 Temple Integration Test 2 Revision 1 的 `bebaa3f257a117fa56c12a72dc5f018ff90b9656`，試玩分支為 `test/ch3-5-integration`。交付經由 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52) 等待企劃實機驗收。

## 實作與畫面

| 項目 | 結果 | 畫面 |
| --- | --- | --- |
| A、B 地面與古井 | 中央石磚延伸、端點使用正式懸崖邊，井口石板疊接兩側地面。保留共用站位基準，乾草堆有獨立落地面。新內壁沿用既有井道兩側石磚，接續井口到地下城。ART-A09 遮住首次入口，ART-A10 接住小V，落地接兩句新台詞及原劇情。 | [一般地面、井口、墜落、落地、平台及回到地面](evidence-test-3/01-terrain-and-well.webp) |
| A、F、G 火焰及攤販 | 井側火把保留氦氣球破裂及氫氣事故的差異。地火直接扣血及使用原受傷恢復流程。一般畫面移除地圖開發標籤。換上正式攤位，愛心貼布直接共用小V之家補給定義，20 冒險金幣、立即恢復 1 HP、滿血停用。 | [兩種火焰結果及愛心貼布](evidence-test-3/02-heat-and-vendor.webp) |
| C、D 3-5 教學及裝備 | 桌機 RPG 說明 Tab 並高亮既有 HUD，觸控使用既有切換控制的高亮。裝到指定氣瓶後才翻頁。近方形卡片依已取得裝備重排，正式圖示在上、名稱與真實數量在下，選中時顯示金框。 | [兩種輸入及八張卡](evidence-test-3/03-inflation-and-equipment.webp) |
| E 充氣升空 | 成功動畫沿出氣點的原 X 座標加速向上，短距離淡出後入庫。玩家浮空計算沿用既有參數。 | [充氣成功的兩個實際畫格](evidence-test-3/03-inflation-and-equipment.webp) |
| C、J 1-3 共用教學 | 一般 RPG、實際短按、一般 RPG、實際長按、選槌、原耐用度說明依序進行。錯選劍、關閉後重開、切離視窗再回來皆可續做。舊存檔保留只補長按與選卡的規則。 | [新、舊存檔與鍵盤、觸控畫面](evidence-test-3/04-shared-lesson.webp) |
| I 音樂 | 依場景切換神殿遺跡、地下神殿、神秘攤販、醫療療養。四首交付音軌各存為 96 kbps MP3。在瀏覽器驗證切換、解碼和開始播放。 | [遊戲內場景](evidence-test-3/02-heat-and-vendor.webp) |

## 素材清單

- 沿用原正式神殿拱門、井口、井道兩側石磚、場景及火把。整合這次取得的中央石磚、懸崖邊、深井內壁、石造平台、ART-A09 井蓋乾草、ART-A10 緩衝乾草堆、正式攤位。遊戲素材位於 `rpg-dual-continent-test/chapter3-temple-assets/`。
- 新接 `bgm_temple_ruins.mp3`、`bgm_underground_temple.mp3`、`bgm_mysterious_merchant.mp3` 和 `bgm_medical_recovery.mp3`。Boss 音樂留待 Boss 戰工項。ART-A07 已取消。
- 圖 8 原圖未隨此施工指示附上，卡片按本次文字排版規格實作。

## 驗證及待驗收

- Chromium 實際輸入測試含完整初次走到井口、墜落、落地、首獲氣瓶、充氣與攤販流程。預設位置的渲染測試另核對持劍、槌、傘、氣瓶、跑步、小狗、兩側火焰、八張裝備卡及動畫座標。畫面來自桌機及手機橫向觸控模擬。手機和平板硬體仍待企劃實機確認。
- 神殿與操作定向測試 **17/17**（含一項對話防連按等待校正後的單案重驗）。既有回歸套件 **71/71**。跨大陸同步檢查 **63/63**。[GitHub Actions](https://github.com/vashyang1120/balloon-v-rush/pull/52/checks)
- 氣球知識筆記已把既有文案與座標放到井底和攤販間。已確認 [Draft PR #50](https://github.com/vashyang1120/balloon-v-rush/pull/50) 的共用筆記目錄目前有橘子王及 3-4 拋體運動條目，3-5 氣球條目與正式圖檔仍待接入，因此本版無法完成筆記拾取驗收。
- 尚待素材為 ART-A12 Revision 1 金色鋁膜氣球、持續墜落慘叫及正式氣球知識筆記圖。墜落慘叫預留 `c35TempleMedia.fallScream`，首次落地痛苦表情沿用既有慌張立繪。攤販商品仍顯示原測試圖，商品價格、數量與浮力沿用既有設定。
