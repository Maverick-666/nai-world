const percent = (num,total) => total ? Math.round(100*num/total) + "%" : "—";
const tile = (label,value) => `<div class="kpi-box"><span class="kpi-box-label">${label}</span><strong class="kpi-box-val">${value}</strong></div>`;

export function renderEntries(panel, funnels, kinds) {
  const labels = {
    lag_v5: ["卡顿回访","进入调研","点击问卷","提交成功"],
    laugh_v5: ["捧腹大笑偏好","进入调研","点击问卷","提交成功"],
    device: ["游玩设备","进入调研","点击问卷","提交成功"],
    source: ["玩家来源","进入调研","点击问卷","提交成功"],
    trial: ["主屏试玩入口",null,"点击试玩","切入新版"],
    invite: ["定向邀请",null,"立即试玩","切入新版"],
    comparison: ["新旧版对比","曾具备填答资格","开始作答","提交成功"],
  };
  panel.innerHTML = kinds.map(kind => {
    const c = funnels?.[kind];
    const [name,eligible,action,result] = labels[kind];
    if (!c) return `<p class="kpi-sub">${name} · 暂无入口数据</p>`;
    return `<div class="kpi-head">${name}<span class="kpi-sub">曝光后${action} · ${percent(c.clicked,c.shown)}</span></div>
      <div class="kpi-grid">
      ${eligible ? tile(eligible,c.eligible) : ""}
      ${tile("曝光",c.shown)}${tile(action,c.clicked)}${tile(result,c.completed)}</div>`;
  }).join("") + `<p class="kpi-sub">${kinds[0].endsWith("_v5") ? "V5.0" : "V4.3.3"} 起分入口累计，按浏览器去重。入口可见至少一半或直接操作计曝光。
    ${kinds.includes("trial") ? "主屏与定向邀请可能重叠。对比问卷以第一题可见计曝光，开始选择计作答。" : "仅计进入调研时尚未提交的浏览器。"}提交成功以客户端收到回执为准。</p>`;
}

function retention(n,total) {
  if (!total) return "—";
  if (n == null) return '<span class="waiting">待观察</span>';
  return `<b>${percent(n,total)}</b><small>${n}/${total}</small>`;
}

function table(headers,rows) {
  return `<div class="activity-scroll" tabindex="0"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([day,...cells])=>`<tr><th scope="row">${day}</th>${cells.map(n=>`<td>${n}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

export async function loadActivity(panel,password) {
  panel.textContent = "正在读取近 30 天数据…";
  let days;
  try {
    const response = await fetch("/api/admin?activity",{headers:{"X-Admin-Password":password},cache:"no-store"});
    days = (await response.json()).days;
    if (!response.ok || !Array.isArray(days)) throw new Error();
  } catch {
    panel.textContent = "暂未取得活跃数据，请刷新重试。";
    return;
  }
  if (!days.length) {
    panel.textContent = "近 30 天还没有记录。自 V4.3.4 开始统计，历史打开次数无法还原每日活跃。";
    return;
  }
  const today = days.find(d=>d.today);
  const label = d => d.today ? "今天" : d.date.slice(5);
  panel.innerHTML = `<section class="kpi-card">
    <div class="kpi-head">今日游玩<span class="kpi-sub">上海时间 · 今日尚未结束</span></div>
    <div class="kpi-grid activity-today">${tile("打开",today?.opened ?? 0)}${tile("实际游玩",today?.played ?? 0)}${tile("只打开",(today?.opened ?? 0)-(today?.played ?? 0))}${tile("游玩占比",percent(today?.played,today?.opened))}</div>
    <div class="kpi-head">每日活跃<span class="kpi-sub">近 30 天 · 只列有记录的日期</span></div>
    ${table(["日期","打开","新登记","回访","实际游玩","游玩占比"],days.map(d=>[label(d),d.opened,d.fresh,d.returning,d.played,
      `${percent(d.played,d.opened)}<div class="bar"><i style="width:${percent(d.played,d.opened)}"></i></div>`]))}
    <div class="kpi-sub">按浏览器每日去重。新登记和回访依据首次登记日，登记缺失时只计入总数。跨端或清理缓存可能改变标识。</div>
    </section>
    <section class="kpi-card">
      <div class="kpi-head">玩过之后，还会回来吗？
        <select class="input" aria-label="选择起始日浏览器分组"><option value="">全部浏览器</option><option value="newGroup">当日新登记</option><option value="oldGroup">当日回访</option></select>
      </div>
      <div class="kpi-sub">分母固定为起始日实际游玩的浏览器。后 72 小时从次日零点起算，期间重复游玩仅计一次。只打开指这三天曾打开、全程未玩。第 1、3、7 天分别看当天，不累计。</div>
      <div id="cohortTable"></div>
      <div class="kpi-sub">等对应自然日结束再计算。更新、宣传和节假日都可能影响回访，请结合发布记录比较。</div>
    </section>
    <section class="kpi-card">
      <div class="kpi-head">回访后先玩什么？</div>
      ${table(["日期","回访且游玩","日常互动","小游戏","跨图剧情"],days.map(d=>[label(d),d.oldGroup?.played||0,d.oldGroup?.scene||0,d.oldGroup?.game||0,d.oldGroup?.quest||0]))}
      <div class="kpi-sub">仅看回访浏览器当天首次记录到的玩法。先摸角色再进小游戏会归为日常互动。数据反映行为，回访原因请结合专访第二题。</div>
    </section>`;
  const select = panel.querySelector("select");
  function update() {
    const rows = days.map(d=>[label(d),select.value ? d[select.value] : d]).filter(([,g])=>g?.played);
    panel.querySelector("#cohortTable").innerHTML = rows.length ? table(
      ["起始日","游玩","72h 再玩","72h 只打开","第 1 天","第 3 天","第 7 天"],
      rows.map(([day,g])=>[day,g.played,...[g.within3,g.openOnly3,g.d1,g.d3,g.d7].map(n=>retention(n,g.played))])
    ) : "该分组暂时没有实际游玩记录。";
  }
  select.onchange = update;
  update();
}
