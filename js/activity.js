// 不存轨迹。仅在页面前台上报当日打开和第一个有游戏反馈的操作。
export function setupActivity(deviceId, onFeedback, onInput, onOpen) {
  let day, opened, firstPlay;
  const local = ["localhost","127.0.0.1",""].includes(location.hostname);
  function report(kind) {
    if (document.hidden || local) return;
    if (kind === "open") onOpen?.();
    if (kind !== "open") onFeedback?.();
    const today = Math.floor((Date.now()+8*3600000)/86400000);
    if (today !== day) {
      day = today;
      opened = firstPlay = false;
    }
    if (firstPlay || (kind === "open" && opened)) return;
    if (kind === "open") opened = true;
    else firstPlay = true;
    function retryLater() {
      if (today !== day) return;
      if (kind === "open") opened = false;
      else firstPlay = false;
    }
    fetch("/api/activity", {
      method:"POST", keepalive:true, headers:{"Content-Type":"application/json"},
      body:JSON.stringify({deviceId,kind}),
    }).then(res => { if (!res.ok) retryLater(); }).catch(retryLater);
  }

  let inputUntil = 0;
  const open = () => report("open");
  document.addEventListener("visibilitychange", () => {
    inputUntil = 0;
    open();
  });
  window.addEventListener("pageshow", open);
  window.addEventListener("focus", open);
  open();

  // 部分场景每帧报告相同的图鉴标记。只认操作后新增的动作，不要求首次解锁。
  const lastFrame = new Map();
  let frame = 0;
  return {
    report,
    input() { inputUntil = performance.now()+5000; onInput?.(); },
    reset() { inputUntil = 0; },
    nextFrame() { frame++; },
    state(species,key) {
      const id = species + ":" + key;
      const prev = lastFrame.get(id);
      lastFrame.set(id,frame);
      if (prev >= frame-1 || !inputUntil || performance.now() > inputUntil) return;
      report("scene");
      inputUntil = 0;
    },
  };
}
