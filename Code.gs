// =========================================================================
// SHREE-DEV7-0708 <-> UNICODE CLOUD BACKEND v3.3 (Google Apps Script) — hardened
//
// ONE-TIME SETUP (Apps Script editor > Project Settings > Script Properties):
//   WORKER_SECRET = <long random string>   (same value as the Worker's GAS_SHARED_SECRET)
//   ADMIN_KEY     = <NEW long random string>  (the old "ADMIN_SECRET_2026" must be treated as leaked)
// Then redeploy: Deploy > Manage deployments > Edit > New version.
// =========================================================================

const ROOT_FOLDER_ID = "1u2M-8GBrA9aUosfBO0-jUDbtxAJJVH-h";
const MIN_APP_VERSION = "3.0.0";
const MAX_B64_CHARS = 9000000;          // ~6.7 MB per file (client caps near 5.5 MB)

// ---------- security helpers ----------
function prop_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || "");
}

function safeEq_(a, b) {
  a = String(a || ""); b = String(b || "");
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// Requests must come through the Cloudflare Worker (it adds _worker_secret).
function fromWorker_(obj) {
  const secret = prop_("WORKER_SECRET");
  return secret.length >= 16 && safeEq_(obj && obj._worker_secret, secret);
}

// Failed-attempt limiter (per key) using CacheService.
function tooManyFails_(key, max) {
  const n = Number(CacheService.getScriptCache().get("fail:" + key) || 0);
  return n >= max;
}
function noteFail_(key, windowSec) {
  const c = CacheService.getScriptCache();
  const k = "fail:" + key;
  c.put(k, String(Number(c.get(k) || 0) + 1), windowSec);
}

function adminOk_(key) {
  const real = prop_("ADMIN_KEY");
  if (real.length < 16) return false;                 // refuses to run until a strong key is configured
  if (tooManyFails_("admin", 10)) return false;
  if (safeEq_(key, real)) return true;
  noteFail_("admin", 900);
  return false;
}

// Spreadsheet formula injection: text that starts with = + - @ would run as a formula.
function safe_(v, maxLen) {
  let s = String(v === undefined || v === null ? "" : v).slice(0, maxLen || 500);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

function pct_(v, dflt) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : dflt;
}

function cnt_(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 1000000) : 0;
}

// ---------- GET ----------
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const action = p.action || "ping";

    if (action === "admin_dashboard") {
      if (!adminOk_(p.admin_key)) return jsonOut({ ok: false, error: "Unauthorized" });
      const ssA = SpreadsheetApp.getActiveSpreadsheet();
      ensureSheets_(ssA);
      return jsonOut(buildDashboard_(ssA));
    }

    if (!fromWorker_(p)) return jsonOut({ ok: false, error: "Unauthorized" });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureSheets_(ss);

    if (action === "ping") {
      const cfg = readConfig_(ss);
      return jsonOut({
        ok: true,
        min_version: cfg.min_version || MIN_APP_VERSION,
        maintenance_mode: cfg.maintenance_mode,
        force_dtp_cleaner: cfg.force_dtp_cleaner,
        broadcast: cfg.broadcast,
        server_time: new Date().toISOString()
      });
    }

    if (action === "get_patch") {
      const rules = sheetToObjects_(ss.getSheetByName("Jodakshar_Patch")).map(r => ({
        wrong: String(r.Wrong || ""),
        right: String(r.Right || "")
      })).filter(r => r.wrong).slice(0, 1000);
      return jsonOut({ ok: true, rules: rules });
    }

    return jsonOut({ ok: false, error: "Unknown action" });
  } catch (err) {
    Logger.log("doGet error: " + (err && err.stack || err));
    return jsonOut({ ok: false, error: "Server error" });
  }
}

