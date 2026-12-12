export function setupBeta({ deviceId, updateAccess, canInvite, showToast }) {
  const card = document.getElementById("betaCard");
  const summary = document.getElementById("betaSummary");
  const form = document.getElementById("betaForm");
  const status = document.getElementById("betaStatus");
  const invite = document.getElementById("betaInvite");
  const error = document.getElementById("betaError");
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
    let title = "首期内测 · 生态观察界面";
    let copy = "招募 10 位奶家人，体验更大的画布和左右工具栏。请用准备试玩的电脑或平板申请，资格只在当前浏览器生效。";
    let html = "";
    if (stage === "none") {
      html = question("device","你准备用什么设备体验？",{desktop:"电脑",tablet:"平板",both:"两种都用"}) +
        '<label><input type="checkbox" name="willing" required> 我愿意在体验后反馈使用感受</label><button class="survey-submit-btn">提交申请</button>';
    } else if (stage === "applied") {
      title = "内测申请已收到";
      copy = "作者确认后，请用同一浏览器回来，右下角会出现「体验新版」。";
    } else if (stage === "invited") {
      title = "你有一封内测邀请";
      copy = "想和我们一起试试新的观察界面吗？接受后可自由切换新旧布局。";
      html = '<div class="announce-actions"><button type="button" class="announce-secondary-btn" data-beta="decline">下次一定</button><button type="button" class="announce-primary-btn" data-beta="accept">接受邀请</button></div>';
    } else if (stage === "active") {
      title = "已获内测资格";
      copy = "请在宽屏窗口点右下角「体验新版」。若未显示，请放大窗口或横放平板，让画布有足够空间。";
      if (tried && !submitted) {
        title = "内测反馈 · 说说你的感受";
        copy = "喜欢旧版也没关系。作者确认反馈有效后，会授予永久称号「初代共创者」。";
        html = question("layout","1. 你更喜欢哪种布局？",{new:"新版",classic:"经典版",both:"各有优点"}) +
          question("switching","2. 切换物种更方便了吗？",{easier:"更方便",same:"差不多",harder:"更麻烦"}) +
          question("space","3. 更大的画布提升了体验吗？",{much:"明显提升",some:"有一点",none:"没有区别"}) +
          question("issue","4. 遇到过遮挡、错位或卡顿吗？",{no:"没有",yes:"有"}) +
          '<textarea class="survey-note-input" name="problem" maxlength="240" aria-label="问题描述" placeholder="在哪个场景，遇到了什么问题？" hidden></textarea>' +
          '<label>5. 如果只改一个地方，你想改哪里？（选填）<textarea class="survey-note-input" name="idea" maxlength="240"></textarea></label>' +
          '<button class="survey-submit-btn">提交内测反馈</button>';
      }
    } else copy = "本次体验资格已结束，谢谢你关注奶家人共创计划。";
    if (submitted) {
      title = founder ? "🏅 初代共创者" : "反馈已交给作者";
      copy = founder ? "谢谢你陪我们打磨第一版。永久称号会显示在玩家榜和拍立得上。" : "谢谢你！作者确认反馈有效后，会为你发放「初代共创者」称号。";
    }
    summary.textContent = title;
    status.textContent = copy;
    form.innerHTML = html;
    form.hidden = !html;
    if (stage !== "invited") invite.hidden = true;
    updateAccess(current);
  }

  function offer() {
    if (!shown && current.status === "invited" && canInvite()) {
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
      if (action === "accept") showToast("已接受邀请，宽屏下可在右下角体验新版");
      if (action === "try") showToast("试玩后，去「关于作者 · 反馈」填写内测反馈");
      if (action === "feedback" || action === "apply") card.scrollIntoView({block:"nearest"});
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
    const fields = Object.fromEntries(new FormData(form));
    if (current.status === "none") send("apply", {device:fields.device, willing:!!fields.willing});
    else send("feedback", fields);
  });
  for (const el of [invite, form]) el.addEventListener("click", e => {
    if (e.target.dataset.beta) send(e.target.dataset.beta);
  });
  card.addEventListener("toggle", () => { if (card.open) refresh(); });
  window.addEventListener("focus", refresh);
  setInterval(() => {
    if (!document.hidden && ["active","invited","applied"].includes(current.status)) refresh();
  }, 60000);
  refresh();
  return { offer, tryLayout: () => { if (!current.tried) send("try"); } };
}
