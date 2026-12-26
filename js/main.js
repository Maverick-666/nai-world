import { firstImagesReady, restoringImages, setImageScene, switchSceneImages, trackSceneImages, weakNetwork } from "./imgLoader.js";
import { community, activity, bay, eggMetrics, loadMetrics, funnel, sendTiming } from "./session.js";
import { createCoach } from "./coach.js";
import { createFrameSampler, observeAudio } from "./loadMetrics.js";
import { createFunnel, isFirstVisit, observeOffer } from "./feedback.js?v=4.4-archive";
import { SoundEngine } from "./audio.js?v=5.0.0";
import { viewport } from "./viewport.js?v=4.0.0-p0";
import { NailongEasterEgg } from "./easterEgg.js?v=3.3.2";
import { HabitatPropShow } from "./propEasterEgg.js?v=2.4.0";
import { HabitatHandController } from "./hands.js?v=4.1.4";
import { ScreenWaterOverlay } from "./screenWater.js?v=3.2.0";
import {
  SPECIES_CATALOG,
  APP_VERSION,
  LIVE_URL,
  EGG_RIDDLES,
  isEggStateKey,
  formatCount,
  isSpeciesNew,
  generateRandomNaiName,
} from "./community.js?v=5.3.1";
import { V5_SURVEYS, showDetail } from "./v5-surveys.js";
import { FEEDBACK_REVISION, SURVEY_RESPONSE_KEYS } from "./release.js?v=5.3.1";
import { PanoramaScene } from "./scenes/panoramaScene.js";
import { FoxDock } from "./scenes/foxDock.js";

const stageShell = document.getElementById("stageShell");
const stageFrame = document.getElementById("stageFrame");
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const themeToggle = document.getElementById("themeToggle");
const landscapeBtn = document.getElementById("landscapeBtn");
const layoutSwitch = document.getElementById("layoutSwitch");
const dockSeries = document.getElementById("dockSeries");
const speciesDock = document.getElementById("speciesDock");
const speciesDockTrack = document.getElementById("speciesDockTrack");
const dockPrevBtn = document.getElementById("dockPrevBtn");
const dockNextBtn = document.getElementById("dockNextBtn");
const dockScrollTrack = document.getElementById("dockScrollTrack");
const galleryBtn = document.getElementById("galleryBtn");
const speciesBtns = Array.from(document.querySelectorAll("#speciesDockTrack [data-species]"));
const toolPrimaryBtn = document.getElementById("toolPrimary");
const toolSecondaryBtn = document.getElementById("toolSecondary");
const toolTertiaryBtn = document.getElementById("toolTertiary");
const toolQuaternaryBtn = document.getElementById("toolQuaternary");
const toolQuestBallBtn = document.getElementById("toolQuestBall");
const questExitBtn = document.getElementById("questExitBtn");
const chickenRetryLevelBtn = document.getElementById("chickenRetryLevelBtn");
const chickenSexBtn = document.getElementById("chickenSexBtn");
const chickenCatchAction = document.getElementById("chickenCatchAction");
const raceControls = document.getElementById("raceControls");
const raceStepBtn = document.getElementById("raceStepBtn");
const raceStepIcon = document.getElementById("raceStepIcon");
const raceCarrotBtn = document.getElementById("raceCarrotBtn");
const raceEnergyRing = document.getElementById("raceEnergyRing");
const raceRetryBtn = document.getElementById("raceRetryBtn");
const eggOracleBar = document.getElementById("eggOracleBar");
const eggOracleInput = document.getElementById("eggOracleInput");
const eggOracleRandomBtn = document.getElementById("eggOracleRandomBtn");
const toolHintPill = document.getElementById("toolHintPill");
const snakeFluteBar = document.getElementById("snakeFluteBar");
const snakeFluteSong = document.getElementById("snakeFluteSong");
const snakeSongSwitchBtn = document.getElementById("snakeSongSwitchBtn");
const snakeFluteBtns = Array.from(document.querySelectorAll("#snakeFluteBar [data-flute-hole]"));
const snakeFluteProgressFill = document.getElementById("snakeFluteProgressFill");
const snakePad = document.getElementById("snakePad");
const snakeArcadeControls = document.getElementById("snakeArcadeControls");
const snakeArcadeContinue = document.getElementById("snakeArcadeContinue");
const snakeArcadeAction = document.getElementById("snakeArcadeAction");
const snakeArcadeLbBtn = document.getElementById("snakeArcadeLbBtn");
const authorInboxModal = document.getElementById("authorInboxModal");
const authorInboxCloseBtn = document.getElementById("authorInboxCloseBtn");
const authorInboxMessage = document.getElementById("authorInboxMessage");
const authorInboxForm = document.getElementById("authorInboxForm");
const authorInboxReplyInput = document.getElementById("authorInboxReplyInput");
const authorInboxDismissBtn = document.getElementById("authorInboxDismissBtn");
const authorInboxSubmitBtn = document.getElementById("authorInboxSubmitBtn");
const sizeBtn = document.getElementById("sizeBtn");
const sizePopover = document.getElementById("sizePopover");
const sizePopoverTitle = document.getElementById("sizePopoverTitle");
const scaleLabel = document.getElementById("scaleLabel");
const plumpLabel = document.getElementById("plumpLabel");
const entityScaleInput = document.getElementById("entityScale");
const entityPlumpInput = document.getElementById("entityPlump");
const soundBtn = document.getElementById("soundBtn");
const volumePopover = document.getElementById("volumePopover");
const volumeSlider = document.getElementById("volumeSlider");
const volumeValLabel = document.getElementById("volumeValLabel");
const volumeMuteBtn = document.getElementById("volumeMuteBtn");
const announceModal = document.getElementById("announceModal");
const announceCloseBtn = document.getElementById("announceCloseBtn");
const announceConfirmBtn = document.getElementById("announceConfirmBtn");
const announceV5Btn = document.getElementById("announceV5Btn");
const infoBtn = document.getElementById("infoBtn");
const guidePillText = document.getElementById("guidePillText");
const secretClueBtn = document.getElementById("secretClueBtn");
const secretClueFull = document.getElementById("secretClueFull");
const secretClueCompact = document.getElementById("secretClueCompact");
const clueModal = document.getElementById("clueModal");
const clueCloseBtn = document.getElementById("clueCloseBtn");
const clueModalKicker = document.getElementById("clueModalKicker");
const clueModalTitle = document.getElementById("clueModalTitle");
const clueIntroBanner = document.getElementById("clueIntroBanner");
const clueCardList = document.getElementById("clueCardList");
const clueAllowance = document.getElementById("clueAllowance");
const clueInviteBtn = document.getElementById("clueInviteBtn");
const infoPopover = document.getElementById("infoPopover");
const fieldTagEl = document.getElementById("fieldTag");
const speciesTitleEl = document.getElementById("speciesTitle");
const speciesDescEl = document.getElementById("speciesDesc");
const speciesTipsEl = document.getElementById("speciesTips");
const speciesWarnEl = document.getElementById("speciesWarn");
const photoBtn = document.getElementById("photoBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const shutterFlash = document.getElementById("shutterFlash");
const stageLoading = document.getElementById("stageLoading");
const toastEl = document.getElementById("toast");
const loadingCaption = document.getElementById("loadingCaption");
const loadingPicture = stageLoading.querySelector(".loading-picture");
const sceneProgress = stageLoading.querySelector(".scene-progress");
const sceneRetry = document.getElementById("sceneRetry");
const loadingLines = {
  crab: "奶蟹正在磨钳子", bird: "奶鸟正打着盹", elephant: "奶象正在吃西瓜",
  rabbit: "奶兔正啃着胡萝卜", scorpion: "奶蝎正在晒太阳", mouse: "奶鼠在找奶酪",
  shrimp: "奶虾正在伸懒腰", cat: "奶猫趴在爬架上睡着了", dog: "奶狗在等你扔飞盘",
  penguin: "双奶企鹅正在滑冰", pterosaur: "奶翼龙正在兜风", turtle: "奶龟正在探水温",
  egg: "奶蛋正在想答案", chicken: "奶鸡正在找玉米", capybara: "奶水豚正在泡温泉",
  snake: "奶蛇正等着听曲子", teabag: "奶茶包在等水开", lamp: "奶灯正为你照亮书桌",
  octopus: "奶章鱼正在舒展腕足", panda: "奶熊猫在挑嫩竹子", fox: "奶狐狸正竖着耳朵听",
};
let sceneTimeout, classicTimer;
const startupClassic = document.getElementById("startupClassic");
const sceneClassic = document.getElementById("sceneClassic");
function offerClassic(reason) {
  if (stageLoading.hidden || pendingModule || !(activeScene instanceof PanoramaScene) || currentSpeciesId !== "crab") return;
  const button = document.body.classList.contains("startup-active") ? startupClassic : sceneClassic;
  if (reason && !document.hidden) sendTiming("crabLoad","crab",(activeScene.decoding ? "beach" : "page") + reason);
  button.hidden = false;
}
startupClassic.onclick = sceneClassic.onclick = () => {
  if (currentSpeciesId !== "crab" || !(activeScene instanceof PanoramaScene)) return;
  document.getElementById("startupRetry").hidden = true;
  document.getElementById("startupProgressText").textContent = "正在切换到经典奶蟹…";
  sendTiming("crabLoad","crab","classic");
  activeScene.host.classicCrab();
};
function loadingFailed(reason) {
  if (stageLoading.hidden) return;
  clearTimeout(classicTimer);
  offerClassic(reason);
  sceneRetry.hidden = false;
  loadingCaption.textContent = "加载有点慢，可以重试或换一只";
}
window.addEventListener("nai:scene-error", () => {
  loadMetrics.stop("error");
  loadingFailed("Error");
});
let warmTimer;
function beginLoading(id, phase = "switch") {
  clearTimeout(warmTimer);
  clearTimeout(classicTimer);
  startupClassic.hidden = sceneClassic.hidden = true;
  if (id === "crab" && !sceneModules.crab) classicTimer = setTimeout(() => offerClassic("Slow"), 10000);
  setImageScene(null);
  if (!document.hidden) loadMetrics.begin(id, phase, phase === "enter" ? performance.getEntriesByName("nai-enter")[0]?.startTime : undefined);
  stopFirstHint();
  clearTimeout(sceneTimeout);
  sceneTimeout = setTimeout(() => {
    loadMetrics.slow();
    loadingFailed();
  }, 30000);
  sceneRetry.hidden = true;
  sceneProgress.removeAttribute("aria-valuenow");
  sceneProgress.firstElementChild.style.width = "";
  loadingCaption.textContent = loadingLines[id];
  // 复用 img 时浏览器会保留上一张位图，甚至套上奶猫九宫格的裁切。
  if (!document.body.classList.contains("startup-active")) {
    const image = new Image();
    image.id = "loadingAnimal";
    image.alt = "";
    image.hidden = true;
    image.classList.toggle("cat", id === "cat");
    image.onload = () => { image.hidden = false; };
    loadingPicture.replaceChildren(image);
    image.src = id === "egg" ? "assets/images/egg-remake4.webp" : "assets/images/loading-v51/" + id + ".webp";
  }
  stageLoading.hidden = false;
}
function reportLoading(done, total, message) {
  if (stageLoading.hidden) return;
  if (message) loadingCaption.textContent = message;
  const percent = Math.floor(95 * done / total);
  sceneProgress.setAttribute("aria-valuenow", percent);
  sceneProgress.firstElementChild.style.width = percent + "%";
  if (document.body.classList.contains("startup-active")) {
    window.dispatchEvent(new CustomEvent("nai:scene-progress", { detail: { done, total, message } }));
  }
}
const LAST_SPECIES_KEY = "nai:last-species:v1";
const LAST_CHALLENGE_KEY = "nai:last-challenge:v1";
function readLastSpecies() {
  try {
    const id = localStorage.getItem(LAST_SPECIES_KEY);
    return id && SCENE_FACTORIES[id] ? id : "";
  } catch { return ""; }
}
function rememberLastSpecies(id) {
  if (!SCENE_FACTORIES[id]) return;
  try { localStorage.setItem(LAST_SPECIES_KEY, id); } catch {}
}
function readLastChallenge() {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_CHALLENGE_KEY) || "null");
    if (value?.type === "snake" && value.species === "snake") return value;
    if (value?.type === "yard" && value.species === "cat" &&
        ["mouse", "cat"].includes(value.role) && typeof value.hard === "boolean" &&
        (value.lead == null || (Number.isInteger(value.lead) && value.lead >= 2 && value.lead <= 12))) return value;
    if (value?.type === "race" && value.species === "turtle") {
      if (value.day === 1) return value;
      const race = JSON.parse(localStorage.getItem("nai_world_turtle_race_prog_v1") || "null");
      if (value.day === 2 && race?.day1Won && !race.day2Won) return value;
    }
    return null;
  } catch { return null; }
}
function rememberLastChallenge(value) {
  try { localStorage.setItem(LAST_CHALLENGE_KEY, JSON.stringify(value)); } catch {}
}
function completeChallenge(species) {
  if (readLastChallenge()?.species !== species) return;
  try { localStorage.removeItem(LAST_CHALLENGE_KEY); } catch {}
}
let pendingChallenge = null;
function startupReady() {
  if (pendingModule) return;
  setImageScene(activeScene);
  if (!(activeScene instanceof PanoramaScene)) {
    // 先让场景接收手势。尚未预热时，实际操作仍会直接请求对应素材。
    warmTimer = setTimeout(() => {
      easterEgg.ensureSpeciesLoaded(currentSpeciesId);
      handController.ensureLoaded(handController.speciesId);
      if (!audio.habitatWarmed) audio.preloadHabitat(currentSpeciesId);
      activeScene?.warmAssets?.();
    }, weakNetwork() ? 600 : 250);
  }
  rememberLastSpecies(currentSpeciesId);
  bay.ready(currentSpeciesId);
  loadMetrics.ready();
  funnel("scene", currentSpeciesId);
  clearTimeout(sceneTimeout);
  clearTimeout(classicTimer);
  startupClassic.hidden = sceneClassic.hidden = true;
  stageLoading.hidden = true;
  if (pendingChallenge) {
    const challenge = pendingChallenge;
    pendingChallenge = null;
    prepareChallenge(challenge);
  } else {
    if (actionHints.checked || currentSpeciesId === "egg") showActionHint();
    else scheduleFirstHint();
  }
  if (document.body.classList.contains("startup-active")) {
    window.dispatchEvent(new Event("nai:startup-ready"));
  }
}

const likeBtn = document.getElementById("likeBtn");
const likeCountEl = document.getElementById("likeCount");
const shareBtn = document.getElementById("shareBtn");
const communityBtn = document.getElementById("communityBtn");
const changelogBtn = document.getElementById("changelogBtn");
const modalChangelogBtn = document.getElementById("modalChangelogBtn");
const changelogModal = document.getElementById("changelogModal");
const changelogCloseBtn = document.getElementById("changelogCloseBtn");
const changelogList = document.getElementById("changelogList");

const galleryModal = document.getElementById("galleryModal");
const puzzleDialog = document.getElementById("puzzleDialog");
const galleryCloseBtn = document.getElementById("galleryCloseBtn");
const gallerySeriesTabs = Array.from(document.querySelectorAll("#gallerySeriesTabs [data-gallery-series]"));
const galleryOrderNote = document.getElementById("galleryOrderNote");
const galleryCountPill = document.getElementById("galleryCountPill");
const galleryResumeBtn = document.getElementById("galleryResumeBtn");
const galleryGrid = document.getElementById("galleryGrid");

const aboutBtn = document.getElementById("aboutBtn");
const aboutDot = document.getElementById("aboutDot");
const playEnvTip = document.getElementById("playEnvTip");
const playEnvTipText = document.getElementById("playEnvTipText");
const playEnvTipClose = document.getElementById("playEnvTipClose");
const aboutModal = document.getElementById("aboutModal");
const aboutCloseBtn = document.getElementById("aboutCloseBtn");
const aboutTabs = Array.from(document.querySelectorAll(".about-tab"));
const returnLink = document.querySelector('[data-open="return_v51"]');
const aboutSurveyDot = document.getElementById("aboutSurveyDot");
const aboutPanelProfile = document.getElementById("aboutPanelProfile");
const aboutPanelSurvey = document.getElementById("aboutPanelSurvey");
const aboutPanelComments = document.getElementById("aboutPanelComments");

const followPromptModal = document.getElementById("followPromptModal");
const followYesLeftBtn = document.getElementById("followYesLeftBtn");
const followYesRightBtn = document.getElementById("followYesRightBtn");

const surveyForm = document.getElementById("surveyForm");
const surveyNoteInput = document.getElementById("surveyNoteInput");
const surveySubmitBtn = document.getElementById("surveySubmitBtn");
const surveyTotalHint = document.getElementById("surveyTotalHint");
const surveyNotesWrap = document.getElementById("surveyNotesWrap");
const surveyNotesList = document.getElementById("surveyNotesList");
const dexMiniBadge = document.getElementById("dexMiniBadge");
const communityModal = document.getElementById("communityModal");
const communityCloseBtn = document.getElementById("communityCloseBtn");
const modalTabs = Array.from(document.querySelectorAll(".modal-tab"));
const panelNext = document.getElementById("panelNext");
const panelRank = document.getElementById("panelRank");
const panelDex = document.getElementById("panelDex");
const panelLeaderboard = document.getElementById("panelLeaderboard");
const footerLbBtn = document.getElementById("footerLbBtn");
const dexQuickJoinBar = document.getElementById("dexQuickJoinBar");
const dexQuickJoinText = document.getElementById("dexQuickJoinText");
const dexQuickJoinBtn = document.getElementById("dexQuickJoinBtn");
const lbQuickJoinWrap = document.getElementById("lbQuickJoinWrap");
const lbQuickJoinBtn = document.getElementById("lbQuickJoinBtn");
const commentsCountPill = document.getElementById("commentsCountPill");
const commentForm = document.getElementById("commentForm");
const commentPrivateInput = document.getElementById("commentPrivateInput");
const commentSubmitBtn = document.getElementById("commentSubmitBtn");
const commentAuthorInput = document.getElementById("commentAuthorInput");
const commentSpeciesTag = document.getElementById("commentSpeciesTag");
const commentTextInput = document.getElementById("commentTextInput");
const commentList = document.getElementById("commentList");
const votePerkBanner = document.getElementById("votePerkBanner");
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
const dexMyView = document.getElementById("dexMyView");
const dexLeaderboardView = document.getElementById("dexLeaderboardView");
const dexLbCountPill = document.getElementById("dexLbCountPill");
const lbMeTitle = document.getElementById("lbMeTitle");
const lbMeStats = document.getElementById("lbMeStats");
const lbMeRankBadge = document.getElementById("lbMeRankBadge");
const lbForm = document.getElementById("lbForm");
const lbNameInput = document.getElementById("lbNameInput");
const lbRandomBtn = document.getElementById("lbRandomBtn");
const lbSubmitBtn = document.getElementById("lbSubmitBtn");
const dexLbList = document.getElementById("dexLbList");
const dexStatusTitle = document.getElementById("dexStatusTitle");
const dexStatusDesc = document.getElementById("dexStatusDesc");
const laughDexGrid = document.getElementById("laughDexGrid");
const exportCertBtn = document.getElementById("exportCertBtn");

const audio = new SoundEngine();
const firstVisit = isFirstVisit(community.knownBrowser, sessionStorage);
const sourceStep = createFunnel("source", community.deviceId);
const deviceStep = createFunnel("device", community.deviceId);

let didNudgeLbThisSession = false;

function triggerHaptic(pattern = 10) {
  if (!viewport.isTouch || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {}
}

const firstHint = document.getElementById("firstHint");
const actionHints = document.getElementById("actionHints");
const pinnedKey = "nai:tips:pinned";
const taught = new Set();
try {
  actionHints.checked = (localStorage.getItem(pinnedKey) ?? localStorage.getItem("nai:octopus:pinned")) === "1";
} catch {}
function allowTip(key) {
  if (!taught.has(key)) {
    taught.add(key);
    try {
      if (!localStorage.getItem("nai:tip:" + key)) {
        localStorage.setItem("nai:tip:" + key, "1");
        return true;
      }
    } catch { return true; }
  }
  return actionHints.checked;
}
actionHints.onchange = () => {
  try { localStorage.setItem(pinnedKey, actionHints.checked ? "1" : "0"); } catch {}
  stopFirstHint(true);
  hideToolHint();
  activeScene?.view?.setPinned?.(actionHints.checked);
  if (actionHints.checked) showActionHint();
};
const firstActions = {octopus:"点一下粉色贝壳里的珍珠，看看它会怎么接", cat:"可以摸摸\u200b我的头嘛？", turtle:"按住奶龟往后拉，松手打水漂"};
const shownHints = new Set();
let firstHintTimer;
function stopFirstHint(done = false) {
  clearTimeout(firstHintTimer);
  firstHint.hidden = true;
  if (done && firstVisit && firstActions[currentSpeciesId]) {
    try { localStorage.setItem("nai:first-hint:" + currentSpeciesId, "1"); } catch {}
  }
  firstHintTimer = null;
}
firstHint.onclick = () => stopFirstHint(true);
function scheduleFirstHint() {
  const id = currentSpeciesId;
  if (actionHints.checked) return;
  if (!firstVisit || !firstActions[id] || shownHints.has(id) || document.hidden || firstHintTimer) return;
  try { if (localStorage.getItem("nai:first-hint:" + id)) return; } catch {}
  firstHintTimer = setTimeout(() => {
    firstHintTimer = null;
    if (document.hidden || !infoPopover.hidden || !sizePopover.hidden || !volumePopover.hidden || id !== currentSpeciesId || !stageLoading.hidden || !toolHintPill.hidden ||
        document.querySelector("dialog:modal,.modal-backdrop:not([hidden])")) return;
    const dialogue = id === "cat";
    if (dialogue && !activeScene?.view?.invite) return;
    if (id !== "octopus" && !allowTip(id + ":primary")) return;
    firstHint.classList.toggle("cat-dialogue", dialogue);
    firstHint.textContent = firstActions[id] + (dialogue ? "" : "　×");
    firstHint.setAttribute("aria-label", firstActions[id] + "，点击关闭提示");
    firstHint.hidden = false;
    if (dialogue) activeScene.view.invite(firstHint);
    shownHints.add(id);
    try { localStorage.setItem("nai:first-hint:" + id, "1"); } catch {}
    firstHintTimer = setTimeout(stopFirstHint, 6800);
  }, id === "cat" ? 5000 : 8000);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopFirstHint();
  else if (stageLoading.hidden) scheduleFirstHint();
});

function handleStateDiscovery(speciesId, stateKey) {
  activity.state(speciesId, stateKey);
  const res = community.recordState(speciesId, stateKey);
  if (!res) return;
  syncSecretCluePill();
  const canNudge = speciesId !== "bird" && !didNudgeLbThisSession && !community.hasJoinedLeaderboard();
  if (speciesId !== "bird" || res.justMastered) triggerHaptic([14, 35, 22]);
  const prog = community.getDexProgress();
  if (res.justMastered) {
    audio.playSparkleChime(true);
    if (prog.complete) {
      showToast(`🏆 全站 ${prog.total}/${prog.total} 物种全态图鉴通关！快去领纪念卡`);
    } else if (canNudge) {
      didNudgeLbThisSession = true;
      showToast(`🏆 点亮 ${res.speciesEmoji} ${res.speciesName}！点底部「🏅 玩家榜」1 秒随机代号留名冲榜！`);
    } else {
      showToast(`🏆 图鉴点亮！${res.speciesEmoji} ${res.speciesName} 全部 ${res.totalCount} 种姿态已集齐！`);
    }
  } else if (canNudge && prog.unlockedStates >= 5) {
    didNudgeLbThisSession = true;
    showToast(`✨ 解锁「${res.stateLabel}」！已达 ${prog.unlockedStates} 态，去「🏅 玩家榜」1 秒上榜吧！`);
  } else {
    showToast(`✨ ${res.speciesEmoji} 解锁「${res.stateLabel}」(${res.unlockedCount}/${res.totalCount})`);
  }
}

const propShow = new HabitatPropShow(audio, (speciesId, stateKey) => {
  handleStateDiscovery(speciesId, stateKey);
});

const easterEgg = new NailongEasterEgg(audio, () => {
  handleStateDiscovery(currentSpeciesId, "laugh");
});

// 旧地图的追捕和赛跑只在收到旧场景触发信号时载入。全景地图有自己的小游戏。
let crossQuest = { active: false, phase: "idle" };
const crossCallbacks = {
  onStateChange: (st) => {
    document.body.classList.toggle("is-quest-mode", Boolean(st.active));
    if (questExitBtn) {
      questExitBtn.hidden = !st.active;
      questExitBtn.classList.toggle("is-complete", Boolean(st.finaleCompleted));
      questExitBtn.textContent = st.finaleCompleted ? "完成 · 返回奶猫 ✨" : "✕ 退出追捕";
      questExitBtn.setAttribute("aria-label", st.finaleCompleted ? "完成追捕返回奶猫玩法" : "退出追捕返回奶猫玩法");
      questExitBtn.title = st.finaleCompleted ? "返回奶猫日常玩法" : "退出追捕模式，返回奶猫日常玩法";
    }
    if (toolQuestBallBtn) {
      toolQuestBallBtn.hidden = !(st.active && st.ballToolActive);
    }
    if (st.active) {
      hideToolHint();
      closePopovers();
      if (!communityModal.hidden) closeCommunityModal();
      if (!galleryModal.hidden) closeGalleryModal();
      if (!aboutModal.hidden) closeAboutModal();
      if (clueModal && !clueModal.hidden) closeClueModal();
      if (followPromptModal && !followPromptModal.hidden) followPromptModal.hidden = true;
      if (!changelogModal.hidden) changelogModal.hidden = true;
    }
  },
  onComplete: () => {
    const rCat = community.recordState("cat", "duo_laugh");
    const rMouse = community.recordState("mouse", "duo");
    audio.playSparkleChime(true);
    if (rCat?.justMastered || rMouse?.justMastered) {
      showToast("🏆 跨图联动大成功！🐱 奶猫 & 🐭 奶鼠隐藏彩蛋双双点亮并完成图鉴！");
    } else if (rCat || rMouse) {
      showToast("🏆 跨图联动解锁！🐱 奶猫（雷霆笑）& 🐭 奶鼠（猫鼠大追捕）双双点亮！");
    } else {
      showToast("🎉 猫鼠大追捕大获全胜！可随时咔嚓留念或点右上角返回奶猫");
    }
  },
  onExit: () => {
    // 退出追捕后统一安全回到奶猫常规玩法
    applySpeciesUI("cat", true);
    if (scenes.cat?.cat) {
      scenes.cat.cat.sillEdgeChaseTimer = 0;
      scenes.cat.cat.catMouseChaseReady = null;
      scenes.cat.cat.state = "idle";
    }
    updateCursorMode();
  },
};

