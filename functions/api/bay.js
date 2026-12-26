import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { playerScope } from "./player.js";
import { APP_VERSION, acceptsTelemetry } from "../../js/release.js";

const eggActions = ["tap","squish","hand","rock","cry","comfort","lamp","oracle","feather","sneeze","wake","nestle","calm"];
const prefix = (request, egg, version = APP_VERSION) => `${egg ? "egg" : "bay"}_v1:${playerScope(request)}:${version}:`;
const devices = ["mobile","tablet","desktop"];
const families = {
  touch:"touch", sand:"sand", feed:"feed", coconut:"coconut", egg_home:"coconut",
  jar:"jar", arch:"arch", pickup:"pearl", pearl:"pearl", ink:"ink", search:"ink",
  egg_hide:"ink", start:"start", again:"start", quit:"start", finish:"start",
};

export async function onRequestPost({request,env}) {
  const data = await request.json().catch(()=>null);
  const {deviceId,id,device,gl,ready,counts,seq,to,played} = data || {};
  const egg = data?.species === "egg";
  const invalid = () => jsonResponse({error:"invalid_visit"},400);
  if (!acceptsTelemetry(data?.version) || typeof deviceId !== "string" || !/^d_[a-z0-9]{6,32}$/.test(deviceId) ||
      typeof id !== "string" || !/^\d{1,10}(-\d{1,10}){3}$/.test(id) || !devices.includes(device) ||
      typeof gl !== "boolean" || typeof ready !== "boolean" || !Number.isSafeInteger(seq) || seq < 1 ||
      !counts || typeof counts !== "object" || Array.isArray(counts) ||
      (to !== undefined && (!ready || !SPECIES_IDS.includes(to) || to === "octopus")) ||
      (played !== undefined && (!to || played !== true))) return invalid();
  if (egg ? (!gl || !ready || to !== undefined || played !== undefined) : data.species !== undefined) return invalid();
  for (const [key,n] of Object.entries(counts)) {
    if (!gl || !ready || !(egg ? eggActions.includes(key) : Object.hasOwn(families,key)) || !Number.isInteger(n) || n < 1 || n > 10000) return invalid();
  }
  if ((counts.again && counts.again >= (counts.start || 0)) ||
      (counts.again || 0) > (counts.finish || 0) ||
      (counts.finish || 0) + (counts.quit || 0) > (counts.start || 0)) return invalid();
  if (!env.STATS_DB) return jsonResponse({error:"storage_unavailable"},503);
  // updated_at 固定为首次收到的时间，跨午夜的同一次访问不挪到次日。
  await env.STATS_DB.prepare(`
    INSERT INTO kv_json (key,value,updated_at) VALUES (?,?,?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value
    WHERE json_extract(excluded.value,'$.seq') > json_extract(kv_json.value,'$.seq')
  `).bind(prefix(request,egg,data.version)+deviceId+":"+id, JSON.stringify({device,gl,ready,counts,seq,to,played}), Date.now()).run();
  return jsonResponse({ok:true});
}

export async function readBay(db,request) {
  const egg = new URL(request.url).searchParams.has("egg");
  const base = prefix(request,egg);
  const filter = new URL(request.url).searchParams.get("device");
  const since = Date.now()-7*86400000;
  const {results} = await db.prepare(`
    SELECT key,value,updated_at FROM kv_json WHERE key>=? AND key<? AND updated_at>=?
    AND (?='' OR json_extract(value,'$.device')=?)
  `).bind(base,base+"~",since,filter || "",filter || "").all();
  const events = new Map();
  let first = null;
  for (const row of results) {
    const browser = row.key.slice(base.length).split(":")[0];
    const {gl,ready,counts,to,played} = JSON.parse(row.value);
    first = Math.min(first ?? row.updated_at,row.updated_at);
    function add(key,n=1) {
      if (!events.has(key)) events.set(key,{count:0,browsers:new Set()});
      const item = events.get(key);
      if (egg && item.browsers.has(browser)) {
        item.repeat ??= new Set();
        item.repeat.add(browser);
      }
      item.count += n;
      item.browsers.add(browser);
    }
    if (egg) {
      add("ready");
      if (Object.keys(counts).length) add("active");
      for (const [key,n] of Object.entries(counts)) add(key,n);
      continue;
    }
    add("probe");
    if (!gl) add("fallback");
    if (ready) add("ready");
    if (gl && ready) add("interactive");
    if (to) {
      add("switch");
      add("to_"+to);
      if (played) { add("played"); add("play_"+to); }
    }
    const types = Object.keys(counts);
    if (types.length) add("active");
    if (new Set(types.map(k=>families[k])).size >= 2) add("second");
    for (const key of types) add(key,counts[key]);
    if (counts.start > 1) add("repeat",counts.start-1);
  }
  const stats = {};
  for (const [k,v] of events) stats[k] = {count:v.count,browsers:v.browsers.size,repeat:v.repeat?.size};
  return {first,stats};
}
