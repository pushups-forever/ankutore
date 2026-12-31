import { createHash, timingSafeEqual } from "node:crypto";

export const PROJECT = "memorization-training";
export const ORIGIN = "https://pushups-forever.github.io";
// 利用人数ページの合言葉（ランダムな192ビット）のSHA-256。合言葉そのものはリポジトリに置かない
export const OWNER_HASH = "128560ddabb1366e491214da7f65022a40a687db0f2a1626c736374889006431";
const MAX_AGE = 10 * 60 * 1000;
const MAX_GROUPS = 30;
const GROUP = /^[A-Za-z0-9_-]{4,64}$/;
const DOC_ID = /^[A-Za-z0-9_-]{1,128}$/;
// 通知の宛先は、ブラウザ各社の配信サーバーだけに限る
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const cors = { "access-control-allow-origin": ORIGIN, vary: "origin" };
const json = (body, status = 200) => Response.json(body, { status, headers: { ...cors, "cache-control": "no-store" } });

const sha256 = s => createHash("sha256").update(s).digest();
const DAY = 86400000;
// 日本時間の日付
export const jstDay = t => new Date(t + 9 * 3600000).toISOString().slice(0, 10);

export const endpointId = endpoint => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

export function validSub(s) {
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== "https:" || u.port || u.username || s.endpoint.length > 1000 || !PUSH_HOSTS.some(r => r.test(u.hostname))) return null;
    const { p256dh, auth } = s.keys;
    if (!/^[\w-]{80,100}=*$/.test(p256dh) || !/^[\w-]{20,30}=*$/.test(auth)) return null;
    return { endpoint: s.endpoint, keys: { p256dh, auth } };
  } catch { return null; }
}

const cut = (s, n) => { const a = [...String(s ?? "")]; return a.length > n ? a.slice(0, n).join("") + "…" : a.join(""); };

export function message(kind, id, group, groupName, name, doc, showBody) {
  const base = { g: group, kind, tag: kind + "-" + id };
  if (kind === "chat") return { ...base, title: "💬 " + groupName, body: showBody ? `${name}：${cut(doc.t, 200)}` : "新しいメッセージがあります" };
  return { ...base, title: "📚 " + groupName, body: showBody ? `${name}さんが「${cut(doc.a, 60)}」をシェアしました` : "新しい教材がシェアされました" };
}

/**
 * verify(token) は uid を返す。docs(token, paths) は Firestore の文書を本人の権限で読み、
 * path → データ（なければ null）を返す。push(sub, payload, options) は { status } を返す。
 */
