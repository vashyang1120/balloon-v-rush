# Temple Integration Test 3 Revision 3 工程交接

接手基準 `d3848916a91bd04610ec5e7e0dc6ceaba9f9fb09`，延續 Draft PR #52。Revision 2 交接見 [第一批報告](REPORT-TEST-3-REVISION-2.md)。

## Batch A 地形與場景

- 地火坑底與坑口填入既有石材，保留原傷害線與回復點。短平台也套用石板圖。以既有石材延伸地下火把支撐面，井內火把貼向井壁，保留地下各火焰的受熱座標與井道原受熱點。
- 校正兩種氣瓶底部和暫用小狗待機圖的透明邊。小V動作維持共用角色繪製器和原碰撞基線，充氣仍使用暫用動作。
- ART-A17 V2 經總 PM 核可後已整合。保留原始 1448×520 RGBA PNG，繪製只取 y=44–465（含兩端）並等比縮放，同向連續平鋪，不鏡像、不重疊。平鋪頂緣與 y=470 碰撞基線對齊，井口石翼依原圖的上緣重新對位，左右收邊沿用既有邊材。Chromium 記錄至少七塊完整磚的實際繪製位置、比例與正向矩陣，並拼接三個相鄰鏡位呈現連續透視。[連續七塊](evidence-test-3-revision-3/a17-seven-tile-scroll.webp) · [井口兩側](evidence-test-3-revision-3/a17-well-ground.webp)
- 原井口乾草及開始墜落後的 RPG 觸發保留。

## Batch B 入口與 RPG

- 3-4 神殿入口有獨立的 580 ms 跑入段，向右跑並抬升 17 px 至入口石階。原拱門圖的右柱區域在人物後重繪，再淡出切進 3-5。沿用單次結算，同一次入口結算略過一般過關音效。
- 井底第一句改用既有小V痛苦動作圖作為立繪，第二句換回笑臉並採指定台詞。已落井／已讀探索旗標接原存檔，保留重試處理。

## Batch C 裝備與氣球

- 保留 Revision 2 的 3-5 右下方卡片，把第一大陸共用卡片與 1-3 教學也放至操作區上方。放大道具圖，沿用已取得且可用、選取及教學續頁條件。
- 紅、藍及金星沿用既有正式球圖，保留原分組與垂直升空入庫。共用繩點重校至暫用浮空圖的實際抬手，抓握與充氣正式動作仍待素材。

## Batch D 攤販與互動

- 氫氣或攤販空飄氣球事故後，回到神殿及重新載入時一律進偽裝狀態，商店隱藏空飄氣球。原本對攤販的質問只在實際發生其商品事故時出現，避免氫氣瓶事故觸發錯誤台詞。愛心貼布與補給價格沿用原版。
- 氣瓶尋寶保留 Revision 2 的氣瓶物品圖。桌機「互動（E）」共用第一大陸同款畫布提示繪製器，手機保留共用控制按鈕外觀。移除安全落點、火把區重試點的文字。
- 載入曾出現事故的舊檔時補齊首次落地旗標，以免重播初次探索內容。

## Batch E 音效

- 火把與地火維持單一環境聲源，進入有效距離時從低音量漸入，離開距離後淡出，暫停與離場即停。六個正式 SFX 與四首 BGM 沿用前版；古井持續使用獨立墜落慘叫。
- 瀑布循環水聲、氫氣事故救護車音效缺正式交付。等待後才能整合並重做混音驗收。

## Batch F 知識筆記

預留座標 x=1630、y=420，位於井底至攤販的通路。PR #50 的共用永久收藏、閱讀、通用燈泡及隔離鍵已核對。ART-A16 尚無核可的氫（ㄑㄧㄥ）、氦（ㄏㄞˋ）、H₂、He 最終圖，拾取與收藏仍待素材及共用系統接入。

### 觸控驗證修正

手機與平板選單在右下保留切換鍵的操作空間，教學高亮按鈕接收指標長按並抑制手勢後的重複點擊。定向測試使用穩定的實際觸控目標，充氣測試於綠區先放手再擷取畫面。

## Revision 1 的 17 個未通過項

下表對照 Revision 1 的擴大回歸原紀錄。Revision 3 另以同一組八個測試檔重跑，接手基準 27/32，Revision 3 整合後一輪 20/32。Node 統計含有子項失敗時連帶標記的父測試。兩輪使用本地 Chromium 131 與測試存檔。無法只憑一次有時序差異的重跑判定舊玩法回歸。

