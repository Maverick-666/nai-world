# Codex 开发规格书：V4.1.0「NO. 18 💡 奶灯（Nai-Lamp）」+ 暗夜桌面冒险 + 好友邀请领迷雾 + 榜一冠名

> **交付对象**：Codex（负责全栈开发、测试与 Preview 部署）
> **版本目标**：`v4.1.0`（开启新轮次 `RELEASE_ROUND = "4.1"`，全馆扩容至 **18 物种 · 101 态**）
> **前置状态**：17 张美术与场景素材已由 Codex 生成并验收通过，全部就位于 `projects/nai-world/assets/images/`，**严禁重新生图**。

---

## 1. 版本号、轮次与荣誉署名规范

### 1.1 版本与全局计数（`js/release.js` & `functions/api/_shared.js`）
- 修改 `js/release.js`：
  - `APP_VERSION = "v4.1.0"`
  - `RELEASE_ROUND = "4.1"`（开启新一轮迷雾提示计数，基础次数仍为 `4` 次）
  - **保持 `FEEDBACK_REVISION = "3.4.0"` 不变**（本轮未修改任何问卷，不要重新点亮「关于作者 · 反馈」的红 `!` 徽章）
- 修改 `functions/api/_shared.js`：
  - `SPECIES_IDS` 末尾追加 `"lamp"`（共 18 项）
  - `MAX_TOTAL_STATES = 101`（原 96 + 奶灯 5 态）
  - **保持 `CANDIDATE_IDS` 与 `js/community.js` 中 `NEXT_CANDIDATES` 不变**（仍保留 8 位候选；`lamp` 来自榜一特权提名，不占用候选池名额）
- 同步更新所有硬编码或展示总物种数/态数的位置：
  - `js/community.js`（`SPECIES_CATALOG` 新增 `lamp`、`EGG_RIDDLES`、`CHANGELOG` 新增 `v4.1.0` 无剧透条目）
  - `index.html`（物种 Dock 新增 `lamp` 按钮、`<meta>` 描述与 `OG` 标签更新为 `18 大实拍微缩生态 / 18 物种 101 态`、初始 `#dexMiniBadge` 等）
  - `admin.html`（后台总态数上限文案同步为 `101 态` + 交通统计区展示邀请发奖统计）
  - `README.md`（物种清单、目录结构、总数同步为 `18 物种 · 101 态`，并注明原型出处与榜一冠名）
  - 既有单元测试适配：`tests/clues.test.mjs`、`tests/v40-mobile-p0.test.mjs` 等涉及总物种数/态数校验的用例。

### 1.2 榜一版本冠名荣誉 & 原型署名（写死进 V4.1.0）
- **原型署名**：`原型图取自小红书「奶mo大王」`
- **榜一实时查询与永久定格**：
  - 开发定稿前，先执行一次线上接口查询：
    ```bash
    curl -s https://nai-world.pages.dev/api/leaderboard
    ```
  - 读取 `entries` 中 `rank === 1` 的玩家昵称 `{TOP1_NAME}`（若存在多人并列第 1，确认后一并列出或与用户核对后定稿）。
  - 将荣誉注脚永久定格写入以下位置（与实时流动榜解耦，后续榜一易主也不再改动 V4.1 冠名）：
    1. `js/community.js` → `SPECIES_CATALOG` 中 `lamp` 条目的 `nominatedBy: "{TOP1_NAME}"` 与 `hint` 文案（如 `👑 由 V4.0 榜一「{TOP1_NAME}」提名诞生 · 原型图取自小红书「奶mo大王」`）；
    2. `js/scenes/lampScene.js` → `this.meta.desc` 与 `this.meta.tips`；
    3. `js/main.js` → 全馆图册中 `lamp` 卡片的荣誉标签 / `mashup`（「✨ 万物可奶」）栏目说明；
    4. `README.md` → NO.18 奶灯行注明 `👑 V4.0 榜一「{TOP1_NAME}」提名 · 原型：小红书「奶mo大王」`。

---

