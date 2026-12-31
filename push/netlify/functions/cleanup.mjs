import { getStore } from "@netlify/blobs";

async function clean(name, prefix, days) {
  const store = getStore({ name, consistency: "strong" });
  const limit = prefix + new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const { blobs } = await store.list({ prefix });
  const old = blobs.map(b => b.key).filter(k => k.slice(0, limit.length) < limit);
  for (let i = 0; i < old.length; i += 50) await Promise.all(old.slice(i, i + 50).map(k => store.delete(k)));
}

// 「送信ずみ」の印は2日、日ごとの利用の記録は40日たったら消す（合計の人数は残る）
export default async () => { await clean("sent", "", 2); await clean("visits", "day/", 40); };

export const config = { schedule: "0 18 * * *" }; // 日本時間の午前3時
