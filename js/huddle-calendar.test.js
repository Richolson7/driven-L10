var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Cal = require("./huddle-calendar.js");

assert.strictEqual(Cal.addDays("2026-12-30", 1), "2026-12-31");
var crm = Cal.crmItems([
  { id: 45, company_id: 9, est_ship_date: "2026-12-30", est_delivery_date: null },
  { id: 26, company_id: 8, est_ship_date: "2026-12-31", est_delivery_date: "2026-12-31" }
], [
  { id: 9, name: "River Valley Converting" },
  { id: 8, name: "EC Grow" }
], "2026-12-30");
assert.strictEqual(crm.length, 1);
assert.strictEqual(crm[0].title, "River Valley Converting");
assert.strictEqual(crm[0].kind, "pickup");
assert.strictEqual(crm[0].readonly, true);

var html = Cal.panelHtml({
  today: "2026-12-30",
  tomorrow: "2026-12-31",
  companies: [{ id: 9, name: "River Valley Converting" }],
  manual: [{ id: 1, day: "2026-12-30", kind: "out", person: "Amber", title: "Amber", time: "", note: "PTO" }],
  crm: crm
});
assert.ok(html.indexOf("Today") >= 0);
assert.ok(html.indexOf("Tomorrow") >= 0);
assert.ok(html.indexOf("Who&#39;s here / who&#39;s out") >= 0);
assert.ok(html.indexOf("Customer visits") >= 0);
assert.ok(html.indexOf("Deliveries and pickups") >= 0);
assert.ok(html.indexOf("+ add") >= 0);
assert.ok(html.indexOf("River Valley Converting") >= 0);
assert.ok(html.indexOf("Amber") >= 0);
assert.ok(html.indexOf("$") < 0);
assert.ok(html.indexOf("price") < 0);

var page = fs.readFileSync(path.join(__dirname, "..", "huddle.html"), "utf8");
assert.ok(page.indexOf("js/huddle-calendar.js") >= 0);
var sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261230173000_huddle_calendar.sql"), "utf8");
assert.ok(sql.indexOf("huddle_calendar") >= 0);
assert.ok(sql.indexOf("private.is_crm_team()") >= 0);
assert.ok(sql.indexOf("price") < 0);
assert.ok(sql.indexOf("cost") < 0);

console.log("huddle-calendar tests passed");
