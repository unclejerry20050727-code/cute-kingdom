# 🎮 可愛國 — 開發進度

> 第 1~18 輪細節 → [PROGRESS-archive.md](PROGRESS-archive.md)（11-10 分出，保持主檔輕量）

## 第十九輪：雲霄飛車升級（Jerry 要求 11-08）

需求：路線要長一點；最初爬升後要有令人加跳加速的大俯衝；中間要有 360 度旋轉（垂直迴環）。

### 設計決策（11-08）
- **新路線**（~100u，舊 ~40u，2.5 倍長）：站點(6,0.6,4)→爬坡(峰 y≈10.5~11)→**大俯衝**(Δh≈10，底速≈17)→平直段→**垂直 360° 迴環**(R=3，x≈24.5，底 y0.8 頂 y6.8)→起伏山丘×2→回到站點旁結束(3,0.8,4)
- **物理調整**：FRICTION 0.25→0.18（比例阻力吃速太狠，18e 調太硬）；G/BOOST/V_MAX 不變
- **迴環門檻**：v≥~15 入環可過（√(4gR)+損耗）；大俯衝底速 17.3 扣除平直段 10u 後 ≈15.5 → 不踩也能過、踩了更猛（V_MAX 24）
- **失敗行為**（保留）：低速入環→過不了頂→車往回溜出迴環（v 下限 -4）→踩踏板重試；環頂停住（tan.y=0 觸發停住條件）也能踩踏板再衝
- **車廂視覺**：迴環區（t∈LOOP_T）車廂/玩家改朝環心偏置（掛在軌道內側），其餘區段世界 up；parkedTrain 從 t0.18（爬坡段）搬到 t0.02（站點平段）
- **星星**：STAR_TS 重設——俯衝中 1 顆、環頂 1 顆、後段山丘 2 顆（依弧長實測定 t）
- 無新中文文字 → 不用重跑字型

### 子任務
- 19a ✅：新軌道幾何（park3d.js buildCoasterTrack 新點列+管 220 段+支柱 28+parkedTrain 搬站點）＋迴環車廂偏置（park-coaster.js _updateVisual）＋QA 截圖（本 commit）
- 19b ✅：FRICTION 0.25→0.18、STAR_TS [0.27,0.585,0.766,0.89]（俯衝中/環頂/丘1/丘2）＋QA 騎行模擬（本 commit）
- 19c ✅：peek-park.mjs 星星步驟改動態讀星 t＋11 套件回歸全 PASS＋README 更新（本 commit）；發布見下

### 19a 完成細節（11-08）
- **軌道**：25 點 cp、L=113.2u；關鍵 t：峰 0.197（y10.7）、俯衝底 0.351（y0.7）、環底入口 0.502、環頂 0.585（y6.8）、環底出口 0.668、丘1 0.766（y5.0）、丘2 0.890（y6.0）
- **迴環視覺**（park-coaster.js _updateVisual）：t∈[0.50,0.67] 時 car/rideBill 改朝環心 (24.5,3.8,9) 偏置（car +0.55、bill +1.9），其餘段世界 up；量測 carY=6.25（環頂軌道 6.8 下方）✓
- **樹位移**：[24,8]（擋迴環）→ [28,4]（全景仍疊環右上角）→ 最終 **[-18,8]**（左側空草地，全景迴環完全露出）
- **QA**（dotfile 已刪）：L=113.2 ✓、非融合區最小距離 0.67u（環底入口/出口相連點，正常）✓、環頂倒掛截圖 ✓、0 pageerror ✓；截圖 /tmp/qa19a-{pano,looptop,loopside}.png
- **已知視覺**（共平面迴環幾何不避免）：入口平直段在環近側牆下、出口平直段在環遠側牆下，兩側各 ~1.5u 管面交疊（max 0.4u）——在軌道實際相連處，全景距離下約幾 px，可接受；不升環底（升 1.7 會使入環速 14.2→10.7 破不踩過環）
- **QA 截圖技巧**（19c 可參考）：靜態截圖前 monkey-patch `ParkCoaster._updateVisual=()=>{}` 凍結跟車相機＋手動相機 (33,6.5,9) lookAt(24.5,4.2,9)（環側視）＋`rideBill.rotation.y=Math.PI/2` 強制朝相機（正常遊戲 rotation 隨跟車相機、無此問題）＋隱藏 #park-prompt

### 19b 完成細節（11-08）
- **常數**：FRICTION 0.25→0.18（比例阻力吃速太狠，舊值不踩也到不了環頂）；STAR_TS [0.33,0.5,0.68,0.88]→[0.27,0.585,0.766,0.89]（依 113u 弧長實測：俯衝中/環頂/丘1頂/丘2頂，環頂星在環上方 y8.4 很醒目）
- **QA 完整騎行**（自動踩 v<10、dt×3 加速）：4/4 星、maxV 18.9、環頂 minV 11.1（輕鬆過）、7 次踩完成；0 pageerror；中途截圖 /tmp/qa19b-hills.png（跟車視角正常）
- **失敗行為修正**（實測 vs 設計文件）：低速入環**不會回溜**（v 下限 -4 是防禦死碼）——停住條件 `v<0.25 && tan.y>=-0.05` 在環牆上坡段必然先觸發→車**停在環牆**（t≈0.513，環底 v3.35 只爬得動 Δh≈0.28u）＋「停住了」提示；踩踏板重試每次爬 ~2.8u 弧，~4 踩可破環（每踩 v=7→7²=49 能量 vs 環頂需 36Δh）——比回溜直覺性更好，保留現行為、不修物理
- 量測：環底入口 v≈3.35（t0.47 v4 純物理）→停 t=0.513；踩後 t→0.523 繼續爬 ✓

### 19c 完成細節（11-08）
- **peek-park.mjs**：雲霄星星步驟 t=0.31 固定注入→改動態讀 `ParkCoaster.stars[0].t`（新軌道 1 號星在 0.27 俯衝中，舊值會 miss）
- **11 套件回歸全 PASS**（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park）
- **README**：3D 遊樂園章節雲霄飛車項目改「113u 長線/大俯衝/360° 垂直迴環環頂倒掛/低速入環停環牆重試」
- **回歸重跑 shots/ 113 檔**：逐檔無 fuzz compare 全 0px（純 PNG 重新編碼位元組差異，像素零改變）→ git checkout 還原，不進 commit
- 無新中文 UI 文字→字型不動
- **發布**：push 3adb686→Pages `built`→live smoke PASS（線上 L=113.2/FRICTION 0.18/新 STAR_TS/0 pageerror）

> 📌 **接手筆記**（11-08 更新）：**第十九輪全部完成並發布上線** ✅（19a 8022af0、19b 137ade0、19c 3adb686、發布確認本 commit）。線上版 https://unclejerry20050727-code.github.io/cute-kingdom/ 已可玩新版雲霄飛車（113u 長線/大俯衝/360° 垂直迴環）。等 Jerry 新回饋（尤其實測：迴環倒掛手感、踩踏板節奏、iOS 效能）。

## 第二十輪：雲霄飛車再加長＋重量感＋4 迴環＋地底隧道（Jerry 要求 11-08）

需求原文：「雲霄飛車長度加長 2 倍、速度慢一點才有重量感，太快又沒慣性像假的，360° 的圈圈要有 4 個，還要有個洞鑽進地底再出來，朝上衝出地面來的時候眼睛過曝看到太陽刺眼光芒，在俯衝或刺激的時候有尖叫聲，俯衝時畫面有加速線條」

### 設計決策（11-08）
- **新路線**（目標 ~220-240u＝113u 的 2 倍）：站點→爬坡（峰 y≈11）→**大俯衝#1**（Δh≈10）→**迴環1**→連接段→**迴環2**→**鑽入地底**（軌道沉到 y<0，地面 240×240 平面自然遮住）→地底段 ~15u→**陡坡衝出地面**（EMERGE 點）→俯衝#2→**迴環3**→連接段（踩踏板保勢）→**迴環4**→起伏山丘×2→回站點
- **4 個 360° 垂直迴環**：R≈2.5-3，交替 y-z / y-x 平面；cp 用輔助函數生成（迴環每 30° 取點），不再手寫 25 點
- **物理重量感**（20b 調）：G 18→10、FRICTION 0.18→0.13、BOOST 7→5.5、V_MAX 24→16——加速慢/頂速低/慣性大；Node 模擬驗證：自動踩（v<9 踩）可走完全程、4 環皆可過（環頂 v>0.5）；全 ride 目標 ~35-50s
- **迴環視覺泛化**：park-coaster.js 單 LOOP_T/CENTER→`LOOPS` 陣列（每環 {t0,t1,cx,cy,cz}，t 範圍量測後填），_updateVisual 找 t 所屬環算 up
- **隧道視覺**（20a）：入口/出口各一個圓環拱門（TorusGeometry）＋地底段每 ~2u 一顆自發光小燈（emissive 橘）；**地底暗模式**：t 在隧道區時 scene.background/fog lerp 到暗色 (0x2a2320)、Hemisphere 0.95→0.25、sun 0.75→0.05（出洞還原）
- **太陽過曝**（20c）：index.html 加 `#park-sunflash`（白色徑向漸層、pointer-events none）；t 跨越 EMERGE_T（y 由負轉正）觸發一次：opacity 1→0（~1s CSS transition）＝眼睛過曝刺眼感
- **加速線條**（20c）：`#park-speedlines`（repeating-conic-gradient 放射線＋徑向 mask 只留外緣）；俯衝（tan.y<-0.45）加 .on（opacity/scale transition），離俯衝移除
- **尖叫聲**（20c）：audio.js 加 `sfx('scream')`（合成：saw 880→520 0.3s＋square 1180→700 0.22s＋短 yelp 1400→900；走既有 tone() 模式）；觸發：陡俯衝 tan.y<-0.45 或入環瞬間（t 跨環入口），cool-down 1.8s 防連發
- **星星**：維持 4 顆（文字/字體不動）：俯衝#1 中/迴環2 環頂/出洞後/最後山丘——t 值 20a 量測後填 STAR_TS
- **無新中文 UI 文字**→不用重跑字型、不改 ?v=（style.css 加新規則即可，index.html 本就不加版本號）

### 子任務
- 20a 📋：新軌道幾何（輔助函數生成 cp、4 環＋隧道＋山丘、L~220-240u、Tube 段數/支柱/停列車調整）＋Node 量測（L/每環 t 範圍/EMERGE_T/自相交檢查）＋隧道靜態視覺（拱門/地底燈/暗模式）＋QA 截圖（全景/地底/出洞/環）
- 20b 📋：物理重量感常數＋LOOPS 泛化 up 向量＋Node 全 ride 模擬＋瀏覽器騎行 QA
- 20c 📋：太陽過曝 flash＋加速線條＋尖叫聲＋STAR_TS 量測填入＋瀏覽器 QA（flash/speedlines class 觸發、scream 呼叫計數）
- 20d 📋：peek-park.mjs 回歸確認＋11 套件＋README/PROGRESS 收尾＋發布

> 📌 **接手筆記**（11-08）：第二十輪開工。軌道輔助函數放 park3d.js buildCoasterTrack 內（`loop()` 產生 12 點）；量測用 Node require three.min.js（同 19a）；自相交檢查排除共平面迴環融合區（19a 手法）；QA 截圖放 /tmp；地底截圖相機跟車即可（暗模式自帶氛圍）。

### 20 進行中 checkpoint＋terminated 對策細切（11-10）

**terminated 原因分析**：128k context window＋Playwright 長跑（SwiftShader ~200ms/frame）＋一次大量讀檔 → 會話中斷。**對策**：
1. 狀態即時寫檔（本節）✅——任何時候 terminated 都能從這裡接上
2. 剩餘工作切 ≤8 個小步，每步＝單 edit/單 script→驗證→commit
3. QA script：waitForFunction 帶 timeout、一次 ≤3 張截圖、不同步灌 >100 幀
4. 讀檔用精確 grep/sed 抽取，不整檔讀
5. dotfiles（.route20/.m20/.sim20）20 輪收尾後刪

**精確現況**（20a-20c 代碼全部完成＋瀏覽器靜態/騎行 QA 通過，見下方 20-1~20-4 實測）：
- ✅ `test/.route20.mjs` 路線定案：L=221.0、峰 y10.9@0.104、隧道底 y-4.5@0.498、入洞 0.453/出洞(EMERGE) 0.545（地底 20.5u）、L1 0.190→0.283(top .237)/L2 0.338→0.433(top .385)/L3 0.583→0.676(top .629)/L4 0.740→0.825(top .782)、自相交 0；隧道加深到 -4.5（跟車相機能鑽地底）、返程改繞 L4 環東側
- ✅ `test/.sim20.mjs` 物理全過：G8/F0.12/BOOST5.5/VMAX16/DRAG1.5，thresh8/10/12 三檔自動踩皆 done、0 stops、maxV 15.4-17.6、minInLoop ≥8.0、ride 15.4-18.8s
- ✅ STAR_TS 實測：[0.140, 0.385, 0.545, 0.908]（俯衝#1中 y5.43/L2環頂 y6.40/出洞 y0.17/丘2頂 y5.54）
- ✅ `js/park3d.js`（部分）：init 存 hemi/sun 參考＋C_DAY/C_NIGHT/darkK/underground；ground DoubleSide（地底草地天花板）；update() 地底暗模式 lerp（bg/fog/hemi 0.95→0.21/sun 0.75→0.05）
- ✅ `js/park-coaster.js`（全）：新常數＋STAR_TS＋軟上限＋跨越事件（出洞→_sunFlash、入環/陡俯衝→scream cd1.8s）＋多環 up（讀 park.coasterLoops）＋相機地底 clamp（p.y<-0.15→camUp=min(4,max(0.15,-0.35-p.y))、park.underground flag）＋speedlines（tan.y<-0.45 toggle .on）＋_sunFlash（白閃 1.1s+whoosh）＋_cleanup 清特效
- ✅ `js/audio.js`：sfx('scream')（saw 880→520/square 1180→700/yelp 1400→950）
- ✅ `index.html`＋`css/style.css`：#park-sunflash（徑向白閃）＋#park-speedlines（conic 放射線+mask，.on opacity .75）
- ⚠️ 中間狀態安全：park-coaster.js 讀 park.coasterLoops/tunnelT 都有 if 保護，park3d.js 未重寫前不會崩（只是暫時沒多環 up/沒隧道特效）

**剩餘小步**（每步做完即 commit）：
- 20-1 ✅：park3d.js buildCoasterTrack 重寫（cp 抄 .route20.mjs＋loop() helper＋Tube 400＋52 支柱＋coasterLoops/tunnelT 量測＋隧道拱門×2＋地底燈×19）
- 20-2 ✅：node --check 通過＋瀏覽器靜態 smoke（L=221、coasterLoops 4 環、tunnelT e0.453/x0.545、0 error）→ commit cd8dfd6
- 20-3 ✅：靜態 QA 截圖 3 張（/tmp/r20-01-pano / r20-02-underground / r20-03-emerge）：全景 4 環＋支柱＋站台正常；地底=綠草地天花板＋橘燈串＋黃拱環
- 20-4 ✅：騎行 QA（dt×3、自動踩 thresh10，test/.ride20.mjs）：**4/4 星、maxV 16.07、minY -4.5、maxT 1（全程）、underTime 1.34s、maxDarkK 0.98、flash 1、whoosh 1、scream 6、loopDone [T,T,T,T]、pageerror 0**——全數達標
- 20-5 ✅：commit（代碼 cd8dfd6＋QA/PROGRESS 6c95517）
- 20-6 ✅：20d 回歸 **11/11 全 PASS**（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park）
- 20-7 ✅：README 雲霄條目改 20（221u/4環/隧道/過曝/尖叫/加速線）＋PROGRESS 收尾＋dotfiles（.m20/.route20/.sim20/.ride20）已刪
- 20-8 ✅：push 8f25404→Pages 部署完成；live smoke（https://unclejerry20050727-code.github.io/cute-kingdom/）：L=221、4 環 t 全對、tunnelT 0.453/0.545、#park-sunflash/#park-speedlines 存在、0 pageerror——**第二十輪完工** 🎉

### terminated 事故诊断（11-12 修正版，已用 session JSONL＋server 實證完成）

**先前「context 爆掉」的推測不準——真兇是模型生不成大 tool call：**
1. 中斷 session 檔 21MB/1858 行；最後模式＝assistant(edit) → context_edit(replacement:null 刪訊息) ×3 → 死
2. 三個 edit toolCall 的 arguments **只有 `path`、缺 `edits`**＝輸出在巨大 tool call 剛開始時就結束
3. 三次嘗試各跑 6~6.5 分鐘（server 實測 10.6 tok/s）≈3800~4100 output tokens（含 thinking）後被切
4. 對 server 做受控實驗：裸 4600-token 串流**正常完成**（478s、HTTP 200、finish_reason=length）→ server 串流健康、maxTokens 32768 也沒問題
5. 小 tool call（bash/短 edit）全部成功
→ 結論：**27B 小模型對超長結構化輸出（~100 行 JS 的 edits JSON）提前收尾/JSON 破損**，pi 缺參數→刪訊息重試→再失敗×3→terminated

**強制規則（20-1 起執行，已驗證有效）**：
1. 單一 edit 的 oldText+newText ≤ ~4KB（超了就拆多個小 edit）
2. tool call 前文字極簡（1~2 行），不寫長解釋
3. 大 write 拆成多次 append；QA 輸出只留關鍵數字
4. 每小步即 commit（斷了可續）

**建議 Jerry（可選）**：pi 改用 `--thinking low`（thinking 吃 token 又吃時間）；45 分鐘 compaction 產出 92KB 垃圾摘要（27B 不擅長長摘要）
**server 實測**：vLLM 0.28.0 @192.168.220.201:18080、10.6 tok/s、max_model_len 131072、串流健康

## 第二十一輪：雲霄飛車手感修正（Jerry 要求 11-13）

6 項需求：
1. **速度降一半**（太快太假玩具）：V_MAX 16→8、BOOST 5.5→2.75、初速 5→2.5（G 不變）
2. **主角坐姿面朝前**（背朝後跟車），**偶爾回頭看螢幕**（隨機+尖叫時回看一下）
3. **360° 環起終點錯開**（現在重疊）：環前後 cp 抬高→入環下坡/出環上坡，坡道分歧
4. **L3/L4 拉近**→720 雙連環感
5. **加速線條更明顯**（style.css #park-speedlines 強化）
6. **左右彎道畫面水平傾斜**（相機 bank：∝v²·水平曲率，上限 ~25°，平滑 lerp；出遊玩還原 up）

### 子任務（每步 ≤4KB edit＋commit）
- 21-0 ✅：PROGRESS 計畫＋commit
- 21-1 ✅：讀 park3d.js cp 陣列＋loop() 現狀（診斷重疊/L3-L4 間距）
- 21-2 ✅：test/.route21.mjs 新路線（環坡錯開＋L4 拉近 L3）＋Node 量測（L/環 t/tunnelT/星 t/自相交）

