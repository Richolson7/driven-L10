/* Scorecard trend graphs. Weekly values and the target line.
   This file does not talk to the database. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.L10Charts = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var WEEKS = ["w1", "w2", "w3", "w4"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function finite(value) {
    if (value == null || value === "") return null;
    var n = +value;
    return Number.isFinite(n) ? n : null;
  }

  function weekSeries(store, key) {
    var data = store || {};
    return WEEKS.map(function (week) {
      var field = key + "_" + week;
      if (!Object.prototype.hasOwnProperty.call(data, field)) return null;
      return finite(data[field]);
    });
  }

  function weekLabels(store) {
    var slots = store && store.slot_weeks;
    return WEEKS.map(function (week, index) {
      var raw = slots && slots[week];
      var match = raw && String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!match) return "W" + (index + 1);
      return MONTHS[+match[2] - 1] + " " + (+match[3]);
    });
  }

  function weeklyAxis(trend, target) {
    var nums = [];
    (trend || []).forEach(function (value) {
      var n = finite(value);
      if (n != null) nums.push(n);
    });
    var goal = finite(target);
    var base = nums.length ? nums : [0];
    var lo = Math.min.apply(null, base);
    var hi = Math.max.apply(null, base);
    var span = hi - lo;
    var pad = span > 0 ? span * 0.22 : (Math.abs(hi) > 0 ? Math.abs(hi) * 0.18 : 1);
    var yMin = lo - pad;
    var yMax = hi + pad;
    var nonNeg = base.every(function (value) { return value >= 0; }) && (goal == null || goal >= 0);
    if (nonNeg && yMin < 0) yMin = 0;
    if (goal != null) {
      var slack = Math.max((yMax - yMin) * 0.06, Math.abs(goal) * 0.015, 0.5);
      if (goal + slack > yMax) yMax = goal + slack;
      if (goal - slack < yMin) yMin = nonNeg ? Math.max(0, goal - slack) : goal - slack;
    }
    yMax = snapBound(yMax, 1);
    yMin = snapBound(yMin, -1);
    if (nonNeg && yMin < 0) yMin = 0;
    if (!(yMax > yMin)) yMax = yMin + 1;
    return { yMin: yMin, yMax: yMax, showTarget: goal != null };
  }

  function snapBound(value, direction) {
    if (!Number.isFinite(value) || value === 0) return value;
    var abs = Math.abs(value);
    var step = Math.pow(10, Math.floor(Math.log10(abs)) - 1);
    if (!Number.isFinite(step) || step <= 0) return value;
    var snapped = direction > 0 ? Math.ceil(value / step) * step : Math.floor(value / step) * step;
    return Math.round(snapped * 1000) / 1000;
  }

  function lineDatasets(trend, kpi, color) {
    var ink = color || "#39FF14";
    var axis = weeklyAxis(trend, kpi && kpi.target);
    var datasets = [{
      label: (kpi && kpi.label) || "Weekly",
      data: trend,
      borderColor: ink,
      backgroundColor: ink + "22",
      tension: 0.3,
      fill: true,
      pointRadius: 3,
      spanGaps: true
    }];
    if (axis.showTarget) {
      var goal = +kpi.target;
      datasets.push({
        label: "Target",
        data: [goal, goal, goal, goal],
        borderColor: "#7c3aed",
        borderDash: [4, 3],
        pointRadius: 0,
        fill: false,
        tension: 0
      });
    }
    return { axis: axis, datasets: datasets };
  }

  function sparkline(trend, kpi, color) {
    var axis = weeklyAxis(trend, kpi && kpi.target);
    var range = (axis.yMax - axis.yMin) || 1;
    var w = 100;
    var h = 32;
    var pts = [];
    (trend || []).forEach(function (value, index) {
      var n = finite(value);
      if (n == null) return;
      var x = (index / 3) * w;
      var y = 1 + (h - 2) * (1 - (n - axis.yMin) / range);
      pts.push(x + "," + y);
    });
    var ink = color || "#4A5E58";
    var marks = "";
    if (pts.length === 1) {
      var xy = pts[0].split(",");
      marks = '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="2.5" fill="' + ink + '"/>';
    }
    var goal = "";
    if (axis.showTarget) {
      var gy = 1 + (h - 2) * (1 - ((+kpi.target) - axis.yMin) / range);
      goal = '<line x1="0" y1="' + gy + '" x2="' + w + '" y2="' + gy + '" stroke="#7c3aed" stroke-width="1" stroke-dasharray="3 2"/>';
    }
    return '<svg class="mini-chart" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' + goal +
      marks + '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  return {
    weekSeries: weekSeries,
    weekLabels: weekLabels,
    weeklyAxis: weeklyAxis,
    lineDatasets: lineDatasets,
    sparkline: sparkline
  };
});
