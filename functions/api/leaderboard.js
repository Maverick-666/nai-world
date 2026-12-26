import { founderIds } from "./beta.js";
import {
  SPECIES_IDS,
  MAX_TOTAL_STATES,
  jsonResponse,
  sanitizePlainText,
  hasSpamContent,
} from "./_shared.js";
import { readJsonDoc, writeJsonDoc } from "./_d1.js";

import { boardKey, countFinds } from "./discovery.js";
import { BOARD_LIMIT, retainLeaders, pearlScore } from "../../js/gameRanks.js";
const MAX_NAME_LEN = 8;

function sanitizeDeviceId(raw) {
  if (typeof raw !== "string") return "";
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return clean.length >= 6 ? clean : "";
}

/** 生成前端公开用的不可逆短标识（避免暴露原始 deviceId 给其他用户） */
function publicUid(deviceId) {
  let h = 2166136261;
  for (let i = 0; i < deviceId.length; i++) {
    h ^= deviceId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `u${(h >>> 0).toString(36)}`;
}

export async function readLeaderboardRaw(storage, request) {
  const parsed = await readJsonDoc(storage, boardKey(request), []);
  return Array.isArray(parsed) ? parsed : [];
}

export async function getLeaderboardRankMap(storage, request) {
  const raw = await readLeaderboardRaw(storage, request);
  const { sorted, ranked } = buildRankedEntries(raw);
  const map = new Map();
  for (let i = 0; i < Math.min(BOARD_LIMIT, sorted.length); i++) {
    const did = sorted[i]?.deviceId;
    if (did) map.set(did, ranked[i]?.rank ?? i + 1);
  }
  return map;
}

export async function getPlayerRank(storage, deviceId, request) {
  const cleanId = sanitizeDeviceId(deviceId);
  if (!cleanId) return null;
  const map = await getLeaderboardRankMap(storage, request);
  return map.get(cleanId) ?? null;
}

/**
 * V4.2 服务端确认的独立发现优先，其余沿用原排序
 * - 1) 已解锁态数（unlockedStates）降序
 * - 2) 完整点亮物种数（unlockedSpecies）降序
 * - 3) 贪吃奶蛇无尽最高分（snakeBestScore）降序（全图鉴后直接比拼蛇榜分）
 * - 4) 同分按最早达成时间升序；全部指标全相同共享 rank 并标记 tied: true
 */
export function buildRankedEntries(entries, selfDeviceId = "") {
  // 老榜只存总数。排序和展示按当前图鉴上限计算，原始历史分数留存。
  const count = row => Math.min(MAX_TOTAL_STATES, Number(row.unlockedStates) || 0);
  const sorted = [...entries].sort((a, b) => {
    const diff = (b.finds || 0) - (a.finds || 0);
    if (diff) return diff;
    const stDiff = count(b) - count(a);
    if (stDiff !== 0) return stDiff;
    const spDiff = (Number(b.unlockedSpecies) || 0) - (Number(a.unlockedSpecies) || 0);
    if (spDiff !== 0) return spDiff;
    const snDiff = (Number(b.snakeBestScore) || 0) - (Number(a.snakeBestScore) || 0);
    if (snDiff !== 0) return snDiff;
    return (Number(a.achievedAt) || 0) - (Number(b.achievedAt) || 0);
  });

  const ranked = [];
  const rankCounts = new Map();

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const sp = Number(cur.unlockedSpecies) || 0;
    const st = count(cur);
    const sn = Number(cur.snakeBestScore) || 0;
    let rank = i + 1;
    if (i > 0) {
      const prev = ranked[i - 1];
      if ((prev.finds || 0) === (cur.finds || 0) && prev.unlockedSpecies === sp && prev.unlockedStates === st && prev.snakeBestScore === sn) {
        rank = prev.rank;
      }
    }
    rankCounts.set(rank, (rankCounts.get(rank) || 0) + 1);
    ranked.push({
      uid: publicUid(cur.deviceId || `row-${i}`),
      isSelf: Boolean(selfDeviceId && cur.deviceId === selfDeviceId),
      rank,
      tied: false,
      name: cur.name,
      ...(cur.finds ? { finds: cur.finds } : {}),
      unlockedSpecies: sp,
      unlockedStates: st,
      snakeBestScore: sn,
      pearlBestScore: pearlScore(cur.pearlBestScore),
      achievedAt: Number(cur.achievedAt) || Number(cur.updatedAt) || 0,
      updatedAt: Number(cur.updatedAt) || 0,
    });
  }

  for (const row of ranked) {
    row.tied = (rankCounts.get(row.rank) || 0) > 1;
  }

  return { sorted, ranked };
}

