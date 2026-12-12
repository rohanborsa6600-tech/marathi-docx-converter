import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import worker from "../worker/Worker.js";

const PROJECT = "marathi-docx-converter-12933";
const ORIGIN = "https://marathi-docx-web.rohanborsa6600.workers.dev";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");

function token(over = {}, key = privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "RS256", kid: "k1", typ: "JWT" });
  const body = b64({ aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: "uid-123", iat: now - 5, exp: now + 3600,
    email: "a@b.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, ...over });
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(key).toString("base64url");
  return `${head}.${body}.${sig}`;
}

async function post(body, env, upstream) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    if (String(u).includes("securetoken@system")) return new Response(JSON.stringify({ keys: [jwk] }));
    if (upstream) upstream.sent = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: true }));
  };
  try {
    const res = await worker.fetch(new Request("https://x.workers.dev/", { method: "POST", headers: { Origin: ORIGIN }, body: JSON.stringify(body) }), env);
    return { status: res.status, json: await res.json() };
  } finally { globalThis.fetch = realFetch; }
}
const ENV = { GAS_SHARED_SECRET: "s".repeat(20) };
const conv = (id_token) => ({ action: "convert_batch", direction: "u2s", items: ["आहे"], id_token });

test("valid Firebase token is accepted for conversion", async () => {
  const r = await post(conv(token()), ENV);
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
});

test("expired, wrong-project and forged tokens are rejected", async () => {
  assert.equal((await post(conv(token({ exp: Math.floor(Date.now() / 1000) - 10 })), ENV)).status, 401);
  assert.equal((await post(conv(token({ aud: "other-project" })), ENV)).status, 401);
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  assert.equal((await post(conv(token({}, other)), ENV)).status, 401);
});

test("identity comes from the token, not from the client", async () => {
  const up = {};
  const r = await post({ action: "my_files", id_token: token(), user_id: "U1001", firebase_uid: "victim-uid", pin_hash: "victim" }, ENV, up);
  assert.equal(r.status, 200);
  assert.equal(up.sent.firebase_uid, "uid-123");
  assert.equal(up.sent.pin_hash, "uid-123");
});

test("google_login needs Google provider and a verified email", async () => {
  assert.equal((await post({ action: "google_login", id_token: token({ firebase: { sign_in_provider: "password" } }) }, ENV)).status, 401);
  assert.equal((await post({ action: "google_login", id_token: token({ email_verified: false }) }, ENV)).status, 403);
  assert.equal((await post({ action: "google_login", id_token: token() }, ENV)).status, 200);
});
