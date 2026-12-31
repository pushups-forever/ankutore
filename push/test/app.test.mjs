import { test } from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { createApp, validSub } from "../lib/app.mjs";

const G = "ABCDE23456", NOW = 1_800_000_000_000;
const sub = n => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + n, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } });

function setup() {
  const db = {
    [`classes/${G}`]: { name: "3-A" },
    [`classes/${G}/members/taro`]: { name: "たろう" }, [`classes/${G}/members/hana`]: { name: "はな" }, [`classes/${G}/members/ken`]: { name: "けん" },
    [`classes/${G}/chat/c1`]: { uid: "taro", t: "あしたテストだよ", ts: NOW - 1000 },
    [`classes/${G}/chat/old`]: { uid: "taro", t: "昔", ts: NOW - 3600_000 },
    [`classes/${G}/feed/f1`]: { uid: "taro", t: "share", a: "日本史", to: null, ts: NOW - 1000 },
    [`classes/${G}/feed/f2`]: { uid: "taro", t: "streak", a: "7", to: null, ts: NOW - 1000 },
  };
  const blobs = new Map(), sent = [], gone = new Set();
  const store = {
    setJSON: async (k, v) => { blobs.set(k, structuredClone(v)); return { modified: true }; },
    get: async k => blobs.get(k) ?? null, delete: async k => void blobs.delete(k),
    list: async ({ prefix }) => ({ blobs: [...blobs.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }),
  };
  const seen = new Set();
  const marks = { setJSON: async k => { const modified = !seen.has(k); seen.add(k); return { modified }; } };
  const clock = { t: NOW }, seenBy = new Map();
  const visits = { setJSON: async k => void seenBy.set(k, 1), list: async ({ prefix }) => ({ blobs: [...seenBy.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }) };
  const app = createApp({
    store, marks, visits, ownerHash: createHash("sha256").update("secret").digest("hex"), now: () => clock.t, publicKey: async () => "PUB",
    verify: async t => { if (!t.startsWith("ok-")) throw new Error("bad"); return t.slice(3); },
    docs: async (t, paths) => {
      const uid = t.slice(3), out = {};
      for (const p of paths) { if (!db[`${p.split("/").slice(0, 2).join("/")}/members/${uid}`]) throw Object.assign(new Error("denied"), { status: 403 }); out[p] = db[p] ?? null; }
      return out;
    },
    push: async (s, payload) => { if (gone.has(s.endpoint)) return { status: 410 }; sent.push({ to: s.endpoint.split("/").pop(), ...JSON.parse(payload) }); return { status: 201 }; },
  });
  const call = (path, uid, body) => app(new Request("https://x.test" + path, { method: "POST", headers: uid ? { authorization: "Bearer ok-" + uid } : {}, body: JSON.stringify(body) }));
  return { clock, seenBy, db, blobs, sent, gone, app, call };
}
const reg = (s, uid, o = {}) => s.call("/subscribe", uid, { sub: sub(uid), groups: [G], ...o });

test("chat reaches other members, not the sender, once", async () => {
  const s = setup();
  for (const u of ["taro", "hana", "ken"]) assert.equal((await reg(s, u)).status, 200);
  assert.deepEqual(await (await s.call("/send", "taro", { g: G, kind: "chat", id: "c1" })).json(), { ok: true, sent: 2 });
  assert.deepEqual(s.sent.map(x => x.to).sort(), ["hana", "ken"]);
  assert.equal(s.sent[0].title, "💬 3-A");
  assert.equal(s.sent[0].body, "たろう：あしたテストだよ");
  assert.equal((await (await s.call("/send", "taro", { g: G, kind: "chat", id: "c1" })).json()).duplicate, true);
  assert.equal(s.sent.length, 2);
});

test("settings: hidden body, chat off, share text", async () => {
  const s = setup();
  await reg(s, "hana", { body: false }); await reg(s, "ken", { chat: false });
  await s.call("/send", "taro", { g: G, kind: "chat", id: "c1" });
  assert.equal(s.sent.length, 1);
  assert.ok(!JSON.stringify(s.sent).includes("テスト") && !JSON.stringify(s.sent).includes("たろう"));
  await s.call("/send", "taro", { g: G, kind: "share", id: "f1" });
  assert.equal(s.sent.find(x => x.to === "ken").body, "たろうさんが「日本史」をシェアしました");
  assert.ok(!s.sent.find(x => x.to === "hana" && x.kind === "share").body.includes("日本史"));
});

test("strangers and forged posts are refused", async () => {
  const s = setup();
  await reg(s, "hana");
  const st = async (u, b) => (await s.call("/send", u, b)).status;
  assert.equal(await st(null, { g: G, kind: "chat", id: "c1" }), 401);
  assert.equal(await st("mallory", { g: G, kind: "chat", id: "c1" }), 403);
  assert.equal(await st("ken", { g: G, kind: "chat", id: "c1" }), 403);
  assert.equal(await st("taro", { g: G, kind: "chat", id: "old" }), 409);
  assert.equal(await st("taro", { g: G, kind: "share", id: "f2" }), 403);
  assert.equal(await st("taro", { g: G, kind: "chat", id: "../../x" }), 400);
  assert.equal(await st("taro", { g: "sent", kind: "chat", id: "c1" }), 403);
  assert.equal(s.sent.length, 0);
  assert.deepEqual((await (await s.call("/subscribe", "mallory", { sub: sub("m"), groups: [G] })).json()).groups, []);
});

test("former members and dead devices are dropped", async () => {
  const s = setup();
  await reg(s, "hana"); await reg(s, "ken");
  delete s.db[`classes/${G}/members/hana`]; s.gone.add(sub("ken").endpoint);
  await s.call("/send", "taro", { g: G, kind: "chat", id: "c1" });
  assert.equal(s.sent.length, 0);
  assert.deepEqual([...s.blobs.keys()], []);
});

test("unsubscribe, key, CORS, endpoint allowlist", async () => {
  const s = setup();
  await reg(s, "hana");
  await s.call("/unsubscribe", "hana", { endpoint: sub("hana").endpoint, groups: [G] });
  assert.equal([...s.blobs.keys()].length, 0);
  assert.deepEqual(await (await s.app(new Request("https://x.test/key"))).json(), { key: "PUB" });
  assert.equal((await s.app(new Request("https://x.test/send", { method: "OPTIONS" }))).status, 204);
  const k = sub("x").keys;
  for (const e of ["https://evil.example/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.example/", "https://fcm.googleapis.com:8443/", "https://evilpush.apple.com/x"]) assert.equal(validSub({ endpoint: e, keys: k }), null, e);
  for (const e of ["https://web.push.apple.com/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-par02p.notify.windows.com/w/?token=x"]) assert.ok(validSub({ endpoint: e, keys: k }), e);
});

test("visits: unique per device, anonymous, owner only", async () => {
  const s = setup(), DAY = 86400000;
  const stats = key => s.app(new Request("https://x.test/stats", { headers: key ? { authorization: "Bearer " + key } : {} }));
  assert.equal((await s.call("/visit", null, {})).status, 401);
  for (const u of ["taro", "taro", "hana"]) assert.equal((await s.call("/visit", u, {})).status, 200);
  s.clock.t += 8 * DAY; await s.call("/visit", "taro", {});
  s.clock.t += DAY; await s.call("/visit", "ken", {});
  assert.ok(![...s.seenBy.keys()].some(k => /taro|hana|ken/.test(k)));
  for (const k of [null, "wrong", "ok-taro"]) assert.equal((await stats(k)).status, 403);
  const r = await (await stats("secret")).json();
  assert.deepEqual([r.total, r.today, r.week, r.month, r.days.length], [3, 1, 2, 3, 30]);
  assert.deepEqual([r.days.at(-1).n, r.days.at(-2).n, r.days.at(-10).n], [1, 1, 2]);
});