const RACE_RING_CIRCUMFERENCE = 2 * Math.PI * 26; // r=26 => ~163.36

let raceQuest = { active: false, phase: "idle" };
const raceCallbacks = {
  onStateChange: (st) => {
    const anyActive = Boolean(st.active || crossQuest.active);
    document.body.classList.toggle("is-quest-mode", anyActive);
    if (questExitBtn && !crossQuest.active) {
      questExitBtn.hidden = !st.active;
      questExitBtn.classList.toggle("is-complete", Boolean(st.finaleCompleted || st.day1Completed));
      questExitBtn.textContent = st.finaleCompleted
        ? "完成 · 返回奶龟 ✨"
        : st.day1Completed
          ? "返回溪边 →"
          : "✕ 退出赛跑";
      questExitBtn.setAttribute(
        "aria-label",
        st.finaleCompleted ? "完成龟兔赛跑返回奶龟玩法" : "退出龟兔赛跑返回奶龟玩法"
      );
      questExitBtn.title = st.finaleCompleted ? "返回奶龟日常玩法" : "退出赛跑剧场，返回奶龟日常玩法";
    }
    if (raceControls) {
      const showControls = Boolean(st.active && (st.phase === "racing" || st.phase === "lose"));
      raceControls.hidden = !showControls;
      const isRacing = st.phase === "racing";
      if (raceStepBtn) {
        raceStepBtn.hidden = !isRacing;
        raceStepBtn.classList.toggle("is-reverse", Boolean(st.reverseMode));
        raceStepBtn.setAttribute("aria-label", st.reverseMode ? "倒车冲刺" : "前进");
        raceStepBtn.title = st.reverseMode ? "⏪ 猛点全速倒车！" : "🦶 猛点前进攒能量！";
      }
      if (raceStepIcon) {
        raceStepIcon.textContent = st.reverseMode ? "⏪" : "🦶";
      }
      if (raceCarrotBtn) {
        raceCarrotBtn.hidden = !isRacing;
        raceCarrotBtn.disabled = !st.carrotReady;
        raceCarrotBtn.classList.toggle("is-ready", Boolean(st.carrotReady));
      }
      if (raceEnergyRing) {
        const pct = Math.max(0, Math.min(100, Number(st.energy) || 0)) / 100;
        raceEnergyRing.style.strokeDasharray = `${RACE_RING_CIRCUMFERENCE.toFixed(2)}`;
        raceEnergyRing.style.strokeDashoffset = `${(RACE_RING_CIRCUMFERENCE * (1 - pct)).toFixed(2)}`;
      }
      if (raceRetryBtn) {
        raceRetryBtn.hidden = !st.canRetry;
      }
    }
    if (st.active) {
      hideToolHint();
      closePopovers();
      if (!communityModal.hidden) closeCommunityModal();
      if (!galleryModal.hidden) closeGalleryModal();
      if (!aboutModal.hidden) closeAboutModal();
      if (clueModal && !clueModal.hidden) closeClueModal();
      if (followPromptModal && !followPromptModal.hidden) followPromptModal.hidden = true;
      if (!changelogModal.hidden) changelogModal.hidden = true;
    }
  },
  onDay1Complete: () => {
    scenes.turtle?.onRaceFinished(1, true);
    showToast("🏆 第一天获胜！马上返回溪边看看树丛里的奶兔吧～");
  },
  onDay2Complete: () => {
    const rTurtle = community.recordState("turtle", "duo_race");
    const rRabbit = community.recordState("rabbit", "duo_race");
    scenes.turtle?.onRaceFinished(2, true);
    audio.playSparkleChime(true);
    syncSecretCluePill();
    if (rTurtle?.justMastered || rRabbit?.justMastered) {
      showToast("🏆 逆向穿屏大成功！🐢 奶龟 & 🐰 奶兔跨图神级彩蛋双双点亮并集齐图鉴！");
    } else if (rTurtle || rRabbit) {
      showToast("🏆 龟兔赛跑通关！🐢 奶龟 & 🐰 奶兔跨图隐藏彩蛋已双双点亮！");
    } else {
      showToast("👑 逆向穿屏大逆转！可随时咔嚓留念或点右上角返回奶龟");
    }
  },
  onExit: (info) => {
    applySpeciesUI("turtle", true);
    scenes.turtle?.onRaceFinished(info?.day || 1, Boolean(info?.won));
    updateCursorMode();
  },
};

function isChickenCatchActive() {
  return currentSpeciesId === "chicken" && Boolean(activeScene?.catchActive);
}

function isSnakeArcadeActive() {
  return currentSpeciesId === "snake" && Boolean(activeScene?.arcadeActive);
}

function isLampAdventureActive() {
  return currentSpeciesId === "lamp" && Boolean(activeScene?.adventureActive);
}

function syncLampControls() {
  const active = isLampAdventureActive();
  if (document.body.classList.contains("is-lamp-adventure") === active) return;
  document.body.classList.toggle("is-lamp-adventure", active);
  document.body.classList.toggle("is-quest-mode", isAnyQuestActive());
  questExitBtn.hidden = !active;
  if (active) {
    activity.report("game");
    hideToolHint();
    closePopovers();
    questExitBtn.classList.remove("is-complete");
    questExitBtn.textContent = "✕";
    questExitBtn.title = "退出冒险，返回书桌";
    questExitBtn.setAttribute("aria-label", questExitBtn.title);
    const teachMove = allowTip("lamp:move");
    activeScene.adventure.showMoveHint = viewport.isTouch && teachMove;
    if (!viewport.isTouch && teachMove) showToast("💡 轻点地面移动，点脚下停步 · 拖动可用摇杆");
  } else if (actionHints.checked) {
    showActionHint();
  }
  resizeCanvas();
  updateCursorMode();
}

function isAnyQuestActive() {
  return Boolean(crossQuest.active || raceQuest.active || isChickenCatchActive() || isSnakeArcadeActive() || isLampAdventureActive());
}

const CHICKEN_CATCH_ACTIONS = {
  cleared: "下一关",
  failed: "再试一次",
  complete: "回鸡舍",
};

function syncChickenControls() {
  const inYard = currentSpeciesId === "chicken";
  const inCatch = isChickenCatchActive();
  const compactMobile = window.innerWidth <= 640 || window.innerHeight <= 540;
  chickenSexBtn.hidden = !inYard || inCatch;
  const label = inCatch ? CHICKEN_CATCH_ACTIONS[activeScene.catchPhase] : "";
  chickenCatchAction.hidden = !label;
  if (label) chickenCatchAction.textContent = label;
  if (chickenRetryLevelBtn) {
    const showRetry = inCatch && ["prep", "playing", "complete"].includes(activeScene.catchPhase);
    chickenRetryLevelBtn.hidden = !showRetry;
    if (showRetry) {
      const isLevel5Complete = activeScene.catchGame?.level === 5 && activeScene.catchPhase === "complete";
      chickenRetryLevelBtn.textContent = compactMobile
        ? (isLevel5Complete ? "↻ 第5关" : "↻ 重开")
        : (isLevel5Complete ? "↻ 重玩第5关" : "↻ 重开本关");
    }
  }
  if (inYard && !inCatch) {
    const hen = activeScene.sex === "hen";
    chickenSexBtn.textContent = hen ? "♀️" : "♂️";
    chickenSexBtn.setAttribute("aria-label", hen ? "当前母奶鸡，切换为公奶鸡" : "当前公奶鸡，切换为母奶鸡");
  }
  const wasInCatch = document.body.classList.contains("is-chicken-catch");
  document.body.classList.toggle("is-chicken-catch", inCatch);
  if (inCatch && questExitBtn && !crossQuest.active && !raceQuest.active && !isSnakeArcadeActive()) {
    questExitBtn.textContent = compactMobile ? "✕ 返回" : "✕ 返回鸡舍";
  }
  if (inCatch === wasInCatch) return;
  if (inCatch) { activity.report("game"); hideToolHint(); }
  else if (actionHints.checked) showActionHint();
  document.body.classList.toggle("is-quest-mode", isAnyQuestActive());
  questExitBtn.hidden = !inCatch;
  questExitBtn.classList.remove("is-complete");
  questExitBtn.textContent = compactMobile ? "✕ 返回" : "✕ 返回鸡舍";
  questExitBtn.setAttribute("aria-label", "退出接蛋，返回鸡舍");
  questExitBtn.title = "返回鸡舍";
  resizeCanvas();
  requestAnimationFrame(() => resizeCanvas());
}

chickenCatchAction.addEventListener("click", () => {
  if (!isChickenCatchActive()) return;
  autoUnlockAudioOnFirstGesture();
  activeScene.onKeyAction();
  syncChickenControls();
  stageFrame.focus({ preventScroll: true });
});

if (chickenRetryLevelBtn) {
  chickenRetryLevelBtn.addEventListener("click", () => {
    if (!isChickenCatchActive()) return;
    autoUnlockAudioOnFirstGesture();
    activeScene.restartCurrentLevel();
    syncChickenControls();
    stageFrame.focus({ preventScroll: true });
  });
}

chickenSexBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  if (currentSpeciesId !== "chicken" || isAnyQuestActive()) return;
  activeScene.setSex(activeScene.sex === "hen" ? "rooster" : "hen");
  syncChickenControls();
  updateCursorMode();
});

if (questExitBtn) {
  questExitBtn.addEventListener("click", () => {
    autoUnlockAudioOnFirstGesture();
    if (raceQuest.active) {
      raceQuest.exitRace(false);
    } else if (crossQuest.active) {
      crossQuest.abort();
    } else if (isLampAdventureActive()) {
      activeScene.exitAdventure();
      syncLampControls();
    } else if (isChickenCatchActive()) {
      activeScene.exitCatch();
      syncChickenControls();
      updateCursorMode();
    } else if (isSnakeArcadeActive()) {
      activeScene.exitArcade();
      syncSnakeControls();
      updateCursorMode();
    }
  });
}

function syncSnakePad() {
  const playable = isSnakeArcadeActive() && !activeScene.portalActive &&
    (activeScene.arcadePhase === "ready" || activeScene.arcadePhase === "playing");
  const pad = playable && activeScene.arcade._computeBoardRect(canvasW, canvasH).pad;
  snakePad.hidden = !pad;
  if (!pad) return;
  snakePad.classList.toggle("is-row", pad.row);
  snakePad.style.top = pad.top + "px";
  snakePad.style.setProperty("--key-size", pad.size + "px");
}

for (const key of snakePad.querySelectorAll("button")) {
  const turn = () => {
    if (!snakePad.hidden && isSnakeArcadeActive()) {
      activeScene.queueArcadeDirection(Number(key.dataset.dx), Number(key.dataset.dy));
    }
  };
  key.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    turn();
  });
  key.addEventListener("click", e => {
    if (e.detail === 0) turn(); // 键盘和辅助功能触发，不重复处理触摸点击
  });
}

function syncSnakeControls() {
  syncSnakePad();
  const inSnake = currentSpeciesId === "snake";
  const inArcade = isSnakeArcadeActive();
  const inPortal = Boolean(inSnake && activeScene?.portalActive);
  const phase = inArcade ? activeScene.arcadePhase : "idle";
  const showFlute = inSnake && !inArcade && !inPortal && !crossQuest.active && !raceQuest.active && input.tool === "tertiary";

  if (snakeFluteBar) {
    snakeFluteBar.hidden = !showFlute;
    if (showFlute && activeScene?.getFluteState) {
      const st = activeScene.getFluteState();
      if (snakeFluteSong) {
        snakeFluteSong.textContent = `${st.songIcon} 《${st.songTitle}》 ${st.melodyStep}/${st.melodyTotal}`;
      }
      for (const btn of snakeFluteBtns) {
        const hole = Number(btn.dataset.fluteHole);
        btn.classList.toggle("is-next", !st.arcadeReady && hole === st.nextHole);
      }
      if (snakeFluteProgressFill) {
        const pct = st.arcadeReady ? 100 : Math.round((st.melodyStep / Math.max(1, st.melodyTotal)) * 100);
        snakeFluteProgressFill.style.width = `${pct}%`;
      }
    }
  }

  if (snakeArcadeControls) {
    snakeArcadeControls.hidden = !inArcade;
  }
  const game = inArcade && activeScene.arcade;
  const practice = game?.practice;
  if (snakeArcadeContinue) {
    snakeArcadeContinue.hidden = !(inArcade && !practice && phase === "won");
  }
  if (snakeArcadeAction) {
    if (practice && (phase === "bonked" || phase === "won")) {
      snakeArcadeAction.hidden = false;
      snakeArcadeAction.textContent = "正式挑战";
    } else if (inArcade && phase === "bonked") {
      snakeArcadeAction.hidden = false;
      snakeArcadeAction.textContent = "🔄 再来一局";
    } else if (inArcade && phase === "won") {
      snakeArcadeAction.hidden = false;
      snakeArcadeAction.textContent = "✨ 返回竹林";
    } else {
      snakeArcadeAction.hidden = true;
    }
  }
  if (snakeArcadeLbBtn) {
    snakeArcadeLbBtn.hidden = !(inArcade && !practice && (phase === "won" || phase === "bonked"));
  }
  if (inArcade && (phase === "bonked" || (practice && phase === "won"))) {
    coach.offer(document.getElementById("snakeArcadeActions"), game.failures, "snake",
      [game.hitRock ? "看好苔石前一格" : "离边缘留一格", "向上转 ↑，绕开障碍", "再向左转 ←，别直接掉头"], () => {
        game.start(true);
        syncSnakeControls();
        stageFrame.focus({preventScroll:true});
      });
  } else if (inArcade || document.body.classList.contains("is-snake-arcade")) {
    coach.clear();
  }

  const wasInArcade = document.body.classList.contains("is-snake-arcade");
  document.body.classList.toggle("is-snake-arcade", inArcade);
  if (!inArcade && wasInArcade && actionHints.checked) showActionHint();
  if (inArcade && !wasInArcade) {
    if (!practice) rememberLastChallenge({species: "snake", type: "snake"});
    if (!game.onFirstMove) activity.report("game");
  }
  if (inArcade || wasInArcade) {
    document.body.classList.toggle("is-quest-mode", isAnyQuestActive());
    if (questExitBtn && !crossQuest.active && !raceQuest.active && !isChickenCatchActive()) {
      const compactMobile = window.innerWidth <= 640 || window.innerHeight <= 540;
      questExitBtn.hidden = !inArcade;
      questExitBtn.classList.toggle("is-complete", phase === "won");
      questExitBtn.textContent = compactMobile
        ? (phase === "won" ? "完成 ✨" : "✕ 退出")
        : (phase === "won" ? "完成 · 返回竹林 ✨" : "✕ 退出吃肉");
      questExitBtn.setAttribute("aria-label", phase === "won" ? "完成贪吃奶蛇返回竹林" : "退出吃肉大作战返回竹林");
      questExitBtn.title = phase === "won" ? "返回暖阳竹林" : "退出贪吃奶蛇，返回竹林";
    }
    if (inArcade !== wasInArcade) {
      resizeCanvas();
      requestAnimationFrame(() => resizeCanvas());
    }
  }
}

if (snakeFluteBar) {
  snakeFluteBar.addEventListener("pointerdown", (e) => e.stopPropagation());
  snakeFluteBar.addEventListener("click", (e) => e.stopPropagation());
  if (snakeSongSwitchBtn) {
    snakeSongSwitchBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      autoUnlockAudioOnFirstGesture();
      if (currentSpeciesId !== "snake" || isAnyQuestActive()) return;
      const song = activeScene.nextSong();
      audio.playBubble();
      syncSnakeControls();
      showToast(`🪈 切换曲目：${song.icon} 《${song.title}》`);
    });
  }
  for (const btn of snakeFluteBtns) {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      autoUnlockAudioOnFirstGesture();
      if (currentSpeciesId !== "snake" || isAnyQuestActive()) return;
      btn.classList.add("is-pressed");
      setTimeout(() => btn.classList.remove("is-pressed"), 120);
      activeScene.playFluteHole(Number(btn.dataset.fluteHole));
      activity.report("scene");
      syncSnakeControls();
    });
  }
}

if (snakeArcadeControls) {
  snakeArcadeControls.addEventListener("pointerdown", (e) => e.stopPropagation());
  snakeArcadeControls.addEventListener("click", (e) => e.stopPropagation());
}

if (snakeArcadeContinue) {
  snakeArcadeContinue.addEventListener("click", (e) => {
    e.stopPropagation();
    autoUnlockAudioOnFirstGesture();
    if (!isSnakeArcadeActive()) return;
    if (activeScene.continueArcadeEndless()) {
      audio.playBubble();
      showToast("🔥 无尽模式就绪（3 条命，每吃 5 肉回 1 心）· 滑动或按方向键出发！");
    }
    syncSnakeControls();
    updateCursorMode();
    stageFrame.focus({ preventScroll: true });
  });
}

if (snakeArcadeAction) {
  snakeArcadeAction.addEventListener("click", (e) => {
    e.stopPropagation();
    autoUnlockAudioOnFirstGesture();
    if (!isSnakeArcadeActive()) return;
    if (activeScene.arcade.practice || activeScene.arcadePhase === "bonked") {
      activeScene.retryArcade();
    } else if (activeScene.arcadePhase === "won") {
      activeScene.exitArcade();
    }
    syncSnakeControls();
    updateCursorMode();
  });
}

if (snakeArcadeLbBtn) {
  snakeArcadeLbBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    autoUnlockAudioOnFirstGesture();
    openCommunityModal("leaderboard", "snake");
  });
}

if (raceStepBtn) {
  raceStepBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    autoUnlockAudioOnFirstGesture();
    raceStepBtn.classList.add("is-pressed");
    setTimeout(() => raceStepBtn.classList.remove("is-pressed"), 90);
    raceQuest.triggerStepAction(canvasW, canvasH);
  });
}

if (raceCarrotBtn) {
  raceCarrotBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    autoUnlockAudioOnFirstGesture();
    raceQuest.triggerCarrotToss(canvasW, canvasH);
  });
}

if (raceRetryBtn) {
  raceRetryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    autoUnlockAudioOnFirstGesture();
    raceQuest.retryCurrentDay(canvasW, canvasH);
  });
}

if (toolQuestBallBtn) {
  toolQuestBallBtn.addEventListener("click", () => {
    showToast("🎾 直接点击或轻触草坪任意位置即可扔出网球！");
  });
}

const coach = createCoach();
function panorama(id) {
  return new PanoramaScene(id, {
    bay,
    eggMetrics,
    coach,
    classicBird() {
      if (currentSpeciesId !== "bird" || !(activeScene instanceof PanoramaScene)) return;
      activeScene.dispose();
      delete scenes.bird;
      activeScene = null;
      sceneModules.bird = () => import("./scenes/birdScene.js?v=2.5.0");
      applySpeciesUI("bird", false);
      showToast("已切换到经典奶鸟，图鉴进度保留");
    },
    classicCrab() {
      if (currentSpeciesId !== "crab" || !(activeScene instanceof PanoramaScene)) return;
      activeScene.dispose();
      delete scenes.crab;
      activeScene = null;
      sceneModules.crab = () => import("./scenes/crabScene.js?v=2.5.0");
      applySpeciesUI("crab", false);
      showToast("已切换到经典奶蟹，图鉴进度保留");
    },
    classicEgg() {
      if (currentSpeciesId !== "egg" || !(activeScene instanceof PanoramaScene)) return;
      activeScene.dispose();
      delete scenes.egg;
      activeScene = null;
      sceneModules.egg = () => import("./scenes/eggScene.js?v=4.3.1");
      applySpeciesUI("egg", false);
      showToast("当前设备已切换到经典奶蛋，图鉴进度保留");
    },
    recordPearls: score => community.recordPearlScore(score),
    openPearlBoard: () => openCommunityModal("leaderboard", "pearl"),
    eggBusy(busy) {
      activeScene.eggBusy = busy;
      toolSecondaryBtn.disabled = busy;
      if (busy) hideToolHint();
      else if (actionHints.checked) showActionHint();
    },
    mount(panel) {
      stageLoading.hidden = false;
      canvas.after(panel);
    },
    loaded: startupReady,
    get pinned() { return actionHints.checked; },
    get paused() { return !galleryModal.hidden || !communityModal.hidden || !clueModal.hidden; },
    teach: showActionHint,
    audioReady: bucket => sendTiming("audio", id, bucket),
    progress: (done, total, message) => { if (!pendingModule) reportLoading(done, total, message); },
    input(e) {
      if (!e.isPrimary) return;
      if (id === "cat" && firstHintTimer) stopFirstHint(true);
      hasUserInteracted = true;
      activity.input();
      closePopovers();
      autoUnlockAudioOnFirstGesture();
      if ((id === "egg" || id === "crab" || id === "bird") && !activeScene.volume && audio.enabled) syncVolumeUI();
    },
    feedback() {
      stopFirstHint(true);
      activity.report("scene");
    },
    unlocked: key => community.stateDex[id].has(key),
    volume: () => audio.enabled ? audio.getVolume() : 0,
    select(tool) {
      const changed = input.tool !== tool;
      syncToolButtons(tool);
      if (id === "egg") {
        activeScene.tool = tool;
        syncEggOracleBar();
      }
      if (changed && actionHints.checked && id !== "scorpion") showActionHint();
    },
    allowTip,
    hint: showToolHint,
    discover(key) {
      if (firstActions[id]) stopFirstHint(true);
      handleStateDiscovery(id, key);
    },
    quest() {
      stopFirstHint(true);
      activity.report("quest");
    },
    quietCat() {
      if (community.hasCatFind) return false;
      community.syncObservation(true, "03");
      return true;
    },
    toggleVolume: () => volumeMuteBtn.click(),
    raceSecret() {
      handleStateDiscovery("turtle", "duo_race");
      handleStateDiscovery("rabbit", "duo_race");
    },
    challenge(info) {
      if (info) rememberLastChallenge({species: id, ...info});
      else completeChallenge(id);
    },
    chaseEnd(winningRole, hard) {
      handleStateDiscovery("cat", "duo_laugh");
      handleStateDiscovery("mouse", "duo");
      if (winningRole) handleStateDiscovery(winningRole, hard ? "yard_hard" : "yard_normal");
    }
  });
}

// 全景玩法由各自的 iframe 载入，其他物种首次选中时再下载对应模块。
const sceneModules = {
  elephant: () => import("./scenes/elephantScene.js?v=3.2.1"),
  rabbit: () => import("./scenes/rabbitScene.js?v=2.5.0"),
  shrimp: () => import("./scenes/shrimpScene.js?v=2.5.0"),
  penguin: () => import("./scenes/penguinScene.js?v=2.5.0"),
  pterosaur: () => import("./scenes/pterosaurScene.js?v=4.3.1"),
  chicken: () => import("./scenes/chickenScene.js?v=4.3.1"),
  capybara: () => import("./scenes/capybaraScene.js?v=4.3.1"),
  snake: () => import("./scenes/snakeScene.js?v=4.3.5"),
  fox: () => import("./scenes/foxScene.js"),
  panda: () => import("./scenes/pandaScene.js?v=4.2.2"),
  lamp: () => import("./scenes/lampScene.js?v=4.3.5"),
  teabag: () => import("./scenes/teabagScene.js?v=5.0.0"),
};
const SCENE_FACTORIES = {
  crab: module => module ? new module.CrabScene(audio) : panorama("crab"),
  bird: module => module ? new module.BirdScene(audio) : panorama("bird"),
  elephant: ({ ElephantScene }) => new ElephantScene(audio, { onScreenSpray: () => screenWater.spray() }),
  rabbit: ({ RabbitScene }) => new RabbitScene(audio),
  octopus: () => panorama("octopus"),
  scorpion: () => panorama("scorpion"),
  mouse: () => panorama("mouse"),
  shrimp: ({ ShrimpScene }) => new ShrimpScene(audio),
  cat: () => panorama("cat"),
  dog: () => panorama("dog"),
  penguin: ({ PenguinScene }) => new PenguinScene(audio),
  pterosaur: ({ PterosaurScene }) => new PterosaurScene(audio),
  turtle: () => panorama("turtle"),
  egg: module => module ? new module.EggScene(audio) : panorama("egg"),
  chicken: ({ ChickenScene }) => new ChickenScene(audio),
  capybara: ({ CapybaraScene }) => new CapybaraScene(audio),
  snake: ({ SnakeScene }) => {
    const sc = new SnakeScene(audio);
    sc.onArcadeRunEnd = (info) => {
      if (info?.phase === "won") completeChallenge("snake");
      if (info && info.score > 0) {
        community.recordSnakeScore(info.bestScore || info.score);
        if (community.hasJoinedLeaderboard()) {
          community.flushLeaderboardSync();
        }
      }
    };
    return sc;
  },
  fox: ({ FoxScene }) => new FoxScene(audio, () => setTool("primary"),
    new FoxDock(canvas,toolSecondaryBtn,
      () => verticalDock || forcedLandscape || isNativeMobileLandscape() || matchMedia("(pointer: coarse)").matches,
      () => forcedLandscape),
    name => {
      if (name === "螳螂捕蝉") {
        if (community.hasFoxFind) return;
        community.syncObservation(true, "02");
        const f = activeScene;
        // 秋林使用世界坐标，镜头移开时将钥匙留在画幅内。
        const px = (f.x - f.camera) * f.unit;
        const py = (f.y + f.top - 120 * f.size) * f.unit - canvasH / 2;
        showDiscovery(name, "原来，你也在看我。", Math.max(-canvasW*.41, Math.min(canvasW*.41, px)), py);
        audio.playSparkleChime(false);
        return;
      }
      const states = SPECIES_CATALOG.find(s => s.id === "fox").states;
      const names = name.split(" · ");
      for (const label of names) handleStateDiscovery("fox", states.find(s => s.label === label).key);
      if (names.length > 1) showToast("奶狐狸 · " + name);
    }, key => handleStateDiscovery("fox", key)),
  panda: ({ PandaScene }) => new PandaScene(audio, {
    hand: () => setTool("primary"),
    record: key => handleStateDiscovery("panda", key),
    found: () => community.hasFind,
    unlock: () => {
      community.syncObservation(true);
      showDiscovery("无所事事", "原来，什么都不做，也可以过得很开心。",
        canvasW*(activeScene.x-.5), canvasH*.335 - activeScene.size*.42);
    },
  }),
  lamp: ({ LampScene }) => new LampScene(audio),
  teabag: ({ TeabagScene }) => new TeabagScene(audio),
};
const scenes = {};

