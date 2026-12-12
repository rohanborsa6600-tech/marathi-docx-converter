// =========================================================================
// DOCX XML ENGINE (Precision Run Reassembly + Line-Spacing Lock + Fast Batching) — v4.1.0
// =========================================================================
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const SHREE_FONT_RE = /shree[-_\s]?dev|shree[-_\s]?0?\d{3,4}|shree7|shreelipi|dv_me_shree/i;
const SHREE_BOLD_FONT_RE = /0?709\b/i;
const UNICODE_DEV_FONT_RE = /mangal|noto|kokila|aparajita|nirmala|utsaah|lohit|kohinoor\s*devanagari|poppins/i;
const NON_CONVERT_FONT_RE = /wingdings|webdings|symbol|zapf\s*dingbats|marlett|mt\s*extra|cambria\s*math|segoe\s*ui\s*symbol|segoe\s*ui\s*emoji|apple\s*color\s*emoji|shree[-_\s]?(guj|tam|tel|kan|mal|ben|ori|pun|ass)/i;
const NON_DEV_INDIC_RE = /[\u0980-\u0DFF]/;
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const DEVANAGARI_LETTERS_RE = /[\u0904-\u0939\u0958-\u0961\u0972-\u097F]/;
const LATIN_LETTER_RE = /[A-Za-z]/;
const JOINER_ONLY_RE = /^[\u200c\u200d$>©ª²«´…]+$/;

const SESSION_CONV_CACHE = {
  u2s: new Map(),
  s2u: new Map()
};

function isShreeFontName(fontName) {
  return Boolean(fontName && SHREE_FONT_RE.test(fontName));
}

function isNonConvertFontName(fontName) {
  return Boolean(fontName && NON_CONVERT_FONT_RE.test(fontName));
}

function isInsideMathNode(el) {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    if (cur.namespaceURI === M_NS) return true;
    cur = cur.parentNode;
  }
  return false;
}

function getRunFontNames(rEl) {
  const rPr = rEl.getElementsByTagNameNS(W_NS, "rPr")[0];
  if (!rPr) return [];
  const rFonts = rPr.getElementsByTagNameNS(W_NS, "rFonts")[0];
  if (!rFonts) return [];
  const attrs = ["ascii", "hAnsi", "cs"];
  const names = [];
  for (const a of attrs) {
    const val = rFonts.getAttributeNS(W_NS, a) || rFonts.getAttribute("w:" + a);
    if (val) names.push(val);
  }
  return names;
}

function getPreferredLatinFont(rEl, docDefaultLatin = "Calibri") {
  const rPr = rEl ? rEl.getElementsByTagNameNS(W_NS, "rPr")[0] : null;
  if (rPr) {
    const rFonts = rPr.getElementsByTagNameNS(W_NS, "rFonts")[0];
    if (rFonts) {
      for (const a of ["ascii", "hAnsi"]) {
        const val = rFonts.getAttributeNS(W_NS, a) || rFonts.getAttribute("w:" + a);
        if (val && !isShreeFontName(val) && !UNICODE_DEV_FONT_RE.test(val) && !isNonConvertFontName(val)) {
          return val;
        }
      }
    }
  }
  return docDefaultLatin || "Calibri";
}

function readBoldFlagFromRPr(rPr) {
  if (!rPr) return null;
  for (const tag of ["b", "bCs"]) {
    for (const ch of Array.from(rPr.childNodes)) {
      if (ch.nodeType === 1 && ch.localName === tag && ch.namespaceURI === W_NS) {
        const val = (ch.getAttributeNS(W_NS, "val") || ch.getAttribute("w:val") || "").toLowerCase();
        if (val === "0" || val === "false" || val === "off") return false;
        return true;
      }
    }
  }
  return null;
}

function collectBoldStyleIds(stylesDoc) {
  const boldMap = new Map();
  if (!stylesDoc) return new Set();
  const styles = Array.from(stylesDoc.getElementsByTagNameNS(W_NS, "style"));
  const basedOnMap = new Map();

  for (const st of styles) {
    const id = st.getAttributeNS(W_NS, "styleId") || st.getAttribute("w:styleId");
    if (!id) continue;
    const basedOnEl = st.getElementsByTagNameNS(W_NS, "basedOn")[0];
    if (basedOnEl) {
      const parentId = basedOnEl.getAttributeNS(W_NS, "val") || basedOnEl.getAttribute("w:val");
      if (parentId) basedOnMap.set(id, parentId);
    }
    let directRPr = null;
    for (const ch of Array.from(st.childNodes)) {
      if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
        directRPr = ch;
        break;
      }
    }
    const flag = readBoldFlagFromRPr(directRPr);
    if (flag !== null) boldMap.set(id, flag);
  }

  const resolved = new Set();
  for (const st of styles) {
    const id = st.getAttributeNS(W_NS, "styleId") || st.getAttribute("w:styleId");
    if (!id) continue;
    let cur = id;
    let depth = 0;
    while (cur && depth < 10) {
      if (boldMap.has(cur)) {
        if (boldMap.get(cur) === true) resolved.add(id);
        break;
      }
      cur = basedOnMap.get(cur);
      depth++;
    }
  }
  return resolved;
}

function isRunBold(rEl, boldStyleIds) {
  let rPr = null;
  for (const ch of Array.from(rEl.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
      rPr = ch;
      break;
    }
  }

  const directFlag = readBoldFlagFromRPr(rPr);
  if (directFlag !== null) return directFlag;

  if (rPr && boldStyleIds && boldStyleIds.size > 0) {
    const rStyleEl = rPr.getElementsByTagNameNS(W_NS, "rStyle")[0];
    if (rStyleEl) {
      const rStyleId = rStyleEl.getAttributeNS(W_NS, "val") || rStyleEl.getAttribute("w:val");
      if (rStyleId && boldStyleIds.has(rStyleId)) return true;
    }
  }

  let cur = rEl.parentNode;
  while (cur && cur.nodeType === 1) {
    if (cur.localName === "p" && cur.namespaceURI === W_NS) {
      let pPr = null;
      for (const ch of Array.from(cur.childNodes)) {
        if (ch.nodeType === 1 && ch.localName === "pPr" && ch.namespaceURI === W_NS) {
          pPr = ch;
          break;
        }
      }
      if (pPr) {
        let pRPr = null;
        for (const ch of Array.from(pPr.childNodes)) {
          if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
            pRPr = ch;
            break;
          }
        }
        const pFlag = readBoldFlagFromRPr(pRPr);
        if (pFlag !== null) return pFlag;

        if (boldStyleIds && boldStyleIds.size > 0) {
          const pStyleEl = pPr.getElementsByTagNameNS(W_NS, "pStyle")[0];
          if (pStyleEl) {
            const pStyleId = pStyleEl.getAttributeNS(W_NS, "val") || pStyleEl.getAttribute("w:val");
            if (pStyleId && boldStyleIds.has(pStyleId)) return true;
          }
        }
      }
      break;
    }
    cur = cur.parentNode;
  }

  return false;
}

function ensureRunBoldTag(doc, rEl) {
  let rPr = null;
  for (const ch of Array.from(rEl.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
      rPr = ch;
      break;
    }
  }
  if (!rPr) {
    rPr = doc.createElementNS(W_NS, "w:rPr");
    rEl.insertBefore(rPr, rEl.firstChild);
  }
  if (readBoldFlagFromRPr(rPr) === null) {
    rPr.appendChild(doc.createElementNS(W_NS, "w:b"));
  }
}

