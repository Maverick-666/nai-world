const LANES = [0.12, 0.31, 0.5, 0.69, 0.88];
const BASE_TRAVEL = 0.40;
const BASE_FALL = 1.28;
export const EGG_CATCH_RADIUS = 0.10;
export const GUEST_CATCH_RADIUS = 0.058;
const STANDARD_DROPS = ["egg", "egg", "guest", "egg", "egg"];
export const DROP_TYPES = {
  egg: { speed: 1, points: 1, light: 0 },
  faint: { speed: 1.25, points: 2, light: 0.28 },
  warm: { speed: 1.45, points: 3, light: 0.60 },
  bright: { speed: 1.7, points: 4, light: 1 },
  guest: { speed: 1, light: 0 },
};

export const LEVELS = [
  { target: 5, moveRate: 1, highestEgg: "egg", interval: 2.16, rate: 1, drops: STANDARD_DROPS },
  { target: 10, moveRate: 1.45, highestEgg: "egg", interval: 1.70, rate: 1.2, drops: STANDARD_DROPS },
  { target: 20, moveRate: 1.75, highestEgg: "faint", interval: 1.38, rate: 1.4, drops: ["egg", "faint", "guest", "egg", "faint"] },
  { target: 36, moveRate: 1.9, highestEgg: "warm", interval: 1.22, rate: 1.55, drops: ["egg", "faint", "warm", "guest", "faint", "warm"] },
  { target: 60, moveRate: 2.0, highestEgg: "bright", interval: 1.08, rate: 1.75, drops: ["egg", "faint", "warm", "guest", "faint", "bright", "warm", "bright"] },
];
export const LAST_LEVEL = LEVELS.length;
const TIME_LIMIT = 60;
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function levelStart(game, level) {
  if (typeof game.level === "number" && level > game.level) {
    game.caughtGuestBeforeLevel = Boolean(game.caughtGuest);
  } else if (typeof game.level === "number" && level === game.level) {
    game.caughtGuest = Boolean(game.caughtGuestBeforeLevel);
  } else if (level === 1 && game.level == null) {
    game.caughtGuest = false;
    game.caughtGuestBeforeLevel = false;
  }
  game.phase = "prep";
  game.level = level;
  game.score = 0;
  game.target = LEVELS[level - 1].target;
  game.serial = 0;
  game.combo = 0;
  game.missedEgg = false;
  game.clock = 1.4;
  game.remaining = TIME_LIMIT;
  game.timedOut = false;
  game.items = [];
  game.flight = null;
  game.feedback = null;
  game.basket = game.henX = LANES[2];
  game.lane = 2;
  game.dragging = false;
}

export function newCatch() {
  const game = { caughtGuest: false, caughtGuestBeforeLevel: false };
  levelStart(game, 1);
  return game;
}

export function placeBasket(game, x) {
  if (game.phase === "prep" || game.phase === "playing") {
    game.basket = clamp(x, LANES[0], LANES[LANES.length - 1]);
  }
}

export function stepBasket(game, direction) {
  if (!direction) return;
  const x = direction < 0
    ? Math.max(LANES[0], ...LANES.filter((lane) => lane < game.basket - 0.001))
    : Math.min(LANES[LANES.length - 1], ...LANES.filter((lane) => lane > game.basket + 0.001));
  placeBasket(game, x);
}

export function dropProgress(item) {
  return clamp(item.elapsed / item.fall, 0, 1);
}

export function advanceCatch(game, dt, elapsed = dt) {
  if (game.feedback && (game.feedback.time -= dt) <= 0) game.feedback = null;
  if (game.phase === "prep") {
    if ((game.clock -= dt) <= 0) {
      game.phase = "playing";
      game.clock = 0;
    }
    return;
  }
  if (game.phase !== "playing") return;
  game.remaining = Math.max(0, game.remaining - elapsed);
  if (game.remaining === 0) {
    game.phase = "failed";
    game.timedOut = true;
    game.dragging = false;
    game.items = [];
    game.flight = null;
    return;
  }

  const level = LEVELS[game.level - 1];
  const travel = BASE_TRAVEL / level.moveRate;
  for (const item of game.items) item.elapsed += dt;

  if (game.flight) {
    const flight = game.flight;
    const t = Math.min(1, (flight.elapsed += dt) / travel);
    game.henX = flight.from + (flight.to - flight.from) * (t * t * (3 - 2 * t));
    if (t === 1) {
      const serial = game.serial++;
      const kind = level.drops[serial % level.drops.length];
      const penalty = DROP_TYPES[level.highestEgg].points;
      const type = DROP_TYPES[kind];
      const points = kind === "guest" ? -penalty : type.points;
      game.items.push({ kind, x: flight.to, serial, elapsed: 0, fall: BASE_FALL / type.speed, points });
      game.flight = null;
      game.clock = level.interval - travel;
    }
  } else if ((game.clock -= dt) <= 0) {
    const choices = LANES.filter((_, i) => i !== game.lane && Math.abs(i - game.lane) <= 2);
    const to = choices[Math.floor(Math.random() * choices.length)];
    game.lane = LANES.indexOf(to);
    game.flight = { from: game.henX, to, elapsed: 0 };
  }

  const landed = game.items[0];
  if (!landed || dropProgress(landed) < 1) return;
  game.items.shift();

  const { points } = landed;
  const catchRadius = points > 0 ? EGG_CATCH_RADIUS : GUEST_CATCH_RADIUS;
  const caught = Math.abs(game.basket - landed.x) <= catchRadius;
  if (caught) {
    game.score = Math.max(0, game.score + points);
    game.combo = points > 0 ? game.combo + 1 : 0;
    if (points < 0) game.caughtGuest = true;
  } else if (points > 0) {
    game.combo = 0;
    game.missedEgg = true;
  }

  const text = caught ? (points > 0 ? `+${points}` : `−${-points}`) : (points > 0 ? "落空" : "");
  if (text) game.feedback = { x: landed.x, time: 0.52, text };
  if (game.score >= game.target) {
    game.flight = null;
    game.items = [];
    game.phase = game.level === LAST_LEVEL ? "complete" : "cleared";
    game.dragging = false;
  }
  return caught ? landed.kind : undefined;
}