// 支持 URL 参数直达指定物种（?species=crab / bird / elephant / cat ...）
const urlParams = new URLSearchParams(window.location.search);
const requestedSpecies = urlParams.get("species");
const lastSpeciesId = readLastSpecies();
const dockOrder = () => community.getDisplayOrder(requestedSpecies ? "" : lastSpeciesId);
const initialDockOrder = dockOrder();
let currentSpeciesId = SCENE_FACTORIES[requestedSpecies]
  ? requestedSpecies
  : lastSpeciesId || (SCENE_FACTORIES[initialDockOrder[0]] ? initialDockOrder[0] : "crab");
let activeScene = null;
const sizeChoices = new Map();
let sizeTween = null;
let hasUserInteracted = false;
let hasAppliedServerDockOrder = false;

/** 为每个物种圆球注入 24 小时 NEW 角标，并按当前排位重排 Dock */
const speciesBtnById = new Map();
for (const btn of speciesBtns) {
  const spId = btn.dataset.species;
  if (spId) speciesBtnById.set(spId, btn);
  if (!btn.querySelector(".species-new-badge")) {
    const badge = document.createElement("span");
    badge.className = "species-new-badge";
    badge.textContent = "NEW";
    badge.hidden = true;
    btn.appendChild(badge);
  }
}

function syncNewBadges() {
  for (const sp of SPECIES_CATALOG) {
    const btn = speciesBtnById.get(sp.id);
    if (!btn) continue;
    const badge = btn.querySelector(".species-new-badge");
    if (badge) badge.hidden = !isSpeciesNew(sp);
    btn.classList.toggle("is-last-species", sp.id === lastSpeciesId && !requestedSpecies);
    btn.setAttribute("data-last-species", sp.id === lastSpeciesId && !requestedSpecies ? "true" : "false");
    if (sp.id === lastSpeciesId && !requestedSpecies) {
      btn.title = "继续上次 · " + sp.name;
      btn.setAttribute("aria-label", "继续上次 · " + sp.name);
    }
  }
}

let verticalDock = false;
let preferClassic = localStorage.getItem("nai_layout_v5") === "classic";
let founder = false;

function filterDock() {
  for (const sp of SPECIES_CATALOG) {
    const btn = speciesBtnById.get(sp.id);
    btn.hidden = verticalDock && dockSeries.value !== "all" && dockSeries.value !== sp.series;
  }
  speciesDockTrack.scrollTop = 0;
  updateDockArrows();
}

dockSeries.addEventListener("change", () => {
  hasUserInteracted = true;
  filterDock();
});

function syncDesktopLayout() {
  const { innerWidth: w, innerHeight: h } = window;
  const width = Math.min(1440, w - 240, (h - 112) * 1.6);
  const eligible = w >= 960 && h > 540 && w > h && !forcedLandscape &&
    !(document.body.classList.contains("is-lamp-adventure") && matchMedia("(hover: none)").matches);
  layoutSwitch.hidden = !eligible || (matchMedia("(pointer: coarse)").matches && Math.min(screen.width,screen.height) < 600);
  const next = !layoutSwitch.hidden && !preferClassic;
  layoutSwitch.textContent = next ? "切回经典版" : "使用双侧栏";
  if (next) stageShell.style.setProperty("--field-width", width + "px");
  if (verticalDock === next) return;
  verticalDock = next;
  document.body.classList.toggle("side-layout", next);
  syncEnvTipText();
  for (const [button, dir] of [[dockPrevBtn, next ? "上" : "左"], [dockNextBtn, next ? "下" : "右"]]) {
    button.title = "向" + dir + "滚动";
    button.setAttribute("aria-label", button.title + "查看物种");
  }
  dockScrollTrack.setAttribute("aria-orientation", next ? "vertical" : "horizontal");
  filterDock();
  speciesBtnById.get(currentSpeciesId)?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

layoutSwitch.addEventListener("click", () => {
  if (isAnyQuestActive()) return;
  preferClassic = verticalDock;
  localStorage.setItem("nai_layout_v5", preferClassic ? "classic" : "side");
  closePopovers();
  resizeCanvas();
});

function updateDockArrows() {
  const size = verticalDock ? speciesDockTrack.clientHeight : speciesDockTrack.clientWidth;
  const total = verticalDock ? speciesDockTrack.scrollHeight : speciesDockTrack.scrollWidth;
  const maxScroll = Math.max(0, total - size);
  const hasOverflow = maxScroll > 4;
  const offset = verticalDock ? speciesDockTrack.scrollTop : speciesDockTrack.scrollLeft;
  const canPrev = hasOverflow && offset > 2;
  const canNext = hasOverflow && offset < maxScroll - 2;

  if (dockPrevBtn) dockPrevBtn.disabled = !canPrev;
  if (dockNextBtn) dockNextBtn.disabled = !canNext;
  if (speciesDock) {
    speciesDock.classList.toggle("has-scroll-left", canPrev);
    speciesDock.classList.toggle("has-scroll-right", canNext);
  }
  if (dockScrollTrack) {
    dockScrollTrack.hidden = !hasOverflow;
    dockScrollTrack.max = maxScroll;
    dockScrollTrack.value = Math.round(offset);
    if (hasOverflow) {
      const ratio = Math.min(0.85, Math.max(0.22, size / total));
      dockScrollTrack.style.setProperty("--dock-thumb-width", `${ratio * 100}%`);
    }
  }
}

function applyDockOrder(order) {
  if (!speciesDockTrack || !Array.isArray(order)) return;
  const seen = new Set();
  for (const id of order) {
    const btn = speciesBtnById.get(id);
    if (btn && !seen.has(id)) {
      speciesDockTrack.appendChild(btn);
      seen.add(id);
    }
  }
  for (const [id, btn] of speciesBtnById.entries()) {
    if (!seen.has(id)) speciesDockTrack.appendChild(btn);
  }
  syncNewBadges();
  requestAnimationFrame(() => {
    if (verticalDock) speciesBtnById.get(currentSpeciesId)?.scrollIntoView({ block: "nearest" });
    updateDockArrows();
  });
}

applyDockOrder(initialDockOrder);

if (speciesDock && speciesDockTrack) {
  speciesDock.addEventListener(
    "wheel",
    (e) => {
      if (dockScrollTrack.hidden) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta !== 0) {
        e.preventDefault();
        speciesDockTrack[verticalDock ? "scrollTop" : "scrollLeft"] += delta * 0.95;
        updateDockArrows();
      }
    },
    { passive: false }
  );
  speciesDockTrack.addEventListener("scroll", updateDockArrows, { passive: true });
}

if (dockScrollTrack && speciesDockTrack) {
  dockScrollTrack.addEventListener("input", () => {
    speciesDockTrack.scrollTo({ [verticalDock ? "top" : "left"]: dockScrollTrack.valueAsNumber, behavior: "instant" });
    updateDockArrows();
  });
}

function bindDockArrow(button, direction) {
  if (!button || !speciesDockTrack) return;

  let activePointer = null;
  let repeatTimer;
  let repeated = false;

  function stop() {
    clearTimeout(repeatTimer);
    activePointer = null;
  }

  function repeat() {
    if (button.disabled) {
      stop();
      return;
    }
    repeated = true;
    speciesDockTrack.scrollBy({ [verticalDock ? "top" : "left"]: direction * 48, behavior: "instant" });
    updateDockArrows();
    if (button.disabled) stop();
    else repeatTimer = setTimeout(repeat, 65);
  }

  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || button.disabled) return;
    stop();
    repeated = false;
    activePointer = event.pointerId;
    repeatTimer = setTimeout(repeat, 280);
  });

  for (const type of ["pointerup", "pointerleave", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, (event) => {
      if (event.pointerId === activePointer) stop();
    });
  }
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  button.addEventListener("contextmenu", (event) => event.preventDefault());

  button.addEventListener("click", (event) => {
    if (event.detail > 0 && repeated) return;
    speciesDockTrack.scrollBy({ [verticalDock ? "top" : "left"]: direction * 156, behavior: "smooth" });
  });
}

bindDockArrow(dockPrevBtn, -1);
bindDockArrow(dockNextBtn, 1);

// 7 大生境专属实拍手部与差异化入场控制器
const handController = new HabitatHandController();
const screenWater = new ScreenWaterOverlay({ audio });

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

let forcedLandscape = false;

function isNativeMobileLandscape() {
  return window.innerWidth > window.innerHeight && window.innerHeight <= 540;
}

function setForcedLandscape(next) {
  forcedLandscape = Boolean(next);
  document.documentElement.classList.toggle("is-forced-landscape", forcedLandscape);
  document.body.classList.toggle("is-forced-landscape", forcedLandscape);
  if (landscapeBtn) {
    landscapeBtn.setAttribute("aria-pressed", forcedLandscape ? "true" : "false");
    landscapeBtn.title = forcedLandscape ? "退出横屏模式" : "横屏畅玩模式";
    landscapeBtn.setAttribute("aria-label", forcedLandscape ? "退出横屏模式" : "切换手机横屏畅玩模式");
  }
  closePopovers();
  requestAnimationFrame(() => {
    resizeCanvas();
    setTimeout(resizeCanvas, 120);
  });
}

// 输入时让文字和原生键盘同向。连续切换输入框不来回旋转。
const typingFields = 'textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=tel],[type=url],[type=number],[type=password])';
let restoreLandscape = false;
document.addEventListener("focusin", event => {
  if (forcedLandscape && event.target.matches(typingFields)) {
    restoreLandscape = true;
    setForcedLandscape(false);
  }
});
document.addEventListener("focusout", () => {
  if (!restoreLandscape) return;
  requestAnimationFrame(() => {
    if (!restoreLandscape || document.activeElement?.matches(typingFields)) return;
    restoreLandscape = false;
    if (innerWidth < innerHeight) setForcedLandscape(true);
  });
});

function resizeCanvas() {
  // 若玩家在强制横屏期间实际把手机横了过来，自动解除 CSS 90° 旋转，无缝接管原生横屏！
  if (forcedLandscape && window.innerWidth > window.innerHeight) {
    forcedLandscape = false;
    document.documentElement.classList.remove("is-forced-landscape");
    document.body.classList.remove("is-forced-landscape");
    if (landscapeBtn) {
      landscapeBtn.setAttribute("aria-pressed", "false");
      landscapeBtn.title = "横屏畅玩模式";
    }
  }

  syncDesktopLayout();
  // clientWidth / clientHeight 始终返回未旋转布局框真实宽高（CSS rotate(90deg) 下依然精准！）
  const layoutW = stageFrame.clientWidth || stageFrame.getBoundingClientRect().width;
  const layoutH = stageFrame.clientHeight || stageFrame.getBoundingClientRect().height;
  const prevW = canvasW;
  const prevH = canvasH;
  canvasW = Math.max(300, Math.round(layoutW));
  canvasH = Math.max(200, Math.round(layoutH));
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);

  viewport.update(canvasW, canvasH, dpr, {
    isForcedLandscape: forcedLandscape,
    isLandscapeImmersive: forcedLandscape || isNativeMobileLandscape(),
  });

  for (const sc of Object.values(scenes)) {
    sc.onResize?.(prevW, prevH, canvasW, canvasH);
  }
  syncSnakePad();
  updateDockArrows();
}

function getOrCreateScene(speciesId, module) {
  if (!scenes[speciesId] && SCENE_FACTORIES[speciesId]) {
    scenes[speciesId] = trackSceneImages(() => {
      const sc = SCENE_FACTORIES[speciesId](module);
      sc.init(canvasW, canvasH);
      sc.setNightMode(isNight, true);
      return sc;
    }, (scene, done, total) => {
      if (!pendingModule && activeScene === scene) reportLoading(done, total);
    });
  }
  return scenes[speciesId];
}

resizeCanvas();
let pendingModule = null;
function retryScene() {
  if (stageLoading.hidden) return;
  if (pendingModule) return applySpeciesUI(pendingModule.id, true, "retry");
  activeScene?.dispose?.();
  delete scenes[currentSpeciesId];
  activeScene = null;
  applySpeciesUI(currentSpeciesId, true, "retry");
}
sceneRetry.addEventListener("click", retryScene);
window.addEventListener("nai:retry-scene", retryScene);
window.addEventListener("resize", resizeCanvas);
window.addEventListener("orientationchange", () => {
  setTimeout(resizeCanvas, 160);
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && screen.orientation?.unlock) {
    try {
      screen.orientation.unlock();
    } catch {
      // ignore
    }
  }
  setTimeout(resizeCanvas, 120);
});

if (landscapeBtn) {
  landscapeBtn.addEventListener("click", () => {
    autoUnlockAudioOnFirstGesture();
    if (forcedLandscape) {
      setForcedLandscape(false);
      showToast("已恢复竖屏模式");
      return;
    }
    if (window.innerWidth > window.innerHeight) {
      showToast("当前已是横屏沉浸视野 ✨");
      return;
    }
    // 统一采用 0ms 瞬切 CSS 90° 横屏沉浸视图：
    // 全面兼容 iOS Safari、安卓 Chrome、微信/抖音/小红书内置浏览器，且无视手机系统「竖屏锁定」！
    setForcedLandscape(true);
    showToast("已开启横屏畅玩模式 · 点右上角 ✕ 可退出");
  });
}

/** 同步底部工具栏、物种档案卡与标题到当前选中物种 */
async function applySpeciesUI(speciesId, withFade = true, phase = "switch") {
  if (pendingChallenge?.species !== speciesId) pendingChallenge = null;
  if (pendingModule && activeScene && currentSpeciesId === speciesId) {
    pendingModule = null;
    beginLoading(speciesId, phase);
    if (activeScene instanceof PanoramaScene && activeScene.view) startupReady();
    return;
  }
  pendingModule = null;
  if (withFade || !scenes[speciesId]) beginLoading(speciesId, phase);
  if (currentSpeciesId === "egg" && speciesId !== "egg") {
    eggOracleBar.hidden = true;
    eggOracleInput.value = "";
  }
  if (activeScene && speciesId !== currentSpeciesId &&
      (activeScene instanceof PanoramaScene || currentSpeciesId === "panda" || currentSpeciesId === "fox")) {
    document.getElementById("findReveal")?.remove();
    activeScene.dispose();
    delete scenes[currentSpeciesId];
    activeScene = null;
    input.down = input.active = false;
  }
  let module;
  if (!scenes[speciesId] && sceneModules[speciesId]) {
    // 下载期间允许重新选择。迟到的模块不能替换新场景或结束它的进度条。
    const request = pendingModule = { id: speciesId };
    try {
      module = await sceneModules[speciesId]();
    } catch {
      if (pendingModule === request) window.dispatchEvent(new Event("nai:scene-error"));
      return;
    }
    if (pendingModule !== request) return;
    pendingModule = null;
  }
  activity.reset();
  sizeTween = null;
  stopLikeHold();
  hideToolHint();
  if (currentSpeciesId === "chicken" && speciesId !== "chicken") activeScene?.onPointerUp(true);
  if (currentSpeciesId === "lamp" && speciesId !== "lamp") {
    activeScene?.exitAdventure();
    syncLampControls();
  }
  currentSpeciesId = speciesId;
  if (dockSeries.value !== "all" && SPECIES_CATALOG.find(sp => sp.id === speciesId)?.series !== dockSeries.value) {
    dockSeries.value = "all";
    filterDock();
  }
  const nextScene = getOrCreateScene(speciesId, module);
  switchSceneImages(activeScene, nextScene);
  activeScene = nextScene;
  if (speciesId === "panda") community.syncObservation();
  if (speciesId === "fox") community.syncObservation(false, "02");
  if (speciesId === "cat") {
    let previous = false;
    try { previous = localStorage.getItem("nai:yard:quiet-cat") === "1"; } catch {}
    community.syncObservation(previous && !community.hasCatFind, "03");
  }
  document.documentElement.setAttribute("data-habitat", speciesId);
  audio.setHabitat(speciesId, activeScene instanceof PanoramaScene && speciesId !== "egg");
  if (!(activeScene instanceof PanoramaScene)) {
    const preload = !weakNetwork();
    if (preload) audio.preloadHabitat(speciesId);
    easterEgg.setSpecies(speciesId);
    handController.setSpecies(speciesId === "fox" ? "rabbit" : speciesId, preload);
  }
  activeScene.setNightMode(isNight, true);
  syncChickenControls();
  syncSnakeControls();
  easterEgg.reset();
  propShow.reset();

  if (withFade) {
    sceneTransitionAlpha = 0.52;
  }

  for (const btn of speciesBtns) {
    const matched = btn.dataset.species === speciesId;
    btn.classList.toggle("is-active", matched);
    if (btn.getAttribute("role") === "radio") {
      btn.setAttribute("aria-checked", matched ? "true" : "false");
    }
    if (matched && (withFade || verticalDock)) {
      btn.scrollIntoView({ behavior: withFade ? "smooth" : "instant", inline: "center", block: "nearest" });
    }
  }

  const m = activeScene.meta;
  toolPrimaryBtn.title = m.primaryToolTitle || "手掌抚摸";
  toolPrimaryBtn.setAttribute("aria-label", m.primaryToolLabel || "手掌抚摸模式");
  if (m.secondaryToolTitle) {
    toolSecondaryBtn.hidden = false;
    toolSecondaryBtn.setAttribute("aria-label", m.secondaryToolLabel || m.secondaryToolTitle);
    toolSecondaryBtn.setAttribute("title", m.secondaryToolTitle);
  } else {
    toolSecondaryBtn.hidden = true;
  }
  if (m.tertiaryToolTitle) {
    toolTertiaryBtn.hidden = false;
    toolTertiaryBtn.setAttribute("aria-label", m.tertiaryToolLabel || m.tertiaryToolTitle);
    toolTertiaryBtn.setAttribute("title", m.tertiaryToolTitle);
  } else {
    toolTertiaryBtn.hidden = true;
  }
  if (m.quaternaryToolTitle && toolQuaternaryBtn) {
    toolQuaternaryBtn.hidden = false;
    toolQuaternaryBtn.setAttribute("aria-label", m.quaternaryToolLabel || m.quaternaryToolTitle);
    toolQuaternaryBtn.setAttribute("title", m.quaternaryToolTitle);
  } else if (toolQuaternaryBtn) {
    toolQuaternaryBtn.hidden = true;
  }
  const labels = {
    crab: ["小树枝"], bird: ["小米"], elephant: ["香蕉", "红泥", "西瓜"],
    rabbit: ["胡萝卜"], shrimp: ["绿藻", "捞网"], penguin: ["银鱼", "雪球", "钓竿"],
    pterosaur: ["小鱼", "芭蕉扇"], egg: ["问一问"], chicken: ["玉米", "石子"],
    capybara: ["橘子", "水瓢"], snake: ["肉块", "木笛"], teabag: ["泡茶"],
    cat: ["逗猫棒", "激光笔"], turtle: ["生菜叶"],
  };
  toolPrimaryBtn.dataset.caption = speciesId === "penguin" ? "手套" : "手掌";
  [toolSecondaryBtn, toolTertiaryBtn, toolQuaternaryBtn].forEach((btn, i) => {
    btn.dataset.caption = labels[speciesId]?.[i] || btn.title;
  });
  sizePopoverTitle.textContent = m.sizeTitle;
  scaleLabel.textContent = m.scaleLabel;
  plumpLabel.textContent = m.plumpLabel;

  // 奶熊猫和奶狐狸离场后会重建，按物种恢复本次游玩的目标档位。
  const sp = sizeChoices.get(speciesId) ?? activeScene.getSizeParams();
  if (sizeChoices.has(speciesId)) activeScene.setSizeParams(sp.scale, sp.plump);
  entityScaleInput.value = String(sp.scale);
  entityPlumpInput.value = String(sp.plump);

  fieldTagEl.textContent = m.tag;
  const shortName = m.name.replace(/（.*?）/g, "");
  guidePillText.textContent = `${shortName}档案 · 玩法`;
  speciesTitleEl.innerHTML = `${m.name} <span class="latin">${m.latin}</span>`;
  speciesDescEl.textContent = m.desc;
  speciesTipsEl.innerHTML = (m.tips || [])
    .map((t) => `<li><span class="tip-label">${t.label}</span><span>${t.text}</span></li>`)
    .join("");
  speciesWarnEl.textContent = m.warn || "";
  speciesWarnEl.hidden = !m.warn;

  setTool("primary");
  syncTeabagControls();
  syncLikeButtonUI();
  syncSecretCluePill();
  if (!communityModal.hidden) {
    renderCommunityModal();
  }
  if (!galleryModal.hidden) {
    renderGalleryModal();
  }
  if (!aboutModal.hidden) {
    renderCommentsPanel();
  }
}

function syncVolumeUI() {
  const pct = Math.round(audio.getVolume() * 100);
  const isOn = audio.enabled && pct > 0;
  if (activeScene instanceof PanoramaScene) activeScene.setVolume(isOn && !puzzleDialog.open ? audio.getVolume() : 0);
  soundBtn.setAttribute("aria-checked", isOn ? "true" : "false");
  volumeSlider.value = String(pct);
  volumeValLabel.textContent = `${pct}%`;
  volumeMuteBtn.textContent = isOn ? "静音" : "恢复声音";
}

async function autoUnlockAudioOnFirstGesture() {
  if (audioUnlockedOnce) {
    if (audio.enabled && !puzzleDialog.open && audio.ctx?.state === "interrupted") audio.ctx.resume().catch(() => {});
    return;
  }
  audioUnlockedOnce = true;
  if (audio.masterVolume > 0.01) {
    const id = currentSpeciesId;
    const start = performance.now();
    const enabled = audio.setEnabled(true);
    if (!(activeScene instanceof PanoramaScene) && audio.ctx) {
      observeAudio(audio.ctx, start, bucket => sendTiming("audio", id, bucket));
    }
    await enabled;
  }
  syncVolumeUI();
}

function getCanvasPoint(e) {
  const isTouch = e.pointerType === "touch";
  viewport.setTouch(isTouch);
  return viewport.mapClientToCanvas(e.clientX, e.clientY, canvas, {
    speciesId: currentSpeciesId,
    tool: input.tool,
    isTouch,
    isQuest: isAnyQuestActive(),
    questPhase: crossQuest.active ? crossQuest.phase : raceQuest.phase,
  });
}

function updateCursorMode() {
  if (!activeScene) return;
  if (activeScene instanceof PanoramaScene) {
    stageFrame.removeAttribute("data-cursor");
    return;
  }
  if (raceQuest.active || isChickenCatchActive() || isSnakeArcadeActive() || isLampAdventureActive()) {
    stageFrame.removeAttribute("data-cursor");
    return;
  }
  if (crossQuest.active) {
    if (input.isTouch) {
      stageFrame.removeAttribute("data-cursor");
    } else if (crossQuest.shouldHideSystemCursor()) {
      stageFrame.setAttribute("data-cursor", "hidden");
    } else if (crossQuest.isHoveringInteractive(canvasW, canvasH)) {
      stageFrame.setAttribute("data-cursor", "pointer");
    } else {
      stageFrame.removeAttribute("data-cursor");
    }
    return;
  }
  if (!input.active || input.isTouch) {
    stageFrame.removeAttribute("data-cursor");
    return;
  }
  if (currentSpeciesId === "fox" && input.tool === "primary" && !(activeScene.press?.hit || activeScene.press?.clue)) {
    stageFrame.removeAttribute("data-cursor");
    return;
  }
  if (currentSpeciesId === "capybara" && input.tool === "tertiary") {
    if (activeScene.canGrabLadle(input.x, input.y)) stageFrame.setAttribute("data-cursor", "pointer");
    else stageFrame.removeAttribute("data-cursor");
    return;
  }
  if (input.tool === "secondary" || input.tool === "tertiary" || input.tool === "quaternary" || input.down) {
    stageFrame.setAttribute("data-cursor", "hidden");
  } else if (activeScene.isHoveringEasterHotspot()) {
    stageFrame.setAttribute("data-cursor", "pointer");
  } else {
    stageFrame.removeAttribute("data-cursor");
  }
}

// 仅在两个小游戏的画布内阻止浏览器接管滑动，保留页面其他区域的默认手势。
canvas.addEventListener("touchmove", e => {
  if (e.cancelable && (isLampAdventureActive() || isSnakeArcadeActive())) e.preventDefault();
}, {passive:false});

canvas.addEventListener("pointerdown", (e) => {
  if (!activeScene || pendingModule) return;
  if ((currentSpeciesId === "teabag" || currentSpeciesId === "lamp" || isSnakeArcadeActive() || currentSpeciesId === "panda" || currentSpeciesId === "fox") && !e.isPrimary) return;
  e.preventDefault();
  hasUserInteracted = true;
  activity.input();
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // 兼容部分移动端浏览器指针捕获限制
  }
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

  if (raceQuest.active) {
    activity.report("quest");
    raceQuest.onPointerDown(p, canvasW, canvasH);
    updateCursorMode();
    return;
  }

  if (crossQuest.active) {
    activity.report("quest");
    crossQuest.onPointerDown(p, canvasW, canvasH);
    updateCursorMode();
    return;
  }

  if (currentSpeciesId !== "panda" && currentSpeciesId !== "fox" && input.tool === "primary" && !isLampAdventureActive() && !isChickenCatchActive()) {
    handController.onPointerDown(p.x, p.y, input.isTouch);
  }

  if (isAnyQuestActive()) activity.report("game");
  activeScene.onPointerDown(p, input, canvasW, canvasH, easterEgg, propShow);
  if (currentSpeciesId === "fox" && (activeScene.press?.hit || activeScene.press?.clue) && input.tool === "primary") {
    handController.onPointerDown(p.x, p.y, input.isTouch);
  }
  if (currentSpeciesId === "chicken") syncChickenControls();
  if (currentSpeciesId === "snake") syncSnakeControls();
  if (currentSpeciesId === "teabag") syncTeabagControls();
  updateCursorMode();
});

canvas.addEventListener("pointermove", (e) => {
  if (!activeScene || pendingModule) return;
  if ((currentSpeciesId === "teabag" || currentSpeciesId === "lamp" || isSnakeArcadeActive() || currentSpeciesId === "panda" || currentSpeciesId === "fox") && !e.isPrimary) return;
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

  if (raceQuest.active) {
    raceQuest.onPointerMove(p, canvasW, canvasH);
    updateCursorMode();
    return;
  }

  if (crossQuest.active) {
    crossQuest.onPointerMove(p, canvasW, canvasH);
    updateCursorMode();
    return;
  }

  activeScene.onPointerMove(p, input, canvasW, canvasH, dist, easterEgg);
  updateCursorMode();
});