function setRunFont(doc, rEl, fontName) {
  let rPr = null;
  for (const ch of Array.from(rEl.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
      rPr = ch;
      break;
    }
  }
  if (!rPr) {
    rPr = doc.createElementNS(W_NS, "w:rPr");
    rEl.insertBefore(rPr, rEl.firstChild);
  }
  let rFonts = null;
  for (const ch of Array.from(rPr.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "rFonts" && ch.namespaceURI === W_NS) {
      rFonts = ch;
      break;
    }
  }
  if (!rFonts) {
    rFonts = doc.createElementNS(W_NS, "w:rFonts");
    rPr.insertBefore(rFonts, rPr.firstChild);
  }
  rFonts.setAttributeNS(W_NS, "w:ascii", fontName);
  rFonts.setAttributeNS(W_NS, "w:hAnsi", fontName);
  rFonts.setAttributeNS(W_NS, "w:cs", fontName);
  rFonts.setAttributeNS(W_NS, "w:eastAsia", fontName);
  rFonts.removeAttributeNS(W_NS, "asciiTheme");
  rFonts.removeAttributeNS(W_NS, "hAnsiTheme");
  rFonts.removeAttributeNS(W_NS, "cstheme");
  if (!isShreeFontName(fontName)) {
    for (const ch of Array.from(rPr.childNodes)) {
      if (ch.nodeType !== 1 || ch.namespaceURI !== W_NS) continue;
      if (ch.localName === "spacing") {
        const val = Number(ch.getAttributeNS(W_NS, "val") || ch.getAttribute("w:val"));
        if (!Number.isNaN(val) && val < 0) rPr.removeChild(ch);
      } else if (ch.localName === "w") {
        const val = Number(ch.getAttributeNS(W_NS, "val") || ch.getAttribute("w:val"));
        if (!Number.isNaN(val) && val < 100) rPr.removeChild(ch);
      }
    }
  }
}

// Preserve original line spacing when switching from SHREE-DEV7 to taller Unicode fonts
function preserveParagraphLineSpacing(doc, pEl) {
  let pPr = null;
  for (const ch of Array.from(pEl.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "pPr" && ch.namespaceURI === W_NS) {
      pPr = ch;
      break;
    }
  }
  if (!pPr) {
    pPr = doc.createElementNS(W_NS, "w:pPr");
    pEl.insertBefore(pPr, pEl.firstChild);
  }
  let spacing = null;
  for (const ch of Array.from(pPr.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "spacing" && ch.namespaceURI === W_NS) {
      spacing = ch;
      break;
    }
  }
  if (!spacing) {
    spacing = doc.createElementNS(W_NS, "w:spacing");
    spacing.setAttributeNS(W_NS, "w:after", "0");
    spacing.setAttributeNS(W_NS, "w:line", "240");
    spacing.setAttributeNS(W_NS, "w:lineRule", "auto");
    pPr.appendChild(spacing);
  } else {
    const lineRule = spacing.getAttributeNS(W_NS, "lineRule") || spacing.getAttribute("w:lineRule");
    const lineVal = Number(spacing.getAttributeNS(W_NS, "line") || spacing.getAttribute("w:line"));
    if (!lineRule && (!lineVal || lineVal > 240)) {
      spacing.setAttributeNS(W_NS, "w:line", "240");
      spacing.setAttributeNS(W_NS, "w:lineRule", "auto");
    }
  }
}

function isSimpleTextRun(rEl) {
  for (const ch of Array.from(rEl.childNodes)) {
    if (ch.nodeType !== 1) continue;
    if (ch.localName !== "rPr" && ch.localName !== "t") return false;
  }
  return rEl.getElementsByTagNameNS(W_NS, "t").length === 1;
}

function getSerializedRPr(rEl, serializer) {
  for (const ch of Array.from(rEl.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
      return serializer.serializeToString(ch);
    }
  }
  return "";
}

