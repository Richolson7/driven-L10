/* Phone "Today" list for the CRM.
   Open follow-ups are crm_tasks (done = false, due today or earlier).
   Planned calls are crm_activity rows with kind call_planned.
   Logging an outcome writes the same activity kinds the CRM already uses
   (call, meeting, visit). Clearing a Today list closes follow-ups and
   changes a planned call to call_cleared, which is not a call, meeting, or visit.
   Closing a follow-up sets done, closed_at, and
   closed_note. A voicemail or no-answer moves due to the next weekday.
   This file does not talk to the database. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMToday = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var OUTCOMES = {
    called: { key: "called", kind: "call", label: "Called", note: "Called.", close: true },
    voicemail: { key: "voicemail", kind: "call", label: "Left voicemail", note: "Left voicemail.", close: false },
    noanswer: { key: "noanswer", kind: "call", label: "No answer", note: "No answer.", close: false },
    meeting: { key: "meeting", kind: "meeting", label: "Meeting set", note: "Meeting set.", close: true },
    visit: { key: "visit", kind: "visit", label: "Visit", note: "Visit.", close: true }
  };

  function pad(n) { return String(n).padStart(2, "0"); }
  function parseYmd(ymd) { return new Date(ymd + "T00:00:00Z"); }
  function ymdUTC(date) { return date.getUTCFullYear() + "-" + pad(date.getUTCMonth() + 1) + "-" + pad(date.getUTCDate()); }
  function addDays(ymd, n) { var d = parseYmd(ymd); d.setUTCDate(d.getUTCDate() + n); return ymdUTC(d); }
  function weekday(ymd) { return parseYmd(ymd).getUTCDay(); }
  function sameName(a, b) {
    return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  }
  function chicagoDay(value) {
    if (value == null || value === "") return "";
    var text = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    var date = new Date(text);
    if (isNaN(date.getTime())) {
      var lead = text.match(/^(\d{4}-\d{2}-\d{2})/);
      return lead ? lead[1] : "";
    }
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    function get(type) { return parts.find(function (p) { return p.type === type; }).value; }
    return get("year") + "-" + get("month") + "-" + get("day");
  }
  function nextBusinessDay(ymd) {
    var day = String(ymd || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
    do { day = addDays(day, 1); } while (weekday(day) === 0 || weekday(day) === 6);
    return day;
  }
  function outcome(key) {
    return OUTCOMES[key] ? Object.assign({}, OUTCOMES[key]) : null;
  }
  function outcomes() {
    return ["called", "voicemail", "noanswer", "meeting", "visit"].map(outcome);
  }
  function parsePlanned(note) {
    var contact = "", phone = "", email = "", town = "";
    String(note || "").split("|").forEach(function (part) {
      var bit = part.trim();
      var cut = bit.indexOf(":");
      if (cut < 0) return;
      var key = bit.slice(0, cut).trim().toLowerCase();
      var val = bit.slice(cut + 1).trim();
      if (key === "contact") contact = val;
      else if (key === "phone") phone = val;
      else if (key === "email") email = val;
      else if (key === "town") town = val;
    });
    return { contact: contact, phone: phone, email: email, town: town };
  }
  function telHref(phone) {
    var raw = String(phone || "").trim();
    if (!raw) return "";
    var ext = raw.match(/(?:ext\.?|extension|\bx)\s*(\d+)/i);
    var main = raw.split(/\bext\.?|\bextension|\bx\b/i)[0];
    var digits = main.replace(/[^\d+]/g, "");
    if (digits.charAt(0) !== "+") digits = digits.replace(/\+/g, "");
    if (!digits) return "";
    return "tel:" + digits + (ext ? "," + ext[1] : "");
  }
  function items(input) {
    input = input || {};
    var today = String(input.today || "").slice(0, 10);
    var who = input.who || "";
    var rows = [];
    (input.tasks || []).forEach(function (task) {
      if (!task || task.done) return;
      if (who && !sameName(task.assignee, who)) return;
      var due = String(task.due || "").slice(0, 10);
      if (!due || due > today) return;
      rows.push({
        type: "task",
        id: task.id,
        due: due,
        companyId: task.company_id || null,
        dealId: task.deal_id || null,
        title: task.title || "Follow-up",
        note: "",
        overdue: due < today
      });
    });
    (input.activity || []).forEach(function (row) {
      if (!row || row.kind !== "call_planned") return;
      if (who && !sameName(row.by || row.by_user, who)) return;
      var due = chicagoDay(row.atRaw || row.at);
      if (!due || due > today) return;
      rows.push({
        type: "call",
        id: row.id,
        due: due,
        companyId: row.company_id || null,
        dealId: row.deal_id || null,
        title: "Planned call",
        note: row.note || "",
        overdue: due < today
      });
    });
    rows.sort(function (a, b) {
      if (a.overdue !== b.overdue) return a.overdue ? 1 : -1;
      if (a.due < b.due) return a.overdue ? -1 : 1;
      if (a.due > b.due) return a.overdue ? 1 : -1;
      if (a.type !== b.type) return a.type === "task" ? -1 : 1;
      return (+a.id || 0) - (+b.id || 0);
    });
    return rows;
  }
  function weekStartMonday(ymd) {
    var wd = weekday(ymd);
    return addDays(ymd, wd === 0 ? -6 : 1 - wd);
  }
  function overdueBand(due, today) {
    due = String(due || "").slice(0, 10);
    today = String(today || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !/^\d{4}-\d{2}-\d{2}$/.test(today) || due >= today) return "";
    var start = weekStartMonday(today);
    var last = addDays(start, -7);
    if (due >= start) return "this-week";
    if (due >= last) return "last-week";
    return "older";
  }
  function byRecent(a, b) {
    if (a.due > b.due) return -1;
    if (a.due < b.due) return 1;
    if (a.type !== b.type) return a.type === "task" ? -1 : 1;
    return (+a.id || 0) - (+b.id || 0);
  }
  function groups(rows, today) {
    var todayRows = [];
    var bands = { "this-week": [], "last-week": [], older: [] };
    var order = ["this-week", "last-week", "older"];
    var labels = { "this-week": "This week", "last-week": "Last week", older: "Older" };
    (rows || []).forEach(function (row) {
      if (!row) return;
      if (!row.overdue) { todayRows.push(row); return; }
      var key = overdueBand(row.due, today) || "older";
      bands[key].push(row);
    });
    todayRows.sort(function (a, b) {
      if (a.due < b.due) return -1;
      if (a.due > b.due) return 1;
      if (a.type !== b.type) return a.type === "task" ? -1 : 1;
      return (+a.id || 0) - (+b.id || 0);
    });
    return {
      today: todayRows,
      overdue: order.filter(function (key) { return bands[key].length; }).map(function (key) {
        return { key: key, label: labels[key], rows: bands[key].sort(byRecent) };
      })
    };
  }
  function searchCompanies(companies, contacts, query) {
    var q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    var hits = [];
    (companies || []).forEach(function (company) {
      if (!company || company.archived_at) return;
      var cons = (contacts || []).filter(function (row) { return row && row.company_id === company.id; });
      var blob = (String(company.name || "") + " " + cons.map(function (row) {
        return (row.name || "") + " " + (row.phone || "") + " " + (row.email || "");
      }).join(" ") + " " + ((company.custom && company.custom.phone) || "")).toLowerCase();
      if (blob.indexOf(q) < 0) return;
      var phones = [];
      if (company.custom && company.custom.phone) {
        phones.push({ name: company.name || "", phone: String(company.custom.phone), email: "" });
      }
      cons.forEach(function (row) {
        if (!row.phone && !row.email) return;
        phones.push({ name: row.name || "", phone: row.phone || "", email: row.email || "" });
      });
      hits.push({ id: company.id, name: company.name || "", phones: phones });
    });
    hits.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    return hits.slice(0, 8);
  }

  return {
    outcome: outcome,
    outcomes: outcomes,
    chicagoDay: chicagoDay,
    nextBusinessDay: nextBusinessDay,
    sameName: sameName,
    parsePlanned: parsePlanned,
    telHref: telHref,
    items: items,
    groups: groups,
    overdueBand: overdueBand,
    searchCompanies: searchCompanies
  };
});