// ---------- POST ----------
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = String(body.action || "");

    // Admin actions: admin key only (used by your admin dashboard, never by the Worker).
    if (action.indexOf("admin_") === 0) {
      if (!adminOk_(body.admin_key)) return jsonOut({ ok: false, error: "Unauthorized" });
      const ss0 = SpreadsheetApp.getActiveSpreadsheet();
      ensureSheets_(ss0);
      return handleAdmin_(ss0, action, body);
    }

    if (!fromWorker_(body)) return jsonOut({ ok: false, error: "Unauthorized" });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureSheets_(ss);

    if (action === "register_or_login") return handleLogin_(ss, body);   // not exposed by the Worker
    if (action === "google_login") return handleGoogleLogin_(ss, body);

    if (action === "heartbeat") {
      const user = verifyUser_(ss, body.user_id, body.pin_hash || body.firebase_uid, body.firebase_uid);
      if (!user.ok) return jsonOut(user);
      bumpOnlineCount_(ss, user.rowIndex, String(body.event || "app_open").slice(0, 30));
      return jsonOut({ ok: true, status: user.status, min_version: readConfig_(ss).min_version || MIN_APP_VERSION });
    }

    if (action === "my_files") return jsonOut(handleMyFiles_(ss, body));
    if (action === "download") return jsonOut(handleDownload_(ss, body));
    if (action === "upload_converted") return handleUpload_(ss, body);

    if (action === "report_word") {
      const wrong = String(body.wrong_word || "").trim();
      const right = String(body.right_word || "").trim();
      if (!wrong) return jsonOut({ ok: false, error: "Missing wrong_word" });
      ss.getSheetByName("Wrong_Words").appendRow([
        formatNow_(), safe_(body.user_id || "guest", 40), safe_(body.device_id, 80),
        safe_(wrong, 400), safe_(right, 400), "Pending"
      ]);
      return jsonOut({ ok: true });
    }

    return jsonOut({ ok: false, error: "Unknown POST action" });
  } catch (err) {
    Logger.log("doPost error: " + (err && err.stack || err));
    return jsonOut({ ok: false, error: "Server error" });
  }
}

