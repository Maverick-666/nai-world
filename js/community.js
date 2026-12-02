/**
 * 全网实时统计（打开次数 / 单物种点赞 / 「下一只」投票）+ 7/7 破功图鉴与纪念卡生成
 * - 生产环境（Cloudflare Pages）自动连接 /api/*（Workers KV 实时持久化）
 * - 本地静态预览（localhost / 127.0.0.1）自动平滑降级到 localStorage，零 404 控制台噪音
 */

export const DOUYIN_URL = "https://v.douyin.com/TGj7Pf3QKao/";
export const GITHUB_URL = "https://github.com/Maverick-666/nai-world";
export const LIVE_URL = "https://nai-world.pages.dev";

export const SPECIES_CATALOG = [
  {
    id: "crab",
    name: "奶蟹",
    en: "Nai-Crab",
    emoji: "🦀",
    habitat: "潮间带沙滩",
    hint: "连点大钳或戳蟹壳 4 次",
    shareHook: "快来看这只会在海滩刨沙藏起来还会破功大笑的 3D 奶蟹 🦀",
  },
  {
    id: "bird",
    name: "奶鸟",
    en: "Nai-Bird",
    emoji: "🐤",
    habitat: "森林青苔倒木",
    hint: "连续轻戳奶鸟圆肚子或抓它",
    shareHook: "这只森林青苔里的圆滚滚奶鸟一撒小米就猛啄，戳多了直接破功 🐤",
  },
  {
    id: "elephant",
    name: "奶象",
    en: "Nai-Elephant",
    emoji: "🐘",
    habitat: "东非草原水洼",
    hint: "连戳小长鼻或投喂多根香蕉",
    shareHook: "东非草原水洼里的 3D 奶象会用鼻子喷彩虹水花，还能喂香蕉 🐘",
  },
  {
    id: "rabbit",
    name: "奶兔",
    en: "Nai-Rabbit",
    emoji: "🐰",
    habitat: "暖阳三叶草花田",
    hint: "摸长耳朵或狂喂胡萝卜",
    shareHook: "三叶草花田里的 3D 奶兔，给它递大胡萝卜还会咔嚓咔嚓啃 🐰",
  },
  {
    id: "scorpion",
    name: "奶蝎",
    en: "Nai-Scorpion",
    emoji: "🦂",
    habitat: "撒哈拉暖金大漠",
    hint: "连戳尾针或 UV 手电狂照",
    shareHook: "切到月光夜色用 UV 手电照这只沙漠奶蝎，全身瞬间青蓝赛博荧光 🦂",
  },
  {
    id: "mouse",
    name: "奶鼠",
    en: "Nai-Mouse",
    emoji: "🐭",
    habitat: "法式暖阳厨房",
    hint: "猛摇猫铃铛或连点小奶鼠",
    shareHook: "法式厨房里的 3D 奶鼠，一放瑞士大奶酪就从鼠洞里钻出来偷吃 🐭",
  },
  {
    id: "shrimp",
    name: "奶虾",
    en: "Nai-Shrimp",
    emoji: "🦐",
    habitat: "阳光水草双虾缸",
    hint: "用小捞网追着双虾连捞",
    shareHook: "阳光水草缸里住着一大一小两只 3D 奶虾，放绿藻片直接组队抢饭 🦐",
  },
  {
    id: "cat",
    name: "奶猫",
    en: "Nai-Cat",
    emoji: "🐱",
    habitat: "午后阳光飘窗",
    hint: "用红点激光笔绕圈转晕它，或双击小猫草",
    shareHook: "全网票选冠军 3D 奶猫上线啦！摸头打呼噜、钻纸箱露头、还能拿激光笔遛猫 🐱",
  },
  {
    id: "dog",
    name: "奶狗",
    en: "Nai-Dog",
    emoji: "🐶",
    habitat: "阳光庭院草坪",
    hint: "用飞盘按住空中假扔骗狗，或双击左下角网球",
    shareHook: "新物种 3D 垂耳奶狗上线！能甩飞盘凌空接住、假扔骗狗破防爆笑、还能钻红顶小狗屋 🐶",
  },
];

