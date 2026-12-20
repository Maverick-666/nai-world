// 按本页的关卡、角色和难度分开计数。练习不改变正式挑战的连败数。
export function createCoach() {
  const losses = new Map();
  let buttons = [];
  function clear() {
    for (const button of buttons) button.remove();
    buttons = [];
  }
  function result(key, won, practice) {
    if (!practice) losses.set(key, won ? 0 : (losses.get(key) || 0) + 1);
    return losses.get(key) || 0;
  }
  function offer(container, count, scene, steps, practice) {
    clear();
    if (count < 2) return;
    const doc = container.ownerDocument;
    function add(label, action) {
      const button = doc.createElement("button");
      button.type = "button";
      if (container.id === "snakeArcadeActions") button.className = "snake-arcade-action";
      button.style.minHeight = "44px";
      button.textContent = label;
      button.onclick = action;
      container.append(button);
      buttons.push(button);
    }
    add("看演示", () => showDemo(doc, scene, steps));
    if (count >= 3) add("慢速练习", practice);
  }
  return {clear, result, offer};
}

// 演示只在结算后由玩家打开，不向游戏分发模拟操作。
function showDemo(doc, scene, steps) {
  const dialog = doc.createElement("dialog");
  dialog.style.cssText = "width:min(310px,90vw);border:0;border-radius:22px;padding:20px;background:#fff9ea;color:#37472f;font:600 15px/1.5 system-ui";
  dialog.setAttribute("aria-label", "操作演示");
  dialog.innerHTML = '<strong>跟着试一遍</strong><form method="dialog"><button style="width:100%;min-height:44px;background:#ffdc65;border:none;border-radius:18px;color:#483611">知道了</button></form>';
  const [actor, target, path] = {
    snake:["🐍","🪨","M28 65 H187 V24 H58"],
    turtle:["🐢","🪨","M23 60 Q70 60 93 26 T168 26 L245 26"],
    cat:["🐱","🐭","M22 60 Q72 60 102 24 T192 25 L242 57"],
    mouse:["🐭","🧀","M22 61 L88 23 H158 Q186 23 240 57"],
  }[scene];
  const obstacle = scene === "snake" || scene === "turtle";
  const targetX = scene === "turtle" ? 138 : 241;
  dialog.firstElementChild.insertAdjacentHTML("afterend", `
    <svg viewBox="0 0 270 88" aria-hidden="true" style="display:block;margin-top:10px;border-radius:14px;background:${scene === "turtle" ? "#cbeae9" : "#daebc6"}">
      <path d="${path}" stroke="#477851" stroke-width="3" stroke-dasharray="5 5" fill="none"/>
      <g font-size="28" text-anchor="middle">
        <text x="${targetX}" y="69">${target}</text>
        ${scene === "mouse" ? '<text x="118" y="34">🌸</text>' : ""}
        ${!obstacle ? '<text x="61" y="78">🐾</text>' : ""}
        <text id="actor" x="0" y="10">${actor}</text>
      </g>
    </svg>`);
  const actorIcon = dialog.querySelector("#actor");
  actorIcon.style.offsetPath = 'path("' + path + '")';
  actorIcon.style.offsetRotate = "0deg";
  const rows = steps.map((text,i) => {
    const row = doc.createElement("div");
    row.textContent = (i+1) + "　" + text;
    row.style.cssText = "margin:10px 0;padding:9px;border-radius:12px;background:#eee9d9";
    dialog.lastElementChild.before(row);
    return row;
  });
  doc.body.append(dialog);
  dialog.showModal();
  if (!doc.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    actorIcon.animate([{offsetDistance:"0%"},{offsetDistance:"100%"}],
      {duration:4500,iterations:Infinity});
    for (const [i,row] of rows.entries()) row.animate([
      {background:"#ffe085",transform:"translateX(4px)"},
      {background:"#ffe085",transform:"translateX(4px)",offset:.29},
      {background:"#eee9d9",transform:"none",offset:.34},
      {background:"#eee9d9",transform:"none"}
    ], {duration:4500,delay:1500*i,iterations:Infinity});
  }
  dialog.onclose = () => dialog.remove();
  dialog.onkeydown = event => event.stopPropagation();
}
