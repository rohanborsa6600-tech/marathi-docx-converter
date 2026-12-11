// =========================================================================
    // 0. CLOUD & AUTO-UPDATE CONFIG
    // =========================================================================
    const APP_VERSION = "3.3.0";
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
      s2u: ["Noto Serif Devanagari", "Noto Sans Devanagari", "Mangal"],
      sakal2uni: ["Noto Serif Devanagari", "Noto Sans Devanagari", "Mangal"],
      uni2sakal: ["KINLOC1041reg", "KINLOC1041bold", "KINLOC1041"],
      sakal2shree: ["SHREE-DEV7-0708", "SHREE-DEV7-0708E", "SHREE-DEV7-0714"],
      shree2sakal: ["KINLOC1041reg", "KINLOC1041bold", "KINLOC1041"]
    };

    const DIR_LABELS = {
      u2s: "Unicode → SHREE-DEV7",
      s2u: "SHREE-DEV7 → Unicode",
      sakal2uni: "सकळ लिपी → Unicode",
      uni2sakal: "Unicode → सकळ लिपी",
      sakal2shree: "सकळ लिपी → SHREE-DEV7",
      shree2sakal: "SHREE-DEV7 → सकळ लिपी"
    };

    const DIR_SWAP = {
      u2s: "s2u",
      s2u: "u2s",
      sakal2uni: "uni2sakal",
      uni2sakal: "sakal2uni",
      sakal2shree: "shree2sakal",
      shree2sakal: "sakal2shree"
    };

    function showToast(msg, type = "info") {
      const c = document.getElementById("toast-container");
      const cls = type === "error" ? "bg-rose-600" : type === "success" ? "bg-emerald-600" : "bg-slate-900";
      const el = document.createElement("div");
      el.className = `${cls} text-white px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium`;
      el.textContent = String(msg || "")
        .replace(/google\s*drive/gi, "storage")
        .replace(/\bdrive\b/gi, "storage")
        .replace(/apps\s*script/gi, "server");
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
      const t0 = performance.now();
      const sizeKb = blob ? Math.max(1, Math.round(blob.size / 1024)) : 1;
      setDownloadProgress(true, 20, `Preparing file... (${sizeKb} KB)`);

      const cap = window.Capacitor && window.Capacitor.Plugins;

      if (cap && cap.Filesystem && blob) {
        try {
          if (cap.Filesystem.requestPermissions) {
            await cap.Filesystem.requestPermissions().catch(() => {});
          }
          const b64 = await blobToBase64(blob);
          const tRead = Math.max(0.05, (performance.now() - t0) / 1000);
          const readKbps = Math.max(1, Math.round(sizeKb / tRead));
          setDownloadProgress(true, 65, `Saving to Documents/Converter • ${readKbps} KB/s`);

          const safeName = filename.replace(/[^a-zA-Z0-9._\-\u0900-\u097F]/g, "_");
          let res = null;
          let savedName = safeName;
          try {
            res = await cap.Filesystem.writeFile({
              path: "Converter/" + safeName,
              data: b64,
              directory: "DOCUMENTS",
              recursive: true
            });
          } catch (e1) {
            const dot = safeName.lastIndexOf(".");
            const uniq = "_" + Date.now().toString().slice(-4);
            savedName = dot > 0 ? safeName.slice(0, dot) + uniq + safeName.slice(dot) : safeName + uniq;
            res = await cap.Filesystem.writeFile({
              path: "Converter/" + savedName,
              data: b64,
              directory: "DOCUMENTS",
              recursive: true
            });
          }

          const totalSec = Math.max(0.05, (performance.now() - t0) / 1000);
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
            fb.id = "dl-fallback-link";
            fb.className = "inline-block mt-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold";
            card.appendChild(fb);
          }
          fb.href = downloadUrl;
          fb.target = "_blank";
          fb.rel = "noopener";
          fb.removeAttribute("download");
          fb.textContent = `Tap here to download "${filename}"`;
          fb.classList.remove("hidden");
        }
        try {
          window.location.href = downloadUrl;
        } catch {
          window.open(downloadUrl, "_blank");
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
        a.download = filename;
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();

        const card = document.getElementById("download-status-card");
        if (card) {
          let fb = document.getElementById("dl-fallback-link");
          if (!fb) {
            fb = document.createElement("a");
            fb.id = "dl-fallback-link";
            fb.className = "inline-block mt-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold";
            card.appendChild(fb);
          }
          fb.href = url;
          fb.download = filename;
          fb.textContent = `Tap here if "${filename}" didn't auto-download`;
          fb.classList.remove("hidden");
        }

        const totalSec = Math.max(0.05, (performance.now() - t0) / 1000);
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
            data: b64,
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
        const res = await fetch(`${API_URL}?action=ping&version=${encodeURIComponent(APP_VERSION)}&_t=${Date.now()}`, { redirect: "follow" });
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
      document.getElementById("header-user-name").textContent = `${user.name} (${user.user_id})`;
      updateDirectionUI();
      if (!IS_DEMO_MODE && !localPreviewBypass) {
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({ action: "heartbeat", user_id: user.user_id, pin_hash: pinHash, event: "app_open", app_version: APP_VERSION })
        }).catch(() => {});
      }
    }

    function ensureSakalDirectionButtons() {
      const u2sBtn = document.getElementById("dir-u2s");
      if (!u2sBtn || !u2sBtn.parentElement || document.getElementById("dir-sakal2uni")) return;
      const bar = u2sBtn.parentElement;
      const swapBtn = document.getElementById("btn-swap-dir");
      const sakalDefs = [
        { id: "dir-sakal2uni", dir: "sakal2uni", label: "सकळ लिपी → Unicode" },
        { id: "dir-uni2sakal", dir: "uni2sakal", label: "Unicode → सकळ लिपी" },
        { id: "dir-sakal2shree", dir: "sakal2shree", label: "सकळ लिपी → SHREE-DEV7" },
        { id: "dir-shree2sakal", dir: "shree2sakal", label: "SHREE-DEV7 → सकळ लिपी" }
      ];
      sakalDefs.forEach((def) => {
        const b = document.createElement("button");
        b.id = def.id;
        b.type = "button";
        b.textContent = def.label;
        b.addEventListener("click", () => { state.direction = def.dir; updateDirectionUI(); });
        if (swapBtn && swapBtn.parentElement === bar) {
          bar.insertBefore(b, swapBtn);
        } else {
          bar.appendChild(b);
        }
      });
    }

    function updateDirectionUI() {
      ensureSakalDirectionButtons();
      const activeCls = "px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition flex items-center gap-1.5 bg-indigo-600 text-white border-indigo-600 shadow-sm";
      const idleCls = "px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition flex items-center gap-1.5 bg-white text-slate-700 border-slate-200 hover:bg-slate-50";
      const dirIds = {
        u2s: "dir-u2s",
        s2u: "dir-s2u",
        sakal2uni: "dir-sakal2uni",
        uni2sakal: "dir-uni2sakal",
        sakal2shree: "dir-sakal2shree",
        shree2sakal: "dir-shree2sakal"
      };
      Object.entries(dirIds).forEach(([d, id]) => {
        const el = document.getElementById(id);
        if (el) el.className = state.direction === d ? activeCls : idleCls;
      });

      const sel = document.getElementById("target-font-select");
      const forceWrap = document.getElementById("force-shree-wrap");
      const inLabel = document.getElementById("text-input-label");
      const outLabel = document.getElementById("text-output-label");

      if (forceWrap) {
        if (state.direction === "s2u" || state.direction === "shree2sakal") {
          forceWrap.classList.remove("hidden");
        } else {
          forceWrap.classList.add("hidden");
        }
      }
      if (inLabel && outLabel) {
        const parts = (DIR_LABELS[state.direction] || "Unicode → SHREE-DEV7").split(" → ");
        inLabel.textContent = `Input (${parts[0] || ""})`;
        outLabel.textContent = `Output (${parts[1] || ""})`;
      }
      if (sel) {
        const fonts = FONT_OPTIONS[state.direction] || FONT_OPTIONS.u2s;
        sel.innerHTML = fonts.map((f) => `<option value="${f}">${f}</option>`).join("");
      }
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
              id: Math.floor(Date.now() % 1000000),
              title: "Conversion Complete!",
              body: `${filename} (${runsConverted} runs • ${elapsedMs} ms) saved to Documents/Converter`,
              schedule: { at: new Date(Date.now() + 150) }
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
      const all = Array.from(fileList || []).filter((f) => f && /\.docx$/i.test(f.name));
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
      if (!file || !/\.docx$/i.test(file.name)) {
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
        const dirBadge = DIR_LABELS[p.detectedDir] || "Unicode → SHREE-DEV7";

        syncCard.classList.remove("hidden");
        const txtEl = document.getElementById("sync-status-text");
        if (txtEl) txtEl.textContent = `${file.name} (${fileSizeKb} KB) • ${label}`;
        const pctEl = document.getElementById("sync-progress-pct");
        if (pctEl) pctEl.textContent = `${pct}%`;
        const barEl = document.getElementById("sync-progress-bar");
        if (barEl) barEl.style.width = `${pct}%`;
        let metaEl = document.getElementById("sync-detail-meta");
        if (!metaEl && syncCard) {
          metaEl = document.createElement("div");
          metaEl.id = "sync-detail-meta";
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
      setConvProgress({ pct: 5, stage: "Starting conversion...", detail: file.name, detectedDir: state.direction });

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
          showToast(`Auto-detected: ${DIR_LABELS[state.direction] || state.direction}`, "info");
        }
        notifyConversionDone(convRes.outputName, convRes.elapsedMs, convRes.runsConverted);
        const isCloud = !IS_DEMO_MODE && !localPreviewBypass;
        convRes.syncStatus = isCloud ? "syncing" : "synced";
        convRes.syncError = "";

        state.results.unshift(convRes);
        renderResults();
        syncCard.classList.add("hidden");

        triggerDownload(convRes.blob, convRes.outputName);

        const localKey = "L_" + Date.now();
        LocalFileDB.saveBlob(`${localKey}_${state.direction === "u2s" ? "uni" : "shree"}`, file);
        LocalFileDB.saveBlob(`${localKey}_${state.direction === "u2s" ? "shree" : "uni"}`, convRes.blob);
        const cachedList = readMyFilesCache();
        cachedList.unshift({
          file_id: localKey,
          local_key: localKey,
          local_only: true,
          timestamp: new Date().toISOString(),
          direction: state.direction,
          original_name: file.name,
          size_kb: Math.max(1, Math.round(convRes.sizeBytes / 1024))
        });
        writeMyFilesCache(cachedList);

        if (!isCloud) {
          state.demoFiles.unshift({
            file_id: "F" + Date.now(),
            timestamp: new Date().toLocaleString(),
            direction: state.direction,
            original_name: file.name,
            size_kb: Math.max(1, Math.round(convRes.sizeBytes / 1024)),
            uniBlob: state.direction === "u2s" ? file : convRes.blob,
            shreeBlob: state.direction === "u2s" ? convRes.blob : file
          });
          showToast("File converted!", "success");
          return;
        }

        if (convRes.qa && convRes.qa.issueItems > 0 && Array.isArray(convRes.qa.samples) && convRes.qa.samples.length > 0) {
          fetch(API_URL, {
            method: "POST",
            body: JSON.stringify({
              action: "report_word",
              wrong_word: `[AUTO-QA:${state.direction}:${convRes.qa.issueItems}] ${convRes.qa.samples.slice(0, 3).join(" | ").slice(0, 350)}`,
              right_word: `${file.name} (${convRes.qa.completionPct}% clean)`,
              device_id: getSingleDeviceToken(),
              user_id: state.user ? state.user.user_id : "guest"
            })
          }).catch(() => {});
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
            const qa = convRes.qa || { ok: true, completionPct: 100, remainingPct: 0, issueItems: 0, samples: [] };

            const payload = {
              action: "upload_converted",
              user_id: state.user.user_id,
              pin_hash: state.pinHash,
              firebase_uid: state.user.firebase_uid || state.pinHash,
              email: state.user.email || "",
              original_name: file.name,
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
            convRes.syncError = "";
            renderResults();
          }
        })();
      } catch (err) {
        syncCard.classList.add("hidden");
        showToast(err.message || "Error converting file", "error");
      }
    }

    
    const SAKAL_TTF_REG_B64 = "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RWhEuQBSAFJFaES5AFMAU0VoRLkAVABURWhEuQBVAFVFaES5AFYAVkVoRLkAVwBXRWhEuQBYAFhFaES5AFkAWUVoRLkAWgBaRWhEuQBbAFtFaES5AFwAXEVoRLkAXQBdRWhEuQBeAF5FaES5AF8AX0VoRLkAYABgRWhEuQBhAGFFaES5AGIAYkVoRLkAYwBjRWhEuQBkAGRFaES5AGUAZUVoRLkAZgBmRWhEuQBnAGdFaES5AGgAaEVoRLkAaQBpRWhEuQBqAGpFaES5AGsAa0VoRLkAbABsRWhEuQBtAG1FaES5AG4AbkVoRLkAbwBvRWhEuQBwAHBFaES5AHEAcUVoRLkAcgByRWhEuQBzAHNFaES5AHQAdEVoRLkAdQB1RWhEuQB2AHZFaES5AHcAd0VoRLkAeAB4RWhEuQB5AHlFaES5AHoAekVoRLkAewB7RWhEuQB8AHxFaES5AH0AfUVoRLkAfgB+RWhEuQB/AH9FaES5AIAAgEVoRLkAgQCBRWhEuQCCAIJFaES5AIMAg0VoRLkAhACERWhEuQCFAIVFaES5AIYAhkVoRLkAhwCHRWhEuQCIAIhFaES5AIkAiUVoRLkAigCKRWhEuQCLAItFaES5AIwAjEVoRLkAjQCNRWhEuQCOAI5FaES5AI8Aj0VoRLkAkACQRWhEuQCRAJFFaES5AJIAkkVoRLkAkwCTRWhEuQCUAJRFaES5AJUAlUVoRLkAlgCWRWhEuQCXAJdFaES5AJgAmEVoRLkAmQCZRWhEuQCaAJpFaES5AJsAm0VoRLkAnACcRWhEuQCdAJ1FaES5AJ4AnkVoRLkAnwCfRWhEuQCgAKBFaES5AKEAoUVoRLkAogCiRWhEuQCjAKNFaES5AKQApEVoRLkApQClRWhEuQCmAKZFaES5AKcAp0VoRLkAqACoRWhEuQCpAKlFaES5AKoAqkVoRLkAqwCrRWhEuQCsAKxFaES5AK0ArUVoRLkArgCuRWhEuQCvAK9FaES5ALAAsEVoRLkAsQCxRWhEuQCyALJFaES5ALMAs0VoRLkAtAC0RWhEuQC1ALVFaES5ALYAtkVoRLkAtwC3RWhEuQC4ALhFaES5ALkAuUVoRLkAugC6RWhEuQC7ALtFaES5ALwAvEVoRLkAvQC9RWhEuQC+AL5FaES5AL8Av0VoRLkAwADARWhEuQDBAMFFaES5AMIAwkVoRLkAwwDDRWhEuQDEAMRFaES5AMUAxUVoRLkAxgDGRWhEuQDHAMdFaES5AMgAyEVoRLkAyQDJRWhEuQDKAMpFaES5AMsAy0VoRLkAzADMRWhEuQDNAM1FaES5AM4AzkVoRLkAzwDPRWhEuQDQANBFaES5ANEA0UVoRLkA0gDSRWhEuQDTANNFaES5ANQA1EVoRLkA1QDVRWhEuQDWANZFaES5ANcA10VoRLkA2ADYRWhEuQDZANlFaES5ANoA2kVoRLkA2wDbRWhEuQDcANxFaES5AN0A3UVoRLkA3gDeRWhEuQDfAN9FaES5AOAA4EVoRLkA4QDhRWhEuQDiAOJFaES5AOMA40VoRLkA5ADkRWhEuQDlAOVFaES5AOYA5kVoRLkA5wDnRWhEuQDoAOhFaES5AOkA6UVoRLkA6gDqRWhEuQDrAOtFaES5AOwA7EVoRLkA7QDtRWhEuQDuAO5FaES5AO8A70VoRLkA8ADwRWhEuQDxAPFFaES5APIA8kVoRLkA8wDzRWhEuQD0APRFaES5APUA9UVoRLkA9gD2RWhEuQD3APdFaES5APgA+EVoRLkA+QD5RWhEuQD6APpFaES5APsA+0VoRLkA/AD8RWhEuQD9AP1FaES5AP4A/kVoRLkA/wD/RWhEuQEAAQBFaES5AQEBAUVoRLkBAgECRWhEuQEDAQNFaES5AQQBBEVoRLkBBQEFRWhEuQEGAQZFaES5AQcBB0VoRLkBCAEIRWhEuQEJAQlFaES5AQoBCkVoRLkBCwELRWhEuQEMAQxFaES5AQ0BDUVoRLkBDgEORWhEuQEPAQ9FaES5ARABEEVoRLkBEQERRWhEuQESARJFaES5ARMBE0VoRLkBFAEURWhEuQEVARVFaES5ARYBFkVoRLkBFwEXRWhEuQEYARhFaES5ARkBGUVoRLkBGgEaRWhEuQEbARtFaES5ARwBHEVoRLkBHQEdRWhEuQEeAR5FaES5AR8BH0VoRLkBIAEgRWhEuQEhASFFaES5ASIBIkVoRLkBIwEjRWhEuQEkASRFaES5ASUBJUVoRLkBJgEmRWhEuQEnASdFaES5ASgBKEVoRLkBKQEpRWhEuQEqASpFaES5ASsBK0VoRLkBLAEsRWhEuQEtAS1FaES5AS4BLkVoRLkBLwEvRWhEuQEwATBFaES5ATEBMUVoRAD8/v0D/Qj9Df0S/Rf9HP0h/Sb9K/0w/TX9Ov0//UT9Sf1O/VP9WP1d/WL9Z/1s/XH9dv17/YD9hf2K/Y/9lP2Z/Z79o/2o/a39sv23/bz9wf3G/cv90P3V/dr93/3k/en97v3z/fj9/f4C/gf+DP4R/hb+G/4g/iX+Kv4v/jT+Of4+/kP+SP5N/lL+V/5c/mH+Zv5r/nD+df56/n/+hP6J/o7+k/6Y/p3+ov6n/qz+sf62/rv+wP7F/sr+z/7U/tn+3v7j/uj+7f7y/vf+/P8B/wb/C/8Q/xX/Gv8f/yT/Kf8u/zP/OP89/0L/R/9M/1H/Vv9b/2D/Zf9q/2//dP95/37/g/+I/43/kv+X/5z/of+m/6v/sP+1/7r/v//E/8n/zv/T/9j/3f/i/+f/7P/x//b/+wAAAAUACgAPABQAGQAeACMAKAAtADIANwA8AEEARgBLAFAAVQBaAF8AZABpAG4AcwB4AH0AggCHAIwAkQCWAJsAoAClAKoArwC0ALkAvgDDAMgAzQDSANcA3ADhAOYA6wDwAPUA+gD/AQQBCQEOARMBGAEdASIBJwEsATEBNgE7AUABRQFKAU8BVAFZAV4BYwFoAW0BcgF3AXwBgQGGAYsBkAGVAZoBnwGkAakBrgGzAbgBvQHCAccBzAHRAdYB2wHgAeUB6gHvAfQB+QH+AgMCCAINAhICFwIcAiECJgIrAjACNQI6Aj8CRAJJAk4CUwJYAl0CYgJnAmwCcQJ2AnsCgAKFAooCjwKUApkCngKjAqgCrQKyArcCvALBAsYCywLQAtUC2gLfAuQC6QLuAvMAAgBkAAACvAK8AAQACQBvQSQABwAGAJAAAwACASYACQAIAAIABQCkAAQAAQACAAAArgACAAEApAAIAAcBHAAJAAYAAgAFAKQABAADAAIAAACaAEYAAQAAAEZ2LzcYdgA/Fzz9Fzw/PP08AT8XPP0XPD88/TwxMLoACgAAAAUrFxEhESE3IREhEWQCWP2oMgH0/gwAArz9RDICWP2oAAACAJz/9gFDAj0AEAAdABpBBABGAAEAAABGdi83GHYAMTC6AB4AAAAFKzc0NzYzMhcWFRQHBiciJyYnNxE0NzYXMzIXFhcDI5wLFR8VFBUVFRQhEwkCKhULFCoLCQkCUyo0FBYVFRUVIBQLAQoTIUkBqwoLCwsLCQv+XwAAAQB9AcAA8AJ7ABEAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAEgAAAAUrEzQ3NxcHNhcWFxQHBiciJyY3fQo1FCkWEx4CFRcTIAoTCQH0Fh5TClMLFgoVIAoLAQoVFQAB/p7/OgAqAAAABwAaQQQARgABAAAARnYvNxh2ADEwugAIAAAABSsFNzMXBycHJ/6enDS8FaemKpycsRWSkioAAQC8/8wBLgIoAA8AGkEEAEYAAQAHAEZ2LzcYdgAxMLoAEAAHAAUrExYXFgcDFRQzJicmJxM0J8YoISABKgspFhICKR8CKBQWIB7+QB8VChUeFgG2KCsAAAEAfQGhAOUCZwAVABpBBABGAAEAAABGdi83GHYAMTC6ABYAAAAFKxM0NzYzMhcWFQYHBgcnNjc2NwYnJjd9CgsVFRQVChUWHhUUCwkMFRUTCQIeIRMVFRUVMyAiEgoUFgkWCxUKFgAAAQBe/8wBOAIoABAAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAEQAAAAUrNzQ3NjczBgcGFxQXIyYnJjdeNCpTKUkfKAlJKjUeKgvbXlNSSmBRXkl8iD9IST8AAAEAPv/MASQCKAAQABpBBABGAAEAAABGdi83GHYAMTC6ABEAAAAFKxc2NzY3NCczFhcWFxQHBgcjPkkgIAlJIDMqHgI0KlM1NEleVEiRiEhKR0tTU1Q+AAAGAGgAAAIyAfQADwAdACoANwBDAFIAGkEEAEYAAQAKAEZ2LzcYdgAxMLoAUwAKAAUrATQ3NjMyFxYHFAcGJycmNwcmNSY3Njc2FxYXJyYnFwYnJicmNzY3NjcGBxcUBwYnIicmNzQ3FhU3FhcUBwYHIyYnFhcnNjcWFxYHBicGByI3NjcBDwoVFSETCwEKNQ8aCwGSFQoKFBYVFSpIcioVPxcTFAsLCwoVNWc9NdAVFxMWExUKND+HFAsKChUqJld5ODQTFxUKCwELFBV9ICspKgG2FBUVFRcSFyhoJEQtEpIKFRUVEgILCxRpCwsKvAsBChULFBULIAlmFzQgCgsBChUVK3FyKpIKFRYUFAsdagoVuwkCChUXEyECFgo0MxYAAAH+AgG2ADQB9AAEABpBBABGAAEAAABGdi83GHYAMTC6AAUAAAAFKwE1IQch/gICMgr92AG2Pj4AAQA+/5gAxgBzABUAGkEEAEYAAQAHAEZ2LzcYdgAxMLoAFgAHAAUrNzQ3NjMyFxYVFAcGJyc2NzY1IicmN0kKFR8VFRUqKSoLHwsVIAoLATQWFBUVFRU1MzUBFRUUFRUKFxMAAAEAUwAAANAAcwAQABpBBABGAAEAAABGdi83GHYAMTC6ABEAAAAFKzc0NzYzMhcWBxQHBiciJyYnUwsVFBUVIAEUFxMhEwkCNBQWFRUWFBQWCwEKExcAAf8wAbYANAH0AAQAGkEEAEYAAQAAAEZ2LzcYdgAxMLoABQAAAAUrAzUhFSHQAQT+/AG2Pj4AAgA+AAABgQH0ABEAIwAaQQQARgABAAAARnYvNxh2ADEwugAkAAAABSs3NTY3NjcyFxYXBgcGByInJjUXFBcWMzI3Njc0JyYHIgcGFxU+CjU+STQgIAkKNDQ/PSsqPwoVFTUpJxcVCxQ9KzUBsSpyVFECU0tmaEo8AjQ0SQohHhUqMlU+NTYCST9dHwACAGj/9gFiAfQAJwA4ABpBBABGAAEAEwBGdi83GHYAMTC6ADkAEwAFKxM0NzYXMhcWFxQHBgcHFRUXFhcUBwc2NzYnNCcnJyYnNDc2NyYnJjcXFBcWNzY3Njc0JyYjIgcGB3MfIDM1Hh8LFQkWcl0JAgtdEg0LASkqHwkCKisTKCEgDEkKIBQXExICFAoLKhUSAgGMKh8gATQqPhUVExc+ChVzCRYKCwoKFRcSCSwpIBEOFRQVFQogFR8qARQWCwsVFAsVCxUgFCAAAQAqAAABjAH0ACkAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAKgAAAAUrNzQ3NjMyFxYXNjc2JzQnJiMiBycyNzYXMhcWBxQHBgcWFyMnIyMiJyY3KhQVFRUKFgpQLTUBCxUfUUEUCh8iJ0soNQE0MksfUzRdKhsNISAB5RQLFQoLChQqKykKCxUqUwsLATQrPSoqJxcfp7ELFBUAAAEAKv+NAYwB9ABBABpBBABGAAEAAABGdi83GHYAMTC6AEIAAAAFKzc0NzY3MhcXNjc2JzQnJiMGJyInNTMVMjc2NScmJyIHJzYzMhcWFQYHBgcWFxYXFAcGBxYXByMiJyYnIyMjIicmJyoUFCEKHyApFSABKSA0CxQLChVJU1QVChZyUws/SUgqKgspNEk+HzMCKiE9KygUFQkCCz0gCiofCxICPh4XEgIUIAsVFCAUIBULCwo+CiogHhUJAjVeFSogMysoHwsLHx8qIB4hEytSCwsgUgsUFQAAAgAq//YBqwH0ACIAMgAaQQQARgABAAAARnYvNxh2ADEwugAzAAAABSs3NDc2NyYnJjc0NxcGFRQXFhc2NxcGBxYXFgcUBwYnIicmJxcGFxY3Mjc2JzQnJicHBhcqFCA0NhMgARReFQsKFWBRSYBGKhUgASoqPjUpJwJJR0cLCTUfIQIKFgpTCwF9HyAoNSAfKh8mLRUpKhQWHwt1RzRqUh8pKx40KiABKR8/NAsKCwEfISgWHhYUaRUpAAABACr/wgF3AfQALAAaQQQARgABAAAARnYvNxh2ADEwugAtAAAABSsTNDcXBgcGFRQXFjcyNyY3NDc2MzIXFhUUBwYHFxYHBgcnMjc2JycGJyInJicqKWkqFRULFRQqNAsBFBUfFRUVHwspSQsLFCE+IRMUCilDEDU0JwIBWEhUHx81KSoUFgsBFSISIBQVFRUfFR8hE6cgHh4WPh8VH3MLATQzNQAAAQAq/60BdwH0AD4AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAPwAAAAUrNzQ3NjcmJyY3NDc2FzMXIyYHIgcGBxQXFhczFwYHBhUUFzMzNjc1Jjc0NzYXMhcWFRQHBgcXIycGJyMiJyYnKik0STYdIAEfKzOSCh8KAUozJwIVEhdJH1tLPwsfNB8VCgoVFx0VChUVFx00KjQVHx8pNScCkiopKQsWHiAfKh8gAVMLARUUIBQLCQI+FCoqKgoLFQsUCgEVFQsBFRUVEyEXEn1yCwEpKSsAAgA0AAABjAH0ACEALgAaQQQARgABAAAARnYvNxh2ADEwugAvAAAABSsTNDcXBgcUFxYXMjc2NyYnJjU0NzY3MhcWFxQHBgciJyY1NxQXFhc2JzQnBgcGBzQVFQkCIB8qICgfIDYdFRUTKyAfEg0/PVQ+ICrlCwoVIAEVIAkJAgEkIa8KVGhQQjwCHx80ICkqKjUoHwE0PFZ8VVECU1R9FCAUEg1MJyApCx8TLAAAAQAfAAABgQH0ABgAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAGQAAAAUrNzY3FwYHBgcUFxYzMjc2NxcGBwYnIicmNx9d0TR3TkoKCxMWHSwqKTUtJywnPko+H7Gknz5kWFM0CBgVCxUpSSISCwE+SikAAAEAaP/WAW0B9AA2ABpBBABGAAEAAABGdi83GHYAMTC6ADcAAAAFKxM0NzYXMhcWFRQHBiMiJyYnFjcyNzY1FDUiJyIHBhcUFxYXFhcWFxQHBgcnNjc2NTQnJyYnJjdoHyszNSkqIB8qFBUUCwsUIR0VCgs1HiABChQrKCAeAhULFEkgCRUfPioVHwoBjCofIAEqIDMgFBUKFCELCwoVFRUfCyAWHhcnHisqKicXKSAgCiAUIBQgFihUHzQqHwACAFMAAADbAWIAEAAhABpBBABGAAEACQBGdi83GHYAMTC6ACIACQAFKxM0NzYzMhcWFxYHBgciJyYnBzQ3NjMyFxYXFAcGJyInJidoCxMhFRQJAgsWEhceFgkCFQsVHxUVEgIUFxMhEwkCASQRGBUVExYgFAkCCxIi5hQWFRUUFiAUCwEKEyEAAfz9AbYANAH0AAQAGkEEAEYAAQAAAEZ2LzcYdgAxMLoABQAAAAUrATUhByH8/QM3CvzTAbY+PgACALwAAAH0AjIADwA3ABpBBABGAAEACQBGdi83GHYAMTC6ADgACQAFKzc0NzY3MhcXFAcGJyInJjcDNDc2NzIXFgcUBwYHBgcGFSY3NDc3Njc2JzQnJiMiBwYHFBcmJyY3+goKIBUVFRUXExYUCwE+NDM1PSs1ARUUKighFSECH14JDAsBFRUVNTMnAgoiEgsBNBYUCgsVKhUVCwEKFxMBgigrJwI0KT8gKSc2HiEfHwszKyhzCRYXEwoLFTQpKwwTFh4iHQABABUAAAHVAfQALAAaQQQARgABABAARnYvNxh2ADEwugAtABAABSsTNjc2MzMVIyIHFAcVFBcXFhcWBwYHBiciJyY3MxQXFhcyNzY3Nic0JycmNzWSBxgVH/DbFAsLC3IVCwsLCjU/SEsoNhcfHx42PSsgCQoKFIgLAQG2DhsVPgsKCxULFGgfFSAfPCwgATQ2UjUpHgIVFSoVFRIXkgsKKgACAD4AAAG2AfQAHgAqABpBBABGAAEACwBGdi83GHYAMTC6ACsACwAFKwEzBwMWFyYnJjc1BgcGIyInJjU0NzcXBwcXNzYnNzUDFjMyNzY3JwYVFBcBYlQLHwoLKSAfCh4hKCAgNCo/FVMVCnILCwEV0AoVFh4iEmgqCwH0Pv5+KQsKIBMWNCYYFUk/KUqHPh8fFdEVCwq8Pv6eFQoXE7xzKiYYAAIANP/MAj0B9AAQAFYAGkEEAEYAAQAmAEZ2LzcYdgAxMLoAVwAmAAUrNzYHFzI3Njc3JyYHIgcGBxUTMxcWBxQHMjc2Nzc3MwcDFBcUFyInJjc3BicmNwcWFwc1NCcGBwYHIicmNzQ3NhcyFxYXNjc2JzUmFSYnBgcnNhcyFzAXaB8fFQsKCQw+KQsVFhMJAvoLHwsBFRYUHwsKC1MLHwsUNR4gARUqFSABXiInPiorExMXIB8gARULHxQgIjEiEh8KCwkLIBRJIDMhPQqnAxgVCgkCNCoLAQoTFx8BDzUVCiAzCgsKiD4+/pMJIQsUHxYekgsLCwpeOWM0KiBxIAkJAiorSCgWIAEfFzIiHSgrKgsBCQILFT8gATQKAAACADT/jQGhAfQAEAAuABpBBABGAAEAGABGdi83GHYAMTC6AC8AGAAFKwEWBxYXFAcGBycyNzY1NCc3BwcGBxQXFxYXFgcUBycyNzYnNCcnJyY3Jjc3NxcHAYwLAQkCKjNAND4qKhU/vD4JAhWIFAsLATRoKSAgAQoVvAsBCgo/FFQLAfRPOC9EKhQeAlQUICk1ND4+vBMXIAlpFBUiEjUfKhUWHhUKFYgLCRUVvD4fHwAAAQAfAAAC2QH0AFEAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAUgAAAAUrEzUhByEHNyY3NhcyFxYHFAcGBxYXFwYHBiciJyYnMzM2NzY3NCcnBwcUFxYXJicmNzcFJzc2NzY1NCc0BwYHIyYnNTY3NjcyFxYHFAcGBzc3IR8Cugr+5xVyCwsWHhULCwEKCQwUCxUKICsoFRUVChUVMxUeAgsVnAoKCgsmIyABCv78Kj9KKCoKCydrCgkCLjAnGCAUIAEfFCt9Ff69AbY+PsZIIB8gARUVFBYUCRYUK0knLCABFRMhChUeIQsUKV1eFhQUCwoVFhQ+hz4qKio0KQsKDAIKPgkLSQwUEgIUFhQrKCk1SdsAAAEAKv/CAaEB9ABGABpBBABGAAEAHQBGdi83GHYAMTC6AEcAHQAFKwEGNyMGBwYHBhUUFxYXNhcyFxYVFAcGByc1FhczMjc2NzUmByIHBgcUFxYzMjcHBgciJyY3NDc2NyYnJjU0NzY3NzU3MxUHAYGGhgoVNFEXKgsLFC0cPSsqIBQqSQkMFRIXCQILClJAPQEfKilfPRQ8TEk+NQEfKTUrFBUgMTddC0kLAW2mmwsKCgsKFQoLCwkLAR8qNCAUIApJCwkCFRMhCwsBKihAIRMVFSoSAikrPSspJxcLFCAUFRUUCxUgPj5JAAH+Nv8G/+v/9gApABpBBABGAAEAAgBGdi83GHYAMTC6ACoAAgAFKwciJyYnNBc2FxYXFhcyNzY3NCcmByIHBhcVJicmJyY3NjcyFxYHFAcGJ7xeU0kUCgoLCj8vWD80KQsKFxMgHyALFBUJAgo0KSApICABNCtI+h8fPwsBCwsnFwkCFRUqCwoLARUVFCALFRIXFR8eAiogKTYoIAEAAf7cAfQAxgLkABgAGkEEAEYAAQACAEZ2LzcYdgAxMLoAGQACAAUrAyYnJic0NzYzMhcWFyMnJgciBwYHFRY3I/oUCwkCVFIrNUg9Xx9JdR02PTwCCwoqAfQKFRMXKz0/Pz10SV8BNDQgFQsBAAABACoAAAH0AfQAOwAaQQQARgABABYARnYvNxh2ADEwugA8ABYABSsBFAcGJyMUFxYXMjc2Nzc1MxUDFBcUFyYnJic1BgcGByInJicmJzQ3FjcyNzY3NCcmJwYHJzYXMhcWBxUBQzQrSD4fHyA9NT8pC1MqCxU0FR4CHjUoKyEoKCEUCxQiEz0rIhILEhciEkkqNCAzNQEBYjUeIAEgNCcCKTVInT4+/n4LFAsKChUUIDQnIhICHx41KTU8AgsBHxYeHwsJAgsVPyABNCsoCwAAAgA+/8wBoQH0ABAAQwAaQQQARgABABgARnYvNxh2ADEwugBEABgABSs3FjMyNzY3JicmByIHBhUUFyUXBCUUBwYHFxUUBwcUJyI3NCcHBiciJyY3NDc2MzIXFhc2NzYnNTAnIyIHJzYXMhcWF3MLCQsfEyELFAsUFRUVCwEZFf7HATkVLjA/CyoKCwEgPiISKhUfChUfIBUfKhQpFgsBChUgFEkgMyo0HgycFRUTLB8VCwEVFCoUFvAVxasZKzkvnBUKCx8KCgpIdCoLATQ1PSofFR8gKSkqIh0VChU/IAE0HhYAAQA0//YCKAH0AEcAGkEEAEYAAQAAAEZ2LzcYdgAxMLoASAAAAAUrNzQ3NjMyFxYVJicmJyIHBgcUFxYXMjc2NzY3Njc3NTMHFTIXFgcUBwYnIicmNTQ3FBcWFzI3Nic0JyYjIgcGBwYHBiciJyY3NCo1SCAUFQoLEg0/KicCFRMWHyofIBUfHyoKUwoVFQsBKik0KSAVFRUTFikgIAEKIBQgKSETKikrHjUfIAGSZz8/Kh80FAsJAiopPyETHwEqKT83JykWST4+STUsRlJANQEVHyo1HisTHwEgKikrHhUgKzJUKTUBNCo+AAACADQAAAHAAfQAIQAzABpBBABGAAEAAABGdi83GHYAMTC6ADQAAAAFKzc0NzY3MhcWBxU2Nzc3MwcDFBcUFyInJjc3BgcGIyInJjUXNTQnJiciBwYXFBcWNzI3Njc0NDQ0KSAgAR4CCgtTCiALFTUfIAEKHisoKysoKvAVChU1KSABChUVHx8fINA/NDwCKSszHycikj4+/ogLFBUKHxYUXj0hKj80PgoVKCESAikrSBUKFQsUFSoAAgAfAAAC5AH0AFcAYQAaQQQARgABAAEARnYvNxh2ADEwugBiAAEABSsXJzc2NzYnNCcUJyIHBjU1NDc2MzIXFhUUBwc3NyE1IRUhBzcGNzU0NzYzMhcWFxQHBgcHFwYHBhUUFxY3Mjc2NxcHIyInJjc0NzY3JwcHFRYzIicmNzcFATc0JyInIgcGFT4faDMhIAEKCyFcKipfHiAUFRU0cwr+vQLF/tIVPrGxFRUpHhcSAgoKCz5JKhUVFRcdCwoUCyAgKR81NQEVCiAVaAsKCzUUIAEK/vEBy1MKCgEgCRUAPj8fKiAzAQoBCzQVBRo+CyoVIBQgKUk05j4+vCoWIBUgHhUVCh8WChINHyoUIBUfIRMLAQoKCyofKjUeIRMfCxU/fR8VFRYTSYcBLjQKAQoVFR8AAAEANAAAAZYB9AAoABpBBABGAAEADABGdi83GHYAMTC6ACkADAAFKwEzBwMUFxYXJicmNzcHBiciJyY1NDc3FwcGBwYHBhUUFxYXMjc2Nzc1AUNTCh8KCwoyIiABCyoWCTUzPz8fSQsRGAkCFQsJFhUqNQkVAfQ+/pMLFCAKChUhEyoqCwE+NSlRgD4qChxMCQw1UhQWCQIqKx68PgAAAgA0AAAB6gH0AD0ATQAaQQQARgABAAkARnYvNxh2ADEwugBOAAkABSsBMwcHFhcVFAcGByInJjc0NzY3JicmNTQ3Njc3FwYHBhUUFzMWFxYjBgcGFRQXFjMyNzY3JicmNyY3Njc1NxM2NTU0JwYHBgcUFxQXNjcBllQLCgoLVEhKST5KAR8iJx0hFQoLFT4/Kx4VFTQLCgsBNh0qFRUfKjQnLB8LCwEKFBQrChUVCiAVEwEKFRQLAfQ+aQoqUz5KPAI0QDMVHyISChUgHwwTFxM+PisUHxUVCgsVFCAfHx8VFRUVFCAVKiImFCAeF0k+/sgUICkKAQoWEhcWFAsUFBYAAgAqAAABwAH0ACsANwAaQQQARgABAAAARnYvNxh2ADEwugA4AAAABSs3NDc2MzIXFhcjNCcmByIHBxc2NzY1NzUzFQMUFxYXJicmNzUGBwYnIicmNxcUFzMzNjcnBgcGFSo+Pz4pIB8LIAoWCRYUKVMcIhULUyoLChUzICsLHyoqKSsoNQE+Cx8qIhJUFAsV0D8+PyofSSETIAEKKoclJB8fnT4+/pMUFhQLChUgFCopFiABPz8zSQsUCxR9HSEgHwADACoAAAH+Aj0ALgA/AEsAGkEEAEYAAQAMAEZ2LzcYdgAxMLoATAAMAAUrATMVAxQXJicmNTcHFAcGIyInJjc0NzY3NzUGBwYHIicmNTQ3NhcyFxYVFgc3NzUFFBcWNzI3MjcmNyYHIgcGBxcHBhUUFzMyNzY3NwGrUykfMyAVClM0Kkk1HiABFBYfhxQWEhcUNSo/NTMVKSoLAVQK/twVCwoLFAogCwELChUfHgJpND8KIBUKFAsLAfQ+/ogoFgoVHxW8H0soKhUgHxUUFgo0UxQLCQIgKBYpNTUBKighWTkgXj5TCRcLAQogNwcgAR8nF9EUIAoLCgoUFh8AAAEANP/2AcAB9AAjABpBBABGAAEAAABGdi83GHYAMTC6ACQAAAAFKzc0NzY3Mjc1MwcDFBcWFyYnJic3BwYHIgcGFxQXFhcHJicmNzQqHypdaVMKIAsKCykgHgIVPiA0KBYgARQLKhU/FSAB2zUoHws/Uz7+nRMhFAsKIBMh5R8KCx8gHzQqKSoKNT1BMgACACoAAAITAhMANgBHABpBBABGAAEAAABGdi83GHYAMTC6AEgAAAAFKxM2MzYzMzI3JicmNTQ3NhcyFxYVFAcGJyMjIxQXFhcyNzY3NzczBwMUFyInJic3BgcGByInJic3FBcWNzY3NjU0BzQnBgcGByoKCgoBKh8qKhUVKiApKTQ/Pz9SNAsKKSk1Kj43JwsKUwofFDUTHgILHzUxN0ozNQmSCgwTHwsVCworFBICARkVCgsLHx8fKSAgATQpIDwsNQE1Hh4CICozsj4+/pMpIB8UIEkoIRQLSUBcaAwTDAIKHx8gDAIKAQsUFCEAAgA0/8wB9AH0AAwARAAaQQQARgABAB8ARnYvNxh2ADEwugBFAB8ABSslNic0ByYHIgcGFzY3ExQHFAcGBwcGBwYHFBcWFzI3Jjc0NzYXMhcWFRQHBgcWFxYzByYnJicHIicmNzQ3Njc3MzU3MxUBjCABCgsKKhUVCyghPgoKDya7KhUSAh8eKx8fCwEfID4gHioqKEoWExUgKgoqFRVJSjM1AR8iJ9EKCkmSFhQLAQsBHx8qFBYBJCAKCwoIFz8VHxQgKxMeAgsrEzYoIAEpICkVHyoVIRMVHwUaFSoLNEBIKSAiEkkVPj4AAgA0AAAB9AITAEAATwAaQQQARgABAAAARnYvNxh2ADEwugBQAAAABSs3NDc2NyYnJjc0NzYXFhcWFRQHBiMiJyYnIgcVFBcWFxcGBwYVFBcWFzI3Njc3NTMVAxQXIicmNzUGBwYnIicmNxMWMzI3Mjc0JyYHIgcGBzQfIT00FSABNEAzNh0qIB8fFBYqFAsKHxU0Hz01KgoJITY9PCwVUyogNR8fCh41Kyg2PTYCkhUfFhQLCQoLCgwdFhSnIB4hEx8VIBQ0KjUBFh4fCh8gFQsaDwoqDBMLCj4KICApFQoJAjQpSrw+Pv6TKSAfFR8qKCEgATQ1KQEPFQoVCwoLAQoLFAACAB8AAAIoAfQAIAAtABpBBABGAAEABgBGdi83GHYAMTC6AC4ABgAFKwEWFxYXFAcGIyInJjU0Nzc3FwcHBhcWMzI3Njc2NTQnNxczFQMVFhcmJyY3EzcBTRYKEgI+P1M8LCoVKhVTFT4VCgoVQCk1ExUKCpJJHwoVMyAgAR8KAfQWMzpNXkk/NSlJKz1pPhUppzUzKh8qND41Kh8+AD7+iB8UCwoVFhQBbT4AAQAqAAABjAH0ACoAGkEEAEYAAQAPAEZ2LzcYdgAxMLoAKwAPAAUrARQHFAcGBwYHBgcGBxQXFjMyNzY3FwYHBiciJyY3NDc2NzY3Mjc1NzMVBwGBCgplLSISHBgJAhUVHytIPQwKFiksMUozNQEUFSA0fQsJC0kLAW0WFAsKKAwLChMWHCMVChUfKRZpIRMLATRASCcXHwsoIQo/Pj5JAAIAKgAAAcAB9AARACwAGkEEAEYAAQASAEZ2LzcYdgAxMLoALQASAAUrNxYzMjc2NTQnJicHBgcGFxQXARQnBxcWFRQHBiMiJyY3NDc2Nzc3NTczFQcVfRUfP0g/FREtcyETIAEfAS4KSVMVP0ldSjM1ATQsPJIKC0kLXhUqKTQKIBEjNAsfIB4hEwEECwEVUyofSjMqPkBdISgiHCoKID4+SQsAAQAfAAABqwH0ADQAGkEEAEYAAQAOAEZ2LzcYdgAxMLoANQAOAAUrARU0ByMGBwcGBxQXFhcWFxYVFAcGIyInJic3FBcWNzI3NjU0JyYnJicmNTQ3Njc3NTczFQcBoQsKExcqPQEqHSEiEhU0NUhJPj8VHzU1MzUeKiATNSkWFSAeNUkKSQoBbQsBCwkCChUKCgsUCxYeFSA1KCo+P2gLNT41ARUVHyAUFRUKFRUUFRUUCxUgPj5JAAIAKgAAAcAB9AAOAD8AGkEEAEYAAQAdAEZ2LzcYdgAxMLoAQAAdAAUrJRYzNjc2NzU1BgcGBxQXExUUBxQnBwYHBhUUFxY3Mjc2JyYnJjU0NzYXMhcWBxQHBiMiJyYnNDc2Nzc1NzMVBwEZCwoqFRICJywUCwqdCwqIUzQqFSEoFycLEBAKFSorMyghIAE/PV9KMzwCNCdLnQpJCl4VCx8eKwoVCiAVHxUKAQQKCQILAR8VNCoqKBYhAgoLCQwUIBQ0ICABKiAzQCgqNDRUNTMnFyoqPmgqAAIAKgAAAeoB9AAhADMAGkEEAEYAAQAOAEZ2LzcYdgAxMLoANAAOAAUrATMVAxQXFhcmJyY3NwcWBxQHBiciJyYnNDc2Nzc2Nzc1NwEUFxYXMjc2JzQnNCcHBgcGFwGhSSoKCgs1FCABFZI1AR8gKT41JwIUFSD6CQsVC/69FQkLNR8gAQoVSRUVCwEB9D7+iAwTFAsLFCET8DRUPioVIAEqKT8pIB8LXQkCFRU+/okVCgkCFRYpDBMUIB8LHxcdAAEASQAAAnEC5AAlABpBBABGAAEAFgBGdi83GHYAMTC6ACYAFgAFKxMzJyYnNDc2MzIXFhcXBycmByIHBhcVFjMzFQMUFxYXIicmNxM3cxQUCQI/PSsgHiwo0BXQQTIVNDUBCgEVKgoKCzUeIAsfCwH0KhEOKz0/FRYenQp9IAE0Kx4VCj7+iAwTFAsfFRUBbT4AAv6eAfQASQLuABAAMwAaQQQARgABAA4ARnYvNxh2ADEwugA0AA4ABSsDNDc2NzIXFhcUBwYHIicmJwcnJicmIyIHJzY3MhcWFxc2NzYzMhcWFwcmJyYHIgcGBxcjKgsKHxULEwEUCRcgCQkCKVQeFhUUHiEfJSQVFBYUKgoqICkVHyISCxEOCxQgHiAKNB8CRxULEgIUChYgCQoBCwkgU2geDBULSQkCFQsUPzQfKh8WHgsJAgsBHyA0PgADAB//1gGWAfQAEAA/AEYAGkEEAEYAAQASAEZ2LzcYdgAxMLoARwASAAUrNxYzMjc2NyYnJiciBwYXFBclBgcGBxYXIyInJwYjIicmNTQ3NjMyFxYXNzA3Nzc2NTQnIiciByc2MzIXFhcUByc1NzMHByNoCgshExcTEwwUIQsUCwEKAQ8KFRUqIicfCgs0Kj4gKSoVFR8fIBw3HwsKKhULCgtdSSBJVCEoJwIfSQpUCwpJkhUKCxUTFgoLFQseCwpJFAsgHzhvC5IVKTUfIRMVFRYzHwsKKhQVCgsLKlMVNDMrIB6SST4+SQABAB8AAAJHAfQAOQAaQQQARgABABMARnYvNxh2ADEwugA6ABMABSsBNzU3MwcDFRYzJicmJzcUJyMjJxQHBiMiJyYnNxcWNzI3NjU0JyYnJgcGByc3NhcyFxYXMzMyNzY3Ad8LClMKHwoKMxUeAgsLKRUVNCo+Kio1MxVJIRNAKCoVCgsKKiAeFSoVHycsIAoKCiEeFQoBJClpPj7+fh8VChUUIH0MAhU/NCo1KV4faCECHxUqEyESAgoUCx9eFQsBKSA+CgoWAAMAFQAAAhMCCQApADsAWwAaQQQARgABACYARnYvNxh2ADEwugBcACYABSsBJwYHJzI3MjcmJyYnNDc2FzIXFhcUBwYHFzc3MwcDFBcUFyInJic1NycnFhcyNzY3NjcnNAcjIgcGFxUHNxYXFjMyNzYnNTQnIgcGByc2NzIXFhUUBwYjIicmJwEZKSKFKjYeIBQVCxICKSszKygeAiAeFogVClMKHwoVNR4eAguIaAkMCzMeFgsKCgsUKykoCZwKHyoqKiAeIAEKFBYJDB8eKyAeFR8gMz80NR4BBCALH0kKCwoVFBYoISABHykrFSkeDFPbPj7+fgsKFQofFBYfSVNpCQIVFAsLFQoMAh8VFRTbFSkWFSAUIAoKAQsJFj4eAiAUIDUeKh8gNAADACoAAAIoAfQADwAcAD0AGkEEAEYAAQAZAEZ2LzcYdgAxMLoAPgAZAAUrNxY3Mjc2NycmByIHBhcUFwEzFQMGFxciJyYnEzcHFhcWFRQHBgciJyYnNDc2NzIXFhc2JyYjIgcnMjcWMTN9CwogHh8VFBcJEysgAQoBYkkfCwsVIB8nAh8K5TYdKj88VTQgJwIpKjQhEyETFRULCigWHw0xCwqxCwEVEysqCwEfIRMWFAFDPv6ICwkqKh8VAVg+ChU0Px9RQTwCKR8/KikgCh8WKT9TFRU/CgoAAAMAKgAAAigB9AAPABwAPQAaQQQARgABABkARnYvNxh2ADEwugA+ABkABSs3FjcyNzY3JyYHIgcGFxQXATMVAwYXFyInJicTNwcWFxYVFAcGByInJic0NzY3MhcWFzYnJiMiBycyNxYxM30LCiAeHxUUFwkTKyABCgFiSR8LCxUgHycCHwrlNh0qPzxVNCAnAikqNCETIRMVFQsKKBYfDTELCrELARUTKyoLAR8hExYUAUM+/ogLCSoqHxUBWD4KFTQ/H1FBPAIpHz8qKSAKHxYpP1MVFT8KCgAAAQA0AAAB1QH0AD4AGkEEAEYAAQANAEZ2LzcYdgAxMLoAPwANAAUrATMHAwYXFhcmJyY3NwYHBgcjJicmNzQ3Njc3JicmNTQ3Njc3FwcGBwYVFBcWNzcXBwYHBhUUFxY3Mjc2Nzc3AYFUCx8LCwoLNRQgAQocLScsFSsoNQsKChY+JhgVFQkWSTQKKhUVCwsUKh9zFAsVCwsUPUA2KAoKAfQ+/ogLFBQLCxQWFDQcIxMMCzQ1KRQVFQoVFBYVChUVExc+NAogHxUVCgsMAgo+KgoVFRUSDQwCNDZHpz4ABAAf/+ECpQIeACgANgBFAFQAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAVQAAAAUrNzQ3NjMyFxYXNyYnJjU0NzYzMhcWFxQHBgcWFwc0JyYnBgcGIyInJjUXFTMyNzY3JicjIgcGFzcUFxYzNjc0JyYnIgcGFSUnMwcjAxUWFyYnJjcTIx8VFR8qHykgH0kfKiofNDU0PAIfID5AEz4VCx8gHiAUICkqSQsgFB8VCxQgIAkVCnMVIB4pCxUJFioUFQEPKuUKVB8KCykgHwoVCtAgHxUVCiAqCioqNDUeKjQ0KjYyNT5KfAo1MzUeIAkVKTUUKQsLCxQLCgsUFdAhExVHLBYTCQIVICk/Pj7+iB8UCwogExYBYwADABUAAAIJAfQAFwAiACsAGkEEAEYAAQACAEZ2LzcYdgAxMLoALAACAAUrNzQ3IzchFSMDFhcmJyY3NQYHBiMiJyY1FwYXFjMyNzcnBhU3FxQ3NiM3Iwc+P2gKAepeHwsKKSAfCh8gKCAfNSpUCwsKFRMhP2gqNHILCwEVkgrlSoc+Pv6INQkKIBMWPyoVFT8/KRUgFBULKrtzNNHRARYLxhUAAAIAHwAAAgkB9AAlADEAGkEEAEYAAQANAEZ2LzcYdgAxMLoAMgANAAUrATMVAxQXFDMmJyY3NwcGBwYnIicmNzQ3Njc3NicnNxcWBzYXNzUBFjcyNzY3BgcGFxUBtlMqCwomIx8KC3MKNDY9KhUgAR8fNVMKFBVeFAoUZRgL/r0LCRYfEww2EyABAfQ+/n4UCxUKFRUfxhVINTUBFRYeIB8oDB9QOB8fPj02CwFpPv6TCwEfHjYWFBYUFQAAAgAq/6IBjAH0AA4ARgAaQQQARgABABgARnYvNxh2ADEwugBHABgABSs3FhcyNyYnJiMiBwYVFBcTFRQHIgcHNgcVFhcWFRQHBgcXBycGJyInJic0NzY3MhcWFzY3Nic0JycmJyY1NDc2Nzc1NzMVB3MKCh5AFRQVCxQLFQv6CwkhSGlpRiwqHyApPh8/KSo1KScCFB4rFh8gKCAKCwEUSRwjFQsYHF4KSQo+EgIpHwsVFQsUFQsBQxQKCwsfKjQLHx8fICAeKhVoFWggDCkpNR8gEgIfFjMLHxcTCxQVCRYVCgsUDBQfKj4+NQABADT/9gI9AfQAPQAaQQQARgABABsARnYvNxh2ADEwugA+ABsABSsBMxUHFhcWFRQHBgcnNjc2JzQnJiMiBwYHBwYnJzY3NCcmJyIHBgcUFxYXByYnJjU0NzY3MhcWBzY3Njc3NwHKSQoUCxU0M0pJXzM1AQsKFRUUHwsfKwo+FAsVCgo1HycCHxUpFCk1Kio0PikgIAEgHx8gCgoB9D5UCio0KkozPBcqIDM1PhINFQsKFR81ARUmIhYKEgI0J0sqHyoVFAo+SjRSNTwCKSA0KhUfC0k+AAABADQAAAHqAfQAOAAaQQQARgABAAoARnYvNxh2ADEwugA5AAoABSsBFhUUBwYHFhcWBxQHBiMiJyYnJjc0NzcUFxY3Mjc2NSYnJgcjJzY3NicyJxQnJicGByc2FzIXFhcB1RUqHkApFiABPz1AKCsoITUBFRUpKjQpNSoLFSAUKRVQQj0JCwsLCRYiEkkrMyAzIQkBoSoVIB4UFh8fIB8rKCofHkBpXQsUFXtgXwEqIB8iEhULPwofHyoLAQsJAgsVPyABNBYJAAIAH/+NAhMB9AA7AEoAGkEEAEYAAQATAEZ2LzcYdgAxMLoASwATAAUrATMHAxQXFBcmJyYnNyIHFhcWFRQHBgcUFxYHJicGIyInJjc0NzY3FhcWFzY3Njc0JyYHJxYnNzc2FzU3ARQXFhcyNyYnJiMiBwYXAcBTCh8KCiYiHgIVVGc+HyoVIR0fICsJKyg1IDQ1AR8fFiEoIB4UCwkCKjY9FFFRFD9QoAr+ngoTFyofCxQVFRQWCwEB9D7+iAwTFQoKFR4h5R8VHyofHyAhEwwySh8uZBU0NSkfFR4CCx8gMwoVExcgFCABFRQeNBULATU+/okVCgkCFSAKFQsWCQACAB8AAAJxAf4AMAA/ABpBBABGAAEAEABGdi83GHYAMTC6AEAAEAAFKwE3MwcjAxQXFhcmJyY3NwcnNjciJwYHJzAXMzI3JicmNzQ3NjcyFxYHFAcGBxYXNyMHFRc3Njc3NCc0ByIHBgcBjArbClQfCgoLMyAgAQrbKRzTPGA/cioVHys+KhULASkzNSo0NQEpFjM0UxU00BRUEg0VCwo2KCcCAbY+Pv6IDBMUCwoVFhQ0cz8TYCkgCUgKHxUVIhwpKycCNDUoHyAhExUV5l4VFR8UFioKCwsBHx8qAAAB/rMB9P/hAtkAEAAaQQQARgABAAUARnYvNxh2ADEwugARAAUABSsDJyYnJiMiByc2FzIXFhcXIz5UHhYVFR8fHygrDBMTF5IfAfRoHgwVCz8UChUJFrEAAQAqAAAB/gH0AC0AGkEEAEYAAQAPAEZ2LzcYdgAxMLoALgAPAAUrATMHAxYXIicmNTcGBwYjIicmNzQ3NjcHJzI3MgcyFxcmBwYVFBcWNzI3Njc3NwGrUwofCxQhKCoLIB8pKhQ1NQEVCiB+FJGdDAIKAQo1PkgKDBMrPT4LCwoB9D7+kzUUHxUVSSoVFT81HhUVFRUVUyoLCj8LNDUpFhQLATQ0Kqc+AAABAEkAAAC8AfQADQAaQQQARgABAAcARnYvNxh2ADEwugAOAAcABSsTMxUDFBcWFyInJjcTN3NJKgoKCykgIAEfCwH0Pv5+ARQUCxUhEwFtPgAAAf7IAAAAvALkACYAGkEEAEYAAQAKAEZ2LzcYdgAxMLoAJwAKAAUrEycnJgciBwYHFBcwFyMnJjc0NzYzMhcWFxYXMxUDFBciJyY3Ezczh10VQAkrUlECCgopFQsBU1M0FCsmNzM2FSofNR4gCx8LFAH0aAs1ATQ+IAEKCioVCio+PyAdNjNKPv6IKBYfFRUBbT4AAAL+swH0ABUC7gAQACEAGkEEAEYAAQAFAEZ2LzcYdgAxMLoAIgAFAAUrAycmJyYjIgcnNjcyFxYXFyMnNDc2MzIXFhUUBwYjIicmNz5UHhYVFR8fHyQvDBMWFJIfKgoVHxUVFRUVFSETCwEB9GgeDBULSQkCFQsUvLwUFRUVFRQVFRUVFxMAAf7x/wYAh//2ACcAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAKAAAAAUrBTQ3NhcyFxYXFhcjJicmJyYjIgcGFRUzMjc2JzIXFhUUBwYjIicmN/7xKik/HzQpKzwhFDYeKSAgFCgrKhUqFRQUHx8VHx81KSAoCZJAKCoKIB80SDVLHSAKFSofIBQfIB4UCxUoFhUfHyoAAAEASQAAA4oC5AAjABpBBABGAAEAAgBGdi83GHYAMTC6ACQAAgAFKxMmJyY3NDc2FzIXFhcjJiUiBwYHNgcwFzMVAxQXFyInJjcTN3MWCgsBaGA8iZuQiR/k/rw2PTwCAgIKICoKIDUfIAEfCwH0FhQLCSo/SgE/PXSlAjQ0Kio1Cj7+iAwTHx8WFAFtPgAC/3kAAAEEAu4AEAA4ABpBBABGAAEAEwBGdi83GHYAMTC6ADkAEwAFKxM0NzYzMhcWFxQHBiMiJyY1BzMnJiciBwYHFBcXIycmNzQ3NDc3Njc2FzIXFhczFQMUFyInJjUTN4cVFRUgChICFAogFRUVFBQUPhYhKCcCChUfKgsBCgpeCQwLCiEoIB4gKhUqHxUfCwKwEhcVFRQVFBYVFRUVvB9mAh8fHwEUFSoVHwsKEwFJCQILAUk2Zj7+fiAUFRUUAXg+AAAB/3kAAAFDAtkAOAAaQQQARgABAAoARnYvNxh2ADEwugA5AAoABSsTMyYnJiciBwYHFBcXIycmNzQ3NhcyFxYXNjc2MzIXFhcHJicmByIHBgcUFxYXMxUDFBciJyY1EzdzFCkgEyEUICcCChUfKgsBNDUoChYVHwspIB4gHyISCwkLFwkgKDMCCwoVCyoVKh8VHwsB9D4gKAEfHx8BFBUqFR8gMzUBFRUpKhQVHxYeCwkCCwEfHxUUFhQLPv5+IBQVFRQBeD4AAAL/eQAAAUMC2QAQAEoAGkEEAEYAAQATAEZ2LzcYdgAxMLoASwATAAUrEzQ3NhcyFxYVFAcGIyInJjUHMyYnJiciBwYXJhcXIyYnJjc0NzYXMhcWFzY3NjMyFxYXByYnJgciBwYHFBcWFzMVAxQXIicmNRM3xhUMExUKFRULFBQLFVMUKSATIRMrIAEBARUgFAsVCzQ1KAoWFR8LKSAeIB8iEgsJCxcJICgzAgsKFQsqFSofFR8LAj0VFQsBChUVFQoVFQoVST4gKAEfIB4eMxUUFiAUIDM1ARUVKSoUFR8WHgsJAgsBHx8VFBYUCz7+fiAUFRUUAXg+AAABAEkAAAJHAuQAIwAaQQQARgABAAAARnYvNxh2ADEwugAkAAAABSs3EzczJicmJzQ3NjMyFxcjJyYHIgcGBxQXFDczFQMUFyInJjdJHwsUDhsJAlRSNSlKph9TaSkqSTwCCgsVIBUqHykKUwFjPgcYExcrPT8/sUlfATQ0IAsKDAI+/p01Hh8VHwAB/kD/BgAA/8wAHgAaQQQARgABAAAARnYvNxh2ADEwugAfAAAABSsFNxYXFjMyNzY1NSciBwYHJzYXMhcWFRQHBiciJyYn/kAfIT0/NDQpKgofIBQLNDYyNR4qNCtIVEhKM4cKIRMVFRUfFQoVChU/IAEfFR81HyABHyA0AAAB/3kAAAC8AtkAJgAaQQQARgABAAoARnYvNxh2ADEwugAnAAoABSsTMycmJyIHBgc2BxcjJicmNzU3NzY3NhcyFxYXMxUDFBciJyY1EzdzFBQ+FiEoJwICAhUgFAsVCwpoCQwLCiEoIB4gKhUqHxUfCwH0H2YCHx8fHzQVFBYgFB8KSQkCCwFJNmY+/n4gFBUVFAF4PgAB/0T/Ov+3/7cAEAAaQQQARgABAAAARnYvNxh2ADEwugARAAAABSsHNDc2MzIXFgcUBwYjIicmJ7wLFR8VFQsBChUVIRMJAocRGBUVFxIWFBUVExcAAAIASQAAAoYC7gAkADUAGkEEAEYAAQAAAEZ2LzcYdgAxMLoANgAAAAUrNxM3MyYnJic0NzYzMhcWFyMnJiciBwYHFBcUNzMVAxQXIicmNwE0NzYzMhcWFRQHBiMiJyY1SR8LFA4bCQJUUjUqU0tcIDSQKypJPAIKCxUgFSofKQoBwBUKHxUVFRUVFSAJFVMBYz4HGBMXKz0/Pz9yKnsCNDQgCwoMAj7+nTUeHxUfAl0SFxUVFRQVFRUVFRUAAf6zAfQASQLuACIAGkEEAEYAAQAFAEZ2LzcYdgAxMLoAIwAFAAUrAycmJyYjIgcnNjcyFxYXFzY3NjMyFxYXByYnJgciBwYHFyM+VB4WFRUfHx8kLwwTFhQqCx4fKhUfIAoLCQsXCSETIAk0HwH0aB4MFQtJCQIVCxQ/NR4qHxUfCwkCCwEfIDQ+AAABADQAAAIoAfQAMAAaQQQARgABAA8ARnYvNxh2ADEwugAxAA8ABSsBMwcDFBcWFyYnJjc3BxYXFhUUBwYHIicmNTQ3NwYVFBcWNzI3Nic0JyYnJzUzNzc1AdVTCiALCwoyIiABFZwoFhUqJjdKMz8VKhUfKygfICALCxQgChXaCwH0Pv6TCRYgCgoVIRPbHwoqHzUoIRICPkpdNR4VNTNAKDUBFBUgIBQSAjQVKj8+AAIAPgAAAroBjAAtAD4AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAPwAAAAUrEzUmNzYXFQYXFjcyNzYnNCcmJyc1NjclFQcWFxYHFAcGIyInJicGBwYjIicmJwUWFxYXMjc2NTQnJicHFhcXPgsWCxQLKh81IB4hAhQNHRUJDAHA0CMbIAEpICkgHyETFh4gHkA9MwIBOQoLExcgHhUVFCp+IAoVAS4qCwoLAR9VXF4KFSApFBYNEioUCQJJPx8tMSopNR4qFRYTIAkVXmVrsRQLCQIgEysVHx8gIBQgUwAFACoAAAOqAfQADwAwAEAATgBvABpBBABGAAEADwBGdi83GHYAMTC6AHAADwAFKzcWNzI3NjcnJgciBwYXFBcTFhcWFRQHBgciJyYnNDc2NzIXFhc2JyYjIgcnMjcWMTMBFjcyNzY3JyYHIgcGBxQXATMVAxQXFBciJyY3EzUHFhcWBxQHBgciJyY1NDc2NzIXFhc2JyYjIgcnMjcWNzN9CwogHh8VFBcJEysgAQp9Nh0qPzxVNCAnAikqNCETIRMVFQsKKBYfDTELCgEECwofICISFRYJIB8nAhQBWFQqChUhKCABH9s1HyABND5UNR4qKik0Fh8hExUVCxUgHh8VKQsFD7ELARUTKyoLAR8hExYUATkVND8fUUE8AikfPyopIAofFik/UxUVPwoK/scLARUVKSoLAR8fFRQWAUM+/ogLCRUVKiAUAVg+ChU0QR1SQDwCKSA+KikgCh8WKT9TFRU/CgsBAAAGAEn/BgOKAu4AQQBSAH0AmACpALoAGkEEAEYAAQBeAEZ2LzcYdgAxMLoAuwBeAAUrJTQ3NhcyFxYXNDc1NzczBwc2NzYXMhcWFxQHBicmJyY1FzMyNzYnNCcmIyYHBgcHFBcUFycmNyYnNwYHBiciJyYnFxQXFjcyNzYnNCcmByIHBhUTIicmJzQXNgcWFxYzMjc2NzQnJgciBwYXFBcmJyY3NDc2NzIXFgcUBwYnEyYnJjU0NzYXMhcWFwcmJyYHIgcGBxQXFhcjBTQ3NjMyFxYVFAcGIyInJjUHNDc2MzIXFhUUBwYHIicmNQFNNDVIFRUUFgoLClMKChQVHyAhKCcCKSs+ERgVFRU1HiABCgoWHyk1CgoKFV4LAQkCCyspKhQ1Hh4CNAsLCig1NQEKCwo8LCqdYEdKFAsMAhYzP1M9NSsKCxcTIB4gAQoXEwsBKiciKCEgATQrUn0gChU/SycgHygMCwkLCxUpSTQLFQsUKf3NFRUVFRQVFRQVFRUVHxUVFBUVFRUUFhIXFds9QDUMHx5ACgEVkj4+iCAKFQtJPEE8LDUBCSsqFRUfKzMWExUKKSofaBYUFQofCwoJDEk2EyABNDNKPxQLCwEpKx4XKCAMKTU+/mofID4MAgwMIRMVFRUqCgsLARUWExYKCxUVFBQgHgIqICk2KCABAu4VHyApISg1AR8VHwsJAgsBKh8fChUWFNASFxUVFRQVFRUVFRXwFRUVFRUVIAoSAhQKIAAEAEn/9gKlAfQAEAAhAEMAUAAaQQQARgABAAkARnYvNxh2ADEwugBRAAkABSsTNDc2MzIXFhUUBwYjIicmNQc0NzYzMhcWFRQHBgciJyY1NzQ3FwYXFBcWMzI3NjcmJyY3NDc2MzIXFhcUBwYHIicmNzcUFxYXNjU0JwYHBhVoFRUVFRQVFRQVFRUVHxUVFBUVFRUUFhIXFfofFQsBHyApIB4qFTYTIAEUIB8pIBQLPj5UPiA1AeUVChUVFRQLFQEkEhcVFRUUFRUVFRUV8BUVFRUVFSAKEgIUCiDwI60KZlZfPT8gHz4WMyspNB8qPzNfcVVRAlNWexQgFBINSSogKQogFSoAAwA0AAACPQH0AA0AIgA3ABpBBABGAAEADgBGdi83GHYAMTC6ADgADgAFKwEzFQMSAxYXIicmJxM3BwYHBgciJyY1NDc2NzY3MhcWFRQHJwYXFBcWFzI3Njc2NzQnJiMiBwYHAfRJHwoKCQsoIB4CIAqSCj8nQTUeKgoLKjRJNR4qC+UgAR8UFig1ChYSAhQVFTYoChUB9D7+fgEu/r0SDRUeFgFtPuU1PigBKSo0LCc3Jz4LNCo0HjVJKykhExICKRUKKCwgFBUqFAsAAQAqACoBlgH0AC4AGkEEAEYAAQANAEZ2LzcYdgAxMLoALwANAAUrARQHBicjFBcWFzI3NjcHBgcGByInJicmJzQ3FjcyNzY3NCcmJwYHJzYXMhcWBxUBQzQrSD4fHyA9NT8pFR41KCshKCghFAsUIhM9KyISCxIXIhJJKjQgMzUBAWI1HiABIDQnAik1SJInIhICHx41KTU8AgsBHxYeHwsJAgsVPyABNCsoCwAAAQDl/4MBWP/2AA8AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAEAAAAAUrFzQ3NjMyFxcUBwYnIicmJ+ULFBUVFRUVFxMWEwkCSRQWFRUqFRULAQoTFwAAAf7S/7cANADwAAQAGkEEAEYAAQAAAEZ2LzcYdgAxMLoABQAAAAUrBSUHBSf+0gFiCv7cNAr6VOU/AAEAHwAAAkcB9AA5ABpBBABGAAEAEwBGdi83GHYAMTC6ADoAEwAFKwE3NTczBwMVFjMmJyYnNxQnIyMnFAcGIyInJic3FxY3Mjc2NTQnJicmBwYHJzc2FzIXFhczMzI3NjcB3wsKUwofCgozFR4CCwspFRU0Kj4qKjUzFUkhE0AoKhUKCwoqIB4VKhUfJywgCgoKIR4VCgEkKWk+Pv5+HxUKFRQgfQwCFT80KjUpXh9oIQIfFSoTIRICChQLH14VCwEpID4KChYAAQA+AAACkAH0AEEAGkEEAEYAAQAbAEZ2LzcYdgAxMLoAQgAbAAUrATMVBzY3NjMyFxYXFAcGJyMnNBczMjc2NTQnJiMGBwYVFBcmJyYnNQYHBgciJyYnNDc3FwcHBhUUFxYzMjc2Nzc3AWJJFSIdHx8qKicCKSs+HxULFTUeFQsLCkc1KhU2Ex4CFCASIik0MwI1FEkKKhUVCgsqNCcXCwoB9D68IhIVSTxBNSkgAVMBCyofNBQLFQo0KkkpIBYUHgsqKhUSAkk8LEiTPh8fkkoUIBQVNChViD4AAAMASf+NAqUB9AAQACEAZAAaQQQARgABAAkARnYvNxh2ADEwugBlAAkABSsTNDc2MzIXFhUUBwYjIicmNQc0NzYzMhcWFRQHBgciJyY1NzQ3NhcyFxYXNjc2NTQnJiMjJzU0FzMyNzYnNCcmJyIHJzYzMhcWBwYHBgcWFxYXFAcGBxYXByMiJyYnIwcjIicmNWgVFRUVFBUVFBUVFRUfFRUUFRUVFRQWEhcV7xUUIBYUFxMjGxUfKikgFQsKSVNLAgoTF2ZVCzVTPCw1AQszNT49IScCKSE9KikVCgoLCjQqCioVFRUBJBIXFRUVFBUVFRUVFfAVFRUVFRUgChICFAogCh4XEwkKCxUMFBMWHxUVFT4BCyogHgsKCQI1XhUqIDMqKSAKCiAfKiAeIRMqUwsLHlQKFRUUAAMASf/2A74C5AAQACEAfgAaQQQARgABAAkARnYvNxh2ADEwugB/AAkABSsTNDc2MzIXFhUUBwYjIicmNQc0NzYzMhcWFRQHBgciJyY1ARYXFjcyNzYnJicmByMnNjc2JxYnMCcmJwYHJzYXMhcWFxYHFAcGBxYXFgcUBwYjIicmJyY3NTY3Njc2NzYzMhcWFxczBwMUFyInJicTNTMmJycmByIHBgcGBwYHaBUVFRUUFRUUFRUVFR8VFRQVFRUVFBYSFxUBLgsfKTQqKjUBCx8VFSkVUEI1AQEBCgoWIhJJKzMgMx4CIAEqHkApFiABPkk0KyknIjUBCgs0PxEtVDQgKSY3Xh8KHxUqHx4CKhUoLB81FChVTBwkECkLASQSFxUVFRQVFRUVFRXwFRUVFRUVIAoSAhQKIAEkdEhfASogHyETFQs/Ch8gKSk0CgkCCxU/IAE0FAsrFCAeFBYfHyAfKikqHx5AaV0qHzRwQREjPyAdNn0+/ogoFh8UFgFtPjouCzUBNEEjKRofSQAABgBJ//YDNwLkABAAIQA1AEIATgBnABpBBABGAAEACQBGdi83GHYAMTC6AGgACQAFKxM0NzYzMhcWFRQHBiMiJyY1BzQ3NjMyFxYVFAcGByInJjUlJjc0NzYzMzIXFhcWBxQHBicmJxMiBwcXNjc2NzQnNCcDMjc2NycGBwYVFzMDJicmJzQ3NjMyFxYXIycmByIHBgcVFjcjaBUVFRUUFRUUFRUVFR8VFRQVFRUVFBYSFxUBLjULPz5UFCAfDRIqCklAXSgr0BMhNFMrChICFCCRFBUiElMiEhUVKj8UCwkCVFMqNUg9Xx9UaR42PTwCCwoqASQSFxUVFRQVFRUVFRXwFRUVFRUVIAoSAhQKIB81U2c/PxUNHSlJZ0BKAQoqATkLNJEpKiYtFAsJAv7SChYeki0mKiopAZYKFRMXKz0/Pz10SV8BNDQgFQsBAAQASf/2A5UB9AAQACEAUQBxABpBBABGAAEACQBGdi83GHYAMTC6AHIACQAFKxM0NzYzMhcWFRQHBiMiJyY1BzQ3NjMyFxYVFAcGByInJjUBMxUDFRYXIicmNzcHBicmByc3Njc2JzUjIgcGBwYnIic3Njc2NzIXFhUUBwc3NzcXNjc2FzIXFhcUBwYnJicmNRczMjc2JzQnJiMmBwYXN2gVFRUVFBUVFBUVFRUfFRUUFRUVFRQWEhcVAj1JHwkLKCEgAQv6CwoLCgteNCAgARULMx4hCxQKAQsiPC8PIBQVFTRzFAs+FRUgFCsoHgIqKzMVFBUVFCspIAEKCxUfNDUBCgEkEhcVFRUUFRUVFRUV8BUVFRUVFSAKEgIUCiABwD7+iB8SDRUWE0mHCwELAT41NCkrHhUVFAsMAgpJCx8SAhQVICAoXknbPsYgChULSTxBPCw1AQspKhUVHyszFhMVCikrHn0AAAIAH/+NAbYBgQAuAD0AGkEEAEYAAQALAEZ2LzcYdgAxMLoAPgALAAUrASIHFhcWFRQHBgcUFxYHJicGIyInJjc0NzY3FhcWFzY3Njc0JyYHJxYnNzc2FwcFFBcWFzI3JicmIyIHBhcBq1RnPh8qFSEdHyArCSsoNSA0NQEfHxYhKCAeFAsJAio2PRRRURQ/UKAL/rMKExcqHwsUFRUUFgsBAUMfFR8qHx8gIRMMMkofLmQVNDUpHxUeAgsfIDMKFRMXIBQgARUUHjQVCwE+xhUKCQIVIAoVCxYJAAADACr/zAHVAfQACgAdAFYAGkEEAEYAAQAkAEZ2LzcYdgAxMLoAVwAkAAUrATMyNzcHBicmJzcFFDMUFzA3Njc3JicmByIHBhUVARYXFgcUBzI3NwcGJyYnBgcWFwc1NCcGBwYHIicmNzQ3NhcyFxYXNjc2NTQnNSYnBgcnNhcyFzIXAXcKFhQqCyAeFQoK/ucKFQoSDjQLFBcJFhMVAQQTFwsBFRYUKgsgHhQLClQiJz8fKxMaECofIAEUFh8UICInJhgVCwkLKxQ+IDMgMwsKAQ8KFUkLCwoVC2gVCgsKCQI0FhQLAQoVFR8BDxwZFQogMwoVSQsLCgsVSTljNCoibyAJCQIqK0gnFyABHxcyHiEoKxQWCgkCCxU/IAE0CgADACoAAAJnAgkANQBHAFgAGkEEAEYAAQABAEZ2LzcYdgAxMLoAWQABAAUrNyczNhcmJyY3NDc2FzIXFhUUBwYHFzcjNTMVIwMUFxYXJicmJzcGBwYnIyInJjU0NzY3JwYHNxUUFzY3Njc2NyI3IyMiBwYXEzAXMjc2NyYnJiciBwYHBhVJH0kiEhYKCwEfKzM1HiofIB+SFTTbXh8KCgszIB4CCyInLjAKICkqKilJKSKFaAsZLx0XCwoLAQsUKiooCRUKF1E0KhINCQwWSBQVFfpJCwEWFBcTKSAgASofKiAeIApT2z4+/n4LChQLChUUFh8iEgsBHyofKh8gCSALH4cUCgsOEQoVCxUKFRUV/ucKHxUqCQsJAh8KFhUfAAAB/2QB9ABeAtkAGQAaQQQARgABAAIARnYvNxh2ADEwugAaAAIABSsDJicmNzQ3NhcyFxYXIyYHIyIHBhUUFxYXI2gWFAsBKSszHyAnDQsLCh81KCoKCx80AfQWHiInICkgARUfHwsBFR8fCxQVFQAAAv9ZAfQAXgLZABkAKgAaQQQARgABAAIARnYvNxh2ADEwugArAAIABSsDJicmNTQ3Nhc2FxYXBgcmIyIHBhUUFxYXIzc0NzYXMhcWFRQHBgciJyY3aB8LFSorPRQgFSoJAh8VKCsqCwsKKkkKFRUVChUVCRYUFgsBAfQfHyAVJywgAQoUCx8JDBUfKhUVFCAKUxYKEwkKCxUVFAkCCxUUAAH+QAH0AIcC7gA0ABpBBABGAAEABgBGdi83GHYAMTC6ADUABgAFKwMnJicmJyIHByc2NzIXFhcXMycmJyYnIyInJzI3MhcWFxc2NzYXMhcWFwcmIyYHIgcGBxcjfacPEAkMCxQVNDEiCxUUC9sKSQoLCQwUHwEfE0AIGAkMFCApKykTFh8VFAsKCwo2KCcNH1MB9HMIDAkCCxRJEgIKCguncxQLCQIKNAsLCRYqKhUgAR8VHxUVCwEfHypJAAAB/tz/Bv/2AAAAFgAaQQQARgABAAAARnYvNxh2ADEwugAXAAAABSsFNDc2MwciBwYHFBcWNzI3FwYnIicmNf7cP0leCzw3JwIKCgtKUiBMPD0rKn0rKCo+IB8qFQoVCzQ/IAEfKjQAAAH/4QJxAF4C7gAQABpBBABGAAEAAABGdi83GHYAMTC6ABEAAAAFKwM0NzYzMhcWFRQHBiciJyY3HwoVHxUVFRUXEyETCwECsBQVFRUVFB4XCwEKFx4AAf5AAfT/1gLkACEAGkEEAEYAAQAGAEZ2LzcYdgAxMLoAIgAGAAUrAycmJyYnIgcHJzY3MhcWFxczJyYnJicjIicnMjcyFxcXI32nDxAJDAsUFTQxIgsVFAvbCkkKCwkMFB8BHxNACRcVXVMB9HMIDAkCCxRJEgIKCguncxQLCQIKNAsVFcYAAAL+QAH0ADQC7gAgADEAGkEEAEYAAQAGAEZ2LzcYdgAxMLoAMgAGAAUrAycmJyYnIgcHJzY3MhcWFxczJyYnJgcjIyczMhcWFxcjNzQ3NjMyFxYVFAcGIyInJid9pw8QCQwUCxU0MSILFRQL0BVJCwoWCQogH0kUCxULU0k0CxQgEhcVFRUUHxUJAgH0cwgMCQILFEkSAgoKC6d9CxULAT8LChXGvBEYFRUVFBUVFRUTFwAB/kD/t/+YAPAABAAaQQQARgABAAAARnYvNxh2ADEwugAFAAAABSsFJRUFJ/5AAVj+0ioK+lTlPwAAAf+NAnEACgLuABAAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAEQAAAAUrAzQ3NjMyFxYXFAcGJyInJidzCxUfFRUSAhQXEyETCQICsBEYFRUUFR4XCwEKEyIAAAH/G/8GAHP/4QAHABpBBABGAAEAAABGdi83GHYAMTC6AAgAAAAFKwc3MxcHJwcn5Uk+0RW8UzRTNMYVpzQ0AAAB/sj/OgBeAAAABwAaQQQARgABAAAARnYvNxh2ADEwugAIAAAABSsFNzMXBycHJ/7IpjS8FaemNJycsRWSkioAAgA0AAACcQH0AEEAUgAaQQQARgABAAAARnYvNxh2ADEwugBTAAAABSs3NDc2FzIXFhc0NzU3NTMHBzY3NhcyFxYVFAcGJyYnJjUXMzI3Nic0JyYjJgcGBwcUFxYXJzQnJjc3BgcGJyInJjcXFBcWNzI3NjU0JyYHIgcGFTQ0NUgVFSAJCxVTCgsVHxQgHyoqKik/FRQVFRQ1HyABCwoKHzU1CQsLCgteCwsBCioeKx4qKiABNAsLCSk1PxULCjwsKts9QDUMHyA+CQIVkj4+iCAKFApJPUA8LDUBCykqFRUfKzMVFBUKKSseaBQWFAsfCgsLCkk2EyABNDZHPxQLCwEpKh8VKiAMKTU+AAIAKgAAAzcB9AAuAGoAGkEEAEYAAQANAEZ2LzcYdgAxMLoAawANAAUrARQHBicjFBcWFzI3NjcHBgcGByInJicmJzQ3FjcyNzY3NCcmJwYHJzYXMhcWBxUlMxUDFRYXJicmNzUGBwYHIyYnJjU0NzY3NyYnJic0Nzc3FwcHBhcUFxY3NxcHBgcGFxQXFjcyNzY3NzcBQzQrSD4fHyA9NT8pFR41KCshKCghFAsUIhM9KyISCxIXIhJJKjQgMzUBAatJKgoLNBUfChwtHSwfIDMqFQoVNCISEgIKKj40Cj8LAQoLCiofaB8LCwEKCxQ2PT4gFQoBYjUeIAEgNCcCKTVIkiciEgIfHjUpNTwCCwEfFh4fCwkCCxU/IAE0KygLkj7+iB8UCwoVFRU0HCMSDQs0NCoSFxUKFRcTFAsWFCo+NAo/FxMLCgsBCj4qChUXExQLCwE0NEmnPgABAB8AAAMDAfQARAAaQQQARgABAAkARnYvNxh2ADEwugBFAAkABSs3NDc2NwcjIyclNyE1IQchBzY3NjMyFxYVFAcGJxQnIyc2NzYnNCcmIyIHBgcHFBcUFyInJjcTBwYHBhcUFxYXIyYnJjdzCggsSRUKHwFiCv6JAuQL/ucKFh4fHx8qKjQrPQsKFTwsNQEVCwk0KioVCgoLKSAgAR9oKSAgCwoLFRUzISAMpxYeEDkLPzQqPj6SIAkVPj8+Syg1AQELNBQrKzMhExUqHzRpFAsUCxUWEwEPFSc2NSkiJyISKSoqKgAABQAfAAACsAH0ADEAQQBXAGgAbQAaQQQARgABAAgARnYvNxh2ADEwugBuAAgABSs3NDc2MzIXFzY3JicmJyE1IRYXFgcGBwYHFhcWMzI3NjcVBgcGIyInJicGBwYjIicmNRcUIxYXMjc3JicmIyIHFRUlNDc2MzIXFhUVIjc3BwYHBiciJyYnFxUyFzI3Njc1NCcmJyIHBgcDIRUhJzQVFSkVIDRPGQkCCQz+5wEZIR4gAQseIjwpKjQqLCcoLDkwKDUqNCopFR8VFSkgFTQKCQwKHzQWEwsKFRUBOTQ9KyETKgsLFQsUKjYeFTQnAkkLCR8VICkKCQwhKCcCfQFD/uYp5TUeKipTbzgSDQkCPiwyNh0gKS46Kx4VChQhKiISFR8fPyAKFTUpST4VCQILNCQQFRU0H0kgPT8VHyA+FRVoHyAgATQzKyofCxULKSoWEwkCNCkgAS4+PgAAAgAqAHMBdwH0AA8AMAAaQQQARgABAA8ARnYvNxh2ADEwugAxAA8ABSs3FjcyNzY3JyYHIgcGFxQXExYXFhUUBwYHIicmJzQ3NjcyFxYXNicmIyIHJzI3FjEzfQsKIB4fFRQXCRMrIAEKfTYdKj88VTQgJwIpKjQhEyETFRULCigWHw0xCwqxCwEVEysqCwEfIRMWFAE5FTQ/H1FBPAIpHz8qKSAKHxYpP1MVFT8KCgAEAB//wgJHAfQAIgAzAFEAXwAaQQQARgABACEARnYvNxh2ADEwugBgACEABSs3NDc2Nzc3IychFSMDFBcWJyInJjc3BzIXFhUUBwYHIicmJxcwFzMyNzY3NCciJwcGFQYXAzUzFhcWFRQHBiMiJyY1NDc2NzIXFhc2NzY1NCcjFwYXMzM2NyYnJyIHBhcqHxwt7yA0NQEPXSALFhsZISABCrEVFRUfHis0ICcCSQoVFhQSAh8LCgoVCwFU8BwiFTQ0PispKhUeKxQgFBYUCxUV+lQLCxQ/IAoLFRQfFiAMHxUVExdT8D4+/n4KCyECFRYTVEkVFRUhExICFB8qHwoKCgsLCgoKCgsLCgG2PiUkKilKMyofICkhEx4CIBQqFR8fHxUgvAoLCxQWChQfCxQAAgA0AB8BTQGBABQAJgAaQQQARgABAAAARnYvNxh2ADEwugAnAAAABSs3NDc2FzIXFhUVNjcHBgcGIyInJjcXFBczMjc2NzU0JyYHIgcGFRU0NDU+JxcVEA8KFTQqKTUfIAE0FR8hHiAeFQsUNR4q0EozNQEpKjQfFx1oPx8qNDZHSQsJChYpHycXIQIpKjQqAAABADQASQEuAeoAHAAaQQQARgABAAAARnYvNxh2ADEwugAdAAAABSs3NDc3NxcHFQYHBwYVFBcWMzI3NjcHBwYnIicmNTQ/ChVJCw0SFRULChUVNCkLCioWCSo+P+VRgBQgIAoKDR1JKl0fCxUqMyB9KgsBPjUpAAACADQAHwFYAYwAIAArABpBBABGAAEAAABGdi83GHYAMTC6ACwAAAAFKzc0NzYXMhcWFyIHIic0JyYHIgcGBxc2NwcGBwYnIicmNRcUFzMzNjcnBwYHNDRAUiAUHwsLCgoBChYUDBMWE0g+FgspKiApIDMqNAsUNSISVCkJAtBLPTUBKio+CgohEyABCgsfhzQqcysUIAE/PjRJCxQLFH0+HCMAAAEAHwA+Ad8BgQAsABpBBABGAAEAAABGdi83GHYAMTC6AC0AAAAFKzc3FxY3Mjc2NTQnJicmBwYHJzc2FzIXFhczMzI3NjcHFCcjIycUBwYjIicmJx8VSSETQCgqFQoLCiogHhUqFR8nLCAKCgohHhUKCgspFRU0Kj4qKjUz+h9oIQIfFSoTIRICChQLH14VCwEpID4KChZUDAIVPzQqNSleAAIAKv/hAigB9AAhAC8AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAMAAAAAUrEzUiNwY3MiUHBwYHBgcUFxYXFCcjIicmNzQ3NjcHFCciJyUzBwMkBRYXIicmNxM3KgsLCwt8ASQKiCcsJwIUFCsLCiAzNQEKFxNeCwsJAatTCiD+NQHLCgsoISABHwsBDykLCxUqNBUKND02FCsmLQwCSUsdKx4iEhUBCwvlPv5+0OUUCxUhEwFtPgAAAQA+AD4BoQH0ACAAGkEEAEYAAQAGAEZ2LzcYdgAxMLoAIQAGAAUrARYXFhUUBwYjIicmNTQ3NzcXBwcGFxYzMjc2NzY1NCc3AW0PEBU/PlQ8LCoVIB9JCz4VCgsVPSsoIRUVFQH0His9Sl9IPzUpSSs9aT4VKac1MyofKTU+NSghPgAAAQA0AAABWAF3ABoAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAGwAAAAUrNzQ3Njc2NzYVFQYnIgcGBwYXFBcWFyMmJyY1NB8eNi9DPwsfNig2EyABFRQgFTUeFdspICcXCQILAUkLARULHxYeNignLDUzPzQAAQAV//YCEwH0ADMAGkEEAEYAAQAAAEZ2LzcYdgAxMLoANAAAAAUrEzUhByMDFRYXIicmNzUHIgciJyc3Njc2NxQnJyIHBgcGJyYnNzI3NhcyFxYVFAcGBzc3IRUB/gpTIAoLKSAgAfoKARMBFV40KR4CCwoWKR4rCwoSAgopNTYTFCAVFRUqfRX+swG2Pj7+iB8UCxUWE0mHCgo0Pyg1KSsBCwofFAsLAQoKSSAgARUVHysoKio/2wAAAgAf//YBjAH0ACUAKgAaQQQARgABAA0ARnYvNxh2ADEwugArAA0ABSsTNzI3NhcyFxYVFAcGBzcHBTAHJgcnNzY3NjUnJiMiBwYHBicmNSc1IQchNAopNTYTIBQVHxQrvAv+0goLChVePxQqCgoBFigfKgsKFRUBOQv+0gEESSAgARUfFSsoKTVeVJwKCwE0NDUpNCoKCh8UCwsBCgqyPj4AAQAq/+EBygF3ACEAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAIgAAAAUrEzUiNwY3MiUHBwYHBgcUFxYXFCcjIicmNzQ3NjcHFCciJyoLCwsLfAEkCognLCcCFBQrCwogMzUBChcTXgsLCQEPKQsLFSo0FQo0PTYUKyYtDAJJSx0rHiISFQELCwACADQAPgGrAgkALAA9ABpBBABGAAEAAABGdi83GHYAMTC6AD4AAAAFKxM0NzYzMzMyJyYnJjcmNzYXMhcWFxQHBiMjNAcUFxYzMjc2NwcGBwYjIicmNzcUFxYXNjc2NTAnJgcGBwYVNAoKASopFRASEgsBCikrMyAzPAI+P100Cx8fKjY9NjIKHzU1SDwsNQGSCgkMIRMVCgsKHxUVARkLCgoKDBQiHSciIAE0KSA/KSoBCyofFR8sR3MpICo/QFxeFQoJAgsfHyAKCwEKFRUfAAACAB//OgHAAfQANAA8ABpBBABGAAEADgBGdi83GHYAMTC6AD0ADgAFKwEVNAcjBgcHBgcUFxYXFhcWFRQHBiMiJyYnNxQXFjcyNzY1NCcmJyYnJjU0NzY3NzU3MxUHATczFwcnBycBoQsKExcqPQEqHSEiEhU0NUhJPj8VHzU1MzUeKiATNSkWFSAeNUkKSQr+iaY0vBWnpjQBbQsBCwkCChUKCgsUCxYeFSA1KCo+P2gLNT41ARUVHyAUFRUKFRUUFRUUCxUgPj5J/fecsRWSkioAAAMAFf8GAgkB9ABIAFUAWgAaQQQARgABAA0ARnYvNxh2ADEwugBbAA0ABSsXNDc2NzcnFCciJyYnNTQ3Njc2NychNyEXMhcGJwcGBwYXFBcWNzMmNzY3MhcWBxQHBgcXFQYnBwYXFBczMjc2NxcGJyMiJyY1ATY3NjcwJzQnIgcGBxMzByMnHx8hPYggH0ozNQkpHzVieAr+ngoBYioJAgsK0TUUIAwUFxM/Ch4fPyoVIAEqKj4qCwqcPwsKFUAyNDUUP0g+PzQqAQUmIyAJCgsoIRICklMLNBScKSAhEx80CgoqKT8qIB4qFSETFT5oCwsBSQspKygUFgsBSTQ8AiogKCofIR5JFQsBNB8gDBMKFSpJNQEVHyoBGRQWFh4KCQIqHisBdz4+AAAFAEn/9gPyAu4AEAAhADIAhACVABpBBABGAAEACQBGdi83GHYAMTC6AJYACQAFKxM0NzYzMhcWFRQHBiMiJyY1BzQ3NjMyFxYVFAcGByInJjUBFhc2NzY1NAc0BwYHBhUUFxcGBwYHIicmJzYjNhczMjcyJyYnJjU0NzY3MhcWBxQHBiMjIgcjFBcWFzI3Njc2Jzc3NCcmJzQ3NhcyFxcWJxQHJiciBwYVFBcUFxUVBwYHBgcTNhcyFxYHFAcGByInJjc0N2gVFRUVFBUVFBUVFRUfFRUUFRUVFRQWEhcVAZYJFhUVFQsUHRcVCuUnNj8+PjUpCwsBCwoqDBMhEg8VFSoeQBQ1NgI0P1M0CgEKHx42NTM8FyABCwoKCwpJP0gWFD4MDAobGSBIPwsKCgsfCiCnFRUVCgsBCgkWFBYLAQoBJBIXFRUVFBUVFRUVFfAVFRUVFRUgChICFAogASQJAgsfHyAMAgwCChUVHwwTsSkgHws/PV8VCwEKBQYfFSooIRICKTUUQCgqCiofHgIqKSArSEk+IRMqFSgrNQEKKgwCCgEJAioqFRUUIAofH4g1HhQgAcATCQoLFRYTCQILFRQWCgAABABJ//YDNwH0ABAAIQAwAHgAGkEEAEYAAQAJAEZ2LzcYdgAxMLoAeQAJAAUrEzQ3NjMyFxYVFAcGIyInJjUHNDc2MzIXFhUUBwYHIicmNSU2NTUmMwYHBhUVFhc2NwcUBwYHIicmNTQ3NjcmJyY1NDc2NzcXBgcGFRQXMxYXFjEGBwYHFBcWMzI3NyYnJjU0NzY3NzczFQcWFxUUBxYXFhcHNCcmJ2gVFRUVFBUVFBUVFRUfFRUUFRUVFRQWEhcVAnsVCwEiEhUJDCAJCgpTSj5JPyAUNSkWFQsJFj4/OBEVFTQLCgo+Hx4CFRUfKyheIAkVFRMhCgtICgoLNAoVJiNJFQkWASQSFxUVFRQVFRUVFRXwFRUVFRUVIAoSAhQKIIgUICkLCxUUFSoJFhUVcwEKPAI0PzQUICETChUgHwsUExc+Pi0SHxUVCgsVFCAfHiAVFRUVNBUqICgUIB4XST4+aQoqUzUzFQsKFR8UCxMXAAQAFf/CAoYB9ABeAGoAbwB7ABpBBABGAAEAAABGdi83GHYAMTC6AHwAAAAFKzc0NzY3MhcWFxQHBiMWNzMzFwYHFRUzMjc2NycjIyInJjU0NzY3NzInNCchNyEXFAcGBwcGBwYXFBcWNzMyNyY3NjMyFxYXFAcGBxcjJwYHBgciJyYnNTQzBiciJyY3JTY3Njc1JjciBwYXEzMVIycBMjc2NzQHJyIVBhcVHxQgIBQWCiAVHwsKFUk0CwoVNh0qCgoqGho0KhUfKvALAQr99woCEyoKCxXvFhQLAQoLCh8hHgopHz8VFAkCHys9UzQfHiETLCAzJwIKIB81HiABAaEdIRQLCwEVHyABpioVFf4CCgsSAgoKFQsLnB8VHgIVFhQKCxULAR8WCh8fChUfKjQ0KiAUHwtJCgEKPmgLCgsKUwsUFwkUCwsBCiopKhUTFiAfIB6xPhQLCQIVKRYUFQsLFRYeIAoVChUKCgEfIBQBOD4+/qgLCgsLAQoUFQsAAAMASf/2AqUB9AAQACEASgAaQQQARgABAAkARnYvNxh2ADEwugBLAAkABSsTNDc2MzIXFhUUBwYjIicmNQc0NzYzMhcWFRQHBgciJyY1NzQ3NhcyFxc2NzYnNCcmByIHJzI3NhcyFxYHFAcGBxYXIycjIyInJidoFRUVFRQVFRQVFRUVHxUVFBUVFRUUFhIXFfoVFxIWFBVPLjUBFRcTUj8VCSEiJj80NQE0K0gVVCpoKhUTIRUKASQSFxUVFRQVFRUVFRXwFRUVFRUVIAoSAhQKILEVFQsBChUeICseFQsLASpeCwsBNCs9NigrEx+nuwsTFgAFABX/ogKGAfQAUABeAGgAdgB7ABpBBABGAAEADQBGdi83GHYAMTC6AHwADQAFKzc0NzY3Fxc3JicmNzQ3Njc2NwY3BjchNSEXFAcGBwYHBgcUFxY3Mjc2NzY3MhcWFRQHBgcHFhcjJicmBxYVFAcGIyInJjc0NzQ3NycjIicmNRcUFxY3Myc1JjEGFyIXFxUzMzcnBgcGByUyNzY3MjcjNCciBwYHEzMVIycfCxQqSTRTNR4hAhUWM0mxsbGxsf33Ah0qXl0VQSceAgsLFCApCiopPxQLFRUUIFNGLT8MEzSSFR8gKR8gHwoLFTQLHyseFT8KCwoVHwsLAQoKKQsqFBQgCgkCASQVHxQLCgsKCxMWHwuxKhUVhxQWIAofaSoLHyEoIB4hEx8gICoqNT5oFRUgChQgHiAKCwsBFTQfJwIUFRUUIBYUKXc6DDJeNCoVIRMVFRUfCgsUCx8LChUfABQLCwE0ChULChWxChUfCgsJDPAVCgsUCQIfFRUBLj4+AAMACgAAAkcB9AAoADQASAAaQQQARgABAAoARnYvNxh2ADEwugBJAAoABSs3NDc2Nzc3JicmJyY3Njc1IzchFSMDFBcUFyInJjc3IgcGBwYjIicmJxcVMzI3NjcHIgcGBzcUFxYXMhcWFyYXJhczNyMHBwYVKhQUK2gLSjMzAgtAKV7wCwIyXSALFTUfIAEKNB8fKjUzIB8SAikgEiIXEikqHwkCNCAUKikWEgICAgICSRVJFUhpcxIiFAsKFQsfHx8VFRUVFT4+/ogSDRUKHxYUXgtIKiofKCw1FBQjJgoVExf6CwkKCwsKCgoVFR/bVAoKFgACAAr/9gIyAfQAJQBBABpBBABGAAEACgBGdi83GHYAMTC6AEIACgAFKzc0NzY3JicmNTQ3Njc3MzUhNyEVIwMUFxYXJyY3NQYHBiciJyY3FwYXMzI3Njc3IxYXFAcGBwcGBxQXFjczFwcGFyoUICklGRUVCiqHC/77CwIdUykKCgtUIAwfIC4lNkc+ClMLCyo9NT0hFVQIAx8VKikzAhULCkkqfTULnBQgIAoKFRUfCwoKCyoVPj7+fhUKFAsfFRQqIAoLAR8qHx8LChUeK/AgFQwTCgsKCgsKCwsBNCogFAAABAAV/8ICCQH0ADoASwBXAFwAGkEEAEYAAQAKAEZ2LzcYdgAxMLoAXQAKAAUrNzQ3NjcmJyYnNDc2NzcEJQQlITUhFxQHBwYHBgcUFxY3MzI3NDc2NzIXFhcUBwYHFhcjJwYHIyInJjcXBhczMjc2NyciByIHBgcGBzc3NjcwJzQHIgcGBxMzFSMnKhQUKyISCQIqKj7b/ucBGf7nARn+agGrH15yTCcnAhQXEx8fASkfNSAUFAsqKj4VSUkfCio0KjQ1AT4KCiorHiAJCioUFgohCAkCsT81CRUKIB8SDcYqFRU0IBQUCxcTGxkrKCoVKj9JSVQ+aBUVFRYeHyoTDAsBHyApJwIUFBYqHysTVVwpBRofKx4VFQoKFRU/CwoLFQkWkh8gFAsLAR8dLAFDPj4AAgA0AB8BgQITADQAQQAaQQQARgABAAAARnYvNxh2ADEwugBCAAAABSs3NDc2NyYnJic0NzYXFhcWFxQHBgciJyYnBxQHFBcXFwYHBhcUFxY3Mjc2NwcGBwYjIicmNxMWFzM3NCc0ByIHBgc0FSEyJxceAj81My0mHwsfFCsUFSAfFQofVB9MJzUMCgsUPz4/KQodLCo0NTM2An0cIykVFQoWFCISpyAeIRMUIBQgKTU1ARcdFRQfFhICCgsfFQsUFgofPhYeIB8LCgwCKSpThyciFSo1KQEPCQIVCgsLAQoLFAAAAgAqAB8BlgGBABEAIgAaQQQARgABAAAARnYvNxh2ADEwugAjAAAABSs3NDc2NyUHBxYHFAcGJyInJicXFBcWFzI3Nic0JyYnBwcGFyoUCx8BLgqSNQEqFDQ/KicCNAoJFioqIAEKCxVJHwsBsSkWIRNdPjRUPioVIAEqKT80FQoJAhUWKQwTIhIfNBcTAAMANP/hAhMB9AA3AEcAVgAaQQQARgABAAsARnYvNxh2ADEwugBXAAsABSs3NDc2NzcmJyYHFxUUBwYHIicmNTQ3NhcyFxYXMzc1MxUDFBcUMyYnJjc3BxYXFhcUBwYjIicmJxcUFxY3Mjc2NzQnJwYHBgcnFBcWNzI3Njc0JyIHBhdTFSApxiIdKikVHxwtKSAVKiA+NDQ+NBUVUykKCiYiHwoKsSAKEgIfKTQqHx4CNAsWCSoVEgIKFSkVGgYfCwsJIBUTAQoqFSECNCAUIBRUIhIgARUqExYJAhUfKiofIQIpKkm8Pj7+fgwTFQoVFQpzPhUVFBYWExUVHiAVCgsLARUUFQoBFQoWGAfwCQILAQoKFhQLFQsUAAEAKgA0AYwBjAAiABpBBABGAAEAAQBGdi83GHYAMTC6ACMAAQAFKxMnMjcyBzIXFyIHBgcUFxY3Mjc2NwcGBwYjIicmNzQ3NjcHPhS8cgwCCgEKPzQ8AgoLCio0NhMLFR8pIBJBNQEVCiB+AQ9TKgsKPzQ0NAsKCwEfKylzIhIVPzUeFCAVFRUAAAEACv/rAcAB9AAoABpBBABGAAEACgBGdi83GHYAMTC6ACkACgAFKwEzBwMUFxYXJicmNzUFJzcmJyY3NDc2NxcHBgcVBhUUFxYzMjc2Nzc3AW1TCiALCwoyIiAB/twVsioVIAE+DBRIChQgFQsKFRUpNAsKCwH0Pv6TCRYgCgoVIRMgiD9JFCAgHlCBIxsqFBRKFTVSHwsVKjQfvD4AAgAV/9YCEwH0ACYAMQAaQQQARgABAAYARnYvNxh2ADEwugAyAAYABSs3NDc2NyYnJic0NyM3IRUjAxQXFBciJyY3NwYHBgcUFxYXIyYnJjc3FBcXNjc3IwcGFzQfKj8qHx4CKmgKAfRdIAsVNR8gAQpdNDMCCwkWCjUfIAFzCioyQBWSCiABXiAeIB8VHxQVFWk+Pv6ICxQVCh8WFHMgKR8qFBYTFwspKynGCxUpFAu8IGERAAABADQAKgHAAXcAIwAaQQQARgABAAsARnYvNxh2ADEwugAkAAsABSsTNTM3BwcWFxYVFAcGJyInJjU0NzcGFRQXFjcyNzYnNCcmJyfbFdAKkiETFSAqM0ozPxUqFR8rKB8gIAsLFCAKATgVKkkfFikgHjUUIAE+Sl0nLBU1M0AoNQEUFSAgFBICNAADACoAUwGhAj0AIwA0AEAAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAQQAAAAUrNzQ3Njc3NQYHBgciJyY1NDc2FzIXFhUWBzcVBxQHBiMiJyY3NxQXFjcyNzI3JjcmByIHBgcXBwYVFBczMjc2NzcqFBYfhxQWEhcUNSo/NTMVKSoKCl5eNDU+NR4gAV0VCwoLFAogCwELChUfHgJpND8KIBUKFAsLpxUUFgo0UxQLCQIgKBYpNTUBKighZysgSR9LKCoVIB/6CRcLAQogNwcgAR8nF9EUIAoLCgoUFh8AAQAfAD4B3wGBACwAGkEEAEYAAQAAAEZ2LzcYdgAxMLoALQAAAAUrNzcXFjcyNzY1NCcmJyYHBgcnNzYXMhcWFzMzMjc2NwcUJyMjJxQHBiMiJyYnHxVJIRNAKCoVCgsKKiAeFSoVHycsIAoKCiEeFQoKCykVFTQqPioqNTP6H2ghAh8VKhMhEgIKFAsfXhULASkgPgoKFlQMAhU/NCo1KV4AAQAqACoBlgH0AC4AGkEEAEYAAQANAEZ2LzcYdgAxMLoALwANAAUrARQHBicjFBcWFzI3NjcHBgcGByInJicmJzQ3FjcyNzY3NCcmJwYHJzYXMhcWBxUBQzQrSD4fHyA9NT8pFR41KCshKCghFAsUIhM9KyISCxIXIhJJKjQgMzUBAWI1HiABIDQnAik1SJInIhICHx41KTU8AgsBHxYeHwsJAgsVPyABNCsoCwAAAf+iAAACEwH0ADgAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAOQAAAAUrAzchFSMDFBcWFyYnJjc1BgcGIyInJic3FjcyNzY3NCcnITUhMhcWFxQHBiMjIgcUFxYXMjc2NzchXgsCZlMqCwkMMiIgCxUpKjQrKCkLFB8qIBUTDAsK/vEBBQwTIAkfHyopCwoVHCI/NCgMFf41AbY+Pv6ICxQJFgoVFRUqKhUVNDRUHwoKCgogCgsKPzQrKSgWFQofFQkCHyk10QAAAwAVAB8BoQIJABsALQBNABpBBABGAAEAHABGdi83GHYAMTC6AE4AHAAFKwEnBgcnMjcyNyYnJic0NzYXMhcWFxQHBgcXFScnFhcyNzY3NjcnNAcjIgcGFxUHNxYXFjMyNzYnNTQnIgcGByc2NzIXFhUUBwYjIicmJwEZKSKFKjYeIBQVCxICKSszKygeAiAeFoiIaAkMCzMeFgsKCgsUKykoCZwKHyoqKiAeIAEKFBYJDB8eKyAeFR8gMz80NR4BBCALH0kKCwoVFBYoISABHykrFSkeDFMqU2kJAhUUCwsVCgwCHxUVFNsVKRYVIBQgCgoBCwkWPh4CIBQgNR4qHyA0AAAEABX/OgITAgkAKQA7AFsAbAAaQQQARgABACYARnYvNxh2ADEwugBtACYABSsBJwYHJzI3MjcmJyYnNDc2FzIXFhcUBwYHFzc3MwcDFBcUFyInJic1NycnFhcyNzY3NjcnNAcjIgcGFxUHNxYXFjMyNzYnNTQnIgcGByc2NzIXFhUUBwYjIicmJwE0NzYzMhcWFRQHBiMiJyY1ARkpIoUqNh4gFBULEgIpKzMrKB4CIB4WiBUKUwofChU1Hh4CC4hoCQwLMx4WCwoKCxQrKSgJnAofKioqIB4gAQoUFgkMHx4rIB4VHyAzPzQ1HgFiFQogEhcVFRUUIAoVAQQgCx9JCgsKFRQWKCEgAR8pKxUpHgxT2z4+/n4LChUKHxQWH0lTaQkCFRQLCxUKDAIfFRUU2xUpFhUgFCAKCgELCRY+HgIgFCA1HiofIDT+5xMWFRUVFBUVFRUVFQAAAgAqAHMBdwH0AA8AMAAaQQQARgABAA8ARnYvNxh2ADEwugAxAA8ABSs3FjcyNzY3JyYHIgcGFxQXExYXFhUUBwYHIicmJzQ3NjcyFxYXNicmIyIHJzI3FjEzfQsKIB4fFRQXCRMrIAEKfTYdKj88VTQgJwIpKjQhEyETFRULCigWHw0xCwqxCwEVEysqCwEfIRMWFAE5FTQ/H1FBPAIpHz8qKSAKHxYpP1MVFT8KCgABADQAHwF3AfQALwAaQQQARgABAAUARnYvNxh2ADEwugAwAAUABSslBgcGByMmJyY1NDc2NzcmJyY1NDc3NxcHBwYXFBcWNzcXBwYHBhcUFxY3Mjc2NwcBYhwtHSwfIDMqFQoVNCISFQspPzQKPwsBCgsKKh9oHwsLAQoLFDY9Oy0VfRwjEg0LNDQqEhcUCxUXExUKFBYqPjQKPxcTCwoLAQo+KgoVFxMUCwwCNDJLkgAAAwAq/+EBqwIJACUAMwBFABpBBABGAAEAAABGdi83GHYAMTC6AEYAAAAFKzc0NzY3MhcXNyYnJjU0NzYzMhcWBxQHBgcWFwc0JwYHBiMiJyYnFxUWFzI3NjcmIyIHBhc3FBcWFzY3Njc1NCcmIyIHBhUqFBQrCylTID4qKiooNSo0NQEfHz9AEz40FSogHhUqJwJTCQwLFBcdKBYVCxMJaBUUIBQLCQIVCwohExXQHhYeAhUqKgoqKik2Eyo0Kx4rPT4/P30KU14gChU0KSAfCgkCCxcSFRUTDMYfIBICHSETFxUVChUfFSoAAgAfAD4BTQH0ABQAIAAaQQQARgABAAIARnYvNxh2ADEwugAhAAIABSs3NDcjNSEVIwcXNzUHBgcGIyInJjUXBhcWMzI3NjcnBhc+P14BLn0KaBULFCAgKB81KlQKCgoVEyEiEmggAeU/kj4+FdEVFWgqFRU/PykKKhUVCxcTu4AcAAQAH//MAgkB9AAoADEAOAA9ABpBBABGAAEABwBGdi83GHYAMTC6AD4ABwAFKzcmNzY3NyYnJic0NyM1IRYHFAcGBwcGBwYXBhcWNzY3FwYHBiMiJyY1NxQXFhc3JwYXNxc2NzY3IzczFSMnNAofCiBTNh0eAiBUAXc1AR8gM6cgFAsBChQXHYZVFR8/NT4+NCp9CwoVaHMgAT9yFAsJApzaPyoVXhUKFAsgFCAeFklJPmldISggHj8LFBcTCgsLARVTUyoKFSooQLEJFhULKpxqHaenFComQz4+PgAFABX/zAIeAfQAIQAqADEARABJABpBBABGAAEABgBGdi83GHYAMTC6AEoABgAFKzc0NzY3JicmNTQ3IzchFhcWFxQHBgcWFxYVFAcGIyInJjc3FBcWFzcnBgc3FzY3NicjAxQXFhczMjc2NzQnJicHBgcGBwEzFSMnPiAUNSkWFSBeCgGCIAkJAhUfNCUZFUlJXkooKgppCgsUaGggCT5zIRMLAbFyChMXH0kpKgsLChV9IB8SAgFXVDQgcxIiFR8UFRUVPUs+KyglJCofKhUdISAUQCgqKjVInAEUCwoqh1Uyp50hKC4m/n4VCgkCICApERgVCyoKIBQgAcA+PgAAAgAfAFMBqwH0ABgAJAAaQQQARgABAAUARnYvNxh2ADEwugAlAAUABSsBBwYHBiciJyY3NDc2Nzc2Jyc3FxYHNhcHBRY3Mjc2NwYHBhcVAaFzCjQ2PSoVIAEfHzVTChQVXhQKFGUYCv7SCwkWHxMMNhMgAQEZFUg1NQEVFh4gHygMH1A4Hx8+PTYLATSSCwEfHjYWFBYUFQADABX/zAKQAfQAMgBDAE8AGkEEAEYAAQAIAEZ2LzcYdgAxMLoAUAAIAAUrNzQ3NjcyFxY3Njc2NzQnITUhByMDFRciJyY3NQcnNzUGJyYnBgcXBzU0JwYHBiciJyY1FxUWFzMyNzcmJyYnIgcGBxUlFAczNjc3IxYXFgc0FRQWEiJJFBMhCQIL/t0CewpUHx81HiABUyB9IB4UCwpKPzQqHCIiHSAUFTQJDAoIGDQLFBQMFRQJAgEuFSofCwp9FBYMAuU1Hh4CIFIUE0ATFxMsPj7+kyofHxYeFR8+KjQLCwoLFEqcNB8qchINCwEpKjQ+FQkCCzQWFBICFBMXH7sgKQsKiBQhCxQAAAIAFf/MA2sB9ABHAFYAGkEEAEYAAQAIAEZ2LzcYdgAxMLoAVwAIAAUrNzQ3NjMyFxYXNjc2NTUhNyEXFhU2FzIXFhc3NyEnIQcjAxQXFhciJyY3NQcnNycHJzcnJiciBwYHBgcXByM0JwYHBiciJyY1FxUzMjc3JicmIyIHBgcVNB8VHxUgIR0rExX+yAoBGT8VPykrKCoqChX+8SoB6gpUHwoKCzUeIAH6IPAVxhW8HxMXHx8TFy5FSTQVHx8qFx0hExU0FRYUNBYJCgsfFQkC2zUeKiArMjYnNCogPj4gHyABND5eCuY+Pv6IDBMUCxUWEz+HPog0XklTHwkCCwkWOUTGH1RyHwsLAR8qNDQVCjQhCRUfCSEfAAIAFf+3AgkB9ABXAFwAGkEEAEYAAQAFAEZ2LzcYdgAxMLoAXQAFAAUrEzQ3Njc3NichNSEWFxYXFAcGBwciByIHFjcXNhcyFxYHFCcwBwcGFxQ3Mjc2NxcGBwYHIicmNzQ3NjcnIgcGBwYXFBcWNzMzBgcGByInJjU0NzY3JicmNSUzFSMnSR8UILwKCv69AS4VFRICChYefRUKCQIKARVKKD8pNAoKC14LAQogCh8gFBMhHCIgHx8KIB4/Cmc1KhUgCyAgPT8+EyETK189PxUeNSUZFQEknHMpATgWChQLKgsKPisTFAwWExYKHwoLCwEVIAEpHyALAQs+CxULAQoKIDQVCgkCFRUfFCAeKyAqFSogKScXIAEVCgkCKilJKionIgoVFRS8Pj4AAAQASf/2AwMCEwAQACEAMwBmABpBBABGAAEACQBGdi83GHYAMTC6AGcACQAFKxM0NzYzMhcWFRQHBiMiJyY1BzQ3NjMyFxYVFAcGByInJjUlFhcyNzYnNCcmJwcGBwYXFBc3NzY3NzUzFQMUFxYXJicmNzcHFgcUBwYnIicmNTQ3Njc3JicmNTQ3NjcXIgcGBxQXFBdoFRUVFRQVFRQVFRUVHxUVFBUVFRUUFhIXFQE4CRc1HiABCgspNBYKCwEKSbwJDBVTKgsJCzMgIAsVp1QLHyAzPykqFRUfHxQLFUk8DTQKPzwCCgoBJBIXFRUVFBUVFRUVFfAVFRUVFRUgChICFAogKgoBFRYpDBMVFRULHxcdFQraSQkCFVM+/ogLFBINChUgFPA/NFMqFSABKio+KSAgCgoUFiApISgnAj4qHx8WFAEKAAABABX/zALEAfQAZwAaQQQARgABAAoARnYvNxh2ADEwugBoAAoABSs3NDc2NyYnJic0NzY3NzM2NyE1IRYXFgcUBwYHBwYnBxQ3FBc2FzIXFgcGBwYjFhcWNzI3Njc3IychFSMDFBcWFyYnJjcGBwYHIicmNzMyNzY3JicmByIHBhUUFxY3MzMGByMjIicmNTQVHz8pCx4CIBQgkRUJAv69AU0LCgsBCgkWfRYJCwsKTDEqHyABCioqKQoKFwk2MighFXMfAThdIAsLCjIiIAsdISUkPzQ9MxUqHycCCQsLCklJPyohPSk1CgsgPj5JP2gqKiggFRUKFRUVCwoVCQw+IhIXEwwTCQwVCwELDAILCiABHyEoJxcVHwsLAR8oQOY+Pv6ICxQgCQoVIBQUCwkCSUkLCgoVCQILAT40NSghIAEUCzQ1MwAAAgA+/8IB1QIeAEwAXQAaQQQARgABACYARnYvNxh2ADEwugBeACYABSsTNDc2MzIXFhcUBwczMzI3NjcHBiciJyYnBwcGBxUWNzI3Njc2NzY3MhUWFxQHBgcWFxYzMzMGBwYnIicmNQYnIicmJzU0NzY3IicmNRcUFxYXMjc2NzQHBgcGBwYVSVNJPyApJwIKHwoVCxQfCwsLFAweEhfGHwkCCxQrHikLCxUTIRULCR8WMxUVFRUKHxAPFxMhExVCGyofHgIgMzU2HSpTCwkWKjQ8AioZLyoVFQGBKTU/KjMgCxU0CwoVXgsBCgogfR8TFxULAQoKICwSHgILCxQhKCETKQsVFx0LAR8pKgsBHx41IBIsKCEKFR8UCgsJAjQpKwsBCBcVFRUUAAIAFQCxAf4B/gAcACwAGkEEAEYAAQALAEZ2LzcYdgAxMLoALQALAAUrEzQ3NjcyFxYHFAcGBxYXFSYnBgcnFjcyNyYnJicXFRc3Njc2NTQnNAciBwYVaCo1MzUpNQEfITNUkYiGP2g0FxIVVB8VCQJJFVMTDBUKCzUoKgGMICkgCSkrMxUfIRMqFR8eKx8LSQsBFRMhEyEqFRUgExYVFQsKDAIfHyoAAAIAHwAAAlICCQBDAFUAGkEEAEYAAQAFAEZ2LzcYdgAxMLoAVgAFAAUrNyc3JwYHJzI3Jic1NDc2FzIXFhcUBwYHFzcXBwYHBgcUFzMyNzY3NyM1MxUjAxQXFhcmJyY1NQYHBgciJyY1Jjc0Nwc3FTIXNjc2JzQHJgciByIHBhdeFcYqGpcVFmcUCx8rPSofHgIgFCofPxQ+OBEeDAsVKDU2ExUq0VQpCgkCJiMVFCskJSkfFQsLFV5eCwlAHiABCgsKISgVCgsBhz8+IAkXPxUKFSopICABHx4rFCAdGCkVNBUtEh4WCgsqNjLRPj7+iBQLEg0KFRUVFR8VCQIVFSoLCQkXIPoUCyAKIAoLAQsBHwoLFQAAAwAfAAACZwITADsATABcABpBBABGAAEABgBGdi83GHYAMTC6AF0ABgAFKzc0NzY3NycGIycyNyYnJjc0NzYXMhcWFRQHBgcXNzcjNTMVIwMUFxYXJicmJzcGBxYXFhUGBwYjIicmNxMUFyYXNzY3Nic0JyMiBwYXAxUzMjc2NzYnNCcHBhUGF1MVCiCmSFReHzlPFhQLASkrPSkgKh8VKj9TFTTbXh8KCRY9IB8BFUdVFxIVCh8gNB80NQtpCgoKPiAKIAEVFCkgIAEVFRQLFAsLARQqFRULaCAKFAtJHxU/ChYeFx4gHiABKSApKh8gCh8fiD4+/pMLFBMXFRUTFpIUKgwUExYqFRUgIB4BJAsUFB8VCwoWFAsJFBYU/r0VCgoLFxMUCx8LCgsUAAAB/uf/EP9k/40AEAAaQQQARgABAAAARnYvNxh2ADEwugARAAAABSsFNDc2NzIXFhUUBwYjIicmNf7nFRIXFBYVFRUVFRQVsRUVEwEUFRUVFRUVFRUAAAH+5/8GAIf/zAAlABpBBABGAAEAAABGdi83GHYAMTC6ACYAAAAFKwU0NzYXMhcWFxcHJycmByIHBhciFzMyNzY1FhcWBxQHBgciJyY3/ucfKz0qKikffRRpNCInJi0gAQsLCh8gFSISCwEfHC0pICoLnCkgIAEVFRV9Cl4fCwEUCx8LFRUVCwoXExMWCQIVFSoAAAAAAE8ATwBPAE8AjQC7ALsAuwDbAQcBOwFnAZMCJAJAAnICcgKdArgC/gNjA7AEHQR7BM4FNwWOBcYGJQYlBmkGaQaFBoUG6Ac5B4sIGghzCPwJcQnACfcKXwrRC0cLoww+DI0NDg1vDe4ONQ6sDyEPow/5EEkQmxD3EWMRwxIMEgwSahLfE0MTQxPYFEUUshUhFawV/hZcFtIXPheiGCIYkRi9GRIZOxmFGcgaEhpZGrwbIBudG+IcIRxsHGwclxz1HTsdkx2THgEeAR61HrUfzyBSILgguCEPITkhViFWIVYhViG6IigixCOLJDIk5iTmJVQlVCVUJeQmdCZ0JnQmdCasJvwnWydbJ48njyePJ7on/ihXKHQodCh0KHQodCigKKAowCjAKOAo4ClmKWYpZioTKocrNSs1K40sJSxuLKos/Cz8LPwtTS2oLagtqC2oLagt6i4jLoAu0S8UL30v5zB8MV8yGDIYMtgzUjNSNBM0jTT+NZc2CTZQNt03IjdxN8w3zDgROH840DknOYo6DDq5Ork7ETtqO988IDyOPQ49Wj3fPmw+bD5sPwI/pkBKQEpA30EzQb5CVUKAQskAAAAOAK4AAQAABAkAAACoAAAAAQAABAkAAQAaAFQAAQAABAkAAgAOAGEAAQAABAkAAwBOAGgAAQAABAkABAAaAI8AAQAABAkABQASAJwAAQAABAkABgAaAKUAAwABBAkAAACoALIAAwABBAkAAQAaAVoAAwABBAkAAgAOAXQAAwABBAkAAwBOAYIAAwABBAkABAAaAdAAAwABBAkABQASAeoAAwABBAkABgAaAfxDb3B5cmlnaHQgKGMpIDE5OTIsIE1vZHVsYXIgSW5mb1RlY2gsIFBVTkUsIElORElBLiAtIExpY2VuY2VkIHRvIFVzZXIgd2l0aCBSZWcuIE5vLiBLSU5MT0MxMDQxcmVnUmVndWxhck1vZHVsYXIgSW5mb1RlY2ggS0lOTE9DMTA0MXJlZyUlODQzIDg0M0tJTkxPQzEwNDFyZWcxOC1TZXAtMThLSU5MT0MxMDQxcmVnAEMAbwBwAHkAcgBpAGcAaAB0ACAAKABjACkAIAAxADkAOQAyACwAIABNAG8AZAB1AGwAYQByACAASQBuAGYAbwBUAGUAYwBoACwAIABQAFUATgBFACwAIABJAE4ARABJAEEALgAgAC0AIABMAGkAYwBlAG4AYwBlAGQAIAB0AG8AIABVAHMAZQByACAAdwBpAHQAaAAgAFIAZQBnAC4AIABOAG8ALgAgAEsASQBOAEwATwBDADEAMAA0ADEAcgBlAGcAUgBlAGcAdQBsAGEAcgBNAG8AZAB1AGwAYQByACAASQBuAGYAbwBUAGUAYwBoACAASwBJAE4ATABPAEMAMQAwADQAMQByAGUAZwAlACUAOAA0ADMAIAA4ADQAMwBLAEkATgBMAE8AQwAxADAANAAxAHIAZQBnADEAOAAtAFMAZQBwAC0AMQA4AEsASQBOAEwATwBDADEAMAA0ADEAcgBlAGcAAwAAAAAAAP6iABQAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
    const SAKAL_TTF_BOLD_B64 = "AAEAAAANAIAAAwBQT1MvMmKvdr0AAAFYAAAAVmNtYXCu04FfAAAFLAAAAr5jdnQg+lL9AwAAEewAAAJkZnBnbafZXpMAAAfsAAAAZGdseWaQGr+cAAAUUAAAr+xoZWFkYoDOjQAAANwAAAA2aGhlYQVPAaQAAAEUAAAAJGhtdHjMTfkgAAABsAAAA3xsb2Nh2mkGngAAxDwAAAHAbWF4cAExCu4AAAE4AAAAIG5hbWUr/KMWAADF/AAAAtBwb3N0/qUAFAAAyMwAAAAgcHJlcAAcOmsAAAhQAAAJmwABAAAAAQAAbrl3nV8PPPUAAQPoAAAAAIDwxdcAAAAAgPDF1/z+/wYEjALzAAAACQACAAAAAAAAAAEAAALz/wYAyARg/P39XgSUAAEAAAAAAAAAAAAAAAAAAADfAAEAAADfAUgABgAAAAAAAQABAAoABgAAAEQJmwAAAAAAAQEsAZAABQAEArwCigAAAMgCvAKKAAAB9AAyAPoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAATW9TeQBAACAgOgLz/wYAyALzAPoAAAABAAAAAAAAAyAAZAAAAAAAAAAAAMgAAAFyAJwBFAB7AAAAAAC8AAAAJf6gAXIAvAEKAHsAAAAAAAAAAAKBAGMAJf4CAR8APwAAAAAAAAAAACX/MAGcAD4BnABoAZwAKgGcACoBnAAqAZwAKgGcACoBnAA0AZwAGAGcAGgAAAAAASkAUwAAAAAAJfz9AHMAAAIjALwAAAAAAeUAPgJsADQBuwAvAAAAAAHGACoAAAAAACX+3AIuACoBsQA+AmIANAHvADQAAAAAAcYANAGmADQB+gAqAjgAKgH6ADQCQgAqAgQANAIuADQCgQAfAVMAKgF9ACoBcgAfAYcAKgIjACoA9QBJAAAAAAAl/p8BuwAfAncAIAAAAAACQgAWAmIAKgJiACoCBAA0AoEAHwHlABUCOAAfAbEAKgJiADQCBAA0AkIAHwJNACAAJf60Ai4AKgD1AEkA9f7IACX+tAAl/vEA9QBJAPX/eQD1/3kAAAAAAPUASQAAAAAA9f92AAAAAAAl/0QAAAAAACX+tAJXADQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAncANAAAAAABcgAqAAAAAAAl/tQAAAAAAAAAAAAAAAACdwAgAgQAPgAAAAAAAAAAAqsASQAAAAAAAAAAAZwAHwAAAAAAAAAAAbsAKgJCACsAAAAAAAAAAAAAAAAAJf9kACX/WQAAAAAAAAAAACX+3AAAAAAAAAAAAAAAAAAl/kEAAAAAACX+QQAAAAAAAAAAAAAAAAAAAAAAJf+NAAAAAAAl/x0AAAAAAAAAAAAAAAAB2gA0AAAAAAAAAAAAAAAAAiMAHwAAAAAAAAAAAAAAAAIjAB8AAAAAARQANAE+ADQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHGAD4BPgA0Ae8AFQAAAAABaAAlAZEANAFyAB8AAAAAA1wASQLAAEkAAAAAAmwAFQK1AEkAAAAAAAAAAAAAAAACIwAKAe8AFQFyADQBcgAqAk0ANAAAAAAB7wAKAe8AFQAAAAABnAA0AAAAAAGHACAAAAAAAAAAAAGRABYCQgAWAAAAAAGRACoBXQA0AAAAAAAAAAABcgAfAAAAAAGRAB8AAAAAAzwAFQAAAAAAAAAAAAAAAAM8AEkCoAAVAAAAAAAAAAAAAAAAAjgAHwAAAAAAJf7nAAAAAAAAAAIAAQAAAAAAFAADAAEAAAEaAAABBgAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBQAHCAkKAAANDg8AABITFBUWFxgZGhscAB4AICEiACQlJgAoACorLC0uADAxMjM0NTY3ODk6Ozw9PgBAQUIAREVGR0hJSktMTU5PUFFSU1RVVldYAFoAXABeAGBhAAAAAAAAAAAAaQBrAG0AAAAAcXIAAHUAAHgAAHt8AAAAAICBAACEAAAAiACKAAAAAI8AkQAAAJUAAACZAAAAnQCfoAAAAAAAAAAAqaqrAK2urwCxsgC0tQAAALm6u7y9AL/AAMIAxAAAx8gAyssAAM4A0ADSAAAA1tcAAADbAN0AAAAEAaQAAABkAEAABQAkACIAJwAsADkAOwA/AEMARQBLAFsAXwB1AHcAeQB7AH4AogClAKkAqwCwALIAtgC6AL4AwQDMANAA0wDWAN4A4QDjAOUA6QDsAO8A8QDzAPgA/AD+AVMBYALGAtwgGSAiIDr//wAAACAAJAAqAC8AOwA9AEEARQBHAE0AXQBhAHcAeQB7AH0AoQClAKkAqwCwALIAtgC6AL4AwADKAM4A0gDVANoA4ADjAOUA6ADrAO8A8QDzAPcA/AD+AVIBYALGAtwgGCAiIDr////j/+P/4//j/+P/4//j/+P/4//j/+P/4//j/+P/4//j/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3wAA/wv9o/2c4FngU+BBAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAG0AfAAAQAUFBAMCACx2RSCwAyVFI2FoGCNoYEQtLEUgsAMlRSNhaCNoYEQtLCAguP/AOBKxQAE2OC0sICCwQDgSsAE2uP/AOC0sAbBGdiBHaBgjRmFoIFggsAMlIziwAiUSsAE2ZThZLUACRQGNuAH/hXYYuQAAAABFaES5AAEAAUVoRLkAAgACRWhEuQADAANFaES5AAQABEVoRLkABQAFRWhEuQAGAAZFaES5AAcAB0VoRLkACAAIRWhEuQAJAAlFaES5AAoACkVoRLkACwALRWhEuQAMAAxFaES5AA0ADUVoRLkADgAORWhEuQAPAA9FaES5ABAAEEVoRLkAEQARRWhEuQASABJFaES5ABMAE0VoRLkAFAAURWhEuQAVABVFaES5ABYAFkVoRLkAFwAXRWhEuQAYABhFaES5ABkAGUVoRLkAGgAaRWhEuQAbABtFaES5ABwAHEVoRLkAHQAdRWhEuQAeAB5FaES5AB8AH0VoRLkAIAAgRWhEuQAhACFFaES5ACIAIkVoRLkAIwAjRWhEuQAkACRFaES5ACUAJUVoRLkAJgAmRWhEuQAnACdFaES5ACgAKEVoRLkAKQApRWhEuQAqACpFaES5ACsAK0VoRLkALAAsRWhEuQAtAC1FaES5AC4ALkVoRLkALwAvRWhEuQAwADBFaES5ADEAMUVoRLkAMgAyRWhEuQAzADNFaES5ADQANEVoRLkANQA1RWhEuQA2ADZFaES5ADcAN0VoRLkAOAA4RWhEuQA5ADlFaES5ADoAOkVoRLkAOwA7RWhEuQA8ADxFaES5AD0APUVoRLkAPgA+RWhEuQA/AD9FaES5AEAAQEVoRLkAQQBBRWhEuQBCAEJFaES5AEMAQ0VoRLkARABERWhEuQBFAEVFaES5AEYARkVoRLkARwBHRWhEuQBIAEhFaES5AEkASUVoRLkASgBKRWhEuQBLAEtFaES5AEwATEVoRLkATQBNRWhEuQBOAE5FaES5AE8AT0VoRLkAUABQRWhEuQBRAFFFaES5AFIAUkVoRLkAUwBTRWhEuQBUAFRFaES5AFUAVUVoRLkAVgBWRWhEuQBXAFdFaES5AFgAWEVoRLkAWQBZRWhEuQBaAFpFaES5AFsAW0VoRLkAXABcRWhEuQBdAF1FaES5AF4AXkVoRLkAXwBfRWhEuQBgAGBFaES5AGEAYUVoRLkAYgBiRWhEuQBjAGNFaES5AGQAZEVoRLkAZQBlRWhEuQBmAGZFaES5AGcAZ0VoRLkAaABoRWhEuQBpAGlFaES5AGoAakVoRLkAawBrRWhEuQBsAGxFaES5AG0AbUVoRLkAbgBuRWhEuQBvAG9FaES5AHAAcEVoRLkAcQBxRWhEuQByAHJFaES5AHMAc0VoRLkAdAB0RWhEuQB1AHVFaES5AHYAdkVoRLkAdwB3RWhEuQB4AHhFaES5AHkAeUVoRLkAegB6RWhEuQB7AHtFaES5AHwAfEVoRLkAfQB9RWhEuQB+AH5FaES5AH8Af0VoRLkAgACARWhEuQCBAIFFaES5AIIAgkVoRLkAgwCDRWhEuQCEAIRFaES5AIUAhUVoRLkAhgCGRWhEuQCHAIdFaES5AIgAiEVoRLkAiQCJRWhEuQCKAIpFaES5AIsAi0VoRLkAjACMRWhEuQCNAI1FaES5AI4AjkVoRLkAjwCPRWhEuQCQAJBFaES5AJEAkUVoRLkAkgCSRWhEuQCTAJNFaES5AJQAlEVoRLkAlQCVRWhEuQCWAJZFaES5AJcAl0VoRLkAmACYRWhEuQCZAJlFaES5AJoAmkVoRLkAmwCbRWhEuQCcAJxFaES5AJ0AnUVoRLkAngCeRWhEuQCfAJ9FaES5AKAAoEVoRLkAoQChRWhEuQCiAKJFaES5AKMAo0VoRLkApACkRWhEuQClAKVFaES5AKYApkVoRLkApwCnRWhEuQCoAKhFaES5AKkAqUVoRLkAqgCqRWhEuQCrAKtFaES5AKwArEVoRLkArQCtRWhEuQCuAK5FaES5AK8Ar0VoRLkAsACwRWhEuQCxALFFaES5ALIAskVoRLkAswCzRWhEuQC0ALRFaES5ALUAtUVoRLkAtgC2RWhEuQC3ALdFaES5ALgAuEVoRLkAuQC5RWhEuQC6ALpFaES5ALsAu0VoRLkAvAC8RWhEuQC9AL1FaES5AL4AvkVoRLkAvwC/RWhEuQDAAMBFaES5AMEAwUVoRLkAwgDCRWhEuQDDAMNFaES5AMQAxEVoRLkAxQDFRWhEuQDGAMZFaES5AMcAx0VoRLkAyADIRWhEuQDJAMlFaES5AMoAykVoRLkAywDLRWhEuQDMAMxFaES5AM0AzUVoRLkAzgDORWhEuQDPAM9FaES5ANAA0EVoRLkA0QDRRWhEuQDSANJFaES5ANMA00VoRLkA1ADURWhEuQDVANVFaES5ANYA1kVoRLkA1wDXRWhEuQDYANhFaES5ANkA2UVoRLkA2gDaRWhEuQDbANtFaES5ANwA3EVoRLkA3QDdRWhEuQDeAN5FaES5AN8A30VoRLkA4ADgRWhEuQDhAOFFaES5AOIA4kVoRLkA4wDjRWhEuQDkAORFaES5AOUA5UVoRLkA5gDmRWhEuQDnAOdFaES5AOgA6EVoRLkA6QDpRWhEuQDqAOpFaES5AOsA60VoRLkA7ADsRWhEuQDtAO1FaES5AO4A7kVoRLkA7wDvRWhEuQDwAPBFaES5APEA8UVoRLkA8gDyRWhEuQDzAPNFaES5APQA9EVoRLkA9QD1RWhEuQD2APZFaES5APcA90VoRLkA+AD4RWhEuQD5APlFaES5APoA+kVoRLkA+wD7RWhEuQD8APxFaES5AP0A/UVoRLkA/gD+RWhEuQD/AP9FaES5AQABAEVoRLkBAQEBRWhEuQECAQJFaES5AQMBA0VoRLkBBAEERWhEuQEFAQVFaES5AQYBBkVoRLkBBwEHRWhEuQEIAQhFaES5AQkBCUVoRLkBCgEKRWhEuQELAQtFaES5AQwBDEVoRLkBDQENRWhEuQEOAQ5FaES5AQ8BD0VoRLkBEAEQRWhEuQERARFFaES5ARIBEkVoRLkBEwETRWhEuQEUARRFaES5ARUBFUVoRLkBFgEWRWhEuQEXARdFaES5ARgBGEVoRLkBGQEZRWhEuQEaARpFaES5ARsBG0VoRLkBHAEcRWhEuQEdAR1FaES5AR4BHkVoRLkBHwEfRWhEuQEgASBFaES5ASEBIUVoRLkBIgEiRWhEuQEjASNFaES5ASQBJEVoRLkBJQElRWhEuQEmASZFaES5AScBJ0VoRLkBKAEoRWhEuQEpASlFaES5ASoBKkVoRLkBKwErRWhEuQEsASxFaES5AS0BLUVoRLkBLgEuRWhEuQEvAS9FaES5ATABMEVoRLkBMQExRWhEAPz+/QP9CP0N/RL9F/0c/SH9Jv0r/TD9Nf06/T/9RP1J/U79U/1Y/V39Yv1n/Wz9cf12/Xv9gP2F/Yr9j/2U/Zn9nv2j/aj9rf2y/bf9vP3B/cb9y/3Q/dX92v3f/eT96f3u/fP9+P39/gL+B/4M/hH+Fv4b/iD+Jf4q/i/+NP45/j7+Q/5I/k3+Uv5X/lz+Yf5m/mv+cP51/nr+f/6E/on+jv6T/pj+nf6i/qf+rP6x/rb+u/7A/sX+yv7P/tT+2f7e/uP+6P7t/vL+9/78/wH/Bv8L/xD/Ff8a/x//JP8p/y7/M/84/z3/Qv9H/0z/Uf9W/1v/YP9l/2r/b/90/3n/fv+D/4j/jf+S/5f/nP+h/6b/q/+w/7X/uv+//8T/yf/O/9P/2P/d/+L/5//s//H/9v/7AAAABQAKAA8AFAAZAB4AIwAoAC0AMgA3ADwAQQBGAEsAUABVAFoAXwBkAGkAbgBzAHgAfQCCAIcAjACRAJYAmwCgAKUAqgCvALQAuQC+AMMAyADNANIA1wDcAOEA5gDrAPAA9QD6AP8BBAEJAQ4BEwEYAR0BIgEnASwBMQE2ATsBQAFFAUoBTwFUAVkBXgFjAWgBbQFyAXcBfAGBAYYBiwGQAZUBmgGfAaQBqQGuAbMBuAG9AcIBxwHMAdEB1gHbAeAB5QHqAe8B9AH5Af4CAwIIAg0CEgIXAhwCIQImAisCMAI1AjoCPwJEAkkCTgJTAlgCXQJiAmcCbAJxAnYCewKAAoUCigKPApQCmQKeAqMCqAKtArICtwK8AsECxgLLAtAC1QLaAt8C5ALpAu4C8wACAGQAAAK8ArwABAAJAG9BJAAHAAYAkAADAAIBJgAJAAgAAgAFAKQABAABAAIAAACuAAIAAQCkAAgABwEcAAkABgACAAUApAAEAAMAAgAAAJoARgABAAAARnYvNxh2AD8XPP0XPD88/TwBPxc8/Rc8Pzz9PDEwugAKAAAABSsXESERITchESERZAJY/agyAfT+DAACvP1EMgJY/agAAAIAnP/2AVMCUgAkAD8AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAQAAAAAUrNzQ3Njc2MTY3NjMyFxYXFhcWFRQHBgcGBwYjIicmJyYnJicmNTciNRE0NzY3NjMyFzMyFxYXFhcUFxQVAwYjI5wDAQgBCRASDwoODwgKBwYFCAsJDgYRCxMRCQIBBwIDMggHBQoHDQkLKAgGBwUFBARTAQcqPA0KAhQDCQgGBgkJCgwOCxAPEQoGBAICBAUBAxEHHQJBCAGrCQcFBQgFBAQGBQYBCwED/l8GAAABAHsBwAEAAooAJwAaQQQARgABABUARnYvNxh2ADEwugAoABUABSsTNDc3NjE3Njc2FxcWBwcHMBcWFxYXFhUUBwYHBgcGIyInJicmJyY3fQIIARgODwQHFAYDFA0HDAsOCwsGCAsIDwcQDQ4QBQwCAwUB/AgQHgMkFBoHBAoDBysZAQQLBQkNCw8ODgYFBAICBQYMDQkNAAH+oP88ADgAEAATABpBBABGAAEAAABGdi83GHYAMTC6ABQAAAAFKwUmNzc2MzMyFxcWBwcGJycHBicn/qAGBpwCBDQDArwHBhUFBqKhBgUqmgYGnAICsQYGFQUFjo4FBSoAAQC8/8wBPgI3AB4AGkEEAEYAAQAPAEZ2LzcYdgAxMLoAHwAPAAUrEyYXFxcWFxYVAxUVFBcWMSIXJicmJyYnJjUTNCcmJ8gUHiciEgkIKgIBOjgSFBQJDQMGKQgIDQIrGw8VFRASEhH+PxENCAQBEAUJCgkXCg0MAbcPFhYSAAABAHsBogD1AncAMgAaQQQARgABABgARnYvNxh2ADEwugAzABgABSsTNDc2NzY3NjMyFxYXFhcWFQYHBgcGBwYHBicnJjc2NzY3Njc2NzciMyYnMBcmJyYXJjd9AgQFBAsMDAoODwgKBwYECQgLBxENEQMFFQsIDQUCCgEBAwUCCAIPCwIOAgECAwQCJgsTDwsJCQcGCQkKDA4LGRkSEwsTDQwCAgoFCA0HAxEBAQIJAwQLAQgKAwQIDgAGAGMAAAJCAgQAHwBAAF0AegCZALoAGkEEAEYAAQAVAEZ2LzcYdgAxMLoAuwAVAAUrATQ3Njc2MTY3NjMyFxYXFhcWBxQHBwYHBicnJicnJjcHJicmJyY1NDc2MTY3NjcyBzYzMhcWFxYXFicnJyYnJicXBgcGIyInJicmJyY1NDc2NzY3Njc2NzYHBgcGBxcUBwYHBgcGIyInJicmFyYnJjc0NzY3NhcWFxYVNxYXFhcWFRQHBgcGBwYHBiMjIyInJicmJyYXFhcWFyc2NzYzMhcWFxYXFhcWFRQxBgcGBwYHBgciNzY3Njc2NwEPAgIHAQkODgsQDxALCQEEAgIIERwaDA8GBggDAY4LBwYBBQYBBhEJDwEDDgoKDhkbHSUKEkYsFRIRCkYJDQcQAgIOBgcFCAYDCwkLICMnNRAIHCAfG9UGCAsIDwcQCA4RBgMBDQIDBQ0GIgYIIA8RgBAHBggBAgUECAYGDgICGhACAxgcICoMEzU1MhU5EQYVAgICDgYGCAUEAgcICA4YFxdNGwUDFxMYFxMBvwYOCA8DCQgGBQcLFQQNCgcTJiMlGBskDhMmEgqaBgkLCgoNDwoCBgoEAgEGBg0eHjcOAggDBAcFBrwFBAIBCAYHCgcNCgwHDQgHEgkKBQENMCQgDC0PDg4GBQQCAgUEAgENDQkNGSYUTA8OOSgoF5sJBwYOAgIIDhEHDgYGCAECEyAhNA4BBAkKB7kHAgMBCAYGDggPBxADEwgIAQ0GBQgXDB4YFRQKAAH+AgG2AEQCBAAMABpBBABGAAEAAQBGdi83GHYAMTC6AA0AAQAFKwEiNTU0MyEyBwcGIyH+CggIAjIJAQoBB/3YAbYIPggJPgcAAQA//5gA1gCDADMAGkEEAEYAAQAPAEZ2LzcYdgAxMLoANAAPAAUrNzQ3Njc2MTY3NjMyFxYXFhcWFRQHBgcGBwYjIicnJjc2NzY3Ngc2NzY3IicmJzAnJicmN0kCAgcBCRASDwoOEQcJCAYKDBYWFRUZBQILBAYRCAkGAgEKBQIBBgwQBQEIAQQCPQcOBhEDCQgGBgoHCQ4OCxodGxsdDQ0EFQcEDAgJCQMBCgkFBAIFBgIUAg0LAAH/MAG2AEQCBAAMABpBBABGAAEAAQBGdi83GHYAMTC6AA0AAQAFKwMiNTU0MyEyFRUUIyHICAgBBAgI/vwBtgg+CAg+CAACAD4AAAGRAgQAIQBDABpBBABGAAEAAABGdi83GHYAMTC6AEQAAAAFKzc1Njc2NzY3NjMyFxYXFhcWFwYHBgcGBwYjIicmJyYnJjUXFBcWFxYXFjMyNzY3Njc2NzQnJicmJyYHIgcGBwYHBhcVPgcOERoiIigiHhcYDxAKCgUEERAaGiAhHyIaHhQUDQtPAgIFCQkJCBoUFxMVDQ8LBQcIBgcFBR0ZFBgbCw4BuSpCKzIrLBUWFxgpKSktNDA0LyUfEREODxoZIyQiCgsTDBAJBQQKCRQdHSAqGSAhFBsLCgERDiYgJCoqHwACAGj/9gFyAgQAWQB7ABpBBABGAAEAKwBGdi83GHYAMTC6AHwAKwAFKxM0NzY3Njc2MzIXFhcWFxYXMBUUBwYHMDcGBwcGIwcVBzMVFRcWFxYnFhUUBwcGIwcGNzY3Njc2NzYnNCcmJycnJicmMSYnJhcmNTQ3Njc2NzcmJyYnJicmNxcWFxcWFxY3Njc2NzY3NjU0JyYnJicmJyYjIgcGBwYHBhVzCQgQERcSHx0WGQ4PCwsGBgoHAQQKEgEBbhAQWwYDAgEDBAkCA10gGwkGCQQFAgMBCAgXFRUNBQ0GAwIBAwwQEw0XDRAKERMPCAYGWQEBBg0MDAURAwwICQQFBAMJAgEEBQQBEhALCwsDBQGUFRUSEhMIBw4QGhQcGx8CCg4RBwMJDhUCPAMCCghxCAcEAw8FBwgLAwoDEgYGCQcLCAsGBQkLGBMWDQYNDQYEAw8BDA4OCAcOCwYGChEJEBEQKAMCCwkDAwQKAgkJCgcGAwcIBgQBAgcHAwcHDwwJCw0AAQAqAAABnAIEAFgAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAWQAAAAUrNzQ3Njc2NzYzMhcWFzAnFhcWFzY3Njc2NzY1NCcmJyYnJiMiBwYHBicnJjMyNzYzNjc2MzIXFhcWFxYVFAcGBwYHBgcWFxcWIyMiJycjIyMjIicmJyYnJjUqBgQLCQ8OCwsGDgYDCgoGBSUeHBYaDQsCAgUJDAwNIygpGgkDFAIKBAoXAQ0XDRsnHiETGg8NDhAZFyQSKBYQRgYNNAUCWxAVDA8JDBMJEQoJ7QwKBggJCQYBBQYBBAcEBAoODRYVExMTAwMEBQkGBAoNEgYLUwoDBwUEAg4PGRQdHCEYFhgUEhMJDh0chQwErQMFAwoNCw8AAQAq/40BnAIEAJgAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAmQAAAAUrNzQ3NjcwNzY3NjMyFxYXFicXFzY3Njc2NzYnNCcmJyYnJiMGIyInIiciJycmNTU0MzMzMhUVBzQzMjc2NzY3NjcnJyYnMCciBwYHBicnJjc2NzYzMhcWFxYXFhUUMQYHBgcGMQYHBgcWFxYXFhcWFxQHBgcGBwYHFhcWFxYHBwYjIyMiJyY1FDEmJyYnIyMjIyInJicmJyY1KgUDDgENDg0SBQ4EFgMBDRARDQoNDgkHAQgLEwoYFhUIBwcMBAgBAQsDCAUQCBAIJiQjKywSDgMICgUFETM0NCUKAgsBBx0lKR8oGx4XEw4LBg0QFAEbIRAPCAsbDRkQDgINCBgUFBcVERENHAQHFAICCgsJBQUHDxIcFAgILBIKDgYJBgdGEA8JEgEMBAYGAQ4CAQ0QBQYFDQgNCw0KCQ4OBwcFBQUCAQkCBD4ICAgCCAsIFhENCwsICgUCAg0OGQcNXgcCCgYFDAkXDxgaGAIWFhgTARALBgMDBQ0NDxUVFhUQDxESDA0HExgUNgcECwEFCQUDExgdJQMEBgsNDAsAAgAq//YBuAIEAEYAXgAaQQQARgABAAAARnYvNxh2ADEwugBfAAAABSs3NDc2NzY3NyYnJicmJyY1NDc2NzYXFxYHBgcGFRQXFhcWFxYXNzY3NhcXFgcHBxYXFhcWFxYHFAcGBwYHBiMiJyYnJicmNRcVFRcWMzI3Njc2NzY1NCcnJycHBgcGFyoFBAwGICgOFxQKDwkIBQIOAwZeCgUIBwUDBAMIBAMIVjIlBQVJCAhwUBAQEgkOCgkBDAkXFR0YJBgdGxQTDAxZBgIEHBATDxEGBgIGEwhMAwMDAYUREA0VCCUqCRITDhQUExMTGAsgBgEVAgoQFxgQCQoOBRMGBAZjNCAEAzQGB2JTDREWERMUFhEdGBcXEggHCwwUEBobHzMRAgQBBwcPEQ4QFAYQGBYMYAgOEREAAQAq/8MBhwIEAF4AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAXwAAAAUrEzQ3Njc2FxcWBwYHBgcGBwYVFBcWFxYXFjMyNzY3JyY1NDc2NzY3NjMyFxYXFhcWFRQHBgcGBwYHFxYVFAcGMQYHBgcGJycmMzI3Njc2MTY3NicnBwYjIicmJyYnJjUqCggYAwZpDwwUEA8KCAcFAwIEBgoHDBAaHQ0GAgUDDgsOEg8KDhEHCQgGCQURBQ8NEUYGBQEMDQ8PBgU+DhQPCg0HAQgDAQQnLQ4SHhogFxUKDAFgIysdNAcCHwQKEBQVGA4aGBAJCgcKAwMCBQcFFwkQEA8KEAsHBgYKBwkQEg8NDgkTDxANCaAUDhEQAxENDQsEBT4OBwcNAggLDAxtBwIOEBkcGh8YAAEAKv+tAYcCBAB9ABpBBABGAAEAAABGdi83GHYAMTC6AH4AAAAFKzc0NzY3Njc2NyYnJicmJyY1NDc2NzY3NhczMhcXFiMjIicnMDMiBwYHBgcGBxQXFhcWFzIXMzIXFxYHBgcGBwYHBhUUFxczMzMzNzc1NSY1NDc2NzY3Njc2FzIXFhcWFxYVFAcGBwY3BwcXFiMjIicnBgcGIyMiJyYnJicmNSoLChYaIxcVDQwXDxAJCAkJEBQaHheSBwEKAQkfBAIIAx8kIhUSCQgBBAQJBQ0BE0gFAh8FCissKCUfDg4CBQkSFxkdEwUFAQUJCBMIDxELCggGCQkGBQoHAgEYGDEFDCoFAjAFDQgXHxQbFx0VCwyaExoTGBUPCQUGBw8PDhUQEhkSFg4OCwkBB1MJAggFBwgJDAoPBgcFBQMEAwQ+CgIKEBATFRMSEwMEBhILBQYGBgYDBgwQCAgCAwEGBwkJDw4LCg8VCgMBFRJ2CwVqAgMCCwoWFxUYFgACADQAAAGcAgMAQQBcABpBBABGAAEAAABGdi83GHYAMTC6AF0AAAAFKxM3NzYXFxYHBwcUFxYXFhcWMzI3Njc3NyYnJicmJyY1NDc2NzY3NjMyFxYXFhUWFxYXFAcGBwYHBiMiJyYnJicmNTcUFxYXFhcWFzY3NjU0JyYnBgcGBzAHBgcGBzQFEAEKFQYBCAMICA8SDhIQEA4TEh8aExYWDwwGBQUGCwoSEhcSExIPAQcKBwcQDiMiIykpIhocDhIOCvUDBAMGBgQFCwgHBQYGBwkKAwEEAwECASxFjAsFCgMFXl0jKSQeIAwOBwgOJCYMExMVFxYYFBkaGRUQCwkPEBkBARctGzREMTIwLBQWFxonJDs5PBMNDRAFCQYEBBoeGhUMFBEOAwkKDAIGEgUfAAABABgAAAGPAgIAMwAaQQQARgABABsARnYvNxh2ADEwugA0ABsABSs3Njc2NzYXFxYHBgcGBwYHBgcUFxcWFxYzMjc3Njc2NzYXFxYHBwYHBgcGIyInJicmJyY3ISxPTGgGBTQFBj4wNx8pEBMGAgcLBwkIDhMmFBMPGgYFNQUGKxUWEhkOHSQhICgiBwoTvk9VUk4FBj4GBTQwMyQvGx8bBAQQCwQEAwgKDgwYBgdJBwQeDgkFBAIRDiEoHh8ZAAABAGj/1wF9AgQAcgAaQQQARgABAAAARnYvNxh2ADEwugBzAAAABSsTNDc2NzY3NjMyFxYXFhcWFRQHBgcGBwYjIicmJyYxJicmJyYXFjMyNzYzMjc2NzY3NjU1NSYnJicGBwYHBgcGFxQXFxYXFxcWFxYXFhUUBwYHBgcGBwYnJyY3Njc2NzQ3Njc2NTQnJicnJyYnJicmJyY3aAkJDxcZFx0YHR0RFwoMCQgTEhIWEwcOEwUCCgkJBQkWBAQGCQIBCxMKEQkFBAMDBQUVFBMOEAgGAQIIEwUlJhUNDwoJBQgJBAoIDAMESQ8ODQsJBAMIBgQHCA4aJBEUDwsQBwYGAZQZEhUPEggHCw8SERcTHhEQDgwLBgUCBgMBChAQDhoRAwQBAgIFCQkJCAIBAQIDBAEHCA4LCwsMBxMhGwYmKxgSExEUCxUUGA0NDQsHAgIgBggHDgoQAgIHDQoQCA4QEyUuDBoUGhQWExEAAgBTAAAA7gFyACYASwAaQQQARgABABQARnYvNxh2ADEwugBMABQABSsTNDc2NzYxNjc2MzIXFhcWMRYXJhcWBwYHBgcyByInJicmJyYnJjUHNDc2NzYxNjc2MzIXFhcWFxYVFAcGBwYHBiMiJyYnJicmJxQnaAMBCAEKEBAQCg4PCAEFBAEEBgMEDQkOARcTDREIAgEGAwMVAwQFAQkQEg8KDhEHCQYHBQULCREHEAsTEwcCAQUEAwEsDAoDEwMKBwYGCQkBCA8DGBMNEAsGBAMDBAUBAgwNGAfnDgoPCAIJCAYGCgcLDQwMEA8ODAYFAgIEBQECCBEBHwAAAfz9AbYARAIEAAwAGkEEAEYAAQABAEZ2LzcYdgAxMLoADQABAAUrASI1NTQzITIHBwYjIf0FCAgDNwkBCgEH/NMBtgg+CAk+BwACALwAAAIEAkIAKAB/ABpBBABGAAEAFQBGdi83GHYAMTC6AIAAFQAFKzc0NzY3NjE2NzY3NhcWFzAXFhcWFxYVFAcGBwYHBiMiJyYnJicmJyY1AzQ3Njc2NzYzMhcWFxYXFhUUBwYHBgcHFCMGBwYHBgcGFRQnJicmNTQ3Njc3Njc2NzY3NjU0JyYnJjEmJyYjIgcGBwYHBhUUFxYnFhcWJyYnJicmJyY1+gIFBAEFDg4NChARBwECCAgDAQYJBwkRBxAIDhEHAgEFBAI+DhAZHBofGCIaHxMaDw0FCAkLDyUBFRIYCQkGBAoTCggJCBBeBQUJAQMEAgMIBQMKCQkIGRceFBILCgIBAgQEEx8LEhIHBgMCPAgOEQcCBQYIBAEHCgcCBBIOBwIBCg4QBwYFAgIFBAECCA8HEAGCFxYXFRUKDA4QGBUbHCIQFBcSFRYzAQ8RFQkPDg8NCwMFFBAdGBUXFHMFBhECBQ4HDAEDCAIBCgUEDA8WExYUEgEKAwQKByEWBxESDQ8SCxcAAAIAPgAAAcYCBAA9AFIAGkEEAEYAAQAWAEZ2LzcYdgAxMLoAUwAWAAUrATQzMzIHBwMXFhcWJyYnJicmFyYnJjc1BgcGBwYHBiMiJyYnJicmNTQ3Njc3NhcXFgcHBxc3Njc2NTQ1NzUDFhcWMzI3NzY3NjcnBgcGFRQXFhcBYghUCgILHwoFBA8XFxIVDwEDEwUGBQoHEBEUFRQQExcUHBIPCxANIxQCCVMJBRUIaQUFAgEVwQYFBQgGEBsNDgUNXBIHCwMDBAH8CAk+/oAhCQYUBwcKDA8BAgsNCw0eDAcQDAoHBRQRJxshIBEnNC9KPgcDHwMIHxDBCgUEAgIBArw9/qIKBAMCCAgLBA2mMxwkFhIRDwgAAgA0/84CTQIEABoAqgAaQQQARgABAEgARnYvNxh2ADEwugCrAEgABSs3FRUXFzc3NzYzNzcnJyYnJiMiBwYHBgcGNRUTMzIXFhcXFhcWFRQHBzc2NzY3Njc3NzYzMzIHBwMUFxcwFRQXFhcWIyInJicmJyY1NwYjIicmJyYxBwcWFxYXFgcHBjU1NCcnBgcGBwYHMgciJyYnJicmNTQ3Njc2NzYXMhcWFxYXFzc2NzY3NicwNTU1JzAnFjUUJycmFwYHBgcGJycmNzY3NjMyFxYXFxd4CAgFCAsBAQo1DxQDBwIOBg4HCAQCA/YHBQICDw4CBgMFDAgICwsOCgIKCwEHUwoCCx8DCAQCDA4UHRUXDhIJCBMRCg8OEAkFGjgQDwscAgQ+DQobChQMDQgPARcUEg0TEggHBQYKBQ4OEgoQCxMSEykXDQkRAwQEBgEMDQgQCQwNDgcFBkkHBhIWEx4TGSAXAwavEAEICAEGCQEDLA8WAwMBAgIECgcVAh8BFwMDGxgEDgkIDxgjAQIFAwgEAoY+Bwk+/pMDChkDAgcEDA4JCA8LDw4TiAMGBQYDGjgbIRVGBQQ0CxEqCihSBw0IBwUEAw0IGBceGikTEw4NDwwLAgkHEQsSJhgQDxcQERUCFREGAhgeEAoGBQIFBwkIBgU/BgYSCAcOExUCBgACAC//jgGxAgQAJgBsABpBBABGAAEANgBGdi83GHYAMTC6AG0ANgAFKwE2FxcWFRYXFxQHBgcGBwYHIicnJjMyNzY3Mgc2NzY1NCcmJyY3NwcHNgcGBxQHFBcWFxYxFzAXFhcWFxcWBxQHBgcGJycmMzI3Njc2NzYnNCcmFyYnJiciNSYnJyYnJjUmNTQ3Nzc2FxcWBwcBjgsDCAIEBAMNCRgXIhcnBAM0Bw4ZIBwPAQISDAkFBwgCAz+uPgECAwQDBAUHAogBDwINAgkEAg4OHAMEaCUoERQSDQ8IBgECAQIBBgMHAQYDvAQGAwUEQBQDCFQIAwsCAgsQRxcoESc9GBIPDA8JBwIEVAwFBwcBDhISERccIBMGAz5HvAIDBQ4BEw0JCAMBaQERAxEFHxAKHBYYEAICKg8FBgkLCgsMBwoDBAQHAwYBBwOIAwkFBwoNDAm/PQkDHwMIHwABACr/wgGxAgQAlgAaQQQARgABAEAARnYvNxh2ADEwugCXAEAABSsBFRUUIyMjBgcGBwYHBgcGMQYHBhUUFxcWFxYXNjc2MzIXFhcWFxYVFAcGBwYHBgcGJycmNTU0FxcWIzMzMjc2NzAHNjc2FTU1FBcmJyYjIgcGBwYHBgcUFxYXFhcWMzI3Njc2BwcGBwYHBiMiJyYnJicmNTQ3Njc2NzY3JyYnJicmNTQ3Njc2NzY3NzU0MTc2MzMyFRUHAZEIAgYKExcWIiAbCAIUCgYCBwIJAg0KGw0WIhkaGBgJDAkIEQoQEhYFA0kCDQgKAgsKBwgMCAEEAwMCBQMCBSMoKRoeDQ0CBwcNEBgYDywpJx4RCBQCAyAiIiYkJSEhHA8NCQkPFxcRDxIUCQgJBgoJER4YIRRWCwEHSQgLAXQCCAgFBQgDBAcFBAEGBgUGAwQJAwUBBwMEAggHEhgXGB0REA4LEAsNBAEDSQIECxAKBgMDCAgDCQ0dAggDBAIFAgEKDRIUFxcfDA0MCAgHBQUGCgUQKgQBCQUGCgsVFhwdIBgVGRMWDwwHBwoJCxUQCgwODAsMBwkEFBkBPgcIPkoAAf7cAfQA1AL0ADIAGkEEAEYAAQAFAEZ2LzcYdgAxMLoAMwAFAAUrAyInJicmJyYnJjU0NzY3Njc2MzIXFhcXFxYjIyInJyYnJgciBwYHBgcGBxUVFhcWMxUj8gICDgYJBQgBAxcTLSwdIBkeIBwoR1YLER8EAkk7ISQLGxoXIxwRDQECBQEFKgH0AQgGCQwUAhUCGBwYIiEPERENI0xmDQJJMBYXAQwKHBcXERAKBwEDARAAAQAqAAACBAIEAHsAGkEEAEYAAQArAEZ2LzcYdgAxMLoAfAArAAUrARQHBgcGBwYjIyMWFxYXFhcWFzI3Njc2NzY3NzU0MzMyFRUDFBcXFhUUFxYXFicmJyYnJhcmJyYnNQYHBgcGBwYjIicmJyYnJicmJyc0NzYzMhcWFxYzMjc2NzY3Njc0JyYnJicnBgcGBwYnJyY3Njc2MzIXFhcWFxYHFQFTDg0dFh4aKSQSAQYHEA8NDRAcGx4XHhsXFQsIUwgqAggBAwcHLzUYFhUKAQMQCggCCw0THBsRFRYUEhIWFhISEQsIDQUHEAECAxkJDR4ZGRMLEgsJAwMCBQwQEgoMCQUGSQcHGBcWHhMWHBQcDBACAWodFhYREQgHDA4UGhMICAIKCxIbHhslnD0ICD7+fQQFEgIBAQQFBBsMBggJCgECChAMFCALDBISCwQGCQcRERUUGxYYMiIQFgEBBgIIBw4HEAsODAoLAQMDAwcFBwoGBT8GBhMHBw4UFRcUGBYKAAIAPv/HAbECBAAeAIYAGkEEAEYAAQAwAEZ2LzcYdgAxMLoAhwAwAAUrNxYXFjEyNzc2NzcmJyYnJicmByIHBgcGBwYVFBcWFyUXFxYVFRUUBwYHBjEHBxcWFRUVFAcGBwcGIyInJicmMSY1NCcnBwcGBwYjIicmJyYnJjcwFTQ3Njc2NzY3NjMyFxYXFhcWFzY3Njc3Nic1NScjIyIHBgcGJycmNzY3NjMyFxYXFhcXggEIBAQJFg8JGgMICAgHBAUJCgkHCwkGBAMDBAEXCwsCBQQNASwvPQEEBQUoAgcGBgMFAgQIFRUcDBcJEBcTEgoQBgYGBQYLAQIOEhYNDw0RDRQRDwYRDA4KCAMBBgEQDA8NBgUGSQcGEhYTHhkXGxkMDg+nAgsDBA4PCyEKDgwJBgECAQQECwgODRUJCgsJ9AsLAgQHEwwTDBwCNDGXAgELCggGCQQdCQUBAgEECiAzWw4TBgUCDxAaGh4eIQIVFBISAgEJBwYKCQ8PExMLERATEx8SCwsHBgUGBwYFPwYGEggHDg8ZDBIVAAABADT/9gI4AgQAlQAaQQQARgABAAAARnYvNxh2ADEwugCWAAAABSs3NDc2NzY3NjMyFxYXFhcWFRQnJyYnMBcnJjMiBwYHBgcGFRQXFhcWJxYXFjMyNzY3Njc2NzY3Njc2NzY3NzU0MzMyBwcVFhcWFxYXFhUUBwYHBgcGIyInJicwJyYnJjU0NzY3NhUUFxYXFhcWFzI3Njc2NzY1NCcmJyYnJiMiBwYHBgcGBwYHBgcGBwYjIicmJyYnJjU0Cg0UHx8fJxQODA0LBgUPCgQGAw8VCBkfGBMUCQoFBgcDAQ0FCAgMEhITDw8OEgcQChQMFxAVCQhTCQEKCgkMCgYDAgoMFRcYGB0VFBgNAgsGBQUHCg8FBQgKCgcKExAOEQ4IBwIDBBEIDAgPEBMREAwLDBwOFxMTFRUSHRYYEBIHB5o0Ky0eIw8RDQgZERYYGB4aEgUGAQcDCgsTFRcZHQwPDQYDAhMEBgkMExQZFSQVHRMaERUNDEU9CAk+QgQKDxsUHxMvJSskIh4NDQUICQMSEhYTGRgZDhUaEBMLCREHBgEHBhERFRMUDxcQDQsEBAcKDRUVEh43FCITGBAODhAaFxkYJAAAAgA0AAAB0AIEAEEAZwAaQQQARgABAAAARnYvNxh2ADEwugBoAAAABSs3NDc2NzY3NjcyFxYXFhcWFRU3NjU3NzYzMzIHBwMUFxcWFRQXFhcWIyInJicmJyY3NwYHBgcGBwYjIicmJyYnJjUXNTQnJicmJyYjIgcGBwYHBhcUFxYnFhcWFxY3NjMyNzY3Njc2NzQOEBkdGBwcGBMTERIIBwkHCgsBB1MJAQogAggBBAQJGh4dFRcNDg4LAgYGChMVGBMTGhgXFBcSDgvwBQUKBAYGCBgXExYMCggBAgECAgUJCAcJAgENEBELDREVCdghHiMXIQ4QAQsLFhgXFx0FEBINkz4HCT7+iAQFEgIBBwcFBQ8JCA0JEA8MOAoNGBAYCAwSDiMXISIcCBMQFBIPBwQFCQgVER4eIQYKAwQFBQkCAgQBBQYICBEVDAABADQAAAGmAgQAWgAaQQQARgABABoARnYvNxh2ADEwugBbABoABSsBNDMzMgcHAzAXFicXFhcWFxYnJicmJyYnJjc3BwYHMAcHBicwMyInJicmJyY1NDc2Nzc2FxcWBwcGBwcUBwcGNRQHBgcGFRQXFhcWFyIXMjc2NzY3Njc0FTc1AUMIUwkBCh8CAQIIBAcEBRUdIg4VEBcFCgIDBA0EAhIMBgIeGh0ZHxEREBAgHwQHSQkICQwIFAIGAwEIBwUDAwMFBQERCQsLGR0NDQUVAfwICT7+kwoDBBINDAkFFQcIBQgKGQgRCw0EDQMBCAUCERAfGRsXGS4xNkA+BwQqBQgIFBU9AQIICgIBAhUlKSEJCgsGBQICCQYZFw8QDwECvD0AAgA0AAAB+gIEAHgAmwAaQQQARgABABEARnYvNxh2ADEwugCcABEABSsBNjMzMgcHBxYXFxUVFAcGBwYHBiMiJyYnJicmNTQ3Njc2NzY3JycmMSYnJjU0NzY3Njc2Nzc2FxcWBwcGBwYHBhUUFxYXMzMyFxcXFxYVFAcGBwYHBgcGFRQXFhcWFxYzMjc2Nzc3JicmJyYnJjcmNzY3Njc2NzU3EzY3Njc2NTU1NDEmIwYHBgcGBwYHFBcWFxYVFBcWFzY3NjcBlgEHVAoCCwoFBQsWFSwlJioiJSQnHCYTEwoJDgsYDgoPHwMKBwUCAgcDCwgLPgYGPwYGKBgJDAMEBAQHFR0EAgsLCAMEFhgXDBcHCgQECwkMDA0QGhwVKCAKCQ0EBQMDAQQBBAoJExIQChYBAQgGBAEBDA0OCAYIAgICAgUBBAYCCAUJAwH9Bwk+ZQkKIicuIiMjJh8QEQ4QGCAeHh0PDRAOCxIKBgcSAg4UEBIFCgYOBw8LCz4GBj4GBiUUBhMHDAgHBwUEAw0UDgYEBQIMExENEgwODQkJBwsJBgQFBwgXFggNFRMREhUSDAwTDg0RDglEP/7KAgEHDQoQGg8CAQUHCAkFDgQOBQ4ICwIBAgcJAgkGDQYAAAIAKgAAAdACBABWAG4AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAbwAAAAUrNzQ3Njc2NzYzMhcWFxYXFhcWIyMiNTQnJicmJyYxJgcGBwcHFzc3Njc2NTc1NDMzMhUVAxQXFhcWFxYXFicmJyYnJicmNzUGBwYHBgcGJyInJicmJyY1FxQXFhczMzMzNjc2NycGBwYHBjEGBwYVKhEOISAiICEVFhYOEAsLBgEJIAgCAwQMBQQDFAQMFRBKGB8JBgQLCFMIKgMDBAIKBwklKyIOFw8XCAkFCA0YEBQWGRUXFxQXGQ8NTgIBBQgSFRQQCgoHSgQHCgIBCAcF2CMgHiIgEBELDxMQHBwkCQgJEw8FEQYEAQMBBRUQeB4iDw4PDZ49CAg+/pIICgsJBQoGBhkKCAUICxIODQ4UCQwTCA8JCQESDiMcIB8bSQUFAgsGBgUHbQcNFgcDDBIQDAADACoAAAIOAk0AWAB8AJMAGkEEAEYAAQAXAEZ2LzcYdgAxMLoAlAAXAAUrATQzMzIVFQMUFxYXFicmJyYnMCcmJyY1NwcGBwYHBgcGIyInJicmJyY1NDc2NzY3Njc3NQcGBwYHMgciJyYnJicmNTQ3Njc2NzYXMhcWFxYXFhUXFgc3NzUFFBcWFxcWNzAzMjc2Bzc2MzI3NjcnJjUmJyYjIgcGBwYHBgcXBwYHBhUUFxYXMzMyNzYHNjc2NzY3NwGrCFMIKQcFEBsiIg4XDwIJBwYJQgENDRwXHhopGRgZDhEJCAYFCwgSEA6CCAkNBw8BFwwVERwQEgwSDyEcGh4ZDxAPFhcJDAgDAUQK/uwECQYIAwICAQoDBBICAQMICgwHAgcCAgIKCAsRDQkGAlMjGBUNAgEDCRMGCgMEBAcJCAkDBAH8CAg+/ocQEAoNFggIBQgLAw8PEgixGSMdHxUXCgsFBwoPFRASCg4MCwgMCQUxPAYGCAUEAwkHEQ8WFgoYGRkaHAwPAQ0IGBYRExRNHR0aWj1UAQcLBgcCAQIBAggBBggMJwoIFAMDBgYREBELDd0OCw8IAQIGAQQCAQIBBgkLDQYPAAABADT/9wHQAgQATwAaQQQARgABAAAARnYvNxh2ADEwugBQAAAABSs3NDc2NzY3NjcwMzI3Njc1NDMzMgcHAxQXFxYXFhcWJyYnJicmJyYnNDU3BwcGBwYHIgcGBwYHBhcUFxYXFjEWFxYXFgcHBicmJyYnJicmNTQLDxIPFRAZAi0xLjIIUwkBCiADCAMGAwcXHxcSDhQRCQgCFA0kDhkaFhIQCg0NCgcBBQcHAQUMCxcICxUEBCQSFwoPCQfjGRsdEg8MCQgQDh5OCAk+/p0IDB0IBwUHFwkHCggSCRELFQEB1wcSBgUIAwcFEA0SDgwXGh4MAhQTERcIBQoCAx8ZHx4dIBofAAACACoAAAIjAiMAbACRABpBBABGAAEAAABGdi83GHYAMTC6AJIAAAAFKxM0NzY3NDM2Nzc2MzMyNzcmJyYnJicmNTQ3Njc2NzYXMhcWFxYXFhUUBwYHBgcGIyMjIyMiNTMUFxYXFhcWFzI3Njc2NzY3Nzc2MzMyBwcDFBcWFxYjIicmJyYnJjU3BwYHBgcHBicmJyYnJic3FBcWFxYXFjM2NzY3NDc2NzY1NCcwIyI1NDEmMwYHBgcGBwYVKgEGBQEGBAcEBSoOEwsECBMKCQcGCw8TDxQWFhcXEiAgERIRDyMbKSgpNAgDCAoQCQkUERgUHBEcGR4VHBcSCwoBB1MJAQofBQQKBw4eEhMKDQwKBxQXFyIWNCgiIhoaEBAFogIDAgYFAgoOCQoEAQsFBAECCAMBDxMMCwkDBgEgAwIKBwEEAgcEAwICBQ4PDhIWDBUWFg4PCgoCDgkeFBQVEyIaHBcYEA0IFxUREA0ICAEIBxAQGhcYrz8HCT7+kxAUDxEMCQgPCRASEDATFA8OBg0BFBQmHiorLGkBCgoDBgIBBQkJDAEBEgwPDgEBCAIBAwkGCwoKDQ4AAAIANP/NAgQCBAAZAIsAGkEEAEYAAQBAAEZ2LzcYdgAxMLoAjABAAAUrJTY3Nic0MTAjIicmJyYjIgcGBwYHBhc3NjcTFAcGBxQHBgcwBzYHBgcGNwcGBwYHBjcGBwYHFBcWFxYXFhcyNzY3JyY3NDc2NzY3NhcyFxYXFhcWFRQHBgcGBwYHFxYXFhcWMzIHBwYnJyYnJicnByInJicmJyY1NDc2NzY3Njc3MDMzNTc2MzMyFRUBjxEGBgECBAICBwEFFA0PCAkDAgMdERBLAgQEAgYFAgIZEA0DArsUDxAIAgEHBwICBwUOCxcMGQ0PEQcHAwEIBxIPHB0cFBAQEBEQCwwNFBYcGR4NDQYJDQwOGBMqBQQXFQkLDBNDJyEgHBkQDQkIEBIRFBXRAwIKAQdJCKEMBwgHAwMCBAEHCAwPEAoQEAoLAR0NDg4FAwULBAEBDgsHAgE/CgsPDAMBBw4HExEQCgoOCgYCAwMCHhELGRoWGQ8LCQELChYMGBYVDBAOEBYQDQoUEQUJBgQOHwMCDQsHCxEhCg4MHB0nJiQYEhUQEA0PCUoNPwcIPgACADQAAAIEAiMAhwCmABpBBABGAAEAAABGdi83GHYAMTC6AKcAAAAFKzc0NzY3Njc2NycmJyYnJjc0NzY3Njc2FzAXFhcWFxYXFhcWMRQHBgcGBwYjIicmJycmJwcGBxUVFBcWFxYXFxYXFxYHBgcGBwYHBhUUFxYnFhcWFxYXMjc2NzY3Njc3NTQzMzIVFQMUFxYXFiMiJyYnJicmNzAVNQYHBgcGBwYnIicmJyYnJjUTFhcWMzI3Njc2MzI3Njc0JyYnJyYHMCMiBwcGBwYHNAkIERIWEBkgGAUTBgoCDgwdJBohGQMYGBgOGgUIBAEJCQ8QExYMDQoCFCEMEAYEAQUJDQwPLAMCHwUKHhwdGRMJCgIBAgEGAQsEFRkaGSEdGhkVFQhTCCoHCA8OFB0VFw0UBgYFCQ8bFBMYGhMbHhwiGw8NpgUKDA0GDggLAgEBAwUDAgMCCQMCAgEOGAcLBgivFA8SDxIMCQkVEgYVCRAMHBkWGB0LDwEBCQ4QDxQGBwoDDxQSDwoIBgMBCBQHDQIDAREVAwQJCAUFCgEDPgoCBgoLDg4RDxQGCgMEBAcCAwECDAocFRwbJLo9CAg+/pITEBAPDgkIDQ0QERECFAoNFwwOCgkBDgsdGRsaFgEPBAUEAgIFAQMFBgEGBQIHAgECCAMIBQcAAAIAHwAAAjgCBABCAFwAGkEEAEYAAQANAEZ2LzcYdgAxMLoAXQANAAUrATYXFhcWFxYXFhcUBwYHBgcGIyInJicmJyY1NDc2Nzc3NhcXFgcHBwYHBhcWFxYzMjc2NzY3Njc2NzY1NCcmJzQ1Nxc2MzMyFRUDFRUWFxYXFicmJyYnJicmNRM3AU0DCwoKCgQIBwMCERAfISYmKyIbFxoXCgsFBwkrFAIIUwoFFT4IBAMFBgUFBxwcGRMWFRMHCQcFAgIGCpIBB0kIHwMIBwklKyIOFw8PCgkfCgH9EAsKFhgWGCkYLzAsLSMhEBEODB4WHhopFBweHGo+BwIVAgopphUdHBUXBQgIBw4RGhkWGiEgFg4XChgBAj4ABwg+/ocQDQUIBgYZCggFCAsJDgwOAW4+AAEAKgAAAZwCBABcABpBBABGAAEAIgBGdi83GHYAMTC6AF0AIgAFKwEUBwYHFAcUBwcGBwcHBwcGBwcGBwYVFBcWFxYxFhcWMzI3Njc2NzY3NhcXFAcGBwYHBgcGIyInJicmJyY1NDc2NzY3NjcyBzY3NjcwMzI3MDc1NDE3NjMzMhUVBwGRAgIGAgEJAQJZOh0WBxQVBAMDBAQJAgkMDA0SHhwfLQcQBg0CCgEJExMUFBoOJCYhJBgaDw0FAw4MDRAPAQMXMjY1AgIGBAsBB0kICwF0Bw4HDgQIAQELAQEiEwoKBBASDw4dAQcHBQUBCQYECAgMIAYNCxYZaQQCDREQCAYDAg4PGh4lJiQTEwsSEAsNBQITFBYOAgQ7AT4HCD5KAAACACoAAAHQAgQAIwBXABpBBABGAAEAIwBGdi83GHYAMTC6AFgAIwAFKzcWMRYXFjMyNzY3Njc2NTQnJicmJyYnBwYHBgcGBwYVFBcWFyUUBwYxBiMHFxcWFxYVFAcGBwYHBiMiJyYnJicmNTQ3Njc2NzY3Nzc1NDE3NjMzMhUVBxWJAgkMDA0gHiAlHQ8PBAQMDQsNE28PDAkLDwoGBwcNATIDAQQIOyUkCwcFEQ4jJysrLiggHxwdDQwPDhohDhckkAcLAQdJCAttAQkGBAsJFRIWFRkECQcRDQkMDjIFCgcQDBQNDg8KDQf9BgYCBBElJBYVFBAoIB8cFgwKEQ4iISknMRMUExUYCA8QKgccAT4HCD5KCgAAAQAfAAABuwIEAHEAGkEEAEYAAQAeAEZ2LzcYdgAxMLoAcgAeAAUrARUUBwYHBwYjIyMGBzIHBwYHBjEwFxYXMhcWFxcWJxYXFhcWFxYVFAcGBwYHBiMiJyYnJicmJyY3NzYVFBcWFxYXFjcyNzY3Njc2BzY1NCcmJyInJicmJyYnJicmJyY1NDc2NzY3Njc3NTc2MzMyFRUHAbECAQIIAgQCBggNARcpIQsMBgwSAgEOEB4FAwsSDwgKCAYOCx4XJSYgKSEhIiAWFgoBBh8LDAscGxYaFxUYFA0SDQECCQcIDQEBBxMXFBYPFAkJCAYKDA0OGRYaQgoBB0kICgF0CgQCAQEIAgQEAwoLBgYDBgQBCggNAgIHEQ8NCRMSDh4XFhgTDgsRDiEgKyo2CAILBAwaGhcjGwoNAQUGCQkNAQMNDAwNDAgCCAsNCAYHCgkJDg4KDA4OCQoJCAUTGj8HCD5KAAACACoAAAHQAgQAHwCBABpBBABGAAEAOwBGdi83GHYAMTC6AIIAOwAFKyUwFxYXFjE2NzY3Njc2NzU1NQYHBgcGBwYHFBcWJxYXNxUHMxQHBgcGBwYxBicHBgcGBwYHBhUUFxYXFhcWMzI3NzA1JicmJyYnJicmNTQ3Njc2NzYXMhcWFxYXFhUUBwYHBgcGIyInJicmJyY1NDc2NzY3Njc3NTc2MzMyFRUUMQcBJwECCAMQEg8ICAYDAg8OGg8ICAkDAgECAQafEBAFAQYBAQEGCIYwGSAbEA4JBQUJEQ4QFAYTIQEECwUGBQcLBgsPExQaHhcYEhMSEwcHEQ4kHiorLSYhJBggDxEODxoTHxkqlwoBB0kICmsCBQgDBAsLDAwUDxcHAgoFBw0MCA0RCgUJAwQEB/0GAgkFAQIEAgIGAh8NDxIZEBgVEREQDgkRBgYCBwECAwkGBgsIGRIIGBoaDg4LCQEMCRgTFBMeIhwZGBQNCg4PGh0hKCceGh4YExINDigkPwcIaAIqAAACACoAAAH6AgQARwBtABpBBABGAAEAGwBGdi83GHYAMTC6AG4AGwAFKwE2MzMyFRUDMBcWJxYXFxcWJyYnJicmJyY3NwcWFxYVFAcGBwYHBiciJyYnJicmNTQ3Njc2NzY3NwYxNjc2Mzc2NzY3NTQxNwEUFxYXFhcWFyYXMjc2NzY3NjU0JyYnJjU0JyYnBwYHBgcGBwYVAaEBB0kIKgIBAgQECgoOFh0RFgkTBgoCFHwTDw0JChARERgUIhwdHBULDAUEDAwOEA/6AwMJAQEIBwIBBwv+zQQECQEBAQcDCxUWFA8OBwYCBAMBBAQJQgUNDQcDBAIB/QcIPv6HCgMECgcSDBIFBwcJCxUJEQvjLR8mKCAZEBMKDwkJAQwJFxYcHx0VFBAUEQsNBVwBAwYBAgcCAQcSAT7+iAcHBQUBAQEFAgQFBgkJDg0UAQoLBQEDCgoIDhwCDQ0LBRAJEgAAAQBJAAACfgL0AEwAGkEEAEYAAQAsAEZ2LzcYdgAxMLoATQAsAAUrEzYzMycmJyYnJhcmNTQ3Njc2NzYzMhcWFxcWFxcWBwcGJycmJyYjIgcGBwYHBhUVFRcwIzMyFRUDMBcWJxYXFxcWIyInJicmJyY3EzdzAQcIBQQGBQMCAQMRDiIiGRoZERAUDikbENAKDBUEA9AcHhobCQ8QGxwMCgYDFQgqAgECBAQKCgoQHRUWDRQGBQQfCwH9BwoHDgsGBAMPARkaGSIiDhEFBwoXEgydBwYKAgJ9DwgHCwwbFhAPDgsGBgg+/ocKAwQKBxIMDQkIDQ4NDAwBbj4AAv6fAfQAWAL+ACIAcQAaQQQARgABAB0ARnYvNxh2ADEwugByAB0ABSsDNDc2NzAHNjc2NzIXFhcWFxYVFAcGBwYHBgciJyYnJicmNQciJycnJicmMSYnJiMiBwYHBicnJjc3NjMyFxYXFhcWFxc2NzY3Njc2MzIXFhcWJxYXFhcWBwcGJyYnFicmJyYnJgciBwYHBgcGBxcWIyMqAwUFAQUOChILDAsFCQYHBgULBAwFEBMKDgUHAwMhBAJUHAsLAgoJCQcOEQ8OBwMfBAkoIgEKDg4ICQwOByIGCA8UDBgWFQ8NEA4BAwsTDwoDBAsFBQYKCBUDAQUFBwcODg0QDwoHBzELER8CTwwJDAUDCwgEAgYICAUKCQ4PDgsHBAUCAgMEBwoJEwhbA2gZCQYBCgUEAwMFAgdJCQIIAwYICQQJCgczEg4YDhEQCwoJDgECBxEPEAYECwUEBAQDBQEBBQICAQcGEA8UDxo7DQAAAwAf/9YBpgIEAB8AgACPABpBBABGAAEAJQBGdi83GHYAMTC6AJAAJQAFKzcWFxYzMjc2NzY3NjcmJycmJyYnBgcGBwYHBhUwFxYXJQYHBgcGBwcWFxYXFiMjIyInJyY1JycGBwYjIicmJyYnJjU0NzY3Njc2MzIXFhcXFzc3Nzc3MBU0Nzc3Njc2NTQnJicmJyYnBgcGBwYnJyY3Njc2MzIXFhcWFxYVFAcGByciNTU3NjMzMgcHBwYjI3YGBAQBCRMKCwYNBAoCCg0HDRQIAgYJBwMDAgIDAwEPBQgBEAYVIAsTEhYEDBINBwgLAxIfExUcHxAWFRQXCQwFBwsJEBIPDxMQESolDA0DCAgCFRUJBgQCAgMFBQcELiQlJwgDIAMIHi8wIhMUFBQTDAwJBxFPCAoBB1QKAgsKAQdJoAoGAwICBQMJAwoDDRMEBAkCAQMGCAMKBhEIBAM+CwgBCwkXHBItJzwLBAkCATVVCAUFCwwUHBYVExAPEAsJCAYFBwojIQwNAwgIBAQCFRUICggJAwQDAwEDAwQBCgkVBAhTCQIICAUPDhoZGxsUFA8QEI8IST8HCT5JBwAAAQAgAAACVwIEAIUAGkEEAEYAAQAlAEZ2LzcYdgAxMLoAhgAlAAUrATc1NzYzMzIHBwMVFRYXFjEiFyYnJicmJyY1NzYVFAcGIyMjIyMiJycnFjUUBwYHBgcGIyInJicmJyYnJjc3NhcXFxYXFjMyNzY3NjE2NzY1NCcmJyYnJiMiJyYHBgcGBwYHBicnJjc2NzY3Njc2FzIXFhcWFxYXJiMzMzMzMjc2NzY3NjcB4AoKAQdTCQEKHwIGBEdFGhMRCg4OCgsQBQQKFBULCgQCCgsODgsdFB4iGhgWFRYdGB0YAgIVBwcnIRALCwgfGRsQARQICgUIBwYDBAEEAgEKCxUNEA0RCwMVAQUEEg4HDAwOEhYWFBcPDQ0EAQcCCAIICxMWCAcICgIBLyhnPwcJPv5+EQsDCQMQBggHCQkSEhB+t7gJBQQCCgsOFCEeGh8UDgsODRwWISYsBAQfCgo5LhAGBggIDQEKDQ4TBg8QCwkDBAMBAgEKBQsIEQsPXgYDAggIAwYDBAILCxUNHR4bBwIEAwQICgYAAwAWAAACIwIZAFAAeADAABpBBABGAAEASQBGdi83GHYAMTC6AMEASQAFKwEnBwcGJycmMzc2NzAzMjc3JyYnJicmJzQ3Njc2NzYXMhcWFzIVFhcWFxQHBgcHBxc3NzYzMzIHBwMUFxYXFhUUFxYXFiMiJyYnJicmNTU3JycWFxYxMDc3Njc3Njc2NyYxJjMiFTQnMCMjIgcGBwYzBgcGFxYVFRUHJjc3NhcWFxYXFhcWMzI3Njc2BzY3Nic1NyM0MSYxIgcGBwYxBgcGJycmNzY3NjMyFxYXFhcWFRQHBgcGBwYjIicmJyYnJicBHSc1bgYDKgcOLg0XAg4NBwYJBAcKBAILChcUGh4XFxYVFgERCAcCCQcSHg1yFAoBB1MJAQofAgMCAwQECRoeHRUWDQ4OCgqDXAQDBhMkCxUVBgMGAwUQFAgBAhQXEBYSAgETBwUDAasCAgoFCA8SFREQGBgQDQ4PDgMCEAYHARAQAgkKBwoKCQEIBh8DBRIRFxQREhIPCQgGCAgREBgTHiAeGx4ZGBYPAQUeDxoBBUkMAgIGAwIFCQgGEgkPGBMTEg4LCQEIBxIBFhYRGw0SDhcbCkXOPgcJPv5+AQYFAgIEBwcFBQ8JCA0JEA4MH0VQdAMCAgUNCQsMBgUIBQQQCAEBBwgOAQoJBwYCAQoG4wMEFQwKExEQCQgHBQcHDwQCCwkLDQkCAgEDAgQKEQIMDD4GBBEICQkKDwgSEBAcFhYRFgoMCAcRDhgWGwAAAwAqAAACOAIEACEAQQCJABpBBABGAAEAMgBGdi83GHYAMTC6AIoAMgAFKzcWFxYzMDMyNzY3Njc2NycmJyYnJiMiBwYHBgcGFxQXFhcBNjMzMhUVAxQHBhUUFzAXFhcWFxYjIicmJyYnJjUTNwcwFxYXFhcWFxYVFAcGBwYHBgciJyYnJicmNTQ3Njc2NzY3MhcWFxYXFhc2NTQnJicmIyIHBgcGJycmNzc3NhcmFzAXJiMzM4sFBAICAg0QDg4QDAkLCAUEBgkFBgkMFw0PBwcBAgEFAVQBB0kIHwIDAwECCQYEBw4QFBQNEQ0NHwrdAx0UFw8WCQwRECAcKiQtHRYXEBINDAsMFBAfHRcSEA4MDBAFCQYLAgcDAQ8TDQoIBB8FCxUoBQMDCwEBAwIIvwUCAQUFCgoNCxUSCQkDAwIHCwsRCgwGBw4EDAE+Bwg+/ocCAgQBAQMDBBAOBwwLEBENERELAVk+AwELExQaIRcYEiwkKCAdEg8CCwwUDhwbHxMaGBQNDg0ECQgRCREHDhoVIykFBwMFBQkHCT8LAQIIAQQECwICAAMAKgAAAjgCBAAhAEEAiQAaQQQARgABADIARnYvNxh2ADEwugCKADIABSs3FhcWMzAzMjc2NzY3NjcnJicmJyYjIgcGBwYHBhcUFxYXATYzMzIVFQMUBwYVFBcwFxYXFhcWIyInJicmJyY1EzcHMBcWFxYXFhcWFRQHBgcGBwYHIicmJyYnJjU0NzY3Njc2NzIXFhcWFxYXNjU0JyYnJiMiBwYHBicnJjc3NzYXJhcwFyYjMzOLBQQCAgINEA4OEAwJCwgFBAYJBQYJDBcNDwcHAQIBBQFUAQdJCB8CAwMBAgkGBAcOEBQUDRENDR8K3QMdFBcPFgkMERAgHCokLR0WFxASDQwLDBQQHx0XEhAODAwQBQkGCwIHAwEPEw0KCAQfBQsVKAUDAwsBAQMCCL8FAgEFBQoKDQsVEgkJAwMCBwsLEQoMBgcOBAwBPgcIPv6HAgIEAQEDAwQQDgcMCxARDRERCwFZPgMBCxMUGiEXGBIsJCggHRIPAgsMFA4cGx8TGhgUDQ4NBAkIEQkRBw4aFSMpBQcDBQUJBwk/CwECCAEEBAsCAgABADQAAAHlAgQAiAAaQQQARgABABwARnYvNxh2ADEwugCJABwABSsBNjMzMgcHAxQHBhUUFxYXFhcWJyYnJicmFyYnJjU0MTcHBgcwBwYHByMmJyYnJicmNzAVNDc2NzY3Njc3JyYnJicmNTQ3NjcwBzY3Njc3NhcXFgcHBgcGBwY3BgcGFRQXFxYXFjM3NhcXFgcHBgcGBwYxBgcGFRQXFhcWFxYzMjc2NzY3Njc3NwGBAQdUCgILHwIDBAMHAwcVHRgWFQoBAxEJCQUQCh0CHgsrGRMaExcbCwwGAgYDCAYHDi4UCRIICQcGCgcBCAYLB0oGBTQGBgoSExIHAgEKBQQCBwIIAwoqBgMfBQlzCQYKAgEKBQQCAgUCCAMMHxwjGiARFxMKCgH9Bwk+/ogCAgQEBgkICAUHFQcGCAkKAQILDAwOAhsOCRcBDgQOBBMOHRsZGxYCBw4TBQ4GBwcQDAYQCAsMBgoOEQcCDQkPBz4FBTQGBgoNExILAwEKCQkIAwQJAwMBCgEFPgkDKgUGCgUDCgkJCAkFBQcDAwEMEBYiFx0jpT8ABAAf/+ECtQIuAFIAbwCLAKoAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAqwAAAAUrNzQ3Njc2NzYzMhcWFxYXFhc3JicmJyYnJjU0NzY3Njc2MzIXFhcWFxYXFAcGBwYHBgcWFxYXFgcHBjU0JyYnJicmJwYHBgcGBwYjIicmJyYnJjUXFhUVFTQjMzMyNzY3Njc2NycnIyMiBwYHBgcGFzcUFxYXFhcWFzc2NzQnJicmJyYzIgcGBwYHBhUlIicnJjMzMgcHBiMjAxUVFxYXFicmJyYnJicmNxMjHwUICQoQEg8VFBQPFRMODxIaGh0PFwkMDAkXEhYVHB4aGxwdEg8CCAcRDRwVHBwUFgoBCD4JBQcIBgoICwkRDxAJFhIIExMWExoGDFgBCAMIDg0PBhANBwgGDwsTDgoHBAkCAgN0BQYHCxILDCAKBwQDDAQEEwIQEw8GCAYFAQcEAyoID+UJAQoBB00eCQQGFBwSFxMNFQUFBBUC2BEQFg0KCAYFBgoGCwgNGAYLDxUXFxgdHhUVERYKDA4MHBgcGRYbHBkdFyEcHCIwND4IAQoBCRccHhQbExAMCQwKBQYKBgsNFCEMEg8lAgIIAwgDAwQGBwQHBQgDAgQJBwgHzAwPDQYIBwMBPRcZCAgFDAQCAwUGBw0SFg83BD4MCT4H/o8QDBAFBhQGBA0LDQ4MCw0BWwADABUAAAIZAgQAMQBIAFsAGkEEAEYAAQAEAEZ2LzcYdgAxMLoAXAAEAAUrNzQ3NjcjIjc3NjMhMhUVFCMjAxcWFxYnJicmJyYXJicmNzUHBgcGBwYjIicmJyYnJjUXFAcGFRQXFhcWMzI3Njc2Bzc3JwcGFTcXJgc2Nzc2MTcwNwYzIjc3Iwc+EA0eXAkBCgEHAeoICFceCgMHDhcXEhUPAQMTBQYFERgJFBUUEBMXER8SDwtkAQQEBgUFCAkMEAwBAh4aWxoKNXAHBwECCAEIAhgeCQEUhAbtJzQuQAk+Bwg+CP6RKQYLEwYHCgwPAQILDQsNKRQWBgoHBRIMJBshIBEVAQIKEA0GCgQDAwQEAQIVEaRSKxbSzg0NAgMPAwgBDAm9DAACAB8AAAIZAgQASgBmABpBBABGAAEAGQBGdi83GHYAMTC6AGcAGQAFKwE0MzMyFRUDFBcWFxYVFBciFyYnJicmJyY3NBU3BwYHBgcGBwYnIicmJyYnJjc0NzY3Njc2Nzc2JyYnJyY3NzYXFxYHBgc3NjM3NQEWFxYzMDMyNzY3Ngc2NzcGBwYHBjcGBwYXFRUBtghTCCoCAwMDAjo4FhITEBAICAcKYwYPEBoeHCEeFBMUCg0LCwIJBxESFRUcTQQBAwgWBgpeCAMUBgQBB0IXEQr+zQMDAwECBw0LEAECBwkKDRATBwMCEQYGAQH8CAg+/n0JBQgCAgQECRAGCAgKChAREwEEvBIlGyIaHAwQAgUICgkPExAOFA8SFwwNBxwnHyIWIAkDHwMJPh0iFRgHAmI9/pcDAgEHBhABAwwYHwYJCwgDAQwHCAcLBwAAAgAq/6MBnAIEACAAmQAaQQQARgABADMARnYvNxh2ADEwugCaADMABSs3FhcWMTI3NjcmJyYnJjEmJyYjIgcGBwYHBgcGFRQXFhcTFRUUBwYHBiMiBwcHNjUVFRUVNCcXFhcWFxYVFAcGBwYHBgcXFgcHBicnBgcGJzAzIicmJyYnJjU0NzY3Njc2NzYzMhcWFxYXFhc2NzY3Njc2NTQnJicnJyYnJicmJyY1NDc2NzY3Njc2NzYzNzU3NjMzMhUVFDEHgQMHBA0XExwGCgwGAgsGBwIHBwcDAQMHBQQDAgT8BAYDAgQEChpHBQVBHRYTDgwJCBEPEw8SOgQHHwcEOxYOFxcCGB0bFBINDAUEDAECERMSFw8NEQsPFgkZCggKBQMEAgQCCiAnEw4UDQQNBwQHAQEDBBIEGAEBWQoBB0kICksGBwQJCBIICgwDAQsEBAQGBgMBAwYIBwgJBAYBPQkKBwgJAwIDCB4CBQIICAMFAh8QEA8RFg8UDxIPFBENCmEGBRUEB2EPAwUGCwwUExwbGhEQDRUCAQoFBgkJDAoWCSAFCAoNBBAHDAIHBAsKCgcHCQkEEAwGBgoRAgIBAgsCEQEdJD8HCD4BNQAAAQA0//YCTQIEAIsAGkEEAEYAAQA9AEZ2LzcYdgAxMLoAjAA9AAUrATYzMzIVFQcWFxYXFhcWFRQHBgcGBwYHBicnJjc2NzY3Njc2JzQnJicmJyYjIgcGBwYHBgcGNwcHBgcGJycmNzc2NzQnNBcmJyYnJicmMSIHBgcGMQYHBgcUFxYXFjEWFxYXFgcHBicmJyYnJjEmJyY1NDc2NzY3NjcyFxYXFhcWFzY3Njc2NzY3NzcBygEHSQgJCQcIBgoGBQ4MHBUnHicDA0kQEikpIBwcCg0BAgMEBgYFCAkKCggPCggGAgESDRYNEQk/CQUSBwUEAQQKAgEGAwQZEhYMARQICgEHBhABCg8OFAoIFAMFGRYTIAEQEAsKDRUdHB0iGBMTERIIBAIJChAOEBEOEAkKAf0HCD5QBgwOFhoYGhQmISAcGRsUDQECKgkGDRcRHBwYHhsJBQYFCwUDAwMEBAgHCQMBEg0cCxECFQMJJRARBgcBAgUGAQIJAwQMDhYCFBkbJBQQDhIBExEOCgUIFAMBBxIOJAEcKSYXKCUlGiEPDwILCxYQFwwQCwoQCRAMCQZEPgAAAQA0AAAB+gIEAIEAGkEEAEYAAQAWAEZ2LzcYdgAxMLoAggAWAAUrARYxFhcWFRQHBgcGBwcXFhcWJxYXFhUUBwYHBgcGIyInJicmJyYnJicmNTQ3Njc2NzY3NhUUFxYXFhcWMzI3Njc2NzY1JicmJyYXJicmBwYjIyInJyY3Njc2NzY3NicmMyIVFCcmMSYxJhcmMScGBwYHBicnJjc2NzYzMhcWFxcWFwHiAgsGBQsNFQ0dKBkZAwIEEQkIEg4jGyQmHBcVFxUVExYNHQwMBgcKBQYFBg0KChQUFxQYExYaFhUICgMJBA4BAw8MCQkCASkGAhUDCigkISMcDQoEAgoDAwECCwQIEBALDAkFBkkHBxgXFx0TFhwSGwgIAa8CFhAQDRESEg8JDREWHAQCAxATEBIYFxQXEg4LCQkPEBgdHDktMDMHCgoJBwQGBQoQNT8yMiwZFAkNEg8PDA0KEQcOAQIJAwIEAQU/CgEGCggQDxEOEgoFAQMBAQsDBgMGBgcKBgU/BgYSCAcOExQTBgcAAgAf/48CIwIEAIIAowAaQQQARgABACkARnYvNxh2ADEwugCkACkABSsBNjMzMgcHAzAXFhcWFRQXFicWFxYnJicnJhcmJyY1NwYHBgcXFhcWFxYVFAcGBwYHBxYXFhcWBwYHBicmJycGBwYjIicmJyYnJjc0NzY3Ngc2NzY3MjMWFxYXFhcWFzY3Njc2NzYVNCcmJyYnJiMiJxYnJyY1NTUwNzc2Nzc2Nzc1NwEUFxYnFhcWFxYjMjc2NyYnJicmMSYnJiMiBwYHBgcGFQHAAQdTCQEKHwIEAwECAQIDAx0kDBsjAwEOCwkUJyYlJiAZEBcJDAUHCgYbGwIEDQoRAwMYCgMFDR4QFhoZExYVHBwMEAIJCRACAw4RDA8CAQwYERcXCRELAwYKAgQDAwkJFBobGiAEAgMNCgIBFAICPxpKhwr+rgIBAgMDBwsVAhEUCw8DBggHAwoJCQgJCgcKAwQBAf0HCT7+iAoLBQEDBgoDBAgCFggDCxICAQ4UEhHdAQcGCg8OEBcSEhQPExARBxgVBgcaDyYeHhEIDBcnSwgFBQ4MHBwYGhcQEA8LAgQQCQgCAw4JEhkNFhICBgoFCQsVAgwNCgoQBwcDBA0LAgQCCAM0BAEVBAQCLT/+iAYKAwQHAwMDAwUDCQkICwMBCgUEAwIEBgkCCAACACAAAAKBAg4AYgCCABpBBABGAAEAIABGdi83GHYAMTC6AIMAIAAFKwEiNzc2MzMyBwcGIyMDMBcWJxYXFxcWJyYnJicmJyY3NwcGJycmNzc3JicmJwYHBgciJycmFzAXFzMzMjc2NycmJyYnJyY3NDc2NzY3NjMyFxYXFhcWFRQHBgcGBwYHFxc3IwcVFRYXFhc3Njc2NzY3NzQnJyY1NDEwIyIHBgcGBwYVAZQJAQoBB9sJAQoBB00eAgECBAQKCg4WIg4XDw0MCwIHzAcEKQQHTYgTFxo5FzMrPAUDKg4ZAxALEhUXGhEXFAgBAQgDAQsMFBscHxgZFxsZGw4NCwoUCRcODShCEyvIBwEBBU4MAwcGAwgJAgcCAh0SGRESCgoBtgk+Bwk+B/6PCgMECgcSDBIFCAUICwkODwwkawQHPwcEJz8DBQcXDA0LBARIGA0BCAgHCA4OCAEDHxQOFxYYFBQLDA4PGRsZGBcREhAQDhELBg0T1FYKCAcBAQUdDQUKCgcOEwIDCQMCAgcIDhAQERIAAf60AfT/7wLsACcAGkEEAEYAAQALAEZ2LzcYdgAxMLoAKAALAAUrAyInJycmJyYxJicmIyIHBgcGJycmNzY3NhcwIzIXFhcWFxYXFxYjIzYEAlQcCwsCCgkJCA4PFggHAx8EBxUXEB0CBwoJCQ0JDweSCxEfAfQDaBkJBgEKBQQDBAMDBj8IAwsDAwYGBgoIBgsHsg0AAQAqAAACDgIEAGEAGkEEAEYAAQAdAEZ2LzcYdgAxMLoAYgAdAAUrATYzMzIHBwMWFxYXFiMiJyYnJicmNTcHBgcGBwYjIicmJyYnJjc0NzY3MAc2NzcHBicnJjMyNzY3NhcWFxYXFjEWFxcWJyYHBgcGBwYVFBcWFxYXFjcyNzY3Njc2NzAVNzcBqwEHUwkBCh8ECAgJDhQUEhQSGQkNBw4REBMYGBQNFRMaHQsQAgYKBwEICQJfBwIUAgpCUVJHCgYCAQMCAgIDCgIMFhweHCITEAICBQcCBQkVFxQkGxYOBwsKAf0HCT7+lBcTEAkOCQkODQoLDy0PEQoKBwUSECAdExgRCQ4RBwIOCQIQAQdTCgoNEwEGAgUBAQECCkAMAwUKChgYGRUSBg4ICQUBAgEMCR0WGxMWAac+AAEASQAAAMwCBAAYABpBBABGAAEADgBGdi83GHYAMTC6ABkADgAFKxM2MzMyFRUDFicXFxcWIyInJicmJyY3EzdzAQdJCCoDAQcKCgoQFRQVDhcFCgIfCwH9Bwg+/n8GAg4SDA0FBwkZCBELAW0+AAAB/sgAAADMAvQATwAaQQQARgABABYARnYvNxh2ADEwugBQABYABSsTJycwFycyJyYnJicGBwYHBgcGBzUXFxcWIyMiJyYnJicmJyY1NDc2NzY3NjMyFxYXFhcXFhcWFzMyFRUDFBcWFxYjIicmJyYnJjcTNzYzM34mLAIVAQIoCQoMFRkZLysREQIIAggOFCkFAgIJBgQCBgMXEi0pJCEeDBIPFxQXMhUgIRMQCCoHBw4TGB0VFg0UBgUEHwsBBwMCBCsvAQsBIAYIBAELCh0iExULAQgCCA4FBBAOBwMPBwoYHBcjIBARCQgREBUuFCcnGQg+/ocSDQ4KDgkIDQ4NDAwBbj4HAAAC/rQB9AAlAv4AIwBGABpBBABGAAEACwBGdi83GHYAMTC6AEcACwAFKwMiJycnJicmMSYnJiMiBwYHBicnJjc3NzIXFhcWFxYXFxYjIyc0NzY3NjE2NzYzMhcWFxYXFhUUBwYHBgcGIyInJicmJyY3NgQCVBwLCwIKCQkIDg8WCAcDHwQJKisHCgkKCQwPB5IKEB8yAgIHAQkQEg8KDhEHCQgGBgoHCQ4OCxAPEAsJAQQCAfQDaBkJBgEKBQQDBAMDB0kJAggDBgYLBAkLB70NxQYOCA8DCQgGBgoHCQ4OCgoOEQcJCAYFBwsVBA0LAAAB/vH/BgCWAAYAVQAaQQQARgABAAAARnYvNxh2ADEwugBWAAAABSsFMBU0NzY3Njc2FzIXFhcWFxYXFxYXFiMjIicnJicmJyYnJicmIyIHBgcGBwYVFRUzMzI3Njc2NTQnJjMyFxYXFicWFxYVFAcGBwYHBiMiJyYnJicmN/7xCg4UFxseHxEWExwWFhAaNiAIBw4UBAIvDRgcCAkYGgQMCBQRERcVCwgCCxQNDwgJCQcOERAXCwMFCgkHCQgRDRsYGRgSFw4VCAkFiAIdHx4UFwgJBggJEBAWDyBELA4MAz8QGBUEBQkQAgQKBxcQDg4NCgIHCAwQCwwPDAUICAICBAsMDBUSEgwJCAUJCg4RFBYWAAABAEkAAAOXAvQARwAaQQQARgABAAQARnYvNxh2ADEwugBIAAQABSsTJyYnJyY3MBU0NzY3Njc2MzIXFhcWFxYXFiMjIicmJyYnIgcGBwYHBhUVFRczMhUVAzAXFicWFzAXFhcWIyInJicmJyY3EzdyEAkECQUCHBc5Ki0pIEpFRlJSPkhDERYfAgNvi4mgGhoZIR0PDwYcCCoCAQICBgwKCBMYHRUXDQ4OCwIfCgH5EwwJCwoGAhkcGSIiFRMQDyEjKC84DgJQKycDDAocGRcWEgMEBgg+/ocKAwQGCgwMBg4JCA0JEA8MAW06AAL/eQAAARQC/gAkAH0AGkEEAEYAAQAoAEZ2LzcYdgAxMLoAfgAoAAUrEzQ3Ngc2NzY3NjMyFxYXFhcWFxQHBgcwNwYHBiMiJyYnJicmNQc2MzMnJicmJyIHBgcGBwYHFhcXFhcWFxYjIyInJycWJyYnJjU0NzY3NDc0NzY3NzY3MDc2NzYXMCMyFxYXFhcWFzMyFRUDFBcWFxYjIicmJyYXJicmNRM3hwYBAQwFCQ4OCw8ODQUHCgQCBgsFAQUODhAKDhEHCQgGFAEHBQweFQwQDg8TEg8NCQEBAQcFBAYFChAfBAIVFQECBQQCAgQEAgEFB1wFBgoFBwgIAhQUFRMQDxAOGggqBQYHEBUVFBISAwEJCAYfCwK4CQ4DAhIFCQgGBgcJBhIJDgsOEwUDDAgGBgoHCQ4OC7sHEzIaDwkHCA4MEg8JAwINBAYFBg0CFRUBAwcSCBcGBggEBwcBAQcCRwUEAwQEBQIUFSQaKCcvCD7+fQsPDQYOBQYLAgEJDg4KAXk+AAH/eQAAAVIC6QB7ABpBBABGAAEAFgBGdi83GHYAMTC6AHwAFgAFKxM2MzMnJicmJyYnIgcGBwYHBgcWFxcWFxYXFiMjIicnJxYnJicmNTQ3Njc2NzYXMhcWMSYXFzY3Njc2NzYzMhcWFxYXFhcWBwcGJyYnJjMiJyYnJiMiBwYHBgcGFRQXFhcWFxYXMzIVFQMUFxYXFiMiJyYnJhcmJyY1EzdzAQcEHAwXCwoKEAUNDBAPDQkBAQEHBQQGBQoQHwQCFRUBAgUEAg4UFSESGhYGChUCGRQFCw0XEA8WDBESEhALERAJAwQLBgYDBAoDAgIGCwUGEA4WDx8HDAMDBAIKBQoICCoFBgcQFRUUEhIDAQkIBh8LAf0HKRAXFgcJAQcHDwwSDwkDAg0EBgUGDQIVFQEDBxIIFxMWHBQfCRACBhECHBkMDRALCgYGCQgQCA8QDwYECwYGAwMDAQMEAgcJDRQIDAYJCgsJBQoEBwg+/n0LDw0GDgUGCwIBCQ4OCgF5PgABAEkAAAJVAvQAUAAaQQQARgABAAAARnYvNxh2ADEwugBRAAAABSs3MBUTNzYzMyIXJicmJyY1JicUJzQ3Njc2NzYzMhcWFxcXFiMjIicnJicmByIHBgcGBwYVMBcWFxYVFBcwMzMyFRUDFBcWFxYjIicmJyYnJjdJHwsBBxQeGggNAhMCBQQDFxMtKSQhHhcfGCpJXgwSHwMCUzIlIxIWGhMsIA0OAgMDAgECFQggBQYJCRAZEhQOFwkIBV0BAWM+Bw8FCQERAQEIDwEXGRwYIiAQERENI0xmDQJJLRkXAQwIHxoTEw0IBAMCBAEBCD7+nBQYFA0NCQgPDA4PFAAAAf92AAAAzALpAFcAGkEEAEYAAQATAEZ2LzcYdgAxMLoAWAATAAUrEzYzMycmJyYnIgcGBwYHBhUVFRYXFhcWIyMiJyYnJicmJyY3NTU0NwY3NhU0Bzc2NzA3Njc2FzAjMhcWFxYXFhczMhUVAxQXFhcWIyInJicmFyYnJjUTN3MBBwUMHhUMEA4PExIPDQoHAQYFChAgBAIHCwYICgQCBQMECxANaAIJCgUHCAgCFBQVExAPEA4aCCoFBgcQFRUUEhIDAQkIBh8LAf0HEzIaDwkHCA4MEhAKBQ0HAQUGDQIHDwkNDxASCRANBAIDCxAUEAlJAgYDBAQFAhQVJBooJy8IPv59Cw8NBg4FBgsCAQkODgoBeT4AAAH/RP86/8f/xwAkABpBBABGAAEAAABGdi83GHYAMTC6ACUAAAAFKwc0NwY3NjE2NzYzMhcWFxYXFgcUBwYHBjEGBwYjIicmJyYnJjW8AwILAQkQEg8KDhAICQEEAgICBwEJDg4LEA8QCwkBA38MCgYcAwkIBgYJCBUEDAsHDgYRAwkIBgUHCxUEFQIAAf60AfQAWQL+AEsAGkEEAEYAAQALAEZ2LzcYdgAxMLoATAALAAUrAyInJycmJyYxJicmIyIHBgcGJycmNzc3MhcWFxYXFhcXNjc2NzY3NjMyFxYXFhcWFxYHBwYnJicWJyYjJgcwIyIHBgcGBwYHFxYjIzYEAlQcCwsCCgkJCA4PFggHAx8ECSorBwoJCgkMDgciBgYJEQ4WFhUPDREKDRANBQIECwYGAQcDCxIBBwICDA0JCgwPCQQxCxEfAfQDaBkJBgEKBQQDBAMDB0kJAggDBgYLBAkKBzITDBUREg8LCgkLCBMQDwUECwYHAQUCBAgDAQcFDgkdERg7DQABADQAAAI4AgQAaQAaQQQARgABAB0ARnYvNxh2ADEwugBqAB0ABSsBNDMzMgcHAxQXFxYXFhcWJyYnJicmJyY3NwcWFxYXFhcWFRQHBgcwBwYHBiMiJyYnJicmNTQ3Njc2Nzc2BwYHBhUUFxYXFhcWNzI3Njc2NzYnJjU0JyYnJicmIyInJzA1NTU0MzMzNzc1AdUIUwkBCiACCAQHBAUVHSIOFRAXBQoCFHcHBg8NCwYFDAgZAhgUGBwoIB8cIg8QBQcKAQIqEwgIBwUICA0VExQQDBMTCg0FBQUBAwIFCgkLDwcBCggLCNUKAfwICT7+kwQFEg0MCQUVBwgFCAoZCBEL0BgEBQ4WERYYGRgSEhMBCwQGEQ4iJyooMxkYGQ4BARUKFBMgIBIfGRsQGgsNAQUIBggMCwwCAQ4NCwkJAwUGNAIKCwgpOT0AAAMANAAAAk0CBAAXAD4AaQAaQQQARgABABkARnYvNxh2ADEwugBqABkABSsBNjMzMhUVAxUVFxcWIyInJicmJyY1EzcHBgcGBwYHBgciJyYnJicmNTc2NzY3Njc2NzY3MhcWFxYXFhUUBwcnBgcGFRQXFhcWFxYzMjc2NzY3Njc2NzY1NCcmJyYnJiMiBwYHMDcGBwYHAfQBB0kIHwkJChAUFBUOFwUJIAqCBhMUHhUcFicdFhYQEw4LAgQEBg0PFhckHyceFhgOFgoMAwjoDgcHBwcNDAgJCRIWEh0IBQYNCAQGBQMKCgkJCBoUExcBCAYHDAH9Bwg+/n0EDhAMDQUHCRkIEAsBbj7oGx4hHRYKCQILCxYTGh0ZKx0NGxkbEx0WEgYODxkWGRgdERUvRBIUExQPCg0HCgQFCQgVDgUGBxQSFRMMDwkKCgUECgcXAg4GBwcAAAEAKgAqAaYCBABhABpBBABGAAEAGwBGdi83GHYAMTC6AGIAGwAFKwEUBwYHBgcGIyMjFhcWFxYXFhcyNzY3Njc2NzYHBxQHBgcGBwYHBiMiJyYnJicmJyYnJzQ3NjMyFxYXFjMyNzY3Njc2NzQnJicmJycGBwYHBicnJjc2NzYzMhcWFxYXFgcVAVMODR0WHhopJBIBBgcQDw0NEBwbHhceGxYXFQYVAhMTExwbERUWFBISFhYSEhELCA0FBxABAgMZCQ0eGRkTCxILCQMDAgUMEBIKDAkFBkkHBxgXFh4TFhwUHAwQAgFqHRYWEREIBwwOFBoTCAgCCgsSGx4aKCQpkgICFhESEgsEBgkHEREVFBsWGDIiEBYBAQYCCAcOBxALDgwKCwEDAwMHBQcKBgU/BgYTBwcOFBUXFBgWCgAAAf7U/7kARAD/AAwAGkEEAEYAAQAAAEZ2LzcYdgAxMLoADQAAAAUrBSY3JTYHBxQHBQYnJ/7UBgcBYg8CCgP+3AYFNAcHBfoLE1QDAuUFBj8AAAEAIAAAAlcCBACFABpBBABGAAEAJQBGdi83GHYAMTC6AIYAJQAFKwE3NTc2MzMyBwcDFRUWFxYxIhcmJyYnJicmNTc2FRQHBiMjIyMjIicnJxY1FAcGBwYHBiMiJyYnJicmJyY3NzYXFxcWFxYzMjc2NzYxNjc2NTQnJicmJyYjIicmBwYHBgcGBwYnJyY3Njc2NzY3NhcyFxYXFhcWFyYjMzMzMzI3Njc2NzY3AeAKCgEHUwkBCh8CBgRHRRoTEQoODgoLEAUEChQVCwoEAgoLDg4LHRQeIhoYFhUWHRgdGAICFQcHJyEQCwsIHxkbEAEUCAoFCAcGAwQBBAIBCgsVDRANEQsDFQEFBBIOBwwMDhIWFhQXDw0NBAEHAggCCAsTFggHCAoCAS8oZz8HCT7+fhELAwkDEAYIBwkJEhIQfre4CQUEAgoLDhQhHhofFA4LDg0cFiEmLAQEHwoKOS4QBgYICA0BCg0OEwYPEAsJAwQDAQIBCgULCBELD14GAwIICAMGAwQCCwsVDR0eGwcCBAMECAoGAAEAPgAAAqACBACFABpBBABGAAEANwBGdi83GHYAMTC6AIYANwAFKwE2MzMyFRUHNzY3Njc2MzIXFhcWFxYVFAcGBwYHBiMjIicnJhcWMRYxFzMzMjc2NzY3NjU0JyYnMCcmJyYjBgcGBwYHBhUUFxYXFicmJyYnJyY1NQcGBwYHBiMiJyYnJicmNTQ3Njc3NhcXFgcHBwcGFRQXFhcWFRYXFjMyNzY3Njc2Nzc3AWIBB0kIExESDg4SFgwYFxYWFAsLCwwUFxwYJB8HARUHFQECBgcKGhETDwgGBQICBQECCAMBJBsaHhIMCQUGCRAaIA4UChgKCQ0PCxEMExYbHBcdCg8NDxkUAwhJBwIKKhAFBQYHAgQFBAEUFBQcFgwPCwsKAf0HCD6nDhAICQcGFBMmHyEgIRgdGxQSCAcGUx0VAQEGCggVDRUYFAoFBQUDBQgDBg4MHBIdHCIRFBINFgoNCAwLGg4GDAwQCgwFBhQWIyQWHBYpND1EPQgDHwMGH5I8GgYMDw0GAQEHBwMMChwYGRwshz4AAAYASf/2A0UC9AAiAEUAbQCKAJ8A0gAaQQQARgABABIARnYvNxh2ADEwugDTABIABSsTNDc2BzY3Njc2MzIXFhcWFxYVFAcGBwYHBiMiJyYnJicmNQc0NzY3Njc2MzIXFhcWFxYVFAcGBzA3BgcGIyInJicmJyY1JSYnJjc0NzY3Njc2MzMyFxYXMBcWFxYXFhcWBxQHBgcGBwYnJicmJxMiBwcHBxc2NzY3MDc2NzY3NCcmJyY1MCcWJyYjAzI3Njc2NzY3JwcGBwYHBhUXFzMzAyInJicmJyYnFCc0NzY3Njc2MzIXFhcXFxYjIyInJyYnJgciBwYHBgcGFRUVFhcWMxUjaAYBAQwFCQ4OCwoODwgKBwYGCgcIDgwNCg4RBwkIBh8GCgcJDg4KCg4RBwkIBgYICwEMCwwMCQ4EEwsHBgExHQsKBREQIB4oJC4UDxMQEQIHBgsIFggJBhMSJyApKTAXFhYV1QkMGhYZShQGDgQBBggDAgQHBAUDBAMPB5EFDg0FDBACEEoVDwgHCAUKCAsaPwICDgYGCAUEAxcTLSsfIBgeIB8lR1YLER8DAlQxJSALGxoZIR4PDgMDAgUqASwJDgMCEgUJCAYGCQkKDA4KCg4RBwkIBgYKBwkODgvwCg4RBwkIBgYKBwkODgsPDg4GAQoFBwYCDgcLDhAZHSQfLzMsLCAfEREFBwoCCAgNDhUeICQyLSwhJRMVAgUODxQBNwMHFRqBFQoUFAILHA8aBgcIAgIFAQIBA/7iAgQDBw8CFoIfGBAPGhgPEREBhgEIBgYOCA8BFxkcGCIhDxERECBMZg0CSSwaFwEMChwZFRMNCwYDAgEQAAIAH/+PAcYBkQBmAIcAGkEEAEYAAQAYAEZ2LzcYdgAxMLoAiAAYAAUrAQYjIgcGBxcWFxYXFhUUBwYHBgcHFhcWFxYHBgcGJyYnJwYHBiMiJyYnJicmNzQ3Njc2BzY3NjcyMxYXFhcWFxYXNjc2NzY3NhU0JyYnJicmIyInFicnJjU1NTA3NzY3NzY3NzIHBwUUFxYnFhcWFxYjMjc2NyYnJicmMSYnJiMiBwYHBgcGFQG7AQctKSUmIBkQFwkMBQcKBhsbAgQNChEDAxgKAwUNHhAWGhkTFhUcHAwQAgkJEAIDDhEMDwIBDBgRFxcJEQsDBgoCBAMDCQkUGhsaIAQCAw0KAgEUAgI/GkqPCgIL/rMCAQIDAwcLFQIRFAsPAwYIBwMKCQkICQoHCgMEAQFKBwgGCg8OEBcSEhQPExARBxgVBgcaDyYeHhEIDBcnSwgFBQ4MHBwYGhcQEA8LAgQQCQgCAw4JEhkNFhICBgoFCQsVAgwNCgoQBwcDBA0LAgQCCAM0BAEVBAQCCT7FBgoDBAcDAwMDBQMJCQgLAwEKBQQDAgQGCQIIAAMAKv/OAeUCBAAbADwAtgAaQQQARgABAEgARnYvNxh2ADEwugC3AEgABSsBNjMzMjc2NzY3Njc2BwcGBwYjIicmJyYnJjc3BRQXMhUUFxYXBzc3NzcmJyYnMBcmJyYjIgcGBwYHBhUVARcWFzAXFhcWFRQHBzc2NzY3Njc2BwcGBwYjIicmJyYXBgcGBxYXFhcWBwcGNTU0JycGBwYHBgcHIicmJyYnJjU0NzY3Njc2FzIXFhcWFxYXNzc2NzY1NCcmJyY1NTcUJycnBgcGBwYnJyY3Njc2MzIXFhcyFzIXFhcBeQMDCgYOCAsEEA4HDwMLAQUQEREQDAoJBQIDCv71AggDBAQCCBcKLwYDBQ0CBgsFBgYOBwgKBQQBAhUHDgECBgMFDAgICwQQDgcPAwsBBRARERAKCwgBDAwKMw0SCxwCBD8NCBQMEAwNCBQQGxIRExIIBwUDDgsPEREKEAsTERINFR4YCAcFAwQDARANCAYXDA8IBgY+BgYSFhMeExYaEwMHAQEJAwEcAwICBQIJBgQIEEkFAgUFBQoJDAUDC20ECQgBAwQDAggKAi8JBQcNAQMEAgICBAoJCQgfARUeCQ4CBA4JCA8YIwECBQIJBgQIEEkFAgUFBAkFARAMCi0XJhVGBQQ0CxEqDCZRCQoIBwMGAwwJGBceGikTEwsSEAoJAQkHEQsTDBoaHRAYFhIJCg4FAgIIAhAKBgMGBggJBwY/BgYSCAcOEhQCAQYDAAADACsAAAJ3AhkAagCMAKgAGkEEAEYAAQACAEZ2LzcYdgAxMLoAqQACAAUrNwYnJyYzMzM3NycmJyYnJjc0NzY3NjE2NzYXMhcWFxYXFhUUBwYHBgcGBxc3IyI1NTQzMzIVFRQjIwMUFxYXFhcXFxYnJicmJyYnJjU0MTcHBgcGBwYjIyInJicmJyY1NDc2NzY3NjcnBwc3FhUVFRQXFhc3NzY3NzY3NjcjJjEmJzMjIyIHBgcGBwYXExc2NzY3Njc2NycmFyYnMCciBwYHBwYHBgcGB1MGAx8FDC0aHQcHCgQIAQQCCQcRARQaHhceFRURFwkMCQcRDxMKBngTKwgI2wgIVx4CAwIBAQoKDhYiDhcPDQwKAQsUFREdECMKFBIUFBkIDAwJGBQfEh8YNW5tAQICARcsChIWAwUEAwECAwEFCBQQGBgQEwcFAxYGCRYiIBMeEhAIFQYDBggFGRchFRAECAcDAfoBBkkLCAEJDgkUAg0LExUSEwEOCwkBDAkXEhITGBESEBEPDAcDRcYIPggIPgj+hQEGBQIBARIMEgUIBQgLCQ4ODAMBCA8JBQQCCQkPGRASFBkSERMRCwcFEg8akgIBCgoDBAICChIDChEDCAUFAQMDBQcICgkHBv7oBgEHCgwHEw0PBREGBAMCCAcODQ4ECA4KCwAAAf9kAfQAbQLpADwAGkEEAEYAAQAFAEZ2LzcYdgAxMLoAPQAFAAUrAyInJycmJyY1NDc2NzYxNjc2FzIXFhcWFxYXFiMjIicmJyYjIyMiBwYHIjcGBwYVFBcWJxYXFhcWFxYjI2AEAhUUBwQCCwcZARQaHhcREBYNDBYNBwQLCwQCAgcBBQ0SFRoZEQECEg0IAgECBAQFCggRFRo0AfQCGBoNHA0bEBYNGwEOCwkBBQgJCRgQEQsDAgQBBQYJAQ4QDgwBCgMECgcJCggMDwAC/1kB9ABsAuwAOgBhABpBBABGAAEABQBGdi83GHYAMTC6AGIABQAFKwMiJyYnJicmJyY1NDc2NzY3Nhc2FxYXFicWFxYXFgcGBwYxFCcmJyYjIgcGBwYHBhUUFxYXFxYXFiMjNzQ3Njc2NzYXMhcWFzAnFhcWFRQHBgc2MQYHBgciJyYnJicmJyY1YAMCDw0LBQYKBgsQERcbHh4MDBMOAwUNDwwZBwYFAgINEAsMCBAWExMZBgoDAwMLAggKECpBAgUGDA0JDQsGDgYDCgkHBgkJAQQMBQ8OCg8IAgEFBAIB9AIOEhEOCRYSCRIaHBERCQkCBAEECgICBgoIEwYGBQQGEAkLBQQIBw0ZCwwKCQoKBh0DCw1bBg0PBAwCAwUBBQYBBAsMDAoODwgBBQUCAgMEBQECBw8GEQAAAf7c/wYABQAQADgAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAOQAAAAUrBTQ3Njc2NzYzMgcHBiMiBwYHBgcGBxQXFicWFzAXFhciNzYzMjc2NzYXFxYHBgcGIyInJicmJyY1/twSDiMlLC8rCgILAQcbHhwaEgkJAQIBAgEGAQMFAgICBCMmLCMHBCAECCYiISIkFxwWFA4LdRgXFBcUDQoJPgcICQ4NEg8VBQoDBAQHAgYDAgINDxcFCD8HBBIHBwgIERQaHRkAAf5BAfT/5QL0AEYAGkEEAEYAAQAMAEZ2LzcYdgAxMLoARwAMAAUrAyInJycnJicmMSIHBwYHBgcGJycmNzY3NjMyFxYXFxcXMyIXJycnJicwJzAzIyInJicnJjMyNzcwMzIXFxYXFhcwFxcWIyN1BAGnEA8EBgYFBQ4HBQMIBwU0BgskCxURBgYWAhIO2AgOB0kKCgIHCAIUCQ4OAx4HDgkVMwIHChQGBQYFAV0FDFMB9AFzCgsEAwICBgcEBAYGB0kJBAwCBgEJAQoMpQxzEgwCBAICBAkzDAMIBhEFBgUGAsYLAAAB/kH/uf+oAP4ADAAaQQQARgABAAAARnYvNxh2ADEwugANAAAABSsFJjclNhUVFAcFBicn/kEEBgFYDQP+0gcFKgYGBPoJD1QEAuUFBz8AAAH/jQJxABoC/gAkABpBBABGAAEAAABGdi83GHYAMTC6ACUAAAAFKwM0NzY3NjE2NzYzMhcWFxYXFhcUBwYHBgcGJyInJicmJyYnJjVzAwEIAQkQEg8KDhEHBgoEAgUJCBUEDQsKEwgRAwEHAgMCuAwKAxMDCQgGBgoHBhEJDhEPEwkJAQQCAgIHAQMRCB0CAAH/Hf8IAIH/8QATABpBBABGAAEAAABGdi83GHYAMTC6ABQAAAAFKwcmNzc2MzMyFxcWBwcGJycHBicn4wcISQEEPgQC0QYGFQUGuE4GBDRRBwY0AQLGBgYVBQWjMQMENAAAAgA0AAACgQIEAIYAqwAaQQQARgABAAAARnYvNxh2ADEwugCsAAAABSs3NDc2NzY3NhcyFxYXFicWFxYXIgc2NzU1NzU0MzMyBwcHNzY3Njc2FzIXFhcWFxYVFAcGBwYHBiMiJyYnJicmJyY1NBcXFzMzMjc2NzY3Nic0JyYnJicmMSIxJgcGBwYHBgcHFBcWFxcXFicnJjU0JyYnJicmNTcHBgcGBwYjIicmJyYnJjUXFBcWFxYXFjMwMzI3Njc2NzY1NCcmJyYnFjEGIyIHBgcGBwYVNA4OGh0hHigLDg0KAgQPDQkEBAQBBRUIUwkBCgkIDBALEBEOFBQTFRgICwwJFxIeHCICAgsMDQgMBQUOCwgGChwQFgwOCQcBAwQDBAUEAhAQFBkaDw4ECwMEAwoKEBleBQICBQMGAwYUEhESFxMSGBYYFBMHB0QCAgUFAwMBAhYTGBghDQ4FBwgDBwICBBgdGRURDQnjICEhIB0LCgYKCQ8CAw0eExQEAQIFCpM9CAk+bgcJBwsEAgUUEyYjHR0kIRocFxkQDQEHDRAUGA0QDRQOCwgHCA0TFxgXCQoNBQcHAwUHBxQVEREOZwgKDgUSDBUIHwIGAwQDBQMJBgkuFxIMDgoIDhAZIB0cKT8KBQUFBQIBCQsTFhAPDggQExALCQICCgoTFR8dHAABAB8AAAMTAgQAmgAaQQQARgABABEARnYvNxh2ADEwugCbABEABSs3MBU0Nzc2NzcHIyMjIyInJyY3JTchIjU1NDMhMgcHBiMhBzc2NzY3NjMyFxYXFhcWFRQHBgcGBwYjIicmMSYxJjEjJyIXJyY3Njc2NzY3NjU0JyYnMCcmJyYxIgcGBwYHBgcHFBcWJxYXFhUUFxYXFiMiJyYnJicmNxMHBgcGBwYHBhcwFRQXFhcWFxYXFiMjIicmJyYnJicmN3MCCAQRFTYGEAIIBQIfBQsBXAf+kwgIAuQKAgsBB/7vCAgQDw0SFgwUExQVEBALDg8ZFB0cIQQCAQIGBAILBBUDBx0aGRUaDQsFBAoBAQgEGBcVFBUQDgoKAgECAwQCAgEGChAVFBgNDQwLAh5aGgwJGA0HBQUCBAQIBAgJExgVAwIgEAsaEAcFBrECCBAeCRccCAQ/CgIzGwg+CAk+B3IIDQQIBwYSEB8YKSYbJx4hExoPDQIBAQYQCzQIAwoPDxUUFhYYDA8JCgMCCwMJCxQPFRIXagQKAwQHBAIECgUEBw0FCAkJDg8LAQQSGhALJRQcFhICChcXDxQHDgcOAhoQCx8UGRgWAAQAH//CAlcCBABCAGcApgDHABpBBABGAAEAPgBGdi83GHYAMTC6AMgAPgAFKzc0NzY3Nzc3NyMiJycmMyEyFRUUIyMDFBcWFxYHBiMiJyYnJicmNzcHNiMyFxYXFhcWFRQHBgcGBwYjIicmJyYnJjUXFjEzMzI3Njc2NzY1NCcmJzAzIiciJycHMAcGBwYVFAcGBwYVAyI1NTQzMzIXFxcWMRYXFhUUBwYHBgcGIyInJicmJyY1NDc2NzY3NjcyFxYXFhcXNjc2NzQ3Njc2NTQnJicjFxYHBhUUFzMzMzM2NzY3JicmJyYxJycGBwYHBgcGBwYXKgoKDyIn7B4rAwM1CxEBDwgIVh8CAgQOAgMTDg8QEQ8LCwIIpCUoCg4RBwkIBgkJERETEhcZGBAXFQwMWQYBEAYODAYJAwQEBBIDBQgBAQUFAgcHAwIFAgFcCAjwBAIfHwEKBwUODxofGxojFxYTGRMPCwUHCw4XEBkODg8QDQkPBwMJAwELBQQFBQj1WwMEAwEGCh8eDgkIBAQGBQwCCggMCQ0IAgMKBgMEJw4MDgkVFVPhAz4NCD4I/oUCAwQEFQwNBQcKCwwPC0dEDwYKBwkODgsREBAKCgUGBQMNERQVFhsGAgMEBgMEAQEDAwYCAQQFAQQFBAEEAgUEAQEBqgg+CAMnIgEUGBgTJiEkGBgJCwgHEg4WFhUQDxALDgoIAgkIEg0NGwkEEQoBARIMDw0HDwsMsAQFBAECAQQHBgYHBwUGAQoIAQYHDQMBAwYFBQAAAQA0AEkBPgH5AD8AGkEEAEYAAQAAAEZ2LzcYdgAxMLoAQAAAAAUrNzQ3Njc3NzYXFxYHBxUUBwYHBwcHBgcGFRQXFhcWFxYzMjc2NzY3Njc2BwcUBwcGBzAHBwYnMDMiJyYnJicmNTQQECAKFQQGSQsJCAIIBREKCgoGBQMCBAYGBQgKDwogEw4NBRQFCgIaDQQCEgwGAhkaGyAfERHtLjE2QBQgBgMgBQgHBwQCCAcaHycTIyQrDgoIBAsFAwoFGRgVFg0wNH0CAhsNAwEIBQIRDyAZGxcZAAACADQAHwFoAZwASQBdABpBBABGAAEAAABGdi83GHYAMTC6AF4AAAAFKzc0NzY3Njc2MzIXFhcWFxYXFiMiBwYHBiMiJyYnJjU0JyYnJicmByIHBjcHBgcGBxc2NzY3NgcHFAcGBwYHBgcGJyInJicmJyY1FxQXFhczMzMzNjc2NycHBwYHBhU0Dg8ZHikoKREQEAkQCwsGAgoCBgUCAgQGBgIBBAIDBAoJCAcCCgMEEgUNCwZBIgoWCRMECwISGBYTDhYWFhIXFBsSDwtEAgEFBQodFxAKCgdKDhQFAgPYJiQnHBoQDQsPExYbGx8KAgMCAwMBAggECRMPBQ4IBgECAQIIAg0LCXofCxkSJSpzAgITExAKDgsKAhIOIhojIhhJBQUCCwYGBQdtFR8QDB0BAAABAD4APgGxAgQAQAAaQQQARgABAA0ARnYvNxh2ADEwugBBAA0ABSsBNhcXFhcWFxYVFAcGBwYHBiMiJyYnJicmNTQ3Njc3NzYXFxYHBwcGBwYXFhcWMzI3Njc3Njc2NzY1NCcmJyY3NwFtBwgNDAcJBwURECAgJiQuIhobFxMOCwUHCSAgAwZJCAILPwsBAwUEBwUIGxwWFyQRDwsGBQUFCgIBFQH/FBQdFxUcJyQjMCwrJSEQEQ4OHBIhIiIUHB4caUAGAhUCCCmoGxYZGhMICAgGECoVGSAcIBYQFBIPBAM+AAABADQAAAFoAYcAPwAaQQQARgABAAAARnYvNxh2ADEwugBAAAAABSs3NDc2NzY3Njc2BzY3Nzc2MzIVFRQHBgcGIyIHBgcGIwYHBgcGBwYHBhUUFxYXFxYXFiMjIicmJyYnJjUmJyY1NAkIEA0ZECEDAhEnPC0LBwgCBg4HFRYaGREBAhQWEQgBAg4HBgUGCRcUCAoQFQQCFRoZDAEJBwXjGBIVEBAUDA8CAQQEAwgCCEkEAgYEAgUGCQEDDAoNAgEJCwsOFhoaECkfCg0CFSAfFgEBHR8gGQABABX/9gIjAgQAcQAaQQQARgABAAEARnYvNxh2ADEwugByAAEABSsTIjU1NDMhMgcHBiMjAxUVFxcWIyInJicmJyY3NQcGIyIxBjEUIyInJjUnJjc3Njc2NzY3NjcyMSYxJicWJyYzFSIHBgcGBwYHBgcGIyInJicmNTc2MzI3Njc2NzYzMhcWFxYnFhcWFRQHBgcGBwc3NyEdCAgB/gkBCgEHTB8JCgoQFRQYDQ0MCwLuAgICAQgKBgwUAwZeFBsaEg4JBgEBAgUDAwsQFAoMEhINFwwaBQYECgMBDwEICgEHERkUHB0REwwKEA8PAwEJCAYFBgsKEQhSFP68AbYIPggJPgf+jxAMEAwNBQgJCQ4PCzuBAQIIAgYJMgYEPw8bGhcUFBASAQUEBAsQEAcIDgkKBQgFAwMBCgEICEoHCAYREgYIBgcJAgEJEBIPFBgWFRQXCyrOAAEAJf/hAdoBhwBMABpBBABGAAEAAwBGdi83GHYAMTC6AE0AAwAFKxMmNTUmNTQ3FTU0MzI3NzYHBwYHBwYHBgcGBwYVFBcWFxYXFhcWFRQHBiMjIjUUMyInJicmJyY3NDc2NzYxNzcHBicmMSYxJicmJyYnLAIFBQgzcvoLAgoBBogPFhMWEQsLBQIMCRAOFwIFBAoICggTFxoWHwgQAgIDBQEWA0QFAwECAQQGBQcFARIDAiMDBgYGAggICiACDDQFARUDEA8ZGiAeFggQCBwRFhIXAgQJBQQICBQYIS4SHRAQFxIRAx0EDwEDAQEBBQEDBAYAAAIANAA+AbsCGQBgAIAAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAgQAAAAUrEzQ3NDc2Nzc2MzMzMzI3BgcGJycmJyY1JicmNyY3Njc2NzYXMhcWFxYnFhcWFxQHBgcGBwYjIwcWFxYXFicWFxYzMjc2NzIHNjc2NzYHBxQHBgcGBwYHBiMiJyYnJicmNTcUFxYnFhcWFyYXNjc2NzY3NjcnJicmIwYHBgcGBwYVNAIBBgMIBAUqFBUHAgMBAgMRCgoCBQMDAQUJBxcUGh4XExYVGwEDHxEQAhEPIh0sKywxBgEGBw8BAw8RFBEcGSIYAQIZGhYdEgMKAhEVGRcWJSYgIhocFxsODKICAQICBQUDAwoMDAwJCwUDAQgFAwICEgoJDAkGBAEhBQgBAQkDCAQBAQIEAg0IDAIBERAQDxkSExIOCwkBDg0bAQIVFBMTIxwaFxQNCgYTDBEPAQIKBQUICQ0BFRwYKRkfcwICFhIWDRIOCxEPIx8pJzFeBgoDBAUFBQIBAgQJCQ8SDAsOCAUCAQcFBQwJDAwNAAIAH/88Ac4CBABxAIUAGkEEAEYAAQAeAEZ2LzcYdgAxMLoAhgAeAAUrARUUBwYHBwYjIyMGBzIHBwYHBjEwFxYXMhcWFxcWJxYXFhcWFxYVFAcGBwYHBiMiJyYnJicmJyY3NzYVFBcWFxYXFjcyNzY3Njc2BzY1NCcmJyInJicmJyYnJicmJyY1NDc2NzY3Njc3NTc2MzMyFRUHASY3NzYzMzIXFxYHBwYnJwcGJycBsQIBAggCBAIGCA0BFykhCwwGDBICAQ4QHgUDCxIPCAoIBg4LHhclJiApISEiIBYWCgEGHwsMCxwbFhoXFRgUDRINAQIJBwgNAQEHExcUFg8UCQkIBgoMDQ4ZFhpCCgEHSQgK/nwHB6YCAzQDArwHBhUFBqKhBQU0AXQKBAIBAQgCBAQDCgsGBgMGBAEKCA0CAgcRDw0JExIOHhcWGBMOCxEOISArKjYIAgsEDBoaFyMbCg0BBQYJCQ0BAw0MDA0MCAIICw0IBgcKCQkODgoMDg4JCgkIBRMaPwcIPkr98gYGnAICsQYGFQUFjo4EBCoABQBJ//YEBwL+ACIARQBoASABRwAaQQQARgABABIARnYvNxh2ADEwugFIABIABSsTNDc2BzY3Njc2MzIXFhcWFxYVFAcGBwYHBiMiJyYnJicmNQc0NzY3Njc2MzIXFhcWFxYVFAcGBzA3BgcGIyInJicmJyY1ARYXMhc2NzY3Njc2NTQnMCMiNTAnJiMGBwYHBgcGFRQXFhcXBgcGBwYHBgcGJyYnJicmJzQ3NwYzIjc2NzYzMzI3Ngc2NzYzMjciMwY3JicmJyYnJjU0NzY3Njc2MzIXFhcWFxYVFAcGBwYHBiMjIjEwBwYjIycyFRQXFhcWFxYXMjc2NzY3Njc2NzY1Nzc0JyYnJjEmJyYnJjU0NzY3MAc2NzYzMhcWFxcXFhUUBwYHBjEGBwYnJyYzIgcGBwYHBhUUFxYXFhUUFxYXFhUVFRUHBgcGBzA3BgcHEzY3NhcyFyYXFhcWFxYVFAcGBwY3BgcGByInJicmJyYnJjc0NzY3aAYBAQwFCQ4OCwoODwgKBwYGCgcIDgwNCg4RBwkIBh8GCgcJDg4KCg4RBwkIBgYICwEMCwwMCQ4EEwsHBgGlAQgBDQULDQcLBQQBAggBAQkQCgsKCQYEAgIF5BkUGhgqFx4gIx8eGxcNDQUBCAUOEAoECQQKKgEKAwQKBwICCggCATY0DAoJDAgIBgwIGRYUGCELFgUoFRQODg8aHygoKDQCAQEHCAIIBwYQChgSGhwVFhwlDhIMEQYHCwoCAwQBAwgGAwEUFSQBHyQkJQgOEQcgHwgGAQEBAwkCAh0dCAkfIRsiCw4DBAMBAgIEAgoHCgsQAQgJGpsMDgkNCgoDBAcIBQUDAgUEAgEEDAUPDgoPCAIBBgMEAgIGBAEsCQ4DAhIFCQgGBgkJCgwOCgoOEQcJCAYGCgcJDg4L8AoOEQcJCAYGCgcJDg4LDw4OBgEKBQcGAg4HCw4QASgCAwIDCw0LEgwPDgEBCAEBBgYHCgkMDA0BCgYKuhkPFQ4TCAoGARIQISImJTMBAxEHDQUFAwIBAgQEAQERBQQKCREIFBYSGBISEwwEBgsDHRQaFQwjGxsVFQ0KBAYQCBQQDhILCQgBCgcXGg0PEhUaGiVKPggTCwkCDhYUBQICFxcYFAEbDg0CBQQVFQgHBQMEAgIDAgEBCAMKDxAXDA0ICQoNBQEDCw4HBAIEDRIfiR4UFhACDQsdAcsMAgMFAgECAwYEDAcPCA4RBgMBBAUCAgMEBQECDAoMDAUNDwQAAAQASf/2A0MCBAAiAEUAZgEAABpBBABGAAEAEgBGdi83GHYAMTC6AQEAEgAFKxM0NzYHNjc2NzYzMhcWFxYXFhUUBwYHBgcGIyInJicmJyY1BzQ3Njc2NzYzMhcWFxYXFhUUBwYHMDcGBwYjIicmJyYnJjUlNjc2NzY1NTUnMBcmMzIHBgcGBwYHBhUVFRYXFzY3NjcHNgcGMQcGBwYjIicmJyYnJjU0NzY3Ngc2NzY3JyYnJhcmJyY1NDc2NzY3Nzc2FxcWBwcGBwYHBhUUFxYXMzMyFxYXFhcWFxYVFAcGBwYHBgcGFRQXFhcWFxYzMjc2Nzc3JicmJyYnJjU0NzY3Njc2Nzc3NjMzMhUVBxYXFhcVFRQHBgcWFyYXFhcWFxYHBwY1NCcmJyYnJicnaAYBAQwFCQ4OCwoODwgKBwYGCgcIDgwNCg4RBwkIBh8GCgcJDg4KCg4RBwkIBgYICwEMCwwMCQ4EEwsHBgJ8AQEIBgQGAiMlLywSCgwJCAcEBQQHCAkLAwADAQEIKyksIyAkKR8iDxEJBxIBAgoUDA8RFAgDAQoHBQQDBQMLEj4GBj8GBy0TCAoFBAQEBxUdBAIFBgYFAgYDBRoaHAoPCAcEBAsJDAwNEBgWESwnCggKBQoHBQYKBg4KCRMJCwEHSAgKBgQGBQ4LGQQFARATFBMQDQ5JCwQGBgMBAwkJASwJDgMCEgUJCAYGCQkKDA4KCg4RBwkIBgYKBwkODgvwCg4RBwkIBgYKBwkODgsPDg4GAQoFBwYCDgcLDhCLAgEHDQoQGgsGARIQBwUHCgcMCAkVEgUHCgYJCweFCQECCB8QEQ4QGCIcHR4NDg0SAQMQDwkHBwwHAwIOFBASBgoJCgcPFT8GBj4GBiUQCREKDAgHBwUEAgUKCAwFCAYEBQIMExMLEQ0QCwkJBwsJBgQFBgkXFwkLEBYPFRQUChAWCRQKCg1FPgcIPmYHDQwVJy4eGhgaBgYBCwUJCAoIBh8FDAcHBwMBAwYNCwAEABX/wgKWAgQA1wDtAPoBGgAaQQQARgABAAAARnYvNxh2ADEwugEbAAAABSs3NDc2NzY3NjMyFxYXFxYXFhUUBwYzBgcGBwYjMicXFjcwMzMzMzMyFxcWBwYHBgcVFRUVMzM3Njc2NzY3JyMjIyMiJyYnJicmNTQ3Njc2NzY3NzAzMjE1FBcmJychIjc3NjMhMhcXFhUUBwYHBwcHBgcGBzA3BgcGFzAVFBcWJxYXFhcWMzAzMzI3NjcmNzY3Njc2MzIXFhcWMRYXJhcUBwYHBgcGBxcWIyMiJycGBwYHBgcGIyInJicmJyYnJjU1NTQ3NDc2MzIHBiMiJzAzIicmJyYnJjclNzY3Fjc2NzU1FBcWJwYHBgcGBwYHEyYzMzIVFRQjIyInJwE2MTY3MDc2NzY3JhcwIyInFicmMxUiBwYVFAcGFRQXFQkJDwkPEhAQDxEKEwYIAQsCAQEVCBESDxgTCQMCAgsKJyICAjQGAwQHBQQCCy4aCBEPCQYJGQoHExEUFxgTDgsFCAsVDhUU8AICAgEBBv37CQEKAQcCEwUCKgECBgUNFPAJCgcNAQUCAwECAQICBQMGAgICHwsTBRIDCAYYEBkdHgoODwgBBQQBBAkHERcaDiVQBQw0BQIbCw8WCg0NIgUPGBQbAgEWCQwCAQYJNjQQEg4TAhkYGQ4NDAsCAbQQDRAEDgkCAgMLCAcJEw4IAQKTBAwqCAgVBgIV/g4CBAUDAwkCAQEBAgQCAwsQFAcEAgEEAaUQEA4LDQsKBQgLFQkNAgIICQEBCAgJBg4HAgEBHwMHCgoJBA0OEgUCBAMJDQoNIg4QGBgcHRMQDxEKEwgLBkkCBAIBAgYJPgcFaAIBBgYLBAsLVAQHBQ0DDAYGAwIFCgMEBgYDAwECAQUSFRIZFQ0LBgkJAQgPAxgQFA8SEg8JE6oLBDYGBwsDBQMDBQYLAQEYDhENCgoKCAEBCRAFBQUHCgkQExAsBwYLAQ4LAwYCAgMECwIEBRENDgIEASgLCD4IBT7+tAECBQEBCQIDAwIDBAsQEAMCBwICBwgCAgAAAwBJ//YCtQIEACIARQChABpBBABGAAEAEgBGdi83GHYAMTC6AKIAEgAFKxM0NzYHNjc2NzYzMhcWFxYXFhUUBwYHBgcGIyInJicmJyY1BzQ3Njc2NzYzMhcWFxYXFhUUBwYHMDcGBwYjIicmJyYnJjU3JjU0NzY3Njc2FzIXFhcWMRcXNjc2NzY3Nic0JzQXJicmJyYHIgcGBwYnJyYzMjc2BzY3NjMyFxYXFhcWBxQHBgcGBwYHFxcWIyMiJycjIyMjIicmJyYxJicmJ2gGAQEMBQkODgsKDg8ICgcGBgoHCA4MDQoOEQcJCAYfBgoHCQ4OCgoOEQcJCAYGCAsBDAsMDAkOBBMLBwb7AQYJCBUEDAsHDgYRAwsGJxshFBoKDQEEAQcGCQsLByoiISEJAxUCCgQKGgENFw0aIR4jFxwMEAIOCx4UHxseIEQGDSoFAmYLGgUQDQwSDAIKCQkFASwJDgMCEgUJCAYGCQkKDA4KCg4RBwkIBgYKBwkODgvwCg4RBwkIBgYKBwkODgsPDg4GAQoFBwYCDgcLDhCuAgEKDhAICQEEAgICBwELBg4OEg0VDxEMCAgBAggDBAMDAQsIFgYLXgoDCAEFBAIOEBkWGx0fHRkWGBQSDgk4hQwEtwMEBQEJDAoNAAIACv/2AkICBABYAJMAGkEEAEYAAQAYAEZ2LzcYdgAxMLoAlAAYAAUrNwYVNDc2NzYHNjc2NyYnJicmJyY1NDc0MzY3Njc2NzcwMzMzIhU1NSMiNzc2MyEyFRUUIyMDFBcWJxYXFhcXFxYnJycmJyY3NQYHBgcGBwYjIicmJyYnJjcXFgcGFTAXMzMyNzY3Njc2NzcjFxYXFAcGBwYHBgcHBgcGBzAXFhcWMRcWNzAzMzMyFxcWBwcHBgcGFysBBgQLAgEPFQkJCQUSCwkIBgcBCgYGEAwVhwIDCAj9CgILAQcCHQgITCgCAQIDAwEBCgoQGS8jEgkGBgwGChgTGQ4cIBwhIyQMEAhhAgMDAREVGiAhFB8WFBAUQQYCAQoHEgkTFRApGA4HAgMIBQIJAwICHSwEAioIC1AtHAYHA6cCAQoQCxMDAQ8MBQQDAwgLCRASDwcJAQgDBgUGBSoICwIJPgcIPgj+hQUKAwQIAgEBEgwWCRENChAPCxYLBAYKBgMCCAgQGBIVFB8GAwMCAgUHCBEQEBTlGAcNCgoICwUGCAMKBAYCAgMIAgEHAgEDNAkEGhASCAkGAAAEABX/wgIZAgQAdgCgALoAxwAaQQQARgABABQARnYvNxh2ADEwugDIABQABSs3NDc2NzY3NycmJyYnJyYVNDc2NzY3Njc3NxU1NSEiNTU0MyEyFxcwFRQHBgcHBwYHBgcGBwYHFBcWFxYXFjczMzI3NjU0NzY3Njc2MzIXFhcWFxYXFhUUBwYHBgcGBxYXFhcWIyMiJycHBwYjIyMiJyYnJicmNRcUBwYVFBczMzI3Njc2BzY3NjcnBgcGBwYjIgciNwYHBgcGBwYVBjEGFTc3Njc2NxcnJjU0JxYxMCMiBwYHBjcGBwYHEyYzMzIVFRQjIyInJyoFBQwKEhcQDgoBAQgDCw8SEh8eHIFV/nIICAGrBgIfHBkvPDcmGhwTEwkJAQQGBgsICwcOEgwHBQsMFBAXGBsQDwoQCwgGCAELDRUVGhYeCxQYIwoQSQQCGxEdAgIXHRkWGhkbDw5OAQQBERUPFxIOAQILDQkECQ8OEAYBAwUNAQMFBRMICgMBBgO3LRoPCQUCDwUBAQINDg4QAQIKBwIFsAQMKggIFQYCFTwQDw8MCgkJDAsKAQMdHQQTGhoSEhQRChoPBQgDCD4IBmgCDw0LCwoLCwsNDw8REBQFBwgDBQIDAQYFDBAWFRQTDAwFAw4LCwkNAgIVFhQQFRENCikkLS0NAyQKEgEJCA8VFBUSFQICBwcDAgIDBQECBw0JBzYBAgMEAQIBAgUHBgcJAQEIDwOiFg4OBwcBCAIFAgICBwYQAQMREAUPATALCD4IBT4AAAIANAAfAZECIwB4AJIAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAkwAAAAUrNzQ3Njc2NzY3JyYnJicmNTQ3Njc2NzYXMhcXFhcWFxYXFhUUBwYHNgcGBwYHIicmJyYnJicHFCMGBxQHNgcHFBcWFxcWFxYXFxYHBgcGBwYHBhcwFTAXFxYXFjMyNzY3Njc2NzYHBxQHBgcGBwYHBiMiJyYnJicmNRMXFzMzNzcnJicmNTQnFjEwIyIHBgcGBwYHNAUHCg4aDRMXDgsNDQoSDyEcGh4ZAgIqFRUUBwcKAQkJEQMBBxYRFggOCA8QEQwPBAEEBAIBAgcGBg0mHw8EAR8FCikYGBcZCggFAgYCCAMMGiMZIx4aHBESAwoCFQ0YEBYZGhodGhgeGw8NlhAfExEJBgEIBQUBAQIGDggLCRMEBq8REBQODhEJCBANDgkREhAYGRkaHAwPAQEXDhAOBwcPAQMUDRALAgEHCQQCAgIHBAwHDwUBAwQDCQMEEAYHBgQNDQUBAz4JAwwKCxEOEAsNAwgIAwMBCggWFB4jJCcrhwICGw0WDAsHBQwIGBkbGhYBEwQDCQYCCAICBQICAgICBQILAgUAAgAqAB8BpgGRACUARwAaQQQARgABAAAARnYvNxh2ADEwugBIAAAABSs3NDc2NzY3Njc2MyU2BwcGBwcWFxYVFAcGBwYHBiciJyYnJicmNRcUFxYnFhcWFyIXMjc2NzY3NjU0JyYnJicmJwcHBwYHBhUqBQQNCAgMEAEBAS4MAgoBBIgTDw0LDxIKFBYaIhsbFxMMDEQCAQICBQUFAREPGBgQDgcGAgMDCQUGCEEQDgMEArkUEw8OEwoPCgFdBA0+BQIxHyYoIBUUEgoPCgkBDAkXFB4fHTQGCgMEBQUFAgIFBwgJDg0UAQoIBhUKCggcGxcFDgcMAAADADT/4QIjAgQAdQCWALkAGkEEAEYAAQAZAEZ2LzcYdgAxMLoAugAZAAUrNzQ3Njc2NzY3NycnJicmJycyFRYXFhUVFRQHBgcGNwYHIgciJyYnJjEmJyY1NDc2NzY3NhcyFxYXFhcWFzM3NTQzMzIVFQMwFxYXFhUUFyIXJicnJicmNzcHFhcWFzAnFhcWFRQHBgcGBwYjIicmJyYXJicmJxcUFxYXFxY3MDMyNzY3Njc2NTQxJjEiJycnBgcGBwYHBycUFzAXFhcWFxYzMDMyNzY3Njc2NTQnJiciBwYHBgcGBwYVUwUHCwccDBy8FiAVEgsECAEGAwMKBxEEAgsZAyQWFBISAwkIBQsPEw4cHRwcGxwaJBgaGwoUCFMIKQIEAwECTUsMGyMUBAcGCZYJBQkIAQoFBwoIERMaGhoVFBISAwEPCQgCRAIDAxAFAwIQEw0JCgMFAgQCCggODg0MARMKHwEEAwEFAwMBAgkTCwsGBAUCAgIOEQ0JAQMMCAU7EQ8QCwgVCQ9PFRYQBwQBBgEHAwIEFRUNDAoMAwEEBAMFBgsCDRgUFRUWFg4OCwkBCwsVGRkaJbU9CAg+/n0KCwUBAwQJEAMLEg4HDAljNQcFCQ4BDAsMDA4MDAoKBwUFBgsCAQ8SDhQWAgIHAgcCAQUFCQwGCQgCAQIKCAQHBgwBEAryAQEBAQEFAgECAwQDBwYJBQoFAwUFCQEBAwgGBgABAAr/7AHQAgQAWgAaQQQARgABABMARnYvNxh2ADEwugBbABMABSsBNjMzMgcHAxQXFxYXFhcWJyYnJicmFyYnJjc1BQYnJyY3NyYnJicmJyY1NDc2NzY3Njc2FxcWBwcGMQYHBgcVFTAHBgcGFRQXFhcWFxYXFjMyNzY3Njc2Nzc3AW0BB1MJAQogAggDCAUDGR8YGRYQAwENDAoC/ucIAxUCB6MPCRELEAgIEAwjCAUHDQQGSAcECgEMCg8NAQkGBQMDAgEBBgUFCAcPEw8hCQwHCgsB/QcJPv6TBAUSCw4MAhMFBAkJCgIBDRIRCxODBAg/BwNDCQcOEQ8QEhErNCpLFwkQEAUDKgQHFAIMFBkgCgoDFyMkJg4KCwEBAQoEAwkOECMMDxG7PwACABX/1gIjAgQAVgBoABpBBABGAAEADgBGdi83GHYAMTC6AGkADgAFKzc0NzY3NzcmJyYnJhcmJyYnNDU2NzY3IyI3NzYzITIVFRQjIwMUFxcWFRQXFhcWIyInJicmJyY3NwYHBgcGBwYHFBcWFxYXFhcWIyMnIhcmJyYnJicmNTcwFxYnFyYXFzY3NzcjBwcGBzQJCBEwLQ0NGAwBAw8KCQIDCQYVXQkBCgEHAfQICFYfAggBBAQJGh4dFRcNDg4LAgkoHiQZGA4LAQMEAwoCBQ0OFAgCR0UbFhYREwcHgwIBAgcKGhYdFjYTgwgYBQJmFA8SDyEYBwkSDAECCQ4KDgEBFBgVNAk+Bwg+CP6PBAUSAgEHBwUFDwkIDQkQDwxmDg8SFA4TDhUICg4FEQMHDQ4QEAYNDhYYFBMaxQoDBBIMGhYLBgytGkwTEgAAAQA0ACoB0AGHAFEAGkEEAEYAAQAXAEZ2LzcYdgAxMLoAUgAXAAUrEzA1NTU0MzMzNzYHBwYHBxYXFhcWFxYVFAcGBwYHBiMiJyYnJicmNTQ3Njc2Nzc2BwYHBhUUFxYXFhcWNzI3Njc2NzYnJjU0JyYnJicmIyInJ9sICwjQDAIKAQWBBAwOCAYMBgkJEhQZFx0oIB8cIg8QBQcKAQIqEwgIBwUICA0VExQQDBMTCg0FBQUBAwIFCgkLDwcBCgE+AgoLCCoCC0kGARsEDRIQBx0WDBkXFQsRCAcRDiInKigzExgYFAIBFQoUEyAgEh8ZGxAaCw0BBQgGCAwLDAIBDg0LCQkDBQY0AAABACAAPgHvAZEAawAaQQQARgABAAAARnYvNxh2ADEwugBsAAAABSs3Jjc3NhcXFxYXFjMyNzY3NjE2NzY1NCcmJyYnJiMiJyYHBgcGBwYHBicnJjc2NzY3Njc2FzIXFhcWFxYXJiMzMzMzMjc2NzY3Njc2BwcUBwYjIyMjIyInJycWNRQHBgcGBwYjIicmJyYnJicgAgIVBwcnIRALCwgfGRsQARQICgUIBwYDBAEEAgEKCxUNEA0RCwMVAQUEEg4HDAwOEhYWFBcPDQ0EAQcCCAIICxMWCAcICgIXCAoFBAoUFQsKBAIKCw4OCx0UHiIaGBYVFh0YHRj+BAQfCgo5LhAGBggIDQEKDQ4TBg8QCwkDBAMBAgEKBQsIEQsPXgYDAggIAwYDBAILCxUNHR4bBwIEAwQICgY7P1QIBQQCCgsOFCEeGh8UDgsODRwWISYsAAMAFgAfAbECGQA2AF4ApgAaQQQARgABADkARnYvNxh2ADEwugCnADkABSsBJwcHBicnJjM3NjcwMzI3NycmJyYnJic0NzY3Njc2FzIXFhcyFRYXFhcUBwYHBwcXFhUVFCcnJxYXFjEwNzc2Nzc2NzY3JjEmMyIVNCcwIyMiBwYHBjMGBwYXFhUVFQcmNzc2FxYXFhcWFxYzMjc2NzYHNjc2JzU3IzQxJjEiBwYHBjEGBwYnJyY3Njc2MzIXFhcWFxYVFAcGBwYHBiMiJyYnJicmJwEdJzVuBgMqBw4uDRcCDg0HBgkEBwoEAgsKFxQaHhcXFhUWAREIBwIJBxIeDX0EDIhcBAMGEyQLFRUGAwYDBRAUCAECFBcQFhICARMHBQMBqwICCgUIDxIVERAYGBANDg8OAwIQBgcBEBACCQoHCgoJAQgGHwMFEhEXFBESEg8JCAYICBEQGBMeIB4bHhkYFg8BBR4PGgEFSQwCAgYDAgUJCAYSCQ8YExMSDgsJAQgHEgEWFhEbDRIOFxsKTAIFKg4HU3QDAgIFDQkLDAYFCAUEEAgBAQcIDgEKCQcGAgEKBuMDBBUMChMREAkIBwUHBw8EAgsJCw0JAgIBAwIEChECDAw+BgQRCAkJCg8IEhAQHBYWERYKDAgHEQ4YFhsAAAQAFv86AiMCGQBQAHgAwADjABpBBABGAAEASQBGdi83GHYAMTC6AOQASQAFKwEnBwcGJycmMzc2NzAzMjc3JyYnJicmJzQ3Njc2NzYXMhcWFzIVFhcWFxQHBgcHBxc3NzYzMzIHBwMUFxYXFhUUFxYXFiMiJyYnJicmNTU3JycWFxYxMDc3Njc3Njc2NyYxJjMiFTQnMCMjIgcGBwYzBgcGFxYVFRUHJjc3NhcWFxYXFhcWMzI3Njc2BzY3Nic1NyM0MSYxIgcGBwYxBgcGJycmNzY3NjMyFxYXFhcWFRQHBgcGBwYjIicmJyYnJicBNDc2NzY3NjMyFxYnFhcWFxYVFAcGBwYHBiMiJyYnJicmNQEdJzVuBgMqBw4uDRcCDg0HBgkEBwoEAgsKFxQaHhcXFhUWAREIBwIJBxIeDXIUCgEHUwkBCh8CAwIDBAQJGh4dFRYNDg4KCoNcBAMGEyQLFRUGAwYDBRAUCAECFBcQFhICARMHBQMBqwICCgUIDxIVERAYGBANDg8OAwIQBgcBEBACCQoHCgoJAQgGHwMFEhEXFBESEg8JCAYICBEQGBMeIB4bHhkYFg8BYQYGCgcMDhAJDgMCEgUJCAYGCgcJDg4KDw4MBgkJBgEFHg8aAQVJDAICBgMCBQkIBhIJDxgTExIOCwkBCAcSARYWERsNEg4XGwpFzj4HCT7+fgEGBQICBAcHBQUPCQgNCRAODB9FUHQDAgIFDQkLDAYFCAUEEAgBAQcIDgEKCQcGAgEKBuMDBBUMChMREAkIBwUHBw8EAgsJCw0JAgIBAwIEChECDAw+BgQRCAkJCg8IEhAQHBYWERYKDAgHEQ4YFhv+6wkOCwsMBwYGAQEMBQkODgoKDhEHCQgGBgcJCQ8OCwACACoAcwGHAgQAIQBpABpBBABGAAEAHwBGdi83GHYAMTC6AGoAHwAFKzcWFxYzMDMyNzY3Njc2NycmJyYnJiMiBwYHBgcGFxQXFhcTMBcWFxYXFhcWFRQHBgcGBwYHIicmJyYnJjU0NzY3Njc2NzIXFhcWFxYXNjU0JyYnJiMiBwYHBicnJjc3NzYXJhcwFyYjMzOLBQQCAgINEA4OEAwJCwgFBAYJBQYJDBcNDwcHAQIBBXcDHRQXDxYJDBEQIBwqJC0dFhcQEg0MCwwUEB8dFxIQDgwMEAUJBgsCBwMBDxMNCggEHwULFSgFAwMLAQEDAgi/BQIBBQUKCg0LFRIJCQMDAgcLCxEKDAYHDgQMATsBCxMUGiEXGBIsJCggHRIPAgsMFA4cGx8TGhgUDQ4NBAkIEQkRBw4aFSMpBQcDBQUJBwk/CwECCAEEBAsCAgABADQAHwGHAgIAZwAaQQQARgABAAoARnYvNxh2ADEwugBoAAoABSslFAcGBwYHBgcGByMmJyYnJicmNTQ3Ngc2NzAHNjc2NzcnJicmJyY1NDc2NzYxNzc3NhcXFgcHBwcwNwYHBhcUFxcWFxYzNzYXFxYHBwYHBgcGBwYXFBcWFxYXFjMyNzY3Njc2NzYHBwFyAgoZCh0VDyQEIw0bFRoUDQsGAQEMBQEFCQESKBEPCQcJBwMEBQEVFD8GBjQGBgogHwEEAwMBAgYCBwEDKgYDHwQIaA8JCwMEAwMBAgIEAggDDBoaHxsaHhMbFAUVhAICCxUJFwwGDgEEExAbGhkdEwkOAwISBQMMCQEMEQ0MCgcLDAYNCg8IAhUVPgYGNAYGCiAfAwkLCwcBCAgCBAEKAQU+CAMqBQcIBwkLCwcGCgUGAwMBDA4YFyIWLCAlkgAEAB//zAIZAgQAWgBoAHIAfwAaQQQARgABAA0ARnYvNxh2ADEwugCAAA0ABSs3Jjc2NzY3Njc3JicmJyYnJic0NzY3IyI1NTQzITIXFhcWFRQHBgcGBwYHBwYHBgcwNwYHBhcWBwYVFhcWFxYzNjc2NzYXFxYHBgcGByI3BgcGIyInJicmJyY1NxQXFhcWFxYXNycHBhc3FzY3Njc2NzcjNyYzMzIVFRQjIyInJzQHCQkNBQsND0APDhURDwkIAggGDkgICAF3BQIbDgwJCg4QFhgXqA0PCQwBBAMDAQEDAQIHBRAJEkUxNikKBBUBAxIXGiABAxsdIB4eHyAaFQ0LjQIEBAcFAgtbZBMIAUdjBQUJAwYCA4TCBAw/CAgqBgIVZA4LCwQJCAoFGAcJDBMNEQsPJiYdIgg+CAQzNDAzFBIXERAQEw0/BQgFDAMJCwsHBAMBAQIEAwQCCxkZKQoOUwMEFw0PBAELBgUKDRUVHB8ctAYFCgcMBgIHJIdGIwuekQcJEw8aFDFDCwg+CAU+AAACAB8AUwG7AgQAMQBNABpBBABGAAEACgBGdi83GHYAMTC6AE4ACgAFKwEGBwcGBwYHBgcGJyInJicmJyY3NDc2NzY3Njc3NicmJycmNzc2FxcWBwYHNzYXFgcHBRYXFjMwMzI3Njc2BzY3NwYHBgcGNwYHBhcVFQGxAQZtBg8QGh4cIR4UExQKDQsLAgkHERIVFRxNBAEDCBYGCl4IAxQGBAEHQiULCQIK/tIDAwMBAgcNCxABAgcJCg0QEwcDAhEGBgEBHwUBFCUbIhocDBACBQgKCQ8TEA4UDxIXDA0HHCcfIhYgCQMfAwk+HSIVGAcDAQEJNIwDAgEHBhABAwwYHwYJCwgDAQwHCAcLBwACABX/zAN7AgQAkwCuABpBBABGAAEADwBGdi83GHYAMTC6AK8ADwAFKzc0NzY3Njc2MzIXFhcXFhc3Njc2NzY1NSEiNzc2MyEyFxcWFxYnFhcWFzY3NjMyFxYXFhcXNyEiJycmMyEyBwcGIyMDMBcWJxYXFxcWIyInJicmJyY3NQcGJycmNzcnBwYnJyY3NycnJicmMyIHBgcGBwcGBwcXFgcHBiMjIyI1NCcmJwYHBgcGBwYjIicmJyYnJjUXFRUzMzI3Njc3NycmJyYnJiMiBwYHBgcGFRU0CQgPCg0REwwQEg0gCRAeEwUIBwX+0AkBCgEHARkEAh8PEAQCCgcCAhkWGBoYFhkSFhUlFP76BAMqCA8B6gkBCgEHTR4CAQIEBAoKChAZGBkODQwLAu4HBCAEB+oPvwgDFQIHsQoMBwsVAg4PCxQHCxQeFD1HAgY0AgIKCwgIBwwNDRAZCA8JFhQNDwsKBwVEAgsGDggIFxgNBQgGBAQBDA0JCwUCA+MdFRcOEw4NCQwNLgwbKB8LFRwaEBgJPgcCHxAPAwIOFAgNDQYHDhAZHyhM2gQ+DAk+B/6PCgMECgcSDA0FBwoJDg8LMYEEBz4HBIUmWwQJSQYDTgoNAwMDAwIGAwgRJhU/wQYEHwEIJzMuLwoICQgEBAIJCBITGxoaNAsCAgIEFxgUBwgKBgMHBg8HBhUDHwAEAEn/9gMTAiMAIgBFAGkAzQAaQQQARgABABIARnYvNxh2ADEwugDOABIABSsTNDc2BzY3Njc2MzIXFhcWFxYVFAcGBwYHBiMiJyYnJicmNQc0NzY3Njc2MzIXFhcWFxYVFAcGBzA3BgcGIyInJicmJyY1JRYXJhcyNzY3Njc2JzQnJicmJyYnBwYHBgcGBwYXFBcWJxYXNzc3NjM3Njc2NzU0MzMyFRUDFBcWFxcXFicmJyYnJicmNzcHFhcWBxQHBgcGBwYnIicmJyYnJjU0NzY3Njc2NzcnJicmJyY1NDc2NzY3Njc2FxcWBwYHBgcGBwYVFBcWFxYXF2gGAQEMBQkODgsKDg8ICgcGBgoHCA4MDQoOEQcJCAYfBgoHCQ4OCgoOEQcJCAYGCAsBDAsMDAkOBBMLBwYBRgIIARIUGBQNDggHAQICBQQMCBYwBgoIAwUDAwECAQIBBka1CgEBCQcCAQcIUwgqAgQECgkOFiIOFw8PCAcGFI0iEBMFCQoPDRoYGSIbGxYZCAsFCAkJEAwTEwkGCAoHBRQOKxoXDgwEBDQIDAoLESEfDQ4CAgQBAQUBLAkOAwISBQkIBgYJCQoMDgoKDhEHCQgGBgoHCQ4OC/AKDhEHCQgGBgoHCQ4OCw8ODgYBCgUHBgIOBwsOEC8DAwEDBQYJCg0QEAIKBgoKCQYMEwMLCwwNCg0NBwoDBAQH3kYJAQIHAgEHUAgIPv6HBAUKBxIMEgUIBQgLDxIQDOI1GB4iLhMUEwsNCwkBDAkYGRgZIxUUGA0NDgkIBwwJDQ4WFBUUFA8ZEgwIBAEEPgoDAwcIFxENEAkGDggIAQIFAAABABX/zALUAgQA3wAaQQQARgABABQARnYvNxh2ADEwugDgABQABSs3NDc2NzY3NjcmJyYnJicmJzQ3Njc3NzczMzY3NjEUMyEiNTU0MyEyFxcXFhcWBxQHNgcHBjE2BwYzBgcGIwcHBiMGBzAHBjMyNRQXMDMyFRQXFjE2NzYzMhcWFxYXFgcGBwYHBgcGBxcXFhcWNzAzMjc2NzY3Njc3IyInJyYzITIVFRQjIwMUFxYXFxYXFicmJyYnJhcmJyYnBwcGBwciJyYnJicmNzMyNzY3Njc2NzAnJjMiJyYnJiMiBwYHBgcGFRQXFhcWFxY3MzMzMgcGBwYHBiMjIyMiJyYnJicmNTQFBgsPGhcUCwsMBhAICQIKCREYHJQLBwMCAgj+vQgIAU0FAgsKBwIEAgIBAggBAhACAQ0FAQJ+DwcGBAECCAEIAQIIAgImGh4dGRIWDhEICQEEEQoZFBgUCwUJCwQGAwIWHBUbExMPEhRqBQIfBg0BOAgIVh8CBAQKAwcQGCIOEhQDAQ4IAgERIBQVIiMeGx4hAgQhFw4XFA0XBQUCBAoDBAICBwEFJiAiJSANDwoIFRAVGBwpHRgMBQUHBgQCBBMNPiAjJiMkDRFwFBgWFRQVEQsGCQkLBggHEA0ODAsLCxUEAwYICD4IBR4VEQYNCwQKAwQSAwINAQcDARUHAwUBAQQIAQEIAgYEEQYHCQkQEhEYFBMVDBAKBwQBDw0FAQMBCAYPExsVIdwEPgwIPgj+jwQFCgcbBAkTBggFBwwCAQ4SBQUJDQYDAxMRKCgWGwgCAwUGBQQFAwMDAgQBDw4fHBYZGBMPEBEPCAcBCwsJCgQCDg8ZHxccHAACAB8AAAJiAhkAlAC8ABpBBABGAAEACQBGdi83GHYAMTC6AL0ACQAFKzcGJycmNzcnBgcHBicnJjc3NzAnJicmNTU1NDc2NzYxNjc2FzIXFhcWFxYXFAcGBwY3BgcHFzc2FxcWBwcHBgcGBwcUFxYXMzMyNzY3Njc2NzQVNyMiNTU0MzMyFRUUIyMDFBcWJxYXMBcXFicWMRQnJicmJyYXJicmNRUHBgcGBwciJyYnJicmNSY1NDc2NzYxBjcHExUVFhcWFzc3NzY1MDU0MTAjIicmJyYjIgcGBwYjIgcGNwYHBgcGFWkIAxUDCbcaDix1BwIVAwoqPwMJBQEJBxEBGBkeHhUVEhIPCggCCQcSAQIIFB4WOgcDFAMHPyoTCA8LDgICAwcKFBQWGhgTFAcUIQgI0QgITSgCAQICBQEIAgEDChYSExADAQkIBg0VEREYIxUUGA0KCAYFBgIDERojXmMDAwMFMiQYBQIEAgIHAQUQDhgOAgMGCgMEBAcDAwGHAwg/CAM5FAQIEwEGPwoBBQwDCQwCARUVFBUSEwERCQkCCQgQDhcQGQ4ODRIBAw0SFB0TAgc0CAMVIxAJDw4UAgIDBAoJFRgbHhQBA8gIPggIPgj+jwQKAwQGBgISBAMPCwMGCAgKAgEJDg4LAgwQCAUEAwUICQoUFQ8GCAcHCAUVGgwgAQIKAwECAgQYDxkHAgICAwIEAQcKDAICAQIBBgIIAg4AAf7n/xD/dP+dACAAGkEEAEYAAQAAAEZ2LzcYdgAxMLoAIQAAAAUrBTQ3Njc2NzY3MhcWFxYXFhUUBwYHBgcGIyInJicmJyY1/ucGCgcIDgoOCw4TBQkIBgYKBwkODgsKDg4JCQgGqQoOEQcICAQCBgsFCQ4OCwoOEQcJCAYGCAkJDg4LAAAAAE8ATwBPAE8AugEGAQYBBgE3AXcB1AHUAdQC9QMaA3YDdgN2A5kEDgTQBV0GPgbaB3IIMQjKCSoJ4AngCl4KXgqDCoMLSgtKC9UM1Q2DDYMOYw5jDr0PfxBNETAR1hHWEmgTVxQEFOgVbBZIFx8YHBi1GUcZ0xqFG0sb+xx5HHkdMB4OHtoe2h/3IMshnyJzI3kkDCSzJZomdSc+KDspBilRKe8qJyqrKyMrrSwjLOYtqC2oLiguKC60LrQu+i76L3kwHzAfMB8wHzAfMB8wHzAfMMowyjFqMWoxkzGTMZMxkzJfMyszKzMrNGk0aTRpNT41PjU+Nlc3VTdVN1U3VTe8OFo4WjhaOL04vTi9OL05MDkwOVg5WDlYOVg5WDmgOaA50TnROdE50TrROtE60TrRO7Y7tju2O7Y82jzaPUc94D3gPeA94D3gPeA94D3gPeA+Uj6+P2o/aj/lQLFBgUGBQ1pE1kTWRmRHWUdZR1lHWUg2SVpKPEq4S8lLyUxfTQZNBk2LTYtONE40TjRPLVB8UHxRJFHMUcxRzFKVUpVTHFMcVCRUJFQkVCRVX1agVqBWoFagV7NXs1f2V/YAAAAOAK4AAQAABAkAAACoAAAAAQAABAkAAQAcAFQAAQAABAkAAgAOAGIAAQAABAkAAwBQAGkAAQAABAkABAAcAJEAAQAABAkABQASAJ8AAQAABAkABgAcAKgAAwABBAkAAACoALYAAwABBAkAAQAcAV4AAwABBAkAAgAOAXoAAwABBAkAAwBQAYgAAwABBAkABAAcAdgAAwABBAkABQASAfQAAwABBAkABgAcAgZDb3B5cmlnaHQgKGMpIDE5OTIsIE1vZHVsYXIgSW5mb1RlY2gsIFBVTkUsIElORElBLiAtIExpY2VuY2VkIHRvIFVzZXIgd2l0aCBSZWcuIE5vLiBLSU5MT0MxMDQxYm9sZFJlZ3VsYXJNb2R1bGFyIEluZm9UZWNoIEtJTkxPQzEwNDFib2xkJSU4NDMgODQzS0lOTE9DMTA0MWJvbGQxOC1TZXAtMThLSU5MT0MxMDQxYm9sZABDAG8AcAB5AHIAaQBnAGgAdAAgACgAYwApACAAMQA5ADkAMgAsACAATQBvAGQAdQBsAGEAcgAgAEkAbgBmAG8AVABlAGMAaAAsACAAUABVAE4ARQAsACAASQBOAEQASQBBAC4AIAAtACAATABpAGMAZQBuAGMAZQBkACAAdABvACAAVQBzAGUAcgAgAHcAaQB0AGgAIABSAGUAZwAuACAATgBvAC4AIABLAEkATgBMAE8AQwAxADAANAAxAGIAbwBsAGQAUgBlAGcAdQBsAGEAcgBNAG8AZAB1AGwAYQByACAASQBuAGYAbwBUAGUAYwBoACAASwBJAE4ATABPAEMAMQAwADQAMQBiAG8AbABkACUAJQA4ADQAMwAgADgANAAzAEsASQBOAEwATwBDADEAMAA0ADEAYgBvAGwAZAAxADgALQBTAGUAcAAtADEAOABLAEkATgBMAE8AQwAxADAANAAxAGIAbwBsAGQAAwAAAAAAAP6iABQAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

    function b64ToUint8(b64) {
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }

    function loadScriptOnce(src, checkFn) {
      if (checkFn()) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("Failed to load " + src));
        document.head.appendChild(s);
      });
    }

    async function exportSakalResultToPdf(item, btnEl) {
      if (!item || !item.blob) return;
      const origLabel = btnEl ? btnEl.textContent : "Export PDF";
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = "Generating PDF..."; }
      try {
        await loadScriptOnce("https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js", () => Boolean(window.PDFLib));
        await loadScriptOnce("https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js", () => Boolean(window.fontkit));

        const zip = await JSZip.loadAsync(await item.blob.arrayBuffer());
        const docFile = zip.file("word/document.xml");
        if (!docFile) throw new Error("word/document.xml not found");
        const xmlStr = await docFile.async("string");
        const xmlDoc = new DOMParser().parseFromString(xmlStr, "application/xml");
        const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

        const pdfDoc = await window.PDFLib.PDFDocument.create();
        pdfDoc.registerFontkit(window.fontkit);
        const regFont = await pdfDoc.embedFont(b64ToUint8(SAKAL_TTF_REG_B64), { subset: false });
        const boldFont = await pdfDoc.embedFont(b64ToUint8(SAKAL_TTF_BOLD_B64), { subset: false });
        const uiFont = await pdfDoc.embedFont(window.PDFLib.StandardFonts.Helvetica);

        const regSet = new Set(regFont.getCharacterSet());
        const boldSet = new Set(boldFont.getCharacterSet());
        const cleanForFont = (str, set, fallbackSet) => {
          let out = "";
          for (const ch of String(str || "")) {
            const cp = ch.codePointAt(0);
            if (cp === 9) { out += "    "; continue; }
            if (cp < 32) continue;
            if (set.has(cp) || (fallbackSet && fallbackSet.has(cp))) out += ch;
            else out += " ";
          }
          return out;
        };

        const PAGE_W = 595.28;
        const PAGE_H = 841.89;
        const MARGIN = 44;
        const MAX_W = PAGE_W - MARGIN * 2;
        const FONT_SIZE = 13;
        const LINE_H = 20;

        let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
        let y = PAGE_H - MARGIN;
        let pageNum = 1;

        const addNewPage = () => {
          page.drawText(String(pageNum), { x: PAGE_W / 2 - 6, y: 22, size: 9, font: uiFont, color: window.PDFLib.rgb(0.45, 0.45, 0.45) });
          page = pdfDoc.addPage([PAGE_W, PAGE_H]);
          pageNum++;
          y = PAGE_H - MARGIN;
        };

        const paras = Array.from(xmlDoc.getElementsByTagNameNS(W_NS, "p"));
        for (const pEl of paras) {
          const runs = Array.from(pEl.getElementsByTagNameNS(W_NS, "r"));
          const segments = [];
          for (const rEl of runs) {
            const tNodes = Array.from(rEl.getElementsByTagNameNS(W_NS, "t"));
            if (!tNodes.length) continue;
            const rPr = rEl.getElementsByTagNameNS(W_NS, "rPr")[0];
            let isBold = false;
            if (rPr) {
              const bEl = rPr.getElementsByTagNameNS(W_NS, "b")[0];
              if (bEl && bEl.getAttributeNS(W_NS, "val") !== "0" && bEl.getAttribute("w:val") !== "false") isBold = true;
              const rf = rPr.getElementsByTagNameNS(W_NS, "rFonts")[0];
              if (rf) {
                const fn = rf.getAttributeNS(W_NS, "ascii") || rf.getAttribute("w:ascii") || rf.getAttributeNS(W_NS, "cs") || "";
                if (/bold/i.test(fn)) isBold = true;
              }
            }
            const txt = tNodes.map((t) => t.textContent || "").join("");
            if (txt) segments.push({ txt, isBold });
          }

          if (!segments.length) {
            y -= LINE_H * 0.6;
            if (y < MARGIN + 16) addNewPage();
            continue;
          }

          // Tokenize segments into words/spaces for clean wrapping
          const tokens = [];
          for (const seg of segments) {
            const parts = seg.txt.split(/(\s+)/);
            for (const part of parts) {
              if (part) tokens.push({ txt: part, isBold: seg.isBold });
            }
          }

          let lineTokens = [];
          let lineW = 0;
          const flushLine = () => {
            if (y < MARGIN + 16) addNewPage();
            let x = MARGIN;
            for (const lt of lineTokens) {
              const fnt = lt.isBold ? boldFont : regFont;
              const safe = cleanForFont(lt.txt, lt.isBold ? boldSet : regSet, regSet);
              const useFont = (lt.isBold && !boldSet.has(safe.codePointAt(0) || 32)) ? regFont : fnt;
              page.drawText(safe, { x, y, size: FONT_SIZE, font: useFont, color: window.PDFLib.rgb(0.08, 0.08, 0.1) });
              x += useFont.widthOfTextAtSize(safe, FONT_SIZE);
            }
            y -= LINE_H;
            lineTokens = [];
            lineW = 0;
          };

          for (const tok of tokens) {
            const fnt = tok.isBold ? boldFont : regFont;
            const safe = cleanForFont(tok.txt, tok.isBold ? boldSet : regSet, regSet);
            const w = fnt.widthOfTextAtSize(safe, FONT_SIZE);
            if (lineTokens.length > 0 && lineW + w > MAX_W && !/^\s+$/.test(tok.txt)) {
              flushLine();
            }
            if (lineTokens.length === 0 && /^\s+$/.test(tok.txt)) continue;
            lineTokens.push(tok);
            lineW += w;
          }
          if (lineTokens.length > 0) flushLine();
          y -= 4;
        }
        page.drawText(String(pageNum), { x: PAGE_W / 2 - 6, y: 22, size: 9, font: uiFont, color: window.PDFLib.rgb(0.45, 0.45, 0.45) });

        const pdfBytes = await pdfDoc.save();
        const pdfBlob = new Blob([pdfBytes], { type: "application/pdf" });
        const pdfName = (item.outputName || "SakalLipi.docx").replace(/\.docx$/i, "") + ".pdf";
        triggerDownload(pdfBlob, pdfName, "");
        showToast("Sakal Lipi PDF exported!", "success");
      } catch (err) {
        console.error("Sakal PDF export error:", err);
        showToast(err.message || "PDF export failed", "error");
      } finally {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = origLabel; }
      }
    }

    function renderResults() {
      const list = document.getElementById("results-list");
      list.innerHTML = state.results.map((r, i) => {
        const samples = (r.previewSamples || []).slice(0, 2);
        const previewHtml = samples.length > 0
          ? `<div class="mt-3 pt-2.5 border-t border-white/60 space-y-1.5">
              ${samples.map((sm) => `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] bg-white/55 rounded-xl px-2.5 py-1.5">
                  <div class="text-slate-500 truncate font-devanagari">${escapeHtml(sm.before)}</div>
                  <div class="text-slate-900 font-medium truncate font-devanagari">→ ${escapeHtml(sm.after)}</div>
                </div>`).join("")}
            </div>` : "";
        return `
        <div class="liquid-glass rounded-[22px] p-4 space-y-1">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="font-semibold text-sm text-slate-900 truncate">${escapeHtml(r.outputName)}</div>
              <div class="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>${Math.max(1, Math.round(r.sizeBytes / 1024))} KB • ${r.elapsedMs} ms • ${r.runsConverted} runs</span>
                ${r.qa ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${r.qa.issueItems === 0 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}">${r.qa.completionPct}% Clean${r.qa.remainingPct > 0 ? ` • ${r.qa.remainingPct}% Left (${r.qa.issueItems})` : ""}</span>` : ""}
              </div>
            </div>
            <div class="flex flex-wrap gap-2 shrink-0">
              <button type="button" data-idx="${i}" class="btn-dl px-4 py-2 rounded-xl liquid-btn-primary text-white text-xs font-semibold">Download</button>
              ${(r.detectedDirection === "uni2sakal" || r.detectedDirection === "shree2sakal") ? `<button type="button" data-pidx="${i}" class="btn-sakal-pdf px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition">Export PDF</button>` : ""}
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
      list.querySelectorAll(".btn-sakal-pdf").forEach((b) => {
        b.addEventListener("click", () => {
          const item = state.results[Number(b.dataset.pidx)];
          if (item) exportSakalResultToPdf(item, b);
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
          const req = indexedDB.open(DB_NAME, 1);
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
          tx.objectStore(STORE).put({ key, blob, meta, savedAt: Date.now() });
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
          email: state.user.email || ""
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
      listEl.innerHTML = files.map((f, idx) => `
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
          const tDl0 = performance.now();
          setDownloadProgress(true, 25, "Downloading file...");
          try {
            const fbUid = state.user.firebase_uid || state.pinHash;
            const d = await postApi({
              action: "download",
              user_id: state.user.user_id,
              pin_hash: state.pinHash,
              firebase_uid: fbUid,
              email: state.user.email || "",
              drive_id: driveId
            });
            if (d && d.ok) {
              const dlBlob = d.base64 ? base64ToBlob(d.base64, d.mimeType) : null;
              const dlSec = Math.max(0.1, (performance.now() - tDl0) / 1000);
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
          tok = "ADX-" + Math.random().toString(36).substring(2, 6).toUpperCase() + "-" + Date.now().toString(36).slice(-4).toUpperCase();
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
        const res = await fetch(`${API_URL}?action=get_patch&_t=${Date.now()}`, { redirect: "follow" });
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
      storageBucket: "marathi-docx-converter-12933.firebasestorage.app",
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
        const name = fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "User");
        const email = fbUser.email || "";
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
          modal.id = "whats-new-modal";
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
                <div class="p-3 rounded-2xl bg-rose-50/70 border border-rose-100">
                  <div class="font-bold text-rose-900">1. Sakal Lipi (KINLOC1041 + सांकेतिक खुणा) DOCX</div>
                  <p class="text-slate-600 text-xs mt-0.5">Convert DOCX files seamlessly between Sakal Lipi, Unicode Marathi, and SHREE-DEV7-0708 with automatic KINLOC1041reg &amp; KINLOC1041bold mapping.</p>
                </div>
                <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                  <div class="font-bold text-indigo-900">2. Precision Split-Run Matra &amp; Nukta Fix</div>
                  <p class="text-slate-600 text-xs mt-0.5">100% clean short-i (ि) and nukta (ज़िन्दगी, निगाहें) alignment across split XML runs in 300+ page manuscripts.</p>
                </div>
                <div class="p-3 rounded-2xl bg-sky-50/70 border border-sky-100">
                  <div class="font-bold text-sky-900">3. 5-File Non-Blocking Queue &amp; Auto-Detect</div>
                  <p class="text-slate-600 text-xs mt-0.5">Queue up to 5 .docx files at once with automatic Unicode/SHREE-DEV7 detection and Gujarati/Indic font preservation.</p>
                </div>
                <div class="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                  <div class="font-bold text-emerald-900">4. Live Net Speed, Smart Cache &amp; Progress</div>
                  <p class="text-slate-600 text-xs mt-0.5">Track live network speed, runs/s rate, cache hits, elapsed time, and ETA in real time.</p>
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
          modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
        } else {
          modal.classList.remove("hidden");
        }
      } catch (e) { console.warn("WhatsNew modal error:", e); }
    }


    async function initApp() {
      try {
      if (window.lucide) lucide.createIcons();
      checkOnlineGate();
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
      if (saved && saved.user && saved.user.firebase_uid && saved.pinHash) {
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
        state.direction = DIR_SWAP[state.direction] || "s2u";
        updateDirectionUI();
      });
      document.getElementById("digits-toggle").addEventListener("change", runLiveText);
      const dtpEl = document.getElementById("dtp-cleaner-toggle");
      if (dtpEl) dtpEl.addEventListener("change", runLiveText);

      const dz = document.getElementById("drop-zone");
      const fi = document.getElementById("file-input");
      if (fi) fi.setAttribute("multiple", "multiple");
      document.getElementById("btn-browse").addEventListener("click", (e) => { e.stopPropagation(); fi.click(); });
      dz.addEventListener("click", () => fi.click());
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
            out.select();
            document.execCommand("copy");
          }
          showToast("Copied to clipboard!", "success");
        } catch {
          out.select();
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
        modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.add("hidden"); });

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
          wnBtn.id = "btn-whats-new-link";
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
