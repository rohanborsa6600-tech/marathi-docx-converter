// =========================================================================
// VISION ADX — STANDALONE NODE.JS SERVER (server.js) — v4.1.0
// Precision SHREE-DEV7-0708 <-> Unicode Engine + Firebase Auth Gate + GAS Proxy
// =========================================================================
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WWW_DIR = path.join(__dirname, "www");

const PORT = Number(process.env.PORT || 3000);
const LATEST_VERSION = "4.1.0";
const DEFAULT_APPS_SCRIPT_URL =
  process.env.APPS_SCRIPT_URL ||
  "https://script.google.com/macros/s/AKfycbzCdvQqv5G-ZM_MZMhf0h7KA-f3XU-OcMlZ1jMe0aHCGui__TQu7JePy1rJg4XMvv2X/exec";

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "marathi-docx-converter-12933";
const GAS_SHARED_SECRET = process.env.GAS_SHARED_SECRET || "";
const CONVERT_OPEN = process.env.CONVERT_OPEN === "1";
const ALLOW_LEGACY_NO_TOKEN = process.env.ALLOW_LEGACY_NO_TOKEN === "1";
const EXTRA_ACTIONS_SET = new Set(
  String(process.env.EXTRA_ACTIONS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

const ALLOWED_ORIGIN_RE =
  /^https?:\/\/(marathi-docx-web\.rohanborsa6600\.workers\.dev|localhost(:\d+)?|127\.0\.0\.1(:\d+)?|[a-z0-9-]+\.rohanborsa6600\.workers\.dev|[a-z0-9-]+\.pages\.dev|[a-z0-9-]+\.onrender\.com|[a-z0-9-]+\.koyeb\.app|[a-z0-9-]+\.up\.railway\.app)$|^capacitor:\/\/localhost$|^ionic:\/\/localhost$/i;

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQ = 3000;
const PROXY_RATE_LIMIT_MAX_REQ = 300;
const rateBuckets = new Map();

function isAllowedOrigin(origin) {
  return Boolean(origin && ALLOWED_ORIGIN_RE.test(origin));
}

function getCorsHeaders(req, restrictOrigin = false) {
  const origin = req.headers.origin || "";
  const allowOrigin = restrictOrigin
    ? isAllowedOrigin(origin)
      ? origin
      : "*"
    : "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin"
  };
}

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) return xff.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(req, bucket = "convert", maxReq = RATE_LIMIT_MAX_REQ) {
  const ip = getClientIp(req) + "|" + bucket;
  const now = Date.now();
  if (rateBuckets.size > 4000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now - v.start > RATE_LIMIT_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  const entry = rateBuckets.get(ip);
  if (!entry || now - entry.start > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }
  entry.count++;
  return entry.count <= maxReq;
}

function sendJson(res, obj, status = 200, corsHeaders = { "Access-Control-Allow-Origin": "*" }) {
  const payload = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders
  });
  res.end(payload);
}