function handleAdmin_(ss, action, body) {
  if (action === "admin_dashboard") return jsonOut(buildDashboard_(ss));

  if (action === "admin_add_patch") {
    const wrong = String(body.wrong || "").trim();
    const right = String(body.right || "").trim();
    if (!wrong || !right) return jsonOut({ ok: false, error: "Enter both the wrong and the correct word." });
    if (!upsertPatch_(ss, wrong, right)) return jsonOut({ ok: false, error: "Patch list is full (1000 rules)." });
    return jsonOut({ ok: true });
  }

  if (action === "admin_delete_patch") {
    const wrong = String(body.wrong || "");
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sheet = ss.getSheetByName("Jodakshar_Patch");
      const rows = sheet.getDataRange().getValues();
      for (let i = rows.length - 1; i >= 1; i--) {
        if (String(rows[i][0]) === wrong) sheet.deleteRow(i + 1);
      }
    } finally {
      lock.releaseLock();
    }
    return jsonOut({ ok: true });
  }

  if (action === "admin_reject_report") {
    const sheet = ss.getSheetByName("Wrong_Words");
    const row = findReportRow_(sheet, body);
    if (!row) return jsonOut({ ok: false, error: "Report not found (refresh and try again)." });
    sheet.getRange(row, 6).setValue("Rejected");
    return jsonOut({ ok: true });
  }

  if (action === "admin_toggle_user") {
    const sheet = ss.getSheetByName("Users");
    const rows = sheet.getDataRange().getValues();
    body.user_id = body.user_id || body.target_user_id;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(body.user_id)) {
        const nextStatus = body.status === "Blocked" ? "Blocked" : "Active";
        sheet.getRange(i + 1, 6).setValue(nextStatus);
        logActivity_(ss, body.user_id, rows[i][1], "ADMIN_STATUS", nextStatus);
        return jsonOut({ ok: true, user_id: body.user_id, status: nextStatus });
      }
    }
    return jsonOut({ ok: false, error: "User not found" });
  }

  if (action === "admin_reset_device") {
    const sheet = ss.getSheetByName("Users");
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(body.user_id)) {
        sheet.getRange(i + 1, 5).setValue("");
        logActivity_(ss, body.user_id, rows[i][1], "RESET_DEVICE", "Single-device lock cleared");
        return jsonOut({ ok: true });
      }
    }
    return jsonOut({ ok: false, error: "User not found" });
  }

  if (action === "admin_save_patch") {
    const sheet = ss.getSheetByName("Jodakshar_Patch");
    sheet.clearContents();
    sheet.appendRow(["Wrong", "Right"]);
    const rules = Array.isArray(body.rules) ? body.rules : [];
    rules.forEach(r => { if (r && r.wrong) sheet.appendRow([safe_(r.wrong, 400), safe_(r.right || "", 400)]); });
    return jsonOut({ ok: true, count: rules.length });
  }

  if (action === "admin_approve_report") {
    const sheet = ss.getSheetByName("Wrong_Words");
    const row = findReportRow_(sheet, body);
    if (!row) return jsonOut({ ok: false, error: "Report not found (refresh and try again)." });
    const wrong = String(sheet.getRange(row, 4).getValue());
    const right = String(body.right_word || sheet.getRange(row, 5).getValue() || "").trim();
    if (!right) return jsonOut({ ok: false, error: "No correct word given for this report." });
    if (wrong.indexOf("[AUTO-QA") === 0) return jsonOut({ ok: false, error: "Automatic checks cannot become patches." });
    if (!upsertPatch_(ss, wrong, right)) return jsonOut({ ok: false, error: "Patch list is full (1000 rules)." });
    sheet.getRange(row, 5).setValue(safe_(right, 400));
    sheet.getRange(row, 6).setValue("Approved");
    return jsonOut({ ok: true, patched: 1 });
  }

  if (action === "admin_save_config") {
    const sheet = ss.getSheetByName("Admin_Config");
    sheet.clearContents();
    sheet.appendRow(["Key", "Value"]);
    sheet.appendRow(["maintenance_mode", String(Boolean(body.maintenance_mode))]);
    sheet.appendRow(["force_dtp_cleaner", String(Boolean(body.force_dtp_cleaner))]);
    sheet.appendRow(["min_version", safe_(body.min_version || MIN_APP_VERSION, 20)]);
    sheet.appendRow(["broadcast", safe_(body.broadcast || "", 500)]);
    sheet.appendRow(["single_device_lock", String(Boolean(body.single_device_lock))]);
    return jsonOut({ ok: true });
  }

  // Replaces the old "download with admin_key" bypass: only files that exist in the Files sheet.
  if (action === "admin_download") {
    const driveId = String(body.drive_id || "");
    if (!driveId) return jsonOut({ ok: false, error: "Missing drive_id" });
    const rows = ss.getSheetByName("Files").getDataRange().getValues();
    let known = false;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][6]) === driveId || String(rows[i][7]) === driveId) { known = true; break; }
    }
    if (!known) return jsonOut({ ok: false, error: "Unknown file" });
    return jsonOut(readDriveFile_(driveId));
  }

  return jsonOut({ ok: false, error: "Unknown admin action" });
}

// Adds or updates one rule in Jodakshar_Patch (the list every app downloads). Max 1000 rules.
function upsertPatch_(ss, wrong, right) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = ss.getSheetByName("Jodakshar_Patch");
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === wrong) {
        sheet.getRange(i + 1, 2).setValue(safe_(right, 400));
        return true;
      }
    }
    if (rows.length > 1000) return false;
    sheet.appendRow([safe_(wrong, 400), safe_(right, 400)]);
    return true;
  } finally {
    lock.releaseLock();
  }
}

// Row number (1-based) of a Wrong_Words report: by row when it still holds the same word, else by word.
function findReportRow_(sheet, body) {
  const rows = sheet.getDataRange().getValues();
  const want = String(body.wrong_word || "");
  const r = Number(body.row);
  if (r >= 2 && r <= rows.length && String(rows[r - 1][3]) === want) return r;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][3]) === want && String(rows[i][5]) === "Pending") return i + 1;
  }
  return 0;
}

// Sheets turns "2026-12-12 07:46:36" into a real date; give the admin page the same text back.
function ts_(ss, v) {
  if (v instanceof Date) return Utilities.formatDate(v, ss.getSpreadsheetTimeZone(), "yyyy-MM-dd HH:mm:ss");
  return String(v === undefined || v === null ? "" : v);
}

