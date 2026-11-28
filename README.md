# Claude Desktop 藝術雕像外觀 · Marble Statues Theme

<img src="docs/preview.gif" alt="夜色裡，米羅的維納斯、摩西、雅典娜、女像柱、奧古斯都、波麗海妮雅與狄摩西尼依序從黑暗中浮現成月光下的大理石，再用金色寫上名字" width="800">

替 Claude Desktop 的 Code 分頁鋪上一片夜色。一尊大理石雕像從黑暗裡慢慢亮起，像被月光照出來；接著衣褶與輪廓的刻痕一道道浮現，最後用金色一筆一筆寫上它的名字，筆尖帶著仙女棒的星火。按輸入框上方的雕像名字，目前的雕像會沉回黑暗，換另一尊浮現；最右邊的按鈕可以放一段巴哈《G 弦之歌》。

A night backdrop for the Claude Desktop Code tab. A marble statue rises slowly out of the dark as if lit by the moon, its creases and outline are drawn in, and its name is written in gold with a sparkler at the pen tip. Press a statue's name above the prompt and the one on show sinks back into the dark while the other rises; the button at the far right plays Bach's Air.

這是社群作品，與 Anthropic 無關。This is a community project, not affiliated with Anthropic.

<img src="docs/statues.png" alt="七尊雕像：米羅的維納斯、摩西、雅典娜、女像柱、奧古斯都、波麗海妮雅、狄摩西尼" width="800">

| 雕像 Statue | 位置 Side | 題字 Title |
| --- | --- | --- |
| 米羅的維納斯 Venus de Milo | 右 right | Venus de Milo |
| 米開朗基羅《摩西》Michelangelo's Moses | 左 left | Moses |
| 雅典娜（朱斯提尼亞尼的密涅瓦）Athena Giustiniani | 左 left | Athena |
| 雅典衛城厄瑞克忒翁神廟的女像柱 Caryatid of the Erechtheion | 右 right | Caryatid |
| 第一門的奧古斯都 Augustus of Prima Porta | 左 left | Augustus |
| 倚石的繆思波麗海妮雅 Polyhymnia, the leaning Muse | 右 right | Polyhymnia |
| 演說家狄摩西尼 Demosthenes | 右 right | Demosthenes |

## 安裝 Install

在終端機的 Claude Code 提示列輸入 (at the prompt of a Claude Code terminal session):

```
/plugin marketplace add guinea19820623-star/marble-statues-theme
/plugin install marble-statues-theme@marble-statues-theme
```

從一般的命令列 (from a shell):

```
claude plugin install marble-statues-theme --marketplace guinea19820623-star/marble-statues-theme
```

在 Claude Desktop 裡 (in the desktop app): 點提示框旁的 **+** → **Plugins** → **Add marketplace**，輸入 `guinea19820623-star/marble-statues-theme`，再按 **Add plugin**。

這個外觀只有深色版。同一個對話一次只會有一個主題，最後套用的那個為準；要換成別的主題，請到 **+ → Plugins** 把不用的主題外掛關掉，再開新對話。The theme is dark only. One theme stands per session, the last one set; to switch, turn the other theme plugin off and open a new session.

## 按鈕 Buttons

| 按鈕 Button | 作用 What it does | 指令 Command |
| --- | --- | --- |
| Venus / Moses / Athena / Caryatid / Augustus / Polyhymnia / Demosthenes | 按正在顯示的那尊：沉回黑暗再重新浮現；按另一尊：目前的雕像沉回黑暗，換那尊浮現。The statue on show rises again; another one takes its place. | `/statue-venus` `/statue-moses` `/statue-athena` `/statue-caryatid` `/statue-augustus` `/statue-polyhymnia` `/statue-demosthenes` |
| Bach's Air（最右邊 far right） | 播放巴哈《G 弦之歌》；播放中按鈕變成 Stop，按下停止。Plays Bach's Air; while it plays the button reads Stop. | `/statue-music` |

按鈕只在這個外觀是目前的主題時出現，換成別的主題就收起來，音樂也會停；外掛不會清除或改動別人的主題。The buttons show only while this theme stands, and the music stops when another theme takes over; the plugin never clears or changes another theme.

音樂在 Windows 上由系統內建的媒體播放器（透過 PowerShell）播放，macOS 用系統的 afplay；沒有播放器的系統不會出聲。On Windows the music plays through Windows' own media player (via PowerShell), on macOS through afplay; a system with no player stays silent.

如果系統設定了「減少動態效果」，背景會直接顯示畫好的雕像。With reduced motion on, the finished statue shows without the animation.

## 怎麼畫的 How it is drawn