export function createApp({ verify, docs, store, marks, push, publicKey, visits, ownerHash = OWNER_HASH, now = Date.now }) {
  async function auth(req) {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    if (!token) throw new HttpError(401, "login required");
    let uid;
    try { uid = await verify(token); } catch { throw new HttpError(401, "login required"); }
    return { uid, token };
  }
  async function body(req) {
    const text = await req.text();
    if (text.length > 8000) throw new HttpError(413, "too large");
    try { const v = JSON.parse(text); if (v && typeof v === "object") return v; } catch {}
    throw new HttpError(400, "bad json");
  }
  const groupList = v => {
    if (!Array.isArray(v) || v.length > MAX_GROUPS || !v.every(g => typeof g === "string" && GROUP.test(g))) throw new HttpError(400, "bad groups");
    return [...new Set(v)];
  };

  async function subscribe(req) {
    const { uid, token } = await auth(req), b = await body(req), sub = validSub(b.sub), groups = groupList(b.groups);
    if (!sub) throw new HttpError(400, "bad subscription");
    const rec = { sub, chat: b.chat !== false, share: b.share !== false, body: b.body !== false }, id = endpointId(sub.endpoint);
    const joined = (await Promise.all(groups.map(async g => {
      const path = `classes/${g}/members/${uid}`;
      const found = await docs(token, [path]).catch(e => { if (e.status === 403) return {}; throw e; });
      if (!found[path]) return null;
      await store.setJSON(`${g}/${uid}/${id}`, rec);
      return g;
    }))).filter(Boolean);
    return json({ ok: true, groups: joined });
  }

  async function unsubscribe(req) {
    const { uid } = await auth(req), b = await body(req), groups = groupList(b.groups);
    if (typeof b.endpoint !== "string") throw new HttpError(400, "bad endpoint");
    await Promise.all(groups.map(g => store.delete(`${g}/${uid}/${endpointId(b.endpoint)}`)));
    return json({ ok: true });
  }

  async function send(req) {
    const { uid, token } = await auth(req), { g, kind, id } = await body(req);
    if (typeof g !== "string" || !GROUP.test(g) || typeof id !== "string" || !DOC_ID.test(id) || !["chat", "share"].includes(kind)) throw new HttpError(400, "bad request");
    const base = `classes/${g}`, me = `${base}/members/${uid}`, src = `${base}/${kind === "chat" ? "chat" : "feed"}/${id}`;
    let found;
    try { found = await docs(token, [base, me, src]); } catch (e) { throw e.status === 403 ? new HttpError(403, "not a member") : e; }
    const doc = found[src];
    if (!found[me]) throw new HttpError(403, "not a member");
    if (!doc || doc.uid !== uid || (kind === "share" && (doc.t !== "share" || doc.to))) throw new HttpError(403, "not your post");
    if (!(Math.abs(now() - doc.ts) < MAX_AGE)) throw new HttpError(409, "too old");
    // 同じ投稿の通知は1回だけ
    const day = new Date(now()).toISOString().slice(0, 10);
    const first = await marks.setJSON(`${day}/${g}/${kind}/${id}`, 1, { onlyIfNew: true });
    if (first && first.modified === false) return json({ ok: true, sent: 0, duplicate: true });

    const keys = (await store.list({ prefix: g + "/" })).blobs.map(b => b.key).filter(k => k.split("/")[1] !== uid);
    if (!keys.length) return json({ ok: true, sent: 0 });
    // 抜けた人、外された人には送らない
    const uids = [...new Set(keys.map(k => k.split("/")[1]))], members = await docs(token, uids.map(u => `${base}/members/${u}`));
    const name = cut(found[me].name || "友達", 20), groupName = cut((found[base] || {}).name || "暗トレ", 20);
    let sent = 0;
    await Promise.all(keys.map(async key => {
      if (!members[`${base}/members/${key.split("/")[1]}`]) return store.delete(key);
      const rec = await store.get(key, { type: "json" });
      if (!rec || !rec[kind]) return;
      const r = await push(rec.sub, JSON.stringify(message(kind, id, g, groupName, name, doc, rec.body)), { TTL: 86400, urgency: kind === "chat" ? "high" : "normal" });
      if (r.status === 404 || r.status === 410) await store.delete(key);
      else if (r.status >= 200 && r.status < 300) sent++;
      else console.warn("push failed", r.status, new URL(rec.sub.endpoint).hostname);
    }));
    return json({ ok: true, sent });
  }

  // 利用人数。名前もグループも残さず、ログインIDは元に戻せない形（ハッシュ）にして数える
  async function visit(req) {
    const { uid } = await auth(req), who = sha256("visit:" + uid).toString("hex").slice(0, 32);
    await Promise.all([visits.setJSON("all/" + who, 1, { onlyIfNew: true }), visits.setJSON(`day/${jstDay(now())}/${who}`, 1, { onlyIfNew: true })]);
    return json({ ok: true });
  }

  async function stats(req) {
    const key = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    if (!timingSafeEqual(sha256(key), Buffer.from(ownerHash, "hex"))) throw new HttpError(403, "owner only");
    const [all, daily] = await Promise.all([visits.list({ prefix: "all/" }), visits.list({ prefix: "day/" })]);
    const byDay = new Map();
    for (const { key: k } of daily.blobs) { const [, d, who] = k.split("/"); if (!byDay.has(d)) byDay.set(d, new Set()); byDay.get(d).add(who); }
    const days = Array.from({ length: 30 }, (_, i) => jstDay(now() - (29 - i) * DAY));
    const unique = n => new Set(days.slice(-n).flatMap(d => [...(byDay.get(d) || [])])).size;
    return json({ total: all.blobs.length, today: unique(1), week: unique(7), month: unique(30), days: days.map(d => ({ d, n: byDay.get(d)?.size || 0 })) });
  }

  const routes = { "POST /subscribe": subscribe, "POST /unsubscribe": unsubscribe, "POST /send": send, "POST /visit": visit, "GET /stats": stats, "GET /key": async () => json({ key: await publicKey() }) };
  return async req => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400" } });
    const route = routes[req.method + " " + new URL(req.url).pathname];
    if (!route) return json({ error: "not found" }, 404);
    try { return await route(req); } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "server error" }, 500);
    }
  };
}
