var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Charts = require("./l10-charts.js");

var revenue = Charts.weekSeries({
  revenue_weekly_w1: 37989.6,
  revenue_weekly_w2: 40489,
  revenue_weekly_w3: 1964.8,
  revenue_weekly_w4: 26178.75
}, "revenue_weekly");
assert.deepStrictEqual(revenue, [37989.6, 40489, 1964.8, 26178.75]);

var rigid = Charts.weekSeries({ rigid_sales_w1: 2900 }, "rigid_sales");
assert.deepStrictEqual(rigid, [2900, null, null, null]);

var reviews = Charts.weekSeries({ google_reviews_w2: 0 }, "google_reviews");
assert.deepStrictEqual(reviews, [null, 0, null, null]);

var blank = Charts.weekSeries({ quote_time_w2: "" }, "quote_time");
assert.deepStrictEqual(blank, [null, null, null, null]);

assert.deepStrictEqual(
  Charts.weekLabels({ slot_weeks: { w1: "2026-11-09", w2: "2026-11-16", w3: "2026-11-23", w4: "2026-11-30" } }),
  ["Nov 9", "Nov 16", "Nov 23", "Nov 30"]
);
assert.deepStrictEqual(Charts.weekLabels({}), ["W1", "W2", "W3", "W4"]);

var axis = Charts.weeklyAxis(revenue, 115000);
assert.strictEqual(axis.showTarget, true);
assert.strictEqual(axis.yMax, 120000);
assert.ok(axis.yMin <= 1964.8);
assert.ok(axis.yMin >= 0);
revenue.forEach(function (value) {
  assert.ok(value >= axis.yMin && value <= axis.yMax);
});

var flat = Charts.weeklyAxis([119480.8, 119480.8, 119480.8, null], 1000000);
assert.strictEqual(flat.showTarget, true);
assert.ok(flat.yMax > 1000000);
assert.ok(flat.yMin < 119480.8);

var quotes = Charts.weeklyAxis([11, 11, 12, 14], 5);
assert.strictEqual(quotes.showTarget, true);
assert.ok(quotes.yMin <= 5);
assert.ok(quotes.yMax >= 14);

var noGoal = Charts.weeklyAxis([1, 2, 3, 4], null);
assert.strictEqual(noGoal.showTarget, false);

var cash = Charts.weeklyAxis([-109161.49, -118748.52, -124355.99, -98932.32], null);
assert.ok(cash.yMin < -124355.99);
assert.ok(cash.yMax > -98932.32);

var built = Charts.lineDatasets(revenue, { label: "Revenue ($)", target: 115000 }, "#39FF14");
assert.strictEqual(built.datasets.length, 2);
assert.strictEqual(built.datasets[0].spanGaps, true);
assert.strictEqual(built.datasets[1].label, "Target");
assert.deepStrictEqual(built.datasets[1].data, [115000, 115000, 115000, 115000]);
assert.deepStrictEqual(built.datasets[1].borderDash, [4, 3]);

var open = Charts.lineDatasets(rigid, { label: "Rigid Sales ($)", target: 50000 }, "#39FF14");
assert.deepStrictEqual(open.datasets[0].data, [2900, null, null, null]);
assert.strictEqual(open.datasets[1].label, "Target");

var spark = Charts.sparkline(revenue, { target: 115000 }, "#5CB800");
assert.ok(spark.indexOf("<polyline") >= 0);
assert.ok(spark.indexOf("stroke-dasharray") >= 0);
var one = Charts.sparkline([2900, null, null, null], { target: 50000 }, "#FF4444");
assert.ok(one.indexOf("<circle") >= 0);
assert.ok(one.indexOf("stroke-dasharray") >= 0);

var root = path.join(__dirname, "..");
var hub = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.ok(hub.indexOf('src="js/l10-charts.js"') >= 0);
assert.ok(hub.indexOf('id="scorecard-charts-Sales"') >= 0);
assert.ok(hub.indexOf('id="scorecard-charts-Ops"') >= 0);
assert.ok(hub.indexOf("purple dashed line is the target") >= 0);
assert.ok(hub.indexOf("scorecardReady") >= 0);

var training = fs.readFileSync(path.join(root, "js", "crm-app.js"), "utf8");
assert.ok(training.indexOf("Scorecard graphs") >= 0);
assert.ok(training.indexOf("four-week graph above the numbers") >= 0);
assert.ok(hub.indexOf('id="scorecard-charts-Sales"') < hub.indexOf('id="kpi-Sales"'));
assert.ok(training.indexOf("Cash, net profit, gross margin, and labor stay with Rich, Dan, and Josh") >= 0);
assert.ok(hub.indexOf("l10_scorecard_weeks") >= 0);
assert.ok(hub.indexOf("scorecardWeeksOnly") >= 0);
assert.ok(hub.indexOf("!scorecardReady || scorecardWeeksOnly") >= 0);

var sql = fs.readFileSync(path.join(root, "supabase", "migrations", "20261207172000_l10_scorecard_weeks.sql"), "utf8");
assert.ok(sql.indexOf("function public.l10_scorecard_weeks()") >= 0);
assert.ok(sql.indexOf("security definer") >= 0);
assert.ok(sql.indexOf("revoke all on function public.l10_scorecard_weeks() from public, anon") >= 0);
assert.ok(sql.indexOf("grant execute on function public.l10_scorecard_weeks() to authenticated") >= 0);
["rich@drivensol.com", "landon@drivensol.com", "orders@drivensol.com", "logistics@drivensol.com", "amber@drivensol.com", "drdanyoung79@gmail.com", "josh@drivensol.com"].forEach(function (email) {
  assert.ok(sql.indexOf(email) >= 0, email);
});
["revenue_weekly", "sales_by_week", "rigid_sales", "flexible_sales", "pallets_sales", "commission_freight", "pipeline", "quote_close_rate", "open_quotes", "new_opportunities", "wins", "losses", "quote_time", "fulfillment_time", "vendor_performance", "on_time_delivery", "ar_days"].forEach(function (key) {
  assert.ok(sql.indexOf("'" + key + "'") >= 0, key);
});
["cash_on_hand", "net_profit", "gross_margin", "labor_pct_sales"].forEach(function (blocked) {
  assert.strictEqual(sql.indexOf(blocked), -1, blocked);
});
assert.ok(sql.indexOf("close_rate_") >= 0);
assert.ok(sql.indexOf("insert into") < 0);

console.log("l10-charts tests passed");