function formatServerTime() {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

// =========================================================================
// HIGH-PRECISION SHREE-DEV7-0708 <-> UNICODE CONVERSION ENGINE (v4.1.0)
// =========================================================================
const ShreeDev7 = (() => {
  const V3_S2U_RULES = [
    // Independent Vowels & Combined Matras (longest first)
    ["A°m", "ऑ"], ["Am°", "ऑ"], ["Am±", "आँ"], ["Am¡", "औ"], ["Am¢", "औं"],
    ["Amo", "ओ"], ["Am|", "ओं"], ["Am}", "ओ\uE003"], ["Am]", "ओं\uE003"], ["Am£", "औ\uE003"], ["Am¤", "औं\uE003"],
    ["Am", "आ"], ["A±", "अँ"], ["A°", "ॲ"], ["A", "अ"],
    ["B©", "ई"], ["Bª", "ईं"], ["B", "इ"],
    ["D$", "ऊ"], ["C", "उ"],
    ["E¡", "ऐ"], ["E¢", "ऐं"], ["Eo", "ऐ"], ["E|", "ऐं"], ["E}", "ऐ\uE003"], ["E]", "ऐं\uE003"], ["E£", "ऐ\uE003"], ["E¤", "ऐं\uE003"], ["E°", "ॲ"], ["E", "ए"],
    ["G$", "ऋ"], ["G", "ऋ"], ["F$", "ऋ"], ["F", "ऋ"], ["D", "ऊ"],

    // Special 'क' (H$) combinations & nukta/u-matra forms
    ["H$ê$", "करू"], ["H$é", "करु"], ["H$¥", "कृ"],
    ["H$mo", "को"], ["H$m|", "कों"], ["H$m}", "को\uE003"], ["H$m]", "कों\uE003"],
    ["H$m¡", "कौ"], ["H$m¢", "कौं"], ["H$m£", "कौ\uE003"], ["H$m¤", "कौं\uE003"],
    ["H$m°", "कॉ"], ["H$m", "का"],
    ["H$o", "के"], ["H$|", "कें"], ["H$}", "के\uE003"], ["H$]", "कें\uE003"],
    ["H$¡", "कै"], ["H$¢", "कैं"], ["H$£", "कै\uE003"], ["H$¤", "कैं\uE003"],
    ["H$r", "की"], ["H$s", "की"], ["H$t", "कीं"], ["H$u", "की\uE003"], ["H$v", "कीं\uE003"],
    ["H$w", "कु"], ["H$þ", "कु"], ["H$x", "कु"], ["H$y", "कू"], ["H$ÿ", "कू"],
    ["H$", "क"],

    // Other '$' & '>' base consonants (फ, क्त, क्क, क्व, ट, ठ, ड, ढ, छ, ङ, ष्ट, ष्ठ, ट्ट, ठ्ठ, ड्ड)
    ["\\$", "फ"], ["’$", "फ"], ["º$", "क्त"], ["¸$", "क्क"], ["¹$", "क्व"],
    ["S>", "ड"], ["Q>", "ट"], ["R>", "ठ"], ["T>", "ढ"], ["N>", "छ"], ["L>", "ङ"], ["L", "ङ"],
    ["ï>", "ष्ट"], ["ð>", "ष्ठ"], ["Å>", "ट्ट"], ["Ç>", "ठ्ठ"], ["È>", "ड्ड"],

    // Half-form + kana full consonants
    ["Îm", "त्त"], ["‚m", "ज्ज"], ["Àm", "च"], ["Ëm", "त"], ["Ým", "न"],
    ["ë", "ल्"], ["ì", "व्"], ["ñ", "स्"], ["å", "म्"],

    // Half consonants & conjuncts
    ["³", "क्"], ["Š", "क्"], ["»", "ख्"], ["½", "ग्"], ["¾", "ग्न"], ["¿", "घ्"],
    ["À", "च्"], ["ƒ", "च्च"], ["Á", "ज्"], ["Â", "झ्"], ["‚", "ज्ज्"],
    ["Ê", "ण्"], ["Ë", "त्"], ["Î", "त्त्"], ["Ï", "थ्"], ["Ì", "त्र"], ["Í¶", "त्र्य"], ["Í`", "त्र्य"], ["Í", "त्र्य"],
    ["Ð", "द्र"], ["Ñ", "दृ"], ["Ô", "द्द"], ["Õ", "द्ध"], ["Ø", "द्भ"], ["Ù", "द्म"], ["Ú", "द्य"], ["Û", "द्व"],
    ["Ü", "ध्"], ["Ý", "न्"], ["Þ", "न्न"],
    ["à", "प्र"], ["á", "प्त"], ["ß", "प्"], ["â", "फ्"], ["ã", "ब्"], ["ä", "भ्"],
    ["æ", "य्"], ["è", "ऱ्"], ["é", "रु"], ["ê$", "रू"], ["ê", "रू"], ["„", "ल्ल"],
    ["í", "श्"], ["î", "ष्"], ["ï", "ष्ट"], ["ð", "ष्ठ"], ["ò", "स्र"],
    ["ó", "स्त्र"], ["ø", "ह्य"], ["÷", "ह्म"], ["ö", "हृ"], ["ù", "ळ्"], ["ú", "क्ष्"],
    ["ûb", "श्ल"], ["ûc", "श्ल"], ["û", "श्ल"], ["ü", "श्च"], ["ý", "श्न"], ["œ", "श्व"], ["¼", "ख्र"], ["«", "्र"], ["´", "्र"],
    ["ç", "्य"], ["‰", "्व"],

    // Full consonants
    ["I", "ख"], ["J", "ग"], ["K", "घ"], ["M", "च"], ["O", "ज"], ["P", "झ"], ["Ä", "ञ"],
    ["U", "ण"], ["V", "त"], ["W", "थ"], ["X", "द"], ["Y", "ध"], ["Z", "न"],
    ["n", "प"], ["~", "ब"], ["^", "भ"], ["_", "म"], ["‘", "म"],
    ["¶", "य"], ["`", "य"], ["a", "र"], ["b", "ल"], ["c", "ल"], ["d", "व"],
    ["e", "श"], ["f", "ष"], ["g", "स"], ["h", "ह"], ["i", "ळ"],
    ["j", "क्ष"], ["k", "ज्ञ"], ["l", "श्र"],

    // Post-base Matras & Reph combinations
    ["m°", "ॉ"], ["m±", "ाँ"], ["m¡", "ौ"], ["m¢", "ौं"], ["mo", "ो"], ["m|", "ों"],
    ["m}", "ो\uE003"], ["m]", "ों\uE003"], ["m¤", "ौं\uE003"], ["m£", "ौ\uE003"],
    ["¤", "ैं\uE003"], ["£", "ै\uE003"],
    ["m", "ा"], ["r", "ी"], ["s", "ी"], ["t", "ीं"], ["u", "ी\uE003"], ["v", "ीं\uE003"],
    ["w", "ु"], ["þ", "ु"], ["x", "ु"], ["y", "ू"], ["ÿ", "ू"], ["¥", "ृ"],
    ["o", "े"], ["|", "ें"], ["}", "े\uE003"], ["]", "ें\uE003"],
    ["¡", "ै"], ["¢", "ैं"],
    ["°", "ॅ"], ["±", "ँ"], ["§", "ं"], ["¨", "ं"], ["²", "्"],
    ["$$…", " :"], ["…", "ः"], ["@", "ऽ"],
    ["&&", "॥"], ["&", "।"],

    // Fallbacks
    ["H", "क"], ["\\", "फ"], ["’", "फ"], ["º", "क्त"], ["S", "ड"], ["Q", "ट"], ["R", "ठ"], ["T", "ढ"], ["N", "छ"], ["¸", "क्क"], ["$", ""], ["Ÿ", ""]
  ];

  const U2S_VOWELS = {
    "अ": "A", "आ": "Am", "इ": "B", "ई": "B©", "उ": "C", "ऊ": "D$",
    "ऋ": "G$", "ॠ": "G$", "ए": "E", "ऐ": "Eo", "ओ": "Amo", "औ": "Am¡",
    "ऑ": "Am°", "ॲ": "A°", "ऍ": "E°"
  };

  const U2S_MATRAS = {
    "ा": "m", "ि": "{", "ी": "r", "ु": "w", "ू": "y", "ृ": "¥", "ॄ": "¥",
    "े": "o", "ै": "¡", "ो": "mo", "ौ": "m¡", "ॉ": "m°", "ॅ": "°"
  };

  const U2S_SIGNS = {
    "ं": "§", "ः": "…", "ँ": "±", "्": "²",
    "।": "&", "॥": "&&", "ऽ": "@", "ॐ": "Am|"
  };

  const U2S_FULL_CONSONANTS = {
    "क": "H$", "ख": "I", "ग": "J", "घ": "K", "ङ": "L>",
    "च": "M", "छ": "N>", "ज": "O", "झ": "P", "ञ": "Ä",
    "ट": "Q>", "ठ": "R>", "ड": "S>", "ढ": "T>", "ण": "U",
    "त": "V", "थ": "W", "द": "X", "ध": "Y", "न": "Z",
    "प": "n", "फ": "\\$", "ब": "~", "भ": "^", "म": "_",
    "य": "¶", "र": "a", "ऱ": "è", "ल": "b", "व": "d",
    "श": "e", "ष": "f", "स": "g", "ह": "h", "ळ": "i"
  };

  const U2S_HALF_CONSONANTS = {
    "क": "³", "ख": "»", "ग": "½", "घ": "¿", "ङ": "L>²",
    "च": "À", "छ": "N>²", "ज": "Á", "झ": "Â", "ञ": "Ä²",
    "ट": "Q>²", "ठ": "R>²", "ड": "S>²", "ढ": "T>²", "ण": "Ê",
    "त": "Ë", "थ": "Ï", "द": "X²", "ध": "Ü", "न": "Ý",
    "प": "ß", "फ": "â", "ब": "ã", "भ": "ä", "म": "å",
    "य": "æ", "र": "è", "ऱ": "è", "ल": "ë", "व": "ì",
    "श": "í", "ष": "î", "स": "ñ", "ह": "h²", "ळ": "ù"
  };

  const U2S_SPECIAL_CONJUNCTS = {
    "क्\u200Dष": "j", "क्ष": "j", "ज्\u200Dञ": "k", "ज्ञ": "k",
    "त्\u200Dर": "Ì", "त्र": "Ì", "श्\u200Dर": "l", "श्र": "l",
    "क्\u200Dत": "º$", "क्त": "º$", "क्\u200Dक": "¸$", "क्क": "¸$",
    "क्\u200Dव": "¹$", "क्व": "¹$", "ग्\u200Dन": "¾", "ग्न": "¾",
    "च्\u200Dच": "ƒ", "च्च": "ƒ", "ज्\u200Dज": "‚m", "ज्ज": "‚m",
    "त्\u200Dत": "Îm", "त्त": "Îm", "द्\u200Dर": "Ð", "द्र": "Ð",
    "द्\u200Dद": "Ô", "द्द": "Ô", "द्\u200Dध": "Õ", "द्ध": "Õ",
    "द्\u200Dभ": "Ø", "द्भ": "Ø", "द्\u200Dम": "Ù", "द्म": "Ù",
    "द्\u200Dय": "Ú", "द्य": "Ú", "द्\u200Dव": "Û", "द्व": "Û",
    "न्\u200Dन": "Þ", "न्न": "Þ", "प्\u200Dर": "à", "प्र": "à",
    "प्\u200Dत": "á", "प्त": "á", "ल्\u200Dल": "„", "ल्ल": "„",
    "ष्\u200Dट": "ï>", "ष्ट": "ï>", "ष्\u200Dठ": "ð>", "ष्ठ": "ð>",
    "ट्\u200Dट": "Å>", "ट्ट": "Å>", "ठ्\u200Dठ": "Ç>", "ठ्ठ": "Ç>",
    "ड्\u200Dड": "È>", "ड्ड": "È>", "स्\u200Dर": "ò", "स्र": "ò",
    "श्\u200Dल": "û", "श्ल": "û", "श्\u200Dच": "ü", "श्च": "ü",
    "श्\u200Dन": "ý", "श्न": "ý", "श्\u200Dव": "œ", "श्व": "œ",
    "ख्\u200Dर": "¼", "ख्र": "¼", "ह्\u200Dय": "ø", "ह्य": "ø",
    "ह्\u200Dम": "÷", "ह्म": "÷"
  };

  const U2S_HALF_CONJUNCTS = {
    "क्ष": "ú", "त्र": "Ì²", "त्त": "Î", "ज्ज": "‚", "न्न": "Þ",
    "ष्ट": "ï²", "ष्ठ": "ð²", "स्त्र": "ó", "त्र्य": "Í"
  };

  const C_DEV = "[\u0915-\u0939\u0958-\u095F\u0933]";
  const U2S_SYLLABLE_RE = new RegExp(
    `(\u0930\u094D)?((?:${C_DEV}\u093C?\u094D)*${C_DEV}\u093C?)([\u093E-\u094C\u0949\u0945])?([\u0902\u0903\u0901])?`,
    "g"
  );

  function encodeClusterParts(parts) {
    const clean = parts.map((p) => p.replace(/\u093C/g, ""));
    const joined = clean.join("\u094D");
    if (U2S_SPECIAL_CONJUNCTS[joined]) return U2S_SPECIAL_CONJUNCTS[joined];
    if (clean.length === 1) return U2S_FULL_CONSONANTS[clean[0]] ?? clean[0];
    if (clean.length === 3 && clean[0] === "स" && clean[1] === "त" && clean[2] === "र") return "ó";
    if (clean.length === 3 && clean[0] === "ष" && clean[1] === "ट" && clean[2] === "र") return "ï>´";
    if (clean.length === 3 && clean[0] === "त" && clean[1] === "र" && clean[2] === "य") return "Í";

    let out = "";
    let i = 0;
    while (i < clean.length) {
      const isLast = i === clean.length - 1;
      if (!isLast && i + 1 < clean.length) {
        const pair = clean[i] + "\u094D" + clean[i + 1];
        if (i + 1 === clean.length - 1 && U2S_SPECIAL_CONJUNCTS[pair]) {
          out += U2S_SPECIAL_CONJUNCTS[pair];
          break;
        }
        if (i + 1 < clean.length - 1 && U2S_HALF_CONJUNCTS[pair]) {
          out += U2S_HALF_CONJUNCTS[pair];
          i += 2;
          continue;
        }
      }
      const ch = clean[i];
      if (isLast) {
        out += U2S_FULL_CONSONANTS[ch] ?? ch;
      } else if (i === clean.length - 2 && clean[i + 1] === "र") {
        const base = U2S_FULL_CONSONANTS[ch] ?? ch;
        if (base.endsWith("$")) out += base.slice(0, -1) + "«$";
        else if (base.endsWith(">")) out += base + "´";
        else out += base + "«";
        break;
      } else {
        out += U2S_HALF_CONSONANTS[ch] ?? ((U2S_FULL_CONSONANTS[ch] ?? ch) + "²");
      }
      i++;
    }
    return out;
  }

  function normalizeSplitGlyphs(text) {
    let s = text;
    // Remove accidental spaces inserted inside Shree-Dev ligatures (e.g., "H $", "S >", "{ H$")
    s = s.replace(/([H\\’º¸¹GFê])\s+([$])/g, "$1$2");
    s = s.replace(/([SQRTNLïðÅÇÈ])\s+(>)/g, "$1$2");
    s = s.replace(/([{\[pq])\s+(?=[H\\’º¸¹SQRTNLïðÅÇÈIJKMOPUVWXYZnabcdefghijkl~^_¶`])/g, "$1");
    s = s.replace(/(?<=[H\\’º¸¹SQRTNLïðÅÇÈIJKMOPUVWXYZnabcdefghijkl~^_¶`$>])\s+([mro|}\]¡¢£¤stuvwyþÿ¥§¨©ª²°±«´‰])/g, "$1");

    // Reorder matras/ukars/reph that got typed or split BEFORE '$' or '>'
    s = s.replace(/([H\\’º¸¹GF])([mro|}\]¡¢£¤stuvwyþÿ¥§¨°±«´‰²©ª]+)([$])/g, "$1$3$2");
    s = s.replace(/([SQRTNLïðÅÇÈ])([mro|}\]¡¢£¤stuvwyþÿ¥§¨°±«´‰²©ª]+)(>)/g, "$1$3$2");
    s = s.replace(/X²>/g, "द्");
    s = s.replace(/(ê)([§¨©ª]+)([$])/g, "$1$3$2");
    s = s.replace(/([QTSR])(?=[o|\}\]¡¢wþyÿ¥§¨©ª])/g, "$1>");
    s = s.replace(/N(?=[¥o|\}\]¡¢wþyÿ¥§¨©ªÞ])/g, "N>");
    return s;
  }

  function dtpAutoClean(s) {
    return s
      .replace(/\u00A0/g, " ")
      // Remove stray space ONLY between a Devanagari consonant/halant and its matra/anusvara (never between two words!)
      .replace(/([\u0915-\u0939\u0958-\u095F\u0933\u094D]) +([\u093E-\u094C\u0949\u0945\u0902\u0903\u0901])/g, "$1$2")
      // Remove space before punctuation, NOT after punctuation
      .replace(/ +([,.;?!।॥ः])/g, "$1")
      // Strip stray visarga immediately after punctuation or start of line
      .replace(/([।॥'"!\)\.,\?\d\s])ः+/g, "$1")
      .replace(/^ः+(?=\S)/gm, "")
      .replace(/""/g, '"')
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")");
  }

  function shreeToUnicode(input, convertDigits = false, remotePatches = [], dtpClean = true) {
    if (!input) return "";
    let s = normalizeSplitGlyphs(input);
    s = s.replace(/B©/g, "ई").replace(/Bª/g, "ईं");
    s = s.replace(/[\{\[p]/g, "\uE001");
    s = s.replace(/[µ‹]/g, "\uE004");
    s = s.replace(/q/g, "\uE002");
    s = s.replace(/©/g, "\uE003").replace(/ª/g, "ं\uE003");

    for (let i = 0; i < V3_S2U_RULES.length; i++) {
      const [src, dst] = V3_S2U_RULES[i];
      if (s.includes(src)) s = s.split(src).join(dst);
    }

    s = s.replace(/्ा/g, "").replace(/््/g, "्");
    const C = "[\u0915-\u0939\u0958-\u095F\u0933]";
    s = s.replace(new RegExp(`\\uE004(${C})(\\u094D?)`, "g"), "$1\u093C$2");
    s = s.replace(/\uE004/g, "\u093C");

    // Attach short-i ('ि' / 'िं') across the entire consonant conjunct cluster
    const reShortI = new RegExp(`([\uE001\uE002])((?:${C}\u093C?\u094D)*${C}\u093C?)`, "g");
    s = s.replace(reShortI, (_, marker, cluster) => cluster + (marker === "\uE002" ? "िं" : "ि"));
    s = s.replace(/\uE001/g, "ि").replace(/\uE002/g, "िं");

    // Attach Reph ('र्') before the entire syllable (cluster + matras + anusvara)
    const reReph = new RegExp(`((?:${C}\u093C?\u094D)*${C}\u093C?[\u093C\u093E-\u094C\u0949\u0945\u0901\u0902\u0903]*)\uE003`, "g");
    s = s.replace(reReph, "र्$1");
    s = s.replace(/([\u0905-\u0914\u090B][\u0901\u0902\u0903]*)\uE003/g, "र्$1");
    s = s.replace(/\uE003/g, "र्");
    s = s.replace(/>/g, "");

    const tidy = dtpClean ? dtpAutoClean : (x) => x;
    s = tidy(
      s
        .replace(/श्लल/g, "श्ल")
        .replace(/ाे/g, "ो").replace(/ाै/g, "ौ").replace(/ाॅ/g, "ॉ")
        .replace(/ोे+/g, "ो").replace(/ौै+/g, "ौ")
        .replace(/ेे+/g, "े").replace(/ुु+/g, "ु")
        .replace(/ूू+/g, "ू").replace(/ाा+/g, "ा").replace(/िि+/g, "ि").replace(/ीी+/g, "ी")
        .replace(/ं+/g, "ं").replace(/ः+/g, "ः").replace(/ँ+/g, "ँ")
        .replace(/\u094Dः/g, "\u094D")
        .replace(/ऐे/g, "ऐ").replace(/ई([ेी])/g, "ई")
        .replace(/अा/g, "आ").replace(/अे/g, "ए").replace(/अै/g, "ऐ").replace(/अो/g, "ओ").replace(/अौ/g, "औ")
        .replace(/([\u093F-\u094C\u0949\u0945])\u0947+/g, "$1")
        .replace(/\u0902([\u093E-\u094C\u0949\u0945])/g, "$1\u0902")
    );

    if (Array.isArray(remotePatches)) {
      for (const p of remotePatches) {
        if (p && p.wrong && s.includes(p.wrong)) s = s.split(p.wrong).join(p.right || "");
      }
    }
    if (convertDigits) {
      s = s.replace(/[0-9]/g, (d) => "०१२३४५६७८९"[Number(d)]);
    }
    return s;
  }

  function unicodeToShree(input, convertDigits = false) {
    if (!input) return "";
    let s = input
      .normalize("NFC")
      // Clean accidental double matras or split vowels in Unicode input before converting to Shree-Dev
      .replace(/अा/g, "आ").replace(/अे/g, "ए").replace(/अै/g, "ऐ").replace(/अो/g, "ओ").replace(/अौ/g, "औ")
      .replace(/ाे/g, "ो").replace(/ाै/g, "ौ").replace(/ाॅ/g, "ॉ")
      .replace(/([\u093E-\u094C\u0945\u0949])\1+/g, "$1")
      .replace(/\u0930\u094D\u200D/g, "\u0931\u094D")
      .replace(/[\u2060\u200C\u200D\uFEFF]/g, "");

    s = s.replace(U2S_SYLLABLE_RE, (full, repha, cluster, matra, sign) => {
      let body = "";
      if (cluster === "र" && matra === "ु") { body = "é"; matra = ""; }
      else if (cluster === "र" && matra === "ू") { body = "ê"; matra = ""; }
      else if (cluster === "द" && matra === "ृ") { body = "Ñ"; matra = ""; }
      else if (cluster === "ह" && matra === "ृ") { body = "ö"; matra = ""; }
      else { body = encodeClusterParts(cluster.split("\u094D")); }

      let outMatra = matra ? (U2S_MATRAS[matra] ?? matra) : "";
      let outSign = sign ? (U2S_SIGNS[sign] ?? sign) : "";

      if (matra === "ी" && sign === "ं") { outMatra = "t"; outSign = ""; }
      else if (matra === "े" && sign === "ं") { outMatra = "|"; outSign = ""; }
      else if (matra === "ो" && sign === "ं") { outMatra = "m|"; outSign = ""; }
      else if (matra === "ै" && sign === "ं") { outMatra = "¢"; outSign = ""; }
      else if (matra === "ौ" && sign === "ं") { outMatra = "m¢"; outSign = ""; }

      if (matra === "ि") {
        return (sign === "ं" ? "q" : "{") + body + (repha ? "©" : "") + (sign && sign !== "ं" ? outSign : "");
      }
      if (repha) {
        if (matra === "ी" && sign === "ं") return body + "v";
        if (matra === "ी" && !sign) return body + "u";
        if (matra === "े" && sign === "ं") return body + "]";
        if (matra === "े" && !sign) return body + "}";
        if (matra === "ै" && sign === "ं") return body + "¤";
        if (matra === "ै" && !sign) return body + "£";
        if (matra === "ो" && sign === "ं") return body + "m]";
        if (matra === "ो" && !sign) return body + "m}";
        if (matra === "ौ" && sign === "ं") return body + "m¤";
        if (matra === "ौ" && !sign) return body + "m£";
      }
      return body + outMatra + (repha ? "©" : "") + outSign;
    });

    s = s.replace(/[\u0905\u0906\u0907\u0908\u0909\u090A\u090B\u0960\u090F\u0910\u0913\u0914\u0911\u0972\u090D]/g, (v) => U2S_VOWELS[v] ?? v);
    s = s.replace(/[\u0902\u0903\u0901\u094D\u0964\u0965\u093D\u0950]/g, (ch) => U2S_SIGNS[ch] ?? ch);

    if (convertDigits) {
      const dMap = { "०":"0","१":"1","२":"2","३":"3","४":"4","५":"5","६":"6","७":"7","८":"8","९":"9" };
      s = s.replace(/[\u0966-\u096F]/g, (d) => dMap[d]);
    }
    return s;
  }

  return { shreeToUnicode, unicodeToShree };
})();

function computeBatchQa(items, results, direction) {
  const qa = {
    totalItems: items.length,
    cleanItems: 0,
    issueItems: 0,
    leftoverCount: 0,
    puaCount: 0,
    danglingRephCount: 0,
    samples: []
  };
  if (direction !== "s2u") {
    qa.cleanItems = items.length;
    return qa;
  }
  const RE_PUA = /[\uE000-\uF8FF]/g;
  const RE_DANGLING_REPH = /(?:^|\s)\u0930\u094D(?=[\s.,;:!?\u0964\u0965]|$)/g;
  const RE_DOUBLE_MATRA = /[\u093E-\u094C\u0962\u0963]{2,}/g;
  const RE_SHREE_LEFTOVER = /[$>{}\[\]|©ª§±…¶^_~\u0080-\u024F\u2018-\u203A]/g;

  for (let i = 0; i < items.length; i++) {
    const raw = String(items[i] || "");
    const out = String(results[i] || "");
    if (!out.trim()) { qa.cleanItems++; continue; }

    const pua = (out.match(RE_PUA) || []).length;
    const reph = (out.match(RE_DANGLING_REPH) || []).length;
    const dmat = (out.match(RE_DOUBLE_MATRA) || []).length;
    const left = (out.match(RE_SHREE_LEFTOVER) || []).length;

    if (pua || reph || dmat || left) {
      qa.issueItems++;
      qa.puaCount += pua;
      qa.danglingRephCount += reph;
      qa.leftoverCount += left + dmat;
      if (qa.samples.length < 5) {
        const tag = pua ? "PUA" : reph ? "REPH" : dmat ? "MATRA" : "GLYPH";
        qa.samples.push(`[${tag}] ${raw.trim().slice(0, 40)} -> ${out.trim().slice(0, 40)}`);
      }
    } else {
      qa.cleanItems++;
    }
  }
  return qa;
}

// =========================================================================
// AUTH GATE & APPS SCRIPT PROXY
// =========================================================================
const FIREBASE_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const JWKS_TTL_MS = 60 * 60 * 1000;
const JWKS_FORCE_REFRESH_GAP_MS = 60 * 1000;
let jwksCache = { keys: null, fetchedAt: 0, lastForced: 0 };

const PROXY_POST_ACTIONS = new Set(["google_login", "heartbeat", "my_files", "download", "upload_converted", "report_word"]);
const PROXY_GET_ACTIONS = new Set(["get_patch"]);
const IDENTITY_ACTIONS = new Set(["my_files", "download", "upload_converted", "heartbeat"]);

const ACTION_FIELDS = {
  google_login:     ["name", "photo_url", "device_id", "app_version"],
  heartbeat:        ["user_id", "event", "app_version", "device_id"],
  my_files:         ["user_id"],
  download:         ["user_id", "drive_id"],
  upload_converted: ["user_id", "original_name", "direction", "file_hash", "unicode_base64", "shree_base64",
                     "qa", "completion_pct", "remaining_pct", "qa_issue_count", "qa_samples", "device_id"],
  report_word:      ["wrong_word", "right_word", "device_id", "user_id"]
};
const BIG_FIELDS = new Set(["unicode_base64", "shree_base64"]);
const MAX_FIELD_CHARS = 2000;
const MAX_BODY_BYTES = 25 * 1024 * 1024;
const MAX_CONVERT_ITEMS = 25000;
const MAX_CONVERT_CHARS = 3000000;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function b64urlToJson(s) {
  return JSON.parse(Buffer.from(String(s), "base64url").toString("utf8"));
}

async function getFirebaseJwks(force = false) {
  const now = Date.now();
  if (!force && jwksCache.keys && now - jwksCache.fetchedAt < JWKS_TTL_MS) return jwksCache.keys;
  if (force && now - jwksCache.lastForced < JWKS_FORCE_REFRESH_GAP_MS && jwksCache.keys) return jwksCache.keys;
  if (force) jwksCache.lastForced = now;
  const resp = await fetch(FIREBASE_JWKS_URL);
  if (!resp.ok) throw new HttpError(503, "Sign-in check is temporarily unavailable. Please try again.");
  const data = await resp.json();
  if (!data || !Array.isArray(data.keys)) throw new HttpError(503, "Sign-in check is temporarily unavailable. Please try again.");
  jwksCache = { keys: data.keys, fetchedAt: now, lastForced: jwksCache.lastForced };
  return data.keys;
}

async function verifyFirebaseIdToken(token, projectId) {
  const bad = () => new HttpError(401, "Invalid or expired sign-in. Please sign in again.");
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) throw bad();
  const parts = token.split(".");
  if (parts.length !== 3) throw bad();

  let header, claims;
  try { header = b64urlToJson(parts[0]); claims = b64urlToJson(parts[1]); } catch { throw bad(); }
  if (!header || header.alg !== "RS256" || typeof header.kid !== "string") throw bad();
  if (!claims || typeof claims !== "object") throw bad();

  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== projectId) throw bad();
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw bad();
  if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128) throw bad();
  if (typeof claims.exp !== "number" || claims.exp <= now) throw bad();
  if (typeof claims.iat === "number" && claims.iat > now + 300) throw bad();
  if (typeof claims.auth_time === "number" && claims.auth_time > now + 300) throw bad();

  let keys = await getFirebaseJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await getFirebaseJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw bad();

  let ok = false;
  try {
    const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
    ok = crypto.verify(
      "RSA-SHA256",
      Buffer.from(parts[0] + "." + parts[1]),
      publicKey,
      Buffer.from(parts[2], "base64url")
    );
  } catch { ok = false; }
  if (!ok) throw bad();
  return claims;
}

