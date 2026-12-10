import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { onRequestGet, onRequestPost, readReferralTotals } from "../functions/api/referral.js";
import { RELEASE_ROUND, SURVEY_RESPONSE_KEYS } from "../js/release.js";

const production = "https://nai-world.pages.dev";
const preview = "https://preview.nai-world.pages.dev";

function fixture(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  sqlite.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  const env = {
    STATS_DB: {
      prepare(sql) {
        const stmt = sqlite.prepare(sql);
        return { bind: (...args) => ({
          first: async () => stmt.get(...args),
          run: async () => ({ meta: stmt.run(...args) }),
        }) };
      },
    },
  };
  async function api(deviceId, action, ref, origin = production, round = RELEASE_ROUND) {
    const params = { deviceId, round };
    const response = action
      ? await onRequestPost({ env, request: new Request(origin + "/api/referral", {
        method: "POST", body: JSON.stringify({ ...params, action, ref }),
      }) })
      : await onRequestGet({ env, request: new Request(origin + "/api/referral?" + new URLSearchParams(params)) });
    return { status: response.status, ...await response.json() };
  }
  return { env, api };
}

test("parallel registrations and claims persist bilateral, capped, round- and host-scoped rewards", async t => {
  const { env, api } = fixture(t);
  const owner = "d_inviter1";
  const [first, repeat, another] = await Promise.all([api(owner, "register"), api(owner, "register"), api("d_second1", "register")]);
  assert.match(first.code, /^[a-z0-9]{8}$/);
  assert.equal(JSON.stringify(first).includes(owner), false);
  assert.equal(repeat.code, first.code);
  assert.notEqual(another.code, first.code);
  assert.equal((await api(owner, "claim", first.code)).reason, "self_referral");
  const claims = await Promise.all(["d_guest001", "d_guest001", "d_guest002", "d_guest003"].map(id => api(id, "claim", first.code)));
  assert.equal(claims.filter(data => data.rewarded && data.claimerBonus === 1).length, 3);
  assert.equal(claims.filter(data => data.reason === "already_claimed").length, 1);
  assert.equal((await api("d_guest001", "claim", another.code)).reason, "already_claimed");
  assert.equal((await api("d_guest003")).claimerBonus, 1);
  assert.deepEqual(await api(owner), { status: 200, ok: true, code: first.code, inviterBonus: 2, claimerBonus: 0, totalReferrals: 3, maxBonus: 2 });
  assert.deepEqual(await readReferralTotals(env, new Request(production)), { successful: 3, awards: 5 });
  assert.deepEqual(await readReferralTotals(env, new Request(preview)), { successful: 0, awards: 0 });
  for (const [origin, round] of [[preview, RELEASE_ROUND], [production, "previous"]]) {
    assert.equal((await api(owner, undefined, undefined, origin, round)).code, null);
    assert.equal((await api("d_guest001", "claim", first.code, origin, round)).status, 404);
  }
  assert.equal((await api("bad", "register")).status, 400);
  assert.equal((await api(owner, "register", undefined, production, " ")).status, 400);
  assert.equal((await api(owner, "claim", "invalid!")).status, 400);
});

test("store persists only its own rewards, retries failed claims and reports new inviter bonuses once", async t => {
  const { api, env } = fixture(t);
  const storage = new Map([["nai_world_device_id_v1", "d_guest001"]]);
  t.mock.method(globalThis, "fetch", async (path, init) => {
    const request = new Request(production + path, init);
    return (init?.method === "POST" ? onRequestPost : onRequestGet)({ env, request });
  });
  globalThis.window = { location: new URL(production) };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } });
  const { CommunityStore } = await import("../js/community.js?referral_test");
  const community = new CommunityStore();
  const { code } = await api("d_inviter1", "register");
  const ownCode = await community.ensureReferralCode();
  assert.match(ownCode, /^[a-z0-9]{8}$/);
  assert.equal((await community.claimReferral(ownCode)).reason, "self_referral");
  fetch.mock.mockImplementationOnce(async () => { throw new Error("offline"); });
  assert.equal((await community.claimReferral(code)).reason, "unavailable");
  assert.equal((await community.claimReferral(code)).rewarded, true);
  assert.equal(community.getRemainingClues(), 5);
  const before = fetch.mock.callCount();
  assert.equal((await new CommunityStore().claimReferral(code)).reason, "already_claimed");
  assert.equal(fetch.mock.callCount(), before);
  const previousTab = new CommunityStore();
  await api("d_friend01", "claim", ownCode);
  await api("d_friend02", "claim", ownCode);
  assert.equal((await community.fetchReferralStatus()).newInviterBonus, 2);
  assert.equal((await previousTab.fetchReferralStatus()).newInviterBonus, 0);
  assert.equal((await new CommunityStore().fetchReferralStatus()).newInviterBonus, 0);
  assert.equal(community.getRemainingClues(), 7);
  for (const key of Object.values(SURVEY_RESPONSE_KEYS)) storage.set(key, "submitted");
  assert.equal(community.getRemainingClues(), 8);
  globalThis.window.location = new URL("http://localhost");
  const { CommunityStore: StaticStore } = await import("../js/community.js?referral_static_test");
  const offline = new StaticStore();
  const beforeStatic = fetch.mock.callCount();
  assert.equal(await offline.ensureReferralCode(), null);
  assert.equal(await offline.fetchReferralStatus(), null);
  assert.equal(fetch.mock.callCount(), beforeStatic);
});
