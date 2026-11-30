import { SoundEngine } from "./audio.js";
import { NailongEasterEgg } from "./easterEgg.js";
import { CommunityStore, SPECIES_CATALOG, LIVE_URL, formatCount } from "./community.js";
import { CrabScene } from "./scenes/crabScene.js";
import { BirdScene } from "./scenes/birdScene.js";
import { ElephantScene } from "./scenes/elephantScene.js";
import { RabbitScene } from "./scenes/rabbitScene.js";
import { ScorpionScene } from "./scenes/scorpionScene.js";
import { MouseScene } from "./scenes/mouseScene.js";
import { ShrimpScene } from "./scenes/shrimpScene.js";

const stageShell = document.getElementById("stageShell");
const stageFrame = document.getElementById("stageFrame");
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const themeToggle = document.getElementById("themeToggle");
const speciesBtns = Array.from(document.querySelectorAll("[data-species]"));
const toolPrimaryBtn = document.getElementById("toolPrimary");
const toolSecondaryBtn = document.getElementById("toolSecondary");
const toolTertiaryBtn = document.getElementById("toolTertiary");
const sizeBtn = document.getElementById("sizeBtn");
const sizePopover = document.getElementById("sizePopover");
const sizePopoverTitle = document.getElementById("sizePopoverTitle");
const scaleLabel = document.getElementById("scaleLabel");
const plumpLabel = document.getElementById("plumpLabel");
const entityScaleInput = document.getElementById("entityScale");
const entityPlumpInput = document.getElementById("entityPlump");
const soundBtn = document.getElementById("soundBtn");
const infoBtn = document.getElementById("infoBtn");
const guidePillText = document.getElementById("guidePillText");
const infoPopover = document.getElementById("infoPopover");
const fieldTagEl = document.getElementById("fieldTag");
const speciesTitleEl = document.getElementById("speciesTitle");
const speciesDescEl = document.getElementById("speciesDesc");
const speciesTipsEl = document.getElementById("speciesTips");
const speciesWarnEl = document.getElementById("speciesWarn");
const photoBtn = document.getElementById("photoBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const shutterFlash = document.getElementById("shutterFlash");
const toastEl = document.getElementById("toast");

const likeBtn = document.getElementById("likeBtn");
const likeCountEl = document.getElementById("likeCount");
const shareBtn = document.getElementById("shareBtn");
const visitCountEl = document.getElementById("visitCount");
const communityBtn = document.getElementById("communityBtn");
const footerNextBtn = document.getElementById("footerNextBtn");
const dexMiniBadge = document.getElementById("dexMiniBadge");
const communityModal = document.getElementById("communityModal");
const communityCloseBtn = document.getElementById("communityCloseBtn");
const modalTabs = Array.from(document.querySelectorAll(".modal-tab"));
const panelNext = document.getElementById("panelNext");
const panelRank = document.getElementById("panelRank");
const panelDex = document.getElementById("panelDex");
const votesLeftPill = document.getElementById("votesLeftPill");
const nextPollGrid = document.getElementById("nextPollGrid");
const nomsLeftPill = document.getElementById("nomsLeftPill");
const customNomForm = document.getElementById("customNomForm");
const customNomInput = document.getElementById("customNomInput");
const customNomSubmit = document.getElementById("customNomSubmit");
const customNomTags = document.getElementById("customNomTags");
const totalLikesPill = document.getElementById("totalLikesPill");
const speciesRankList = document.getElementById("speciesRankList");
const tabDexBadge = document.getElementById("tabDexBadge");
const dexStatusTitle = document.getElementById("dexStatusTitle");
const dexStatusDesc = document.getElementById("dexStatusDesc");
const laughDexGrid = document.getElementById("laughDexGrid");
const exportCertBtn = document.getElementById("exportCertBtn");

const audio = new SoundEngine();
const community = new CommunityStore();
const easterEgg = new NailongEasterEgg(audio, () => {
  const newlyUnlocked = community.recordLaugh(currentSpeciesId);
  if (newlyUnlocked) {
    const prog = community.getLaughProgress();
    const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId);
    if (prog.complete) {
      showToast("🏆 7/7 全物种破功通关！去右上角领纪念卡");
    } else {
      showToast(`🎉 解锁 ${sp ? sp.name : ""} 破功图鉴 (${prog.unlocked}/${prog.total})`);
    }
  }
});

