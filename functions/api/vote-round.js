import { MAX_VOTES_PER_USER, RELEASE_ROUND } from "../../js/release.js";
import { SPECIES_IDS, CANDIDATE_IDS, CANDIDATE_NAME_TO_ID, jsonResponse } from "./_shared.js";
import { playerScope } from "./player.js";
import { getPlayerRank } from "./leaderboard.js";

const DEVICE_ID = /^d_[a-z0-9]{6,32}$/;
const PUBLIC_NOMINATIONS_LIMIT = 60;
const MAX_NOMINATION_LENGTH = 12;

function roundPrefix(request) {
  return `next_vote:${RELEASE_ROUND}:${playerScope(request)}:`;
}

function validDeviceId(deviceId) {
  return typeof deviceId === "string" && DEVICE_ID.test(deviceId);
}

export function emptyBallot() {
  return { candidates: [], nominations: [] };
}

async function readRound(kv, request, deviceId, totals = true) {
  const scope = playerScope(request);
  const prefix = roundPrefix(request);
  const ballotKey = validDeviceId(deviceId) ? `${prefix}ballot:${deviceId}` : null;
  const others = [];
  const removed = new Set();
  const legacyVotes = {};
  let legacyNominations = {};
  const ballot = (kv && ballotKey && await kv.get(ballotKey, "json")) || emptyBallot();
  if (kv && totals) {
    let cursor;
    do {
      const page = await kv.list({ prefix: "next_vote:", cursor });
      for (const { name, metadata } of page.keys) {
        const m = /^next_vote:([^:]+):([^:]+):(.+)$/.exec(name);
        if (!m || m[2] !== scope) continue;
        const rest = m[3];
        if (rest.startsWith("removed:")) {
          try {
            removed.add(JSON.parse(rest.slice(8)));
          } catch {
            // 忽略畸形删除标记
          }
        } else if (rest.startsWith("ballot:") && name !== ballotKey && metadata) {
          others.push(metadata);
        }
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);

    if (scope === "prod") {
      const [rawNoms, ...rawVotes] = await Promise.all([
        kv.get("custom_nominations", "json").catch(() => null),
        ...CANDIDATE_IDS.map((id) => kv.get(`vote:${id}`).catch(() => null)),
      ]);
      if (rawNoms && typeof rawNoms === "object" && !Array.isArray(rawNoms)) {
        legacyNominations = rawNoms;
      }
      CANDIDATE_IDS.forEach((id, i) => {
        const n = Number.parseInt(rawVotes[i] || "0", 10);
        if (Number.isFinite(n) && n > 0) legacyVotes[id] = n;
      });
    }
  }
  return { ballotKey, ballot, others, removed, legacyVotes, legacyNominations };
}

function summarizeRound({ ballot, others, removed, legacyVotes = {}, legacyNominations = {} }) {
  const votes = Object.fromEntries(CANDIDATE_IDS.map((id) => [id, Number(legacyVotes[id]) || 0]));
  const nominations = new Map();
  const nomTopRanks = new Map();
  for (const [name, rawCount] of Object.entries(legacyNominations)) {
    const count = Number(rawCount) || 0;
    if (count <= 0) continue;
    const mappedId = CANDIDATE_NAME_TO_ID[name];
    if (mappedId && Object.hasOwn(votes, mappedId)) {
      votes[mappedId] += count;
    } else if (!removed.has(name)) {
      nominations.set(name, count);
    }
  }
  for (const entry of [ballot, ...others]) {
    const w = Number(entry?.weight) === 2 ? 2 : 1;
    const rank = Number(entry?.rank);
    for (const id of entry?.candidates || []) {
      if (Object.hasOwn(votes, id)) votes[id] += w;
    }
    for (const name of entry?.nominations || []) {
      const mappedId = CANDIDATE_NAME_TO_ID[name];
      if (mappedId && Object.hasOwn(votes, mappedId)) {
        votes[mappedId] += w;
      } else if (!removed.has(name)) {
        nominations.set(name, (nominations.get(name) ?? 0) + w);
        if (Number.isFinite(rank) && rank >= 1 && rank <= 3) {
          const prevRank = nomTopRanks.get(name);
          if (!prevRank || rank < prevRank) nomTopRanks.set(name, rank);
        }
      }
    }
  }
  const customNominations = Array.from(nominations, ([name, votes]) => ({
    name,
    votes,
    topRank: nomTopRanks.get(name) ?? null,
  })).sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
  return { votes, nominations, customNominations };
}

export async function readRoundSnapshot(kv, request, deviceId, env = null) {
  const totals = new URL(request.url).searchParams.get("view") !== "home";
  const round = await readRound(kv, request, deviceId, totals);
  const myRank = env && validDeviceId(deviceId) ? await getPlayerRank(env, deviceId, request).catch(() => null) : null;
  const voteWeight = myRank && myRank <= 10 ? 2 : 1;
  if (!totals) return { ballot: round.ballot, myRank, voteWeight };
  const { votes, customNominations } = summarizeRound(round);
  return {
    votes,
    customNominations: customNominations.slice(0, PUBLIC_NOMINATIONS_LIMIT),
    ballot: round.ballot,
    myRank,
    voteWeight,
  };
}

export async function readRoundNominations(kv, request) {
  return summarizeRound(await readRound(kv, request)).customNominations;
}

export async function deleteRoundNomination(kv, request, name) {
  if (!kv || typeof name !== "string" || !name || name.length > MAX_NOMINATION_LENGTH) return;
  const key = `next_vote:all:${playerScope(request)}:removed:${JSON.stringify(name)}`;
  if (await kv.get(key) === null) await kv.put(key, "1");
}

export function sanitizeNomination(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[<>&"'`\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NOMINATION_LENGTH);
}

export async function submitRoundChoice(kv, request, deviceId, kind, choice, env = null) {
  if (!validDeviceId(deviceId)) {
    return jsonResponse({ error: "invalid_device_id", ballot: emptyBallot() }, 400);
  }
  if (!kv) return jsonResponse({ error: "storage_unavailable" }, 503);

  let targetKind = kind;
  let targetChoice = choice;
  let mergedName = null;
  if (targetKind === "nominations" && CANDIDATE_NAME_TO_ID[targetChoice]) {
    mergedName = targetChoice;
    targetKind = "candidates";
    targetChoice = CANDIDATE_NAME_TO_ID[targetChoice];
  }

  // 历史票仍保留，毕业物种不再接受新票。
  if (targetKind === "candidates" && SPECIES_IDS.includes(targetChoice)) {
    return jsonResponse({ error: "graduated" }, 409);
  }
  const isNomination = targetKind === "nominations";
  const round = await readRound(kv, request, deviceId).catch(() => null);
  if (!round) return jsonResponse({ error: "storage_unavailable" }, 503);
  const { ballotKey, ballot, removed } = round;
  if (isNomination ? !targetChoice : !CANDIDATE_IDS.includes(targetChoice)) {
    const error = isNomination ? "empty_name" : "Unknown candidate";
    return jsonResponse({ error, ballot }, 400);
  }

  const myRank = env ? await getPlayerRank(env, deviceId, request).catch(() => null) : null;
  const voteWeight = myRank && myRank <= 10 ? 2 : 1;

  let conflict;
  // 提名转为预设候选后，同一轮的原票已在汇总中计入。
  const nominated = !isNomination && ballot.nominations.some(name => CANDIDATE_NAME_TO_ID[name] === targetChoice);
  if (!nominated && !ballot[targetKind].includes(targetChoice)) {
    if (isNomination && removed.has(targetChoice)) {
      conflict = { error: "nomination_removed" };
    } else if (ballot.candidates.length + ballot.nominations.length >= MAX_VOTES_PER_USER) {
      conflict = { error: "vote_limit_reached", reason: "limit" };
    } else {
      ballot[targetKind].push(targetChoice);
      if (voteWeight === 2) ballot.weight = 2;
      if (myRank && myRank <= 3) ballot.rank = myRank;
      // Each player writes their own ballot. KV list metadata serves the public tally.
      try {
        await kv.put(ballotKey, JSON.stringify(ballot), { metadata: ballot });
      } catch {
        return jsonResponse({ error: "vote_write_failed" }, 503);
      }
    }
  }

  const { votes, nominations, customNominations } = summarizeRound(round);
  const result = isNomination ? {
    name: targetChoice,
    count: nominations.get(targetChoice) ?? 0,
    customNominations: customNominations.slice(0, PUBLIC_NOMINATIONS_LIMIT),
  } : {
    candidate: targetChoice,
    count: votes[targetChoice],
    ...(mergedName ? { mergedCandidate: targetChoice, name: mergedName } : {}),
  };
  return jsonResponse({ ...result, ballot, myRank, voteWeight, ...conflict }, conflict ? 409 : 200);
}
