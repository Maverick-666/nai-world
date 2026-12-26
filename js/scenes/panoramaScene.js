import { weakNetwork } from "../imgLoader.js";
// 地图按需载入。地图内保留自己的坐标、触控和动画，外层管理工具、图鉴及设置。
import { loadFoley } from "../panoramaAudio.js";
import { observeAudio } from "../loadMetrics.js";

const guides = {
  crab: ["奶蟹", "Cancer nailongus", "01", "潮间带沙滩", "体长", "肥美",
    ["小树枝"], [
      ["海滩散步", "点沙地带路，左右拖动看两岸。轻点身体暂停或继续，揉背吐泡泡，连戳背壳四下钻沙。"],
      ["咔嚓咔嚓", "轻点左右钳，按住拖一拖。试试同时点两只钳子。"],
      ["树枝拔河", "把树枝拖到钳口，夹稳后轻轻来回拉。找不到树枝时点工具栏的小树枝。"],
      ["搓沙球", "点沙堆叫它来搓球。把球推给它，涨潮时也可以帮它抢救。"],
      ["退潮寻宝", "水退到尽头时找闪光，点一下让它跑去捡。下一次退潮还有惊喜。"]
    ]],
  bird: ["奶鸟", "Avia nailongus", "02", "苔光林间", "体格", "圆润",
    ["喂小米"], [
      ["林间飞行", "轻点空处试飞，长按带它飞，靠近边缘会自动跟随。直接横拖空处可以看长地图。"],
      ["亲近奶鸟", "轻戳歪头，慢揉趴下。在奶鸟身上快速上划展翅，轻点收翅。选中手掌时再点一下手掌，就能伸手或收手。"],
      ["喂小米", "选小米后点落脚处撒米，往上拖逗它跳起来。想玩藏米粒，就选小米后点奶鸟。"],
      ["林间躲猫猫", "白天点倒木旁的红蘑菇，横拖森林找奶鸟。发现它探头就点一下，也可以点手掌叫它回来。"],
      ["追光和听雨", "白天拖蓝蝶，夜里点红蘑菇引来萤火虫，再拖最亮的那只。从林子上方向下划可以下雨或停雨，雨中点手掌帮它挡雨。"],
      ["安个家", "去溪边洗澡，在三处找树枝搭窝。点小窝让它休息，点洞旁放大镜进去摸摸它，挪动收藏。"],
    ]],
  egg: ["奶蛋", "Ovum nailongus", "13", "暖阳干草鸡窝", "大小", "圆润",
    ["问问奶蛋"], [
      ["捏一捏", "慢慢拉伸或双指挤压，快速横拨看它摇晃。拖草窝能转身。"],
      ["牵牵手", "按住小手再往上提，松开让它落回草窝。"],
      ["挠痒痒", "拖右侧白羽毛，试试在肚子和鼻尖来回蹭。"],
      ["问问奶蛋", "点问号，输入问题等它举牌。试试连问同一个问题。"],
      ["晚安", "静静等它睡着。做噩梦时慢慢摸摸它，快戳肚子叫醒。夜里轻拍头顶调灯。"]
    ]],
  octopus: ["奶章鱼", "Octopus nailongus", "21", "珊瑚浅湾", "体型", "圆润",
    ["喂小虾"], [
      ["沙地探险", "点沙地带路，按住腕尖拖一拖。滑动海水，左边是陶罐，右边是拱门。"],
      ["叫它回来", "用手掌点沙地，叫它离开陶罐或拱门。去的路上点沙地也能取消。"],
      ["喂小虾", "选小虾后点沙地，躲进陶罐也能在罐口喂。它会把虾藏进椰壳，等出壳再吃。"],
      ["接不住啦", "点珍珠取来，点沙地带着走，点珍珠或贝壳送回。点粉色扇面挑战，点光圈接珠，再点腕上的珍珠归还。"]
    ]],
  scorpion: ["奶蝎", "Scorpio nailongus", "05", "赤晶沙谷", "体长", "饱满",
    ["紫光灯", "面包虫", "空镊子"], [
      ["沙谷漫步", "点沙地带路，摸肚子看它眯眼，碰尾巴看它举钳。"],
      ["月夜寻光", "按住紫光灯扫过奶蝎。快速横滑可以移动视野。"],
      ["石穴的秘密", "带它走到右侧石穴旁，用镊子碰一下。放三只面包虫引它出来，再看看尾巴。"]
    ]],
  dog: ["奶狗", "Canis nailongus", "09", "阳光庭院", "体型", "憨厚",
    ["飞盘", "大骨头"], [
      ["叫它过来", "点草坪让它跑过去，点奶狗摸摸头。右侧的小屋也能进去。"],
      ["飞盘", "轻点抛出，等它叼回来放到你面前。按住半秒再松手就能假扔。"],
      ["大骨头", "点草地放下骨头，看它趴下来抱着啃。"]
    ]],
  cat: ["奶猫", "Felis nailongus", "08", "午后阳光房", "体型", "圆润",
    ["羽毛逗猫棒", "红点激光笔"], [
      ["午后散步", "点地面、爬架和飘窗带路，摸摸奶猫。看看纸箱旁和窗外有什么。"],
      ["逗猫", "拖动羽毛，松手让它扑。把红点引上爬架，它会追上去。"],
      ["一起追", "玩激光笔时，奶鼠会在右边探头。把奶猫引到它附近。"]
    ]],
  turtle: ["奶龟", "Testudo nailongus", "12", "晴溪浅滩", "体型", "圆润",
    ["脆嫩生菜叶"], [
      ["浅溪散步", "点水面带路，轻点奶龟摸肚子。连戳四下后，记得帮它翻回来。"],
      ["打水漂", "按住奶龟往后拉，瞄准金圈再松手。试试一口气打出三连漂，留意溪边的动静。首场获胜后，回溪边点奶兔头上的红色感叹号。"],
      ["喂菜叶", "点一下菜叶，让奶龟停下来慢慢嚼。"]
    ]],
  mouse: ["奶鼠", "Mus nailongus", "06", "暖阳厨房", "体格", "圆润",
    ["奶酪", "摇铃铛"], [
      ["揉肚子", "点地板带路，点奶鼠揉肚子。连戳三下会吓到它。"],
      ["奶酪", "点地板放下奶酪，或按住举高让它跳起来抢。"],
      ["洞口偷看", "摇一下铃铛，再用奶酪引它出来。"]
    ]]
};
export class PanoramaScene {
  constructor(id, host) {
    const [name, latin, number, habitat, scaleLabel, plumpLabel, tools, tips] = guides[id];
    this.meta = {
      id, name, latin, photoCaption: name + " · " + habitat, tag: "NAI FIELD GUIDE · NO. " + number,
      sizeTitle: name + "体格", scaleLabel, plumpLabel,
      desc: id === "egg" ? "暖阳干草鸡窝 · 捏一捏，牵牵手，陪它做个好梦。" : habitat + " · 左右滑动探索，轻点地面带路。",
      tips: tips.map(([label, text]) => ({label, text})),
      secondaryToolTitle: tools[0], tertiaryToolTitle: tools[1], quaternaryToolTitle: tools[2]
    };
    if (id === "bird") {
      this.meta.primaryToolTitle = this.meta.primaryToolLabel = "手掌抚摸，再点伸手或收手";
    }
    if (id === "crab") {
      this.meta.dayTag = "SUNLIT TIDE";
      this.meta.nightTag = "MOONLIGHT TIDE";
    }
    this.host = host;
    this.setSizeParams(5, 5);
    this.tool = "primary";
    this.volume = host.volume();
  }

