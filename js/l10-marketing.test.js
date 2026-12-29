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
  engines: [],
  calendar: [
    { id: 1, due_date: "2026-12-28", content_type: "Post", title: "Late post", channel: "LinkedIn", owner: "Amber", status: "Not started", link: "" },
    { id: 2, due_date: "2026-12-29", content_type: "Reel", title: "This week reel", channel: "Instagram", owner: "Amber", status: "Drafted", link: "" }
  ]
});

assert.ok(html.indexOf("Brand reach by channel") >= 0);
assert.ok(html.indexOf("Avatar: Who is our customer?") >= 0);
assert.ok(html.indexOf("2027 marketing plan") >= 0);
assert.ok(html.indexOf("We're in the people business. Packaging is the tool to get there.") >= 0);
assert.ok(html.indexOf("Q1 Rock progress") >= 0);
assert.ok(html.indexOf("No data yet") >= 0);
assert.ok(html.indexOf("$10M") < 0);
assert.ok(html.indexOf("drum chemicals") >= 0);
assert.ok(html.indexOf("Touches vs target") >= 0);
assert.ok(html.indexOf("Leads and line walks by source") >= 0);
assert.ok(html.indexOf("Google rankings") >= 0);
assert.ok(html.indexOf("AI visibility") >= 0);
assert.ok(html.indexOf("Marketing Plan walkthrough") >= 0);
assert.ok(html.indexOf("How We Show Up playbook and Reels plan due to Rich") >= 0);
assert.ok(html.indexOf("8 marketing-sourced line walks") >= 0);
assert.ok(html.indexOf("Content calendar") >= 0);
assert.ok(html.indexOf("Brand kit") >= 0);
assert.ok(html.indexOf("#39FF14") >= 0);
assert.ok(html.indexOf("#1A1A1A") >= 0);
assert.ok(html.indexOf("#6B6B6B") >= 0);
assert.ok(html.indexOf("#D9D9D9") >= 0);
assert.ok(html.indexOf("#39E06B") < 0);
assert.ok(html.indexOf("Slate") < 0);
assert.ok(html.indexOf("Barlow Condensed ExtraBold") >= 0);
assert.ok(html.indexOf("Montserrat Regular") >= 0);
assert.ok(html.indexOf("https://drive.google.com/drive/folders/18ksnrNTtQexIK6z5MstAwUMbC9-vzczj") >= 0);
assert.ok(html.indexOf("https://docs.google.com/document/d/1ZWroxm8ZmzPqxnpa_PpKvTLJvLcV41q9fynlWmpwyz0/edit") >= 0);
assert.ok(html.indexOf("mkt-overdue") >= 0);
assert.ok(html.indexOf("Late post") >= 0);
assert.strictEqual(Marketing.BRAND_KIT_URL, "https://drive.google.com/drive/folders/18ksnrNTtQexIK6z5MstAwUMbC9-vzczj");
assert.strictEqual(Marketing.isOverdue({ due_date: "2026-12-20", status: "Not started" }, "2026-12-29"), true);
assert.strictEqual(Marketing.isOverdue({ due_date: "2026-12-20", status: "Posted" }, "2026-12-29"), false);
assert.ok(html.indexOf("$600") < 0);
assert.ok(html.indexOf("net income") < 0);
assert.ok(html.indexOf("gross margin") < 0);
assert.strictEqual(Marketing.rockProgress([{ week_of: "2026-12-28", walks_linkedin: 2 }], "2026-12-29").actual, 2);
assert.strictEqual(Marketing.crmRock({ activity: [], companies: [], deals: [] }).actual, null);
assert.strictEqual(Marketing.crmRock({
  companies: [{ id: 1, lead_source: "linkedin" }],
  deals: [],
  activity: [{ kind: "line_walk", company_id: 1, at: "2027-01-08T15:00:00Z" }]
}).actual, 1);
assert.strictEqual(Marketing.crmRock({
  companies: [{ id: 1, lead_source: "outreach" }],
  deals: [],
  activity: [{ kind: "line_walk", company_id: 1, at: "2027-01-08T15:00:00Z" }]
}).actual, null);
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
var calSql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261229201500_mkt_content_calendar.sql"), "utf8");
assert.ok(calSql.indexOf("mkt_content_calendar") >= 0);
assert.ok(calSql.indexOf("private.is_crm_team()") >= 0);
assert.ok(calSql.indexOf("2027-01-05") >= 0);
assert.ok(calSql.indexOf("2027-04-01") < 0);

console.log("l10-marketing tests passed");