function looksLikeJson(text) {
  const c = String(text).trimStart().charAt(0);
  return c === "{" || c === "[";
}

async function forwardToAppsScript(gasUrl, init) {
  let resp;
  try {
    resp = await fetch(gasUrl, init);
  } catch {
    throw new HttpError(502, "Server is busy. Please try again in a moment.");
  }
  const text = await resp.text();
  if (!looksLikeJson(text)) throw new HttpError(502, "Server returned an unexpected response. Please try again.");
  return { status: resp.status, text };
}

function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new HttpError(413, "Request too large."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleApiPost(req, res, cors) {
  const declared = Number(req.headers["content-length"] || 0);
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, "Request too large.");
  const bodyText = await readBody(req, MAX_BODY_BYTES);

  let payload;
  try { payload = JSON.parse(bodyText || "{}"); } catch { throw new HttpError(400, "Invalid request."); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new HttpError(400, "Invalid request.");
  const action = typeof payload.action === "string" ? payload.action : "";

  if (action === "convert_text" || action === "convert_batch") {
    const strictCors = getCorsHeaders(req, true);
    if (!checkRateLimit(req)) {
      return sendJson(res, { ok: false, error: "Rate limit exceeded. Please wait a minute." }, 429, strictCors);
    }
    if (!CONVERT_OPEN) {
      const convToken = typeof payload.id_token === "string" ? payload.id_token : "";
      if (!convToken) throw new HttpError(401, "Please sign in again to continue.");
      await verifyFirebaseIdToken(convToken, FIREBASE_PROJECT_ID);
    }
    const toStr = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));
    const digits = Boolean(payload.convertDigits);
    const dtpClean = payload.dtpClean !== false;
    const patches = Array.isArray(payload.remotePatches) ? payload.remotePatches.slice(0, 1000) : [];

    if (action === "convert_text") {
      const text = toStr(payload.text);
      if (text.length > MAX_CONVERT_CHARS) throw new HttpError(413, "Text too long.");
      const out = payload.direction === "u2s"
        ? ShreeDev7.unicodeToShree(text, digits)
        : ShreeDev7.shreeToUnicode(text, digits, patches, dtpClean);
      return sendJson(res, { ok: true, result: out }, 200, strictCors);
    }

    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    if (rawItems.length > MAX_CONVERT_ITEMS) throw new HttpError(413, "Too many items in one request.");
    const items = rawItems.map(toStr);
    let totalChars = 0;
    for (const t of items) totalChars += t.length;
    if (totalChars > MAX_CONVERT_CHARS) throw new HttpError(413, "Request too large.");

    const isU2S = payload.direction === "u2s";
    const results = items.map((t) =>
      isU2S ? ShreeDev7.unicodeToShree(t, digits) : ShreeDev7.shreeToUnicode(t, digits, patches, dtpClean)
    );
    const qa = computeBatchQa(items, results, isU2S ? "u2s" : "s2u");
    return sendJson(res, { ok: true, results, qa }, 200, strictCors);
  }

  if (!PROXY_POST_ACTIONS.has(action) && !EXTRA_ACTIONS_SET.has(action)) {
    throw new HttpError(400, "Unknown action.");
  }
  if (!checkRateLimit(req, "proxy", PROXY_RATE_LIMIT_MAX_REQ)) {
    throw new HttpError(429, "Too many requests. Please wait a minute.");
  }
  if (action === "heartbeat" && !(typeof payload.id_token === "string" && payload.id_token)) {
    return sendJson(res, { ok: true, skipped: true }, 200, cors);
  }
  if (!GAS_SHARED_SECRET) throw new HttpError(500, "Server is not configured (GAS_SHARED_SECRET missing).");

  const needsLogin = action === "google_login";
  const needsIdentity = IDENTITY_ACTIONS.has(action);
  const clientToken = typeof payload.id_token === "string" ? payload.id_token : "";

  const upstream = {};
  const allowed = ACTION_FIELDS[action];
  if (allowed) {
    for (const k of allowed) {
      if (!(k in payload)) continue;
      const v = payload[k];
      if (k === "qa") { if (v && typeof v === "object" && !Array.isArray(v)) upstream.qa = v; continue; }
      if (typeof v === "number" && Number.isFinite(v)) { upstream[k] = v; continue; }
      if (typeof v !== "string") continue;
      if (!BIG_FIELDS.has(k) && v.length > MAX_FIELD_CHARS) throw new HttpError(413, "Field too long.");
      upstream[k] = v;
    }
  } else {
    for (const k of Object.keys(payload)) {
      if (k.startsWith("_") || /^admin/i.test(k) || k === "id_token") continue;
      upstream[k] = payload[k];
    }
  }
  upstream.action = action;

  let verified = false;
  if (needsLogin || needsIdentity) {
    if (clientToken) {
      const claims = await verifyFirebaseIdToken(clientToken, FIREBASE_PROJECT_ID);
      if (needsLogin) {
        if (claims.firebase?.sign_in_provider !== "google.com") throw new HttpError(401, "Google sign-in is required.");
        if (claims.email && claims.email_verified !== true) throw new HttpError(403, "Email address is not verified.");
      }
      upstream.firebase_uid = claims.sub;
      upstream.pin_hash = claims.sub;
      upstream.email = claims.email ? String(claims.email).toLowerCase() : "";
      verified = true;
    } else if (needsLogin || !ALLOW_LEGACY_NO_TOKEN) {
      throw new HttpError(401, "Please sign in again to continue.");
    } else {
      upstream.firebase_uid = typeof payload.firebase_uid === "string" ? payload.firebase_uid : "";
      upstream.pin_hash = typeof payload.pin_hash === "string" ? payload.pin_hash : "";
    }
  }

  upstream._worker_verified = verified;
  upstream._worker_secret = GAS_SHARED_SECRET;

  const up = await forwardToAppsScript(DEFAULT_APPS_SCRIPT_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(upstream)
  });
  res.writeHead(up.status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...cors
  });
  res.end(up.text);
}

