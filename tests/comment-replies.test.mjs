import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import * as wall from "../functions/api/comments.js";
import * as admin from "../functions/api/admin.js";

function fixture() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  sql.exec(readFileSync(new URL("../migrations/0002_guestbook_replies.sql", import.meta.url), "utf8"));
  const kv = new Map([["guestbook_comments", JSON.stringify([
    {id:"old", text:"原留言", deviceId:"d_private", authorReply:{text:"旧回复"}},
    {id:"other", text:"另一条"}
  ])]]);
  const env = {
    ADMIN_PASSWORD:"fixture",
    STATS_KV:{
      get:async key=>kv.get(key), put:async (key,v)=>kv.set(key,v),
      list:async ()=>({keys:[],list_complete:true})
    },
    STATS_DB:{ prepare(query) {
      return { bind(...params) {
        const stmt = sql.prepare(query);
        return {
          all:async()=>({results:stmt.all(...params)}),
          run:async()=>({meta:stmt.run(...params)}),
          first:async()=>stmt.get(...params)
        };
      } };
    } }
  };
  return async (body,api=wall,auth=false) => {
    const request = new Request("https://nai-world.pages.dev/api/", {
      method:body?"POST":"GET",body:JSON.stringify(body),
      headers:auth?{"X-Admin-Password":"fixture"}:{}
    });
    const result = await (body?api.onRequestPost:api.onRequestGet)({env,request});
    return { status:result.status, ...await result.json() };
  };
}

test("public thread replies stay separate from posts and private mail", async () => {
  const call=fixture();
  const post={action:"reply",id:"old",author:"<访客>",text:"说得好",official:true,deviceId:"d_secret"};
  for (const text of ["","x","https://example.com"]) assert.equal((await call({...post,text})).status,400);
  assert.equal((await call({...post,id:"private"})).status,404);
  const added=await Promise.all([call(post),call({...post,text:"还有一条"})]);
  assert(added.every(r=>r.reply && !r.reply.official));
  const data=await call();
  assert.equal(data.comments.length,2);
  assert.equal(data.comments[0].replies.length,2);
  assert.equal(data.comments[0].replies[0].author,"访客");
  assert.equal(data.comments[0].authorReply.text,"旧回复");
  assert(!JSON.stringify(data).includes("deviceId"));
  assert.equal((await call({...post,id:added[0].reply.id})).status,404);
  assert.equal((await call({action:"like",id:"old"})).likes,1);
  assert.equal((await call()).comments[0].replies.length,2);
});

test("only admin can sign or remove a reply, deletion stays in the target thread",async()=>{
  const call=fixture();
  const note={action:"add_comment_reply",id:"old",text:"谢谢你"};
  assert.equal((await call(note,admin)).status,401);
  assert.equal((await call(note)).status,400);
  const first=await call({action:"reply",id:"old",text:"你好"});
  const res=await call(note,admin,true);
  assert.equal(res.status,200);
  const row=res.comments.find(c=>c.id==="old");
  assert.equal(row.replies.length,2);
  assert.equal(row.replies.find(r=>r.official).text,"谢谢你");
  const remove={action:"delete_comment_reply",id:"old",replyId:first.reply.id};
  assert.equal((await call(remove,admin)).status,401);
  await call({...remove,id:"other"},admin,true);
  assert.equal((await call()).comments[0].replies.length,2);
  await call(remove,admin,true);
  assert.equal((await call()).comments[0].replies.length,1);
  assert((await call()).comments[0].replies[0].official);
  await call({action:"delete_comment",id:"old"},admin,true);
  assert.deepEqual((await call()).comments.map(r=>r.id),["other"]);
});
