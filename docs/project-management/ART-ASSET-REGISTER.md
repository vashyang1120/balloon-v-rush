# ART-A01～A45 清冊｜2026-12-04 v1.0（暫行）
來源：前任PM交接、GitHub Revision 5 報告與 PR；尚非完整原始檔驗收。空白編號不猜測。H=歷史 PM 認可／規格；E=工程報告接入；S=已入庫未實裝；P=提示詞；?=待核對原檔與版本。每件後續補正式檔名、版本、像素、manifest、提交、驗收證據。
| 編號 | 內容/版本 | 狀態 |
|---|---|---|
| A01 | 原始用途、版本未取得 | ? |
| A02 | 原始用途、版本未取得 | ? |
| A03 | 原始用途、版本未取得 | ? |
| A04 | 原始用途、版本未取得 | ? |
| A05 | 原始用途、版本未取得 | ? |
| A06 | 原始用途、版本未取得 | ? |
| A07 | 凹洞內壁深度陰影 | H;待原檔 |
| A08 | 懸空石造平台 | H;待原檔 |
| A09 | 井口乾草 | H;工程有獨立圖層，版本待核 |
| A10 | 井底緩衝乾草 | H;工程有圖層，版本待核 |
| A11 | 原始用途、版本未取得 | ? |
| A12 | Revision 1，具體用途核對 | E;PR Revision 1 |
| A13 | 用途待核 | E;PR Revision 1 |
| A14 | 用途待核 | E;PR Revision 1 |
| A15 | 用途待核 | E;PR Revision 1 |
| A16 | V2 氣體知識筆記 | H;准接入，未證明已整合 |
| A17 | V2 神殿地板 temple_ground_center_seamless_v2.png | E;1448×520 |
| A18 | 原始用途、版本未取得 | ? |
| A19 | 原始用途、版本未取得 | ? |
| A20 | V2 偽裝攤販 temple_merchant_disguised_v2.png | E;1024×1536 |
| A21 | 原始用途、版本未取得 | ? |
| A22 | 原始用途、版本未取得 | ? |
| A23 | 詐術師靜態 boss_trickster_idle.png | S;1024×1536 |
| A24 | V2 Boss 五分層、火水槍 | S;1792×1536 各件同座標 |
| A25 | 原始用途、版本未取得 | ? |
| A26 | 原始用途、版本未取得 | ? |
| A27 | 原始用途、版本未取得 | ? |
| A28 | 練習牆/告示牌相關，對照清冊 | ? |
| A29 | 練習牆/告示牌相關，對照清冊 | ? |
| A30 | V1 小V痛苦 RPG | H;整合待核 |
| A31 | 攤販/詐術師系列，不猜偽裝關係 | ? |
| A32 | 攤販/詐術師系列，不猜偽裝關係 | ? |
| A33 | 攤販/詐術師系列 | ? |
| A34 | 攤販/詐術師系列 | ? |
| A35 | V1 小V抓氣球 | H;整合待核 |
| A36 | V2 左護法蓬蓬 | H |
| A37 | V3 右護法 Eric | H |
| A38 | 原始用途、版本未取得 | ? |
| A39 | 原始用途、版本未取得 | ? |
| A40 | 原始用途、版本未取得 | ? |
| A41 | V3 神殿概念（非背景正式拆件） | H |
| A42 | V1 神殿背景拆件 | H;Revision 7 重組 |
| A43 | V1 敲擊機關 | H;Revision 9 |
| A44 | V1 升降平台 | H;Rev9工程待驗 |
| A45 | V1 門框與活動門板 | PM已驗收；Rev9待整合 |
## A44 驗收基準（交接歷史）
9 PNG + JSON；三處 RGBA 接縫差異 0；平台畫布 2172×440；Y145 站立、錨點 (1086,145)；軌道寬724，零間隙、零重疊。角色跟隨及碰撞待工程測試。
## 已確認工程資料
[Revision 5](https://github.com/vashyang1120/balloon-v-rush/blob/4462f894d3407851cc8e2c1b472722c9aa1d1d84/docs/development/chapter3-temple-integration/REPORT-TEST-3-REVISION-5.md)；[地下六類暫代模組](https://github.com/vashyang1120/balloon-v-rush/blob/4462f894d3407851cc8e2c1b472722c9aa1d1d84/docs/development/chapter3-temple-integration/TERRAIN-INVENTORY-TEST-3-REVISION-5.md)。一般攤販正式原圖 1199×1312；A20 V2 事故旗標；A24 只靜態組合未 Boss 戰。不能把舊概念裁切誤報成正式素材。## A45 V1 本次 PM 驗收（2026-12-04）
實際下載並逐張檢視 6 RGBA PNG + JSON；獨立框板、發光、開閉與小V/狗比例符合用途。固定框及開門圖在保守通道範圍 x=260..872、y=655..1363 的 434617 像素 alpha 全0；閉門圖全部255。依 manifest 組合閉門與參考圖逐像素完全一致；升門組合通道無殘留，開啟參考另含發光效果（非同一未發光合成）。門框 1133×1388，錨點(566,1369)；門板716×740，關閉 (208,629)，開啟 (208,-100)，移動 -729px，裁切 y=50..1369。參考比例0.42、英雄225px、狗100px；碰撞/場景實際比例仍待 Revision 9。正式檔：
- temple_gate_frame_v1.png libfile_a567d87eeb8c8191b81fc8ed18614157
- temple_gate_panel_v1.png libfile_69d5c5e1d3608191bcdc8392e0f37733
- temple_gate_activation_glow_v1.png libfile_8eb7c31e117c8191954599f960fdcbb0
- temple_gate_closed_reference_v1.png libfile_c44aef9dcdcc81918ec0f91093d15bbd
- temple_gate_open_reference_v1.png libfile_21212de195fc81918b7c1e34eebb971f
- temple_gate_scale_reference_v1.png libfile_c9ce060ede5c8191bce3ec449f62804f
- ART-A45_manifest_v1.json libfile_bc0ce763db5c81918d78ad98ae1c495a
結論：美術通過；不可宣稱實機已整合。
