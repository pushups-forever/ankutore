import { createRemoteJWKSet, jwtVerify } from "npm:jose@6";
import { createApp } from "./app.js";

const PROJECT = "memorization-training";
const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!).default;

async function verify(token: string) {
  const { payload } = await jwtVerify(token, jwks, { issuer: "https://securetoken.google.com/" + PROJECT, audience: PROJECT, algorithms: ["RS256"] });
  if (!payload.sub) throw new Error("bad uid");
  return payload.sub;
}

async function rpc(name: string, args: unknown) {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json", ...(key.startsWith("eyJ") ? { authorization: "Bearer " + key } : {}) },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${name} ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

Deno.serve(createApp({ verify, rpc }));
