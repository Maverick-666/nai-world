import { BOARD_LIMIT } from "../../js/gameRanks.js";
import { readBay } from "./bay.js";
import { readPerformance } from "./performance.js";
import { readFunnel } from "./funnel.js";
import { readActivity } from "./activity.js";
import { adminBeta, betaOverview, pendingFeedback } from "./beta.js";
import { boardKey } from "./discovery.js";
import { jsonResponse, sanitizePlainText } from "./_shared.js";
import { readCounter, writeJsonDoc } from "./_d1.js";
import { readLeaderboardRaw, buildRankedEntries } from "./leaderboard.js";
import { readBookmarkPromptStats } from "./bookmark-prompt.js";
import { readClueRevealStats } from "./clue-reveal.js";
import { deleteVoiceSurveyNote, readVoiceSurvey } from "./voice-survey.js";
import { deletePrivateComment, readPrivateComments } from "./private-comment.js";
import { sanitizeText, addReply, readComments, withReplies } from "./comments.js";
import { createAuthorMessage, deleteAuthorMessage, readAuthorMessages } from "./inbox.js";
import { readReferralTotals } from "./referral.js";
import { countPlayers } from "./player.js";
import { readReworkV2Survey } from "./rework-v2-survey.js";
import { readReworkSurvey } from "./rework-survey.js";
import { readFunnels } from "./feedback-funnel.js";
import { readV5Surveys } from "./v5-survey.js";
import { readPlayerInterview } from "./player-interview.js";
import { readContentDirSurvey } from "./content-dir-survey.js";
import { deleteDifficultySurveyNote, readDifficultySurvey } from "./difficulty-survey.js";
import { deleteDifficultyV2SurveyNote, readDifficultyV2Survey } from "./difficulty-v2-survey.js";
import { deleteDifficultyV3SurveyNote, readDifficultyV3Survey } from "./difficulty-v3-survey.js";
import { deleteDeviceSurveyNote, readDeviceSurvey } from "./device-survey.js";
import { deleteRoundNomination, readRoundNominations } from "./vote-round.js";

const COMMENTS_KEY = "guestbook_comments";
const SURVEY_KEY = "survey_channel_v1";

/** 常量时间口令对比，防止侧信道时序探测 */
function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function checkAuth(request, env) {
  const expected = env?.ADMIN_PASSWORD;
  if (!expected || typeof expected !== "string" || expected.length < 4) {
    return { ok: false, status: 503, error: "admin_not_configured" };
  }
  const provided = request.headers.get("X-Admin-Password") || "";
  if (!timingSafeEqual(provided, expected)) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  return { ok: true };
}

