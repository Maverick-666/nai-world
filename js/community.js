/**
 * 全网实时统计（打开次数 / 单物种点赞 / 「下一只」投票）+ 7/7 破功图鉴与纪念卡生成
 * - 生产环境（Cloudflare Pages）自动连接 /api/*（Workers KV 实时持久化）
 * - 本地静态预览（localhost / 127.0.0.1）自动平滑降级到 localStorage，零 404 控制台噪音
 */

import { APP_VERSION, RELEASE_ROUND, MAX_VOTES_PER_USER, PERMANENT_SURVEYS, SURVEY_RESPONSE_KEYS } from "./release.js?v=4.2.1";

export { APP_VERSION };
export const DOUYIN_URL = "https://v.douyin.com/FKZpMd31kTQ/";
export const XHS_URL = "https://xhslink.cn/o/4RsLpNlzUfh";
export const GITHUB_URL = "https://github.com/Maverick-666/nai-world";
export const LIVE_URL = "https://nai-world.pages.dev";

export const NEW_BADGE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isSpeciesNew(species) {
  if (!species || !species.releasedAt) return false;
  const ts = Date.parse(species.releasedAt);
  if (!Number.isFinite(ts)) return false;
  const diff = Date.now() - ts;
  return diff >= 0 && diff < NEW_BADGE_WINDOW_MS;
}

export const SPECIES_CATALOG = [
  {
    id: "crab",
    series: "nature",
    releasedAt: "2026-11-29T12:00:00+08:00",
    name: "奶蟹",
    en: "Nai-Crab",
    emoji: "🦀",
    habitat: "潮间带沙滩",
    hint: "摸蟹背、连戳钻沙、树枝拔河、潮汐寻宝与逗至破防",
    shareHook: "快来看这只会在海滩刨沙藏起来、还能拿小树枝真拔河的 3D 奶蟹 🦀",
    states: [
      { key: "pet", label: "揉背吐泡", clue: "按住轻抚蟹背让它眯眼吐泡泡" },
      { key: "burrow", label: "受惊钻沙", clue: "连戳蟹壳 4 次或夜晚钻沙偷看" },
      { key: "pinch", label: "树枝拔河", clue: "切小树枝凑近蟹钳咔哒夹住争夺木棍" },
      { key: "prop", label: "巨浪海啸", clue: "争夺木棍时紧跟乱跑的奶蟹撑满进度条召唤右上角大海啸" },
      { key: "laugh", label: "破防爆笑", clue: "持续缺德逗弄触发原地爆笑" },
    ],
  },
  {
    id: "bird",
    series: "nature",
    releasedAt: "2026-11-29T18:00:00+08:00",
    name: "奶鸟",
    en: "Nai-Bird",
    emoji: "🐤",
    habitat: "森林青苔倒木",
    hint: "摸头趴窝、撒小米啄食、扑棱短翅、林间光斑合唱与逗至破防",
    shareHook: "这只森林青苔里的圆滚滚奶鸟一撒小米就猛啄，喂饱摸头还有金色森林光斑 🐤",
    states: [
      { key: "pet", label: "趴地撒娇", clue: "按住轻抚脑门趴窝眯眼享受" },
      { key: "peck", label: "笃笃啄米", clue: "切小米撒在青苔上低头猛啄" },
      { key: "flap", label: "扑棱短翅", clue: "轻戳身子或举高小米逗它扑棱" },
      { key: "prop", label: "林间合唱", clue: "线索：喂饱至少 3 颗小米后，切手掌温柔摸摸它" },
      { key: "laugh", label: "破防爆笑", clue: "反复悬空遛鸟或连戳触发爆笑" },
    ],
  },
  {
    id: "elephant",
    series: "nature",
    releasedAt: "2026-12-07T17:30:00+08:00",
    name: "奶象",
    en: "Nai-Elephant",
    emoji: "🐘",
    habitat: "东非草原水洼",
    hint: "水洼喷全屏水滴、喂 3D 香蕉、甩红泥防晒浴、长鼻颠大西瓜与神秘奇遇",
    shareHook: "全面重做的 3D 奶象来啦！去水洼喝水能把整块屏幕喷满玻璃水滴，得拿抹布擦开才能点按钮 🐘💧",
    states: [
      { key: "drink", label: "水洼喷全屏", clue: "点击右侧浅水洼引导奶象吸水并朝镜头喷满全屏玻璃水滴" },
      { key: "eat", label: "狂炫香蕉", clue: "切 3D 小香蕉投喂看它开心卷鼻吃掉" },
      { key: "trumpet", label: "甩鼻鸣叫", clue: "戳圆屁股或连戳身子看它扬鼻吹小号" },
      { key: "mud", label: "草原红泥浴", clue: "切草原红泥巴团连续甩中它 3 次裹成泥巴奶象" },
      { key: "melon", label: "长鼻颠西瓜", clue: "切冰镇大西瓜抛起配合长鼻颠球，或摔裂吃红瓤瓜" },
      { key: "egg_melon", label: "翼龙抢瓜", clue: "隐藏跨物种奇遇：在半空陪它连颠大西瓜，小心天空中的贪吃访客…" },
      { key: "laugh", label: "破防爆笑", clue: "拿香蕉悬空反复耍象触发爆笑" },
    ],
  },
  {
    id: "rabbit",
    series: "nature",
    releasedAt: "2026-11-30T10:00:00+08:00",
    name: "奶兔",
    en: "Nai-Rabbit",
    emoji: "🐰",
    habitat: "暖阳三叶草花田",
    hint: "摸长耳趴窝、喂胡萝卜、轻戳害羞、月兔星河夜与逗至破防",
    shareHook: "三叶草花田里的 3D 奶兔，在月光下喂它吃胡萝卜还会召唤发光蒲公英星河 🐰",
    states: [
      { key: "pet", label: "趴窝享受", clue: "按住轻抚长耳朵让它趴草地" },
      { key: "carrot", label: "咔嚓啃菜", clue: "切大胡萝卜投喂咔嚓狂啃" },
      { key: "shy", label: "害羞缩团", clue: "轻戳胖身子看它害羞捂长耳" },
      { key: "prop", label: "月兔星河", clue: "线索：切到月光夜色，请它吃完一根大胡萝卜" },
      { key: "laugh", label: "破防爆笑", clue: "拿胡萝卜悬空狂逗触发爆笑" },
      { key: "duo_race", label: "龟兔赛跑 · 逆向破局", clue: "跨图联动彩蛋：前往「🐢 奶龟」溪石触发两日龟兔赛跑并完成逆向穿屏大逆转！" },
    ],
  },
  {
    id: "scorpion",
    series: "nature",
    releasedAt: "2026-11-30T14:00:00+08:00",
    name: "奶蝎",
    en: "Nai-Scorpion",
    emoji: "🦂",
    habitat: "撒哈拉暖金大漠",
    hint: "摸背变乖、喂面包虫、UV 照荧光、空镊子石穴诱蝎与逗至破防",
    shareHook: "沙漠大石穴里的 3D 奶蝎，拿空镊子一碰就钻进石头底下，得放 3 只面包虫才肯出来 🦂",
    states: [
      { key: "pet", label: "摸背变乖", clue: "按住轻抚背甲看它眯眼晒太阳" },
      { key: "eat", label: "夹虫干饭", clue: "切面包虫投喂看它咔嚓吃掉" },
      { key: "uv", label: "赛博荧光", clue: "用 UV 紫外手电照亮全身荧光" },
      { key: "prop", label: "石穴诱蝎", clue: "线索：在石块边用空镊子惊走它藏进石底，洞口放 3 只以上面包虫诱出" },
      { key: "laugh", label: "破防爆笑", clue: "UV 狂照或猛戳尾针触发爆笑" },
    ],
  },
  {
    id: "mouse",
    series: "nature",
    releasedAt: "2026-11-30T17:00:00+08:00",
    name: "奶鼠",
    en: "Nai-Mouse",
    emoji: "🐭",
    habitat: "法式暖阳厨房",
    hint: "摸小耳卖萌、偷啃奶酪、摇铃吓回洞、午夜米其林与逗至破防",
    shareHook: "法式厨房里的 3D 奶鼠，月夜别摇铃铛吓它、偷偷留两块奶酪有惊喜 🐭",
    states: [
      { key: "pet", label: "轻抚卖萌", clue: "按住轻抚圆耳朵看它眯眼蹭手" },
      { key: "eat", label: "偷啃奶酪", clue: "切大奶酪放在木桌上引它啃食" },
      { key: "hide", label: "铃铛惊逃", clue: "切猫铃铛晃响吓得它钻回鼠洞" },
      { key: "prop", label: "午夜米其林", clue: "线索：切到月光夜色不吓唬它，让它安心吃满 2 块奶酪" },
      { key: "laugh", label: "破防爆笑", clue: "悬空奶酪逗鼠或洞口狂摇铃铛" },
      { key: "duo", label: "猫鼠大追捕", clue: "跨图联动彩蛋：由奶猫飘窗发起的跨 4 地图追鼠大结局！" },
    ],
  },
  {
    id: "shrimp",
    series: "nature",
    releasedAt: "2026-11-30T21:00:00+08:00",
    name: "奶虾",
    en: "Nai-Shrimp",
    emoji: "🦐",
    habitat: "阳光水草双虾缸",
    hint: "轻触蜷尾、投藻片抢饭、捞网弹射、角落慢放捕捞与双虾爆笑",
    shareHook: "阳光水草缸里的双奶虾闪避拉满，把它们逼进角落居然能慢放捞走 5 秒后再丢回来 🦐",
    states: [
      { key: "curl", label: "轻抚蜷尾", clue: "按住轻触虾背害羞蜷起小尾巴" },
      { key: "eat", label: "双虾抢饭", clue: "切绿藻片沉底看一大一小抢吃" },
      { key: "dash", label: "捞网弹射", clue: "切加大顶部捞网追赶触发极速闪避" },
      { key: "prop", label: "极限抄网", clue: "线索：用加大顶部捞网把一只奶虾逼进鱼缸角落触发慢放捕捞" },
      { key: "laugh", label: "双虾爆笑", clue: "捞网围堵或晃藻片触发双虾爆笑" },
    ],
  },
  {
    id: "cat",
    series: "nature",
    releasedAt: "2026-12-01T12:00:00+08:00",
    name: "奶猫",
    en: "Nai-Cat",
    emoji: "🐱",
    habitat: "午后阳光飘窗",
    hint: "摸头呼噜、钻快递纸箱、追逗猫棒/激光扑跃与跨图神秘联动",
    shareHook: "全网票选冠军 3D 奶猫！在飘窗摸头呼噜、钻纸箱还能用红点激光笔逗它满窗台飞扑 🐱",
    states: [
      { key: "pet", label: "呼噜露肚", clue: "轻抚脑袋打呼噜或翻肚皮卖萌" },
      { key: "box", label: "纸箱探头", clue: "点击右侧敞开快递纸箱钻洞露头" },
      { key: "pounce", label: "猛虎扑跃", clue: "用羽毛逗猫棒或红点激光逗它飞扑" },
      { key: "duo_laugh", label: "猫鼠大追捕 · 雷霆笑", clue: "跨图联动彩蛋：激光笔引奶猫跃下窗台，一路追捕制服奶鼠触发雷霆大笑！" },
    ],
  },
  {
    id: "dog",
    series: "nature",
    releasedAt: "2026-12-02T02:00:00+08:00",
    name: "奶狗",
    en: "Nai-Dog",
    emoji: "🐶",
    habitat: "阳光庭院草坪",
    hint: "摸头揣手坐、甩飞盘回衔、啃大骨头、钻狗屋、金牌飞盘王与假扔破防",
    shareHook: "新物种 3D 垂耳奶狗！连续陪它接回 3 次飞盘还能解锁金牌飞盘王彩带礼花 🐶",
    states: [
      { key: "pet", label: "揣手坐姿", clue: "轻抚脑门让它乖巧坐起揣手手" },
      { key: "frisbee", label: "飞盘回衔", clue: "切飞盘甩出去看它凌空叼回交还" },
      { key: "bone", label: "抱骨狂啃", clue: "切大骨头投喂草坪趴地咔嚓狂啃" },
      { key: "house", label: "狗屋探头", clue: "点击右侧小红顶木狗屋钻洞探头" },
      { key: "prop", label: "金牌飞盘王", clue: "线索：认真陪它连续完成 3 次飞盘接回交还（别假扔！）" },
      { key: "laugh", label: "假扔破防", clue: "按住飞盘来回晃动假扔骗狗破防" },
    ],
  },
  {
    id: "penguin",
    series: "nature",
    releasedAt: "2026-12-03T11:00:00+08:00",
    name: "双奶企鹅",
    en: "Nai-Penguin",
    emoji: "🐧",
    habitat: "南极浮冰极光原",
    hint: "绒手撸鹅、肚皮滑冰保龄、投喂银鱼潜水、搓大雪球、极地冰钓与双鹅极光奇遇",
    shareHook: "全网高呼声 NO.10 双奶企鹅上线啦！南极极光夜、肚皮滑冰、滚大雪球还能冰洞钓鱼 🐧❄️",
    states: [
      { key: "pet", label: "绒手撸鹅", clue: "用极地绒手套轻抚企鹅歪头撒娇" },
      { key: "slide", label: "肚皮滑冰", clue: "推它打滑或丢银鱼看双鹅肚皮滑行" },
      { key: "eat", label: "干饭银鱼", clue: "丢银鱼上冰面或扔进冰洞潜水叼鱼" },
      { key: "snowball", label: "雪球打滑", clue: "切雪球在冰面扔雪球砸企鹅看它滑出去" },
      { key: "fish", label: "极地冰钓", clue: "切小冰钓竿甩进冰洞提竿钓惊喜" },
      { key: "egg_snowball", label: "雪坡大雪球", clue: "隐藏奇遇彩蛋：在左侧雪坡蓄力搓出大雪球，顺坡滚落把奶企鹅滚成企鹅大雪球！" },
      { key: "prop", label: "极光大丰收", clue: "隐藏奇遇彩蛋：极光夜与喂饱双企鹅之间的神秘共振…" },
      { key: "laugh", label: "冰面陀螺笑", clue: "捏住企鹅画圈螺旋升天，从天而降精准砸中同伴触发爆笑" },
    ],
  },
  {
    id: "pterosaur",
    series: "ancient",
    releasedAt: "2026-12-03T19:30:00+08:00",
    name: "奶翼龙",
    en: "Nai-Pterosaur",
    emoji: "🦖",
    habitat: "白垩纪火山海崖",
    hint: "摸肚求抱、抛飞御风滑翔、空中俯冲叼鱼、芭蕉扇热气流/逆风吹飞与星夜奇遇",
    shareHook: "远古奶物首位霸主 NO.11 奶翼龙登场！白垩纪火山海崖滑翔叼鱼，吃撑起飞直接翻车 🦖🌋",
    states: [
      { key: "hug", label: "举翼求抱", clue: "用手掌轻抚圆肚皮看它高举双翼撒娇" },
      { key: "glide", label: "御风滑翔", clue: "轻盈态抛向空中或用芭蕉扇托举盘旋滑翔" },
      { key: "dive", label: "俯冲叼鱼", clue: "半空抛投远古小鱼，看它展翼俯冲凌空叼食" },
      { key: "blowaway", label: "逆风翻伞", clue: "用史前大芭蕉扇迎面持续猛吹，直到它顶不住螺旋吹飞" },
      { key: "egg_meteor", label: "流星伴翼", clue: "隐藏奇遇彩蛋：白垩纪星夜高空与轻盈滑翔之间的神秘共振…" },
      { key: "laugh", label: "超重坠机", clue: "吃撑后强行送上高空失速坠入干草巢触发破防爆笑" },
    ],
  },
  {
    id: "turtle",
    series: "nature",
    releasedAt: "2026-12-04T12:00:00+08:00",
    name: "奶龟",
    en: "Nai-Tortoise",
    emoji: "🐢",
    habitat: "林间溪石浅滩",
    hint: "摸头直立揣肚、受惊缩壳弹弹弹、慢悠啃脆生菜、翻壳爆笑与跨图神秘赛跑",
    shareHook: "新物种 NO.12 🐢 奶龟上线！直立揣圆肚皮超萌，还能触发两日神反转《龟兔赛跑》跨图剧场 🐢🏁",
    states: [
      { key: "pet", label: "直立揣肚", clue: "用手掌温柔轻抚圆头/龟壳看它站起揣肚皮" },
      { key: "shell", label: "缩壳弹弹", clue: "轻戳受惊缩进圆壳，再横向一推在青石上弹弹弹" },
      { key: "eat", label: "慢悠啃菜", clue: "切脆嫩生菜叶投喂，看它伸脖子咔嚓啃菜" },
      { key: "duo_race", label: "龟兔赛跑 · 逆向破局", clue: "跨图联动彩蛋：奶龟啃菜引出偷看奶兔，完成两日龟兔赛跑神反转！" },
      { key: "laugh", label: "翻壳爆笑", clue: "趁它缩壳时连戳猛逗把它翻个四脚朝天触发破防爆笑" },
    ],
  },
  {
    id: "egg",
    series: "nature",
    releasedAt: "2026-12-04T19:30:00+08:00",
    name: "奶蛋",
    en: "Nai-Egg",
    emoji: "🥚",
    habitat: "暖阳干草鸡窝",
    hint: "QQ 弹弹果冻捏捏、问问奶蛋举 ✅/❌ 牌、委屈哭哭哄好与夜光晚安小夜灯",
    shareHook: "全馆最治愈 NO.13 🥚 奶蛋上线！窝在暖阳干草里 QQ 弹弹随便捏，还能输入问题让它举 ✅/❌ 帮你做决定 🥚✨",
    states: [
      { key: "squish", label: "果冻捏捏", clue: "按住轻压或左右拉扯，感受 QQ 弹弹硅胶果冻回弹" },
      { key: "oracle", label: "问问奶蛋", clue: "切到提问模式输入你的小问题，看它歪头思考后举 ✅ 或 ❌" },
      { key: "cry", label: "委屈哭哭", clue: "白天连续快戳欺负它，会先举 ❌ 抗议再委屈掉下晶莹泪珠" },
      { key: "egg_comfort", label: "哄好小哭包", clue: "隐藏温馨彩蛋：趁它委屈掉眼泪时，用温柔的方式安抚它…" },
      { key: "egg_nightlight", label: "晚安小夜灯", clue: "隐藏温馨彩蛋：关灯后的静谧鸡窝里，轻轻拍拍圆脑袋试试…" },
      { key: "duo_catch", label: "满窝都是奶蛋", clue: "通关奶鸡的接蛋牧场。" },
    ],
  },
  {
    id: "chicken",
    series: "nature",
    releasedAt: "2026-12-05T17:28:04+08:00",
    name: "奶鸡",
    en: "Nai-Chicken",
    emoji: "🐔",
    habitat: "木棚外的暖阳鸡舍",
    avatar: "assets/images/chicken-hen.webp",
    hint: "切换公母、在院里散步、撒玉米，听一声安迪",
    shareHook: "来暖阳鸡舍看奶鸡摇摇晃晃地走过来，听它叫一声安迪 🐔",
    states: [
      { key: "andy", label: "安迪", clue: "奶鸡在院子里时，用一颗小石子逗它扑腾一下。" },
      { key: "eat", label: "啄谷粒", clue: "撒一小把谷粒，看奶鸡低头啄食。" },
      { key: "crow", label: "清晨打鸣", clue: "公鸡迎来天亮时会叫一声。" },
      { key: "egg_wake", label: "公奶鸡的起床气", clue: "睡着的公奶鸡跳出鸡舍，喊了一声「卡 jio 赛」。" },
      { key: "duo_catch", label: "满窝都是奶蛋", clue: "通关奶鸡的接蛋牧场。" },
      { key: "egg_catch_master", label: "接蛋高手", clue: "第五关通关，并接住本关投下的每一颗普通或发光奶蛋。" },
      { key: "egg_clean_catch", label: "片叶不沾身", clue: "从第一关到第五关通关，整趟挑战没有接到任何奶屎。" },
    ],
  },
  {
    id: "capybara",
    series: "nature",
    releasedAt: "2026-12-06T19:00:00+08:00",
    name: "奶水豚",
    en: "Nai-Capybara",
    emoji: "🦫",
    habitat: "日式露天柚子温泉",
    avatar: "assets/images/capybara-idle.webp",
    hint: "淡定摸头、潜汤浮起、木瓢浇汤、叠橘子金字塔与挑战禅定防线",
    shareHook: "情绪最稳定的 NO.15 🦫 奶水豚入驻露天温泉啦！来试试在它平平的脑门上叠五层橘子塔 🍊",
    states: [
      { key: "pet", label: "淡定摸头", clue: "用手掌轻抚宽平大脑门，看它眯眼呼出暖气" },
      { key: "submerge", label: "潜汤浮起", clue: "按住把它缓缓按进温泉水里，松手像软木塞一样咕嘟浮起" },
      { key: "ladle", label: "木瓢浇汤", clue: "用木瓢拖入池水舀满（或直接点池水），再提到奶水豚头顶停顿或松手即可浇汤" },
      { key: "egg_tower", label: "橘塔仙境", clue: "隐藏奇遇彩蛋：在奶水豚头顶稳稳叠满五层橘子金字塔，迎候林间小友落顶同泡！" },
      { key: "laugh", label: "禅定破防", clue: "隐藏破防彩蛋：坚持不断招惹直到屏幕底部的超长禅定防线蓄满 100%！" },
    ],
  },
  {
    id: "snake",
    series: "nature",
    releasedAt: "2026-12-08T09:30:00+08:00",
    name: "奶蛇",
    en: "Nai-Snake",
    emoji: "🐍",
    habitat: "暖阳竹林苔石",
    avatar: "assets/images/snake-idle.webp",
    hint: "摸头吐信、吞肉鼓肚、吹笛摇摆与竹林神秘吃肉彩蛋",
    shareHook: "新物种 NO.16 🐍 奶蛇入驻暖阳竹林！吹响催蛇小木笛还能跟着节奏一起摇摆 🐍🪈",
    states: [
      { key: "pet", label: "吐信撒娇", clue: "按住轻抚圆脑袋，看它眯眼吐出粉红小信子" },
      { key: "eat", label: "吞肉鼓肚", clue: "切鲜嫩小肉块递给它，整块吞下肚皮鼓起圆球" },
      { key: "dance", label: "闻笛起舞", clue: "切催蛇小木笛，顺着发光音孔吹完一段八拍小调" },
      { key: "egg_snake", label: "贪吃奶蛇", clue: "隐藏奇遇彩蛋：顺着催蛇木笛的旋律，解锁草丛深处的神秘吃肉大作战…" },
      { key: "laugh", label: "破防爆笑", clue: "拿肉块晃悠逗蛇或连戳盘起的尾巴试试看" },
    ],
  },
  {
    id: "teabag",
    series: "mashup",
    releasedAt: "2026-12-09T11:15:00+08:00",
    name: "奶茶包",
    en: "Nai-Teabag",
    emoji: "🧋",
    habitat: "午后暖阳玻璃茶杯",
    avatar: "assets/images/teabag-idle.webp",
    hint: "从天而降入清水、手捏泡茶、3D 前倾惊魂、被抛弃喝光再烧水重泡；原型图取自小红书「奶mo大王」",
    shareHook: "新展厅「万物可奶」首位伙伴 🧋 奶茶包上线！原型来自小红书「奶mo大王」，从天而降泡茶、喝光重泡超解压！",
    states: [
      { key: "drop", label: "初见端倪", clue: "选中底部奶茶包图标点击清澈玻璃杯中央，看它从天而降扑通入水" },
      { key: "steep", label: "茶香四溢", clue: "用手掌在清水中捏着奶茶包来回晃动，把清水慢慢泡成浓郁琥珀茶色" },
      { key: "egg_drink", label: "逃离虎口", clue: "隐藏奇遇彩蛋：泡好茶后点击透明玻璃杯右侧的大杯柄，杯子前倾要喝茶时小心茶包跳出来！" },
      { key: "abandoned", label: "被抛弃了", clue: "茶包跳出摔趴在木桌上后，用手掌把它快速划出屏幕" },
      { key: "comeback", label: "重返战场", clue: "把茶包划飞后点击茶杯喝光，再用热水壶加满清水，让奶茶包第二次从天而降入杯" },
    ],
  },
  {
    id: "lamp",
    series: "mashup",
    releasedAt: "2026-12-10T15:42:25+08:00",
    name: "奶灯",
    en: "Nai-Lamp",
    emoji: "💡",
    habitat: "胡桃木书桌",
    avatar: "assets/images/lamp-on.webp",
    nominatedBy: "蒋介蛙",
    hint: "由 V4.0 榜一「蒋介蛙」提名诞生 · 原型图取自小红书「奶mo大王」",
    shareHook: "桌角那盏灯长了两只小短脚。来我的书桌摸摸它！",
    states: [
      { key: "light", label: "暖光点亮", clue: "轻拍灯罩，听听开关的声音" },
      { key: "pet", label: "安心贴贴", clue: "按住圆肚皮，看看暖光里的小表情" },
      { key: "trip_run", label: "跳闸狂奔", clue: "白天连续轻拍灯罩，留心它的两只小短脚" },
      { key: "egg_nightmare", label: "暗夜微光", clue: "走过四张暗夜书桌，重新合上电闸" },
      { key: "egg_flawless", label: "绝电灯王", clue: "连续四关全程保持满电" },
      { key: "egg_nightlight", label: "晚安，小夜灯", clue: "灯关了，它还是喜欢有人陪。" },
    ],
  },
  {
    id: "panda",
    series: "nature",
    releasedAt: "2026-12-12T18:39:38+08:00",
    name: "奶熊猫", en: "Nai-Panda", emoji: "🐼",
    habitat: "溪畔竹林", avatar: "assets/images/panda-icon.webp",
    hint: "听听竹子咔嚓一响，再看看它的小肚皮。",
    shareHook: "竹林里的小家伙抱住我的手，不肯让我走了。",
    states: [
      { key: "pet", label: "蹭蹭手心", clue: "摸一摸两只耳朵中间的小脑袋" },
      { key: "roll", label: "四脚朝天", clue: "在奶白色的肚皮上来回揉一揉" },
      { key: "bamboo", label: "竹香满怀", clue: "递一根嫩竹，听它掰开再啃" },
      { key: "apple", label: "苹果脆脆", clue: "把苹果放在草地上，等它过来吃" },
      { key: "climb", label: "登高望远", clue: "把苹果举到左边斜树的高处" },
      { key: "egg_keeper", label: "温柔的饲养员", clue: "它好像知道，你一定会接住它。" },
      { key: "egg_oops", label: "不太靠谱的饲养员", clue: "它可能需要重新考虑一下对你的信任。" },
    ],
  },
];

