var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Marketing = require("./l10-scorecard-marketing.js");

var categories = [
  { name: "Pallets", crm_category: "Pallets", aliases: ["Wood pallets"] },
  { name: "Corrugated", crm_category: "Other", aliases: ["Boxes", "Cartons"] },
  { name: "Stretch wrap/film/hoods", crm_category: "Stretch Wrap / Film", aliases: ["Stretch film"] }
];

assert.strictEqual(Marketing.categoryFor("custom pallets River Falls WI", categories).name, "Pallets");
assert.strictEqual(Marketing.categoryFor("corrugated boxes Hudson WI", categories).name, "Corrugated");
assert.strictEqual(Marketing.categoryFor("stretch film Twin Cities", categories).name, "Stretch wrap/film/hoods");
assert.strictEqual(Marketing.categoryFor("custom packaging River Falls WI", categories), null);

var missing = Marketing.build({ rankingsConnected: false, categoriesConnected: true, categories: categories });
assert.strictEqual(missing.top10, null);
assert.ok(Marketing.summaryHtml(missing).indexOf("No data yet") >= 0);
assert.ok(Marketing.summaryHtml(missing).indexOf("Google top-10 by product category") >= 0);

var model = Marketing.build({
  today: "2026-12-29",
  reviewsConnected: true,
  reviews: [{ review_count: 3, rating: 5, checked_on: "2026-12-29" }],
  calendarConnected: true,
  calendar: [{ due_date: "2026-12-29", content_type: "Post", status: "Not started" }],
  weeksConnected: true,
  weeks: [],
  companiesConnected: true,
  companies: [{ lead_source: "outreach", created_at: "2026-12-29" }],
  rankingsConnected: true,
  categoriesConnected: true,
  categories: categories,
  rankings: [
    { keyword: "custom pallets River Falls WI", engine: "google", organic_pos: null, week_of: "2026-12-28" },
    { keyword: "industrial packaging River Falls WI", engine: "google", organic_pos: 1, week_of: "2026-12-28" },
    { keyword: "custom pallets River Falls WI", engine: "brave", organic_pos: 1, week_of: "2026-12-28" }
  ]
});
assert.strictEqual(model.reviews, 3);
assert.strictEqual(model.posts, 0);
assert.strictEqual(model.walks, null);
assert.strictEqual(model.inbound, null);
assert.strictEqual(model.top10, 1);
var html = Marketing.summaryHtml(model);
assert.ok(html.indexOf("Pallets") >= 0);
assert.ok(html.indexOf("custom pallets River Falls WI") >= 0);
assert.ok(html.indexOf("No data yet") >= 0);
assert.ok(html.indexOf("brave") < 0);

var hub = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.ok(hub.indexOf("scorecard-charts-Marketing") >= 0);
assert.ok(hub.indexOf("js/l10-scorecard-marketing.js") >= 0);
var print = fs.readFileSync(path.join(__dirname, "l10-print-scorecard.js"), "utf8");
assert.ok(print.indexOf("L10ScorecardMarketing") >= 0);
console.log("l10-scorecard-marketing tests passed");