async function readJsonSafe(kv, key, fallback) {
  if (!kv) return fallback;
  try {
    const raw = await kv.get(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

async function loadAllModerationData(env, request) {
  const kv = env?.STATS_KV;
  const [lbRaw, commentsRaw, privateComments, customNominations, surveyRaw, bookmarkRaw, clueRaw, voiceSurvey, reworkSurvey, reworkV2Survey, contentDirSurvey, difficultySurvey, difficultyV2Survey, difficultyV3Survey, deviceSurvey, authorMessages, visits, uniquePlayers, referrals, playerInterview, v5Surveys, funnels, betaPending] = await Promise.all([
    readLeaderboardRaw(env, request),
    readComments(kv).then(rows => withReplies(env.STATS_DB, rows)),
    readPrivateComments(kv, request),
    readRoundNominations(kv, request),
    readJsonSafe(kv, SURVEY_KEY, {
      counts: { naiwa: 0, friend: 0, xhs: 0, douyin: 0, channels: 0, other: 0 },
      notes: [],
    }),
    readBookmarkPromptStats(env),
    readClueRevealStats(env),
    readVoiceSurvey(kv, request),
    readReworkSurvey(kv, request),
    readReworkV2Survey(env?.STATS_DB, request),
    readContentDirSurvey(kv, request),
    readDifficultySurvey(kv, request),
    readDifficultyV2Survey(kv, request),
    readDifficultyV3Survey(kv, request),
    readDeviceSurvey(kv, request),
    readAuthorMessages(kv, request),
    readCounter(env, "visits"),
    countPlayers(env, request).catch(() => null),
    readReferralTotals(env, request),
    readPlayerInterview(env?.STATS_DB, request),
    readV5Surveys(env?.STATS_DB, request),
    readFunnels(env?.STATS_DB, request).catch(() => null),
    pendingFeedback(env?.STATS_DB, request).catch(() => null),
  ]);

  const { sorted, ranked } = buildRankedEntries(lbRaw);
  const leaderboard = sorted.map((item, i) => ({
    deviceId: item.deviceId,
    rank: i < BOARD_LIMIT ? ranked[i].rank : null,
    tied: Boolean(ranked[i]?.tied),
    name: item.name,
    finds: Number(item.finds) || 0,
    unlockedSpecies: Number(item.unlockedSpecies) || 0,
    unlockedStates: Number(item.unlockedStates) || 0,
    snakeBestScore: Number(item.snakeBestScore) || 0,
    pearlBestScore: ranked[i].pearlBestScore,
    updatedAt: Number(item.updatedAt) || Number(item.achievedAt) || 0,
  }));

  const lastActivity = c => c.replies?.at(-1)?.createdAt || c.createdAt;
  const comments = [...commentsRaw, ...privateComments].sort((a, b) => lastActivity(b) - lastActivity(a));

  const surveyNotes = Array.isArray(surveyRaw?.notes) ? surveyRaw.notes : [];
  const bookmarkPrompt = {
    got_it: Number(bookmarkRaw?.got_it) || 0,
    no_listen: Number(bookmarkRaw?.no_listen) || 0,
    total: (Number(bookmarkRaw?.got_it) || 0) + (Number(bookmarkRaw?.no_listen) || 0),
    updatedAt: Number(bookmarkRaw?.updatedAt) || 0,
  };

  const clueStats = {
    counts: clueRaw?.counts || {},
    total: Number(clueRaw?.total) || 0,
    updatedAt: Number(clueRaw?.updatedAt) || 0,
  };

  return {
    leaderboard,
    comments,
    customNominations,
    surveyNotes,
    sourceCounts: surveyRaw?.counts || {},
    betaPending,
    voiceSurvey,
    reworkSurvey,
    reworkV2Survey,
    contentDirSurvey,
    difficultySurvey,
    difficultyV2Survey,
    difficultyV3Survey,
    playerInterview,
    v5Surveys,
    funnels,
    deviceSurvey,
    authorMessages,
    bookmarkPrompt,
    clueStats,
    traffic: { visits, uniquePlayers, referrals },
  };
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const auth = checkAuth(request, env);
  if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);

  const query = new URL(request.url).searchParams;
  if (query.has("bay") || query.has("egg")) {
    return jsonResponse(await readBay(env.STATS_DB, request));
  }
  if (new URL(request.url).searchParams.has("performance")) {
    return jsonResponse({ rows: await readPerformance(env.STATS_DB, request) });
  }
  if (new URL(request.url).searchParams.has("funnel")) {
    return jsonResponse({ days: await readFunnel(env.STATS_DB, request) });
  }
  if (new URL(request.url).searchParams.has("activity")) {
    const days = await readActivity(env.STATS_DB,request);
    return jsonResponse({ days });
  }
  if (new URL(request.url).searchParams.has("beta")) {
    if (!env.STATS_DB) return jsonResponse({ error: "storage_unavailable" }, 503);
    const devices = {};
    const [overview] = await Promise.all([
      betaOverview(env.STATS_DB, request),
      readDeviceSurvey(env.STATS_KV, request, devices),
    ]);
    return jsonResponse({ ...overview, devices });
  }
  const data = await loadAllModerationData(env, request);
  return jsonResponse({ ok: true, ...data });
}

export async function onRequestPost({ request, env }) {
  const auth = checkAuth(request, env);
  if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);

  const kv = env?.STATS_KV;
  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const action = String(body.action || "");

  if (action.startsWith("beta_")) {
    if (!env.STATS_DB) return jsonResponse({ error: "storage_unavailable" }, 503);
    return adminBeta(env.STATS_DB, request, body);
  }
  if (action === "delete_leaderboard") {
    const deviceId = String(body.deviceId || "");
    const list = await readLeaderboardRaw(env, request);
    const next = list.filter((item) => item?.deviceId !== deviceId);
    await writeJsonDoc(env, boardKey(request), next);
  } else if (action === "rename_leaderboard") {
    const deviceId = String(body.deviceId || "");
    const nextName = sanitizePlainText(body.name, 8);
    if (!nextName) return jsonResponse({ error: "empty_name" }, 400);
    const list = await readLeaderboardRaw(env, request);
    const target = list.find((item) => item?.deviceId === deviceId);
    if (target) {
      target.name = nextName;
      target.updatedAt = Date.now();
      await writeJsonDoc(env, boardKey(request), list);
    }
  } else if (action === "add_comment_reply") {
    const result = await addReply(env, await readComments(kv), body, true);
    if (!result.ok) return result;
  } else if (action === "delete_comment_reply") {
    if (!env.STATS_DB) return jsonResponse({ error: "storage_unavailable" }, 503);
    await env.STATS_DB.prepare("DELETE FROM guestbook_replies WHERE parent = ? AND id = ?")
      .bind(String(body.id || ""), String(body.replyId || "")).run();
  } else if (action === "delete_comment") {
    const id = String(body.id || "");
    const comments = await readJsonSafe(kv, COMMENTS_KEY, []);
    const next = Array.isArray(comments) ? comments.filter((c) => c?.id !== id) : [];
    if (kv) await kv.put(COMMENTS_KEY, JSON.stringify(next));
    if (env.STATS_DB) await env.STATS_DB.prepare("DELETE FROM guestbook_replies WHERE parent = ?").bind(id).run();
  } else if (action === "delete_private_comment") {
    await deletePrivateComment(kv, request, String(body.id || ""));
  } else if (action === "delete_nomination") {
    await deleteRoundNomination(kv, request, String(body.name || ""));
  } else if (action === "delete_survey_note") {
    const id = String(body.id || "");
    const survey = await readJsonSafe(kv, SURVEY_KEY, {
      counts: { naiwa: 0, friend: 0, xhs: 0, douyin: 0, channels: 0, other: 0 },
      notes: [],
    });
    if (survey && Array.isArray(survey.notes)) {
      survey.notes = survey.notes.filter((n) => n?.id !== id);
      if (kv) await kv.put(SURVEY_KEY, JSON.stringify(survey));
    }
  } else if (action === "delete_voice_survey_note") {
    await deleteVoiceSurveyNote(kv, request, String(body.id || ""));
  } else if (action === "delete_difficulty_survey_note") {
    await deleteDifficultySurveyNote(kv, request, String(body.id || ""));
  } else if (action === "delete_difficulty_v2_survey_note") {
    await deleteDifficultyV2SurveyNote(kv, request, String(body.id || ""));
  } else if (action === "delete_difficulty_v3_survey_note") {
    await deleteDifficultyV3SurveyNote(kv, request, String(body.id || ""));
  } else if (action === "delete_device_survey_note") {
    await deleteDeviceSurveyNote(kv, request, String(body.id || ""));
  } else if (action === "reply_public_comment") {
    const id = String(body.id || "");
    const replyText = sanitizeText(body.text || "", 240);
    if (replyText.length < 1) return jsonResponse({ error: "empty_reply" }, 400);
    const comments = await readJsonSafe(kv, COMMENTS_KEY, []);
    const target = Array.isArray(comments) ? comments.find((c) => c?.id === id) : null;
    if (!target) return jsonResponse({ error: "not_found" }, 404);
    target.authorReply = { text: replyText, updatedAt: Date.now() };
    if (kv) await kv.put(COMMENTS_KEY, JSON.stringify(comments));
  } else if (action === "delete_public_comment_reply") {
    const id = String(body.id || "");
    const comments = await readJsonSafe(kv, COMMENTS_KEY, []);
    const target = Array.isArray(comments) ? comments.find((c) => c?.id === id) : null;
    if (target) {
      delete target.authorReply;
      if (kv) await kv.put(COMMENTS_KEY, JSON.stringify(comments));
    }
  } else if (action === "send_author_message") {
    const created = await createAuthorMessage(kv, request, body);
    if (!created.ok) return jsonResponse({ error: created.error }, created.error === "storage_unavailable" ? 503 : 400);
  } else if (action === "delete_author_message") {
    await deleteAuthorMessage(kv, request, String(body.id || ""));
  } else {
    return jsonResponse({ error: "unknown_action" }, 400);
  }

  const data = await loadAllModerationData(env, request);
  return jsonResponse({ ok: true, ...data });
}