export const NEXT_CANDIDATES = [
  { id: "pufferfish", name: "奶河豚", emoji: "🐡", vibe: "圆滚带刺 · 遇吓秒鼓大刺球" },
  { id: "fox", name: "奶狐狸", emoji: "🦊", vibe: "秋林大蓬尾 · 追落叶藏树洞" },
  { id: "pig", name: "奶猪", emoji: "🐷", vibe: "泥潭打滚 · 拱松露吹泥泡" },
  { id: "octopus", name: "奶章鱼", emoji: "🐙", vibe: "珊瑚礁喷墨 · 八爪吸玻璃" },
  { id: "seal", name: "奶海豹", emoji: "🦭", vibe: "圆滚浮冰 · 拍圆肚皮顶皮球" },
  { id: "duck", name: "奶鸭", emoji: "🦆", vibe: "荷塘嘎嘎 · 踩水花追浮萍" },
  { id: "hedgehog", name: "奶刺猬", emoji: "🦔", vibe: "卷成圆刺球 · 咕噜滚着找浆果" },
];

export function isEggStateKey(k) {
  const s = String(k || "");
  return s === "prop" || s === "laugh" || s === "duo" || s === "duo_laugh" || s.startsWith("duo_") || s.startsWith("egg_");
}

/**
 * 神秘彩蛋「迷雾刮刮卡」不剧透谜语线索库（覆盖全馆 11 物种全部 23 枚隐藏彩蛋）
 * - 只给方向与画面感，不写死机械步骤，保留亲手解开的惊喜感
 * - isCross: true 表示跨生境联动隐藏剧场，会在主屏幕以「🔗 隐藏联动」高亮提醒玩家
 */
