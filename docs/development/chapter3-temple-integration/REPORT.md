# Chapter 3-5 Temple Integration Test 1

施工基準 `eca0c75`，累積基準 `93e3c2d`。工程入口為 `rpg-dual-continent-test/`，第一大陸宇宙入口為 `rpg-continent1-universe/`。

## 施工前共用系統清點

| 功能 | 位置與沿用方式 |
| --- | --- |
| 鍵盤焦點與共用切換 | `assets/adventure/keyboard-weapon-switch.js`。保留 Tab 捕獲、失焦清除和小遊戲例外 |
| 武器與 HUD | 大陸入口的 `main.js` 內 `cycleWeapon`、`c2EquipTool`、`drawHUD`、`drawWeaponDogHud` |
| RPG 與星靈引導 | `rpgOpen`、`rpgSetButtonFocus`、`rpgSetTargetHighlight`、`rpgOnTreasureFound` |
| 尋寶與重要物品 | `dogScentTarget`、`updateDogNose`、`checkHiddenTreasure`、`openDiscoveryItemModal` |
| 第二大陸進度與結算 | `c34Start`、`c34Complete`、`c2SettleOnce`、`c2Flow`、`saveInventory` |
| 3-4 瀑布與雨傘 | `chapter3-water-runtime.js`、`chapter3-hero-water.js`、`chapter3-umbrella-diversion.js` |
| 3-5 場景與原型 | `chapter3-temple-entry.js`、`chapter3-temple.js` 及核准暫用素材，其既有關卡布局沿用 |
| 音效 | `sfxPlay`、`sfxLoop`、`sfxStopVoice`，保持既有 SFX 音量設定 |
| 知識筆記與載入穩定性 | 分別由 Draft PR #50 與素材載入獨立工程交付 |
