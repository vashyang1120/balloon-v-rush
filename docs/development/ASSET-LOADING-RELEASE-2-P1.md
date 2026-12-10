# Asset Loading Stability Release 2 – P1
基準：Release 1 `ea040b5dc3908482ef5eaa6376d3de57561292ee`；Release 2 Test 1 `4d86e6a73ffe2bb0c666ff45767e9463d2846103`。Draft #54，未發布。

## 安全範圍
所有原始 PNG 保留；僅加上無損 WebP 傳輸副本與共用 loader 對照。每份原始圖 Git blob SHA 已與基準逐檔核對，Pillow 重新解碼之 RGBA (含透明像素)、尺寸逐位元組一致，來源沒有額外色彩 profile/色彩轉換資訊。原始文件不變，正式跑步/揮劍完整閘門不變。404/415、實際解碼失敗回退原 PNG；短暫斷線仍僅兩次同格式嘗試，重試加入 350–699ms jitter（原 350ms），保留每 origin 429 冷卻與 4 路限制。沒有縮短逾時。
 
| 原始路徑 | 用途 | 原始 bytes | 無損副本 bytes | 減少 bytes | 原始 blob SHA |
|---|---|---:|---:|---:|---|
| assets/adventure/hero/hero_sword_attack_v2_01.png | 揮劍必要影格 | 1157319 | 607764 | 549555 | 001546ff6ead1308a44e6c0831bd665c3ff7e422 |
| assets/adventure/items/balloon_round_red.png | 共用拾取/終點 | 926687 | 519198 | 407489 | ae9a7575447080c75a8f121dbdbd9dba1f6b3a67 |
| assets/adventure/hero/hero_sword_attack_v2_03.png | 揮劍必要影格 | 1116236 | 573650 | 542586 | eea87b5011d587b7a6ea273881701e7f86f07577 |
| assets/adventure/hero/hero_sword_attack_v2_02.png | 揮劍必要影格 | 1133009 | 583340 | 549669 | d9830e5af5e584f92ad4b1c06dfd1cd3de78559c |
| assets/adventure/hero/hero_sword_attack_v2_04.png | 揮劍必要影格 | 1182323 | 614036 | 568287 | 1e4deae4d2c7fbb360fcaabf45278eb00c78c566 |
| assets/adventure/hero/hero_sword_attack_v2_05.png | 揮劍必要影格 | 1222503 | 633936 | 588567 | 7a9efdbd768201ea88dd0b9b6af2dd069d2b4dbb |
| assets/adventure/backgrounds/chapter1/chapter1_bg_mid.png | 首關背景 | 1825888 | 1433294 | 392594 | 4dd636789e032c93f5f2501bad3b7d24d4ed0087 |
| assets/adventure/backgrounds/chapter1/chapter1_bg_far.png | 首關背景 | 1995039 | 1534020 | 461019 | 3d89b972c23306b9924597e269473720b5e9e0b8 |
| assets/adventure/backgrounds/chapter1/chapter1_bg_near.png | 首關背景 | 2182745 | 1733376 | 449369 | eb9e8b40a0d14e2d3838fdcf0a5cca6550886660 |
| assets/adventure/items/coin_gold.png | 共用拾取/終點 | 1265564 | 797144 | 468420 | cf503c877a84e06e2e10b6c4d4b832dd6e76f150 |
| assets/adventure/hazards/chapter1/chapter1_spike.png | 首關尖刺 | 1274380 | 984186 | 290194 | 88777a9e3ba66ed565e33bd6a2b8d90c9a6f2b58 |
| assets/adventure/tiles/chapter1/chapter1_ground_tile.png | 首關地面 | 1832267 | 1429192 | 403075 | 00ac0dc996f2a5a570599627d84edbafff5c8c91 |
| assets/adventure/items/adventure_goal_flag.png | 共用拾取/終點 | 1379426 | 980318 | 399108 | f0c2dab3ef6ebb6f8a7f4fd5ce59c85769a0128e |
| assets/adventure/backgrounds/chapter1/foreground/chapter1_fg_gift_pile.png | 首關選用前景 | 1669090 | 1340040 | 329050 | da8fee493d8fb49edc257b8693cfe53ff02572ed |
| assets/adventure/backgrounds/chapter1/foreground/chapter1_fg_flower_hill.png | 首關選用前景 | 1800416 | 1394508 | 405908 | 8309ad237c2d4fc08a253a2c51a444d8607b70a0 |
| assets/adventure/backgrounds/chapter1/foreground/chapter1_fg_balloon_rabbit_blue.png | 首關選用前景 | 1497711 | 1137924 | 359787 | ce5af52f28d237483acf0477f1bd618660822df3 |

