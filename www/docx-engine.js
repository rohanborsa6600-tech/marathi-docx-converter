// =========================================================================
// 2. DOCX XML ENGINE (JSZip + DOMParser + Server-Side Batch Conversion)
// =========================================================================
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const SHREE_FONT_RE = /shree[-_\s]?dev|shree[-_\s]?0?\d{3,4}|shree7|shreelipi|dv_me_shree/i;
const DEVANAGARI_RE = /[\u0900-\u097F]/;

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
  const hadBoldFontName = getRunFontNames(rEl).some((n) => /\b(bold|black|heavy|semibold|demibold)\b/i.test(n));
  let rPr = null;
  for (const ch of rEl.childNodes) {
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
  for (const ch of rPr.childNodes) {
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
  rFonts.removeAttributeNS(W_NS, "asciiTheme");
  rFonts.removeAttributeNS(W_NS, "hAnsiTheme");
  rFonts.removeAttributeNS(W_NS, "cstheme");
  if (hadBoldFontName) {
    let hasB = false;
    let hasBCs = false;
    for (const ch of rPr.childNodes) {
      if (ch.nodeType === 1 && ch.namespaceURI === W_NS) {
        if (ch.localName === "b") hasB = true;
        if (ch.localName === "bCs") hasBCs = true;
      }
    }
    if (!hasB) {
      const bEl = doc.createElementNS(W_NS, "w:b");
      rPr.insertBefore(bEl, rFonts.nextSibling);
    }
    if (!hasBCs) {
      const bCsEl = doc.createElementNS(W_NS, "w:bCs");
      rPr.insertBefore(bCsEl, rFonts.nextSibling);
    }
  }
}

function isSimpleTextRun(rEl) {
  for (const ch of rEl.childNodes) {
    if (ch.nodeType !== 1) continue;
    if (ch.localName !== "rPr" && ch.localName !== "t") return false;
  }
  return rEl.getElementsByTagNameNS(W_NS, "t").length === 1;
}

function getSerializedRPr(rEl, serializer) {
  for (const ch of rEl.childNodes) {
    if (ch.nodeType === 1 && ch.localName === "rPr" && ch.namespaceURI === W_NS) {
      return serializer.serializeToString(ch);
    }
  }
  return "";
}

function mergeRunsInContainer(container, serializer) {
  let mergedCount = 0;
  const proofErrs = [];
  for (const ch of container.childNodes) {
    if (ch.nodeType === 1 && ch.localName === "proofErr" && ch.namespaceURI === W_NS) {
      proofErrs.push(ch);
    }
  }
  for (const pe of proofErrs) container.removeChild(pe);

  let prevRun = null;
  let prevRPrSig = null;
  const children = Array.from(container.childNodes);

  for (const node of children) {
    if (node.nodeType === 1 && node.localName === "r" && node.namespaceURI === W_NS && isSimpleTextRun(node)) {
      const sig = getSerializedRPr(node, serializer);
      if (prevRun && sig === prevRPrSig) {
        const prevT = prevRun.getElementsByTagNameNS(W_NS, "t")[0];
        const currT = node.getElementsByTagNameNS(W_NS, "t")[0];
        prevT.textContent = (prevT.textContent || "") + (currT.textContent || "");
        if (/^\s|\s$/.test(prevT.textContent)) {
          prevT.setAttributeNS(XML_NS, "xml:space", "preserve");
        }
        container.removeChild(node);
        mergedCount++;
        continue;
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
  return /[H$][mra]|[\{\}©§±…&¶^_~À-ÿ]|Am[o¡°|}]?|B©|[QRSTN]>/i.test(text);
}

async function convertBatchRemote(apiUrl, texts, options, retries = 2) {
  const payload = JSON.stringify({
    action: "convert_batch",
    direction: options.direction,
    convertDigits: Boolean(options.convertDigits),
    dtpCleaner: options.dtpCleaner !== false,
    texts
  });

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.texts)) {
        return data.texts;
      }
      throw new Error((data && data.error) || "Server conversion failed");
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
}

async function convertDocxFile(file, options) {
  const t0 = performance.now();
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  const parser = new DOMParser();
  const serializer = new XMLSerializer();
  const apiUrl = options.apiUrl || (typeof API_URL !== "undefined" ? API_URL : "");

  const partPattern = options.headersFooters
    ? /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/i
    : /^word\/document\.xml$/i;

  let partsProcessed = 0;
  let runsMerged = 0;
  let runsConverted = 0;
  const previewSamples = [];

  let docHasDefaultShreeFont = false;
  const stylesFile = zip.file("word/styles.xml");
  if (stylesFile) {
    const stylesXmlStr = await stylesFile.async("string");
    const stylesDoc = parser.parseFromString(stylesXmlStr, "application/xml");
    const rFontsList = stylesDoc.getElementsByTagNameNS(W_NS, "rFonts");
    let stylesModified = false;
    for (const rf of Array.from(rFontsList)) {
      for (const attr of ["ascii", "hAnsi", "cs"]) {
        const val = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
        if (val && isShreeFontName(val)) {
          docHasDefaultShreeFont = true;
          if (options.direction === "s2u") {
            rf.setAttributeNS(W_NS, "w:" + attr, options.targetFont);
            stylesModified = true;
          }
        }
      }
    }
    if (stylesModified) {
      zip.file("word/styles.xml", serializer.serializeToString(stylesDoc));
    }
  }

  const xmlPaths = Object.keys(zip.files).filter((p) => partPattern.test(p));
  const parsedDocs = [];
  const tasks = [];

  for (const path of xmlPaths) {
    const xmlStr = await zip.file(path).async("string");
    const doc = parser.parseFromString(xmlStr, "application/xml");
    partsProcessed++;

    if (options.mergeRuns) {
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
          if (!DEVANAGARI_RE.test(origText)) continue;

          if (options.preserveLatin && /[^\u0900-\u097F\s0-9.,;:!?'"()\-\u2014\u2013/&\[\]]/.test(origText)) {
            const segments = splitMixedDevanagariSegments(origText);
            if (segments.length > 1 && tNodes.length === 1) {
              const parent = rEl.parentNode;
              for (const seg of segments) {
                const clonedRun = rEl.cloneNode(true);
                const clonedT = clonedRun.getElementsByTagNameNS(W_NS, "t")[0];
                if (seg.isDev) {
                  setRunFont(doc, clonedRun, options.targetFont);
                  tasks.push({ tNode: clonedT, origText: seg.text, isSampleDoc: path === "word/document.xml" });
                } else {
                  clonedT.textContent = seg.text;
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

          setRunFont(doc, rEl, options.targetFont);
          tasks.push({ tNode, origText, isSampleDoc: path === "word/document.xml" });
        } else {
          const hasOtherExplicitFont = runFontNames.length > 0 && !hasExplicitShreeFont;
          const shouldConvert =
            hasExplicitShreeFont ||
            (!hasOtherExplicitFont && docHasDefaultShreeFont) ||
            (options.forceShree && !DEVANAGARI_RE.test(origText) && looksLikeShreeDevText(origText));

          if (!shouldConvert) continue;

          setRunFont(doc, rEl, options.targetFont);
          tasks.push({ tNode, origText, isSampleDoc: path === "word/document.xml" });
        }
      }
    }

    parsedDocs.push({ path, doc });
  }

  const BATCH_SIZE = 1000;
  for (let i = 0; i < tasks.length; i += BATCH_SIZE) {
    const chunk = tasks.slice(i, i + BATCH_SIZE);
    const convertedArr = await convertBatchRemote(
      apiUrl,
      chunk.map((item) => item.origText),
      options
    );
    for (let j = 0; j < chunk.length; j++) {
      const converted = convertedArr[j] ?? chunk[j].origText;
      chunk[j].tNode.textContent = converted;
      if (/^\s|\s$/.test(converted)) {
        chunk[j].tNode.setAttributeNS(XML_NS, "xml:space", "preserve");
      }
      if (previewSamples.length < 5 && chunk[j].isSampleDoc) {
        previewSamples.push({ before: chunk[j].origText.trim(), after: converted.trim() });
      }
      runsConverted++;
    }
    if (typeof options.onProgress === "function") {
      options.onProgress(Math.min(100, Math.round(((i + chunk.length) / Math.max(1, tasks.length)) * 100)));
    }
  }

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
    zip.file(path, serializer.serializeToString(doc));
  }

  const outBlob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 }
  });

  const elapsedMs = Math.round(performance.now() - t0);
  const baseName = file.name.replace(/\.docx$/i, "");
  const suffix = options.direction === "u2s" ? "_ShreeDev0708" : "_Unicode";

  return {
    originalName: file.name,
    outputName: `${baseName}${suffix}.docx`,
    blob: outBlob,
    sizeBytes: outBlob.size,
    partsProcessed,
    runsMerged,
    runsConverted,
    elapsedMs,
    previewSamples
  };
}
