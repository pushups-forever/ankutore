import { getStore } from "@netlify/blobs";

// 「送信ずみ」の印は、2日たったら消す
export default async () => {
  const store = getStore({ name: "sent", consistency: "strong" });
  const limit = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const { blobs } = await store.list();
  const old = blobs.map(b => b.key).filter(k => k.split("/")[0] < limit);
  for (let i = 0; i < old.length; i += 50) await Promise.all(old.slice(i, i + 50).map(k => store.delete(k)));
};

export const config = { schedule: "0 18 * * *" }; // 日本時間の午前3時
