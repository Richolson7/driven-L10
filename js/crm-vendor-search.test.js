/* Vendor product search includes rows that are not in the catalog and not in purchase history.
   Specs, quote notes, and last price stay off the new result rows. */
var assert = require("assert");

function harness() {
  function El() {
    this._id = "";
    this.value = "";
    this.dataset = {};
    this.style = {};
    this.children = [];
    this.listeners = {};
    this._html = "";
    this._bucket = "";
  }
  El.prototype.addEventListener = function (type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); };
  El.prototype.setAttribute = function (k, v) { if (k === "id") this.id = v; };
  El.prototype.focus = function () {};
  El.prototype.setSelectionRange = function () {};
  El.prototype.appendChild = function (child) { this.children.push(child); return child; };
  var ids = {};
  Object.defineProperty(El.prototype, "id", {
    get: function () { return this._id; },
    set: function (v) {
      if (this._id && ids[this._id] === this) delete ids[this._id];
      this._id = v || "";
      if (this._id) ids[this._id] = this;
    }
  });
  Object.defineProperty(El.prototype, "innerHTML", {
    get: function () { return this._html; },
    set: function (html) {
      this._html = String(html);
      if (this._bucket !== "view") return;
      Object.keys(ids).forEach(function (id) { if (id !== "view") delete ids[id]; });
      var re = /id=['"]([^'"]+)['"]/g, m;
      while ((m = re.exec(this._html))) {
        var el = new El();
        el.id = m[1];
        ids[m[1]] = el;
      }
    }
  });
  var view = new El();
  view._bucket = "view";
  view.id = "view";
  var docListeners = {};
  var document = {
    head: new El(),
    body: new El(),
    documentElement: new El(),
    createElement: function () { return new El(); },
    getElementById: function (id) { return id === "view" ? view : (ids[id] || null); },
    addEventListener: function (type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
    querySelector: function (sel) { return sel.charAt(0) === "#" ? document.getElementById(sel.slice(1)) : null; },
    querySelectorAll: function () { return []; }
  };
  return { document: document, view: view, listeners: docListeners };
}

function fixture() {
  function vendor(id, companyId, supplier, category, stage) {
    return { id: id, company_id: companyId, supplier: supplier, category: category, stage: stage, active: stage === "active" };
  }
  var rows = [
    vendor(1, 1, "Indevco", "Shrink", "active"),
    vendor(5, 5, "Shadow Plastics", "Shrink", "active"),
    vendor(2, 2, "Quality Tape", "Tape", "active"),
    vendor(3, 3, "PPS", "Gaylords & IBC totes", "approved"),
    vendor(4, 4, "Junk Co", "Other", "prospect")
  ];
  return {
    crm_vendors_visible: rows,
    crm_v_vendor_summary: rows.map(function (r) {
      return { company_id: r.company_id, vendor: r.supplier, spend: null, gross_profit: null, bills_due: null, contacts: 0 };
    }),
    crm_v_purchase_history: [{
      item: "stretch film", category: "Stretch", vendor_name: "Quality Tape", vendor_company_id: 2,
      customer_name: "Acme", bought_on: "2026-01-15", unit_cost: 3.5, sell_price: 5,
      source: "order_line", deal_stage: "delivered", qty: 10, unit: "roll"
    }],
    crm_vendor_products_visible: [
      {
        id: 11, vendor_id: 1, product_id: null, category: "Shrink", product: "Clear shrink bundling film",
        moq: "$500 stock order min", lead_time: "2-3 weeks", last_price: "SECRET-PRICE",
        specs: "[from Rich Gmail master list 2026-12-15] 19 x 4200 x 2 mil. Quote 2026-08-18: $4.25 per roll. For: Veritiv (Tom Hanson) for Assemblers. item 0244002. Source: https://mail.google.com/mail/u/0/#all/abc"
      },
      {
        id: 12, vendor_id: 5, product_id: null, category: "Shrink", product: "Clear shrink bundling film",
        moq: "120 rolls", lead_time: "5-6 weeks", last_price: "SECRET-PRICE",
        specs: "[from Rich Gmail master list 2026-12-15] Quote 2026-07-09: $9.99 per roll. For: Veritiv (Tom Hanson) for Assemblers."
      },
      {
        id: 13, vendor_id: 3, product_id: null, category: "Gaylords & IBC totes", product: "Custom gaylord 48x40",
        moq: "120 rolls", lead_time: "3 weeks", last_price: "SECRET-GAYLORD", specs: "5-wall octabin"
      },
      {
        id: 14, vendor_id: 2, product_id: 10, category: "Pallets", product: "48x40 pallet",
        moq: null, lead_time: "1 week", last_price: "SECRET-LINKED", specs: null
      },
      { id: 15, vendor_id: 4, product_id: null, category: "Gaylords & IBC totes", product: "Junk Co", specs: null, moq: null, lead_time: null, last_price: "SECRET-JUNK" }
    ],
    crm_vendor_customers: [{ id: 1, vendor_id: 1, customer_name: "Nelson-Jameson", feeds: "poly bags" }],
    crm_vendor_quotes: [{ id: 1, vendor_id: 1, customer_name: "Veritiv", item: "shrink film", note: "held at $88.00 per roll", note_tone: "risk" }],
    crm_products: [{ id: 10, name: "48x40 pallet", category_id: 3, category: "Pallets", sku: "PAL-48" }],
    crm_product_categories: [
      { id: 3, name: "Pallets", crm_category: "Pallets", aliases: ["Wood pallets"], active: true },
      { id: 8, name: "Shrink", crm_category: "Shrink Products", aliases: ["shrink bundling"], active: true }
    ]
  };
}

