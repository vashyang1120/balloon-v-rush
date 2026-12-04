# ART-A01～A46 清冊｜2026-12-04 v1.1
以 [Revision 6 工程清冊](https://github.com/vashyang1120/balloon-v-rush/blob/e4ec7ac90b23ed14302dee957e04e75ccac73a46/docs/development/chapter3-temple-integration/ART-INVENTORY-TEST-3-REVISION-6.md) 為最新工程記錄，以下轉錄供長期追蹤。A07 取消、A35 重號需保持兩個來源，不能合併；A44 工程文件寫待驗但總 PM 已驗收，修正為已核可。


工程基準為 Revision 5 的 `4462f894d3407851cc8e2c1b472722c9aa1d1d84`。下表分開記錄交件、總 PM 美術驗收、工程整合及實機簽核。歷史核可若只涵蓋舊版整組畫面，沿用該項紀錄，個別素材仍填「待核對」。本批使用者實機須由總 PM 簽核。

除另註外，遊戲圖檔位於 `rpg-dual-continent-test/chapter3-temple-assets/`，簡稱「場景目錄」。`chapter3-temple.js` 內的引用以下用函式或資料鍵表示。本輪將新來源 PNG 轉成 WebP，保留透明；RPG 立繪縮到高 1020 px，原圖仍可由來源查閱。氣體筆記維持原解析度。

| 編號與版本 | 原圖／交件來源 | 美術驗收 | 工程路徑、引用與狀態 | 工程證據 | 實機簽核 |
| --- | --- | --- | --- | --- | --- |
| A01 神殿拱門 | 已交。埃及神殿拱門與氣球羽翼徽章，規格檔 `ch3_temple_entrance.png` | 已核可 | `temple-portal.webp`，3-4 終點進場 | Revision 3 入口回歸 | 沿用前版 |
| A02 V2 古井入口 | [原圖](https://chatgpt.com/library?file_id=libfile_6a3e7373bcc88191aa7744f6b63c7f10&account_id=personal) | 已核可 | `temple_well_entrance_integrated_v2.png`，`drawHallGround` | Revision 4 接縫、墜落與存檔 | 沿用前版 |
| A03 井內石材 | 井壁延伸有工程成品，交件編號與原圖待核對 | 待核對 | `well-wall.webp`、`well-inner.webp`，`drawWellShaft` | Revision 4 古井畫面 | 個別待核對 |
| A04 一般石造地面 | 已交。金色神殿石砖地面 tile.png | 歷史曾使用；替換已核可 | 一般中段目前取 A17 V2；`sandstone-middle.webp` 是載入備援 | Revision 3 平鋪紀錄 | 沿用前版 |
| A05 地面左緣 | 交件版本待核對 | 待核對 | `sandstone-cliff.webp` 備援鏡像；地下火坑採 A39 專用邊緣 | Revision 5 T01 | 個別待核對 |
| A06 地面右緣 | 已交。金色埃及神殿懸崖磚塊，規格檔 `temple_ground_edge_right.png` | 待核對 | `sandstone-cliff.webp`，`drawTerrainStrip` 的端點及載入備援 | Revision 5 T01 | 個別待核對 |
| A07 坑壁陰影 | 已取消 | 取消 | 無獨立引用 | Test 3 紀錄 | — |
| A08 石造平台 | 已交。石造平台 2172×724，規格檔 `temple_floating_platform.png` | 已核可 | `sandstone-platform.webp`，現行 A39 平台載入失敗時保留繪製 | Revision 5 T03 | 前版個別待核對 |
| A09 井口乾草 | 已交。規格檔 `temple_well_trap_hay.png` | 已核可 | `well-hay-cover.webp`，未開井 `drawHallGround` | Revision 4 首次／重進 | 沿用前版 |
| A10 井底金色乾草 | 已交。規格檔 `temple_well_landing_hay.png` | 已核可 | `well-landing-hay.webp`，井底及井道過場 | Revision 4 左右接縫、長墜落 | 沿用前版 |
| A11 攤位 | 已交。華麗埃及風金砂商販攤位，規格檔 `temple_merchant_stall.png` | 個別簽核待核對 | `merchant-stall.webp`，`stall` | Revision 5 一般／偽裝攤位 | 個別待核對 |
| A12 Rev1 鋁膜空飄氣球 | 已交。金色星形；與 A35 星形組同造型 | 已核可 | `item_mystery_floating_balloon.png`，商品、場景、HUD、飛行 `ball_U` 共用 | Revision 1 載入與事件，Revision 6 三類浮空 | 待驗本輪球束 |
| A13 火把本體 | 已交。 `temple_wall_torch.png` | 已核可 | 同名；`wallTorch`、井道與地下 | Revision 1 繪製、碰火 | 沿用前版 |
| A14 火把火焰 | 已交。 `temple_torch_flame_sheet.png` | 已核可 | 同名；`TORCH_FLAME` 的逐格中心與熱區 | Revision 1 火焰回歸 | 沿用前版 |
| A15 地火 | 已交。 `temple_ground_fire_sheet.png` | 已核可 | 同名；`drawGroundFire` 地火獨立層 | Revision 1 傷害及保護邊界 | 待驗新石坑畫面 |
| A16 V2 氣體筆記 | [繁中文字修正版](https://chatgpt.com/library?file_id=libfile_3fb1ec73111881919be065a059cf08cf&account_id=personal) | V2 核可暫用 | `temple_gas_note_art_a16_v2.webp`，QA 中央展示已接入。正式世界拾取、讀取及收藏等待 PR #50 共用系統 | QA「氣體知識筆記圖稿」 | 待驗 |
| A17 V2 正向平鋪地面 | 已交。 `temple_ground_center_seamless_v2.png` | 已核可 | 同名；`drawTerrainStrip`，一般地面及井口翼 | Revision 3 七連磚、Revision 4 井口接縫 | 沿用前版 |
| A18 V1 抓繩姿勢 | [player_balloon_float.png](https://chatgpt.com/library?file_id=libfile_6ca8bb8f0dbc819198ffc293f4b52496&account_id=personal) | 已核可 | 本輪優先用 A35 指定升空圖；舊 `hero_float.webp` 僅供載入備援，舊檔與 A18 的版本對應待核對 | Revision 6 升空畫面 | 待驗 A35 |
| A19 V1 充氣動作 | [player_gas_inflate.png](https://chatgpt.com/library?file_id=libfile_dcd7d408f368819195784503aafc1c46&account_id=personal) | 前任核對為正式圖 | `player_gas_inflate.webp`，`inflatePose`；氣瓶和球分開繪製 | QA「正式充氣動作」 | 待驗 |
| A20 V2 攤販場景偽裝 | [temple_merchant_disguised_v2.png](https://chatgpt.com/library?file_id=libfile_8515383a54188191a615299a47b8259b&account_id=personal) | 已核可 | 同名，`vendorArt`；RPG 主用 A32 | Revision 5 事故狀態與 503 失敗重試 | 場景沿用前版 |
| A21 V1 入口遮擋右柱 | 已交，1122×1402；獨立圖的原檔名待核對 | 已核可 | 現行用既有拱門同圖重繪前景柱，入口動線已整合 | Revision 3 入門與遮擋 | 個別待核對 |
| A22 V1 Boss 密室 | [temple_boss_arena_bg.png](https://chatgpt.com/library?file_id=libfile_d7e56b70d90881919ef8ecdf115517e5&account_id=personal) | 已核可 | 排入 Test 4 | 無 | — |
| A23 詐術師本體 | 已交。 `boss_trickster_idle.png` | 已核可 | 同名；靜態入庫，等待 Boss 場景 | Revision 5 靜態組裝圖 | — |
| A24 V2 詐術師分層持械雙臂 | 已交。 `boss_trickster_{body,upper_arm_left,upper_arm_right,forearm_left_water,forearm_right_fire}.png` | 已核可 | 同名；靜態入庫，等待 Boss 動作 | Revision 5 靜態組裝圖 | — |
| A25 火砲 | 持械圖併入 A24 V2 | 隨 A24 | A24 的 `boss_trickster_forearm_right_fire.png`；獨立機關留待後續 | Revision 5 靜態圖 | — |
| A26 火球 | 原始製作清單有列；正式獨立交件待核對 | 待核對 | Boss 工項 | 無 | — |
| A27 水柱 | 原始製作清單有列；正式獨立交件待核對 | 待核對 | Boss 工項 | 無 | — |
| A28 練習石牆 | 歷史工單編號；現行模組交件列 A38 | 版本對應待核對 | 工程採 A38 正式練習柱 | QA「練習牆和告示牌」 | 待驗 |
| A29 V1 告示牌、指示牌 | 已交。 [告示牌](https://chatgpt.com/library?file_id=libfile_5645d14ef7488191873003369cbd146d&account_id=personal) · [指示牌](https://chatgpt.com/library?file_id=libfile_9369ccb22aac8191ad517c39c1798aeb&account_id=personal) | 個別簽核待核對 | `temple_notice_board.webp`、`temple_direction_sign.webp`，`drawPracticeSigns` | 地下場景與練習牆 QA | 待驗 |
| A30 V1 小V痛苦立繪 | [xiaov_rpg_hurt_v1.png](https://chatgpt.com/library?file_id=libfile_b6adaa01aaa48191b2bf6d8b1acaee03&account_id=personal) | 正式檔已交 | `xiaov_rpg_hurt_v1.webp`，古井落地及事故重試 RPG。遊戲即時 Hurt 獨立使用 `hero_hurt.webp` | QA「小V痛苦立繪及受傷動作」 | 待驗 |
| A31 V2 一般攤販 RPG | [temple_merchant_rpg_normal_v2.png](https://chatgpt.com/library?file_id=libfile_b4f08ff19a4081918db1dcc9dd755e1d&account_id=personal) | 已核可 | `temple_merchant_rpg_normal_v2.webp`，`c35Merchant`；場景保留前版的 `temple_merchant_normal.png` | 一般攤販瀏覽器回歸 | 待驗 |
| A31B V1 假裝關心 RPG | [temple_merchant_rpg_concerned_v1.png](https://chatgpt.com/library?file_id=libfile_93feedcb8ba081918bd83c480197ded5&account_id=personal) | 正式檔已交 | `temple_merchant_rpg_concerned_v1.webp`，首次問小V有沒有受傷時使用 | QA「首次見攤販」 | 待驗 |
| A32 V1 事故後偽裝 RPG | [temple_merchant_rpg_disguised_v1.png](https://chatgpt.com/library?file_id=libfile_4ce7b040d0cc8191bca6e233e8d947e5&account_id=personal) | 正式檔已交 | `temple_merchant_rpg_disguised_v1.webp`，沿用氫或攤販氣球事故旗標，與場景 A20 同步 | 偽裝攤販瀏覽器回歸 | 待驗 |
| A33 V1 詐術師陰險 RPG | 正式規格檔 `temple_trickster_rpg_sly_v1.png` | 美術紀錄核可 | 等待相關對話施工 | 無 | — |
| A34 V1 詐術師宣戰 RPG | 有交付圖；核定版本待核對 | 待核對 | Test 4 | 無 | — |
| A35 V1 小V升空與球種 | 已交。 `xiaov_balloon_float_v1.png`、`balloon_hydrogen_red.png`、`balloon_helium_blue.png`、`balloon_gold_star.png` | 前任確認抓握指定圖與錨點 | 同名 WebP 飛行與氣球；金星沿用已核可 A12 檔。一般浮空及古井回程共用 `drawFloatPose`／`drawBalloonBundle` | QA 三球種和 15 顆回程；鏡像錨點與顯示數量單元驗證 | 待驗 |
| A35 V1 詐術師戰敗立繪 | 有交付圖；與升空組重號，兩個來源分存 | 待核對 | Test 4 | 無 | — |
| A36 V2 蓬蓬 Pompom | 已交。 `temple_pengpeng_guardian_{body,altar,stone_fx_back,composite}_v2.png` | 本次 PM 已核可 | Revision 7 | 無 | — |
| A37 V3 Eric | 已交。 `temple_eric_guardian_{body,altar,stone_fx_back,composite}_v3.png` | 本次 PM 已核可 | Revision 7 | 無 | — |
| A38 V1 石牆 | 已交。 `temple_wall_{top,middle,bottom,training_pillar}_v1.png` | 已核可 | 同名 WebP；支撐柱與 3 座 28 px 練習牆 | QA「練習牆和告示牌」「東側平台和火把牆」 | 待驗 |
| A39 V1 地火坑及平台 | 已交。 `temple_fire_pit_{left,middle,right,safe_platform}_v1.png` | 已核可 | 同名 WebP 接入坑緣、凹槽及既有站立線；熱區仍用 A14／A15 | QA「地火坑和低天花板」及回歸 | 待驗 |
| A40 V1 低天花板 | 已交。 `temple_ceiling_{left,middle,right}_v1.png` | 前任核對為正式模組 | 同名 WebP 平鋪，沿用兩區原淨高 | QA 火坑／東側天花板 | 待驗 |
| A41 V3 神殿配置 | 已交。 `temple_guardian_hall_concept_v3.png`、分層與鏡位參考 | 本次 PM 已核可 | Revision 7 視覺配置基準。現有場景參考仍在用 | 無 | — |
| A42 V1 分層背景 | 已交。 [模組清冊](https://chatgpt.com/library?file_id=libfile_af883e8577ac819190d7de2e33c4b79d&account_id=personal) | 本次 PM 已核可 | Revision 7 背景組裝與八座守護者 | 無 | — |
| A43 V1 敲擊機關 | 已交。 [模組清冊](https://chatgpt.com/library?file_id=libfile_820cbdc7b19c819196bb4cb55630c2c7&account_id=personal) | 本次 PM 已核可 | Revision 9 待排 | 無 | — |
| A44 V1 升降平台 | 已取得[製作稿清冊](https://chatgpt.com/library?file_id=libfile_c3dc6ab1a2588191be04c1ea0709e254&account_id=personal) | 總 PM 已驗收 | Revision 9 待排 | 無 | — |

舊圖殘留的用途包括載入失敗時的安全備援、井道和一般地面已驗收的場景材質，以及 Revision 7 才更換的遠景。A17 平鋪、古井口和乾草對位沿用 [Revision 4](REPORT-TEST-3-REVISION-4.md)。A23／A24 只有靜態入庫，依 [Revision 5](REPORT-TEST-3-REVISION-5.md) 追蹤。四首 BGM、六種音效和未取得的水聲／救護車音效見 [Revision 1](REPORT-TEST-3-REVISION-1.md) 與 [Revision 3](REPORT-TEST-3-REVISION-3.md)。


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


## A46 V1｜石造聖甲蟲守衛（2026-12-04 本次 PM 驗收通過）
5 PNG＋JSON，實際下載逐張檢視；1536×1024 RGBA、本體 bbox [92,113,1500,941]、站立 Y941、錨點 (796,941)，朝右。inactive/side RGBA 差異0；active/inactive Alpha 差異0；inactive + glow 合成與 active RGBA 差異0。比例圖1280×720，小V225、狗100、聖甲蟲165px。正式檔案 temple_scarab_{inactive,active,side,energy_glow,scale_reference}_v1.png，manifest ART-A46_manifest_v1.json。美術通過，動作與碰撞、HP、攻擊尚未定案，Revision9 候選。禁止將立繪驗收誤認為戰鬥完成。

## A47 V1 石造守衛（2026-12-04）
5 RGBA PNG＋JSON，逐張視覺與像素驗收通過；1024×1536，本體 bbox [52,16,942,1516]，站立Y1516，錨點(497,1516)，朝右；inactive/side RGBA差異0，active/inactive alpha差異0，inactive+glow RGBA差異0。比例參考1280×720：小V225、狗100、聖甲蟲165、守衛315px（1.4倍小V）。正式檔 temple_mech_guardian_{inactive,active,side,energy_glow,scale_reference}_v1.png；[manifest](https://chatgpt.com/library?file_id=libfile_382c2463f05081919c9a6a4ecf9d1cf1&account_id=personal)。僅靜態美術通過，Revision9候選，攻擊/動作未定。
Rev6實機推翻一般平台、攤販、角色基準、A16正常拾取等整合驗收；見QA表，不重新生成已驗收素材。

2026-12-04 製作人確認：爆炸及醫療室療養正式美術未製作，待獨立設計及編號後交美術；不是已交圖載入失敗。A47不變。

2026-12-04｜事故演出美術獨立線，與Patch2A並行準備：A48 V1 氫氣事故爆炸特效；A49 V1 醫療室療養場景；A50 V1 建議新增救護車送醫過場（編號清冊未見占用，待正式定案）。製作順序A48→A50→A49。均未交付、未驗收；先與製作人確認畫面方向，再向美術下達提示詞。現行程式已有blast/room/dark/portal及療養BGM，送醫需後續獨立接入，不混入2A。保留現有事故與回返規則，不改Boss。

2026-12-04 製作人批准事故演出方向及製作順序 A48 V1→A50 V1→A49 V1；A48正式需求發出。透明RGBA、固定畫布與爆心、火光/擴散/煙霧/消散連續幀及獨立衝擊波，無角色、無背景、無文字、無血腥；附逐幀、規格JSON及預覽。待交件與PM實際驗收，不混入Patch2A；A50/A49待後續提示詞。


## A48 V1、A50 V1 獨立美術驗收（2026-12-04）
- A48：[正式 ZIP](https://chatgpt.com/library?file_id=libfile_fd48f41bb2e881918e483ebc2d1cefbd&account_id=personal)，15 檔 CRC 無錯；實際檢視8幀及3附加FX，512×512 RGBA、2048×1024 sheet、中心(256,256)、1040ms。8幀與sheet及APNG逐像素一致，透明邊界完好。美術通過，待工程接入。
- A50：[正式 ZIP](https://chatgpt.com/library?file_id=libfile_907f12866d408191a08ccd99b9aa9278&account_id=personal)，16檔 CRC 無錯；逐張檢視，關門/開門依輪、車身、燈條組合與參考圖逐像素差異均0，x>=266車身關開一致；1536×1024透明畫布，地面 exclusive y772，雙輪中心(434,665)/(1152,665)，車錨點(768,772)。B送醫插圖1920×1080 PNG/WebP，木乃伊繃帶、原角色及氣球小狗、無血腥，通過。繃帶參考為插圖裁切，非獨立遊戲角色，不可誤用。全畫面插圖為送醫敘事過場，戶外背景不取代地下城實際救護車動畫。工程需驗接送動線、角色遮擋、輪地面及燈光；尚未整合。
- A49 V1 下一步：沿用A50-B繃帶造型、正式狗、溫暖病房靜態16:9；不繪UI/倒數，不修改既有療養與回返規則。待交付。


## A49 V1 醫療室療養（2026-12-04）
[正式ZIP](https://chatgpt.com/library?file_id=libfile_02c0b1c8ddf4819185269b8e28e0abb7&account_id=personal)。獨立驗收通過：4檔CRC無錯；PNG/WebP均1920×1080 RGB；3個圖檔大小及SHA256全吻合；3840×1080並排圖左右與正式A50-B、A49原圖逐像素一致。PNG/WebP RGB平均絕對差1.403/255。木乃伊繃帶、狗狗造型、暖光病床及墊高腳均符合；無文字血腥。UI安全區(x420,y950,w1080,h90)，需依實際畫面比例縮放並加對比底。A48/A50/A49正式美術完成，待獨立事故演出工程批次；不代表實機已通過。
