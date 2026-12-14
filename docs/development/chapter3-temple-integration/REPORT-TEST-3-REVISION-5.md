# Temple Integration Test 3 Revision 5 追加驗收交接

接手基準 `6099371c76d7743bab29284721fce15d736cd66f`，沿用 `test/ch3-5-integration` 及 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。

## 本批交付

- 一般攤販採現有角色同一設計的透明原圖《神秘氣球商人.png》（1199 × 1312，`libfile_999a351dc19c8191a51e7424a1dc3600`），在場景和 RPG 對話共用新檔。
- 偽裝攤販使用 ART-A20 V2 `temple_merchant_disguised_v2.png`（1024 × 1536，`libfile_8515383a54188191a615299a47b8259b`）。事故後依既有旗標切換場景、對話立繪。保留原有商店商品規則。
- 核定 ART-A23 靜態站姿 `boss_trickster_idle.png`（1024 × 1536）及 ART-A24 V2 五張透明分層圖已入庫。後者為 1792 × 1536 的同座標畫布，包含身體、左右上臂、左右持械前臂，可依原相對位置組裝。此分支尚無詐術師替換位置，所以入庫並檢查靜態組裝。 [詐術師靜態素材驗證](evidence-test-3-revision-5/11-trickster-static-art.webp)
- [地下城六類暫代地形清冊](TERRAIN-INVENTORY-TEST-3-REVISION-5.md)列有實際遊戲取景、原檔尺寸、使用尺寸、世界座標與碰撞規格。等待總 PM 交付 ART-A17 V2 同系模組。地面入口和古井版本沿用 Revision 4。
- [一般攤販在場景](evidence-test-3-revision-5/07-normal-stall.webp) · [偽裝攤販在場景](evidence-test-3-revision-5/08-disguised-stall.webp) · [一般對話立繪](evidence-test-3-revision-5/09-normal-portrait.webp) · [偽裝對話立繪](evidence-test-3-revision-5/10-disguised-portrait.webp)

## 驗證與待辦

- Chromium 驗證兩種攤販實際繪製到畫布與 RPG 對話，並模擬偽裝圖第一次載入失敗後成功重試。
- 瀏覽器 8/8，涵蓋新增攤販畫面及 Revision 4 古井、既有攤販事件與醫療回歸。單元與資料規則 42/42，跨大陸同步 66/66。正式發行待另案核准。
- 待交地下城模組包括一般地面邊接、地火坑內壁和坑底、落腳平台、練習牆、低天花板及火把支撐牆。詐術師的場景與雙關節持械動作留待正式 Boss 戰施工。