async function handleApiGet(req, res, url, cors) {
  const action = url.searchParams.get("action") || "ping";

  if (action === "ping") {
    const out = { ok: true, latest_version: LATEST_VERSION, server_time: formatServerTime() };
    if (GAS_SHARED_SECRET && checkRateLimit(req, "proxy", PROXY_RATE_LIMIT_MAX_REQ)) {
      try {
        const t = new URL(DEFAULT_APPS_SCRIPT_URL);
        t.searchParams.set("action", "ping");
        t.searchParams.set("_worker_secret", GAS_SHARED_SECRET);
        const up = await forwardToAppsScript(t.toString(), { redirect: "follow" });
        const cfg = JSON.parse(up.text);
        if (cfg && cfg.ok) {
          for (const k of ["min_version", "maintenance_mode", "force_dtp_cleaner", "broadcast"]) {
            if (k in cfg) out[k] = cfg[k];
          }
        }
      } catch {}
    }
    return sendJson(res, out, 200, cors);
  }

  if (!PROXY_GET_ACTIONS.has(action) && !EXTRA_ACTIONS_SET.has(action)) {
    throw new HttpError(400, "Unknown action.");
  }
  if (!GAS_SHARED_SECRET) throw new HttpError(500, "Server is not configured.");
  if (!checkRateLimit(req, "proxy", PROXY_RATE_LIMIT_MAX_REQ)) {
    throw new HttpError(429, "Too many requests. Please wait a minute.");
  }
  const target = new URL(DEFAULT_APPS_SCRIPT_URL);
  target.searchParams.set("action", action);
  target.searchParams.set("_worker_secret", GAS_SHARED_SECRET);
  const up = await forwardToAppsScript(target.toString(), { redirect: "follow" });
  res.writeHead(up.status, { "Content-Type": "application/json; charset=utf-8", ...cors });
  res.end(up.text);
}