// One clean, credential-free snapshot for the admin page.
function buildDashboard_(ss) {
  const users = sheetToObjects_(ss.getSheetByName("Users")).map(u => ({
    user_id: String(u.User_ID),
    name: String(u.Name || ""),
    contact: String(u.Mobile || ""),
    device_id: String(u.Device_ID || ""),
    status: String(u.Status || "Active"),
    first_seen: ts_(ss, u.First_Seen),
    last_seen: ts_(ss, u.Last_Online),
    online_count: Number(u.Online_Count || 0),
    files_converted: Number(u.Files_Count || 0)
  }));
  const files = sheetToObjects_(ss.getSheetByName("Files")).map(f => ({
    file_id: String(f.File_ID),
    user_id: String(f.User_ID),
    timestamp: ts_(ss, f.Timestamp),
    direction: String(f.Direction || ""),
    original_name: String(f.Original_Name || ""),
    size_kb: Number(f.Size_KB || 0),
    completion_pct: f.Completion_Pct === "" || f.Completion_Pct === undefined ? 100 : Number(f.Completion_Pct),
    qa_issues: Number(f.QA_Issues || 0)
  }));
  const wwRows = ss.getSheetByName("Wrong_Words").getDataRange().getValues();
  const wrongWords = [];
  for (let i = 1; i < wwRows.length; i++) {
    wrongWords.push({
      row: i + 1,
      timestamp: ts_(ss, wwRows[i][0]),
      user_id: String(wwRows[i][1] || ""),
      device_id: String(wwRows[i][2] || ""),
      wrong_word: String(wwRows[i][3] || ""),
      right_word: String(wwRows[i][4] || ""),
      status: String(wwRows[i][5] || "Pending")
    });
  }
  const logs = sheetToObjects_(ss.getSheetByName("Activity_Log")).slice(-60).reverse().map(l => ({
    timestamp: ts_(ss, l.Timestamp),
    user_id: String(l.User_ID || ""),
    name: String(l.Name || ""),
    action: String(l.Action || ""),
    details: String(l.Details || "")
  }));
  const patches = sheetToObjects_(ss.getSheetByName("Jodakshar_Patch")).map(r => ({
    wrong: String(r.Wrong || ""), right: String(r.Right || "")
  })).filter(r => r.wrong);
  return {
    ok: true,
    server_time: formatNow_(),
    users: users,
    files: files,
    wrong_words: wrongWords,
    logs: logs,
    patches: patches,
    config: readConfig_(ss)
  };
}

// =========================================================================
// INTERNAL HELPERS
// =========================================================================
function nextUserId_(rows) {
  let max = 1000;
  for (let i = 1; i < rows.length; i++) {
    const m = /^U(\d+)$/.exec(String(rows[i][0]));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return "U" + (max + 1);
}

function singleDeviceLockOn_(ss) {
  const rows = ss.getSheetByName("Admin_Config").getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === "single_device_lock") return String(rows[i][1]) === "true";
  }
  return false;   // default: off (same as what the app sent before)
}

