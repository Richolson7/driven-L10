/* Overlay live Flexible, Rigid, Pipeline, Close rate, and Commission weeks.
   Individual commission rates and amounts arrive only when the database
   says the signed-in reader may see them. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.L10ScorecardLive = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var KEYS = ["flexible_sales", "rigid_sales", "pipeline", "quote_close_rate", "commissions"];
  var WEEKS = ["w1", "w2", "w3", "w4"];

  function apply(data, live) {
    var next = data || {};
    if (!live || typeof live !== "object") return next;
    KEYS.forEach(function (key) {
      WEEKS.forEach(function (week) {
        var field = key + "_" + week;
        if (live[field] == null || live[field] === "") delete next[field];
        else next[field] = live[field];
      });
    });
    if (live.slot_weeks) next.slot_weeks = live.slot_weeks;
    next.scorecard_period = live.scorecard_period || "";
    next.close_rate_period = live.close_rate_period;
    next.close_rate_won = live.close_rate_won;
    next.close_rate_lost = live.close_rate_lost;
    next.pipeline_now = live.pipeline_now;
    next.unclassified_sales = live.unclassified_sales || [];
    next.commission_detail_allowed = !!live.commission_detail_allowed;
    if (live.commission_detail_allowed && live.commission_detail) next.commission_detail = live.commission_detail;
    else delete next.commission_detail;
    next.scorecard_notes = notes(next);
    return next;
  }

  function notes(data) {
    var period = data.scorecard_period || "the scorecard weeks";
    var won = data.close_rate_won == null ? 0 : data.close_rate_won;
    var lost = data.close_rate_lost == null ? 0 : data.close_rate_lost;
    var rate = data.close_rate_period == null ? "No won or lost quotes in this period." : data.close_rate_period + "% (" + won + " won, " + lost + " lost).";
    var leftover = (data.unclassified_sales || []).map(function (row) {
      return (row.item || "Unnamed item") + " $" + row.amount;
    });
    return {
      flexible_sales: "Flexible packaging sales from QuickBooks invoice lines in each scorecard week. Period " + period + ".",
      rigid_sales: "Rigid packaging sales from QuickBooks invoice lines in each scorecard week. Period " + period + ".",
      pipeline: "Open pipeline is the value of quotes still in Working on quote or Quote sent. This week is the amount open now" + (data.pipeline_now == null ? "." : ": $" + Number(data.pipeline_now).toLocaleString("en-US") + "."),
      quote_close_rate: "Close rate is won quotes divided by won plus lost quotes. Period " + period + ". " + rate,
      commissions: "Commission dollars earned on orders closed in each scorecard week. Period " + period + ". Individual rates and amounts stay with Rich, Dan, and Josh."
    };
  }

  function periodHtml(data) {
    var n = notes(data || {});
    return "<p class='sec-sub' id='scorecard-period'>" + n.quote_close_rate + " " + n.pipeline + "</p>";
  }

  function commissionHtml(data) {
    if (!data || !data.commission_detail_allowed || !data.commission_detail) return "";
    var rows = data.commission_detail;
    if (!rows.length) return "<p class='sec-sub'>No commission rows in this period.</p>";
    return "<div class='kpi-section' id='commission-detail'><div class='kpi-sec-hdr'><div class='kpi-sec-name'>Commission detail</div></div><p class='sec-sub'>Rates and amounts for Rich, Dan, and Josh only.</p><table class='kpi-table'><thead><tr><th>Rep</th><th>Rate</th><th>Amount</th></tr></thead><tbody>" +
      rows.map(function (row) {
        var rate = row.rate == null ? "—" : (Math.round(+row.rate * 1000) / 10) + "%";
        var amount = row.amount == null ? "—" : ("$" + Number(row.amount).toLocaleString("en-US"));
        return "<tr><td>" + String(row.rep || "") + "</td><td>" + rate + "</td><td>" + amount + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  async function load(db) {
    if (!db) return null;
    var res = await db.rpc("l10_scorecard_live");
    if (res.error || !res.data || typeof res.data !== "object") return null;
    return res.data;
  }

  return { apply: apply, notes: notes, periodHtml: periodHtml, commissionHtml: commissionHtml, load: load };
});
