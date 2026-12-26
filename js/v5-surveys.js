export const V5_SURVEYS = {
  performance_v51: {
    name: "体验复测",
    title: "这次游玩，最影响你的是哪一种情况？",
    choices: {
      smooth:"没遇到明显问题", load:"等了很久才加载好", frames:"画面卡顿或掉帧",
      audio:"声音延迟或消失", input:"点了没反应或方向卡住", crash:"闪退或页面自己重新加载", other:"其他",
    },
    detail:"当时在做什么？",
    options:{start:"刚进入游戏",switch:"切换奶物",daily:"日常互动或滑动地图",game:"小游戏或拼图",back:"切回游戏"},
    note:"用什么手机或浏览器？玩了多久、从哪只切到哪只？",
  },
  return_v51: {
    name:"回访动机",
    title:"今天回来，最想做的一件事是什么？",
    choices:{
      challenge:"继续上次的挑战", puzzle:"把拼图拼完", company:"陪喜欢的奶物", collect:"找图鉴或彩蛋",
      update:"看看更新", friend:"朋友或视频让我想起来了", visit:"随便逛逛", other:"其他",
    },
    detail:"找到上次进度了吗？",
    options:{quick:"一下就找到了",slow:"找了一会儿",missing:"没找到",later:"还没去找"},
    note:"这次回来，还有什么想做的？",
  },
  lag_v5: {
    name: "卡顿回访",
    title: "这次玩 V5.0 时，有没有遇到严重卡顿？",
    choices: {
      smooth: "很流畅", brief: "偶尔卡一下，还能玩",
      severe: "严重卡顿，操作中断或得重开", unsure: "玩得还少，说不准",
    },
    detail: "哪里最卡？",
    options: { start: "进入游戏", switch: "切换物种", daily: "日常互动或滑动地图", game: "小游戏或彩蛋", other: "其他" },
    note: "用的什么设备？玩哪只、做什么时卡住了？",
  },
  laugh_v5: {
    name: "全物种「捧腹大笑」",
    title: "你希望每只奶物都会捧腹大笑吗？",
    choices: {
      all: "每一只都想看", some: "只给合适的奶物加",
      keep: "保持现状就好", less: "希望少一点", unsure: "暂时说不准",
    },
    detail: "你更喜欢哪种大笑？",
    options: { cute: "呆萌一点", big: "动作夸张一点", voice: "每只都有自己的笑声" },
    note: "想看谁大笑，或有什么顾虑？",
  },
};

export function showDetail(survey,choice) {
  if (!choice) return survey === "laugh_v5";
  if (survey === "return_v51") return ["challenge","puzzle"].includes(choice);
  if (survey === "performance_v51") return choice !== "smooth";
  if (survey === "lag_v5") return ["brief","severe"].includes(choice);
  return choice !== "less";
}
