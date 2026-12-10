// =========================================================================
// DOCX XML ENGINE (High-Speed Worker-Backed + Auto Font Detect + Full Stats) — v3.3
// =========================================================================
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const SHREE_FONT_RE = /shree[-_\s]?dev|shree[-_\s]?0?\d{3,4}|shree7|shreelipi|dv_me_shree/i;
const UNICODE_DEV_FONT_RE = /mangal|noto|kokila|aparajita|nirmala|segoe ui symbol|utsaah/i;
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const JOINER_ONLY_RE = /^[\u200c\u200d$>©ª²«´…]+$/;

const SESSION_CONV_CACHE = {
  u2s: new Map(),
  s2u: new Map()
};

function isShreeFontName(fontName) {
  return Boolean(fontName && SHREE_FONT_RE.test(fontName));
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
const SHREE_LEADING_MARK_RE = /^([\u200c\u200d$>©ª²«´…m¡°|}]+)(.*)$/s;

function normalizeSplitVowels(s) {
  return s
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
        } else if (prevText && !/\s$/.test(prevText) && (getRunFontNames(prevRun).some(isShreeFontName) || looksLikeShreeDevText(prevText))) {
          const m = currTxt.match(SHREE_LEADING_MARK_RE);
          if (m) {
            prevT.textContent = prevText + m[1];
            currT.textContent = m[2];
            pulled = true;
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
      const fNames = getRunFontNames(rEl);
      if (fNames.some(isShreeFontName)) shreeScore += 3;
      if (fNames.some((n) => UNICODE_DEV_FONT_RE.test(n))) uniScore += 2;
      const tNodes = rEl.getElementsByTagNameNS(W_NS, "t");
      for (let j = 0; j < tNodes.length; j++) {
        const txt = tNodes[j].textContent || "";
        if (!txt.trim()) continue;
        if (DEVANAGARI_RE.test(txt)) uniScore += 5;
        else if (looksLikeShreeDevText(txt)) shreeScore += 3;
      }
    }
    if (uniScore > 40 || shreeScore > 40) break;
  }

  if (uniScore === 0 && shreeScore === 0) return fallbackDir;
  return shreeScore > uniScore ? "s2u" : "u2s";
}

