const percent = (num,total) => total ? Math.round(100*num/total) + "%" : "—";
const tile = (label,value) => `<div class="kpi-box"><span class="kpi-box-label">${label}</span><strong class="kpi-box-val">${value}</strong></div>`;

export function renderEntries(panel, funnels, kinds) {
  const labels = {
    performance_v51: ["体验复测","进入调研","点击问卷","提交成功"],
    return_v51: ["回访动机","符合条件并进入调研","点击问卷","提交成功"],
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
  }).join("") + `<p class="kpi-sub">${kinds[0].endsWith("_v51") ? "本轮调研" : kinds[0].endsWith("_v5") ? "V5.0" : "V4.3.3"} 起分入口累计，按浏览器去重。入口可见至少一半或直接操作计曝光。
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
      <div class="kpi-sub">仅看回访浏览器当天首次记录到的玩法。拼图放对第一片计入小游戏，提示代放也计入。先摸角色再进小游戏会归为日常互动。数据反映行为，回访原因请结合专访第二题。</div>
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

export async function loadPerformance(panel,password,catalog) {
  panel.textContent = "正在读取加载情况…";
  let rows;
  try {
    const response = await fetch("/api/admin?performance",{headers:{"X-Admin-Password":password},cache:"no-store"});
    rows = (await response.json()).rows;
    if (!response.ok || !Array.isArray(rows)) throw new Error();
  } catch {
    panel.textContent = "加载统计暂不可用，请刷新重试。";
    return;
  }
  const phases = {enter:"进入游戏",module:"启动模块",scene:"初次场景",switch:"换物种",retry:"重试",feedback:"首个反馈"};
  const devices = {mobile:"手机",tablet:"平板",desktop:"电脑"};
  const names = Object.fromEntries(catalog.map(s=>[s.id,s.name]));
  Object.assign(names, {yard:"庭院大追捕",race:"龟兔赛跑"});
  panel.innerHTML = `<div class="kpi-head">加载与操作 · 近 7 天
    <select aria-label="筛选设备"><option value="">全部设备</option>
    ${Object.entries(devices).map(([id,name])=>`<option value="${id}">${name}</option>`).join("")}</select></div>
    <div class="timings"></div>
    <p class="kpi-sub">含今天（上海时间），按次数统计。设备由触控和屏幕估算。进入游戏包含启动模块和初次场景。首个反馈从场景就绪起算，含思考时间，仅统计有反馈的场景。等满 30 秒可与完成或中断重叠。加载中切走、转后台均算中断。断网可能漏报。</p>
    <div class="crab-load"></div><div class="frames"></div><div class="audio"></div>`;
  const filter = panel.querySelector("select");
  function render() {
    const groups = new Map();
    for (const r of rows) {
      if (filter.value && r.device !== filter.value) continue;
      const key = [r.version,r.phase,r.device,r.species].join(":");
      if (!groups.has(key)) groups.set(key,{...r,lt3:0,lt10:0,lt30:0,lt60:0,ge60:0,error:0,interrupted:0,waiting:0,smooth:0,occasional:0,frequent:0,fast:0,delayed:0,slow:0,timeout:0});
      const group = groups.get(key);
      group[r.bucket] = (group[r.bucket] || 0) + r.n;
    }
    const all = [...groups.values()];
    const crab = all.filter(r=>r.phase==="crabLoad");
    panel.querySelector(".crab-load").innerHTML = crab.length ? `<div class="kpi-head">奶蟹 · 3D 加载异常</div>
      ${table(["设备","场景页慢","场景页失败","海滩图慢","海滩图失败","主动切经典","版本"],
        crab.map(r=>[devices[r.device],r.pageSlow||0,r.pageError||0,r.beachSlow||0,r.beachError||0,r.classic||0,r.version]))}
      <p class="kpi-sub">进入或切换奶蟹 10 秒后仍在等待的阶段记为慢。场景页含脚本启动，海滩图含解码。两项并行加载，同一次可能先慢后失败或切到经典版。</p>` : "";
    const frames = all.filter(r=>r.phase==="frame");
    const audio = all.filter(r=>r.phase==="audio");
    panel.querySelector(".frames").innerHTML = `<div class="kpi-head">前台流畅度</div>
      ${frames.length ? table(["场景","设备","窗口数","无慢帧","低于 5%","至少 5%","版本"],
        frames.map(r=>[names[r.species],devices[r.device],r.smooth+r.occasional+r.frequent,r.smooth,r.occasional,r.frequent,r.version])) : "暂无记录"}
      <p class="kpi-sub">每页每场景首个连续 5 秒前台窗口，按帧间隔超过 50 毫秒的比例分组。短停留不计。只反映页面调度，含静止画面。</p>`;
    panel.querySelector(".audio").innerHTML = `<div class="kpi-head">音频启动</div>
      ${audio.length ? table(["场景","设备","低于 100 ms","100–<500 ms","500 ms 起","等满 3 秒","失败","版本"],
        audio.map(r=>[names[r.species],devices[r.device],r.fast,r.delayed,r.slow,r.timeout,r.error,r.version])) : "暂无记录"}
      <p class="kpi-sub">从初始化到 Web Audio 可运行。全景按场景创建，其他场景共用主音频。扬声器首响、素材解码需另测。</p>`;
    const data = all.filter(r=>phases[r.phase]).sort((a,b)=>b.waiting+b.error-a.waiting-a.error);
    panel.querySelector(".timings").innerHTML = data.length ? table(
      ["场景","阶段","设备","完成","失败","中断","等满 30 秒","<3 秒","3–<10","10–<30","30–<60","≥60 秒","版本"],
      data.map(r=>[names[r.species] || "启动前",phases[r.phase],devices[r.device],
        r.lt3+r.lt10+r.lt30+r.lt60+r.ge60,r.error,r.interrupted,r.waiting,r.lt3,r.lt10,r.lt30,r.lt60,r.ge60,r.version])
    ) : "暂无记录";
  }
  filter.onchange = render;
  render();
}

export async function loadFunnel(panel,password) {
  panel.textContent = "正在读取每日访问漏斗…";
  let days;
  try {
    const response = await fetch("/api/admin?funnel",{headers:{"X-Admin-Password":password},cache:"no-store"});
    days = (await response.json()).days;
    if (!response.ok || !Array.isArray(days)) throw new Error();
  } catch {
    panel.textContent = "每日访问漏斗暂不可用，请刷新重试。";
    return;
  }
  const labels = {open:"打开网页",enter:"点击进入",scene:"首场景就绪",input:"第一次主动操作",feedback:"第一次有效反馈",d1:"次日有效游玩"};
  const rows = days.map(day => [day.today ? "今天" : day.date.slice(5), ...Object.keys(labels).map(key => day[key] ?? 0)]);
  panel.innerHTML = `<div class="kpi-head">每日访问漏斗 · 当前版本近 30 天
    <span class="kpi-sub">按浏览器每日去重 · 次日数据需等自然日结束</span></div>
    ${rows.length ? table(["日期",...Object.values(labels)],rows) : "暂无漏斗记录"}
    <p class="kpi-sub">新老浏览器均计入。每一步单独计数，后一步不要求前一步由同一页面完成。有效反馈沿用现有日常互动、小游戏和跨图剧情判断。次日有效游玩指前一天产生有效反馈的浏览器，次日再次产生有效反馈。该表不等同于完整用户转化率。</p>`;
}

export async function loadBay(panel,password,catalog,device="") {
  panel.textContent = "正在读取奶章鱼统计…";
  let stats,first;
  try {
    const res = await fetch("/api/admin?bay&device="+device,{headers:{"X-Admin-Password":password},cache:"no-store"});
    ({stats,first} = await res.json());
    if (!res.ok || !stats) throw new Error();
  } catch {
    panel.textContent = "奶章鱼统计暂不可用，请刷新重试。";
    return;
  }
  const count = key => stats[key]?.count || 0;
  const reach = key => stats[key]?.browsers || 0;
  const ratio = (key,total) => percent(count(key),count(total));
  const rows = labels => Object.entries(labels).map(([key,label])=>[label,count(key),reach(key)]);
  const next = catalog.filter(s=>count("to_"+s.id)).map(s=>[s.name,count("to_"+s.id),count("play_"+s.id)]);
  panel.innerHTML = `<div class="kpi-head">奶章鱼 · 近 7 天
    <select aria-label="奶章鱼设备"><option value="">全部设备</option><option value="mobile">手机</option>
    <option value="tablet">平板</option><option value="desktop">电脑</option></select></div>
    <div class="kpi-grid">${tile("浅湾浏览器",reach("probe"))}${tile("WebGL 2 不可用",ratio("fallback","probe"))}
    ${tile("3D 就绪后互动",ratio("active","interactive"))}${tile("互动后玩到第二类",ratio("second","active"))}</div>
    <p class="kpi-sub">${first ? "窗口内首条记录 "+new Date(first).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})+"（北京时间）" : "暂无记录"}。按进入浅湾的次数算比例，同一浏览器可多次进入。仅含更新后实际收到的记录。</p>
    ${table(["浅湾进度","访问次数","浏览器"],rows({probe:"检测 3D",fallback:"未取得 WebGL 2",ready:"画面就绪（含静态）",interactive:"3D 就绪",active:"发生互动",second:"同次体验两类以上",switch:"换到其他物种",played:"换后继续互动"}))}
    ${table(["接不住啦","次数","浏览器"],rows({start:"开局",finish:"自然结算",quit:"中途点退出",repeat:"同次访问追加开局",again:"其中点再来一局"}))}
    ${table(["浅湾互动","次数","浏览器"],rows({touch:"触摸",sand:"点沙地",feed:"投虾",coconut:"坐进椰壳",egg_home:"双壳合拢",jar:"钻入陶罐",arch:"穿过拱门",pickup:"拿到珍珠",pearl:"送回珍珠",ink:"喷墨",search:"开始躲藏",egg_hide:"找到奶章鱼"}))}
    ${next.length ? table(["离开后首站","就绪次数","继续互动次数"],next) : ""}
    <p class="kpi-sub">同一访问内拿珠与还珠算一类，椰壳、喷墨躲藏、接珠也各算一类。结算与退出按实际动作统计，关闭页面不算点退出。仅统计切换后的首个就绪物种。</p>`;
  const select = panel.querySelector("select");
  select.value = device;
  select.onchange = () => loadBay(panel,password,catalog,select.value);
}

export async function loadEgg(panel,password,device="") {
  panel.textContent = "正在读取奶蛋统计…";
  let stats;
  try {
    const res = await fetch("/api/admin?egg&device="+device,{headers:{"X-Admin-Password":password},cache:"no-store"});
    ({stats} = await res.json());
    if (!res.ok || !stats) throw new Error();
  } catch {
    panel.textContent = "奶蛋统计暂不可用，请刷新重试。";
    return;
  }
  const labels = {tap:"轻戳",squish:"捏捏与拉伸",hand:"牵牵小手",rock:"不倒翁",cry:"戳哭",comfort:"哄好",
    lamp:"拍灯",oracle:"问问奶蛋 · 举牌",feather:"羽毛触碰",sneeze:"打喷嚏",wake:"戳醒",nestle:"睡梦轻抚",calm:"安抚噩梦"};
  const ready = stats.ready?.browsers || 0;
  const rows = Object.entries(labels).map(([key,label])=>{
    const {count=0,browsers=0,repeat=0} = stats[key] || {};
    return [label,browsers,percent(browsers,ready),repeat,count];
  }).sort((a,b)=>b[1]-a[1] || b[3]-a[3] || b[4]-a[4]);
  panel.innerHTML = `<div class="kpi-head">奶蛋玩法 · 近 7 天
    <select aria-label="奶蛋设备"><option value="">全部设备</option><option value="mobile">手机</option>
    <option value="tablet">平板</option><option value="desktop">电脑</option></select></div>
    <div class="kpi-grid">${tile("3D 就绪浏览器",ready)}${tile("有互动的浏览器",stats.active?.browsers || 0)}</div>
    ${ready ? table(["玩法","浏览器","参与率","多次来玩","触发次数"],rows) : "暂无奶蛋记录"}
    <p class="kpi-sub">按玩法去重浏览器数排序。参与率以本版本 3D 奶蛋就绪浏览器为分母。“多次来玩”指至少两次进入都触发该玩法的浏览器，可在同一天。一次操作可能同时触发动作和彩蛋，行间有重叠。仅统计收到的记录，不采集提问内容。</p>`;
  const select = panel.querySelector("select");
  select.value = device;
  select.onchange = () => loadEgg(panel,password,select.value);
}