合計 23,460,603 → 16,295,926 bytes，減少 7,164,677 bytes（30.5%）；4 Mbps 純傳輸理論差約 14.33 秒，並非實測首次可操作時間。16 項不一定全部位於 gate blocking 關鍵路徑，禁止直接扣除理論差當成實測。

## 其餘素材
首關需要正式 idle/jump/fall/hurt、五格正式跑步與揮劍、普通蠍子、橘子家族基本款、背景、地面、平台、尖刺、四件道具。重甲蠍、槌影格、後期 RPG、第二章與 Boss 仍沿用原有按關卡載入機制。漫畫與世界地圖、開場 RPG、小V之家已具獨立載入邏輯；漫畫會自己排程素材。不能未驗證就提前放行首關必要影格或在漫畫期間塞滿共享慢速網路。保持原有流程及 fallback。兩個入口的 1-1 現在使用 entryChapter1 子群組，僅排除 3 張首關沒有的坑洞邊緣/陰影（不刪除素材）；其他關卡及測試入口維持完整 chapter1，進關時依原閘門載入。
 
## 驗收
- 本地 Node 單元 5/5（含 429、stall/idle deadline、transfer ceiling、前景提升、無損 URL fallback）。
- GitHub Actions 另執行實際完整素材、重試、快取與新 WebP 缺檔 PNG fallback 瀏覽器案例；等待實際結果，未宣稱通過。
- 4 Mbps/90ms 無快取瀏覽器重新測量尚待完成。舊 PR 記錄 107s / 92 / 52.4MB 與 66s / 54 / 32.5MB；不是本輪重新量測。

Chromium 本機獨立解碼驗證：16/16 尺寸一致、透明 RGBA 原始像素解碼（Pillow）完全一致；Canvas 白底合成各通道差異最多 1/255（Chromium PNG/WebP alpha rounding 所致）；不透明背景 0 差異。Chrome 本機 PNG 單張約 9–17ms、WebP 約 14–29ms，解碼差異遠低於傳輸節省。原始 PNG 保留。
固定 SHA 三版 CDP 基準測試記錄到 entry-screenshots/p1-cold-load.json；尚未完成。
## 實測後定位的最後一個頻寬競爭點
先前在開機 window.load+300ms 直接下載小遊戲窗景 2,585,872 bytes，即使尚未進之家。本次將小遊戲窗景移至既有小V之家預載流程（共用 h2Load 已解碼圖，共用排程與快取），保留同一個原有模糊/淡化處理。讀取遮罩關閉後，其尚待下載的裝飾影格降為背景優先，若再打開原畫面可提升回 INTERFACE；不刪除或縮短動畫。

## 同條件本機 Chromium 實際測量（4 Mbps / 90 ms / 冷快取）
以三份固定版本的 HTML、JS、CSS 從 GitHub 取回重建本機 HTTP preview；所有網路圖/音訊原檔先後核對 83 個 Git blob SHA（50 個 Release 2 路徑與 33 個額外基準路徑），全部相符。16 個 WebP 副本 SHA 與遠端提交相符。固定版本 P1 實際測試程式 SHA `7820643d27b0c95caa51a1063ae487bd368f46fd`；本次後續提交僅測試清冊與同步規則，不改 runtime。CDP downloadThroughput=500000 B/s, latency=90ms; 每次新瀏覽器 context, HTTP cache 禁用，不載外部 SDK。測試模式 nocomic=1；按下開始與可跳過的原有地圖/RPG，實際 ArrowRight 造成 player.x 增加才計為可操作。並非觀看完整漫畫的正常路線時間。

| 版本 | 必要素材就緒 | 第一次實際角色移動 | gate 同源請求（開始/完成） | gate 完成 body bytes | 移動時同源請求（開始/完成） | 移動時完成 body bytes |
|---|---:|---:|---:|---:|---:|---:|
| Release 1 | 107.187s | 107.569s | 91/89 | 52,388,932 | 92/90 | 52,426,654 |
| Release 2 Test 1 | 65.756s | 80.006s | 53/52 | 32,496,628 | 59/58 | 39,576,518 |
| P1 最終 | 47.221s | 62.395s | 52/50 | 22,304,838 | 58/56 | 29,854,492 |

