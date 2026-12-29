/* CRM Sales & Marketing view. Sales graphs plus the team marketing page. */
(function (root) {
  var SALES = [
    { key: "revenue_weekly", label: "Revenue ($)", target: 115000 },
    { key: "sales_by_week", label: "Sales by Week ($)", target: 115000 },
    { key: "wins", label: "Wins", target: 3 },
    { key: "pipeline", label: "Pipeline ($)", target: 1000000 }
  ];

  function salesHtml(data) {
    var labels = root.L10Charts ? root.L10Charts.weekLabels(data || {}) : ["W1", "W2", "W3", "W4"];
    var html = '<section class="mkt-stage" data-stage="who"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Sales</div></div>';
    html += '<p class="sec-sub">Four-week sales graphs. The full scorecard, including ops, A/R days, and owner rows, is on the L10 Scorecard.</p>';
    html += '<div class="chart-grid" id="crm-sales-charts">';
    SALES.forEach(function (kpi, idx) {
      html += '<div class="chart-card"><div class="chart-title">' + kpi.label + '</div><div class="chart-wrap"><canvas id="crm-sales-' + idx + '" aria-label="' + kpi.label + '"></canvas></div></div>';
    });
    html += "</div></section>";
    return { html: html, labels: labels };
  }

  function draw(data, labels) {
    if (!root.Chart || !root.L10Charts) return;
    SALES.forEach(function (kpi, idx) {
      var canvas = document.getElementById("crm-sales-" + idx);
      if (!canvas) return;
      var trend = root.L10Charts.weekSeries(data || {}, kpi.key);
      var built = root.L10Charts.lineDatasets(trend, kpi, "#87FC60");
      new root.Chart(canvas, {
        type: "line",
        data: { labels: labels, datasets: built.datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { maxRotation: 0 } },
            y: { min: built.axis.yMin, max: built.axis.yMax }
          }
        }
      });
    });
  }

  async function render(db) {
    var view = document.getElementById("view");
    if (!view) return;
    view.innerHTML = '<p class="sec-sub">Loading Sales & Marketing…</p>';
    var weeks = {};
    if (db) {
      var res = await db.rpc("l10_scorecard_weeks");
      if (!res.error && res.data) weeks = res.data;
    }
    var sales = salesHtml(weeks);
    var marketing = "";
    if (root.L10Marketing) {
      var model = await root.L10Marketing.load(db);
      marketing = root.L10Marketing.render(model);
      view.innerHTML = '<div class="sec-title">Sales & Marketing</div>' + sales.html + marketing;
      draw(weeks, sales.labels);
      root.L10Marketing.bind(view, db, model, function () { render(db); });
      return;
    }
    view.innerHTML = sales.html;
    draw(weeks, sales.labels);
  }

  root.CRMSalesMarketing = { render: render };
})(typeof window !== "undefined" ? window : this);