function handlePointerUp(event) {
  if ((currentSpeciesId === "teabag" || currentSpeciesId === "lamp" || isSnakeArcadeActive() || currentSpeciesId === "panda" || currentSpeciesId === "fox") && event.isPrimary === false) return;
  if (currentSpeciesId === "capybara" || currentSpeciesId === "panda" || currentSpeciesId === "fox") {
    const rect = canvas.getBoundingClientRect();
    const cancelled = event.type !== "pointerup" || ((currentSpeciesId === "panda" || currentSpeciesId === "fox") &&
      (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom));
    activeScene?.onPointerUp(cancelled, cancelled ? undefined : getCanvasPoint(event));
  } else if (isLampAdventureActive() || isSnakeArcadeActive()) {
    const end = input.down && event.type === "pointerup" ? getCanvasPoint(event) : null;
    if (isLampAdventureActive()) activeScene.onPointerUp(!end,end);
    else activeScene.onPointerUp(end);
  } else if (currentSpeciesId === "chicken" || currentSpeciesId === "lamp" || currentSpeciesId === "teabag") {
    activeScene?.onPointerUp?.(event.type !== "pointerup");
  } else if (currentSpeciesId === "snake") {
    activeScene?.onPointerUp?.();
  }
  if (event.type !== "pointerup") activity.reset();
  input.down = false;
  input.speed = 0;
  if (input.isTouch) {
    input.active = false;
  }
  if (raceQuest.active) {
    raceQuest.onPointerUp();
  }
  if (crossQuest.active) {
    crossQuest.onPointerUp();
  }
  updateCursorMode();
}

canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", handlePointerUp);
canvas.addEventListener("lostpointercapture", (event) => {
  if (input.down && (isSnakeArcadeActive() || currentSpeciesId === "chicken" || currentSpeciesId === "capybara" || currentSpeciesId === "teabag" || currentSpeciesId === "lamp" || currentSpeciesId === "panda" || currentSpeciesId === "fox")) handlePointerUp(event);
});
window.addEventListener("blur", (event) => {
  if (isLampAdventureActive()) activeScene.clearAdventureInput();
  if (isSnakeArcadeActive() || currentSpeciesId === "chicken" || currentSpeciesId === "capybara" || currentSpeciesId === "teabag" || currentSpeciesId === "lamp" || currentSpeciesId === "panda" || currentSpeciesId === "fox") handlePointerUp(event);
});
document.addEventListener("visibilitychange", (event) => {
  if (document.hidden && (currentSpeciesId === "panda" || currentSpeciesId === "fox")) activeScene?.sound.stop();
  if (document.hidden && isLampAdventureActive()) activeScene.clearAdventureInput();
  if (document.hidden && (isSnakeArcadeActive() || currentSpeciesId === "chicken" || currentSpeciesId === "capybara" || currentSpeciesId === "teabag" || currentSpeciesId === "lamp" || currentSpeciesId === "panda" || currentSpeciesId === "fox")) handlePointerUp(event);
});
canvas.addEventListener("pointerleave", () => {
  if (!input.down) {
    input.active = false;
    updateCursorMode();
  }
});

stageFrame.addEventListener("keydown", (e) => {
  if (isAnyQuestActive()) return;
  const tag = e.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    autoUnlockAudioOnFirstGesture();
    activity.input();
    activeScene?.onKeyAction?.(canvasW, easterEgg);
    if (currentSpeciesId === "chicken") syncChickenControls();
  }
});

/** 物种切换绑定 */
for (const btn of speciesBtns) {
  btn.addEventListener("click", () => {
    if (isAnyQuestActive()) return;
    hasUserInteracted = true;
    autoUnlockAudioOnFirstGesture();
    const target = btn.dataset.species;
    if (target && target !== (pendingModule?.id ?? currentSpeciesId) && SCENE_FACTORIES[target]) {
      applySpeciesUI(target, true);
    }
  });
}

function syncEggOracleBar() {
  if (!eggOracleBar) return;
  const shouldShow = !isAnyQuestActive() && currentSpeciesId === "egg" && input.tool === "secondary";
  eggOracleBar.hidden = !shouldShow;
}

const EGG_ORACLE_PROMPTS = [
  "今晚要不要喝奶茶？",
  "今天该不该摸会儿鱼？",
  "明天会遇到好运吗？",
  "今晚早点睡觉好不好？",
  "点外卖还是自己做饭？",
  "这个好东西要不要买？",
  "现在去散个步好不好？",
  "明天会不会收到惊喜？",
];
let eggOraclePromptIdx = 0;

if (eggOracleBar) {
  eggOracleBar.addEventListener("pointerdown", (e) => e.stopPropagation());
  eggOracleBar.addEventListener("click", (e) => e.stopPropagation());
  eggOracleBar.addEventListener("submit", (e) => {
    e.preventDefault();
    autoUnlockAudioOnFirstGesture();
    if (currentSpeciesId !== "egg" || !activeScene || input.tool !== "secondary") return;
    const egg = activeScene.view || activeScene;
    if (!egg.askOracle) return;
    const raw = (eggOracleInput?.value || "").trim();
    const q = raw || EGG_ORACLE_PROMPTS[eggOraclePromptIdx++ % EGG_ORACLE_PROMPTS.length];
    if (!raw && eggOracleInput) eggOracleInput.value = q;
    if (egg.askOracle(q) === false) return;
    activity.report("scene");
    if (eggOracleInput) eggOracleInput.blur();
  });
}

if (eggOracleRandomBtn && eggOracleInput) {
  eggOracleRandomBtn.addEventListener("click", () => {
    autoUnlockAudioOnFirstGesture();
    eggOracleInput.value = EGG_ORACLE_PROMPTS[eggOraclePromptIdx++ % EGG_ORACLE_PROMPTS.length];
    eggOracleInput.focus();
  });
}

function syncTeabagControls() {
  if (!toolSecondaryBtn) return;
  if (currentSpeciesId !== "teabag") {
    toolSecondaryBtn.disabled = Boolean(activeScene?.eggBusy);
    toolSecondaryBtn.classList.remove("is-consumed", "is-teabag-ready", "is-kettle-mode");
    return;
  }
  const mode = activeScene?.getSecondaryToolMode?.() || "none";
  const avail = mode !== "none";
  const isKettle = mode === "kettle";
  toolSecondaryBtn.disabled = !avail;
  toolSecondaryBtn.classList.toggle("is-kettle-mode", isKettle);
  toolSecondaryBtn.classList.toggle("is-consumed", !avail);
  toolSecondaryBtn.classList.toggle("is-teabag-ready", avail && input.tool !== "secondary");
  toolSecondaryBtn.dataset.caption = isKettle ? "热水壶" : "奶茶包";
  toolSecondaryBtn.setAttribute("aria-label", isKettle ? "热水壶" : "奶茶包");
  toolSecondaryBtn.setAttribute(
    "title",
    isKettle ? "热水壶 · 给空茶杯加满清水" : "投入奶茶包（一次性）"
  );
  if (!avail && input.tool === "secondary") {
    setTool("primary");
  }
}

const TOOL_HINTS = {
  primary: {
    crab: "轻摸蟹背，连戳几下看看它往哪儿躲",
    bird: "摸摸奶鸟的头，看看它会不会趴下",
    elephant: "点水洼，留心奶象的长鼻子",
    rabbit: "摸摸长耳朵，轻戳逗它害羞",
    shrimp: "轻触虾尾，看看它怎么躲开",
    pterosaur: "摸摸肚子，试试把它抛向空中",
    mouse: "点地板带路，轻揉肚子",
    cat: "轻抚奶猫，点猫爬架带它上去",
    turtle: "按住奶龟往后拉，松手打水漂",
    dog: "点草地让它跑过去，摸摸它的头",
    fox: "点地面带路，左右拖动空地探索秋林",
    panda: "轻点耳朵或脚掌，来回揉揉小肚皮",
    lamp: "✋ 居家暖手 · 轻拍灯罩开关，按住圆肚皮轻抚，往上拖提起",
    teabag: "✋ 点两次茶罐，轻点泡茶。长按捏肚子，点金匙搅茶",
    egg: "✋ 轻捏蛋身 QQ 弹、按住揉一揉或轻点哄睡",
    capybara: "✋ 轻抚水豚脑门、按压潜汤或连戳试探禅定",
    chicken: "✋ 轻抚奶鸡或拖出左侧进入接蛋小游戏",
    snake: "✋ 轻抚奶蛇吐信，点击苔石空地让它游过来",
    penguin: "🧤 轻抚企鹅滑冰，按住同向画圈或雪坡蓄力",
    default: "✋ 轻点互动、按住拖动逗弄",
  },
  secondary: {
    turtle: "轻点菜叶，让奶龟停下来慢慢嚼",
    penguin: "点冰面抛小鱼，或投进冰洞看它潜水",
    elephant: "把香蕉递到长鼻子旁",
    shrimp: "撒一片绿藻，看看谁来抢",
    pterosaur: "把小鱼抛向半空，引它俯冲",
    fox: "点草地放鸡腿，留意它的白尾巴",
    panda: "点一下递竹子，啃着也能再递一根",
    capybara: "🍊 轻点画面落下橘子，试着叠满 5 层",
    snake: "🥩 轻点竹林喂肉块，在蛇前晃动可以逗它",
    bird: "🌾 轻点木桩撒小米，或在空中晃动逗鸟",
    rabbit: "🥕 按住胡萝卜喂奶兔，或悬空晃动逗跳",
    crab: "🪵 举树枝贴近蟹钳逗它拔河",
    dog: "🥏 轻点草坪甩出飞盘，按住半秒再松手假扔",
    egg: "🔮 在输入框提问，让奶蛋举 ✅ / ❌ 决定",
    cat: "晃动羽毛，松手让奶猫扑过来",
    mouse: "🧀 放奶酪引奶鼠出洞，或悬空晃动逗它",
    chicken: "🌾 轻点院子撒玉米粒喂奶鸡",
  },
  tertiary: {
    elephant: "试试给奶象洗个红泥浴",
    pterosaur: "从下方扇风，托住滑翔的奶翼龙",
    fox: "按住拖动枫叶，等它伏低身子再松手",
    panda: "点草地放苹果，或把它举到高处",
    capybara: "🪵 拖入泉水舀汤，提到头顶脑门淋水",
    snake: "🪈 点击下方音孔吹响名曲，唤醒贪吃奶蛇",
    chicken: "🪨 轻点画面丢出小石子逗奶鸡",
    shrimp: "🕸️ 拖动大抄网，把双奶虾逼向角落捕捞",
    cat: "红点移到边缘可以带动画面，试试爬架和鼠洞",
    mouse: "摇响铃铛，留意洞口",
    dog: "🦴 轻点草地放下骨头，看它抱着啃",
    penguin: "❄️ 轻点冰面砸雪球，左侧雪坡按住蓄力大雪球",
  },
  quaternary: {
    penguin: "🎣 轻点冰洞下竿，浮标下沉时再点提竿",
    elephant: "🍉 轻点抛出大西瓜，配合节奏长鼻连颠 5 次",
  },
};

let toolHintTimer = null;

function hideToolHint() {
  if (toolHintTimer) {
    clearTimeout(toolHintTimer);
    toolHintTimer = null;
  }
  if (!toolHintPill) return;
  toolHintPill.classList.remove("is-visible");
  toolHintPill.hidden = true;
}

// 只给日常教学去重。加载失败等反馈始终可见，结束后恢复常驻提示。
function showActionHint(tool = input.tool) {
  if (!stageLoading.hidden || isAnyQuestActive() || currentSpeciesId === "octopus") return;
  const id = currentSpeciesId;
  const text = id === "scorpion"
    ? activeScene.view?.tip()
    : getToolActionHint(id, tool);
  if (!text) return;
  let key = tool;
  if (id === "egg" && tool === "primary" && activeScene instanceof PanoramaScene) key = isNight ? "lamp" : "stretch";
  if (id === "scorpion") key = text;
  if (id === "teabag" && tool === "secondary") key = activeScene.getSecondaryToolMode();
  if (!allowTip(id + ":" + key)) {
    if (toolHintPill.textContent !== text) hideToolHint();
    return;
  }
  showToolHint(text, true);
}

function showToolHint(text, teaching = false) {
  if (!toolHintPill || !text || isAnyQuestActive()) return;
  if (!firstHint.hidden) stopFirstHint();
  if (teaching && !toolHintPill.hidden && toolHintPill.textContent === text) return;
  if (toolHintTimer) clearTimeout(toolHintTimer);
  toolHintPill.textContent = text;
  toolHintPill.hidden = false;
  void toolHintPill.offsetWidth;
  toolHintPill.classList.add("is-visible");
  if (teaching && actionHints.checked) return;
  toolHintTimer = setTimeout(() => {
    hideToolHint();
    if (actionHints.checked) showActionHint();
  }, teaching ? 3600 : 1800);
}

function getToolActionHint(speciesId, tool) {
  if (speciesId === "bird" && activeScene instanceof PanoramaScene) {
    if (!actionHints.checked) return null;
    return tool === "secondary" ? "点落脚处撒米，上拖逗它，点奶鸟藏米" : "长按带飞，横拖看森林，再点手掌伸手";
  }
  if (speciesId === "crab" && activeScene instanceof PanoramaScene) {
    return tool === "secondary" ? "拖起树枝送到钳口，夹稳后轻轻来回拉" : "轻揉背壳吐泡泡，点沙堆搓球，退潮找闪光";
  }
  if (speciesId === "egg" && tool === "primary" && activeScene instanceof PanoramaScene) {
    return isNight ? "轻拍头顶调灯，轻抚安睡，快戳肚子叫醒" : "慢拉捏一捏，按住小手提起来，拖白羽毛挠痒痒";
  }
  if (speciesId === "teabag" && tool === "secondary") {
    const mode = activeScene?.getSecondaryToolMode?.() || "none";
    if (mode === "kettle") return "🫖 点击空茶杯，注入热水";
    if (mode === "teabag") return "🧋 点击水杯中央，投入奶茶包";
  }
  const byTool = TOOL_HINTS[tool];
  if (byTool?.[speciesId]) return byTool[speciesId];
  if (tool === "primary") return TOOL_HINTS.primary.default;
  const titleKey = `${tool}ToolTitle`;
  const titleText = activeScene?.meta?.[titleKey];
  return titleText || TOOL_HINTS.primary.default;
}

function syncToolButtons(tool) {
  input.tool = tool;
  toolPrimaryBtn.classList.toggle("is-active", tool === "primary");
  toolPrimaryBtn.setAttribute("aria-checked", tool === "primary" ? "true" : "false");
  toolSecondaryBtn.classList.toggle("is-active", tool === "secondary");
  toolSecondaryBtn.setAttribute("aria-checked", tool === "secondary" ? "true" : "false");
  toolTertiaryBtn.classList.toggle("is-active", tool === "tertiary");
  toolTertiaryBtn.setAttribute("aria-checked", tool === "tertiary" ? "true" : "false");
  if (toolQuaternaryBtn) {
    toolQuaternaryBtn.classList.toggle("is-active", tool === "quaternary");
    toolQuaternaryBtn.setAttribute("aria-checked", tool === "quaternary" ? "true" : "false");
  }
  updateCursorMode();
}

function setTool(tool) {
  if (!activeScene || isAnyQuestActive()) return;
  syncToolButtons(tool);
  activeScene.onToolChange(tool);
  syncEggOracleBar();
  syncSnakeControls();
  syncTeabagControls();
  if (actionHints.checked) showActionHint();
}

function handleToolbarToolSelect(tool) {
  autoUnlockAudioOnFirstGesture();
  triggerHaptic(10);
  if (tool === "primary" && input.tool === "primary" && currentSpeciesId === "bird" && activeScene instanceof PanoramaScene) {
    activeScene.view?.hand();
  } else {
    setTool(tool);
  }
  stopFirstHint(true);
  if (!actionHints.checked) showActionHint(tool);
}

toolPrimaryBtn.addEventListener("click", () => {
  handleToolbarToolSelect("primary");
});

toolSecondaryBtn.addEventListener("click", () => {
  if (!activeScene || toolSecondaryBtn.disabled) return;
  if (currentSpeciesId==="fox") {
    const f=activeScene;
    if (f.tricks.stolen) {
      f.sound.play("chuckle",.62,f.x);
      const dx=f.x-f.camera;
      showToast(Math.abs(dx)<f.half ? "嘘，听听它在哪儿笑……" : dx<0 ? "笑声从左边传来……" : "笑声从右边传来……");
      return;
    }
    if (f.tricks.crossing) return;
  }
  handleToolbarToolSelect("secondary");
});

toolTertiaryBtn.addEventListener("click", () => {
  handleToolbarToolSelect("tertiary");
});

if (toolQuaternaryBtn) {
  toolQuaternaryBtn.addEventListener("click", () => {
    handleToolbarToolSelect("quaternary");
  });
}

themeToggle.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  isNight = !isNight;
  document.documentElement.setAttribute("data-theme", isNight ? "night" : "day");
  themeToggle.setAttribute("aria-pressed", isNight ? "true" : "false");
  for (const sc of Object.values(scenes)) {
    sc.setNightMode(isNight, sc !== activeScene);
  }
  audio.setNightMode(isNight);
  if (currentSpeciesId === "egg" && activeScene instanceof PanoramaScene) showActionHint();
});

function closePopovers() {
  sizePopover.hidden = true;
  sizeBtn.setAttribute("aria-expanded", "false");
  volumePopover.hidden = true;
  soundBtn.setAttribute("aria-expanded", "false");
  infoPopover.hidden = true;
  infoBtn.setAttribute("aria-expanded", "false");
}

soundBtn.addEventListener("click", async (e) => {
  e.stopPropagation();
  const willOpen = volumePopover.hidden;
  closePopovers();
  if (!audio.enabled && audio.masterVolume > 0.01) {
    audioUnlockedOnce = true;
    await audio.setEnabled(true);
  }
  syncVolumeUI();
  if (willOpen) {
    volumePopover.hidden = false;
    soundBtn.setAttribute("aria-expanded", "true");
  }
});

volumeSlider.addEventListener("input", async () => {
  audioUnlockedOnce = true;
  const pct = Number(volumeSlider.value);
  await audio.setVolume(pct / 100);
  syncVolumeUI();
});

volumeMuteBtn.addEventListener("click", async () => {
  audioUnlockedOnce = true;
  const isOn = audio.enabled && audio.masterVolume > 0.01;
  await audio.setEnabled(!isOn);
  syncVolumeUI();
});

sizeBtn.addEventListener("click", (e) => {
  if (isAnyQuestActive()) return;
  e.stopPropagation();
  const willOpen = sizePopover.hidden;
  closePopovers();
  if (willOpen) {
    sizePopover.hidden = false;
    sizeBtn.setAttribute("aria-expanded", "true");
  }
});

infoBtn.addEventListener("click", (e) => {
  if (isAnyQuestActive()) return;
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
  if (
    !sizePopover.contains(e.target) &&
    !volumePopover.contains(e.target) &&
    !infoPopover.contains(e.target)
  ) {
    closePopovers();
  }
});

function syncSizeInputs() {
  if (!activeScene || pendingModule) return;
  const target = { scale: Number(entityScaleInput.value), plump: Number(entityPlumpInput.value) };
  sizeChoices.set(currentSpeciesId, target);
  sizeTween = { from: activeScene.getSizeParams(), ...target, elapsed: 0 };
}