export const EGG_RIDDLES = {
  "egg:duo_catch": { isCross: true, riddle: "等院子里安静下来，草窝才有新的故事。", jumpSpecies: "chicken", jumpLabel: "去奶鸡的院子 →" },
  "chicken:duo_catch": { isCross: true, riddle: "睡着的那一位，会不会听见木门外的小动静？" },
  "chicken:egg_catch_master": { riddle: "在「接蛋牧场」小游戏里，第 5 关通关且本关掉落的每一颗奶蛋都稳稳接住、一颗不漏（漏了可点右上角重开本关）。" },
  "chicken:egg_clean_catch": { riddle: "在「接蛋牧场」小游戏里，从第 1 关一路通关到第 5 关，全程躲开所有「奶屎」、一坨都不接进草窝。" },
  "chicken:egg_wake": { riddle: "太阳还没动，是谁先把睡觉的它叫醒了？" },
  "crab:prop": {
    riddle: "小树枝被蟹钳夹住后别松手，紧跟满沙滩乱跑的它坚持拔河，远方海平面似乎会涌起滔天巨浪…",
  },
  "crab:laugh": {
    riddle: "一直缺德逗它、疯狂搓蟹背或连戳不停，再淡定的海滩小霸王也会原地绷不住…",
  },
  "bird:prop": {
    riddle: "先撒金黄小米把它喂得心满意足，再换回手掌温柔轻抚小脑袋，林间好像会洒下神秘光柱…",
  },
  "bird:laugh": {
    riddle: "举着小米在它头顶反复吊胃口不肯放下，或者连戳圆身子，小心它当场破功…",
  },
  "elephant:egg_melon": {
    riddle: "在草原上陪它连续不断地颠起冰镇大西瓜，天空中似乎有什么贪吃的家伙正悄悄盯着…",
  },
  "elephant:laugh": {
    riddle: "拿着香蕉在半空反复晃悠耍它，或者猛戳圆屁股，小象也会被彻底气笑…",
  },
  "rabbit:prop": {
    riddle: "切到 🌙 月光夜色，请它安安心心吃完一根新鲜大胡萝卜，夜空会飘起浪漫星河…",
  },
  "rabbit:laugh": {
    riddle: "把大胡萝卜举在半空反复逗它蹦高却不给吃，再温柔的奶兔也会原地破防…",
  },
  "rabbit:duo_race": {
    isCross: true,
    crossTitle: "跨图隐藏剧场（🐢 奶龟 × 🐰 奶兔）",
    riddle: "切去「🐢 奶龟」的阳光溪石，丢一片脆嫩生菜叶给它吃，右侧草丛掩体后好像藏着一双长耳朵在偷看…",
    jumpSpecies: "turtle",
    jumpLabel: "去 🐢 奶龟溪石探索 →",
  },
  "scorpion:prop": {
    riddle: "大漠右侧藏着一块天然大石穴——用空镊子把它吓进石头底后，洞口得摆上足够丰盛的虫宴才请得动它…",
  },
  "scorpion:laugh": {
    riddle: "用 UV 紫光手电一直照着它不放，或者专戳高高翘起的大毒尾，它会直接破功…",
  },
  "mouse:prop": {
    riddle: "切到 🌙 月光夜色，收起吓人的铃铛，安心请它享用两顿奶酪大餐试试看…",
  },
  "mouse:laugh": {
    riddle: "把大奶酪悬在半空反复晃悠，或在鼠洞口狂摇猫咪金铃铛，它会直接笑到破防…",
  },
  "mouse:duo": {
    isCross: true,
    crossTitle: "跨图隐藏剧场（奶猫 × 奶鼠）",
    riddle: "切去「🐱 奶猫」的午后飘窗，掏出红点激光笔把红点滑到木窗台最下沿，楼下厨房似乎会有大动静…",
    jumpSpecies: "cat",
    jumpLabel: "去 🐱 奶猫飘窗探索 →",
  },
  "shrimp:prop": {
    riddle: "开阔水域它们闪避太快，试着用顶部大抄网把其中一只缓缓逼进鱼缸角落…",
  },
  "shrimp:laugh": {
    riddle: "用大抄网围追堵截不放，或拿绿藻片逗它们满缸转圈，大小双虾会一起绷不住…",
  },
  "cat:duo_laugh": {
    isCross: true,
    crossTitle: "跨图隐藏剧场（奶猫 × 奶鼠）",
    riddle: "切出红点激光笔，把小红点一路引到木窗台最下沿边缘，奶猫好像听见楼下厨房传来了动静…",
  },
  "dog:prop": {
    riddle: "别假扔骗它，认真用炫彩飞盘陪它连续完整接回几次，草坪上会绽放惊喜礼花…",
  },
  "dog:laugh": {
    riddle: "按住飞盘在手里来回晃动却死活不松手「假扔骗狗」，垂耳奶狗最受不了这套…",
  },
  "penguin:egg_snowball": {
    riddle: "左侧雪坡上似乎可以按住雪球越搓越大，趁它顺坡滚落砸向冰面上的小家伙们试试…",
  },
  "penguin:prop": {
    riddle: "切到 🌌 极光夜，试着用小冰钓竿把冰洞里的收获喂饱这对双奶企鹅（直接丢鱼好像不算数哦）…",
  },
  "penguin:laugh": {
    riddle: "用绒手套捏住一只企鹅朝同一方向画圈蓄力，等它螺旋升天后再落到同伴头上看看…",
  },
  "pterosaur:egg_meteor": {
    riddle: "切到 🌙 满月星夜，趁它肚子轻盈时放飞滑翔，用大芭蕉扇托着它去碰高空亮起的微光星环…",
  },
  "pterosaur:laugh": {
    riddle: "喂饱 4 条远古小鱼让它变成超重圆肚腩后，试着在悬崖正上方把它送上高空…",
  },
  "turtle:duo_race": {
    isCross: true,
    crossTitle: "跨图隐藏剧场（🐢 奶龟 × 🐰 奶兔）",
    riddle: "给奶龟丢一片脆嫩生菜叶，留意右侧草丛掩体后探出来的小脑袋——点它开启两日对决！若正面绝对跑不赢，记得换个方向想想…",
  },
  "turtle:laugh": {
    riddle: "趁它受惊缩进圆壳时反复连戳或猛推弹撞，小心把它翻个四脚朝天原地破防…",
  },
  "egg:egg_comfort": {
    riddle: "如果一不小心把它戳委屈掉眼泪了，别急着走开——像安慰小朋友那样轻轻抚摸它试试…",
  },
  "egg:egg_nightlight": {
    riddle: "切到月光静谧的夜晚，像卧室里的硅胶拍拍灯那样，轻轻连拍它的圆脑袋会有温暖奇迹发生…",
  },
  "capybara:egg_tower": {
    riddle: "平平的脑门像极了底座——要是能把整座五层橘子金字塔稳稳叠上去，林间好像会有小客人飞来作伴…",
  },
  "capybara:laugh": {
    riddle: "都说它是全馆情绪最稳的佛系大师，可屏幕最底边似乎藏着一条极长的防线，真有人能把它惹到极限吗…",
  },
  "snake:egg_snake": {
    riddle: "切出竹木催蛇笛，顺着金色流光轻轻吹完一段八拍小调，草丛深处似乎会展开一场吃肉大作战…",
  },
  "snake:laugh": {
    riddle: "拿鲜嫩肉块在它眼前反复晃悠却不给吃，或连戳盘起的尾巴，软萌小蛇也会原地绷不住…",
  },
  "panda:egg_keeper": { riddle: "它抱着树干往下看。别碰它，试着在树下伸出手。" },
  "panda:egg_oops": { riddle: "它在树上犹豫的时候，小屁股可经不住接连几下轻戳。" },
  "lamp:egg_nightmare": { riddle: "夜深以后，灯罩还是经不起连拍。要是整间屋子都停了电，谁来照亮桌角？" },
  "lamp:egg_flawless": { riddle: "暗处有眼睛。回到亮光里时，你还能带回出发时的每一格电吗？" },
  "lamp:egg_nightlight": { riddle: "夜里关了灯，它还是喜欢有人陪。摸摸它的肚子，多陪它一会儿。" },
  "teabag:egg_drink": {
    riddle: "等奶茶包泡进杯里后，轻轻点一下玻璃杯最右侧的大杯柄（别跟茶包搞混哦），杯子好像会凌空前倾要喝茶，跳出来后还能用手捡回或直接划飞它…",
  },
};

export const SURVEY_CHOICES = ["naiwa", "friend", "xhs", "douyin", "channels", "other"];