export const NEXT_CANDIDATES = [
  { id: "capybara", name: "奶水豚", emoji: "🦫", vibe: "温泉顶橘子 · 佛系淡定泡汤" },
  { id: "fox", name: "奶狐狸", emoji: "🦊", vibe: "秋林大蓬尾 · 追落叶藏树洞" },
  { id: "turtle", name: "奶龟", emoji: "🐢", vibe: "溪石晒背 · 缩壳弹弹弹" },
  { id: "pig", name: "奶猪", emoji: "🐷", vibe: "泥潭打滚 · 拱松露吹泥泡" },
  { id: "octopus", name: "奶章鱼", emoji: "🐙", vibe: "珊瑚礁喷墨 · 八爪吸玻璃" },
  { id: "penguin", name: "奶企鹅", emoji: "🐧", vibe: "南极冰川 · 肚皮滑雪抓小鱼" },
  { id: "panda", name: "奶熊猫", emoji: "🐼", vibe: "竹林滚圆 · 咔嚓啃嫩竹笋" },
  { id: "duck", name: "奶鸭", emoji: "🦆", vibe: "荷塘嘎嘎 · 踩水花追浮萍" },
];

export const APP_VERSION = "v1.7";

export const CHANGELOG = [
  {
    version: "v1.7",
    date: "2026.12.02",
    badge: "新物种",
    title: "🐶 奶狗（阳光庭院草坪）上线 · 作者「！」体验小问卷",
    items: [
      "票选高人气新物种「奶狗」登场：阳光青草后院 + 右侧小红顶狗屋钻洞探头 + 夏夜木栅栏复古串灯与萤火虫",
      "上线双狗奴神器：炫彩飞盘（甩出凌空叼接 + 按住「假扔骗狗」破防爆笑！）+ 大号奶香肉骨头",
      "专属浅蓝牛仔卷袖撸狗手 + 1:1 无缝奶狗原地爆笑，全站人气榜与破功图鉴扩容至 9 物种",
      "右上角新增「！」作者体验小问卷，欢迎反馈爆笑音量大小和改进建议",
    ],
  },
  {
    version: "v1.6",
    date: "2026.12.01",
    title: "破功大笑重磅重构：物种本体 × 原地奶龙变脸狂笑",
    items: [
      "听取玩家真实反馈，告别突兀变身恐龙！现保留各物种原本身体形态，原地弹性变脸长出奶龙眯眼大白牙狂笑",
      "8/8 全部物种满编上线：奶蟹捧钳、奶鸟捂肚、奶象卷鼻、奶蝎抖尾、奶兔/奶鼠/奶猫捧肚仰笑、双奶虾两只一起冒泡破功",
      "去掉硬切白光闪屏，改为丝滑原地果冻膨胀过渡，并延续按物种懒加载不占首屏带宽",
    ],
  },
  {
    version: "v1.5",
    date: "2026.12.01",
    title: "首屏极速加载优化 · 玩家留言箱 · 更新日志",
    items: [
      "全面改为按需懒加载：首屏图片请求数从 61 个锐减至约 7 个，背景图瘦身约 45% 并设为最高加载优先级",
      "新增弱网自动 3 次重试与柔和加载提示 + 静态资源永久强缓存，大幅改善安卓/移动网络背景加载体验",
      "广场新增「💬 留言」意见箱：零门槛提交想法、夸夸或反馈，支持给神评点 👍",
      "新增版本「📋 更新日志」，方便随时回看每一次进化",
    ],
  },
  {
    version: "v1.4",
    date: "2026.12.01",
    badge: "新物种",
    title: "首届全网票选冠军 · 🐱 奶猫（午后阳光飘窗）上线",
    items: [
      "全新午后木质飘窗 + 星夜小夜灯微缩生态，含右侧敞开快递纸箱钻洞露头彩蛋",
      "上线双猫奴神器：物理软绳羽毛逗猫棒（猛虎扑跃）+ 红点激光笔（追跑/绕晕破功）",
      "专属燕麦针织撸猫手 + Web Audio 合成 26Hz 低频猫咪咕噜呼噜声，图鉴与榜单同步扩容至 8 物种",
    ],
  },
  {
    version: "v1.3",
    date: "2026.11.30",
    title: "专属实拍手部 × 差异化入场动画 + 手机触屏深度适配",
    items: [
      "每个生境定制专属手部造型与不同伸入方位（海滩裸腕、森林帆布袖、沙漠手套、水草缸顶部破水涟漪等）",
      "全面修复手机端触屏手部与道具显示，新增轻点完整拍抚驻留与竖屏比例适配",
    ],
  },
  {
    version: "v1.2",
    date: "2026.11.30",
    title: "全网实时榜单广场、自定义提名与 GitHub 开源",
    items: [
      "上线单物种全网实时点赞、全网打开次数统计与「下一只」实时投票（支持玩家自由填写新脑洞）",
      "上线破功图鉴收集与专属观察员纪念卡 PNG 导出，同步开源至 GitHub",
    ],
  },
  {
    version: "v1.1",
    date: "2026.11.30",
    title: "双奶虾、奶鼠、UV 荧光奶蝎、奶兔 4 大生境连发",
    items: [
      "首次实现「大小双奶虾」同缸抢绿藻片与小捞网弹射；新增奶鼠钻鼠洞、奶蝎夜光 UV 荧光与奶兔啃胡萝卜",
    ],
  },
  {
    version: "v1.0",
    date: "2026.11.29",
    title: "NAI 生态观察箱初版诞生",
    items: [
      "首批实拍微缩生态上线：奶蟹潮间带沙滩、奶鸟森林青苔、奶象东非水洼，内置 Web Audio 自然白噪音与 4 秒魔性破功大笑",
    ],
  },
];

