// =========================================================================
// DOCX XML ENGINE (Worker-Backed + Standalone Compatible - Final)
// =========================================================================
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const SHREE_FONT_RE = /shree[-_\s]?dev|shree[-_\s]?0?\d{3,4}|shree7|shreelipi|dv_me_shree/i;
const UNICODE_DEV_FONT_RE = /mangal|noto|kokila|aparajita|nirmala|segoe ui symbol|utsaah/i;
const DEVANAGARI_RE = /[\u0900-\u097F]/;

function isShreeFontName(fontName) {
  return Boolean(fontName && SHREE_FONT_RE.test(fontName));
}

function createXmlParser() {
  if (typeof DOMParser !== "undefined") return new DOMParser();
  if (typeof xmldom !== "undefined" && xmldom.DOMParser) return new xmldom.DOMParser();
  throw new Error("DOMParser / xmldom उपलब्ध नाही");
}

function createXmlSerializer() {
  if (typeof XMLSerializer !== "undefined") return new XMLSerializer();
  if (typeof xmldom !== "undefined" && xmldom.XMLSerializer) return new xmldom.XMLSerializer();
  throw new Error("XMLSerializer / xmldom उपलब्ध नाही");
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
    if (ch.localName !== "rPr" && ch.localName !== "t") {
      return false;
    }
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

function mergeRunsInContainer(container, serializer) {
  let mergedCount = 0;
  const proofErrs = [];
  for (const ch of Array.from(container.childNodes)) {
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

function convertUnicodeToShreeClean(text, convertDigits) {
  const cleaned = text.replace(/[\u2060\u200C\u200D\uFEFF]/g, "");
  return ShreeDev7.unicodeToShree(cleaned, convertDigits)
    .replace(/\u0944/g, "¥")
    .replace(/\u0960/g, "G$")
    .replace(/[\u2060\u200C\u200D\uFEFF]/g, "");
}

async function processDocxBuffer(fileName, buffer, options) {
  const t0 = performance.now();
  const zip = await JSZip.loadAsync(buffer);
  const parser = createXmlParser();
  const serializer = createXmlSerializer();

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
      for (const attr of ["ascii", "hAnsi", "cs", "eastAsia"]) {
        const val = rf.getAttributeNS(W_NS, attr) || rf.getAttribute("w:" + attr);
        if (val && isShreeFontName(val)) docHasDefaultShreeFont = true;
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

  const xmlPaths = Object.keys(zip.files).filter((p) => partPattern.test(p));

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
                  const converted = convertUnicodeToShreeClean(seg.text, options.convertDigits);
                  clonedT.textContent = converted;
                  setRunFont(doc, clonedRun, options.targetFont);
                  if (previewSamples.length < 5 && path === "word/document.xml") {
                    previewSamples.push({ before: seg.text.trim(), after: converted.trim() });
                  }
                  runsConverted++;
                } else {
                  clonedT.textContent = seg.text.replace(/[\u2060\u200C\u200D\uFEFF]/g, "");
                }
                if (/^\s|\s$/.test(clonedT.textContent)) {
                  clonedT.setAttributeNS(XML_NS, "xml:space", "preserve");
                }
                parent.insertBefore(clonedRun, rEl);
              }
              parent.removeChild(rEl);
              break;
            }
          }

          const converted = convertUnicodeToShreeClean(origText, options.convertDigits);
          tNode.textContent = converted;
          if (/^\s|\s$/.test(converted)) {
            tNode.setAttributeNS(XML_NS, "xml:space", "preserve");
          }
          setRunFont(doc, rEl, options.targetFont);
          if (previewSamples.length < 5 && path === "word/document.xml") {
            previewSamples.push({ before: origText.trim(), after: converted.trim() });
          }
          runsConverted++;
        } else {
          const hasOtherExplicitFont = runFontNames.length > 0 && !hasExplicitShreeFont;
          const shouldConvert =
            hasExplicitShreeFont ||
            (!hasOtherExplicitFont && docHasDefaultShreeFont) ||
            (options.forceShree && !DEVANAGARI_RE.test(origText) && looksLikeShreeDevText(origText));

          if (!shouldConvert) continue;

          const converted = ShreeDev7.shreeToUnicode(origText, options.convertDigits);
          tNode.textContent = converted;
          if (/^\s|\s$/.test(converted)) {
            tNode.setAttributeNS(XML_NS, "xml:space", "preserve");
          }
          setRunFont(doc, rEl, options.targetFont);
          if (previewSamples.length < 5 && path === "word/document.xml") {
            previewSamples.push({ before: origText.trim(), after: converted.trim() });
          }
          runsConverted++;
        }
      }
    }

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

    zip.file(path, serializer.serializeToString(doc));
  }

  const outArrayBuffer = await zip.generateAsync({
    type: "arraybuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 }
  });

  const outBlob = new Blob([outArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  });

  const elapsedMs = Math.round(performance.now() - t0);
  const baseName = fileName.replace(/\.docx$/i, "");
  const suffix = options.direction === "u2s" ? "_ShreeDev0708" : "_Unicode";

  return {
    originalName: fileName,
    outputName: `${baseName}${suffix}.docx`,
    blob: outBlob,
    buffer: outArrayBuffer,
    sizeBytes: outArrayBuffer.byteLength,
    partsProcessed,
    runsMerged,
    runsConverted,
    elapsedMs,
    previewSamples
  };
}

async function convertDocxFile(file, options) {
  const fileName = file.name || "document.docx";
  const buffer = await file.arrayBuffer();

  if (typeof Worker !== "undefined" && typeof importScripts === "undefined") {
    try {
      return await new Promise((resolve, reject) => {
        const worker = new Worker("worker.js");
        const id = Date.now() + "_" + Math.random();
        let remotePatches = [];
        try {
          remotePatches = JSON.parse(localStorage.getItem("adx_remote_patch_v3") || "[]");
        } catch {}

        worker.onmessage = (e) => {
          const data = e.data || {};
          if (data.id !== id) return;
          worker.terminate();
          if (!data.ok) {
            reject(new Error(data.error || "Worker conversion failed"));
            return;
          }
          const res = data.result;
          res.blob = new Blob([res.buffer], {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          });
          resolve(res);
        };

        worker.onerror = (err) => {
          worker.terminate();
          reject(err);
        };

        worker.postMessage(
          { id, type: "docx", fileName, buffer, options, remotePatches },
          [buffer]
        );
      });
    } catch {
      const fallbackBuf = await file.arrayBuffer();
      return processDocxBuffer(fileName, fallbackBuf, options);
    }
  }

  return processDocxBuffer(fileName, buffer, options);
}