## 2. 已验收美术素材清单（直接使用，严禁重新生成）

全部位于 `projects/nai-world/assets/images/`：
1. **日常书桌实拍底图（`1280×800`）**：
   - `assets/images/bg-lamp-day.webp`
   - `assets/images/bg-lamp-night.webp`
2. **日常奶灯 4 态透明立绘（WebP）**：
   - `assets/images/lamp-on.webp`（亮灯站立）
   - `assets/images/lamp-off.webp`（熄灯困倦站立）
   - `assets/images/lamp-pet.webp`（摸头/揉肚眯眼微笑亮暖光）
   - `assets/images/lamp-run.webp`（跳闸熄灯迈腿奔跑）
3. **2.5D 暗夜桌面探险 11 份素材**：
   - `assets/images/bg-lamp-desk-topdown.webp`（`1280×800` 斜俯视深胡桃木桌面）
   - `assets/images/lamp-mini-walk1.webp`、`assets/images/lamp-mini-walk2.webp`（斜俯视小奶灯双帧跑动，默认朝右，向左移动时水平镜像）
   - `assets/images/lamp-enemy-snake.webp`（斜俯视暗夜小奶蛇）
   - `assets/images/lamp-enemy-scorpion.webp`（斜俯视荧光小奶蝎）
   - `assets/images/lamp-item-battery.webp`（粗轮廓金黄小电池）
   - `assets/images/lamp-item-bulb.webp`（发光暖光小灯泡）
   - `assets/images/lamp-item-bolt.webp`（立体金色小闪电）
   - `assets/images/lamp-prop-book.webp`（斜俯视厚精装书）
   - `assets/images/lamp-prop-mug.webp`（斜俯视陶瓷马克杯）
   - `assets/images/lamp-prop-switch.webp`（斜俯视复古电力总闸开关）
4. **手部贴图复用**：
   - 复用 `assets/images/hand-teabag.webp`，在 `js/hands.js` 的 `HAND_RIGS` 中新增 `lamp` 项（右下/左下轻柔伸入，指尖锚点精准对齐触控点，接入 `viewport.js` 缩放与触屏驻留）。

---

## 3. NO. 18 💡 奶灯日常场景（`js/scenes/lampScene.js`）

### 3.1 单工具模式与关键隐藏 Bug 修复
- **极简单工具**：仅保留 `primary`（✋ 居家暖手），**无副道具、无第 3/4 工具、无大笑/破防恶搞彩蛋**。
- **⚠️ 必须修复的 `js/main.js` 历史遗漏**：
  - 当前 `applySpeciesUI()`（`js/main.js` 约 989 行）对 `toolSecondaryBtn` 永远只设文本而不隐藏。
  - 请将其改造为与 `toolTertiaryBtn` 一致的显隐逻辑：
    ```js
    if (m.secondaryToolTitle) {
      toolSecondaryBtn.hidden = false;
      toolSecondaryBtn.setAttribute("aria-label", m.secondaryToolLabel || m.secondaryToolTitle);
      toolSecondaryBtn.setAttribute("title", m.secondaryToolTitle);
    } else {
      toolSecondaryBtn.hidden = true;
    }
    ```
  - 同时在 `LampScene` 的 `meta` 中**不设置** `secondaryToolTitle`（与 `tertiaryToolTitle` / `quaternaryToolTitle` 一样留空），确保切到 `lamp` 时底部工具栏仅显示 `✋ 居家暖手`，同步更新 V4.1 移动端切换道具提示兼容。

### 3.2 场景接口与图片加载规范
- 必须完整对齐 `TeabagScene` / `SnakeScene` 的公共接口：
  - 属性：`habitat: { bgLoaded: false, spritesReady: false }`、`meta`、`adventureActive`（参考 `SnakeScene.arcadeActive` 供 `main.js` 统一判定 `isAnyQuestActive()`）
  - 方法：`init(w, h)`、`onResize(pw, ph, w, h)`、`setNightMode(isNight, silent)`、`getSizeParams()`、`setSizeParams(scale, plump)`、`onPointerDown`、`onPointerMove`、`onPointerUp`、`onKeyAction`、`update(dt, input, easterEgg, propShow)`、`drawBackground`、`drawEntity`、`drawForeground`、`isHoveringEasterHotspot`、`onToolChange`
