/* Bid dates, filters, highlighting, and CRM wiring. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
global.window = global;
require("./crm-bids.js");
var Bids = global.CRMBids;

assert.deepStrictEqual(Bids.STATUSES, ["New", "Reviewing", "Pricing", "Ready for Rich", "Submitted", "Won", "Lost", "No-go", "Expired"]);
assert.strictEqual(Bids.isClosed("Submitted"), true);
assert.strictEqual(Bids.isClosed("Ready for Rich"), false);
assert.strictEqual(Bids.isOpen({ status: "Pricing" }), true);

assert.strictEqual(Bids.chicagoDay("2026-12-22"), "2026-12-22");
assert.strictEqual(Bids.chicagoDay("2026-12-22T05:30:00Z"), "2026-12-21");
assert.strictEqual(Bids.chicagoDay("2026-12-22T18:00:00Z"), "2026-12-22");

var winter = Bids.chicagoLocalToIso("2026-01-15", "14:00");
assert.strictEqual(Bids.chicagoDay(winter), "2026-01-15");
assert.strictEqual(Bids.chicagoParts(winter).hour, "14");
assert.strictEqual(Bids.chicagoParts(winter).minute, "00");

var summer = Bids.chicagoLocalToIso("2026-07-15", "09:30");
assert.strictEqual(Bids.chicagoParts(summer).hour, "09");
assert.strictEqual(Bids.chicagoParts(summer).minute, "30");

assert.strictEqual(Bids.chicagoParts(Bids.chicagoLocalToIso("2026-03-08", "14:00")).hour, "14");
assert.strictEqual(Bids.chicagoParts(Bids.chicagoLocalToIso("2026-11-01", "14:00")).hour, "14");

var dateOnlyIso = Bids.chicagoLocalToIso("2026-12-25", "");
assert.strictEqual(Bids.chicagoDay(dateOnlyIso), "2026-12-25");

assert.strictEqual(Bids.dueLabel({ due_at: "2026-12-25T18:00:00Z", due_time_stated: false }), "Dec 25, 2026");
assert.ok(Bids.dueLabel({ due_at: Bids.chicagoLocalToIso("2026-12-25", "14:00"), due_time_stated: true }).indexOf("2:00 PM CT") >= 0);
assert.strictEqual(Bids.dueLabel({}), "—");

var now = "2026-12-22T18:00:00Z";
assert.strictEqual(Bids.daysLeft({ due_at: "2026-12-25T18:00:00Z" }, now), 3);
assert.strictEqual(Bids.daysLeftLabel({ due_at: "2026-12-22T23:00:00Z", due_time_stated: true, status: "New" }, now), "Today");
assert.strictEqual(Bids.daysLeftLabel({ due_at: "2026-12-20T18:00:00Z", status: "New" }, now), "Overdue");
assert.strictEqual(Bids.overdue({ due_at: "2026-12-22T16:00:00Z", due_time_stated: true, status: "New" }, now), true);
assert.strictEqual(Bids.overdue({ due_at: "2026-12-22T20:00:00Z", due_time_stated: true, status: "New" }, now), false);
assert.strictEqual(Bids.overdue({ due_at: "2026-12-22T18:00:00Z", due_time_stated: false, status: "New" }, now), false);
assert.strictEqual(Bids.overdue({ due_at: "2026-12-21T18:00:00Z", due_time_stated: false, status: "New" }, now), true);

assert.strictEqual(Bids.urgency({ status: "Won", due_at: "2026-12-22T18:00:00Z" }, now), "closed");
assert.strictEqual(Bids.urgency({ status: "New", due_at: "2026-12-22T16:00:00Z", due_time_stated: true }, now), "soon");
assert.strictEqual(Bids.urgency({ status: "Pricing", due_at: "2026-12-25T18:00:00Z" }, now), "soon");
assert.strictEqual(Bids.urgency({ status: "Reviewing", due_at: "2026-12-28T18:00:00Z" }, now), "week");
assert.strictEqual(Bids.urgency({ status: "New", due_at: "2026-12-31T18:00:00Z" }, now), "");
assert.strictEqual(Bids.urgency({ status: "Lost", due_at: "2026-12-20T18:00:00Z" }, now), "closed");

var rows = [
  { id: 1, title: "Floor scrubber", issuer: "City of Milwaukee", solicitation_no: "RFQ-9", owner: "Rich", status: "New", due_at: "2026-12-30T18:00:00Z" },
  { id: 2, title: "Can liners", issuer: "County", solicitation_no: "B-2", owner: "Landon", status: "Pricing", due_at: "2026-12-23T18:00:00Z" },
  { id: 3, title: "Won soap", issuer: "City of Milwaukee", solicitation_no: "RFQ-1", owner: "Rich", status: "Won", due_at: "2026-12-10T18:00:00Z" },
  { id: 4, title: "No due date", issuer: "Private", solicitation_no: "", owner: "", status: "Reviewing", due_at: null }
];
assert.deepStrictEqual(Bids.shown(rows, { scope: "open" }).map(function (r) { return r.id; }), [2, 1, 4]);
assert.deepStrictEqual(Bids.shown(rows, { scope: "closed" }).map(function (r) { return r.id; }), [3]);
assert.deepStrictEqual(Bids.shown(rows, { scope: "all", q: "milwaukee" }).map(function (r) { return r.id; }), [3, 1]);
assert.deepStrictEqual(Bids.shown(rows, { scope: "open", owner: "Landon" }).map(function (r) { return r.id; }), [2]);
assert.deepStrictEqual(Bids.shown(rows, { scope: "open", owner: "__none__" }).map(function (r) { return r.id; }), [4]);
assert.deepStrictEqual(Bids.shown(rows, { scope: "open", status: "Won" }).map(function (r) { return r.id; }), [3]);
assert.strictEqual(Bids.matches(rows[0], { scope: "open", q: "rfq-9" }), true);

var sum = Bids.summary(rows, now);
assert.strictEqual(sum.open, 3);
assert.strictEqual(sum.byStatus.New, 1);
assert.strictEqual(sum.byStatus.Won, 1);
assert.strictEqual(sum.next.id, 2);

assert.strictEqual(Bids.safeLink("https://example.com/bid"), "https://example.com/bid");
assert.strictEqual(Bids.safeLink("javascript:alert(1)"), "");
assert.strictEqual(Bids.money(12.5), "$12.50");
assert.deepStrictEqual(Bids.ownersFrom(rows, [{ name: "Amber", active: true }, { name: "Patrick", active: false }]), ["Amber", "Landon", "Rich"]);

var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf('bids: "sales"') >= 0);
assert.ok(app.indexOf("CRMBids.render") >= 0);
assert.ok(app.indexOf("CRMBids.load") >= 0);
assert.ok(app.indexOf('indexOf("bid-")') >= 0);
assert.ok(app.indexOf("data-open-bid") >= 0);
assert.ok(app.indexOf("dashboard_data") < 0);
assert.ok(app.indexOf("driven_tasks") < 0);

var crm = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
assert.ok(crm.indexOf('data-view="bids"') >= 0);
assert.ok(crm.indexOf("js/crm-bids.js") >= 0);
assert.ok(crm.indexOf("bid-soon") >= 0);
assert.ok(crm.indexOf("crm-db.js") >= 0);

var bidsSrc = fs.readFileSync(path.join(__dirname, "crm-bids.js"), "utf8");
assert.ok(bidsSrc.indexOf("crm_bids") >= 0);
assert.ok(bidsSrc.indexOf("CRMDB.update") >= 0);
assert.ok(bidsSrc.indexOf("CRMDB.insert") >= 0);
assert.ok(bidsSrc.indexOf("CRMDB.remove") < 0);
assert.ok(bidsSrc.indexOf(".delete(") < 0);

console.log("crm-bids tests ok");
