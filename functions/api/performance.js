import { acceptsTelemetry } from "../../js/release.js";
import { SPECIES_IDS, jsonResponse } from "./_shared.js";
import { incrementCounter } from "./_d1.js";
import { playerScope } from "./player.js";

const prefix = request => "performance_v1:" + playerScope(request) + ":";
const day = offset => new Date(Date.now() + 8*3600000 + offset*86400000).toISOString().slice(0,10);

export async function onRequestPost({request, env}) {
  const {version, device, species, phase, bucket} = await request.json().catch(()=>null) || {};
  const moduleIssue = phase === "module" && ["error","waiting"].includes(bucket);
  const frame = phase === "frame";
  const validBucket = frame ? ["smooth","occasional","frequent"].includes(bucket) :
    phase === "crabLoad" ? species === "crab" && ["pageSlow","pageError","beachSlow","beachError","classic"].includes(bucket) :
    phase === "audio" ? ["fast","delayed","slow","timeout","error"].includes(bucket) :
    ["module","scene","enter","switch","retry","feedback"].includes(phase) &&
      (["lt3","lt10","lt30","lt60","ge60"].includes(bucket) || moduleIssue ||
       (["enter","switch","retry"].includes(phase) && ["error","interrupted","waiting"].includes(bucket)));
  const validScene = moduleIssue ? species === "unknown" :
    SPECIES_IDS.includes(species) || (frame && ["yard","race"].includes(species));
  if (!acceptsTelemetry(version) || !["mobile","tablet","desktop"].includes(device) ||
      !validScene || !validBucket) {
    return jsonResponse({error:"invalid_event"},400);
  }
  if (!env.STATS_DB) return jsonResponse({error:"storage_unavailable"},503);
  await incrementCounter(env, prefix(request) + [day(0),version,device,species,phase,bucket].join(":"));
  return jsonResponse({ok:true});
}

export async function readPerformance(db, request) {
  const key = prefix(request);
  const {results} = await db.prepare(
    "SELECT substr(key,?) AS groupKey, sum(value) AS n FROM counters WHERE key>=? AND key<? GROUP BY groupKey"
  ).bind(key.length + 12, key + day(-6), key + day(1)).all();
  return results.map(({groupKey,n}) => {
    const [version,device,species,phase,bucket] = groupKey.split(":");
    return {version,device,species,phase,bucket,n};
  });
}
