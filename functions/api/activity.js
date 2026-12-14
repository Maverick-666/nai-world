import { jsonResponse } from "./_shared.js";
import { playerScope } from "./player.js";

const DAY = 86400000;
const shanghaiDay = now => Math.floor((now + 8 * 3600000) / DAY);
const dateOf = day => new Date(day * DAY).toISOString().slice(0,10);
const prefix = request => "activity_v1:" + playerScope(request) + ":";

export async function onRequestPost({ request, env }) {
  const { deviceId, kind } = await request.json().catch(() => null) || {};
  if (typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId) ||
      !["open","scene","game","quest"].includes(kind)) return jsonResponse({ error:"invalid_event" },400);
  if (!env.STATS_DB) return jsonResponse({ error:"storage_unavailable" },503);
  const now = Date.now();
  const date = dateOf(shanghaiDay(now));
  // 同日只保留首个有效玩法。重复打开和迟到的请求都不能冲掉玩法。
  await env.STATS_DB.prepare(`
    INSERT INTO kv_json (key,value,updated_at) VALUES (?,?,?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
    WHERE kv_json.value='"open"' AND excluded.value!='"open"'
  `).bind(prefix(request) + date + ":" + deviceId, JSON.stringify(kind), shanghaiDay(now)*DAY - 8*3600000).run();
  return jsonResponse({ok:true,date});
}

export async function readActivity(db,request) {
  if (!db) return null;
  const today = shanghaiDay(Date.now());
  const start = prefix(request);
  // RANGE 按自然日而非记录条数查找回访，跳过几天再回来不会被算成次日。
  const {results} = await db.prepare(`
    WITH daily AS (
      SELECT substr(k.key,?,10) dt, substr(k.key,?) id, json_extract(k.value,'$') kind,
        k.value!='"open"' played
      FROM kv_json k WHERE k.key>=? AND k.key<?
    ), visits AS (
      SELECT daily.*, date(nullif(p.created_at,0)/1000,'unixepoch','+8 hours') registered,
        max(played) OVER (w RANGE BETWEEN 1 FOLLOWING AND 1 FOLLOWING) d1,
        max(played) OVER (w RANGE BETWEEN 3 FOLLOWING AND 3 FOLLOWING) d3,
        max(played) OVER (w RANGE BETWEEN 7 FOLLOWING AND 7 FOLLOWING) d7,
        max(played) OVER (w RANGE BETWEEN 1 FOLLOWING AND 3 FOLLOWING) back
      FROM daily LEFT JOIN players p ON p.scope=? AND p.device_id=daily.id
      WINDOW w AS (PARTITION BY id ORDER BY julianday(dt))
    )
    SELECT dt, CASE WHEN registered=dt THEN 'newGroup' WHEN registered<dt THEN 'oldGroup' ELSE 'unknown' END segment,
      count(*) opened, sum(played) played, sum(kind='scene') scene, sum(kind='game') game, sum(kind='quest') quest,
      sum(played AND coalesce(d1,0)) d1, sum(played AND coalesce(d3,0)) d3, sum(played AND coalesce(d7,0)) d7,
      sum(played AND coalesce(back,0)) within3, sum(played AND coalesce(back=0,0)) openOnly3
    FROM visits GROUP BY dt,segment ORDER BY dt DESC
  `).bind(start.length+1,start.length+12,start+dateOf(today-29),start+dateOf(today+1),playerScope(request)).all();

  const days = new Map();
  for (const {dt,segment,...counts} of results) {
    if (!days.has(dt)) days.set(dt,{date:dt,today:dt===dateOf(today),fresh:0,returning:0});
    const row = days.get(dt);
    if (segment==="newGroup") row.fresh = counts.opened;
    if (segment==="oldGroup") row.returning = counts.opened;
    row[segment] = counts;
    for (const [key,n] of Object.entries(counts)) row[key] = (row[key] || 0) + n;
  }
  for (const row of days.values()) {
    const age = today - Date.parse(row.date)/DAY;
    for (const group of [row,row.newGroup,row.oldGroup,row.unknown].filter(Boolean)) {
      for (const [key,n] of Object.entries({d1:1,d3:3,d7:7,within3:3,openOnly3:3})) {
        if (!group.played || age<=n) group[key] = null;
      }
    }
  }
  return [...days.values()];
}
