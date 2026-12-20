// 《小世界，大冒险》· D 大调，十六小节。按小节排程，首屏不下载音轨。
(() => {
  const button = document.getElementById("startupMusic");
  const gate = document.getElementById("startupGate");
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || gate.hidden) return;

  // 每小节八个八分音符，0 留给前一个音的尾声。
  const tune = [
    [69,74,78,0,76,74,71,0], [69,0,66,0,0,64,66,69],
    [71,74,78,0,81,0,78,0], [76,0,0,74,73,0,69,0],
    [69,74,78,0,76,74,71,0], [69,0,66,69,74,0,76,0],
    [78,76,74,0,71,0,73,0], [74,0,0,0,0,0,69,71],
    [74,0,78,81,83,0,81,0], [78,0,76,74,0,69,74,76],
    [78,0,81,0,78,76,74,0], [73,0,71,69,0,0,66,0],
    [67,71,74,0,78,0,76,74], [69,0,66,69,74,0,78,0],
    [76,0,74,71,73,0,76,0], [74,0,0,0,0,0,0,0],
  ];
  const chords = [[43,59,62,66], [42,57,62,66], [47,59,62,66], [45,57,61,64], [38,57,62,66], [40,55,59,62]];
  const sequence = [0,1,2,3,0,1,3,4,0,1,2,3,5,1,3,4];
  const bpm = 124;
  const step = 60 / bpm / 2;
  let ctx, master, timer, next, bar = 0, volume = .72, muted = false;
  try {
    volume = Number(localStorage.getItem("nai_world_volume_v1") ?? .72);
    muted = volume <= .01 || localStorage.getItem("nai:theme:muted") === "1";
  } catch {}

  function note(time, pitch, level, length, type = "sine", ratio = 1) {
    length *= 108 / bpm; // 尾音跟着原谱的节拍缩短。
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12) * ratio;
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(level, time + .009);
    env.gain.exponentialRampToValueAtTime(.0001, time + length);
    osc.connect(env).connect(master);
    osc.start(time);
    osc.stop(time + length + .01);
  }

  function playBar(i, t) {
    const [bass, ...chord] = chords[sequence[i]];
    note(t, bass, .29, 1.15, "triangle");
    if (i !== 15) note(t + 4 * step, bass + 7, .18, .84, "triangle");
    for (const beat of [0, 3, 6]) {
      if (i === 15 && beat) break;
      chord.forEach((p, j) => note(t + step * beat + .018 * j, p, beat ? .066 : .09, beat ? .59 : 1.35, "triangle"));
    }
    tune[i].forEach((p, j, line) => {
      const at = t + step * j + (j % 2 ? step * .09 : 0);
      if (!p) return;
      const v = j % 2 ? .24 : .31;
      note(at, p, v, line[j+1] ? .62 : 1.36);
      note(at, p, v * .26, .23, "sine", 3.99);
      note(at + step * 1.5, p, v * .105, .59);
      if (i >= 8 && i < 15) note(at + .01, p - 12, .085, .84, "triangle");
    });
    // 每四小节末尾，两个小铃音回应主旋律。
    if (i % 4 === 3) {
      note(t + 5 * step, chord[1] + 12, .084, .56);
      note(t + 6 * step, chord[2] + 12, .064, .78);
    }
  }

  function schedule() {
    timer = null;
    if (ctx.state !== "running" || gate.hidden || document.hidden || muted) return;
    next = Math.max(next, ctx.currentTime + .025);
    playBar(bar, next);
    bar = (bar + 1) % tune.length;
    next += step * 8;
    timer = setTimeout(schedule, (next - ctx.currentTime - .35) * 1000);
  }

  function sync() {
    const on = !muted && ctx?.state === "running" && !document.hidden && !gate.hidden;
    button.setAttribute("aria-pressed", String(!muted));
    button.title = muted ? "播放主题曲" : on ? "暂停主题曲" : "主题曲已开启，轻触画面播放";
    if (!on) {
      clearTimeout(timer);
      timer = null;
    } else if (!timer) schedule();
  }

  function start() {
    if (muted || document.hidden || gate.hidden) return;
    try {
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        master.gain.value = Math.min(1, volume || .72) * .46;
        master.connect(ctx.destination);
        next = 0;
        ctx.onstatechange = sync;
      }
      if (ctx.state !== "running") ctx.resume().catch(sync);
      else if (!timer) sync();
    } catch { button.hidden = true; }
  }

  function visibility() {
    if (document.hidden) ctx?.suspend().catch(sync);
    else start();
  }

  function unlock(event) {
    if (!button.contains(event.target) && ctx?.state !== "running") start();
  }

  button.hidden = false;
  button.onclick = () => {
    muted = !muted;
    try { localStorage.setItem("nai:theme:muted", muted ? "1" : "0"); } catch {}
    sync();
    if (muted) ctx?.suspend().catch(sync);
    else start();
  };
  gate.addEventListener("touchend", unlock, {capture:true, passive:true});
  gate.addEventListener("click", unlock, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("nai:startup-ready", () => {
    document.removeEventListener("visibilitychange", visibility);
    clearTimeout(timer);
    button.onclick = null;
    gate.removeEventListener("touchend", unlock, true);
    gate.removeEventListener("click", unlock, true);
    if (!ctx) return;
    ctx.onstatechange = null;
    master.gain.setTargetAtTime(0, ctx.currentTime, .09);
    setTimeout(() => ctx.close().catch(() => {}), 450);
  }, {once:true});
  sync();
  start();
})();
