/* Category order: stage, preferred, scorecard, volume, last order, name.
   Headless page check renders the vendor portal with mocked rows. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var O = require("./crm-vendor-order.js");

function ent(name, stage, rows, score) {
  return { name: name, stage: stage, rows: rows, score: score || null };
}
function row(id, category, volume, date) {
  return { id: id, category: category, volume_amount: volume, last_order_date: date };
}
function names(list) { return list.map(function (e) { return e.name; }); }
var palletTypes = [{ id: 3, name: "Pallets", crm_category: "Pallets", aliases: ["Wood pallets"] }];
var palletCtx = O.contextFor("Pallets", palletTypes);

(function unit() {
  assert.deepStrictEqual(O.RANK, { active: 6, approved: 5, vetting: 4, prospect: 3, dormant: 2, do_not_use: 1 });
  assert.ok(O.help.indexOf("Top vendors first") === 0);
  assert.ok(O.help.indexOf("balances") >= 0);
  assert.ok(O.help.indexOf("$") < 0);

  var stages = ["do_not_use", "dormant", "prospect", "vetting", "approved", "active"].map(function (stage, i) {
    return ent("Same", stage, [row(i + 1, "Pallets", 1, "2026-01-01")]);
  });
  assert.deepStrictEqual(names(O.sortEntities(stages, palletCtx, {})), ["Same", "Same", "Same", "Same", "Same", "Same"]);
  assert.deepStrictEqual(O.sortEntities(stages, palletCtx, {}).map(function (e) { return e.stage; }), ["active", "approved", "vetting", "prospect", "dormant", "do_not_use"]);

  var rich = ent("Rich", "do_not_use", [row(1, "Pallets", 999999, "2026-12-01")], { values_fit: 5, delivery_speed: 5, communication: 5 });
  var plain = ent("Plain", "dormant", [row(2, "Pallets", null, null)]);
  assert.deepStrictEqual(names(O.sortEntities([rich, plain], palletCtx, {
    products: [{ vendor_id: 1, preferred: true, category: "Pallets" }]
  })), ["Plain", "Rich"]);

  var catalog = [{ id: 10, category_id: 3, category: "Pallets" }, { id: 11, category_id: 9, category: "Tape" }];
  var products = [
    { vendor_id: 1, preferred: true, category: null, product_id: 10 },
    { vendor_id: 2, preferred: true, category: "Pallets" },
    { vendor_id: 3, preferred: "false", category: "Pallets" },
    { vendor_id: 4, preferred: true, category: "Tape", product_id: 11 },
    { vendor_id: 15, preferred: true, category: "Pallets" }
  ];
  var scored = [
    ent("Linked", "active", [row(1, "Pallets", null, null)]),
    ent("Pref", "active", [row(2, "Pallets", null, null)]),
    ent("UtilHigh", "active", [row(3, "Pallets", 10, "2020-01-01")], { values_fit: "5", delivery_speed: 5, communication: 5 }),
    ent("UtilLow", "active", [row(4, "Pallets", 50, "2026-12-01")], { values_fit: 4, delivery_speed: 4, communication: 4 }),
    ent("Watch", "active", [row(5, "Pallets", 5000, "2026-06-01")], { values_fit: 5, delivery_speed: 5, communication: 3 }),
    ent("TieUtil", "active", [row(6, "Pallets", 1, "2026-01-01")], { values_fit: 5, delivery_speed: 5, communication: 4 }),
    ent("Replace", "active", [row(7, "Pallets", 1, "2026-08-01")], { values_fit: 2, delivery_speed: 2, communication: 2 }),
    ent("Partial", "active", [row(8, "Pallets", 9000, "2026-12-01")], { values_fit: 5, delivery_speed: 5, communication: null }),
    ent("Volume", "active", [row(9, "Pallets", 8000, "2026-01-01")]),
    ent("Zero", "active", [row(10, "Pallets", 0, "2026-12-01")]),
    ent("Recent", "active", [row(11, "Pallets", null, "2026-11-01")]),
    ent("Older", "active", [row(12, "Pallets", null, "2024-01-01")]),
    ent("Amy", "active", [row(13, "Pallets", null, null)]),
    ent("Zed", "active", [row(14, "Pallets", null, null), row(99, "Tape", 999999, "2026-12-31")]),
    ent("ApprovedPref", "approved", [row(15, "Pallets", 100000, "2026-12-01")], { values_fit: 5, delivery_speed: 5, communication: 5 })
  ];
  scored[13].rows[0].bills_due = 999999999;
  scored[13].rows[0].last_price = "SECRET-COST";
  var ordered = names(O.sortEntities(scored, palletCtx, { products: products, catalog: catalog }));
  assert.deepStrictEqual(ordered, [
    "Linked", "Pref", "UtilHigh", "TieUtil", "UtilLow", "Watch", "Replace",
    "Partial", "Volume", "Zero", "Recent", "Older", "Amy", "Zed", "ApprovedPref"
  ]);

  var noFlags = scored.filter(function (e) { return e.stage === "active" && e.name !== "Linked" && e.name !== "Pref"; });
  var withoutPref = names(O.sortEntities(noFlags, palletCtx, { products: [], catalog: catalog }));
  assert.deepStrictEqual(withoutPref[0], "UtilHigh");
  assert.ok(withoutPref.indexOf("Volume") > withoutPref.indexOf("Replace"));

  var aliasCtx = O.contextFor("Wood pallets", palletTypes);
  assert.ok(aliasCtx.names.indexOf("pallets") >= 0);
  assert.deepStrictEqual(aliasCtx.typeIds, ["3"]);
  assert.strictEqual(O.productInCategory({ category: "Wood pallets" }, aliasCtx, null), true);
  assert.strictEqual(O.productInCategory({ category: "Tape", product_id: 11 }, palletCtx, catalog[1]), false);
  assert.deepStrictEqual(O.scoreKey(null), { scored: 0, utilize: 0, avg: null });
  assert.strictEqual(O.scoreKey({ values_fit: 4, delivery_speed: 4, communication: 4 }).utilize, 1);
  assert.strictEqual(O.scoreKey({ values_fit: 5, delivery_speed: 5, communication: 3 }).utilize, 0);

  var setterRows = scored.map(function (e) {
    return ent(e.name, e.stage, e.rows.map(function (r) {
      return { id: r.id, category: r.category, volume_amount: null, last_order_date: r.last_order_date, bills_due: null, last_price: null };
    }), e.score);
  });
  var setterOrder = names(O.sortEntities(setterRows, palletCtx, { products: products, catalog: catalog }));
  assert.deepStrictEqual(setterOrder, [
    "Linked", "Pref", "UtilHigh", "TieUtil", "UtilLow", "Watch", "Replace",
    "Partial", "Zero", "Recent", "Volume", "Older", "Amy", "Zed", "ApprovedPref"
  ]);
})();

function columnNames(html, stage) {
  var marker = "data-vm-drop='" + stage + "'";
  var i = html.indexOf(marker);
  if (i < 0) return [];
  var rest = html.slice(i + marker.length);
  var next = rest.indexOf("data-vm-drop='");
  var chunk = next < 0 ? rest : rest.slice(0, next);
  var out = [], re = /<div class='co'>([^<]*)<\/div>/g, m;
  while ((m = re.exec(chunk))) out.push(m[1]);
  return out;
}
function listNames(html) {
  var out = [], re = /<td><b>([^<]*)<\/b>/g, m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}
function modalNames(html) {
  var out = [], re = /data-np-vendor='[^']+'>\s*([^<]+?)\s*<span/g, m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

function harness() {
  function El(tag) {
    this.tagName = tag || "div";
    this._id = "";
    this.hidden = false;
    this.className = "";
    this.value = "";
    this.selectionStart = null;
    this.dataset = {};
    this.style = {};
    this.children = [];
    this.listeners = {};
    this._html = "";
    this._text = "";
    this._bucket = "";
    var self = this;
    this.classList = {
      add: function (c) { self.className += " " + c; },
      remove: function () {},
      toggle: function () {},
      contains: function () { return false; }
    };
  }
  El.prototype.addEventListener = function (type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); };
  El.prototype.dispatchEvent = function (ev) { (this.listeners[ev.type] || []).forEach(function (fn) { fn(ev); }); };
  El.prototype.setAttribute = function (k, v) { if (k === "id") this.id = v; };
  El.prototype.focus = function () {};
  El.prototype.setSelectionRange = function () {};
  El.prototype.scrollIntoView = function () {};
  El.prototype.appendChild = function (child) { this.children.push(child); return child; };
  El.prototype.remove = function () {};
  var ids = {};
  var buckets = { view: {}, modal: {} };
  Object.defineProperty(El.prototype, "id", {
    get: function () { return this._id; },
    set: function (v) {
      if (this._id && ids[this._id] === this) delete ids[this._id];
      this._id = v || "";
      if (this._id) ids[this._id] = this;
    }
  });
  function dropBucket(name) {
    Object.keys(buckets[name]).forEach(function (id) { if (ids[id] === buckets[name][id]) delete ids[id]; });
    buckets[name] = {};
  }
  function scrape(bucket, html) {
    dropBucket(bucket);
    var re = /id=['"]([^'"]+)['"]/g, m;
    while ((m = re.exec(html))) {
      var el = new El("div");
      el.id = m[1];
      buckets[bucket][m[1]] = el;
    }
    var selRe = /<select\b[^>]*id=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/select>/gi, sm;
    while ((sm = selRe.exec(html))) {
      var el = buckets[bucket][sm[1]];
      if (!el) continue;
      var optRe = /<option\b([^>]*)>([\s\S]*?)<\/option>/gi, om, chosen = "";
      while ((om = optRe.exec(sm[2]))) {
        if (!/selected/.test(om[1])) continue;
        var vm = /value=['"]([^'"]*)['"]/.exec(om[1]);
        chosen = vm ? vm[1] : om[2].replace(/<[^>]+>/g, "").trim();
      }
      el.value = chosen;
    }
  }
  Object.defineProperty(El.prototype, "innerHTML", {
    get: function () { return this._html; },
    set: function (html) {
      this._html = String(html);
      if (this._bucket) scrape(this._bucket, this._html);
    }
  });
  Object.defineProperty(El.prototype, "textContent", {
    get: function () { return this._text; },
    set: function (v) { this._text = String(v); }
  });

  var view = new El("div");
  view._bucket = "view";
  view.id = "view";
  var modal = new El("div");
  modal._bucket = "modal";
  var docListeners = {};
  var document = {
    head: new El("head"),
    body: new El("body"),
    documentElement: new El("html"),
    createElement: function (tag) { return new El(tag); },
    getElementById: function (id) {
      if (id === "view") return view;
      return ids[id] || null;
    },
    addEventListener: function (type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
    querySelector: function (sel) { return sel.charAt(0) === "#" ? document.getElementById(sel.slice(1)) : null; },
    querySelectorAll: function () { return []; }
  };
  return { document: document, view: view, modal: modal, listeners: docListeners };
}

var ACTIVE = ["Linked", "Pref", "UtilHigh", "UtilLow", "Watch", "Replace", "Volume", "Recent", "Older", "Amy", "Mid", "Zed"];
var FULL_LIST = ACTIVE.concat(["ApprovedPref", "Prospect", "Nope"]);
var SETTER_ACTIVE = ["Linked", "Pref", "UtilHigh", "UtilLow", "Watch", "Replace", "Recent", "Volume", "Older", "Amy", "Mid", "Zed"];
var ALPHA = ["Amy", "ApprovedPref", "Linked", "Mid", "Nope", "Older", "Pref", "Prospect", "Recent", "Replace", "UtilHigh", "UtilLow", "Volume", "Watch", "Zed"];

function fixture() {
  function vendor(id, companyId, supplier, category, stage, volume, date) {
    return {
      id: id, company_id: companyId, supplier: supplier, category: category, stage: stage,
      volume_amount: volume, last_order_date: date, last_price: supplier === "Zed" ? "SECRET-COST" : null, active: stage === "active"
    };
  }
  var rows = [
    vendor(20, 1, "Linked", "Pallets", "active", null, null),
    vendor(1, 2, "Pref", "Pallets", "active", null, null),
    vendor(2, 3, "UtilHigh", "Pallets", "active", 10, "2020-01-01"),
    vendor(3, 4, "UtilLow", "Pallets", "active", 50, "2026-01-01"),
    vendor(4, 5, "Watch", "Pallets", "active", 5000, "2026-06-01"),
    vendor(5, 6, "Replace", "Pallets", "active", 1, "2026-08-01"),
    vendor(6, 7, "Volume", "Pallets", "active", 8000, "2026-01-01"),
    vendor(7, 8, "Recent", "Pallets", "active", null, "2026-11-01"),
    vendor(8, 9, "Older", "Pallets", "active", null, "2024-01-01"),
    vendor(9, 10, "Amy", "Pallets", "active", null, null),
    vendor(10, 11, "Zed", "Pallets", "active", null, null),
    vendor(12, 12, "ApprovedPref", "Pallets", "approved", 100000, "2026-12-01"),
    vendor(13, 13, "Mid", "Pallets", "active", null, null),
    vendor(14, 13, "Mid", "Tape", "active", 999999, "2026-12-01"),
    vendor(15, 14, "Prospect", "Pallets", "prospect", null, null),
    vendor(16, 15, "Nope", "Pallets", "do_not_use", 500000, "2026-12-01")
  ];
  var seen = {}, summary = [];
  rows.forEach(function (r) {
    if (seen[r.company_id]) return;
    seen[r.company_id] = 1;
    summary.push({
      company_id: r.company_id, vendor: r.supplier,
      last_order_date: r.supplier === "Zed" ? "2026-12-31" : "2020-01-01",
      spend: null, gross_profit: null, bills_due: 424242, contacts: 0
    });
  });
  return {
    crm_vendors_visible: rows,
    crm_v_vendor_summary: summary,
    crm_vendor_products_visible: [
      { id: 1, vendor_id: 20, preferred: true, category: null, product_id: 10 },
      { id: 2, vendor_id: 1, preferred: true, category: "Pallets", product_id: null },
      { id: 3, vendor_id: 14, preferred: true, category: "Tape", product_id: 11 },
      { id: 4, vendor_id: 12, preferred: true, category: "Pallets", product_id: 10 }
    ],
    crm_vendor_scores: [
      { id: 1, vendor_id: 2, values_fit: 5, delivery_speed: 5, communication: 5, rated_at: "2026-02-01T00:00:00Z" },
      { id: 2, vendor_id: 3, values_fit: 4, delivery_speed: 4, communication: 4, rated_at: "2026-02-01T00:00:00Z" },
      { id: 3, vendor_id: 4, values_fit: 5, delivery_speed: 5, communication: 5, rated_at: "2026-01-01T00:00:00Z" },
      { id: 4, vendor_id: 4, values_fit: 5, delivery_speed: 5, communication: 3, rated_at: "2026-06-01T00:00:00Z" },
      { id: 5, vendor_id: 5, values_fit: 2, delivery_speed: 2, communication: 2, rated_at: "2026-03-01T00:00:00Z" },
      { id: 6, vendor_id: 12, values_fit: 5, delivery_speed: 5, communication: 5, rated_at: "2026-04-01T00:00:00Z" }
    ],
    crm_products: [
      { id: 10, name: "48x40 pallet", category_id: 3, category: "Pallets" },
      { id: 11, name: "carton tape", category_id: 4, category: "Tape" }
    ],
    crm_product_categories: [
      { id: 3, name: "Pallets", crm_category: "Pallets", aliases: ["Wood pallets"], active: true },
      { id: 4, name: "Tape", crm_category: "Tape", aliases: ["Packing tape"], active: true }
    ],
    crm_vendor_portal_settings: []
  };
}

async function page() {
  var pageHtml = fs.readFileSync(path.join(__dirname, "..", "vendors.html"), "utf8");
  var orderAt = pageHtml.indexOf("js/crm-vendor-order.js");
  var vendorsAt = pageHtml.indexOf("js/crm-vendors.js");
  assert.ok(orderAt > 0 && orderAt < vendorsAt, "order script loads before the vendor page");
  assert.ok(pageHtml.indexOf('id="view"') > 0);
  assert.ok(pageHtml.indexOf('id="authGate"') > 0);
  var docText = fs.readFileSync(path.join(__dirname, "..", "docs", "vendor-category-order.md"), "utf8");
  assert.ok(docText.indexOf("Top vendors first") >= 0);
  assert.ok(docText.indexOf("Do not use") >= 0);
  assert.ok(docText.indexOf("crm_vendor_scores") >= 0);
  assert.ok(docText.indexOf("Staff only") >= 0);
  var app = fs.readFileSync(path.join(__dirname, "..", "js", "crm-app.js"), "utf8");
  assert.ok(app.indexOf("id='training-vendor-order'") > 0);

  var ui = harness();
  global.window = global;
  global.document = ui.document;
  global.CRMVendorOrder = O;
  var roleName = "full";
  var errors = [];
  var origError = console.error;
  console.error = function () { errors.push(Array.prototype.join.call(arguments, " ")); origError.apply(console, arguments); };
  global.CRMCommissions = { role: function () { return roleName; } };
  global.CRMHooks = {
    toast: function () {},
    openDrawer: function () {},
    closeDrawer: function () {},
    openModal: function (html) { ui.modal.innerHTML = html; },
    closeModal: function () {},
    meName: function () { return "Rich"; },
    companies: function () { return []; },
    setView: function () {}
  };
  var tables = fixture();
  function chain(rows) {
    var b = {
      select: function () { return b; },
      order: function () { return b; },
      eq: function () { return b; },
      in: function () { return b; },
      limit: function () { return b; },
      then: function (ok, err) { return Promise.resolve({ data: rows, error: null }).then(ok, err); }
    };
    return b;
  }
  global.CRMDB = { db: { from: function (name) { return chain(tables[name] || []); } }, onError: function () {} };
  require("./crm-vendors.js");

  function fire(id, type, value) {
    var el = document.getElementById(id);
    assert.ok(el, "missing #" + id);
    if (value != null) el.value = value;
    (el.listeners[type] || []).forEach(function (fn) { fn({ type: type, target: el }); });
  }
  function click(dataset) {
    var el = {
      dataset: dataset,
      closest: function (sel) {
        if (sel === "[data-tour]" && dataset.tour) return el;
        if (sel === "[data-vm]" && dataset.vm) return el;
        return null;
      }
    };
    (ui.listeners.click || []).forEach(function (fn) { fn({ target: el, preventDefault: function () {} }); });
  }
  function html() { return ui.view.innerHTML; }
  function clean(text) {
    ["8000", "999999", "424242", "100000", "500000", "SECRET-COST"].forEach(function (secret) {
      assert.ok(text.indexOf(secret) < 0, "surfaced " + secret);
    });
  }

  await CRMVendors.load();
  CRMVendors.render();
  assert.ok(html().indexOf("Vendors") >= 0);
  assert.ok(html().indexOf("Top vendors first") >= 0);
  assert.ok(html().indexOf("vmOrderHelp") < 0);
  assert.deepStrictEqual(columnNames(html(), "active").slice(0, 1), ["Zed"]);
  CRMVendors.show("list");
  assert.deepStrictEqual(listNames(html()), ALPHA);
  clean(html());

  CRMVendors.show("board");
  fire("vmCat", "change", "Pallets");
  assert.ok(html().indexOf("id='vmOrderHelp'") >= 0);
  assert.ok(html().indexOf("Top vendors first. Stage order is Buying from") >= 0);
  assert.deepStrictEqual(columnNames(html(), "active"), ACTIVE);
  assert.deepStrictEqual(columnNames(html(), "approved"), ["ApprovedPref"]);
  assert.deepStrictEqual(columnNames(html(), "do_not_use"), ["Nope"]);
  clean(html());

  fire("vmQ", "input", "util");
  assert.deepStrictEqual(columnNames(html(), "active"), ["UtilHigh", "UtilLow"]);
  assert.deepStrictEqual(columnNames(html(), "approved"), []);

  fire("vmQ", "input", "");
  fire("vmCat", "change", "");
  fire("vmQ", "input", "Pallets");
  assert.deepStrictEqual(columnNames(html(), "active"), ACTIVE);
  assert.ok(html().indexOf("vmOrderHelp") >= 0);
  fire("vmQ", "input", "");
  assert.deepStrictEqual(columnNames(html(), "active").slice(0, 1), ["Zed"]);

  fire("vmCat", "change", "Pallets");
  fire("vmQ", "input", "util");
  CRMVendors.show("list");
  assert.deepStrictEqual(listNames(html()), ["UtilHigh", "UtilLow"]);
  fire("vmQ", "input", "");
  assert.deepStrictEqual(listNames(html()), FULL_LIST);
  clean(html());

  CRMVendors.show("catalog");
  fire("vmProdType", "change", "3");
  click({ vm: "prod-show", v: "types" });
  assert.ok(html().indexOf("Top vendors first: Linked, Pref, UtilHigh") >= 0);
  click({ vm: "new-product" });
  var modalHtml = ui.modal.innerHTML;
  var picked = modalNames(document.getElementById("npVendors").innerHTML);
  assert.deepStrictEqual(picked, ACTIVE.concat(["ApprovedPref", "Prospect"]));
  assert.ok(picked.indexOf("Nope") < 0);
  assert.ok(document.getElementById("npVendors").innerHTML.indexOf("Top vendors first") >= 0);
  assert.strictEqual(document.getElementById("npType").value, "3");
  clean(modalHtml);

  CRMVendors.show("training");
  assert.ok(html().indexOf("id='vmOrderTrain'") >= 0);
  assert.ok(html().indexOf("docs/vendor-category-order.md") >= 0);
  assert.ok(html().indexOf("Setters do not see balances or supplier cost") >= 0);
  clean(html());

  CRMVendors.tour();
  for (var step = 0; step < 4; step++) click({ tour: "next" });
  var tour = document.getElementById("tour");
  assert.ok(tour && tour.innerHTML.indexOf("Top vendors first") >= 0);
  assert.ok(tour.innerHTML.indexOf("Do not use") >= 0);

  roleName = "own";
  await CRMVendors.load();
  CRMVendors.show("list");
  assert.deepStrictEqual(listNames(html()), SETTER_ACTIVE.concat(["ApprovedPref", "Prospect", "Nope"]));
  assert.ok(html().indexOf("Bills due") < 0);
  clean(html());
  CRMVendors.show("board");
  assert.deepStrictEqual(columnNames(html(), "active"), SETTER_ACTIVE);
  clean(html());
  assert.deepStrictEqual(errors, []);
  console.error = origError;
}

page().then(function () {
  console.log("crm-vendor-order tests ok");
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
