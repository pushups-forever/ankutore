import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createApp, ORIGIN } from "../functions/ankutore-visits/app.js";

const calls = [];
const app = createApp({
  verify: async t => { if (!t.startsWith("ok-")) throw new Error("bad"); return t.slice(3); },
  rpc: async (name, args) => { calls.push([name, args]); return { total: 1 }; },
  ownerHash: createHash("sha256").update("secret").digest("hex"),
});
const call = (method, token) => app(new Request("https://x.test/", { method, headers: token ? { authorization: "Bearer " + token } : {} }));

test("visit: login required, id is hashed and stable", async () => {
  assert.equal((await call("POST")).status, 401);
  assert.equal(calls.length, 0);
  assert.equal((await call("POST", "ok-taro")).status, 200);
  await call("POST", "ok-taro"); await call("POST", "ok-hana");
  const who = calls.map(c => c[1].p_who);
  assert.match(who[0], /^[0-9a-f]{32}$/);
  assert.equal(who[0], who[1]); assert.notEqual(who[0], who[2]);
  assert.ok(!JSON.stringify(calls).includes("taro"));
});

test("stats: owner only, CORS", async () => {
  for (const t of [undefined, "wrong", "ok-taro"]) assert.equal((await call("GET", t)).status, 403);
  const r = await call("GET", "secret");
  assert.deepEqual(await r.json(), { total: 1 });
  assert.equal(r.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal((await call("OPTIONS")).status, 204);
  assert.equal((await call("DELETE", "secret")).status, 404);
});
