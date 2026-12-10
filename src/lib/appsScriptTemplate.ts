import { GOOGLE_SHEET_ID } from '../types/event';

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * AXP New Year Celebration - Hardened Google Apps Script Backend
 * Event: 12 December 2026 | Denaro Restaurant, Erbil
 */

const SHEET_ID = "${GOOGLE_SHEET_ID}";
const ORGANIZER_KEY = "AXP2026";

const ALLOWED_SHEETS = ["Time_Capsule", "Hot_Seat", "DJ_Karaoke", "Plate_Smashing", "Mgmt_Messages"];

const SHEET_CONFIG = {
  Time_Capsule: {
    headers: ["ID", "التاريخ والوقت", "الاسم", "رسالة / هدف 2027"]
  },
  Hot_Seat: {
    headers: ["ID", "التاريخ والوقت", "الموجّه إليه", "السؤال / الموقف", "المرسل", "الحالة"]
  },
  DJ_Karaoke: {
    headers: ["ID", "التاريخ والوقت", "نوع الطلب", "الاسم", "التفاصيل", "الحالة"]
  },
  Plate_Smashing: {
    headers: ["ID", "التاريخ والوقت", "الاسم", "ما تتركه في 2026"]
  },
  Mgmt_Messages: {
    headers: ["ID", "التاريخ والوقت", "الاسم", "الرسالة"]
  }
};

function getSpreadsheet_() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (err) {
    // Fallback to openById below
  }
  return SpreadsheetApp.openById(SHEET_ID);
}

function ensureSheet_(ss, name) {
  let sheet = ss.getSheetByName(name);
  const config = SHEET_CONFIG[name];
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && config) {
    sheet.appendRow(config.headers);
    const headerRange = sheet.getRange(1, 1, 1, config.headers.length);
    headerRange
      .setBackground("#0A1628")
      .setFontColor("#F3E5AB")
      .setFontWeight("bold")
      .setHorizontalAlignment("center");
    sheet.setFrozenRows(1);
    sheet.setRightToLeft(true);
  }
  return sheet;
}

