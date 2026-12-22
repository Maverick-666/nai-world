import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { readCountersBatch, readJsonDoc, writeJsonDoc } from "./_d1.js";
import { readRoundSnapshot } from "./vote-round.js";

const HOURLY_RANK_KEY = "hourly_rank_state_v1";

/**
 * 每小时滚动一次「前 1 小时爱心增量排名」：
 * - 首次初始化：沿用当前总爱心数从高到低排名
 * - 每满 1 小时：按本小时内各物种新增爱心数重排；若整小时零新增，则保持上一轮顺序不变
 * - 若未来新增了物种，自动补齐到列表末尾，永不丢项
 */
async function resolveHourlyRanking(storage, currentLikes) {
  const now = Date.now();
  const currentHour = Math.floor(now / 3600000);

  const sortByTotal = () =>
    [...SPECIES_IDS].sort((a, b) => (currentLikes[b] || 0) - (currentLikes[a] || 0));

  if (!storage) {
    return {
      hourlyOrder: sortByTotal(),
      hourlyDeltas: Object.fromEntries(SPECIES_IDS.map((id) => [id, 0])),
      hourlyUpdatedAt: now,
    };
  }

  let state = null;
  try {
    state = await readJsonDoc(storage, HOURLY_RANK_KEY, null);
  } catch {
    state = null;
  }

  // 1. 首次初始化：采用当前总爱心排名作为初始顺序
  if (!state || !Array.isArray(state.order)) {
    const initialOrder = sortByTotal();
    const initialState = {
      bucketHour: currentHour,
      snapshotLikes: { ...currentLikes },
      order: initialOrder,
      hourlyDeltas: Object.fromEntries(SPECIES_IDS.map((id) => [id, 0])),
      updatedAt: now,
    };
    await writeJsonDoc(storage, HOURLY_RANK_KEY, initialState).catch((error) => {
      console.warn("Unable to initialize hourly ranking:", error.message);
    });
    return {
      hourlyOrder: initialState.order,
      hourlyDeltas: initialState.hourlyDeltas,
      hourlyUpdatedAt: initialState.updatedAt,
    };
  }

  // 确保新上线物种被纳入顺序列表
  const cleanOrder = state.order.filter((id) => SPECIES_IDS.includes(id));
  for (const id of SPECIES_IDS) {
    if (!cleanOrder.includes(id)) cleanOrder.push(id);
  }

  const previousDeltas = Object.fromEntries(SPECIES_IDS.map(id => [id, state.hourlyDeltas?.[id] ?? 0]));

  // 2. 仍处于同一小时窗口：直接返回稳定排序，避免实时乱跳
  if (currentHour <= Number(state.bucketHour || 0)) {
    return {
      hourlyOrder: cleanOrder,
      hourlyDeltas: previousDeltas,
      hourlyUpdatedAt: state.updatedAt || now,
    };
  }

  // 3. 进入新小时窗口：计算前 1 小时各物种增量
  const prevSnap = state.snapshotLikes || {};
  const deltas = {};
  let totalDelta = 0;
  for (const id of SPECIES_IDS) {
    const d = Math.max(0, (currentLikes[id] || 0) - (prevSnap[id] || 0));
    deltas[id] = d;
    totalDelta += d;
  }

  // 若整小时无任何新增点赞 -> 保持原有顺序不变！
  const nextOrder =
    totalDelta > 0
      ? [...cleanOrder].sort((a, b) => {
          const diff = (deltas[b] || 0) - (deltas[a] || 0);
          if (diff !== 0) return diff;
          return cleanOrder.indexOf(a) - cleanOrder.indexOf(b);
        })
      : cleanOrder;

  const nextState = {
    bucketHour: currentHour,
    snapshotLikes: { ...currentLikes },
    order: nextOrder,
    hourlyDeltas: deltas,
    updatedAt: now,
  };
  try {
    await writeJsonDoc(storage, HOURLY_RANK_KEY, nextState);
  } catch (error) {
    console.warn("Unable to update hourly ranking:", error.message);
    return {
      hourlyOrder: cleanOrder,
      hourlyDeltas: previousDeltas,
      hourlyUpdatedAt: state.updatedAt || now,
    };
  }

  return {
    hourlyOrder: nextState.order,
    hourlyDeltas: nextState.hourlyDeltas,
    hourlyUpdatedAt: nextState.updatedAt,
  };
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const kv = env?.STATS_KV;
  const deviceId = new URL(request.url).searchParams.get("deviceId");
  const counterKeys = ["visits", ...SPECIES_IDS.map((id) => `like:${id}`)];
  const [counters, round] = await Promise.all([
    readCountersBatch(env, counterKeys),
    readRoundSnapshot(kv, request, deviceId, env),
  ]);

  const visits = counters.visits || 0;
  const likes = {};
  SPECIES_IDS.forEach((id) => {
    likes[id] = counters[`like:${id}`] || 0;
  });

  const { hourlyOrder, hourlyDeltas, hourlyUpdatedAt } = await resolveHourlyRanking(env, likes);

  return jsonResponse({
    visits,
    likes,
    ...round,
    hourlyOrder,
    hourlyDeltas,
    hourlyUpdatedAt,
  });
}
