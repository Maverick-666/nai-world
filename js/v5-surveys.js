export const V5_SURVEYS = {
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