function sanitizeCell_(val) {
  let str = String(val === undefined || val === null ? "" : val).trim();
  if (str.length > 500) {
    str = str.slice(0, 500);
  }
  if (/^[=+\\-@]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

function formatNow_() {
  return Utilities.formatDate(new Date(), "Asia/Baghdad", "yyyy-MM-dd HH:mm:ss");
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function readRows_(ss, sheetName) {
  const sheet = ensureSheet_(ss, sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const rows = sheet
    .getRange(2, 1, lastRow - 1, SHEET_CONFIG[sheetName].headers.length)
    .getValues();
  return rows.filter(function (r) {
    return r.some(function (cell) {
      return String(cell).trim() !== "";
    });
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    // Honeypot bot trap
    if (data.hp && String(data.hp).trim() !== "") {
      return jsonResponse_({ ok: true, ignored: true });
    }

    const action = data.action || "append";
    const sheetName = String(data.sheet || "");
    if (ALLOWED_SHEETS.indexOf(sheetName) === -1) {
      return jsonResponse_({ ok: false, error: "Invalid sheet name" });
    }

    const ss = getSpreadsheet_();

    if (action === "updateStatus") {
      if (String(data.key || "") !== ORGANIZER_KEY) {
        return jsonResponse_({ ok: false, error: "Unauthorized" });
      }
      if (sheetName !== "Hot_Seat" && sheetName !== "DJ_Karaoke") {
        return jsonResponse_({ ok: false, error: "Status update not supported on this sheet" });
      }
      const nextStatus =
        data.status === "done" ? "done" : data.status === "skipped" ? "skipped" : "pending";
      const targetId = String(data.id || "").trim();
      const sheet = ensureSheet_(ss, sheetName);
      const values = sheet.getDataRange().getValues();

      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === targetId) {
          sheet.getRange(i + 1, 6).setValue(nextStatus);
          return jsonResponse_({ ok: true, id: targetId, status: nextStatus });
        }
      }
      return jsonResponse_({ ok: false, error: "Row ID not found" });
    }

    const sheet = ensureSheet_(ss, sheetName);
    const rowId = Utilities.getUuid();
    const timestamp = formatNow_();

    if (sheetName === "Time_Capsule") {
      sheet.appendRow([
        rowId,
        timestamp,
        sanitizeCell_(data.name) || "مشارك مجهول",
        sanitizeCell_(data.message)
      ]);
    } else if (sheetName === "Hot_Seat") {
      sheet.appendRow([
        rowId,
        timestamp,
        sanitizeCell_(data.target) || "للهوست سكالا (Skala)",
        sanitizeCell_(data.question),
        sanitizeCell_(data.sender) || "مجهول",
        "pending"
      ]);
    } else if (sheetName === "DJ_Karaoke") {
      const reqType = String(data.type) === "Karaoke" ? "Karaoke" : "DJ";
      sheet.appendRow([
        rowId,
        timestamp,
        reqType,
        sanitizeCell_(data.name),
        sanitizeCell_(data.details),
        "pending"
      ]);
    } else if (sheetName === "Plate_Smashing") {
      sheet.appendRow([
        rowId,
        timestamp,
        sanitizeCell_(data.name) || "مشارك",
        sanitizeCell_(data.brokenItem)
      ]);
    } else if (sheetName === "Mgmt_Messages") {
      sheet.appendRow([
        rowId,
        timestamp,
        sanitizeCell_(data.name) || "مشارك",
        sanitizeCell_(data.message)
      ]);
    }

    return jsonResponse_({ ok: true, id: rowId, timestamp: timestamp });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    const ss = getSpreadsheet_();
    const key = e && e.parameter && e.parameter.key ? String(e.parameter.key) : "";

    const capsules = readRows_(ss, "Time_Capsule");
    const hotSeat = readRows_(ss, "Hot_Seat");
    const djKaraoke = readRows_(ss, "DJ_Karaoke");
    const plates = readRows_(ss, "Plate_Smashing");
    const mgmt = readRows_(ss, "Mgmt_Messages");

    const counts = {
      Time_Capsule: capsules.length,
      Hot_Seat: hotSeat.length,
      DJ_Karaoke: djKaraoke.length,
      Plate_Smashing: plates.length,
      Mgmt_Messages: mgmt.length
    };

    // Public unauthenticated mode: return ONLY counts
    if (key !== ORGANIZER_KEY) {
      return jsonResponse_({
        ok: true,
        public: true,
        counts: counts
      });
    }

    // Authenticated organizer mode: NEVER return Time_Capsule message text
    return jsonResponse_({
      ok: true,
      public: false,
      updatedAt: new Date().toISOString(),
      counts: counts,
      Time_Capsule: capsules.map(function (r) {
        return {
          id: String(r[0]),
          timestamp: String(r[1]),
          name: String(r[2] || "مشارك مجهول")
        };
      }).reverse(),
      Hot_Seat: hotSeat.map(function (r) {
        const s = String(r[5]);
        return {
          id: String(r[0]),
          timestamp: String(r[1]),
          target: String(r[2] || ""),
          question: String(r[3] || ""),
          sender: String(r[4] || "مجهول"),
          status: s === "done" ? "done" : s === "skipped" ? "skipped" : "pending"
        };
      }).reverse(),
      DJ_Karaoke: djKaraoke.map(function (r) {
        return {
          id: String(r[0]),
          timestamp: String(r[1]),
          type: String(r[2]) === "Karaoke" ? "Karaoke" : "DJ",
          name: String(r[3] || ""),
          details: String(r[4] || ""),
          status: String(r[5]) === "done" ? "done" : "pending"
        };
      }).reverse(),
      Plate_Smashing: plates.map(function (r) {
        return {
          id: String(r[0]),
          timestamp: String(r[1]),
          name: String(r[2] || "مشارك"),
          brokenItem: String(r[3] || "")
        };
      }).reverse(),
      Mgmt_Messages: mgmt.map(function (r) {
        return {
          id: String(r[0]),
          timestamp: String(r[1]),
          name: String(r[2] || "مشارك"),
          message: String(r[3] || "")
        };
      }).reverse()
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
`;
