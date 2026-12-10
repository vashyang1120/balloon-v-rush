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