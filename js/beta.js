export function setupBeta({ deviceId, updateAccess, canInvite, showToast, device, startTrial, inviteStep, comparisonStep, observeOffer, canPrompt, openFeedback }) {
  const card = document.getElementById("betaCard");
  const summary = document.getElementById("betaSummary");
  const form = document.getElementById("betaForm");
  const status = document.getElementById("betaStatus");
  const invite = document.getElementById("betaInvite");
  const error = document.getElementById("betaError");
  observeOffer(invite.querySelector('[data-beta="try"]'), () => inviteStep("shown"));
  let current = {};
  let shown = false;
  let busy = false;
  let checking;

  document.getElementById("betaDevice").textContent = deviceId;

  function question(name, title, options) {
    return `<fieldset><legend>${title}</legend>${Object.entries(options).map(([v,text]) =>
      `<label><input type="radio" name="${name}" value="${v}" required> ${text}</label>`).join("")}</fieldset>`;
  }
  function render() {
    const {status:stage, founder, tried, submitted} = current;
    let title = "奶家人共创 · 新旧版对比";
    let copy = "电脑或平板可以直接试玩双侧栏。前 10 位通过作者审核的玩家可获永久称号「初代共创者」，之后仍可提交。";
    let html = "";
    if (stage === "revoked") copy = "本次体验资格已结束，谢谢你关注奶家人共创计划。";
    else if (!tried && device()) {
      html = '<button type="button" class="survey-submit-btn" data-beta="try">立即试玩新版</button>';
    } else if (tried && !submitted) {
      title = "新版和经典版，哪个更顺手？";
      copy = "喜欢经典版也没关系。前 10 位通过作者审核的玩家可获永久称号「初代共创者」。满额后仍欢迎反馈。";
      html = question("layout","1. 你更喜欢哪种布局？",{new:"新版",classic:"经典版",both:"各有优点"}) +
        question("switching","2. 切换物种更方便了吗？",{easier:"更方便",same:"差不多",harder:"更麻烦"}) +
        question("space","3. 和经典版相比，新版的游玩空间感觉如何？",{roomier:"更宽敞",none:"没有区别",tighter:"更拥挤"}) +
        question("issue","4. 遇到过遮挡、错位或卡顿吗？",{no:"没有",yes:"有"}) +
        '<textarea class="survey-note-input" name="problem" maxlength="240" aria-label="问题描述" placeholder="在哪个场景，遇到了什么问题？" hidden></textarea>' +
        '<label>5. 如果只改一个地方，你想改哪里？（必填）<textarea class="survey-note-input" name="idea" required maxlength="240"></textarea></label>' +
        '<button class="survey-submit-btn">提交内测反馈</button>';
    }
    if (submitted) {
      title = founder ? "🏅 初代共创者" : current.approved ? "反馈已通过审核" : "反馈已交给作者";
      copy = founder ? "永久称号会显示在玩家榜和拍立得上，谢谢你！" : current.approved ? "谢谢你帮忙改进观察界面！" : "谢谢你！按审核通过顺序，前 10 位将获得「初代共创者」称号。";
    }
    summary.textContent = title;
    status.textContent = copy;
    form.innerHTML = html;
    form.hidden = !html;
    if (form.elements.idea) {
      comparisonStep("eligible");
      // 只观察第一题，整份问卷在小屏上可能永远无法露出一半。
      observeOffer(form.querySelector("fieldset"), () => comparisonStep("shown"));
    }
    if (stage !== "invited") invite.hidden = true;
    updateAccess(current);
  }

  function offer() {
    if (device() && document.getElementById("betaNarrow").hidden && !shown && current.status === "invited" && canInvite()) {
      shown = true;
      invite.hidden = false;
    }
  }

  async function send(action, fields = {}) {
    if (action !== "status" && checking) await checking;
    if (busy) return;
    busy = true;
    if (action !== "status") error.textContent = "";
    try {
      const res = await fetch("/api/beta", { method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ ...fields, action, deviceId }) });
      const result = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          showToast("资格或提交状态有变化，正在同步");
          setTimeout(refresh, 100);
          return;
        }
        throw new Error();
      }
      if (JSON.stringify(current) !== JSON.stringify(result)) {
        error.textContent = "";
        current = result;
        render();
      }
      if (action === "feedback" && result.submitted) {
        comparisonStep("completed");
        card.scrollIntoView({block:"nearest"});
      }
      offer();
    } catch {
      if (action !== "status" || !current.status) {
        error.textContent = "未能确认，请稍后重试。";
        if (action !== "status") showToast("内测服务暂时未连接，请稍后重试");
      }
    } finally { busy = false; }
  }
  function refresh() {
    if (!busy) checking = send("status").finally(() => { checking = null; });
  }
  form.addEventListener("change", () => {
    if (!form.elements.problem) return;
    comparisonStep("shown","clicked");
    const problem = form.elements.problem;
    problem.required = form.elements.issue.value === "yes";
    problem.hidden = !problem.required;
  });
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (form.elements.problem?.required && !form.elements.problem.value.trim()) {
      error.textContent = "请简单描述遇到的问题。";
      return;
    }
    if (!form.elements.idea.value.trim()) {
      error.textContent = "请填写一条具体的改进建议。";
      return;
    }
    send("feedback", Object.fromEntries(new FormData(form)));
  });
  for (const el of [invite, form]) el.addEventListener("click", e => {
    if (e.target.dataset.beta === "later") invite.hidden = true;
    if (e.target.dataset.beta === "try") {
      if (el === invite) inviteStep("shown","clicked");
      startTrial(el === invite ? inviteStep : null);
    }
    if (e.target.dataset.beta === "decline") send("decline");
  });
  let timer;
  function tryLayout() {
    if (!current.tried) send("try", {device:device()});
    if (timer || current.submitted || localStorage.getItem("nai_beta_prompt_v1")) return;
    let seconds = 0;
    timer = setInterval(() => {
      if (current.submitted || current.status === "revoked") return clearInterval(timer);
      if (!current.tried || document.hidden || !canInvite() || !canPrompt() || ++seconds < 25) return;
      clearInterval(timer);
      localStorage.setItem("nai_beta_prompt_v1", "1");
      openFeedback();
      card.open = true;
      requestAnimationFrame(() => card.scrollIntoView({block:"start"}));
    }, 1000);
  }
  card.addEventListener("toggle", () => { if (card.open) refresh(); });
  window.addEventListener("focus", refresh);
  setInterval(() => {
    if (!document.hidden && !current.approved && (current.submitted || current.status === "invited")) refresh();
  }, 60000);
  refresh();
  return { offer, tryLayout };
}