### 21-2 最終路線設計（已量測通過，test/.route21.mjs）
**量測**：L=221.3；環 t：L1[.190,.275] L2[.337,.423] L3[.581,.668] L4[.710,.789]（頂 .232/.380/.625/.750）；tunnelT e.451/x.544；星 s1 .140 s2 .380 s3 .544 s4 .908；minY -4.5；**自相交 hits: NONE**
**環設計**（關鍵）：
- loop() 改為 **15° 密度、th 15..330（22 點，不含底點）**；底點 B 另放 cp（進/出各過 B 一次，環=330°弧＋進出弧線≈完整 360°）
- 每環：進坡沿**環面法線側（橫向）**繞行、只貼底才匯入 B；出弧（L330→dep1）掃向**對側** → 起終點錯開、不再與環底側墻同走廊重疊
- L1 yz x25：進坡 +x 繞（25.8/.8,-6.8→26.6/.85,-7.8→25.6/.8,-8.7→B），出弧 -x 側（dep1 23.3/.85,-11.0）
- L2 xy z-14.5：進坡 -z 繞（17/1.5,-15.5→15.2/.85,-15.3→14.4/.8,-14.7→B），出弧 +z 側（dep1 13.4/.85,-12.8）
- L3 yz x-10：進坡 +x 繞（-8.2/.85,.5→-9.2/.8,1.3→B），出弧 -x 側遠切（dep1 -11.4/.85,4.0→-9.5/.9,5.0）
- L4 xy z5.5（從 (2,9) 移到 (-4,5.5)，緊接 L3→720 感）：進坡 +z 繞（-6.6/.85,7.0→-5.4/.8,6.6→B），出弧 -z 側（dep1 -2.5/.85,4.3）
- 結尾：L4 後連接線抬高 (3/1.5,8.5→6.0/3.0,10.3) 避開終點回線 (7.5/.7,9)→(7/.7,5.5)
**教訓**（重要）：
1. 環底交會殘差（進坡末段 vs 出弧跨底帶）無法幾何消滅（兩管皆終/始於 B）→ 檢查器對「兩點皆在環底 B 0.75u 內」的對豁免（設計內小交越）；長融合帶（>0.75u）仍會被抓
2. 出弧 dep1 要「遠切」（離底 1u+、側向 1.3u+）才不會在底帶與進坡相撞
3. 管中心線距離 <0.65 = 管面相交（半徑 0.3×2）；0.65-0.75 貼臉不算撞
- 21-3 ✅：park3d.js route 21a（commit 4cd3e3e，瀏覽器量測對 Node）
- 21-4 ✅：park-coaster.js 半速常數（G5/BOOST2.75/VMAX10/v0 2.5）＋STAR_TS [0.140,0.380,0.544,0.908]＋sim 兩模式全過（aggressive 22.1s 4/4 星 0 停 maxV11.2；gentle 29.6s 4/4 星 0 停）
- 21-5 ✅：park-coaster.js 相機 bank（∝v²・水平曲率、clamp ±25°、camera.up 傾斜）＋主角坐姿面朝前（弧長前顧 1.2u 穩定航向）＋偶爾回頭（隨機＋尖叫觸發 1.2s）＋完賽面朝相機
- 21-6 ✅：style.css 加速線條強化（線更粗密亮、mask 外扩、fade 更快）
- 21-7 ✅：靜態 smoke（L=221.3/4環/隧道 .452/.544 全對）＋騎行 QA（實時：4/4 星、maxV 11.2、minY -4.5、flash 1、scream 8、4環全過、lookBacks 8、faceFwd 0.95、maxBank 24.7°、camUp 還原 1、0 pageerror）
- 21-8 ✅：截圖驗證（shots/r21-01~05：坐姿背影/彎道傾斜 20.6°/720 雙環/環坡錯開/乾淨 bank 17°）
- 21-9 ✅：回歸 11/11 全 PASS（peek-park 踏板斷言改 3 連踩——半速 BOOST 2.75 單踩 v≈2.4）＋README 雲霄飛車段更新（半速/坐姿面朝前/回頭/720/彎道傾斜）＋刪 8 個 temp dotfile
- 21-10 ✅：push bd8d44f→Pages 部署；live smoke（https://unclejerry20050727-code.github.io/cute-kingdom/）：THREE r128、L=221.3、VMAX10/BOOST2.75/G5、#park-speedlines/#park-sunflash 在、紋理切換在、0 pageerror——**第二十ー輪完工** 🎉

### ✅ 第二十一輪完成（11-14）——等 Jerry 新回饋
> 📌 **接手筆記**（11-14 更新）：**第二十一輪全部完成並發布上線** ✅（21-3 4cd3e3e、21-4 f33dec9、21-5 f2a1e8f、21-6 00e9508、21-7 7bedf38、21-8 eb5ccc7、21-9 75cba0f/bd8d44f）。21 輪 6 項手感修正全完成：半速（頂速 16→10）／坐姿面朝前＋偶爾回頭／環坡錯開／720 雙連環／加速線條強化／彎道相機傾斜 ±25°。截圖 shots/r21-01~05。線上版 https://unclejerry20050727-code.github.io/cute-kingdom/ 已可玩。等 Jerry 實測回饋（半速感/回頭頻率/720 連環感/bank 傾斜度）。截圖教訓：SwiftShader ~4fps（22s 車程實時 ~137s）、browser close 會卡→腳本末尾 process.exit(0)、長等待用頁內 rAF Promise。

---

## 第二十二輪：軌道順暢度（2026-07-27 晚間）

> Jerry：「部份軌道不順再修順一點」。目標：消除 route 21a 毛刺/急 S 彎，保留 4 環＋隧道＋星光結構與物理平衡。

### 22-1 順暢度量測 ✅（test/.smooth22.mjs，4000 點取樣）

| # | 位置 | t | 嚴重度 |
|---|------|---|--------|
| 1 | L1 入口鉤 (25.8,.8,-6.8) | 0.180 | k=**93** 尖鉤（最糟） |
| 2 | 低谷 V (10,.9,14.5) | 0.877 | 146°/3.2u 反向 |
| 3 | 隧道出口尖峰 (-5.5,2.6,-2) | 0.556 | 114°/4.3u |
| 4 | L1 出口擺 (23,2.2,-14.2) | 0.296 | 107°/3.7u |
| 5 | L4 入口 S (-6.6,.85,7.0) | 0.772 | 105°/3.9u |
| 6 | L3 出口 (-11.4,.9,4.0) | 0.673 | 104°/4.2u |
| 7 | L2 出口→地底 x 反向 (10.5,1.2,-12.8) | 0.408 | 91°/3.9u |
| 8 | 進站前 (7,.7,5.5) | 0.978 | 83°/4.1u |
| 9 | hill2 頂 U 轉 (2,3,14.5) | ~0.94 | ~92°（cp 推估） |

### 22-2 修復設計（cp 重排，環/隧道/星光結構不變）

1. **L1 入口**：移除 U 形 S 鉤 → 陡坡底掃到 +z 側 (29,.8,-5.5)，平滑左轉進 B（方向角連續 ~135°/4.5u）
2. **低谷**：V→寬 U（10.5,1.2,13.8）→（10.8,.9,15.2）→（10,.9,16.5）→（7.5,2.5,16.8）
3. **隧道出口**：尖峰 2.6u 降為 ~0.9u 圓坡 (-5.8,.8,-2.4)
4. **L1 出口**：加中點 (22.6,1.5,-13.2)、(20.5,1.8,-14.8) 拉寬
5. **L4 入口**：連續左轉 90°/6u，z≥6.3 避環面
6. **L2 出口**：x 反向改平滑掃（14.2,.85,-13.3）→（12.6,.7,-12.7）→（10.8,-.6,-12.4）
7. **hill2 U 轉**：（3,4.5,15.8）→（1.4,3.2,15）→（1,2,13.4）→（3.2,1,12.2）
8. **進站前**：加 (6.9,.7,7.2)、(5.8,.75,5.6)

### 22-3 重測＋物理驗證（待做）

- 重測自交/環 t/隧道 t/星光 t/max k/S 彎；STAR_TS 按新 t 更新（同一特徵點）
- 重寫 .sim22.mjs 雙模式：4/4 星、0 停、22~30s、maxV≤~11.5
- ride QA＋截圖＋11 回歸＋部署

### 交接（22-1 完成）

- 量測腳本 test/.smooth22.mjs 保留到收尾；cp 改在 js/park3d.js buildCoasterTrack 21a 區塊
- 地界：地面 240×240，新線 x≤29 / z≤16.8 安全
- 環體安全距：管 r0.3，中心線 <0.6 = 撞；L4 環面 z=5.5（環體 z 5.2~5.8）
- 若物理失衡：微調 G/boost，勿再改 V_MAX

### 22-2 實施結果（✅ xIntersect NONE，max k 2.73）

最終 cp 調整歷程（.smooth22.mjs 每步重測，L 224.9→230.4）：

1. **L1 入口**：最終採「大 U 繞開環」：(28,.8,-8)→(28.2,.8,-5.0)→(27.4,.8,-4.4)→(26.5,.8,-4.7)→(26.1,.8,-6.2)→(26.0,.8,-8.3)→B(25,.8,-9)。
   - 尾段走 +x 側下抵 B：θ345 續弧點 (25,-8.28) 離 U 尾 0.49u 碰撞 → 尾點改 (26.1,-6.2)/(26.0,-8.3) 後 clearance 1.05u ✓
2. **loop() 加 n 參數**：L1/L4 用 23 點（345° 續弧消出弧曲率尖峰 k6.2/3.4）；**L2 用 22 點（330°）**：345° 的 θ345 點 (14.725,-14.5) 擠出弧→B 切線，B 尖峰 k5.5；**L3 也用 22 點**：θ345 點 (-10,1.275) 離入口線 0.54u 碰撞
3. **L2 出口**：θ330 切線方向 (0.966,0,0.26) → cp (14.4,.85,-13.9)→(13.5,.85,-13.1)→(12.2,.7,-12.7)→(10.8,-.6,-12.4)
4. **L4 入口**：(-10.3,.9,5.3)→(-8.3,.9,6.3)→(-6.4,.9,7.0)→(-5.2,.85,6.8)：末兩點 z 須 ≥6.8（入口弧 sag 到 z6.05 會撞環底弧，21a 水位 z6.6-7.0 安全）
5. **L4 出弧**：θ345 切線 (+x) 但須避環起弧 θ25-30（z5.5）→ 三段漸降 z：(-4.1,.65,5.35)→(-3.5,.6,5.05)→(-2.8,.7,4.6)→(-2.2,.85,4.4)（各段彎角 13-21°）
6. **低谷**：(10.5,1.2,13.8)→(10.8,.9,15.2)→(10,.9,16.5)→(7.5,2.5,16.8)（V→U，129°/3.6u）
7. **hill2**：(5,5.5,15.5)→(3,4.5,15.9)→(1.2,3.3,15.3)→(0.6,2.2,13.8)→(1.2,1.3,12.4)→(2.6,1.0,11.8)→(5.0,1.0,11.8)（97°/3.9u）
8. **隧道出口**：(-5.5,2.6,-2)→(-5.8,.8,-2.4)（尖峰 2.6u→圓坡）
9. **L1 出口**：(23.8,.8,-9.2)→(23.3,.9,-11.2)→(17,1.5,-15.5)
10. **進站前**：(7.5,.7,9)→(6.9,.7,7.2)→(5.8,.75,5.6)

**最終量測（node test/.smooth22.mjs）**：
- L=230.4u；minY -4.5（隧道底）；xIntersect **NONE**
- loops t：[.203,.285,.244] [.338,.423,.38] [.565,.647,.606] [.693,.773,.733]
- tunnelT {e:.437, x:.537}；stars {s1:.136, s2:.38, s3:.537, s4:.9}
- max k=2.73 @ t.6983 (B4 入口 dip 單點)；其餘峰 ≤2.57（L1 B 2.57、L1 出弧 2.57、L3 B 2.51）
- S 彎 10 處全為連續轉/環身（最大 169°/4.0u @ L1 U 頂），無髮夾

**自交檢查規則（.smooth22.mjs）**：M=1200、d<0.65 報、雙點同在環底 B 1.0u 內豁免（環底雙重通過區是結構性的：入口弧+環底弧+出口弧都經 B 附近）

**已知小瑕疵**：L4 環底 B4 處入口 dip（z5.36）與出弧（z5.2）管面重疊 ~0.3u（21a 就有，環底最低點 y0.6-0.8，遊戲中幾乎不可見；後續有空再磨）

### 22-3 重測＋物理驗證（✅ 完成）

- [x] **STAR_TS** 更新 [0.140,0.380,0.544,0.908]→**[0.136,0.380,0.537,0.900]**（22a 實測）
- [x] **test/.sim22.mjs 雙模式**（複製 park-coaster.js 物理 G5/F0.12/BOOST2.75/V_MAX10/DRAG1.5/v0 2.5）：
  - aggressive（v<9.5 每幀踩）：22.7s、4/4 星、0 停、maxV 11.2 → **PASS**
  - gentle（v<5 才踩）：30.2s、4/4 星、0 停、maxV 10.4 → **PASS**
- [x] **ride QA**（test/.ride22.cjs：真實 Space 每 200ms＋page 內 recorder patch Park3D.update 累 dt）：
  - 23.6s、maxV 10.7、minY -4.5、**0 停、4/4 星**、bankMax 24.4°、faceFwd 0.75（≈5 次回頭，同 21a）、0 pageErr
  - 5 截圖 committed：shots/r22-01-l1u / 02-l1loop / 03-l3loop / 04-l4loop / 05-valley
- [x] **11 套件回歸全 PASS**：flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park（跑完 git checkout -- shots/ 還原基線）
- [x] 部署＋live smoke

---

# 第二十三輪：剩餘少部份軌道再修順（12-?? Jerry：「大部分軌道都順了，少部份軌道不順再修順一點」）

## 23-1 ✅ 精測量測（N=4000→8000，.smooth22.mjs）

N=8000 揭露真實峰（N=4000 全低估）：
| t | k | 區域 | 結構 |
|---|---|---|---|
| 0.7748 | **4.51** | L4 出弧 (-2.6,0.7,4.4) | cp(-2.8,4.6)→(-2.2,4.4) 間 38° 急轉集中 |
| 0.2066 | **3.66** | L1 環底入口 (25.0,-9.0) | U 尾 -x 向抵達 B，B 強迫切線 40° 錯角 |
| 0.6985 | **3.05** | L4 入口 dip (-3.7,5.4) | B4 切線 35° 離 +x → dip+急轉 |
| 0.7004 | 2.90 | L4 θ15 區 | 環底→圓弧過渡（結構性） |
| 0.2802 | 2.58 | L1 θ345 出弧 | 出弧 cp 拽 θ345 往 -x 34° |
| 0.2880 | 2.44 | L1 出弧 cp(23.8,-9.2) | cp 角 |
| 0.6402 | 2.50 | L3 環底入口 | 29° 切線錯角 |

其餘全場 <2.5（山丘/隧道/进站/低谷 U 皆 OK）。S 彎清單不變（皆設計 U 彎）。

## 23-2 ✅ 修法（一處一修，每修完重測 top15+xIntersect+route）

1. [x] **L4 出弧**（k4.51）：22a 三 cp 換成 z 梯度分散三 cp `(-3.35,0.62,4.85)/(-2.4,0.68,4.55)/(-1.2,0.8,4.4)`（z 底 4.4 延伸、轉角均攤）。中途試過加密 cp `(-0.5,1.1,4.7)` → k6.35（y 過衝尖峰，廢棄）。結果：k4.51→out of top15（≤2.5），probe 出弧 vs 環 min d=0.107（僅 B4 匯入點本質連續段）
2. [x] **L1 環底入口**（k3.66）：U 尾末 cp (26.0,-8.3)→**(25.9,-7.9)**（plan 原案 25.7,-8.0；(25.75,-8.5) 試過 → k5.43 z 段 Hermite 速度集中，廢棄；取 Δ/slope≤1.5 平衡點）。結果：k3.66→out of top15；probe 尾 vs 環出弧 min d=0.477、d<0.6 長 0.86u（B 匯入＋θ345 kiss，22a 乾淨版 min 0.65 但有 k3.6 紬——順暢 vs 淨空取順暢）
3. [x] **L4 入口 dip**（k3.05）：末入口 cp (-5.2,6.8)→**(-5.4,6.4)**（B4 切線 35°→23°）。結果：k3.05→out of top15；新 xIntersect 4 pair d0.60-0.65（入口路徑 vs 環 θ345 弧 5cm 管縫，與 22a 豁免區內 kiss 同量級，只是新近點落在 nearB 1.0u 半径外，記錄在案可接受）
4. [~] **L1 θ345 出弧**（2.58）：**不動**——已達 ≤2.6 目標；移 (23.8,-9.2) 會改 B 切線、反噬剛修好的入口側
5. [~] **L3 環底入口**（2.52）：**不動**——已達目標

**最終（N=8000）**：max k = **2.579**（L1 θ345 出弧，達標 ≤2.6）；L=230.2；getLength 227.4 不變；minTrackY -4.5；loops `[[0.2,0.285],[0.337,0.423],[0.565,0.647],[0.69,0.772]]`（L4 起 0.692→0.690）；tunnelT {0.436,0.537}；stars {0.136,0.38,0.537,0.9}（**STAR_TS 不需改**）；xIntersect 4 pair（上列 L4 入口 kiss）

commit：`ce02e58` Round23 23-2（js/park3d.js 三組 cp + .smooth22 resync）

## 23-3 ✅ 驗證

- [x] **物理 sim（.sim22.mjs）**：aggressive 22.7s/4星/0停/maxV11.2、gentle 30.2s/4星/0停/maxV10.4——與 22a 完全一致 PASS
- [x] **ride QA（.ride22.cjs，真踏板+計量）**：`{time:23.6, wallSec:149, maxV:10.7, minY:-4.5, stops:0, stars:4/4, bankMaxDeg:24.3, faceFwd:0.67, frames:466, finished:true, pageErr:0}` PASS
- [x] **截圖目視**：L1 U 入口（軌道平滑無融合）/ L4 環＋入口坡道（外觀乾淨）/ L4 出弧→終點爬坡（平滑）——shots/r23-*.png 3 張
- [x] **11 套件回歸全 PASS**：flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park（跑完 git checkout -- shots/ 還原基線）

## 23-4 ✅ 部署

- [x] push `b987582..9b68f62`（23-1/23-2/23-3 共 3 commit）
- [x] live smoke PASS（three 128、L 227.4、pageErr 0）＋live park3d.js 確認 5 個 23a cp 生效

---

# 第二十四輪：小遊戲新功能（Jerry 要求：甜甜圈接接樂 3 項＋摩天輪鳥群 1 項）

1. 甜甜圈接接樂：
   - (a) 接到時手向上伸出的視覺效果
   - (b) 來不及接時可「飛撲接」（動作鈕撲出去擴大接取範圍）
   - (c) 新增不能接的物品（🧨 炸彈：接到扣星）
2. 摩天輪：空中鳥群攻擊，玩家要閃躲（A/D 座艙內移動）

## 24-1a 基礎：catch pose＋redrawPlayer pose 參數＋新 sfx（flap/boom）
## 24-1b 接住反饋：0.6s 舉手 pose＋prompt「接住!」
## 24-1c 飛撲接：action() 0.45s 衝刺＋傾身＋大接取盒＋冷卻
## 24-1d 炸彈：25% 出 🧨，接到 -2★＋boom＋爆炸視覺
## 24-2a 鳥群：3 隻（身體/頭/喙/拍翼）繞輪 r=10.5
## 24-2b 俯衝 AI（預警→直線撲→迴位）＋A/D 閃躲＋中 -1★／閃過 +1★
## 24-2c headless 截圖目測（catch 3 狀態＋wheel 鳥撲/閃躲）
## 24-3 驗證：11 回歸＋push＋live smoke

## 24-1 ✅ 甜甜圈接接樂完成（3 commit）

- [x] `1263ffb` 24-1a：catch 舉手 pose（character.js POSES）＋redrawPlayer(dir,t,walking,pose)＋sfx flap/boom
- [x] `c9adb10` 24-1bcd：park-catch.js——接住 0.6s 舉手 pose＋⚡飛撲（action 0.45s、2.6x 速、傾身 -0.55rad、大接取盒 3.0x2.6、冷卻 1.2s）＋🧨 炸彈（後 5 秒 25% 出現、接到 -2★＋爆炸 fx＋boom、漏掉不罰）
- [x] `408c5d0` 24-1e：特寫鏡頭（start+update：camera (px,3.4,1.0) lookAt (px,2.0,Z)；3/4 角試過但站牌擋臉→改正面，細桿居中可接受）
- [x] headless 驗證 .catch24.cjs PASS：站點流（nearStation+Park3D.action()）＋清甜甜圈強生成：接住 score+1+pose／飛撲 score+1+lean／炸彈 score-2+flash+fx／abort 清理全過
  - **教訓：ParkCatch.start() 不能直接呼叫**（park.ride 沒設→Park3D.update 不會 drive 它，timeLeft 凍結）→ 要用 Park3D.action() 站點流（ride22 同款）