var SECRETS = ["SECRET-PRICE", "SECRET-GAYLORD", "SECRET-LINKED", "SECRET-JUNK", "$4.25", "$9.99", "$500 stock order min", "$88.00", "Quote 2026-08-18", "mail.google.com", "5-wall octabin"];

function assertHidden(html, where) {
  SECRETS.forEach(function (secret) {
    assert.ok(html.indexOf(secret) < 0, where + " surfaced " + secret);
  });
}
function vendorSection(html) {
  var i = html.indexOf("id='vmVendorProducts'");
  return i < 0 ? "" : html.slice(i);
}
function listNames(html) {
  var out = [], re = /<td><b>([^<]*)<\/b>/g, m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}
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

async function page() {
  var ui = harness();
  var drawer = "";
  global.window = global;
  global.document = ui.document;
  var roleName = "full";
  global.CRMCommissions = { role: function () { return roleName; } };
  global.CRMHooks = {
    toast: function () {},
    openDrawer: function (html) { drawer = html; },
    closeDrawer: function () {},
    openModal: function () {},
    closeModal: function () {},
    meName: function () { return "Amber"; },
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
        if (sel === "[data-vm]" && dataset.vm) return el;
        return null;
      }
    };
    (ui.listeners.click || []).forEach(function (fn) { fn({ target: el, preventDefault: function () {} }); });
  }
  function html() { return ui.view.innerHTML; }
  function showFind(q) {
    CRMVendors.show("find");
    fire("vmFind", "input", q);
    CRMVendors.show("find");
  }
  function showCatalog(q) {
    CRMVendors.show("catalog");
    fire("vmProdQ", "input", q);
    CRMVendors.show("catalog");
  }

  await CRMVendors.load();

  showFind("");
  assert.ok(html().indexOf("stretch film") >= 0, "empty find keeps purchase history");
  assert.ok(html().indexOf(">Cost<") >= 0, "full role still sees history cost");
  assert.ok(html().indexOf("$3.50") >= 0);
  assert.ok(html().indexOf("Clear shrink bundling film") >= 0);
  assert.ok(html().indexOf("Custom gaylord 48x40") >= 0);
  assert.ok(html().indexOf("Junk Co") < 0, "placeholder product rows stay out of find");
  assertHidden(vendorSection(html()), "empty find vendor products");
  assert.ok(vendorSection(html()).indexOf(">Cost<") < 0);
  assert.ok(vendorSection(html()).indexOf("Last price") < 0);
  assert.ok(vendorSection(html()).indexOf("$3.50") < 0, "history cost is not copied onto vendor products");

  showFind("shrink bundling");
  var found = vendorSection(html());
  assert.ok(html().indexOf("stretch film") < 0, "history stays filtered");
  assert.ok(html().indexOf("No order or quote lines match") >= 0);
  assert.ok(found.indexOf("Clear shrink bundling film") >= 0);
  assert.ok(found.indexOf("Indevco") >= 0);
  assert.ok(found.indexOf("Shadow Plastics") >= 0);
  assert.ok(found.indexOf("2-3 weeks") >= 0);
  assert.ok(found.indexOf("5-6 weeks") >= 0);
  assert.ok(found.indexOf("120 rolls") >= 0);
  assert.ok(found.indexOf("Veritiv (Tom Hanson) for Assemblers") >= 0);
  assert.ok(found.indexOf("data-vm='open-products'") >= 0);
  assert.ok(found.indexOf("Custom gaylord") < 0);
  assertHidden(html(), "shrink bundling find");

  showFind("0244002");
  assert.ok(vendorSection(html()).indexOf("Indevco") >= 0, "specs are searchable");
  assert.ok(vendorSection(html()).indexOf("Shadow Plastics") < 0);
  assertHidden(html(), "specs token find");

  showFind("Nelson-Jameson");
  assert.ok(vendorSection(html()).indexOf("Indevco") >= 0);
  assert.ok(vendorSection(html()).indexOf("Nelson-Jameson") >= 0);
  assert.ok(vendorSection(html()).indexOf("Shadow Plastics") < 0);
  assertHidden(html(), "customer find");

  showFind("gaylord");
  assert.ok(vendorSection(html()).indexOf("Custom gaylord 48x40") >= 0);
  assert.ok(vendorSection(html()).indexOf("PPS") >= 0);
  assert.ok(vendorSection(html()).indexOf("120 rolls") >= 0);
  assert.ok(vendorSection(html()).indexOf("3 weeks") >= 0);
  assert.ok(html().indexOf("Junk Co") < 0);
  assertHidden(html(), "gaylord find");

  tables.crm_v_purchase_history = [];
  await CRMVendors.load();
  showFind("gaylord");
  assert.ok(html().indexOf("No order or quote lines on file yet. Matching products listed on vendors are below.") >= 0);
  assert.ok(vendorSection(html()).indexOf("Custom gaylord 48x40") >= 0);
  assertHidden(html(), "empty history find");
  tables.crm_v_purchase_history = fixture().crm_v_purchase_history;
  await CRMVendors.load();

  showCatalog("shrink bundling");
  assert.ok(html().indexOf("48x40 pallet") < 0);
  assert.ok(vendorSection(html()).indexOf("Clear shrink bundling film") >= 0);
  assert.ok(html().indexOf("Best vendor price") < 0, "vendor-only results do not add a price column");
  assertHidden(html(), "catalog shrink search");

  showCatalog("48x40");
  assert.ok(html().indexOf("data-vm='product' data-id='10'") >= 0, "catalog row stays");
  assert.ok(html().indexOf("Best vendor price") >= 0, "catalog cost column stays for full role");
  assert.ok(vendorSection(html()).indexOf("Custom gaylord 48x40") >= 0);
  assert.ok(vendorSection(html()).indexOf("<b>48x40 pallet</b>") < 0, "linked catalog product is not listed twice");
  assert.ok(vendorSection(html()).indexOf("Best vendor price") < 0);
  assert.ok(vendorSection(html()).indexOf("Last price") < 0);
  assertHidden(vendorSection(html()), "catalog vendor products");

  CRMVendors.show("catalog");
  fire("vmProdQ", "input", "");
  fire("vmProdType", "change", "8");
  assert.ok(html().indexOf("Clear shrink bundling film") >= 0);
  assert.ok(html().indexOf("Custom gaylord") < 0);
  assert.ok(html().indexOf("48x40 pallet") < 0);
  assertHidden(html(), "shrink type filter");

  CRMVendors.show("list");
  fire("vmQ", "input", "bundling");
  assert.deepStrictEqual(listNames(html()), ["Indevco", "Shadow Plastics"]);
  assert.ok(html().indexOf("Clear shrink bundling film") >= 0);
  assertHidden(html(), "vendor list product search");

  fire("vmQ", "input", "Nelson-Jameson");
  assert.deepStrictEqual(listNames(html()), ["Indevco"]);
  assertHidden(html(), "vendor list customer search");

  fire("vmQ", "input", "Quality Tape");
  assert.deepStrictEqual(listNames(html()), ["Quality Tape"]);

  fire("vmQ", "input", "gaylord");
  assert.deepStrictEqual(listNames(html()), ["PPS"]);

  CRMVendors.show("board");
  fire("vmQ", "input", "bundling");
  assert.deepStrictEqual(columnNames(html(), "active"), ["Indevco", "Shadow Plastics"]);
  assert.ok(html().indexOf("Clear shrink bundling film") >= 0);
  assertHidden(html(), "board product search");

  showFind("shrink bundling");
  drawer = "";
  click({ vm: "open-products", k: "c1" });
  assert.ok(drawer.indexOf("Clear shrink bundling film") >= 0);
  assert.ok(drawer.indexOf(">Last price<") >= 0, "existing vendor table still shows last price to full role");
  assert.ok(drawer.indexOf("SECRET-PRICE") >= 0);
  assertHidden(html(), "search stays hidden after opening the vendor");

  roleName = "own";
  await CRMVendors.load();
  showFind("stretch film");
  assert.ok(html().indexOf("stretch film") >= 0);
  assert.ok(html().indexOf(">Cost<") < 0, "setter still does not see history cost");
  assert.ok(html().indexOf("$3.50") < 0);
  assert.ok(html().indexOf("$5.00") >= 0, "sell price stays visible");

  showFind("shrink bundling");
  assert.ok(vendorSection(html()).indexOf("Clear shrink bundling film") >= 0);
  assert.ok(vendorSection(html()).indexOf("Veritiv (Tom Hanson) for Assemblers") >= 0);
  assert.ok(html().indexOf(">Cost<") < 0);
  assert.ok(html().indexOf("Last price") < 0);
  assert.ok(html().indexOf("Best vendor price") < 0);
  assertHidden(html(), "setter shrink find");

  CRMVendors.show("catalog");
  fire("vmProdType", "change", "");
  showCatalog("48x40");
  assert.ok(html().indexOf("data-vm='product' data-id='10'") >= 0);
  assert.ok(html().indexOf("Best vendor price") < 0);
  assert.ok(vendorSection(html()).indexOf("Custom gaylord 48x40") >= 0);
  assertHidden(html(), "setter catalog search");

  drawer = "";
  click({ vm: "open-products", k: "c1" });
  assert.ok(drawer.indexOf("Clear shrink bundling film") >= 0);
  assert.ok(drawer.indexOf(">Last price<") < 0, "setter still does not see last price on the vendor");
  assert.ok(drawer.indexOf("SECRET-PRICE") < 0);
  assertHidden(html(), "setter search after open");
}

page().then(function () {
  console.log("crm-vendor-search tests ok");
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