  init() {
    this.light = weakNetwork();
    this.images = new Set();
    if (!["turtle", "octopus", "egg", "crab", "bird"].includes(this.meta.id)) {
      this.audioRequest = new AbortController();
      this.foley = loadFoley(this.meta.id, "assets/audio/panorama/", this.audioRequest.signal);
    }
    // 海滩与 iframe 并行下载。让重试和切换沿用场景自身的图片释放逻辑。
    if (this.meta.id === "crab") {
      this.beach = new Image();
      this.images.add(this.beach);
      this.beach.fetchPriority = "high";
      this.beach.src = "assets/images/crab-tide-v1.webp";
    }
    const panel = this.panel = document.createElement("dialog");
    panel.className = "panorama";
    const frame = this.frame = document.createElement("iframe");
    frame.title = this.meta.name;
    frame.panorama = this;
    // Pages 的 .html 会重定向。直接请求最终地址，本地静态服务器仍按文件名读取。
    const suffix = location.hostname.endsWith(".pages.dev") ? "" : ".html";
    const scene = typeof __NAI_SCENES__ !== "undefined" && __NAI_SCENES__[this.meta.id];
    frame.src = (scene || "js/" + this.meta.id + "-panorama") + suffix;
    // 离线、错误页或脚本未执行时，立即给出重试入口。
    frame.onload = () => {
      if (frame.isConnected && !this.decoding) window.dispatchEvent(new Event("nai:scene-error"));
    };
    panel.append(frame);
    this.host.mount(panel);
    panel.show();
    panel.oncancel = e => {
      e.preventDefault();
      if (panel.matches(":modal")) this.view.leave();
    };
  }

  asset(src, group = "mobile") {
    if (!matchMedia("(max-width: 640px), (pointer: coarse) and (max-height: 540px)").matches) return src;
    return src.replace("/panorama/", "/panorama/" + group + "-v51/");
  }

