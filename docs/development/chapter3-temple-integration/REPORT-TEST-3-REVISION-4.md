# Temple Integration Test 3 Revision 4 工程交接

接手基準 `5103e388a2a2f4fae12af61f051733532dd1d709`。沿用 `test/ch3-5-integration` 與 [Draft PR #52](https://github.com/vashyang1120/balloon-v-rush/pull/52)。其餘工程與待交素材見 [Revision 3 交接](REPORT-TEST-3-REVISION-3.md)。

## 井口與地面

- 以核定的 1448 × 1050 RGBA PNG 原檔替換井口。原檔 SHA-256 為 `3738a70329449058ef8ea59ac387ba7da8134629150e8d186e995ac32852b700`，使用現有 AdventureAssetLoader 重試及場景載入機制。
- ART-A17 V2 原檔與一般地面的渲染比例 `110 / 422` 保留。井口等比縮放，井口兩側 y=44 和小V、狗狗及碰撞站立線 y=470 對齊。左側石板以井口為平鋪終點，右側以井口為起點，兩側沿用正向原圖。核定的拼接圖三段逐像素相符，接縫的邊緣 RGBA 完全一致。
- 地面場景的開口從 x=1190–1380 內縮至 x=1200–1370，以可見開口寬度對位。井心 x=1285、外側地形邊界、鏡頭範圍、墜落與回程條件沿用原設定。井道寬度、火把、受熱判定、井底乾草與落地線沿用 Revision 3。
- 井口乾草是獨立圖層，重新置中於新井口。首次破裂後存下開井旗標，此後沿用既有訪客儲存及重試規則。

## 瀏覽器證據

| 驗收項 | Chromium 1280 × 720 |
| --- | --- |
| 井口更新前後與左右接縫 | [Revision 3](evidence-test-3-revision-4/00-revision-3-surface-before.webp) · [Revision 4](evidence-test-3-revision-4/01-surface-seams-and-intact-trap.webp) |
| 全新訪客首次踩破與墜落 | [陷阱對話](evidence-test-3-revision-4/02-trap-triggered.webp) · [井道墜落](evidence-test-3-revision-4/03-falling-through-well.webp) |
| 井底金色緩衝乾草堆 | [小V與小狗落地](evidence-test-3-revision-4/04-underground-hay-landing.webp) |
| 氦氣球回程 | [球串上升](evidence-test-3-revision-4/05-helium-ascent.webp) · [井道回程與出口](evidence-test-3-revision-4/06-return-through-opening.webp) · [井口右側站立](evidence-test-3-revision-4/07-return-on-surface.webp) |
| 既有訪客存檔 | [Revision 4 重新載入](evidence-test-3-revision-4/08-saved-well-remains-open.webp) · [Revision 3 存檔升版](evidence-test-3-revision-4/09-revision-3-save-in-revision-4.webp) |

- 以全新訪客直接進 3-5、用方向鍵走到井口。兩次回讀存檔均沿用同一瀏覽器的訪客儲存。確認已開井口不重新覆蓋乾草，第二次墜落仍有井底乾草與落地音效，破裂事件與首次對話只出現一次。
- 回程測試以測試探針預備 16 顆氦氣球，實際使用數字鍵選取及按住 Z 浮空。確認球串經火把損失氣球後仍能飛出井口。首次素材請求模擬 HTTP 503，新井口成功由既有載入機制重試。
- Revision 4 井口定向套件 1/1，Revision 3 訪客存檔升版驗證 1/1，既有神殿／入口／素材與鍵盤觸控套件 9/9，單元與資料規則 42/42，活躍跨大陸同步 66/66。
- GitHub Actions 狀態以 [Draft PR #52 的 Checks](https://github.com/vashyang1120/balloon-v-rush/pull/52/checks) 為準。

本批限測試分支。main、正式網站、正式玩家資料及其他關卡未更動。總 PM 裝置驗收仍待進行。