| # | Revision 1 未通過項 | Revision 3 調查 |
|---:|---|---|
| 1 | 氣球骰子平局音畫 | 接手基準通過，本輪 6962 ms 超過測試上限。並行時輸局也超時；模組及音檔無差異，屬時序待複驗。 |
| 2 | 3-4 狗狗水域鍵盤 | 原測試 Chromium 程序崩潰。接手與本輪桌機、觸控皆通過。 |
| 3 | 3-4 正常流程鍵盤 | 接手已因結算後等待小V之家按鈕超時。由神殿分支正常從 3-4 送入 3-5。本輪同案例更早在引水途中進入 failed，此段仍需獨立重驗。 |
| 4 | 3-4 正常流程觸控 | 接手已出現 RPG 下一步定位超時。本輪另重現舊測試指定的 `#btn-switch-tool` 已在接手版由共用裝備元件隱藏。 |
| 5 | Dual baseline 橫向觸控 | 本輪接手與 Revision 3 通過。原失敗為雨傘補給／存檔的狀態向量不符。 |
| 6 | Dual baseline 3-2 風刃 | 本輪再次觀察最大距離約 483 且到點消散，但取樣沒有命中舊測試預期尾段。接手輪通過，風刃程式未更動，抽樣時序待複驗。 |
| 7 | Dual baseline 父測試 | 由 #5、#6 子項連帶，本輪另見桌機雨傘狀態向量失敗。 |
| 8 | 進場測試第一大陸 PC | 原 Chromium 崩潰，本輪改在測試關卡續玩的等待點超時，接手輪通過。原因待同組單跑複驗。 |
| 9 | 進場測試第一大陸觸控 | 原 Chromium 崩潰；本輪通過。 |
| 10 | 進場測試雙大陸觸控 | 原 Chromium 崩潰；本輪通過。 |
| 11 | 進場測試父項 | 由 #8–#10 子項連帶。 |
| 12 | Revision 5 雨傘復原桌機 | 接手及本輪均重現狀態向量 `[0,1,1,false,false]` 與預期 `[0,6,0,false,true]` 不符，屬接手既有。 |
| 13 | Revision 5 雨傘復原觸控 | 接手及本輪通過。原失敗為補給／重玩狀態向量不符。 |
| 14 | Revision 5 父測試 | 由 #12、#13 連帶。 |
| 15 | Revision 3 雨傘復原桌機（舊預覽） | 接手及本輪通過。原失敗為舊預覽的補給狀態向量。 |
| 16 | Revision 3 雨傘復原觸控（舊預覽） | 接手及本輪通過。原失敗為舊預覽的補給狀態向量。 |
| 17 | Revision 3 雨傘復原父測試（舊預覽） | 由 #15、#16 連帶，本輪通過。 |

另跑的 3-4 新舊畫面比對在接手及本輪都偵測到合法的神殿入口圖預載，因此舊測試的零請求斷言仍失敗。保留該測試結果。另在新定向測試中找到手機卡片蓋住切換鍵及觸控手勢可能帶出額外點擊的問題，已修正並對 3-5、1-3 雙入口分別重跑。

ART-A17 原始 SHA-256 `f489d7c6dd63c1ae43316f59eb7a47a00cb915afd840825528111469e104c7d2`。

## 試玩與驗收證據

工程提交 `40ae94cb547bd9f9ce3e59a8f0000919dde5141f`。已從公開 HTTPS 入口按「開始冒險」並確認啟用 3-5。若首頁顯示來源提示，先按「Open the page」。

- [3-5 固定提交試玩](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/40ae94cb547bd9f9ce3e59a8f0000919dde5141f/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-5) · [3-4 固定提交試玩](https://rawcdn.githack.com/vashyang1120/balloon-v-rush/40ae94cb547bd9f9ce3e59a8f0000919dde5141f/rpg-dual-continent-test/index.html?guest=1&sandbox=1&devtools=1&ch3test=3-4)
- [地下左側地面前後](evidence-test-3-revision-3/left-ground-comparison.webp) · [井內火把前後](evidence-test-3-revision-3/well-torches-comparison.webp) · [地火坑前後](evidence-test-3-revision-3/stone-fire-pits-comparison.webp)。左為接手基準，右為修正版。
- [入口跑入與右柱遮擋](evidence-test-3-revision-3/desktop-portal-running.webp) · [首次井底 RPG](evidence-test-3-revision-3/desktop-well-landing.webp) · [送醫後的偽裝攤販](evidence-test-3-revision-3/mobile-disguised-vendor.webp) · [金星氣球浮空](evidence-test-3-revision-3/04-mystery-balloon-flight.webp)
- 裝備選單三類輸入均在 Chromium 實際長按、選取、關閉。[手機 844×390](evidence-test-3-revision-3/phone-equipment.webp) · [平板 1024×768](evidence-test-3-revision-3/tablet-equipment.webp) · [電腦 1280×720](evidence-test-3-revision-3/desktop-equipment.webp)。前兩項為觸控模擬。

| 驗證 | 結果 |
| --- | --- |
| 最終神殿、裝備、入口及新素材定向 | **18/18**，含原 17 項和正式素材、音效與七塊拼接測試 |
| 單元與資料規則 | 42/42 |
| 活躍跨大陸同步 | 65/65，含 Revision 3 的快取版本 |
| 17 項回歸原因 | 上節逐項比對；同一組八檔在 Revision 3 補地磚前為 20/32，接手輪 27/32。另在獨立 Revision 2 checkout 重跑三份雨傘／風刃套件為 14/18，再次發現風刃尾端取樣及舊雨傘恢復失敗。 |
| 正式資料隔離 | 以 guest 但未開 sandbox 的瀏覽器頁面驗證，入口與 QA 函式不存在，3-5 執行程式和素材沒有請求。測試皆使用沙盒或隔離存檔。 |
| GitHub Actions | 截至交接，工程提交的 GitHub 查詢未回傳 Actions 或 checks 結果。[Draft PR #52 Checks](https://github.com/vashyang1120/balloon-v-rush/pull/52/checks) |

## 尚待交付及實機驗收

- ART-A16 與 PR #50 共用筆記接入。未啟用拾取、閱讀或收藏。
- 瀑布距離水聲、氫氣爆炸送醫的救護車音效、抓球及充氣正式動作。六個既有音效和四首 BGM 已通過載入或播放流程檢查。最終音量聽感等候小V在手機、平板及耳機重聽。
- 地下短平台、支撐面使用既有石材裁切。用手機與平板確認邊沿、地火與牆面是否符合美術標準。
- 待小V比對中央地面、井口銜接、跑入遮擋、重落古井、氫氣送醫後再開攤販、長按裝備切換及浮空。回歸仍有待查案例，交付狀態為待驗收。
- 本批推送限 `test/ch3-5-integration`。main、正式遊戲、正式資料、Boss、3-6 及 Universe Admin 均未變更。
