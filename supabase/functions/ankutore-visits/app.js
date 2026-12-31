// 利用人数。名前もグループも残さず、ログインIDは元に戻せない形（ハッシュ）にして数える
export const ORIGIN = "https://pushups-forever.github.io";
// 利用人数ページの合言葉（ランダムな192ビット）のSHA-256。合言葉そのものはリポジトリに置かない
export const OWNER_HASH = "128560ddabb1366e491214da7f65022a40a687db0f2a1626c736374889006431";

const cors = { "access-control-allow-origin": ORIGIN, vary: "origin", "cache-control": "no-store" };
const json = (body, status = 200) => Response.json(body, { status, headers: cors });
const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");

/** verify(token) はログインIDを返す。rpc(name, args) はデータベースの関数を呼ぶ。 */
export function createApp({ verify, rpc, ownerHash = OWNER_HASH }) {
  return async req => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "authorization", "access-control-max-age": "86400" } });
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    try {
      if (req.method === "POST") {
        let uid;
        try { uid = await verify(token); } catch { return json({ error: "login required" }, 401); }
        await rpc("ankutore_visit", { p_who: (await sha256("visit:" + uid)).slice(0, 32) });
        return json({ ok: true });
      }
      if (req.method !== "GET") return json({ error: "not found" }, 404);
      if (await sha256(token) !== ownerHash) return json({ error: "owner only" }, 403);
      return json(await rpc("ankutore_stats", {}));
    } catch (e) {
      console.error(e);
      return json({ error: "server error" }, 500);
    }
  };
}
