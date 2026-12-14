const deviceNames = { desktop: "电脑", tablet: "平板", both: "多端", mobile: "手机", other: "其他" };
const statuses = { invited: "等待接受", applied: "自主申请", active: "已获资格", declined: "已婉拒", revoked: "已取消" };
const labels = { new: "新版", classic: "经典版", both: "各有优点", easier: "更方便", same: "差不多", harder: "更麻烦", much: "明显提升", some: "有一点提升", none: "没有区别", roomier: "更宽敞", tighter: "更拥挤" };
const validId = id => /^d_[a-z0-9]{6,32}$/.test(id);
const occupied = r => ["invited", "active"].includes(r.status);

export function recommend(state, data) {
  const { entries, devices, opens, firstSeen } = data;
  const used = new Set(entries.map(r => r.deviceId));
  const suggestions = [];
  function add(group, rows, left) {
    for (const r of rows) {
      if (left <= 0) break;
      if (!validId(r.deviceId) || used.has(r.deviceId) || devices[r.deviceId] === "mobile") continue;
      suggestions.push({ ...r, group });
      used.add(r.deviceId);
      left--;
    }
  }
  add("rank", state.leaderboard.map(r => ({deviceId:r.deviceId, reason:`榜单第 ${r.rank} 名 · 已解锁 ${r.unlockedStates} 态`})), 4);
  const notes = [
    ...(state.playerInterview?.notes || []).map(r => ({deviceId:r.deviceId, text:r.frictionNote, type:"专访体验反馈"})),
    ...state.comments.filter(r => !r.private && (firstSeen[r.deviceId] || opens[r.deviceId])).map(r => ({...r,type:"公开留言"})),
  ].filter(r => r.text?.trim().length >= 6 && /建议|希望|体验|操作|不方便|太|卡|挡|按钮|难|优化|屏|问题|调整|改|bug/i.test(r.text));
  notes.sort((a,b) => (opens[b.deviceId]?.[0] || 0) - (opens[a.deviceId]?.[0] || 0) || b.text.length - a.text.length);
  add("feedback", notes.map(r => ({deviceId:r.deviceId, reason:r.type + " · " + r.text.slice(0,100)})), 2);
  return suggestions;
}

