# A41 V4 Reference Pack｜美術施工資料

**工程固定基準：** `8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3`（M04 P6，P5 已 PASS）。本包僅提供美術參考，未改遊戲地形、碰撞、機關、座標或素材。原圖均為此 SHA 實際 runtime 使用之 repo 原檔（未重繪、未轉檔）。以下下載連結固定在此 SHA；若美術另有高解析 master，工程錨點依下列原檔與尺寸，不取代未核准素材。

- [最新大廳世界座標 SVG](A41-V4-WORLD-REFERENCE-P6.svg)：工程圖、非正式背景；右下 F 區洞口放大圖。
- [六區 manifest 範例](A41-V4-MANIFEST-EXAMPLE.json)：**範例，不是已驗收美術 manifest**；實際 Phase B 檔名可依交付調整。
- [工程座標與接入規格](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-hall.js) ｜ [地形／機關位置](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-surface.js) ｜ [守衛／火把](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-encounters.js) ｜ [洞口與轉場](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple.js)

## 1. 七尊人物石像、蓬蓬、Eric 原圖下載

來源路徑皆以 repository root 為基準；表內連結為**直接下載原始檔**。

| 石像 | 世界 X（石龕中心） | 正式來源檔／固定 SHA | 原圖 px | 原圖底座錨點 | 世界底座錨點 X,Y | 實際繪製 bbox (X,Y,W,H) |
|---|---:|---|---:|---|---|---|
| 人像 1（A） | 692 | [temple_companion_statue_legacy_01.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_01.webp) | 183×380 | 121, 365 | 692.5, 440.5 | 633.91, 263.76, 88.61, 184.00 |
| 人像 2（A） | 1105 | [temple_companion_statue_legacy_02.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_02.webp) | 164×368 | 82, 354 | 1105, 440.5 | 1064.00, 263.50, 82.00, 184.00 |
| 人像 3（B） | 1500 | [temple_companion_statue_legacy_03.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_03.webp) | 225×387 | 143, 373 | 1499, 439.5 | 1431.01, 262.16, 106.98, 184.00 |
| 人像 4（B） | 1940 | [temple_companion_statue_legacy_04.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_04.webp) | 177×371 | 70, 357 | 1939.5, 440.5 | 1904.78, 263.44, 87.78, 184.00 |
| 人像 5（B） | 2820 | [temple_companion_statue_legacy_05.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_05.webp) | 169×381 | 104, 366 | 2819, 440 | 2768.77, 263.24, 81.62, 184.00 |
| 人像 6（D） | 5192 | [companion-bubble.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/companion-bubble.webp) | 421×750 | 204, 750 | 5193, 441.5 | 5142.95, 257.50, 103.29, 184.00 |
| 人像 7（D） | 5318 | [companion-curl.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/companion-curl.webp) | 270×750 | 127, 750 | 5318, 440.5 | 5286.84, 256.50, 66.24, 184.00 |
| 蓬蓬 | 248 | [temple_pengpeng_guardian_composite_v2.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_pengpeng_guardian_composite_v2.webp) | 1120×883 | 底部中心 | 248, 448 | 111.00, 231.98, 274.00, 216.02 |
| Eric | 7465 | [temple_eric_guardian_composite_v3.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_eric_guardian_composite_v3.webp) | 1120×990 | 底部中心 | 7465, 448 | 7328.00, 205.80, 274.00, 242.20 |

- 人像皆獨立繪製，**高度184世界px**，依原圖等比；石龕寬122、高308、底線Y460。底座錨點以現行 niche 支撐位置校正，不能用原始畫布中心替代。D 區兩尊仍為 X5192、5318。
- 神獸 composite 等比繪製寬274，底部中心Y448，固定蓬蓬X248、Eric X7465。石龕寬388、高355.5；蓬蓬 X54–442；**Eric X7271–7659 跨 E/F（X7305）**，必須一次連貫設計後切區。眼睛光效仍獨立。
- 神獸石龕原型：[temple_bg_guardian_niche_v1.webp](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_guardian_niche_v1.webp)（776×711）。人像石龕對照：[Niche 1](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_human_niche_01_v1.webp)、[Niche 2](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_human_niche_02_v1.webp)、[Niche 3](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_human_niche_03_v1.webp)、[Niche 4](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_human_niche_04_v1.webp)、[Niche 5](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_human_niche_05_v1.webp)、[Niche 6](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/hall/temple_bg_human_niche_06_v1.webp)（皆 244×616）。只供位置及尺寸參考，不把舊模組重新拼貼進正式背景。

### 原始檔來源路徑（核對清冊）

- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_01.webp` — 183×380, 67,514 bytes, Git blob `2c50c41b197753f6220a9b0694d6ce9e017e2eb6`
- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_02.webp` — 164×368, 73,026 bytes, Git blob `46c670fb1792afd8b3321b91fbb30cda83d52275`
- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_03.webp` — 225×387, 90,942 bytes, Git blob `aeef6588a259f05d5d8f9eb7b62ea8d1b94ec82a`
- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_04.webp` — 177×371, 61,176 bytes, Git blob `9f8c98ede236cca49882bdfc0a6868bed233b0ed`
- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_companion_statue_legacy_05.webp` — 169×381, 67,088 bytes, Git blob `1afcdd434581ea9f847589d1264ac5311599e607`
- `rpg-dual-continent-test/chapter3-temple-assets/companion-bubble.webp` — 421×750, 92,692 bytes, Git blob `11dab0bbc0db59d093a2eb384d6fc1cc5c07353c`
- `rpg-dual-continent-test/chapter3-temple-assets/companion-curl.webp` — 270×750, 76,498 bytes, Git blob `5e0df6b46ee0b91431380f4d26ca4c86942216f6`
- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_pengpeng_guardian_composite_v2.webp` — 1120×883, 343,574 bytes, Git blob `db6707c2ce086218b022cda80e57b1dfb7c0c151`
- `rpg-dual-continent-test/chapter3-temple-assets/hall/temple_eric_guardian_composite_v3.webp` — 1120×990, 486,562 bytes, Git blob `9e8ab4b5da33fede81d44034c7a301a95114cea1`
- `assets/adventure/hero/hero_idle.png` — 410×410, 93,175 bytes, Git blob `6d6500f7f9e2a1b6acd3dec63afb5c82fd4b6f89`
- `assets/adventure/companions/dog/dog_idle.png` — 512×512, 146,410 bytes, Git blob `4ddb2bd66bc32699b07f4aac6cadf522bb66c7da`
- `rpg-dual-continent-test/chapter3-temple-assets/temple_well_entrance_integrated_v2.png` — 1448×1050, 1,707,064 bytes, Git blob `b1891f0359d63cd0c504d10f2417181d66550097`

## 2. 正式 Idle 比例

| 原圖 | 原圖尺寸 | 工程顯示比例／可見高度 | 錨點 |
|---|---|---|---|
| [小V 正式 Idle PNG](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/assets/adventure/hero/hero_idle.png) | 410×410 | 畫布120×120世界px；可見頭頂 Y13 至腳底Y400 = **113.27px** | 原圖可見範圍 X110–265；腳底 Y400；原生畫布定位 0.883H |
| [小狗 正式 Idle PNG](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/assets/adventure/companions/dog/dog_idle.png) | 512×512 | 0.16×，畫布81.92×81.92；頭頂Y142 至腳底Y460 = **50.88px** | 蝴蝶結中心 X324、腳底Y460、鼻中心(397,267) |

小狗／小V 的可見身高比約 **44.92%**（非畫布尺寸比），2×美術對照約小V226.54px、狗101.76px。角色碰撞盒仍60×80；不要以碰撞盒或透明畫布比例畫石像。原生小V腳底定位保留既有偏移；此比例只供現有角色疊合及構圖校準，石像本身仍遵守上表錨點。

## 3. X7725 天井返回洞口（F 區）

