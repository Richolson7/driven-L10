/* Today list: due tasks, planned calls, phone links, and outcome rules. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
global.window = global;
require("./crm-today.js");
var T = global.CRMToday;

assert.strictEqual(T.chicagoDay("2026-12-11"), "2026-12-11");
assert.strictEqual(T.chicagoDay("2026-12-11T03:00:00Z"), "2026-12-10");
assert.strictEqual(T.chicagoDay("2026-12-11T18:00:00.000Z"), "2026-12-11");

assert.strictEqual(T.nextBusinessDay("2026-12-11"), "2026-12-14");
assert.strictEqual(T.nextBusinessDay("2026-12-10"), "2026-12-11");
assert.strictEqual(T.nextBusinessDay("2026-12-12"), "2026-12-14");
assert.strictEqual(T.nextBusinessDay("2026-12-13"), "2026-12-14");

assert.strictEqual(T.telHref("414-764-2900 ext. 30"), "tel:4147642900,30");
assert.strictEqual(T.telHref("+1 (316) 221-9669"), "tel:+13162219669");
assert.strictEqual(T.telHref(""), "");

var parsed = T.parsePlanned("PLANNED_CALL | Contact: Joe Klein, President (replied) | Phone: 414-764-2900 ext. 30 | Town: Milwaukee, WI");
assert.strictEqual(parsed.contact, "Joe Klein, President (replied)");
assert.strictEqual(parsed.phone, "414-764-2900 ext. 30");
assert.strictEqual(parsed.town, "Milwaukee, WI");

assert.strictEqual(T.outcome("called").kind, "call");
assert.strictEqual(T.outcome("called").close, true);
assert.strictEqual(T.outcome("voicemail").kind, "call");
assert.strictEqual(T.outcome("voicemail").close, false);
assert.strictEqual(T.outcome("noanswer").note, "No answer.");
assert.strictEqual(T.outcome("meeting").kind, "meeting");
assert.strictEqual(T.outcome("visit").kind, "visit");
assert.strictEqual(T.outcome("visit").close, true);
assert.strictEqual(T.outcome("nope"), null);
assert.strictEqual(T.outcomes().length, 5);

var list = T.items({
  today: "2026-12-11",
  who: "Rich",
  tasks: [
    { id: 1, assignee: "Rich", title: "Call back", due: "2026-12-11", done: false, company_id: 9 },
    { id: 2, assignee: "Rich", title: "Old follow-up", due: "2026-12-01", done: false, company_id: 8 },
    { id: 3, assignee: "Rich", title: "Later", due: "2026-12-20", done: false, company_id: 7 },
    { id: 4, assignee: "Amber", title: "Amber's task", due: "2026-12-11", done: false, company_id: 6 },
    { id: 5, assignee: "Rich", title: "Done already", due: "2026-12-11", done: true, company_id: 5 }
  ],
  activity: [
    { id: 10, kind: "call_planned", by: "Rich", atRaw: "2026-12-11T18:00:00.000Z", company_id: 4, note: "PLANNED_CALL | Phone: 262-255-4540" },
    { id: 11, kind: "call_planned", by: "Rich", atRaw: "2026-12-10T18:00:00.000Z", company_id: 3, note: "PLANNED_CALL | Contact: Pat" },
    { id: 12, kind: "call_planned", by: "Rich", atRaw: "2027-02-01T18:00:00.000Z", company_id: 2, note: "future" },
    { id: 13, kind: "call", by: "Rich", atRaw: "2026-12-11T18:00:00.000Z", company_id: 1, note: "already logged" },
    { id: 14, kind: "call_planned", by: "Patrick", atRaw: "2026-12-11T18:00:00.000Z", company_id: 1, note: "Patrick" }
  ]
});
assert.deepStrictEqual(list.map(function (row) { return row.type + ":" + row.id; }), ["task:1", "call:10", "task:2", "call:11"]);
assert.strictEqual(list[0].overdue, false);
assert.strictEqual(list[2].overdue, true);

var packed = T.groups(list, "2026-12-11");
assert.deepStrictEqual(packed.today.map(function (row) { return row.id; }), [1, 10]);
assert.deepStrictEqual(packed.overdue.map(function (band) { return band.key + ":" + band.rows.map(function (row) { return row.id; }).join(","); }), ["this-week:11", "last-week:2"]);
assert.strictEqual(T.overdueBand("2026-12-10", "2026-12-11"), "this-week");
assert.strictEqual(T.overdueBand("2026-12-07", "2026-12-11"), "this-week");
assert.strictEqual(T.overdueBand("2026-12-06", "2026-12-11"), "last-week");
assert.strictEqual(T.overdueBand("2026-11-30", "2026-12-11"), "last-week");
assert.strictEqual(T.overdueBand("2026-11-29", "2026-12-11"), "older");
assert.strictEqual(T.overdueBand("2026-12-11", "2026-12-11"), "");
var olderFirst = T.groups([
  { id: 1, type: "call", due: "2026-11-01", overdue: true },
  { id: 2, type: "task", due: "2026-11-20", overdue: true }
], "2026-12-11");
assert.deepStrictEqual(olderFirst.overdue[0].rows.map(function (row) { return row.id; }), [2, 1]);
assert.ok(fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8").indexOf("today-fold") >= 0);

var found = T.searchCompanies(
  [
    { id: 1, name: "Nelson Jameson", archived_at: null, custom: { phone: "715-000-0000" } },
    { id: 2, name: "Hidden Co", archived_at: "2026-01-01", custom: {} }
  ],
  [{ id: 5, company_id: 1, name: "Craig Warosh", phone: "715-111-2222", email: "craig@example.com" }],
  "nelson"
);
assert.strictEqual(found.length, 1);
assert.strictEqual(found[0].phones.length, 2);
assert.strictEqual(found[0].phones[1].email, "craig@example.com");
assert.strictEqual(T.searchCompanies([{ id: 2, name: "Hidden Co", archived_at: "2026-01-01", custom: {} }], [], "hidden").length, 0);

var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf('today: "sales"') >= 0);
assert.ok(app.indexOf("today: vToday") >= 0);
assert.ok(app.indexOf('act === "today-out"') >= 0);
assert.ok(app.indexOf("Clear selected") >= 0);
assert.ok(app.indexOf("Tick items to clear them") >= 0);
assert.ok(app.indexOf("Cleared from Today list") >= 0);
assert.ok(app.indexOf("call_cleared") >= 0);
assert.ok(app.indexOf("This can't be undone from here.") >= 0);
assert.ok(app.indexOf("followups-clear-selected") >= 0);
assert.ok(app.indexOf("Cleared from Follow-ups list") >= 0);
assert.ok(app.indexOf("not yet due") >= 0);
assert.ok(app.indexOf("closed_at") >= 0);
assert.ok(app.indexOf("closed_note") >= 0);
assert.ok(app.indexOf("CRMToday.items") >= 0);
assert.ok(app.indexOf("CRMToday.outcome") >= 0);
assert.ok(app.indexOf("call_planned") === -1 || app.indexOf("CRMToday") >= 0);

var crm = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
assert.ok(crm.indexOf("crm-manifest.json") >= 0);
assert.ok(crm.indexOf('data-view="today"') >= 0);
assert.ok(crm.indexOf("apple-touch-icon") >= 0);
assert.ok(crm.indexOf('rel="manifest"') >= 0);

var board = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.ok(board.indexOf("manifest.json") >= 0);
assert.ok(board.indexOf("apple-touch-icon") >= 0);
assert.ok(board.indexOf("sw.js") >= 0);

console.log("crm-today tests ok");