const DEV_LEADING_MARK_RE = /^([\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963]+)(.*)$/s;
const SHREE_LEADING_MARK_RE = /^([\u200c\u200d$>©ª²«´…m¡¢£¤°±|}\]rstuvwyþÿ¥o§¨]+)(.*)$/s;
const SHREE_TRAILING_PREFIX_RE = /^(.*?)([{\[pq]+)$/s;

function normalizeSplitVowels(s) {
  return s
    .replace(/\u00AD/g, "")
    .replace(/अाे/g, "ओ")
    .replace(/अाै/g, "औ")
    .replace(/अा/g, "आ")
    .replace(/एे/g, "ऐ");
}

function mergeRunsInContainer(container, serializer) {
  let mergedCount = 0;
  const proofErrs = [];
  for (const ch of Array.from(container.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "proofErr" && ch.namespaceURI === W_NS) {
      proofErrs.push(ch);
    }
  }
  for (const pe of proofErrs) container.removeChild(pe);

  for (const lpb of Array.from(container.getElementsByTagNameNS(W_NS, "lastRenderedPageBreak"))) {
    if (lpb.parentNode) lpb.parentNode.removeChild(lpb);
  }

  let prevRun = null;
  let prevRPrSig = null;
  const children = Array.from(container.childNodes);

  for (const node of children) {
    if (node.nodeType === 1 && node.localName === "r" && node.namespaceURI === W_NS && isSimpleTextRun(node)) {
      const sig = getSerializedRPr(node, serializer);
      const currT = node.getElementsByTagNameNS(W_NS, "t")[0];
      const currTxt = currT ? (currT.textContent || "") : "";
      const isSplitJoiner = Boolean(prevRun && currTxt && JOINER_ONLY_RE.test(currTxt));

      if (prevRun && (sig === prevRPrSig || isSplitJoiner)) {
        const prevT = prevRun.getElementsByTagNameNS(W_NS, "t")[0];
        prevT.textContent = normalizeSplitVowels((prevT.textContent || "") + currTxt);
        if (/^\s|\s$/.test(prevT.textContent)) {
          prevT.setAttributeNS(XML_NS, "xml:space", "preserve");
        }
        container.removeChild(node);
        mergedCount++;
        continue;
      }

      if (prevRun && currTxt) {
        const prevT = prevRun.getElementsByTagNameNS(W_NS, "t")[0];
        const prevText = prevT ? (prevT.textContent || "") : "";
        let pulled = false;

        if (/[\u0900-\u097F]$/.test(prevText)) {
          const m = currTxt.match(DEV_LEADING_MARK_RE);
          if (m) {
            prevT.textContent = normalizeSplitVowels(prevText + m[1]);
            currT.textContent = m[2];
            pulled = true;
          }
        } else if (prevText && (getRunFontNames(prevRun).some(isShreeFontName) || looksLikeShreeDevText(prevText) || getRunFontNames(node).some(isShreeFontName) || looksLikeShreeDevText(currTxt))) {
          const m = !/\s$/.test(prevText) ? currTxt.match(SHREE_LEADING_MARK_RE) : null;
          if (m) {
            prevT.textContent = prevText + m[1];
            currT.textContent = m[2];
            pulled = true;
          } else if (!/^\s/.test(currTxt)) {
            const pm = prevText.match(SHREE_TRAILING_PREFIX_RE);
            if (pm) {
              prevT.textContent = pm[1];
              currT.textContent = pm[2] + currTxt;
              if (/^\s|\s$/.test(prevT.textContent)) prevT.setAttributeNS(XML_NS, "xml:space", "preserve");
              if (/^\s|\s$/.test(currT.textContent)) currT.setAttributeNS(XML_NS, "xml:space", "preserve");
              if (!prevT.textContent) {
                container.removeChild(prevRun);
                mergedCount++;
              }
            }
          }
        }

        if (pulled) {
          if (/^\s|\s$/.test(prevT.textContent)) {
            prevT.setAttributeNS(XML_NS, "xml:space", "preserve");
          }
          if (!currT.textContent) {
            container.removeChild(node);
            mergedCount++;
            continue;
          }
          if (/^\s|\s$/.test(currT.textContent)) {
            currT.setAttributeNS(XML_NS, "xml:space", "preserve");
          }
        }
      }

      prevRun = node;
      prevRPrSig = sig;
    } else if (node.nodeType === 1) {
      prevRun = null;
      prevRPrSig = null;
    }
  }
  return mergedCount;
}

function splitMixedDevanagariSegments(text) {
  const segments = [];
  const re = /([\u0900-\u097F]+(?:[\s.,;:!?'"()\-\u2014\u2013/]*[\u0900-\u097F]+)*)|([^\u0900-\u097F]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[1]) segments.push({ isDev: true, text: m[1] });
    else if (m[2]) segments.push({ isDev: false, text: m[2] });
  }
  return segments;
}

function cloneRunSkeletonWithoutContent(rEl) {
  const clone = rEl.cloneNode(false);
  for (const ch of Array.from(rEl.childNodes)) {
    if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
      clone.appendChild(ch.cloneNode(true));
      break;
    }
  }
  return clone;
}

const SHREE_SPECIAL_CHAR_RE = /[$>{}\[\]|©ª§±…¶^_~\u0080-\u024F\u2018-\u203A]/;
const COMMON_ENGLISH_WORD_RE = /\b(the|and|for|with|that|this|from|have|has|was|were|are|you|your|not|but|can|will|what|when|where|which|who|how|into|about|more|some|such|only|also|very|than|then|there|their|these|those|been|being|would|could|should|page|chapter|note|english|meaning|copyright|all|rights|reserved|email|http|https|www|com|org|pdf|docx)\b/gi;

function isLikelyEnglishRunInS2U(origText) {
  if (!origText || !LATIN_LETTER_RE.test(origText)) return false;
  if (SHREE_SPECIAL_CHAR_RE.test(origText)) return false;
  if (/https?:\/\/|www\.|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(origText)) return true;
  const words = origText.trim().split(/\s+/);
  if (words.length < 3) return false;
  const engMatches = origText.match(COMMON_ENGLISH_WORD_RE);
  return Boolean(engMatches && engMatches.length >= 2);
}

function looksLikeShreeDevText(text) {
  return /H\$|Am[o¡°|}]?|B©|[QRSTNLïðÅÇÈ]>|[\{\}©ª§±…¶^_~À-ÿ]|\$\$/.test(text);
}

function detectDocumentDirection(parsedDocs, docHasDefaultShreeFont, fallbackDir) {
  let uniScore = 0;
  let shreeScore = docHasDefaultShreeFont ? 4 : 0;

  for (const { doc } of parsedDocs) {
    const runs = doc.getElementsByTagNameNS(W_NS, "r");
    const limit = Math.min(runs.length, 300);
    for (let i = 0; i < limit; i++) {
      const rEl = runs[i];
      if (isInsideMathNode(rEl)) continue;
      const fNames = getRunFontNames(rEl);
      if (fNames.some(isNonConvertFontName)) continue;
      if (fNames.some(isShreeFontName)) shreeScore += 3;
      if (fNames.some((n) => UNICODE_DEV_FONT_RE.test(n))) uniScore += 2;
      const tNodes = rEl.getElementsByTagNameNS(W_NS, "t");
      for (let j = 0; j < tNodes.length; j++) {
        const txt = tNodes[j].textContent || "";
        if (!txt.trim()) continue;
        if (DEVANAGARI_LETTERS_RE.test(txt)) uniScore += 5;
        else if (looksLikeShreeDevText(txt)) shreeScore += 3;
      }
    }
    if (uniScore > 40 || shreeScore > 40) break;
  }

  if (uniScore === 0 && shreeScore === 0) return fallbackDir;
  return shreeScore > uniScore ? "s2u" : "u2s";
}

async function fetchWorkerChunkWithRetry(endpoint, payloadBase, slice, retries = 3, getAuthToken = null) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const idToken = typeof getAuthToken === "function" ? await getAuthToken() : "";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payloadBase, ...(idToken ? { id_token: idToken } : {}), items: slice })
      });
      if (!resp.ok) throw new Error(`Server HTTP ${resp.status}`);
      const data = await resp.json();
      if (!data || !data.ok || !Array.isArray(data.results)) {
        throw new Error((data && data.error) || "Server conversion failed");
      }
      return data;
    } catch (err) {
      if (attempt === retries) {
        if (slice.length > 80) {
          const mid = Math.ceil(slice.length / 2);
          const left = await fetchWorkerChunkWithRetry(endpoint, payloadBase, slice.slice(0, mid), 1, getAuthToken);
          const right = await fetchWorkerChunkWithRetry(endpoint, payloadBase, slice.slice(mid), 1, getAuthToken);
          return {
            ok: true,
            results: [...left.results, ...right.results],
            qa: {
              totalItems: (left.qa?.totalItems || 0) + (right.qa?.totalItems || 0),
              cleanItems: (left.qa?.cleanItems || 0) + (right.qa?.cleanItems || 0),
              issueItems: (left.qa?.issueItems || 0) + (right.qa?.issueItems || 0),
              leftoverCount: (left.qa?.leftoverCount || 0) + (right.qa?.leftoverCount || 0),
              puaCount: (left.qa?.puaCount || 0) + (right.qa?.puaCount || 0),
              danglingRephCount: (left.qa?.danglingRephCount || 0) + (right.qa?.danglingRephCount || 0),
              samples: [...(left.qa?.samples || []), ...(right.qa?.samples || [])].slice(0, 5)
            }
          };
        }
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
}

async function convertBatchViaWorker(items, options, onChunkProgress) {
  const qa = {
    ok: true,
    totalItems: 0,
    cleanItems: 0,
    issueItems: 0,
    completionPct: 100,
    remainingPct: 0,
    leftoverCount: 0,
    puaCount: 0,
    danglingRephCount: 0,
    samples: []
  };
  if (!items.length) return { results: [], qa };
  const endpoint = typeof API_URL !== "undefined" ? API_URL : "https://marathi-docx-converter.onrender.com";
  const remotePatches = typeof state !== "undefined" && Array.isArray(state.remotePatches) ? state.remotePatches : [];
  const results = new Array(items.length);

  const cacheMap = SESSION_CONV_CACHE[options.direction] || SESSION_CONV_CACHE.u2s;
  const cacheEligible = !options.convertDigits && remotePatches.length === 0 && options.dtpClean !== false;
  const uncachedIndices = [];
  const uncachedItems = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (cacheEligible && cacheMap.has(item)) {
      results[i] = cacheMap.get(item);
      qa.totalItems++;
      qa.cleanItems++;
    } else {
      uncachedIndices.push(i);
      uncachedItems.push(item);
    }
  }

  const cachedHits = items.length - uncachedItems.length;
  if (uncachedItems.length === 0) {
    if (onChunkProgress) onChunkProgress(items.length, items.length, 1, 1, 0, cachedHits);
    return { results, qa };
  }

  const MAX_ITEMS = uncachedItems.length > 5000 ? 4500 : 400;
  const MAX_CHARS = uncachedItems.length > 5000 ? 450000 : 80000;
  const chunks = [];
  let curStart = 0;
  while (curStart < uncachedItems.length) {
    let curEnd = curStart;
    let curChars = 0;
    while (curEnd < uncachedItems.length && (curEnd - curStart) < MAX_ITEMS) {
      const len = String(uncachedItems[curEnd] || "").length;
      if (curEnd > curStart && curChars + len > MAX_CHARS) break;
      curChars += len;
      curEnd++;
    }
    chunks.push({ start: curStart, slice: uncachedItems.slice(curStart, curEnd) });
    curStart = curEnd;
  }

  const payloadBase = {
    action: "convert_batch",
    direction: options.direction,
    dtpClean: options.dtpClean !== false,
    convertDigits: Boolean(options.convertDigits),
    remotePatches
  };

  const CONCURRENCY = 4;
  let nextIdx = 0;
  let completedChunks = 0;
  let completedItems = items.length - uncachedItems.length;
  let totalBytesTransferred = 0;
  const tNet0 = performance.now();

  async function workerLoop() {
    while (nextIdx < chunks.length) {
      const myIdx = nextIdx++;
      const ch = chunks[myIdx];
      const reqBytes = JSON.stringify(ch.slice).length;
      const data = await fetchWorkerChunkWithRetry(endpoint, payloadBase, ch.slice, 3, options.getAuthToken);
      const resBytes = JSON.stringify(data.results || []).length;
      totalBytesTransferred += reqBytes + resBytes;
      if (data.qa) {
        qa.totalItems += data.qa.totalItems || 0;
        qa.cleanItems += data.qa.cleanItems || 0;
        qa.issueItems += data.qa.issueItems || 0;
        qa.leftoverCount += data.qa.leftoverCount || 0;
        qa.puaCount += data.qa.puaCount || 0;
        qa.danglingRephCount += data.qa.danglingRephCount || 0;
        if (Array.isArray(data.qa.samples)) {
          for (const s of data.qa.samples) {
            if (qa.samples.length < 5) qa.samples.push(s);
          }
        }
      }
      for (let j = 0; j < ch.slice.length; j++) {
        const origIdx = uncachedIndices[ch.start + j];
        const outVal = data.results[j];
        results[origIdx] = outVal;
        if (cacheEligible && cacheMap.size < 25000) {
          cacheMap.set(ch.slice[j], outVal);
        }
      }
      completedChunks++;
      completedItems += ch.slice.length;
      const netSec = Math.max(0.05, (performance.now() - tNet0) / 1000);
      const netKbps = Math.max(1, Math.round((totalBytesTransferred / 1024) / netSec));
      if (onChunkProgress) {
        onChunkProgress(completedItems, items.length, completedChunks, chunks.length, netKbps, cachedHits);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, chunks.length) }, () => workerLoop()));
  qa.completionPct = qa.totalItems > 0 ? Number(((qa.cleanItems / qa.totalItems) * 100).toFixed(2)) : 100;
  qa.remainingPct = Number((100 - qa.completionPct).toFixed(2));
  qa.ok = qa.issueItems === 0;
  return { results, qa };
}