const LS_LOCAL_STATS = "nai_world_local_stats_v1";
const LS_LOCAL_COMMENTS = "nai_world_local_comments_v1";
const LS_LOCAL_SURVEY = "nai_world_local_survey_v1";
const LS_USER_SURVEY = "nai_world_user_survey_v1";
const LS_USER_LIKES = "nai_world_user_likes_v1";
const LS_USER_VOTES = "nai_world_user_votes_v1";
const LS_USER_NOMS = "nai_world_user_noms_v1";
const LS_LIKED_COMMENTS = "nai_world_liked_comments_v1";
const LS_LAUGH_DEX = "nai_world_laugh_dex_v1";
const SS_VISIT_SENT = "nai_world_visit_counted_v1";

const MAX_LIKES_PER_SPECIES = 20;
const MAX_VOTES_PER_USER = 2;
const MAX_CUSTOM_NOMS_PER_USER = 3;
const COMMENT_COOLDOWN_MS = 30000;

const IS_LOCAL_STATIC =
  typeof window !== "undefined" &&
  (window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "localhost" ||
    window.location.protocol === "file:");

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // 无痕模式静默忽略
  }
}

export function formatCount(num) {
  const n = Number(num) || 0;
  if (n >= 100000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 10000) return `${(n / 10000).toFixed(2)}w`;
  return n.toLocaleString("zh-CN");
}