function handleLogin_(ss, body) {
  const mobile = String(body.mobile || "").trim().slice(0, 20);
  const name = String(body.name || "").trim().slice(0, 100);
  const pinHash = String(body.pin_hash || "").trim();
  const deviceId = String(body.device_id || "").trim().slice(0, 80);
  if (!mobile || !pinHash) return jsonOut({ ok: false, error: "मोबाईल नंबर आणि PIN आवश्यक आहे." });
  if (tooManyFails_("pin:" + mobile, 8)) return jsonOut({ ok: false, error: "खूप चुकीचे प्रयत्न. १५ मिनिटांनी पुन्हा प्रयत्न करा." });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const usersSheet = ss.getSheetByName("Users");
    const rows = usersSheet.getDataRange().getValues();
    const now = formatNow_();
    const lockOn = singleDeviceLockOn_(ss);

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][2]) === mobile) {
        if (!safeEq_(rows[i][3], pinHash)) { noteFail_("pin:" + mobile, 900); return jsonOut({ ok: false, error: "चुकीचा PIN!" }); }
        if (String(rows[i][5]) !== "Active") return jsonOut({ ok: false, error: "तुमचे खाते Admin ने तात्पुरते बंद केले आहे." });

        const boundDevice = String(rows[i][4] || "").trim();
        if (boundDevice && deviceId && boundDevice !== deviceId && lockOn) {
          return jsonOut({ ok: false, error: "हे खाते दुसऱ्या डिव्हाइसवर लॉक आहे. Admin कडून Reset Device करून घ्या." });
        }
        if (!boundDevice && deviceId) usersSheet.getRange(i + 1, 5).setValue(deviceId);

        const prevCount = Number(rows[i][8] || 0);
        usersSheet.getRange(i + 1, 8).setValue(now);
        usersSheet.getRange(i + 1, 9).setValue(prevCount + 1);
        logActivity_(ss, rows[i][0], rows[i][1], "LOGIN", "Online Count: " + (prevCount + 1));
        return jsonOut({ ok: true, user: { user_id: rows[i][0], name: rows[i][1], mobile: rows[i][2], status: rows[i][5] } });
      }
    }

    if (!name) return jsonOut({ ok: false, error: "नवीन खात्यासाठी तुमचे नाव टाका." });
    const userId = nextUserId_(rows);
    const userFolder = getOrCreateUserFolder_(userId, name);
    usersSheet.appendRow([userId, safe_(name, 100), safe_(mobile, 20), pinHash, deviceId, "Active", now, now, 1, 0, userFolder.getId()]);
    logActivity_(ss, userId, name, "REGISTER", "New user created");
    return jsonOut({ ok: true, user: { user_id: userId, name: name, mobile: mobile, status: "Active" } });
  } finally {
    lock.releaseLock();
  }
}

function handleGoogleLogin_(ss, body) {
  // firebase_uid and email were set by the Worker from the verified Firebase token.
  const uid = String(body.firebase_uid || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const name = String(body.name || (email ? email.split("@")[0] : "User")).trim().slice(0, 100) || "User";
  const deviceId = String(body.device_id || "").trim().slice(0, 80);
  if (!uid) return jsonOut({ ok: false, error: "Missing firebase_uid" });
  if (body._worker_verified !== true) return jsonOut({ ok: false, error: "Unverified sign-in" });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const usersSheet = ss.getSheetByName("Users");
    const rows = usersSheet.getDataRange().getValues();
    const now = formatNow_();
    const lockOn = singleDeviceLockOn_(ss);

    for (let i = 1; i < rows.length; i++) {
      const rowUid = String(rows[i][3] || "").trim();
      const rowContact = String(rows[i][2] || "").trim().toLowerCase();
      if (rowUid === uid || (email && rowContact === email)) {
        if (String(rows[i][5]) !== "Active") {
          return jsonOut({ ok: false, error: "तुमचे खाते Admin ने तात्पुरते बंद केले आहे." });
        }
        const boundDevice = String(rows[i][4] || "").trim();
        if (boundDevice && deviceId && boundDevice !== deviceId && lockOn) {
          return jsonOut({ ok: false, error: "हे खाते दुसऱ्या डिव्हाइसवर लॉक आहे. Admin कडून Reset Device करून घ्या." });
        }
        if (!boundDevice && deviceId) usersSheet.getRange(i + 1, 5).setValue(deviceId);
        // Verified-email match links an older account to this Google identity (old PIN login stops working).
        if (rowUid !== uid) usersSheet.getRange(i + 1, 4).setValue(uid);

        const prevCount = Number(rows[i][8] || 0);
        usersSheet.getRange(i + 1, 8).setValue(now);
        usersSheet.getRange(i + 1, 9).setValue(prevCount + 1);
        logActivity_(ss, rows[i][0], rows[i][1], "GOOGLE_LOGIN", "Online Count: " + (prevCount + 1));
        return jsonOut({
          ok: true,
          user: { user_id: rows[i][0], name: rows[i][1], email: rows[i][2], firebase_uid: uid, status: rows[i][5] }
        });
      }
    }

    const userId = nextUserId_(rows);
    const userFolder = getOrCreateUserFolder_(userId, name);
    usersSheet.appendRow([userId, safe_(name, 100), safe_(email, 120), uid, deviceId, "Active", now, now, 1, 0, userFolder.getId()]);
    logActivity_(ss, userId, name, "GOOGLE_REGISTER", safe_(email || uid, 120));
    return jsonOut({ ok: true, user: { user_id: userId, name: name, email: email, firebase_uid: uid, status: "Active" } });
  } finally {
    lock.releaseLock();
  }
}

