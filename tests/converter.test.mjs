// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/Worker.js";

const ENV = { GAS_SHARED_SECRET: "test-secret", CONVERT_OPEN: "1" };
const ORIGIN = "https://marathi-docx-web.rohanborsa6600.workers.dev";

async function call(body, env = ENV, headers = {}) {
  const res = await worker.fetch(
    new Request("https://x.workers.dev/", { method: "POST", headers: { Origin: ORIGIN, ...headers }, body: JSON.stringify(body) }),
    env
  );
  return { status: res.status, json: await res.json() };
}
const convert = async (direction, items, extra = {}) =>
  (await call({ action: "convert_batch", direction, items, dtpClean: true, ...extra })).json;

// Hard words: reph, conjuncts, short-i matra, chandra, anusvar, nukta-free common vocabulary.
const WORDS = ["मराठी","महाराष्ट्र","शासन","विद्यार्थी","कार्यालय","निर्णय","क्षेत्र","ज्ञान","द्वारे","प्रमाणपत्र",
  "धर्म","कर्तव्य","सूर्य","ऋषी","पुस्तक","पुस्तकांचे","हिंदुस्तान","शाळा","किंमत","संख्या","दिनांक","आणि","आहे",
  "त्यांनी","स्त्री","राष्ट्रीय","मुख्यमंत्री","अधिकारी","उपलब्ध","वर्ष","कर्मचारी","पर्यंत","ईश्वर","ऊर्जा","एकत्र",
  "ऐतिहासिक","ओळख","औषध","अंतर्गत","निर्देश","श्रीमती","ट्रक","डॉक्टर","ऑफिस","फुलांची","हृदय","सिंहासन","तत्त्व",
  "उद्दिष्ट","विज्ञान","प्रश्न","कृपया","रुपये","सूचना","पूर्ण","चित्रकला","बँक","नंतर","ज्यांना","लक्ष्मी"];

test("Unicode -> Shree -> Unicode returns the original word", async () => {
  const a = await convert("u2s", WORDS);
  const b = await convert("s2u", a.results);
  assert.equal(a.results.length, WORDS.length);
  const bad = WORDS.map((w, i) => [w, b.results[i]]).filter(([w, r]) => w !== r);
  assert.deepEqual(bad, []);
});

test("whole sentence round trip", async () => {
  const line = "महाराष्ट्र शासनाच्या निर्णयानुसार विद्यार्थ्यांना प्रमाणपत्र उपलब्ध आहे.";
  const a = await convert("u2s", [line]);
  const b = await convert("s2u", a.results);
  assert.equal(b.results[0], line);
});

test("colon after a Devanagari digit is not split (12:30)", async () => {
  const r = await convert("s2u", ["12:30"], { convertDigits: true });
  assert.equal(r.results[0], "१२:३०");
});

test("remote patch is applied to the output", async () => {
  const a = await convert("u2s", ["मराठी"]);
  const r = await convert("s2u", a.results, { remotePatches: [{ wrong: "मराठी", right: "मराठी!" }] });
  assert.equal(r.results[0], "मराठी!");
});

test("result count always matches item count (empty and blank lines)", async () => {
  const items = ["", "आहे", "   ", "शाळा", ""];
  const r = await convert("u2s", items);
  assert.equal(r.results.length, items.length);
});

test("conversion needs a sign-in when CONVERT_OPEN is off", async () => {
  const r = await call({ action: "convert_batch", direction: "u2s", items: ["आहे"] }, { GAS_SHARED_SECRET: "x" });
  assert.equal(r.status, 401);
});

test("unknown and admin actions never reach Apps Script", async () => {
  assert.equal((await call({ action: "admin_dashboard" })).status, 400);
  assert.equal((await call({ action: "admin_save_config" })).status, 400);
});

test("Worker refuses to proxy when the shared secret is missing", async () => {
  const r = await call({ action: "report_word", wrong_word: "x" }, {});
  assert.equal(r.status, 500);
});

test("proxied request carries only whitelisted fields and the secret", async () => {
  let sent = null;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init) => { sent = JSON.parse(init.body); return new Response("{\"ok\":true}"); };
  try {
    const r = await call({ action: "report_word", wrong_word: "abc", admin_key: "K", evil: 1, _worker_secret: "fake" });
    assert.equal(r.status, 200);
    assert.equal(sent.admin_key, undefined);
    assert.equal(sent.evil, undefined);
    assert.equal(sent._worker_secret, "test-secret");
    assert.equal(sent.wrong_word, "abc");
  } finally { globalThis.fetch = realFetch; }
});

test("old app heartbeat without token is answered quietly", async () => {
  const r = await call({ action: "heartbeat", user_id: "U1001", pin_hash: "guess" });
  assert.equal(r.status, 200);
  assert.equal(r.json.skipped, true);
});
