import assert from "node:assert/strict";
import { test } from "node:test";
import { RELEASE_ROUND } from "../js/release.js";
import { onRequestGet as getStats } from "../functions/api/stats.js";
import { onRequestPost as postVote } from "../functions/api/vote.js";
import { onRequestPost as postNominate } from "../functions/api/nominate.js";
import { deleteRoundNomination, readRoundNominations, readRoundSnapshot } from "../functions/api/vote-round.js";

function createVoteMemoryKV(initial = {}) {
  const store = new Map();
  const meta = new Map();
  for (const [k, v] of Object.entries(initial)) {
    store.set(k, typeof v.value === "string" ? v.value : JSON.stringify(v.value));
    if (v.metadata !== undefined) meta.set(k, v.metadata);
  }
  return {
    async get(k, type) {
      const raw = store.get(k);
      if (raw == null) return null;
      return type === "json" ? JSON.parse(raw) : raw;
    },
    async put(k, v, opts = {}) {
      store.set(k, String(v));
      if (opts.metadata !== undefined) meta.set(k, opts.metadata);
    },
    async list({ prefix = "" } = {}) {
      const keys = [];
      for (const name of store.keys()) {
        if (name.startsWith(prefix)) keys.push({ name, metadata: meta.get(name) });
      }
      return { keys, list_complete: true };
    },
  };
}

test("Cumulative votes aggregate legacy pre-3.0, historical rounds, and current round while keeping per-round 2-vote quota", async () => {
  const devA = "d_cumul01aa";
  const devB = "d_cumul02bb";
  const kv = createVoteMemoryKV({
    "vote:fox": { value: "10" },
    "vote:octopus": { value: "9" },
    "vote:panda": { value: "5" },
    "custom_nominations": { value: { "西格玛奶蛙": 13, "奶人鱼": 4, "奶跳过": 2, "奶熊猫": 6, "奶海豹": 1 } },
    [`next_vote:3.0:prod:ballot:${devA}`]: {
      value: { candidates: ["capybara", "fox"], nominations: ["奶海豹"] },
      metadata: { candidates: ["capybara", "fox"], nominations: ["奶海豹"], weight: 2 },
    },
    [`next_vote:4.0:prod:ballot:${devA}`]: {
      value: { candidates: ["panda", "snake"], nominations: ["奶跳蛙"] },
      metadata: { candidates: ["panda", "snake"], nominations: ["奶跳蛙"], weight: 2, rank: 2 },
    },
    [`next_vote:${RELEASE_ROUND}:prod:ballot:${devB}`]: {
      value: { candidates: ["fox"], nominations: ["奶人鱼"] },
      metadata: { candidates: ["fox"], nominations: ["奶人鱼"] },
    },
    // Preview scope must not leak into prod
    [`next_vote:4.0:preview:ballot:${devA}`]: {
      value: { candidates: ["duck"], nominations: ["预览物种"] },
      metadata: { candidates: ["duck"], nominations: ["预览物种"] },
    },
  });

  const env = { STATS_KV: kv };
  const prodReq = new Request(`https://nai-world.pages.dev/api/stats?deviceId=${devA}`);
  const snap = await (await getStats({ env, request: prodReq })).json();

  // fox: 10 (legacy) + 2 (3.0 devA weight 2) + 1 (current devB) = 13
  assert.equal(snap.votes.fox, 13);
  assert.equal(snap.votes.octopus, 9);
  // panda: 5 (legacy) + 6 (legacy custom_nominations "奶熊猫") + 2 (4.0 devA weight 2) = 13
  assert.equal(snap.votes.panda, 13);
  // seal: 1 (legacy custom_nominations "奶海豹") + 2 (3.0 devA weight 2 "奶海豹") = 3
  assert.equal(snap.votes.seal, 3);
  // preview votes ignored in prod
  assert.equal(snap.votes.duck, 0);
  // graduated species capybara/snake must not create NaN or appear in candidate tallies
  assert.equal(Object.hasOwn(snap.votes, "capybara"), false);
  assert.equal(Object.hasOwn(snap.votes, "snake"), false);
  for (const val of Object.values(snap.votes)) {
    assert.equal(Number.isFinite(val), true);
  }

  // Nominations: 奶人鱼 = 4 (legacy) + 1 (current devB) = 5; 奶跳蛙 = 2 (topRank 2)
  // Exact preset matches ("奶熊猫", "奶海豹") must NOT appear in customNominations
  const nomMap = Object.fromEntries(snap.customNominations.map((n) => [n.name, n]));
  assert.equal(nomMap["奶人鱼"].votes, 5);
  assert.equal(nomMap["奶跳蛙"].votes, 2);
  assert.equal(nomMap["奶跳蛙"].topRank, 2);
  assert.equal(nomMap["奶熊猫"], undefined);
  assert.equal(nomMap["奶海豹"], undefined);
  assert.equal(nomMap["预览物种"], undefined);

  // devA maxed out 4.0, so in current RELEASE_ROUND their ballot is fresh (empty = 2 remaining votes)
  assert.deepEqual(snap.ballot, { candidates: [], nominations: [] });

  // devA votes in current RELEASE_ROUND without double counting their 4.0/3.0 votes
  const graduated = await postVote({env,request:new Request("https://nai-world.pages.dev/api/vote",{
    method:"POST",body:JSON.stringify({candidate:"fox",deviceId:devA}),
  })});
  assert.equal((await graduated.json()).error,"graduated");
  const voteRes = await (
    await postVote({
      env,
      request: new Request("https://nai-world.pages.dev/api/vote", {
        method: "POST",
        body: JSON.stringify({ candidate: "sigma", deviceId: devA }),
      }),
    })
  ).json();
  assert.equal(voteRes.count, 14);
  assert.deepEqual(voteRes.ballot, { candidates: ["sigma"], nominations: [] });

  const nomRes = await (
    await postNominate({
      env,
      request: new Request("https://nai-world.pages.dev/api/nominate", {
        method: "POST",
        body: JSON.stringify({ name: "奶人鱼", deviceId: devA }),
      }),
    })
  ).json();
  assert.equal(nomRes.count, 6);
  assert.deepEqual(nomRes.ballot, { candidates: ["sigma"], nominations: ["奶人鱼"] });

  // Third vote in current round hits per-round 2-vote quota
  const limitRes = await postVote({
    env,
    request: new Request("https://nai-world.pages.dev/api/vote", {
      method: "POST",
      body: JSON.stringify({ candidate: "seal", deviceId: devA }),
    }),
  });
  assert.equal(limitRes.status, 409);

  // Admin delete removes legacy & multi-round nomination across the board
  await deleteRoundNomination(kv, prodReq, "奶人鱼");
  const afterDelete = await readRoundNominations(kv, prodReq);
  assert.equal(afterDelete.some((n) => n.name === "奶人鱼"), false);

  // Re-submitting removed nomination from another voter returns 409 nomination_removed
  const blockedNom = await postNominate({
    env,
    request: new Request("https://nai-world.pages.dev/api/nominate", {
      method: "POST",
      body: JSON.stringify({ name: "奶人鱼", deviceId: "d_cumul03cc" }),
    }),
  });
  assert.equal(blockedNom.status, 409);

  for (const [post, payload] of [[postVote, { candidate: "panda" }], [postNominate, { name: "奶熊猫" }]]) {
    const res = await post({ env, request: new Request(prodReq.url, {
      method: "POST", body: JSON.stringify({ ...payload, deviceId: "d_cumul03cc" }),
    }) });
    assert.equal((await res.json()).error, "graduated");
  }

  // Nominating exact preset candidate name ("奶海豹") merges directly into votes.seal
  const mergedNom = await (
    await postNominate({
      env,
      request: new Request("https://nai-world.pages.dev/api/nominate", {
        method: "POST",
        body: JSON.stringify({ name: "奶海豹", deviceId: "d_cumul03cc" }),
      }),
    })
  ).json();
  assert.equal(mergedNom.candidate, "seal");
  assert.equal(mergedNom.mergedCandidate, "seal");
  assert.equal(mergedNom.count, 4);
  assert.deepEqual(mergedNom.ballot, { candidates: ["seal"], nominations: [] });
  const postMergeSnap = await (await getStats({ env, request: prodReq })).json();
  assert.equal(postMergeSnap.votes.panda, 13);
  assert.equal(postMergeSnap.votes.seal, 4);
  assert.equal(postMergeSnap.customNominations.some((n) => n.name === "奶海豹"), false);

  // Preview environment stays strictly isolated from prod legacy and prod round ballots
  const previewReq = new Request(`https://preview.nai-world.pages.dev/api/stats?deviceId=${devA}`);
  const previewSnap = await readRoundSnapshot(kv, previewReq, devA, env);
  assert.equal(previewSnap.votes.fox, 0);
  assert.equal(previewSnap.votes.duck, 1);
  assert.equal(previewSnap.customNominations.length, 1);
  assert.equal(previewSnap.customNominations[0].name, "预览物种");
});