- 全部底图与精灵图**强制使用** `loadImageWithRetry`（`js/imgLoader.js`），背景图传高优先级；所有物理/热区判定接入 `viewport.js`（`getEntityScale` / `getPropScale` / `hitMult` / `scaledHit`）。

### 3.3 日常互动状态机
- **默认站立与光影**：
  - 初始为 `on`（`lamp-on.webp`），灯罩下沿与圆肚皮周围渲染暖金色径向光晕与桌面投影。
  - 白天（`bg-lamp-day.webp`）为暖阳微尘氛围；夜晚（`bg-lamp-night.webp`）暗下环境光后，亮灯状态投射出一束强烈的暖黄圆锥聚光灯与柔和桌面光斑，灭灯则全屋回归深蓝月夜质感。
- **轻拍头顶灯罩（开关亮灭）**：
  - 单击/轻点灯罩区域 → 在 `on` ↔ `off` 间平滑弹性切换，播放清脆合成开关声 `audio.playLampSwitch()`，解锁图鉴 **`light`（暖光点亮）**。
- **按住轻抚圆肚皮 / 脸颊（安心贴贴）**：
  - 切换为 `lamp-pet.webp`（弯弯月牙笑眼 + 淡粉腮红），灯肚散发更温柔的暖橘脉动光晕、缓慢飘出小爱心，播放温和轻柔嗡鸣 `audio.playLampPurr()`，解锁图鉴 **`pet`（安心贴贴）**。
- **疯狂连拍头顶灯罩触发「跳闸」**：
  - 记录时间窗口（如 `1.8s` 内连续拍击头顶 **5 次**；可伴随微弱过载轻闪提醒节奏），第 5 下触发跳闸：
    - 播放合成跳闸声 `audio.playLampTrip()`，灯泡瞬间熄灭，画面短促骤黑约 `0.22s`。
    - **白天模式（`!isNight`）**：骤黑退去后切换 `lamp-run.webp`，呆萌小奶灯迈开两只橄榄绿小短脚在书桌上慌张哒哒奔跑约 `1.8s`（伴随轻微脚步声与果冻步态起伏），跑完停回桌面并切换为 `off` 呆萌站立；解锁图鉴 **`trip_run`（跳闸狂奔）**。**严禁弹出大笑或任何破防恶搞演出。**
    - **夜晚模式（`isNight === true`）**：维持黑屏过渡（`~0.55s`），从暗夜书桌右上角跑出迷你 2.5D 小奶灯，无缝进入 **《小小梦魇》风暗夜桌面大冒险**（`LampAdventureGame`）！

---

## 4. 2.5D 暗夜桌面大冒险（`js/scenes/lampAdventure.js`）

### 4.1 视觉架构（2.5D Y-Sort + 离屏局部光照遮罩）
1. **入场演出**：
   - 全屏先置入深黑夜幕 → 铺入 `bg-lamp-desk-topdown.webp` 并盖上近乎不透光的离屏黑暗遮罩层（`rgba(4, 6, 14, 0.965)`）。
   - 迷你立体小奶灯（高度约占画布 `7.5% ~ 9%`）从**屏幕右上角**交替使用 `lamp-mini-walk1.webp` / `lamp-mini-walk2.webp` 跑入至安全起点后，正式交由玩家操控。
2. **Y 轴前后立体遮挡（2.5D 景深）**：
   - 将所有桌面立体障碍物（`lamp-prop-book`、`lamp-prop-mug`）、终点总闸（`lamp-prop-switch`）、发光收集物（`lamp-item-battery`、`lamp-item-bulb`、`lamp-item-bolt`）、敌对生物（`lamp-enemy-snake`、`lamp-enemy-scorpion`）以及迷你奶灯统一按**脚底 Y 坐标升序绘制**，实现“走到书本/马克杯后方被遮挡、走到前方盖住书本”的立体纵深感。
