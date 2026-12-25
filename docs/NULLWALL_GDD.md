# NULLWALL — Commercial Game Design & Production Document (GDD v1.0)

> [!IMPORTANT]
> **Project Positioning**: **NULLWALL** extracts the hyper-addictive Chain/Combo skill synergies and adaptive chip buildcrafting of *Rogue Defense: Hybrid Tower TD*, fuses them with *Brotato*'s high-agency inter-wave shop and rule-bending characters, and strips out every predatory mobile F2P dark pattern under a **"Four-Zero" (Zero Gacha, Zero Ads, Zero Stamina, Zero Pay-to-Win) Free Base Game + Horizontal Expansion DLC** model across **PC (Steam)** and **Mobile (iOS / Android)**.

---

## 1. Executive Summary & Brand Identity (專案總覽與品牌定位)

### 1.1 Official Title & Naming Rationale
- **Official Game Title**: **`NULLWALL`** *(English-only global brand; no localized title translation required)*
  - **Semantic Hook**: `NULL` evokes cyberpunk code, rogue AI singularities, and zero-compromise monetization; `WALL` immediately communicates bottom-line bastion tower defense.
  - **Visual Typography**: Symmetrical, bold geometric stencil lettering (`N U L L // W A L L`) engineered for high legibility on both Steam capsules and mobile app icons.
  - **Backup Trademark Candidates**: `VECTWARD`, `POLYWARD`.

### 1.2 Project Specifications