async function publicRanked(raw, deviceId, env, request) {
  const { sorted, ranked } = buildRankedEntries(raw, deviceId);
  const founders = await founderIds(env.STATS_DB, request).catch(() => new Set());
  sorted.forEach((row, i) => {
    if (founders.has(row.deviceId)) ranked[i].founder = true;
  });
  const entries = ranked.slice(0, BOARD_LIMIT);
  return {
    entries,
    gameEntries: ranked.slice(BOARD_LIMIT),
    totalPlayers: entries.length,
    me: entries.find(row => row.isSelf) || null,
  };
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const selfDeviceId = sanitizeDeviceId(url.searchParams.get("deviceId") || "");
  const raw = await readLeaderboardRaw(env, request);
  return jsonResponse(await publicRanked(raw, selfDeviceId, env, request));
}

export async function onRequestPost(context) {
  const { request, env: storage } = context;
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const deviceId = sanitizeDeviceId(body.deviceId);
  if (!deviceId) {
    return jsonResponse({ error: "invalid_device" }, 400);
  }

  const name = sanitizePlainText(body.name, MAX_NAME_LEN);
  if (name.length < 1) {
    return jsonResponse({ error: "empty_name" }, 400);
  }
  if (hasSpamContent(name)) {
    return jsonResponse({ error: "spam_blocked" }, 400);
  }

  const pearlBestScore = pearlScore(body.pearlBestScore);
  const maxSpecies = SPECIES_IDS.length;
  let unlockedStates = Math.max(0, Math.min(MAX_TOTAL_STATES, Math.floor(Number(body.unlockedStates) || 0)));
  let unlockedSpecies = Math.max(0, Math.min(maxSpecies, Math.floor(Number(body.unlockedSpecies) || 0)));
  const snakeBestScore = Math.max(0, Math.min(999, Math.floor(Number(body.snakeBestScore) || 0)));
  // 合理性防刷校验：每个物种最少包含 3 项动作/彩蛋
  if (unlockedSpecies > Math.floor(unlockedStates / 3)) {
    unlockedSpecies = Math.floor(unlockedStates / 3);
  }

  const now = Date.now();
  const finds = await countFinds(storage, request, deviceId);
  return saveScore(0);

  async function saveScore(attempt) {
    const list = await readLeaderboardRaw(storage, request);
    const snapshot = storage?.STATS_DB && JSON.stringify(list);
    const idx = list.findIndex((item) => item && item.deviceId === deviceId);
    let changed = false;

    if (idx >= 0) {
      const prev = list[idx];
      const nextFinds = Math.max(prev.finds || 0, finds);
      const prevSp = Number(prev.unlockedSpecies) || 0;
      const prevSt = Number(prev.unlockedStates) || 0;
      const prevSnake = Number(prev.snakeBestScore) || 0;
      const nextSp = Math.max(prevSp, unlockedSpecies);
      const nextSt = Math.max(prevSt, unlockedStates);
      const nextSnake = Math.max(prevSnake, snakeBestScore);
      const improved = nextFinds > (prev.finds || 0) ||
        nextSt > prevSt ||
        (nextSt === prevSt && nextSp > prevSp) ||
        (nextSt === prevSt && nextSp === prevSp && nextSnake > prevSnake);
      const prevPearl = pearlScore(prev.pearlBestScore);
      changed = pearlBestScore > prevPearl || improved || prev.name !== name || nextSp !== prevSp || nextSt !== prevSt || nextSnake !== prevSnake;
      if (changed) {
        list[idx] = {
          deviceId,
          finds: nextFinds,
          name,
          unlockedSpecies: nextSp,
          unlockedStates: nextSt,
          snakeBestScore: nextSnake,
          pearlBestScore: Math.max(prevPearl, pearlBestScore),
          achievedAt: improved ? now : Number(prev.achievedAt) || now,
          updatedAt: now,
        };
      }
    } else {
      changed = true;
      list.push({
        deviceId,
        finds,
        name,
        unlockedSpecies,
        unlockedStates,
        snakeBestScore,
        pearlBestScore,
        achievedAt: now,
        updatedAt: now,
      });
    }

    const { sorted } = buildRankedEntries(list, deviceId);
    const pruned = retainLeaders(sorted);
    if (changed && (storage?.STATS_DB || storage?.STATS_KV)) {
      try {
        const key = boardKey(request);
        if (storage.STATS_DB) {
          // 三个榜共用一条文档，遇到同时交分要读回新榜再合并。
          const result = await storage.STATS_DB.prepare(
            "INSERT INTO kv_json (key, value, updated_at) VALUES (?, ?, ?) " +
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at " +
            "WHERE kv_json.value = ?"
          ).bind(key, JSON.stringify(pruned), now, snapshot).run();
          if ((result.meta?.changes ?? result.changes) === 0) {
            if (attempt < 3) return saveScore(attempt + 1);
            return jsonResponse({ error: "board_busy" }, 503);
          }
        } else {
          await writeJsonDoc(storage, key, pruned);
        }
      } catch {
        return jsonResponse({ error: "kv_write_failed" }, 503);
      }
    }

    return jsonResponse({
      ok: true,
      ...(!changed && { unchanged: true }),
      ...await publicRanked(pruned, deviceId, storage, request),
    });
  }
}
