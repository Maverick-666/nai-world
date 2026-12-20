// 每次进入或切换只结算一次。首反馈沿用有效玩法判定，独立于每日去重。
export function createLoadMetrics(send, now = () => performance.now()) {
  let attempt, waiting;
  function record(phase, species, elapsed) {
    const bucket = elapsed < 3000 ? "lt3" : elapsed < 10000 ? "lt10" :
      elapsed < 30000 ? "lt30" : elapsed < 60000 ? "lt60" : "ge60";
    send(phase, species, bucket);
  }
  function stop(reason) {
    if (attempt) send(attempt.phase, attempt.species, reason);
    attempt = waiting = null;
  }
  return {
    begin(species, phase, entered) {
      stop("interrupted");
      const start = now();
      if (phase === "enter") {
        if (entered == null) return;
        record("module", species, start - entered);
      }
      attempt = {species, phase, start, entered};
    },
    stop,
    slow() {
      if (!attempt || attempt.warned) return;
      attempt.warned = true;
      send(attempt.phase, attempt.species, "waiting");
    },
    ready() {
      if (!attempt) return;
      const {species, phase, start, entered} = attempt;
      const end = now();
      if (phase === "enter") record("scene", species, end - start);
      record(phase, species, end - (entered ?? start));
      waiting = {species, start:end};
      attempt = null;
    },
    feedback() {
      if (!waiting) return;
      record("feedback", waiting.species, now() - waiting.start);
      waiting = null;
    },
  };
}

// 每页每个场景取首个连续 5 秒的前台窗口，切走或遮挡时丢弃未完成窗口。
export function createFrameSampler(send) {
  const sampled = new Set();
  let scene, start, last, frames, slow;
  return (id, now) => {
    if (id !== scene) {
      scene = id;
      start = last = now;
      frames = slow = 0;
      return;
    }
    if (!id || sampled.has(id)) return;
    frames++;
    if (now - last > 50) slow++;
    last = now;
    if (now - start < 5000) return;
    sampled.add(id);
    send("frame", id, !slow ? "smooth" : slow / frames < .05 ? "occasional" : "frequent");
  };
}

// 从请求初始化到 Web Audio 可运行，不代表扬声器实际发声时间。
export function observeAudio(ctx, start, report) {
  const done = bucket => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
    ctx.removeEventListener("statechange", check);
    if (bucket && !document.hidden) report(bucket);
  };
  const check = () => {
    if (ctx.state === "closed" || document.hidden) return done();
    if (ctx.state !== "running") return;
    const ms = performance.now() - start;
    done(ms < 100 ? "fast" : ms < 500 ? "delayed" : "slow");
  };
  const timer = setTimeout(() => done("timeout"), 3000);
  document.addEventListener("visibilitychange", check);
  ctx.addEventListener("statechange", check);
  check();
}