- 截圖目視 OK：/tmp/c24-02 舉手／c24-03 飛撲傾身／c24-04 爆炸球（背景過山車管可接受）


## 24-2 ✅ 摩天輪鳥群閃躲完成（2 commit）

- [x] `5438c29` 24-2ab：park-wheel.js——3 鳥盤旋 r10.5（與玩家同平面 z=HUB.z+0.8）＋每 3.2s 輪流鎖定 1.7s 後預測位置（0.8s 蓄力轉向＋0.9s smoothstep 直線俯衝）＋A/D 閃躲 pOff ±1.2（速 2.2、無輸入指數回中）＋prompt 計數＋action 鍵改註解無效
- [x] `3bb5f5a` 24-2：落點幀判定修正＋紅身預警＋headless 驗證
  - **bug 與修正**：連續判定會誤判俯衝弦線中途擦過已閃避的玩家（玩家閃 +1.2x 正好在鳥來路旁，d≈0.76<0.95 誤判被啄；dtg≤0.25 窗口也不夠）→ 改**只在落點那一幀判定**（鳥恰好抵達預測落點：人在 = 被啄、閃開 >0.95 = 閃過）。預測精確：wheelAngle 恆 0.5 rad/s 線性積分，debug 數據證實落點與玩家 base 位置完全重疊
  - 預警色修正：藍身＋紅 emissive 疊成粉紅 → 攻擊時鳥身直接變紅（0xe8504a＋emissive 0x5a1414），藍→紅對比清楚
  - 俯衝排程 guard：lap < 2π-1.2（每 lap 3 撲 @2.0/5.2/8.4s，全周期 2.95s 均在一圈結束前完成）
- headless `.wheel24.cjs` **PASS**：星星 s.got 屏蔽基線 → 第 1 撲站立不動 = 被啄 -1★（col 0、dodges 0、invuln 1.5）／第 2 撲 right 閃 = 閃過 +1★（col 1、dodges 1）／abort cleanup（birds 0、pOff 0、ride 清）／pageErr 0
- 截圖目視 OK：/tmp/w24-01 盤旋（藍鳥×2 可見）／w24-02 俯衝（紅身直撲）／w24-03 閃過（prompt「★ 1（🐦 閃躲 x1）｜🐦 閃過! +1★」）
- 設計備忘：閃過判定 = 落點時 |pOff_now − pOff_lock| > 0.95（預測已烘焙 lock 時 pOff → 防站點卡位）；全閃 1.2 有 0.25 餘裕；invuln 被啄 1.5s／閃過 0.5s（蓋過 pass 0.45s 防回中被擦）

## 24-3 ✅ 回歸＋push＋live smoke 完成
- [x] `57da7a3` 11/11 回歸全 PASS（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park）＋shots/ 還原
- [x] push `9b68f62..57da7a3  main -> main`
- [x] live markers：park-wheel.js:9／park-catch.js:19
- [x] live smoke：`SMOKE22: {…"stars"4/4 參數不變…,"pageErr":0} PASS: smoke22`

---

## Round 25（Jerry 回饋）

1. 雲霄飛車：少數不順軌道改換作法——**鏡頭穩定器**（lookAt 點低通濾波和緩角度，不硬修幾何）
2. 遊樂園 UI：右上角 🌟 星星數與 🔊 聲音開關重疊 → 星星移到左側
3. 甜甜圈接接樂：
   - 接住 pose 手要明顯向上伸（現在只有手、看不出「伸出來接」）
   - 飛撲時手要朝飛撲方向伸
   - 特寫鏡頭太近來不及接 → 拉遠
4. 摩天輪：
   - A/D 閃身太難躲（鳥左右飛來，左右躲沒用）→ 改**跳躲**
   - 輪圈與雲霄飛車軌道同色（都 0xe2574c 紅）→ 換色

## 25-1 雲霄飛車鏡頭穩定器（look 點低通濾波）
## 25-2 UI：🌟 徽章右移 78px 避開 🔊
## 25-3 接住 pose：手舉過頭頂（-58→-105，肘跟進）
## 25-4 飛撲 pose：diveR/diveL 手朝飛撲方向
## 25-5 接接樂鏡頭拉遠：(px,4.6,4.2) lookAt (px,3.0,Z)
## 25-6 摩天輪跳躲：⚡ 抛物線跳 0.9s/2.2u、冷卻 1.4s、落點 3D 判定
## 25-7 摩天輪輪圈換紫 0x9b6fd8
## 25-8 驗證：11 回歸＋push＋live smoke

## ✅ Round 25 完成記錄（25-1~25-8 全完）

| 項 | 作法 | 驗證 |
|---|---|---|
| 25-1 鏡頭穩定器 | park-coaster.js 加 `smLook` 低通濾波（lerp 係數 1-e^(-6dt)），bank 方向與 lookAt 用平滑後點；位置仍跟車 | .ride22 PASS：23.6s/4星/0停，bankMax 24.3° |
| 25-2 UI 重疊 | .park-star right 16px→78px（🔊 46px+16 右距+16 間距） | /tmp/ui25-topright.png：徽章與 🔊 分開 |
| 25-3 接住 pose | character.js catch：手 -45→-108（頭頂≈-88、髮頂≈-88 之上），肘 -55→-87 | canvas 級 /tmp/d25-tex.png 雙手過頭頂；node 純函數 hL/hR y≈-108 |
| 25-4 飛撲 pose | diveR/diveL 手朝飛撲方向平伸；park-catch ~15fps 重繪 dive pose、撲完還原站姿 | .shot25c pageErr 0；/tmp/c25-02-dive-pose.png 右臂平伸 |
| 25-5 接接樂鏡頭 | 相機 (px,4.2,3.2) lookAt (px,3.2,Z)（fov 52 不變）；甜甜圈 y≈7-8 進畫面 ≈1s 反應；站牌柱/招牌退到 local z=-1.5 不擋臉 | .catch24 PASS；/tmp/c25-03-falling.png 3 個甜甜圈在上半部 |
| 25-6 摩天輪跳躲 | A/D 側閃→⚡ 跳（動作鍵/Space/E）：JUMP_T 1.0s、JUMP_H 2.2、冷卻 1.4s；鳥鎖座艙基礎位，落點幀 jumpH>0.95 即閃過（安全窗口 s∈(0.02,0.78)）；_predictPlayer 移除 pOff | .wheel25 PASS：被啄/跳躲+1★/冷卻擋二連/結算 cleanup（player 回站、wheelSpeed 0.25） |
| 25-7 摩天輪換色 | 輪圈 0xe2574c→0x9b6fd8（紫）；內環黃/座艙彩/頂旗紅保留 | /tmp/w25-02-overview.png：紫輪 vs 紅雲霄管清楚區分 |
| 25-8 回歸 | 11/11 PASS（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park）；shots/ 已還原 | 見下方 push/live smoke |

## Round 26（Jerry 回饋）

1. 甜甜圈接接樂：
   - 接到時手已明顯上伸 → 頭頂 🙌 icon 重複，移除（僅 catch pose）
   - 特寫鏡頭還是太近來不及接 → 再退遠（y6.4/z8.6 lookAt y4.2，甜甜圈 y≈10.5 進畫面 ≈1.5s）
2. 摩天輪：
   - 跳躲仍難（鳥上下飛來）→ 改 **A/D 左右躲 ＋ ⚡ 跳躲** 雙模式（鳥鎖定位後玩家再位移即閃過）
   - 特寫鏡頭太近來不及躲 → 改**全景固定鏡頭**（對準輪心、fov 60，整輪＋鳥群全可見）
   - 摩天輪放大 1/2（r 7.5→11.25、hub 9→13.5），RIDE_SPEED 0.5→0.34（一圈 12.6s→18.5s 遊玩更久）

## 26-1 接接樂：catch pose 去 🙌 icon＋鏡頭再拉遠
## 26-2 摩天輪放大 1.5x（park3d 幾何＋ParkWheel 常數＋RIDE_SPEED 0.34）
## 26-3 摩天輪 A/D 左右躲＋跳躲雙模式
## 26-4 摩天輪全景固定鏡頭（fov 60、cleanup 還原 52）
## 26-5 驗證：.wheel26＋11 回歸＋push＋live smoke

## ✅ Round 26 完成記錄（26-1~26-5 全完）

| 項 | 作法 | 驗證 |
|---|---|---|
| 26-1 接接樂去 icon＋鏡頭 | character.js catch pose 頭頂 🙌 不再繪製（手已舉過頭頂，icon 重複）；鏡頭再退 (px,6.4,8.6) lookAt (px,4.2,Z)，甜甜圈 y≈10 進畫面 ≈1.5s | /tmp/c26-02-catch-pose.png 無 🙌；.catch24 PASS |
| 26-2 摩天輪放大 1.5x | park3d 幾何（r 7.5→11.25、hub 9→13.5、星星/鳥環/座艙/支架/旗同步）；RIDE_SPEED 0.5→0.34（一圈 12.6s→18.5s 遊玩更久） | /tmp/w26-01-overview.png 無碰撞；pageErr 0 |
| 26-3 A/D＋跳雙模式 | A/D 左右側閃 pOff±1.2（加回）與 ⚡ 跳並存；鳥鎖定位含當時 pOff，落點幀用玩家實際位置（pOff+jumpH）判定；prompt「A/D 躲＋⚡ 跳」 | .wheel26 PASS：被啄/A/D閃(pOff1.2)/跳躲(cd1.4)/清理 pOff0 |
| 26-4 全景鏡頭 | 固定鏡頭對 hub（pos HUB+2/+26、lookAt hub、fov 52→60），整輪＋鳥群全入畫；cleanup 恢復 fov 52 | /tmp/w26-05-wide.png 整輪＋3鳥＋4星全見；.wheel26 回歸 PASS |
| 26-5 回歸 | 11/11 PASS（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park）；.catch24＋.wheel26 PASS；shots/ 已還原 | 見下方 push/live smoke |

## Round 26 push / live 驗證
- push：`7be5e70..f9ef4ad main -> main`（26-0~26-5 共 6 commits）
- live smoke：.smoke22 PASS（pageErr 0）
- live 代碼確認：park-wheel.js 含 26 標記 16 行（pOff/fov 60/RIDE_SPEED 0.34）

## Round 27（Jerry 新需求：海盜船）

1. 新增「海盜船」遊樂設施（ pendulum 擺盪船）
2. 主角坐**船尾**，**第一人稱視角**（相機在船尾、世界隨船旋轉，180° 時畫面翻轉）
3. **⚡ 按鈕時機**：最低點按對＝加速（海盜船越甩越高）；按錯＝慢慢減速
4. 整體速度不要太快、避免玩具感（慢而重的擺盪，一期 ~8s）
5. 加速到某速度後，**再加速要出現加速線條**
6. 加速到最快＝**完整轉一圈**（過頂 360°），同時：拿到頂端星星＋主角**緊閉眼睛嘔吐**（gag）

## 海盜船設計（27-0）
- **位置**：(17.5, 0, 9.5)，擺盪面＝X-Y 平面（船頭朝 +X）；站點 (12.5, 0, 10.5)。右前空地，不碰雲霄軌道（z≤6）/摩天輪（x≤-9）/樹（12,15）；全景鏡頭船頭不裁出畫面
- **結構**：A-frame 支架（pivot y=11.5）＋船身（船頭半徑 8／船尾半徑 4，全長 12）；最低點船頭 y=3.5 不碰地
- **第一人稱**：相機＝pivot − 3.3·f + 2.0·u（f=船向 (cosθ,sinθ,0)、u=船上方向；坐高 2.0＞靠背 1.75），lookAt 前方 10u；θ=180° 時 camera.up=(0,-1,0) 全畫面翻轉
- **物理**：θ,ω；α = -(G/L)·sinθ - c·ω；G=5、L=8（ω₀=0.79、小角度一期 7.98s 慢而重）；c 基礎 0.02（能量近守恆）
- **⚡ 泵**：|θ|<0.28rad(16°) 且 |ω|>0.12＝時機對 → ω += 0.38·sign(ω)（約 4~5 次泵到過頂）；按錯 → decay 1.8s（c=0.45 慢慢減速）
- **加速線條**：|ω|>1.2 時按對 → 複用 #park-speedlines 閃 0.7s
- **4 顆星**（船頭半徑 8、角度）：+50°、-50°、+115°（大擺幅）；**90° 頂端星只在完整轉圈時可拿**
- **轉一圈**：θ 未包裹計數，過 ±180° 且 |ω|>0.6＝真過頂 → 嘔吐 gag；累積 360°＝圈完成 → 強阻尼 c=0.8 收斂 → 底部 |ω|<0.5 或 4s → 結束
- **嘔吐 gag（2.2s）**：頭像 overlay（drawPortrait 閉眼＋疊加緊閉 ><＋mouthShape open 张嘴）＋3D 綠色嘔吐粒子（重力）＋prompt「🤮 嘔吐了!!」＋新 sfx 'vomit'（乾嘔+噴濺）
- **時間**：40s；結束→awardStars('ship', n)→cleanup（船歸位 θ=0、玩家回站點、相機回全景）

## 27-1 park3d：海盜船幾何＋站點 ✅（buildPirateShip：base A-frame 11 件＋ship group 20 件；station ship；action 映射 ship:window.ParkShip；截圖 s27-01 全景/s27-02 θ=0/s27-03 θ=90 驗證，pageErr 0）
## 27-2 park-ship.js：物理＋第一人稱＋上船/結束/cleanup（基本慢擺）✅（ParkShip：單擺 G5/L8 c0.02、初始ω0.35、泵±0.38/OMAX2.3、按錯 decay1.8s c0.45、fov60 第一人稱 cam=−3.3f+2.0u、40s→3s結算→cleanup 船歸位/玩家回(12.5,10.5)/fov52；index.html 掛載 park-ship.js；.ship27 PASS（泵對0.347→0.722/按錯E衰減26%/rotation.z同步/cleanup全還原），pageErr 0）
## 27-3 ⚡ 加速/減速時機＋3 星＋prompt 回饋 ✅（4 星置入：R_STAR 8.3、+50/−50/115° 擺幅星＋90° 頂端星（top&&非loopActive不可拿）；角度窗口0.24rad、park.addStar+blip；.ship27 加 R4b/R4c（頂端星拿不到+3星依序拿到+HUD🌟3+cleanup移除），PASS）
## 27-4 加速線條（超速再加速）✅（|ω|>1.2 再泵對→複用 #park-speedlines 閃 0.7s，遊戲時間計時器、結算/清理移除；.ship27 加 R4d（fast閃/到期消失/低速不閃）PASS）
## 27-5 轉一圈＋頂端星＋緊閉眼睛嘔吐 gag ✅（能量上膛：E=½ω²+(G/L)(1−cosθ)>1.43→loopActive（頂端星可拿；正轉時船頭 90° 先於 ±π 過頂，故用能量而非跨頂上膛）；跨 ±π 且 |ω|>0.6 真翻頂→嘔吐 gag 2.2s：drawPortrait(eyesClosed+mouth open)+>< 緊閉眼大頭彈出(#park-vomit-face)+12 綠粒子(重力−5)+#park-vomit 綠暈+sfx vomit；累 360°→settle c0.8 收斂/4s→「傳奇一圈」；cleanup 清粒子/綠暈/加速線；.ship27 加 R4e（gag 觸發+頂端星第4顆+自然收尾 4/4+清理）全 PASS、倒轉 gag 截圖確認）
## 27-6 驗證：.ship27＋回歸＋push＋live smoke ✅（.ship27 全流程 PASS（含 R4e 轉圈 gag 4/4）；.catch24＋.wheel26 PASS；11/11 回歸 PASS（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park）；shots/ 已還原；push 7b211ba，live smoke PASS、live park-ship.js 含 27-5 標記、#park-vomit 在位）

# 第二十八輪：學校＋時間系統（Jerry 需求 2026-07）

## 需求（原文要點）
1. **新地點：學校**——沿「出門那條路」繼續**往下**蓋學校（地圖路底端）
2. 學校裡可以上**課程**；**一開始進去先給教學**；教學結束後跳出**很大的字「你想要選哪一堂課上」**；**一次先選 4 堂**
3. **課表 8 門課**：家具課、烹飪課、釣魚課、花藝課、咖啡課（做咖啡，≠烹飪）、體育課（鍛鍊體力）、寵物課（照顧寵物）、跳舞課
4. **時間系統**：從 **1/1 開始、沒有年份**；**1 秒＝1 遊戲分鐘**（1 分鐘＝1 小時）；顯示**左下角、小小的**、**一樣字體（RHR）但較不同顏色**、不與背景重疊

## 設計（28-0）
- **時鐘**：`Game.clock = { day, month, hour, min }`，新遊戲起始 **1/1 08:00**（起床時間）；1 秒＋1 分；min→hour→day→month（月長 [31,28,31,30,31,30,31,31,30,31,30,31]，12→1 循環無年）；`Game.clockAcc` 累計 dt；DOM 小膠囊 `#clock-badge`（#screen-game 內左下角，RHR 字、藍色系配色 `#EAF6FC` 底＋`#4A9BC4` 邊＋`#2F6E96` 字，與綠草地/米白路都區分）；顯示格式 `🕐 1/1 08:05`（純數字+:/，無新 CJK）；僅分鐘變動寫 DOM；state==='game' 才走時；存檔 `clock` 進 fullSave（舊檔補預設 1/1 08:00）
- **學校位置（mapscene.js）**：`SC = { x: 490, y: 585 }` 路底端脈衝點（紫色系，區分麥當勞棕/遊樂園粉）；學校建築畫靜態底圖：x 350~630、y 505~655（壓住路尾，像路的終點站）——紅磚牆＋大屋頂＋門廊＋招牌「學校」＋校鐘＋旗杆＋兩棵小樹；點擊 34px 內 → `enterSchool()`
- **學校 screen（仿 shop/work 的 .screen 覆蓋層）**：`#screen-school`＋sub 'school'；setSub 掛 screen 顯示/隱藏；Esc/✕ → 回 map
- **流程**：首次進入 → Dialogue 教學（小宥帶路：歡迎來學校/這裡能選課/一次選4堂/學到技能）→ 結束後大標題 `school-big-q`「你想要選哪一堂課上？」（彈跳動畫大字）＋課卡格（8 張：emoji+名稱+一句介紹，點擊 toggles 選/不選，上限 4、選滿才可按「選好啦！」）→ 確認：sfx ding、toast「選定 4 堂課！」、`Game.school.selected` 存檔、顯示課表（4 張已選卡＋✅已學會）；**再進入**（visited）：跳過教學直接顯示課表＋「重新選課」按鈕
- **資料**：`SCHOOL_COURSES`（game.js 頂端）：furniture 🪑家具課/做家具、cooking 🍳烹飪課/做菜、fishing 🎣釣魚課/釣魚、flower 💐花藝課/插花、coffee ☕咖啡課/做咖啡、sport ⚽體育課/鍛鍊體力、pet 🐾寵物課/照顧寵物、dance 💃跳舞課/跳舞
- **狀態**：`Game.school = { visited: false, selected: [] }`；fullSave 加 `school`；beginGame 補預設（舊檔 `visited:false`）
- **技能效果（本輪範圍）**：選課＝「已學會」徽章＋課表（存檔）；每門課的實際玩法（做家具/煮咖啡/釣魚…）留待後續輪
- **字型**：新中文（學校/課程/選課/教學/體育/寵物/跳舞/烹飪/釣魚/花藝/咖啡/家具…）→ 重跑 `/tmp/fontenv/bin/python tools/make-font.py tools/full/ResourceHanRoundedTW-VF.otf`＋`?v=` +1（與 28-3 同 commit）
- **注意**：map 走路範圍 y 182~640 不變（學校門前 585 可走到）；地圖花/草随机生成要避開學校區；flow.mjs 等回歸若斷言地圖內容需留意