function updateSize(dt) {
  if (!sizeTween) return;
  const { from, scale, plump } = sizeTween;
  const duration = 0.12;
  sizeTween.elapsed += dt;
  if (sizeTween.elapsed >= duration) {
    activeScene.setSizeParams(scale, plump);
    sizeTween = null;
    return;
  }
  const t = 1 - (1 - sizeTween.elapsed / duration) ** 3;
  activeScene.setSizeParams(from.scale + (scale - from.scale) * t, from.plump + (plump - from.plump) * t);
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
  if (!activeScene || pendingModule) return;
  autoUnlockAudioOnFirstGesture();
  audio.playShutter();
  shutterFlash.classList.remove("is-flashing");
  void shutterFlash.offsetWidth;
  shutterFlash.classList.add("is-flashing");

  const pad = 34;
  const footerH = 74 + (founder ? 30 : 0);
  const out = document.createElement("canvas");
  out.width = canvas.width + pad * 2;
  out.height = canvas.height + pad + footerH;
  const og = out.getContext("2d");

  const m = activeScene.meta;
  const myRank = community.getMyPrivilegeRank();
  const isTop10 = Boolean(myRank && myRank <= 10);
  og.fillStyle = isTop10 ? "#16120E" : isNight ? "#122026" : "#FFFDF7";
  og.fillRect(0, 0, out.width, out.height);
  if (activeScene instanceof PanoramaScene) {
    const view = activeScene.view;
    if (!view) return;
    view.background?.(og, pad, canvas.width, canvas.height);
    og.save();
    og.filter = getComputedStyle(view.canvas).filter;
    og.drawImage(view.canvas, pad, pad, canvas.width, canvas.height);
    if (view.overlay) og.drawImage(view.overlay, pad, pad, canvas.width, canvas.height);
    og.restore();
  } else og.drawImage(canvas, pad, pad);

  og.strokeStyle = isTop10
    ? "#E4B548"
    : isNight
      ? "rgba(160, 210, 215, 0.2)"
      : "rgba(96, 72, 46, 0.16)";
  og.lineWidth = isTop10 ? 3 : 2;
  og.strokeRect(pad, pad, canvas.width, canvas.height);

  const textY = pad + canvas.height + 74 * 0.56;
  if (founder) {
    og.font = "bold 15px sans-serif";
    og.fillStyle = isTop10 || isNight ? "#FFD978" : "#926020";
    og.fillText("🏅 初代共创者", pad, out.height - 10);
  }
  og.fillStyle = isTop10 ? "#F2CA66" : isNight ? "#98D0C8" : currentSpeciesId === "bird" ? "#6C993C" : "#D49E24";
  og.font = `700 ${Math.round(13 * dpr)}px -apple-system, BlinkMacSystemFont, sans-serif`;
  og.fillText(
    isAnyQuestActive()
      ? "NAI · CROSS-HABITAT QUEST"
      : isTop10
        ? `${m.tag} · TOP ${myRank}`
        : m.tag,
    pad,
    textY - 8 * dpr, canvas.width * .48
  );

  og.fillStyle = isTop10 ? "#FFF4D6" : isNight ? "#E2EFFD" : "#3E3224";
  og.font = `600 ${Math.round(15 * dpr)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const photoTitle = raceQuest.active
    ? `龟兔跨图赛跑 · 第${raceQuest.day === 2 ? "二" : "一"}天名场面`
    : crossQuest.active
      ? "猫鼠跨图大追捕 · 隐藏联动名场面"
      : easterEgg.active
        ? m.photoLaughCaption
        : m.photoCaption;
  og.fillText(photoTitle, pad, textY + 14 * dpr, canvas.width * .48);

  const now = new Date();
  const stamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;
  const site = new URL(LIVE_URL).hostname;
  og.textAlign = "right";
  og.fillStyle = isTop10 ? "#FFD978" : isNight ? "#93B7D4" : "#7A6A58";
  og.font = `700 ${Math.round(12 * dpr)}px -apple-system, BlinkMacSystemFont, sans-serif`;
  og.fillText(
    isTop10 ? `👑 第 ${myRank} 名 · ${site}` : `${site} · NAI WORLD`,
    out.width - pad,
    textY - 8 * dpr, canvas.width * .48
  );
  og.fillStyle = isTop10 ? "#C9B189" : isNight ? "#7A9AB8" : "#8F8272";
  og.font = `500 ${Math.round(12 * dpr)}px -apple-system, sans-serif`;
  og.fillText(`${isNight ? m.nightTag : m.dayTag} · ${stamp}`, out.width - pad, textY + 13 * dpr, canvas.width * .48);

  const link = document.createElement("a");
  const photoSlug = raceQuest.active
    ? `nai-turtle-rabbit-race-day${raceQuest.day}`
    : crossQuest.active
      ? "nai-cat-mouse-chase"
      : `nai-${currentSpeciesId}`;
  link.download = `${photoSlug}-${Date.now()}.png`;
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

let likeHoldDelayTimer = null;
let likeHoldInterval = null;
let likeSuppressClickUntil = 0;
let likeLimitToasted = false;

function stopLikeHold() {
  if (likeHoldDelayTimer) {
    clearTimeout(likeHoldDelayTimer);
    likeHoldDelayTimer = null;
  }
  if (likeHoldInterval) {
    clearInterval(likeHoldInterval);
    likeHoldInterval = null;
  }
  likeBtn.classList.remove("is-holding");
}

function performSpeciesLike(fromHold = false) {
  if (isAnyQuestActive()) return false;
  autoUnlockAudioOnFirstGesture();
  const res = community.likeSpecies(currentSpeciesId);
  if (!res.ok) {
    if (res.reason === "limit" && !likeLimitToasted) {
      likeLimitToasted = true;
      const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId);
      showToast(`已给${sp ? sp.name : "它"}狂点满 ${res.max} 个赞啦！`);
    }
    return false;
  }
  audio.playLikePop(res.used);
  triggerHaptic(fromHold ? 8 : 12);
  likeBtn.classList.remove("is-popping");
  void likeBtn.offsetWidth;
  likeBtn.classList.add("is-popping");
  spawnFloatingHeart();
  return true;
}

likeBtn.addEventListener("pointerdown", (e) => {
  if (isAnyQuestActive()) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  if (e.pointerType !== "mouse") {
    e.preventDefault();
  }
  stopLikeHold();
  likeLimitToasted = false;
  likeSuppressClickUntil = performance.now() + 450;
  const ok = performSpeciesLike(false);
  if (!ok) return;
  likeHoldDelayTimer = setTimeout(() => {
    likeHoldDelayTimer = null;
    likeBtn.classList.add("is-holding");
    likeHoldInterval = setInterval(() => {
      if (!performSpeciesLike(true)) {
        stopLikeHold();
      }
    }, 130);
  }, 240);
});

for (const evName of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture"]) {
  likeBtn.addEventListener(evName, stopLikeHold);
}
window.addEventListener("blur", stopLikeHold);
likeBtn.addEventListener("contextmenu", (e) => e.preventDefault());

likeBtn.addEventListener("click", () => {
  if (performance.now() < likeSuppressClickUntil) return;
  likeLimitToasted = false;
  performSpeciesLike(false);
});

async function copySpeciesInvite() {
  const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId) || SPECIES_CATALOG[0];
  const base =
    window.location.protocol === "file:" || ["127.0.0.1", "localhost"].includes(window.location.hostname)
      ? LIVE_URL
      : window.location.origin;
  const invitation = community.ensureReferralCode().then((code) => {
    const params = new URLSearchParams({ species: sp.id });
    if (code) params.set("ref", code);
    const url = `${base}/?${params}`;
    return { code, url, text: `${sp.shareHook}\n直达观察箱：${url}` };
  });

  try {
    // Safari requires initiating the write during the click, before registration resolves.
    if (navigator.clipboard?.write && window.ClipboardItem) {
      const blob = invitation.then(({ text }) => new Blob([text], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
    } else {
      await navigator.clipboard.writeText((await invitation).text);
    }
    const { code } = await invitation;
    showToast(code
      ? `已复制「${sp.name}」分享链接！好友首次打开后双方各得 +1 迷雾线索（邀请奖励 ${community.referralBonus.inviterBonus}/2）`
      : `已复制「${sp.name}」分享文案与直达链接`);
  } catch {
    window.prompt("长按或选中下方链接复制给好友", (await invitation).url);
  }
}
shareBtn.addEventListener("click", copySpeciesInvite);
clueInviteBtn.addEventListener("click", copySpeciesInvite);

async function syncReferralOnArrival() {
  const ref = urlParams.get("ref");
  const notices = [];
  if (ref) {
    const result = await community.claimReferral(ref);
    if (result?.rewarded) notices.push("🎁 通过好友邀请来到观察箱，已获得 +1 迷雾提示次数！");
    if (result?.rewarded || ["already_claimed", "self_referral", "invalid_ref"].includes(result?.reason)) {
      const url = new URL(location.href);
      url.searchParams.delete("ref");
      history.replaceState(history.state, "", url);
    }
  }
  const status = await community.fetchReferralStatus();
  if (status?.newInviterBonus) {
    notices.push(`🎁 有新好友通过你的分享来到观察箱！迷雾提示 +${status.newInviterBonus}（${status.inviterBonus}/2）`);
  }
  if (notices.length) showToast(notices.join(" "));
  if (notices.length && !clueModal.hidden) openClueModal();
}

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
  if (panelLeaderboard) panelLeaderboard.hidden = tabId !== "leaderboard";
  if (tabId === "leaderboard") {
    renderDexLeaderboard();
    community.syncAndFetchLeaderboard();
  }
}

let currentBoard = "dex";
const boardButtons = document.querySelectorAll("#dexLeaderboardView [data-board]");
for (const button of boardButtons) {
  button.addEventListener("click", () => {
    currentBoard = button.dataset.board;
    renderDexLeaderboard();
  });
}

function renderDexLeaderboard() {
  if (!dexLbList) return;
  const prog = community.getDexProgress();
  const rows = community.boardRows(currentBoard);
  const me = rows.find(row => row.isSelf);
  const pearl = currentBoard === "pearl";
  const game = currentBoard !== "dex";
  const key = pearl ? "pearlBestScore" : "snakeBestScore";
  const unit = pearl ? "颗" : "分";
  for (const button of boardButtons) {
    const selected = button.dataset.board === currentBoard;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  const joined = community.hasJoinedLeaderboard();

  if (dexQuickJoinBar) {
    dexQuickJoinBar.hidden = joined;
    if (!joined && dexQuickJoinText) {
      dexQuickJoinText.textContent =
        prog.unlockedStates > 0
          ? `🏅 已解锁 ${prog.unlockedStates} 态！点一下随机奶系代号参与全网玩家排名`
          : "🏅 还没登榜？点一下自动生成奶系代号参与全网玩家排名！";
    }
  }
  if (lbQuickJoinWrap) {
    lbQuickJoinWrap.hidden = joined;
  }

  if (dexLbCountPill) {
    dexLbCountPill.textContent = community.leaderboardLoaded ? String(rows.length) : "—";
  }
  if (lbMeTitle) {
    lbMeTitle.textContent = joined ? `我的战绩 · ${community.leaderboardName}` : "我的战绩";
  }
  const mySnakeBest = community.getSnakeBestScore();
  if (lbMeStats) {
    lbMeStats.textContent = game
      ? `${pearl ? "单局接住最多" : "无尽最高分"} · ${pearl ? community.getPearlBestScore() : mySnakeBest} ${unit}`
      : `共 ${prog.unlockedStates}/${prog.totalStates} 态 · ${prog.unlocked}/${prog.total} 物种 · 🐍 ${mySnakeBest}分`;
  }
  if (lbMeRankBadge) {
    if (me) {
      const medal = me.rank === 1 ? "🥇 " : me.rank === 2 ? "🥈 " : me.rank === 3 ? "🥉 " : "";
      lbMeRankBadge.textContent = me.tied ? `${medal}并列第 ${me.rank} 名` : `${medal}第 ${me.rank} 名`;
      lbMeRankBadge.classList.add("is-ranked");
    } else {
      lbMeRankBadge.textContent = "尚未上榜";
      lbMeRankBadge.classList.remove("is-ranked");
    }
  }
  if (lbNameInput && !lbNameInput.value && community.leaderboardName) {
    lbNameInput.value = community.leaderboardName;
  }
  if (lbSubmitBtn) {
    lbSubmitBtn.textContent = joined ? "更新昵称/战绩" : "立即上榜";
  }

  dexLbList.innerHTML = "";
  if (!community.leaderboardLoaded) {
    const loading = document.createElement("div");
    loading.className = "lb-empty";
    loading.textContent = "正在加载玩家榜…";
    dexLbList.appendChild(loading);
    return;
  }

  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "lb-empty";
    empty.textContent = game
      ? (pearl ? "还没人上榜。去珊瑚浅湾点粉色扇面，接住珍珠后完成一局吧！" : "还没人上榜。去贪吃奶蛇挑战无尽模式吧！")
      : "榜单还空着呢，快来抢占全网第一个位置吧！点上方 🎲 随机一个奶系代号就能直接上榜。";
    dexLbList.appendChild(empty);
    return;
  }

  const medals = { 1: "🥇", 2: "🥈", 3: "🥉" };
  for (const row of rows) {
    const el = document.createElement("div");
    el.className = `lb-row${row.isSelf ? " is-self" : ""}`;

    const rankCol = document.createElement("div");
    rankCol.className = "lb-rank-col";
    const numEl = document.createElement("span");
    numEl.className = "lb-rank-num";
    numEl.textContent = medals[row.rank] ? `${medals[row.rank]} #${row.rank}` : `#${row.rank}`;
    rankCol.appendChild(numEl);
    if (row.tied) {
      const tieEl = document.createElement("span");
      tieEl.className = "lb-tie-tag";
      tieEl.textContent = "并列";
      rankCol.appendChild(tieEl);
    }

    const mainCol = document.createElement("div");
    mainCol.className = "lb-main";

    const topRow = document.createElement("div");
    topRow.className = "lb-main-top";

    const nameEl = document.createElement("div");
    nameEl.className = "lb-player-name";
    const nameText = document.createElement("span");
    nameText.textContent = row.name;
    nameEl.appendChild(nameText);
    if (row.founder) {
      const badge = document.createElement("span");
      badge.className = "beta-founder";
      badge.textContent = "初代共创者";
      nameEl.appendChild(badge);
    }
    if (!game && row.finds > 0) {
      const mark = document.createElement("span");
      mark.className = "lb-find";
      mark.textContent = row.finds;
      nameEl.appendChild(mark);
    }
    if (row.isSelf) {
      const selfPill = document.createElement("span");
      selfPill.className = "lb-self-pill";
      selfPill.textContent = "我";
      nameEl.appendChild(selfPill);
    }

    const scorePills = document.createElement("div");
    scorePills.className = "lb-score-pills";
    const stSpan = document.createElement("span");
    stSpan.className = "lb-score-states";
    stSpan.textContent = game ? `${row[key]} ${unit}` : `${row.unlockedStates}/${prog.totalStates} 态`;
    const spSpan = document.createElement("span");
    spSpan.className = "lb-score-species";
    spSpan.textContent = `${row.unlockedSpecies}/${prog.total} 物种`;
    scorePills.appendChild(stSpan);
    if (!game) scorePills.appendChild(spSpan);
    if (!game && ((Number(row.snakeBestScore) || 0) > 0 || row.unlockedStates >= prog.totalStates)) {
      const snakeSpan = document.createElement("span");
      snakeSpan.className = "lb-score-snake";
      snakeSpan.textContent = `🐍 ${Number(row.snakeBestScore) || 0}分`;
      scorePills.appendChild(snakeSpan);
    }

    topRow.appendChild(nameEl);
    topRow.appendChild(scorePills);

    const barTrack = document.createElement("div");
    barTrack.className = "poll-bar-track";
    const barFill = document.createElement("div");
    barFill.className = "poll-bar-fill";
    const pct = game ? Math.round(row[key] / rows[0][key] * 100) : prog.totalStates > 0 ? Math.round((row.unlockedStates / prog.totalStates) * 100) : 0;
    barFill.style.width = `${Math.max(pct, row.unlockedStates > 0 ? 4 : 0)}%`;
    barTrack.appendChild(barFill);

    mainCol.appendChild(topRow);
    mainCol.appendChild(barTrack);

    el.appendChild(rankCol);
    el.appendChild(mainCol);
    dexLbList.appendChild(el);
  }
}

function rankHint() {
  const me = community.boardRows(currentBoard).find(row => row.isSelf);
  return me ? `当前${me.tied ? "并列" : ""}第 ${me.rank} 名！` : "战绩已同步，暂未进入此榜。";
}

async function quickJoinLeaderboardRandom(jumpToBoard = false) {
  autoUnlockAudioOnFirstGesture();
  const randName = generateRandomNaiName();
  const res = await community.submitLeaderboard(randName);
  if (res.ok) {
    audio.playLikePop(6);
    if (lbNameInput) lbNameInput.value = res.name;
    if (jumpToBoard) {
      currentBoard = "dex";
      setModalTab("leaderboard");
      renderCommunityModal();
    }
    showToast(`🏅 已用「${res.name}」登记，${rankHint()}`);
  } else {
    showToast("上榜同步失败，请稍后重试");
  }
}

if (dexQuickJoinBtn) {
  dexQuickJoinBtn.addEventListener("click", () => quickJoinLeaderboardRandom(true));
}
if (lbQuickJoinBtn) {
  lbQuickJoinBtn.addEventListener("click", () => quickJoinLeaderboardRandom(false));
}

if (lbRandomBtn && lbNameInput) {
  lbRandomBtn.addEventListener("click", () => {
    autoUnlockAudioOnFirstGesture();
    lbNameInput.value = generateRandomNaiName();
    lbNameInput.focus();
  });
}

if (lbForm && lbNameInput) {
  lbForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    autoUnlockAudioOnFirstGesture();
    const res = await community.submitLeaderboard(lbNameInput.value);
    if (res.ok) {
      audio.playLikePop(6);
      lbNameInput.value = res.name;
      showToast(`🏅 已以「${res.name}」登记，${rankHint()}`);
    } else if (res.reason === "empty" || res.reason === "empty_name") {
      showToast("请先输入昵称，或点 🎲 随机一个奶系代号哦");
    } else if (res.reason === "spam" || res.reason === "spam_blocked") {
      showToast("昵称暂不支持包含网址链接或广告内容");
    } else {
      showToast("同步失败，请稍后重试");
    }
  });
}

function formatRelativeTime(ts) {
  const diffSec = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
  if (diffSec < 60) return "刚刚";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
  const d = new Date(Number(ts));
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function renderCommentsPanel() {
  const draft = commentList.querySelector(".thread-form");
  if (draft?.contains(document.activeElement) || draft?.querySelector("button:disabled")) return;
  const expanded = new Set([...commentList.querySelectorAll("details[open]")].map(el => el.dataset.thread));
  const curSp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId);
  commentSpeciesTag.textContent = curSp ? `${curSp.emoji} ${curSp.name}` : "🌿 观察箱";
  commentsCountPill.textContent = `${community.comments.length} 条公开留言`;

  commentList.innerHTML = "";
  if (!community.commentsLoaded) {
    const loadingEl = document.createElement("div");
    loadingEl.className = "comment-empty";
    loadingEl.textContent = "正在加载全网玩家留言…";
    commentList.appendChild(loadingEl);
    return;
  }

  if (community.comments.length === 0) {
    const emptyEl = document.createElement("div");
    emptyEl.className = "comment-empty";
    emptyEl.textContent = "还没有留言，来做第一位分享想法的观察员吧！";
    commentList.appendChild(emptyEl);
    return;
  }

  for (const c of community.comments) {
    const card = document.createElement("article");
    const tier = Number(c.rankTier);
    card.className = `comment-card${tier === 1 || tier === 3 ? " is-rank-top3" : ""}`;

    const meta = document.createElement("div");
    meta.className = "comment-card-meta";

    const authorWrap = document.createElement("div");
    authorWrap.className = "comment-author-wrap";

    const authorEl = document.createElement("span");
    authorEl.className = "comment-author";
    authorEl.textContent = c.author || "匿名观察员";
    authorWrap.appendChild(authorEl);

    if (tier === 1 || tier === 3 || tier === 10) {
      const rankBadge = document.createElement("span");
      rankBadge.className = `comment-rank-badge is-rank-${tier}`;
      rankBadge.textContent = tier === 1 ? "👑 全服第 1" : tier === 3 ? "🥇 榜前 3" : "🏅 榜前 10";
      authorWrap.appendChild(rankBadge);
    }

    const sp = SPECIES_CATALOG.find((s) => s.id === c.species);
    if (sp) {
      const badgeEl = document.createElement("span");
      badgeEl.className = "comment-badge";
      badgeEl.textContent = `${sp.emoji} ${sp.name}`;
      authorWrap.appendChild(badgeEl);
    }

    const timeEl = document.createElement("span");
    timeEl.textContent = formatRelativeTime(c.createdAt);
    authorWrap.appendChild(timeEl);

    const liked = community.likedComments.has(c.id);
    const likeBtnEl = document.createElement("button");
    likeBtnEl.type = "button";
    likeBtnEl.className = `comment-like-btn${liked ? " is-liked" : ""}`;
    likeBtnEl.dataset.likeComment = c.id;
    likeBtnEl.disabled = liked;
    likeBtnEl.textContent = `👍 ${formatCount(c.likes || 0)}`;

    meta.appendChild(authorWrap);
    meta.appendChild(likeBtnEl);

    const bodyEl = document.createElement("div");
    bodyEl.className = "comment-body";
    bodyEl.textContent = c.text;

    card.appendChild(meta);
    card.appendChild(bodyEl);
    const respond = document.createElement("button");
    respond.type = "button";
    respond.className = "comment-reply-btn";
    respond.textContent = "回复";
    respond.dataset.thread = c.id;
    meta.insertBefore(respond, likeBtnEl);

    if (c.authorReply?.text) {
      const replyBox = document.createElement("div");
      replyBox.className = "comment-author-reply";

      const replyHead = document.createElement("div");
      replyHead.className = "comment-author-reply-head";
      const replyTitle = document.createElement("span");
      replyTitle.textContent = "✍️ 作者官方回复";
      const replyBackBtn = document.createElement("button");
      replyBackBtn.type = "button";
      replyBackBtn.className = "comment-reply-btn";
      replyBackBtn.dataset.replyToAuthor = c.author || "作者";
      replyBackBtn.textContent = "私信作者";
      replyHead.appendChild(replyTitle);
      replyHead.appendChild(replyBackBtn);

      const replyText = document.createElement("div");
      replyText.className = "comment-author-reply-text";
      replyText.textContent = c.authorReply.text;

      replyBox.appendChild(replyHead);
      replyBox.appendChild(replyText);
      card.appendChild(replyBox);
    }

    const replies = c.replies || [];
    const earlier = document.createElement("details");
    if (replies.length > 2) {
      earlier.dataset.thread = c.id;
      earlier.open = expanded.has(c.id);
      const summary = document.createElement("summary");
      summary.textContent = "前 " + (replies.length - 2) + " 条回复";
      earlier.append(summary);
      card.append(earlier);
    }
    replies.forEach((entry, i) => {
      const line = document.createElement("div");
      line.className = "thread-row";
      const name = document.createElement("b");
      name.textContent = entry.author;
      if (entry.official) name.className = "thread-official";
      const time = document.createElement("small");
      time.textContent = formatRelativeTime(entry.createdAt);
      line.append(name, " ", entry.text, " ", time);
      (i < replies.length - 2 ? earlier : card).append(line);
    });
    if (draft?.dataset.thread === c.id) card.append(draft);
    commentList.appendChild(card);
  }
}

function renderChangelogModal(entries) {
  changelogList.innerHTML = "";
  for (const entry of entries) {
    const box = document.createElement("article");
    box.className = "changelog-entry";

    const head = document.createElement("div");
    head.className = "changelog-entry-head";

    const verWrap = document.createElement("div");
    verWrap.className = "changelog-ver-wrap";

    const ver = document.createElement("span");
    ver.className = "changelog-ver";
    ver.textContent = entry.version;
    verWrap.appendChild(ver);

    if (entry.badge) {
      const badge = document.createElement("span");
      badge.className = "changelog-badge";
      badge.textContent = entry.badge;
      verWrap.appendChild(badge);
    }

    const date = document.createElement("span");
    date.className = "changelog-date";
    date.textContent = entry.date;

    head.appendChild(verWrap);
    head.appendChild(date);

    const title = document.createElement("div");
    title.className = "changelog-title";
    title.textContent = entry.title;

    const ul = document.createElement("ul");
    ul.className = "changelog-items";
    for (const line of entry.items) {
      const li = document.createElement("li");
      li.textContent = line;
      ul.appendChild(li);
    }

    box.appendChild(head);
    box.appendChild(title);
    box.appendChild(ul);
    changelogList.appendChild(box);
  }
}

function renderCommunityModal() {
  // 1. 「下一只」实时投票网格
  const remaining = community.getRemainingVotes();
  votesLeftPill.textContent = remaining > 0 ? `剩余 ${remaining} 票` : "票已投完 ✓";
  const myPrivRank = community.getMyPrivilegeRank();
  if (votePerkBanner) {
    if (myPrivRank && myPrivRank <= 3) {
      votePerkBanner.hidden = false;
      votePerkBanner.textContent = `👑 全服第 ${myPrivRank} 名专属特权已激活：你投出的每 1 票记为 2 票，发起自定义提名自带金色高亮！`;
    } else if (myPrivRank && myPrivRank <= 10) {
      votePerkBanner.hidden = false;
      votePerkBanner.textContent = `🏅 榜前 10 特权已激活（当前第 ${myPrivRank} 名）：你的每 1 票在本轮计为 2 票权重！`;
    } else {
      votePerkBanner.hidden = true;
    }
  }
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
  nomsLeftPill.textContent = nomsLeft > 0 ? `剩余 ${nomsLeft} 票` : "票已投完 ✓";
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
      const topRank = Number(item.topRank);
      const isTopNom = Number.isFinite(topRank) && topRank >= 1 && topRank <= 3;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `custom-nom-chip${voted ? " is-voted" : ""}${isTopNom ? " is-top-nom" : ""}`;
      chip.dataset.customNom = item.name;
      chip.disabled = !voted && nomsLeft <= 0;
      chip.title = voted ? "你已支持该提名" : "点击支持该提名";

      if (isTopNom) {
        const rankPill = document.createElement("span");
        rankPill.className = "custom-nom-rank-pill";
        rankPill.textContent = `👑 榜#${topRank}`;
        chip.appendChild(rankPill);
      }
      const labelSpan = document.createElement("span");
      labelSpan.textContent = item.name;
      const countSpan = document.createElement("span");
      countSpan.className = "custom-nom-chip-count";
      countSpan.textContent = voted ? `${formatCount(item.votes)} ✓` : `${formatCount(item.votes)}`;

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

  // 3. v2.5 全态与彩蛋双轨收集图鉴（必须达成：全部常规动作 + 全部隐藏奇遇/破防/跨图联动彩蛋，才算正式点亮！）
  const isEggKey = isEggStateKey;
  const prog = community.getDexProgress();
  let totalEggs = 0;
  let unlockedEggs = 0;
  for (const s of SPECIES_CATALOG) {
    const spProg = community.getSpeciesStateProgress(s.id);
    for (const st of s.states || []) {
      if (isEggKey(st.key)) {
        totalEggs += 1;
        if (spProg.unlockedSet.has(st.key)) unlockedEggs += 1;
      }
    }
  }
  const totalActions = prog.totalStates - totalEggs;
  const unlockedActions = prog.unlockedStates - unlockedEggs;

  tabDexBadge.textContent = `${prog.unlocked}/${prog.total}`;
  dexStatusTitle.textContent = prog.complete
    ? `🏆 已完整点亮全部 ${prog.total}/${prog.total} 物种全态与彩蛋图鉴！`
    : `已点亮 ${prog.unlocked}/${prog.total} 物种 · 动作 ${unlockedActions}/${totalActions} · 彩蛋 ${unlockedEggs}/${totalEggs}`;
  dexStatusDesc.textContent = prog.complete
    ? "恭喜成为「NAI 首席全态生态观察员」！点击右侧即可保存专属纪念卡 PNG。"
    : "必须集齐该物种的【全部常规动作 + 隐藏彩蛋（含跨图联动）】才算正式点亮图鉴！点击卡片直达生境。";

  laughDexGrid.innerHTML = SPECIES_CATALOG.map((s) => {
    const spProg = community.getSpeciesStateProgress(s.id);
    const pct = Math.round((spProg.unlocked / spProg.total) * 100);
    const actionStates = (s.states || []).filter((st) => !isEggKey(st.key));
    const eggStates = (s.states || []).filter((st) => isEggKey(st.key));
    const nextLockedAction = actionStates.find((st) => !spProg.unlockedSet.has(st.key));

    const actionsHtml = actionStates
      .map((st) => {
        const done = spProg.unlockedSet.has(st.key);
        return `<span class="dex-state-chip ${done ? "is-done" : ""}" title="${st.clue}">${
          done ? `✓ ${st.label}` : `🔒 ${st.label}`
        }</span>`;
      })
      .join("");

    const eggsHtml = eggStates
      .map((st) => {
        const done = spProg.unlockedSet.has(st.key);
        const isDuo = st.key === "duo" || st.key === "duo_laugh";
        const isAdv = st.key === "prop" || st.key.startsWith("egg_");
        const icon = isDuo ? "🔗" : isAdv ? "✨" : "😈";
        const secretTitle = isDuo ? "神秘跨图联动" : isAdv ? "神秘奇遇彩蛋" : "神秘破防彩蛋";
        return `<span class="dex-state-chip is-egg ${isAdv || isDuo ? "is-egg-adventure" : "is-egg-laugh"} ${
          done ? "is-done" : "is-clickable"
        }" ${done ? "" : `data-clue-species="${s.id}" data-clue-key="${st.key}"`} title="${
          done ? st.clue : "点击打开「迷雾刮刮卡」刮开不剧透谜语线索！"
        }">${
          done ? `✓ ${icon} ${st.label}` : `🔒 ${icon} ${secretTitle} · 刮线索`
        }</span>`;
      })
      .join("");

    return `
      <button class="dex-card ${spProg.mastered ? "is-unlocked" : ""}" type="button" data-jump-species="${s.id}">
        <div class="dex-card-head">
          <span class="dex-card-emoji" aria-hidden="true">${s.id === "teabag" || s.id === "egg" ? `<img src="${s.avatar}" width="32" alt="">` : s.emoji}</span>
          ${isSpeciesNew(s) ? '<span class="gallery-badge is-new">NEW</span>' : ""}
          <span class="dex-card-state">${spProg.mastered ? "已点亮 🏆" : `${spProg.unlocked}/${spProg.total} 项`}</span>
        </div>
        <div class="dex-card-name">${s.name} · ${s.habitat}</div>
        <div class="dex-card-progress"><div class="dex-card-progress-fill" style="width:${pct}%"></div></div>
        <div class="dex-group-label">常规动作</div>
        <div class="dex-state-chips">${actionsHtml}</div>
        <div class="dex-group-label is-egg-label">✨ 必达彩蛋</div>
        <div class="dex-state-chips">${eggsHtml}</div>
        ${s.id === "cat" && community.hasCatFind ? '<div class="panda-memory"><span class="lb-find"></span>闲庭信步 · 奶鼠等了一路，也没等到那一扑。</div>' : ""}
        ${s.id === "fox" && community.hasFoxFind ? '<div class="panda-memory"><span class="lb-find"></span>螳螂捕蝉 · 原来，你也在看我。</div>' : ""}
        ${s.id === "panda" && community.hasFind ? '<div class="panda-memory"><span class="lb-find"></span>无所事事 · 原来，什么都不做，也可以过得很开心。</div>' : ""}
        <div class="dex-card-hint">${
          spProg.mastered
            ? "全部动作与隐藏彩蛋均已收编点亮！"
            : nextLockedAction
            ? `动作提示：${nextLockedAction.clue}`
            : "还有隐藏彩蛋等待你在互动中自行发掘 ✨"
        }</div>
      </button>
    `;
  }).join("");

  renderDexLeaderboard();
  syncSecretCluePill();
}

// === 🔮 主屏幕「隐藏联动 / 神秘彩蛋」浮标 & 迷雾刮刮卡谜语线索 ===
function syncSecretCluePill() {
  if (!secretClueBtn || !secretClueFull || !secretClueCompact) return;
  const sp = SPECIES_CATALOG.find((s) => s.id === currentSpeciesId);
  if (!sp) {
    secretClueBtn.hidden = true;
    return;
  }
  const spProg = community.getSpeciesStateProgress(sp.id);
  const eggStates = (sp.states || []).filter((st) => isEggStateKey(st.key));
  if (eggStates.length === 0) {
    secretClueBtn.hidden = true;
    return;
  }
  secretClueBtn.hidden = false;
  const unlockedCount = eggStates.filter((st) => spProg.unlockedSet.has(st.key)).length;
  const allDone = unlockedCount >= eggStates.length;
  const hasLockedCross = eggStates.some((st) => {
    const meta = EGG_RIDDLES[`${sp.id}:${st.key}`];
    return Boolean(meta?.isCross) && !spProg.unlockedSet.has(st.key);
  });

  secretClueBtn.classList.toggle("is-cross-locked", hasLockedCross);
  secretClueBtn.classList.toggle("is-complete", allDone);

  if (hasLockedCross) {
    secretClueFull.textContent = "🔗 隐藏联动 🔒";
    secretClueCompact.textContent = "🔗 联动 🔒";
    secretClueBtn.title = "发现未解锁跨图隐藏剧场！点开刮开迷雾线索";
  } else if (allDone) {
    secretClueFull.textContent = "✨ 彩蛋全解";
    secretClueCompact.textContent = "✨ 全解";
    secretClueBtn.title = "本物种全部隐藏彩蛋均已解锁！点击回顾";
  } else {
    secretClueFull.textContent = `🔮 神秘彩蛋 ${unlockedCount}/${eggStates.length}`;
    secretClueCompact.textContent = `🔮 ${unlockedCount}/${eggStates.length}`;
    secretClueBtn.title = "还有未解锁的神秘彩蛋！点开刮开迷雾获取谜语线索";
  }
}