export const CHANGELOG = [
  {
    version: "v4.2.1",
    date: "2026.12.12",
    badge: "玩家调研",
    title: "下一轮重做，听听你的意见",
    items: [
      "这次准备重做两个物种。在「关于作者 · 反馈 → 用户调研」里，选出你最希望改进的 1～2 个物种。每个物种限投 1 票，提交后不能修改。",
      "第一次打开时，先收到奶家人专访邀请，关闭后再看更新公告。看过的内容不会重复弹出。",
      "修复了手机上与奶熊猫互动时，饲养员袖口偶尔断开的问题。",
    ],
  },
  {
    version: "v4.2.0",
    date: "2026.12.12",
    badge: "新物种",
    title: "来竹林里陪陪奶熊猫",
    items: [
      "第 19 位新朋友住进了溪畔竹林。摸摸它，或在草地上放下竹子和苹果，它会按顺序一份份吃完。",
      "新增 7 个图鉴状态，包含两段不同的饲养员奇遇。手机竖屏也能单指体验。",
      "加入真实大熊猫叫声、溪水和竹林录音。新一轮个人投票与迷雾提示额度已更新。",
    ],
  },
  {
    version: "v4.1.4",
    date: "2026.12.12",
    badge: "体验优化",
    title: "陪奶灯坐一会儿",
    items: ["奶灯摸起来更有反应了，也可以轻轻提起来再放下。书桌上还藏了一幕新彩蛋，等你来发现。"],
  },
  {
    version: "v4.1.3",
    date: "2026.12.11",
    badge: "体验优化",
    title: "更轻松地浏览物种",
    items: [
      "物种栏下方的黄色滑块现在可以拖动，按住左右箭头可连续滚动。点选物种图标即可切换场景。",
      "补了一帧奶灯在白天短路后的跑步动作，两步之间更连贯。",
    ],
  },
  {
    version: "v4.1.2",
    date: "2026.12.11",
    badge: "玩家调研",
    title: "奶家人专访",
    items: [
      "这次想听听你们怎么玩。新版专访有五道小问题，欢迎说说你的游玩习惯、卡住的地方和分享经历。",
      "最后可以提议一份给大家的礼物。采纳结果会在选定后公布。错过邀请也可以从「关于作者 · 反馈 → 用户调研」进入。",
      "奶鸡难度和内容方向问卷已结束，历史答卷已归档。",
    ],
  },
  {
    version: "v4.1.1",
    date: "2026.12.10",
    badge: "紧急修复 · 体验打磨",
    title: "🗳️ 恢复「下一只」全部历史投票与提名 · 奶灯音效手感升级",
    items: [
      "紧急恢复并永久累计「下一只」自 V3.0 以来全部历史候选投票与玩家自定义提名（与预设 8 大候选完全同名的提名自动并入对应候选），今后每次大版本更新仅重置你手里的 2 票额度，不再清零大家投过的票。",
      "全面打磨「💡 奶灯」交互手感与视听反馈：增强机械开关咔哒与跳闸断电声效，补齐受击短路、电量耗尽与集齐通电铃声；优化奶灯档案介绍、圆角信息卡片与集齐后左下角合闸指引，结算界面支持空格/回车快捷确认。",
    ],
  },
  {
    version: "v4.1.0",
    date: "2026.12.10",
    badge: "万物可奶",
    title: "💡 书桌上的新住客",
    items: [
      "由 V4.0 榜一「蒋介蛙」提名的奶灯搬进了万物可奶展厅。原型图取自小红书「奶mo大王」。",
      "分享物种给朋友，对方首次通过邀请打开即可各得一次迷雾提示。每轮最多获得两次邀请奖励。",
    ],
  },
  {
    version: "v4.0.0",
    date: "2026.12.09",
    badge: "移动端掌机重构",
    title: "📱 V4.0 移动端掌机体验全面重做 · 长按连赞 · 小游戏手机沉浸升级",
    items: [
      "竖屏「零遮挡」大画布升级：顶部「📖 玩法 / 🔮 彩蛋 / 🏆 榜单 / 🌙 夜间」全面外移至画布正上方，画布增高为 4:3 且画面内仅留最轻量的 📱 横屏按钮；横屏与一键强制横屏升级为「左功能栏 + 中央纯净画布 + 右道具栏」对称掌机结构，图册、榜单、迷雾刮刮卡、关于作者及 Toast 提示同步 90° 旋转。",
      "触屏操作全套打磨：全站交互按钮禁用连击误放大，物种爱心支持按住 240ms 自动连赞；触屏/窄屏切换主副道具时底部弹出 1.8 秒轻引导（覆盖全部 17 物种）；竖屏底栏按高频 44px / 低频 36px 单手分层，物种栏强化防边缘误返回，并补全全部物种指尖防遮挡偏移与轻量震动反馈。",
      "高精度小游戏手机专项优化：「🦫 奶水豚」叠橘子新增垂直对齐虚线与落点光斑；「🐔 奶鸡」接蛋牧场移动端自动全屏沉浸放大并收起多余底栏，同步修复强制横屏下「🐍 贪吃奶蛇」与奶鸡接蛋的右上角退出按钮可达性；「下一只」开启 V4.0 新一轮投票与 4 次初始迷雾线索。",
    ],
  },
  {
    version: "v3.4.0",
    date: "2026.12.09",
    badge: "新展厅 · 排行榜特权",
    title: "🧋 V3.4 开启第三展厅「万物可奶」NO.17 奶茶包 · 玩家榜特权与作者来信",
    items: [
      "全新第三展厅「✨ 万物可奶」上线，首位伙伴 NO.17「🧋 奶茶包」入住午后清澈玻璃水杯（原型图取自小红书「奶mo大王」）：奶茶包从天而降扑通入水溅起立体水花、用手捏晃渐渐把清水泡成琥珀红茶；点右侧大杯柄还会凌空 3D 前倾吓跳茶包，摔趴桌后可捡回或划飞「被抛弃了」，还能把整杯茶喝光再提热水壶加满重泡「重返战场」！",
      "🏅 玩家总榜 Top 10 专属特权正式上线：享「下一只」投票双倍权重、Top 3 自定义提名亮金高亮；留言箱自动佩戴「👑 全服第 1 / 🥇 榜前 3 / 🏅 榜前 10」皇冠徽章；导出全态纪念卡与拍立得解锁黑金尊享边框与排名烫金印章！",
      "上线「✍️ 留言区作者官方回复」与「💌 作者来信」互动机制；本轮「🔮 迷雾刮刮卡」初始线索提升至 4 次（完成全部问卷再 +1 次）；「下一只」同步开启 V3.4 新一轮投票。",
    ],
  },
  {
    version: "v3.3.3",
    date: "2026.12.08",
    badge: "手感度减负",
    title: "🐔 奶鸡接蛋难度大幅减负 · 线索更直白 · 难度回访问卷 v3",
    items: [
      "根据问卷反馈，大幅下调「🐔 奶鸡」接蛋牧场的难度与高压感：奶屎固定慢速飘落、接蛋判定略放宽而接屎判定收窄，下调第 4/5 关目标分（第 5 关 90→60 分）并放缓超亮蛋速度，达标即刻通关不再留半空残蛋。",
      "接蛋画面新增「全程零奶屎 / 本关全接中」实时状态条，以及右上角「↻ 重开本关」快捷按钮——失手漏蛋或沾到奶屎可一键重刷本关，无需退出重喂玉米重打！",
      "两枚奶鸡接蛋迷雾线索改为白话直白描述；「关于作者 · 反馈 → 用户调研」上线「奶鸡彩蛋难度回访问卷 v3」，欢迎告诉作者现在好不好拿～",
    ],
  },
  {
    version: "v3.3.2",
    date: "2026.12.08",
    badge: "社区调研",
    title: "📱 新增永久问卷「游玩设备」",
    items: [
      "「关于作者 · 反馈 → 用户调研」新增第二份永久问卷「游玩设备」，欢迎告诉作者你平时用手机还是电脑逛观察箱，帮助后续更精准地打磨双端体验！",
    ],
  },
  {
    version: "v3.3.1",
    date: "2026.12.08",
    badge: "手感打磨 · 手机沉浸升级",
    title: "🐍 V3.3.1 贪吃奶蛇配乐 · 无尽 3 命宝石心 · 手机全屏纯划屏",
    items: [
      "「贪吃奶蛇」正式配上复古 8-bit 电子游戏配乐，随节奏律动沉浸吃肉，静音键一键同步控制。",
      "无尽模式体验升级：进入无尽或失误扣血后会先定格在原地并标出安全方向，等你划动/按键再出发，彻底告别贴墙开局秒撞；新增 3 颗立体宝石心生命值（普通模式无生命槽），每吃满 5 块肉自动充能回复 1 颗心！",
      "手机端贪吃奶蛇升级全屏沉浸模式：自动收起底部工具栏与页脚并放大棋盘画幅、精简缩小顶部栏，移除高难度的屏幕方向键，直接单指全屏顺滑划屏即可转向。",
    ],
  },
  {
    version: "v3.3.0",
    date: "2026.12.08",
    badge: "新物种 · 体验优化",
    title: "🐍 V3.3 NO.16 奶蛇入驻暖阳竹林 · 奶水豚与奶鸡难度优化 · 回访问卷",
    items: [
      "新物种 NO.16「🐍 奶蛇」入驻暖阳竹林苔石（日夜双景、专属竹绿卷袖手部），支持轻抚吐信、点击苔石贴地游动、投喂肉块俯身啃咬后鼓肚打嗝、以及 8 音孔催蛇小木笛奏响《小星星》《茉莉花》《欢乐颂》《送别》等经典名曲与过关挑战。",
      "🏅 玩家总榜升级三维度排行：解锁态数 → 点亮物种数 → 🐍 贪吃奶蛇无尽最高分（全图鉴后按蛇榜高分决胜），三项全同分并列！",
      "根据玩家难度问卷反馈，同步下调了「🦫 奶水豚」叠橘子上三层速度与「🐔 奶鸡」接蛋牧场第四、五关速度，并清理下线旧「服务恢复公告」。",
      "「下一只」开启 V3.3 新一轮投票（奶蛇毕业上线，新增候选 🦔 奶刺猬）；「关于作者 · 反馈」上线新版难度回访问卷（答完全部问卷可额外获得 1 次迷雾提示机会）。",
    ],
  },
  {
    version: "v3.2.0",
    date: "2026.12.07",
    badge: "经典重做 · 全屏新玩法",
    title: "🐘 V3.2 奶象全面重做 · 全屏持久玻璃水滴 · 新期用户调研",
    items: [
      "经典物种 NO. 03「🐘 奶象」迎来重磅重做：升级实拍级星夜草原双底图与全写实 3D 小香蕉，新增「草原红泥浴」防晒变身与「冰镇大西瓜」颠球趣味玩法，原有部分旧图鉴已重置等你重新点亮！",
      "全新全局交互「全屏持久玻璃水滴」上线：水洼喷出的晶莹水滴会直接覆盖整个屏幕（含按钮），必须直接用抹布亲手擦拭出一块干净通道后，被遮住的区域才能重新点击——擦到一半即使切换物种或重开浏览器也会原样保留。",
      "「关于作者 · 反馈」临时问卷撤旧换新，新增内容规划与近期难度手感调查（答完两道新问卷即可额外获得 1 次迷雾提示机会），并同步优化了笔记本矮屏视口的顶部按钮排版。",
    ],
  },
  {
    version: "v3.1.0",
    date: "2026.12.06",
    badge: "票选新物种",
    title: "🦫 NO.15 奶水豚入驻日式露天温泉 · 排行榜态数优先",
    items: [
      "票选冠军 NO.15「🦫 奶水豚」入驻日式露天柚子温泉（日夜双景、专属浴衣袖口手部），支持淡定摸头、按压潜汤咕嘟浮起、顺手拖动或点击舀水并提到头顶浇汤（立体湿润水光与顺脸水珠特效），还能用温泉小橘子挑战叠满五层金字塔！",
      "全网玩家图鉴排行榜排序规则升级：改为优先按「已解锁态数」降序，其次按「完整点亮物种数」降序，两项全相同则并列。",
      "「下一只」开启 V3.1 新一轮投票（奶水豚正式毕业，新增候选 🐡 奶河豚），本轮投票与迷雾提示机会同步刷新。",
    ],
  },
  {
    version: "v3.0.4",
    date: "2026.12.06",
    badge: "存储扩容",
    title: "高频数据迁入 Cloudflare D1 · 每日写入额度扩容 100 倍",
    items: [
      "将全网打开次数、独立打开统计、单物种点赞、小时热度排位、全网图鉴榜与彩蛋/提醒统计全面迁入 Cloudflare D1（免费每日 10 万行写入），彻底告别千次限额卡顿。",
    ],
  },
  {
    version: "v3.0.3",
    date: "2026.12.06",
    badge: "性能优化",
    title: "图鉴榜合并同步 · 恢复公告红感叹号提醒",
    items: [
      "优化全网图鉴榜同步机制，合并短时间内的解锁记录，并在打开榜单或离开页面时自动同步，降低服务端写入压力。",
      "为页脚「服务恢复公告」补上醒目红感叹号提醒，首次点开后自动消失。",
    ],
  },
  {
    version: "服务公告",
    date: "2026.12.06",
    badge: "已恢复",
    title: "社区服务恢复 · 迷雾提示补偿",
    items: ["页脚新增「服务恢复公告」。本轮为每位玩家额外补偿 2 次迷雾提示。"],
  },
  {
    version: "v3.0.2",
    date: "2026.12.05",
    badge: "统计更新",
    title: "新增独立玩家统计",
    items: ["作者后台新增独立打开次数，按浏览器去重。", "修复爱心榜更新失败时，全网累计打开次数误显示为 0 的问题。"],
  },
  {
    version: "v3.0.1",
    date: "2026.12.05",
    badge: "接蛋更新",
    title: "🐔 接蛋牧场末关升级",
    items: ["第五关目标提高到 90 分。", "奶鸡新增两枚隐藏图鉴，可用迷雾刮刮卡寻找线索。"],
  },
  {
    version: "v3.0.0",
    date: "2026.12.05",
    badge: "奶鸡登场",
    title: "🐔 奶鸡入住 · 下一只投票开启新一轮",
    items: [
      "奶鸡有公母两种形态，会跟着你在院里散步、吃玉米，也会回鸡舍睡觉。院里藏着一段新联动。",
      "下一只投票按大版本开新一轮，每人两票。每个大版本有一次新的迷雾提示机会。",
      "完成全部调查问卷即可增加一次迷雾提示机会。欢迎来选出你最希望重做的物种。",
      "接蛋玩法加入配乐和通关按钮，后三关逐步加入发光奶蛋。奶屎的下落速度和扣分随关卡递增，留意隐藏图鉴。",
      "留言箱新增「匿名留言给作者」，在作者后台查收。",
    ],
  },
  {
    version: "v2.8.1",
    date: "2026.12.05",
    badge: "体验更新",
    title: "下一只新增奶蛇 · 音效偏好调查开放",
    items: ["奶蛇加入「下一只」投票。", "在「关于作者 · 反馈」的用户调研中，欢迎告诉作者你更喜欢哪种音效。"],
  },
  {
    version: "v2.8.0",
    date: "2026.12.04",
    badge: "治愈新物种",
    title: "🥚 NO.13「奶蛋」暖阳干草鸡窝登场 · QQ 弹弹捏捏乐 & 决策小判官上线！",
    items: [
      "NO.13「🥚 奶蛋」正式入驻暖阳干草鸡窝（阳光丁达尔木棚 & 月光弯月星夜双实拍底图，带 24h NEW 标记），全馆迈入 13 物种 · 71 态！",
      "首创治愈系真·弹簧软体「QQ 弹弹」果冻捏捏物理：按压扁胖、拉扯形变、松手 duing~duing~ 震颤回弹，走纯粹可爱温馨路线（不设吵闹大笑）",
      "全新趣味玩法「🔮 问问奶蛋」：支持玩家主动输入纠结小问题（也可 🎲 随机提问），问题化作奶油气泡浮在头顶，奶蛋思考一秒后随机举起 ✅ 或 ❌，搭配 📸 拍立得一键定格留念！",
      "内藏两枚超温柔的专属隐藏治愈彩蛋（照例不剧透解法，卡关可点左上角迷雾刮刮卡或去 @奶界话事人 交流哦～）",
    ],
  },
  {
    version: "v2.7.0",
    date: "2026.12.04",
    badge: "新物种 + 跨图联动 2",
    title: "🐢 NO.12「奶龟」携两日神反转《龟兔赛跑》登场 · 主屏幕「迷雾刮刮卡」谜语上线！",
    items: [
      "NO.12「🐢 奶龟」正式入驻阳光林间溪石浅滩（晴光溪石 & 萤火虫星光夜双实拍底图）：极简双道具（手掌 + 脆嫩生菜叶），支持直立双爪揣圆肚皮、受惊缩壳冰壶弹弹弹与翻壳爆笑",
      "第二对跨生境隐藏联动剧场重磅上线！去奶龟溪石探索触发，内含两回合高能脑洞反转（照例不剧透核心破局玩法，卡关可用全新主屏幕迷雾刮刮卡或去 @奶界话事人 交流！）",
      "全新主屏幕「🔗 隐藏联动 / 🔮 神秘彩蛋」轻量入口 + 「🌫️ 星空迷雾刮刮卡」上线：用鼠标或手指搓擦刮开迷雾，获取全馆 12 物种全部隐藏彩蛋的不剧透谜语线索",
      "全馆正式迈入 12 物种 · 66 态新时代（同步精修猫鼠追捕沙漠无缝双段乌鸦音轨与后台线索热度诊断看板）",
    ],
  },
  {
    version: "v2.6.1",
    date: "2026.12.03",
    title: "✂️ 精简奶猫冗余彩蛋 · 跨图追捕冷场演出节奏精修",
    items: [
      "精简移除奶猫体验欠佳的纸箱激光触发项，保留日常纸箱探头与跨图隐藏联动核心亮点，全馆同步校准为 11 物种 · 60 态",
      "优化跨图联动剧场中段冷场喜剧节奏，音效与转场提示衔接更到位",
    ],
  },
  {
    version: "v2.6.0",
    date: "2026.12.03",
    badge: "远古奶物开启",
    title: "🦖 全新「远古奶物」栏目开启 · NO.11「奶翼龙」携白垩纪火山海崖登场！",
    items: [
      "物种图册正式新增「🦖 远古奶物」专属栏目，迎来首位史前天空霸主 NO.11「奶翼龙」（带 24h 永久机制 NEW 标记！），全馆迈入 11 物种 · 61 态新时代",
      "首创白垩纪火山海崖立体分层场景（晴空活火山 & 满月璀璨星夜双实拍底图）：可轻抚大肚腩看它举翼求抱、手抛放飞御风滑翔、半空抛投远古小鱼触发凌空俯冲叼食",
      "全新物理道具「史前大芭蕉扇」上线：既可在下方扇出上升热气流托举盘旋，也可迎面猛吹触发翼膜翻伞螺旋吹飞（经典灵魂尖叫音效回归！）",
      "内藏奶翼龙专属星夜高空奇遇与吃撑失速爆笑彩蛋（照例不剧透解法，欢迎在抖音/小红书 @奶界话事人 评论区交流攻略！）",
    ],
  },
  {
    version: "v2.5.1",
    date: "2026.12.03",
    title: "🏅 玩家排行榜升级一级曝光 + 1 秒随机上榜 · 轻量收藏更新提醒",
    items: [
      "「🏅 玩家榜」正式升级为社区广场一级主标签与底部直达入口，并新增「🎲 1 秒随机奶系代号上榜」零门槛按钮，告别繁琐起名流程",
      "将「关于作者 · 反馈」首次点击弹窗升级为轻松有趣的「奶之世界会持续更新的！别忘了收藏！」两选项提醒（收到！ / 不听不听），零压力不绑架",
      "同步接入后台点击分布统计并更新弹窗迎新横幅为 NO.10 双奶企鹅",
    ],
  },
  {
    version: "v2.5.0",
    date: "2026.12.03",
    badge: "移动端重构",
    title: "📱 移动端系统架构升级 · 一键横屏沉浸畅玩 · 全站统一等比缩放与触屏防遮挡",
    items: [
      "全新推出「📱 手机横屏畅玩」沉浸模式：横置手机自动切入 16:10 宽屏画布 + 右侧精简竖排工具条，也可直接点右上角横屏按钮一键开启（全面兼容安卓全屏与 iOS Safari 90° 沉浸视图！）",
      "竖屏画布由 4:3 升级为 16:11 宽视口，完整释放左右两侧纸箱、冰洞、狗屋与雪坡交互空间；手机顶部极简减法为「📖 玩法」「🏆 图鉴」「📱」「🌙」，彻底告别按钮重叠与挤压",
      "落地全站统一响应式核心底座 ViewportMetrics：全部 10 大生境的角色、专属手部、道具光标与跨图联动全面按屏等比缩放；触屏自动放大 1.38× 交互热区，并在使用激光笔、逗猫棒、UV 手电、抄网、镊子、树枝等精准道具时自动上移至指尖上方，手指再也不挡视线",
      "同步优化手机单拇指操作手感（如奶猫窗台边沿激光判定、双奶企鹅画圈蓄力阈值等），全面护航后续所有新物种的移动体验",
      "🐧 双奶企鹅图鉴同步扩容：将雪球常规互动与隐藏奇遇彻底拆分为独立收集项（新增 1 枚神秘奇遇彩蛋，照例不剧透解法），相关改版图鉴项已重置为未达成，等你亲自点亮！",
    ],
  },
  {
    version: "v2.4.3",
    date: "2026.12.03",
    title: "🐧 双奶企鹅物理全面精修 · 冰钓复古自行车彩蛋 · 改版图鉴重置",
    items: [
      "修复螺旋升天坠落判定与双企鹅巡逻站位：两只奶企鹅日常保持自然间距，升天严格原位垂直回落；全场景冷幽默懵逼问号大幅加粗放大，演出更有喜感",
      "雪球物理严格真实化：仅限左侧可见雪坡区域可按住蓄力搓大雪球，且坡顶蓄力与坡脚蓄力的重力滚落速度差异明显；平冰区域轻点直接从底部抛出轻雪球",
      "饱腹进度条严格仅计入冰钓收获的大银鱼；极地冰钓惊喜池全新加入「🚲 复古自行车」，提竿奇遇更爆笑",
      "同步执行图鉴改版规范：本次玩法机制调整涉及的双奶企鹅图鉴项已统一重置为未达成，欢迎重新探索点亮！",
    ],
  },
  {
    version: "v2.4.1",
    date: "2026.12.03",
    title: "🐧 双奶企鹅物理手感与演出大精修 · 陀螺蓄力 · 底部抛雪球 · 冰面扩容",
    items: [
      "重做奶企鹅爆笑触发节奏，不再轻易误触，升级为更具操作感的蓄力互动演出并接入专属喜剧音效",
      "优化雪球抛投物理与节奏：轻点改由底部第一人称清晰弧线抛砸、大幅延长冰面低摩擦滑行距离；山坡/冰面蓄力大雪球滚下后呈现完整旋转滚离与 5 秒滑回演出（接入定制尖叫音效）",
      "大幅拓宽双奶企鹅冰面活动区域，完整开放冰洞右上角与右下角周围冰面",
      "优化冰钓体验：提高钓起湿皮靴的冷幽默概率，钓出的大银鱼现先在空中高抛飞落冰面再由企鹅滑行开吃；同步优化极光奇遇为从冰洞水面真实冒出并跳上冰面",
    ],
  },
  {
    version: "v2.4",
    date: "2026.12.03",
    badge: "新物种上线",
    title: "🐧 全网呼声冠军 NO.10「双奶企鹅」登场 · 南极极光浮冰 · 4 道具全实拍级互动",
    items: [
      "全新极地生境「南极浮冰极光原」实拍上线：自带晴雪冰原与绚丽绿紫极光极夜双实拍底图，迎来一大一小形影不离的群居「双奶企鹅」（带 24h 永久机制 NEW 标记！）",
      "满编 4 槽全写实 3D 道具：极地绒手套（冰面轻推保龄球连锁滑行）、冰鲜银小鱼（肚皮冲刺抢鱼 + 冰洞潜水叼鱼）、实心雪球（按住搓大雪球把企鹅滚成 3D 企鹅大雪球）、极地小冰钓竿（双企鹅排排站盯浮标提竿钓惊喜！）",
      "新增直观「🐟 饱腹进度条」与双奶企鹅专属隐藏奇遇及冰面打滑爆笑彩蛋（照例不剧透解法，欢迎在抖音/小红书 @奶界话事人 讨论攻略！），全馆正式迈入 10 物种 · 54 态新时代",
    ],
  },
  {
    version: "v2.3.2",
    date: "2026.12.03",
    title: "📱 移动端急救修复 · 按钮零重叠 · 道具等比缩放 · 激光与手部精准对齐",
    items: [
      "修复手机端追捕模式下顶部「退出追捕」与档案/榜单按钮重叠的问题，追捕期间顶部自动精简仅保留退出键与昼夜键",
      "修复手机端红点激光笔引导奶猫进纸箱后松手倒计时冻结、难以触发隐藏成就的问题，并优化纸箱吸附手感",
      "修复手机端追捕模式沙漠手套与石头锚点错位及尺寸偏大的问题，全站手部、引导箭头与追捕道具全面按屏等比缩放",
      "新增可一键关闭的轻提示条，提醒手机端玩家推荐使用电脑版体验更舒展，并建议适当打开声音感受完整演出",
    ],
  },
  {
    version: "v2.3.1",
    date: "2026.12.03",
    title: "🎬 跨图联动终局与节奏精修 · 更新日志全面去剧透 · 渠道来源调查上线",
    items: [
      "精修首对跨图隐藏联动剧场：终局大笑演出细节加倍欢乐、关键投掷音效增益更带感、中段反转转场节奏更从容",
      "更新日志全面移除全部隐藏彩蛋的具体触发解法，保留探索惊喜！卡关或想和大家切磋攻略？欢迎点击底部「关于作者 · 反馈」前往抖音 / 小红书 @奶界话事人 帖子评论区一起交流！",
      "「关于作者 · 反馈」上线全新小巧思与「🧭 来源调查」，原体验问卷正式退役；记得把网站加入收藏夹，作者持续更新，后期还将视情况开放奶家人粉丝群哦！",
    ],
  },
  {
    version: "v2.3",
    date: "2026.12.03",
    badge: "全新跨图联动",
    title: "🐱×🐭 首对跨生境联动隐藏剧场重磅上线 · 奶象真实喷水音效",
    items: [
      "打破单个生态箱边界！开创全新跨生境联动玩法，首对「奶猫 × 奶鼠」隐藏联动剧场已悄悄埋在观察箱中，具体触发方式与彩蛋路线留给奶家人自行探索（欢迎去抖音/小红书 @奶界话事人 讨论解法！）",
      "奶猫与奶鼠图鉴同步扩容：奶猫雷霆大笑现已整合进跨图隐藏结局（常规场景不再单独触发），奶鼠同步新增联动隐藏项；所有新增及改版图鉴项均默认重置为未达成，等你亲自解锁",
      "联动追捕模式期间自动锁定常规场景工具防误触，并提供右上角「退出追捕」按钮随时安全返回日常模式",
      "🐘 奶象吸水喷水接入专属真实喷水音效并同步优化水雾动画节奏，沉浸感更足",
    ],
  },
  {
    version: "v2.2.4",
    date: "2026.12.03",
    title: "🛠️ 清理全场景旧角落小物空气墙 · 修复奶蝎大笑时石块消失",
    items: [
      "彻底移除全站 6 大场景中旧装饰小物残留的空气墙阻挡，并统一食物落点与可走区域边界，奶蝎/奶鼠等物种再也不会卡在原地吃不到食物",
      "修复奶蝎触发破防大笑彩蛋时右侧大石块短暂消失的问题，大笑期间石块全程保持自然存在",
    ],
  },
  {
    version: "v2.2.3",
    date: "2026.12.03",
    title: "🏅 全网图鉴解锁排行榜上线 · 奶系随机代号 · 自由输入内容治理后台",
    items: [
      "「🏆 图鉴」页签新增「🏅 全网图鉴榜」双子切换：按点亮物种数 + 总解锁动作/彩蛋数双指标排行，同分真并列，同设备进度持久保存",
      "支持零门槛首次登记上榜（最多 8 字，过滤特殊标签与广告），内置「形容词 + 的 + 奶系物种」趣味随机代号骰子；首次上榜后，每次新解锁动作或彩蛋自动静默更新名次",
      "新增作者专属加密审核后台，支持一键管理与清理全站所有玩家自由输入内容",
    ],
  },
  {
    version: "v2.2.2",
    date: "2026.12.02",
    title: "🐰 奶兔害羞姿态抠图精修 · 🦀🦐 尖叫音效预加载零延迟对齐",
    items: [
      "精修奶兔害羞姿势（及跳跃/啃胡萝卜）贴图，彻底清理双腿间残留白底与脚底灰影并强制刷新缓存",
      "上线定制 MP3 音频预加载机制，奶蟹与双奶虾隐藏演出的专属尖叫音效 0ms 零延迟精准对齐",
    ],
  },
  {
    version: "v2.2.1",
    date: "2026.12.02",
    title: "🎡 物种滚轮/滑动 Dock 手感与可视化修复 · 图册去预告保持惊喜",
    items: [
      "修复电脑端与手机端物种栏未触发滚动的问题：新增独立胶囊轨道、左右渐隐边缘提示、底部实时滑块进度条与清晰 < / > 切换箭，电脑端悬停滚轮直接丝滑横移，手机端支持手指顺滑左右滑动",
      "精简「全馆物种图册」移除未上线类目剧透，新物种继续遵循「下一只」票选节奏，留足惊喜感",
    ],
  },
  {
    version: "v2.2",
    date: "2026.12.02",
    badge: "重磅升级",
    title: "🧭 全馆物种图册 · 滚轮扩容 Dock · 每小时增量热度排位 · 界面大做减法",
    items: [
      "物种切换器全面升级为「滚轮/滑动 Dock + 全馆图册（图鉴画册风）」：电脑端鼠标悬停滚轮丝滑横移、手机端手指直滑，左侧点击「🧭 全馆」即可一览全部物种实时热度与图鉴收集进度",
      "上线「每小时爱心增量热度排位」：以全站总排名为初始状态，每满 1 小时按前 1 小时新增爱心动态更新物种顺序（若该小时无变化则稳态不变）；同步建立永久「新物种 24h NEW 标记」机制（与爱心数独立，满 24 小时自动消失）",
      "界面彻底做减法：删除底部冗余英文物种链与重复榜单按钮，手机端自动隐藏无效全屏键；新增统一的「关于作者 · 反馈」中心，收纳 @奶界话事人 抖音/小红书扫码关注卡片、GitHub 开源、调查问卷与玩家留言箱",
      "🦀 奶蟹 & 🦐 双奶虾奇遇演出接入作者定制灵魂尖叫音效，节奏体验同步打磨",
    ],
  },
  {
    version: "v2.1.1",
    date: "2026.12.02",
    title: "🌊 奶蟹奇遇重做 · 无剧透图鉴收集 · 场景与抠图精修",
    items: [
      "🦀 奶蟹隐藏奇遇全面重做，新增双端振动与全新视觉大场面演出，具体触发条件留给奶家人亲自探索！",
      "🔒 全站玩法指南移除所有彩蛋剧透，图鉴正式拆分为「常规动作」与「✨ 必达彩蛋」两区（未解锁彩蛋保持神秘隐藏），必须同时达成全部动作与隐藏彩蛋才能点亮该物种图鉴",
      "🦂 优化奶蝎大漠石块布局与交互范围；强制刷新奶兔站立抠图缓存彻底消除腿间白底",
      "📋 确立版本记录规范：每次小迭代均完整记录进更新日志，仅大版本更新时主动弹窗公告，减少打扰",
    ],
  },
  {
    version: "v2.1",
    date: "2026.12.02",
    badge: "重磅重做",
    title: "✨ 9 大物种互动条件奇遇彩蛋全面重做",
    items: [
      "彻底移除“点背景静态角落小物”机制，全员升级为「互动条件触发奇遇」：每个物种都埋藏了需要连招、日夜组合、场景机关或走位技巧才能触发的专属隐藏演出！",
      "🦂 奶蝎新增大漠石穴机关与专属「不锈钢空长镊子」道具；🦐 双奶虾抄网升级为加大版顶部水族捞网",
      "所有 9 大物种隐藏彩蛋解法均保持无剧透，等你自己摸索或在抖音/小红书 @奶界话事人 评论区交流攻略",
      "精修奶兔站立状态双腿间残留抠图白底，画面质感更纯净",
    ],
  },
  {
    version: "v2.0",
    date: "2026.12.02",
    badge: "重磅升级",
    title: "🌿 全态生态图鉴 2.0 · 音量滑块上线 · 奶狗动作打磨",
    items: [
      "图鉴全面升级为「生态全态图鉴 2.0」：需要探索并触发一个物种的全部常规互动姿态与隐藏彩蛋，才算正式点亮该物种图鉴！",
      "回应玩家真实反馈：大幅调低原地爆笑的默认响度（告别炸耳），并将声音开关升级为可自由拖动的音量调节滑块",
      "同步打磨奶狗全套动作手感：第一人称底部甩飞盘与回衔交还、新增摸头专属「乖巧揣手坐姿」、啃骨头与吐舌节奏优化",
    ],
  },
  {
    version: "v1.7",
    date: "2026.12.02",
    badge: "新物种",
    title: "🐶 奶狗（阳光庭院草坪）上线",
    items: [
      "票选高人气新物种「奶狗」登场：阳光青草后院 + 右侧小红顶木狗屋 + 夏夜木栅栏复古串灯与萤火虫",
      "上线双狗奴神器：炫彩飞盘 + 大号奶香肉骨头，更多隐藏互动留给你亲自发掘",
      "专属浅蓝牛仔卷袖撸狗手 + 1:1 无缝奶狗原地爆笑，全站人气榜与图鉴扩容至 9 物种",
    ],
  },
  {
    version: "v1.6",
    date: "2026.12.01",
    title: "破功大笑重磅重构：物种本体 × 原地奶龙变脸狂笑",
    items: [
      "听取玩家真实反馈，告别突兀变身恐龙！现保留各物种原本身体形态，原地弹性变脸长出奶龙眯眼大白牙狂笑",
      "8/8 全部物种满编上线，去掉硬切白光闪屏，改为丝滑原地果冻膨胀过渡",
    ],
  },
  {
    version: "v1.5",
    date: "2026.12.01",
    title: "首屏极速加载优化 · 玩家留言箱 · 更新日志",
    items: [
      "全面改为按需懒加载：首屏图片请求数从 61 个锐减至约 7 个，背景图瘦身约 45% 并设为最高加载优先级",
      "新增弱网自动 3 次重试与柔和加载提示 + 静态资源永久强缓存，大幅改善安卓/移动网络背景加载体验",
      "新增零门槛玩家留言箱与版本「📋 更新日志」，方便交流想法与回看进化历程",
    ],
  },
  {
    version: "v1.4",
    date: "2026.12.01",
    badge: "新物种",
    title: "首届全网票选冠军 · 🐱 奶猫（午后阳光飘窗）上线",
    items: [
      "全新午后木质飘窗 + 星夜小夜灯微缩生态，含右侧敞开快递纸箱互动",
      "上线双猫奴神器：物理软绳羽毛逗猫棒 + 红点激光笔，图鉴与榜单同步扩容至 8 物种",
      "专属燕麦针织撸猫手 + Web Audio 合成 26Hz 低频猫咪咕噜呼噜声",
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
const LS_LOCAL_SURVEY = "nai_world_local_channel_survey_v1";
const LS_LOCAL_BOOKMARK_PROMPT = "nai_world_local_bookmark_prompt_v1";
const LS_LOCAL_CLUE_STATS = "nai_world_local_clue_stats_v1";
const LS_SCRATCHED_CLUES = "nai_world_scratched_clues_v1";
const LS_LOCAL_LB = "nai_world_local_lb_v1";
const LS_SNAKE_BEST = "nai_world_snake_best_v1";
const LS_DEVICE_ID = "nai_world_device_id_v1";
const LS_PLAYER_RECORDED = "nai_world_player_recorded_v1";
const LS_LB_NAME = "nai_world_lb_name_v1";
const LS_LB_SYNCED = "nai_world_lb_synced_v1";
export const LB_SYNC_BATCH_MS = 3 * 60 * 1000;
const LS_USER_SURVEY = SURVEY_RESPONSE_KEYS.source;
const LS_USER_LIKES = "nai_world_user_likes_v1";
const LS_USER_VOTES = `nai_world_user_votes:${RELEASE_ROUND}`;
const LS_USER_NOMS = `nai_world_user_noms:${RELEASE_ROUND}`;
const LS_REFERRAL_BONUS = `nai_world_referral_bonus:${RELEASE_ROUND}`;
const LS_CLAIMED_REF = `nai_world_claimed_ref:${RELEASE_ROUND}`;
const LS_USED_CLUES = `nai_world_used_clues:${RELEASE_ROUND}`;
const CLUE_RECOVERY_BONUS = RELEASE_ROUND === "3.0" ? 2 : 0;
const LS_LIKED_COMMENTS = "nai_world_liked_comments_v1";
const LS_COMMENT_AUTHOR = "nai_world_comment_author_v1";
const LS_DISMISSED_INBOX = "nai_world_dismissed_inbox_v1";
const LS_LAUGH_DEX = "nai_world_laugh_dex_v1";
const LS_STATE_DEX = "nai_world_state_dex_v2";
const LS_HOURLY_ORDER = "nai_world_hourly_order_v1";
const SS_VISIT_SENT = "nai_world_visit_counted_v1";

const MAX_LIKES_PER_SPECIES = 20;
const MAX_LB_NAME_LEN = 8;
const COMMENT_COOLDOWN_MS = 30000;

const NAI_NAME_ADJECTIVES = [
  "摸鱼", "社恐", "呆萌", "干饭", "傲娇", "淡定", "发呆", "暴走",
  "迷糊", "元气", "贪吃", "委屈", "嚣张", "乖巧", "偷感", "圆润",
  "超勇", "爱笑", "脆皮", "冲浪", "熬夜", "高冷", "佛系", "软萌",
  "野生", "抽象", "硬核", "懒洋洋", "胖乎乎", "气鼓鼓", "笑嘻嘻",
];

/** 生成「形容词 + 的 + 奶系物种名」随机代号（严格 <= 8 字） */
export function generateRandomNaiName() {
  const adj = NAI_NAME_ADJECTIVES[Math.floor(Math.random() * NAI_NAME_ADJECTIVES.length)];
  const sp = SPECIES_CATALOG[Math.floor(Math.random() * SPECIES_CATALOG.length)];
  return `${adj}的${sp.name}`.slice(0, MAX_LB_NAME_LEN);
}

export function sanitizeLeaderboardName(raw) {
  return String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>&"'`\\\/]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LB_NAME_LEN);
}

function getOrCreateDeviceId() {
  try {
    const existing = localStorage.getItem(LS_DEVICE_ID);
    if (existing && existing.length >= 6) return existing;
    const bytes = new Uint8Array(9);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    const id =
      "d_" +
      Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
        .join("")
        .slice(0, 16);
    localStorage.setItem(LS_DEVICE_ID, id);
    return id;
  } catch {
    return `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

function buildLocalRankedLeaderboard(rawList, selfDeviceId) {
  const sorted = [...rawList].sort((a, b) => {
    const diff = (b.finds || 0) - (a.finds || 0);
    if (diff) return diff;
    const stDiff = (Number(b.unlockedStates) || 0) - (Number(a.unlockedStates) || 0);
    if (stDiff !== 0) return stDiff;
    const spDiff = (Number(b.unlockedSpecies) || 0) - (Number(a.unlockedSpecies) || 0);
    if (spDiff !== 0) return spDiff;
    const snDiff = (Number(b.snakeBestScore) || 0) - (Number(a.snakeBestScore) || 0);
    if (snDiff !== 0) return snDiff;
    return (Number(a.achievedAt) || 0) - (Number(b.achievedAt) || 0);
  });
  const ranked = [];
  const counts = new Map();
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const sp = Number(cur.unlockedSpecies) || 0;
    const st = Number(cur.unlockedStates) || 0;
    const sn = Number(cur.snakeBestScore) || 0;
    let rank = i + 1;
    if (
      i > 0 &&
      (ranked[i - 1].finds || 0) === (cur.finds || 0) &&
      ranked[i - 1].unlockedSpecies === sp &&
      ranked[i - 1].unlockedStates === st &&
      ranked[i - 1].snakeBestScore === sn
    ) {
      rank = ranked[i - 1].rank;
    }
    counts.set(rank, (counts.get(rank) || 0) + 1);
    ranked.push({
      uid: `l${i}`,
      finds: cur.finds || 0,
      isSelf: cur.deviceId === selfDeviceId,
      rank,
      tied: false,
      name: cur.name,
      unlockedSpecies: sp,
      unlockedStates: st,
      snakeBestScore: sn,
      achievedAt: Number(cur.achievedAt) || 0,
      updatedAt: Number(cur.updatedAt) || 0,
    });
  }
  for (const r of ranked) r.tied = (counts.get(r.rank) || 0) > 1;
  return { sorted, ranked };
}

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
    this.visits = null;
    this.likes = Object.fromEntries(SPECIES_CATALOG.map((s) => [s.id, 0]));
    this.votes = Object.fromEntries(NEXT_CANDIDATES.map((c) => [c.id, 0]));
    const cachedOrder = safeReadJson(LS_HOURLY_ORDER, null);
    this.hourlyOrder = Array.isArray(cachedOrder) && cachedOrder.length > 0
      ? cachedOrder.filter((id) => SPECIES_CATALOG.some((s) => s.id === id))
      : SPECIES_CATALOG.map((s) => s.id);
    for (const s of SPECIES_CATALOG) {
      if (!this.hourlyOrder.includes(s.id)) this.hourlyOrder.push(s.id);
    }
    this.hourlyDeltas = Object.fromEntries(SPECIES_CATALOG.map((s) => [s.id, 0]));
    this.hourlyUpdatedAt = 0;
    this.customNominations = [];
    this.comments = [];
    this.commentsLoaded = false;
    this.lastCommentAt = 0;
    this.survey = {
      counts: Object.fromEntries(SURVEY_CHOICES.map((k) => [k, 0])),
      total: 0,
      notes: [],
    };
    this.surveyLoaded = false;
    this.userSurveyChoice = (() => {
      try {
        return localStorage.getItem(LS_USER_SURVEY) || "";
      } catch {
        return "";
      }
    })();
    this.deviceId = getOrCreateDeviceId();
    this.findKey = "nai_observation_01_" + this.deviceId;
    this.observation = safeReadJson(this.findKey, {});
    this.referralBonus = { code: null, inviterBonus: 0, claimerBonus: 0, seenInviterBonus: 0, ...safeReadJson(LS_REFERRAL_BONUS, {}) };
    this.leaderboardName = (() => {
      try {
        return sanitizeLeaderboardName(localStorage.getItem(LS_LB_NAME) || "");
      } catch {
        return "";
      }
    })();
    this.leaderboard = [];
    this.leaderboardMe = null;
    this.leaderboardLoaded = false;
    this.myServerRank = null;
    this.voteWeight = 1;
    this.authorInbox = [];
    this.snakeBestScore = (() => {
      try {
        const n = Number.parseInt(localStorage.getItem(LS_SNAKE_BEST) || "0", 10);
        return Number.isFinite(n) && n > 0 ? Math.min(999, n) : 0;
      } catch {
        return 0;
      }
    })();
    this._lbLastSynced = safeReadJson(LS_LB_SYNCED, null);
    this._lbSyncTimer = null;
    this._lbSyncPromise = null;
    this.loaded = false;

    this.userLikes = safeReadJson(LS_USER_LIKES, {});
    const savedVotes = safeReadJson(LS_USER_VOTES, []);
    this.userVotes = new Set(Array.isArray(savedVotes) ? savedVotes : []);
    const savedNoms = safeReadJson(LS_USER_NOMS, []);
    this.userNominations = new Set(Array.isArray(savedNoms) ? savedNoms : []);
    this.votePending = false;
    const savedLikedComments = safeReadJson(LS_LIKED_COMMENTS, []);
    this.likedComments = new Set(Array.isArray(savedLikedComments) ? savedLikedComments : []);
    const savedLaughs = safeReadJson(LS_LAUGH_DEX, []);
    this.laughDex = new Set(Array.isArray(savedLaughs) ? savedLaughs : []);
    const savedClues = safeReadJson(LS_SCRATCHED_CLUES, []);
    this.scratchedClues = new Set(Array.isArray(savedClues) ? savedClues : []);
    const savedStateDex = safeReadJson(LS_STATE_DEX, {});
    const LS_DEX_MIG_V23 = "nai_world_dex_mig_v2_3";
    const LS_DEX_MIG_V243 = "nai_world_dex_mig_v2_4_3";
    const LS_DEX_MIG_V250 = "nai_world_dex_mig_v2_5_0";
    const LS_DEX_MIG_V261 = "nai_world_dex_mig_v2_6_1";
    let didMigV23 = false;
    let didMigV243 = false;
    let didMigV250 = false;
    let didMigV261 = false;
    try {
      didMigV23 = localStorage.getItem(LS_DEX_MIG_V23) === "1";
      didMigV243 = localStorage.getItem(LS_DEX_MIG_V243) === "1";
      didMigV250 = localStorage.getItem(LS_DEX_MIG_V250) === "1";
      didMigV261 = localStorage.getItem(LS_DEX_MIG_V261) === "1";
    } catch {
      didMigV23 = false;
      didMigV243 = false;
      didMigV250 = false;
      didMigV261 = false;
    }
    if (!didMigV23) {
      // v2.3 图鉴改版迁移：奶猫爆笑已改为跨图大追捕终局专属，旧版 cat.laugh 重置为未达成
      this.laughDex.delete("cat");
    }
    if (!didMigV243) {
      // v2.4.3 图鉴改版迁移：双奶企鹅陀螺升天爆笑/雪坡雪球/冰钓/极光奇遇玩法均已重做，旧版进度统一重置为未达成
      this.laughDex.delete("penguin");
    }
    if (!didMigV23 || !didMigV243) {
      safeWriteJson(LS_LAUGH_DEX, Array.from(this.laughDex));
    }
    this.stateDex = {};
    for (const sp of SPECIES_CATALOG) {
      const validKeys = new Set((sp.states || []).map((st) => st.key));
      const arr = Array.isArray(savedStateDex?.[sp.id]) ? savedStateDex[sp.id] : [];
      // 自动剔除已废弃/改版的旧图鉴键，确保新增或改版的图鉴默认均为未达成
      const set = new Set(arr.filter((k) => validKeys.has(k)));
      // 兼容老玩家 v1 破功记录：仅当该物种仍包含 "laugh" 键时才同步
      if (this.laughDex.has(sp.id) && validKeys.has("laugh")) set.add("laugh");
      this.stateDex[sp.id] = set;
    }
    if (!didMigV243 && this.stateDex.penguin) {
      for (const resetKey of ["laugh", "snowball", "fish", "prop"]) {
        this.stateDex.penguin.delete(resetKey);
      }
    }
    if (!didMigV250 && this.stateDex.penguin) {
      // v2.5.0 图鉴改版迁移：雪球常规砸击（snowball）与雪坡大雪球奇遇彩蛋（egg_snowball）拆分为独立项，重置为未达成
      this.stateDex.penguin.delete("snowball");
      this.stateDex.penguin.delete("egg_snowball");
    }
    if (!didMigV23 || !didMigV243 || !didMigV250 || !didMigV261) {
      const serialized = {};
      for (const [k, set] of Object.entries(this.stateDex)) {
        serialized[k] = Array.from(set);
      }
      safeWriteJson(LS_STATE_DEX, serialized);
      try {
        if (!didMigV23) localStorage.setItem(LS_DEX_MIG_V23, "1");
        if (!didMigV243) localStorage.setItem(LS_DEX_MIG_V243, "1");
        if (!didMigV250) localStorage.setItem(LS_DEX_MIG_V250, "1");
        if (!didMigV261) localStorage.setItem(LS_DEX_MIG_V261, "1");
      } catch {
        // ignore
      }
    }

    const chickenMigration = "nai_world_dex_mig_v3_0_chicken";
    try {
      if (!localStorage.getItem(chickenMigration)) {
        this.stateDex.chicken.delete("andy");
        this.stateDex.chicken.delete("duo_catch");
        this.stateDex.egg.delete("duo_catch");
        safeWriteJson(LS_STATE_DEX, Object.fromEntries(
          Object.entries(this.stateDex).map(([id, states]) => [id, [...states]])
        ));
        localStorage.setItem(chickenMigration, "1");
      }
    } catch {
      // ignore storage errors
    }

    const LS_DEX_MIG_V32_ELEPHANT = "nai_world_dex_mig_v3_2_elephant";
    try {
      if (!localStorage.getItem(LS_DEX_MIG_V32_ELEPHANT)) {
        if (this.stateDex.elephant) {
          for (const resetKey of ["drink", "mud", "melon", "egg_melon"]) {
            this.stateDex.elephant.delete(resetKey);
          }
          safeWriteJson(
            LS_STATE_DEX,
            Object.fromEntries(Object.entries(this.stateDex).map(([id, states]) => [id, [...states]]))
          );
        }
        localStorage.setItem(LS_DEX_MIG_V32_ELEPHANT, "1");
      }
    } catch {
      // ignore storage errors
    }

    const lampMigration = "nai_world_dex_mig_v4_1_lamp_four_levels";
    try {
      if (!localStorage.getItem(lampMigration)) {
        const lamp = this.stateDex.lamp;
        const cleared = lamp.delete("egg_nightmare");
        const flawless = lamp.delete("egg_flawless");
        if (cleared || flawless) {
          safeWriteJson(LS_STATE_DEX, Object.fromEntries(
            Object.entries(this.stateDex).map(([id, states]) => [id, [...states]])
          ));
        }
        localStorage.setItem(lampMigration, "1");
      }
    } catch {
      // ignore storage errors
    }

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
      if (Array.isArray(cached.customNominations)) this.customNominations = cached.customNominations;
    }
  }

  _persistLocalFallback() {
    if (!IS_LOCAL_STATIC) return;
    safeWriteJson(LS_LOCAL_STATS, {
      visits: this.visits,
      likes: this.likes,
      voteRound: RELEASE_ROUND,
      votes: this.votes,
      customNominations: this.customNominations,
    });
  }

  async recordUniqueOpen() {
    if (safeReadJson(LS_PLAYER_RECORDED, null)?.deviceId === this.deviceId) return;
    try {
      const res = await fetch("/api/player", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: this.deviceId }),
        keepalive: true,
      });
      if (res.ok) safeWriteJson(LS_PLAYER_RECORDED, { deviceId: this.deviceId });
    } catch {
      // 网络失败时，下次打开页面再尝试。
    }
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
      this.visits ??= 0;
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

    this.recordUniqueOpen();
    // 生产环境：并行拉取全网统计 + 首次会话打开计数
    try {
      const statsPromise = fetch(`/api/stats?deviceId=${encodeURIComponent(this.deviceId)}`, { cache: "no-store" })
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
        this.syncBallot(stats.ballot);
        if (typeof stats.visits === "number") {
          this.visits = Math.max(this.visits, stats.visits);
        }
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
        if (typeof stats.myRank === "number" && stats.myRank >= 1) {
        this.myServerRank = stats.myRank;
      } else if (stats.myRank === null) {
        this.myServerRank = null;
      }
      if (typeof stats.voteWeight === "number") {
        this.voteWeight = stats.voteWeight;
      }
      if (Array.isArray(stats.hourlyOrder) && stats.hourlyOrder.length > 0) {
          const clean = stats.hourlyOrder.filter((id) => SPECIES_CATALOG.some((s) => s.id === id));
          for (const s of SPECIES_CATALOG) {
            if (!clean.includes(s.id)) clean.push(s.id);
          }
          this.hourlyOrder = clean;
          safeWriteJson(LS_HOURLY_ORDER, clean);
        }
        if (stats.hourlyDeltas && typeof stats.hourlyDeltas === "object") {
          this.hourlyDeltas = { ...this.hourlyDeltas, ...stats.hourlyDeltas };
        }
        if (stats.hourlyUpdatedAt) {
          this.hourlyUpdatedAt = Number(stats.hourlyUpdatedAt) || 0;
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

  /**
   * 获取底部 Dock 与全馆图册的物种展示顺序：
   * - 按每小时前 1 小时爱心增量排位（无变化时维持原有顺序，本地预览按当前总赞数排）
   * - 永久保留 24 小时 NEW 标记机制（由 isSpeciesNew 独立控制，与爱心数无关）
   */
  getDisplayOrder() {
    let base = [...this.hourlyOrder];
    if (IS_LOCAL_STATIC) {
      const hasAnyLike = SPECIES_CATALOG.some((s) => (this.likes[s.id] || 0) > 0);
      if (hasAnyLike) {
        base.sort((a, b) => (this.likes[b] || 0) - (this.likes[a] || 0));
      }
    }
    // 处于 24h NEW 窗口的新物种自动置于最前护航，满 24 小时后自动融入常规增量排序
    const fresh = base.filter((id) => isSpeciesNew(SPECIES_CATALOG.find((s) => s.id === id)));
    const rest = base.filter((id) => !fresh.includes(id));
    return [...fresh, ...rest];
  }

  async refreshStats() {
    if (IS_LOCAL_STATIC) {
      this._emit();
      return;
    }
    try {
      const res = await fetch(`/api/stats?deviceId=${encodeURIComponent(this.deviceId)}`, { cache: "no-store" });
      if (!res.ok) return;
      const stats = await res.json();
      this.syncBallot(stats.ballot);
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
      if (typeof stats.myRank === "number" && stats.myRank >= 1) {
        this.myServerRank = stats.myRank;
      } else if (stats.myRank === null) {
        this.myServerRank = null;
      }
      if (typeof stats.voteWeight === "number") {
        this.voteWeight = stats.voteWeight;
      }
      if (Array.isArray(stats.hourlyOrder) && stats.hourlyOrder.length > 0) {
        const clean = stats.hourlyOrder.filter((id) => SPECIES_CATALOG.some((s) => s.id === id));
        for (const s of SPECIES_CATALOG) {
          if (!clean.includes(s.id)) clean.push(s.id);
        }
        this.hourlyOrder = clean;
        safeWriteJson(LS_HOURLY_ORDER, clean);
      }
      if (stats.hourlyDeltas && typeof stats.hourlyDeltas === "object") {
        this.hourlyDeltas = { ...this.hourlyDeltas, ...stats.hourlyDeltas };
      }
      if (stats.hourlyUpdatedAt) {
        this.hourlyUpdatedAt = Number(stats.hourlyUpdatedAt) || 0;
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

  syncBallot(ballot) {
    if (!ballot) return;
    for (const id of ballot.candidates || []) this.userVotes.add(id);
    for (const name of ballot.nominations || []) this.userNominations.add(name);
    safeWriteJson(LS_USER_VOTES, [...this.userVotes]);
    safeWriteJson(LS_USER_NOMS, [...this.userNominations]);
  }

  getRemainingVotes() {
    return Math.max(0, MAX_VOTES_PER_USER - this.userVotes.size - this.userNominations.size);
  }

  getRemainingNominations() {
    return this.getRemainingVotes();
  }

  async voteNext(candidateId) {
    if (!Object.hasOwn(this.votes, candidateId)) return { ok: false, reason: "invalid" };
    return this.submitBallot("vote", { candidate: candidateId });
  }

  async nominateCustom(rawName) {
    const name = String(rawName || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
    if (!name) return { ok: false, reason: "empty" };
    if (name === "奶熊猫") return { ok: false, reason: "graduated" };
    const matched = NEXT_CANDIDATES.find((c) => c.name === name);
    if (matched) {
      const res = await this.voteNext(matched.id);
      return { ...res, name: matched.name, mergedCandidate: matched.id };
    }
    return this.submitBallot("nominate", { name });
  }

  async submitBallot(endpoint, { candidate, name }) {
    if (this.votePending) return { ok: false, reason: "pending" };
    if (this.userVotes.has(candidate) || this.userNominations.has(name)) return { ok: false, reason: "already", name };
    if (this.getRemainingVotes() === 0) return { ok: false, reason: "limit", max: MAX_VOTES_PER_USER };

    if (IS_LOCAL_STATIC) {
      if (candidate) this.votes[candidate] += 1;
      else {
        const nomination = this.customNominations.find((item) => item.name === name);
        if (nomination) nomination.votes += 1;
        else this.customNominations.push({ name, votes: 1 });
        this.customNominations.sort((a, b) => b.votes - a.votes);
      }
      this.syncBallot({ candidates: candidate ? [candidate] : [], nominations: name ? [name] : [] });
      this._persistLocalFallback();
      this._emit();
      return { ok: true, name };
    }

    this.votePending = true;
    try {
      const request = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidate, name, deviceId: this.deviceId }),
      };
      const send = async () => {
        let res = await fetch(`/api/${endpoint}`, request);
        let data = await res.json();
        if (res.status === 503 && data.error === "vote_write_failed") {
          await new Promise((resolve) => setTimeout(resolve, 1100));
          res = await fetch(`/api/${endpoint}`, request);
          data = await res.json();
        }
        return { res, data };
      };
      const locks = globalThis.navigator?.locks;
      const { res, data } = await (locks ? locks.request(LS_USER_VOTES, send) : send());
      this.syncBallot(data.ballot);
      if (!res.ok) return { ok: false, reason: data.reason || data.error || "network", max: MAX_VOTES_PER_USER, name };
      if (candidate && typeof data.count === "number") this.votes[candidate] = Math.max(this.votes[candidate], data.count);
      if (Array.isArray(data.customNominations)) this.customNominations = data.customNominations;
      if (typeof data.myRank === "number") this.myServerRank = data.myRank;
      if (typeof data.voteWeight === "number") this.voteWeight = data.voteWeight;
      return { ok: true, name };
    } catch {
      return { ok: false, reason: "network" };
    } finally {
      this.votePending = false;
      this._emit();
    }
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
  async postComment({ author, text, species, isPrivate = false }) {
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
    if (!isPrivate && cleanAuthor !== "匿名观察员") {
      try {
        localStorage.setItem(LS_COMMENT_AUTHOR, cleanAuthor);
      } catch {
        // ignore
      }
    }
    if (isPrivate) {
      try {
        const res = await fetch("/api/private-comment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: cleanText, species: validSpecies, deviceId: this.deviceId }),
        });
        const data = await res.json();
        if (!res.ok || data.ok !== true) return { ok: false, reason: data.error || "failed" };
        this.lastCommentAt = now;
        return { ok: true };
      } catch {
        return { ok: false, reason: "network" };
      }
    }

    const myRank = this.getMyPrivilegeRank();
    const optimistic = {
      id: `local-${now.toString(36)}`,
      author: cleanAuthor,
      text: cleanText,
      species: validSpecies,
      likes: 0,
      createdAt: now,
      rankTier: myRank === 1 ? 1 : myRank && myRank <= 3 ? 3 : myRank && myRank <= 10 ? 10 : null,
      authorReply: null,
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
        body: JSON.stringify({
          action: "post",
          author: cleanAuthor,
          text: cleanText,
          species: validSpecies,
          deviceId: this.deviceId,
        }),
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

  /** 记录「关于作者 · 反馈」首次收藏提醒弹窗按钮点击（"got_it" | "no_listen"） */
  async recordBookmarkPrompt(choice) {
    if (choice !== "got_it" && choice !== "no_listen") return { ok: false };
    if (IS_LOCAL_STATIC) {
      const local = safeReadJson(LS_LOCAL_BOOKMARK_PROMPT, { got_it: 0, no_listen: 0, updatedAt: 0 });
      local[choice] = (Number(local[choice]) || 0) + 1;
      local.updatedAt = Date.now();
      safeWriteJson(LS_LOCAL_BOOKMARK_PROMPT, local);
      return { ok: true, stats: local };
    }
    try {
      const res = await fetch("/api/bookmark-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
        keepalive: true,
      });
      if (res.ok) return await res.json();
    } catch {
      // ignore
    }
    return { ok: true };
  }

  hasScratchedClue(speciesId, stateKey) {
    const key = `${speciesId}:${stateKey}`;
    return this.scratchedClues.has(key) || safeReadJson(LS_SCRATCHED_CLUES, []).includes(key);
  }

  getSurveyProgress() {
    const current = PERMANENT_SURVEYS;
    const completed = current.filter((id) => {
      try { return Boolean(localStorage.getItem(SURVEY_RESPONSE_KEYS[id])); } catch { return false; }
    }).length;
    return { completed, total: current.length };
  }

  getReferralClueBonus() {
    return Math.min(2, Number(this.referralBonus.inviterBonus) || 0) + Number(Boolean(this.referralBonus.claimerBonus));
  }

  async referralRequest(action, ref) {
    if (IS_LOCAL_STATIC) return null;
    const params = { deviceId: this.deviceId, round: RELEASE_ROUND };
    try {
      const response = action
        ? await fetch("/api/referral", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...params, action, ref }),
          })
        : await fetch(`/api/referral?${new URLSearchParams(params)}`, { cache: "no-store" });
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  }

  saveReferralStatus(data) {
    const state = this.referralBonus;
    const cached = safeReadJson(LS_REFERRAL_BONUS, {});
    state.code = data.code || cached.code || state.code;
    state.inviterBonus = Math.max(state.inviterBonus, cached.inviterBonus || 0, data.inviterBonus || 0);
    state.claimerBonus = Math.max(state.claimerBonus, cached.claimerBonus || 0, data.claimerBonus || 0);
    state.seenInviterBonus = Math.max(state.seenInviterBonus, cached.seenInviterBonus || 0);
    safeWriteJson(LS_REFERRAL_BONUS, state);
  }

  async ensureReferralCode() {
    if (IS_LOCAL_STATIC || globalThis.navigator?.onLine === false) return null;
    if (this.referralBonus.code) return this.referralBonus.code;
    const data = await this.referralRequest("register");
    if (data?.ok) this.saveReferralStatus(data);
    return this.referralBonus.code;
  }

  async claimReferral(ref) {
    if (!/^[a-zA-Z0-9]{8}$/.test(ref || "")) return { rewarded: false, reason: "invalid_ref" };
    if (ref === this.referralBonus.code) return { rewarded: false, reason: "self_referral" };
    if (safeReadJson(LS_CLAIMED_REF, null)) return { rewarded: false, reason: "already_claimed" };
    const data = await this.referralRequest("claim", ref);
    if (data?.rewarded || data?.reason === "already_claimed") {
      // A successful claim reports the link owner's inviterBonus.
      this.saveReferralStatus({ claimerBonus: data.claimerBonus });
      safeWriteJson(LS_CLAIMED_REF, { ref });
    }
    return data || { rewarded: false, reason: "unavailable" };
  }

  async fetchReferralStatus() {
    const data = await this.referralRequest();
    if (!data?.ok) return null;
    const state = this.referralBonus;
    this.saveReferralStatus(data);
    const newInviterBonus = state.inviterBonus - state.seenInviterBonus;
    if (newInviterBonus > 0) {
      state.seenInviterBonus = state.inviterBonus;
      safeWriteJson(LS_REFERRAL_BONUS, state);
    }
    return { ...state, totalReferrals: data.totalReferrals, maxBonus: data.maxBonus, newInviterBonus };
  }

  getRemainingClues() {
    // Keep the bonus earned under the archived four-survey campaign.
    const legacySurveyBonus = Object.values(SURVEY_RESPONSE_KEYS).every((key) => {
      try { return Boolean(localStorage.getItem(key)); } catch { return false; }
    });
    const allowance = 4 + CLUE_RECOVERY_BONUS + Number(legacySurveyBonus) + this.getReferralClueBonus();
    return Math.max(0, allowance - safeReadJson(LS_USED_CLUES, []).length);
  }

  /** 记录玩家刮开「迷雾刮刮卡」谜语线索（用于本地持久化 + 后台诊断最常卡关彩蛋） */
  async recordClueReveal(speciesId, stateKey) {
    if (this.hasScratchedClue(speciesId, stateKey)) return { ok: true, already: true };
    if (this.getRemainingClues() === 0) return { ok: false, reason: "limit" };
    const pairKey = `${speciesId}:${stateKey}`;
    this.scratchedClues = new Set([...this.scratchedClues, ...safeReadJson(LS_SCRATCHED_CLUES, []), pairKey]);
    safeWriteJson(LS_SCRATCHED_CLUES, [...this.scratchedClues]);
    safeWriteJson(LS_USED_CLUES, [...safeReadJson(LS_USED_CLUES, []), pairKey]);

    if (IS_LOCAL_STATIC) {
      const local = safeReadJson(LS_LOCAL_CLUE_STATS, { counts: {}, total: 0, updatedAt: 0 });
      if (!local.counts || typeof local.counts !== "object") local.counts = {};
      local.counts[pairKey] = (Number(local.counts[pairKey]) || 0) + 1;
      local.total = Object.values(local.counts).reduce((a, b) => a + (Number(b) || 0), 0);
      local.updatedAt = Date.now();
      safeWriteJson(LS_LOCAL_CLUE_STATS, local);
      return { ok: true, stats: local };
    }
    try {
      const res = await fetch("/api/clue-reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speciesId, stateKey }),
        keepalive: true,
      });
      if (res.ok) return await res.json();
    } catch {
      // ignore
    }
    return { ok: true };
  }

  /** 拉取「🧭 渠道来源调查」实时统计及自定义补充 */
  async fetchSurvey() {
    if (IS_LOCAL_STATIC) {
      const local = safeReadJson(LS_LOCAL_SURVEY, {
        counts: Object.fromEntries(SURVEY_CHOICES.map((k) => [k, 0])),
        notes: [],
      });
      const counts = {};
      let total = 0;
      for (const k of SURVEY_CHOICES) {
        counts[k] = Number(local?.counts?.[k]) || 0;
        total += counts[k];
      }
      this.survey = {
        counts,
        total,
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

  /** 提交「🧭 渠道来源调查」 */
  async submitSurvey(choice, rawNote = "") {
    if (!SURVEY_CHOICES.includes(choice)) {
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

    if (!IS_LOCAL_STATIC) {
      try {
        const res = await fetch("/api/survey", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ choice, note: cleanNote }),
        });
        if (!res.ok) return { ok: false, reason: "network" };
        this.survey = await res.json();
      } catch {
        return { ok: false, reason: "network" };
      }
    } else {
      this.survey.counts[choice] = (Number(this.survey.counts[choice]) || 0) + 1;
      this.survey.total = Object.values(this.survey.counts).reduce((sum, count) => sum + count, 0);
      if (cleanNote) {
        this.survey.notes = [
          { id: `local-${Date.now().toString(36)}`, choice, note: cleanNote, createdAt: Date.now() },
          ...this.survey.notes,
        ].slice(0, 120);
      }
      safeWriteJson(LS_LOCAL_SURVEY, { counts: this.survey.counts, notes: this.survey.notes });
    }
    this.userSurveyChoice = choice;
    try { localStorage.setItem(LS_USER_SURVEY, choice); } catch { /* storage unavailable */ }
    this.surveyLoaded = true;
    this._emit();

    return { ok: true };
  }

  get hasFind() { return Boolean(this.observation.found); }

  async syncObservation(unlock = false) {
    const obs = this.observation;
    if (unlock) {
      obs.found = true;
      safeWriteJson(this.findKey, obs);
      this._emit();
    }
    if (obs.synced || this.sendingObservation) return;
    this.sendingObservation = true;
    try {
      if (!IS_LOCAL_STATIC && !obs.confirmed) {
        const send = async action => {
          const res = await fetch("/api/discovery", {
            method: "POST", headers: {"Content-Type":"application/json"},
            body: JSON.stringify({ deviceId:this.deviceId, action, ticket:obs.ticket })
          });
          if (res.status === 409) delete obs.ticket;
          return res.json();
        };
        if (!obs.ticket) {
          const data = await send("begin");
          if (data.earned) obs.found = obs.confirmed = true;
          else if (data.ticket) obs.ticket = data.ticket;
        }
        if (obs.found && obs.ticket && !obs.confirmed) {
          const data = await send("finish");
          if (data.earned) obs.confirmed = true;
          if (data.wait) this.retryObservation(data.wait + 150);
        }
        if (!obs.confirmed) return;
      }
      if (!obs.found) return;
      if (this.leaderboardName) {
        await this._lbSyncPromise;
        const result = await this.submitLeaderboard(this.leaderboardName, { silent:true });
        if (!result.ok) return;
      }
      obs.synced = true;
      this._emit();
    } catch {
      // 断网时保留本地发现，恢复后重试。
    } finally {
      safeWriteJson(this.findKey, obs);
      this.sendingObservation = false;
      if (obs.found && !obs.synced && !this.observationTimer) this.retryObservation(30000);
    }
  }

  retryObservation(delay) {
    clearTimeout(this.observationTimer);
    this.observationTimer = setTimeout(() => {
      this.observationTimer = null;
      this.syncObservation();
    }, delay);
  }

  hasJoinedLeaderboard() {
    return Boolean(this.leaderboardName);
  }

  getSnakeBestScore() {
    let stored = 0;
    try {
      const n = Number.parseInt(localStorage.getItem(LS_SNAKE_BEST) || "0", 10);
      if (Number.isFinite(n) && n > 0) stored = Math.min(999, n);
    } catch {
      // ignore
    }
    return Math.max(this.snakeBestScore || 0, stored, Number(this.leaderboardMe?.snakeBestScore) || 0);
  }

  recordSnakeScore(rawScore) {
    const score = Math.max(0, Math.min(999, Math.floor(Number(rawScore) || 0)));
    if (score <= 0) return false;
    if (score > this.snakeBestScore) {
      this.snakeBestScore = score;
      try {
        localStorage.setItem(LS_SNAKE_BEST, String(score));
      } catch {
        // ignore
      }
      this._emit();
      this._scheduleLeaderboardAutoSync();
      return true;
    }
    return false;
  }

  hasPendingLeaderboardSync() {
    if (!this.leaderboardName) return false;
    const prog = this.getDexProgress();
    const snakeBest = this.getSnakeBestScore();
    if (!this._lbLastSynced || this._lbLastSynced.deviceId !== this.deviceId) return true;
    return (
      this._lbLastSynced.name !== this.leaderboardName ||
      prog.unlocked > (Number(this._lbLastSynced.unlockedSpecies) || 0) ||
      prog.unlockedStates > (Number(this._lbLastSynced.unlockedStates) || 0) ||
      snakeBest > (Number(this._lbLastSynced.snakeBestScore) || 0)
    );
  }

  _markLeaderboardSynced(name, unlockedSpecies, unlockedStates, snakeBestScore = 0) {
    this._lbLastSynced = {
      deviceId: this.deviceId,
      name,
      unlockedSpecies: Number(unlockedSpecies) || 0,
      unlockedStates: Number(unlockedStates) || 0,
      snakeBestScore: Number(snakeBestScore) || 0,
    };
    safeWriteJson(LS_LB_SYNCED, this._lbLastSynced);
  }

  /** 拉取全网玩家总榜（解锁态数 → 物种数 → 🐍 蛇榜最高分 + 同分真并列） */
  async fetchLeaderboard() {
    if (IS_LOCAL_STATIC) {
      const raw = safeReadJson(LS_LOCAL_LB, []);
      const list = Array.isArray(raw) ? raw : [];
      const { ranked } = buildLocalRankedLeaderboard(list, this.deviceId);
      this.leaderboard = ranked;
      this.leaderboardMe = ranked.find((r) => r.isSelf) || null;
      if (this.leaderboardMe && this.leaderboardMe.name) {
        this.snakeBestScore = Math.max(this.snakeBestScore, Number(this.leaderboardMe.snakeBestScore) || 0);
        this._markLeaderboardSynced(
          this.leaderboardMe.name,
          this.leaderboardMe.unlockedSpecies,
          this.leaderboardMe.unlockedStates,
          this.leaderboardMe.snakeBestScore || 0
        );
      }
      this.leaderboardLoaded = true;
      this._emit();
      return this.leaderboard;
    }
    try {
      const res = await fetch(`/api/leaderboard?deviceId=${encodeURIComponent(this.deviceId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.entries)) {
          this.leaderboard = data.entries;
          this.leaderboardMe = data.me || this.leaderboard.find((r) => r.isSelf) || null;
          // 若作者在后台将该设备记录重命名或删除，静默保持一致
          if (this.leaderboardMe && this.leaderboardMe.name) {
            this.leaderboardName = this.leaderboardMe.name;
            this.snakeBestScore = Math.max(this.snakeBestScore, Number(this.leaderboardMe.snakeBestScore) || 0);
            try {
              localStorage.setItem(LS_LB_NAME, this.leaderboardName);
              if (this.snakeBestScore > 0) {
                localStorage.setItem(LS_SNAKE_BEST, String(this.snakeBestScore));
              }
            } catch {
              // ignore
            }
            this._markLeaderboardSynced(
              this.leaderboardMe.name,
              this.leaderboardMe.unlockedSpecies,
              this.leaderboardMe.unlockedStates,
              this.leaderboardMe.snakeBestScore || 0
            );
          }
        }
      }
    } catch {
      // 网络波动时保留现有列表
    }
    this.leaderboardLoaded = true;
    this._emit();
    return this.leaderboard;
  }

  /** 首次主动登记上榜、修改昵称，或后续自动同步最新战绩与蛇榜最高分（最多 8 字） */
  async submitLeaderboard(rawName, { silent = false, keepalive = false } = {}) {
    const name = sanitizeLeaderboardName(rawName);
    if (!name) return { ok: false, reason: "empty" };
    if (/(https?:\/\/|www\.|\.com\b|\.cn\b|\.net\b|加微信|vx[:：]|v信|代购|刷单|兼职|博彩)/i.test(name)) {
      return { ok: false, reason: "spam" };
    }

    const prog = this.getDexProgress();
    const snakeBest = this.getSnakeBestScore();
    this.leaderboardName = name;
    try {
      localStorage.setItem(LS_LB_NAME, name);
    } catch {
      // ignore
    }

    if (IS_LOCAL_STATIC) {
      const raw = safeReadJson(LS_LOCAL_LB, []);
      const list = Array.isArray(raw) ? raw : [];
      const now = Date.now();
      const idx = list.findIndex((item) => item && item.deviceId === this.deviceId);
      if (idx >= 0) {
        const prev = list[idx];
        const prevSp = Number(prev.unlockedSpecies) || 0;
        const prevSt = Number(prev.unlockedStates) || 0;
        const prevSnake = Number(prev.snakeBestScore) || 0;
        const nextSp = Math.max(prevSp, prog.unlocked);
        const nextSt = Math.max(prevSt, prog.unlockedStates);
        const nextSnake = Math.max(prevSnake, snakeBest);
        const improved =
          nextSt > prevSt ||
          (nextSt === prevSt && nextSp > prevSp) ||
          (nextSt === prevSt && nextSp === prevSp && nextSnake > prevSnake);
        list[idx] = {
          deviceId: this.deviceId,
          name,
          unlockedSpecies: nextSp,
          unlockedStates: nextSt,
          snakeBestScore: nextSnake,
          achievedAt: improved ? now : Number(prev.achievedAt) || now,
          updatedAt: now,
        };
      } else {
        list.push({
          deviceId: this.deviceId,
          name,
          unlockedSpecies: prog.unlocked,
          unlockedStates: prog.unlockedStates,
          snakeBestScore: snakeBest,
          achievedAt: now,
          updatedAt: now,
        });
      }
      if (this.hasFind) list.find(r => r.deviceId === this.deviceId).finds = 1;
      const { sorted, ranked } = buildLocalRankedLeaderboard(list, this.deviceId);
      safeWriteJson(LS_LOCAL_LB, sorted.slice(0, 200));
      this.leaderboard = ranked;
      this.leaderboardMe = ranked.find((r) => r.isSelf) || null;
      this.snakeBestScore = Math.max(this.snakeBestScore, Number(this.leaderboardMe?.snakeBestScore) || 0);
      if (this._lbSyncTimer) {
        clearTimeout(this._lbSyncTimer);
        this._lbSyncTimer = null;
      }
      this._markLeaderboardSynced(
        name,
        Math.max(prog.unlocked, this.leaderboardMe?.unlockedSpecies || 0),
        Math.max(prog.unlockedStates, this.leaderboardMe?.unlockedStates || 0),
        this.snakeBestScore
      );
      this.leaderboardLoaded = true;
      this._emit();
      return { ok: true, name, me: this.leaderboardMe };
    }

    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: this.deviceId,
          name,
          unlockedSpecies: prog.unlocked,
          unlockedStates: prog.unlockedStates,
          snakeBestScore: snakeBest,
        }),
        keepalive: Boolean(keepalive),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, reason: err.error || "failed" };
      }
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        this.leaderboard = data.entries;
        this.leaderboardMe = data.me || this.leaderboard.find((r) => r.isSelf) || null;
        this.snakeBestScore = Math.max(this.snakeBestScore, Number(this.leaderboardMe?.snakeBestScore) || 0);
        this.leaderboardLoaded = true;
        this._emit();
      }
      if (this._lbSyncTimer) {
        clearTimeout(this._lbSyncTimer);
        this._lbSyncTimer = null;
      }
      this._markLeaderboardSynced(
        name,
        Math.max(prog.unlocked, this.leaderboardMe?.unlockedSpecies || 0),
        Math.max(prog.unlockedStates, this.leaderboardMe?.unlockedStates || 0),
        this.snakeBestScore
      );
      return { ok: true, name, me: this.leaderboardMe };
    } catch {
      if (!silent) return { ok: false, reason: "network" };
      return { ok: false, reason: "network" };
    }
  }

  /** 首次登记上榜后，合并短时间解锁记录，定时批量同步战绩到全网图鉴榜 */
  _scheduleLeaderboardAutoSync() {
    if (!this.leaderboardName || !this.hasPendingLeaderboardSync()) return;
    if (this._lbSyncTimer) return;
    this._lbSyncTimer = setTimeout(() => {
      this._lbSyncTimer = null;
      this.flushLeaderboardSync();
    }, LB_SYNC_BATCH_MS);
  }

  async flushLeaderboardSync({ keepalive = false } = {}) {
    if (this._lbSyncTimer) {
      clearTimeout(this._lbSyncTimer);
      this._lbSyncTimer = null;
    }
    if (!this.hasPendingLeaderboardSync()) {
      return { ok: true, skipped: true };
    }
    if (this._lbSyncPromise) {
      return this._lbSyncPromise;
    }
    this._lbSyncPromise = this.submitLeaderboard(this.leaderboardName, {
      silent: true,
      keepalive,
    }).finally(() => {
      this._lbSyncPromise = null;
    });
    return this._lbSyncPromise;
  }

  async syncAndFetchLeaderboard() {
    if (this.hasPendingLeaderboardSync()) {
      const res = await this.flushLeaderboardSync();
      if (res && res.ok && this.leaderboardLoaded) {
        return this.leaderboard;
      }
    }
    return this.fetchLeaderboard();
  }

  /** 记录某物种解锁的某个生态姿态（返回解锁详情与是否刚刚完整点亮该物种图鉴） */
  recordState(speciesId, stateKey) {
    const sp = SPECIES_CATALOG.find((s) => s.id === speciesId);
    if (!sp) return null;
    const stateDef = (sp.states || []).find((st) => st.key === stateKey);
    if (!stateDef) return null;
    if (!this.stateDex[speciesId]) this.stateDex[speciesId] = new Set();
    if (this.stateDex[speciesId].has(stateKey)) return null;

    const wasMastered = this.isSpeciesMastered(speciesId);
    this.stateDex[speciesId].add(stateKey);
    if (stateKey === "laugh") {
      this.laughDex.add(speciesId);
      safeWriteJson(LS_LAUGH_DEX, Array.from(this.laughDex));
    }
    const serialized = {};
    for (const [k, set] of Object.entries(this.stateDex)) {
      serialized[k] = Array.from(set);
    }
    safeWriteJson(LS_STATE_DEX, serialized);

    const unlockedCount = this.stateDex[speciesId].size;
    const totalCount = sp.states.length;
    const justMastered = !wasMastered && unlockedCount >= totalCount;
    this._emit();
    this._scheduleLeaderboardAutoSync();
    return {
      isNew: true,
      speciesName: sp.name,
      speciesEmoji: sp.emoji,
      stateLabel: stateDef.label,
      unlockedCount,
      totalCount,
      justMastered,
    };
  }

  /** 记录某物种破功大笑（兼容旧接口，同步写入全态图鉴） */
  recordLaugh(speciesId) {
    return this.recordState(speciesId, "laugh");
  }

  getSpeciesStateProgress(speciesId) {
    const sp = SPECIES_CATALOG.find((s) => s.id === speciesId);
    const total = sp?.states?.length || 1;
    const set = this.stateDex[speciesId] || new Set();
    const unlocked = set.size;
    return {
      unlocked,
      total,
      mastered: unlocked >= total,
      unlockedSet: set,
    };
  }

  isSpeciesMastered(speciesId) {
    return this.getSpeciesStateProgress(speciesId).mastered;
  }

  getDexProgress() {
    let mastered = 0;
    let unlockedStates = 0;
    let totalStates = 0;
    for (const sp of SPECIES_CATALOG) {
      const p = this.getSpeciesStateProgress(sp.id);
      if (p.mastered) mastered += 1;
      unlockedStates += p.unlocked;
      totalStates += p.total;
    }
    return {
      unlocked: mastered,
      total: SPECIES_CATALOG.length,
      mastered,
      totalSpecies: SPECIES_CATALOG.length,
      unlockedStates,
      totalStates,
      complete: mastered >= SPECIES_CATALOG.length,
    };
  }

  getLaughProgress() {
    return this.getDexProgress();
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

  getMyPrivilegeRank() {
    const r = Number(this.leaderboardMe?.rank ?? this.myServerRank);
    return Number.isFinite(r) && r >= 1 ? r : null;
  }

  getSavedCommentAuthor() {
    try {
      return localStorage.getItem(LS_COMMENT_AUTHOR) || this.leaderboardName || "";
    } catch {
      return this.leaderboardName || "";
    }
  }

  async fetchAuthorInbox() {
    if (IS_LOCAL_STATIC) return [];
    const name = this.getSavedCommentAuthor();
    try {
      const url = `/api/inbox?deviceId=${encodeURIComponent(this.deviceId)}&name=${encodeURIComponent(name)}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return [];
      const data = await res.json();
      const dismissed = new Set(safeReadJson(LS_DISMISSED_INBOX, []));
      const list = Array.isArray(data.messages) ? data.messages.filter((m) => !dismissed.has(m.id)) : [];
      this.authorInbox = list;
      return list;
    } catch {
      return [];
    }
  }

  async replyAuthorInbox(id, text) {
    const cleanText = String(text || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (cleanText.length < 2) return { ok: false, reason: "too_short" };
    const name = this.getSavedCommentAuthor();
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reply", id, text: cleanText, deviceId: this.deviceId, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, reason: data.error || "failed" };
      this.authorInbox = this.authorInbox.filter((m) => m.id !== id);
      return { ok: true };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async dismissAuthorInbox(id) {
    const dismissed = new Set(safeReadJson(LS_DISMISSED_INBOX, []));
    dismissed.add(id);
    safeWriteJson(LS_DISMISSED_INBOX, [...dismissed]);
    this.authorInbox = this.authorInbox.filter((m) => m.id !== id);
    if (IS_LOCAL_STATIC) return { ok: true };
    const name = this.getSavedCommentAuthor();
    try {
      await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dismiss", id, deviceId: this.deviceId, name }),
      });
    } catch {
      // ignore
    }
    return { ok: true };
  }

  /** 生成可保存分享的「NAI 生态观察员 · 破功图鉴纪念卡」PNG（榜前 10 自动解锁黑金尊享卡面） */
  exportCertificatePNG() {
    const W = 1080;
    const H = 680;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");

    const prog = this.getLaughProgress();
    const isComplete = prog.complete;
    const myRank = this.getMyPrivilegeRank();
    const isTop10 = Boolean(myRank && myRank <= 10);

    // 底色：榜前 10 享黑金尊享边框与质感卡面
    const bgGrad = g.createLinearGradient(0, 0, W, H);
    if (isTop10) {
      bgGrad.addColorStop(0, "#1D1712");
      bgGrad.addColorStop(0.5, "#15110E");
      bgGrad.addColorStop(1, "#261D13");
    } else if (isComplete) {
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
    g.strokeStyle = isTop10 ? "#E6B84D" : isComplete ? "#D49B26" : "rgba(116, 86, 52, 0.36)";
    g.lineWidth = isTop10 ? 5 : 4;
    g.strokeRect(26, 26, W - 52, H - 52);
    g.strokeStyle = isTop10 ? "rgba(244, 206, 114, 0.45)" : isComplete ? "rgba(212, 155, 38, 0.45)" : "rgba(116, 86, 52, 0.16)";
    g.lineWidth = 1.5;
    g.strokeRect(38, 38, W - 76, H - 76);

    // 顶部角标
    g.fillStyle = isTop10 ? "#F2CA66" : isComplete ? "#C88A16" : "#8D6D48";
    g.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    g.fillText(
      isTop10 ? `NAI WORLD · BLACK-GOLD HONORS · TOP ${myRank}` : "NAI WORLD · FIELD OBSERVER CERTIFICATE",
      68,
      92
    );

    // 主标题
    g.fillStyle = isTop10 ? "#FFF4D6" : "#3E2C1B";
    g.font = '800 42px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(
      isTop10
        ? myRank === 1
          ? "👑 NAI 全服第一首席观察员"
          : `🏅 NAI 荣誉榜前 ${myRank <= 3 ? "三" : "十"}观察员`
        : isComplete
          ? "🏆 NAI 首席生态全态观察员"
          : "📘 NAI 生态观察员 · 全态图鉴",
      68,
      148
    );

    // 副标题
    g.fillStyle = isTop10 ? "#D9C398" : "#7D664E";
    g.font = '500 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(
      isComplete
        ? `已集齐全部 ${prog.total} 个物种、共 ${prog.totalStates} 种微缩生态互动姿态！`
        : `已完整点亮 ${prog.unlocked} / ${prog.total} 个物种图鉴（已探索 ${prog.unlockedStates}/${prog.totalStates} 种生态姿态）`,
      68,
      188
    );

    // 右上角进度/排名印章
    g.save();
    g.translate(W - 150, 128);
    g.rotate(-0.1);
    g.beginPath();
    g.arc(0, 0, 58, 0, Math.PI * 2);
    g.fillStyle = isTop10 ? "rgba(234, 185, 56, 0.24)" : isComplete ? "rgba(234, 185, 56, 0.22)" : "rgba(116, 86, 52, 0.1)";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = isTop10 ? "#F2CA66" : isComplete ? "#D49B26" : "#8D6D48";
    g.stroke();
    g.textAlign = "center";
    g.fillStyle = isTop10 ? "#FFE294" : isComplete ? "#A87008" : "#5D4630";
    g.font = '800 30px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText(isTop10 ? `NO.${myRank}` : `${prog.unlocked}/${prog.total}`, 0, 8);
    g.font = '700 13px "PingFang SC", sans-serif';
    g.fillText(isTop10 ? "荣誉排名" : isComplete ? "全图鉴通关" : "已点亮物种", 0, 30);
    g.restore();

    // 图鉴印章卡片网格（自适应 SPECIES_CATALOG 数量，超过 8 只自动切换双排高可读排版）
    const count = SPECIES_CATALOG.length;
    const rows = count > 8 ? 2 : 1;
    const perRow = Math.ceil(count / rows);
    const gapX = rows === 2 ? 12 : 12;
    const gapY = 14;
    const cardW = Math.floor((W - 108 - gapX * (perRow - 1)) / perRow);
    const cardH = rows === 2 ? 104 : 190;
    const startY = rows === 2 ? 228 : 238;

    SPECIES_CATALOG.forEach((sp, i) => {
      const r = rows === 2 ? Math.floor(i / perRow) : 0;
      const cIdx = rows === 2 ? i % perRow : i;
      const colsInThisRow = rows === 2 && r === 1 ? count - perRow : perRow;
      const rowStartX = (W - (cardW * colsInThisRow + gapX * (colsInThisRow - 1))) / 2;
      const x = rowStartX + cIdx * (cardW + gapX);
      const y = startY + r * (cardH + gapY);
      const spProg = this.getSpeciesStateProgress(sp.id);
      const unlocked = spProg.mastered;

      g.save();
      g.beginPath();
      g.roundRect(x, y, cardW, cardH, rows === 2 ? 15 : 18);
      g.fillStyle = isTop10
        ? unlocked ? "rgba(255, 224, 146, 0.14)" : "rgba(255, 255, 255, 0.04)"
        : unlocked ? "#FFFFFF" : "rgba(116, 86, 52, 0.06)";
      g.fill();
      g.lineWidth = unlocked ? 2.5 : 1.5;
      g.strokeStyle = isTop10
        ? unlocked ? "#E6B84D" : "rgba(230, 184, 77, 0.22)"
        : unlocked ? "#E2AA2C" : "rgba(116, 86, 52, 0.2)";
      g.stroke();

      g.textAlign = "center";
      g.font = rows === 2 ? "30px serif" : "44px serif";
      g.globalAlpha = unlocked ? 1 : spProg.unlocked > 0 ? 0.62 : 0.28;
      g.fillText(unlocked || spProg.unlocked > 0 ? sp.emoji : "❔", x + cardW / 2, y + (rows === 2 ? 42 : 84));
      g.globalAlpha = 1;

      g.fillStyle = isTop10 ? (unlocked ? "#FFF4D6" : "#8F7D66") : (unlocked ? "#3E2C1B" : "#9C8A76");
      g.font = rows === 2 ? '700 15px "PingFang SC", sans-serif' : '700 19px "PingFang SC", sans-serif';
      g.fillText(sp.name, x + cardW / 2, y + (rows === 2 ? 70 : 128));

      g.fillStyle = isTop10 ? (unlocked ? "#F2CA66" : "#7B6B58") : (unlocked ? "#C88A16" : "#8F7B66");
      g.font = rows === 2 ? '600 11.5px "PingFang SC", sans-serif' : '600 13px "PingFang SC", sans-serif';
      g.fillText(unlocked ? "✓ 已点亮" : `${spProg.unlocked}/${spProg.total} 态`, x + cardW / 2, y + (rows === 2 ? 92 : 158));
      g.restore();
    });

    // 底部信息条
    g.strokeStyle = isTop10 ? "rgba(230, 184, 77, 0.28)" : "rgba(116, 86, 52, 0.2)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(68, 476);
    g.lineTo(W - 68, 476);
    g.stroke();

    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(
      now.getDate()
    ).padStart(2, "0")}`;

    g.fillStyle = isTop10 ? "#F5E4BF" : "#5B4631";
    g.font = '600 20px "PingFang SC", sans-serif';
    g.fillText(
      isTop10 && this.leaderboardName
        ? `观察员：${this.leaderboardName}  ·  全服第 ${myRank} 名`
        : `全网累计打开：${this.visits === null ? "—" : formatCount(this.visits)} 次`,
      68,
      530
    );

    g.fillStyle = isTop10 ? "#C9B189" : "#8C745B";
    g.font = '500 17px "PingFang SC", sans-serif';
    g.fillText(`颁发日期：${dateStr}  ·  下一只由你投票决定`, 68, 566);

    g.textAlign = "right";
    g.fillStyle = isTop10 ? "#FFE294" : "#3E2C1B";
    g.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText("nai-world.pages.dev", W - 68, 530);

    g.fillStyle = isTop10 ? "#C9B189" : "#8C745B";
    g.font = '500 16px "PingFang SC", sans-serif';
    g.fillText("NAI 生态观察箱 · 写实微缩奶系生物", W - 68, 566);

    const link = document.createElement("a");
    link.download = `nai-world-dex-${prog.unlocked}of${prog.total}-${Date.now()}.png`;
    link.href = c.toDataURL("image/png");
    link.click();
  }
}