const scenes = {
  crab: new CrabScene(audio),
  bird: new BirdScene(audio),
  elephant: new ElephantScene(audio),
  rabbit: new RabbitScene(audio),
  scorpion: new ScorpionScene(audio),
  mouse: new MouseScene(audio),
  shrimp: new ShrimpScene(audio),
};

// 支持 URL 参数直达指定物种（?species=crab / bird / elephant）
const urlParams = new URLSearchParams(window.location.search);
const requestedSpecies = urlParams.get("species");
let currentSpeciesId = scenes[requestedSpecies] ? requestedSpecies : "crab";
let activeScene = scenes[currentSpeciesId];

// 写实灰针织袖口人手贴图（全物种复用，参考 pet-the-cat.pages.dev）
const petHandImg = new Image();
let petHandLoaded = false;
petHandImg.onload = () => {
  petHandLoaded = true;
};
petHandImg.src = "assets/images/pet-hand.webp";

const handVisual = {
  alpha: 0,
  press: 0,
  tilt: 0,
  x: 480,
  y: 360,
};

let isNight = false;
let audioUnlockedOnce = false;
let canvasW = 960;
let canvasH = 600;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
let sceneTransitionAlpha = 0;

const input = {
  tool: "primary", // "primary" (手掌) | "secondary" (树枝 / 撒小米)
  active: false,
  down: false,
  x: 480,
  y: 360,
  lastX: 480,
  lastY: 360,
  speed: 0,
  isTouch: false,
};

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2000);
}

function resizeCanvas() {
  const rect = stageFrame.getBoundingClientRect();
  const prevW = canvasW;
  const prevH = canvasH;
  canvasW = Math.max(320, Math.round(rect.width));
  canvasH = Math.max(240, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);

  for (const sc of Object.values(scenes)) {
    sc.onResize(prevW, prevH, canvasW, canvasH);
  }
}

resizeCanvas();
scenes.crab.init(canvasW, canvasH);
scenes.bird.init(canvasW, canvasH);
scenes.elephant.init(canvasW, canvasH);
scenes.rabbit.init(canvasW, canvasH);
scenes.scorpion.init(canvasW, canvasH);
scenes.mouse.init(canvasW, canvasH);
scenes.shrimp.init(canvasW, canvasH);
window.addEventListener("resize", resizeCanvas);

/** 同步底部工具栏、物种档案卡与标题到当前选中物种 */
function applySpeciesUI(speciesId, withFade = true) {
  currentSpeciesId = speciesId;
  activeScene = scenes[speciesId];
  document.documentElement.setAttribute("data-habitat", speciesId);
  audio.setHabitat(speciesId);
  activeScene.setNightMode(isNight);
  easterEgg.reset();

  if (withFade) {
    sceneTransitionAlpha = 0.52;
  }

  for (const btn of speciesBtns) {
    const matched = btn.dataset.species === speciesId;
    btn.classList.toggle("is-active", matched);
    if (btn.getAttribute("role") === "radio") {
      btn.setAttribute("aria-checked", matched ? "true" : "false");
    }
  }

  const m = activeScene.meta;
  toolSecondaryBtn.setAttribute("aria-label", m.secondaryToolLabel);
  toolSecondaryBtn.setAttribute("title", m.secondaryToolTitle);
  if (m.tertiaryToolTitle) {
    toolTertiaryBtn.hidden = false;
    toolTertiaryBtn.setAttribute("aria-label", m.tertiaryToolLabel || m.tertiaryToolTitle);
    toolTertiaryBtn.setAttribute("title", m.tertiaryToolTitle);
  } else {
    toolTertiaryBtn.hidden = true;
  }
  sizePopoverTitle.textContent = m.sizeTitle;
  scaleLabel.textContent = m.scaleLabel;
  plumpLabel.textContent = m.plumpLabel;

  const sp = activeScene.getSizeParams();
  entityScaleInput.value = String(sp.scale);
  entityPlumpInput.value = String(sp.plump);

  fieldTagEl.textContent = m.tag;
  guidePillText.textContent = `${m.name}档案 · 玩法`;
  speciesTitleEl.innerHTML = `${m.name} <span class="latin">${m.latin}</span>`;
  speciesDescEl.textContent = m.desc;
  speciesTipsEl.innerHTML = (m.tips || [])
    .map((t) => `<li><span class="tip-label">${t.label}</span><span>${t.text}</span></li>`)
    .join("");
  speciesWarnEl.textContent = m.warn;

  setTool("primary");
  syncLikeButtonUI();
  if (!communityModal.hidden) {
    renderCommunityModal();
  }
}

