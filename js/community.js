import { BOARD_LIMIT, gameRanks, retainLeaders, pearlScore } from "./gameRanks.js";
/**
 * 全网实时统计（打开次数 / 单物种点赞 / 「下一只」投票）+ 7/7 破功图鉴与纪念卡生成
 * - 生产环境（Cloudflare Pages）自动连接 /api/*（Workers KV 实时持久化）
 * - 本地静态预览（localhost / 127.0.0.1）自动平滑降级到 localStorage，零 404 控制台噪音
 */

import { APP_VERSION, OCTOPUS_RELEASE_AT, REMAKE_RELEASE_AT, LIVE_HOST, RELEASE_ROUND, MAX_VOTES_PER_USER, PERMANENT_SURVEYS, SURVEY_RESPONSE_KEYS } from "./release.js?v=5.3.1";

export { APP_VERSION };
export const DOUYIN_URL = "https://v.douyin.com/FKZpMd31kTQ/";
export const XHS_URL = "https://xhslink.cn/o/4RsLpNlzUfh";
export const GITHUB_URL = "https://github.com/Maverick-666/nai-world";
export const LIVE_URL = "https://" + LIVE_HOST;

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
    releasedAt: REMAKE_RELEASE_AT,
    name: "奶蟹",
    en: "Nai-Crab",
    emoji: "🦀",
    habitat: "潮间带沙滩",
    hint: "摸蟹背、连戳钻沙、树枝拔河、潮汐寻宝与逗至破防",
    shareHook: "快来看这只会在海滩刨沙藏起来、还能拿小树枝真拔河的 3D 奶蟹 🦀",
    states: [
      { key: "pet", label: "揉背吐泡", clue: "按住轻抚蟹背让它眯眼吐泡泡" },
      { key: "burrow", label: "受惊钻沙", clue: "连续快戳背壳 4 次，看看它藏在哪儿" },
      { key: "pinch", label: "树枝拔河", clue: "把小树枝拖到钳口，等它夹稳" },
      { key: "pair", label: "双钳咔嚓", clue: "快速交替点左右钳，或用双指同时点两钳" },
      { key: "egg_shy", label: "别碰我的钳子", clue: "追着缩回去的钳子点，它会挡住脸偷看" },
      { key: "sandball", label: "搓沙球", clue: "点一下沙堆，等它搓出一颗圆球" },
      { key: "catch", label: "你推我接", clue: "轻点沙球传给它，等双钳接住" },
      { key: "egg_guard", label: "这是我的球", clue: "连续从钳前拿走两次沙球，再轻点传回" },
      { key: "rescue", label: "抢救沙球", clue: "把球留在浪边，看它抱住沙球退到干沙上" },
      { key: "shell", label: "晚霞扇贝", clue: "等海水退去，找找湿沙上的扇贝" },
      { key: "pearl", label: "月光珍珠", clue: "收到扇贝后，等下一次退潮再去左边礁岸" },
      { key: "star", label: "橘子海星", clue: "收到珍珠后，再去右边潮池找找" },
      { key: "prop", label: "巨浪海啸", clue: "夹稳树枝后轻轻来回拉，直到水位条蓄满" },
      { key: "laugh", label: "破防爆笑", clue: "在背壳中间快速来回搓一搓" },
    ],
  },
  {
    id: "bird",
    series: "nature",
    releasedAt: REMAKE_RELEASE_AT,
    name: "奶鸟",
    en: "Nai-Bird",
    emoji: "🐤",
    habitat: "苔光林间",
    hint: "轻抚奶鸟，长按林间带飞，沿溪流和倒木找树枝，回树洞搭一个小窝",
    shareHook: "陪奶鸟收集三件小宝贝，看看它最想送你哪一件 🐤",
    states: [
      { key: "pet", label: "奶黄蛋挞", clue: "按住脑袋慢慢揉一揉。" },
      { key: "peck", also: ["chase", "snatch"], label: "笃笃啄米", clue: "选小米撒在脚边，或往上拖，看它跳起来叼米。" },
      { key: "flap", label: "扑棱短翅", clue: "连点三下，看看小短翅能飞多高。" },
      { key: "prop", label: "林间合唱", clue: "吃下三粒小米后，再温柔地摸摸它。" },
      { key: "laugh", label: "破防爆笑", clue: "等它落稳，趁它还没忘再逗飞一次。" },
      { key: "hide", label: "眼尖的小家伙", clue: "选小米后点奶鸟，看准藏米的叶子，帮它找到点心。" },
      { key: "glow", also: ["blink", "itch"], label: "鼻尖上的星星", clue: "夜里点红蘑菇，试着把亮点带到嘴尖或翅膀上。" },
      { key: "palm", also: ["palmPet"], label: "手心里的小团子", clue: "再点一下选中的手掌，等它落稳，摸摸它的脑袋。" },
      { key: "bath", also: ["dry", "rainBath"], label: "溪流洗澡", clue: "点浅水，看它扑腾完跳回苔石甩甩水。下雨天也可以试试。" },
      { key: "nest", also: ["twig"], label: "树洞筑巢", clue: "从倒木、溪边和横枝各衔回一根树枝，搭好小窝。" },
      { key: "seek", label: "找到你啦", clue: "白天点倒木旁的红蘑菇，找到奶鸟后点一下它。" },
      { key: "reunion", label: "换我来找你", clue: "躲猫猫时多等一会儿，看看谁先忍不住。" },
      { key: "butterfly", also: ["blueHat", "blueKiss"], label: "追逐蝴蝶", clue: "拖动蓝蝶让它追，停在嘴尖或头顶看看。" },
      { key: "feather", label: "溪流漂来的白羽毛", clue: "把白羽毛铺进小窝。" },
      { key: "nut", also: ["hat"], label: "青苔里的橡果", clue: "点倒木下的草丛，看它拔掉果帽，再把橡果追回窝。" },
      { key: "gold", also: ["blind"], label: "从树冠飘下来的金叶", clue: "点飘落的金叶，等它甩开挡眼的叶子，叼回窝里。" },
      { key: "rainGold", label: "金叶小伞", clue: "金叶放好后，让它从横枝回窝躲雨。" },
      { key: "orbit", also: ["lamp"], label: "一窝星星", clue: "把萤火虫带回小窝。等它在金叶下睡着，看看叶子会不会亮。" },
      { key: "canopy", label: "掌心小伞", clue: "落雨时点手掌，等它钻进来。" },
      { key: "gift", label: "我的宝贝，分你一半", clue: "小窝里有三件宝贝时，留心它想对你说什么。" },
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
    releasedAt: "2026-12-19T18:00:00+08:00",
    name: "奶蝎",
    en: "Nai-Scorpion",
    emoji: "🦂",
    habitat: "赤晶沙谷",
    hint: "点沙地带路、挠肚子、照荧光，看看石穴里藏着什么",
    shareHook: "奶蝎从石穴出来，尾巴上勾着一件小工具。要不要去沙谷另一头找找它的用处？",
    states: [
      { key: "pet", label: "眯眼晒太阳", clue: "轻点奶蝎的肚子" },
      { key: "eat", label: "夹虫干饭", clue: "切面包虫投喂看它咔嚓吃掉" },
      { key: "uv", label: "赛博荧光", clue: "用 UV 紫外手电照亮全身荧光" },
      { key: "prop", label: "石穴诱蝎", clue: "线索：在石块边用空镊子惊走它藏进石底，洞口放 3 只以上面包虫诱出" },
      { key: "egg_crown", label: "赤晶王冠", clue: "从尾巴上取下小锤，敲左侧晶簇，把迷你水晶戴到奶蝎头上" },
    ],
  },
  {
    id: "mouse",
    series: "nature",
    releasedAt: "2026-12-19T18:00:00+08:00",
    name: "奶鼠",
    en: "Nai-Mouse",
    emoji: "🐭",
    habitat: "暖阳厨房",
    hint: "揉肚子、摇铃铛、举高奶酪，留意洞口的小眼睛",
    shareHook: "在暖阳厨房里摇一下铃铛，奶鼠躲回洞里还会偷偷看你。",
    states: [
      { key: "pet", label: "轻抚卖萌", clue: "按住轻抚圆耳朵看它眯眼蹭手" },
      { key: "eat", label: "偷啃奶酪", clue: "切大奶酪放在木桌上引它啃食" },
      { key: "hide", label: "铃铛惊逃", clue: "切猫铃铛晃响吓得它钻回鼠洞" },
      { key: "prop", label: "午夜米其林", clue: "线索：切到月光夜色不吓唬它，让它安心吃满 2 块奶酪" },
      { key: "egg_leap", label: "跃起抢食", clue: "按住奶酪举高，等奶鼠跳起来接住" },
      { key: "yard_normal", label: "庭院逃脱 · 普通胜利", clue: "在庭院普通模式操控奶鼠收齐五片奶酪，逃回家" },
      { key: "yard_hard", label: "庭院逃脱 · 困难胜利", clue: "在庭院困难模式操控奶鼠收齐五片奶酪，逃回家" },
      { key: "duo", label: "猫鼠大追捕", clue: "从奶猫阳光房出发，完成一场庭院追捕" },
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
    releasedAt: "2026-12-19T18:00:00+08:00",
    name: "奶猫",
    en: "Nai-Cat",
    emoji: "🐱",
    habitat: "午后阳光房",
    hint: "摸肚子、逗猫、钻纸箱，带着红点去探索阳光房",
    shareHook: "奶猫会追着红点爬上猫爬架，纸箱旁的毛线球也逃不掉。",
    states: [
      { key: "pet", label: "呼噜露肚", clue: "轻抚脑袋打呼噜或翻肚皮卖萌" },
      { key: "box", label: "纸箱探头", clue: "点击右侧敞开快递纸箱钻洞露头" },
      { key: "pounce", label: "猛虎扑跃", clue: "用羽毛逗猫棒或红点激光逗它飞扑" },
      { key: "yard_normal", label: "庭院追捕 · 普通胜利", clue: "在庭院普通模式操控奶猫抓住奶鼠" },
      { key: "yard_hard", label: "庭院追捕 · 困难胜利", clue: "在庭院困难模式操控奶猫抓住奶鼠" },
      { key: "duo_laugh", label: "猫鼠大追捕", clue: "用红点引奶猫靠近探头的奶鼠，跟到厨房，再跑完庭院追捕" },
    ],
  },
  {
    id: "dog",
    series: "nature",
    releasedAt: "2026-12-19T18:00:00+08:00",
    name: "奶狗",
    en: "Nai-Dog",
    emoji: "🐶",
    habitat: "阳光庭院",
    hint: "点地奔跑、叼回飞盘、啃骨头和钻小屋",
    shareHook: "奶狗把飞盘叼回来放到你面前了。这次真扔还是假扔？",
    states: [
      { key: "pet", label: "乖乖坐好", clue: "点一下奶狗，摸摸它的头" },
      { key: "frisbee", label: "飞盘回衔", clue: "轻点草地扔飞盘，等它叼回来放到你面前" },
      { key: "bone", label: "抱骨狂啃", clue: "切大骨头投喂草坪趴地咔嚓狂啃" },
      { key: "house", label: "狗屋探头", clue: "点击右侧小红顶木狗屋钻洞探头" },
      { key: "prop", label: "金牌飞盘王", clue: "线索：认真陪它连续完成 3 次飞盘接回交还（别假扔！）" },
      { key: "egg_fake", label: "假扔识破", clue: "选飞盘，按住半秒再松手，连续假扔三次" },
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
    releasedAt: "2026-12-19T18:00:00+08:00",
    name: "奶龟",
    en: "Nai-Tortoise",
    emoji: "🐢",
    habitat: "晴溪浅滩",
    hint: "摸肚子、啃生菜，拉住奶龟打水漂，看看水花惊动了谁",
    shareHook: "我用奶龟打了个水漂，竟然引来了一场龟兔赛跑！",
    states: [
      { key: "pet", label: "直立揣肚", clue: "用手掌温柔轻抚圆头/龟壳看它站起揣肚皮" },
      { key: "shell", label: "缩壳弹弹", clue: "连戳两下缩壳，或往后拉，松手打水漂" },
      { key: "eat", label: "慢悠啃菜", clue: "切脆嫩生菜叶投喂，看它伸脖子咔嚓啃菜" },
      { key: "race_first", label: "龟兔赛跑 · 第一天胜利", clue: "趁奶兔打盹，抢先冲过第一天的终点" },
      { key: "race_second", label: "龟兔赛跑 · 第二天胜利", clue: "首胜后回到浅溪，点奶兔头上的红叹号，赢下复赛" },
      { key: "duo_race", label: "龟兔赛跑 · 逆向破局", clue: "用三连漂引来奶兔，瞄准前爪。首胜后回溪边点红叹号，在复赛开头试试反方向。" },
      { key: "egg_flip", label: "四脚朝天", clue: "快速连戳四下，再点一下帮奶龟翻身" },
    ],
  },
  {
    id: "egg",
    series: "nature",
    releasedAt: REMAKE_RELEASE_AT,
    name: "奶蛋",
    avatar: "assets/images/egg-remake4.webp",
    en: "Nai-Egg",
    emoji: "🥚",
    habitat: "暖阳干草鸡窝",
    hint: "捏一捏、牵手、不倒翁、羽毛挠痒、举牌答题和梦里的小夜灯",
    shareHook: "全馆最治愈 NO.13 🥚 奶蛋上线！窝在暖阳干草里 QQ 弹弹随便捏，还能输入问题让它举 ✅/❌ 帮你做决定 🥚✨",
    states: [
      { key: "squish", label: "果冻捏捏", clue: "按住轻压或左右拉扯，感受 QQ 弹弹硅胶果冻回弹" },
      { key: "oracle", label: "问问奶蛋", clue: "切到提问模式输入你的小问题，看它歪头思考后举 ✅ 或 ❌" },
      { key: "cry", label: "委屈哭哭", clue: "清醒时在肚子上连续快戳六下，看它委屈地掉眼泪" },
      { key: "sneeze", label: "阿嚏！", clue: "把草窝右边的白羽毛拖到奶蛋鼻尖，轻轻停一会儿" },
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
    releasedAt: "2026-12-15T17:26:00+08:00",
    name: "奶茶包",
    en: "Nai-Teabag",
    emoji: "🧋",
    habitat: "晴雨茶室",
    avatar: "assets/images/teabag-idle.webp",
    hint: "怕下水，泡舒服了又舍不得上岸。轻点茶罐打个招呼。原型图取自小红书「奶mo大王」。",
    shareHook: "叫它下水它躲，泡舒服了又不肯走。到底谁泡谁？",
    states: [
      { key: "drop", label: "初见端倪", clue: "点两次桌边的茶罐，或直接把奶茶包拖进水里" },
      { key: "steep", label: "茶香四溢", clue: "轻点杯中奶茶包四次，或捏着它来回晃动，泡出琥珀茶色" },
      { key: "doze", label: "再泡五分钟", clue: "泡好茶后，放下手，让它安静地漂一会儿" },
      { key: "puff", label: "鼓起腮帮子", clue: "等水变成琥珀色，按住它的肚子，看看茶汁从哪儿冒出来" },
      { key: "guard", label: "不给捏了", clue: "松开它的肚子，趁它还记得，马上再捏一次" },
      { key: "dizzy", label: "天旋地转", clue: "茶泡好后，点一下金茶匙，等漩涡慢下来" },
      { key: "egg_tug", label: "到底谁泡谁", clue: "泡好茶，连拉三次左边的黄茶签。这次轮到你的手下水了！" },
      { key: "egg_drink", label: "逃离虎口", clue: "点一下玻璃杯右侧的杯柄，看看谁先跳出来" },
      { key: "abandoned", label: "被抛弃了", clue: "茶包跳出摔趴在木桌上后，用手掌把它快速划出屏幕" },
      { key: "comeback", label: "重返战场", clue: "甩飞后点杯子喝光茶，选热水壶给空杯加水，再请它入杯" },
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
  {
    id: "fox", series: "nature", releasedAt: "2026-12-13T23:41:10+08:00",
    name: "奶狐狸", en: "Nai-Fox", emoji: "🦊",
    habitat: "落日秋林", avatar: "assets/images/fox-idle.webp",
    hint: "左右拖动空地，跟着白尾尖去林子里看看。",
    shareHook: "明明是我在观察奶狐狸，它怎么也在偷偷观察我？",
    states: [
      { key: "pet", label: "摸摸脑袋", clue: "摸一下两耳之间" },
      { key: "belly", label: "爪下留情", clue: "轻戳奶黄色的小肚皮" },
      { key: "tail", label: "尾巴归我", clue: "轻轻碰一下白尾尖" },
      { key: "feed", label: "来一口", clue: "把鸡腿放在草地上，等它叼起来" },
      { key: "peek", label: "溪边探头", clue: "去林间浅溪点一下水面" },
      { key: "catch", label: "一扑即中", clue: "握住枫叶，等它扑过来" },
      { key: "miss", label: "扑了个空", clue: "扑过来的时候把枫叶抽走" },
      { key: "egg_stash", label: "到底谁是狐狸？", clue: "它藏了一个小秘密。" },
      { key: "egg_hide", label: "你看不见我", clue: "这片林子可真适合玩捉迷藏。" },
      { key: "egg_first", label: "你偷看了吧！", clue: "一次机会就够了。" },
      { key: "egg_snatch", label: "胆大包天", clue: "它看上的可不止这一口。" },
    ],
  },
  {
    id: "octopus", series: "nature", releasedAt: OCTOPUS_RELEASE_AT,
    name: "奶章鱼", en: "Nai-Octopus", emoji: "🐙",
    habitat: "珊瑚浅湾", avatar: "assets/images/loading-v51/octopus.webp",
    hint: "点粉色贝壳里的珍珠，拖动海水去找陶罐和拱门。",
    shareHook: "奶章鱼朝我喷了满屏墨水，你能找出它藏在哪儿吗？",
    states: [
      { key: "jar", label: "罐子里有人", clue: "往左滑到陶罐旁，点一下罐口" },
      { key: "arch", label: "穿过珊瑚门", clue: "去右边，点珊瑚拱门下的蓝色开口" },
      { key: "pearl", label: "双腕还珠", clue: "拿到珍珠后，再点它或贝壳" },
      { key: "catch", label: "接不住啦", clue: "还珠后再点贝壳，在挑战里接住一颗并送回去" },
      { key: "egg_home", label: "椰壳搬家", clue: "浅湾两端各有半个家。" },
      { key: "egg_hide", label: "我明明藏好了", clue: "墨水散开后，沙地上多了什么？" },
    ],
  },
];

// 存档保留具体动作，图鉴按同一次互动归组。撞掉果帽不等于已把橡果带回窝。
const birdEntries = new Map(SPECIES_CATALOG.find(s => s.id === "bird").states
  .flatMap(({ key, also = [] }) => also.map(action => [action, key])));

// 旧版的日常互动只随存档保留，不再计入图鉴。
const retiredBirdActions = new Set("tilt sleep fly soar hop nap peek dreamPet dreamPoke decorate set follow steps dizzy company mushroom shake".split(" "));

function dexEntryKey(id, action) {
  if (id !== "bird") return action;
  return retiredBirdActions.has(action) ? null : birdEntries.get(action) ?? action;
}

export function isSavedState(species, key) {
  if (typeof key !== "string") return false;
  const entry = dexEntryKey(species.id, key);
  return entry === null || species.states.some(st => st.key === entry);
}

export function dexEntries(id, actions) {
  return new Set(Array.from(actions, key => dexEntryKey(id, key)).filter(Boolean));
}

export const NEXT_CANDIDATES = [
  { id: "pufferfish", name: "奶河豚", emoji: "🐡", vibe: "圆滚带刺 · 遇吓秒鼓大刺球" },
  { id: "sigma", name: "西格玛奶蛙", emoji: "🐸", vibe: "眼神一斜 · 谁也不服" },
  { id: "pig", name: "奶猪", emoji: "🐷", vibe: "泥潭打滚 · 拱松露吹泥泡" },
  { id: "horse", name: "奶马", emoji: "🐴", vibe: "迎风小跑 · 在草坡上打个滚" },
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
  "octopus:egg_home": { riddle: "看过一半椰壳，再点一次。带着它去浅湾另一头找另一半。" },
  "octopus:egg_hide": { riddle: "连点四下脑袋，试几次，直到它朝你喷墨。擦开墨水，沿海床找那双眼睛。" },
  "egg:duo_catch": { isCross: true, riddle: "到奶鸡的院子玩接蛋牧场，接完第五关，两个草窝都会亮起来。", jumpSpecies: "chicken", jumpLabel: "去奶鸡的院子 →" },
  "chicken:duo_catch": { isCross: true, riddle: "睡着的那一位，会不会听见木门外的小动静？" },
  "chicken:egg_catch_master": { riddle: "在「接蛋牧场」小游戏里，第 5 关通关且本关掉落的每一颗奶蛋都稳稳接住、一颗不漏（漏了可点右上角重开本关）。" },
  "chicken:egg_clean_catch": { riddle: "在「接蛋牧场」小游戏里，从第 1 关一路通关到第 5 关，全程躲开所有「奶屎」、一坨都不接进草窝。" },
  "chicken:egg_wake": { riddle: "太阳还没动，是谁先把睡觉的它叫醒了？" },
  "crab:egg_shy": { riddle: "连点同一只钳子三下，跟着缩回去的钳子点一下，等它挪开再追一下。" },
  "crab:egg_guard": { riddle: "趁它接住球时横着取走，十五秒内取两次，再把球传回来。" },
  "crab:prop": {
    riddle: "等它夹住小树枝，轻轻来回拔河约三秒。留意水位条，猛拉会滑脱哦。",
  },
  "crab:laugh": {
    riddle: "按住背壳，左右越过中线快速来回搓两三秒，看看它能忍多久。",
  },
  "bird:prop": {
    riddle: "喂它吃下三粒金黄的小米，再轻轻揉揉小脑袋，听听林间的回应…",
  },
  "bird:laugh": {
    riddle: "把小米举高逗它蹦起来，等它站稳，再趁它没忘时逗飞一次…",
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
    riddle: "去奶龟的晴溪浅滩连漂三次落水。草丛里探出长耳朵后，试试把金圈对准它的前爪。",
    jumpSpecies: "turtle",
    jumpLabel: "去 🐢 奶龟溪石探索 →",
  },
  "scorpion:prop": {
    riddle: "大漠右侧藏着一块天然大石穴——用空镊子把它吓进石头底后，洞口得摆上足够丰盛的虫宴才请得动它…",
  },
  "scorpion:egg_crown": {
    riddle: "从石穴引它出来后，看看尾巴上有没有能敲开左侧晶簇的小工具。",
  },
  "mouse:prop": {
    riddle: "切到 🌙 月光夜色，收起吓人的铃铛，安心请它享用两顿奶酪大餐试试看…",
  },
  "mouse:egg_leap": {
    riddle: "举着奶酪别松手，看看奶鼠能跳多高。",
  },
  "mouse:duo": {
    isCross: true,
    crossTitle: "跨图隐藏剧场（奶猫 × 奶鼠）",
    riddle: "切去奶猫的阳光房，看看纸箱右边的墙角，试着用红点照一下。",
    jumpSpecies: "cat",
    jumpLabel: "去 🐱 奶猫阳光房探索 →",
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
    riddle: "玩激光笔时看看纸箱右边，把奶猫引到奶鼠身边。",
  },
  "dog:prop": {
    riddle: "认真扔三次飞盘，每次都等奶狗叼回来放下。中途别假扔。",
  },
  "dog:egg_fake": {
    riddle: "按住飞盘半秒后松手，连骗它三次，看看它还信不信你。",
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
    riddle: "打出三连漂落水，下一投瞄准岸边的前爪。首胜后回到溪边，点奶兔头上的红色感叹号。复赛刚起跑时，按住奶龟往相反方向划，别急着松手。",
  },
  "turtle:egg_flip": {
    riddle: "四只小脚都朝着天，要一口气轻戳几下呢？",
  },
  "egg:egg_comfort": {
    riddle: "如果一不小心把它戳委屈掉眼泪了，别急着走开——像安慰小朋友那样轻轻抚摸它试试…",
  },
  "egg:egg_nightlight": {
    riddle: "切到夜晚，轻拍头顶，看看第三档会发生什么。",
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
  "fox:egg_stash": { riddle: "让它多叼几次鸡腿。它回头张望时，试着划开画面，过会儿再循着脚印找。" },
  "fox:egg_hide": { riddle: "连续让它扑空，再去翻一翻林子里的落叶堆。它可不只躲一次。" },
  "fox:egg_first": { riddle: "第三回捉迷藏，别急着掀开第一堆落叶。你能一次猜中吗？" },
  "fox:egg_snatch": { riddle: "多喂几次鸡腿，追上那条白尾巴，趁它歇脚时伸手取回。" },
  "panda:egg_keeper": { riddle: "它抱着树干往下看。别碰它，试着在树下伸出手。" },
  "panda:egg_oops": { riddle: "它在树上犹豫的时候，小屁股可经不住接连几下轻戳。" },
  "lamp:egg_nightmare": { riddle: "夜深以后，灯罩还是经不起连拍。要是整间屋子都停了电，谁来照亮桌角？" },
  "lamp:egg_flawless": { riddle: "暗处有眼睛。回到亮光里时，你还能带回出发时的每一格电吗？" },
  "lamp:egg_nightlight": { riddle: "切到夜晚，灯还亮着就轻点灯罩关灯。按住肚皮至少三秒再松手，别把它提起来哦。" },
  "teabag:egg_tug": { riddle: "茶色渐浓，杯沿垂着一张黄纸签。它不肯出来，多拉几回，你还拉得动吗？" },
  "teabag:egg_drink": {
    riddle: "茶包泡得正舒服。假如你想端起杯子喝一口，手会伸向哪里？",
  },
};

export const SURVEY_CHOICES = ["naiwa", "friend", "xhs", "douyin", "channels", "other"];

const LS_LOCAL_STATS = "nai_world_local_stats_v1";
const LS_LOCAL_COMMENTS = "nai_world_local_comments_v1";
const LS_LOCAL_SURVEY = "nai_world_local_channel_survey_v1";
const LS_LOCAL_BOOKMARK_PROMPT = "nai_world_local_bookmark_prompt_v1";
const LS_LOCAL_CLUE_STATS = "nai_world_local_clue_stats_v1";
const LS_SCRATCHED_CLUES = "nai_world_scratched_clues_v1";
const LS_LOCAL_LB = "nai_world_local_lb_v1";
const LS_PEARL_BEST = "nai:octopus:best:v1";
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
const LS_PUZZLE_FIRST_REWARD = "nai_world_puzzle_first_reward_v1";
const CLUE_RECOVERY_BONUS = RELEASE_ROUND === "3.0" ? 2 : 0;
const LS_LIKED_COMMENTS = "nai_world_liked_comments_v1";
const LS_COMMENT_AUTHOR = "nai_world_comment_author_v1";
const LS_DISMISSED_INBOX = "nai_world_dismissed_inbox_v1";
const LS_LAUGH_DEX = "nai_world_laugh_dex_v1";
const LS_STATE_DEX = "nai_world_state_dex_v2";
// V5.2.0 的旧标签会同时重写主档和第一份备份，过滤掉它不认识的新图鉴。
const LS_DEX_LEGACY = "nai_world_state_dex_backup_v1";
const LS_DEX_BACKUP = "nai_world_state_dex_backup_v2";
const LS_FAVORITES = "nai:favorites:v1";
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
  // 老榜只存总数。排序和展示按当前图鉴上限计算，原始历史分数留存。
  const limit = SPECIES_CATALOG.reduce((sum, sp) => sum + sp.states.length, 0);
  const count = row => Math.min(limit, Number(row.unlockedStates) || 0);
  const sorted = [...rawList].sort((a, b) => {
    const diff = (b.finds || 0) - (a.finds || 0);
    if (diff) return diff;
    const stDiff = count(b) - count(a);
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
    const st = count(cur);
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
      pearlBestScore: pearlScore(cur.pearlBestScore),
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
    const favorites = safeReadJson(LS_FAVORITES, []);
    this.favorites = new Set(Array.isArray(favorites) ? favorites : []);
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
    this.knownBrowser = Boolean(localStorage.getItem(LS_DEVICE_ID));
    this.deviceId = getOrCreateDeviceId();
    this.finds = {};
    for (const id of ["01", "02", "03"]) {
      const key = "nai_observation_" + id + "_" + this.deviceId;
      this.finds[id] = { key, data:safeReadJson(key, {}) };
    }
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
    this.gameEntries = [];
    this.pearlBestScore = 0;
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
    // 旧爆笑留在原有历史记录里，不能替代新版王冠、跳接和假扔。
    for (const id of ["scorpion", "mouse", "dog"]) {
      const old = savedStateDex?.[id];
      if (Array.isArray(old) && old.includes("laugh") && !this.laughDex.has(id)) {
        this.laughDex.add(id);
        safeWriteJson(LS_LAUGH_DEX, Array.from(this.laughDex));
      }
    }
    this.stateDex = {};
    for (const sp of SPECIES_CATALOG) {
      const arr = Array.isArray(savedStateDex?.[sp.id]) ? savedStateDex[sp.id] : [];
      // 自动剔除已废弃/改版的旧图鉴键，确保新增或改版的图鉴默认均为未达成
      const set = new Set(arr.filter((k) => isSavedState(sp, k)));
      // 兼容老玩家 v1 破功记录：仅当该物种仍包含 "laugh" 键时才同步
      if (this.laughDex.has(sp.id) && isSavedState(sp, "laugh")) set.add("laugh");
      // 旧翻壳记录继承到同一动作，新翻壳不再记为大笑。
      if (sp.id === "turtle" && (arr.includes("laugh") || this.laughDex.has(sp.id))) set.add("egg_flip");
      this.stateDex[sp.id] = set;
    }
    // 旧版的逆向通关需要连赢两天。庭院旧记录只有参与信息，无法推断角色和胜负。
    const race = safeReadJson("nai_world_turtle_race_prog_v1", null);
    const wonRematch = race?.day2Won || this.stateDex.turtle.has("duo_race") || this.stateDex.rabbit.has("duo_race");
    const oldTurtleCount = this.stateDex.turtle.size;
    if (race?.day1Won || wonRematch) this.stateDex.turtle.add("race_first");
    if (wonRematch) this.stateDex.turtle.add("race_second");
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
    if (!didMigV23 || !didMigV243 || !didMigV250 || !didMigV261 || this.stateDex.turtle.size !== oldTurtleCount) {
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

    const LS_DEX_MIG_V32_ELEPHANT = "nai_world_dex_mig_v3_2_elephant";
    const chickenMigration = "nai_world_dex_mig_v3_0_chicken";
    try {
      if (!localStorage.getItem(chickenMigration)) {
        // 新版存档偶尔只恢复图鉴，已通过后续版本迁移的记录无须再次重置。
        if (!localStorage.getItem(LS_DEX_MIG_V32_ELEPHANT) && !Array.isArray(savedStateDex?.octopus)) {
          this.stateDex.chicken.delete("andy");
          this.stateDex.chicken.delete("duo_catch");
          this.stateDex.egg.delete("duo_catch");
        }
        safeWriteJson(LS_STATE_DEX, Object.fromEntries(
          Object.entries(this.stateDex).map(([id, states]) => [id, [...states]])
        ));
        localStorage.setItem(chickenMigration, "1");
      }
    } catch {
      // ignore storage errors
    }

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

    this._mergeDex(safeReadJson(LS_DEX_LEGACY, {}));
    this._mergeDex(safeReadJson(LS_DEX_BACKUP, {}));
    // 旧版通关分两次落盘。两次写入之间关页，也要能恢复另一侧的同一项联动。
    if (this.stateDex.chicken.has("duo_catch") || this.stateDex.egg.has("duo_catch")) {
      this.stateDex.chicken.add("duo_catch");
      this.stateDex.egg.add("duo_catch");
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
      const statsPromise = fetch(`/api/stats?view=home&deviceId=${encodeURIComponent(this.deviceId)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      let visitPromise = Promise.resolve(null);
      if (!alreadyCounted) {
        try {
          sessionStorage.setItem(SS_VISIT_SENT, "1");
        } catch {
          // ignore
        }
        visitPromise = fetch("/api/visit", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceId: this.deviceId }),
        })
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
  getDisplayOrder(last = "") {
    let base = [...this.hourlyOrder];
    if (IS_LOCAL_STATIC) {
      const hasAnyLike = SPECIES_CATALOG.some((s) => (this.likes[s.id] || 0) > 0);
      if (hasAnyLike) {
        base.sort((a, b) => (this.likes[b] || 0) - (this.likes[a] || 0));
      }
    }
    // 收藏、上新、其余分层。上次访问只在同层优先，不改变分享直达的目标。
    const tier = id => this.favorites.has(id) ? 0 :
      isSpeciesNew(SPECIES_CATALOG.find(s => s.id === id)) ? 1 : 2;
    return base.sort((a,b) => tier(a)-tier(b) || Number(b===last)-Number(a===last));
  }

  toggleFavorite(id) {
    if (!this.favorites.delete(id)) this.favorites.add(id);
    safeWriteJson(LS_FAVORITES, [...this.favorites]);
  }

  async refreshStats(totals = true) {
    if (IS_LOCAL_STATIC) {
      this._emit();
      return;
    }
    try {
      const res = await fetch(`/api/stats?${totals ? "" : "view=home&"}deviceId=${encodeURIComponent(this.deviceId)}`, { cache: "no-store" });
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
    if (SPECIES_CATALOG.some(sp => sp.name === name)) return { ok: false, reason: "graduated" };
    const matched = NEXT_CANDIDATES.find((c) => c.name === name);
    if (matched) {
      const res = await this.voteNext(matched.id);
      return { ...res, name: matched.name, mergedCandidate: matched.id };
    }
    return this.submitBallot("nominate", { name });
  }

  async submitBallot(endpoint, { candidate, name }) {
    if (this.votePending) return { ok: false, reason: "pending" };
    const choiceName = name ?? NEXT_CANDIDATES.find(c => c.id === candidate)?.name;
    if (this.userVotes.has(candidate) || this.userNominations.has(choiceName)) return { ok: false, reason: "already", name };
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
  async postComment({ author, text, species, isPrivate = false, parentId }) {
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

    if (parentId) {
      const parent = this.comments.find(c => c.id === parentId);
      if (!parent) return { ok: false, reason: "not_found" };
      let reply;
      if (IS_LOCAL_STATIC) {
        reply = { id: "local-" + now, text: cleanText, author: cleanAuthor, createdAt: now };
      } else {
        try {
          const res = await fetch("/api/comments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "reply", id: parentId, author: cleanAuthor, text: cleanText }),
          });
          const data = await res.json();
          if (!res.ok || !data.reply) return { ok: false, reason: data.error || "failed" };
          reply = data.reply;
        } catch {
          return { ok: false, reason: "network" };
        }
      }
      this.lastCommentAt = now;
      const thread = this.comments.find(c => c.id === parentId);
      if (thread && !thread.replies?.some(r => r.id === reply.id)) (thread.replies ??= []).push(reply);
      if (IS_LOCAL_STATIC) safeWriteJson(LS_LOCAL_COMMENTS, this.comments);
      return { ok: true };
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

  getSurveyProgress(returning = false) {
    const current = [...PERMANENT_SURVEYS, "performance_v51", "laugh_v5"];
    if (returning) current.push("return_v51");
    const completed = current.filter((id) => {
      try { return Boolean(localStorage.getItem(SURVEY_RESPONSE_KEYS[id])); } catch { return false; }
    }).length;
    return { completed, total: current.length };
  }

  getReferralClueBonus() {
    return Math.min(2, Number(this.referralBonus.inviterBonus) || 0) + Number(Boolean(this.referralBonus.claimerBonus));
  }

  hasPuzzleFirstReward() {
    try { return localStorage.getItem(LS_PUZZLE_FIRST_REWARD) === "1"; } catch { return false; }
  }

  claimPuzzleFirstReward() {
    if (this.hasPuzzleFirstReward()) return false;
    try {
      localStorage.setItem(LS_PUZZLE_FIRST_REWARD, "1");
      return true;
    } catch {
      return false;
    }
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
    const legacySurveyBonus = ["source", "device", "content_dir", "difficulty_v3"].every((id) => {
      try { return Boolean(localStorage.getItem(SURVEY_RESPONSE_KEYS[id])); } catch { return false; }
    });
    const allowance = 4 + CLUE_RECOVERY_BONUS + Number(legacySurveyBonus) + this.getReferralClueBonus() + Number(this.hasPuzzleFirstReward());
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

  get hasFind() { return Boolean(this.finds["01"].data.found); }
  get hasFoxFind() { return Boolean(this.finds["02"].data.found); }

  get hasCatFind() { return Boolean(this.finds["03"].data.found); }

  async syncObservation(unlock = false, id = "01") {
    const find = this.finds[id];
    const obs = find.data;
    const retry = delay => {
      clearTimeout(find.timer);
      find.timer = setTimeout(() => {
        find.timer = null;
        this.syncObservation(false, id);
      }, delay);
    };
    if (unlock) {
      obs.found = true;
      safeWriteJson(find.key, obs);
      this._emit();
    }
    if (obs.synced || find.sending) return;
    find.sending = true;
    try {
      if (!IS_LOCAL_STATIC && !obs.confirmed) {
        const send = async action => {
          const res = await fetch("/api/discovery", {
            method: "POST", headers: {"Content-Type":"application/json"},
            body: JSON.stringify({ deviceId:this.deviceId, action, id, ticket:obs.ticket })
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
          if (data.wait) retry(data.wait + 150);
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
      safeWriteJson(find.key, obs);
      find.sending = false;
      if (obs.found && !obs.synced && !find.timer) retry(30000);
    }
  }

  hasJoinedLeaderboard() {
    return Boolean(this.leaderboardName);
  }

  boardRows(board) {
    if (board === "dex") return this.leaderboard;
    return gameRanks([...this.leaderboard, ...this.gameEntries], board === "pearl" ? "pearlBestScore" : "snakeBestScore");
  }

  getPearlBestScore() {
    try {
      this.pearlBestScore = Math.max(this.pearlBestScore, pearlScore(Number(localStorage.getItem(LS_PEARL_BEST))));
    } catch {}
    return this.pearlBestScore;
  }

  recordPearlScore(score) {
    if (pearlScore(score) <= this.getPearlBestScore()) return this.pearlBestScore;
    this.pearlBestScore = score;
    try { localStorage.setItem(LS_PEARL_BEST, String(score)); } catch {}
    this._emit();
    this._scheduleLeaderboardAutoSync();
    return score;
  }

  _setBoards(entries, gameEntries) {
    this.leaderboard = entries;
    this.gameEntries = gameEntries;
    this.leaderboardMe = entries.find(row => row.isSelf) || null;
    const mine = this.leaderboardMe || gameEntries.find(row => row.isSelf);
    if (pearlScore(mine?.pearlBestScore) > this.getPearlBestScore()) {
      this.pearlBestScore = mine.pearlBestScore;
      try { localStorage.setItem(LS_PEARL_BEST, String(this.pearlBestScore)); } catch {}
    }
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
      this.getPearlBestScore() > (Number(this._lbLastSynced.pearlBestScore) || 0) ||
      snakeBest > (Number(this._lbLastSynced.snakeBestScore) || 0)
    );
  }

  _markLeaderboardSynced(name, unlockedSpecies, unlockedStates, snakeBestScore = 0, pearlBestScore = 0) {
    this._lbLastSynced = {
      deviceId: this.deviceId,
      name,
      unlockedSpecies: Number(unlockedSpecies) || 0,
      unlockedStates: Number(unlockedStates) || 0,
      snakeBestScore: Number(snakeBestScore) || 0,
      pearlBestScore: pearlScore(pearlBestScore),
    };
    safeWriteJson(LS_LB_SYNCED, this._lbLastSynced);
  }

  /** 图鉴榜和小游戏榜共用一次读取。 */
  async fetchLeaderboard() {
    if (IS_LOCAL_STATIC) {
      const raw = safeReadJson(LS_LOCAL_LB, []);
      const list = Array.isArray(raw) ? raw : [];
      const { ranked } = buildLocalRankedLeaderboard(list, this.deviceId);
      this._setBoards(ranked.slice(0, BOARD_LIMIT), ranked.slice(BOARD_LIMIT));
      if (this.leaderboardMe && this.leaderboardMe.name) {
        this.snakeBestScore = Math.max(this.snakeBestScore, Number(this.leaderboardMe.snakeBestScore) || 0);
        this._markLeaderboardSynced(
          this.leaderboardMe.name,
          this.leaderboardMe.unlockedSpecies,
          this.leaderboardMe.unlockedStates,
          this.leaderboardMe.snakeBestScore || 0,
          this.leaderboardMe.pearlBestScore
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
          this._setBoards(data.entries, data.gameEntries || []);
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
              this.leaderboardMe.snakeBestScore || 0,
              this.leaderboardMe.pearlBestScore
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

  /** 首次主动登记上榜、修改昵称，或后续自动同步最新战绩与小游戏最高分（最多 8 字） */
  async submitLeaderboard(rawName, { silent = false, keepalive = false } = {}) {
    const name = sanitizeLeaderboardName(rawName);
    if (!name) return { ok: false, reason: "empty" };
    if (/(https?:\/\/|www\.|\.com\b|\.cn\b|\.net\b|加微信|vx[:：]|v信|代购|刷单|兼职|博彩)/i.test(name)) {
      return { ok: false, reason: "spam" };
    }

    const prog = this.getDexProgress();
    const snakeBest = this.getSnakeBestScore();
    const pearlBest = this.getPearlBestScore();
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
          pearlBestScore: Math.max(pearlScore(prev.pearlBestScore), pearlBest),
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
          pearlBestScore: pearlBest,
          achievedAt: now,
          updatedAt: now,
        });
      }
      const finds = Object.values(this.finds).filter(find => find.data.found).length;
      if (finds) list.find(r => r.deviceId === this.deviceId).finds = finds;
      const { sorted, ranked } = buildLocalRankedLeaderboard(list, this.deviceId);
      safeWriteJson(LS_LOCAL_LB, retainLeaders(sorted));
      this._setBoards(ranked.slice(0, BOARD_LIMIT), ranked.slice(BOARD_LIMIT));
      this.snakeBestScore = Math.max(this.snakeBestScore, Number(this.leaderboardMe?.snakeBestScore) || 0);
      if (this._lbSyncTimer) {
        clearTimeout(this._lbSyncTimer);
        this._lbSyncTimer = null;
      }
      this._markLeaderboardSynced(
        name,
        Math.max(prog.unlocked, this.leaderboardMe?.unlockedSpecies || 0),
        Math.max(prog.unlockedStates, this.leaderboardMe?.unlockedStates || 0),
        Math.max(snakeBest, this.leaderboardMe?.snakeBestScore || 0),
        Math.max(pearlBest, this.leaderboardMe?.pearlBestScore || 0)
      );
      this._scheduleLeaderboardAutoSync();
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
          pearlBestScore: pearlBest,
        }),
        keepalive: Boolean(keepalive),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, reason: err.error || "failed" };
      }
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        this._setBoards(data.entries, data.gameEntries || []);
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
        Math.max(snakeBest, this.leaderboardMe?.snakeBestScore || 0),
        Math.max(pearlBest, this.leaderboardMe?.pearlBestScore || 0)
      );
      this._scheduleLeaderboardAutoSync();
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

  _mergeDex(saved) {
    for (const species of SPECIES_CATALOG) {
      const { id } = species;
      if (!Array.isArray(saved[id])) continue;
      for (const key of saved[id]) {
        if (isSavedState(species, key)) this.stateDex[id].add(key);
      }
    }
  }

  /** 记录某物种解锁的某个生态姿态（返回解锁详情与是否刚刚完整点亮该物种图鉴） */
  recordState(speciesId, stateKey) {
    const sp = SPECIES_CATALOG.find((s) => s.id === speciesId);
    if (!sp) return null;
    const entry = dexEntryKey(speciesId, stateKey);
    const stateDef = (sp.states || []).find((st) => st.key === entry);
    if (!stateDef) return null;
    if (!this.stateDex[speciesId]) this.stateDex[speciesId] = new Set();
    if (this.stateDex[speciesId].has(stateKey)) return null;

    // 只在可能新增图鉴时读盘，保留其他标签页刚刚点亮的项目。
    this._mergeDex(safeReadJson(LS_STATE_DEX, {}));
    this._mergeDex(safeReadJson(LS_DEX_LEGACY, {}));
    this._mergeDex(safeReadJson(LS_DEX_BACKUP, {}));
    if (this.stateDex[speciesId].has(stateKey)) return null;
    const before = this.getSpeciesStateProgress(speciesId);
    const alreadyCounted = before.unlockedSet.has(entry);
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
    safeWriteJson(LS_DEX_BACKUP, serialized);

    if (alreadyCounted) return null;
    const unlockedCount = before.unlocked + 1;
    const totalCount = before.total;
    const justMastered = unlockedCount === totalCount;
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
    const actions = this.stateDex[speciesId] || new Set();
    const set = speciesId === "bird" ? dexEntries(speciesId, actions) : actions;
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
          voted: this.userVotes.has(c.id) || this.userNominations.has(c.name),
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
    try {
      const url = `/api/inbox?deviceId=${encodeURIComponent(this.deviceId)}`;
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
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reply", id, text: cleanText, deviceId: this.deviceId }),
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
    try {
      await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dismiss", id, deviceId: this.deviceId }),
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
    g.fillText(LIVE_HOST, W - 68, 530);

    g.fillStyle = isTop10 ? "#C9B189" : "#8C745B";
    g.font = '500 16px "PingFang SC", sans-serif';
    g.fillText("NAI 生态观察箱 · 写实微缩奶系生物", W - 68, 566);

    const link = document.createElement("a");
    link.download = `nai-world-dex-${prog.unlocked}of${prog.total}-${Date.now()}.png`;
    link.href = c.toDataURL("image/png");
    link.click();
  }
}