3. **动态局部聚光灯 + 暗影眼睛预警**：
   - 离屏黑暗遮罩 Canvas 使用 `globalCompositeOperation = "destination-out"` 在奶灯坐标处挖出带柔和羽化与轻微呼吸感的圆形可见视野（拾取收集物时视野瞬时扩大 `+18%` 闪烁提示）。
   - **黑暗遮罩层之上**：当敌对生物位于光照圈之外时，在其眼睛位置绘制微弱的暗夜荧光眼点（小奶蛇呈淡绿光点，荧光奶蝎呈幽青荧光微光），营造“黑暗里有什么在盯着你 → 走近灯光一照看清 3D 实体”的《小小梦魇》紧张反差；
   - **终点引导**：本关收集物全部拾取完毕后，在 `lamp-prop-switch` 上叠加穿越黑暗的脉冲暖光信标提示合闸方向。

### 4.2 关卡设计（4 关递进 · 归一化 `[0..1]×[0..1]` 桌面坐标）
- 碰撞统一采用圆形-矩形（书本）及圆形-圆形（马克杯）平滑贴墙滑动碰撞（`slide collision`），避免卡角。
- 收集物均附带上下轻浮动效与柔和金色光晕，缩小时依然极高辨识度：
  - **第 1 关（微光初探）**：收集 **3 件**（电池、小灯泡、小闪电），少量书本与马克杯障碍 + **1 条慢速巡逻暗夜小奶蛇**。
  - **第 2 关（文具迷阵）**：收集 **4 件**，更丰富的横竖书本与马克杯走廊 + **3 条不同路线巡逻的暗夜小奶蛇**。
  - **第 3 关（暗影巡桌）**：收集 **5 件**，复杂书桌迷宫 + **3 条巡逻暗夜小奶蛇 + 1 只荧光小奶蝎**（平时静伏或慢巡逻，**一旦被奶灯的光照圈扫中会警觉并提速追击数秒**，可通过绕过书本障碍甩开视野脱战）。
  - **第 4 关（合闸重明）**：收集 **5 个电池**，避开 **2 条奶蛇与 2 只荧光奶蝎**。
- 每次开关和重试重新随机摆放。道具之间在归一化桌面坐标中至少相距 0.16，道具与总闸至少相距 0.22。
- **过关与通关**：
  - 集齐本关全部电力小物后跑触 `lamp-prop-switch`（电力总闸） → 播放合闸音效 `audio.playLampSwitch()` + 短暂暖金光漫过全桌驱散黑暗：
    - 第 1 至 3 关结算浮层提示「本关通电！」并显示 **「⚡ 下一关」**；
    - 第 4 关通关整桌大放光明，解锁图鉴 **`egg_nightmare`（暗夜微光）**；若从第 1 关起连续通关 4 关全程 **0 掉电受伤**，额外解锁隐藏挑战图鉴 **`egg_flawless`（绝电灯王）**！

### 4.3 生命值与容错机制
- 顶部 HUD 使用矢量绘制的 **3 格充能电池条**（不要用粗糙表情符号），每关起始满 3 格电。
- 碰触敌对生物：扣 1 格电 + 轻微击退 + `1.6s` 无敌闪烁保护（期间不再连续掉血）。
- 电量归零（`0/3`）：弹出柔和重开面板，提供 **「🔄 重开本关」**（无需从第 1 关重头再来）与 **「✕ 返回书桌」**（注意：重开本关会把本局「无伤通关」标记 `flawlessRun` 置为 `false`）。