async function autoUnlockAudioOnFirstGesture() {
  if (audioUnlockedOnce) return;
  audioUnlockedOnce = true;
  const ok = await audio.setEnabled(true);
  soundBtn.setAttribute("aria-checked", ok ? "true" : "false");
}

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvasW,
    y: ((e.clientY - rect.top) / rect.height) * canvasH,
  };
}

function updateCursorMode() {
  if (!input.active || input.isTouch) {
    stageFrame.removeAttribute("data-cursor");
    return;
  }
  if (input.tool === "secondary" || input.tool === "tertiary" || input.down) {
    stageFrame.setAttribute("data-cursor", "hidden");
  } else if (activeScene.isHoveringEasterHotspot()) {
    stageFrame.setAttribute("data-cursor", "pointer");
  } else {
    stageFrame.removeAttribute("data-cursor");
  }
}

canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  autoUnlockAudioOnFirstGesture();
  closePopovers();

  const p = getCanvasPoint(e);
  input.isTouch = e.pointerType === "touch";
  input.active = true;
  input.down = true;
  input.x = p.x;
  input.y = p.y;
  input.lastX = p.x;
  input.lastY = p.y;
  input.speed = 0;

  if (input.tool === "primary" && !input.isTouch) {
    handVisual.x = p.x;
    handVisual.y = p.y;
    handVisual.alpha = 1;
    handVisual.press = 0.72;
  }

  activeScene.onPointerDown(p, input, canvasW, canvasH, easterEgg);
  updateCursorMode();
});

canvas.addEventListener("pointermove", (e) => {
  const p = getCanvasPoint(e);
  input.isTouch = e.pointerType === "touch";
  input.active = true;

  const dx = p.x - input.x;
  const dy = p.y - input.y;
  const dist = Math.hypot(dx, dy);
  input.speed = input.speed * 0.55 + dist * 60 * 0.45;
  input.lastX = input.x;
  input.lastY = input.y;
  input.x = p.x;
  input.y = p.y;

  activeScene.onPointerMove(p, input, canvasW, canvasH, dist, easterEgg);
  updateCursorMode();
});

function handlePointerUp() {
  input.down = false;
  input.speed = 0;
  if (input.isTouch) {
    input.active = false;
  }
  updateCursorMode();
}

canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", handlePointerUp);
canvas.addEventListener("pointerleave", () => {
  if (!input.down) {
    input.active = false;
    updateCursorMode();
  }
});

stageFrame.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    autoUnlockAudioOnFirstGesture();
    activeScene.onKeyAction(canvasW, easterEgg);
  }
});

/** 物种切换绑定 */
for (const btn of speciesBtns) {
  btn.addEventListener("click", () => {
    autoUnlockAudioOnFirstGesture();
    const target = btn.dataset.species;
    if (target && target !== currentSpeciesId && scenes[target]) {
      applySpeciesUI(target, true);
    }
  });
}

function setTool(tool) {
  input.tool = tool;
  toolPrimaryBtn.classList.toggle("is-active", tool === "primary");
  toolPrimaryBtn.setAttribute("aria-checked", tool === "primary" ? "true" : "false");
  toolSecondaryBtn.classList.toggle("is-active", tool === "secondary");
  toolSecondaryBtn.setAttribute("aria-checked", tool === "secondary" ? "true" : "false");
  toolTertiaryBtn.classList.toggle("is-active", tool === "tertiary");
  toolTertiaryBtn.setAttribute("aria-checked", tool === "tertiary" ? "true" : "false");
  activeScene.onToolChange(tool);
  updateCursorMode();
}

toolPrimaryBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  setTool("primary");
});

toolSecondaryBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  setTool("secondary");
});

toolTertiaryBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  setTool("tertiary");
});

themeToggle.addEventListener("click", () => {
  isNight = !isNight;
  document.documentElement.setAttribute("data-theme", isNight ? "night" : "day");
  themeToggle.setAttribute("aria-pressed", isNight ? "true" : "false");
  for (const sc of Object.values(scenes)) {
    sc.setNightMode(isNight);
  }
  audio.setNightMode(isNight);
});

soundBtn.addEventListener("click", async () => {
  audioUnlockedOnce = true;
  const next = soundBtn.getAttribute("aria-checked") !== "true";
  const ok = await audio.setEnabled(next);
  soundBtn.setAttribute("aria-checked", ok ? "true" : "false");
});

function closePopovers() {
  sizePopover.hidden = true;
  sizeBtn.setAttribute("aria-expanded", "false");
  infoPopover.hidden = true;
  infoBtn.setAttribute("aria-expanded", "false");
}

sizeBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const willOpen = sizePopover.hidden;
  closePopovers();
  if (willOpen) {
    sizePopover.hidden = false;
    sizeBtn.setAttribute("aria-expanded", "true");
  }
});

infoBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  infoBtn.classList.remove("is-hinting");
  const willOpen = infoPopover.hidden;
  closePopovers();
  if (willOpen) {
    infoPopover.hidden = false;
    infoBtn.setAttribute("aria-expanded", "true");
  }
});

document.addEventListener("click", (e) => {
  if (!sizePopover.contains(e.target) && !infoPopover.contains(e.target)) {
    closePopovers();
  }
});

function syncSizeInputs() {
  activeScene.setSizeParams(Number(entityScaleInput.value), Number(entityPlumpInput.value));
}

entityScaleInput.addEventListener("input", syncSizeInputs);
entityPlumpInput.addEventListener("input", syncSizeInputs);

fullscreenBtn.addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await stageShell.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    showToast("当前浏览器不支持全屏模式");
  }
});

