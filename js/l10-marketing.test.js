var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Marketing = require("./l10-marketing.js");

var html = Marketing.render({
  today: "2026-12-29",
  weeks: [{ week_of: "2026-12-28", walks_linkedin: 1, walks_website: 1 }],
  companies: [{ lead_source: "linkedin" }, { lead_source: "outreach" }],
  deals: [{ lead_source: "website" }],
  activity: [{ kind: "call", at: "2026-12-28T15:00:00Z" }, { kind: "email", at: "2026-12-29T15:00:00Z" }],
  tally: [],
  google: [],
  engines: []
});

assert.ok(html.indexOf("Brand reach by channel") >= 0);
assert.ok(html.indexOf("Who we talk to") >= 0);
assert.ok(html.indexOf("Target customer") >= 0);
assert.ok(html.indexOf("Touches vs target") >= 0);
assert.ok(html.indexOf("Leads and line walks by source") >= 0);
assert.ok(html.indexOf("Google rankings") >= 0);
assert.ok(html.indexOf("AI visibility") >= 0);
assert.ok(html.indexOf("Marketing Plan walkthrough") >= 0);
assert.ok(html.indexOf("How We Show Up playbook and Reels plan due to Rich") >= 0);
assert.ok(html.indexOf("8 marketing-sourced line walks") >= 0);
assert.ok(html.indexOf("$600") < 0);
assert.ok(html.indexOf("net income") < 0);
assert.ok(html.indexOf("gross margin") < 0);
assert.strictEqual(Marketing.rockProgress([{ week_of: "2026-12-28", walks_linkedin: 2 }], "2026-12-29").actual, 2);
assert.strictEqual(Marketing.isMarketingSource("LinkedIn"), true);
assert.strictEqual(Marketing.isMarketingSource("outreach"), false);

var hub = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.ok(hub.indexOf("js/l10-marketing.js") >= 0);
assert.ok(hub.indexOf("panel-marketing") >= 0);
assert.ok(hub.indexOf("$600") < 0);

var sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261229193000_l10_marketing_feed.sql"), "utf8");
assert.ok(sql.indexOf("l10_marketing_feed") >= 0);
assert.ok(sql.indexOf("cash_on_hand") < 0);
assert.ok(sql.indexOf("$600") < 0);
assert.ok(sql.indexOf("marketing_revenue") < 0);

console.log("l10-marketing tests passed");