function mountScratchCanvas(canvasEl, onProgress, onReveal) {
  const rect = canvasEl.getBoundingClientRect();
  const w = Math.max(220, Math.round(canvasEl.clientWidth || rect.width || 460));
  const h = Math.max(80, Math.round(canvasEl.clientHeight || rect.height || 86));
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvasEl.width = w * ratio;
  canvasEl.height = h * ratio;
  const c = canvasEl.getContext("2d");
  c.scale(ratio, ratio);

  // 绘制柔和高级的星空迷雾涂层
  const grad = c.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#4b3b72");
  grad.addColorStop(0.5, "#60458c");
  grad.addColorStop(1, "#3f4f7d");
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  // 点缀微光星尘
  for (let i = 0; i < 38; i++) {
    const sx = ((i * 73) % 97) / 97 * w;
    const sy = ((i * 41) % 89) / 89 * h;
    const r = (i % 3) * 0.7 + 0.9;
    c.fillStyle = i % 2 === 0 ? "rgba(255, 240, 178, 0.52)" : "rgba(182, 232, 255, 0.48)";
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.fill();
  }

  // 居中柔和交互引导文字
  c.font = '700 13px "PingFang SC", -apple-system, sans-serif';
  c.fillStyle = "rgba(255, 248, 224, 0.92)";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("🌫️ 按住来回搓擦迷雾 · 刮开谜语线索", w * 0.5, h * 0.5);

  const cols = 24;
  const rows = 8;
  const totalCells = cols * rows;
  const cleared = new Uint8Array(totalCells);
  let clearedCount = 0;
  let revealed = false;
  let scratching = false;
  let lastPt = null;

  const getLocalPos = (e) => {
    const r = canvasEl.getBoundingClientRect();
    if (!r.width || !r.height) return { x: w * 0.5, y: h * 0.5 };
    if (viewport.isForcedLandscape) {
      return {
        x: ((e.clientY - r.top) / r.height) * w,
        y: ((r.right - e.clientX) / r.width) * h,
      };
    }
    return {
      x: ((e.clientX - r.left) / r.width) * w,
      y: ((e.clientY - r.top) / r.height) * h,
    };
  };

  const eraseAt = (x, y) => {
    if (revealed || community.getRemainingClues() === 0) return;
    const brushR = 23;
    c.save();
    c.globalCompositeOperation = "destination-out";
    const rg = c.createRadialGradient(x, y, brushR * 0.35, x, y, brushR);
    rg.addColorStop(0, "rgba(0, 0, 0, 1)");
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    c.fillStyle = rg;
    c.beginPath();
    c.arc(x, y, brushR, 0, Math.PI * 2);
    c.fill();
    c.restore();

    const minCol = Math.max(0, Math.floor(((x - brushR * 0.85) / w) * cols));
    const maxCol = Math.min(cols - 1, Math.floor(((x + brushR * 0.85) / w) * cols));
    const minRow = Math.max(0, Math.floor(((y - brushR * 0.85) / h) * rows));
    const maxRow = Math.min(rows - 1, Math.floor(((y + brushR * 0.85) / h) * rows));
    for (let rr = minRow; rr <= maxRow; rr++) {
      for (let cc = minCol; cc <= maxCol; cc++) {
        const idx = rr * cols + cc;
        if (!cleared[idx]) {
          cleared[idx] = 1;
          clearedCount += 1;
        }
      }
    }

    const pct = Math.min(100, Math.round((clearedCount / totalCells) * 100));
    onProgress(pct);
    if (pct >= 36 && !revealed) {
      revealed = true;
      canvasEl.classList.add("is-revealed");
      onReveal();
    }
  };

  canvasEl.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (community.getRemainingClues() === 0) return;
    autoUnlockAudioOnFirstGesture();
    scratching = true;
    try {
      canvasEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pt = getLocalPos(e);
    lastPt = pt;
    eraseAt(pt.x, pt.y);
  });

  canvasEl.addEventListener("pointermove", (e) => {
    if (!scratching || revealed) return;
    e.preventDefault();
    const pt = getLocalPos(e);
    if (lastPt) {
      const dist = Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y);
      const steps = Math.max(1, Math.ceil(dist / 10));
      for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        eraseAt(lastPt.x + (pt.x - lastPt.x) * k, lastPt.y + (pt.y - lastPt.y) * k);
      }
    } else {
      eraseAt(pt.x, pt.y);
    }
    lastPt = pt;
  });

  const endScratch = () => {
    scratching = false;
    lastPt = null;
  };
  canvasEl.addEventListener("pointerup", endScratch);
  canvasEl.addEventListener("pointercancel", endScratch);
}

function renderClueAllowance() {
  const remaining = community.getRemainingClues();
  clueAllowance.textContent = remaining ? `本轮剩余 ${remaining} 次迷雾提示` : "本轮迷雾提示已用完，已刮开的线索仍可回看。";
  const { inviterBonus } = community.referralBonus;
  clueInviteBtn.textContent = `🔗 邀请好友领提示 · 本轮邀请已领 ${inviterBonus}/2`;
  clueInviteBtn.toggleAttribute("data-complete", inviterBonus >= 2);
  if (remaining === 0) {
    for (const canvasEl of clueCardList.querySelectorAll(".clue-scratch-canvas:not(.is-revealed)")) {
      const tip = canvasEl.closest(".clue-card").querySelector(".clue-progress-hint");
      if (tip) tip.textContent = "本轮暂无提示次数";
      canvasEl.remove();
    }
  }
}

function openClueModal(speciesId = currentSpeciesId) {
  if (!clueModal || !clueCardList) return;
  const sp = SPECIES_CATALOG.find((s) => s.id === speciesId) || SPECIES_CATALOG[0];
  if (!sp) return;

  hasUserInteracted = true;
  closePopovers();

  const spProg = community.getSpeciesStateProgress(sp.id);
  const eggStates = (sp.states || [])
    .filter((st) => isEggStateKey(st.key))
    .sort((a, b) => {
      const ca = EGG_RIDDLES[`${sp.id}:${a.key}`]?.isCross ? 1 : 0;
      const cb = EGG_RIDDLES[`${sp.id}:${b.key}`]?.isCross ? 1 : 0;
      return cb - ca;
    });

  const unlockedCount = eggStates.filter((st) => spProg.unlockedSet.has(st.key)).length;
  const hasLockedCross = eggStates.some((st) => EGG_RIDDLES[`${sp.id}:${st.key}`]?.isCross && !spProg.unlockedSet.has(st.key));

  if (clueModalKicker) {
    clueModalKicker.textContent = hasLockedCross ? "CROSS-HABITAT SECRET · 隐藏联动" : "SECRET EGGS · MYSTERY CLUES";
  }
  if (clueModalTitle) {
    clueModalTitle.textContent = `${sp.emoji} ${sp.name} · 神秘彩蛋 (${unlockedCount}/${eggStates.length})`;
  }
  if (clueIntroBanner) {
    clueIntroBanner.innerHTML =
      unlockedCount >= eggStates.length
        ? `<span>🏆 太强了！<strong>${sp.name}</strong> 的全部隐藏彩蛋都已被你亲手解开啦！</span>`
        : hasLockedCross
          ? `<span>🔗 发现<strong>未解锁的跨图隐藏剧场</strong>！用鼠标或手指搓擦下方迷雾卡，刮开不剧透的谜语线索～</span>`
          : `<span>🌫️ 用鼠标或手指在下方星空迷雾上轻轻搓擦，刮开一句不剧透的谜语线索！</span>`;
  }

  clueCardList.innerHTML = eggStates
    .map((st, idx) => {
      const done = spProg.unlockedSet.has(st.key);
      const meta = EGG_RIDDLES[`${sp.id}:${st.key}`] || { riddle: st.clue || "在互动中多多尝试不同道具与昼夜组合…" };
      const isCross = Boolean(meta.isCross);
      const isAdv = st.key === "prop" || st.key.startsWith("egg_");
      const icon = isCross ? "🔗" : isAdv ? "✨" : "😈";
      const lockedTitle = isCross
        ? meta.crossTitle || "跨图隐藏剧场"
        : isAdv
          ? "神秘奇遇彩蛋"
          : "神秘破防彩蛋";
      const alreadyScratched = community.hasScratchedClue(sp.id, st.key);

      if (done) {
        return `
          <article class="clue-card is-unlocked ${isCross ? "is-cross" : ""}">
            <div class="clue-card-head">
              <span class="clue-card-title">${icon} ${st.label}</span>
              <span class="clue-status-tag is-done">✓ 已解锁</span>
            </div>
            <div class="clue-scratch-box">
              <p class="clue-riddle-text">${st.clue}</p>
            </div>
          </article>
        `;
      }

      const jumpBtnHtml = meta.jumpSpecies
        ? `<button class="clue-jump-btn" type="button" data-clue-jump="${meta.jumpSpecies}" ${
            alreadyScratched ? "" : "hidden"
          }>${meta.jumpLabel || "直达探索 →"}</button>`
        : "";

      return `
        <article class="clue-card ${isCross ? "is-cross" : ""}" data-clue-card-idx="${idx}">
          <div class="clue-card-head">
            <span class="clue-card-title">${icon} ${lockedTitle}</span>
            <span class="clue-status-tag is-locked">🔒 尚未解锁</span>
          </div>
          <div class="clue-scratch-box">
            <p class="clue-riddle-text" ${alreadyScratched ? "" : "hidden"}>🔮 谜语线索：${meta.riddle}</p>
            ${alreadyScratched || community.getRemainingClues() === 0 ? "" : `<canvas class="clue-scratch-canvas" data-scratch-species="${sp.id}" data-scratch-key="${st.key}"></canvas>`}
          </div>
          <div class="clue-card-foot">
            <span class="clue-progress-hint" data-progress-for="${idx}">${
              alreadyScratched ? "✨ 迷雾已刮开 · 去观察箱亲手试试吧！" : community.getRemainingClues() > 0 ? "👆 按住迷雾来回搓擦即可显现线索" : "本轮暂无提示次数"
            }</span>
            ${jumpBtnHtml}
          </div>
        </article>
      `;
    })
    .join("");

  clueModal.hidden = false;
  renderClueAllowance();

  // 在弹窗渲染出实际宽度后初始化每张未刮开的星空迷雾 Canvas
  requestAnimationFrame(() => {
    const canvases = clueCardList.querySelectorAll(".clue-scratch-canvas");
    canvases.forEach((cvs) => {
      const card = cvs.closest(".clue-card");
      const idx = card?.dataset.clueCardIdx;
      const hintEl = clueCardList.querySelector(`[data-progress-for="${idx}"]`);
      const jumpBtn = card?.querySelector("[data-clue-jump]");
      const spId = cvs.dataset.scratchSpecies;
      const stKey = cvs.dataset.scratchKey;
      mountScratchCanvas(
        cvs,
        (pct) => {
          if (hintEl && pct > 0 && pct < 36) {
            hintEl.textContent = `🌫️ 已擦开 ${Math.min(99, Math.round((pct / 36) * 100))}%… 再搓两下！`;
          }
        },
        () => {
          if (!community.hasScratchedClue(spId, stKey) && community.getRemainingClues() === 0) return;
          community.recordClueReveal(spId, stKey);
          const riddle = card.querySelector(".clue-riddle-text");
          riddle.hidden = false;
          audio.playSparkleChime(false);
          if (hintEl) hintEl.textContent = "✨ 迷雾已刮开 · 去观察箱亲手试试吧！";
          if (jumpBtn) jumpBtn.hidden = false;
          renderClueAllowance();
        }
      );
    });
  });
}

function closeClueModal() {
  if (clueModal) clueModal.hidden = true;
}

if (secretClueBtn) {
  secretClueBtn.addEventListener("click", () => {
    if (isAnyQuestActive()) return;
    autoUnlockAudioOnFirstGesture();
    openClueModal(currentSpeciesId);
  });
}
if (clueCloseBtn) {
  clueCloseBtn.addEventListener("click", closeClueModal);
}
if (clueModal) {
  clueModal.addEventListener("click", (e) => {
    if (e.target === clueModal) closeClueModal();
  });
}
if (clueCardList) {
  clueCardList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-clue-jump]");
    if (!btn) return;
    const target = btn.dataset.clueJump;
    if (target && SCENE_FACTORIES[target]) {
      hasUserInteracted = true;
      closeClueModal();
      if (target !== (pendingModule?.id ?? currentSpeciesId)) {
        applySpeciesUI(target, true);
      }
    }
  });
}

// === 🧭 全馆物种图册（图鉴画册风 · 远古奶物 & 自然生境双展厅） ===
let activeGallerySeries = "all";

const GALLERY_SERIES_META = [
  { id: "mashup", title: "✨ 万物可奶", sub: "万物皆可奶龙化！脑洞共创展厅（奶灯由 V4.0 榜一「蒋介蛙」提名，奶灯和奶茶包原型图取自小红书「奶mo大王」）" },
  { id: "ancient", title: "🦖 远古奶物", sub: "史前生态展厅 · 白垩纪天空与远古宇宙" },
  { id: "nature", title: "🌿 自然生境", sub: "按前 1 小时爱心增量实时排位" },
];

function renderGalleryCardHTML(s, rankIdx) {
  const spProg = community.getSpeciesStateProgress(s.id);
  const pct = Math.round((spProg.unlocked / spProg.total) * 100);
  const likes = community.getSpeciesLikeCount(s.id);
  const delta = Number(community.hourlyDeltas?.[s.id]) || 0;
  // 仅提示玩过的物种还缺的日常动作，隐藏彩蛋和比赛结果留待发现。
  const nextAction = spProg.unlocked && s.states.find(({key}) =>
    !spProg.unlockedSet.has(key) && !isEggStateKey(key) && !/^(yard|race)_/.test(key));
  const isCur = s.id === currentSpeciesId;
  const isFresh = isSpeciesNew(s);
  const isAncient = s.series === "ancient";
  const isMashup = s.series === "mashup";

  const badges = [];
  if (s.id === "lamp") badges.push('<span class="gallery-badge is-mashup">👑 蒋介蛙 提名</span>');
  if (isMashup) badges.push(`<span class="gallery-badge is-mashup is-series">万物可奶</span>`);
  if (isAncient) badges.push(`<span class="gallery-badge is-ancient is-series">远古奶物</span>`);
  if (isFresh) badges.push(`<span class="gallery-badge is-new">NEW</span>`);
  else if (rankIdx >= 0 && rankIdx < 3) badges.push(`<span class="gallery-badge is-hot">#${rankIdx + 1}</span>`);
  if (delta > 0) badges.push(`<span class="gallery-badge is-hot">+${formatCount(delta)}/h</span>`);
  if (spProg.mastered) badges.push(`<span class="gallery-badge is-mastered">🏆 已点亮</span>`);

  return `
    <div class="gallery-entry">
    <button class="gallery-card ${isCur ? "is-current" : ""} ${spProg.mastered ? "is-mastered" : ""} ${isAncient ? "is-ancient" : ""} ${isMashup ? "is-mashup" : ""}" type="button" data-jump-species="${s.id}">
      <div class="gallery-card-top">
        <span class="gallery-card-avatar" aria-hidden="true">${s.avatar ? `<img class="species-chicken-icon" src="${s.avatar}" width="32" height="32" alt="">` : s.emoji}</span>
        <div class="gallery-card-badges">${badges.join("")}</div>
      </div>
      <div class="gallery-card-title">${s.name} <small>${s.en}</small></div>
      <div class="gallery-card-habitat">${s.habitat}${nextAction ? " · 试试" + nextAction.label : ""}</div>
      <div class="dex-card-progress"><div class="dex-card-progress-fill" style="width:${pct}%"></div></div>
      <div class="gallery-card-foot">
        <span class="gallery-card-likes">♥ ${formatCount(likes)}</span>
        <span>图鉴 ${spProg.unlocked}/${spProg.total}${isCur ? " · 观察中" : ""}</span>
      </div>
    </button>
    <button class="gallery-favorite" type="button" data-favorite="${s.id}" aria-label="收藏${s.name}" aria-pressed="${community.favorites.has(s.id)}">${community.favorites.has(s.id) ? "★" : "☆"}</button>
    </div>
  `;
}

function renderGalleryModal() {
  if (!galleryGrid) return;
  const lastChallenge = readLastChallenge();
  galleryResumeBtn.hidden = !lastChallenge;
  if (lastChallenge) {
    const {type, day, hard, role} = lastChallenge;
    const name = type === "snake" ? "贪吃奶蛇" : type === "race" ? "龟兔赛跑 · 第" + (day === 2 ? "二" : "一") + "天"
      : "庭院大追捕 · " + (role === "cat" ? "奶猫" : "奶鼠") + " · " + (hard ? "困难" : "普通");
    galleryResumeBtn.textContent = "↻ 继续挑战 · " + name;
  }
  const order = community.getDisplayOrder();
  const orderedLive = order
    .map((id) => SPECIES_CATALOG.find((s) => s.id === id))
    .filter(Boolean);
  const rankMap = new Map(community.hourlyOrder.map((id, idx) => [id, idx]));

  for (const tab of gallerySeriesTabs) {
    const active = tab.dataset.gallerySeries === activeGallerySeries;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  }

  const filtered =
    activeGallerySeries === "all"
      ? orderedLive
      : orderedLive.filter((s) => (s.series || "nature") === activeGallerySeries);

  if (galleryCountPill) {
    galleryCountPill.textContent =
      activeGallerySeries === "all"
        ? `已收录 ${orderedLive.length} 种`
        : `本栏目 ${filtered.length} 种`;
  }

  if (galleryOrderNote) {
    if (activeGallerySeries === "ancient") {
      galleryOrderNote.textContent = "🦖 远古奶物展厅 · 史前奶系宇宙正式开启，点卡片直达观察箱";
    } else if (activeGallerySeries === "mashup") {
      galleryOrderNote.textContent = "✨ 万物可奶展厅 · 万物皆可奶龙化（奶灯由 V4.0 榜一「蒋介蛙」提名，奶灯和奶茶包原型图取自小红书「奶mo大王」）";
    } else {
      galleryOrderNote.textContent = "点 ☆ 收藏到本机，物种栏优先显示收藏、NEW，再按每小时爱心增量排序";
    }
  }

  if (activeGallerySeries === "all") {
    galleryGrid.classList.add("is-grouped");
    const sections = [
      {id:"favorites", title:"★ 我的收藏", sub:"仅保存在此浏览器"},
      {id:"new", title:"刚刚上新", sub:"最近 24 小时"},
      ...GALLERY_SERIES_META,
    ];
    const group = s => community.favorites.has(s.id) ? "favorites" : isSpeciesNew(s) ? "new" : s.series || "nature";
    galleryGrid.innerHTML = sections.map((sec) => {
      const list = orderedLive.filter(s => group(s) === sec.id);
      if (list.length === 0) return "";
      return `
        <section class="gallery-section" data-series-section="${sec.id}">
          <div class="gallery-section-head">
            <span class="gallery-section-title">${sec.title} <span class="panel-pill">${list.length} 种</span></span>
            <span class="gallery-section-sub">${sec.sub}</span>
          </div>
          <div class="gallery-section-grid">
            ${list.map((s) => renderGalleryCardHTML(s, rankMap.get(s.id) ?? -1)).join("")}
          </div>
        </section>
      `;
    }).join("");
  } else {
    galleryGrid.classList.remove("is-grouped");
    galleryGrid.innerHTML = filtered
      .map((s) => renderGalleryCardHTML(s, rankMap.get(s.id) ?? -1))
      .join("");
  }
}

for (const tab of gallerySeriesTabs) {
  tab.addEventListener("click", () => {
    activeGallerySeries = tab.dataset.gallerySeries || "all";
    galleryModal.querySelector(".modal-body").scrollTop = 0;
    renderGalleryModal();
  });
}

// 首次打开才取画稿。收起时保留拼板，刷新后可从最近一次落片继续。
document.getElementById("puzzleBtn").addEventListener("click", () => {
  const frame = puzzleDialog.querySelector("iframe");
  frame.dataset.site = new URL(LIVE_URL).hostname;
  frame.dataset.volume = audio.enabled ? audio.masterVolume : 0;
  if (!frame.hasAttribute("src")) frame.src = "js/puzzle.html?v=5.2.0";
  puzzleDialog.showModal();
  audio.ctx?.suspend().catch(() => {});
  if (activeScene instanceof PanoramaScene) {
    activeScene.setVolume(0);
    activeScene.audioContext?.suspend().catch(() => {});
  }
});
puzzleDialog.addEventListener("close", () => {
  closeGalleryModal();
  if (audio.enabled) audio.ctx?.resume().catch(() => {});
  if (activeScene instanceof PanoramaScene) {
    activeScene.setVolume(activeScene.host.volume());
    if (activeScene.volume) activeScene.audioContext?.resume().catch(() => {});
  }
  galleryBtn.focus({ preventScroll: true });
});

window.addEventListener("message", (event) => {
  const frame = puzzleDialog.querySelector("iframe");
  if (!frame || event.source !== frame.contentWindow || event.origin !== location.origin) return;
  if (event.data?.type === "nai-puzzle-play" && puzzleDialog.open) {
    activity.input();
    activity.report("game");
    activity.reset();
    return;
  }
  if (event.data?.type !== "nai-puzzle-completed" || !event.data.first) return;
  if (community.claimPuzzleFirstReward()) {
    renderClueAllowance();
    const message = event.data.recovered ? "🧩 已补发奇遇拼图首通的 1 次迷雾提示" : "🧩 首次完成奇遇拼图，获得 1 次迷雾提示！";
    if (puzzleDialog.open) frame.contentWindow.postMessage({ type: "nai-puzzle-reward", message }, location.origin);
    else showToast(message);
  }
});

function prepareChallenge(challenge) {
  stopFirstHint();
  if (challenge.type === "snake") {
    activeScene.portalTransition = null;
    activeScene.arcade.start(false, () => activity.report("game"));
    syncSnakeControls();
    updateCursorMode();
    stageFrame.focus({preventScroll: true});
  } else {
    activeScene.view.resume(challenge);
  }
}

function resumeLastChallenge() {
  const challenge = readLastChallenge();
  if (!challenge) return;
  activity.input();
  closeGalleryModal();
  if (currentSpeciesId === challenge.species && stageLoading.hidden) {
    prepareChallenge(challenge);
  } else {
    pendingChallenge = challenge;
    if ((pendingModule?.id ?? currentSpeciesId) !== challenge.species) applySpeciesUI(challenge.species);
  }
}
function openGalleryModal() {
  hasUserInteracted = true;
  closePopovers();
  galleryModal.hidden = false;
  galleryModal.querySelector(".modal-body").scrollTop = 0;
  renderGalleryModal();
  community.refreshStats(false);
}

function closeGalleryModal() {
  galleryModal.hidden = true;
}

if (galleryBtn) {
  galleryBtn.addEventListener("click", () => {
    if (isAnyQuestActive()) return;
    autoUnlockAudioOnFirstGesture();
    openGalleryModal();
  });
}
if (galleryCloseBtn) {
  galleryCloseBtn.addEventListener("click", closeGalleryModal);
}
if (galleryResumeBtn) galleryResumeBtn.addEventListener("click", resumeLastChallenge);
if (galleryModal) {
  galleryModal.addEventListener("click", (e) => {
    if (e.target === galleryModal) closeGalleryModal();
  });
}
if (galleryGrid) {
  galleryGrid.addEventListener("click", (e) => {
    const star = e.target.closest("[data-favorite]");
    if (star) {
      const id = star.dataset.favorite;
      hasUserInteracted = true;
      community.toggleFavorite(id);
      applyDockOrder(dockOrder());
      if (!verticalDock) speciesDockTrack.scrollLeft = 0;
      renderGalleryModal();
      const updated = galleryGrid.querySelector('[data-favorite="' + id + '"]');
      updated.focus({preventScroll: e.detail > 0});
      showToast(community.favorites.has(id) ? "已收藏，物种栏已置顶" : "已取消收藏");
      return;
    }
    const btn = e.target.closest("[data-jump-species]");
    if (!btn) return;
    const target = btn.dataset.jumpSpecies;
    if (target && SCENE_FACTORIES[target]) {
      hasUserInteracted = true;
      if (target !== (pendingModule?.id ?? currentSpeciesId)) {
        applySpeciesUI(target, true);
      }
      closeGalleryModal();
    }
  });
}

// === 👋 关于作者 · 体验问卷 · 留言箱 统一中心 ===
let activeAboutTab = "profile";

function setAboutTab(tabId) {
  activeAboutTab = tabId;
  for (const btn of aboutTabs) {
    const active = btn.dataset.aboutTab === tabId;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  }
  if (aboutPanelProfile) aboutPanelProfile.hidden = tabId !== "profile";
  if (aboutPanelSurvey) aboutPanelSurvey.hidden = tabId !== "survey";
  if (aboutPanelComments) aboutPanelComments.hidden = tabId !== "comments";
  if (tabId === "survey") {
    showSurvey();
    checkReturnSurvey();
    renderSurveyModal();
    community.fetchSurvey();
  } else if (tabId === "comments") {
    renderCommentsPanel();
    community.fetchComments();
  }
}

let feedbackSeen = localStorage.getItem("nai_world_feedback_seen") === FEEDBACK_REVISION;

function markFeedbackSeen() {
  feedbackSeen = true;
  if (aboutDot) aboutDot.hidden = true;
  try { localStorage.setItem("nai_world_feedback_seen", FEEDBACK_REVISION); } catch { /* storage unavailable */ }
}

function openAboutModal(initialTab = "profile") {
  markFeedbackSeen();
  hasUserInteracted = true;
  closePopovers();
  setAboutTab(initialTab);
  aboutModal.hidden = false;
}

function closeAboutModal() {
  aboutModal.hidden = true;
}

const LS_FOLLOW_PROMPT_SEEN = "nai_world_bookmark_prompt_v2";

function hasSeenFollowPrompt() {
  try {
    return localStorage.getItem(LS_FOLLOW_PROMPT_SEEN) === "1";
  } catch {
    return false;
  }
}

function markFollowPromptSeen() {
  try {
    localStorage.setItem(LS_FOLLOW_PROMPT_SEEN, "1");
  } catch {
    // ignore
  }
}

function completeFollowPrompt(choice, toastText) {
  markFollowPromptSeen();
  if (choice) {
    community.recordBookmarkPrompt(choice);
  }
  if (followPromptModal) followPromptModal.hidden = true;
  if (toastText) showToast(toastText);
  syncCommunityUI();
  openAboutModal("profile");
}

function syncEnvTipText() {
  if (!playEnvTipText) return;
  if (verticalDock) {
    playEnvTipText.innerHTML = "🎧 试试<strong>打开声音</strong>，在右侧调节音量";
    return;
  }
  const isNarrow = window.innerWidth <= 760 || window.matchMedia("(pointer: coarse)").matches;
  playEnvTipText.innerHTML = isNarrow
    ? "📱 点右上角<strong>「横屏」</strong>宽屏畅玩 · 🎧 适当<strong>打开声音</strong>更有灵魂"
    : "🎧 建议适当<strong>打开声音</strong>体验更佳（右上/下方可随时调节音量）";
}