async function fetchWorkerChunkWithRetry(endpoint, payloadBase, slice, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payloadBase, items: slice })
      });
      if (!resp.ok) throw new Error(`Worker HTTP ${resp.status}`);
      const data = await resp.json();
      if (!data || !data.ok || !Array.isArray(data.results)) {
        throw new Error((data && data.error) || "Worker conversion failed");
      }
      return data;
    } catch (err) {
      if (attempt === retries) {
        if (slice.length > 40) {
          const mid = Math.ceil(slice.length / 2);
          const left = await fetchWorkerChunkWithRetry(endpoint, payloadBase, slice.slice(0, mid), 1);
          const right = await fetchWorkerChunkWithRetry(endpoint, payloadBase, slice.slice(mid), 1);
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
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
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
  const endpoint = typeof API_URL !== "undefined" ? API_URL : "https://visionadx.rohanborsa6600.workers.dev";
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

  const MAX_ITEMS = 120;
  const MAX_CHARS = 35000;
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

  const CONCURRENCY = 8;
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
      const data = await fetchWorkerChunkWithRetry(endpoint, payloadBase, ch.slice, 3);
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
  let stylesDoc = null;
  const stylesFile = zip.file("word/styles.xml");
  if (stylesFile) {
    const stylesXmlStr = await stylesFile.async("string");
    stylesDoc = parser.parseFromString(stylesXmlStr, "application/xml");
    const rFontsList = stylesDoc.getElementsByTagNameNS(W_NS, "rFonts");
    for (const rf of Array.from(rFontsList)) {
      for (const attr of ["ascii", "hAnsi", "cs", "eastAsia"]) {
        const val = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
        if (val && isShreeFontName(val)) docHasDefaultShreeFont = true;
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

  emit(20, `Font Detected: ${options.direction === "u2s" ? "Unicode → SHREE-DEV7" : "SHREE-DEV7 → Unicode"}`, `${partsProcessed} XML part(s)`);

  if (stylesDoc) {
    const rFontsList = stylesDoc.getElementsByTagNameNS(W_NS, "rFonts");
    let stylesModified = false;
    for (const rf of Array.from(rFontsList)) {
      for (const attr of ["ascii", "hAnsi", "cs", "eastAsia"]) {
        const val = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
        if (
          (options.direction === "s2u" && val && isShreeFontName(val)) ||
          (options.direction === "u2s" && val && UNICODE_DEV_FONT_RE.test(val))
        ) {
          rf.setAttributeNS(W_NS, "w:" + attr, options.targetFont);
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
      const tNodes = Array.from(rEl.getElementsByTagNameNS(W_NS, "t"));
      if (tNodes.length === 0) continue;

      const runFontNames = getRunFontNames(rEl);
      const hasExplicitShreeFont = runFontNames.some(isShreeFontName);

      for (const tNode of tNodes) {
        const origText = tNode.textContent || "";
        if (!origText.trim()) {
          if (options.direction === "s2u" && hasExplicitShreeFont) {
            setRunFont(doc, rEl, options.targetFont);
          }
          continue;
        }

        if (options.direction === "u2s") {
          if (!DEVANAGARI_RE.test(origText)) {
            if (/[\u2060\u200C\u200D\uFEFF]/.test(origText)) {
              tNode.textContent = origText.replace(/[\u2060\u200C\u200D\uFEFF]/g, "");
            }
            continue;
          }

          if (options.preserveLatin && /[^\u0900-\u097F\s0-9.,;:!?'"()\-\u2014\u2013/&\[\]\u2060\u200C\u200D]/.test(origText)) {
            const segments = splitMixedDevanagariSegments(origText);
            if (segments.length > 1 && tNodes.length === 1) {
              const parent = rEl.parentNode;
              for (const seg of segments) {
                const clonedRun = rEl.cloneNode(true);
                const clonedT = clonedRun.getElementsByTagNameNS(W_NS, "t")[0];
                if (seg.isDev) {
                  pendingJobs.push({ doc, rEl: clonedRun, tNode: clonedT, text: seg.text, path });
                } else {
                  clonedT.textContent = seg.text.replace(/[\u2060\u200C\u200D\uFEFF]/g, "");
                  if (/^\s|\s$/.test(clonedT.textContent)) {
                    clonedT.setAttributeNS(XML_NS, "xml:space", "preserve");
                  }
                }
                parent.insertBefore(clonedRun, rEl);
              }
              parent.removeChild(rEl);
              break;
            }
          }

          pendingJobs.push({ doc, rEl, tNode, text: origText, path });
        } else {
          const hasOtherExplicitFont = runFontNames.length > 0 && !hasExplicitShreeFont;
          const shouldConvert =
            hasExplicitShreeFont ||
            (!hasOtherExplicitFont && docHasDefaultShreeFont) ||
            (options.forceShree && !DEVANAGARI_RE.test(origText) && looksLikeShreeDevText(origText));

          if (!shouldConvert) continue;
          pendingJobs.push({ doc, rEl, tNode, text: origText, path });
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
    job.tNode.textContent = converted;
    if (/^\s|\s$/.test(converted)) {
      job.tNode.setAttributeNS(XML_NS, "xml:space", "preserve");
    }
    setRunFont(job.doc, job.rEl, options.targetFont);
    if (previewSamples.length < 5 && job.path === "word/document.xml") {
      previewSamples.push({ before: job.text.trim(), after: converted.trim() });
    }
    runsConverted++;
  }

  emit(85, "Merging & QA cleanup...", "Polishing matras & XML");
  for (const { path, doc } of parsedDocs) {
    if (options.direction === "s2u") {
      const allP = doc.getElementsByTagNameNS(W_NS, "p");
      for (let pi = 0; pi < allP.length; pi++) {
        const allT = allP[pi].getElementsByTagNameNS(W_NS, "t");
        for (let ti = 1; ti < allT.length; ti++) {
          const prev = allT[ti - 1].textContent || "";
          const curr = allT[ti].textContent || "";
          if (prev.endsWith("ा") && curr.startsWith("े")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ो";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ा") && curr.startsWith("ै")) {
            allT[ti - 1].textContent = prev.slice(0, -1) + "ौ";
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ो") && curr.startsWith("े")) {
            allT[ti].textContent = curr.slice(1);
          } else if (prev.endsWith("ौ") && curr.startsWith("ै")) {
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

    zip.file(path, serializer.serializeToString(doc));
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
    qa
  };
}
