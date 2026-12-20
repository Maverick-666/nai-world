import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestPost as postLeaderboard } from "../functions/api/leaderboard.js";
import { onRequestPost as postVote } from "../functions/api/vote.js";
import { onRequestPost as postNominate } from "../functions/api/nominate.js";
import { onRequestGet as getStats } from "../functions/api/stats.js";
import { onRequestGet as getComments, onRequestPost as postComments } from "../functions/api/comments.js";
import { onRequestGet as getInbox, onRequestPost as postInbox } from "../functions/api/inbox.js";
import { onRequestGet as getAdmin, onRequestPost as postAdmin } from "../functions/api/admin.js";

function createMemoryEnv() {
  const kvStore = new Map();
  const metaStore = new Map();
  const kv = {
    async get(k, type) {
      const val = kvStore.get(k);
      if (val == null) return null;
      return type === "json" ? JSON.parse(val) : val;
    },
    async put(k, v, opts = {}) {
      kvStore.set(k, String(v));
      if (opts.metadata !== undefined) metaStore.set(k, opts.metadata);
    },
    async delete(k) {
      kvStore.delete(k);
      metaStore.delete(k);
    },
    async list({ prefix = "" } = {}) {
      const keys = [];
      for (const name of kvStore.keys()) {
        if (name.startsWith(prefix)) {
          keys.push({ name, metadata: metaStore.get(name) });
        }
      }
      return { keys, list_complete: true };
    },
  };
  return { STATS_KV: kv, ADMIN_PASSWORD: "secret-admin-password" };
}