if (playEnvTip && playEnvTipClose) {
  const SS_ENV_TIP_DISMISSED = "nai_world_env_tip_closed_v1";
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem(SS_ENV_TIP_DISMISSED) === "1";
  } catch {
    dismissed = false;
  }
  if (dismissed) {
    playEnvTip.hidden = true;
  } else {
    syncEnvTipText();
    window.addEventListener("resize", syncEnvTipText, { passive: true });
  }
  playEnvTipClose.addEventListener("click", () => {
    playEnvTip.hidden = true;
    try {
      sessionStorage.setItem(SS_ENV_TIP_DISMISSED, "1");
    } catch {
      // ignore
    }
  });
}

if (aboutBtn) {
  aboutBtn.addEventListener("click", () => {
    if (isAnyQuestActive()) return;
    autoUnlockAudioOnFirstGesture();
    markFeedbackSeen();
    if (!firstVisit && !hasSeenFollowPrompt() && followPromptModal) {
      hasUserInteracted = true;
      closePopovers();
      followPromptModal.hidden = false;
      return;
    }
    openAboutModal("profile");
  });
}
if (followYesLeftBtn) {
  followYesLeftBtn.addEventListener("click", () => {
    audio.playLikePop(6);
    completeFollowPrompt("got_it", "收到啦！记得收藏本页常来看看新物种 ⭐");
  });
}
if (followYesRightBtn) {
  followYesRightBtn.addEventListener("click", () => {
    audio.playLikePop(3);
    completeFollowPrompt("no_listen", "哈哈不听不听也欢迎常来撸奶系生物 🙉💛");
  });
}
if (followPromptModal) {
  followPromptModal.addEventListener("click", (e) => {
    if (e.target === followPromptModal) {
      completeFollowPrompt("");
    }
  });
}
if (aboutCloseBtn) {
  aboutCloseBtn.addEventListener("click", closeAboutModal);
}
if (aboutModal) {
  aboutModal.addEventListener("click", (e) => {
    if (e.target === aboutModal) closeAboutModal();
  });
}
for (const tabBtn of aboutTabs) {
  tabBtn.addEventListener("click", () => {
    setAboutTab(tabBtn.dataset.aboutTab);
  });
}

function syncCommunityUI() {
  const prog = community.getLaughProgress();
  dexMiniBadge.textContent = `${prog.unlocked}/${prog.total}`;
  dexMiniBadge.classList.toggle("is-complete", prog.complete);
  if (aboutDot) aboutDot.hidden = feedbackSeen;
  const progress = community.getSurveyProgress(!returnLink.hidden);
  if (aboutSurveyDot) aboutSurveyDot.hidden = progress.completed === progress.total;
  syncNewBadges();

  // 会话首次拿到服务端 1 小时增量排名后重排一次 Dock（会话中途绝不跳动）
  if (community.loaded && !hasAppliedServerDockOrder) {
    hasAppliedServerDockOrder = true;
    const order = community.getDisplayOrder();
    applyDockOrder(dockOrder());
    if (!requestedSpecies && !lastSpeciesId && !hasUserInteracted && !isAnyQuestActive() && order[0] && SCENE_FACTORIES[order[0]] && order[0] !== currentSpeciesId) {
      applySpeciesUI(order[0], false);
    }
  }

  syncLikeButtonUI();
  if (!communityModal.hidden) {
    renderCommunityModal();
  }
  if (!galleryModal.hidden) {
    renderGalleryModal();
  }
  if (!aboutModal.hidden) {
    renderSurveyModal();
    renderCommentsPanel();
  }
}

function openCommunityModal(initialTab = "next", board = "dex") {
  currentBoard = board;
  hasUserInteracted = true;
  closePopovers();
  setModalTab(initialTab);
  communityModal.hidden = false;
  renderCommunityModal();
  community.refreshStats();
  if (initialTab !== "leaderboard") {
    community.fetchLeaderboard();
  }
}

function closeCommunityModal() {
  communityModal.hidden = true;
}

communityBtn.addEventListener("click", () => {
  if (isAnyQuestActive()) return;
  autoUnlockAudioOnFirstGesture();
  openCommunityModal(verticalDock ? "dex" : "next");
});

if (footerLbBtn) {
  footerLbBtn.addEventListener("click", () => {
    if (isAnyQuestActive()) return;
    autoUnlockAudioOnFirstGesture();
    openCommunityModal("leaderboard");
  });
}

communityCloseBtn.addEventListener("click", closeCommunityModal);
communityModal.addEventListener("click", (e) => {
  if (e.target === communityModal) closeCommunityModal();
});

document.addEventListener("keyup", (e) => {
  if (currentSpeciesId === "fox") activeScene?.setKey(e.code, false);
  if (isLampAdventureActive() && activeScene.setAdventureKey(e.code, false)) e.preventDefault();
});
document.addEventListener("keydown", (e) => {
  if (!activeScene || puzzleDialog.open) return;
  if (currentSpeciesId === "fox" && !e.ctrlKey && !e.metaKey && !e.altKey &&
      !e.target.closest?.("input,textarea,select,[contenteditable]") &&
      !document.querySelector('.modal-backdrop:not([hidden])') && activeScene.setKey(e.code, true)) {
    e.preventDefault();
    return;
  }
  if (isLampAdventureActive() && !document.querySelector('.modal-backdrop:not([hidden])')) {
    if (e.key === "Escape") questExitBtn.click();
    else if (activeScene.setAdventureKey(e.code, true)) e.preventDefault();
    return;
  }
  if (isSnakeArcadeActive()) {
    if (!communityModal.hidden) {
      if (e.key === "Escape") closeCommunityModal();
      return;
    }
    const tag = e.target?.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA") {
      if (e.key === "Escape") {
        questExitBtn?.click();
        return;
      }
      const keyDirs = {
        ArrowUp: [0, -1],
        KeyW: [0, -1],
        ArrowDown: [0, 1],
        KeyS: [0, 1],
        ArrowLeft: [-1, 0],
        KeyA: [-1, 0],
        ArrowRight: [1, 0],
        KeyD: [1, 0],
      };
      if (keyDirs[e.code]) {
        e.preventDefault();
        autoUnlockAudioOnFirstGesture();
        activeScene.queueArcadeDirection(keyDirs[e.code][0], keyDirs[e.code][1]);
        return;
      }
      if (tag !== "BUTTON" && (e.code === "Space" || e.code === "Enter") && !snakeArcadeAction?.hidden) {
        e.preventDefault();
        snakeArcadeAction.click();
        return;
      }
    }
    return;
  }
  if (currentSpeciesId === "snake" && input.tool === "tertiary" && !isAnyQuestActive() &&
      communityModal.hidden && galleryModal.hidden && aboutModal.hidden && clueModal?.hidden !== false &&
      announceModal.hidden && changelogModal.hidden) {
    const tag = e.target?.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA") {
      const holeMap = {
        Digit1: 0, KeyA: 0,
        Digit2: 1, KeyS: 1,
        Digit3: 2, KeyD: 2,
        Digit4: 3, KeyF: 3,
        Digit5: 4, KeyG: 4,
        Digit6: 5, KeyH: 5,
        Digit7: 6, KeyJ: 6,
        Digit8: 7, KeyK: 7,
      };
      if (e.code in holeMap) {
        e.preventDefault();
        autoUnlockAudioOnFirstGesture();
        const idx = holeMap[e.code];
        const btn = snakeFluteBtns[idx];
        if (btn) {
          btn.classList.add("is-pressed");
          setTimeout(() => btn.classList.remove("is-pressed"), 120);
        }
        activeScene.playFluteHole(idx);
        activity.report("scene");
        syncSnakeControls();
        return;
      }
    }
  }
  if (isChickenCatchActive()) {
    if (e.key === "Escape") questExitBtn.click();
    else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      e.preventDefault();
      activeScene.moveBasket(e.code === "ArrowLeft" ? -1 : 1);
    } else if (stageFrame.contains(e.target) && e.target.tagName !== "BUTTON" &&
        (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      activeScene.onKeyAction();
      syncChickenControls();
    }
    return;
  }
  if (raceQuest.active) {
    const tag = e.target?.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA") {
      if (e.code === "Space" || e.code === "ArrowRight" || e.code === "ArrowLeft") {
        e.preventDefault();
        autoUnlockAudioOnFirstGesture();
        if (raceStepBtn) {
          raceStepBtn.classList.add("is-pressed");
          setTimeout(() => raceStepBtn.classList.remove("is-pressed"), 90);
        }
        raceQuest.triggerStepAction(canvasW, canvasH);
        return;
      }
      if (e.code === "KeyE" || e.code === "Enter") {
        e.preventDefault();
        autoUnlockAudioOnFirstGesture();
        raceQuest.triggerCarrotToss(canvasW, canvasH);
        return;
      }
    }
  }
  if (e.key === "Escape") {
    if (!announceModal.hidden) dismissAnnounceModal();
    else if (authorInboxModal && !authorInboxModal.hidden) authorInboxModal.hidden = true;
    else if (clueModal && !clueModal.hidden) closeClueModal();
    else if (followPromptModal && !followPromptModal.hidden) completeFollowPrompt("");
    else if (!aboutModal.hidden) closeAboutModal();
    else if (!galleryModal.hidden) closeGalleryModal();
    else if (!changelogModal.hidden) changelogModal.hidden = true;
    else if (!communityModal.hidden) closeCommunityModal();
  }
});

const LS_RELEASE_SEEN = "nai_world_release_5_3";

function dismissAnnounceModal() {
  announceModal.hidden = true;
}

announceCloseBtn.addEventListener("click", dismissAnnounceModal);
announceConfirmBtn.addEventListener("click", dismissAnnounceModal);
announceV5Btn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  dismissAnnounceModal();
  hasUserInteracted = true;
  if (currentSpeciesId !== "egg") applySpeciesUI("egg");
});
announceModal.addEventListener("click", (e) => {
  if (e.target === announceModal) dismissAnnounceModal();
});

const SURVEY_CHOICE_KEYS = ["naiwa", "friend", "xhs", "douyin", "channels", "other"];
const SURVEY_LABELS = {
  naiwa: "奶蛙游戏聚合网站",
  friend: "朋友推荐",
  xhs: "小红书",
  douyin: "抖音",
  channels: "视频号",
  other: "其他来源",
};

function renderSurveyModal() {
  const { counts, total, notes } = community.survey;
  const answered = Boolean(community.userSurveyChoice);

  for (const key of SURVEY_CHOICE_KEYS) {
    const c = Number(counts?.[key]) || 0;
    const pct = total > 0 ? Math.round((c / total) * 100) : 0;
    const statEl = surveyForm.querySelector(`[data-stat="${key}"]`);
    const barEl = surveyForm.querySelector(`[data-bar="${key}"]`);
    const radioEl = surveyForm.querySelector(`input[value="${key}"]`);
    if (statEl) statEl.textContent = total > 0 ? `${c} 票 · ${pct}%` : "";
    if (barEl) barEl.style.width = `${total > 0 ? Math.max(pct, c > 0 ? 6 : 0) : 0}%`;
    if (radioEl) {
      if (answered) radioEl.checked = community.userSurveyChoice === key;
      radioEl.disabled = answered;
    }
  }

  surveyNoteInput.disabled = answered;
  surveySubmitBtn.disabled = answered;
  surveySubmitBtn.textContent = answered ? "已提交，感谢告诉作者 ✓" : "提交给作者";
  surveyTotalHint.textContent = `已有 ${formatCount(total)} 位奶家人参与调查`;

  if (Array.isArray(notes) && notes.length > 0) {
    surveyNotesWrap.hidden = false;
    surveyNotesList.innerHTML = "";
    for (const item of notes.slice(0, 15)) {
      const row = document.createElement("div");
      row.className = "survey-note-item";
      const tag = document.createElement("span");
      tag.className = "survey-note-tag";
      tag.textContent = `[${SURVEY_LABELS[item.choice] || "来源"}]`;
      const txt = document.createElement("span");
      txt.textContent = item.note;
      row.appendChild(tag);
      row.appendChild(txt);
      surveyNotesList.appendChild(row);
    }
  } else {
    surveyNotesWrap.hidden = true;
  }
}

surveyForm.addEventListener("change", (e) => {
  if (e.target && e.target.name === "surveyChoice" && e.target.value === "other" && surveyNoteInput) {
    surveyNoteInput.focus();
  }
});

surveyForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  autoUnlockAudioOnFirstGesture();
  const checked = surveyForm.querySelector('input[name="surveyChoice"]:checked');
  if (!checked) {
    showToast("请先点选一个来源选项哦");
    return;
  }
  if (surveySubmitBtn.disabled) return;
  surveySubmitBtn.disabled = true;
  const res = await community.submitSurvey(checked.value, surveyNoteInput.value);
  if (res.ok) {
    sourceStep("completed");
    audio.playLikePop(6);
    surveyNoteInput.value = "";
    showToast("收到啦！感谢奶家人填写，记得收藏常来看看 ❤️");
  } else if (res.reason === "already") {
    showToast("你已经提交过来源调查啦，感谢支持！");
  } else {
    renderSurveyModal();
    showToast("提交失败，请稍后重试。");
  }
});

const surveyMenu = document.getElementById("surveyMenu");
const surveyBack = document.getElementById("surveyBack");
const surveyLinks = [...surveyMenu.querySelectorAll("button")];
async function checkReturnSurvey() {
  if (!returnLink.hidden) return;
  try {
    const res = await fetch("/api/v5-survey", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({deviceId:community.deviceId,survey:"return_v51",check:true}),
    });
    if (!res.ok || !(await res.json()).eligible) return;
    returnLink.hidden = false;
    if (!surveyMenu.hidden && !aboutPanelSurvey.hidden && !aboutModal.hidden &&
        !returnLink.classList.contains("is-done")) surveySteps.return_v51("eligible");
    syncCommunityUI();
  } catch {} // 无法确认回访时不展示，其他调研照常使用。
}
function showSurvey(id) {
  surveyMenu.hidden = !!id;
  surveyBack.hidden = !id;
  const labels = {
    devicePanel: deviceSurveyForm.querySelector("button").disabled ? "已提交" : "去回答",
    sourcePanel: community.userSurveyChoice ? "已提交" : "去回答",
  };
  for (const link of surveyLinks) {
    const panel = link.dataset.open;
    document.getElementById(panel).hidden = panel !== id;
    if (V5_SURVEYS[panel]) {
      labels[panel] = localStorage.getItem(SURVEY_RESPONSE_KEYS[panel]) ? "已提交" : "去回答";
    }
    link.querySelector("b").textContent = labels[panel];
    link.classList.toggle("is-done", labels[panel].startsWith("已"));
    if (!id && !link.hidden && !link.classList.contains("is-done")) surveySteps[panel]?.("eligible");
  }
  aboutModal.querySelector(".modal-body").scrollTop = 0;
}
surveyBack.onclick = () => showSurvey();
const surveySteps = { sourcePanel: sourceStep, devicePanel: deviceStep };
for (const [id, question] of Object.entries(V5_SURVEYS)) {
  const panel = document.getElementById(id);
  if (!panel) continue;
  const track = surveySteps[id] = createFunnel(id, community.deviceId);
  panel.innerHTML = `<h3>${question.name}</h3>
    <p class="survey-question" id="${id}Title">${question.title}</p>
    <form class="survey-form" aria-labelledby="${id}Title">
      <div class="survey-options" role="radiogroup" aria-labelledby="${id}Title">
        ${Object.entries(question.choices).map(([value, label]) =>
          `<label class="survey-option v5-choice"><input type="radio" name="choice" value="${value}" required>
            <span class="survey-option-label">${label}</span></label>`).join("")}
      </div>
      <select class="survey-note-input" name="detail" aria-label="${question.detail}">
        <option value="">${question.detail}（选填）</option>
        ${Object.entries(question.options).map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}
      </select>
      <textarea class="survey-note-input" name="note" rows="2" maxlength="150" aria-label="补充给作者（选填）"
        placeholder="${question.note}（选填）"></textarea>
      <div class="survey-actions">
        <span class="survey-total-hint" role="status">仅作者可见</span>
        <button class="survey-submit-btn" type="submit">提交给作者</button>
      </div>
    </form>`;
  const form = panel.querySelector("form");
  const status = form.querySelector('[role="status"]');
  const { choice, detail, note } = form.elements;
  const finish = value => {
    choice.value = value;
    detail.hidden = note.hidden = true;
    finishTemporarySurvey(form, status);
  };
  const saved = localStorage.getItem(SURVEY_RESPONSE_KEYS[id]);
  if (saved) finish(saved);
  if (!saved) {
    detail.hidden = !showDetail(id, choice.value);
    form.onchange = () => {
      detail.hidden = !showDetail(id, choice.value);
      if (detail.hidden) detail.value = "";
      if (id === "performance_v51") note.hidden = choice.value === "smooth";
    };
  }
  form.onsubmit = event => {
    event.preventDefault();
    sendTemporarySurvey(form, status, id, "v5-survey", {
      survey: id, choice: choice.value, detail: detail.value, note: note.hidden ? "" : note.value.trim(),
    }, value => {
      finish(value);
      track("completed");
    });
  };
}
for (const link of surveyLinks) {
  const track = surveySteps[link.dataset.open];
  if (track) observeOffer(link, () => {
    if (!link.classList.contains("is-done")) track("shown");
  });
  link.onclick = () => {
    if (!link.classList.contains("is-done")) track?.("shown","clicked");
    showSurvey(link.dataset.open);
  };
}

function finishTemporarySurvey(form, status) {
  for (const control of form.elements) control.disabled = true;
  form.querySelector('button[type="submit"]').textContent = "已提交 ✓";
  status.textContent = "谢谢你告诉作者！";
}