// =========================================================================
// STATIC FILE SERVER (serves ./www for Web & Capacitor)
// =========================================================================
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function serveStaticFile(res, pathname, cors) {
  let rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const safePath = path.normalize(path.join(WWW_DIR, rel));
  if (!safePath.startsWith(WWW_DIR)) {
    res.writeHead(403, cors);
    res.end("Forbidden");
    return;
  }
  if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
    const fallback = path.join(WWW_DIR, "index.html");
    if (fs.existsSync(fallback)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...cors });
      fs.createReadStream(fallback).pipe(res);
      return;
    }
    res.writeHead(404, cors);
    res.end("Not Found");
    return;
  }
  const ext = path.extname(safePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
    ...cors
  });
  fs.createReadStream(safePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const cors = getCorsHeaders(req, false);
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    res.end();
    return;
  }
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (req.method === "POST") {
      await handleApiPost(req, res, cors);
      return;
    }
    if (req.method === "GET" && url.searchParams.has("action")) {
      await handleApiGet(req, res, url, cors);
      return;
    }
    if (req.method === "GET") {
      serveStaticFile(res, url.pathname, cors);
      return;
    }
    sendJson(res, { ok: false, error: "Method not allowed" }, 405, cors);
  } catch (err) {
    if (err instanceof HttpError) {
      sendJson(res, { ok: false, error: err.message }, err.status, cors);
      return;
    }
    console.error("Unhandled error:", err);
    sendJson(res, { ok: false, error: "Something went wrong. Please try again." }, 500, cors);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`VISION ADX Server v${LATEST_VERSION} running on port ${PORT}`);
});