export async function loadBetaPanel(state, password, fmtTime, toast) {
  const list = document.getElementById("betaList");
  const lookup = document.getElementById("betaLookup");
  const headers = { "X-Admin-Password": password, "Content-Type":"application/json" };
  list.textContent = "正在读取内测名单…";
  lookup.oninput = null;
  let data;
  try {
    const res = await fetch("/api/admin?beta", { headers, cache:"no-store" });
    if (!res.ok) throw new Error();
    data = await res.json();
  } catch {
    list.textContent = "名单加载失败，请刷新重试。";
    return;
  }
  const ranks = new Map(state.leaderboard.map(r => [r.deviceId,r]));
  const { entries, devices, firstSeen, opens } = data;
  const suggested = recommend(state, data);
  const seats = entries.filter(occupied);
  const applications = entries.filter(r => r.status === "applied");
  const tablet = r => ["tablet","both"].includes(r.device) || devices[r.deviceId] === "tablet";
  applications.sort((a,b)=>Number(tablet(b))-Number(tablet(a)) || (opens[b.deviceId]?.[0] || 0) - (opens[a.deviceId]?.[0] || 0));
  const scored = entries.filter(r => r.feedback);
  const pending = scored.filter(r=>!r.approvedAt && !r.awardedAt);
  state.betaPending = pending.length;
  document.getElementById("cntPending").textContent = pending.length ? pending.length + " 待审" : "";
  const founders = entries.filter(r => r.awardedAt).sort((a,b) => a.awardedAt - b.awardedAt);
  function text(parent, tag, cls, value) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = value;
    parent.append(el);
    return el;
  }
  function card(r) {
    const { deviceId:id, feedback:f } = r;
    const name = ranks.get(id)?.name || "未上榜";
    const article = text(list,"article","item","");
    const main = text(article,"div","item-main","");
    const title = text(main,"div","item-title",name + " · " + (statuses[r.status] || (r.group === "feedback" ? "反馈推荐" : r.group ? "榜单推荐" : "手动查找")));
    text(title,"span","pill",deviceNames[r.device || devices[id]] || "设备未知");
    if (r.awardRevokedAt) text(title,"span","pill","称号已撤销");
    else if (r.approvedAt && !r.awardedAt) text(title,"span","pill","补偿候选");
    if (r.awardedAt) text(title,"span","pill","初代共创者");
    if (r.reason) text(main,"div","item-body",r.reason);
    text(main,"div","item-meta",id + " · 首次登记 " + fmtTime(firstSeen[id]));
    text(main,"div","item-meta",opens[id] ? `打开 ${opens[id][0]} 次 · 最近 ${fmtTime(opens[id][1])}` : "尚无新版本打开记录");
    if (r.tried) text(main,"div","item-meta","体验于 " + fmtTime(r.tried));
    if (f) text(main,"div","item-body",`${labels[f.layout]} · 切换${labels[f.switching]} · ${labels[f.space]} · ${f.problem || "未遇问题"}${f.idea ? " · 建议 " + f.idea : ""}`);
    const actions = text(article,"div","item-actions","");
    function button(label, action) {
      const el = text(actions,"button","btn " + (action === "unaward" ? "btn-danger" : action === "revoke" ? "btn-qualification" : "btn-soft"),label);
      el.onclick = async () => {
        const note = action === "unaward" ? "\n将释放 1 个名额，保留反馈、审核结果与试玩资格。不会自动递补。" : "";
        if (!confirm(`确定对 ${name}（${id}）执行「${label}」？${note}`)) return;
        el.disabled = true;
        try {
          const res = await fetch("/api/admin",{ method:"POST", headers, body:JSON.stringify({action:"beta_"+action,deviceId:id,group:r.group}) });
          if (res.ok && action === "award") toast((await res.json()).founder ? "已授予初代共创者" : "已通过，已列入补偿候选");
          else if (res.ok && action === "unaward") toast("称号已撤销，已释放 1 个名额");
          else if (res.ok && action === "restore") toast("称号已恢复");
          else toast(res.ok ? "已完成" : res.status===409 ? "状态有变，请核对名单" : "操作失败，请重试");
          await loadBetaPanel(state,password,fmtTime,toast);
        } catch { toast("网络异常，请刷新确认结果"); el.disabled = false; }
      };
    }
    if (!r.status) button("发送邀请","invite");
    if (r.status !== "active") button(r.status==="applied"?"批准申请":"直接发放","grant");
    if (occupied(r) || r.status === "applied") button(r.status==="applied"?"婉拒申请":r.status==="invited"?"撤回邀请":"取消资格","revoke");
    if (r.awardedAt) button("撤销称号","unaward");
    if (r.awardRevokedAt && founders.length < 10) button("恢复称号","restore");
    if (f && !r.awardedAt && !r.approvedAt) button(founders.length < 10 ? "通过并授予初代共创者" : "通过并列入补偿候选","award");
  }
  function render() {
    list.replaceChildren();
    const q = lookup.value.trim().toLowerCase();
    if (q) {
      const ids = new Set([...entries.map(r=>r.deviceId), ...ranks.keys(), ...Object.keys(firstSeen), ...Object.keys(opens)]);
      const found = [...ids].filter(id => id.includes(q) || ranks.get(id)?.name.toLowerCase().includes(q));
      if (!found.length && validId(q)) found.push(q);
      if (!found.length) list.textContent = "没有匹配的设备";
      for (const id of found.slice(0,30)) card([...entries,...suggested].find(r=>r.deviceId===id) || {deviceId:id});
      return;
    }
    text(list,"div","item-title",`初代共创者 ${founders.length}/10 · 已试玩 ${entries.filter(r=>r.tried).length} · 反馈 ${scored.length} · 待接受 ${entries.filter(r=>r.status==="invited").length}`);
    for (const [heading, rows] of [
      ["待审核反馈",pending],
      ["初代共创者 · 按通过顺序",founders],
      ["已通过 · 补偿候选（未发放）",scored.filter(r=>r.approvedAt && !r.awardedAt && !r.awardRevokedAt)],
      ["已撤销称号",entries.filter(r=>r.awardRevokedAt)],
      ["推荐邀请 · 每批榜单 4 位、反馈 2 位",suggested],
      ["历史申请 · 可直接试玩",applications],
      ["已邀请或已加入 · 暂无反馈",seats.filter(r=>!r.feedback)],
      ["已退出或取消",entries.filter(r=>!r.feedback && ["declined","revoked"].includes(r.status))],
    ]) {
      text(list,"div","kpi-head",heading);
      if (!rows.length) text(list,"div","kpi-sub","暂无记录");
      rows.forEach(card);
    }
  }
  lookup.oninput = render;
  render();
}
