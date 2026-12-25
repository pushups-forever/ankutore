import { createRemoteJWKSet, jwtVerify } from "jose";
import { PROJECT } from "./app.mjs";

const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function verify(token) {
  const { payload } = await jwtVerify(token, jwks, { issuer: "https://securetoken.google.com/" + PROJECT, audience: PROJECT, algorithms: ["RS256"] });
  if (!payload.sub || !/^[A-Za-z0-9_-]{1,128}$/.test(payload.sub)) throw new Error("bad uid");
  return payload.sub;
}

const value = v => "stringValue" in v ? v.stringValue : "integerValue" in v ? Number(v.integerValue) : "doubleValue" in v ? v.doubleValue : "booleanValue" in v ? v.booleanValue : null;

// 本人のトークンで読むので、Firestoreのルールがそのまま効く
export async function docs(token, paths) {
  const root = `projects/${PROJECT}/databases/(default)/documents`;
  const r = await fetch(`https://firestore.googleapis.com/v1/${root}:batchGet`, {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ documents: paths.map(p => `${root}/${p}`), mask: { fieldPaths: ["name", "uid", "t", "a", "to", "ts"] } }),
  });
  if (!r.ok) throw Object.assign(new Error("firestore " + r.status), { status: r.status });
  const out = Object.fromEntries(paths.map(p => [p, null]));
  for (const { found } of await r.json()) if (found) out[found.name.slice(root.length + 1)] = Object.fromEntries(Object.entries(found.fields || {}).map(([k, v]) => [k, value(v)]));
  return out;
}
