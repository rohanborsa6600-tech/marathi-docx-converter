// =========================================================================
    // 0. CLOUD & AUTO-UPDATE CONFIG
    // =========================================================================
    const APP_VERSION = "3.2.0";
    const API_URL = "https://visionadx.rohanborsa6600.workers.dev";
    const IS_DEMO_MODE = API_URL.includes("PASTE_YOUR");
    let localPreviewBypass = false;

// =========================================================================
    // 3. ONLINE GATE, AUTH, SECURE POST CALLS, RETRY QUEUE & AUTO-UPDATE
    // =========================================================================
    const state = {
      direction: "u2s",
      activeTab: "docx",
      user: null,
      pinHash: "",
      results: [],
      demoFiles: [],
      pendingUploads: []
    };

    const FONT_OPTIONS = {
      u2s: ["SHREE-DEV7-0708", "SHREE-DEV7-0708E", "SHREE-DEV7-0714"],
      s2u: ["Noto Serif Devanagari", "Noto Sans Devanagari", "Mangal"]
    };

    function showToast(msg, type = "info") {
      const c = document.getElementById("toast-container");
      const cls = type === "error" ? "bg-rose-600" : type === "success" ? "bg-emerald-600" : "bg-slate-900";
      const el = document.createElement("div");
      el.className = `${cls} text-white px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium`;
      el.textContent = msg;
      c.appendChild(el);
      setTimeout(() => el.remove(), 3200);
    }

    function escapeHtml(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function sha256Fallback(bytes) {
      const K = [
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
      ];
      const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
      const rotr = (n, x) => (x >>> n) | (x << (32 - n));
      const len = bytes.length;
      const bitLenHi = Math.floor((len * 8) / 0x100000000);
      const bitLenLo = (len * 8) >>> 0;
      const paddedLen = Math.ceil((len + 9) / 64) * 64;
      const msg = new Uint8Array(paddedLen);
      msg.set(bytes);
      msg[len] = 0x80;
      const dv = new DataView(msg.buffer);
      dv.setUint32(paddedLen - 8, bitLenHi, false);
      dv.setUint32(paddedLen - 4, bitLenLo, false);
      const w = new Uint32Array(64);
      for (let i = 0; i < paddedLen; i += 64) {
        for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4, false);
        for (let t = 16; t < 64; t++) {
          const s0 = rotr(7, w[t-15]) ^ rotr(18, w[t-15]) ^ (w[t-15] >>> 3);
          const s1 = rotr(17, w[t-2]) ^ rotr(19, w[t-2]) ^ (w[t-2] >>> 10);
          w[t] = (w[t-16] + s0 + w[t-7] + s1) >>> 0;
        }
        let [a,b,c,d,e,f,g,h] = H;
        for (let t = 0; t < 64; t++) {
          const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
          const ch = (e & f) ^ (~e & g);
          const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
          const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
          const maj = (a & b) ^ (a & c) ^ (b & c);
          const temp2 = (S0 + maj) >>> 0;
          h = g; g = f; f = e; e = (d + temp1) >>> 0;
          d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }
        H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
        H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
      }
      return Array.from(H).map((v) => v.toString(16).padStart(8, "0")).join("");
    }

    async function sha256Hex(input) {
      const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
      try {
        if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
          const hash = await window.crypto.subtle.digest("SHA-256", bytes);
          return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
        }
      } catch {}
      return sha256Fallback(bytes);
    }

    function blobToBase64(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    function base64ToBlob(b64, mime) {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    }

    function setDownloadProgress(show, pct = 0, text = "Downloading file...") {
      const card = document.getElementById("download-status-card");
      if (!card) return;
      if (!show) { card.classList.add("hidden"); return; }
      card.classList.remove("hidden");
      document.getElementById("download-status-text").textContent = text;
      document.getElementById("download-progress-pct").textContent = `${pct}%`;
      document.getElementById("download-progress-bar").style.width = `${pct}%`;
    }

    async function triggerDownload(blob, filename, downloadUrl = "") {
      const t0 = [invalid URL]();
      const sizeKb = blob ? Math.max(1, Math.round(blob.size / 1024)) : 1;
      setDownloadProgress(true, 20, `Preparing file... (${sizeKb} KB)`);

      const cap = window.Capacitor && window.Capacitor.Plugins;

      if (cap && cap.Filesystem && blob) {
        try {
          if (cap.Filesystem.requestPermissions) {
            await cap.Filesystem.requestPermissions().catch(() => {});
          }
          const b64 = await blobToBase64(blob);
          const tRead = Math.max(0.05, ([invalid URL]() - t0) / 1000);
          const readKbps = Math.max(1, Math.round(sizeKb / tRead));
          setDownloadProgress(true, 65, `Saving to Documents/Converter • ${readKbps} KB/s`);

          const safeName = filename.replace(/[^a-zA-Z0-9._\-\u0900-\u097F]/g, "_");
          let res = null;
          let savedName = safeName;
          try {
            res = await cap.Filesystem.writeFile({
              path: "Converter/" + safeName,
              [invalid URL] b64,
              directory: "DOCUMENTS",
              recursive: true
            });
          } catch (e1) {
            const dot = safeName.lastIndexOf(".");
            const uniq = "_" + [invalid URL]().toString().slice(-4);
            savedName = dot > 0 ? safeName.slice(0, dot) + uniq + safeName.slice(dot) : safeName + uniq;
            res = await cap.Filesystem.writeFile({
              path: "Converter/" + savedName,
              [invalid URL] b64,
              directory: "DOCUMENTS",
              recursive: true
            });
          }

          const totalSec = Math.max(0.05, ([invalid URL]() - t0) / 1000);
          const avgKbps = Math.max(1, Math.round(sizeKb / totalSec));
          setDownloadProgress(true, 100, `Saved to Documents/Converter • ${avgKbps} KB/s`);
          showToast(`Saved: Documents/Converter/${savedName}`, "success");
          setTimeout(() => setDownloadProgress(false), 3200);
          return res;
        } catch (err) {
          if (cap.Share) {
            await shareDocxFile(blob, filename);
            return;
          }
          showToast("Save Error: " + (err && err.message ? err.message : "Permission denied"), "error");
        }
      }

      const isMobileOrWebView = /Android|iPhone|iPad|iPod|wv/i.test(navigator.userAgent || "");
      if (!blob && downloadUrl && isMobileOrWebView) {
        setDownloadProgress(true, 100, `Starting download: ${filename}`);
        const card = document.getElementById("download-status-card");
        if (card) {
          let fb = document.getElementById("dl-fallback-link");
          if (!fb) {
            fb = document.createElement("a");
            [invalid URL] = "dl-fallback-link";
            fb.className = "inline-block mt-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold";
            card.appendChild(fb);
          }
          fb.href = downloadUrl;
          [invalid URL] = "_blank";
          fb.rel = "noopener";
          fb.removeAttribute("download");
          fb.textContent = `Tap here to download "${filename}"`;
          fb.classList.remove("hidden");
        }
        try {
          window.location.href = downloadUrl;
        } catch {
          [invalid URL](downloadUrl, "_blank");
        }
        showToast("Download started! Check your phone Downloads.", "success");
        setTimeout(() => {
          const fb = document.getElementById("dl-fallback-link");
          if (fb) fb.classList.add("hidden");
          setDownloadProgress(false);
        }, 20000);
        return;
      }

      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        [invalid URL] = filename;
        a.rel = "noopener";
        document.body.appendChild(a);
        [invalid URL]();
        a.remove();

        const card = document.getElementById("download-status-card");
        if (card) {
          let fb = document.getElementById("dl-fallback-link");
          if (!fb) {
            fb = document.createElement("a");
            [invalid URL] = "dl-fallback-link";
            fb.className = "inline-block mt-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold";
            card.appendChild(fb);
          }
          fb.href = url;
          [invalid URL] = filename;
          fb.textContent = `Tap here if "${filename}" didn't auto-download`;
          fb.classList.remove("hidden");
        }

        const totalSec = Math.max(0.05, ([invalid URL]() - t0) / 1000);
        const avgKbps = Math.max(1, Math.round(sizeKb / totalSec));
        setDownloadProgress(true, 100, `Ready • ${avgKbps} KB/s`);
        showToast("File saved! Check Downloads or tap link.", "success");
        setTimeout(() => {
          URL.revokeObjectURL(url);
          const fb = document.getElementById("dl-fallback-link");
          if (fb) fb.classList.add("hidden");
          setDownloadProgress(false);
        }, 25000);
      }
    }

    async function shareDocxFile(blob, filename) {
      const cap = window.Capacitor && window.Capacitor.Plugins;
      if (cap && cap.Filesystem && cap.Share && blob) {
        try {
          setDownloadProgress(true, 50, "Preparing to share...");
          const b64 = await blobToBase64(blob);
          const safeName = filename.replace(/[^a-zA-Z0-9._\-\u0900-\u097F]/g, "_");
          const res = await cap.Filesystem.writeFile({
            path: safeName,
            [invalid URL] b64,
            directory: "CACHE",
            recursive: true
          });
          setDownloadProgress(true, 100, "Opening share sheet...");
          await cap.Share.share({
            title: safeName,
            text: "Converted Marathi DOCX (VISION ADX)",
            url: res.uri,
            dialogTitle: "Open or Share File"
          });
          setTimeout(() => setDownloadProgress(false), 1200);
          return;
        } catch (err) {
          setDownloadProgress(false);
          showToast("Share Error: " + (err && err.message ? err.message : "Failed"), "error");
          return;
        }
      }
      try {
        const file = new File([blob], filename, {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: filename });
          return;
        }
      } catch {}
      await triggerDownload(blob, filename);
    }

    function compareSemVer(a, b) {
      const pa = String(a || "0").split(".").map(Number);
      const pb = String(b || "0").split(".").map(Number);
      for (let i = 0; i < 3; i++) {
        const va = pa[i] || 0;
        const vb = pb[i] || 0;
        if (va > vb) return 1;
        if (va < vb) return -1;
      }
      return 0;
    }

    async function checkOnlineGate() {
      if (IS_DEMO_MODE || localPreviewBypass) {
        document.getElementById("demo-banner").classList.remove("hidden");
        document.getElementById("offline-gate").classList.add("hidden");
        return true;
      }
      const reasonEl = document.getElementById("offline-reason");
      if (!navigator.onLine) {
        reasonEl.textContent = "Please enable mobile data or Wi-Fi and try again to use this app.";
        document.getElementById("offline-gate").classList.remove("hidden");
        return false;
      }
      try {
        const res = await fetch(`${API_URL}?action=ping&version=${encodeURIComponent(APP_VERSION)}&_t=${[invalid URL]()}`, { redirect: "follow" });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Server offline");
        document.getElementById("offline-gate").classList.add("hidden");
        return true;
      } catch (err) {
        reasonEl.textContent = `Unable to reach server. Please check your internet connection and retry.`;
        document.getElementById("offline-gate").classList.remove("hidden");
        if (location.protocol === "about:" || location.protocol === "blob:" || !location.hostname || location.hostname === "localhost") {
          document.getElementById("btn-demo-bypass").classList.remove("hidden");
        }
        return false;
      }
    }

    function saveSession(user, pinHash) {
      try {
        localStorage.setItem("shreeuni_session", JSON.stringify({ user, pinHash }));
      } catch {}
    }

    function loadSession() {
      try {
        const raw = localStorage.getItem("shreeuni_session");
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    }

    function clearSession() {
      try { localStorage.removeItem("shreeuni_session"); } catch {}
    }

    function enterApp(user, pinHash) {
      state.user = user;
      state.pinHash = pinHash;
      document.getElementById("auth-screen").classList.add("hidden");
      document.getElementById("app-shell").classList.remove("hidden");
      document.getElementById("header-user-name").textContent = `${[invalid URL]} (${user.user_id})`;
      updateDirectionUI();
      if (!IS_DEMO_MODE && !localPreviewBypass) {
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({ action: "heartbeat", user_id: user.user_id, pin_hash: pinHash, event: "app_open", app_version: APP_VERSION })
        }).catch(() => {});
      }
    }

    function updateDirectionUI() {
      const u2s = document.getElementById("dir-u2s");
      const s2u = document.getElementById("dir-s2u");
      const sel = document.getElementById("target-font-select");
      const forceWrap = document.getElementById("force-shree-wrap");
      const inLabel = document.getElementById("text-input-label");
      const outLabel = document.getElementById("text-output-label");

      if (state.direction === "u2s") {
        u2s.className = "px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition flex items-center gap-1.5 bg-indigo-600 text-white border-indigo-600";
        s2u.className = "px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition flex items-center gap-1.5 bg-white text-slate-700 border-slate-200";
        forceWrap.classList.add("hidden");
        inLabel.textContent = "Input (Unicode)";
        outLabel.textContent = "Output (SHREE-DEV7-0708)";
      } else {
        s2u.className = "px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition flex items-center gap-1.5 bg-indigo-600 text-white border-indigo-600";
        u2s.className = "px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition flex items-center gap-1.5 bg-white text-slate-700 border-slate-200";
        forceWrap.classList.remove("hidden");
        inLabel.textContent = "Input (SHREE-DEV7-0708)";
        outLabel.textContent = "Output (Unicode)";
      }
      sel.innerHTML = FONT_OPTIONS[state.direction].map((f) => `<option value="${f}">${f}</option>`).join("");
      runLiveText();
    }

    function switchTab(tab) {
      state.activeTab = tab;
      ["docx", "files", "text"].forEach((t) => {
        const btn = document.getElementById(`tab-btn-${t}`);
        const panel = document.getElementById(`panel-${t}`);
        if (t === tab) {
          btn.className = "px-3 py-1.5 text-xs font-semibold rounded-xl bg-white text-indigo-700 shadow-sm transition";
          panel.classList.remove("hidden");
        } else {
          btn.className = "px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-600 hover:text-slate-900 transition";
          panel.classList.add("hidden");
        }
      });
      if (tab === "files") loadMyFiles();
    }

    let liveTextTimer = null;
    let liveTextSeq = 0;
    function runLiveText() {
      const inp = document.getElementById("text-input").value;
      const outEl = document.getElementById("text-output");
      if (!inp) { liveTextSeq++; outEl.value = ""; return; }
      clearTimeout(liveTextTimer);
      const seq = ++liveTextSeq;
      liveTextTimer = setTimeout(async () => {
        try {
          const convertDigits = Boolean(document.getElementById("digits-toggle")?.checked);
          const dtpClean = document.getElementById("dtp-cleaner-toggle") ? Boolean(document.getElementById("dtp-cleaner-toggle").checked) : true;
          const lines = inp.split("\n");
          const res = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "convert_batch",
              direction: state.direction,
              items: lines,
              convertDigits,
              dtpClean,
              remotePatches: state.remotePatches || []
            })
          });
          const data = await res.json();
          if (seq !== liveTextSeq) return;
          if (data && data.ok) {
            if (Array.isArray(data.results)) {
              outEl.value = data.results.join("\n");
            } else {
              outEl.value = data.result || "";
            }
          }
        } catch {}
      }, 250);
    }

    async function uploadPayloadToCloud(payload, retries = 2) {
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const upRes = await fetch(API_URL, {
            method: "POST",
            redirect: "follow",
            cache: "no-store",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
          });
          const text = await upRes.text();
          let upJson = null;
          try { upJson = JSON.parse(text); } catch {}
          if (upJson && upJson.ok) return upJson;
          throw new Error((upJson && upJson.error) || `Server error (${upRes.status})`);
        } catch (err) {
          if (attempt === retries) throw err;
          await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
        }
      }
      return null;
    }

    function playCompletionChime() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        [587.33, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.11);
          gain.gain.setValueAtTime(0.001, now + idx * 0.11);
          gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.11 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.11);
          osc.stop(now + idx * 0.11 + 0.24);
        });
      } catch {}
    }

    async function notifyConversionDone(filename, elapsedMs, runsConverted) {
      playCompletionChime();
      showToast(`Ready: ${filename} (${runsConverted} runs • ${elapsedMs} ms)`, "success");
      const cap = window.Capacitor && window.Capacitor.Plugins;
      try {
        if (cap && cap.Haptics && cap.Haptics.notification) {
          cap.Haptics.notification({ type: "SUCCESS" }).catch(() => {});
        }
      } catch {}
      try {
        if (cap && cap.LocalNotifications) {
          const perm = await cap.LocalNotifications.checkPermissions().catch(() => ({ display: "prompt" }));
          if (perm && perm.display !== "granted") {
            await cap.LocalNotifications.requestPermissions().catch(() => {});
          }
          await cap.LocalNotifications.schedule({
            notifications: [{
              id: Math.floor([invalid URL]() % 1000000),
              title: "Conversion Complete!",
              body: `${filename} (${runsConverted} runs • ${elapsedMs} ms) saved to Documents/Converter`,
              schedule: { at: new Date([invalid URL]() + 150) }
            }]
          });
          return;
        }
      } catch {}
      try {
        if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
          new Notification("Conversion Complete!", {
            body: `${filename} (${runsConverted} runs • ${elapsedMs} ms)`
          });
        } else if ("Notification" in window && Notification.permission === "default") {
          Notification.requestPermission().catch(() => {});
        }
      } catch {}
    }

    const convQueue = [];
    let isQueueRunning = false;
    let queueDoneCount = 0;
    let queueTotalCount = 0;

    function handleMultipleDocxFiles(fileList) {
      const all = Array.from(fileList || []).filter((f) => f && /\.docx$/i.test([invalid URL]));
      if (all.length === 0) {
        showToast("Please select valid .docx file(s).", "error");
        return;
      }
      const spaceLeft = Math.max(0, 5 - convQueue.length);
      if (spaceLeft === 0) {
        showToast("Queue full (max 5 files waiting). Please wait a moment.", "error");
        return;
      }
      const toAdd = all.slice(0, spaceLeft);
      if (all.length > spaceLeft) {
        showToast(`Max 5 files in queue — added ${toAdd.length} file(s).`, "info");
      } else if (isQueueRunning) {
        showToast(`Added ${toAdd.length} file(s) to queue (${convQueue.length + toAdd.length} waiting).`, "info");
      }
      convQueue.push(...toAdd);
      queueTotalCount += toAdd.length;
      if (!isQueueRunning) {
        processConversionQueue();
      }
    }

    async function processConversionQueue() {
      if (isQueueRunning) return;
      isQueueRunning = true;
      try {
        while (convQueue.length > 0) {
          const nextFile = convQueue.shift();
          queueDoneCount++;
          await handleDocxUploadAndConvert(nextFile, queueDoneCount, queueTotalCount);
        }
      } finally {
        isQueueRunning = false;
        queueDoneCount = 0;
        queueTotalCount = 0;
      }
    }

    async function handleDocxUploadAndConvert(file, qIdx = 1, qTotal = 1) {
      if (!file || !/\.docx$/i.test([invalid URL])) {
        showToast("Please select a valid .docx file.", "error");
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        showToast("Max supported file size is 25 MB.", "error");
        return;
      }
      if (!navigator.onLine) {
        await checkOnlineGate();
        return;
      }

      const syncCard = document.getElementById("sync-status-card");
      const fileSizeKb = Math.max(1, Math.round(file.size / 1024));
      const setConvProgress = (p) => {
        const pct = p.pct || 0;
        const label = p.stage || "Converting...";
        const detail = p.detail || "";
        const etaSec = p.etaSec || 0;
        const elapsedSec = p.elapsedSec || "0.0";
        const netSpeed = p.netSpeed || "";
        const runsPerSec = p.runsPerSec || 0;
        const cachedHits = p.cachedHits || 0;
        const waiting = convQueue.length;
        const nextName = waiting > 0 ? convQueue[0].name : "";
        const qBadge = qTotal > 1 || waiting > 0 ? `File ${qIdx}/${Math.max(qTotal, qIdx + waiting)}${waiting > 0 ? ` (${waiting} waiting)` : ""}` : "Single File";
        const dirBadge = p.detectedDir === "s2u" ? "SHREE-DEV7 → Unicode" : "Unicode → SHREE-DEV7";

        syncCard.classList.remove("hidden");
        const txtEl = document.getElementById("sync-status-text");
        if (txtEl) txtEl.textContent = `${[invalid URL]} (${fileSizeKb} KB) • ${label}`;
        const pctEl = document.getElementById("sync-progress-pct");
        if (pctEl) pctEl.textContent = `${pct}%`;
        const barEl = document.getElementById("sync-progress-bar");
        if (barEl) barEl.style.width = `${pct}%`;
        let metaEl = document.getElementById("sync-detail-meta");
        if (!metaEl && syncCard) {
          metaEl = document.createElement("div");
          [invalid URL] = "sync-detail-meta";
          metaEl.className = "text-[11px] text-slate-600 mt-1.5 space-y-1 w-full";
          syncCard.appendChild(metaEl);
        }
        if (metaEl) {
          const stats = [];
          stats.push(`Net: ${netSpeed || (cachedHits > 0 ? "Cache (0ms)" : "Connecting...")}`);
          if (runsPerSec > 0) stats.push(`${runsPerSec} runs/s`);
          if (cachedHits > 0) stats.push(`Cache: ${cachedHits}`);
          stats.push(`Elapsed: ${elapsedSec}s`);
          if (etaSec > 0) stats.push(`Left: ~${etaSec}s`);
          metaEl.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="truncate font-medium text-slate-700">${escapeHtml(detail)}</span>
              <span class="shrink-0 font-semibold text-indigo-600">${escapeHtml(stats.join(" • "))}</span>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>${escapeHtml(qBadge)} • ${escapeHtml(dirBadge)}</span>
              ${nextName ? `<span class="truncate">Next: ${escapeHtml(nextName)}</span>` : ""}
            </div>`;
        }
      };
      setConvProgress({ pct: 5, stage: "Starting conversion...", detail: [invalid URL], detectedDir: state.direction });

      try {
        const targetFont = document.getElementById("target-font-select").value;
        const dtpClean = document.getElementById("dtp-cleaner-toggle") ? Boolean(document.getElementById("dtp-cleaner-toggle").checked) : true;
        const convertDigits = Boolean(document.getElementById("digits-toggle")?.checked);
        const forceShree = Boolean(document.getElementById("force-shree-toggle")?.checked);
        const opts = {
          direction: state.direction,
          targetFont,
          autoDetect: true,
          mergeRuns: true,
          headersFooters: true,
          preserveLatin: true,
          dtpClean,
          convertDigits,
          forceShree,
          onProgress: (p) => {
            setConvProgress(p);
          }
        };

        const convRes = await convertDocxFile(file, opts);
        if (convRes.detectedDirection && convRes.detectedDirection !== state.direction) {
          state.direction = convRes.detectedDirection;
          updateDirectionUI();
          showToast(`Auto-detected: ${state.direction === "u2s" ? "Unicode → SHREE-DEV7" : "SHREE-DEV7 → Unicode"}`, "info");
        }
        notifyConversionDone(convRes.outputName, convRes.elapsedMs, convRes.runsConverted);
        const isCloud = !IS_DEMO_MODE && !localPreviewBypass;
        convRes.syncStatus = isCloud ? "syncing" : "synced";
        convRes.syncError = "";

        state.results.unshift(convRes);
        renderResults();
        syncCard.classList.add("hidden");

        triggerDownload(convRes.blob, convRes.outputName);

        const localKey = "L_" + [invalid URL]();
        LocalFileDB.saveBlob(`${localKey}_${state.direction === "u2s" ? "uni" : "shree"}`, file);
        LocalFileDB.saveBlob(`${localKey}_${state.direction === "u2s" ? "shree" : "uni"}`, convRes.blob);
        const cachedList = readMyFilesCache();
        cachedList.unshift({
          file_id: localKey,
          local_key: localKey,
          local_only: true,
          timestamp: new Date().toISOString(),
          direction: state.direction,
          original_name: [invalid URL],
          size_kb: Math.max(1, Math.round(convRes.sizeBytes / 1024))
        });
        writeMyFilesCache(cachedList);

        if (!isCloud) {
          state.demoFiles.unshift({
            file_id: "F" + [invalid URL](),
            timestamp: new Date().toLocaleString(),
            direction: state.direction,
            original_name: [invalid URL],
            size_kb: Math.max(1, Math.round(convRes.sizeBytes / 1024)),
            uniBlob: state.direction === "u2s" ? file : convRes.blob,
            shreeBlob: state.direction === "u2s" ? convRes.blob : file
          });
          showToast("File converted!", "success");
          return;
        }

        if (file.size > 4 * 1024 * 1024) {
          convRes.syncStatus = "synced";
          renderResults();
          showToast("Large file converted & saved!", "success");
          return;
        }

        const dir = state.direction;
        (async () => {
          try {
            const origBuf = await file.arrayBuffer();
            const fileHash = await sha256Hex(origBuf);
            const origB64 = await blobToBase64(file);
            const uniB64 = dir === "u2s" ? origB64 : "";
            const shreeB64 = dir === "s2u" ? origB64 : "";
            const qa = [invalid URL] || { ok: true, completionPct: 100, remainingPct: 0, issueItems: 0, samples: [] };

            const payload = {
              action: "upload_converted",
              user_id: state.user.user_id,
              pin_hash: state.pinHash,
              firebase_uid: state.user.firebase_uid || state.pinHash,
              email: [invalid URL] || "",
              original_name: [invalid URL],
              direction: dir,
              file_hash: fileHash,
              unicode_base64: uniB64,
              shree_base64: shreeB64,
              qa,
              completion_pct: qa.completionPct ?? 100,
              remaining_pct: qa.remainingPct ?? 0,
              qa_issue_count: qa.issueItems ?? 0,
              qa_samples: Array.isArray(qa.samples) ? qa.samples.join(" | ") : ""
            };
            const upJson = await uploadPayloadToCloud(payload, 2);
            if (upJson && upJson.ok) {
              convRes.syncStatus = "synced";
              renderResults();
            }
          } catch (syncErr) {
            convRes.syncStatus = "error";
            convRes.syncError = (syncErr && syncErr.message) ? syncErr.message : "Cloud sync failed";
            renderResults();
          }
        })();
      } catch (err) {
        syncCard.classList.add("hidden");
        showToast(err.message || "Error converting file", "error");
      }
    }

    function renderResults() {
      const list = document.getElementById("results-list");
      list.innerHTML = [invalid URL]((r, i) => {
        const samples = (r.previewSamples || []).slice(0, 2);
        const previewHtml = samples.length > 0
          ? `<div class="mt-3 pt-2.5 border-t border-white/60 space-y-1.5">
              ${[invalid URL]((sm) => `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] bg-white/55 rounded-xl px-2.5 py-1.5">
                  <div class="text-slate-500 truncate font-devanagari">${escapeHtml(sm.before)}</div>
                  <div class="text-slate-900 font-medium truncate font-devanagari">→ ${escapeHtml(sm.after)}</div>
                </div>`).join("")}
            </div>` : "";
        const syncBadge = r.syncStatus === "syncing"
          ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-100 text-sky-700">Syncing...</span>`
          : r.syncStatus === "synced"
            ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">Cloud Synced</span>`
            : r.syncStatus === "error"
              ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700">Sync Error: ${escapeHtml(r.syncError || "Failed")}</span>`
              : "";
        return `
        <div class="liquid-glass rounded-[22px] p-4 space-y-1">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="font-semibold text-sm text-slate-900 truncate">${escapeHtml(r.outputName)}</div>
              <div class="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>${Math.max(1, Math.round(r.sizeBytes / 1024))} KB • ${r.elapsedMs} ms • ${r.runsConverted} runs</span>
                ${[invalid URL] ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${r.qa.issueItems === 0 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}">${r.qa.completionPct}% Clean${r.qa.remainingPct > 0 ? ` • ${r.qa.remainingPct}% Left (${r.qa.issueItems})` : ""}</span>` : ""}
              </div>
            </div>
            <div class="flex gap-2 shrink-0">
              <button type="button" data-idx="${i}" class="btn-dl px-4 py-2 rounded-xl liquid-btn-primary text-white text-xs font-semibold">Download</button>
              <button type="button" data-sidx="${i}" class="btn-share px-3.5 py-2 rounded-xl liquid-pill text-slate-800 text-xs font-semibold">Open / Share</button>
            </div>
          </div>
          ${previewHtml}
        </div>`;
      }).join("");
      list.querySelectorAll(".btn-dl").forEach((b) => {
        b.addEventListener("click", () => {
          const item = state.results[Number(b.dataset.idx)];
          if (item) triggerDownload(item.blob, item.outputName, item.downloadUrl || "");
        });
      });
      list.querySelectorAll(".btn-share").forEach((b) => {
        b.addEventListener("click", () => {
          const item = state.results[Number(b.dataset.sidx)];
          if (item) shareDocxFile(item.blob, item.outputName);
        });
      });
    }

    async function postApi(payload) {
      const res = await fetch(API_URL, {
        method: "POST",
        redirect: "follow",
        body: JSON.stringify(payload)
      });
      return res.json();
    }

    const LocalFileDB = (() => {
      const DB_NAME = "visionadx_files_db";
      const STORE = "files";
      function openDB() {
        return new Promise((resolve, reject) => {
          if (!window.indexedDB) return reject(new Error("No IndexedDB"));
          const req = [invalid URL](DB_NAME, 1);
          req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE)) {
              req.result.createObjectStore(STORE, { keyPath: "key" });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }
      async function saveBlob(key, blob, meta) {
        try {
          const db = await openDB();
          const tx = db.transaction(STORE, "readwrite");
          tx.objectStore(STORE).put({ key, blob, meta, savedAt: [invalid URL]() });
        } catch {}
      }
      async function getBlob(key) {
        try {
          const db = await openDB();
          return await new Promise((resolve) => {
            const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
            req.onsuccess = () => resolve(req.result ? req.result.blob : null);
            req.onerror = () => resolve(null);
          });
        } catch { return null; }
      }
      return { saveBlob, getBlob };
    })();

    function getMyFilesCacheKey() {
      return "adx_myfiles_cache_" + (state.user ? state.user.user_id : "guest");
    }

    function readMyFilesCache() {
      try {
        const raw = localStorage.getItem(getMyFilesCacheKey());
        return raw ? JSON.parse(raw) : [];
      } catch { return []; }
    }

    function writeMyFilesCache(files) {
      try {
        localStorage.setItem(getMyFilesCacheKey(), JSON.stringify((files || []).slice(0, 60)));
      } catch {}
    }

    async function loadMyFiles() {
      const listEl = document.getElementById("my-files-list");
      if (IS_DEMO_MODE || localPreviewBypass) {
        renderMyFiles(state.demoFiles, true);
        return;
      }

      const cached = readMyFilesCache();
      if (cached.length > 0) {
        renderMyFiles(cached, false);
      } else {
        listEl.innerHTML = `<div class="text-xs text-slate-500 p-4 bg-white rounded-2xl border border-slate-200">Loading...</div>`;
      }

      try {
        const fbUid = state.user.firebase_uid || state.pinHash;
        const data = await postApi({
          action: "my_files",
          user_id: state.user.user_id,
          pin_hash: state.pinHash,
          firebase_uid: fbUid,
          email: [invalid URL] || ""
        });
        if (!data || !data.ok) throw new Error((data && data.error) || "Failed to load files");
        const cloudFiles = data.files || [];
        const localOnly = cached.filter((c) => c.local_only && !cloudFiles.some((cf) => cf.original_name === c.original_name && cf.timestamp === c.timestamp));
        const merged = [...localOnly, ...cloudFiles];
        writeMyFilesCache(merged);
        renderMyFiles(merged, false);
      } catch (err) {
        if (cached.length === 0) {
          listEl.innerHTML = `<div class="text-xs text-rose-600 p-4 bg-rose-50 rounded-2xl">${escapeHtml(err.message)}</div>`;
        }
      }
    }

    function formatIndiaTime(ts) {
      if (!ts) return "";
      try {
        const d = new Date(ts);
        if (isNaN(d.getTime())) return String(ts);
        return d.toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true
        });
      } catch {
        return String(ts);
      }
    }

    function renderMyFiles(files, isDemo) {
      const listEl = document.getElementById("my-files-list");
      if (files.length === 0) {
        listEl.innerHTML = `<div class="text-xs text-slate-500 p-6 text-center bg-white rounded-2xl border border-slate-200">No converted files yet.</div>`;
        return;
      }
      listEl.innerHTML = [invalid URL]((f, idx) => `
        <div class="liquid-glass rounded-[22px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="font-semibold text-sm text-slate-900">${escapeHtml(f.original_name)}</div>
            <div class="text-xs text-slate-500 mt-0.5">${escapeHtml(formatIndiaTime(f.timestamp))} • ${f.size_kb} KB ${f.local_key ? "• Saved Offline" : ""}</div>
          </div>
          <div class="flex gap-2">
            <button type="button" data-fidx="${idx}" data-kind="uni" class="btn-cloud-dl px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100">Unicode</button>
            <button type="button" data-fidx="${idx}" data-kind="shree" class="btn-cloud-dl px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">Shree-Dev</button>
          </div>
        </div>
      `).join("");

      listEl.querySelectorAll(".btn-cloud-dl").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const f = files[Number(btn.dataset.fidx)];
          const kind = btn.dataset.kind;
          if (isDemo) {
            const blob = kind === "uni" ? f.uniBlob : f.shreeBlob;
            triggerDownload(blob, f.original_name);
            return;
          }

          if (f.local_key) {
            const localBlob = await LocalFileDB.getBlob(`${f.local_key}_${kind}`);
            if (localBlob) {
              const outName = f.original_name.replace(/\.docx$/i, "") + (kind === "uni" ? "_Unicode.docx" : "_ShreeDev0708.docx");
              triggerDownload(localBlob, outName);
              return;
            }
          }

          const driveId = kind === "uni" ? f.unicode_drive_id : f.shree_drive_id;
          if (!driveId) {
            showToast(`This ${kind === "uni" ? "Unicode" : "Shree-Dev"} file is not available.`, "error");
            return;
          }
          const tDl0 = [invalid URL]();
          setDownloadProgress(true, 25, "Downloading file...");
          try {
            const fbUid = state.user.firebase_uid || state.pinHash;
            const d = await postApi({
              action: "download",
              user_id: state.user.user_id,
              pin_hash: state.pinHash,
              firebase_uid: fbUid,
              email: [invalid URL] || "",
              drive_id: driveId
            });
            if (d && d.ok) {
              const dlBlob = d.base64 ? base64ToBlob(d.base64, d.mimeType) : null;
              const dlSec = Math.max(0.1, ([invalid URL]() - tDl0) / 1000);
              const dlKbps = dlBlob ? Math.max(1, Math.round((dlBlob.size / 1024) / dlSec)) : 0;
              setDownloadProgress(true, 95, dlKbps ? `Downloaded • ${dlKbps} KB/s` : "Opening download...");
              triggerDownload(dlBlob, d.filename || f.original_name, "");
            } else {
              setDownloadProgress(false);
              showToast((d && d.error) || "Download error", "error");
            }
          } catch (err) {
            setDownloadProgress(false);
            showToast(err.message || "Download error", "error");
          }
        });
      });
    }

    function openGuideModal() {
      document.getElementById("guide-modal").classList.remove("hidden");
      if (window.lucide) lucide.createIcons();
    }

    function closeGuideModal() {
      document.getElementById("guide-modal").classList.add("hidden");
      try { localStorage.setItem("shreeuni_seen_guide", "1"); } catch {}
    }

    function getSingleDeviceToken() {
      try {
        let tok = localStorage.getItem("adx_device_token_v3");
        if (!tok) {
          tok = "ADX-" + Math.random().toString(36).substring(2, 6).toUpperCase() + "-" + [invalid URL]().toString(36).slice(-4).toUpperCase();
          localStorage.setItem("adx_device_token_v3", tok);
        }
        return tok;
      } catch {
        return "ADX-WEB-SESSION";
      }
    }

    async function syncRemoteJodaksharPatch() {
      if (IS_DEMO_MODE) return;
      try {
        const res = await fetch(`${API_URL}?action=get_patch&_t=${[invalid URL]()}`, { redirect: "follow" });
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.rules)) {
          state.remotePatches = data.rules;
        }
      } catch {}
    }

    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyCONEXcisMjbJyS8h-zq4x6FhRvSYPmZE8",
      authDomain: "marathi-docx-converter-12933.firebaseapp.com",
      projectId: "marathi-docx-converter-12933",
      storageBucket: "marathi-docx-converter-12933.[invalid URL]",
      messagingSenderId: "143419325285",
      appId: "1:143419325285:web:010729a47bffc9550b7f8c",
      measurementId: "G-MQNE8DBS4Z"
    };
    let firebaseAuth = null;
    try {
      if (window.firebase && !firebase.apps.length) {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
      if (window.firebase) {
        firebaseAuth = firebase.auth();
        firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
      }
    } catch (fbErr) { console.error("Firebase init error:", fbErr); }

    async function completeGoogleBackendLogin(fbUser) {
      if (!fbUser) return;
      const btn = document.getElementById("btn-google-signin");
      const btnTxt = document.getElementById("btn-google-signin-text");
      if (btn) btn.disabled = true;
      if (btnTxt) btnTxt.textContent = "Signing in...";
      try {
        const idToken = await fbUser.getIdToken();
        const name = fbUser.displayName || ([invalid URL] ? fbUser.email.split("@")[0] : "User");
        const email = [invalid URL] || "";
        const uid = fbUser.uid;
        const photoUrl = fbUser.photoURL || "";
        if (IS_DEMO_MODE || localPreviewBypass) {
          const user = { user_id: "U1001", name, email, firebase_uid: uid, photo_url: photoUrl, status: "Active" };
          saveSession(user, uid);
          enterApp(user, uid);
          return;
        }
        const res = await fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "google_login",
            id_token: idToken,
            firebase_uid: uid,
            email,
            name,
            photo_url: photoUrl,
            device_id: getSingleDeviceToken(),
            single_device_lock: false,
            app_version: APP_VERSION
          })
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Google login failed");
        saveSession(data.user, uid);
        enterApp(data.user, uid);
      } catch (err) {
        showToast((err && err.message) || "Google login failed", "error");
      } finally {
        if (btn) btn.disabled = false;
        if (btnTxt) btnTxt.textContent = "Continue with Google";
      }
    }

    async function handleGoogleSignInClick() {
      try {
        const online = await checkOnlineGate();
        if (!online) return;
        if (IS_DEMO_MODE || localPreviewBypass) {
          const user = { user_id: "U1001", name: "Demo User", email: "demo@example.com", firebase_uid: "demo-uid", status: "Active" };
          saveSession(user, "demo-uid");
          enterApp(user, "demo-uid");
          return;
        }
        if (!firebaseAuth || !window.firebase) {
          showToast("Google Sign-In SDK not loaded. Check internet connection.", "error");
          return;
        }
        if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
          const fbPlugin = window.Capacitor.Plugins && window.Capacitor.Plugins.FirebaseAuthentication;
          if (fbPlugin && fbPlugin.signInWithGoogle) {
            const btn = document.getElementById("btn-google-signin");
            const btnTxt = document.getElementById("btn-google-signin-text");
            if (btn) btn.disabled = true;
            if (btnTxt) btnTxt.textContent = "Opening Google...";
            try {
              const nativeRes = await fbPlugin.signInWithGoogle();
              const googleIdToken = nativeRes && nativeRes.credential && nativeRes.credential.idToken;
              if (!googleIdToken) throw new Error("Google ID token not received from Android");
              const cred = firebase.auth.GoogleAuthProvider.credential(googleIdToken);
              const userCred = await firebaseAuth.signInWithCredential(cred);
              if (userCred && userCred.user) {
                await completeGoogleBackendLogin(userCred.user);
                return;
              }
            } catch (natErr) {
              showToast((natErr && natErr.message) || "Android Google Sign-In failed", "error");
              return;
            } finally {
              if (btn) btn.disabled = false;
              if (btnTxt) btnTxt.textContent = "Continue with Google";
            }
          }
        }
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        const btn = document.getElementById("btn-google-signin");
        const btnTxt = document.getElementById("btn-google-signin-text");
        if (btn) btn.disabled = true;
        if (btnTxt) btnTxt.textContent = "Opening Google...";
        try {
          const result = await firebaseAuth.signInWithPopup(provider);
          if (result && result.user) {
            await completeGoogleBackendLogin(result.user);
          }
        } catch (popErr) {
          const code = popErr && popErr.code ? popErr.code : "";
          if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
            await firebaseAuth.signInWithRedirect(provider);
            return;
          }
          if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
            showToast((popErr && popErr.message) || "Google sign-in error", "error");
          }
        } finally {
          if (btn) btn.disabled = false;
          if (btnTxt) btnTxt.textContent = "Continue with Google";
        }
      } catch (outerErr) {
        showToast((outerErr && outerErr.message) || "Sign-in error", "error");
      }
    }


    function showWhatsNewModal(force = false) {
      try {
        const seenVer = localStorage.getItem("adx_whats_new_seen");
        if (!force && seenVer === APP_VERSION) return;

        let modal = document.getElementById("whats-new-modal");
        if (!modal) {
          modal = document.createElement("div");
          [invalid URL] = "whats-new-modal";
          modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm";
          modal.innerHTML = `
            <div class="w-full max-w-lg rounded-[28px] bg-white/95 backdrop-blur-xl border border-white/80 shadow-2xl p-5 sm:p-6 text-slate-800 max-h-[88vh] overflow-y-auto">
              <div class="flex items-start justify-between gap-3 mb-4">
                <div>
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-700 mb-1.5">NEW UPDATE • v${APP_VERSION}</span>
                  <h3 class="text-lg sm:text-xl font-extrabold text-slate-900">What&apos;s New in Marathi DOCX Converter</h3>
                  <p class="text-xs text-slate-500 mt-0.5">Everything upgraded for faster, smoother conversions.</p>
                </div>
                <button id="btn-close-whats-new-x" type="button" class="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-bold leading-none">&times;</button>
              </div>

              <div class="space-y-2.5 text-xs sm:text-sm">
                <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                  <div class="font-bold text-indigo-900">1. 5-File Non-Blocking Queue</div>
                  <p class="text-slate-600 text-xs mt-0.5">Select up to 5 .docx files at once and keep adding more while converting—processed cleanly one by one.</p>
                </div>
                <div class="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
                  <div class="font-bold text-sky-900">2. Auto Font Direction Detection</div>
                  <p class="text-slate-600 text-xs mt-0.5">Automatically detects Unicode vs. SHREE-DEV7-0708 from your document styles and text.</p>
                </div>
                <div class="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                  <div class="font-bold text-emerald-900">3. Live Net Speed &amp; Detailed Progress</div>
                  <p class="text-slate-600 text-xs mt-0.5">Track live network speed, conversion rate (runs/s), cache hits, elapsed time, ETA, and upcoming queue items.</p>
                </div>
                <div class="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
                  <div class="font-bold text-amber-900">4. Faster Cloud Engine &amp; Smart Cache</div>
                  <p class="text-slate-600 text-xs mt-0.5">Optimized batching, in-session word cache, and fast ZIP packing for large documents.</p>
                </div>
                <div class="p-3 rounded-2xl bg-purple-50/70 border border-purple-100">
                  <div class="font-bold text-purple-900">5. Instant My Files (IST), Auto-Save &amp; Chime</div>
                  <p class="text-slate-600 text-xs mt-0.5">Instant cached file history in IST, auto-save to Documents/Converter/ in Android app, simultaneous Web + App login, and completion chime.</p>
                </div>
              </div>

              <div class="mt-5 flex justify-end">
                <button id="btn-whats-new-ok" type="button" class="w-full sm:w-auto px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-md transition">
                  Got It, Let&apos;s Start
                </button>
              </div>
            </div>
          `;
          document.body.appendChild(modal);

          const closeModal = () => {
            modal.classList.add("hidden");
            try { localStorage.setItem("adx_whats_new_seen", APP_VERSION); } catch {}
          };
          modal.querySelector("#btn-close-whats-new-x").addEventListener("click", closeModal);
          modal.querySelector("#btn-whats-new-ok").addEventListener("click", closeModal);
          modal.addEventListener("click", (e) => { if ([invalid URL] === modal) closeModal(); });
        } else {
          modal.classList.remove("hidden");
        }
      } catch (e) { console.warn("WhatsNew modal error:", e); }
    }


    function setupInAppAuth() {
      try {
        const authScreen = document.getElementById("auth-screen");
        if (!authScreen || document.getElementById("inapp-auth-box")) return;
        const card = authScreen.querySelector(".liquid-glass-strong") || authScreen.firstElementChild;
        if (!card) return;

        // Hide legacy mobile/PIN form if present so Email/Password in-app sign-in is clean
        const legacyForm = document.getElementById("auth-form");
        if (legacyForm) legacyForm.classList.add("hidden");

        const box = document.createElement("div");
        [invalid URL] = "inapp-auth-box";
        box.className = "space-y-3.5";
        box.innerHTML = `
          <div class="flex rounded-2xl bg-slate-100/80 p-1 text-xs font-bold">
            <button id="tab-inapp-signin" type="button" class="flex-1 py-2 rounded-xl bg-white text-indigo-700 shadow-sm transition">Sign In</button>
            <button id="tab-inapp-signup" type="button" class="flex-1 py-2 rounded-xl text-slate-600 transition">Create Account</button>
          </div>
          <form id="inapp-auth-form" class="space-y-3">
            <div id="inapp-name-wrap" class="hidden">
              <label for="inapp-name" class="block text-xs font-semibold text-slate-700 mb-1 ml-1">Full Name</label>
              <input id="inapp-name" type="text" placeholder="e.g. Rohan Patil" class="liquid-input w-full rounded-2xl px-4 py-2.5 text-sm text-slate-900" />
            </div>
            <div>
              <label for="inapp-email" class="block text-xs font-semibold text-slate-700 mb-1 ml-1">Email Address</label>
              <input id="inapp-email" type="email" required placeholder="name@example.com" class="liquid-input w-full rounded-2xl px-4 py-2.5 text-sm text-slate-900" />
            </div>
            <div>
              <div class="flex items-center justify-between mb-1 px-1">
                <label for="inapp-pass" class="text-xs font-semibold text-slate-700">Password</label>
                <button id="btn-inapp-forgot" type="button" class="text-[11px] font-semibold text-indigo-600 hover:underline">Forgot Password?</button>
              </div>
              <input id="inapp-pass" type="password" required minlength="6" placeholder="Min 6 characters" class="liquid-input w-full rounded-2xl px-4 py-2.5 text-sm text-slate-900" />
            </div>
            <button id="btn-inapp-submit" type="submit" class="liquid-btn-primary w-full py-3 rounded-2xl text-white text-sm font-semibold shadow-md">
              Sign In
            </button>
          </form>
        `;

        const googleBtn = document.getElementById("btn-google-signin");
        if (googleBtn && googleBtn.parentElement === card) {
          card.insertBefore(box, googleBtn);
        } else {
          card.appendChild(box);
        }

        let mode = "signin";
        const tabIn = document.getElementById("tab-inapp-signin");
        const tabUp = document.getElementById("tab-inapp-signup");
        const nameWrap = document.getElementById("inapp-name-wrap");
        const nameInp = document.getElementById("inapp-name");
        const submitBtn = document.getElementById("btn-inapp-submit");

        const setMode = (m) => {
          mode = m;
          if (m === "signin") {
            tabIn.className = "flex-1 py-2 rounded-xl bg-white text-indigo-700 shadow-sm transition";
            tabUp.className = "flex-1 py-2 rounded-xl text-slate-600 transition";
            nameWrap.classList.add("hidden");
            nameInp.required = false;
            submitBtn.textContent = "Sign In";
          } else {
            tabUp.className = "flex-1 py-2 rounded-xl bg-white text-indigo-700 shadow-sm transition";
            tabIn.className = "flex-1 py-2 rounded-xl text-slate-600 transition";
            nameWrap.classList.remove("hidden");
            nameInp.required = true;
            submitBtn.textContent = "Create Account";
          }
        };
        tabIn.addEventListener("click", () => setMode("signin"));
        tabUp.addEventListener("click", () => setMode("signup"));

        document.getElementById("btn-inapp-forgot").addEventListener("click", async () => {
          const email = document.getElementById("inapp-email").value.trim();
          if (!email) { showToast("Enter your email address first.", "error"); return; }
          if (!firebaseAuth) { showToast("Auth service loading, try again.", "error"); return; }
          try {
            await firebaseAuth.sendPasswordResetEmail(email);
            showToast("Password reset link sent to your email!", "success");
          } catch (err) {
            showToast((err && err.message) || "Could not send reset email.", "error");
          }
        });

        document.getElementById("inapp-auth-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const online = await checkOnlineGate();
          if (!online) return;

          const email = document.getElementById("inapp-email").value.trim();
          const pass = document.getElementById("inapp-pass").value;
          const name = document.getElementById("inapp-name").value.trim();

          if (IS_DEMO_MODE || localPreviewBypass) {
            const user = { user_id: "U1001", name: name || email.split("@")[0], email, firebase_uid: "demo-uid", status: "Active" };
            saveSession(user, "demo-uid");
            enterApp(user, "demo-uid");
            return;
          }
          if (!firebaseAuth) {
            showToast("Sign-in service not ready. Check internet.", "error");
            return;
          }

          submitBtn.disabled = true;
          submitBtn.textContent = mode === "signin" ? "Signing in..." : "Creating account...";
          try {
            let cred;
            if (mode === "signin") {
              cred = await firebaseAuth.signInWithEmailAndPassword(email, pass);
            } else {
              cred = await firebaseAuth.createUserWithEmailAndPassword(email, pass);
              if (cred && cred.user && name) {
                await cred.user.updateProfile({ displayName: name }).catch(() => {});
              }
            }
            if (cred && cred.user) {
              await completeGoogleBackendLogin(cred.user);
            }
          } catch (err) {
            const code = err && err.code ? err.code : "";
            let msg = (err && err.message) || "Sign-in failed";
            if (code === "auth/wrong-password" || code === "auth/invalid-credential") msg = "Incorrect email or password.";
            else if (code === "auth/user-not-found") msg = "No account found. Switch to Create Account.";
            else if (code === "auth/email-already-in-use") msg = "Email already registered. Please Sign In.";
            else if (code === "auth/weak-password") msg = "Password must be at least 6 characters.";
            showToast(msg, "error");
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = mode === "signin" ? "Sign In" : "Create Account";
          }
        });
      } catch (e) { console.warn("setupInAppAuth error:", e); }
    }

    async function initApp() {
      try {
      if (window.lucide) lucide.createIcons();
      checkOnlineGate();
      setupInAppAuth();
      syncRemoteJodaksharPatch();

      document.getElementById("btn-open-guide-auth").addEventListener("click", openGuideModal);
      document.getElementById("btn-open-guide-app").addEventListener("click", openGuideModal);
      document.getElementById("btn-close-guide").addEventListener("click", closeGuideModal);
      document.getElementById("btn-close-guide-x").addEventListener("click", closeGuideModal);

      const openLegal = (type) => {
        const titleEl = document.getElementById("legal-modal-title");
        const bodyEl = document.getElementById("legal-modal-body");
        if (type === "privacy") {
          titleEl.textContent = "Privacy Policy • VISION ADX";
          bodyEl.innerHTML = "<p><strong>Marathi DOCX Converter (v3.1)</strong> stores only your Google account name, email for one-time sign-in, and your converted .docx files to display your <strong>My Files</strong> history.</p><p>Your personal data or documents are never shared with any third party. For more details or data deletion requests, contact: <strong>borsa6600@gmail.com</strong>.</p>";
        } else {
          titleEl.textContent = "Terms of Service • VISION ADX";
          bodyEl.innerHTML = "<p>This app is intended solely for lawful Unicode ↔ SHREE-DEV7-0708 document conversion. You retain full ownership of all your documents.</p><p>Admin reserves the right to suspend accounts in case of misuse. Contact: <strong>borsa6600@gmail.com</strong>.</p>";
        }
        document.getElementById("legal-modal").classList.remove("hidden");
        if (window.lucide) lucide.createIcons();
      };
      const closeLegal = () => document.getElementById("legal-modal").classList.add("hidden");
      document.querySelectorAll(".btn-open-privacy").forEach((b) => b.addEventListener("click", () => openLegal("privacy")));
      document.querySelectorAll(".btn-open-terms").forEach((b) => b.addEventListener("click", () => openLegal("terms")));
      document.getElementById("btn-close-legal").addEventListener("click", closeLegal);
      document.getElementById("btn-close-legal-x").addEventListener("click", closeLegal);

      try {
        if (!localStorage.getItem("shreeuni_seen_guide")) {
          openGuideModal();
        }
      } catch {}

      const saved = loadSession();
      if (saved && saved.user && saved.user.firebase_uid && [invalid URL]Hash) {
        enterApp(saved.user, saved.pinHash);
      } else if (saved) {
        clearSession();
      }

      document.getElementById("btn-retry-online").addEventListener("click", checkOnlineGate);
      document.getElementById("btn-demo-bypass").addEventListener("click", () => {
        localPreviewBypass = true;
        document.getElementById("offline-gate").classList.add("hidden");
        document.getElementById("demo-banner").classList.remove("hidden");
      });

      if (firebaseAuth) {
        firebaseAuth.getRedirectResult().then((res) => {
          if (res && res.user) completeGoogleBackendLogin(res.user);
        }).catch((err) => {
          if (err && err.message) showToast(err.message, "error");
        });
      }

      document.getElementById("btn-logout").addEventListener("click", async () => {
        try { if (firebaseAuth) await firebaseAuth.signOut(); } catch {}
        clearSession();
        state.user = null;
        document.getElementById("app-shell").classList.add("hidden");
        document.getElementById("auth-screen").classList.remove("hidden");
      });

      document.getElementById("tab-btn-docx").addEventListener("click", () => switchTab("docx"));
      document.getElementById("tab-btn-files").addEventListener("click", () => switchTab("files"));
      document.getElementById("tab-btn-text").addEventListener("click", () => switchTab("text"));
      document.getElementById("btn-refresh-files").addEventListener("click", loadMyFiles);

      document.getElementById("dir-u2s").addEventListener("click", () => { state.direction = "u2s"; updateDirectionUI(); });
      document.getElementById("dir-s2u").addEventListener("click", () => { state.direction = "s2u"; updateDirectionUI(); });
      document.getElementById("btn-swap-dir").addEventListener("click", () => {
        state.direction = state.direction === "u2s" ? "s2u" : "u2s";
        updateDirectionUI();
      });
      document.getElementById("digits-toggle").addEventListener("change", runLiveText);
      const dtpEl = document.getElementById("dtp-cleaner-toggle");
      if (dtpEl) dtpEl.addEventListener("change", runLiveText);

      const dz = document.getElementById("drop-zone");
      const fi = document.getElementById("file-input");
      if (fi) fi.setAttribute("multiple", "multiple");
      document.getElementById("btn-browse").addEventListener("click", (e) => { e.stopPropagation(); [invalid URL](); });
      dz.addEventListener("click", () => [invalid URL]());
      fi.addEventListener("change", async (e) => { await handleMultipleDocxFiles(e.target.files); fi.value = ""; });
      dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drop-active"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("drop-active"));
      dz.addEventListener("drop", async (e) => { e.preventDefault(); dz.classList.remove("drop-active"); await handleMultipleDocxFiles(e.dataTransfer.files); });

      document.getElementById("text-input").addEventListener("input", runLiveText);
      document.getElementById("btn-copy-text").addEventListener("click", async () => {
        const out = document.getElementById("text-output");
        if (!out.value) return;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(out.value);
          } else {
            [invalid URL]();
            document.execCommand("copy");
          }
          showToast("Copied to clipboard!", "success");
        } catch {
          [invalid URL]();
          document.execCommand("copy");
          showToast("Copied to clipboard!", "success");
        }
      });

      const modal = document.getElementById("report-modal");
      const openBtn = document.getElementById("btn-open-report-app");
      const closeX = document.getElementById("btn-close-report-x");
      const submitBtn = document.getElementById("btn-submit-report");
      if (modal && openBtn) {
        openBtn.addEventListener("click", () => {
          document.getElementById("report-wrong-word").value = "";
          document.getElementById("report-right-word").value = "";
          modal.classList.remove("hidden");
        });
        closeX.addEventListener("click", () => modal.classList.add("hidden"));
        modal.addEventListener("click", (e) => { if ([invalid URL] === modal) modal.classList.add("hidden"); });

        submitBtn.addEventListener("click", async () => {
          const wrong = document.getElementById("report-wrong-word").value.trim();
          const right = document.getElementById("report-right-word").value.trim();
          if (!wrong) { showToast("Please enter the wrong word.", "error"); return; }

          submitBtn.disabled = true;
          submitBtn.textContent = "Submitting...";
          try {
            if (!IS_DEMO_MODE && !localPreviewBypass) {
              await fetch(API_URL, {
                method: "POST",
                body: JSON.stringify({
                  action: "report_word",
                  wrong_word: wrong,
                  right_word: right,
                  device_id: getSingleDeviceToken(),
                  user_id: state.user ? state.user.user_id : "guest"
                })
              });
            }
            modal.classList.add("hidden");
            showToast("Report submitted successfully!", "success");
          } catch {
            showToast("Failed to submit report.", "error");
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Submit Report";
          }
        });
      }
      try {
        const cap = window.Capacitor && window.Capacitor.Plugins;
        if (cap && cap.App && cap.App.addListener) {
          cap.App.addListener("backButton", () => {
            for (const mid of ["whats-new-modal", "guide-modal", "legal-modal", "report-modal"]) {
              const m = document.getElementById(mid);
              if (m && !m.classList.contains("hidden")) {
                m.classList.add("hidden");
                return;
              }
            }
            if (state.activeTab !== "docx") {
              switchTab("docx");
              return;
            }
            if (cap.App.exitApp) cap.App.exitApp();
          });
        }
      } catch {}
      setTimeout(() => showWhatsNewModal(false), 600);
      try {
        const footerLinks = document.querySelector("footer .flex") || document.querySelector("footer");
        if (footerLinks && !document.getElementById("btn-whats-new-link")) {
          const wnBtn = document.createElement("button");
          [invalid URL] = "btn-whats-new-link";
          wnBtn.type = "button";
          wnBtn.className = "text-xs font-semibold text-indigo-600 hover:underline ml-2";
          wnBtn.textContent = "What's New";
          wnBtn.addEventListener("click", () => showWhatsNewModal(true));
          footerLinks.appendChild(wnBtn);
        }
      } catch {}
      } catch (initErr) { console.error("initApp error:", initErr); }
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initApp);
    } else {
      initApp();
    }
