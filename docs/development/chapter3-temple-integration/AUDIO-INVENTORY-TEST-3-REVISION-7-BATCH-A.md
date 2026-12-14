# 神殿音效清冊 · Revision 7 Batch A

| 用途 | 遊戲檔案 | 來源與播放 |
| --- | --- | --- |
| 救護車警笛 | `rpg-dual-continent-test/chapter3-temple-assets/ambulance-siren-363656-temple.mp3` | 製作人交付的 `u_xg7ssi08yr-ambulance-siren-363656.mp3`。Pixabay 的 [Ambulance Siren](https://pixabay.com/sound-effects/film-special-effects-ambulance-siren-363656/)，作者 u_xg7ssi08yr，項目 363656，適用 [Pixabay Content License](https://pixabay.com/service/license-summary/)。 |
| 爆炸與受傷 | `assets/audio/sfx/chapter3/temple/sfx_hydrogen_explosion.mp3`、共用 `playerHurt` | 沿用 Patch 2D 音效及觸發點。 |
| 療養 | `rpg-dual-continent-test/chapter3-temple-assets/bgm_medical_recovery.mp3` | 沿用療養及倒數畫面既有音樂。 |
| 神殿外重返 | 共用 3-4 場景 BGM | 3-4 載入完成，RPG 結束後回到場景播放。 |

來源 MP3 為 44.1 kHz、雙聲道、19.93 秒。遊戲版剪輯約 4.29 秒，保留雙聲道，隨 440 ms 受傷、1250 ms 駛入、1500 ms 接送、1100 ms 駛離四個階段播放。剪輯包含起頭漸入及末尾淡出，遊戲另套用音效音量及靜音。背景暫停並在重新顯示後依事故時間同步，送醫插圖開始即停止，重整繼續原有療養，不另播警笛。
