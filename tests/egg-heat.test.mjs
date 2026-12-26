import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestGet } from "../functions/api/admin.js";
import { onRequestPost } from "../functions/api/bay.js";
import { APP_VERSION } from "../js/release.js";

test("奶蛋玩法按访问去重，隔离设备、浅湾及生产环境，仅后台可读", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec(readFileSync(new URL("../migrations/0001_init.sql",import.meta.url),"utf8"));
  const env = {ADMIN_PASSWORD:"test-secret", STATS_DB:{prepare(sql) {
    const stm = db.prepare(sql);
    return {bind:(...args)=>({run:()=>stm.run(...args),all:()=>({results:stm.all(...args)})})};
  }}};
  const base = "https://preview.invalid";
  const post = (data,site=base)=>onRequestPost({env,request:new Request(site+"/api/bay",{method:"POST",body:JSON.stringify({
    version:APP_VERSION,species:"egg",device:"mobile",deviceId:"d_foo123",seq:2,id:"1-2-3-4",gl:true,ready:true,counts:{lamp:1},...data
  })})});
  const read = (query="egg",password=env.ADMIN_PASSWORD)=>onRequestGet({env,request:new Request(base+"/api/admin?"+query,{headers:{"X-Admin-Password":password}})});
  assert.equal((await read("egg","")).status,401);
  for(const counts of [{question:"秘密"},{name:1},{touch:1},{lamp:0},{hand:2.5},{tap:10001}]){
    assert.equal((await post({counts})).status,400);
  }
  assert.equal((await post({species:undefined,counts:{lamp:1}})).status,400);
  assert.equal((await post({species:undefined,counts:{touch:1}})).status,200);
  for (const seq of [8,2,8]) assert.equal((await post({seq,counts:{lamp:seq,oracle:1}})).status,200);
  await post({id:"1-2-3-5"});
  await post({deviceId:"d_bar123",device:"desktop"});
  await post({deviceId:"d_empty1",counts:{}});
  await post({deviceId:"d_prod12"},"https://nai-world.pages.dev");
  assert.equal((await post({version:"v5.2.0",deviceId:"d_older1"})).status,400);
  assert.equal((await post({version:"v5.1.3"})).status,400);
  const {stats} = await (await read()).json();
  assert.deepEqual(stats.lamp,{browsers:2,count:10,repeat:1});
  assert.equal(stats.ready.browsers,3);
  assert.equal(stats.active.browsers,2);
  assert.equal(stats.oracle.browsers,1);
  assert.equal(stats.touch,undefined);
  assert.equal((await (await read("egg&device=mobile")).json()).stats.lamp.count,9);
  const bay = await (await read("bay")).json();
  assert.equal(bay.stats.touch.count,1);
  assert.equal(bay.stats.lamp,undefined);
});