function handleMyFiles_(ss, p) {
  const user = verifyUser_(ss, p.user_id, p.pin_hash || p.firebase_uid, p.firebase_uid);
  if (!user.ok) return user;
  const rows = ss.getSheetByName("Files").getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) === String(user.user_id)) {
      list.push({
        file_id: rows[i][0],
        timestamp: rows[i][3],
        direction: rows[i][4],
        original_name: rows[i][5],
        unicode_drive_id: rows[i][6],
        shree_drive_id: rows[i][7],
        size_kb: rows[i][9],
        completion_pct: rows[i][10] !== "" && rows[i][10] !== undefined ? Number(rows[i][10]) : 100,
        remaining_pct: rows[i][11] !== "" && rows[i][11] !== undefined ? Number(rows[i][11]) : 0,
        qa_issues: rows[i][12] !== "" && rows[i][12] !== undefined ? Number(rows[i][12]) : 0,
        qa_samples: String(rows[i][13] || "")
      });
    }
  }
  return { ok: true, files: list.reverse() };
}

function readDriveFile_(driveId) {
  const file = DriveApp.getFileById(driveId);
  const blob = file.getBlob();
  return {
    ok: true,
    filename: file.getName(),
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    base64: Utilities.base64Encode(blob.getBytes())
  };
}

function handleDownload_(ss, p) {
  const driveId = String(p.drive_id || "");
  if (!driveId) return { ok: false, error: "Missing drive_id" };
  const user = verifyUser_(ss, p.user_id, p.pin_hash || p.firebase_uid, p.firebase_uid);
  if (!user.ok) return user;
  if (!userOwnsFile_(ss, user.user_id, driveId)) return { ok: false, error: "Access denied" };
  return readDriveFile_(driveId);
}

