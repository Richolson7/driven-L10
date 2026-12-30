/* Print-ready color scorecard for the current week. */
(function (root) {
  var KPIS = {
    Sales: [
      { key: "revenue_weekly", label: "Revenue ($)", target: 115000, floor: 50000 },
      { key: "sales_by_week", label: "Sales by Week ($)", target: 115000, floor: 50000 },
      { key: "rigid_sales", label: "Rigid Sales ($)", target: 50000, floor: 20000 },
      { key: "flexible_sales", label: "Flexible Sales ($)", target: 500000, floor: 200000 },
      { key: "pipeline", label: "Pipeline ($)", target: 1000000, floor: 300000 },
      { key: "quote_close_rate", label: "Close Rate %", target: 30, floor: 15 },
      { key: "commissions", label: "Commissions ($)", target: null, floor: null },
      { key: "quote_time", label: "Average quote time", target: 4, floor: 24, reverse: true }
    ],
    Ops: [
      { key: "quote_time", label: "Quote Time (hrs)", target: 4, floor: 24, reverse: true },
      { key: "fulfillment_time", label: "Order Fulfillment %", target: 95, floor: 80 },
      { key: "vendor_performance", label: "Vendor Performance %", target: 95, floor: 75 },
      { key: "on_time_delivery", label: "On Time Delivery %", target: 95, floor: 85 },
      { key: "ar_days", label: "A/R Days", target: 28, floor: 35, reverse: true }
    ],
    Finance: [
      { key: "cash_on_hand", label: "Cash on hand ($)", target: 150000, floor: 50000 },
      { key: "net_profit", label: "Net profit ($)", target: 15000, floor: 5000 },
      { key: "gross_margin", label: "Gross margin %", target: 30, floor: 15 },
      { key: "labor_pct_sales", label: "Labor % of sales", target: 10, floor: 20, reverse: true }
    ]
  };
  var FINANCE_EMAILS = {
    "rich@drivensol.com": true,
    "drdanyoung79@gmail.com": true,
    "josh@drivensol.com": true
  };

  function statusOf(value, kpi) {
    if (value == null || kpi.target == null || kpi.floor == null) return "n";
    var v = +value;
    if (kpi.reverse) {
      if (v <= kpi.floor) return "g";
      if (v <= kpi.target) return "a";
      return "r";
    }
    return v >= kpi.target ? "g" : v >= kpi.floor ? "a" : "r";
  }
  function ink(status) {
    if (status === "g") return "#1f8a12";
    if (status === "a") return "#b86e00";
    if (status === "r") return "#c93a2c";
    return "#1f8a12";
  }
  function weekDate(data) {
    var slots = data && data.slot_weeks;
    var raw = slots && slots.w4;
    if (raw && /^\d{4}-\d{2}-\d{2}/.test(raw)) return String(raw).slice(0, 10);
    return new Date().toISOString().slice(0, 10);
  }
  function pretty(iso) {
    var match = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return iso || "";
    var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return months[+match[2] - 1] + " " + (+match[3]) + ", " + match[1];
  }
  function tabsFor(email) {
    return FINANCE_EMAILS[String(email || "").toLowerCase()] ? ["Sales", "Ops", "Marketing", "Finance"] : ["Sales", "Ops", "Marketing"];
  }
  function currentValue(data, key) {
    var series = root.L10Charts.weekSeries(data, key);
    return series[3];
  }

  function render(data, email) {
    var date = weekDate(data);
    var labels = root.L10Charts.weekLabels(data);
    var html = "";
    html += '<header class="print-head"><div><h1>Driven Solutions scorecard</h1><p>Week of ' + pretty(date) + "</p>" + (data.scorecard_period ? "<p>Close rate period " + data.scorecard_period + (data.close_rate_period == null ? "" : ": " + data.close_rate_period + "%") + "</p>" : "") + "</div>";
    html += '<button type="button" class="print-btn" onclick="window.printScorecard ? printScorecard() : window.print()">Print</button></header>';
    tabsFor(email).forEach(function (tab) {
      if (tab === "Marketing") return;
      html += '<h2>' + tab + " graphs</h2><div class=\"print-graphs\">";
      (KPIS[tab] || []).forEach(function (kpi, idx) {
        var trend = root.L10Charts.weekSeries(data, kpi.key);
        var status = statusOf(trend[3], kpi);
        html += '<div class="print-card ' + status + '"><div class="print-card-title">' + kpi.label + '</div><div class="print-chart"><canvas id="print-' + tab + "-" + idx + '" aria-label="' + kpi.label + '"></canvas></div></div>';
      });
      html += "</div>";
    });
    html += "<h2>Scorecard data</h2><table class=\"print-table\"><thead><tr><th>Metric</th><th>Target</th><th>This week</th><th>Status</th></tr></thead><tbody>";
    tabsFor(email).forEach(function (tab) {
      (KPIS[tab] || []).forEach(function (kpi) {
        var value = currentValue(data, kpi.key);
        var status = statusOf(value, kpi);
        var label = status === "g" ? "On track" : status === "a" ? "Watch" : status === "r" ? "Off track" : "No data yet";
        var reason = (data.ops_notes && data.ops_notes[kpi.key]) || "";
        html += "<tr class=\"" + status + "\" title=\"" + String(reason).replace(/"/g, "&quot;") + "\"><td>" + kpi.label + "</td><td>" + (kpi.target == null ? "—" : kpi.target) + "</td><td>" + (value == null ? "No data yet" : value) + "</td><td>" + label + "</td></tr>";
      });
    });
    html += "</tbody></table>";
    if (root.L10ScorecardMarketing) html += root.L10ScorecardMarketing.summaryHtml(data.marketingScorecard || root.L10ScorecardMarketing.build({}));
    var owners = data.owner_metrics || {};
    var reviews = owners.reviews || {};
    html += "<h2>Owner rows</h2><table class=\"print-table\"><thead><tr><th>Owner</th><th>Metric</th><th>This week</th><th>Target</th></tr></thead><tbody>";
    html += "<tr><td>Annie</td><td>Quote Time (hrs)</td><td>" + (owners.annie_quote_time == null ? "No data yet" : owners.annie_quote_time) + "</td><td>4</td></tr>";
    var thanks = owners.thank_yous || {};
    var vendor = owners.vendor || {};
    html += "<tr title=\"" + String(thanks.reason || "").replace(/"/g, "&quot;") + "\"><td>Amber</td><td>Handwritten thank-yous</td><td>" + (thanks.value == null ? "No data yet" : thanks.value + "%") + "</td><td>100% of orders</td></tr>";
    html += "<tr><td>Amber</td><td>Google Reviews</td><td>" + (reviews.count == null ? "No data yet" : (reviews.count + " reviews, " + reviews.rating + " stars, " + (reviews.added || 0) + " new this week")) + "</td><td>25 by Mar 31, 2027</td></tr>";
    html += "<tr title=\"" + String(vendor.reason || "Amber owns vendor management.").replace(/"/g, "&quot;") + "\"><td>Amber</td><td>Vendor performance</td><td>" + (vendor.value == null ? "No data yet" : vendor.value + "%") + "</td><td>95%</td></tr>";
    html += "</tbody></table>";
    if (root.L10ScorecardLive) html += root.L10ScorecardLive.commissionHtml(data);
    var rootEl = document.getElementById("print-root");
    rootEl.innerHTML = html;
    tabsFor(email).forEach(function (tab) {
      (KPIS[tab] || []).forEach(function (kpi, idx) {
        var canvas = document.getElementById("print-" + tab + "-" + idx);
        if (!canvas || typeof Chart === "undefined") return;
        var trend = root.L10Charts.weekSeries(data, kpi.key);
        var built = root.L10Charts.lineDatasets(trend, kpi, ink(statusOf(trend[3], kpi)));
        new Chart(canvas, {
          type: "line",
          data: { labels: labels, datasets: built.datasets },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { ticks: { color: "#333", maxRotation: 0 }, grid: { color: "#ddd" } },
              y: { min: built.axis.yMin, max: built.axis.yMax, ticks: { color: "#333" }, grid: { color: "#ddd" } }
            }
          }
        });
      });
    });
  }

  async function load(db) {
    var row = await db.from("dashboard_data").select("week_data").eq("id", "driven_cmd").maybeSingle();
    var data = (!row.error && row.data && row.data.week_data) ? row.data.week_data : null;
    if (!data) {
      var weeks = await db.rpc("l10_scorecard_weeks");
      data = (!weeks.error && weeks.data && typeof weeks.data === "object") ? weeks.data : {};
    }
    if (root.L10OpsMetrics) {
      var feed = await root.L10OpsMetrics.load(db);
      if (feed) data = root.L10OpsMetrics.apply(data, root.L10OpsMetrics.build(feed, data.slot_weeks || {}));
    }
    if (root.L10ScorecardLive) {
      var live = await root.L10ScorecardLive.load(db);
      if (live) data = root.L10ScorecardLive.apply(data, live);
    }
    if (root.L10ScorecardMarketing) data.marketingScorecard = await root.L10ScorecardMarketing.load(db);
    return data;
  }

  root.L10PrintScorecard = { render: render, load: load, weekDate: weekDate, KPIS: KPIS };
})(typeof window !== "undefined" ? window : this);