export class CommunityStore {
  constructor() {
    this.visits = 0;
    this.likes = Object.fromEntries(SPECIES_CATALOG.map((s) => [s.id, 0]));
    this.votes = Object.fromEntries(NEXT_CANDIDATES.map((c) => [c.id, 0]));
    this.customNominations = [];
    this.comments = [];
    this.commentsLoaded = false;
    this.lastCommentAt = 0;
    this.survey = { counts: { too_loud: 0, just_right: 0, muted: 0 }, total: 0, notes: [] };
    this.surveyLoaded = false;
    this.userSurveyChoice = (() => {
      try {
        return localStorage.getItem(LS_USER_SURVEY) || "";
      } catch {
        return "";
      }
    })();
    this.loaded = false;

    this.userLikes = safeReadJson(LS_USER_LIKES, {});
    const savedVotes = safeReadJson(LS_USER_VOTES, []);
    this.userVotes = new Set(Array.isArray(savedVotes) ? savedVotes : []);
    const savedNoms = safeReadJson(LS_USER_NOMS, []);
    this.userNominations = new Set(Array.isArray(savedNoms) ? savedNoms : []);
    const savedLikedComments = safeReadJson(LS_LIKED_COMMENTS, []);
    this.likedComments = new Set(Array.isArray(savedLikedComments) ? savedLikedComments : []);
    const savedLaughs = safeReadJson(LS_LAUGH_DEX, []);
    this.laughDex = new Set(Array.isArray(savedLaughs) ? savedLaughs : []);

    this.pendingLikes = {};
    this.likeFlushTimers = {};
    this.listeners = new Set();

    if (IS_LOCAL_STATIC) {
      this._hydrateLocalFallback();
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    for (const fn of this.listeners) {
      try {
        fn(this);
      } catch {
        // 避免单个订阅器影响其他视图
      }
    }
  }

  _hydrateLocalFallback() {
    const cached = safeReadJson(LS_LOCAL_STATS, null);
    if (cached) {
      this.visits = Number(cached.visits) || 0;
      for (const s of SPECIES_CATALOG) {
        this.likes[s.id] = Number(cached.likes?.[s.id]) || 0;
      }
      for (const c of NEXT_CANDIDATES) {
        this.votes[c.id] = Number(cached.votes?.[c.id]) || 0;
      }
      if (Array.isArray(cached.customNominations)) {
        this.customNominations = cached.customNominations;
      }
    }
  }

  _persistLocalFallback() {
    if (!IS_LOCAL_STATIC) return;
    safeWriteJson(LS_LOCAL_STATS, {
      visits: this.visits,
      likes: this.likes,
      votes: this.votes,
      customNominations: this.customNominations,
    });
  }

  async init() {
    const alreadyCounted = (() => {
      try {
        return sessionStorage.getItem(SS_VISIT_SENT) === "1";
      } catch {
        return false;
      }
    })();

    if (IS_LOCAL_STATIC) {
      if (!alreadyCounted) {
        this.visits += 1;
        this._persistLocalFallback();
        try {
          sessionStorage.setItem(SS_VISIT_SENT, "1");
        } catch {
          // ignore
        }
      }
      this.loaded = true;
      this._emit();
      return;
    }

    // 生产环境：并行拉取全网统计 + 首次会话打开计数
    try {
      const statsPromise = fetch("/api/stats", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      let visitPromise = Promise.resolve(null);
      if (!alreadyCounted) {
        try {
          sessionStorage.setItem(SS_VISIT_SENT, "1");
        } catch {
          // ignore
        }
        visitPromise = fetch("/api/visit", { method: "POST" })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
      }

      const [stats, visitRes] = await Promise.all([statsPromise, visitPromise]);
      if (stats) {
        this.visits = Math.max(this.visits, Number(stats.visits) || 0);
        if (stats.likes) {
          for (const s of SPECIES_CATALOG) {
            this.likes[s.id] = Math.max(this.likes[s.id], Number(stats.likes[s.id]) || 0);
          }
        }
        if (stats.votes) {
          for (const c of NEXT_CANDIDATES) {
            this.votes[c.id] = Math.max(this.votes[c.id], Number(stats.votes[c.id]) || 0);
          }
        }
        if (Array.isArray(stats.customNominations)) {
          this.customNominations = stats.customNominations;
        }
      }
      if (visitRes && typeof visitRes.visits === "number") {
        this.visits = Math.max(this.visits, visitRes.visits);
      }
      this.loaded = true;
      this._emit();
    } catch {
      this.loaded = true;
      this._emit();
    }
  }

  async refreshStats() {
    if (IS_LOCAL_STATIC) {
      this._emit();
      return;
    }
    try {
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (!res.ok) return;
      const stats = await res.json();
      if (typeof stats.visits === "number") {
        this.visits = Math.max(this.visits, stats.visits);
      }
      if (stats.likes) {
        for (const s of SPECIES_CATALOG) {
          const serverVal = Number(stats.likes[s.id]) || 0;
          const pending = this.pendingLikes[s.id] || 0;
          this.likes[s.id] = Math.max(this.likes[s.id], serverVal + pending);
        }
      }
      if (stats.votes) {
        for (const c of NEXT_CANDIDATES) {
          this.votes[c.id] = Math.max(this.votes[c.id], Number(stats.votes[c.id]) || 0);
        }
      }
      if (Array.isArray(stats.customNominations)) {
        this.customNominations = stats.customNominations;
      }
      this._emit();
    } catch {
      // 网络波动时保留现有数据
    }
  }

  getSpeciesLikeCount(speciesId) {
    return this.likes[speciesId] || 0;
  }

  getUserSpeciesLikes(speciesId) {
    return Number(this.userLikes[speciesId]) || 0;
  }

  /** 给指定物种点赞（支持连点，每物种单设备上限 20 次，批量同步 KV） */
  likeSpecies(speciesId) {
    if (!(speciesId in this.likes)) return { ok: false, reason: "invalid" };
    const used = this.getUserSpeciesLikes(speciesId);
    if (used >= MAX_LIKES_PER_SPECIES) {
      return { ok: false, reason: "limit", max: MAX_LIKES_PER_SPECIES };
    }

    this.userLikes[speciesId] = used + 1;
    safeWriteJson(LS_USER_LIKES, this.userLikes);

    this.likes[speciesId] = (this.likes[speciesId] || 0) + 1;
    this._emit();

    if (IS_LOCAL_STATIC) {
      this._persistLocalFallback();
      return { ok: true, count: this.likes[speciesId], used: used + 1 };
    }

    this.pendingLikes[speciesId] = (this.pendingLikes[speciesId] || 0) + 1;
    if (this.pendingLikes[speciesId] >= 5) {
      this._flushLike(speciesId);
    } else {
      clearTimeout(this.likeFlushTimers[speciesId]);
      this.likeFlushTimers[speciesId] = setTimeout(() => this._flushLike(speciesId), 420);
    }

    return { ok: true, count: this.likes[speciesId], used: used + 1 };
  }

  async _flushLike(speciesId) {
    clearTimeout(this.likeFlushTimers[speciesId]);
    const delta = this.pendingLikes[speciesId] || 0;
    if (delta <= 0) return;
    this.pendingLikes[speciesId] = 0;

    try {
      const res = await fetch("/api/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ species: speciesId, delta }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.count === "number") {
          this.likes[speciesId] = Math.max(
            this.likes[speciesId],
            data.count + (this.pendingLikes[speciesId] || 0)
          );
          this._emit();
        }
      }
    } catch {
      // 网络异常时不回滚乐观计数，保持顺滑体验
    }
  }

  /** 为「下一只」候选奶系物种投票（单设备最多选 2 只心仪物种） */
  async voteNext(candidateId) {
    if (!(candidateId in this.votes)) return { ok: false, reason: "invalid" };
    if (this.userVotes.has(candidateId)) {
      return { ok: false, reason: "already" };
    }
    if (this.userVotes.size >= MAX_VOTES_PER_USER) {
      return { ok: false, reason: "limit", max: MAX_VOTES_PER_USER };
    }

    this.userVotes.add(candidateId);
    safeWriteJson(LS_USER_VOTES, Array.from(this.userVotes));
    this.votes[candidateId] = (this.votes[candidateId] || 0) + 1;
    this._emit();

    if (IS_LOCAL_STATIC) {
      this._persistLocalFallback();
      return { ok: true, count: this.votes[candidateId] };
    }

    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidate: candidateId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.count === "number") {
          this.votes[candidateId] = Math.max(this.votes[candidateId], data.count);
          this._emit();
        }
      }
    } catch {
      // ignore
    }

    return { ok: true, count: this.votes[candidateId] };
  }

  getRemainingVotes() {
    return Math.max(0, MAX_VOTES_PER_USER - this.userVotes.size);
  }

  getRemainingNominations() {
    return Math.max(0, MAX_CUSTOM_NOMS_PER_USER - this.userNominations.size);
  }

  /** 玩家自由填写「下一只」脑洞物种（或附议已有提名） */
  async nominateCustom(rawName) {
    const clean = String(rawName || "")
      .replace(/[<>&"'`\\]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12);
    if (!clean) return { ok: false, reason: "empty" };
    if (this.userNominations.has(clean)) {
      return { ok: false, reason: "already", name: clean };
    }
    if (this.userNominations.size >= MAX_CUSTOM_NOMS_PER_USER) {
      return { ok: false, reason: "limit", max: MAX_CUSTOM_NOMS_PER_USER };
    }

    this.userNominations.add(clean);
    safeWriteJson(LS_USER_NOMS, Array.from(this.userNominations));

    const existing = this.customNominations.find((item) => item.name === clean);
    if (existing) {
      existing.votes += 1;
    } else {
      this.customNominations.push({ name: clean, votes: 1 });
    }
    this.customNominations.sort((a, b) => b.votes - a.votes);
    this._emit();

    if (IS_LOCAL_STATIC) {
      this._persistLocalFallback();
      return { ok: true, name: clean };
    }

    try {
      const res = await fetch("/api/nominate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.customNominations)) {
          this.customNominations = data.customNominations;
          this._emit();
        }
      }
    } catch {
      // 保持乐观更新
    }

    return { ok: true, name: clean };
  }

  /** 拉取全网实时玩家留言列表 */
  async fetchComments() {
    if (IS_LOCAL_STATIC) {
      const local = safeReadJson(LS_LOCAL_COMMENTS, []);
      this.comments = Array.isArray(local) ? local : [];
      this.commentsLoaded = true;
      this._emit();
      return this.comments;
    }
    try {
      const res = await fetch("/api/comments", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.comments)) {
          this.comments = data.comments;
        }
      }
    } catch {
      // 静默保持已有列表
    }
    this.commentsLoaded = true;
    this._emit();
    return this.comments;
  }

  /** 发布玩家留言（支持可选昵称与当前物种标签，内置 30 秒冷却防刷） */
  async postComment({ author, text, species }) {
    const cleanText = String(text || "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    if (cleanText.length < 2) return { ok: false, reason: "short" };
    if (/(https?:\/\/|www\.|\.com\/|\.cn\/)/i.test(cleanText)) {
      return { ok: false, reason: "spam" };
    }
    const now = Date.now();
    const waitMs = COMMENT_COOLDOWN_MS - (now - this.lastCommentAt);
    if (waitMs > 0) {
      return { ok: false, reason: "cooldown", waitSec: Math.ceil(waitMs / 1000) };
    }

    const cleanAuthor =
      String(author || "")
        .replace(/[<>]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 16) || "匿名观察员";
    const validSpecies = SPECIES_CATALOG.some((s) => s.id === species) ? species : "all";

    const optimistic = {
      id: `local-${now.toString(36)}`,
      author: cleanAuthor,
      text: cleanText,
      species: validSpecies,
      likes: 0,
      createdAt: now,
    };

    this.lastCommentAt = now;
    this.comments = [optimistic, ...this.comments].slice(0, 100);
    this.commentsLoaded = true;
    this._emit();

    if (IS_LOCAL_STATIC) {
      safeWriteJson(LS_LOCAL_COMMENTS, this.comments);
      return { ok: true, comment: optimistic };
    }

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "post", author: cleanAuthor, text: cleanText, species: validSpecies }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, reason: err.error || "failed" };
      }
      const data = await res.json();
      if (Array.isArray(data.comments)) {
        this.comments = data.comments;
        this._emit();
      }
      return { ok: true, comment: data.comment || optimistic };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  /** 给某条留言点赞 👍 */
  async likeComment(id) {
    if (!id || this.likedComments.has(id)) return { ok: false, reason: "already" };
    const item = this.comments.find((c) => c.id === id);
    if (!item) return { ok: false, reason: "not_found" };

    this.likedComments.add(id);
    safeWriteJson(LS_LIKED_COMMENTS, Array.from(this.likedComments));
    item.likes = (Number(item.likes) || 0) + 1;
    this._emit();

    if (IS_LOCAL_STATIC) {
      safeWriteJson(LS_LOCAL_COMMENTS, this.comments);
      return { ok: true, likes: item.likes };
    }

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like", id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.likes === "number") {
          item.likes = Math.max(item.likes, data.likes);
          this._emit();
        }
      }
    } catch {
      // ignore
    }
    return { ok: true, likes: item.likes };
  }

  /** 拉取「！」爆笑音量与体验问卷实时统计及文字反馈 */
  async fetchSurvey() {
    if (IS_LOCAL_STATIC) {
      const local = safeReadJson(LS_LOCAL_SURVEY, {
        counts: { too_loud: 0, just_right: 0, muted: 0 },
        notes: [],
      });
      const counts = {
        too_loud: Number(local?.counts?.too_loud) || 0,
        just_right: Number(local?.counts?.just_right) || 0,
        muted: Number(local?.counts?.muted) || 0,
      };
      this.survey = {
        counts,
        total: counts.too_loud + counts.just_right + counts.muted,
        notes: Array.isArray(local?.notes) ? local.notes : [],
      };
      this.surveyLoaded = true;
      this._emit();
      return this.survey;
    }
    try {
      const res = await fetch("/api/survey", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && data.counts) {
          this.survey = {
            counts: data.counts,
            total: Number(data.total) || 0,
            notes: Array.isArray(data.notes) ? data.notes : [],
          };
        }
      }
    } catch {
      // ignore
    }
    this.surveyLoaded = true;
    this._emit();
    return this.survey;
  }

  /** 提交「！」爆笑音量体验问卷反馈 */
  async submitSurvey(choice, rawNote = "") {
    if (!["too_loud", "just_right", "muted"].includes(choice)) {
      return { ok: false, reason: "invalid" };
    }
    if (this.userSurveyChoice) {
      return { ok: false, reason: "already" };
    }
    const cleanNote = String(rawNote || "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 150);

    this.userSurveyChoice = choice;
    try {
      localStorage.setItem(LS_USER_SURVEY, choice);
    } catch {
      // ignore
    }

    this.survey.counts[choice] = (Number(this.survey.counts[choice]) || 0) + 1;
    this.survey.total =
      (this.survey.counts.too_loud || 0) +
      (this.survey.counts.just_right || 0) +
      (this.survey.counts.muted || 0);
    if (cleanNote) {
      this.survey.notes = [
        { id: `local-${Date.now().toString(36)}`, choice, note: cleanNote, createdAt: Date.now() },
        ...(this.survey.notes || []),
      ].slice(0, 120);
    }
    this.surveyLoaded = true;
    this._emit();

    if (IS_LOCAL_STATIC) {
      safeWriteJson(LS_LOCAL_SURVEY, {
        counts: this.survey.counts,
        notes: this.survey.notes,
      });
      return { ok: true };
    }

    try {
      const res = await fetch("/api/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice, note: cleanNote }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.counts) {
          this.survey = {
            counts: data.counts,
            total: Number(data.total) || this.survey.total,
            notes: Array.isArray(data.notes) ? data.notes : this.survey.notes,
          };
          this._emit();
        }
      }
    } catch {
      // keep optimistic state
    }

    return { ok: true };
  }

  /** 记录某物种破功大笑（返回是否首次解锁该物种） */
  recordLaugh(speciesId) {
    if (!SPECIES_CATALOG.some((s) => s.id === speciesId)) return false;
    if (this.laughDex.has(speciesId)) return false;
    this.laughDex.add(speciesId);
    safeWriteJson(LS_LAUGH_DEX, Array.from(this.laughDex));
    this._emit();
    return true;
  }

  getLaughProgress() {
    return {
      unlocked: this.laughDex.size,
      total: SPECIES_CATALOG.length,
      complete: this.laughDex.size >= SPECIES_CATALOG.length,
    };
  }

  getRankedSpecies() {
    return [...SPECIES_CATALOG]
      .map((s) => ({
        ...s,
        likes: this.likes[s.id] || 0,
      }))
      .sort((a, b) => b.likes - a.likes);
  }

  getRankedCandidates() {
    const totalVotes = NEXT_CANDIDATES.reduce((sum, c) => sum + (this.votes[c.id] || 0), 0);
    return [...NEXT_CANDIDATES]
      .map((c) => {
        const count = this.votes[c.id] || 0;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        return {
          ...c,
          votes: count,
          pct,
          voted: this.userVotes.has(c.id),
        };
      })
      .sort((a, b) => b.votes - a.votes);
  }

  /** 生成可保存分享的「NAI 生态观察员 · 破功图鉴纪念卡」PNG */
  exportCertificatePNG() {
    const W = 1080;
    const H = 680;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");

    const prog = this.getLaughProgress();
    const isComplete = prog.complete;

    // 温暖复古博物手账底色
    const bgGrad = g.createLinearGradient(0, 0, W, H);
    if (isComplete) {
      bgGrad.addColorStop(0, "#FFF9E4");
      bgGrad.addColorStop(0.5, "#FFFDF5");
      bgGrad.addColorStop(1, "#F7E9C4");
    } else {
      bgGrad.addColorStop(0, "#FBF5E8");
      bgGrad.addColorStop(1, "#F2E6D0");
    }
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);

    // 外框与内描边
    g.strokeStyle = isComplete ? "#D49B26" : "rgba(116, 86, 52, 0.36)";
    g.lineWidth = 4;
    g.strokeRect(26, 26, W - 52, H - 52);
    g.strokeStyle = isComplete ? "rgba(212, 155, 38, 0.45)" : "rgba(116, 86, 52, 0.16)";
    g.lineWidth = 1.5;
    g.strokeRect(38, 38, W - 76, H - 76);

    // 顶部角标
    g.fillStyle = isComplete ? "#C88A16" : "#8D6D48";
    g.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    g.fillText("NAI WORLD · FIELD OBSERVER CERTIFICATE", 68, 92);

    // 主标题
    g.fillStyle = "#3E2C1B";
    g.font = '800 42px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(
      isComplete ? "🏆 NAI 首席生态破功观察员" : "📘 NAI 生态观察员 · 破功图鉴",
      68,
      148
    );

    // 副标题
    g.fillStyle = "#7D664E";
    g.font = '500 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(
      isComplete
        ? `已集齐全部 ${prog.total} 种写实微缩奶系生物的 4 秒破功大笑名场面！`
        : `当前已捕获 ${prog.unlocked} / ${prog.total} 种奶系生物的破功大笑瞬间，继续探索生态箱吧！`,
      68,
      188
    );

    // 右上角进度印章
    g.save();
    g.translate(W - 150, 128);
    g.rotate(-0.1);
    g.beginPath();
    g.arc(0, 0, 58, 0, Math.PI * 2);
    g.fillStyle = isComplete ? "rgba(234, 185, 56, 0.22)" : "rgba(116, 86, 52, 0.1)";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = isComplete ? "#D49B26" : "#8D6D48";
    g.stroke();
    g.textAlign = "center";
    g.fillStyle = isComplete ? "#A87008" : "#5D4630";
    g.font = '800 32px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText(`${prog.unlocked}/${prog.total}`, 0, 8);
    g.font = '700 13px "PingFang SC", sans-serif';
    g.fillText(isComplete ? "全图鉴通关" : "破功进度", 0, 30);
    g.restore();

    // 8 枚图鉴印章卡片网格（自适应 SPECIES_CATALOG 数量）
    const count = SPECIES_CATALOG.length;
    const gap = 12;
    const cardW = Math.floor((W - 108 - gap * (count - 1)) / count);
    const cardH = 190;
    const startX = (W - (cardW * count + gap * (count - 1))) / 2;
    const startY = 238;

    SPECIES_CATALOG.forEach((sp, i) => {
      const x = startX + i * (cardW + gap);
      const y = startY;
      const unlocked = this.laughDex.has(sp.id);

      g.save();
      g.beginPath();
      g.roundRect(x, y, cardW, cardH, 18);
      g.fillStyle = unlocked ? "#FFFFFF" : "rgba(116, 86, 52, 0.06)";
      g.fill();
      g.lineWidth = unlocked ? 2.5 : 1.5;
      g.strokeStyle = unlocked ? "#E2AA2C" : "rgba(116, 86, 52, 0.2)";
      g.stroke();

      g.textAlign = "center";
      g.font = "48px serif";
      g.globalAlpha = unlocked ? 1 : 0.28;
      g.fillText(unlocked ? sp.emoji : "❔", x + cardW / 2, y + 84);
      g.globalAlpha = 1;

      g.fillStyle = unlocked ? "#3E2C1B" : "#9C8A76";
      g.font = '700 20px "PingFang SC", sans-serif';
      g.fillText(sp.name, x + cardW / 2, y + 128);

      g.fillStyle = unlocked ? "#C88A16" : "#AA9986";
      g.font = '600 13px "PingFang SC", sans-serif';
      g.fillText(unlocked ? "✓ 已破功" : "待发现", x + cardW / 2, y + 158);
      g.restore();
    });

    // 底部信息条
    g.strokeStyle = "rgba(116, 86, 52, 0.2)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(68, 476);
    g.lineTo(W - 68, 476);
    g.stroke();

    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(
      now.getDate()
    ).padStart(2, "0")}`;

    g.fillStyle = "#5B4631";
    g.font = '600 20px "PingFang SC", sans-serif';
    g.fillText(`全网累计打开：${formatCount(this.visits)} 次`, 68, 530);

    g.fillStyle = "#8C745B";
    g.font = '500 17px "PingFang SC", sans-serif';
    g.fillText(`颁发日期：${dateStr}  ·  下一只由你投票决定`, 68, 566);

    g.textAlign = "right";
    g.fillStyle = "#3E2C1B";
    g.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText("nai-world.pages.dev", W - 68, 530);

    g.fillStyle = "#8C745B";
    g.font = '500 16px "PingFang SC", sans-serif';
    g.fillText("NAI 生态观察箱 · 写实微缩奶系生物", W - 68, 566);

    const link = document.createElement("a");
    link.download = `nai-world-dex-${prog.unlocked}of${prog.total}-${Date.now()}.png`;
    link.href = c.toDataURL("image/png");
    link.click();
  }
}