### 4.4 双端操控与 V4.0 移动端防回归规范（⚠️ 核心红线）
- **桌面端**：支持 `WASD` / 方向键 `↑↓←→` 8 向平滑移动（按方向键时 `preventDefault` 防止页面滚动），同时支持鼠标按住拖引方向移动。
- **手机端 / 平板端**：
  - 进入冒险后触发全屏沉浸样式类 `body.is-lamp-adventure`（复用 V4.0 的全屏隐藏底栏/顶栏模式），并在开局展示一行温和轻提示：`💡 暗夜桌面视野较广，建议用平板/电脑或切换横屏体验更佳`。
  - 实现 **全屏随按随现隐形虚拟摇杆**：手指按在画布任意位置即以落点为中心浮现半透明极简摇杆基座与方向球，滑动控制方向与速度比例，松手立即隐藏，不遮挡视野。
  - **⚠️ 强制横屏 CSS 防回归红线（参考 V4.0.0 修复 `is-snake-arcade` / `is-chicken-catch` 的经验）**：
    1. 竖屏全屏样式（如 `.stage-shell { width: 100%; height: 100%; }`）**必须严格限定在** `body:not(.is-forced-landscape).is-lamp-adventure` 下，绝不可覆盖 `body.is-forced-landscape` 的 `width: 100dvh; height: 100vw; transform: translate(-50%, -50%) rotate(90deg);`！
    2. 显式编写 `body.is-forced-landscape.is-lamp-adventure` 样式，确保右上角 `#questExitBtn`（`✕ 退出`）与 `#landscapeBtn`（`✕`）在 `28×28px`～`30×30px` 内稳稳落在可视区右上角，点 `✕` 能正常退回竖屏。
    3. 虚拟摇杆的触摸点采集**必须经过 `viewport.mapClientToCanvas(...)`**（或按 `viewport.isForcedLandscape` 旋转增量向量），确保用户点击强制横屏后摇杆上下左右与屏幕所见方向 100% 一致！

---

## 5. 奶灯 5 态图鉴与无剧透谜语（`js/community.js`）

- 归属展厅：`series: "mashup"`（`✨ 万物可奶`）
- `states`（共 5 态）：
  1. `{ key: "light", label: "暖光点亮", clue: "轻拍圆灯罩开启或关闭暖黄爱迪生灯泡" }`
  2. `{ key: "pet", label: "安心贴贴", clue: "按住轻揉微发光的圆肚皮，看它眯眼散发柔和暖光" }`
  3. `{ key: "trip_run", label: "跳闸狂奔", clue: "在白天模式连续快拍灯罩直到啪地跳闸，看小短脚慌张狂奔" }`
  4. `{ key: "egg_nightmare", label: "暗夜微光", clue: "隐藏奇遇彩蛋：在深夜模式下反复拍击灯罩引发彻底停电，在黑暗桌面上跑完 4 关电力大冒险并合上总闸" }`
  5. `{ key: "egg_flawless", label: "绝电灯王", clue: "隐藏高难彩蛋：暗夜桌面 4 关电力大冒险全程不受任何一次伤害完美通关" }`
- `EGG_RIDDLES`（未解锁前严禁剧透具体操作次数与机关答案）：
  - `"lamp:egg_nightmare"`：`{ riddle: "关灯进入寂静深夜后，听说那颗灯罩依然经不起连续拍打…要是整张屋子彻底停电，黑暗的桌面上或许会开启另一场小小探险。" }`
  - `"lamp:egg_flawless"`：`{ riddle: "真正的暗夜小勇者，不仅能重新合上桌角的总闸，还能在微光游走时躲开暗影里的全部危险、毫发无伤地凯旋。" }`
- `CHANGELOG` 中的 `v4.1.0` 更新日志与 `#announceModal` 更新公告同样**严格保持无剧透**（只介绍 `💡 奶灯` 登场、榜一荣誉冠名与「转发邀好友领迷雾」机制，不写隐藏彩蛋解法）。

---

## 6. 方案 A：转发分享邀好友双方领迷雾奖励（全栈）

