var assert = require("assert");
var Live = require("./l10-scorecard-live.js");

var team = Live.apply({}, {
  flexible_sales_w1: 22014.59,
  rigid_sales_w1: 1020,
  pipeline_w4: 119875.87,
  commissions_w2: 100,
  scorecard_period: "2026-11-30 to 2026-12-27",
  close_rate_won: 4,
  close_rate_lost: 1,
  close_rate_period: 80,
  pipeline_now: 119875.87,
  commission_detail_allowed: false,
  commission_detail: [{ rep: "Rich", rate: 0.2, amount: 50 }]
});
assert.strictEqual(team.flexible_sales_w1, 22014.59);
assert.strictEqual(team.rigid_sales_w1, 1020);
assert.strictEqual(team.pipeline_w4, 119875.87);
assert.strictEqual(team.commission_detail, undefined);
assert.ok(Live.periodHtml(team).indexOf("2026-11-30 to 2026-12-27") >= 0);
assert.strictEqual(Live.commissionHtml(team), "");

var owner = Live.apply({}, {
  commission_detail_allowed: true,
  commission_detail: [{ rep: "Rich", rate: 0.2, amount: 50 }]
});
assert.ok(Live.commissionHtml(owner).indexOf("Rich") >= 0);
assert.ok(Live.commissionHtml(owner).indexOf("20%") >= 0);

var sql = require("fs").readFileSync(require("path").join(__dirname, "..", "supabase", "migrations", "20261230150000_l10_scorecard_live.sql"), "utf8");
assert.ok(sql.indexOf("l10_scorecard_live") >= 0);
assert.ok(sql.indexOf("revoke all on function public.l10_commission_week_rows") >= 0);
assert.ok(sql.indexOf("rich@drivensol.com") >= 0);
assert.ok(sql.indexOf("commission_detail_allowed") >= 0);
assert.ok(sql.indexOf("grant execute on function public.l10_commission_week_rows") < 0);

console.log("l10-scorecard-live tests passed");
