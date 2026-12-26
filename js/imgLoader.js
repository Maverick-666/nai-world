/**
 * 弱网自适应图片加载器（支持高优先级背景标记 + 自动 3 次退避重试）
 * 解决国内安卓/微信/抖音内置浏览器访问海外边缘节点偶发丢包导致背景不显示的问题
 */
let collecting;
const later = new WeakMap();
const waiting = new WeakSet();
let timer, pauseImage;
const sceneImages = new WeakMap();
const suspended = new WeakMap();
const restoring = new WeakMap();
let previous;

// 手机只留当前和上一站的常规场景图。保留场景对象和原 Image，回访时继续原来的动作与进度。
export function switchSceneImages(from, to) {
  if (from === to) return;
  if (previous && previous !== to) {
    const saved = [];
    for (const img of sceneImages.get(previous)) {
      const src = img.getAttribute("src");
      if (!src) continue;
      saved.push({img, src, loaded: img.naturalWidth > 0 || restoring.get(previous)?.includes(img)});
      img.removeAttribute("src");
    }
    suspended.set(previous, saved);
  }
  previous = sceneImages.has(from) && matchMedia("(pointer: coarse), (max-width: 640px)").matches ? from : null;
  const saved = suspended.get(to);
  if (!saved) return;
  suspended.delete(to);
  restoring.set(to, saved.filter(item => item.loaded).map(item => item.img));
  for (const {img, src} of saved) img.src = src;
}

// 旧场景内部仍有“已载入”标志，等之前画过的图就绪再恢复更新和绘制。
export function restoringImages(scene) {
  const images = restoring.get(scene);
  if (!images) return false;
  if (images.some(img => !img.naturalWidth)) return true;
  restoring.delete(scene);
  return false;
}

export function firstImagesReady(scene) {
  return !waiting.has(scene);
}

// 屏幕尺寸只决定清晰图分辨率。桌面和内置浏览器也可能走慢线路。
export function weakNetwork(net = globalThis.navigator?.connection, samples) {
  if (net?.saveData || ['slow-2g', '2g', '3g'].includes(net?.effectiveType) ||
      (net?.downlink > 0 && net.downlink <= 1.5)) return true;
  // 系统报的是接入速率，实际下载可能更慢。排除本地缓存、微小响应和等待首字节的时间。
  const recent = samples ?? performance.getEntriesByType("resource").slice(-24);
  return recent.some(r => r.transferSize > 32000 && r.responseEnd - r.responseStart > r.transferSize / 180);
}

// 仅在普通生境可以互动以后串行补图。切走即暂停，返回缓存场景后接着取。
export function setImageScene(scene) {
  clearTimeout(timer);
  pauseImage?.();
  pauseImage = null;
  timer = null;
  const queue = later.get(scene);
  if (!queue?.length) return;
  const job = timer = setTimeout(async () => {
    while (job === timer && queue.length) {
      const load = queue.shift();
      pauseImage = () => {
        if (load.img.complete) return;
        load.img.onerror = null;
        load.img.removeAttribute("src");
        queue.unshift(load);
      };
      try { await load.run(); } catch {} // 图片本身负责失败重试
    }
    if (job === timer) pauseImage = null;
  }, 600);
}

const previews = new Set(`
  bg-lamp-desk-topdown bg-lamp-day bg-lamp-night bg-egg-day bg-egg-night bg-pterosaur-day bg-pterosaur-night
  bg-tearoom-day bg-tearoom-night bg-snake-day bg-snake-night bg-capybara-day bg-capybara-night
  glacier-day glacier-night savanna-day savanna-night chicken-yard-day chicken-yard-night
  panda-grove-day panda-grove-night forest-moss meadow-day beach-day tank-day
  lamp-mini-walk1 lamp-mini-walk2 lamp-enemy-snake puzzle-scorpion-a2 lamp-item-battery lamp-item-bulb lamp-item-bolt lamp-prop-book lamp-prop-mug lamp-prop-switch
  lamp-on lamp-off lamp-pet lamp-run autumn-v5/glade autumn-v5/bank
  autumn-v5/idle autumn-v5/study autumn-v5/walk autumn-v5/express teatime-v5/cup-empty teatime-v5/cup-clear
  teatime-v5/cup teatime-v5/poses teatime-v5/spin teabag-tin teabag-tug teabag-reach
  teabag-idle teabag-spoon
`.trim().split(/\s+/));

// 只统计场景构造期间发起的图片，不把后续彩蛋和重试计作新资源。
export function trackSceneImages(create, progress) {
  const images = [];
  collecting = {images, weak: weakNetwork(), required: [], extra: [], full: []};
  try {
    const scene = create();
    if (images.length || collecting.extra.length) {
      sceneImages.set(scene, images.concat(collecting.extra.map(load => load.img)));
    }
    if (collecting.weak) {
      later.set(scene, [...collecting.extra, ...collecting.full]);
      // 背景先到时，不能把还缺主角的画面计入就绪。
      let remaining = collecting.required.length;
      if (remaining) waiting.add(scene);
      for (const img of collecting.required) {
        img.addEventListener("load", () => { if (--remaining === 0) waiting.delete(scene); }, { once: true });
      }
    }
    let done = 0;
    for (const img of images) {
      img.addEventListener("load", () => progress(scene, ++done, images.length), { once: true });
    }
    return scene;
  } finally {
    collecting = null;
  }
}

export function loadImageWithRetry(img, src, options = {}) {
  let preview = false;
  if (collecting?.weak) {
    // 自带备用背景的场景由生境判断是否就绪，仍须等主角。
    if (options.priority === "high" && !options.onFailure) collecting.required.push(img);
    const name = src.replace("assets/images/", "").replace(/\.webp$/, "");
    preview = previews.has(name);
    if (!preview && options.priority !== "high") {
      collecting.extra.push({img, run: () => loadImageWithRetry(img, src, options).decode()});
      return img;
    }
    if (preview && !navigator.connection?.saveData && !name.startsWith("autumn-v5/")) {
      const full = new Image();
      collecting.full.push({img:full, async run() {
        full.fetchPriority = "low";
        full.src = src;
        await full.decode();
        if (preview && img.src) img.src = src;
      }});
    }
  }
  collecting?.images.push(img);
  const { priority = "auto", maxRetries = 3, onLoad = null } = options;
  let attempts = 0;

  try {
    img.decoding = "async";
    if ("fetchPriority" in img) {
      img.fetchPriority = priority;
    }
  } catch {
    // 兼容旧版移动端 WebView
  }

  img.onload = () => {
    if (onLoad) onLoad(img);
  };

  img.onerror = () => {
    if (preview) {
      preview = false;
      img.src = src;
      return;
    }
    if (attempts >= maxRetries) return options.onFailure?.();
    attempts += 1;
    const delay = 550 * Math.pow(2, attempts - 1); // 550ms -> 1100ms -> 2200ms
    setTimeout(() => {
      if (!img.src) return;
      const sep = src.includes("?") ? "&" : "?";
      img.src = `${src}${sep}retry=${attempts}`;
    }, delay);
  };

  img.src = preview ? src.replace("assets/images/", "assets/images/light-v51/") : src;
  return img;
}