### 6.1 后端接口（新建 `functions/api/referral.js`，存储于 D1 `kv_json`）
- 使用 `readJsonDoc` / `writeJsonDoc`（`functions/api/_d1.js`）持久化，按环境域名（`prod` / `preview`）与 `round` 隔离键名：`referral_round_${scope}_${round}`。
- **隐私要求**：分享链接绝对禁止暴露原始 `deviceId`，一律映射为 8 位不透明短码 `ref`（如基于 `deviceId` 的稳定短哈希或随机字母数字码）。
- **常量**：`MAX_INVITER_BONUS = 2`（每轮每台邀请设备最多通过邀请好友获 `+2` 次额外迷雾线索）、`CLAIMER_BONUS = 1`（被邀请新玩家首次点开可获 `+1` 次，每轮限领 1 次）。
- **数据结构**：
  ```json
  {
    "codeToDevice": { "a7b9c2d1": "d_xxxx" },
    "deviceToCode": { "d_xxxx": "a7b9c2d1" },
    "inviters": { "d_xxxx": { "bonus": 1, "claimers": ["d_yyyy"] } },
    "claimedBy": { "d_yyyy": "a7b9c2d1" }
  }
  ```
- **API 路由**：
  1. `POST /api/referral` `{ action: "register", deviceId, round }`
     - 校验 `deviceId` 合法且 `round` 非空；若已有短码直接复用，否则生成唯一 8 位 `code` 并落库；
     - 返回 `{ ok: true, code, inviterBonus, claimerBonus, maxBonus: 2 }`。
  2. `POST /api/referral` `{ action: "claim", ref, deviceId, round }`
     - 校验 `ref` 存在、`deviceId` 合法；
     - **防自刷**：若 `inviterDeviceId === deviceId` → 幂等返回 `{ ok: true, rewarded: false, reason: "self_referral", ... }`；
     - **防重复**：若 `claimedBy[deviceId]` 已存在 → 幂等返回 `{ ok: true, rewarded: false, reason: "already_claimed", ... }`；
     - **发放双方奖励**：记录 `claimedBy[deviceId] = ref`（被邀请人本轮获得 `claimerBonus = 1`）；若邀请人 `inviters[inviter].bonus < 2`，对其 `bonus += 1`（满 2 后只记 `claimers` 人数不再超发上限），写回 D1；
     - 返回 `{ ok: true, rewarded: true, claimerBonus: 1, inviterBonus, maxBonus: 2 }`。
  3. `GET /api/referral?deviceId=...&round=...`
     - 返回 `{ ok: true, code, inviterBonus, claimerBonus, totalReferrals, maxBonus: 2 }`。

### 6.2 前端接入（`js/community.js`、`js/main.js`、`index.html`、`functions/api/admin.js`、`admin.html`）
- **本地存储字段**（随 `RELEASE_ROUND` 隔离）：
  - `LS_REFERRAL_BONUS` = `nai_world_referral_bonus:${RELEASE_ROUND}` → `{ code, inviterBonus, claimerBonus, seenInviterBonus }`
  - `LS_CLAIMED_REF` = `nai_world_claimed_ref:${RELEASE_ROUND}` → 避免同设备重复发 `claim` 请求
- **`CommunityStore.getRemainingClues()` 更新**：
  ```js
  const allowance =
    4 +
    CLUE_RECOVERY_BONUS +
    Number(survey.completed === survey.total) +
    this.getReferralClueBonus();
  ```
  其中 `getReferralClueBonus()` 返回 `Math.min(2, Number(inviterBonus) || 0) + (claimerBonus ? 1 : 0)`。
- **点击分享按钮（`#shareBtn`）**：
  - 点击时先调用 `await community.ensureReferralCode()` 获取本轮短码 `code`（若离线/本地静态则优雅退化为普通直达 URL）；
  - 拼接分享 URL：`${base}/?species=${sp.id}&ref=${code}`；
  - 复制后 Toast 提示：`已复制「${sp.name}」分享链接！好友首次打开后双方各得 +1 迷雾线索（邀请奖励 ${inviterBonus}/2）`。