## 28-1 時間系統（Game.clock＋#clock-badge＋存檔）
## 28-2 地圖學校（mapscene 建築＋紫色脈衝點 SC＋enterSchool 觸發）
## 28-3 學校 screen＋教學＋選課 UI（8 課選 4＋大標題＋課表＋再進跳教學）
## 28-4 選課存檔＋技能狀態＋字型重跑
## 28-5 測試 .school28（時鐘走針/進學校/教學/選4/課表/再進/回歸）
## 28-6 回歸 11 套＋.ship27/.catch24/.wheel26＋push＋live smoke

## 28-1 時間系統（Game.clock＋#clock-badge＋存檔）
- ✅ **完成（commit 6970f95）**：`Game.clock` 1/1 08:00 起、無年、1 秒=1 遊戲分（`clockAcc` 累計 dt、`advanceClockMinute` 進位 min→hour→day→month→12月回1月）；`tickClock(dt)` 掛 frame 主迴圈（state==='game' 才走）；`#clock-badge` 左下角小膠囊（藍色系 #EAF6FC/#4A9BC4/#2F6E96，**bottom:176px 貼 dpad 上方**避免重疊）；fullSave/beginGame 帶 clock（舊檔補預設）；`.clock28.cjs` PASS（R1 起始/R2 3秒走3分/R3 進位+12月回1月/R4 存檔）＋地圖截圖確認

## 28-2 地圖學校（mapscene 建築＋紫色脈衝點 SC＋enterSchool 觸發）
- ✅ **完成**：`drawSchool(ctx)` 畫學校（路**左側**底端 x120~375、y462~655：棕大屋頂＋中塔鐘樓＋紅旗＋米白牆＋「學校」紅字招牌＋校門＋兩窗＋階梯＋灌木），`ensureMap` 在花草後繪製（蓋住隨機花）；`SC = { x: 420, y: 600 }` 紫色脈衝圈（`#9B6EC4`，雙圈擴散＋「學」字）——**位置從計畫的 (490,585) 路中改為 (420,600) 路左側**（不壓住路尾行走空間、避開麥當勞）；map click 34px → `enterSchool()`
- 截圖確認：地圖學校建築完整、脈衝圈在路邊、不擋走路

## 28-3 學校 screen＋教學＋選課 UI（8 課選 4＋大標題＋課表＋再進跳教學）
- ✅ **完成**：`#screen-school`（.screen 覆蓋層、紫色主題、z20）＋sub 'school'（setSub 掛顯示/隱藏、Esc/✕ → exitSchool→map）
- **教學**：不用 Dialogue（它在 #screen-game z5 會墊底）→ 自建 `school-tut` 面板（小宥頭像 canvas `drawPortrait(XIAOYOU_CFG)`＋4 段文字，點一下逐段推進，最後 ding 進選課）
- **選課**：大字 `school-big`「你想要選哪一堂課上？」（bounce-down 彈跳）＋8 課卡（2 行×4、emoji+名稱+一句話、選中紫色高亮＋✅、上限 4 toast 擋第5門）＋`school-foot`（已選 n/4＋確認鈕選滿才啟用）
- **確認/換課**：確認→visited+confirmed、toast「📚 選課完成！」、課表模式（按鈕變「換課」）；換課→回到選擇（保留已選）再確認
- **再進入**：visited=true 跳教學直接課表

## 28-4 選課存檔＋技能狀態＋字型重跑
- ✅ **完成**：`Game.school = { visited, confirmed, selected:[] }` 進 fullSave/beginGame（舊檔補預設）；`SCHOOL_COURSES`（8 門：furniture🪑/cooking🍳/fishing🎣/flower💐/coffee☕/sport⚽/pet🐾/dance💃）＋`SCHOOL_MAX=4`
- **字型**：/tmp/fontenv 被系統清掉 fontTools 的 .py → 重建 venv（pip install fonttools brotli）→ 重跑 make-font（1254 字元）→ `?v=20→21`

## 28-5 測試 .school28（時鐘走針/進學校/教學/選4/課表/再進/回歸）
- ✅ **完成**：`.school28.cjs` **PASS**（pageErr 0）：R1 地圖點 SC 進校/R2 教學4段→大字+8課/R3 選4（第5門被擋）/R4 確認→課表+存檔/R5 離開重進→無教學+4門已選+換課/R6 換課→取消烹飪(3)→選體育(4)→再確認
- 4 張截圖：s28-02 地圖學校 / s28-03 教學 / s28-04 選課(4選中) / s28-05 課表+toast

## 28-6 回歸 11 套＋.ship27/.catch24/.wheel26＋push＋live smoke
- ✅ **完成**：14 套回歸全 PASS（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park/.ship27/.catch24/.wheel26）＋本輪 .clock28/.school28；shots/ 已還原；push `686acbe..135a6e2`（28-0/28-1/28-2~28-5 三 commit）
- ✅ **live smoke**：`node test/.smoke22.cjs` **PASS**（pageErr 0）；live 標記確認：index 含 clock-badge＋screen-school、game.js 含 SCHOOL_COURSES、mapscene 含 drawSchool、style.css ?v=21、fonts/rhr-900.woff2 新尺寸 254008B（今日重建）

> **第二十八輪完成 ✅**（2026-11-18）：學校上線（地圖建築＋小宥教學＋8選4選課＋課表/換課＋存檔）＋時間系統（1/1 08:00 起無年、1秒=1遊戲分、左下角藍膠囊）；14 套回歸＋.clock28/.school28 全 PASS；push 135a6e2、live smoke PASS。

# 第二十八點五輪：遊樂園 2 修復（Jerry 要求 2026-11-19，第29輪暫停先做）

## 需求（原文要點）
1. **海盜船**：第一人稱看不到自己嘔吐 → 玩海盜船時旁邊加一個**主角臉部特寫小框**，顯示豐富表情
2. **雲霄飛車**：慢動作錄影發現「360° 鏡頭」不是真跟軌道繞一圈，而是 **2 次 180° 快速反轉**（繞圈畫面閃太快不順）→ 改**真跟軌道繞一圈**，鏡頭穩定性也要保持

## 根因分析
- **雲霄飛車 180° 翻跳**：park-coaster.js 相機 `camera.up` 恆為世界向上＋bank。垂直迴環內切線在垂直平面轉 360°，環牆段視向近垂直 → 繞世界 Y 的方位角退化（水平投影≈0）→ lookAt 基數翻 180°，一個環發生兩次＝「2 次 180° 快速反轉」。
  **修法**：環內（u∈[t0,t1]，與車廂同一 up＝環心方向）相機改用車體座標——`camT=p−6·tan+up·4`、`look=p+5·tan+up·1`、`camera.up` 低通追蹤車體 up（`smUp`，環底兩 up 重合→無縫）；環內濾波/跟隨速率提高（look 6→14、pos 5→8、up 6→14）才跟得動 360° 旋轉；環內 bank 歸零（避免雙重滾轉＋環牆 dh 雜訊）。環外全部維持 25-1 原穩定器不變。
- **海盜船嘔吐看不到**：第一人稱相機在船尾，嘔吐 gag 只有大頭彈出＋粒子；FPV 下玩家看不到「自己的臉」在反應。
  **修法**：動態建立 `#park-facebox`（右上角小圓框，canvas 隨 DPR 放大），海盜船全程顯示主角頭像（drawPortrait，與立繪同源），表情分層：**calm**（小擺微笑）→**fun**（中等擺）→**excited**（|ω|>0.95 張嘴）→**panic**（loopActive 或 |ω|>1.45：張嘴＋頭汗）→**vomit**（>< 緊閉眼＋張嘴＋落淚＋綠暈＋頭抖）；眨眼定時器、gaze 隨 ω 擺頭、頭部微傾斜；結算 3s 期繼續顯示（慢慢擺回→calm）；cleanup 隱藏。無新 CJK 文字→字型/`?v=` 不動（樣式全 inline，不碰 style.css）。

## 子任務
- 28.5-A ✅（ff50359）：海盜船臉部特寫小框（park-ship.js：_ensureFacebox/_updateFace/_drawSquint 共用＋start/update/ride/cleanup 掛載）＋.shipfix 測試（5 層全中＋pageErr 0）＋截圖
- 28.5-B ✅（v8）：雲霄飛車 360° 跟環相機（見下方最終設計）＋.coasterfix（L1 方位角 334° 單圈、逐幀最大跳轉 33.3°、0 flip、4 星 0 pageErr）＋6 張環內快照確認
- 28.5-C ✅：回歸 .ride22（4/4 星）＋.ship27 全 PASS
- 28.5-D ✅：雲霄飛車主角真 billboard——修「繞圈時主角突然消失」（見下方設計）＋.bill285 PASS＋回歸 .coasterfix/.ride22 PASS

## 28.5-D 主角真 billboard（修「繞圈主角消失」）
- **Jerry 觀察（2026-11-20）**：雲霄飛車繞圈時主角突然消失，猜測是「主角只有站立角度、沒有顛倒角度畫不出來」
- **根因**：猜測方向對、位置不同——(1) 28.5-B 時代的 workaround：環內（inLoop）把主角 sprite 淡出到 opacity 0（當時原因是直立-only 的 2.4×3.0 平面在環內佔 30~50° 偏大）；(2) 主角 plane 只有 yaw 旋轉、平面恆直立（永遠「站立」姿態），不會跟車體翻轉
- **修法**（park-coaster.js _updateVisual）：
  1. 廢掉環內淡出（billO 邏輯整段刪除），opacity 恆 1
  2. 真 billboard：平面法線（+Z）恆指相機（去頭向分量→垂直頭向平面內投影＋退化保護；右手系 x=y×z 保紋理不鏡射）；平面 +Y（頭向）跟車體 up（環外＝世界向上／環內＝朝環心）→ **環頂頭朝下、倒立角度畫得出**
  3. 四元數直接跟（copy 非 slerp）：相機位置本身已低通平滑→目標平滑；slerp 14/s 會滯後環內高速視角（face 73.6%→改直接跟）
  4. 回頭/慶祝仍只切紋理（背影 up↔正臉 down）；fwdYaw/camYaw 航向 lerp 刪除（dead code）；_cleanup 加 quaternion.identity() 還原
- **幾何上限**：face＝dot(法線, 朝相機)＝√(1−(toCam·head)²)；環頂頭向朝環心（下）而相機在環外上方→該視角最佳解 face≈0.76（≈40° 傾角），非 bug
- **測試 .bill285.cjs** PASS：minOpacity 1.000（全程無淡出）、環內中段頭向朝環心 >0.75 占比 100%（avg 1.00）、face>0.5 占 98.3%／>0.75 占 90.9%（不側對）、逐幀最大跳轉 34.9°／0 flip、4 星 0 pageErr；快照環頂/環牆/entry/exit 主角皆在（環頂倒掛、環側側傾）＋ride22 L3 環快照主角可見＋完賽回站點主角直立（quaternion 已還原）
- **回歸**：.coasterfix PASS（L1 方位 334.4°、0 flip、4 星 0 pageErr，相機行為不變）、.ride22 PASS（4/4 星、0 停、0 pageErr）
- **push/live（2026-11-20 晚）**：push `20d8e35` 上線 GitHub Pages；live park-coaster.js 確認含 28.5-D 標記×3、billO 0 處；.livesmoke285 PASS（pageErr 0、4 環、L3 fixedN 在位）；⚠️ js 無 ?v= 防快取→使用者需強制重新整理（Ctrl/Cmd+Shift+R）

## 28.5-B 最終設計（v8，多輪迭代後的收斂解）
- **演進**：v3 chase+guard（最近點 guard 不夠）→ v4 環內 orbit（環面視向必穿出管→支柱/管遮蔽，結構死）→ v5 環外 flyaround（入口坡遮蔽）→ v6 chase+2.0（環頂撞山脊）→ v6.1 偏移 3.4＋lead 5u（L1 入口坡 0.128／L3 遠牆 0.18 遮蔽）→ v6.2 固定法線（L1 雙側皆敗）→ v7 純 orbit（底端 Rcam−LIFT=R 內切環、與不夾地衝突＋入口/出口佔據底端走廊）→ **v8＝v6.1 基礎＋L3 固定 +x 法線＋3D 軌道推離護衛**
- **v8 核心**（park-coaster.js 環內）：
  1. `nrm = Lp.fixedN ? fixedN : rhat×tan`；L3 固定 [1,0,0]（動態法線在 L3 入口指 −x−z→視向穿越環面撞 −z 外緣 0.18；park3d.js LOOPS_DEF 加 fixedN）
  2. `camT = chaseT + nrm·3.4`、`look = carPos + tan·5`、world up（無翻轉）
  3. **推離護衛**：1200 軌道點（Float32Array 緩存，無每幀配置）；鏡頭離管 <0.8u 且前/側方→推至 1.15u；視向車前段離管 <0.45u→推至 0.8u；3 次迭代、目標 y≥0.8；低通 20/s 抹平＝鏡頭輕輕側移讓軌道
- **靜態掃描**（.dbgcl.cjs 四環）：losBefore 全清（≥0.484 或 null）、camClose ≥1.3u@≤41°（僅畫面角落細條）、L1 方位角 346°／L3 −352°
- **關鍵洞察**：環底進/出口走廊兩側都被進出環軌道佔據（L1 +x U 形彎/−x 出口、L3 +x L4 環），任何環底相機路徑都會擦入→局部推離比改軌跡更穩

> 📌 做完接回第二十九輪 29-2（家具課→黑板）。

> ✅ **第二十八點五輪完成**（2026-11-20）：28.5-A 海盜船臉部小框（ff50359）＋28.5-B 雲霄飛車 v8 跟環相機（見上）全 PASS；慢放复查無 180° 翻跳；28.5-D 主角真 billboard 修「繞圈主角消失」（見上）。

# 第二十九輪：課程生效（選的課要有實際效果）

## 來源
- Jerry 在第二十八輪完成後說「continue」→ 接 28-0 明確留的尾巴：「每門課的實際玩法（做家具/煮咖啡/釣魚…）留待後續輪」
- 本輪範圍＝**第一階段**：先做 3 個輕量效果（速度/新家具/新牆飾），樹立 needsCourse 門控模式；重的（新 mini-game/場景）留後續輪

## 調查結果（2026-11-18，行號以當時 js/game.js 1900+ 行版本為準，用 grep 重新定位）
- **走路速度**（js/game.js）：
  - 房間 WASD：`const speed = 4.4 * dt;`（updateGame，tryMove 前）
  - 房間點地面走：`const speed = 4.8;`（moveTarget 分支）
  - 地圖 WASD：`m.x = clamp(m.x + (dx / len) * 235 * dt, ROAD_L + 10, ROAD_R - 10)`（case 'map'）
  - 地圖點地面：`m.x += (x - m.x) * Math.min(1, dt * 250 / d)`（比例式，可同步乘 speedMul 保持一致）
- **BUILD_ITEMS**（js/world.js:1237）：`{ id: { name, tab: 'furniture'|'decor'|'floor', w, d, h, max, block, draw: fn } }`；現有 furniture：bed/desk/chair/sofa/shelf/dresser/lamp/piano；decor：plant/vase/teddy/balloon…
- **WALL_ITEMS**（js/world.js:1688）：`{ id: { name, tab: 'wall'|'fest', max, span, hMid, hitW, sizeH, draw: fn } }`；現有：heartFrame/starFrame/clock/poster/wallShelf/garland(彩旗)/couplet…（注意「彩旗」已存在，花藝課新項用「花環」避免撞名）
- **POSES**（js/character.js:131）：**dance 姿勢已存在**（label 跳舞、emoji ♪、sway+手臂動畫）→ 跳舞課**不需要**新姿勢；startPose（game.js:834）依 POSE_ORDER 輪替
- **WORK_LEVELS**（js/mini.js:23）：打工關卡是獨立 mini-game → 咖啡/烹飪課若要做關卡，體量大，**留後續輪**
- **學校狀態**（js/game.js）：`Game.school = { visited, confirmed, selected: [] }`（已存檔）；`SCHOOL_COURSES` ids：furniture/cooking/fishing/flower/coffee/sport/pet/dance；`SCHOOL_MAX=4`
- **建造 UI**：建頁卡由 BUILD_ITEMS/WALL_ITEMS 生成（game.js 的 setupBuildUI/fillBuildTabs 一帶，grep `BUILD_ITEMS` 可找到迭代點）；放置流程 Game.placement { item, mode, ... }

## 本輪設計
- **共用 helper（game.js，放 SCHOOL_COURSES 下方）**：
  ```js
  function hasCourse(id) { return !!(Game.school && Game.school.selected && Game.school.selected.includes(id)); }
  function speedMul() { return hasCourse('sport') ? 1.25 : 1; } /* 第二十九輪：體育課 */
  ```
- **29-1 體育課 ⚽ 速度×1.25**：4.4/4.8（房間）、235/250（地圖）全部乘 speedMul()
- **29-2 家具課 🪑 黑板**：BUILD_ITEMS 加 `board: { name: '黑板', tab: 'decor', w: 2, d: 1, h: 50, max: 1, block: true, needsCourse: 'furniture', draw: drawBoard }`；drawBoard＝木框+墨綠板面+白粉筆線（手寫風，參照 drawPlant/drawVase 的寫法與位置）；商店：未上家具課→卡片灰色+🔒+提示「上家具課解鎖」且不可放
- **29-3 花藝課 💐 花環**：WALL_ITEMS 加 `flowerWreath: { name: '花環', tab: 'wall', max: 2, span: 1, hMid: 160, hitW: 18, sizeH: 44, needsCourse: 'flower', draw: drawWallFlowerWreath }`；同樣商店門控
- **留後續輪（寫進 PROGRESS 記錄即可）**：跳舞課（姿勢已有→可考虑跳舞時發 ♪ 粒子）、烹飪/咖啡/釣魚/寵物（需新 mini-game 或場景）
- **字型**：新 CJK（黑/環/解鎖…部分已有）→ 重跑 make-font＋`?v=21→22`；⚠️ /tmp/fontenv 若再被清：`python3 -m venv /tmp/fontenv --clear && /tmp/fontenv/bin/python -m pip install fonttools brotli` 再重跑
- **測試 .course29.cjs**：R1 speedMul（無課=1/有體育課=1.25）＋地圖走 1s 位移比較（約 235 vs 294px）；R2 無家具課→黑板卡鎖定不可選；R3 有課→可選可放可存檔（reload 後還在）；R4 花環同上（抽一測）；pageErr 0

## 子任務
## 29-0 計畫（本節）
## 29-1 hasCourse/speedMul＋體育課速度×1.25
- ✅ **完成**：game.js 加 `hasCourse(id)`＋`speedMul()`（體育課=1.25）；房間 4.4/4.8、地圖 235/250 全部乘 speedMul；`.q291.cjs` PASS（base=1/withSport=1.25/地圖 1s 實測 293.75px=235×1.25、pageErr 0）
## 29-2 家具課→黑板（BUILD_ITEMS+drawBoard+商店門控）＋ 29-2b 旋轉缺面修復
- ✅ **29-2 完成**：
  - world.js `drawBoard`（4 腳＋木框 isoBox 2×1 h12-46＋墨綠板面＋白粉筆 A+/波浪/愛心/太陽＋粉筆托 2 支粉筆；bad tint 換色）
  - `BUILD_ITEMS.board: { name:'黑板', tab:'decor', w:2, d:1, h:50, max:1, block:true, needsCourse:'furniture', draw:drawBoard }`（surfaceHAt 跳 decor→黑板上不會疊小東西；rebuildBlocked 不看 tab→block 生效）
  - game.js：`COURSE_NAMES` const＋floorCard 門控（無課→卡片 `dis locked`＋🔒＋「上 X 課解鎖」提示、點擊 showToast 不放置）
  - style.css：`.bi-lock`/`.locked`（grayscale＋降透明）
  - 字型免重建：黑/板/花/環/解/鎖/先 全在 rhr-900.woff2（fontTools cmap 驗證）
  - `.qa292.mjs` **ALL PASS**（12 項：鎖定卡 UI/toast/選課解鎖/進入放置/BUILD_ITEMS 參數/pageErr 0）
