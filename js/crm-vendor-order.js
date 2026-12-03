/* Category order for the staff vendor portal.
   Stage stays first. Tie-breakers use rows already loaded. No schema change.
   Preferred is skipped when nobody in the set is flagged for this category,
   because every vendor then ties on that key.
   Volume is used only when the number is present. Setter loads null it out
   before this runs, so balances and supplier cost never enter the order. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMVendorOrder = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var RANK = { active: 6, approved: 5, vetting: 4, prospect: 3, dormant: 2, do_not_use: 1 };
  var HELP = "Top vendors first. Stage order is Buying from, Approved, Vetting, Prospect, Dormant, then Do not use. In the same stage, a vendor with a preferred product in this category comes first. If none are marked preferred, that step changes nothing. Then the scorecard: Utilize, when values fit, delivery speed, and communication are all 4 or 5, ranks above other scores, then the higher average of those three. Vendors with no complete score come after scored ones. Then higher volume on file when it is present, then a more recent last order, then the name. Staff only. This list does not show balances or supplier cost.";

  function norm(s) { return String(s == null ? "" : s).toLowerCase().trim(); }
  function cmpName(a, b) {
    return String(a == null ? "" : a).localeCompare(String(b == null ? "" : b), undefined, { numeric: true, sensitivity: "base" });
  }
  function labelIn(value, names) { return names.indexOf(norm(value)) >= 0; }

  function contextFor(label, types) {
    var names = {};
    function add(s) { var n = norm(s); if (n) names[n] = 1; }
    add(label);
    var typeIds = [];
    var want = norm(label);
    (types || []).forEach(function (t) {
      var labels = [t.name].concat(t.aliases || []);
      if (!labels.some(function (a) { return norm(a) === want; })) return;
      labels.forEach(add);
      if (t.id != null && t.id !== "") typeIds.push(String(t.id));
    });
    return { label: label, names: Object.keys(names), typeIds: typeIds };
  }

  function isPreferredFlag(v) { return v === true || v === 1 || v === "t" || v === "true"; }

  function productInCategory(vp, ctx, product) {
    if (!ctx) return false;
    if (labelIn(vp && vp.category, ctx.names)) return true;
    if (!product) return false;
    if (product.category_id != null && product.category_id !== "" && ctx.typeIds.indexOf(String(product.category_id)) >= 0) return true;
    return labelIn(product.category, ctx.names);
  }

  function scoreKey(score) {
    if (!score) return { scored: 0, utilize: 0, avg: null };
    var fields = [score.values_fit, score.delivery_speed, score.communication];
    if (fields.some(function (v) { return v == null || v === "" || isNaN(+v); })) return { scored: 0, utilize: 0, avg: null };
    var nums = fields.map(function (v) { return +v; });
    var avg = (nums[0] + nums[1] + nums[2]) / 3;
    return { scored: 1, utilize: nums.every(function (n) { return n >= 4; }) ? 1 : 0, avg: avg };
  }

  function volumeOf(rows, names) {
    var best = null;
    (rows || []).forEach(function (r) {
      if (!labelIn(r.category, names)) return;
      if (r.volume_amount == null || r.volume_amount === "" || isNaN(+r.volume_amount)) return;
      var n = +r.volume_amount;
      if (best == null || n > best) best = n;
    });
    return best;
  }

  function dateOf(rows, names) {
    var best = "";
    (rows || []).forEach(function (r) {
      if (!labelIn(r.category, names)) return;
      var d = r.last_order_date ? String(r.last_order_date).slice(0, 10) : "";
      if (d && d > best) best = d;
    });
    return best;
  }

  function metricsOf(e, ctx, products, byProduct) {
    var score = scoreKey(e.score);
    var ids = (e.rows || []).map(function (r) { return String(r.id); });
    var preferred = (products || []).some(function (vp) {
      if (!isPreferredFlag(vp.preferred)) return false;
      if (ids.indexOf(String(vp.vendor_id)) < 0) return false;
      var product = vp.product_id != null && vp.product_id !== "" ? byProduct[String(vp.product_id)] : null;
      return productInCategory(vp, ctx, product);
    }) ? 1 : 0;
    return {
      name: e.name || "",
      stageRank: RANK[e.stage] || 0,
      preferred: preferred,
      scored: score.scored,
      utilize: score.utilize,
      avg: score.avg,
      volume: volumeOf(e.rows, ctx.names),
      lastOrder: dateOf(e.rows, ctx.names)
    };
  }

  function cmpDescNull(a, b) {
    var am = a == null, bm = b == null;
    if (am !== bm) return am ? 1 : -1;
    if (am || a === b) return 0;
    return a > b ? -1 : 1;
  }

  function compareMetrics(a, b) {
    if (a.stageRank !== b.stageRank) return b.stageRank - a.stageRank;
    if (a.preferred !== b.preferred) return b.preferred - a.preferred;
    if (a.scored !== b.scored) return b.scored - a.scored;
    if (a.utilize !== b.utilize) return b.utilize - a.utilize;
    var avg = cmpDescNull(a.avg, b.avg);
    if (avg) return avg;
    var vol = cmpDescNull(a.volume, b.volume);
    if (vol) return vol;
    if (a.lastOrder !== b.lastOrder) {
      if (!a.lastOrder) return 1;
      if (!b.lastOrder) return -1;
      return a.lastOrder < b.lastOrder ? 1 : -1;
    }
    return cmpName(a.name, b.name);
  }

  function sortEntities(list, ctx, opt) {
    opt = opt || {};
    var byProduct = {};
    (opt.catalog || []).forEach(function (p) { if (p && p.id != null) byProduct[String(p.id)] = p; });
    var products = opt.products || [];
    return list.map(function (e) { return { e: e, m: metricsOf(e, ctx, products, byProduct) }; })
      .sort(function (a, b) { return compareMetrics(a.m, b.m); })
      .map(function (d) { return d.e; });
  }

  return {
    RANK: RANK,
    help: HELP,
    contextFor: contextFor,
    productInCategory: productInCategory,
    scoreKey: scoreKey,
    sortEntities: sortEntities,
    compareMetrics: compareMetrics
  };
});