function loadFflateOnce() {
  if (window.fflate) return Promise.resolve(window.fflate);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/fflate@0.8.2/umd/index.js";
    s.async = true;
    s.onload = () => resolve(window.fflate);
    s.onerror = () => reject(new Error("Failed to load streaming engine (fflate)"));
    document.head.appendChild(s);
  });
}

function decodeXmlEntities(str) {
  if (!str || !str.includes("&")) return str;
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function encodeXmlEntities(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function extractRunFontsFromXml(runXml) {
  const m = runXml.match(/<w:rFonts\b([^>]*)\/?>/i);
  if (!m) return [];
  const attrs = m[1];
  const fonts = [];
  const re = /w:(?:ascii|hAnsi|cs|eastAsia)="([^"]+)"/gi;
  let fm;
  while ((fm = re.exec(attrs)) !== null) fonts.push(fm[1]);
  return fonts;
}

function rewriteRunFontXml(runXml, fontName) {
  const safeFont = encodeXmlEntities(fontName);
  const newTag = `<w:rFonts w:ascii="${safeFont}" w:hAnsi="${safeFont}" w:cs="${safeFont}" w:eastAsia="${safeFont}"/>`;
  if (/<w:rFonts\b[^>]*\/?>/i.test(runXml)) {
    return runXml.replace(/<w:rFonts\b[^>]*\/?>/i, newTag);
  }
  if (/<w:rPr\b[^>]*>/i.test(runXml)) {
    return runXml.replace(/<w:rPr\b[^>]*>/i, (m) => m + newTag);
  }
  return runXml.replace(/<w:r\b([^>]*)>/i, (m) => `${m}<w:rPr>${newTag}</w:rPr>`);
}

function isRunBoldXml(runXml) {
  const m = runXml.match(/<w:b(?:\s+w:val="([^"]*)")?\s*\/?>/i);
  if (!m) return false;
  const val = (m[1] || "").toLowerCase();
  return val !== "0" && val !== "false" && val !== "off";
}