test("TeabagScene supports clear-water drop splash (1.43s BOOM), hand steeping, 3D tilt egg (no arm), pickup & yeet scream", async () => {
  globalThis.window = {
    location: { hostname: "localhost" },
    matchMedia: () => ({ matches: false }),
  };
  if (!globalThis.Image) {
    globalThis.Image = class MockImage {
      constructor() {
        this.naturalWidth = 820;
        this.naturalHeight = 738;
      }
      set src(_v) {}
    };
  }
  const calls = [];
  const audio = {
    playTeaDip: (v) => calls.push(`dip:${v}`),
    playQuestTomatoHit: () => calls.push("tomato_hit"),
    playCupLift: () => calls.push("lift"),
    playTeabagJump: () => calls.push("jump"),
    playCrabScream: () => calls.push("crab_scream"),
    playTeaDrink: () => calls.push("tea_drink"),
    playTeaPour: () => calls.push("tea_pour"),
  };

  const { TeabagScene } = await import("../js/scenes/teabagScene.js?v34_test=3");
  const { SPECIES_CATALOG, EGG_RIDDLES } = await import("../js/community.js?v34_test=3");
  const sp = SPECIES_CATALOG.find((s) => s.id === "teabag");
  assert.ok(sp);
  assert.equal(sp.series, "mashup");
  assert.deepEqual(
    sp.states.map((s) => s.key),
    ["drop", "steep", "doze", "puff", "guard", "dizzy", "egg_tug", "egg_drink", "abandoned", "comeback"]
  );
  assert.ok(EGG_RIDDLES["teabag:egg_drink"]);
  assert.ok(EGG_RIDDLES["teabag:egg_tug"]);

  const scene = new TeabagScene(audio);
  scene.init(960, 600);
  assert.ok(scene.meta.desc.includes("奶mo大王"));
  assert.ok(!scene.meta.tertiaryToolLabel);
  assert.equal(scene.sprites.arm, undefined);
  assert.ok(scene.sprites["cup-empty"]);
  assert.ok(scene.sprites["cup-clear"]);
  assert.equal(scene.bagState, "absent");
  assert.equal(scene.cupPhase, "ready_for_bag");
  assert.equal(scene.liquidLevel, 1);
  assert.equal(scene.steepProgress, 0);
  assert.equal(scene.getSecondaryToolMode(), "teabag");
  assert.equal(scene.isSecondaryToolAvailable(), true);

  const L = scene.getCupLayout();
  // Before dropping teabag, clicking the handle must NOT trigger egg
  scene.onPointerDown({ x: L.handleBox.gripX, y: L.handleBox.gripY }, { tool: "primary", isTouch: false });
  assert.equal(scene.eggSeq, null);

  // Secondary tool drops teabag from top of screen -> tomato_hit plays immediately, 1.43s impact unlocks drop + splash
  scene.onPointerDown({ x: L.cylCenterX, y: L.teaSurfaceY + 10 }, { tool: "secondary", isTouch: false });
  assert.equal(scene.bagState, "dropping");
  assert.equal(scene.isSecondaryToolAvailable(), false);
  assert.ok(calls.includes("tomato_hit"));

  // Mid-drop at 1.0s: still dropping
  for (let i = 0; i < 50; i++) scene.update(0.02, {});
  assert.equal(scene.bagState, "dropping");

  // Crosses 1.43s BOOM! threshold -> splash + didDropFlag
  for (let i = 0; i < 25; i++) scene.update(0.02, {});
  assert.equal(scene.bagState, "in_cup");
  assert.equal(scene.didDropFlag, true);
  assert.ok(scene.splashPlumes.length > 0);
  assert.ok(scene.splashDrops.length >= 30);

  // Hand drags/steeps teabag in clear water -> turns amber & unlocks steep
  scene.onPointerDown({ x: L.restX, y: L.restY }, { tool: "primary", isTouch: false });
  assert.equal(scene.draggingBag, true);
  for (let i = 0; i < 40; i++) {
    const px = L.restX + (i % 2 === 0 ? 18 : -18);
    scene.onPointerMove({ x: px, y: L.restY }, { tool: "primary", down: true }, 960, 600, 26);
    scene.update(0.02, {});
  }
  assert.equal(scene.steepProgress, 1);
  assert.equal(scene.didSteepFlag, true);

  // Upper-rim drag expands horizontal freedom safely without glass clipping
  scene.onPointerMove({ x: L.cylCenterX + 80, y: L.rimY - 25 }, { tool: "primary", down: true }, 960, 600, 30);
  assert.ok(Math.abs(scene.bagOffsetX) > 10);
  scene.onPointerUp();

  // Dead-zone buffer between cup body and handle must NOT fire handle egg
  const bufferX = L.cupX + L.cupW * 0.64;
  assert.equal(scene._hitHandleHotspot({ x: bufferX, y: L.handleBox.gripY }, true, L), false);
  scene.onPointerDown({ x: bufferX, y: L.handleBox.gripY }, { tool: "primary", isTouch: true });
  assert.equal(scene.eggSeq, null);

  // Explicit click on isolated outer right C-handle triggers 3D forward tilt (zero Nailong arm) -> sprawled on table
  assert.equal(scene._hitHandleHotspot({ x: L.handleBox.gripX, y: L.handleBox.gripY }, false, L), true);
  scene.onPointerDown({ x: L.handleBox.gripX, y: L.handleBox.gripY }, { tool: "primary", isTouch: false });
  assert.equal(scene.didDrinkEggFlag, true);
  assert.equal(scene.isCupTilting(), true);
  assert.equal(scene.eggSeq?.phase, "lift_tilt");

  const phases = new Set();
  for (let i = 0; i < 160 && scene.eggSeq; i++) {
    phases.add(scene.eggSeq.phase);
    scene.update(0.02, {});
  }
  assert.equal(scene.eggSeq, null);
  assert.equal(scene.isCupTilting(), false);
  assert.equal(scene.bagState, "sprawled");
  for (const ph of ["lift_tilt", "panic_jump", "cup_return"]) {
    assert.equal(phases.has(ph), true);
  }
  assert.ok(calls.includes("lift"));
  assert.ok(calls.includes("jump"));

  // Option A: Player hand picks sprawled teabag back over cup -> puts back into cup WITHOUT unlocking comeback
  scene.onPointerDown({ x: scene.sprawlPos.x, y: scene.sprawlPos.y }, { tool: "primary", isTouch: false });
  assert.equal(scene.draggingSprawl, true);
  scene.onPointerMove({ x: L.cylCenterX, y: L.teaSurfaceY }, { tool: "primary", down: true }, 960, 600, 30);
  scene.onPointerUp();
  assert.equal(scene.bagState, "in_cup");
  assert.equal(scene.didComebackFlag, false);
  assert.ok(scene.sprites.kettle);

  assert.equal(calls.includes("crab_scream"), false);

  // Re-trigger handle -> sprawled -> Option B: Swipe fast / release near edge -> yeeted off-screen unlocks abandoned
  scene.onPointerDown({ x: L.handleBox.gripX, y: L.handleBox.gripY }, { tool: "primary", isTouch: false });
  for (let i = 0; i < 160 && scene.eggSeq; i++) scene.update(0.02, {});
  assert.equal(scene.bagState, "sprawled");

  // Option B1: Moderate desktop flick speed (320 px/s) on release -> yeeted off-screen unlocks abandoned
  scene.onPointerDown({ x: scene.sprawlPos.x, y: scene.sprawlPos.y }, { tool: "primary", isTouch: false });
  scene.dragVx = 320;
  scene.dragVy = 0;
  scene.onPointerUp();
  assert.equal(scene.bagState, "yeeted");
  assert.equal(scene.didAbandonedFlag, true);
  assert.equal(calls.filter(c => c === "crab_scream").length, 1);

  // Flies off-screen -> cup keeps steeped tea ready to drink (does NOT reset to clear water immediately!)
  for (let i = 0; i < 90; i++) scene.update(0.02, {});
  assert.equal(scene.bagState, "absent");
  assert.equal(scene.cupPhase, "drink_ready");
  assert.equal(scene.liquidLevel, 1);
  assert.equal(scene.steepProgress, 1);
  assert.equal(scene.getSecondaryToolMode(), "none");
  assert.equal(scene.isSecondaryToolAvailable(), false);

  // Clicking cup triggers tea-drinking animation -> liquid drains to 0, cup becomes empty & kettle appears
  scene.onPointerDown({ x: L.cylCenterX, y: L.teaSurfaceY + 20 }, { tool: "primary", isTouch: false });
  assert.equal(scene.cupPhase, "drinking");
  assert.ok(calls.includes("tea_drink"));
  for (let i = 0; i < 160 && scene.drinkCupSeq; i++) scene.update(0.02, {});
  assert.equal(scene.cupPhase, "empty");
  assert.equal(scene.liquidLevel, 0);
  assert.equal(scene.steepProgress, 0);
  assert.equal(scene.getSecondaryToolMode(), "kettle");
  assert.equal(scene.isSecondaryToolAvailable(), true);

  // Selecting kettle & clicking empty cup pours hot water over 4.87s, then kettle vanishes & teabag returns
  scene.onPointerDown({ x: L.cylCenterX, y: L.teaSurfaceY + 20 }, { tool: "secondary", isTouch: false });
  assert.equal(scene.cupPhase, "pouring");
  assert.ok(calls.includes("tea_pour"));
  for (let i = 0; i < 120; i++) scene.update(0.02, {}); // 2.4s mid-pour
  assert.ok(scene.liquidLevel > 0.35 && scene.liquidLevel < 0.75);
  for (let i = 0; i < 140 && scene.pourSeq; i++) scene.update(0.02, {});
  assert.equal(scene.cupPhase, "ready_for_bag");
  assert.equal(scene.liquidLevel, 1);
  assert.equal(scene.getSecondaryToolMode(), "teabag");

  // 2nd sky drop into refilled cup AFTER drinking empty unlocks comeback
  assert.equal(scene.hasRefilledAfterDrink, true);
  assert.equal(scene.didComebackFlag, false);
  scene.onPointerDown({ x: L.cylCenterX, y: L.teaSurfaceY + 10 }, { tool: "secondary", isTouch: false });
  for (let i = 0; i < 80; i++) scene.update(0.02, {});
  assert.equal(scene.bagState, "in_cup");
  assert.equal(scene.didComebackFlag, true);

  // Option B2: Dragging pinched sprawled teabag directly past canvas edge while down:true throws immediately
  scene.onPointerDown({ x: L.handleBox.gripX, y: L.handleBox.gripY }, { tool: "primary", isTouch: false });
  for (let i = 0; i < 160 && scene.eggSeq; i++) scene.update(0.02, {});
  assert.equal(scene.bagState, "sprawled");
  scene.onPointerDown({ x: scene.sprawlPos.x, y: scene.sprawlPos.y }, { tool: "primary", isTouch: false });
  scene.onPointerMove({ x: 950, y: scene.sprawlPos.y }, { tool: "primary", down: true }, 960, 600, 120);
  assert.equal(scene.draggingSprawl, false);
  assert.equal(scene.bagState, "yeeted");
  scene.onPointerUp();
  assert.equal(calls.filter(c => c === "crab_scream").length, 2);
});