/** 咔嚓生态拍立得拍照导出（自动匹配当前物种编号与文案） */
photoBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  audio.playShutter();
  shutterFlash.classList.remove("is-flashing");
  void shutterFlash.offsetWidth;
  shutterFlash.classList.add("is-flashing");

  const pad = 34;
  const footerH = 74;
  const out = document.createElement("canvas");
  out.width = canvas.width + pad * 2;
  out.height = canvas.height + pad + footerH;
  const og = out.getContext("2d");

  const m = activeScene.meta;
  og.fillStyle = isNight ? "#122026" : "#FFFDF7";
  og.fillRect(0, 0, out.width, out.height);
  og.drawImage(canvas, pad, pad);

  og.strokeStyle = isNight ? "rgba(160, 210, 215, 0.2)" : "rgba(96, 72, 46, 0.16)";
  og.lineWidth = 2;
  og.strokeRect(pad, pad, canvas.width, canvas.height);

  const textY = pad + canvas.height + footerH * 0.56;
  og.fillStyle = isNight ? "#98D0C8" : currentSpeciesId === "bird" ? "#6C993C" : "#D49E24";
  og.font = `700 ${Math.round(13 * dpr)}px -apple-system, BlinkMacSystemFont, sans-serif`;
  og.fillText(m.tag, pad, textY - 8 * dpr);

  og.fillStyle = isNight ? "#E2EFFD" : "#3E3224";
  og.font = `600 ${Math.round(15 * dpr)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  og.fillText(easterEgg.active ? m.photoLaughCaption : m.photoCaption, pad, textY + 14 * dpr);

  const now = new Date();
  const stamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;
  og.textAlign = "right";
  og.fillStyle = isNight ? "#93B7D4" : "#7A6A58";
  og.font = `600 ${Math.round(12 * dpr)}px -apple-system, BlinkMacSystemFont, sans-serif`;
  og.fillText("nai-world.pages.dev · NAI WORLD", out.width - pad, textY - 8 * dpr);
  og.fillStyle = isNight ? "#7A9AB8" : "#8F8272";
  og.font = `500 ${Math.round(12 * dpr)}px -apple-system, sans-serif`;
  og.fillText(`${isNight ? m.nightTag : m.dayTag} · ${stamp}`, out.width - pad, textY + 13 * dpr);

  const link = document.createElement("a");
  link.download = `nai-${currentSpeciesId}-${Date.now()}.png`;
  link.href = out.toDataURL("image/png");
  link.click();
  showToast("已保存生态观察照片");
});

// === 全网统计 · 单物种实时点赞 · 独立「下一只 / 人气榜 / 破功图鉴」广场 ===

let activeModalTab = "next";

function syncLikeButtonUI() {
  const count = community.getSpeciesLikeCount(currentSpeciesId);
  const used = community.getUserSpeciesLikes(currentSpeciesId);
  const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId);
  likeCountEl.textContent = formatCount(count);
  likeBtn.classList.toggle("has-liked", used > 0);
  likeBtn.setAttribute("title", `给${sp ? sp.name : "当前物种"}点赞（已点 ${used}/20）`);
}

function spawnFloatingHeart() {
  const el = document.createElement("span");
  el.className = "like-float-heart";
  el.textContent = "+1 ♥";
  el.style.setProperty("--drift", `${Math.round((Math.random() - 0.5) * 32)}px`);
  likeBtn.appendChild(el);
  setTimeout(() => el.remove(), 750);
}

likeBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  const res = community.likeSpecies(currentSpeciesId);
  if (!res.ok) {
    if (res.reason === "limit") {
      const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId);
      showToast(`已给${sp ? sp.name : "它"}狂点满 ${res.max} 个赞啦！`);
    }
    return;
  }
  audio.playLikePop(res.used);
  likeBtn.classList.remove("is-popping");
  void likeBtn.offsetWidth;
  likeBtn.classList.add("is-popping");
  spawnFloatingHeart();
});

shareBtn.addEventListener("click", async () => {
  const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId) || SPECIES_CATALOG[0];
  const base =
    window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost"
      ? LIVE_URL
      : window.location.origin;
  const shareUrl = `${base}/?species=${sp.id}`;
  const shareText = `${sp.shareHook}\n直达观察箱：${shareUrl}`;

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareText);
    } else {
      const ta = document.createElement("textarea");
      ta.value = shareText;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast(`已复制「${sp.name}」分享文案与直达链接`);
  } catch {
    showToast("复制失败，请直接复制浏览器地址栏分享");
  }
});

function setModalTab(tabId) {
  activeModalTab = tabId;
  for (const btn of modalTabs) {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  }
  panelNext.hidden = tabId !== "next";
  panelRank.hidden = tabId !== "rank";
  panelDex.hidden = tabId !== "dex";
}

function renderCommunityModal() {
  // 1. 「下一只」实时投票网格
  const remaining = community.getRemainingVotes();
  votesLeftPill.textContent = remaining > 0 ? `剩余 ${remaining} 票` : "票已投完 ✓";
  const rankedCandidates = community.getRankedCandidates();
  nextPollGrid.innerHTML = rankedCandidates
    .map((c) => {
      const disabled = !c.voted && remaining <= 0;
      const btnLabel = c.voted ? "已投 ✓" : "投票";
      return `
        <div class="poll-card ${c.voted ? "is-voted" : ""}">
          <div class="poll-card-top">
            <div class="poll-card-title">
              <span class="poll-emoji" aria-hidden="true">${c.emoji}</span>
              <div style="min-width:0">
                <div class="poll-name">${c.name}</div>
                <div class="poll-vibe" title="${c.vibe}">${c.vibe}</div>
              </div>
            </div>
            <button
              class="poll-vote-btn ${c.voted ? "is-voted" : ""}"
              type="button"
              data-vote="${c.id}"
              ${disabled ? "disabled" : ""}
            >${btnLabel}</button>
          </div>
          <div class="poll-bar-row">
            <div class="poll-bar-track">
              <div class="poll-bar-fill" style="width:${Math.max(c.pct, c.votes > 0 ? 6 : 0)}%"></div>
            </div>
            <span class="poll-bar-meta">${formatCount(c.votes)} 票 · ${c.pct}%</span>
          </div>
        </div>
      `;
    })
    .join("");

  // 1b. 玩家自定义填写的「下一只」提名墙
  const nomsLeft = community.getRemainingNominations();
  nomsLeftPill.textContent = nomsLeft > 0 ? `还可填 ${nomsLeft} 个` : "名额已用完 ✓";
  customNomInput.disabled = nomsLeft <= 0;
  customNomSubmit.disabled = nomsLeft <= 0;

  customNomTags.innerHTML = "";
  if (community.customNominations.length === 0) {
    const emptyEl = document.createElement("span");
    emptyEl.className = "custom-nom-empty";
    emptyEl.textContent = "还没有玩家自定义提名，来写下第一个脑洞吧！";
    customNomTags.appendChild(emptyEl);
  } else {
    for (const item of community.customNominations.slice(0, 24)) {
      const voted = community.userNominations.has(item.name);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `custom-nom-chip${voted ? " is-voted" : ""}`;
      chip.dataset.customNom = item.name;
      chip.disabled = !voted && nomsLeft <= 0;
      chip.title = voted ? "你已支持该提名" : "点击 +1 支持该提名";

      const labelSpan = document.createElement("span");
      labelSpan.textContent = item.name;
      const countSpan = document.createElement("span");
      countSpan.className = "custom-nom-chip-count";
      countSpan.textContent = voted ? `${formatCount(item.votes)} ✓` : `${formatCount(item.votes)} +1`;

      chip.appendChild(labelSpan);
      chip.appendChild(countSpan);
      customNomTags.appendChild(chip);
    }
  }

  // 2. 全网单物种实时点赞人气榜
  const rankedSpecies = community.getRankedSpecies();
  const maxLikes = Math.max(1, rankedSpecies[0]?.likes || 0);
  const sumLikes = rankedSpecies.reduce((sum, s) => sum + s.likes, 0);
  totalLikesPill.textContent = `全网累计 ${formatCount(sumLikes)} 赞`;
  const medals = ["🥇", "🥈", "🥉"];

  speciesRankList.innerHTML = rankedSpecies
    .map((s, idx) => {
      const pct = s.likes > 0 ? Math.max(8, Math.round((s.likes / maxLikes) * 100)) : 0;
      const isCur = s.id === currentSpeciesId;
      return `
        <div class="rank-item ${isCur ? "is-current" : ""}">
          <span class="rank-medal">${medals[idx] || `#${idx + 1}`}</span>
          <div class="rank-main">
            <div class="rank-top">
              <div>
                <span class="rank-name">${s.emoji} ${s.name}</span>
                <span class="rank-habitat">${s.habitat}</span>
              </div>
              <span class="rank-likes">♥ ${formatCount(s.likes)}</span>
            </div>
            <div class="poll-bar-track">
              <div class="poll-bar-fill" style="width:${pct}%"></div>
            </div>
          </div>
          <button class="rank-jump-btn" type="button" data-jump-species="${s.id}">
            ${isCur ? "观察中" : "去撸它 →"}
          </button>
        </div>
      `;
    })
    .join("");

  // 3. 7/7 破功大笑图鉴
  const prog = community.getLaughProgress();
  tabDexBadge.textContent = `${prog.unlocked}/${prog.total}`;
  dexStatusTitle.textContent = prog.complete
    ? "🏆 已集齐 7 / 7 全部奶系生物破功大笑！"
    : `已捕获 ${prog.unlocked} / ${prog.total} 只奶系生物破功大笑`;
  dexStatusDesc.textContent = prog.complete
    ? "恭喜成为「NAI 首席生态观察员」！点击右侧即可保存专属纪念卡 PNG。"
    : "点击任意卡片可直达对应生态箱，按提示触发 4 秒破功大笑即可点亮。";

  laughDexGrid.innerHTML = SPECIES_CATALOG.map((s) => {
    const unlocked = community.laughDex.has(s.id);
    return `
      <button class="dex-card ${unlocked ? "is-unlocked" : ""}" type="button" data-jump-species="${s.id}">
        <div class="dex-card-head">
          <span class="dex-card-emoji" aria-hidden="true">${s.emoji}</span>
          <span class="dex-card-state">${unlocked ? "已破功 ✓" : "未解锁"}</span>
        </div>
        <div class="dex-card-name">${s.name} · ${s.habitat}</div>
        <div class="dex-card-hint">${unlocked ? "已收编 4 秒魔性破功名场面" : `线索：${s.hint}`}</div>
      </button>
    `;
  }).join("");
}

function syncCommunityUI() {
  visitCountEl.textContent = community.loaded ? formatCount(community.visits) : "—";
  const prog = community.getLaughProgress();
  dexMiniBadge.textContent = `${prog.unlocked}/${prog.total}`;
  dexMiniBadge.classList.toggle("is-complete", prog.complete);
  syncLikeButtonUI();
  if (!communityModal.hidden) {
    renderCommunityModal();
  }
}

function openCommunityModal(initialTab = "next") {
  closePopovers();
  setModalTab(initialTab);
  communityModal.hidden = false;
  renderCommunityModal();
  community.refreshStats();
}

function closeCommunityModal() {
  communityModal.hidden = true;
}

communityBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  openCommunityModal("next");
});

footerNextBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  openCommunityModal("next");
});

communityCloseBtn.addEventListener("click", closeCommunityModal);
communityModal.addEventListener("click", (e) => {
  if (e.target === communityModal) closeCommunityModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !communityModal.hidden) {
    closeCommunityModal();
  }
});

for (const tabBtn of modalTabs) {
  tabBtn.addEventListener("click", () => {
    setModalTab(tabBtn.dataset.tab);
    renderCommunityModal();
  });
}

nextPollGrid.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-vote]");
  if (!btn) return;
  autoUnlockAudioOnFirstGesture();
  const candidateId = btn.dataset.vote;
  const res = await community.voteNext(candidateId);
  if (res.ok) {
    audio.playLikePop(4);
    showToast("投票成功！已记入全网实时榜单");
  } else if (res.reason === "already") {
    showToast("已经给这只投过票啦");
  } else if (res.reason === "limit") {
    showToast(`每人最多投 ${res.max} 票，还可以在下方自己填写哦`);
  }
});

async function submitCustomNomination(name) {
  autoUnlockAudioOnFirstGesture();
  const res = await community.nominateCustom(name);
  if (res.ok) {
    audio.playLikePop(6);
    customNomInput.value = "";
    showToast(`已成功提名「${res.name}」并 +1 票！`);
  } else if (res.reason === "empty") {
    showToast("请先输入你想看的物种名称");
  } else if (res.reason === "already") {
    showToast(`已经支持过「${res.name}」啦`);
  } else if (res.reason === "limit") {
    showToast(`每人最多可填写或附议 ${res.max} 个自定义物种`);
  }
}

customNomForm.addEventListener("submit", (e) => {
  e.preventDefault();
  submitCustomNomination(customNomInput.value);
});

customNomTags.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-custom-nom]");
  if (!chip) return;
  submitCustomNomination(chip.dataset.customNom);
});

function handleModalJumpClick(e) {
  const btn = e.target.closest("[data-jump-species]");
  if (!btn) return;
  const target = btn.dataset.jumpSpecies;
  if (target && scenes[target]) {
    if (target !== currentSpeciesId) {
      applySpeciesUI(target, true);
    }
    closeCommunityModal();
  }
}

speciesRankList.addEventListener("click", handleModalJumpClick);
laughDexGrid.addEventListener("click", handleModalJumpClick);

exportCertBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  audio.playShutter();
  community.exportCertificatePNG();
  showToast("已保存 NAI 观察员破功纪念卡 PNG");
});

community.subscribe(syncCommunityUI);
community.init();

/** 绘制公共写实人手或当前场景的专属副道具光标 */
function drawCustomToolCursor(ctx) {
  if (input.tool === "secondary" && input.active && !input.isTouch) {
    activeScene.drawSecondaryCursor(ctx, input);
    return;
  }
  if (input.tool === "tertiary" && input.active && !input.isTouch && activeScene.drawTertiaryCursor) {
    activeScene.drawTertiaryCursor(ctx, input);
    return;
  }

  if (handVisual.alpha > 0.01 && petHandLoaded) {
    const scale = Math.min(1.18, Math.max(0.68, canvasW / 920));
    const lift = 1 - handVisual.press;
    const drawW = 355 * scale * (1 + lift * 0.055);
    const drawH = drawW * (petHandImg.naturalHeight / petHandImg.naturalWidth);
    const hotX = drawW * 0.21;
    const hotY = drawH * 0.145;

    ctx.save();
    ctx.globalAlpha = handVisual.alpha;
    ctx.translate(handVisual.x, handVisual.y - lift * 14 * scale);
    ctx.rotate(handVisual.tilt);

    ctx.save();
    ctx.shadowColor = `rgba(34, 32, 16, ${0.34 * handVisual.alpha})`;
    ctx.shadowBlur = (10 + lift * 14) * scale;
    ctx.shadowOffsetX = (9 + lift * 10) * scale;
    ctx.shadowOffsetY = (11 + lift * 14) * scale;
    ctx.drawImage(petHandImg, -hotX, -hotY, drawW, drawH);
    ctx.restore();

    ctx.restore();
  }
}

// 初始化初始物种 UI
applySpeciesUI(currentSpeciesId, false);

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const showHand = input.tool === "primary" && input.down && !input.isTouch;
  if (showHand) {
    handVisual.alpha = 1;
  } else {
    handVisual.alpha += (0 - handVisual.alpha) * Math.min(1, dt * 18);
  }
  handVisual.press += ((showHand ? 1 : 0) - handVisual.press) * Math.min(1, dt * 18);
  if (input.active) {
    const dx = input.x - handVisual.x;
    handVisual.x += dx * Math.min(1, dt * 28);
    handVisual.y += (input.y - handVisual.y) * Math.min(1, dt * 28);
    const targetTilt = Math.max(-0.14, Math.min(0.14, dx * 0.0045));
    handVisual.tilt += (targetTilt - handVisual.tilt) * Math.min(1, dt * 12);
  }

  activeScene.update(dt, input, canvasW, canvasH, isNight, easterEgg);
  audio.updateAmbience(dt, activeScene.getAmbienceMetric());
  easterEgg.update(dt);

  if (sceneTransitionAlpha > 0) {
    sceneTransitionAlpha = Math.max(0, sceneTransitionAlpha - dt * 2.2);
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  const shake = easterEgg.getCameraShake();
  const extraShake = activeScene.getExtraCameraShake ? activeScene.getExtraCameraShake() : { x: 0, y: 0 };
  const totalShakeX = shake.x + extraShake.x;
  const totalShakeY = shake.y + extraShake.y;
  if (totalShakeX !== 0 || totalShakeY !== 0) {
    ctx.translate(totalShakeX, totalShakeY);
  }

  activeScene.drawBackground(ctx, canvasW, canvasH);

  if (easterEgg.active) {
    easterEgg.draw(ctx, canvasW, canvasH);
  } else {
    activeScene.drawEntity(ctx, canvasW, canvasH);
  }

  drawCustomToolCursor(ctx);
  activeScene.drawForeground(ctx, canvasW, canvasH);

  // 物种切换瞬间的柔和呼吸转场遮罩
  if (sceneTransitionAlpha > 0.01) {
    ctx.fillStyle = isNight
      ? `rgba(10, 20, 26, ${sceneTransitionAlpha})`
      : `rgba(250, 247, 238, ${sceneTransitionAlpha})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  ctx.restore();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