async function sendTemporarySurvey(form, status, surveyId, endpoint, payload, onDone) {
  const submit = form.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  status.textContent = "正在提交…";
  try {
    const response = await fetch(`/api/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, deviceId: community.deviceId }),
    });
    const data = await response.json();
    if (!response.ok) {
      status.textContent = data.error === "note_required" ? "请写下你的想法。" : "提交失败，请重试。";
      submit.disabled = false;
      return;
    }
    localStorage.setItem(SURVEY_RESPONSE_KEYS[surveyId], data.choice);
    onDone(data.choice);
    syncCommunityUI();
  } catch {
    status.textContent = "提交失败，请重试。";
    submit.disabled = false;
  }
}

const deviceSurveyForm = document.getElementById("deviceSurveyForm");
const deviceChoices = deviceSurveyForm.elements.namedItem("deviceChoice");
const deviceNote = deviceSurveyForm.elements.namedItem("note");
const deviceStatus = document.getElementById("deviceSurveyStatus");

function finishDeviceSurvey(choice) {
  deviceChoices.value = choice;
  deviceNote.value = "";
  deviceNote.hidden = true;
  finishTemporarySurvey(deviceSurveyForm, deviceStatus);
}

const savedDeviceChoice = localStorage.getItem(SURVEY_RESPONSE_KEYS.device);
if (savedDeviceChoice) finishDeviceSurvey(savedDeviceChoice);

deviceSurveyForm.addEventListener("change", () => {
  const showNote = deviceChoices.value === "other";
  deviceNote.hidden = !showNote;
  deviceNote.disabled = !showNote;
  deviceNote.required = false;
  if (showNote) deviceNote.focus();
});

deviceSurveyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendTemporarySurvey(
    deviceSurveyForm,
    deviceStatus,
    "device",
    "device-survey",
    {
      choice: deviceChoices.value,
      note: deviceNote.value.trim(),
    },
    choice => {
      deviceStep("completed");
      finishDeviceSurvey(choice);
    }
  );
});

async function openChangelogModal() {
  closePopovers();
  changelogModal.hidden = false;
  if (changelogList.childElementCount) return;
  changelogList.textContent = "正在加载更新日志…";
  try {
    const { CHANGELOG } = await import("./changelog.js");
    renderChangelogModal(CHANGELOG);
  } catch {
    changelogList.textContent = "更新日志加载失败，请重新打开试试。";
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    community.flushLeaderboardSync({ keepalive: true });
  }
});
window.addEventListener("pagehide", () => {
  community.flushLeaderboardSync({ keepalive: true });
});

changelogBtn.addEventListener("click", () => {
  if (isAnyQuestActive()) return;
  openChangelogModal();
});
modalChangelogBtn.addEventListener("click", () => {
  closeCommunityModal();
  openChangelogModal();
});
changelogCloseBtn.addEventListener("click", () => {
  changelogModal.hidden = true;
});
changelogModal.addEventListener("click", (e) => {
  if (e.target === changelogModal) changelogModal.hidden = true;
});

commentPrivateInput.addEventListener("change", () => {
  const isPrivate = commentPrivateInput.checked;
  commentAuthorInput.hidden = isPrivate;
  commentAuthorInput.disabled = isPrivate;
  commentSubmitBtn.textContent = isPrivate ? "发送给作者" : "发布";
});

commentForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (commentSubmitBtn.disabled) return;
  autoUnlockAudioOnFirstGesture();
  const isPrivate = commentPrivateInput.checked;
  commentSubmitBtn.disabled = true;
  const res = await community.postComment({
    author: isPrivate ? "" : commentAuthorInput.value,
    text: commentTextInput.value,
    species: currentSpeciesId,
    isPrivate,
  });
  commentSubmitBtn.disabled = false;
  if (res.ok) {
    audio.playLikePop(5);
    commentTextInput.value = "";
    showToast(isPrivate ? "匿名留言已发送给作者" : "留言发布成功！");
  } else showCommentError(res);
});

function showCommentError(res) {
  if (res.reason === "not_found") {
    showToast("这条留言已经不在了");
  } else if (res.reason === "short" || res.reason === "too_short") {
    showToast("请至少输入 2 个字哦");
  } else if (res.reason === "spam" || res.reason === "spam_blocked") {
    showToast("留言暂不支持发送网址链接或广告内容");
  } else if (res.reason === "cooldown") {
    showToast(`发言太快啦，请 ${res.waitSec} 秒后再试`);
  } else {
    showToast("发送失败，请稍后重试");
  }
}

commentList.addEventListener("click", async (e) => {
  const respond = e.target.closest("button[data-thread]");
  if (respond) {
    const card = respond.closest("article");
    const current = commentList.querySelector(".thread-form");
    if (current?.querySelector("button:disabled")) return;
    if (current?.dataset.thread === respond.dataset.thread) return current.elements.text.focus();
    if (current?.elements.text.value && !confirm("放弃正在写的回复？")) return;
    current?.remove();
    const form = document.createElement("form");
    form.className = "thread-form";
    form.dataset.thread = respond.dataset.thread;
    form.innerHTML = `<input class="comment-text-input" name="text" aria-label="公开回复" maxlength="120" required>
      <input class="comment-nick-input" name="author" aria-label="回复昵称" maxlength="16" placeholder="昵称选填">
      <button type="button" class="comment-reply-btn">取消</button>
      <button class="comment-submit-btn">公开回复</button>`;
    const { author, text } = form.elements;
    author.value = commentAuthorInput.value || community.getSavedCommentAuthor();
    text.placeholder = "回复 " + card.querySelector(".comment-author").textContent;
    form.querySelector("button").onclick = () => form.remove();
    form.onsubmit = async event => {
      event.preventDefault();
      if (form.querySelector("button:disabled")) return;
      for (const el of form.elements) el.disabled = true;
      const res = await community.postComment({ parentId: form.dataset.thread, text: text.value, author: author.value });
      if (!res.ok) {
        for (const el of form.elements) el.disabled = false;
        return showCommentError(res);
      }
      form.remove();
      renderCommentsPanel();
      showToast("回复已发布");
    };
    card.append(form);
    text.focus();
    return;
  }
  const replyBtn = e.target.closest("[data-reply-to-author]");
  if (replyBtn) {
    autoUnlockAudioOnFirstGesture();
    if (commentPrivateInput) {
      commentPrivateInput.checked = true;
      commentPrivateInput.dispatchEvent(new Event("change"));
    }
    if (commentTextInput) {
      commentTextInput.placeholder = "回应作者的追问或补充说明，仅作者可见…";
      commentTextInput.focus();
    }
    return;
  }
  const btn = e.target.closest("[data-like-comment]");
  if (!btn) return;
  autoUnlockAudioOnFirstGesture();
  const res = await community.likeComment(btn.dataset.likeComment);
  if (res.ok) {
    audio.playLikePop(3);
  }
});

// 恢复上次留言署名，并自动检查是否有作者 1v1 来信
if (commentAuthorInput && !commentAuthorInput.value) {
  const savedAuthor = community.getSavedCommentAuthor();
  if (savedAuthor) commentAuthorInput.value = savedAuthor;
}

let activeInboxLetter = null;
function showNextAuthorLetter() {
  if (!authorInboxModal || !community.authorInbox?.length) return;
  activeInboxLetter = community.authorInbox[0];
  if (authorInboxMessage) authorInboxMessage.textContent = activeInboxLetter.message;
  if (authorInboxReplyInput) authorInboxReplyInput.value = "";
  authorInboxModal.hidden = false;
}

if (authorInboxCloseBtn) {
  authorInboxCloseBtn.addEventListener("click", () => {
    authorInboxModal.hidden = true;
  });
}
if (authorInboxDismissBtn) {
  authorInboxDismissBtn.addEventListener("click", async () => {
    const id = activeInboxLetter?.id;
    authorInboxModal.hidden = true;
    activeInboxLetter = null;
    if (id) await community.dismissAuthorInbox(id);
  });
}
if (authorInboxForm) {
  authorInboxForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeInboxLetter || authorInboxSubmitBtn?.disabled) return;
    autoUnlockAudioOnFirstGesture();
    if (authorInboxSubmitBtn) authorInboxSubmitBtn.disabled = true;
    const res = await community.replyAuthorInbox(activeInboxLetter.id, authorInboxReplyInput.value);
    if (authorInboxSubmitBtn) authorInboxSubmitBtn.disabled = false;
    if (res.ok) {
      audio.playLikePop(6);
      authorInboxModal.hidden = true;
      activeInboxLetter = null;
      showToast("💌 你的回复已直接寄回作者后台，非常感谢！");
      if (community.authorInbox.length > 0) setTimeout(showNextAuthorLetter, 450);
    } else if (res.reason === "too_short") {
      showToast("请至少写 2 个字哦～");
    } else if (res.reason === "spam_blocked") {
      showToast("暂不支持发送链接或广告内容");
    } else {
      showToast("发送失败，请稍后重试");
    }
  });
}

setTimeout(async () => {
  const msgs = await community.fetchAuthorInbox();
  if (
    msgs.length > 0 &&
    !isAnyQuestActive() &&
    announceModal.hidden &&
    communityModal.hidden &&
    aboutModal.hidden
  ) {
    showNextAuthorLetter();
  }
}, 1300);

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
    const w = community.voteWeight || (community.getMyPrivilegeRank() <= 10 ? 2 : 1);
    showToast(w === 2 ? "👑 榜前 10 双倍票权生效！已记入 +2 票" : "投票成功！已记入全网实时榜单");
  } else if (res.reason === "already") {
    showToast("已经给这只投过票啦");
  } else if (res.reason === "limit") {
    showToast(`本轮的 ${res.max} 票已经用完啦`);
  } else if (res.reason !== "pending") {
    showToast("这票没提交成功，请稍后再试。");
  }
});

async function submitCustomNomination(name) {
  autoUnlockAudioOnFirstGesture();
  const res = await community.nominateCustom(name);
  if (res.ok) {
    audio.playLikePop(6);
    customNomInput.value = "";
    const w = community.voteWeight || (community.getMyPrivilegeRank() <= 10 ? 2 : 1);
    if (res.mergedCandidate) {
      showToast(`「${res.name}」已在候选中，已直接并入该物种 +${w} 票！`);
    } else {
      showToast(w === 2 ? `👑 榜前 10 双倍票权生效！已提名「${res.name}」并 +2 票` : `已成功提名「${res.name}」并 +1 票！`);
    }
  } else if (res.reason === "empty") {
    showToast("请先输入你想看的物种名称");
  } else if (res.reason === "graduated") {
    showToast("这只奶物已经来啦，去图册里看看它吧！");
  } else if (res.reason === "already") {
    showToast(`已经支持过「${res.name}」啦`);
  } else if (res.reason === "limit") {
    showToast(`本轮的 ${res.max} 票已经用完啦`);
  } else if (res.reason !== "pending") {
    showToast("这条提名没提交成功，请稍后再试。");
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
  const clueChip = e.target.closest("[data-clue-species]");
  if (clueChip) {
    e.stopPropagation();
    const spId = clueChip.dataset.clueSpecies;
    if (spId) {
      closeCommunityModal();
      openClueModal(spId);
    }
    return;
  }
  const btn = e.target.closest("[data-jump-species]");
  if (!btn) return;
  const target = btn.dataset.jumpSpecies;
  if (target && SCENE_FACTORIES[target]) {
    if (target !== (pendingModule?.id ?? currentSpeciesId)) {
      applySpeciesUI(target, true);
    }
    closeCommunityModal();
  }
}

panelNext.addEventListener("click", handleModalJumpClick);
speciesRankList.addEventListener("click", handleModalJumpClick);
laughDexGrid.addEventListener("click", handleModalJumpClick);

exportCertBtn.addEventListener("click", () => {
  autoUnlockAudioOnFirstGesture();
  audio.playShutter();
  community.exportCertificatePNG();
  showToast("已保存 NAI 观察员全态图鉴纪念卡 PNG");
});

/** 轻量级每帧状态监听：自动捕捉玩家触发的各物种全部互动姿态并实时写入全态图鉴 */
function pollSpeciesStates(speciesId, scene) {
  if (!scene || easterEgg.active) return;
  switch (speciesId) {
    case "crab": {
      const st = scene.crab?.state;
      if (st === "petted") handleStateDiscovery("crab", "pet");
      else if (st === "burrowing" || st === "burrowed") handleStateDiscovery("crab", "burrow");
      else if (st === "pinched") handleStateDiscovery("crab", "pinch");
      break;
    }
    case "bird": {
      const st = scene.bird?.state;
      if (st === "petted") handleStateDiscovery("bird", "pet");
      else if (st === "pecking") handleStateDiscovery("bird", "peck");
      else if (st === "flapping" || st === "teasingJump") handleStateDiscovery("bird", "flap");
      break;
    }
    case "elephant": {
      const st = scene.elephant?.state;
      if (st === "drinking" || st === "spraying" || scene.didDrinkFlag) handleStateDiscovery("elephant", "drink");
      if (st === "eating" || scene.didEatFlag) handleStateDiscovery("elephant", "eat");
      if (st === "trumpeting" || st === "teasing" || scene.didTrumpetFlag) handleStateDiscovery("elephant", "trumpet");
      if (scene.didMudFlag) handleStateDiscovery("elephant", "mud");
      if (scene.didMelonFlag) handleStateDiscovery("elephant", "melon");
      if (scene.didPteroStealFlag) handleStateDiscovery("elephant", "egg_melon");
      break;
    }
    case "rabbit": {
      const st = scene.rabbit?.state;
      if (st === "petted" || st === "nightSleep") handleStateDiscovery("rabbit", "pet");
      else if (st === "eating") handleStateDiscovery("rabbit", "carrot");
      else if (st === "shy") handleStateDiscovery("rabbit", "shy");
      break;
    }
    case "scorpion": {
      const sc = scene.scorpion;
      if (sc?.state === "petted") handleStateDiscovery("scorpion", "pet");
      else if (sc?.state === "eating") handleStateDiscovery("scorpion", "eat");
      if ((sc?.uvGlow || 0) > 0.45) handleStateDiscovery("scorpion", "uv");
      break;
    }
    case "mouse": {
      const st = scene.mouse?.state;
      if (st === "petted") handleStateDiscovery("mouse", "pet");
      else if (st === "eating") handleStateDiscovery("mouse", "eat");
      else if (st === "scared" || st === "fleeing" || st === "hiding") handleStateDiscovery("mouse", "hide");
      break;
    }
    case "shrimp": {
      for (const sh of scene.shrimps || []) {
        if (sh.state === "curled") handleStateDiscovery("shrimp", "curl");
        else if (sh.state === "eating") handleStateDiscovery("shrimp", "eat");
        else if (sh.state === "dashing" || sh.state === "scared") handleStateDiscovery("shrimp", "dash");
      }
      break;
    }
    case "cat": {
      const st = scene.cat?.state;
      if (st === "purr" || st === "belly") handleStateDiscovery("cat", "pet");
      else if (st === "box") handleStateDiscovery("cat", "box");
      else if (st === "pounce") handleStateDiscovery("cat", "pounce");
      break;
    }
    case "dog": {
      const st = scene.dog?.state;
      if (st === "pet") handleStateDiscovery("dog", "pet");
      else if (st === "catch" || st === "return") handleStateDiscovery("dog", "frisbee");
      else if (st === "bone") handleStateDiscovery("dog", "bone");
      else if (st === "house") handleStateDiscovery("dog", "house");
      break;
    }
    case "penguin": {
      if (scene.didPetFlag) handleStateDiscovery("penguin", "pet");
      if (scene.didSlideFlag) handleStateDiscovery("penguin", "slide");
      if (scene.didEatFlag) handleStateDiscovery("penguin", "eat");
      if (scene.didSnowballFlag) handleStateDiscovery("penguin", "snowball");
      if (scene.didGiantSnowballFlag) handleStateDiscovery("penguin", "egg_snowball");
      if (scene.didFishFlag) handleStateDiscovery("penguin", "fish");
      break;
    }
    case "pterosaur": {
      if (scene.didHugFlag) handleStateDiscovery("pterosaur", "hug");
      if (scene.didGlideFlag) handleStateDiscovery("pterosaur", "glide");
      if (scene.didDiveFlag) handleStateDiscovery("pterosaur", "dive");
      if (scene.didBlowAwayFlag) handleStateDiscovery("pterosaur", "blowaway");
      if (scene.didMeteorEggFlag) handleStateDiscovery("pterosaur", "egg_meteor");
      break;
    }
    case "turtle": {
      if (scene.didPetFlag) handleStateDiscovery("turtle", "pet");
      if (scene.didShellFlag) handleStateDiscovery("turtle", "shell");
      if (scene.didEatFlag) handleStateDiscovery("turtle", "eat");
      break;
    }
    case "egg": {
      if (scene.didSquishFlag) handleStateDiscovery("egg", "squish");
      if (scene.didOracleFlag) handleStateDiscovery("egg", "oracle");
      if (scene.didCryFlag) handleStateDiscovery("egg", "cry");
      if (scene.didComfortEggFlag) handleStateDiscovery("egg", "egg_comfort");
      if (scene.didNightlightEggFlag) handleStateDiscovery("egg", "egg_nightlight");
      break;
    }
    case "chicken": {
      if (scene.didAndyFlag) handleStateDiscovery("chicken", "andy");
      if (scene.didFeedFlag) handleStateDiscovery("chicken", "eat");
      if (scene.didCrowFlag) handleStateDiscovery("chicken", "crow");
      if (scene.didWakeFlag) handleStateDiscovery("chicken", "egg_wake");
      if (scene.didCatchFlag) {
        handleStateDiscovery("chicken", "duo_catch");
        handleStateDiscovery("egg", "duo_catch");
      }
      if (scene.didPerfectCatchFlag) handleStateDiscovery("chicken", "egg_catch_master");
      if (scene.didAvoidGuestFlag) handleStateDiscovery("chicken", "egg_clean_catch");
      break;
    }
    case "capybara": {
      if (scene.didPetFlag) handleStateDiscovery("capybara", "pet");
      if (scene.didSubmergeFlag) handleStateDiscovery("capybara", "submerge");
      if (scene.didLadleFlag) handleStateDiscovery("capybara", "ladle");
      if (scene.didTowerEggFlag) handleStateDiscovery("capybara", "egg_tower");
      break;
    }
    case "snake": {
      if (scene.didPetFlag) handleStateDiscovery("snake", "pet");
      if (scene.didEatFlag) handleStateDiscovery("snake", "eat");
      if (scene.didDanceFlag) handleStateDiscovery("snake", "dance");
      if (scene.didArcadeWinFlag) handleStateDiscovery("snake", "egg_snake");
      break;
    }
    case "lamp": {
      if (scene.didLightFlag) handleStateDiscovery("lamp", "light");
      if (scene.didPetFlag) handleStateDiscovery("lamp", "pet");
      if (scene.didTripRunFlag) handleStateDiscovery("lamp", "trip_run");
      if (scene.didNightmareFlag) handleStateDiscovery("lamp", "egg_nightmare");
      if (scene.didFlawlessFlag) handleStateDiscovery("lamp", "egg_flawless");
      if (scene.didNightlightFlag) handleStateDiscovery("lamp", "egg_nightlight");
      break;
    }
    case "teabag": {
      if (scene.didDropFlag) handleStateDiscovery("teabag", "drop");
      if (scene.didSteepFlag) handleStateDiscovery("teabag", "steep");
      if (scene.restTime >= 4) handleStateDiscovery("teabag", "doze");
      if (scene.tapStart?.squeeze) handleStateDiscovery("teabag", scene.tapStart.squeeze);
      if (scene.swirl?.glide > .91) handleStateDiscovery("teabag", "dizzy");
      if (scene.didTugFlag) handleStateDiscovery("teabag", "egg_tug");
      if (scene.didDrinkEggFlag) handleStateDiscovery("teabag", "egg_drink");
      if (scene.didAbandonedFlag) handleStateDiscovery("teabag", "abandoned");
      if (scene.didComebackFlag) handleStateDiscovery("teabag", "comeback");
      break;
    }
    default:
      break;
  }
}

function getActiveEntityPos(speciesId, scene) {
  if (!scene) return null;
  if (scene.getEntityPosition) return scene.getEntityPosition();
  if (speciesId === "dog" && scene.dog) return { x: scene.dog.x, y: scene.dog.y };
  if (speciesId === "cat" && scene.cat) return { x: scene.cat.x, y: scene.cat.y };
  if (speciesId === "crab" && scene.crab) return { x: scene.crab.x, y: scene.crab.y };
  if (speciesId === "shrimp" && scene.shrimps?.[0]) return { x: scene.shrimps[0].x, y: scene.shrimps[0].y };
  return null;
}

document.getElementById("betaDevice").textContent = community.deviceId;
fetch("/api/beta", {
  method: "POST", headers: {"Content-Type":"application/json"},
  body: JSON.stringify({action:"status", deviceId:community.deviceId}),
}).then(r => r.json()).then(state => {
  founder = !!state.founder;
  if (founder) document.getElementById("betaSummary").textContent = "🏅 初代共创者";
}).catch(() => {});

community.subscribe(syncCommunityUI);
syncCommunityUI();
syncReferralOnArrival();
syncVolumeUI();
if (changelogBtn) changelogBtn.textContent = `更新日志 ${APP_VERSION}`;
if (modalChangelogBtn) modalChangelogBtn.textContent = `📋 ${APP_VERSION} 日志`;

// 灰度内测环境自动识别微标（仅在 preview.nai-world.pages.dev 显示，正式生产完全零痕迹）
if ((window.location.hostname.startsWith("preview-") || window.location.hostname.startsWith("preview.")) && window.location.hostname.endsWith(".nai-world.pages.dev")) {
  const pill = document.createElement("div");
  toastEl.classList.add("is-preview");
  pill.textContent = `🧪 灰度内测预览 · ${APP_VERSION}（非正式服）`;
  pill.style.cssText =
    "position:fixed;bottom:10px;left:10px;z-index:99;padding:4px 10px;border-radius:999px;background:rgba(124,58,237,0.9);color:#fff;font-size:11px;font-weight:700;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.22);";
  document.body.appendChild(pill);
}

// 新玩家直接进入观察箱。本版本公告仍可在更新日志中查看。
window.addEventListener("nai:startup-ready", () => {
  if (firstVisit || ["egg", "crab", "bird"].includes(currentSpeciesId)) {
    localStorage.setItem(LS_RELEASE_SEEN, "1");
    return;
  }
  if (requestedSpecies || localStorage.getItem(LS_RELEASE_SEEN)) return;
  setTimeout(() => {
    if (hasUserInteracted || isAnyQuestActive() || document.querySelector(".modal-backdrop:not([hidden])")) return;
    announceModal.hidden = false;
    localStorage.setItem(LS_RELEASE_SEEN, "1");
  }, 520);
}, { once: true });

/** 绘制当前生境专属写实人手或场景副道具光标（统一接入 ViewportMetrics 等比缩放） */
function drawCustomToolCursor(ctx) {
  if (currentSpeciesId === "panda") return activeScene.drawCursor(ctx,input);
  if (isChickenCatchActive() || isSnakeArcadeActive() || isLampAdventureActive()) return;
  const showPropCursor = input.active && (!input.isTouch || input.down);
  // 多数老场景的副道具光标按 1.0 桌面基准像素绘制；此处统一绕 (input.x, input.y) 等比缩放到 viewport.cursorScale
  // 已自行按画布宽等比缩放的场景（penguin / cat 逗猫棒 / crab 拔河态 / shrimp 抄网）直接传 canvasW 自行精准缩放
  const wrapScale = (fn, selfScaled = false) => {
    if (selfScaled) {
      fn();
      return;
    }
    const cs = viewport.cursorScale;
    if (Math.abs(cs - 1) < 0.02) {
      fn();
      return;
    }
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.scale(cs, cs);
    ctx.translate(-input.x, -input.y);
    fn();
    ctx.restore();
  };

  if (input.tool === "secondary" && showPropCursor) {
    const selfScaled =
      currentSpeciesId === "elephant" ||
      currentSpeciesId === "penguin" ||
      currentSpeciesId === "pterosaur" ||
      currentSpeciesId === "turtle" ||
      currentSpeciesId === "egg" ||
      currentSpeciesId === "cat" ||
      currentSpeciesId === "capybara" ||
      currentSpeciesId === "snake" ||
      currentSpeciesId === "teabag" ||
      (currentSpeciesId === "crab" && activeScene.crab?.state === "pinched");
    wrapScale(() => activeScene.drawSecondaryCursor(ctx, input, canvasW, canvasH), selfScaled);
    return;
  }
  if (input.tool === "tertiary" && showPropCursor && activeScene.drawTertiaryCursor) {
    const selfScaled =
      currentSpeciesId === "elephant" ||
      currentSpeciesId === "penguin" ||
      currentSpeciesId === "pterosaur" ||
      currentSpeciesId === "shrimp" ||
      currentSpeciesId === "capybara" ||
      currentSpeciesId === "snake";
    wrapScale(() => activeScene.drawTertiaryCursor(ctx, input, canvasW, canvasH), selfScaled);
    return;
  }
  if (input.tool === "quaternary" && showPropCursor && activeScene.drawQuaternaryCursor) {
    const selfScaled = currentSpeciesId === "elephant" || currentSpeciesId === "penguin";
    wrapScale(() => activeScene.drawQuaternaryCursor(ctx, input, canvasW, canvasH), selfScaled);
    return;
  }

  if (currentSpeciesId === "teabag" && (activeScene.isCupTilting() || activeScene.tapStart?.squeeze || activeScene.tinPress || activeScene.bagState === "dropping")) {
    return;
  }

  const grip = currentSpeciesId === "lamp" ? activeScene.getGripPosition() : undefined;
  handController.draw(ctx, canvasW, isNight, grip);
}

let pandaInView = true;
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    pandaInView = entry.intersectionRatio >= .55;
  }, { threshold: [.55] }).observe(canvas);
}
function retryFind() {
  for (const [id, find] of Object.entries(community.finds)) {
    if (find.data.found && !find.data.synced) community.syncObservation(false, id);
  }
}
window.addEventListener("online", retryFind);
retryFind();

function showDiscovery(title, message, px, py) {
  const el = document.createElement("div");
  el.id = "findReveal";
  el.setAttribute("role", "status");
  el.innerHTML = `<div><strong>${title}</strong><br>${message}<br><small>你发现了一个不在图鉴里的秘密。</small></div><img src="assets/images/panda-charm.webp" alt="">`;
  stageShell.appendChild(el);
  const key = el.querySelector("img");
  const target = communityBtn.getBoundingClientRect();
  const box = canvas.getBoundingClientRect();
  const dx = target.left + target.width / 2 - box.left - box.width / 2;
  const dy = target.top + target.height / 2 - box.top - box.height / 2;
  const x = forcedLandscape ? dy : dx, y = forcedLandscape ? -dx : dy;
  const cx = canvas.offsetLeft + stageFrame.offsetLeft + canvasW / 2;
  const cy = canvas.offsetTop + stageFrame.offsetTop + canvasH / 2;
  el.style.left = cx + "px";
  el.style.top = cy + "px";
  el.style.width = canvasW + "px";
  el.style.height = canvasH + "px";
  const start = "translate(-50%, -50%) ";
  key.animate([
    {transform:start+"translate("+px+"px,-90px) scale(.2)", opacity:0},
    {transform:start+"translate("+px+"px,"+py+"px) scale(1)", opacity:1, offset:.27},
    {transform:start+"translate("+px+"px,"+(py-6)+"px) rotate(-12deg)", offset:.76},
    {transform:start+"translate("+x+"px,"+y+"px) scale(.28)",opacity:0}
  ], {duration:4750,fill:"both",easing:"ease-in-out"});
  setTimeout(() => el.remove(), 4850);
}

// 初始化初始物种 UI
if (!activeScene && !pendingModule) applySpeciesUI(currentSpeciesId, false, "enter");

const sampleFrames = createFrameSampler(sendTiming);
document.addEventListener("visibilitychange", () => sampleFrames(null));
let lastTime = performance.now();
function loop(now) {
  const measuring = !document.hidden && stageLoading.hidden && !puzzleDialog.open;
  sampleFrames(measuring ? activeScene?.gameArea || currentSpeciesId : null, now);
  if (!activeScene || pendingModule || puzzleDialog.open || restoringImages(activeScene)) {
    lastTime = now;
    requestAnimationFrame(loop);
    return;
  }
  activity.nextFrame();
  const elapsed = (now - lastTime) / 1000;
  const dt = Math.max(0, Math.min(0.05, elapsed));
  lastTime = now;
  updateSize(dt);
  screenWater.tick(dt, isNight);
  if (activeScene instanceof PanoramaScene) {
    if (currentSpeciesId === "egg") audio.updateAmbience(dt, .35 + Math.sin(now * .00045) * .12);
    requestAnimationFrame(loop);
    return;
  }

  if (raceQuest.active) {
    raceQuest.update(dt, canvasW, canvasH);
    if (stageLoading.hidden !== true) {
      stageLoading.hidden = true;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const rShake = raceQuest.getCameraShake();
    if (rShake.x !== 0 || rShake.y !== 0) {
      ctx.translate(rShake.x, rShake.y);
    }
    raceQuest.draw(ctx, canvasW, canvasH);
    ctx.restore();

    requestAnimationFrame(loop);
    return;
  }

  if (crossQuest.active) {
    crossQuest.update(dt, canvasW, canvasH);
    if (stageLoading.hidden !== true) {
      stageLoading.hidden = true;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const qShake = crossQuest.getCameraShake();
    if (qShake.x !== 0 || qShake.y !== 0) {
      ctx.translate(qShake.x, qShake.y);
    }
    crossQuest.draw(ctx, canvasW, canvasH, isNight);
    ctx.restore();

    requestAnimationFrame(loop);
    return;
  }

  const hideTeabagHand = currentSpeciesId === "teabag" && Boolean(activeScene?.isCupTilting?.() || activeScene.tapStart?.squeeze);
  const showHand = currentSpeciesId !== "panda" && (currentSpeciesId !== "fox" || (activeScene.press?.hit || activeScene.press?.clue)) && input.tool === "primary" && input.down && !isChickenCatchActive() && !isSnakeArcadeActive() && !isLampAdventureActive() && !hideTeabagHand;
  handController.update(dt, input, showHand);

  const wasCatching = isChickenCatchActive();
  const oldCatchPhase = wasCatching ? activeScene.catchPhase : "idle";
  const wasSnakePortal = currentSpeciesId === "snake" && Boolean(activeScene?.portalActive);
  const wasSnakeArcade = isSnakeArcadeActive();
  const oldSnakeArcadePhase = wasSnakeArcade ? activeScene.arcadePhase : "idle";
  const wasTeabagMode = currentSpeciesId === "teabag" ? (activeScene?.getSecondaryToolMode?.() || "none") : "none";
  if (currentSpeciesId === "chicken") activeScene.update(dt, input, canvasW, canvasH, isNight, Math.max(0, elapsed));
  else if (currentSpeciesId === "panda" || currentSpeciesId === "fox") {
    const visible = pandaInView && !document.hidden && document.hasFocus() &&
      infoPopover.hidden && sizePopover.hidden && volumePopover.hidden &&
      !document.querySelector(".modal-backdrop:not([hidden])");
    activeScene.update(dt, input, canvasW, canvasH, isNight, visible);
  } else activeScene.update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow);
  if (currentSpeciesId === "lamp") syncLampControls();
  if (currentSpeciesId === "teabag") {
    const modeNow = activeScene?.getSecondaryToolMode?.() || "none";
    const availNow = modeNow !== "none";
    if (
      wasTeabagMode !== modeNow ||
      toolSecondaryBtn?.disabled !== !availNow ||
      toolSecondaryBtn?.classList.contains("is-kettle-mode") !== (modeNow === "kettle")
    ) {
      syncTeabagControls();
      if (actionHints.checked) showActionHint();
    }
  }
  if (!wasCatching && isChickenCatchActive()) {
    closePopovers();
    closeClueModal();
    closeCommunityModal();
    closeGalleryModal();
    closeAboutModal();
    syncChickenControls();
    updateCursorMode();
  } else if (wasCatching && oldCatchPhase !== activeScene.catchPhase) {
    syncChickenControls();
  }
  const isSnakePortal = currentSpeciesId === "snake" && Boolean(activeScene?.portalActive);
  if (wasSnakePortal !== isSnakePortal) {
    syncSnakeControls();
  }
  if (!wasSnakeArcade && isSnakeArcadeActive()) {
    closePopovers();
    closeClueModal();
    closeCommunityModal();
    closeGalleryModal();
    closeAboutModal();
    syncSnakeControls();
    updateCursorMode();
  } else if (wasSnakeArcade && (!isSnakeArcadeActive() || oldSnakeArcadePhase !== activeScene.arcadePhase)) {
    syncSnakeControls();
    if (!isSnakeArcadeActive()) {
      updateCursorMode();
    }
  }

  // 检查奶龟草丛探头奶兔触发「🐢×🐰 龟兔赛跑」两日跨图联动剧场！
  if (currentSpeciesId === "turtle" && activeScene?.raceQuestReady) {
    const raceInfo = activeScene.raceQuestReady;
    activeScene.raceQuestReady = null;
    closePopovers();
    const source = activeScene;
    import("./raceQuest.js?v=2.7.2").then(({ RaceQuestManager }) => {
      if (activeScene !== source || pendingModule) return;
      raceQuest = new RaceQuestManager(audio, raceCallbacks);
      raceQuest.startRace(raceInfo.day, canvasW, canvasH);
      activity.report("quest");
    }).catch(() => showToast("赛跑加载失败，请重试"));
    requestAnimationFrame(loop);
    return;
  }

  // 检查奶猫激光笔引至窗台下沿触发「猫鼠跨图大追捕」联动剧场！
  if (currentSpeciesId === "cat" && activeScene?.cat?.catMouseChaseReady) {
    const startInfo = activeScene.cat.catMouseChaseReady;
    activeScene.cat.catMouseChaseReady = null;
    closePopovers();
    const source = activeScene;
    import("./crossQuest.js?v=2.7.0").then(({ CrossQuestManager }) => {
      if (activeScene !== source || pendingModule) return;
      crossQuest = new CrossQuestManager(audio, crossCallbacks);
      crossQuest.startCatMouseChase(startInfo, canvasW, canvasH);
      activity.report("quest");
    }).catch(() => showToast("追捕加载失败，请重试"));
    requestAnimationFrame(loop);
    return;
  }

  propShow.update(dt, canvasW, canvasH, getActiveEntityPos(currentSpeciesId, activeScene));
  pollSpeciesStates(currentSpeciesId, activeScene);
  audio.updateAmbience(dt, activeScene.getAmbienceMetric());
  easterEgg.update(dt);

  const bgReady = Boolean(activeScene.habitat?.bgLoaded || activeScene.habitat?.photoLoaded)
    && activeScene.habitat.spritesReady !== false && firstImagesReady(activeScene);
  if (bgReady && !stageLoading.hidden) startupReady();
  if (!bgReady && stageLoading.hidden) beginLoading(currentSpeciesId);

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
    if (activeScene.drawPropsDuringEasterEgg) {
      activeScene.drawPropsDuringEasterEgg(ctx, canvasW, canvasH);
    }
    easterEgg.draw(ctx, canvasW, canvasH);
  } else {
    activeScene.drawEntity(ctx, canvasW, canvasH);
  }

  propShow.draw(ctx, canvasW, canvasH);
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