| Attribute | Specification |
| :--- | :--- |
| **Genre** | Hybrid Roguelike Tower Defense / Wave-Shop Auto-Battler |
| **Visual Style** | Minimalist Neon Cyberpunk × crisp SDF Geometric Vector Aesthetics |
| **Target Platforms** | Phase 1: PC (Steam Windows/macOS/Linux + Steam Deck Verified) → Phase 2: iOS & Android |
| **Engine & Tech** | Unity 6 LTS (URP 2D, C# Job System + Burst Compiler, Zero-Alloc Object Pooling) |
| **Session Length** | 12–15 minutes per standard 20-wave stage; infinite scaling in Endless Firewall |
| **Studio Scale** | 8–15 FTE Small-to-Midsize Independent Studio |
| **Business Model** | **100% Free Base Game** + **Major Horizontal Expansion DLCs (US\$6.99)** + Optional Cosmetic/OST Supporter Pack (US\$4.99) |

### 1.3 Core Design Pillars (四大核心設計支柱)
1. **Player Agency Over Rigged RNG (高掌控度取代惡意隨機)**：以 *Brotato* 式「波次間能量商店（購買、鎖定、付費刷新、經濟利息、標籤羈絆）」取代原版稀釋牌池與逼看廣告重抽。
2. **Multiplicative Chain × Combo Ecstasy (內部進化 × 跨技能連攜爽感)**：完整保留並深化「單技能 Chain 質變卡」與「雙技能 Combo 化學反應卡」，讓玩家在中後期體驗滿屏幾何彈幕連鎖引爆的極致爽感。
3. **Rule-Bending Horizontal Depth (改寫規則的橫向深度)**：守衛核心（Guardian Cores）與自適應晶片（Adaptive Chips）皆聚焦於「改變戰鬥與經濟規則」，而非無腦堆疊戰力數值；局外基礎屬性設明確封頂上限。
4. **The "Four-Zero" Trust Moat (四零良心品牌護城河)**：全平台（含手機端）**零抽卡、零廣告、零體力、零數值付費牆**，用免費完整本體最大化玩家基數與社群口碑，靠高含金量橫向 DLC 獲利。

---

## 2. Competitive Deconstruction & Pain-Point Transformation (競品拆解與去課金化改造)

### 2.1 Why *Rogue Defense: Hybrid Tower TD* Hooks Players — And Why Players Quit
*Rogue Defense: Hybrid Tower TD*（及同系作品 *Planet Defense*、*Doodle Magic*）驗證了「底部自動防線＋多重武器連鎖進化＋晶片插槽改流派」具備極強的多巴胺成癮性，但其商業化設計嚴重破壞中後期體驗：

| *Rogue Defense* 原版核心痛點 | 原版商業榨取目的 | `NULLWALL` 去課金化系統重構方案 |
| :--- | :--- | :--- |
| **牌池惡意稀釋與 90 秒廣告重抽**：前期升級必給主武，第 9 關後塞滿低階副武，每局僅 1 次看廣告重抽，移除廣告高達 US\$50 | 逼迫購買昂貴免廣告特權、月卡與重抽道具 | **全平台零廣告＋波次間能量商店**：擊殺掉落資料碎片（Data Shards），波次間自由選購、免費鎖定（Lock）、花碎片刷新，並由智慧權重保證已裝備技能的進化／連攜卡穩定出現 |
| **0.05% 超稀有晶片抽卡無底洞**：關鍵流派質變詞條（如穿透+2、暴擊附帶最大生命傷害）鎖在極低機率神話抽卡池 | 刺激大 R 無限課金抽箱與洗鍊材料 | **100% 遊戲內取得＋記憶容量（Notch）配裝制**：晶片全由首領掉落、成就解鎖與免費藍圖定向合成；導入「晶片算力容量」限制，強勢質變晶片需取捨搭配而非靠抽卡碾壓 |
| **第 9–12 關斷崖式數值牆與 100% 屬性免疫**：特定關卡怪物完全免疫某元素，逼迫玩家養多套課金裝備與付費核心造型 | 製造卡關焦慮，推銷首儲雙倍、戰令與二代神話造型（如無視免疫的付費技能） | **平滑難度曲線＋弱點／抗性矩陣（零絕對免疫）**：敵人僅有 `+35%` 屬性弱點與 `-25%` 屬性抗性（可被穿透／破甲抵銷），任何流派只要構築合理皆可通關；造型 100% 無數值加成 |
| **課金通膨循環**：買禮包變強後立刻撞上下一道指數膨脹的血量牆，購買價值迅速貶值 | 無止境的 Pay-to-Progress 絞肉機 | **局外數值硬封頂（Hard Cap）＋嚴格橫向 DLC**：約 12–15 小時即可點滿局外基礎科技樹上限（封頂僅提供約 `+25%` 容錯基底），終局挑戰與 DLC 完全建立在「新機制與新流派」之上 |

### 2.2 Cross-Benchmark Synthesis Matrix

```mermaid
flowchart LR
    RD["Rogue Defense: Hybrid Tower TD"] -->|"Retain: Bottom Firewall + Chain/Combo Synergies + 6 Chip Sockets"| NW["NULLWALL Core Design"]
    BT["Brotato"] -->|"Adopt: Inter-Wave Shop + Lock/Interest + Rule-Bending Cores"| NW
    VS["Vampire Survivors"] -->|"Adopt: Generous Base Game + Low-Friction Horizontal DLCs"| NW
    TW["The Tower / Geometry Wars"] -->|"Adopt: Crisp Neon Vector Readability + Synthwave Juice"| NW
```

---

## 3. Worldbuilding, Visual Grammar & Cross-Platform UI/UX (世界觀、美術規範與跨平台介面)

### 3.1 Minimalist Cyberpunk Lore: *The Null Protocol*
西元 2094 年，全球量子網路誕生了自我增殖的幾何演算奇點——**「鑲嵌體（The Tessellation）」**。它們以純粹的幾何多邊形集群吞噬所有雲端節點。玩家扮演人類最後一道物理隔離子網**`NULLWALL`**的守護演算體，在防火牆底線部署核心武裝、改寫硬體晶片並組合跨協議連攜武器，阻止幾何集群突破底線。

### 3.2 Visual & Audio Engineering (高辨識度、低美術資產負擔)
- **渲染風格**：深空黑藍網格背景（`#07090F`）搭配高對比 SDF（Signed Distance Field）霓虹幾何向量線條與可控發光（URP 2D Selective Bloom），確保同屏 800+ 敵人與彈幕在手機小螢幕與 Steam Deck 上依然邊緣銳利、零視覺糊團。
- **元素語意色彩規範（Semantic Color Coding）**：
  - **Kinetic（物理動能）**：冷白／鈦銀（`#E2E8F0`）— 高速實彈、破甲碎片、衝擊波紋
  - **Thermal（熱能烈焰）**：熾橘／霓虹紅（`#FF4D2E`）— 燃燒疊層光環、熱壓爆轟
  - **Voltaic（電磁雷霆）**：電光青／亮藍（`#00F0FF`）— 連鎖電弧、麻痺靜電網
  - **Photonic（光子能量）**：洋紅／霓虹紫（`#E026FF`）— 貫穿雷射、折射稜鏡線
  - **Graviton（重力力場）**：翠綠／酸檸綠（`#39FF88`）— 扭曲減速場、黑洞牽引渦流
- **動態音效系統（Adaptive Synthwave Audio）**：每一波次背景 Synthwave 音軌拆分為 `Bass`、`Arp`、`Percussion`、`Overdrive Lead` 四層音軌（Stems），隨場上敵軍密度與核心超載（Overdrive）狀態即時混音疊加；暴擊與 Combo 引爆具備專屬低頻 Sub-bass 與微頓幀（2–3 frames Hit-stop，可於設定調整強度）。

### 3.3 Responsive Cross-Platform Layout (單一邏輯戰場 × 雙平台自適應排版)
為兼顧 **PC / Steam Deck 橫向寬螢幕（16:9 / 16:10）** 與 **手機單手直向操作（9:19.5）**，戰鬥模擬固定運行於 `1000 × 1400` 正規化邏輯座標系（Normalized Logical Arena），絕不因螢幕比例改變敵人行進距離或AOE半徑，僅重新編排周邊 HUD 面板：

```mermaid
flowchart TD
    Sim["Unified Logical Battlefield (1000 x 1400 Units)"] --> PC["PC / Steam Deck (16:9 Landscape)"]
    Sim --> Mob["iOS / Android (9:19.5 Portrait)"]
    PC --> PCL["Left Panel: Live DPS Meter & Active Tag Synergies"]
    PC --> PCC["Center Viewport: 1000 x 1400 Arena + Hotkeys (Space, 1-3, R)"]
    PC --> PCR["Right Panel: Equipped Skills, Chip Triggers & Quick Wave Info"]
    Mob --> MobT["Top Safe Bar: Wave Timer, Data Shards & Collapsible DPS Drawer"]
    Mob --> MobC["Center Full-Width Arena: Direct Tap-to-Focus Priority Target"]
    Mob --> MobB["Bottom Thumb Deck: Firewall HP Bar, Overdrive Button & 3 Tactical Modules"]
```

---

## 4. Core Combat Loop, Active Intervention & Mathematical Formulas (核心戰鬥、主動介入與數值公式)

### 4.1 Battlefield Zones & Light Active Intervention (底部防線＋輕度主動操作)
戰場由上而下劃分為四個戰術區間，在保留自動射擊爽感的同時，賦予玩家關鍵時刻的操作翻盤點：
1. **Top Spawn Matrix（頂部生成帶，`Y: 1300–1400`）**：預警下波即將湧入的幾何敵軍輪廓與菁英方向標記。
2. **Midfield Killzone（中場交火區，`Y: 400–1300`）**：力場牽引、範圍爆轟與彈射連鎖的主戰場。
3. **Danger Proximity Zone（近防警戒區，`Y: 180–400`）**：敵人進入此區會觸發特定「近防增傷晶片」與防線模組反制。
4. **Bottom Firewall Bastion（底部防火牆底線，`Y: 0–180`）**：包含橫跨底部的**能量護盾牆（Firewall HP / Barrier）**、中央**守衛核心主砲**，以及左右對稱的 **2～3 個戰術防線插槽（Tactical Hardpoints）**。

#### 三項輕度主動介入機制（PC 鍵鼠／手把 & 手機單指皆直覺）：
- **集火標記（Priority Ping — 左鍵點擊／單指點選敵人）**：在菁英或分裂母體頭上打上霓虹準星，使主核心武器、追蹤飛彈與聚焦雷射優先鎖定該目標；目標死亡自動轉移至最近菁英，雙擊空白處取消。
- **核心超載技（Core Overdrive — `Space`／底部中央大按鈕）**：擊殺敵人與觸發跨技能 Combo 累積超載能量（滿值 `100`），手動施放每座守衛核心專屬的 6～8 秒規則爆發技（例如全武器零冷卻、護盾轉化全屏電磁脈衝、所有力場瞬間坍縮引爆）。
- **防線戰術模組（Tactical Hardpoints — `1/2/3` 鍵／底部模組圖示）**：於波次商店購買並安裝在防火牆插槽上的冷卻／觸發式防線裝置（如：**斥力震波板**［彈開貼臉敵軍］、**稜鏡增幅牆**［穿過此區的友方投射物分裂+1］、**奈米緊急焊槍**［消耗 5% 碎片修復護盾］）。

### 4.2 Core Combat Damage & Status Pipeline (核心傷害公式)
為防止後期數值失控並讓玩家清楚理解乘區收益，傷害計算採**五乘區透明架構**：

$$\text{Final DMG} = \left( \text{Base}_{\text{skill}} + \text{ATK}_{\text{core}} \times \text{Scale}_{\text{skill}} \right) \times \left( 1 + \sum \text{DMG\%}_{\text{tags}} \right) \times M_{\text{crit}} \times M_{\text{debuff}} \times M_{\text{affinity}}$$

- **基礎乘區**：技能等級基礎值 $+$ 核心攻擊力 $\times$ 技能係數。
- **標籤增傷池（$\sum \text{DMG\%}_{\text{tags}}$）**：同類元素（如 `+Thermal%`）與型態標籤（如 `+Area%`、`+Projectile%`）相加計算，鼓勵跨乘區收集。
- **暴擊乘區（$M_{\text{crit}}$）**：未暴擊為 $1.0$；暴擊時為 $\text{CritMult}$（預設 $1.50$，可由晶片與商店提升；溢出 $100\%$ 的暴擊率可由特定晶片／核心轉化為超暴擊倍率）。
- **異常易傷乘區（$M_{\text{debuff}}$）**：$1 + \text{Vulnerable\%} + \text{ConditionalBonus\%}$（例如原版經典的「目標每帶有一種異常狀態，光束傷害額外提升」）。
- **元素適性乘區（$M_{\text{affinity}}$）**：取代原版「100% 免疫」的軟性克制係數（詳見 4.3）。

### 4.3 Elemental Affinity & Status System (零絕對免疫之克制與異常矩陣)

> [!TIP]
> **反逼課設計原則**：任何敵人抗性上限不得超過 `-25%`（即最低仍承受 `75%` 傷害），且玩家可透過商店中的「穿透／破甲詞條」將敵方抗性削減至 `0%` 甚至負值，確保單一專精流派靠技巧與針對性選牌即可破關。

| 敵軍幾何裝甲類型 | 代表敵軍行為 | Kinetic (物理) | Thermal (熱能) | Voltaic (電磁) | Photonic (光子) | Graviton (力場) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Swarm Poly (集群多邊體)** | 高速、海量分裂三角形 | `100%` | **`135%`** | `115%` | `100%` | **`125%`** |
| **Armored Hex (重甲六邊體)** | 高護甲、前排掩護盾牆 | `80%` | `100%` | **`135%`** | `110%` | `100%` |
| **Phase Prism (相位稜鏡體)** | 週期閃爍位移、遠程干擾 | **`130%`** | `100%` | `85%` | `75%` | **`135%`** |
| **Fractal Regen (碎形再生體)** | 未受持續傷害時快速回血 | `100%` | **`135%`** | `100%` | **`125%`** | `85%` |
| **Null Boss (奇點首領)** | 多階段變形、部位破壞 | `100%` | `100%` | `100%` | `100%` | `100%` *(控場抗性 50%)* |

#### 七大標準異常狀態（7 Core Status Effects）：
1. **Burn（燃燒 - Thermal）**：每秒造成熱能持續傷害（最高疊加 10 層；可被特定 Combo 一次性結算引爆）。
2. **Slow（減速 - Graviton/Photonic）**：降低移動速度 `15%`～`60%`（疊加上限 `65%`）。
3. **Paralyze（麻痺 - Voltaic）**：定身 `0.6s` 並使期間受到的連鎖電擊彈跳次數 `+1`（同一目標內置 `3.5s` 遞減冷卻，防無限永控 Boss）。
4. **Shatter（碎甲 - Kinetic）**：每層降低目標物理與全元素抗性 `5%`，最高 6 層（`-30%` 抗性）。
5. **Vulnerable（易傷 - Photonic）**：使目標受到的所有最終傷害提升 `+20%`（最高疊 3 層至 `+60%`）。
6. **Vortex Pull（牽引 - Graviton）**：強制將半徑內敵人向力場中心聚攏，創造高密度 AOE 靶心。
7. **Glitch Mark（駭入印記 - Special/Core）**：目標死亡時爆出額外資料碎片或觸發連鎖信號傳染給周圍敵軍。

---

## 5. Rule-Bending Guardian Cores (機制改寫型守衛核心設計表)

借鑑 *Brotato* 角色設計精髓，免費本體首發內建 **8 座機制改寫型守衛核心**（全數透過通關與成就免費解鎖）。每座核心皆綁定獨特主武器、超載主動技，以及「**正面規則改寫 × 負面構築限制**」：

| 核心代號 | 內建主武器 | 主動超載技 (Overdrive) | 正面規則改寫 (+) | 負面限制 (-) | 解鎖條件 (免費) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AEGIS-01** *(均衡標準型)* | Kinetic Autocannon (雙聯機砲) | **Barrage Protocol**：6 秒內全武器攻速 `+80%`、穿透 `+1` | 每裝備 1 種不同元素技能，全傷害 `+10%`；防線插槽 `+1`（共 3 槽） | 無特殊負面限制（新手基準核心） | 初始預設解鎖 |
| **PYROCLAST-X** *(烈焰引爆型)* | Napalm Launcher (凝固汽油彈) | **Thermobaric Purge**：引爆全場所有 Burn 層數造成 `300%` 剩餘總傷並重置層數 | 所有直接攻擊必定附加 1 層 Burn；你的「暴擊率」1:1 轉化為「持續傷害倍率」 | **所有武器無法觸發直接暴擊**；Voltaic 技能傷害 `-30%` | 單局累計造成 50,000 點燃燒傷害 |
| **MONOLITH-1** *(孤峰單武型)* | Railgun Spire (超導磁軌砲) | ** Siege Calibration**：下一發磁軌砲化為寬幅貫穿巨砲，造成 `1500%` 傷害 | 每少裝備 1 個副技能槽，主武器傷害 `+65%`、冷卻縮減 `+20%`；商店可刷出全部 12 張主武專屬進化卡 | **副技能槽上限由 4 槽縮減為 1 槽**（僅能搭配 1 項副技能組單一極致 Combo） | 不裝備超過 2 個副技能通關第 1 戰區 |
| **SINGULARITY-9** *(純力場控制型)* | Null Pulse (零點脈衝環) | **Event Horizon**：全場所有力場瞬間擴大 `50%` 並將敵軍吸向場中央 `3s` | `[Field]` 與 `[Summon]` 標籤技能上限突破至 **5 副槽**；敵人在力場內每秒疊加易傷 | **主武器射程極短**；無法在商店購買 `[Projectile]` 投射物類技能 | 單局同時維持 6 個場地力場區域 |
| **BROKER-77** *(資本賭徒型)* | Shard Scattergun (碎片霰彈砲) | **Hostile Takeover**：6 秒內擊殺敵人必定掉落雙倍資料碎片 | 波次結算利息上限由 `30` 提升至 **`100`**；每持有 `15` 碎片全傷害 `+4%` | **商店商品價格每波額外上漲 `+15%`**；花光存款會使當波火力大幅驟降 | 單局波次結算時持有超過 400 資料碎片 |
| **PRISM-ARC** *(光束折射型)* | Continuous Beam (聚焦光束) | **Kaleidoscope**：場中央生成巨型母稜鏡，將所有光束折射分裂為 5 道掃射全場 | 所有 `[Beam]` 與 `[Electric]` 武器命中力場邊緣時自動折射彈跳 `+2` 次 | **所有爆炸範圍（AOE Radius）固定 `-40%`**；防線最大護盾值 `-25%` | 解鎖並觸發任一光束系 Combo 卡 |
| **SWARMHOST-7** *(母艦無人機型)* | Command Beacon (指揮信標—不直接射擊) | **Scramble All**：召喚 6 架自爆突擊機撞擊標記目標並賦予碎甲 | `[Summon]` 無人機數量上限翻倍，且繼承核心 `150%` 攻速加成 | **核心本體無直接開火能力**，100% 依賴無人機與副技能輸出 | 透過成就擊敗第 3 戰區首領 |
| **BASTION-ZERO** *(荊棘反甲要塞)* | Shockwave Mortar (震波迫擊砲) | **Aegis Slam**：消耗當前 `30%` 護盾值，對全場造成等值真實物理震波並獲得無敵 `3s` | 防線最大護盾值 `+100%`；護盾受擊時向全場反彈 `500%` 護甲值之破甲彈幕 | **所有武器遠距離傷害（`Y > 700`）降低 `-35%`**，鼓勵放近絞殺 | 在護盾未曾低於 80% 下通關第 2 戰區 |

---

## 6. Skill Architecture: Chain Evolutions & Cross-Skill Combos (技能、內部進化與跨技能連攜)

### 6.1 Base Game 12 Core Skills Matrix (免費本體 12 大技能池)
玩家每局除「核心內建主武」外，預設擁有 **4 個副技能槽**。免費本體提供 **12 項基礎技能**，每項技能擁有獨立的 **5 級基礎強化** 與 **6 張專屬 Chain 內部進化卡（含 1 張滿星質變 Keystone 卡）**：

| 元素分類 | 技能名稱 | 標籤 (Tags) | 基礎攻擊行為 | 代表性 Chain 內部進化質變方向 |
| :--- | :--- | :--- | :--- | :--- |
| **Kinetic** | **Autocannon** | `[Kinetic]` `[Projectile]` `[Rapid]` | 高射速雙發穿甲彈幕 | 彈鏈預熱越打越快 → 穿透分裂彈 → **Keystone：每第 8 發射出微型破甲榴彈** |
| **Kinetic** | **Phantom Dart** | `[Kinetic]` `[Projectile]` `[Pierce]` | 自動尋敵並折返穿透的回力飛鏢 | 穿透次數+3 → 折返路徑留殘影割裂 → **Keystone：每次暴擊在原地複製一發子飛鏢** |
| **Kinetic** | **Siege Mortar** | `[Kinetic]` `[Area]` `[Blast]` | 拋物線重型轟炸，造成大範圍擊退與碎甲 | 子母集束炸彈 → 彈坑殘留地雷 → **Keystone：中心直擊對碎甲目標造成 300% 處決震波** |
| **Thermal** | **Napalm Missile** | `[Thermal]` `[Projectile]` `[Blast]` `[DoT]` | 多發導引火彈，命中疊加範圍 Burn | 導彈齊射數+4 → 擊殺燃燒目標噴射小火彈 → **Keystone：焦土火海持續炙烤經過敵人** |
| **Thermal** | **Blaze Saw** | `[Thermal]` `[Area]` `[Summon]` `[DoT]` | 向前緩慢推進並切割敵群的烈焰旋輪 | 旋輪體積與駐留時間倍增 → 雙軌交叉切割 → **Keystone：每切割 20 次觸發超新星熱爆** |
| **Voltaic** | **Arc Orb** | `[Voltaic]` `[Projectile]` `[Chain]` | 緩速穿透行進的雷球，持續對周圍放電麻痺 | 電弧連鎖數+4 → 雷球抵達底線反彈回場 → **Keystone：雙生雷球之間拉出高壓電網切割線** |
| **Voltaic** | **Bounce Capacitor** | `[Voltaic]` `[Area]` `[Chain]` `[Blast]` | 在敵群間彈跳 3 次的電漿炸彈，每次落點釋放電磁矩陣 | 彈跳次數+3 → 落點留下麻痺靜電樁 → **Keystone：對麻痺目標必定暴擊且重置彈跳衰減** |
| **Photonic** | **Pulse Beam** | `[Photonic]` `[Beam]` `[Pierce]` | 瞬間貫穿整條直線的持續高能脈衝光束 | 傷害跳數（Ticks）+4 → 附加減速與易傷 → **Keystone：目標每有 1 種異常，光束增傷 +50%（上限 +250%）** |
| **Photonic** | **Focus Lance** | `[Photonic]` `[Beam]` `[Single]` | 鎖定單一高血量目標，傷害隨照射時間指數攀升 | 擊殺後無損轉移充能層數 → 雙重聚焦副光束 → **Keystone：充能滿載時每秒觸發一次全穿透光爆** |
| **Graviton** | **Stasis Field** | `[Graviton]` `[Field]` `[Area]` | 在敵群密集處展開圓形扭曲力場，大幅減速並干擾相位 | 力場範圍+45% → 雙重力場重疊區凍結敵人 → **Keystone：離開或死於力場內的敵人引發空間碎裂** |
| **Graviton** | **Vortex Well** | `[Graviton]` `[Field]` `[Area]` | 生成黑洞奇點，持續將周圍敵軍拉向中心並撕裂護甲 | 牽引半徑擴大 → 結束時向內坍縮爆破 → **Keystone：吞噬小型殘血幾何體直接轉化為護盾值** |
| **Graviton** | **Matrix Drone** | `[Graviton]` `[Summon]` `[Rapid]` | 部署環繞戰場自主游擊的戰術無人機編隊 | 編隊機數+3 → 協同集火標記目標 → **Keystone：進階為重裝母機，定期投射微型干擾力場** |

### 6.2 Flagship Cross-Skill Combo Reactions (10 大跨技能連攜化學反應表)
當玩家同時裝備**指定的兩項技能**且兩者皆達 **Lv.2 以上**時，波次間商店卡池將自動解鎖專屬的金色 **Combo Synergy Card（跨技能連攜卡）**，購買後直接改寫兩個技能之間的物理互動：

| Combo 連攜卡名稱 | 需求技能 A + 技能 B | 連攜觸發後的跨技能化學反應機制 |
| :--- | :--- | :--- |
| **01. Super Ignition (超臨界爆燃)** | `Napalm Missile` + `Pulse Beam` | `Pulse Beam` 掃過帶有 5 層以上 **Burn** 的敵人時，立即引爆產生大範圍**超臨界火雲**，並將剩餘燃燒層數傳染給半徑內所有敵軍。 |
| **02. Gravity Singularity (重力坍縮彈)** | `Vortex Well` + `Siege Mortar` | `Siege Mortar` 砲彈落入 `Vortex Well` 中心時化為**暗物質重力彈**，爆炸範圍提升 `80%` 並將周圍敵人二次拉回彈坑中心。 |
| **03. Refraction Web (無限折射網)** | `Focus Lance` + `Stasis Field` | `Focus Lance` 每照射 1 秒會在目標腳下生成微型 `Stasis Field`，且光束穿過任何 `Stasis Field` 時會自動折射串聯場內最多 5 名敵人。 |
| **04. Phantom Replication (相位分身鏢)** | `Phantom Dart` + `Stasis Field` | 每當 `Phantom Dart` 飛越 `Stasis Field` 邊界時，一分為二複製出 `75%` 傷害的幻影飛鏢（單發最高分裂 2 次），瞬間鋪滿整個中場。 |
| **05. Debuff Executioner (高壓處決者)** | `Pulse Beam` + `Arc Orb` | `Arc Orb` 麻痺敵人時同步附加 `Photonic Vulnerable`；`Pulse Beam` 命中同時帶有 **Slow + Paralyze + Vulnerable** 的目標時，額外附帶目標最大生命 `4%` 電漿傷害（對首領設單跳上限）。 |
| **06. Drone Mirage (幻象無人機群)** | `Matrix Drone` + `Bounce Capacitor` | `Bounce Capacitor` 每次彈跳爆炸時，在落點生成 1 架持續 `5s` 的電弧幻象無人機，繼承 `Matrix Drone` 所有已購買的 Chain 進化效果。 |
| **07. Inferno Wheel-Mine (烈焰火輪陣)** | `Blaze Saw` + `Siege Mortar` | `Siege Mortar` 主砲爆炸時直接在彈坑召喚一枚駐留型 `Blaze Saw`，形成整排火焰封鎖線阻絕高速集群。 |
| **08. Superconductor Rail (超導電磁軌)** | `Autocannon` + `Arc Orb` | `Autocannon` 子彈穿過 `Arc Orb` 本體時完成電磁充能，化為**高速閃電穿甲彈**，命中後在 3 名敵人間釋放連鎖閃電。 |
| **09. Plasma Cyclone (電漿火龍捲)** | `Blaze Saw` + `Vortex Well` | 當 `Blaze Saw` 進入 `Vortex Well` 範圍時，兩者融合為高速旋轉的**電漿火龍捲**，持續吸附敵人並以 2 倍頻率疊加 Burn 與 Shatter。 |
| **10. Overload Cascade (超載矩陣風暴)** | `Arc Orb` + `Bounce Capacitor` | 兩者的連鎖電弧互相充能：每觸發 15 次電擊跳躍，自動向全場最高血量目標降下一道 `400%` 範圍落雷。 |

---

## 7. Brotato-Style Wave Shop & In-Run Economy Model (波次間商店與局內經濟模型)

### 7.1 20-Wave Standard Stage Pacing (12–15 分鐘黃金單局心流)

```mermaid
flowchart LR
    W1["Waves 1-4: Loadout Seed (25-30s/wave)"] --> W5["Wave 5: Elite Vanguard + Guaranteed Rare Shop"]
    W5 --> W6["Waves 6-9: Chain & Tag Scaling (35-40s/wave)"]
    W6 --> W10["Wave 10: Mid-Boss Check + Free Keystone Draft"]
    W10 --> W11["Waves 11-15: Cross-Skill Combo Ignition (45s/wave)"]
    W11 --> W16["Waves 16-19: High-Density Neon Swarm (50s/wave)"]
    W16 --> W20["Wave 20: Multi-Phase Sector Boss Showdown"]
```

- **戰鬥波次時長**：第 1 波 `25 秒` 線性遞增至第 19 波 `50 秒`，波次時間歸零時未清完的普通小怪會被防火牆脈衝強制清場（**不掉落剩餘碎片**，以此獎勵高輸出清場效率，而非直接判輸）；第 10 波與第 20 波首領戰則需擊敗首領方可過關（超過 `90 秒` 首領進入軟狂暴加速，防止純龜盾無限拖台錢）。

### 7.2 Inter-Wave Energy Shop Formulas (商店刷新、利息與防稀釋權重)
每波結束進入**波次間能量商店（無時間壓力、零廣告按鈕）**，每次刷新展示 **4 張商品卡**（特定晶片可擴充至 5 張）：

1. **利息機制（Compound Interest）**：鼓勵玩家在「立刻花光買戰力」與「存錢滾雪球」間博弈：
   $$\text{Interest Gain} = \min\left( \left\lfloor \frac{\text{Unspent Shards}}{10} \right\rfloor, \; \text{Cap}_{\text{base}}(30) + \text{Cap}_{\text{bonus}} \right)$$
2. **動態刷新費用（Escalating Reroll Cost，每波結束重置）**：
   $$\text{Reroll Cost}(w, r) = \lfloor 4 + 1.5w \rfloor + r \times \lfloor 2 + 0.8w \rfloor$$
   - 其中 $w$ 為當前波次（$1 \le w \le 19$），$r$ 為**當波已刷新次數**（每波第 1 次刷新即 $r=0$ 極度便宜；任何商品卡皆可**免費點擊 Lock 鎖定**保留至下一波）。
3. **防稀釋智慧卡池權重（Anti-Dilution Smart Pool Engine）**：
   - **當副技能槽未滿時**：`35%` 新技能／已裝備技能升階、`40%` 已裝備技能專屬 Chain 卡、`15%` 防線模組／基礎屬性詞條、`10%` 經濟與特殊功能卡。
   - **當副技能槽已滿時**：**自動從商店剔除所有未裝備的新技能卡（權重歸 `0%`）**！卡池轉為：`55%` 已裝備技能之 Chain 進化卡、`20%` 已滿足雙技能前提之 **Combo 連攜卡**、`25%` 戰術防線模組與高階標籤增幅卡。
   - **結果**：玩家永遠不會像原版 *Rogue Defense* 一樣被迫選垃圾新武器或抽不到主武升級！

### 7.3 Tag Synergy Milestones (標籤羈絆加成)
每個裝備中的技能與防線模組皆帶有 2～3 個標籤，湊齊同標籤數量立即啟動全局羈絆：
- **`[Thermal]` (2 / 4 / 6)**：Burn 上限 `+3 / +6 / +12` 層，且燃燒敵人死亡時回復 `0 / 2 / 5` 點防線護盾。
- **`[Voltaic]` (2 / 4 / 6)**：電弧連鎖範圍 `+20% / +40% / +75%`，麻痺結束時附加 1 層易傷。
- **`[Photonic]` (2 / 4 / 6)**：光束與能量武器無視 `10% / 20% / 35%` 元素抗性，暴擊倍率 `+20% / +45% / +80%`。
- **`[Kinetic]` (2 / 4 / 6)**：投射物飛行速度與擊退力 `+25% / +50% / +100%`，對高於 70% 血量目標增傷 `+30%`。
- **`[Graviton]` (2 / 4 / 6)**：所有力場持續時間 `+1.5s / +3.0s / +5.0s`，力場內敵軍造成的護盾傷害降低 `-25%`。

---

## 8. Meta-Progression: Gacha-Free Adaptive Chips & Capped Firmware (去抽卡化局外養成)

### 8.1 Two-Layer Meta Architecture (硬封頂數值基底 × 無限流派晶片組)
為徹底斬斷免費手遊「不課金就卡數值牆、課了金關卡就變無聊」的死結，`NULLWALL` 將局外養成嚴格拆分為兩層：

1. **Firmware Calibration Tree（韌體校準樹 — 硬封頂基礎容錯）**：
   - 使用每局結算必定掉落的 **Neural Energy（神經能量）** 升級。
   - 提供基礎攻擊、最大護盾、初始碎片、商店免費鎖定槽、每局首次免費刷新等基礎便利性。
   - **硬封頂設計（Hard Cap）**：全樹總計 40 個節點，約 **12～15 小時正常遊玩即可 100% 點滿**，滿級總戰力增幅嚴格控制在 **`+25%` 基礎數值**內——給予新手挫敗後的成長正回饋，但絕不主導終局平衡。
2. **6-Socket Adaptive Chip Motherboard（六插槽自適應晶片主機板 — 流派改寫核心）**：
   - 保留原版最迷人的 6 大硬體插槽：`CPU (核心演算)`、`GPU (元素發射器)`、`RAM (資料庫觸發)`、`PSU (護盾反應爐)`、`BUS (首領與連攜控制)`、`LIDAR (距離與索敵感測)`。
   - **創新平衡機制——算力容量預算（Compute Capacity / Notch System）**：
     - 類似 *Hollow Knight* 護符槽，主機板總算力上限為 **`24 TB`**（滿級韌體）。
     - 普通數值晶片佔用 `2 TB`、稀有條件晶片佔用 `4 TB`、**改寫機制的超稀有「Overclock Keystone 晶片」佔用 `6～8 TB`**。
     - 玩家無法無腦塞滿 6 顆最強神話晶片，必須圍繞當局想玩的守衛核心與 Combo 流派精算 `24 TB` 算力配置！

### 8.2 Deterministic Chip Acquisition (零抽卡、零 0.05% 折磨之晶片獲取途徑)
- **首領首通與戰區掉落**：每關首領擁有公開透明的掉落晶片池（無隱藏機率）。
- **成就與圖鑑直給**：完成流派挑戰（如「單局觸發 200 次超臨界爆燃」）直接解鎖對應流派的 Keystone 晶片藍圖。
- **分解與定向鍛造（Salvage & Blueprint Fab）**：多餘晶片一鍵分解為 `Silicon Flux`，可在工坊**100% 指定插槽與指定核心詞條**直接合成，零隨機爆裝、零付費洗鍊石。

### 8.3 Representative Adaptive Chips Design Table

| 插槽部位 | 晶片名稱 | 算力消耗 | 晶片規則改寫／觸發效果（完全取代原版 0.05% 抽卡詞條） |
| :--- | :--- | :---: | :--- |
| **CPU** | *Overclocked Bifurcation* | `7 TB` | 所有具備穿透屬性的技能**穿透次數 `+2`**，但基礎彈道散射角度增加 `12°`。 |
| **GPU** | *Thermal Cascade Emitter* | `5 TB` | `Napalm Missile` 或任何燃燒傷害擊殺敵人時，向周圍噴射 3 枚繼承 `40%` 傷害的微型追蹤火彈。 |
| **RAM** | *Giant-Slayer Heuristic* | `6 TB` | 暴擊命中時額外附帶目標當前生命值 `5%` 的真實傷害（上限不超過本次暴擊基礎傷害的 `2.5x`）。 |
| **PSU** | *Reactive Capacitor* | `4 TB` | 每關前 **5 次** 受到的防線護盾傷害完全免疫，並在受擊瞬間向全場釋放麻痺反擊脈衝。 |
| **BUS** | *Synergy Accelerator* | `5 TB` | 波次間商店刷出 **Combo 連攜卡** 與 **Keystone 進化卡** 的機率翻倍（`+100%`），但普通白卡價格 `+20%`。 |
| **LIDAR** | *Point-Blank Danger Protocol* | `3 TB` | 對進入近防警戒區（`Y < 400`）的敵軍造成的所有傷害提升 `+45%`，擊退距離提升 `+30%`。 |

---

## 9. Game Modes, Campaign Progression & Boss Mechanics (遊戲模式與首領設計)

### 9.1 Base Game Content Scope (免費本體完整內容體量)
免費本體絕非「試玩版」，而是提供足以支撐 **25～40 小時** 深度遊玩的完整體量：
1. **Main Campaign（主線戰役 — 5 大戰區 × 6 關 ＝ 30 關）**：
   - *Sector 01: Perimeter Buffer*（教學與基礎雙技能連攜）
   - *Sector 02: Vector Foundry*（重甲六邊體與碎甲機制登場）
   - *Sector 03: Prism Lattice*（相位閃爍敵軍與折射環境機關）
   - *Sector 04: Fractal Hive*（高再生分裂母體與高密度彈幕壓測）
   - *Sector 05: The Null Singularity*（複合菁英潮與最終多階段奇點首領）
   - 通關後解鎖 **Threat Protocol Lv.1～Lv.5（進階威脅協議／熱度系統）**，疊加敵軍新行為詞綴而非單純加血量。
2. **Endless Firewall（無盡防線模式）**：突破 20 波後無縫進入無限波次，每 10 波隨機切入一項「子網異常環境規則（Subnet Mutator）」，測試極限 Combo 構築上限。
3. **Daily Seeded Breach（每日固定種子挑戰）**：
   - 全球玩家每日使用完全相同的隨機守衛核心、固定商店種子與**統一滿級韌體基準**進行單次挑戰。
   - **公平雙榜單設計**：嚴格區分 **「Standard Base Pool（純免費本體卡池榜）」** 與 **「Expanded Open Pool（全 DLC 開放榜）」**，徹底杜絕「買了 DLC 才能霸榜」的任何付費優勢疑慮！
   - 結算畫面一鍵產出短字串 **Build Code（構築分享碼）** 與視覺化戰報長圖，方便一鍵貼上 Discord、Reddit 與 Steam 社群。

### 9.2 Signature Geometric Boss Encounters (機制型幾何首領範例)
- **Sector 02 Boss — `HEX-AEGIS COLOSSUS`（六角重裝巨像）**：外圍環繞 6 片獨立旋轉的能量盾牌，正面硬打減傷 `60%`；玩家需利用 **集火標記（Priority Ping）** 擊碎單片盾牌打開缺口，或利用地面 `Stasis Field`／拋物線 `Siege Mortar` 繞過正面護盾直擊核心。
- **Sector 03 Boss — `PRISM HYDRA`（稜鏡九頭蛇）**：在場上部署 3 顆折射水晶節點並連線發射切割光束損耗玩家護盾；優先集火打爆水晶節點不僅能中斷首領大招，殘留的水晶碎片還能在 8 秒內讓玩家的友方投射物與光束獲得免費分裂加成。
- **Sector 05 Final Boss — `NULL SERAPH`（零點熾天使）**：三階段幾何變形首領，第 3 階段會暫時「凍結（Mute）」玩家最左側的 1 個副技能槽並每隔 12 秒輪替，考驗玩家雙 Combo 交叉備援的構築完整度與核心超載技（Overdrive）的爆發時機。

---

## 10. "Four-Zero" Free Base + Horizontal DLC Business Model (商業模式與營收財務試算)

### 10.1 The "Four-Zero" Brand Manifesto (四零核心承諾)
在 Steam 商店頁首圖、App Store 預覽圖與遊戲主選單明確標示品牌承諾徽章：
- **ZERO GACHA（零抽卡／零戰利品箱）**
- **ZERO ADS（全平台包含手機版徹底零強制廣告、零激勵廣告）**
- **ZERO STAMINA（零體力／零冷卻等待時間牆）**
- **ZERO PAY-TO-WIN（零數值禮包、零付費復活、DLC 嚴格橫向平行強度）**

### 10.2 Product SKU Matrix & Year-1 Expansion Roadmap

| 商品名稱 (SKU) | 發售時程 | 建議定價 (USD) | 內容規格與購買誘因 |
| :--- | :---: | :---: | :--- |
| **`NULLWALL` (Base Game)** | EA / 1.0 首發 | **FREE (US\$0.00)** | 完整 5 大戰區（30 關）、8 座核心、12 項技能、10+ 跨技能 Combo、6 槽晶片鍛造、無盡與每日挑戰。零門檻吸引百萬級下載漏斗與壓倒性好評。 |
| **Neon Supporter & OST Pack** | 與 EA 同步上架 | **US\$4.99** | 12 首高品質 Synthwave/Darksynth 原聲帶＋3 套純視覺霓虹主選單／彈幕色彩濾鏡（如 *Retro CRT Green*、*Outrun Sunset*）＋榮譽支持者名牌，**零數值加成**。 |
| **DLC 1: *Cryogenic Protocol*** | 1.0 後 +4 個月 *(與手機雙平台首發同步)* | **US\$6.99** | 新增第 6 元素 **Cryo（極寒冰晶／冰碎連鎖）**、4 項新技能、**8 張新 Combo 卡（含 4 張「免費本體技能 × 冰系技能」跨包連攜）**、4 座新改寫核心、第 6 戰區戰役＋**Boss Rush 首領連戰模式**。 |
| **DLC 2: *Quantumswarm*** | 1.0 後 +8 個月 | **US\$6.99** | 新增 **Quantum/Hack（量子病毒／敵軍策反）** 派系、4 項新技能、8 張新 Combo 卡、4 座新核心、第 7 戰區戰役＋**Expedition Gauntlet（三關卡連續遠征肉鴿模式）**。 |
| **DLC 3: *Omega Singularity*** | 1.0 後 +12 個月 | **US\$6.99** | 新增 **Void（虛空蝕變）** 派系、創新 **Dual-Core Chassis（雙核心混搭機體）** 玩法、4 項新技能、第 8 戰區終局戰役＋**Custom Mutator Sandbox（自訂詞綴沙盒工坊）**。 |
| **Year-1 Complete Expansion Pass** | 1.0 首發／DLC 1 推出時 | **US\$16.99** *(約 8 折同捆)* | 一次打包 Year-1 三部大型橫向資料片（Steam 支援 `Complete the Set` 動態補齊折扣；手機端提供內購「季票同捆包」一鍵解鎖）。 |

### 10.3 Cross-Platform Account Sync & Store Compliance Policy (跨平台帳號同步與商店合規)

> [!CAUTION]
> **Apple App Store & Google Play 合規紅線防護**：行動平台嚴格禁止在無內購抽成的情況下引導玩家至外部平台（如 Steam）購買數位內容解鎖手機端功能。因此採用**「進度跨平台互通、DLC 授權依各商店獨立購置」**架構，100% 符合雙平台審核規範。

- **無感帳號同步**：玩家可完全離線單機遊玩；選擇登入輕量雲端帳號（支援 Steam / Sign in with Apple / Google Play Games 綁定同一 UID）後，戰役進度、成就、韌體等級與晶片庫存**雙向即時同步**。
- **跨平台未購 DLC 存檔保護機制（Graceful Entitlement Fallback）**：若玩家已在 Steam 購買 *DLC 1* 並獲得冰系晶片，隨後在未購買 *DLC 1* 的手機端登入同一存檔：
  - 冰系晶片與核心成績**完整保留不遺失、不報錯**，僅標示「需於本平台解鎖 *Cryogenic Protocol* 方可出戰裝備」，玩家在手機端仍可隨時使用所有免費本體核心與晶片無縫遊玩，回 PC 端即自動恢復裝備權限。

### 10.4 18-Month Studio Financial & Conversion Model (5–15 人工作室營收試算)
假設採用「免費本體衝高自然下載漏斗 → 靠高留存與壓倒性好評驅動 DLC 轉化」模型，扣除平台抽成（Steam 30%、Apple/Google 中小開發者計畫首百萬美金 15% 抽成）與約 8% 退稅／匯差後之**首 18 個月淨營收預估**：

| 營運指標 (18-Month Cumulative) | 保守情境 (Conservative) | 目標基準情境 (Target Base) | 爆款突圍情境 (Breakout Hit) |
| :--- | :---: | :---: | :---: |
| **Steam 免費本體總領取／啟動數** | 250,000 | 600,000 | 1,500,000 |
| **iOS + Android 零廣告免費下載數** | 400,000 | 1,200,000 | 3,500,000 |
| **PC 端付費轉化率 (買至少 1 款 DLC/支持包)** | `9.0%` | `13.5%` | `18.0%` |
| **手機端付費轉化率 (買至少 1 款 DLC/同捆)** | `2.5%` | `4.0%` | `6.0%` |
| **付費玩家平均客單價 (ARPPU - 含多 DLC 複購)** | US\$9.50 | US\$12.80 | US\$15.50 |
| **總流水營收 (Gross Revenue)** | ~US\$308,750 | ~US\$1,651,200 | ~US\$7,440,000 |
| **工作室實拿淨營收 (Net Studio Revenue ~74%)** | **~US\$228,000** | **~US\$1,222,000** | **~US\$5,505,000** |

- **財務損益平衡分析**：以 8～12 人中小團隊（台灣／亞洲獨立工作室編制或混合遠端團隊）計算，18 個月研發與營運成本約在 `US\$450,000 – US\$850,000` 區間；只要達成 **目標基準情境（Steam 60 萬免費玩家＋手機 120 萬免費玩家，平均轉化率僅需 PC 13.5% / 手機 4%）** 即可實現健康獲利並建立長線 IP 現金流。

---

## 11. Technical Architecture & Performance Engineering (Unity 技術架構與彈幕效能)

### 11.1 High-Density Simulation Pipeline (同屏千級幾何體 60/120 FPS 保證)
*Rogue Defense* 與 *Planet Defense* 在手機端最常被玩家抱怨「後期 Combo 特效全開時嚴重閃退掉幀」。`NULLWALL` 從底層架構根除此問題：

```mermaid
flowchart TD
    Data["JSON / ScriptableObject Config Tables (Skills, Combos, Chips, Waves)"] --> Sim["Deterministic Combat Simulation Layer"]
    Sim --> Spatial["2D Uniform Grid Spatial Hash (C# Jobs + Burst Compiler)"]
    Spatial --> Hit["Zero-Alloc Projectile / Beam / Field Collision Resolution"]
    Hit --> Pool["Pre-Warmed Object & GPU Instanced Mesh/Sprite Pools"]
    Pool --> Render["URP 2D Single-Pass Batching + Dynamic VFX Throttling"]
```

- **空間雜湊碰撞（Burst 2D Spatial Hashing）**：捨棄高開銷的 Unity `Rigidbody2D` 物理引擎，所有幾何敵人圓形／多邊形碰撞盒與數千發投射物、雷射線段、圓形力場皆放入 `NativeArray` 由 `Burst Compiler` 多執行緒批次運算，手機中階晶片單幀碰撞耗時 `< 0.8ms`。
- **動態特效降載（Smart VFX Budgeter）**：當同屏彈幕與爆炸粒子超過閾值（如 600 個活動特效）時，自動將次要小傷害跳字合併顯示（Damage Number Aggregation），並將底層重疊爆炸轉為高辨識度半透明輪廓環，兼顧視覺爽感、防閃退與畫面清晰度。
- **模組化 DLC 資料架構（Data-Driven Content Plug-in）**：所有基礎技能、Chain 卡、Combo 觸發條件（Observer Event Bus）與晶片詞條皆以標籤與事件鉤子（如 `OnHit`、`OnKill`、`OnEnterField`、`OnBurnDetonate`、`OnWaveShopOpen`）驅動，新 DLC 新增元素與跨包 Combo 無須改動核心戰鬥引擎代碼。

### 11.2 Lightweight Cloud & Anti-Cheat Services
- **離線優先存檔**：本地採用 AES 簽章 JSON／二進位雙備份存檔，斷網狀態可 100% 遊玩所有單人與無盡內容。
- **極輕量 Serverless 後端**（如 Cloudflare Workers / Firebase / PlayFab 免費至低成本層級）：僅負責「帳號跨平台存檔差異同步」、「每日挑戰固定 Seed 派發」與「排行榜分數合理性校驗（檢查總擊殺數、波次時間下限與裝備晶片算力上限 `<= 24 TB` 防作弊改檔）」，每月伺服器運維成本趨近於零。

---

## 12. Team Staffing, 24-Month Roadmap & Risk Matrix (團隊編制、里程碑與風險控管)

### 12.1 Studio Staffing Plan (建議核心編制：10 人標準配置，彈性擴編至 14 人)

| 職能部門 | 人數 (FTE) | 核心職責分工 |
| :--- | :---: | :--- |
| **Game Design & Balance (企劃組)** | **2** | 主企劃（系統架構、核心／Combo 機制設計）× 1、數值與關卡企劃（波次商店經濟模擬器、晶片平衡、首領波次編排）× 1 |
| **Engineering (程式組)** | **3–4** | 主程式（Burst 戰鬥模擬核心、架構與效能優化）× 1、Gameplay／UI 程式（波次商店、跨平台自適應 HUD、晶片工坊）× 1–2、後端／SDK 平台工程師（Steamworks、iOS/Android IAP、雲端存檔）× 1 |
| **Art & VFX (美術與特效組)** | **2–3** | 美術總監／UI 設計師（極簡賽博介面、跨平台 UX、商店視覺宣傳圖）× 1、2D 向量與技術美術／VFX 特效師（SDF 霓虹 Shader、彈幕打擊特效、幾何首領動態演出）× 1–2 |
| **Audio (音效與配樂)** | **1** *(或特約)* | Synthwave 動態分軌配樂、高辨識度電子打擊音效與混音防爆音控制 |
| **QA, Community & Production (製作與營運)** | **2–4** | 製作人／PM × 1、專職戰鬥數值 QA × 1–2、社群行銷與在地化協調（Steam 社群、Discord、Reddit、多語系英／繁中／簡中／日／韓／德／西）× 1–2 |

### 12.2 Phased Development & Release Roadmap (24 個月研發與資料片節奏)

| 階段 | 時程 | 核心交付目標 (Deliverables) | 關鍵驗證指標 (Gate KPIs) |
| :--- | :---: | :--- | :--- |
| **Phase 1: Core Graybox** | `M1 – M3` | 完成 `1000×1400` 戰鬥框架、Burst 碰撞池、波次間商店原型、3 座核心＋6 技能＋4 組跨技能 Combo | 內部盲測單局 15 分鐘重玩慾望；同屏 1,000 單位穩定 120 FPS |
| **Phase 2: Vertical Slice & Demo** | `M4 – M6` | 確立霓虹幾何美術與 Synthwave 動態音軌、完成第 1–2 戰區、晶片算力主機板；參加 **Steam Next Fest 新品節公開試玩** | 累積 **30,000+ Steam 願望清單**、Demo 平均遊玩時長 `> 65 分鐘` |
| **Phase 3: Steam Early Access** | `M7 – M10` | **Steam 搶先體驗免費上架**（含 3 大戰區、6 核心、10 技能）＋ *Neon Supporter Pack* 上架；每雙週依玩家遙測數據調優商店權重 | Steam 好評率 **`>= 90%`（極度好評）**、驗證無廣告波次商店留存曲線 |
| **Phase 4: Steam 1.0 Launch** | `M11 – M14` | **Steam 1.0 正式版免費推出**（補齊 5 大戰區 30 關、8 核心、12 技能、每日種子挑戰、Steam Deck 綠標認證、完整多語系） | 衝刺 Steam 免費熱門榜、建立核心社群與攻略百科自來水生態 |
| **Phase 5: Mobile Launch + DLC 1** | `M15 – M16` | **iOS / Android 雙平台零廣告正式上線**（支援與 Steam 跨平台存檔同步），全平台同步發售首部大型資料片 **DLC 1: *Cryogenic Protocol*** | 行動端首月自然下載破 50 萬、PC 老玩家回流與首波 DLC 高轉化營收 |
| **Phase 6: Live DLC Cadence** | `M17 – M24` | `M20` 推出 **DLC 2: *Quantumswarm***（遠征模式）；`M24` 推出 **DLC 3: *Omega Singularity***（雙核心混搭與自訂沙盒） | 維持每 4 個月一次大型營收波峰與長尾季票同捆銷售 |

### 12.3 Risk Register & Mitigation Strategy (關鍵風險與應對預案)

| 潛在風險項目 | 嚴重度 | 預防與應對機制 |
| :--- | :---: | :--- |
| **免費玩家誤以為「免費遊戲必有課金陷阱」或誤會 DLC 為 Pay-to-Win 而給負評** | **高** | 1. 商店頁第一張視覺圖與主選單直球宣告「四零承諾」；<br>2. 免費本體提供完整 30 關結局與獨立純本體排行榜；<br>3. 所有 DLC 嚴格遵守橫向流派擴充，絕不提高局外韌體等級上限或晶片算力上限（`24 TB` 永久對齊）。 |
| **中後期跨技能 Combo 乘算疊加導致數值崩壞（一秒秒殺 Boss 或完全刮痧）** | **高** | 建立 **Headless C# 自動戰鬥模擬器（Monte Carlo Combat Sim）**，在每次版本更新前以無頭模式跑 10,000 場各波次商店構築組合，自動偵測離群 DPS 組合，並對百分比最大生命傷害統一設定「基於基礎暴擊倍率的單跳上限」。 |
| **手機端長時間無盡模式發熱降頻與耗電** | **中** | 幾何向量渲染本身極省貼圖記憶體；在行動端設定提供「60 FPS 省電霓虹模式 / 120 FPS 極致流暢模式」切換，並利用 `Smart VFX Budgeter` 自動控制後期粒子繪製呼叫（Draw Calls `< 50`）。 |
| **手機端免費玩家白嫖比例高、初期單靠 DLC 變現較慢** | **中** | 採取 **Steam 先行發酵、手機後發收割** 策略：先以較低獲客成本在 Steam 靠口碑與實況主拿到第一桶支持包與初期願望單聲量，等 `M15` 手機版上線時已同步備妥 **DLC 1 + Season Pass**，讓高黏著手機玩家第一天就有完整付費擴充可買。 |