- 🔍 **QA 發現既有 bug（29-2b）**：rot=1 時所有旋轉家具**缺前右寬面**（床/書桌/沙發/鋼琴/黑板）——根因 `isoBox` 側面/描邊硬編碼原座標 BC/CD 面，rot90 後該兩面變背面/窄面，螢幕真正可見的 B'-C' 寬面沒人畫；`drawBed` 同樣硬編碼；另 `faceSpace` 原點錯：'ty' rot0 原點 A 非 D（五斗櫃抽屜畫到頂面/背面、鋼琴鍵掛背邊）、ROT 分支 'tx' 原點對 w>1 會到盒中心
- ✅ **29-2b 修復**（world.js）：
  - `isoBox`：以菱形最底角 bi 決定兩個可見側面（bi 相鄰兩邊），midpoint x 對比盒子中心定 right/left 色；描邊＝底角＋兩相鄰角豎線＋頂菱形 → 任意 rot 都畫對
  - `drawBed`：同法選面；顏色物理正確（長邊 AB/CD 深 #E2AE7C、端頭 BC/DA 淺 #F0C08F）
  - `faceSpace(ctx,tx,ty,h,which,w,d)`：rot0 'tx' 原點 B=(tx+w,ty)→C；rot0 'ty' 原點 D=(tx,ty+1)→C；ROT 'tx' 原點 f(tx+w,ty+1)→前左窄面；ROT 'ty' 原點 f(tx,ty)→前右寬面（內容始終顯示在朝向鏡頭面）；drawShelf/drawDresser/drawPiano 呼叫補 w/d
  - `drawBoard` 板面：同 isoBox 邏輯選「最底角的較長前邊」為綠板面，g1=螢幕左端點保證 A+ 不鏡射；rot0 座標與原實作完全一致
- ✅ **驗證**（test/.proberot.mjs 1800×2000 12 格 before/after）：rot0 床/書桌/書架/沙發像素級一致（magick compare 僅 58 px × 1-3 階 AA 抖動＝無回歸）；rot1 床/書桌/沙發/鋼琴/黑板缺面全補上、腳不懸浮；五斗櫃抽屜/鋼琴鍵 rot0 從背面移到前面（faceSpace 原點修正的預期變化）；`.qa292.mjs` 重跑 **ALL PASS**＋截圖（/tmp/292-*.png）確認 rot0/rot1 黑板、鎖定卡、房間視圖皆正確
- ⚠️ 已知小限制（不影響本輪）：rot1 鋼琴鍵仍顯示在前右寬面（物理上鍵盤可能背對鏡頭）＝「永遠可見」取捨；rot1 沙發靠背在寬邊（朝向取捨）。若要更真可加 rot=2/3，留後續輪
## 29-3 花藝課→花環（WALL_ITEMS+drawWallFlowerWreath+商店門控）
- ✅ **完成**：
  - world.js `drawWallFlowerWreath`（春花環：12 片綠葉環 #8FD49B/#63B57B＋5 朵 5 瓣小花（粉/黃/藍/橘/粉，角度偏 36° 讓頂部空出）＋頂部粉紅蝴蝶結＋中心小愛心；bad tint 全換；與冬青花環同結構但顏色/結位置/中心愛心區隔）
  - `WALL_ITEMS.flowerWreath: { name:'花環', tab:'wall', max:2, span:1, hMid:170, hitW:17, sizeH:36, needsCourse:'flower', draw:drawWallFlowerWreath }`（「花環」vs 既有「冬青花環」不撞名）
  - game.js `wallCard` 加與 floorCard 同款課程門控（無課→dis+locked+🔒＋「上花藝課解鎖」＋toast 不可放置）
  - 字型免重建：花/藝/課/環/解/鎖/先 全在 rhr-900.woff2（fontTools cmap）→ 不需 ?v= bump
  - `.qa293.mjs` **ALL PASS**（12 項：wall 頁鎖定卡 UI/toast/選課解鎖/startWallPlacement wall 模式/WALL_ITEMS 參數/無 pageerror）＋截圖：花環放大（/tmp/293-closeup.png）與冬青花環並排風格一致、房間掛牆視圖、商店鎖定卡
## 29-4 字型重跑 ?v=22＋.course29 測試
- ✅ **完成**：
  - 字型免重建：29-2/29-3 新增 CJK（黑板/花環/花藝/解鎖/先）全在 rhr-900.woff2 cmap（fontTools 驗證）→ 不需 ?v=22，font 維持 `?v=21`
  - `test/.course29.mjs` 整合測試 **ALL PASS**（14 項）：R1 speedMul 1/1.25；R2 黑板卡鎖定/提示/解鎖；存檔含黑板＋花環＋選課；reload→startGame 續玩後黑板/花環/選課/speedMul 全持久化、黑板卡仍解鎖；0 pageerror
- **peek-build.mjs 期望值更新**（tracked 測試）：牆飾卡 6→7（29-3 花環）、擺飾卡 4→5（29-2 黑板）——新卡即使鎖定也計入 `.build-item` 數量
## 29-5 回歸 14 套＋.clock28/.school28＋push＋live smoke
- ✅ 14 套回歸＋.clock28/.school28 全 PASS（flow/peek-build/peek-recover/peek-bgm-filefix/peek-character/peek-map/peek-work/peek-fest/peek-mobile/peek-pose/peek-park/.ship27/.catch24/.wheel26/.clock28/.school28）
- ✅ **push＋live smoke**：push `01f9d8c..d4035ae`（29-2/29-3/29-4 三 commit）上線 GitHub Pages；`.livesmoke29.cjs` **PASS**（live drawBoard/drawWallFlowerWreath/speedMul 皆 function、board[2,1,furniture]/wreath[2,flower]/COURSE_NAMES.花藝課、黑板卡＋花環卡在商店、0 pageErr）
- ⚠️ js 無 ?v= 防快取：使用者需強制重新整理（Ctrl/Cmd+Shift+R）
> **第二十九輪完成 ✅**（2026-11-20）：課程正式生效——體育課⚽行走速度×1.25（speedMul 唯一出口）＋家具課🪑解鎖黑板（2×1 裝飾家具：木框＋墨綠板面＋粉筆塗鴉＋粉筆托）＋花藝課💐解鎖花環（春花環牆飾：綠葉環＋5 朵小花＋蝴蝶結＋愛心）；商店卡片課程門控（無課→灰卡🔒＋提示＋toast）；順手修復 29-2b 既有旋轉 90° 缺面 bug（isoBox/drawBed 硬編碼側面→最底角選面、faceSpace 四分支原點修正、drawBoard 板面選面）。測試：.q291/.qa292/.qa293/.course29 全 PASS＋.proberot before/after 驗證（rot0 像素一致、rot1 缺面全補）＋14 套回歸＋.clock28/.school28 全 PASS；字型免重建（新 CJK 全在 cmap）；push d4035ae、.livesmoke29 PASS。

## 第三十輪：課程內容補完（跳舞/烹飪/釣魚/咖啡/寵物）（Jerry 要求 11-21）

需求：「繼續補完課程內容」——第 29 輪只做 3 堂（體育/家具/花藝），補上剩下 5 堂，讓 8 堂課全部有實質效果。

### 設計（沿用 29 模式：課程＝具體效果、複用既有系統、商店 needsCourse 門控通用自動生效）
- **30-1 跳舞課 💃**：跳舞姿勢（pose=dance）時若 hasCourse('dance') → 頭上冒 ♪/♫ 音符粒子（上浮+搖擺+淡出 1.2s，每 0.4s 一個）＋sfx('note') 短音（audio.js 新增：sine 659→880）。spawn 在 updateGame 'free'、draw 在 renderGame（玩家畫完後）。
- **30-2 烹飪課 🍳→爐子**：world.js drawStove（白灰爐身 isoBox 1×1 h≈26＋黑爐面 2 爐頭＋鐵鍋＋蓋＋蒸汽 3 條）＋BUILD_ITEMS.stove { name:'爐子', tab:'decor', w:1, d:1, h:26, max:2, block:true, needsCourse:'cooking' }（floorCard 門控自動：灰卡🔒「上烹飪課解鎖」）。
- **30-3 咖啡課 ☕→咖啡機**：world.js drawCoffeeMaker（復古銀白機身＋按鈕＋玻璃壺咖啡＋杯子＋蒸汽）＋BUILD_ITEMS.coffee { name:'咖啡機', tab:'decor', w:1, d:1, h:34, max:1, block:true, needsCourse:'coffee' }。
- **30-4 釣魚課 🎣→池塘＋釣魚小游戏**：
  - mapscene.js 畫池塘（**實作在右上角 (770,185)**——原計畫 (705,500) 被麥當勞擋住；POND={x,y,rx:62,ry:34}＋drawPond：水塘橢圓#8FD3E8＋漣漪＋睡蓮×2＋小木碼頭+釣竿+釣牌）
  - game.js 地圖點擊：命中池塘（橢圓式含+10 容差）→ startFishing()（內含 hasCourse('fishing') 門控：無課 toast '🎣 先上『釣魚課』才能釣魚喔～'）
  - #screen-fish（HTML 只有 ✕＋訊息 bubble＋按鈕，畫面全 canvas 畫，同 screen-work 模式；sub='fish'）
  - 釣魚狀態機（mini.js：FISH_TABLE/Fish/startFishing/exitFishing/setFishUI/fishAction/updateFish/renderFish；case 'fish' in updateGame）：ready（點「🎣 拋竿」sfx blip）→ wait（1.5~4.0s 隨機 biteAt，魚影接近）→ bite（浮標沉＋「!」＋sfx ding，0.9s 窗口，按鈕變紅「💦 撈！」）→ 撈=caught（魚表：小魚8/彩魚15/青蟹25/金魚40，權重50/30/15/5；Game.money 加幣+Game.fish.caught++＋saveGame(fullSave('done'))；魚飛出弧線動畫+水花+「+N」浮字 1.6s）→ ready；bite 沒撈=missed（水花，1.6s 後 ready）
  - renderFish 側視場景：天空/太陽/雲/遠山/湖水/水波/水下魚影/左右岸+蘆葦/睡蓮/碼頭+水桶/小宥（草帽白衫藍背帶褲坐碼頭持竿）/釣線+浮標/右上角「已釣 N 隻」
  - ESC 支援（同 school 模式）；Game.fish {caught} 進 newGame/beginGame/fullSave
- **實作備註（30-1~30-4 已完成）**：30-1 已過 .q301（7 項）；30-2 faceSpace 的 h 要用「物體頂部高度」（爐門 faceSpace h=22）；30-3 咖啡機實作 h=36（plan 寫 34，以實作為準）；30-4 已過 .q304（14 項：門控/開屏/拋竿/咬餌/撈到/漏掉/ESC/存檔重載）
- **30-5 寵物課 🐾→小貓跟隨**：hasCourse('pet') → Game.pet {x,y}（tile 座標，init=玩家位置）；updateGame 'free' lerp 追玩家（落後玩家右後方 ~0.45 tile、6 tile/s）；renderGame items 加 drawCat（depth p.x+p.y+0.2 畫玩家前面）；world.js drawCat：橘色虎斑（頭+三角耳+內耳+開心閉眼弧+鵝蛋身+環尾擺動+胸前的白+走路微顛）~30px 高
- **30-6 字型重建**：新 CJK（塘/池/咬/快/溜/甩/竿/爐/機/蟹/彩/金/小/到/太/早/慢/貓…）→ make-font 重跑＋?v=21→22（fontenv 若被清先重建）
- **30-7 .course30.mjs 整合測試**：R1 跳舞課音符（pose dance+課→notes>0；無課→0）；R2 爐子鎖/解/放/存檔重載持久；R3 咖啡機同（抽一）；R4 釣魚（有課開屏/無課 toast、強制 bite 流程 catch 加錢加數、0 pageErr）；R5 小貓（有課 Game.pet 存在且 2s 內靠近玩家；無課無 pet）
- **30-8 收尾**：peek-build 期望更新（decor 卡 5→7）＋14 套回歸＋.clock28/.school28/.course29＋push＋live smoke

### 子任務
- 30-0 ✅：計畫（本節）
- 30-1 ✅：跳舞課音符（.q301 7 項過；startPose 會先 ++poseIdx，測試要 poseIdx=2 才到 dance）
- 30-2 ✅：爐子（faceSpace h=頂高 22；screenshot 驗證）
- 30-3 ✅：咖啡機（h=36；screenshot 驗證）
- 30-4 ✅：池塘＋釣魚小游戏（.q304 14 項過；三態 screenshot 驗證）
- 30-5 ✅：小貓跟隨（.q305 8 項過；橘色虎斑正面坐貓~38px 含尾；depth 玩家+0.15；領頭 0.45 tile 6 tile/s；確認課 toast 出現/撤課 toast 離開；screenshot 驗證）
- 30-6 ✅：字型重建（make-font 重跑 3 woff2；?v=21→22；/tmp/306-font.png 驗證新字全 RHR）
- 30-7 ✅：.course30 整合測試 21 項全過；刪 .q301/.q304/.q305（已併入）
- 30-8 ✅：peek-build（擺飾卡 5→7）＋.course29＋flow 回歸全過；push＋live smoke

> 📌 接手筆記：門控/存檔/商店卡全自動（needsCourse）；釣魚畫面走主迴圈 sub='fish'（同 work）；新中文都靠 make-font 自動收集，最後統一重建字型。

### 第三十輪實作筆記（30-1~30-8）
- 30-1：`sfx('note')`（audio.js）＋`danceNotes/danceNoteT`（game.js 頂部）；spawn 在 updateGame 'free'（pose=dance 且有跳舞課、每 0.4s）；draw 在 renderGame items 之後。⚠️ startPose 先 ++poseIdx，強制 dance 要 `poseIdx=2` 再 startPose。
- 30-2：`drawStove`（world.js）＋`BUILD_ITEMS.stove`（needsCourse='cooking', w1d1h26 max2 block）；門面 `faceSpace(ctx,tx,ty,22,'tx',1,1)`（⚠️ h=物頂高，第一次用 h=0 門畫錯位置已修）。
- 30-3：`drawCoffeeMaker`（world.js）＋`BUILD_ITEMS.coffee`（needsCourse='coffee', w1d1h36 max1 block）；面板 `faceSpace(ctx,tx,ty,30,'ty',1,1)`。
- 30-4：`POND={x:770,y:185,rx:62,ry:34}`＋`drawPond`（mapscene.js，畫在 McD 前）；地圖點湖（+10 容差）→ `startFishing()`（無課 toast 門控）；`#screen-fish`（HTML msg+btn）＋`.fish-msg/.fish-btn(.hot)` CSS；mini.js：`Fish/FISH_TABLE/rollFish/startFishing/exitFishing/setFishUI/fishAction/updateFish/renderFish`＋小助手（drawFisher/drawCatchFish/drawReeds/drawLily）；咬餌窗口 0.9s；結果 1.6s；錢/隻數 fullSave fish；renderGame sub==='fish' → renderFish（全畫面側視：天/湖/棧橋/釣客/浮標/魚影/!/撈起拋物線/+N 浮字/已釣 N 隻計數 W-210 避開金錢 HUD）。sfx：pop/blip/ding/coin/buzz/back。
- 30-5：`drawCat`（world.js：正面橘虎斑坐貓~38px，擺環尾/開心閉眼/虎斑/胸前白/小腳交替）；Game.pet={x,y,walking}（newGame null；beginGame 存檔或有課→出生點；fullSave pet）；updateGame 'free' updateMovement 後領頭 0.45 tile、6 tile/s、限房內 0.3~9.7；render items depth=pet.x+pet.y+0.15（畫玩家前面）；confirmOrChangeSchool 同步：有課無貓→玩家旁＋toast『🐱 小貓來陪你囉~』，無課有貓→null＋toast『🐱 小貓回教室了…（重新選寵物課可以叫它回來）』。
- 30-6：`/tmp/fontenv/bin/python tools/make-font.py tools/full/ResourceHanRoundedTW-VF.otf` → rhr-500/700/900.woff2（285/289/270KB）；style.css `?v=21→22`；/tmp/306-font.png 驗證新字（湖釣拋竿咬餌撈貓蟹彩爐機金魚…）全 RHR 渲染。
- 30-7：test/.course30.mjs（21 項：跳舞音符 0/有、爐子鎖/解/放置、咖啡機鎖/解、釣魚門控/全流程、小貓無課/確認/追隨、重載持久化×4、0 pageErr）；.q301/.q304/.q305 已併入並刪。
- 30-8：peek-build.mjs 擺飾卡期望 5→7（30-2/30-3 加爐子/咖啡機）；回歸：peek-build ✅、.course29 ✅、.course30 ✅、flow ✅；push 後 live smoke。

## 第三十一輪：iPhone 遊樂園觸控操作修復（Jerry 回報 11-22）
> 症狀：摩天輪/甜甜圈接接樂在 iPhone 上無法左右移動（「不知道按哪」）。
> 診斷（Playwright iPhone 13 模擬）：
> 1. **核心 bug**：`park-catch.js`×2、`park-wheel.js`×1 讀 `park.dpadDir`——但 D-pad 存的是 `Game.dpadDir`，park 物件上永遠 undefined → 觸控左右完全無效（鍵盤 A/D 正常，所以電腦玩沒事）。
> 2. **方向錯**：dpad 按鈕 data-d 是 iso tile 方向（→=(1,-1)）；3D 公園固定相機下直接當 (dx,dz) 用 → 按 → 是往右上斜走。需 remap：screenX=sign(tx-ty)、screenY=sign(tx+ty)（→=純右、↑=純遠）。
> 3. **發現性**：prompt 寫「A/D」（鍵盤術語），手機玩家不知道按 D-pad 的 ←/→。
> 4. D-pad 本身可见（z-index 60 > park3d 50）、pointer 事件正常（dbg 驗證 dpadDir 持續 700ms）。

### 子任務
- 31-0 ✅：計畫（本節）
- 31-1 ✅：核心修復——Park3D.update 算 `this.touchDir`（iso→park remap：→=純右/↑=純遠）；movePlayer 用 touchDir；catch×2/wheel×1 改讀 `park.touchDir`（原 `park.dpadDir` 永遠 undefined＝iPhone 左右失效元兇）
- 31-2 ✅：發現性——prompt「A/D」→「← →」（catch/wheel）；進 catch/wheel 時 dpad ←/→ 加 `.lr-hint` 粉紅脈動光暈（_cleanup 移除）；`.park-prompt` bottom 118→176（原位置撞擋 ↑ 鈕，截圖實證）＋max-width:480 縮 13px（390px 寬文字會被切）
- 31-3 ✅：`#park-canvas` 加 `touch-action:none`
- 31-4 ✅：test/.park31.mjs（iPhone 13 模擬 18 項全過：D-pad 4 鍵螢幕內、→純右/↑純遠、catch ←/→ 動 px、wheel ←/→ 側閃 pOff、prompt 完整+不重疊+文字、lr-hint 2 顆/退場清除、⚡ 可點、0 pageErr）
- 31-5 ✅：回歸全過（.park31/.smoke22/.wheel24/.shipfix/flow/.course30/.course29/peek-build；wheel25 R1/R2 過但「等一圈」超時、coasterfix Chromium 崩——git stash 實證 baseline 同樣失敗＝既有環境問題非回歸）＋push＋live smoke

---

## 第三十二輪：釣魚豐富化＋真實感（Jerry 2026-10-26）——✅ 完成

> 「釣魚缺少豐富性與真實性，如拋竿沒有真實動作，魚竟然到著游，釣魚的難度沒有多樣性，請加強」

### 三個痛點
1. **拋竿沒動作**：點「拋竿」浮標就直接在固定點出現——沒有蓄力、沒有拋出、沒有落水
2. **魚在原地游**：水下只有 2 條淡影左右平移，跟餌料/咬餌完全無關
3. **難度單一**：魚種表固定、咬餌窗口固定 0.9s、每次一樣