test("首屏读取本人额度和票权，不遍历历史票，完整榜单仍按跨轮口径", async () => {
  const ballot = { candidates: ["sigma"], nominations: [] };
  const kv = createVoteMemoryKV({
    [`next_vote:${RELEASE_ROUND}:prod:ballot:d_player01`]: { value: ballot, metadata: ballot },
    "vote:sigma": { value: 5 },
    visits: { value: 30 },
  });
  let scans = 0;
  const list = kv.list;
  kv.list = options => { scans++; return list(options); };
  const read = async suffix => (await getStats({ env: { STATS_KV: kv },
    request: new Request("https://nai-world.pages.dev/api/stats?deviceId=d_player01" + suffix)
  })).json();
  const home = await read("&view=home");
  assert.equal(scans, 0);
  assert.equal(home.visits, 30);
  assert.deepEqual(home.ballot, ballot);
  assert.equal(home.voteWeight, 1);
  assert.equal(home.votes, undefined);
  assert.equal((await read("")).votes.sigma, 6);
  assert.equal(scans, 1);
});

test("奶马补位后同名提名归入候选，本轮已提名者不能再投同一只", async () => {
  const deviceId = "d_horse001";
  const ballot = { candidates: [], nominations: ["奶马"] };
  const kv = createVoteMemoryKV({
    [`next_vote:${RELEASE_ROUND}:prod:ballot:${deviceId}`]: { value: ballot, metadata: ballot },
    custom_nominations: { value: { "奶马": 3 } },
    "vote:octopus": { value: "7" },
  });
  const env = { STATS_KV: kv };
  const url = "https://nai-world.pages.dev/api/vote";
  const vote = async id => (await postVote({env, request: new Request(url, {
    method: "POST", body: JSON.stringify({deviceId: id, candidate: "horse"}),
  })})).json();
  const snapshot = await readRoundSnapshot(kv, new Request(url), deviceId);
  assert.equal(snapshot.votes.horse, 4);
  assert.equal(snapshot.votes.octopus, 7);
  assert.deepEqual(snapshot.customNominations, []);
  assert.equal((await vote(deviceId)).count, 4);
  assert.equal((await vote("d_horse002")).count, 5);
});