test("Leaderboard Top 10 grants 2x voting weight, Top 3 gold nominations, and comment rankTier badges without leaking deviceId", async () => {
  const env = createMemoryEnv();

  // Seed 11 players on leaderboard: rank #1, #2, ..., #11
  for (let i = 1; i <= 11; i++) {
    const devId = `d_rank${String(i).padStart(2, "0")}xx`;
    const unlockedStates = 96 - (i - 1) * 5;
    const unlockedSpecies = Math.min(17, Math.floor(unlockedStates / 5));
    const res = await postLeaderboard({
      env,
      request: new Request("https://nai-world.pages.dev/api/leaderboard", {
        method: "POST",
        body: JSON.stringify({
          deviceId: devId,
          name: `榜员${i}`,
          unlockedSpecies,
          unlockedStates,
          snakeBestScore: 100 - i,
        }),
      }),
    });
    assert.equal(res.status, 200);
  }

  // Rank #1 casts 1 vote for sigma (counts as 2!) and custom nomination from Rank #2 counts as 2 + carries topRank 2
  const voteTop1 = await (
    await postVote({
      env,
      request: new Request("https://nai-world.pages.dev/api/vote", {
        method: "POST",
        body: JSON.stringify({ candidate: "sigma", deviceId: "d_rank01xx" }),
      }),
    })
  ).json();
  assert.equal(voteTop1.voteWeight, 2);
  assert.equal(voteTop1.count, 2);

  // Rank #11 casts 1 vote for sigma (counts as 1)
  const voteRank11 = await (
    await postVote({
      env,
      request: new Request("https://nai-world.pages.dev/api/vote", {
        method: "POST",
        body: JSON.stringify({ candidate: "sigma", deviceId: "d_rank11xx" }),
      }),
    })
  ).json();
  assert.equal(voteRank11.voteWeight, 1);
  assert.equal(voteRank11.count, 3);

  const nomTop2 = await (
    await postNominate({
      env,
      request: new Request("https://nai-world.pages.dev/api/nominate", {
        method: "POST",
        body: JSON.stringify({ name: "奶水獭", deviceId: "d_rank02xx" }),
      }),
    })
  ).json();
  assert.equal(nomTop2.voteWeight, 2);
  assert.equal(nomTop2.count, 2);
  assert.equal(nomTop2.customNominations[0].topRank, 2);

  const statsRes = await (
    await getStats({
      env,
      request: new Request("https://nai-world.pages.dev/api/stats?deviceId=d_rank02xx"),
    })
  ).json();
  assert.equal(statsRes.myRank, 2);
  assert.equal(statsRes.voteWeight, 2);
  assert.equal(statsRes.votes.sigma, 3);
  assert.equal(statsRes.customNominations[0].topRank, 2);

  // Comments capture private deviceId, expose rankTier on GET, and strip deviceId
  await postComments({
    env,
    request: new Request("https://nai-world.pages.dev/api/comments", {
      method: "POST",
      body: JSON.stringify({ author: "榜一", text: "第一名报到", species: "teabag", deviceId: "d_rank01xx" }),
    }),
  });
  await postComments({
    env,
    request: new Request("https://nai-world.pages.dev/api/comments", {
      method: "POST",
      body: JSON.stringify({ author: "路人", text: "十一无标", species: "snake", deviceId: "d_rank11xx" }),
    }),
  });

  const pubComments = await (
    await getComments({
      env,
      request: new Request("https://nai-world.pages.dev/api/comments"),
    })
  ).json();
  const cTop1 = pubComments.comments.find((c) => c.author === "榜一");
  const cOther = pubComments.comments.find((c) => c.author === "路人");
  assert.equal(cTop1.rankTier, 1);
  assert.equal(cTop1.deviceId, undefined);
  assert.equal(cOther.rankTier, null);
  assert.equal(cOther.deviceId, undefined);
});