// Reassemble split Shree-Dev / Unicode syllables across adjacent runs inside a paragraph XML string
function healSplitRunsInParagraphXml(pXml) {
  return pXml
    // Merge adjacent identical-rPr runs or split ligature markers ($, >, {, ©, matras)
    .replace(/(<w:t(?:\s[^>]*)?>)([^<]*)(<\/w:t>\s*<\/w:r>\s*<w:r\b[^>]*>(?:\s*<w:rPr>[\s\S]*?<\/w:rPr>)?\s*<w:t(?:\s[^>]*)?>)([$>{}\[\]|©ª²«´…m¡¢£¤°±rstuvwyþÿ¥o§¨\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963]+)(<\/w:t>)/g,
      (_, open1, txt1, mid, txt2, close2) => {
        const merged = txt1 + txt2;
        const safeOpen = /^\s|\s$/.test(merged) && !/xml:space=/.test(open1)
          ? open1.replace("<w:t", '<w:t xml:space="preserve"')
          : open1;
        return `${safeOpen}${merged}${mid}${close2}`;
      }
    )
    // Pull trailing '{' or '[' or 'p' or 'q' (short-i prefix) onto the next run's consonant
    .replace(/(<w:t(?:\s[^>]*)?>)([^<]*?)([{\[pq]+)(<\/w:t>\s*<\/w:r>\s*<w:r\b[^>]*>(?:\s*<w:rPr>[\s\S]*?<\/w:rPr>)?\s*<w:t(?:\s[^>]*)?>)([^<\s][^<]*)(<\/w:t>)/g,
      (_, open1, head1, prefixI, mid, txt2, close2) => {
        const safeOpen1 = /^\s|\s$/.test(head1) && !/xml:space=/.test(open1)
          ? open1.replace("<w:t", '<w:t xml:space="preserve"')
          : open1;
        return `${safeOpen1}${head1}${mid}${prefixI}${txt2}${close2}`;
      }
    );
}

async function convertHugeDocxStreaming(file, buffer, options, emit) {
  const t0 = performance.now();
  const fflate = await loadFflateOnce();
  const fileU8 = new Uint8Array(buffer);
  const partPattern = options.headersFooters
    ? /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/i
    : /^word\/document\.xml$/i;

  emit(10, "Streaming huge DOCX...", "Scanning unique paragraphs & runs");

  const uniqueMap = new Map();
  const uniqueTexts = [];
  let docHasDefaultShreeFont = false;
  let detectUniCount = 0;
  let detectShreeCount = 0;
  let detectSamples = 0;
  let totalRunsScanned = 0;
  let partsProcessed = 0;

  const streamScanXml = (entry, onPara) => {
    const decoder = new TextDecoder("utf-8");
    let carry = "";
    entry.ondata = (err, chunk, final) => {
      if (err) throw err;
      const text = decoder.decode(chunk, { stream: !final });
      let buf = carry + text;
      const lastClose = buf.lastIndexOf("</w:p>");
      if (lastClose !== -1) {
        const proc = buf.slice(0, lastClose + 6);
        carry = buf.slice(lastClose + 6);
        onPara(proc);
      } else {
        carry = buf;
      }
      if (final && carry) {
        onPara(carry);
        carry = "";
      }
    };
  };

  const stylesChunks = [];
  await new Promise((resolve, reject) => {
    try {
      const unzip = new fflate.Unzip();
      unzip.register(fflate.UnzipInflate);
      unzip.onfile = (entry) => {
        if (entry.name === "word/styles.xml") {
          const dec = new TextDecoder("utf-8");
          entry.ondata = (err, chunk, final) => {
            if (err) return reject(err);
            stylesChunks.push(dec.decode(chunk, { stream: !final }));
          };
          entry.start();
          return;
        }
        if (!partPattern.test(entry.name)) return;
        partsProcessed++;
        const runRe = /<w:r\b[^>]*>[\s\S]*?<\/w:r>/g;
        const tRe = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
        streamScanXml(entry, (sliceStr) => {
          const healed = healSplitRunsInParagraphXml(sliceStr);
          let rm;
          runRe.lastIndex = 0;
          while ((rm = runRe.exec(healed)) !== null) {
            const runXml = rm[0];
            const fonts = extractRunFontsFromXml(runXml);
            if (fonts.some(isNonConvertFontName)) continue;
            const hasShreeFont = fonts.some(isShreeFontName);
            let tm;
            tRe.lastIndex = 0;
            while ((tm = tRe.exec(runXml)) !== null) {
              const decoded = decodeXmlEntities(tm[1]);
              if (!decoded || !decoded.trim()) continue;
              if (NON_DEV_INDIC_RE.test(decoded)) continue;
              totalRunsScanned++;
              if (detectSamples < 400) {
                detectSamples++;
                if (DEVANAGARI_LETTERS_RE.test(decoded)) detectUniCount += 3;
                else if (hasShreeFont || looksLikeShreeDevText(decoded)) detectShreeCount += 2;
              }
              if (DEVANAGARI_RE.test(decoded) || hasShreeFont || looksLikeShreeDevText(decoded)) {
                if (!uniqueMap.has(decoded)) {
                  uniqueMap.set(decoded, uniqueTexts.length);
                  uniqueTexts.push(decoded);
                }
              }
            }
          }
        });
        entry.start();
      };
      (async () => {
        const STEP = 1024 * 1024;
        for (let off = 0; off < fileU8.length; off += STEP) {
          const end = Math.min(fileU8.length, off + STEP);
          unzip.push(fileU8.subarray(off, end), end >= fileU8.length);
          emit(10 + Math.round((end / fileU8.length) * 18), "Pass 1/3: Scanning XML...", `${uniqueTexts.length.toLocaleString()} unique runs`);
          await new Promise((r) => setTimeout(r, 0));
        }
        resolve();
      })().catch(reject);
    } catch (e) {
      reject(e);
    }
  });

  if (stylesChunks.length > 0) {
    const stStr = stylesChunks.join("");
    if (SHREE_FONT_RE.test(stStr)) docHasDefaultShreeFont = true;
  }

  if (options.autoDetect !== false) {
    if (detectUniCount > detectShreeCount && options.direction !== "u2s") {
      options.direction = "u2s";
      options.targetFont = "SHREE-DEV7-0708";
    } else if ((detectShreeCount > detectUniCount || docHasDefaultShreeFont) && detectUniCount === 0 && options.direction !== "s2u") {
      options.direction = "s2u";
      options.targetFont = "Noto Serif Devanagari";
      options.forceShree = true;
    }
  }

  const activeUniqueTexts = [];
  const activeMap = new Map();
  for (const txt of uniqueTexts) {
    const isDev = DEVANAGARI_LETTERS_RE.test(txt);
    if (options.direction === "u2s" && isDev) {
      activeMap.set(txt, activeUniqueTexts.length);
      activeUniqueTexts.push(txt);
    } else if (options.direction === "s2u" && !isDev) {
      activeMap.set(txt, activeUniqueTexts.length);
      activeUniqueTexts.push(txt);
    }
  }

  emit(30, "Pass 2/3: Converting text...", `${activeUniqueTexts.length.toLocaleString()} unique / ${totalRunsScanned.toLocaleString()} runs`);

  const { results: convertedUnique, qa } = await convertBatchViaWorker(
    activeUniqueTexts,
    options,
    (doneItems, totalItems, doneChunks, totalChunks, netKbps = 0, cachedHits = 0) => {
      const pct = 30 + Math.round((doneItems / Math.max(1, totalItems)) * 45);
      emit(pct, "Pass 2/3: Cloud Engine...", `${doneItems.toLocaleString()}/${totalItems.toLocaleString()} • Batch ${doneChunks}/${totalChunks}`, netKbps, { doneItems, cachedHits });
    }
  );

  const u2sBoldFont =
    options.targetFont && /0?708\b/i.test(options.targetFont)
      ? options.targetFont.replace(/0?708\b/i, "0709")
      : "SHREE-DEV7-0709";

  emit(78, "Pass 3/3: Streaming & packing DOCX...", "Writing converted XML chunks");

  const outZipChunks = [];
  const encoder = new TextEncoder();
  let runsConverted = 0;
  const previewSamples = [];

  await new Promise((resolve, reject) => {
    try {
      const outZip = new fflate.Zip((err, chunk, final) => {
        if (err) return reject(err);
        if (chunk) outZipChunks.push(chunk);
        if (final) resolve();
      });

      const unzip2 = new fflate.Unzip();
      unzip2.register(fflate.UnzipInflate);
      unzip2.onfile = (entry) => {
        const zf = new fflate.ZipDeflate(entry.name, { level: 1 });
        outZip.add(zf);

        if (entry.name === "word/styles.xml") {
          const dec = new TextDecoder("utf-8");
          let stBuf = "";
          entry.ondata = (err, chunk, final) => {
            if (err) return reject(err);
            stBuf += dec.decode(chunk, { stream: !final });
            if (final) {
              if (options.direction === "s2u") {
                stBuf = stBuf.replace(/SHREE-DEV7-\d+E?/gi, options.targetFont);
              }
              zf.push(encoder.encode(stBuf), true);
            }
          };
          entry.start();
          return;
        }

        if (!partPattern.test(entry.name)) {
          entry.ondata = (err, chunk, final) => {
            if (err) return reject(err);
            zf.push(chunk, final);
          };
          entry.start();
          return;
        }

        const dec = new TextDecoder("utf-8");
        let carry = "";
        const runRe = /<w:r\b[^>]*>[\s\S]*?<\/w:r>/g;
        const tRe = /(<w:t(?:\s[^>]*)?>)([^<]*)(<\/w:t>)/g;

        const transformSlice = (sliceStr) => {
          const healed = healSplitRunsInParagraphXml(sliceStr);
          return healed.replace(runRe, (runXml) => {
            const fonts = extractRunFontsFromXml(runXml);
            if (fonts.some(isNonConvertFontName)) return runXml;
            const hasShreeFont = fonts.some(isShreeFontName);
            const hasOtherExplicitFont = fonts.length > 0 && !hasShreeFont;
            const boldRun = isRunBoldXml(runXml);
            let changed = false;

            const updatedRun = runXml.replace(tRe, (fullT, openT, rawInner, closeT) => {
              const decoded = decodeXmlEntities(rawInner);
              if (!decoded || !decoded.trim() || NON_DEV_INDIC_RE.test(decoded)) return fullT;
              const idx = activeMap.get(decoded);
              if (idx === undefined) return fullT;
              if (options.direction === "s2u") {
                const should = hasShreeFont || (!hasOtherExplicitFont && docHasDefaultShreeFont) || (options.forceShree && looksLikeShreeDevText(decoded));
                if (!should) return fullT;
              }
              const conv = convertedUnique[idx];
              if (conv === undefined) return fullT;
              changed = true;
              runsConverted++;
              if (previewSamples.length < 5 && entry.name === "word/document.xml") {
                previewSamples.push({ before: decoded.trim(), after: conv.trim() });
              }
              let openOut = openT;
              if (/^\s|\s$/.test(conv) && !/xml:space=/.test(openOut)) {
                openOut = openOut.replace("<w:t", '<w:t xml:space="preserve"');
              }
              return openOut + encodeXmlEntities(conv) + closeT;
            });

            if (!changed) return runXml;
            const dstFont = options.direction === "u2s" ? (boldRun ? u2sBoldFont : options.targetFont) : options.targetFont;
            let outRun = rewriteRunFontXml(updatedRun, dstFont);
            if (options.direction === "s2u") {
              outRun = outRun.replace(/<w:spacing\b[^>]*w:val="-\d+"[^>]*\/>/gi, "");
              outRun = outRun.replace(/<w:w\b[^>]*w:val="(?:[1-9]?\d)"[^>]*\/>/gi, "");
            }
            return outRun;
          });
        };

        entry.ondata = (err, chunk, final) => {
          if (err) return reject(err);
          const text = dec.decode(chunk, { stream: !final });
          const buf = carry + text;
          const lastClose = buf.lastIndexOf("</w:p>");
          if (lastClose !== -1) {
            const proc = buf.slice(0, lastClose + 6);
            carry = buf.slice(lastClose + 6);
            zf.push(encoder.encode(transformSlice(proc)), final && !carry);
          } else {
            carry = buf;
          }
          if (final && carry) {
            zf.push(encoder.encode(transformSlice(carry)), true);
            carry = "";
          } else if (final && !carry && lastClose === -1) {
            zf.push(new Uint8Array(0), true);
          }
        };
        entry.start();
      };

      (async () => {
        const STEP = 1024 * 1024;
        for (let off = 0; off < fileU8.length; off += STEP) {
          const end = Math.min(fileU8.length, off + STEP);
          unzip2.push(fileU8.subarray(off, end), end >= fileU8.length);
          emit(78 + Math.round((end / fileU8.length) * 20), "Pass 3/3: Packing DOCX...", `${runsConverted.toLocaleString()} runs written`);
          await new Promise((r) => setTimeout(r, 0));
        }
        outZip.end();
      })().catch(reject);
    } catch (e) {
      reject(e);
    }
  });

  const outBlob = new Blob(outZipChunks, {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  });
  const elapsedMs = Math.round(performance.now() - t0);
  const baseName = file.name.replace(/\.docx$/i, "");
  const suffix = options.direction === "u2s" ? "_ShreeDev0708" : "_Unicode";
  emit(100, "Conversion Complete!", `${runsConverted.toLocaleString()} runs • ${elapsedMs} ms`);

  return {
    originalName: file.name,
    outputName: `${baseName}${suffix}.docx`,
    blob: outBlob,
    sizeBytes: outBlob.size,
    partsProcessed,
    runsMerged: 0,
    runsConverted,
    elapsedMs,
    detectedDirection: options.direction,
    previewSamples,
    qa
  };
}

async function convertDocxFile(file, options) {
  const t0 = performance.now();
  const emit = (pct, stage, detail = "", netKbps = 0, extra = {}) => {
    if (typeof options.onProgress === "function") {
      const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
      const elapsedSec = (elapsedMs / 1000).toFixed(1);
      const etaSec = pct > 5 && pct < 100 ? Math.max(0.1, Number((((elapsedMs / pct) * (100 - pct)) / 1000).toFixed(1))) : 0;
      const netSpeed = netKbps >= 1024 ? `${(netKbps / 1024).toFixed(2)} MB/s` : netKbps > 0 ? `${netKbps} KB/s` : "";
      const runsPerSec = extra.doneItems ? Math.round(extra.doneItems / Math.max(0.1, elapsedMs / 1000)) : 0;
      options.onProgress({
        pct,
        stage,
        detail,
        elapsedMs,
        elapsedSec,
        etaSec,
        netKbps,
        netSpeed,
        runsPerSec,
        cachedHits: extra.cachedHits || 0,
        detectedDir: options.direction
      });
    }
  };

  emit(5, "Reading DOCX file...", `${Math.max(1, Math.round(file.size / 1024))} KB`);
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  let totalUncompressedXml = 0;
  for (const [p, zObj] of Object.entries(zip.files)) {
    if (/^word\/.*\.xml$/i.test(p) && zObj._data && typeof zObj._data.uncompressedSize === "number") {
      totalUncompressedXml += zObj._data.uncompressedSize;
    }
  }
  if (totalUncompressedXml > 15 * 1024 * 1024) {
    return await convertHugeDocxStreaming(file, buffer, options, emit);
  }

  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  const partPattern = options.headersFooters
    ? /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/i
    : /^word\/document\.xml$/i;

  let partsProcessed = 0;
  let runsMerged = 0;
  let runsConverted = 0;
  const previewSamples = [];

  let docHasDefaultShreeFont = false;
  let docDefaultLatinFont = "Calibri";
  let stylesDoc = null;
  let boldStyleIds = new Set();
  const stylesFile = zip.file("word/styles.xml");
  if (stylesFile) {
    const stylesXmlStr = await stylesFile.async("string");
    stylesDoc = parser.parseFromString(stylesXmlStr, "application/xml");
    boldStyleIds = collectBoldStyleIds(stylesDoc);
    const rFontsList = stylesDoc.getElementsByTagNameNS(W_NS, "rFonts");
    for (const rf of Array.from(rFontsList)) {
      for (const attr of ["ascii", "hAnsi", "cs", "eastAsia"]) {
        const val = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
        if (val && isShreeFontName(val)) docHasDefaultShreeFont = true;
        if (
          (attr === "ascii" || attr === "hAnsi") &&
          val &&
          !isShreeFontName(val) &&
          !UNICODE_DEV_FONT_RE.test(val) &&
          !isNonConvertFontName(val) &&
          docDefaultLatinFont === "Calibri"
        ) {
          docDefaultLatinFont = val;
        }
      }
    }
  }

  emit(12, "Unpacking XML parts...", "Parsing document structure");
  const xmlPaths = Object.keys(zip.files).filter((p) => partPattern.test(p));
  const parsedDocs = [];
  for (const path of xmlPaths) {
    const xmlStr = await zip.file(path).async("string");
    const doc = parser.parseFromString(xmlStr, "application/xml");
    partsProcessed++;
    parsedDocs.push({ path, doc });
  }

  if (options.autoDetect !== false) {
    const detected = detectDocumentDirection(parsedDocs, docHasDefaultShreeFont, options.direction);
    if (detected !== options.direction) {
      options.direction = detected;
      options.targetFont = detected === "u2s" ? "SHREE-DEV7-0708" : "Noto Serif Devanagari";
      options.forceShree = detected === "s2u";
    }
  }

  const u2sBoldFont =
    options.targetFont && /0?708\b/i.test(options.targetFont)
      ? options.targetFont.replace(/0?708\b/i, "0709")
      : "SHREE-DEV7-0709";

  emit(20, `Font Detected: ${options.direction === "u2s" ? "Unicode → SHREE-DEV7" : "SHREE-DEV7 → Unicode"}`, `${partsProcessed} XML part(s)`);

  if (stylesDoc) {
    const rFontsList = stylesDoc.getElementsByTagNameNS(W_NS, "rFonts");
    let stylesModified = false;
    for (const rf of Array.from(rFontsList)) {
      const parentStyle = rf.parentNode && rf.parentNode.parentNode;
      const styleId = parentStyle && parentStyle.localName === "style"
        ? (parentStyle.getAttributeNS(W_NS, "styleId") || parentStyle.getAttribute("w:styleId"))
        : null;
      const isBoldStyle = Boolean(styleId && boldStyleIds.has(styleId));
      const shreeStyleFont = isBoldStyle ? u2sBoldFont : options.targetFont;

      for (const attr of ["ascii", "hAnsi", "cs", "eastAsia"]) {
        const val = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
        if (options.direction === "s2u" && val && isShreeFontName(val)) {
          rf.setAttributeNS(W_NS, "w:" + attr, options.targetFont);
          stylesModified = true;
        } else if (options.direction === "u2s" && val && UNICODE_DEV_FONT_RE.test(val)) {
          if (attr === "ascii" || attr === "hAnsi") {
            rf.setAttributeNS(W_NS, "w:" + attr, docDefaultLatinFont);
          } else {
            rf.setAttributeNS(W_NS, "w:" + attr, shreeStyleFont);
          }
          stylesModified = true;
        }
      }
    }
    if (stylesModified) {
      zip.file("word/styles.xml", serializer.serializeToString(stylesDoc));
    }
  }

  const pendingJobs = [];
  for (let pIdx = 0; pIdx < parsedDocs.length; pIdx++) {
    const { path, doc } = parsedDocs[pIdx];
    if (options.direction === "s2u") {
      for (const pEl of Array.from(doc.getElementsByTagNameNS(W_NS, "p"))) {
        preserveParagraphLineSpacing(doc, pEl);
      }
      for (const pPr of Array.from(doc.getElementsByTagNameNS(W_NS, "pPr"))) {
        for (const rPr of Array.from(pPr.childNodes)) {
          if (rPr.nodeType === 1 && rPr.localName === "rPr" && rPr.namespaceURI === W_NS) {
            const rf = rPr.getElementsByTagNameNS(W_NS, "rFonts")[0];
            if (rf) {
              for (const attr of ["ascii", "hAnsi", "cs", "eastAsia"]) {
                const v = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
                if (v && isShreeFontName(v)) rf.setAttributeNS(W_NS, "w:" + attr, options.targetFont);
              }
            }
          }
        }
      }
    }
    if (options.mergeRuns !== false) {
      const containers = [
        ...Array.from(doc.getElementsByTagNameNS(W_NS, "p")),
        ...Array.from(doc.getElementsByTagNameNS(W_NS, "hyperlink")),
        ...Array.from(doc.getElementsByTagNameNS(W_NS, "ins"))
      ];
      for (const c of containers) {
        runsMerged += mergeRunsInContainer(c, serializer);
      }
    }

    const allRuns = Array.from(doc.getElementsByTagNameNS(W_NS, "r"));
    for (const rEl of allRuns) {
      if (isInsideMathNode(rEl)) continue;

      const tNodes = Array.from(rEl.getElementsByTagNameNS(W_NS, "t"));
      if (tNodes.length === 0) continue;

      const runFontNames = getRunFontNames(rEl);
      if (runFontNames.some(isNonConvertFontName)) continue;

      const hasExplicitShreeFont = runFontNames.some(isShreeFontName);
      const hasBoldShreeFont = runFontNames.some((n) => SHREE_BOLD_FONT_RE.test(n));
      const latinFontForRun = getPreferredLatinFont(rEl, docDefaultLatinFont);

      if (options.direction === "u2s") {
        const boldRun = isRunBold(rEl, boldStyleIds);
        const runTargetFont = boldRun ? u2sBoldFont : options.targetFont;

        if (options.preserveLatin !== false) {
          let hasMixedOrMultiT = false;
          for (const tNode of tNodes) {
            const rawTxt = tNode.textContent || "";
            if (DEVANAGARI_RE.test(rawTxt) && /[^\u0900-\u097F\s0-9.,;:!?'"()\-\u2014\u2013/&\[\]\u2060\u200C\u200D]/.test(rawTxt)) {
              hasMixedOrMultiT = true;
              break;
            }
          }

          if (hasMixedOrMultiT && rEl.parentNode) {
            const parent = rEl.parentNode;
            let splitHappened = false;
            const expandedNodes = [];

            for (const ch of Array.from(rEl.childNodes)) {
              if (ch.nodeType !== 1) continue;
              if (ch.localName === "rPr" && ch.namespaceURI === W_NS) continue;

              if (ch.localName === "t" && ch.namespaceURI === W_NS) {
                const origText = normalizeSplitVowels(ch.textContent || "");
                const segments = DEVANAGARI_RE.test(origText)
                  ? splitMixedDevanagariSegments(origText)
                  : [{ isDev: false, text: origText }];

                if (segments.length > 1) splitHappened = true;

                for (const seg of segments) {
                  const newRun = cloneRunSkeletonWithoutContent(rEl);
                  const newT = doc.createElementNS(W_NS, "w:t");
                  if (seg.isDev) {
                    newT.textContent = seg.text;
                    if (/^\s|\s$/.test(seg.text)) newT.setAttributeNS(XML_NS, "xml:space", "preserve");
                    newRun.appendChild(newT);
                    pendingJobs.push({ doc, rEl: newRun, tNode: newT, text: seg.text, path, targetFont: runTargetFont });
                  } else {
                    const cleanLatin = seg.text.replace(/[\u2060\u200C\u200D\uFEFF]/g, "");
                    newT.textContent = cleanLatin;
                    if (/^\s|\s$/.test(cleanLatin)) newT.setAttributeNS(XML_NS, "xml:space", "preserve");
                    newRun.appendChild(newT);
                    if (LATIN_LETTER_RE.test(cleanLatin)) {
                      setRunFont(doc, newRun, latinFontForRun);
                    }
                  }
                  expandedNodes.push(newRun);
                }
              } else {
                const passthroughRun = cloneRunSkeletonWithoutContent(rEl);
                passthroughRun.appendChild(ch.cloneNode(true));
                expandedNodes.push(passthroughRun);
              }
            }

            if (splitHappened && expandedNodes.length > 0) {
              for (const nodeToInsert of expandedNodes) {
                parent.insertBefore(nodeToInsert, rEl);
              }
              parent.removeChild(rEl);
              continue;
            }
          }
        }

        for (const tNode of tNodes) {
          const origText = normalizeSplitVowels(tNode.textContent || "");
          if (!origText.trim()) continue;

          if (NON_DEV_INDIC_RE.test(origText)) continue;
          if (!DEVANAGARI_RE.test(origText)) {
            if (/[\u2060\u200C\u200D\uFEFF\u00AD]/.test(origText)) {
              tNode.textContent = origText.replace(/[\u2060\u200C\u200D\uFEFF\u00AD]/g, "");
            }
            if (options.preserveLatin !== false && LATIN_LETTER_RE.test(origText)) {
              setRunFont(doc, rEl, latinFontForRun);
            }
            continue;
          }

          pendingJobs.push({ doc, rEl, tNode, text: origText, path, targetFont: runTargetFont });
        }
      } else {
        for (const tNode of tNodes) {
          const origText = tNode.textContent || "";
          if (!origText.trim()) {
            if (hasExplicitShreeFont) {
              setRunFont(doc, rEl, options.targetFont);
              if (hasBoldShreeFont) ensureRunBoldTag(doc, rEl);
            }
            continue;
          }

          if (NON_DEV_INDIC_RE.test(origText)) continue;
          if (DEVANAGARI_LETTERS_RE.test(origText)) {
            if (hasExplicitShreeFont) {
              setRunFont(doc, rEl, options.targetFont);
              if (hasBoldShreeFont) ensureRunBoldTag(doc, rEl);
            }
            continue;
          }

          const hasOtherExplicitFont = runFontNames.length > 0 && !hasExplicitShreeFont;
          const shouldConvert =
            hasExplicitShreeFont ||
            (!hasOtherExplicitFont && docHasDefaultShreeFont) ||
            (options.forceShree && looksLikeShreeDevText(origText));

          if (!shouldConvert) continue;
          pendingJobs.push({ doc, rEl, tNode, text: origText, path, targetFont: options.targetFont, ensureBold: hasBoldShreeFont, latinFont: latinFontForRun });
        }
      }
    }
  }

  const uniqueMap = new Map();
  const uniqueTexts = [];
  for (const job of pendingJobs) {
    if (!uniqueMap.has(job.text)) {
      uniqueMap.set(job.text, uniqueTexts.length);
      uniqueTexts.push(job.text);
    }
  }

  emit(30, "Converting text...", `${uniqueTexts.length} unique / ${pendingJobs.length} total runs`);

  const { results: convertedUnique, qa } = await convertBatchViaWorker(
    uniqueTexts,
    options,
    (doneItems, totalItems, doneChunks, totalChunks, netKbps = 0, cachedHits = 0) => {
      const pct = 30 + Math.round((doneItems / Math.max(1, totalItems)) * 45);
      emit(pct, "Step 3/5: Converting via Cloud Engine...", `${doneItems}/${totalItems} runs • Batch ${doneChunks}/${totalChunks}`, netKbps, { doneItems, cachedHits });
    }
  );

  emit(78, "Applying converted text...", `${pendingJobs.length} runs`);
  for (const job of pendingJobs) {
    const idx = uniqueMap.get(job.text);
    const converted = convertedUnique[idx] ?? job.text;
    if (options.direction === "s2u" && isLikelyEnglishRunInS2U(job.text)) {
      setRunFont(job.doc, job.rEl, job.latinFont || docDefaultLatinFont);
      continue;
    }
    job.tNode.textContent = converted;
    if (/^\s|\s$/.test(converted)) {
      job.tNode.setAttributeNS(XML_NS, "xml:space", "preserve");
    }
    setRunFont(job.doc, job.rEl, job.targetFont || options.targetFont);
    if (job.ensureBold) {
      ensureRunBoldTag(job.doc, job.rEl);
    }
    if (previewSamples.length < 5 && job.path === "word/document.xml") {
      previewSamples.push({ before: job.text.trim(), after: converted.trim() });
    }
    runsConverted++;
  }

  emit(85, "Merging & QA cleanup...", "Polishing matras & XML");
  for (const { path, doc } of parsedDocs) {
    if (options.direction === "s2u") {
      const C_DEV_STR = "[\u0915-\u0939\u0958-\u095F\u0933]";
      const RE_LEADING_CLUSTER = new RegExp(`^((?:${C_DEV_STR}\u093C?\u094D)*${C_DEV_STR}\u093C?)([\\s\\S]*)$`);
      const RE_LEADING_CONS = new RegExp(`^(${C_DEV_STR})([\\s\\S]*)$`);

      const allP = doc.getElementsByTagNameNS(W_NS, "p");
      for (let pi = 0; pi < allP.length; pi++) {
        const allT = Array.from(allP[pi].getElementsByTagNameNS(W_NS, "t"));
        for (let ti = 1; ti < allT.length; ti++) {
          let prev = allT[ti - 1].textContent || "";
          let curr = allT[ti].textContent || "";
          if (!prev || !curr) continue;

          if (prev.endsWith("\u093C")) {
            const mC = curr.match(RE_LEADING_CONS);
            if (mC) {
              prev = prev.slice(0, -1);
              curr = mC[1] + "\u093C" + mC[2];
              allT[ti - 1].textContent = prev;
              allT[ti].textContent = curr;
            }
          }

          if (prev.endsWith("\u093F\u093C\u0902")) {
            const mCl = curr.match(RE_LEADING_CLUSTER);
            if (mCl) {
              prev = prev.slice(0, -3);
              curr = mCl[1] + "\u093C\u093F\u0902" + mCl[2];
              allT[ti - 1].textContent = prev;
              allT[ti].textContent = curr;
            }
          } else if (prev.endsWith("\u093F\u093C")) {
            const mCl = curr.match(RE_LEADING_CLUSTER);
            if (mCl) {
              prev = prev.slice(0, -2);
              curr = mCl[1] + "\u093C\u093F" + mCl[2];
              allT[ti - 1].textContent = prev;
              allT[ti].textContent = curr;
            }
          } else if (prev.endsWith("\u093F\u0902")) {
            const mCl = curr.match(RE_LEADING_CLUSTER);
            if (mCl) {
              prev = prev.slice(0, -2);
              curr = mCl[1] + "\u093F\u0902" + mCl[2];
              allT[ti - 1].textContent = prev;
              allT[ti].textContent = curr;
            }
          } else if (prev.endsWith("\u093F")) {
            const mCl = curr.match(RE_LEADING_CLUSTER);
            if (mCl) {
              prev = prev.slice(0, -1);
              curr = mCl[1] + "\u093F" + mCl[2];
              allT[ti - 1].textContent = prev;
              allT[ti].textContent = curr;
            }
          }

          if (prev.endsWith("अ") && curr.startsWith("ा")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "आ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("अ") && curr.startsWith("े")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ए";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("अ") && curr.startsWith("ै")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ऐ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("अ") && curr.startsWith("ो")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ओ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("अ") && curr.startsWith("ौ")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "औ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("अ") && curr.startsWith("ॅ")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ॲ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("अ") && curr.startsWith("ॉ")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ऑ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("आ") && curr.startsWith("े")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ओ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("आ") && curr.startsWith("ै")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "औ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("आ") && curr.startsWith("ॅ")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ऑ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ए") && curr.startsWith("े")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ऐ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ा") && curr.startsWith("े")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ो";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ा") && curr.startsWith("ै")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ौ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ा") && curr.startsWith("ॅ")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ॉ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("े") && curr.startsWith("ा")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ो";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ै") && curr.startsWith("ा")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ौ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ो") && curr.startsWith("े")) {
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ौ") && curr.startsWith("ै")) {
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ा") && curr.startsWith("ा")) {
            allT[ti].textContent = curr.slice(1);
          }
        }
      }
    }

    if (options.mergeRuns !== false) {
      const containers = [
        ...Array.from(doc.getElementsByTagNameNS(W_NS, "p")),
        ...Array.from(doc.getElementsByTagNameNS(W_NS, "hyperlink")),
        ...Array.from(doc.getElementsByTagNameNS(W_NS, "ins"))
      ];
      for (const c of containers) {
        runsMerged += mergeRunsInContainer(c, serializer);
      }
    }

    if (options.direction === "s2u") {
      const allFinalT = doc.getElementsByTagNameNS(W_NS, "t");
      for (let fi = 0; fi < allFinalT.length; fi++) {
        let s = allFinalT[fi].textContent || "";
        if (!s || !DEVANAGARI_RE.test(s)) continue;
        const origS = s;
        s = s
          .replace(/अा/g, "आ")
          .replace(/अे/g, "ए")
          .replace(/अै/g, "ऐ")
          .replace(/अो/g, "ओ")
          .replace(/अौ/g, "औ")
          .replace(/अॅ/g, "ॲ")
          .replace(/अॉ/g, "ऑ")
          .replace(/आे/g, "ओ")
          .replace(/आै/g, "औ")
          .replace(/आॅ/g, "ऑ")
          .replace(/एे/g, "ऐ")
          .replace(/एॅ/g, "ॲ")
          .replace(/ाे/g, "ो")
          .replace(/ाै/g, "ौ")
          .replace(/ाॅ/g, "ॉ")
          .replace(/ेा/g, "ो")
          .replace(/ैा/g, "ौ")
          .replace(/ोे/g, "ो")
          .replace(/ौै/g, "ौ")
          .replace(/([\u0902\u0901])([\u093E-\u094C\u0945\u0949])/g, "$2$1")
          .replace(/([\u093E-\u094C\u0945\u0949])\1+/g, "$1")
          .replace(/\u0902{2,}/g, "\u0902");
        if (s !== origS) allFinalT[fi].textContent = s;
      }
    }

    // Re-ensure xml:space="preserve" on every <w:t> with leading or trailing whitespace so words never stick together
    const allTSpace = doc.getElementsByTagNameNS(W_NS, "t");
    for (let si = 0; si < allTSpace.length; si++) {
      const txt = allTSpace[si].textContent || "";
      if (/^\s|\s$/.test(txt)) {
        allTSpace[si].setAttributeNS(XML_NS, "xml:space", "preserve");
      }
    }

    zip.file(path, serializer.serializeToString(doc));
  }

  let finalQa = qa;
  if (options.direction === "s2u") {
    const RE_PUA = /[\uE000-\uF8FF]/g;
    const RE_DANGLING_REPH = /(?:^|\s)\u0930\u094D(?=[\s.,;:!?\u0964\u0965]|$)/g;
    const RE_DETACHED_SHORT_I = /(?:^|\s|[^\u0915-\u0939\u0958-\u095F\u0933\u093C\u094D])\u093F/g;
    const RE_DOUBLE_MATRA = /[\u093E-\u094C\u0962\u0963]{2,}/g;
    let totalP = 0;
    let issueP = 0;
    let puaCount = 0;
    let rephCount = 0;
    const postSamples = [];

    for (const { doc } of parsedDocs) {
      const pList = doc.getElementsByTagNameNS(W_NS, "p");
      for (let pi = 0; pi < pList.length; pi++) {
        const tList = pList[pi].getElementsByTagNameNS(W_NS, "t");
        let pText = "";
        for (let ti = 0; ti < tList.length; ti++) pText += (tList[ti].textContent || "");
        const trimmed = pText.trim();
        if (!trimmed) continue;
        totalP++;

        const mPua = trimmed.match(RE_PUA);
        const mReph = trimmed.match(RE_DANGLING_REPH);
        const mShortI = trimmed.match(RE_DETACHED_SHORT_I);
        const mMatra = trimmed.match(RE_DOUBLE_MATRA);

        if (mPua) puaCount += mPua.length;
        if (mReph) rephCount += mReph.length;

        if (mPua || mReph || mShortI || mMatra) {
          issueP++;
          if (postSamples.length < 6) {
            const tag = mPua ? "[PUA]" : mReph ? "[REPH]" : "[MATRA]";
            postSamples.push(`${tag} ${trimmed.slice(0, 80)}`);
          }
        }
      }
    }

    const denom = Math.max(1, totalP);
    const pct = Math.max(0, Math.min(100, Number((((denom - issueP) / denom) * 100).toFixed(2))));
    finalQa = {
      totalItems: totalP,
      cleanItems: Math.max(0, totalP - issueP),
      issueItems: issueP,
      leftoverCount: 0,
      puaCount,
      danglingRephCount: rephCount,
      completionPct: pct,
      remainingPct: Number((100 - pct).toFixed(2)),
      samples: postSamples
    };
  }

  emit(92, "Packing DOCX file...", "Compressing output");
  const fastLevel = file.size > 1500000 ? 1 : 3;
  const outBlob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: fastLevel }
  });

  const elapsedMs = Math.round(performance.now() - t0);
  const baseName = file.name.replace(/\.docx$/i, "");
  const suffix = options.direction === "u2s" ? "_ShreeDev0708" : "_Unicode";
  emit(100, "Conversion Complete!", `${runsConverted} runs • ${elapsedMs} ms`);

  return {
    originalName: file.name,
    outputName: `${baseName}${suffix}.docx`,
    blob: outBlob,
    sizeBytes: outBlob.size,
    partsProcessed,
    runsMerged,
    runsConverted,
    elapsedMs,
    detectedDirection: options.direction,
    previewSamples,
    qa: finalQa
  };
}