原工程報告 92 / 54 為約值。本次同源啟動請求 91 / 53，另有一筆外部 Universe SDK（測試隔離中止，不納入 bytes），計入該請求即 92 / 54。bytes 僅實際完成之 response body，尚在途請求未計入完成容量；不宣稱為總傳輸封包。整個遊戲的其他章、漫畫、之家、小遊戲以原有 gate/場景資產記錄另行下載。

### Release 2 Test 1 首次 gate 請求清冊（53 同源＋1 外部）
| # | 檔案 | 用途 | 分類 | response body bytes（若稍後完成亦列完整） | gate 時 |
|---:|---|---|---|---:|---|
| 1 | `rpg-continent1-universe/` | 入口 HTML/CSS/JS | 入口／既有備援 | 40603 | 完成 |
| 2 | `rpg-continent1-universe/style.css` | 入口 HTML/CSS/JS | 入口／既有備援 | 185833 | 完成 |
| 3 | `assets/adventure/entry-reliability.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 6010 | 完成 |
| 4 | `rpg-continent1-universe/balloon-dice.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 5706 | 完成 |
| 5 | `rpg-continent1-universe/balloon-dice-interaction.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 8274 | 完成 |
| 6 | `assets/adventure/asset-loader.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 9473 | 完成 |
| 7 | `rpg-continent1-universe/main.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 2004580 | 完成 |
| 8 | `rpg-continent1-universe/balloon-dice-audio.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 12633 | 完成 |
| 9 | `rpg-continent1-universe/universe-official.js` | 入口 HTML/CSS/JS | 入口／既有備援 | 24508 | 完成 |
| 10 | `assets/player.png` | 原有主角備援 | 入口／既有備援 | 146997 | 完成 |
| 11 | `assets/adventure/ui/loading/loading_boot_house_01.png` | 開機讀取動畫 | 開場讀取介面 | 1020221 | 完成 |
| 12 | `assets/adventure/hero/hero_idle.png` | hero:idle | 當前關卡必要 | 93175 | 完成 |
| 13 | `assets/adventure/hero/hero_jump.png` | hero:jump | 當前關卡必要 | 139702 | 完成 |
| 14 | `assets/adventure/hero/hero_fall.png` | hero:fall | 當前關卡必要 | 122406 | 完成 |
| 15 | `assets/adventure/hero/hero_hurt.png` | hero:hurt | 當前關卡必要 | 95146 | 完成 |
| 16 | `assets/adventure/hero/hero_run_v3_01.png` | heroRun:v3:run01 | 當前關卡必要 | 192261 | 完成 |
| 17 | `assets/adventure/hero/hero_run_v3_02.png` | heroRun:v3:run02 | 當前關卡必要 | 190980 | 完成 |
| 18 | `assets/adventure/ui/home/window_continent_01.png` | 未進小V之家時的小遊戲窗景 | 可延後（P1 已移出首載） | 2585872 | 完成 |
| 19 | `assets/adventure/hero/hero_run_v3_03.png` | heroRun:v3:run03 | 當前關卡必要 | 174159 | 完成 |
| 20 | `assets/adventure/hero/hero_run_v3_04.png` | heroRun:v3:run04 | 當前關卡必要 | 198668 | 完成 |
| 21 | `assets/adventure/hero/hero_run_v3_05.png` | heroRun:v3:run05 | 當前關卡必要 | 199619 | 完成 |
| 22 | `assets/adventure/hero/hero_sword_attack_v2_01.png` | heroSword:1 | 當前關卡必要 | 1157319 | 完成 |
| 23 | `assets/adventure/hero/hero_sword_attack_v2_02.png` | heroSword:2 | 當前關卡必要 | 1133009 | 完成 |
| 24 | `assets/adventure/hero/hero_sword_attack_v2_03.png` | heroSword:3 | 當前關卡必要 | 1116236 | 完成 |
| 25 | `assets/adventure/hero/hero_sword_attack_v2_04.png` | heroSword:4 | 當前關卡必要 | 1182323 | 完成 |
| 26 | `assets/adventure/hero/hero_sword_attack_v2_05.png` | heroSword:5 | 當前關卡必要 | 1222503 | 完成 |
| 27 | `assets/adventure/items/coin_gold.png` | item:coin | 當前關卡必要 | 1265564 | 完成 |
| 28 | `assets/adventure/items/balloon_260_blue.png` | item:b260 | 當前關卡必要 | 497009 | 完成 |
| 29 | `assets/adventure/items/balloon_round_red.png` | item:round | 當前關卡必要 | 926687 | 完成 |
| 30 | `assets/adventure/items/adventure_goal_flag.png` | item:goalFlag | 當前關卡必要 | 1379426 | 完成 |
| 31 | `assets/enemies/scorpion/scorpion_walk_01.png` | scorpion_normal:walk1 | 當前關卡必要 | 123688 | 完成 |
| 32 | `assets/enemies/scorpion/scorpion_walk_02.png` | scorpion_normal:walk2 | 當前關卡必要 | 152730 | 完成 |
| 33 | `assets/enemies/scorpion/scorpion_walk_03.png` | scorpion_normal:walk3 | 當前關卡必要 | 147775 | 完成 |
| 34 | `assets/enemies/scorpion/scorpion_walk_04.png` | scorpion_normal:walk4 | 當前關卡必要 | 146661 | 完成 |
| 35 | `assets/enemies/scorpion/scorpion_hurt_01.png` | scorpion_normal:hurt | 當前關卡必要 | 139987 | 完成 |
| 36 | `assets/enemies/orange/orange_idle_01.png` | orange:idle | 當前關卡必要 | 159204 | 完成 |
| 37 | `assets/enemies/orange/orange_warning_01.png` | orange:warning | 當前關卡必要 | 217900 | 完成 |
| 38 | `assets/enemies/orange/orange_spray_01.png` | orange:spray | 當前關卡必要 | 145856 | 完成 |
| 39 | `assets/enemies/orange/orange_oil_spray_01.png` | orange:oil01 | 當前關卡必要 | 108455 | 完成 |
| 40 | `assets/enemies/orange/orange_oil_spray_02.png` | orange:oil02 | 當前關卡必要 | 92586 | 完成 |
| 41 | `assets/enemies/orange/orange_oil_spray_03.png` | orange:oil03 | 當前關卡必要 | 114642 | 完成 |
| 42 | `assets/enemies/orange/orange_cooldown_01.png` | orange:cooldown01 | 當前關卡必要 | 190380 | 完成 |
| 43 | `assets/enemies/orange/orange_cooldown_02.png` | orange:cooldown02 | 當前關卡必要 | 158047 | 完成 |
| 44 | `assets/adventure/backgrounds/chapter1/chapter1_bg_far.png` | ch1:far | 當前關卡必要 | 1995039 | 完成 |
| 45 | `assets/adventure/backgrounds/chapter1/chapter1_bg_mid.png` | ch1:mid | 當前關卡必要 | 1825888 | 完成 |
| 46 | `assets/adventure/backgrounds/chapter1/chapter1_bg_near.png` | ch1:near | 當前關卡必要 | 2182745 | 完成 |
| 47 | `assets/adventure/platforms/chapter1/chapter1_platform_long.png` | ch1:plat_long | 當前關卡必要 | 1029399 | 完成 |
| 48 | `assets/adventure/platforms/chapter1/chapter1_platform_short_wood.png` | ch1:plat_shortWood | 當前關卡必要 | 878061 | 完成 |
| 49 | `assets/adventure/platforms/chapter1/chapter1_platform_short_cloud.png` | ch1:plat_shortCloud | 當前關卡必要 | 704347 | 完成 |
| 50 | `assets/adventure/tiles/chapter1/chapter1_ground_tile.png` | ch1:groundTile | 當前關卡必要 | 1832267 | 完成 |
| 51 | `assets/adventure/hazards/chapter1/chapter1_spike.png` | ch1:spike | 當前關卡必要 | 1274380 | 完成 |
| 52 | `assets/audio/bgm/chapter1_balloon_forest_bgm.mp3` | bgm:chapter1 | soft 音樂 | 1539689 | 完成 |
| 53 | `assets/adventure/ui/loading/loading_boot_house_02.png` | 開機讀取動畫 | 開場讀取介面 | 1058900 | 仍下載 |
| 54 | Universe shared SDK（外部） | 身分唯讀 SDK | 入口外部 | 0（隔離中止） | 未下載 |

### 失敗注入本機驗證（最終程式）
4/4：正式跑步圖斷訊後個別重試且成功影格未重抓（失敗影格共三次）；前景 503 允許啟動但標示部分缺失、恢復後獨立重試；無損揮劍副本 404 只請求一次、回原始 PNG 一次，其他揮劍無重抓；1-1 不下載三張坑洞，完整章節清單保留。共用 loader 單元 5/5 已通過；正式 CI 仍需核對完整回歸及固定 SHA 公開訪客沙盒。多人等分頻寬測試另記，不等於實體多人 Wi-Fi 保證。
