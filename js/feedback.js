export function isFirstVisit(known, session) {
  const key = "nai_world_first_session";
  if (!known) session.setItem(key, "1");
  return !known || session.getItem(key) === "1";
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