  initial(img, src, group = "mobile") {
    this.images.add(img);
    const normal = this.asset(src, group);
    if (!this.light) return normal;
    img.normal = normal;
    return src.replace("/panorama/", "/panorama/light-v51/");
  }

  // 只为画到的背景补图。连切时让下一张地图先用带宽。
  background(img) {
    if (img.detail) return img.detail;
    img.detail = img;
    const src = img.normal || img.src;
    if (src.includes("/preview-v51/") && !navigator.connection?.saveData) {
      const load = () => this.upgrade(img, src.replace("/preview-v51/", "/mobile-v51/"));
      if (this.light) this.frame.contentWindow.setTimeout(load, 1200);
      else load();
    }
    return img;
  }

  async upgrade(img, src) {
    const full = new this.frame.contentWindow.Image();
    this.images.add(full);
    full.fetchPriority = "low";
    full.src = src;
    try { await full.decode(); } catch { this.images.delete(full); return; }
    if (!this.frame.isConnected) return;
    if (img.detail) img.detail = full;
    else {
      img.src = full.src;
      this.images.delete(full);
      full.removeAttribute("src");
    }
    this.view?.draw();
  }

  async decode(images) {
    this.decoding = true;
    let done = 0;
    try {
      await Promise.all(images.map(async img => {
        try {
          await img.decode();
        } catch (error) {
          const fallback = img.src.replace(/\/(?:preview|mobile|motion|light)-v51\//, "/");
          if (!this.frame.isConnected || fallback === img.src) throw error;
          img.src = fallback;
          await img.decode();
        }
        if (!this.frame.isConnected) return;
        this.host.progress(++done, images.length);
      }));
    } catch (error) {
      if (this.frame.isConnected) window.dispatchEvent(new Event("nai:scene-error"));
      return false;
    }
    // 小图可能先于拟音完成。给首触留出解码时间，单个音频卡住也能进场。
    if (this.light && this.foley && this.frame.isConnected) {
      await Promise.race([this.foley, new Promise(resolve => setTimeout(resolve, 300))]);
    }
    if (this.light && this.frame.isConnected && !navigator.connection?.saveData) {
      // 一次只补一张，退出地图时随 iframe 停止。
      this.frame.contentWindow.setTimeout(async () => {
        for (const img of images) {
          if (!this.frame.isConnected) break;
          if (img.normal && !img.normal.includes("/preview-v51/")) {
            await this.upgrade(img, img.normal);
          }
        }
      }, 1800);
    }
    return this.frame.isConnected;
  }

  createAudioContext(options) {
    const start = performance.now();
    let ctx;
    try {
      ctx = new this.frame.contentWindow.AudioContext(options);
    } catch {
      this.host.audioReady("error");
      return null;
    }
    if (!document.hidden) observeAudio(ctx, start, bucket => {
      if (this.frame.isConnected) this.host.audioReady(bucket);
    });
    this.audioContext = ctx;
    return ctx;
  }

  ready(view) {
    if (!this.frame.isConnected) return;
    this.view = view;
    const doc = view.canvas.ownerDocument;
    doc.addEventListener("pointerdown", this.host.input, true);
    this.setVolume(this.host.volume());
    this.setNightMode(this.night);
    this.onToolChange(this.tool);
    this.host.loaded();
  }

  setNightMode(on) {
    this.night = on;
    this.frame.contentDocument?.body?.classList.toggle("moon", on);
    this.view?.night?.(on);
  }

  setVolume(volume) {
    this.volume = volume;
    this.view?.volume(volume);
  }

  onToolChange(tool) {
    this.tool = tool;
    this.view?.tool(tool);
  }

  getSizeParams() { return this.size; }
  setSizeParams(scale, plump) {
    this.size = {scale, plump};
    this.zoom = 1 + (scale - 5) * .045;
    this.width = 1 + (plump - 5) * .04;
    this.view?.draw();
  }

  startChallenge(area) {
    this.gameArea = area;
    if (this.preparing) this.host.quest();
    this.preparing = false;
  }

  chase(active, preparing = false) {
    this.preparing = preparing;
    this.gameArea = null;
    this.panel.close();
    if (active) {
      this.panel.showModal();
      if (!preparing) this.host.quest();
    } else this.panel.show();
  }

  dispose() {
    this.audioRequest?.abort();
    this.view?.dispose();
    this.releaseGL?.();
    this.releaseGL = null;
    // 大图与画布可能在新地图解码后才被回收。先断开旧页，再释放绘图资源。
    const canvases = this.frame.contentDocument?.querySelectorAll("canvas");
    this.frame.onload = null;
    this.frame.panorama = null;
    this.panel.remove();
    for (const canvas of canvases || []) canvas.width = 0;
    for (const image of this.images) image.removeAttribute("src");
    this.images.clear();
    this.audioContext = null;
    this.foley = null;
    this.view = null;
  }
}