function handleUpload_(ss, body) {
  const user = verifyUser_(ss, body.user_id, body.pin_hash || body.firebase_uid, body.firebase_uid);
  if (!user.ok) return jsonOut(user);
  if (String(body.unicode_base64 || "").length > MAX_B64_CHARS || String(body.shree_base64 || "").length > MAX_B64_CHARS) {
    return jsonOut({ ok: false, error: "File too large" });
  }

  const fileHash = safe_(body.file_hash, 80);
  const origName = String(body.original_name || "document.docx").replace(/\.docx$/i, "").replace(/[\\\/:*?"<>|]/g, "_").slice(0, 150);
  const direction = String(body.direction) === "s2u" ? "s2u" : "u2s";
  const stamp = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd_HHmmss");

  const qaObj = (body.qa && typeof body.qa === "object") ? body.qa : {};
  const completionPct = pct_(body.completion_pct !== undefined ? body.completion_pct : qaObj.completionPct, 100);
  const remainingPct = pct_(body.remaining_pct !== undefined ? body.remaining_pct : qaObj.remainingPct,
                            Number((100 - completionPct).toFixed(2)));
  const qaIssues = cnt_(body.qa_issue_count !== undefined ? body.qa_issue_count : qaObj.issueItems);
  const qaSamples = safe_(body.qa_samples || (Array.isArray(qaObj.samples) ? qaObj.samples.join(" | ") : ""), 500);

  const filesSheet = ss.getSheetByName("Files");

  let userFolder = null;
  if (user.folder_id) {
    try { userFolder = DriveApp.getFolderById(user.folder_id); } catch (e) {}
  }
  if (!userFolder) {
    userFolder = getOrCreateUserFolder_(user.user_id, user.name);
    ss.getSheetByName("Users").getRange(user.rowIndex, 11).setValue(userFolder.getId());
  }

  const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  let uniFile = null;
  let shreeFile = null;
  let totalBytes = 0;

  // Files are saved to Drive and shared by link (as in the original design).
  if (body.unicode_base64) {
    const unifolder = getOrCreateSubfolder_(userFolder, "Unicode");
    const uniBytes = Utilities.base64Decode(body.unicode_base64);
    totalBytes += uniBytes.length;
    uniFile = unifolder.createFile(Utilities.newBlob(uniBytes, docxMime, `${stamp}_${origName}_Unicode.docx`));
    uniFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }

  if (body.shree_base64) {
    const shreeFolder = getOrCreateSubfolder_(userFolder, "ShreeDev0708");
    const shreeBytes = Utilities.base64Decode(body.shree_base64);
    totalBytes += shreeBytes.length;
    shreeFile = shreeFolder.createFile(Utilities.newBlob(shreeBytes, docxMime, `${stamp}_${origName}_ShreeDev0708.docx`));
    shreeFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }

  const uniId = uniFile ? uniFile.getId() : "";
  const shreeId = shreeFile ? shreeFile.getId() : "";
  const fileId = "F" + Date.now();
  const sizeKb = Math.round(totalBytes / 1024);
  const now = formatNow_();
  filesSheet.appendRow([
    fileId, user.user_id, safe_(user.name, 100), now, direction, safe_(origName + ".docx", 160),
    uniId, shreeId, fileHash, sizeKb,
    completionPct, remainingPct, qaIssues, qaSamples
  ]);

  const usersSheet = ss.getSheetByName("Users");
  const prevFiles = Number(usersSheet.getRange(user.rowIndex, 10).getValue() || 0);
  usersSheet.getRange(user.rowIndex, 10).setValue(prevFiles + 1);
  usersSheet.getRange(user.rowIndex, 8).setValue(now);
  logActivity_(ss, user.user_id, user.name, "CONVERT_" + direction.toUpperCase(), safe_(`${origName}.docx (${completionPct}% clean, ${remainingPct}% left)`, 200));
  return jsonOut({
    ok: true,
    file_id: fileId,
    timestamp: now,
    unicode_drive_id: uniId,
    shree_drive_id: shreeId,
    completion_pct: completionPct,
    remaining_pct: remainingPct
  });
}

function verifyUser_(ss, userId, pinHash, firebaseUid) {
  const rows = ss.getSheetByName("Users").getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const idMatch = String(rows[i][0]) === String(userId);
    if (!idMatch) continue;
    const credMatch = safeEq_(rows[i][3], pinHash) || (firebaseUid && safeEq_(rows[i][3], firebaseUid));
    if (credMatch) {
      if (String(rows[i][5]) !== "Active") return { ok: false, error: "तुमचे खाते Admin ने बंद केले आहे." };
      return { ok: true, rowIndex: i + 1, user_id: rows[i][0], name: rows[i][1], status: rows[i][5], folder_id: rows[i][10] };
    }
  }
  return { ok: false, error: "अवैध युजर किंवा PIN!" };
}

function bumpOnlineCount_(ss, rowIndex, eventName) {
  const sheet = ss.getSheetByName("Users");
  const now = formatNow_();
  const prev = Number(sheet.getRange(rowIndex, 9).getValue() || 0);
  sheet.getRange(rowIndex, 8).setValue(now);
  sheet.getRange(rowIndex, 9).setValue(prev + 1);
  logActivity_(ss, sheet.getRange(rowIndex, 1).getValue(), sheet.getRange(rowIndex, 2).getValue(), eventName.toUpperCase(), "Online Count: " + (prev + 1));
}

function userOwnsFile_(ss, userId, driveId) {
  const rows = ss.getSheetByName("Files").getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) === String(userId) && (String(rows[i][6]) === driveId || String(rows[i][7]) === driveId)) return true;
  }
  return false;
}