- 世界中心 **X7725**，實際地面開口 **X7667–7783，寬116px**；地表站立基準Y470。地形平台分割為 X4450–7667、X7783–8085。為 2× 交付時，開口核心寬232源px。
- 畫面中地面以下可見範圍 Y470–540，高70世界px；**開口沒有獨立的有限高度矩形碰撞盒**，不要虛構一個實體高度。由大廳返回井內觸發條件：角色中心X在[7667,7783]且腳底Y>500。地面單向承接容許±9，實際中心可漏落區間 [7676,7774]，寬98px；角色碰撞寬60。
- 現有洞口獨立美術原圖：[temple_well_entrance_integrated_v2.png](https://raw.githubusercontent.com/vashyang1120/balloon-v-rush/8cbf873fe057c5dc10bd3e1a9b0bf45e87ae66a3/rpg-dual-continent-test/chapter3-temple-assets/temple_well_entrance_integrated_v2.png)（1448×1050）。工程等比110/422、縮窄開口54世界px，**完整外框約323.44×273.70世界px**，畫在 X7563.28–7886.72、Y458.53–732.23（下方超出540畫面）。這不是116px孔洞碰撞面；外框與孔洞由前景地形層渲染。
- 大廳端梯子繪製參考 X7725，**Y455–595，高140px**；返回時角色腳底由Y535向上爬，演出上端Y452，最後落在安全地面 **X7795、Y470**。出口標示中心 Y436。梯子正式 PNG 替換待另行完成，不改此判定。
- 地下天井端平台 Y−890、X5290 的出口演出升至Y−1000，回傳到大廳；不改 1360px 天井或 980px 古井規則。F 區背景留給獨立洞口、梯子、角色等疊合，不將洞口／梯子烘焙進背景。

## 4. 世界座標／六區定位（鎖定）

世界8085×540；視窗960×540；X向右、Y向下、Y0為畫面頂；梁底Y105、後龕底Y460、神獸腳底Y448、站立地面Y470。

| 區段 | X 核心 | 獨立疊合物／工程位置（世界px） |
|---|---:|---|
| A 入口 | 0–1343 | 蓬蓬248；人像692、1105；古井口1227–1343；地面0–1227 Y470；金幣420、970；圓氣球540。 |
| B 雕像及下壓 | 1343–3200 | 人像1500、1940、2820；踏階1535–1644 Y408、1648–1754 Y351；下壓板1763–2222（底休止370／下降483）；按鈕1693 Y351、3100 Y470；筆記2520 Y420；金幣2350、3010；圓氣球2280、3030。 |
| C 升降及高架 | 3200–4450 | 升降3200–3500 Y470↔265、按鈕3360（隨動）；高架3500–4010 Y265、4030–4215 Y329、4240–4430 Y392；氫球3650/3890/4110/4350，依對應平台基線。 |
| D 雙石門 | 4450–5900 | 石門4910、5575（閉合底Y470）；踏階4580 Y414、5113 Y415、5229 Y364、5330 Y414、5777 Y415；按鈕4659/5164/5369/5833；人像5192、5318；金幣4520，圓氣球4480。 |
| E 守衛區 | 5900–7305 | 氫氣瓶5964 Y420；石劍起點6225 Y470、巡邏6115–6465、火把6325 Y282；石槌6780 Y470、巡邏6680–7080、火把6970 Y282；繃帶6070、6620 Y435；金幣6010、圓氣球6120；Eric龕起點7271。 |
| F Eric／出口 | 7305–8085 | 弱點筆記7305 Y420；Eric7465、龕跨E/F至7659；金幣7330、圓氣球7380；地面天井開口7667–7783、中心7725；出口7935。 |

石像、地形、機關、角色、守衛、火把、拾取物與光效均為獨立運行圖層。**正式背景只含連續遠景／固定建築與石龕**；不得把角色、石像、地面、機關、梯子、道具或動態光效重複畫進底圖。禁止沿用老背景鏡射／裁切／重排拼貼。

## 5. 六區正式底圖 2× 輸出規格

每處內接縫兩側各預留64世界px（128源px），外端無 bleed；交疊安全範圍總128世界px，渲染只裁掉新增的 bleed，**核心無縫、無重疊、無拉伸**。所有 PNG 高1080px，以下是正式交付建議檔名與精確畫布尺寸（檔名僅 manifest 範例；待 PM 驗收才註冊）。

| 區 | 世界核心 X | 核心寬 | 左／右 bleed 世界px | 原稿世界 X | 2× 完整 PNG 尺寸 | 2× 核心裁切 x／w |
|---|---:|---:|---:|---:|---:|---:|
| A | 0–1343 | 1343 | 0/64 | 0–1407 | **2814×1080** | 0/2686 |
| B | 1343–3200 | 1857 | 64/64 | 1279–3264 | **3970×1080** | 128/3714 |
| C | 3200–4450 | 1250 | 64/64 | 3136–4514 | **2756×1080** | 128/2500 |
| D | 4450–5900 | 1450 | 64/64 | 4386–5964 | **3156×1080** | 128/2900 |
| E | 5900–7305 | 1405 | 64/64 | 5836–7369 | **3066×1080** | 128/2810 |
| F | 7305–8085 | 780 | 64/0 | 7241–8085 | **1688×1080** | 128/1560 |

Phase A：以整張8085×540世界圖／16170×1080（2×）連續構圖，疊合上述正式原圖、確認五個接縫與 Eric 跨區龕、X7725洞口，不先切分奏效。Phase B 僅於 Phase A PASS 後依核心世界座標切出六張 PNG（含安全延伸），提供實際 manifest、ZIP及六區接縫檢查。現有程式的 V4 adapter 僅在六張 PNG 全部 decode 且尺寸吻合才原子切換；未核准／缺檔仍維持暫存背景，無不存在的資源請求。
