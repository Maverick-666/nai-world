export function isFirstVisit(known, session) {
  const key = "nai_world_first_session";
  if (!known) session.setItem(key, "1");
  return !known || session.getItem(key) === "1";
}

export function canInvite({ first, played, species, submitted, count, last }, now) {
  return !submitted && count < 2 && (!last || now - last >= 72 * 3600000) &&
    (!first || played >= 300 || species.length >= 5);
}

// 只上报到达的节点，不发题目答案、鼠标坐标或输入内容。
export function createFunnel(survey, deviceId) {
  const key = "nai_world_funnel_v1_" + survey;
  const stages = new Set((localStorage.getItem(key) || "").split(",").filter(Boolean));
  return (...steps) => {
    if (steps.every(s => stages.has(s))) return;
    for (const step of steps) stages.add(step);
    const sent = [...stages];
    fetch("/api/feedback-funnel", {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ survey, deviceId, stages: sent }),
    }).then(res => {
      if (!res.ok) return;
      const saved = (localStorage.getItem(key) || "").split(",").filter(Boolean);
      localStorage.setItem(key, [...new Set([...saved, ...sent])].join(","));
    }).catch(() => {});
  };
}

// 只在提示真的进入视口时计曝光。横屏沉浸模式会隐藏提示栏。
export function observeOffer(element, shown) {
  const observer = new IntersectionObserver(entries => {
    if (!document.hidden && entries.some(entry => entry.intersectionRatio >= .5)) shown();
  }, { threshold: .5 });
  observer.observe(element);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      observer.unobserve(element);
      observer.observe(element);
    }
  });
}

export function setupInterviewInvite({ element, first, responseKey, track, busy }) {
  const key = "nai_world_interview_play_v2";
  const progress = JSON.parse(localStorage.getItem(key) || "null") || {
    count: localStorage.getItem("nai_world_player_interview_invite_v1") ? 1 : 0,
    played: 0, species: [],
  };
  let lastAction = 0;
  let stopped = false;
  let dirty = false;
  function save() {
    if (!dirty) return;
    localStorage.setItem(key, JSON.stringify(progress));
    dirty = false;
  }
  function eligible() {
    const ready = canInvite({ ...progress, first, submitted: !!localStorage.getItem(responseKey) }, Date.now());
    if (ready) track("eligible");
    return ready;
  }
  function action(species) {
    if (stopped) return;
    lastAction = Date.now();
    if (species && !progress.species.includes(species) && progress.species.length < 5) {
      progress.species.push(species);
      dirty = true;
      save();
    }
  }
  function shown() {
    if (element.hidden || stopped) return;
    stopped = true;
    progress.count++;
    progress.last = Date.now();
    dirty = true;
    save();
    track("shown");
  }
  observeOffer(element, shown);
  eligible();
  const clock = setInterval(() => {
    if (stopped || progress.count >= 2 || localStorage.getItem(responseKey)) {
      stopped = true;
      clearInterval(clock);
      return;
    }
    const quiet = Date.now() - lastAction;
    if (document.hidden || !document.hasFocus() || !lastAction || quiet > 30000 || busy()) return;
    if (progress.played < 300) {
      progress.played++;
      dirty = true;
      if (progress.played % 10 === 0) save();
    }
    if (quiet >= 1500 && element.hidden && eligible()) element.hidden = false;
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  window.addEventListener("pagehide", save);
  window.addEventListener("storage", e => {
    if (e.key === responseKey || e.key === key && JSON.parse(e.newValue || "null")?.last > (progress.last || 0)) {
      stopped = true;
      clearInterval(clock);
      dirty = false;
      element.hidden = true;
    }
  });
  return { action, shown };
}

// 仍使用同一份表单和提交协议，只有成功提交后才清除这台设备上的草稿。
export function setupInterviewSteps(form, questions, submitted, pause) {
  const key = "nai_world_interview_draft_v1";
  const fields = [...form.querySelectorAll("fieldset")];
  const prev = form.querySelector("#interviewPrev");
  const next = form.querySelector("#interviewNext");
  const submit = form.querySelector('[type="submit"]');
  const progress = form.querySelector("progress");
  const shareNote = form.elements.namedItem("shareNote");
  const hasAnswer = i => !!form.elements.namedItem(questions[i].id).value;
  let page = 0;
  const clear = () => localStorage.removeItem(key);
  if (submitted) clear();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) {
      for (const q of questions) form.elements.namedItem(q.id).value = saved[q.id] || "";
      for (const name of ["shareNote","frictionNote","proposal"]) form.elements.namedItem(name).value = saved[name] || "";
      const missing = fields.findIndex((_, i) => !hasAnswer(i));
      if (Number.isInteger(saved.page) && saved.page >= 0) {
        page = Math.min(saved.page, missing < 0 ? fields.length - 1 : missing);
      }
    }
  } catch { clear(); }
  function save() {
    if (form.hidden) return;
    try {
      localStorage.setItem(key, JSON.stringify({ ...Object.fromEntries(new FormData(form)), page }));
    } catch { pauseButton.textContent = "返回调研"; }
  }
  const pauseButton = form.querySelector("#interviewPause");
  function render() {
    fields.forEach((field, i) => field.hidden = i !== page);
    const last = page === fields.length - 1;
    progress.max = fields.length;
    progress.value = page + 1;
    form.querySelector("#interviewCount").textContent = (page + 1) + " / " + fields.length;
    form.querySelector("#interviewExtra").hidden = !last;
    shareNote.hidden = shareNote.disabled = form.elements.namedItem("share").value !== "considered";
    prev.disabled = page === 0;
    next.hidden = last;
    next.disabled = !hasAnswer(page);
    submit.hidden = !last;
  }
  function move(delta) {
    page += delta;
    render();
    save();
    form.closest(".modal-body").scrollTop = 0;
    fields[page].querySelector("legend").focus({ preventScroll: true });
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  pauseButton.onclick = pause;
  form.addEventListener("input", e => { if (e.target.type !== "radio") save(); });
  form.addEventListener("change", e => {
    if (e.target.type !== "radio") return;
    if (!next.hidden && !e.target.matches(":focus-visible")) move(1);
    else { render(); save(); }
  });
  render();
  return { clear, page: () => page + 1 };
}