### 設計
- **蓄力拋竿**：長按🎣蓄力 0→100%（竿子後拉→前甩），放開拋出；力度決定落點 **近(470)/中(620)/遠(770)**；浮標拋物線飛行 0.9s＋落水水花+漣漪+splash 音效；水面上畫近/中/遠三個目標圈＋蓄力時顯示目前目標
- **分區魚表（多樣難度）**：
  - 近・淺水：小魚70/彩魚25/青蟹5，等 1.2~2.6s
  - 中・中湖：小魚30/彩魚50/青蟹20，等 2~4s
  - 遠・深處：彩魚40/青蟹35/**金魚25**（金魚只在遠區！），等 3~6s
  - **咬餌窗口隨稀有度**：小魚1.1s / 彩魚0.9s / 青蟹0.7s / 金魚0.5s（越稀有越難撈）
- **魚群 AI（12 條）**：小魚5(淺層)/彩魚4(中層)/青蟹2(底層橫走)/龜1(慢速ambient)；各自游動+擺尾+轉向；落水後附近魚 **approach→circle 繞圈咬餌**（咬餌前 0~3 次「小抖」假咬＋tick 音，大沉才是真咬）；上鉤→全群 **flee 逃散**；ambient 小魚偶爾**跳出水面**（抛物線+水花）
- **魚大小**：每條 0.8~1.3×，代幣 = 基礎×size；size≥1.25 → **🎉大獲！** 再×1.5
- **音效**：新增 sfx('splash')（落水/跳魚）
- **UI**：按鈕「🎣 長按蓄力」→「🎣 蓄力中…」；鍵盤長按 Space 蓄力、放開拋竿；canvas 畫蓄力條（竿子上方）

### 子任務
- 32-0 ✅：計畫（本節）→ b6c14e3
- 32-1 ✅：mini.js 狀態機（ready→charge→cast→wait→bite→caught/missed、FISH_ZONES、rollZoneFish、size/win/nibbles、releaseCast、Fish.coins）→ c04a7f1
- 32-2 ✅：mini.js 魚群 AI（initFishSchool 12 條、updateFishSchool swim/approach/circle/flee/jump、scatterSchool）→ c04a7f1
- 32-3 ✅：mini.js 視覺（rodAngle/rodTipPos 竿子動畫、fishBobPos 飛行拋物線、drawFishSchool/drawFishTurtle、drawFishSplashes、drawFishChargeUI 蓄力條+目標圈、大獲放大）→ c04a7f1
- 32-4 ✅：audio.js sfx('splash') → c04a7f1
- 32-5 ✅：game.js pointerdown/up/leave/cancel＋Space keydown/keyup＋.fish-btn touch-action:none → c04a7f1
- 32-6 ✅：.course30.mjs R4 新流程 22/22＋test/.fish32.mjs 25/25 → f0cd478
- 32-7 ✅：字型重建 3 字重＋?v=23 → d277fdb
- 32-8 ✅：course29/30+fish32+peek+flow 全過；shots 重生成 → c847252；.livesmoke32 全過（zones3/tableWin/releaseCast/school12/rodFns/splashSfx/fontV23/fishBtnTouchAction，0 pageErr）

### 驗收截圖
- /tmp/32-charge.png：蓄力（竿後拉＋力量條＋近/中/遠目標圈＋魚群游動）
- /tmp/32-cast-flight.png：落水後 wait（浮標在遠區 x770、竿前伸）
- /tmp/32-bite-school.png：bite（「!」在浮標上、魚影在浮標下、魚群繞圈、紅按鈕💦撈！）

## 第三十三輪：釣魚手感再進化（Jerry 2026-10-26）
> 1. 魚跑掉後繼續釣，不用重新拋竿（除非按「重新拋竿」）
> 2. 魚要「慢慢接近的魚影」才咬鉤；魚有大有小，最大的=現在4倍，越大越稀有
> 3. 等待中可慢慢往回拉（逗引）讓魚以為有小蟲→咬；拉太快/太猛會嚇跑
> 4. 中魚後要拼命按按鈕＋拉：搏鬥計條、魚破水抵抗濺水花、越大越難、可能中途跑掉
> 5. 釣魚主角要維持主角外觀（主角髮色/衣服），戴釣魚帽即可

### 設計
- **不換竿機制**：missed（漏咬/掙脫）與 caught（上陸）都只播短暫動畫→自動回到 wait 換新魚（同落點）；「🎣 重新拋竿」小按鈕（wait/bite/reel 時顯示）→ ready 重新蓄力
- **魚影接近**：wait 開始時生成 Fish.shade（從落點旁 140~220px 外），隨 t/biteAt 慢慢游到浮標旁；scare 時先逃再從更遠回来；bite 時魚影到位
- **大小重設**：size 0.6~4.0——55% 小(0.6~1.2)/30% 中(1.2~2.2)/15% 大(2.2~4.0)；大獲門檻 size≥2.0 →×1.5；代幣=base×size；catch 飛出動畫 scale 隨 size（最大 4×）
- **逗引（wait 長按）**：0.25~1.0s=輕拉→吸引：biteAt 縮短 45%（每次 cast 限 2 次）+ 魚群興奮；>1.0s=太猛→嚇跑：flee＋biteAt 重排；<0.25s 無效；拉動中浮標微往竿側移
- **搏鬥（reel）**：bite 按下→reel，prog=20%；每次按 +12~16%（e.repeat 不算）；持續流失 (10+5×size)%/s；每 1.1~1.7s 發力 dash：-(8+2×size)＋破水魚影+水花；prog≥100 上陸；prog≤0 掙脫→missed→自動 rewait
- **主角外觀**：drawFisher 改用 drawCharacter(Game.playerCfg) 站在碼頭邊（腿垂下）＋草釣魚帽＋釣竿（FISH_ROD_BASE 改到手部 370,336）
- 新 CJK：拉 輕 猛 嚇 掙 猛 搏 鬥 巨 …；?v=24

- 33-0 ✅：計畫
- 33-1 ✅：mini.js——missed/caught→自動 rewait；recast()；wait 逗引（jig 輕拉/嚇跑）
- 33-2 ✅：mini.js——reel 搏鬥（prog/按壓/流失/dash 破水/掙脫）
- 33-3 ✅：mini.js——size 0.6~4.0 分布＋shade 魚影接近/逃離＋大獲門檻 2.0
- 33-4 ✅：mini.js——drawFisher 換 drawCharacter(主角 cfg)＋釣魚帽
- 33-5 ✅：game.js/index.html/css——重新拋竿鈕＋reel 按壓（e.repeat 擋）＋setFishUI 新狀態
- 33-6 ✅：測試—.course30 R4 改 reel 連按/.fish32 改新狀態機/新 .fish33 22項全過
- 33-7 ✅：字型重建（1355 glyphs）＋?v=24
- 33-8 ✅：regression＋push＋live smoke33＋完成記

### 完成記（33-8）
- commit：`88ddfab` 33-1~33-5 程式碼；`68a2eed` 33-6 測試；`65fc679` 33-7 字型；`de4ef5d` 33-8a 截圖；＋本完成記
- 測試：.course29 ALL PASS/.course30 ALL PASS/.fish32 25/25/.fish33 22/22/flow ✅/peek-build ✅（首次跑偶發 headless crash，重試全過；Round32 worktree 同死→環境因素）
- 視覺確認（截圖）：主角外觀+釣魚帽+垂腿坐碼頭/魚影接近/搏鬥計條+「拉線！」+「猛按收線！」紅鈕
- 大獲驗證：size 2.5 金魚 +150 元（15×2.5×1.5）

## 第三十四輪（釣魚手勢/咬餌/魚群/難度修正）
> Jerry 五點（2026-11-26）：
> 1. 手是咖啡色線條→要主角的手拿竿
> 2. 魚不該那麼容易咬——要輕輕拉竿誘魚以為是小蟲；拉太快嚇跑
> 3. 釣很久魚幾乎消失
> 4. 搏鬥難度加難
> 5. 成功拉起後要重新拋竿
>
> **調查發現（3）的 bug**：probe 快轉 60s 實證——12 條魚 11 條全被吸引到浮標繞同一個小圈（x 599~642 擠成一堆）→ 看起來魚全消失。修正=限制接近數量(≤3)+個別軌道半徑/速度+縮吸引範圍+游動範圍避開右岸遮蔽區

### 設計
- **誘咬（34-2）**：魚影游到浮標旁（t≥biteAt）→「猶豫期」hover：小魚耐心 2.6~4.6s/大魚(≥2×) 1.6~2.8s；期間輕拉(0.25~1.0s)→咬鉤；拉太猛>1.0s→嚇跑；耐心耗盡→魚離開換新魚影來
- **魚群（34-1）**：approach/circle 上限 3 條；每條魚個別 orb 半徑(16~42)/角速度；吸引範圍 250→170；swim x 範圍 [235,895]→[190,830]；小魚 size/alpha 微調更易見
- **搏鬥加難（34-3）**：按壓 +8~14（發力 dash 期間按=無效）；流失 (8+3×size)/s；發力 -(6+2×size) 每 0.9~1.5s；dashT 0.5
- **成功→重新拋竿（34-4）**：caught 0.9s→ready（不再自動 rewait）；missed 仍自動 rewait；recast 鈕只在 wait/bite/reel 顯示
- **主角的手（34-5）**：手臂改「上衣色短袖+膚色拳頭」握在竿 grip 處（resolveConfig 拿膚色/衣色）
- 新 CJK：誘 蟲 煩 耐 拋 竿 …；?v=25

- 34-0 ✅：計畫
- 34-1 ✅：mini.js——魚群 AI 修正（接近≤3/個別軌道 orb 16~42+orbSp/範圍 170/避岸 [190,830]）
- 34-2 ✅：mini.js——hover 誘咬（小魚耐心 2.6~4.6s/大魚 1.6~2.8s；輕拉 0.25~1.0s→bite；>1.0s 嚇跑；超時→魚影 flee leave=true→0.8s rollWaitFish 換魚）＋34-2b：hover 需魚影 st=in 才觸發
- 34-3 ✅：mini.js——reel 加難（dash 0.5s 內按壓無效；流失 8+3×size/s；發力 -(6+2×size) 每 0.9~1.5s；按壓 +8~14）
- 34-4 ✅：mini.js——caught 0.9s→ready「上來了！再拋一竿？」；missed 仍 rewait；recast 只限 wait/bite/reel
- 34-5 ✅：mini.js——drawFisher 主角的手（手臂先畫被身體/帽遮住→竿→膚色拳頭畫在竿上；resolveConfig 拿膚色/衣色）
- 34-6 ✅：測試—.course30 R4/.fish32 R2-R5/.fish33 R4+R6 改 hover 流程；新 .fish34 17 項全過；.course29/flow/peek-build 回歸全過
- 34-7 ✅：字型重建 1366 glyphs（誘/耐/煩/拋/竿）＋?v=25
- 34-8 ✅：push 08a6b1e＋test/.livesmoke34.cjs 13 項全過（pageErr 0）

**Round 34 完成（2026-11-26）**：五點全修完並上線驗證。commit：3ba92c6（34-1~5）/79a1319（34-2b）/0263346（34-6 測試）/a15cfc6（shots）/08a6b1e（34-7 字型＋push）。

## 第三十五輪（烹飪課——爐子真的能煮）
> 課程內容盤點（2026-11-26）：8 門課只有釣魚有小遊戲；烹飪/咖啡/家具/花藝/體育=解鎖結果。先做烹飪課（描述「做美味料理」vs 實際零料理，落差最大）。

### 設計
- **入口（35-1）**：房間（free）點已擺的爐子→startCooking()（照「點湖→釣魚」模式，removeTargetFromMouse 偵測）；無烹飪課→toast
- **場景（35-2）**：setSub('cook')＋#screen-cook 覆蓋層；renderCook 廚房場景：大爐子+煎鍋+蒸汽、主角圍裙+廚師帽（drawCharacter+疊層）、timing bar 畫在 canvas
- **小遊戲（35-2）**：menu/cook/result 三態
  - menu：3 食譜鈕 🍚 蛋炒飯 20 元（zone 0.30/速度 1.4）／🍅 番茄蛋湯 35 元（0.22/2.0）／🐟 烤全魚 55 元（0.15/2.6）
  - cook：timing bar 標記左右往返（ping-pong），2 次停在黃金區（隨機位置、第 2 次快 1.35×）；失手=燒焦→回 menu
  - result：菜盤+錢+「目前共做 N 道菜」→1.6s 回 menu
- **存檔（35-1）**：Game.cook={n}（做幾道菜）進 fullSave
- **離開**：Esc／✕→exitCooking() 回 free

- 35-0 ✅：計畫
- 35-1 ✅ 08e945d：mini.js Cook 狀態機（startCooking/exitCooking/cookPick/cookAction/updateCook/COOK_RECIPES）＋game.js 點爐子入口/case cook/Esc/fullSave
- 35-2~35-3 ✅ b5bdc76：renderCook 廚房場景（暖牆木地板/爐子+煎鍋+火焰蒸汽/主角圍裙+廚師帽/timing bar/菜單黑板/3菜盤）＋#screen-cook HTML/CSS/按鈕綁定
- 35-4 ✅ 9a7a3d1：test/.cook35.mjs 11項全過（課門檻/點爐子/3食譜/兩停火/燒焦/存檔/Esc）
- 35-5 ✅ 0967a90：字型重建 1380 glyphs（食譜/蛋炒飯/番茄蛋湯/烤全魚/停火/燒焦…）＋?v=26
- 35-6 ✅ a7a30e1＋c9b6664：regression 8套全過（.cook35/.course30/.course29/.fish32-34/flow/peek-build）＋shots＋push 5debc1f..c9b6664＋.livesmoke35 12項全過（live 行為：點爐子→兩停火→+20元→Esc）

> 完成（2026-11-26）：烹飪課正式有小遊戲——房間點爐子進廚房，選食譜（蛋炒飯/番茄蛋湯/烤全魚），timing bar 兩下停火成功→菜+錢+道菜數存檔。下一輪候選：☕ 咖啡機小遊戲／🐾 摸摸貓（餵料理）。

## 第三十六輪（寵物課——摸摸貓＋餵料理）
> Round 35 完成。這輪把寵物課和烹飪課串起來：煮出來的菜可以餵貓，貓有「親密度」系統（0~100、隨時間下降），點貓→寵物選單（摸摸/餵料理）。

### 設計
- **資料（36-1）**
  - Game.pet={x,y,walking,happy(0~100 預設60),petN,feedN}（happy/petN/feedN 進存檔；walking 不存）
  - Game.cook={n,dishes:{rice,soup,grill}} 手上料理數（進存檔）；烹飪成功→對應菜+1
  - 親密度衰減 -0.1/s；≥80 時偶爾自發冒愛心
- **互動（36-2）**
  - free 點貓（0.8 tile 內）→#pet-menu 彈出（每幀跟貓重新定位）；點別處/Esc 收合
  - 🤚 摸摸：happy+8、petN++、sfx purr、愛心粒子
  - 🍽️ 餵料理：顯示手上菜鈕（僅>0）；無菜→toast「沒有菜了～先去煮一道吧！」；選→dishes-1、feedN++、happy+20、sfx nom、1.4s 進食動畫（盤子+菜縮小）
- **外觀（36-3）**：drawCat(ctx,tx,ty,t,walking,fx,happy)
  - happy≥60 開心閉眼∩+w嘴；30~60 圓眼平嘴；<30 圓眼撇嘴（悲傷）
  - 愛心：升起+淡出；進食：貓前小盤+菜（drawDish 0.45x）縮小
- **黑板（36-1）**：menu 食譜旁加「(手上 xN)」
- **sfx（36-2）**：purr（低頻呼嚕）／nom（短聲兩下）

- 36-0 ✅：計畫
- 36-1 ✅ 309b0dd：親密度資料(happy/petN/feedN)+料理庫存 dishes＋存檔/load＋黑板手上數
- 36-2 ✅ fcee40e：點貓→#pet-menu（摸摸/餵料理）＋親密衰減＋愛心/進食 fx＋sfx purr/nom＋選單跟貓/Esc 收合
- 36-3 ✅ ea8ab2f：drawCat 親密表情（≥60 開心/30~60 中性/<30 撇嘴）＋愛心粒子＋進食動畫（小盤+菜縮小+啃咬）
- 36-4 ✅ 0d682b0：test/.pet36.mjs 10 項全過（點貓選單/摸摸/無菜/餵 rice/衰減/三表情 render/存檔/Esc）
- 36-5 ✅ 2eb339f：字型重建 1394 glyphs（摸摸/餵料理/喵/呼嚕/親密…）＋?v=27
- 36-6 ✅ bf0597c＋6244ab4：regression 9 套全過＋shots＋push 3ed19eb..6244ab4＋.livesmoke36 15 項全過（live 行為：點貓→摸摸→餵 rice→Esc）

> 完成（2026-11-26）：寵物課正式有互動——房間點小貓→🤚 摸摸（親密 +8、呼嚕＋愛心）／🍽️ 餵料理（先煮菜才有、吃一道菜 +20 親密＋進食動畫）。親密隨時間下降，貓咪表情隨親密變（開心/中性/撇嘴）。下一輪候選：☕ 咖啡機小遊戲／🌸 花藝課互動。

## 第三十七輪（咖啡課——咖啡機小遊戲）
> Round 36 完成。這輪把咖啡課做起來：點咖啡機→3飲品→兩段 timing（磨豆→停萃取）→杯+錢。完全鏡像第三十五輪烹飪課架構。

### 設計
- **狀態機（37-1）**：COFFEE_DRINKS 3 飲品（美式15/拿鐵30/卡布奇諾50；zone 0.30/0.22/0.15、speed 1.4/2.0/2.6）
  - Coffee={state:menu-cook-result, t, recipe, round, mark, dir, speed, zone}
  - startCoffee（hasCourse('coffee') 門檻）/exitCoffee/coffeePick/coffeeAction/updateCoffee
  - 點咖啡機（furniture id=coffee）進場；Esc 離開；Game.coffee={n} 存檔/load
  - sfx 新 'grind'（磨豆聲）
- **場景（37-2）**：renderCoffee——奶綠牆+木吧台/咖啡機（銀身+把手+杯架+蒸汽）/主角圍裙+咖啡師扁帽/timing bar（第1下磨豆/第2下停萃取）/菜單黑板（☕ 今日菜單+3飲品）
  - #screen-coffee HTML/CSS/.coffee-r/按鈕綁定
- **測試（37-3）**：test/.coffee37.mjs ~11 項（課門檻/點咖啡機入口/3飲品/兩停/失敗回 menu/加錢存檔/Esc/pageErr）
- **字型（37-4）**：重建 + ?v=28
- **release（37-5）**：regression 9 套+shots+push+.livesmoke37+PROGRESS

- 37-0 ✅：計畫
- 37-1 ✅ 3ec6670：Coffee 狀態機（COFFEE_DRINKS 3飲品/磨豆+停萃取兩段/加錢存檔）＋game.js 點咖啡機入口/case coffee/Esc/load/fullSave＋sfx grind
- 37-2 ✅ 92c84ce：renderCoffee 咖啡廳場景（咖啡機豆槽跳動+計量表+萃取流/主角圍裙+咖啡師扁帽/timing bar/菜單黑板）＋#screen-coffee HTML/CSS/綁定
- 37-3 ✅ 3d5939e：test/.coffee37.mjs 12 項全過（課門檻/點咖啡機/3飲品/zone/兩段命中/加速/自動回menu/溢出/存檔/Esc）
- 37-4 ✅ db22da2：字型重建 1407 glyphs（美式/拿鐵/卡布奇諾/磨豆/停萃取…）＋?v=28
- 37-5 ✅ 9026aa8＋6560b19：regression 10 套全過＋shots＋push a43842e..6560b19＋.livesmoke37 12 項全過（live 行為：點咖啡機→磨豆+停萃取→+30元→Esc）

> 完成（2026-11-26）：咖啡課正式有小遊戲——房間點咖啡機→咖啡廳，選飲品（美式15/拿鐵30/卡布奇諾50），兩段 timing（磨豆→停萃取，第二下更快）成功→杯+錢+杯數存檔。主角換上咖啡師圍裙+扁帽。下一輪候選：🌸 花藝課互動／🏃 體育課升級。

## 第三十八輪（花藝課——花架小遊戲）
> Round 37 完成。這輪把花藝課做起來：新增「花架」家具（花藝課解鎖）→點花架→3花束→三段 timing（剪枝→綁束→裝飾）→束+錢。鏡像 35/37 架構，花束一次做 3 朵（比咖啡多一段）。

### 設計
- **家具（38-1）**：flowerStand 花架（tab decor、1×1 h24 木桌+花瓶+3朵、block、needsCourse flower）＋drawFlowerStand
- **狀態機（38-1）**：FLOWER_BUNDLES 3 花束（玫瑰花束15/野花籃30/花冠50；zone 0.30/0.22/0.15、speed 1.4/2.0/2.6；每束 3 朵花 color）
  - Bouquet={state:menu-make-result, t, recipe, stage(0~2), mark, dir, speed, zone}
  - startBouquet（hasCourse('flower')）/exitBouquet/bouquetPick/bouquetAction/updateBouquet
  - 三段：剪枝→綁束→裝飾（每段新 zone、speed×1.3）；3 段全中→+coins、Game.flower={n}++存檔
  - sfx 新 'scissors'（剪刀咔嚓）
- **場景（38-2）**：renderFlower——粉牆木地/花藝教室海報+花架/工作台中央花瓶（隨 stage 逐朵插花）/主角圍裙+草帽+粉蝴蝶結/timing bar（剪枝/綁束/裝飾 n/3）/菜單黑板（🌸 今日花藝）
  - #screen-flower HTML/CSS/.flower-r/按鈕綁定
- **測試（38-3）**：test/.flower38.mjs（課門檻/點花架/3花束/zone/三段命中/加速/自動回menu/折斷/存檔/Esc/pageErr）
- **字型（38-4）**：重建 + ?v=29
- **release（38-5）**：regression+shots+push+.livesmoke38+PROGRESS

- 38-0 ✅ c136126：計畫
- 38-1 ✅ d881039：flowerStand 家具+drawFlowerStand＋Bouquet 狀態機（FLOWER_BUNDLES 3花束/三段timing剪枝/綁束/裝飾 每段×1.2加速/加錢存檔）＋game.js 點花架入口/case flower/Esc/load/fullSave＋sfx scissors
- 38-2 ✅ 4fe13d9：renderFlower 花藝教室場景（海報+置物架盆栽/工作台花瓶隨stage逐朵插/主角圍裙+草帽+粉蝴蝶結/timing bar/黑板/完成蝴蝶結+閃光）＋#screen-flower HTML/CSS/綁定
- 38-3 ✅ 158dcd1：test/.flower38.mjs 12項全過（課門檻/點花架/3花束/zone/三段命中/加速/自動回menu/折斷/存檔/Esc）＋修 updateBouquet 漏 result 1.6s 自動回
- 38-4 ✅ 5bc36fb：字型重建 1421 glyphs（花架/玫瑰花束/野花籃/花冠/剪枝/綁束/裝飾…）＋?v=29
- 38-5 ✅ 8191496+e826163+6e5cf04：regression 11套全過（含 peek-build 擺飾卡 7→8）＋shots＋push 1b6ea55..6e5cf04＋.livesmoke38 13項全過（live 行為：點花架→剪枝+綁束+裝飾→+30元→Esc）
- 38-6：PROGRESS 完成記

> 完成（2026-11-26）：花藝課正式有小遊戲——房間點花架→花藝教室，選花束（玫瑰15/野花30/花冠50），三段 timing（剪枝→綁束→裝飾，每段更快）成功→束+錢+束數存檔。主角圍裙+草帽+粉蝴蝶結。8 門課至此全有互動內容。下一輪候選：🏃 體育課升級（速度效果→小遊戲）／🎵 舞蹈課音遊。

## 第三十九輪（體育課——跑道小遊戲）
> Round 38 完成。這輪把體育課做起來：新增「跑道」家具（體育課解鎖）→點跑道→3 賽事→三段 timing（起跑/過關/衝線）→次數+錢。鏡像 35/37/38 架構。

### 設計
- **家具（39-1）**：track 跑道（tab decor、2×1 h10 紅色跑道+白車道線+3 跨欄、block、needsCourse sport）＋drawTrack
- **狀態機（39-1）**：SPRINT_EVENTS 3 賽事（100米衝刺15/110米跨欄30/4×100接力50；zone 0.30/0.22/0.15、speed 1.4/2.0/2.6；每賽事 stages 3 段標籤含 emoji）
  - Runner={state:menu-make-result, t, ev, stage(0~2), mark, dir, speed, zone}
  - startSport（hasCourse('sport')）/exitSport/sportPick/sportAction/updateSport
  - 三段全中→+coins、Game.sport={n}++存檔；失手→💦 喘氣了回 menu
  - sfx 新 'whistle'（哨子）
- **場景（39-2）**：renderSport——天空雲+太陽+遠山/草地+紅跑道+白線/跨欄+終點棋格/主角運動服+髮帶+號碼布/timing bar/菜單黑板（🏃 今日體育）/完成獎牌+紙屑
  - #screen-sport HTML/CSS/.sport-e/按鈕綁定
- **測試（39-3）**：test/.sport39.mjs（課門檻/點跑道/3賽事/zone/三段命中/加速/自動回menu/喘氣/存檔/Esc/pageErr）
- **字型（39-4）**：重建 + ?v=30
- **release（39-5）**：regression 12 套（peek-build 擺飾卡 8→9）＋shots＋push＋.livesmoke39＋PROGRESS

- 39-0 ✅：計畫
- 39-1 ✅ b00f9c6：track 家具+drawTrack＋Runner 狀態機（SPRINT_EVENTS 3賽事/三段timing起跑/過關/衝線 每段×1.2/加錢存檔）＋game.js 點跑道入口/case sport/Esc/load/fullSave＋sfx whistle
- 39-2 ✅ c2fd9b9：renderSport 體育場場景（天空+雲+太陽+遠山/紅跑道+白車道線+3跨欄+棋格終點/主角紅髮帶+號碼布/timing bar/菜單黑板/完成獎牌+紙屑）＋#screen-sport HTML/CSS/綁定
- 39-3 ✅ e657170：test/.sport39.mjs 12項全過＋peek-build 擺飾卡 8→9
- 39-4 ✅ 9f41900：字型重建 1430 glyphs＋?v=30
- 39-5 ✅ 02639bc+e394c53：regression 12 套全過＋shots（v30）＋push c0e52f4..9e22fa5＋.livesmoke39 13項全過（live 行為：點跑道→起跑+過關+衝線→+30元→Esc；部署曾因 Actions runner 排隊延遲，重跑後通過）
- 39-6：PROGRESS 完成記

> 完成（2026-11-29）：體育課正式有小遊戲——房間點跑道→體育場，選賽事（100米衝刺15/110米跨欄30/4×100接力50），三段 timing（起跑→過關→衝線，每段更快）成功→次數+錢+存檔。主角紅髮帶+號碼布。本地 12 項＋regression 12 套＋13 項 live 全過。體育課從速度效果升級為完整小遊戲。下一輪候選：🎵 舞蹈課音遊／🛠️ 商店/任務系統。

## 第四十輪（舞蹈課——舞池小遊戲）
> Round 39 完成。這輪把跳舞課做起來：新增「舞池地板」家具（舞蹈課解鎖）→點地板→3 首歌→三段 timing（拍點/舞步/收尾）→次數+錢。鏡像 35/37/38/39 架構，做完 8 門課全有互動。

### 設計
- **家具（40-1）**：danceFloor 舞池地板（tab decor、2×2 h8 棋格地板+2音箱+迪斯科球、block、needsCourse dance）＋drawDanceFloor
- **狀態機（40-1）**：DANCE_SONGS 3 首歌（輕快waltz15/莎莎30/街舞break 50；zone 0.30/0.22/0.15、speed 1.4/2.0/2.6；每首 stages 3 段）
  - Dancer={state:menu-make-result, t, song, stage(0~2), mark, dir, speed, zone}
  - startDance（hasCourse('dance')）/exitDance/dancePick/danceAction/updateDance
  - 三段全中→+coins、Game.dance={n}++存檔；失手→💫 頭暈了回 menu
  - sfx 新 'clap'（掌聲節拍）
- **場景（40-2）**：renderDance——紫牆+大鏡子+迪斯科球+彩色射燈+漂浮音符/棋格舞池地板/主角 pose='dance' 跳舞+拍點脈衝圈/timing bar/菜單黑板（💃 今日舞池）/完成彩紙+音符
  - #screen-dance HTML/CSS/.dance-s/按鈕綁定
- **測試（40-3）**：test/.dance40.mjs（課門檻/點地板/3首歌/zone/三段命中/加速/自動回menu/頭暈/存檔/Esc/pageErr）＋peek-build 擺飾卡 9→10
- **字型（40-4）**：重建 + ?v=31
- **release（40-5）**：regression 13 套＋shots＋push＋.livesmoke40＋PROGRESS

- 40-0 ✅：計畫
- 40-1 ✅ 7058b07：danceFloor 家具+drawDanceFloor（2×2 棋格+2音箱+迪斯科球）＋Dancer 狀態機（DANCE_SONGS 3首歌/三段timing拍點/舞步/收尾 每段×1.2/加錢存檔）＋game.js 點地板入口/case dance/Esc/load/fullSave＋sfx clap
- 40-2 ✅ df51f23：renderDance 舞池場景（紫牆+大鏡子+迪斯科球+彩色射燈+漂浮音符/棋格舞池/主角 pose=dance 跳舞+拍點脈衝圈/timing bar/菜單黑板/完成彩紙+PERFECT）＋#screen-dance HTML/CSS/綁定
- 40-3 ✅ 2913315：test/.dance40.mjs 12項全過＋peek-build 擺飾卡 9→10
- 40-4 ✅ 2918d53：字型重建 1437 glyphs＋?v=31（fontenv 被系統清→重建 venv）
- 40-5 ✅ 91386c6+4c09200：regression 13 套全過＋shots（v31）＋push 8ad5329..4c09200＋.livesmoke40 13項全過（live 行為：點地板→拍點+舞步+收尾→+30元→Esc）
- 40-6：PROGRESS 完成記

> 完成（2026-11-29）：跳舞課正式有小遊戲——房間點舞池地板→舞池（迪斯科球+射燈+鏡子+音符），選歌曲（waltz 15/莎莎 30/街舞 50），三段 timing（拍點→舞步→收尾，每段更快）成功→次數+錢+存檔。主角用 pose=dance 真的在跳。本地 12 項＋regression 13 套＋13 項 live 全過。**至此 8 門課全部有互動內容（6 小遊戲＋1 互動＋1 特效）。** 下一輪候選：🛠️ 商店/任務系統。

## 第四十一輪（任務系統——小鎮任務看板）
> Round 40 完成（8 門課全有互動）。這輪做「任務系統」：新增「任務看板」家具（無課程門檻）→點看板→8 個一次性任務（全用現有計數器）→達成領獎+存檔。商店留 42。

### 設計
- **家具（41-1）**：questBoard 任務看板（tab decor、2×1 h18 木腳+白板+紙條+紅圖釘、block、max1、無 needsCourse）＋drawQuestBoard
- **任務（41-1）**：QUESTS 8 個一次性任務
  - build3 小擺家🪑 擺3家具 +50／fish1 初出茅廬🎣 釣1魚 +20／cook1 初級料理師🍳 做1菜 +25
  - coffee1 咖啡師首秀☕ 做1杯 +30／flower1 花藝師初登場🌸 插1束 +30
  - sport1 田徑新秀⚽ 跑1場 +35／dance1 新舞林💃 跳1首 +35／pet3 貼心小主人🐾 摸貓3次 +40（總 265）
  - startQuests/exitQuests/setQuestUI/claimQuest；Game.quest={claimed:[ids]} 存檔；sfx 复用 ding/back/pop
- **畫面（41-2）**：#screen-quest 純 DOM（fish-msg 標題+#quest-list 8 張 .quest-card：圖示/名稱/進度 x/need/領獎鈕或✅；可領時按鈕跳動）
- **測試（41-3）**：test/.quest41.mjs（進出/8卡/未達成無鈕/釣魚達成領+20/重複領無效/家具任務/存檔/Esc/pageErr）＋peek-build 擺飾卡 10→11
- **字型（41-4）**：重建 + ?v=32
- **release（41-5）**：regression 14 套＋shots＋push＋.livesmoke41＋PROGRESS

- 41-0 ✅ 012337e：計畫
- 41-1 ✅ 7a24d29：questBoard 家具+drawQuestBoard（2×1木腳+白板+紙條+紅圖釘）＋QUESTS 8任務（全用現有計數器/總獎勵265）＋startQuests/exitQuests/setQuestUI/claimQuest（領獎+存檔）＋game.js 點看板入口/case quest/Esc/load/fullSave
- 41-2 ✅ bdaeeb3：#screen-quest HTML/CSS（8張 quest-card：圖示/名稱/獎勵/進度/領獎鈕跳動/✅/🔒）
- 41-3 ✅ 756be9e：test/.quest41.mjs 12項全過＋peek-build 擺飾卡 10→11
- 41-4 ✅ a2629fd：字型重建 1444 glyphs＋?v=32
- 41-5 ✅ 763ac47+5f9b88b：regression 14 套全過＋shots（v32）＋push b4dd330..5f9b88b＋.livesmoke41 13項全過（live 行為：點看板→釣魚1→領fish1 +20→Esc）
- 41-6：PROGRESS 完成記

> 完成（2026-11-29）：小鎮任務系統上線——擺「任務看板」家具（無課程門檻，誰都能擺）→點看板→8 個一次性任務：擺家具3(+50)/釣魚1(+20)/做菜1(+25)/咖啡1(+30)/花束1(+30)/跑步1(+35)/跳舞1(+35)/摸貓3(+40)，達成→領獎按鈕跳動→領錢+存檔。總獎勵 265 元。小遊戲（賺錢）→任務（獎勵）的循環成形。本地 12 項＋regression 14 套＋13 項 live 全過。下一輪候選：🛒 商店系統。

## 第四十二輪（商店擴充——麥當勞「家具角」）
> Round 41 任務系統完成。商店（麥當勞小舖）早已存在（制服/帽子/打工）。這輪擴充：新增「家具角」賣 3 件新裝飾家具（扶手椅/書架/雙人沙發），買完→build tab 解鎖可擺。⚠️ 原定「鋼琴」id 與家具課既有 piano/椅子/沙發衝突（既有 drawChair/drawSofa/chair/sofa），已改 id：armchair/loveseat（bookshelf 無衝突保留）。

### 設計
- **家具（42-1）**：3 件新 decor（needsShop 門控，未買=灰卡🔒「麥當勞購買解鎖」）
  - armchair 扶手椅 1×1 h22 max2 +60／bookshelf 書架 1×1 h34 max2 +80／loveseat 雙人沙發 2×1 h16 max1 +150
  - drawArmchair/drawBookshelf/drawLoveseat＋floorCard 支援 needsShop（locked/hint/toast 三分支）
- **商店（42-2）**：#shop-furn 家具角（3 項：圖示 canvas 用 floorCard 同投影/名稱/購買鈕）＋fillShopFurn/buyShopFurn（扣錢+存檔+解鎖）＋Game.shop={bought:[ids]}
- **測試（42-3）**：test/.shop42.mjs（未買鎖定/買不起/買鋼琴-120/重複買無效/解鎖可選/全買-350/存檔/UI 3項/pageErr）＋peek-build 擺飾卡 11→14
- **字型（42-4）**：重建 + ?v=33
- **release（42-5）**：regression 15 套＋shots＋push＋.livesmoke42＋PROGRESS

- 42-0 ✅ becb978：計畫
- 42-1 ✅ c2ab8b2+修正：3 商店家具（armchair 扶手椅60/bookshelf 書架80/loveseat 雙人沙發150；drawArmchair/drawBookshelf(3層彩書)/drawLoveseat）＋BUILD_ITEMS needsShop門控＋floorCard 商店鎖定＋SHOP_FURN/fillShopFurn/buyShopFurn＋load/fullSave Game.shop.bought（⚠️首版 chair/sofa 與家具課衝突，改名修正）
- 42-2 ✅ db0dafd：#shop-furn 家具角 HTML/CSS
- 42-3 ✅ a195a0d：test/.shop42.mjs 11項（初始/定義/建造面板3鎖/商店UI3項/買不起/買-60+存檔/重複買無效/買齊-290/解鎖可擺/✅鈕/關店）全過＋peek-build 擺飾卡 11→14＋regression 15 套全過（椅子/沙發家具課項目未受影響）
- 42-4 ✅ b1ef204：字型重建 0 缺失 1444 glyphs＋?v=33
- 42-5 ✅ 1d61ee9+3647e3f：regression 15 套全過＋shots（v33）＋push 37d0625..3647e3f＋.livesmoke42 13項全過（live 行為：開商店→買書架-80→存檔→關店）
- 42-6：PROGRESS 完成記

> 完成（2026-11-29）：麥當勞「家具角」上線——開商店（地圖麥當勞）→家具角 3 件：扶手椅60／書架80（3層彩書）／雙人沙發150，購買→扣錢+存檔→build tab 解鎖可擺（未買=灰卡🔒「麥當勞購買解鎖」）。⚠️首版撞名既有 chair/椅子、sofa/沙發（家具課），已改 armchair/loveseat 並加防回归檢查。小遊戲+任務賺錢→商店花錢的經營循環完成。本地 11 項＋regression 15 套＋13 項 live 全過。

## 第四十三輪（成就牆——房間裡的榮譽展示）
> Round 42 家具角完成（經營循環閉環）。這輪做「成就牆」：新增「成就牆」擺飾家具→點牆→榮譽面板，把 8 門課進度＋已領任務＋商店購買一次展示（純展示，無新存檔欄位——全部從既有狀態派生）。

### 設計
- **家具（43-1）**：awardWall 成就牆（tab decor、2×1 h18 木腳+金框+3 金杯+金星、block、max1、無門檻＝隨時可擺，同 questBoard）＋drawAwardWall
- **面板（43-1）**：mini.js AWARD_STATS（8 門課→計數器：furniture 件數/cooking 道數/fishing 魚數/flower 束數/coffee 杯數/sport 場數/pet 親密度/dance 歌數）＋startAward/exitAward/setAwardUI（#screen-award 三段：📚 課程 8 行（選課=✅+計數、未選=🔒 未選）／📋 任務 已領清單／🛒 商店 已買清單）＋msg 總成就數（選課+領獎+購買）
  - sfx 新 'trophy'（523→659→784 上行琶音+金鈴）
- **場景（43-2）**：#screen-award HTML/CSS（award-section 分段標題+award-row 行：圖示/名稱/數值；未選/空段淡色）
- **測試（43-3）**：test/.award43.mjs（無門檻進出/點牆/8 課行初始未選/選課+計數顯示/領任務入段/買家具入段/總數/furniture 存檔/非 free 不進/Esc/建造 tab 卡/pageErr）＋peek-build 擺飾卡 14→15
- **字型（43-4）**：重建 + ?v=34
- **release（43-5）**：regression 16 套＋shots＋push＋.livesmoke43＋PROGRESS

- 43-0 ✅：計畫
- 43-1 📋：awardWall 家具+drawAwardWall＋AWARD_STATS/startAward/exitAward/setAwardUI＋game.js 點牆入口/case award/Esc/award-x＋sfx trophy（無 load/fullSave 改動：展示純派生）
- 43-2 📋：#screen-award HTML/CSS
- 43-3 📋：test/.award43.mjs＋peek-build 擺飾卡 14→15
- 43-4 📋：字型 ?v=34
- 43-5 📋：regression 16 套＋shots＋push＋livesmoke43＋PROGRESS

- 43-1 ✅ 1297cac：awardWall 成就牆（2×1 木腳+金框+3 金杯+金星 drawAwardWall）＋AWARD_STATS 8 課計數器/awardTotal/startAward/exitAward/setAwardUI（課程 8 行+任務已領+商店已買三段、msg 總榮譽）＋game.js 點牆入口/case award/Esc/award-x＋sfx trophy（純展示無 load/fullSave 改動）
- 43-2 ✅ 14476ca：#screen-award HTML/CSS（award-section/award-row 行/未選淡化/空段提示）
- 43-3 ✅ 6455dd5：test/.award43.mjs 12 項（無門檻進出/點牆/8 課行未選/選課+計數/領任務入段/買家具入段/總數 4 項/存檔/Esc/建造 tab 15 卡/非 free 不進/pageErr）全過＋peek-build 擺飾卡 14→15＋regression 16 套全過
- 43-4 ✅ c1642c5：字型重建 0 缺失 1454 glyphs＋?v=34
- 43-5 ✅ 8370d63+43-5b：regression 16 套全過＋shots（v34）＋push 0eaec00..8370d63＋.livesmoke43 15 項全過（live 行為：擺成就牆→點牆入面板→選課計數→買書架→總數 2→關面板）

> 完成（2026-11-29）：成就牆上線——擺「成就牆」擺飾（2×1 金框 3 金杯，無門檻隨時可擺）→點牆→🏆 榮譽面板：📚 課程 8 行（選課=✅+計數：家具件數/菜/魚/花/咖啡/比賽/小貓親密度/歌、未選=🔒）＋📋 任務已領清單＋🛒 商店已買清單＋msg 總榮譽（選課+領獎+購買）。純展示無新存檔欄位（全從既有狀態派生）。本地 12 項＋regression 16 套＋15 項 live 全過。

## 第四十四輪：小遊戲場景渲染修復（Jerry 回報 2026-11-29）
> 烹飪之後進咖啡/花藝/體育/舞蹈小遊戲，看不到場景與 timing 棒子——只有浮著的挑戰按鈕（食譜/飲品/花束/賽事/歌曲），只能盲按動作鈕，通常失敗。烹飪（35-2）與釣魚（30-4）正常。

### 根因
- `renderGame`（game.js）只有 `sub === 'cook'` 的 render 分支（+fish/work/map/park3d/fp）；**`coffee`/`flower`/`sport`/`dance` 4 個分支漏加**
- `renderCoffee/renderFlower/renderSport/renderDance`（mini.js 完整場景+timing bar，37-2/38-2/39-2/40-2 都建過）＝**dead code，從未被呼叫**→主 canvas 掉進 fallback `drawRoom` 畫房間；`.screen` 透明背景→玩家看到「房間+浮動按鈕」，棒子不存在於畫面
- 13 套 regression 全過的盲點：只驗狀態機（sub/錢/存檔/UI 文字），沒驗證「canvas 真的畫了場景」

### 修復
- 44-0 ✅：計畫
- 44-1 ✅：renderGame 補 4 分支（coffee/flower/sport/dance→renderX，同 cook 模式 setTransform+renderX+return；.scene44 before/after 實證：修前 4 遊戲 canvas 畫房間 [232,206,169]、修後場景背景色精確匹配）
- 44-2 ✅：test/.scene44.mjs 12 項（**canvas 像素驗證**：5 遊戲 menu 場景背景色精確匹配+make 棒子區 9 點取樣≥8 非背景+房間對照靈敏度+pageErr）＋regression **17 套全 PASS**
- 44-3 ✅：shots 重產（61 張位元組級差異＝動畫幀非決定性，flow/peek-build 不進小遊戲）＋push ec9d4e8＋.livesmoke44 PASS（live 像素：5 遊戲 menu 背景精確匹配+棒子 9/9+4 分支源碼+pageErr 0）

> **第四十四輪完成 ✅**（2026-11-29）：小遊戲場景渲染 bug 修復——renderGame 漏 coffee/flower/sport/dance 4 分支（37-2/38-2/39-2/40-2 的 render 函數是 dead code→canvas 掉進 drawRoom 畫房間，玩家看不到場景與 timing 棒子只能盲按，13 套 regression 全過的盲點＝沒驗「canvas 真畫了場景」）。修復：4 分支補上（同 cook 模式）。驗證：.scene44 12 項 before/after 實證（修前 4 遊戲畫房間 [232,206,169]、修後場景背景色精確匹配+棒子 9/9）＋regression 17 套全 PASS＋.livesmoke44 live PASS。教訓：**場景類功能回歸要加 canvas 像素檢查**（已寫入 ROADMAP 慣例）。
>
> 下一輪候選（依 ROADMAP）：1. 🌗 日夜／天氣循環 2. 📸 拍照分享 3. 🎪 節慶活動
---
## 第四十五輪：日/夜與天氣循環 🌗（ROADMAP 項目 1）

### 背景
ROADMAP 候選 1。28 輪已有时鐘基礎（Game.clock、1 秒＝1 遊戲分鐘、#clock-badge、存檔）——本輪在其上疊：時間段天色/燈光 + 天氣狀態 + 窗景變化 + 小任務掛鉤。

### 設計
- **時間段**（依 Game.clock.hour）：黎明 05-08 / 白天 08-17 / 黃昏 17-20 / 夜晚 20-05
- **天氣**：sunny ☀️ 50% / cloudy ⛅ 30% / rainy 🌧️ 20%，每天 0:00 抽一次；新遊戲首日固定 sunny
- **視覺**：
  - 窗景：天空色按 時段×天氣（白天 sunny＝原色 #CBE9F8 不變，回歸安全）；夜晚太陽位變月亮＋星星；cloudy/rainy 灰雲＋動畫雨絲
  - 房間：全場景半透明疊色（黎明暖橙 0.10 / 黃昏橙 0.13 / 夜晚藍 0.24 / 雨夜 0.30 / 白天 0）
  - 地圖（戶外）：雨天雨絲＋陰暗、夜晚陰暗
- **HUD**：#clock-badge 加天氣 emoji（🕐 1/1 08:00 ☀️）
- **任務掛鉤**：QUESTS + rain1「窗邊聽雨」（在家聽雨 3 小時 → +30），Game.wx.rainH 整點計數（rainy 且玩家在房間）
- **存檔**：fullSave + weather + wx（舊存檔預設 sunny / 0）
- quest41 測試 8 張卡 → 9 張

### 子步驟
- [x] 45-0 計劃（本節）
- [x] 45-1 核心：world.js（DAYLIGHT_PHASES/updateDaylight/窗景星空雨絲）+ game.js（WEATHERS/午夜抽天氣/rainH 計數/badge emoji/renderGame 疊色/地圖雨/fullSave）+ mini.js（rain1 任務）+ quest41 9 張
- [x] 45-2 test/.daylight45.mjs（4 時段×天氣 palette+canvas 像素：窗景天際/房間疊色/地圖變暗/午夜抽卡/rainH/badge/存檔/任務 9 張/pageErr）+ 回歸 18 套
- [x] 45-3 字型重建（新 CJK）+ v=35
- [x] 45-4 發布：shots + push + .livesmoke45 + PROGRESS

> **第四十五輪完成 ✅**（2026-11-30）：日/夜與天氣循環——建於 28 輪時鐘上（不新增時間狀態）：4 時段（黎明/白天/黃昏/夜晚）天色 + 3 天氣（sunny 50/cloudy 30/rainy 20，午夜抽卡）→ 窗景（天空色 時段×天氣 mixHex、夜間月亮+星星、灰雲+動畫雨絲 clip 窗玻璃）、房間全場景疊色（白天 0 回歸安全/夜 0.24/雨夜 0.30）、地圖雨天雨絲+陰暗、badge 加天氣 emoji、新任務 rain1「窗邊聽雨」（在家聽雨 3 小時 +30，Game.wx.rainH 整點計數）、存檔 weather+wx（舊存檔預設 sunny/0）。驗證：.daylight45 15 項（palette 精確值+窗景/地板/地圖像素+抽卡/計數/存檔）＋regression 18 套全 PASS＋.livesmoke45 live PASS。坑：`poly()` 會 fill（雨絲 clip 改手動 path）；page.evaluate 函式序列化不能引用 Node 端 const（helper 改 addScriptTag 注入頁內）；加任務卡要同步 quest41（9 卡）與 award43（1/9 標題）。
>
> 下一輪候選（依 ROADMAP）：1. 📸 拍照分享 2. 🎪 節慶活動
---
## 第四十六輪：小遊戲多樣化 🎲（Jerry 回報 2026-11-30：5 個課後挑戰小遊戲「可以正常玩了但過於類似」）

### 背景
35-40 輪的 5 個課後小遊戲（cook/coffee/flower/sport/dance）場景美術各不同，但**玩法完全相同**：水平 timing 棒（marker 0↔1 往返＋隨機黃金區＋單鈕 N 下）。用戶要求：多樣化、與主題結合、給驚喜。

### 設計（5 種不同機制，全單鈕操作、全與主題結合、獎勵/計數/存檔結構不變）
| 遊戲 | 舊 | 新機制（主題結合） |
|---|---|---|
| 🍳 cook | 水平棒×2 | **火候控制**：垂直火焰計 ping-pong 擺動，點按鎖在「剛好」黃金帶（2 段：熱鍋→主火，第 2 段更快更窄）；鍋下火焰隨火候值真縮放 |
| ☕ coffee | 水平棒×2 | **萃取停杯**：杯子單調填充（速度/金帶依飲品），點按停流；超杯口＝溢杯自動失敗（杯子本身是儀表） |
| 💐 flower | 水平棒×3 | **選花轉盤**：8 色花朵輪盤旋轉（每段加速），點按即停，頂端指針對到目標花色＝摘對（3 段＝3 朵花，目標＝花束第 N 朵色） |
| ⚽ sport | 水平棒×3 | **實時跨欄**：主角自動跑（120→890px），點按跳躍（0.45s 抛物）；dash 3 欄/緩、hurdle 4 欄/中、relay 3 欄/快＋交接區（須在區內再按一次接棒）；撞欄＝絆倒 |
| 💃 dance | 水平棒×3 | **節奏踩點**：♪ 音符沿落點道下落至拍線，點按踩拍（±34px 命中、±16px PERFECT）；8 拍/歌（waltz 0.9s/salsa 0.7s/break 0.55s 間隔）；miss 3 次＝失敗；result 顯示 PERFECT 數 |

- 輸入契約不變：各畫面單 act 鈕（pointerdown）＋menu 選單 HTML 鈕；失敗回 menu＋toast；result 1.6s 自動回 menu
- 獎勵/計數器/存檔欄位全不變（quest/award 牆不受影響）；sfx 全用現成（ding/buzz/whoosh/note/tick/whistle/clap/scissors/pop/coin）
- 移除 5 場景的水平 timing 棒（y148-174）→ .scene44.mjs 的 make 狀態「棒子 9 點」檢查改驗新儀表區域
- 每場景保留現有美術（廚房/咖啡廳/花店/體育場/舞池），只換儀表與玩法動畫

### 子步驟
- [x] 46-0 計劃（本節）✅ 1c6dcc7
- [x] 46-1 cook 火候（updateCook/cookAction/renderCook 火焰計）
- [x] 46-2 coffee 停杯（updateCoffee/coffeeAction/renderCoffee 大杯填充）
- [x] 46-3 flower 轉盤（updateBouquet/bouquetAction/renderFlower 8 色輪盤）
- [x] 46-4 sport 跨欄（updateSport/sportAction/renderSport 實時跑+跳+接力棒）✅ 86b7add
- [x] 46-5 dance 踩點（updateDance/danceAction/renderDance 落點道+判定）✅ dc5bedd
- [x] 46-6 test/.variety46.mjs（55 項：5 遊戲機制行為+像素）＋.scene44 探測點隨新儀表更新＋git rm 舊 5 遊戲測試 ✅ 94ee082
- [x] 46-7 字型重建 v=36（新 CJK 全收錄驗證）✅ 39cfd6e
- [x] 46-8 發布：shots 重拍（flow+peek-build 全過，60 檔 diff 皆動畫/相機相位，逐檔比對確認非渲染回歸→checkout 還原）＋push＋.livesmoke46 全過＋本節收尾 ✅ b48ea69

### 46 完成總結
- **5 新機制上線**：火候控制🔥/萃取停杯🫗/選花轉盤🎯/實時跨欄🦘/節奏踩點🎵——同一單鈕契約，玩法全不同
- **回歸 13/13 全 PASS**：award43/course29/course30/daylight45/fish32/fish33/fish34/park31/pet36/quest41/route21(診斷)/scene44/shop42 ＋ variety46（55 項新機制測試）
- **flow.mjs + peek-build.mjs 全過**；shots 60 檔 diff 排查＝手繪固定種子/相機跟隨相位差（非渲染回歸，已還原）
- **livesmoke46 部署驗證 10/10**：SPORT_BATON/dancerNewRun/cookNewZone 2 段 source、5 遊戲行為（按鈕/音符/欄數）、字型 v36、pageErr 0
- **46-8 偵測出 2 bug 並修**：① coffee 金帶公式 z1 實為 ≤0.88 與設計 0.78 不符（0.78-w→0.68-w）② livesmoke 字型檢查在首 paint 前跑抓不到請求（改強制 RHR 700 渲染+reflow+fonts.ready）
- **headless 半速教訓**：rAF loop 實測約半速且忽快忽慢→時間斷言用「兩點 delta>門檻」不用絕對值；set 狀態+call update 要同一 page.evaluate 原子化

> **第 46 輪完成 ✅**——課後小遊戲五種新機制（火候/停杯/轉盤/跨欄/踩點）全部上線，回歸+部署驗證全過。

### 46 checkpoint（12-01 接手，防 terminated）
- 46-1/2/3 代碼已完成於 js/mini.js（未 commit），行為測試 .quick46a（cook+coffee 12 項）、.quick46b（flower 8 項）全 PASS。
- 純行為測試盲點＝**畫面碰撞**（重蹈 44 輪覆轍前補上）：46-3 輪盤(490,240,r104)蓋住提示牌中央文字+置物架右半+工作台角；coffee 提示牌(330,140)與機器角重疊 2px、% 文字對比差。
- 修法：flower 輪盤移到 (770,190) r88＋提示牌 (470,42)；coffee 提示牌 (320,120)＋% 加標籤底。加像素斷言防回歸。
- terminated 對策（沿 TERMINATED-ANALYSIS）：edit ≤4KB 一小段一 commit；quick 測試單遊戲；不整檔讀 mini.js（2669 行）只 grep+offset。
- 新機制關鍵數值（供測試）：cook flame ping-pong 0..1、zone stage0 全寬/stage1 ×0.65；coffee fill 單調 0→1.03 溢杯、zone z1≤0.78（46-8 修正）、speed=r.speed*0.42；flower spin rad/s 1.6/2.4/3.2、sector=floor((-spin mod 2π)/(π/4))%8、目標=flowers[stage]；sport x120→890、pxps=ev.speed*130、跳 0.45s 頂 40px、過欄 jy≤-20、SPORT_BATON 560..670（漏接判 x>z1）；dance lane x450/拍線 y470/落 140px/8 拍/±34 命中 ±16 PERFECT/miss3 敗。

## 第四十七輪：小遊戲回饋修正＋家具課小遊戲＋封面手遊標（Jerry 要求 12-01）

需求（6 點）：
1. 咖啡課：按一下才開始倒（選飲品後不要直接倒）
2. 體育課：按一下才開始跑
3. 舞蹈課：節奏點更多變化（三首別都一樣）
4. 插花課：難度太低
5. 家具課有小遊戲嗎？→ 沒有（只解鎖黑板家具）→ 加一個
6. 滑鼠游標改成封面圖的可愛手，點擊時有 3 個黃色點點

### 設計
- **47-1 coffee ready 態**：coffeePick→state 'ready'（杯子空、未倒）；第一下按「🫗 開始倒！」→'cook'（填充中）；第二下＝停流（原邏輯）。setCoffeeUI 加 ready 分支。
- **47-2 sport ready 態**：sportPick→state 'ready'（主角站起點 x=120 不動）；第一下按「🏃 起跑！」→startSportRun()；後續跳/接棒邏輯不變。setSportUI 加 ready 分支。
- **47-3 dance 節奏 pattern**：DANCE_SONGS 加 `offs:[8 個累積秒數]`；dancerNewRun 用 offs[i] 取代 i*beat：
  - waltz（3/4 拍＋pickup）：[0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.0, 5.5]（前 2 拍間距 0.9 不變→livesmoke/variety46 兼容）
  - salsa（長短拍對）：[0, 0.7, 1.4, 2.1, 2.45, 3.5, 4.2, 4.55]
  - break（快拍＋freeze 停頓）：[0, 0.55, 1.1, 1.65, 2.2, 3.3, 3.85, 4.4]（2.2→3.3 空一拍＝街舞 freeze）
- **47-4 flower 難度**：spinSpeed 1.6/2.4/3.2→2.4/3.4/4.4＋擺動：spin += (spinSpeed + sin(t*2.0)*spinSpeed*0.35)*dt（輪盤快慢節奏，決定性可測）
- **47-5 woodwork 木工驗收**（家具課小遊戲，點房間『黑板』進入）：
  - 機制：**平衡不倒翁**——新做的椅子會搖（反向倒立擺 α=2.8·sinθ 不穩定＋隨機「腳鬆了」撞擊），點按＝拍椅子回正（ω += -2.5θ，|ω|≤4.5）；撐到 6 秒驗收完成＝成功；|θ|≥0.55rad（≈31°）＝翻倒失敗
  - 3 把椅子（難易度＝撞擊強度/頻率）：小木椅 15 元（弱）、木長凳 30 元（中）、搖搖椅 50 元（強且頻）
  - 結構完全比照現有 5 遊戲：startWoodwork/woodworkPick/woodworkAction/updateWoodwork/renderWoodwork/setWoodworkUI/exitWoodwork；Game.woodwork={n} 計數＋fullSave 加欄位；index.html 加 #screen-woodwork；game.js 加 case 'woodwork'＋render 分支＋點 board 入口＋按鈕接線
  - 場景：木工教室——大黑板（『家具課』）＋工作台＋木刨花；椅子隨 θ 旋轉；wobble 量表弧＋『驗收中』進度條
- **47-6 封面手游標**：`cursor:none`（fine pointer 裝置）＋ #cursor overlay div（pointer-events:none，fixed 跟隨 mousemove）：白色手 SVG（深棕描邊，比照封面）＋按下時指尖外顯 3 個黃色圓點（#FFD449 深黃描邊）＋手微縮 0.9 回饋；matchMedia('(pointer:fine)') 才啟用；粗指针（觸控）不顯示
- **47-7 測試**：variety46 更新（coffee/sport ready 態＋dance 新 offs＋flower 擺動）；新 .woodwork47（行為+像素）；回歸全跑
- **47-8 發布**：字型 v37（新字：驗收開始倒起跑接棒腳鬆了翻倒工作台刨花…）＋shots＋push＋.livesmoke47

### 子步驟
- [x] 47-0 計劃（本節）
- [ ] 47-1 coffee ready 態
- [ ] 47-2 sport ready 態
- [ ] 47-3 dance offs pattern
- [ ] 47-4 flower 難度＋擺動
- [ ] 47-5 woodwork 木工驗收（大項：47-5a 核心/47-5b 場景視覺/47-5c 接線+存檔）
- [ ] 47-6 封面手游標
- [ ] 47-7 測試更新
- [ ] 47-8 字型 v37＋發布

### 47 checkpoint（防 terminated）
- 入口/接線全摸清：mini 遊戲入口＝點房間家具（game.js ~1549：stove/coffee/flowerStand/track/danceFloor/questBoard/awardWall）；DOM 按鈕各自 #xxx-act（index.html ~310-360、game.js ~110-130 接線）；update 分派 game.js ~533-550、render ~1155+；fullSave game.js:2043。
- Game.furniture 是房間家具陣列→計數器用 Game.woodwork（不可用 furniture 名）。
- 新字元（47-8 字型子集用）：開始倒起跑驗收倒翻工作台刨長凳搖椅接棒鬆…（實作後以實際字串為準）。