function getOrCreateUserFolder_(userId, name) {
  let root = null;
  try {
    root = DriveApp.getFolderById(ROOT_FOLDER_ID);
  } catch (e) {
    root = getOrCreateSubfolder_(DriveApp.getRootFolder(), "VISION_ADX_Files");
  }
  const usersRoot = getOrCreateSubfolder_(root, "Users");
  const safeName = String(name).replace(/[^a-zA-Z0-9_\u0900-\u097F ]/g, "").trim().replace(/\s+/g, "_") || "User";
  const folder = getOrCreateSubfolder_(usersRoot, `${userId}_${safeName}`);
  getOrCreateSubfolder_(folder, "Unicode");
  getOrCreateSubfolder_(folder, "ShreeDev0708");
  return folder;
}

function getOrCreateSubfolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function readConfig_(ss) {
  const map = { maintenance_mode: false, force_dtp_cleaner: true, min_version: MIN_APP_VERSION, broadcast: "", single_device_lock: false };
  const rows = ss.getSheetByName("Admin_Config").getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const k = String(rows[i][0]);
    const v = String(rows[i][1]);
    if (k === "maintenance_mode") map.maintenance_mode = (v === "true");
    else if (k === "force_dtp_cleaner") map.force_dtp_cleaner = (v !== "false");
    else if (k === "min_version") map.min_version = v;
    else if (k === "broadcast") map.broadcast = v;
    else if (k === "single_device_lock") map.single_device_lock = (v === "true");
  }
  return map;
}

function ensureSheets_(ss) {
  if (!ss.getSheetByName("Users")) ss.insertSheet("Users").appendRow(["User_ID", "Name", "Mobile", "PIN_Hash", "Device_ID", "Status", "First_Seen", "Last_Online", "Online_Count", "Files_Count", "Folder_ID"]);
  let filesSheet = ss.getSheetByName("Files");
  if (!filesSheet) {
    filesSheet = ss.insertSheet("Files");
    filesSheet.appendRow(["File_ID", "User_ID", "User_Name", "Timestamp", "Direction", "Original_Name", "Unicode_Drive_ID", "Shree_Drive_ID", "File_Hash", "Size_KB", "Completion_Pct", "Remaining_Pct", "QA_Issues", "QA_Samples"]);
  } else if (filesSheet.getLastColumn() < 14) {
    filesSheet.getRange(1, 11, 1, 4).setValues([["Completion_Pct", "Remaining_Pct", "QA_Issues", "QA_Samples"]]);
  }
  if (!ss.getSheetByName("Activity_Log")) ss.insertSheet("Activity_Log").appendRow(["Timestamp", "User_ID", "Name", "Action", "Details"]);
  if (!ss.getSheetByName("Jodakshar_Patch")) ss.insertSheet("Jodakshar_Patch").appendRow(["Wrong", "Right"]);
  if (!ss.getSheetByName("Wrong_Words")) ss.insertSheet("Wrong_Words").appendRow(["Timestamp", "User_ID", "Device_ID", "Wrong_Word", "Right_Word", "Status"]);
  if (!ss.getSheetByName("Admin_Config")) {
    const c = ss.insertSheet("Admin_Config");
    c.appendRow(["Key", "Value"]);
    c.appendRow(["maintenance_mode", "false"]);
    c.appendRow(["force_dtp_cleaner", "true"]);
    c.appendRow(["min_version", MIN_APP_VERSION]);
    c.appendRow(["broadcast", ""]);
    c.appendRow(["single_device_lock", "false"]);
  }
}

function logActivity_(ss, userId, name, action, details) {
  ss.getSheetByName("Activity_Log").appendRow([formatNow_(), safe_(userId, 40), safe_(name, 100), safe_(action, 40), safe_(details, 300)]);
}

function sheetToObjects_(sheet) {
  const rows = sheet.getDataRange().getValues();
  if (rows.length < 2) return [];
  const headers = rows[0];
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const obj = {};
    for (let j = 0; j < headers.length; j++) obj[String(headers[j])] = rows[i][j];
    out.push(obj);
  }
  return out;
}

function formatNow_() {
  return Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd HH:mm:ss");
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
