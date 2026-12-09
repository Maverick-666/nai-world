import { MAX_VOTES_PER_USER, RELEASE_ROUND } from "../../js/release.js";
import { CANDIDATE_IDS, jsonResponse } from "./_shared.js";
import { getPlayerRank } from "./leaderboard.js";

const DEVICE_ID = /^d_[a-z0-9]{6,32}$/;
const PUBLIC_NOMINATIONS_LIMIT = 60;
const MAX_NOMINATION_LENGTH = 12;

function roundPrefix(request) {
  const scope = new URL(request.url).hostname === "nai-world.pages.dev" ? "prod" : "preview";
  return `next_vote:${RELEASE_ROUND}:${scope}:`;
}

function validDeviceId(deviceId) {
  return typeof deviceId === "string" && DEVICE_ID.test(deviceId);
}

export function emptyBallot() {
  return { candidates: [], nominations: [] };
}

async function readRound(kv, request, deviceId) {
  const prefix = roundPrefix(request);
  const ballotKey = validDeviceId(deviceId) ? `${prefix}ballot:${deviceId}` : null;
  const removedPrefix = `${prefix}removed:`;
  const others = [];
  const removed = new Set();
  const ballot = (kv && ballotKey && await kv.get(ballotKey, "json")) || emptyBallot();
  if (kv) {
    let cursor;
    do {
      const page = await kv.list({ prefix, cursor });
      for (const { name, metadata } of page.keys) {
        if (name.startsWith(removedPrefix)) removed.add(JSON.parse(name.slice(removedPrefix.length)));
        else if (name !== ballotKey && metadata) others.push(metadata);
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  }
  return { ballotKey, ballot, others, removed };
}

function summarizeRound({ ballot, others, removed }) {
  const votes = Object.fromEntries(CANDIDATE_IDS.map((id) => [id, 0]));
  const nominations = new Map();
  const nomTopRanks = new Map();
  for (const entry of [ballot, ...others]) {
    const w = Number(entry?.weight) === 2 ? 2 : 1;
    const rank = Number(entry?.rank);
    for (const id of entry?.candidates || []) votes[id] += w;
    for (const name of entry?.nominations || []) {
      if (!removed.has(name)) {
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
  const round = await readRound(kv, request, deviceId);
  const { votes, customNominations } = summarizeRound(round);
  const myRank = env && validDeviceId(deviceId) ? await getPlayerRank(env, deviceId).catch(() => null) : null;
  const voteWeight = myRank && myRank <= 10 ? 2 : 1;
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
  const key = `${roundPrefix(request)}removed:${JSON.stringify(name)}`;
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

  const isNomination = kind === "nominations";
  const round = await readRound(kv, request, deviceId).catch(() => null);
  if (!round) return jsonResponse({ error: "storage_unavailable" }, 503);
  const { ballotKey, ballot, removed } = round;
  if (isNomination ? !choice : !CANDIDATE_IDS.includes(choice)) {
    const error = isNomination ? "empty_name" : "Unknown candidate";
    return jsonResponse({ error, ballot }, 400);
  }

  const myRank = env ? await getPlayerRank(env, deviceId).catch(() => null) : null;
  const voteWeight = myRank && myRank <= 10 ? 2 : 1;

  let conflict;
  if (!ballot[kind].includes(choice)) {
    if (isNomination && removed.has(choice)) {
      conflict = { error: "nomination_removed" };
    } else if (ballot.candidates.length + ballot.nominations.length >= MAX_VOTES_PER_USER) {
      conflict = { error: "vote_limit_reached", reason: "limit" };
    } else {
      ballot[kind].push(choice);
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
    name: choice,
    count: nominations.get(choice) ?? 0,
    customNominations: customNominations.slice(0, PUBLIC_NOMINATIONS_LIMIT),
  } : { candidate: choice, count: votes[choice] };
  return jsonResponse({ ...result, ballot, myRank, voteWeight, ...conflict }, conflict ? 409 : 200);
}