- 每尊雕像都來自丹麥國家美術館（SMK）皇家石膏像收藏的 3D 掃描（公有領域標章）。用 Blender 對掃描逐點算出遮罩、深度、表面方向與環境遮蔽，再由程式依月光的亮度把雕像分成十幾層色塊（模糊柔化成大理石的光影）、從深度的轉折刻出衣褶與五官的線，外緣受光的一側描上月光輪廓。整張圖沒有照片或點陣圖，全部是向量。Each statue comes from a 3D scan in the Royal Cast Collection of SMK (National Gallery of Denmark, Public Domain Mark). Blender casts rays at the scan for a mask, depth, surface direction and ambient occlusion; the generator then fills a dozen brightness bands (softly blurred into marble), carves creases where the depth turns, and rims the lit side in moonlight. No photo or bitmap: every mark is a vector.
- 每尊雕像的來源（原作在哪裡、掃描的是哪一件石膏複製品）Where each statue comes from (the original, and the plaster cast that was scanned):

  | 雕像 Statue | 原作 Original | 掃描 Scan (SMK Royal Cast Collection, Public Domain Mark 1.0) |
  | --- | --- | --- |
  | Venus de Milo | 古希臘大理石像，巴黎羅浮宮 Greek marble, Musée du Louvre, Paris | [KAS434](https://open.smk.dk/artwork/image/KAS434) |
  | Moses | 米開朗基羅，羅馬聖伯多祿鎖鏈堂 Michelangelo, San Pietro in Vincoli, Rome | [KAS243](https://open.smk.dk/artwork/image/KAS243) |
  | Athena Giustiniani | 羅馬時代的大理石複製品，梵蒂岡博物館新翼 Roman marble copy, Vatican Museums (Braccio Nuovo) | [KAS255](https://open.smk.dk/artwork/image/KAS255) |
  | Caryatid | 雅典衛城厄瑞克忒翁神廟的女像柱（原件現藏雅典衛城博物館與大英博物館）Erechtheion, Acropolis of Athens (the originals are now in the Acropolis Museum and the British Museum) | [KAS838](https://open.smk.dk/artwork/image/KAS838) |
  | Augustus of Prima Porta | 羅馬大理石像，梵蒂岡博物館新翼 Roman marble, Vatican Museums (Braccio Nuovo) | [KAS65](https://open.smk.dk/artwork/image/KAS65) |
  | Polyhymnia | 羅馬時代的大理石複製品，柏林古代雕塑館 Sk 221 Roman marble copy, Antikensammlung Berlin, Sk 221 | [KAS252](https://open.smk.dk/artwork/image/KAS252) |
  | Demosthenes | 羅馬時代的大理石複製品（原作為 Polyeuktos 的銅像），梵蒂岡博物館新翼 Roman marble copy after a bronze by Polyeuktos, Vatican Museums (Braccio Nuovo) | [KAS629](https://open.smk.dk/artwork/image/KAS629) |

- 題字用 IM FELL English Italic 的字形轉成向量路徑（沒有內嵌字型檔）。The titles are glyph outlines of IM FELL English Italic, turned into vector paths (no font file is embedded).
- 產生圖的程式在 `tools/`，重建方法寫在 [tools/README.md](tools/README.md)。掃描檔和算出來的資料圖很大，不放在倉庫裡。The generator is in `tools/`; how to rebuild is in [tools/README.md](tools/README.md). The scans and maps are large and are not in the repository.

## 致謝與出處 Credits

- 3D 掃描 Scans: SMK – Statens Museum for Kunst, The Royal Cast Collection, Public Domain Mark 1.0 —
  [Venus de Milo KAS434](https://open.smk.dk/artwork/image/KAS434) ·
  [Moses KAS243](https://open.smk.dk/artwork/image/KAS243) ·
  [Athena Giustiniani KAS255](https://open.smk.dk/artwork/image/KAS255) ·
  [Caryatid KAS838](https://open.smk.dk/artwork/image/KAS838) ·
  [Augustus of Prima Porta KAS65](https://open.smk.dk/artwork/image/KAS65) ·
  [Polyhymnia KAS252](https://open.smk.dk/artwork/image/KAS252) ·
  [Demosthenes KAS629](https://open.smk.dk/artwork/image/KAS629)
- 音樂 Music: J. S. Bach, Air from Orchestral Suite No. 3, BWV 1068, performed by the Air Force Strings, United States Air Force Band (from *Collage*, 2000). 公有領域 Public domain (composition: Bach, d. 1750; performance and recording: work of the U.S. Air Force). [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Air_-_Air_Force_Strings_-_United_States_Air_Force_Band.mp3)。剪掉頭尾的靜音、加上淡入淡出、調整音量並轉成 96 kbps。Trimmed of silence, faded, leveled and re-encoded at 96 kbps.
- 字型 Typeface: IM FELL English Italic, © 2010 Igino Marini, SIL Open Font License 1.1.

## 授權 License

程式碼採 MIT 授權；題字字形採 SIL Open Font License 1.1；雕像的圖由公有領域的掃描算出，音樂為公有領域。詳見 [LICENSE](LICENSE)。Code under MIT; title glyphs under OFL 1.1; the statue pictures are computed from public-domain scans and the music is in the public domain. See [LICENSE](LICENSE).