- **首屏打开自动核销 & 邀请回流弹窗/轻提示**：
  - 解析 `urlParams.get("ref")`：若存在且非本人短码，异步调用 `community.claimReferral(ref)`，成功领奖时弹出提示：`🎁 通过好友邀请来到观察箱，已获得 +1 迷雾提示次数！`（并用 `history.replaceState` 清理 URL 中的 `ref` 参数，保留 `species`）。
  - 拉取 `community.fetchReferralStatus()`：若服务端返回的 `inviterBonus > seenInviterBonus`，更新 `seenInviterBonus` 并弹出提示：`🎁 有新好友通过你的分享来到观察箱！迷雾提示 +1（${inviterBonus}/2）`。
- **迷雾弹窗加轻入口（`#clueModal`）**：
  - 在 `#clueModal` 底栏（`#clueSurveyBtn` 旁）新增一个柔和按钮 **`🔗 邀请好友领提示`**（仅在 `inviterBonus < 2` 或总次数未满时突出显示），点击后直接复用分享逻辑复制当前物种专属邀请链接，并显示当前邀请进度（如 `本轮邀请已领 0/2`）。
- **管理后台（`functions/api/admin.js` & `admin.html`）**：
  - 在后台流量摘要区补充本轮成功邀约总数与已发迷雾奖励人次的只读展示（`D1` 读取，零额外消耗）。

---

## 7. 测试、验收与灰度发布要求（严格执行）

1. **新增完整单元测试 `tests/v41-lamp-referral.test.mjs`**：
   - 覆盖 `LampScene` 日常亮灭切态、抚摸态、白天连拍 5 下跳闸奔跑（且无大笑触发）、夜晚连拍 5 下触发暗夜桌面冒险。
   - 覆盖 `LampAdventureGame` 4 关推进、收集物拾取扩光、书本/杯子碰撞不卡死、荧光奶蝎光圈警戒、扣电/3 格归零单关重开、第 4 关通关解锁 `egg_nightmare` 及全程 0 伤解锁 `egg_flawless`。
   - 覆盖 `main.js` 隐藏空 `toolSecondaryBtn` 的目录元数据校验（18 物种 / 101 态 / 非剧透谜语）。
   - 覆盖 `/api/referral` 完整闭环：生成短码不泄露 `deviceId`、禁止自刷、防同设备重复领取、双边奖励发放、邀请人上限封顶 2 次、D1/preview-prod 范围隔离及 `getRemainingClues()` 增量核算。
2. **全量测试通过**：
   - 执行全套 `node --test tests/*.test.mjs`，**所有测试必须 100% 通过（0 fail）**。
3. **多视口真实浏览器 QA（零报错、零 404）**：
   - `1280×800` 桌面端：验证奶灯日常 4 态（无副道具按钮、无大笑）、跳闸狂奔、夜晚进入 2.5D 暗夜桌面冒险与键盘操控、点击分享复制带 `&ref=` 链接、图鉴显示 `0/18` 与 `101 态`。
   - `390×844` 手机竖屏：验证画布上方 HUD、单工具栏居中零溢出、暗夜冒险全屏沉浸 + 虚拟摇杆。
   - `390×844` **强制横屏（`body.is-forced-landscape.is-lamp-adventure`）**：重点验证在暗夜冒险中开启强制横屏后，摇杆方向正确、画面不被压扁、右上角 `#questExitBtn` 与 `#landscapeBtn` (`✕`) 清晰留在可视区内且能顺利退回竖屏。
4. **严格仅推灰度预览（Preview-Only Gate）**：
   - 完成全部验收后，**只部署至 Cloudflare Pages 预览分支 `--branch=preview`**（使用纯净临时打包目录，切勿把 `assets/inbox/` 打进包里）：
     ```bash
     bunx wrangler pages deploy /tmp/nai-world-preview-stage --project-name=nai-world --branch=preview
     ```
   - 核验 `https://preview.nai-world.pages.dev/?species=lamp` 与相关新资产/接口全部返回 `HTTP 200`。
   - **严禁私自部署 `--branch=main` 或推送 `git push origin main`**，等待用户亲自试玩 Preview 确认后再上正式服！