test("Author 1v1 inbox & public comment replies require device delivery, keep old letters in the admin archive", async () => {
  const env = createMemoryEnv();

  // Seed a legacy comment from "哈哈" with no deviceId (exact situation from screenshot)
  await env.STATS_KV.put(
    "guestbook_comments",
    JSON.stringify([
      {
        id: "legacy_haha_1",
        author: "哈哈",
        text: "奶蛇吃肉彩蛋不好玩",
        species: "snake",
        likes: 0,
        createdAt: 1700000000000,
      },
    ])
  );

  // Admin attaches official public reply under "哈哈"'s comment
  const replyRes = await postAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Password": "secret-admin-password" },
      body: JSON.stringify({
        action: "reply_public_comment",
        id: "legacy_haha_1",
        text: "感谢你的留言，我想知道奶蛇吃肉彩蛋具体哪里不好玩，我可以怎么改进？",
      }),
    }),
  });
  assert.equal(replyRes.status, 200);

  const pubAfterReply = await (
    await getComments({ env, request: new Request("https://nai-world.pages.dev/api/comments") })
  ).json();
  assert.equal(
    pubAfterReply.comments[0].authorReply?.text,
    "感谢你的留言，我想知道奶蛇吃肉彩蛋具体哪里不好玩，我可以怎么改进？"
  );

  // Old nickname-only records stay in the admin archive.
  await env.STATS_KV.put("author_inbox_v1:legacy-name", JSON.stringify({targetName:"哈哈",message:"老信"}));
  const rejected = await postAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Password": "secret-admin-password" },
      body: JSON.stringify({
        action: "send_author_message",
        targetName: "哈哈",
        message: "感谢你的留言，我想知道奶蛇吃肉彩蛋具体哪里不好玩？",
      }),
    }),
  });
  assert.equal(rejected.status, 400);
  await postAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Password": "secret-admin-password" },
      body: JSON.stringify({
        action: "send_author_message",
        targetDeviceId: "d_haha88",
        targetName: "哈哈",
        message: "专属设备追问测试",
      }),
    }),
  });

  // A single unreadable message must neither break other deliveries nor cache the incomplete list.
  env.STATS_KV = { ...env.STATS_KV };
  const readLetter = env.STATS_KV.get;
  env.STATS_KV.get = async (key, type) => {
    if (key.endsWith("legacy-name")) throw new Error("temporary read error");
    return readLetter.call(env.STATS_KV, key, type);
  };
  const partial = await getInbox({env, request:new Request("https://nai-world.pages.dev/api/inbox?deviceId=d_haha88")});
  assert.equal((await partial.json()).messages.length, 1);
  env.STATS_KV.get = readLetter;

  // Unrelated player gets nothing
  const inboxNone = await (
    await getInbox({
      env,
      request: new Request("https://nai-world.pages.dev/api/inbox?deviceId=d_other99&name=哈哈"),
    })
  ).json();
  assert.equal(inboxNone.messages.length, 0);

  const list = env.STATS_KV.list;
  env.STATS_KV.list = () => assert.fail("热缓存不应重复列出信箱");
  // Only the device-targeted letter is delivered, even if the nickname changes.
  const inboxHaha = await (
    await getInbox({
      env,
      request: new Request("https://nai-world.pages.dev/api/inbox?deviceId=d_haha88&name=改名了"),
    })
  ).json();
  assert.equal(inboxHaha.messages.length, 1);
  assert.equal(inboxHaha.messages[0].targetDeviceId, undefined);
  assert.equal(inboxHaha.messages[0].message, "专属设备追问测试");
  const hahaLetterId = inboxHaha.messages[0].id;

  // "哈哈" replies directly back to author
  const hahaReply = await postInbox({
    env,
    request: new Request("https://nai-world.pages.dev/api/inbox", {
      method: "POST",
      body: JSON.stringify({
        action: "reply",
        id: hahaLetterId,
        deviceId: "d_haha88",
        name: "哈哈",
        text: "我觉得速度再慢一点点或者加个提示会更好",
      }),
    }),
  });
  assert.equal(hahaReply.status, 200);

  // Re-fetching inbox after reply hides the answered letter
  const inboxAfterReply = await (
    await getInbox({
      env,
      request: new Request("https://nai-world.pages.dev/api/inbox?deviceId=d_haha88&name=哈哈"),
    })
  ).json();
  assert.equal(inboxAfterReply.messages.length, 0);

  env.STATS_KV.list = list;
  // Admin sees the reply inside authorMessages and can delete public reply or inbox message cleanly
  const adminSnap = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "secret-admin-password" },
      }),
    })
  ).json();
  const repliedItem = adminSnap.authorMessages.find((m) => m.id === hahaLetterId);
  assert.equal(repliedItem.reply?.text, "我觉得速度再慢一点点或者加个提示会更好");
  assert.equal(adminSnap.authorMessages.length, 2);

  await postAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Password": "secret-admin-password" },
      body: JSON.stringify({ action: "delete_author_message", id: hahaLetterId }),
    }),
  });
  await postAdmin({
    env,
    request: new Request("https://nai-world.pages.dev/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Password": "secret-admin-password" },
      body: JSON.stringify({ action: "delete_public_comment_reply", id: "legacy_haha_1" }),
    }),
  });

  const adminFinal = await (
    await getAdmin({
      env,
      request: new Request("https://nai-world.pages.dev/api/admin", {
        headers: { "X-Admin-Password": "secret-admin-password" },
      }),
    })
  ).json();
  assert.equal(adminFinal.authorMessages.length, 1);
  assert.equal(adminFinal.comments[0].authorReply, undefined);
});
