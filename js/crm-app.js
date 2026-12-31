/* Driven CRM screens.
   Landon: the look is in crm.html. This file loads and saves one row at a time.
   Quote print/PDF and the quote → deal map live in crm-quote.js.
   Sections: state, load, prefs, automations, quotes, views, events, boot. */
(function () {
  "use strict";
  if (!window.CRMDB || !window.CRMQuote || !window.CRMOrders || !window.CRMOpsFields) return;

  var Q = window.CRMQuote;
  var Orders = window.CRMOrders;
  var Ops = window.CRMOpsFields;
  var T = new Date(); T.setHours(0, 0, 0, 0);
  function iso(x) { x = new Date(x); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
  var TODAY = iso(T);
  function addDays(s, n) { var x = new Date(String(s).slice(0, 10) + "T00:00:00"); x.setDate(x.getDate() + n); return iso(x); }
  function between(a, b) { return Math.round((new Date(String(b).slice(0, 10) + "T00:00:00") - new Date(String(a).slice(0, 10) + "T00:00:00")) / 864e5); }
  function day(s) { if (!s) return null; var t = String(s); return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s) { return document.querySelector(s); }
  function money(v) { var n = +v; if (!n) return "$0"; return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }); }
  function unit(v) { if (v == null || v === "") return ""; var n = +v; return "$" + (n < 10 ? n.toFixed(n < 1 ? 3 : 2) : n.toFixed(2)); }
  function shortDate(s) { return s ? new Date(String(s).slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function empty(v) { return v == null || v === ""; }

  var SETUP_ITEMS = [
    { key: "packet", label: "Setup packet sent" },
    { key: "customer_form", label: "New customer form signed and returned", doc: 1 },
    { key: "w9", label: "Customer W-9 received", doc: 1 },
    { key: "tax_exempt", label: "Tax exempt certificate, if they have one", doc: 1 },
    { key: "refs", label: "Bank and trade references checked" },
    { key: "credit_limit", label: "Credit limit set" },
    { key: "qb", label: "Set up in QuickBooks" },
    { key: "ship", label: "Ship-to address added", auto: "ship" },
    { key: "ap", label: "Accounting contact added", auto: "ap" }
  ];
  var VENDOR_ITEMS = [
    { key: "packet", label: "Vendor packet sent" },
    { key: "vendor_form", label: "New vendor form returned", doc: 1 },
    { key: "w9", label: "Vendor W-9 received", doc: 1 },
    { key: "nda", label: "NDA signed", doc: 1 },
    { key: "food_safety", label: "Food safety certificate, if they have one", doc: 1 },
    { key: "terms", label: "Invoice and freight terms agreed" },
    { key: "bank_verified", label: "Bank info verified by phone" },
    { key: "qb", label: "Set up in QuickBooks" },
    { key: "ap", label: "Accounting contact added", auto: "ap" }
  ];
  // Names are the object keys under customer/ and vendor/ in the private crm-forms bucket.
  // The vendor NDA is a .docx. Do not rewrite these extensions.
  var PACKET = {
    template: ["NEW CUSTOMER FORM.pdf", "Driven Solutions W-9.pdf", "Driven INFO for Customers.pdf"],
    vtemplate: ["Driven New Vendor Form.pdf", "Driven Solutions W-9.pdf", "Driven S-211 WI exemption certificate.pdf", "Unilateral NDA.docx", "Driven INFO for Vendors.pdf"]
  };
  var PENDING_RULES = [
    { name: "New customer setup", trigger: "new_customer", notify: "operations", msg: "New customer: start setup for {company}. Send the setup packet and collect the signed new customer form and their W-9." },
    { name: "Setup still incomplete", trigger: "setup_stale", notify: "operations", days: [3, 7, 14], msg: "{company} setup is still missing: {missing}" },
    { name: "New vendor setup", trigger: "new_vendor", notify: "accounting", msg: "New vendor: {company}. Send the vendor packet and collect the new vendor form, W-9 and signed NDA." },
    { name: "Vendor ready for QuickBooks", trigger: "vendor_ready", notify: "accounting", msg: "{company} sent back their vendor form and W-9. Verify their bank info by phone, then set them up in QuickBooks." }
  ];
  var DEAL_FIELDS = [
    { k: "company_id", l: "Customer", t: "company", g: "Quote" },
    { k: "ship_to_id", l: "Ship-to", t: "shipto", g: "Quote" },
    { k: "description", l: "Brief description", t: "text", g: "Quote", wide: 1 },
    { k: "sales_rep", l: "Sales rep", t: "rep", g: "Quote" },
    { k: "quote_sent_date", l: "Quote sent date", t: "date", g: "Quote" },
    { k: "vendor_id", l: "Vendor", t: "vendor", g: "Vendor" },
    { k: "freight", l: "Freight", t: "number", g: "Vendor" },
    { k: "customer_po_number", l: "Customer PO #", t: "text", g: "Order" },
    { k: "vendor_po_number", l: "Vendor INV #", t: "text", g: "Order" },
    { k: "bill_url", l: "Bill link", t: "text", g: "Order" },
    { k: "customer_po_url", l: "Driven INV #", t: "text", g: "Order" },
    { k: "driven_po_url", l: "Driven PO #", t: "text", g: "Order" },
    { k: "est_ship_date", l: "Estimated ship date", t: "date", g: "Order" },
    { k: "est_delivery_date", l: "Estimated delivery date", t: "date", g: "Order" },
    { k: "delivery_method", l: "Delivery", t: "delivery", g: "Order" },
    { k: "invoice_sent_date", l: "Invoice sent date", t: "date", g: "Billing" },
    { k: "paid_date", l: "Paid date", t: "date", g: "Billing" },
    { k: "notes", l: "Notes", t: "area", g: "Notes", wide: 1 }
  ];
  var DATE_KEYS = { quote_sent_date: 1, est_ship_date: 1, est_delivery_date: 1, invoice_sent_date: 1, paid_date: 1 };
  var NUM_KEYS = { price_per_unit: 1, quantity: 1, vendor_price_per_unit: 1, vendor_quantity: 1, freight: 1, ship_to_id: 1, vendor_id: 1, company_id: 1 };

  var editingContactId = null;
  var S = { theme: "dark", view: "open-quotes", calcReturn: "", meId: null, authEmail: "", authLocked: false, entered: false, stages: [], team: [], rules: [], fields: [], companies: [], contacts: [], shipTos: [], deals: [], tasks: [], activity: [], stepRows: [], targets: [], outreach: [], products: [], messages: [], sequenceNote: "", targetsNote: "", quotesNote: "", linesNote: "", productsNote: "", messagesNote: "", feedback: "" };
  function rememberCalcReturn(fromView) {
    if (!fromView || fromView === "calculator") return;
    S.calcReturn = fromView;
    var href = fromView === "pipeline" ? "crm.html" : "crm.html?view=" + encodeURIComponent(fromView);
    try { sessionStorage.setItem("driven-calc-return", href); } catch (e) {}
  }
  function calcBackHref() {
    var from = "";
    try { from = new URLSearchParams(location.search).get("from") || ""; } catch (e) {}
    if (from === "vendors" || S.calcReturn === "vendors") return "vendors.html";
    if (S.calcReturn && S.calcReturn !== "pipeline" && S.calcReturn !== "calculator") return "crm.html?view=" + encodeURIComponent(S.calcReturn);
    try {
      var stored = sessionStorage.getItem("driven-calc-return") || "";
      if (stored === "vendors.html") return stored;
      if (/^crm\.html(\?view=[\w-]+)?$/.test(stored)) return stored;
    } catch (e2) {}
    return "crm.html";
  }
  var sessionGen = 0;
  var admitEmail = "";
  var gateHold = false;
  var F = emptyFilter();
  var board = { zones: {}, stages: {} };
  var presets = [];
  var defaultFilter = null;
  var prefsMode = "unknown";
  var prefsWarned = false;
  var quotesApi = false;
  var linesApi = false;
  var productsApi = false;
  var messagesApi = false;
  var orderF = { q: "", customer: "", rep: "", category: "", vendor: "", scope: "open", sort: "lineDate", dir: 1 };
  var coQ = "";
  var coFilter = "all";
  var taskWho = null;
  var todayQ = "";
  var todayWho = null;
  var todayBusy = false;
  var todayPick = {};
  var followPick = {};
  var calMonth = null;
  var openSeq = {};
  var busy = false;

  function emptyFilter() { return { q: "", rep: "", stage: "", shipFrom: "", shipTo: "", showLost: false }; }
  function toast(msg, kind) {
    var t = document.createElement("div");
    t.className = "toast" + (kind ? " " + kind : "");
    t.textContent = msg;
    $("#toasts").appendChild(t);
    setTimeout(function () { t.remove(); }, kind === "bad" ? 7000 : 3600);
  }
  function setSaveState(text, kind) {
    var el = $("#saveState");
    if (!el) return;
    el.textContent = text;
    el.className = "save-state" + (kind ? " " + kind : "");
  }
  CRMDB.onError(function (text) { setSaveState(text, "bad"); toast(text, "bad"); });
  CRMDB.onOk(function (what) { setSaveState("Saved " + what, "ok"); });

  function co(id) { return S.companies.find(function (c) { return c.id === +id; }); }
  function dealById(id) { return S.deals.find(function (d) { return d.id === +id; }); }
  function SI(k) { return S.stages.findIndex(function (s) { return s.key === k; }); }
  function WON() { var i = SI("customer_po"); return i < 0 ? 2 : i; }
  function stageName(k) { var s = S.stages.find(function (x) { return x.key === k; }); return s ? s.name : (k || ""); }
  function ensureRejectedStage() {
    if (!S.stages.length) return;
    if (S.stages.some(function (s) { return s.key === "quote_rejected" || /reject|expired/i.test(s.name || ""); })) return;
    var stage = { id: null, key: "quote_rejected", name: "Expired / Rejected", position: 2.5, team: "sales", req: [], active: true, local: true };
    var i = SI("quote_sent");
    if (i >= 0) S.stages.splice(i + 1, 0, stage);
    else {
      var won = SI("customer_po");
      if (won >= 0) S.stages.splice(won, 0, stage);
      else S.stages.push(stage);
    }
  }
  function rejectedStageKey() {
    var s = S.stages.find(function (x) { return x.key === "quote_rejected" || /reject|expired/i.test(x.name || ""); });
    return s ? s.key : "quote_rejected";
  }
  function rejectedStage() { return S.stages.find(function (s) { return s.key === rejectedStageKey(); }) || null; }
  function countedOnHost(d) {
    if (!d || !d.on_quote || d.status === "lost") return false;
    var host = dealById(d.on_quote);
    if (!host || host.status === "lost" || host.stage === rejectedStageKey()) return false;
    var lines = host.quote && host.quote.lines;
    return !!(lines && lines.some(function (l) { return +l.source_deal_id === +d.id; }));
  }
  /* A to Z, ignoring case, with 2 before 10. */
  function cmpName(a, b) {
    return String(a == null ? "" : a).localeCompare(String(b == null ? "" : b), undefined, { numeric: true, sensitivity: "base" });
  }
  function sortedBy(list, label) {
    return (list || []).slice().sort(function (a, b) {
      var left = typeof label === "function" ? label(a) : a[label];
      var right = typeof label === "function" ? label(b) : b[label];
      return cmpName(left, right);
    });
  }
  function cmpDeal(a, b) {
    var byCompany = cmpName((co(a.company_id) || {}).name || "", (co(b.company_id) || {}).name || "");
    return byCompany || cmpName(a.description || "", b.description || "");
  }
  function sortedNames(list) { return (list || []).slice().sort(cmpName); }
  function reps() { return sortedNames(S.team.filter(function (t) { return t.team === "sales" && t.active !== false; }).map(function (t) { return t.name; })); }
  function repOptions() {
    var names = reps().filter(function (n) { return n !== "Brady"; });
    if (names.indexOf("House") < 0) names.push("House");
    return names.sort(cmpName);
  }
  function repChoices(selected) {
    var names = repOptions().slice();
    if (selected && names.indexOf(selected) < 0) names.push(selected);
    return names.sort(cmpName);
  }
  function salesRepNames() {
    return reps().filter(function (n) { return n !== "Brady"; });
  }
  function teamByName() { return sortedBy(S.team, "name"); }
  function customersByName() { return sortedBy(S.companies.filter(function (c) { return c.kind !== "vendor" && !c.archived_at; }), "name"); }
  function vendorsByName() { return sortedBy(S.companies.filter(function (c) { return c.kind === "vendor" && !c.archived_at; }), "name"); }
  function withSelectedCompany(list, selected) {
    if (selected == null || selected === "") return list;
    if (list.some(function (c) { return String(c.id) === String(selected); })) return list;
    var found = co(selected);
    if (!found) return list;
    return sortedBy(list.concat([Object.assign({}, found, { archived_at: null })]), "name");
  }
  function categoryOptions(selected) {
    return sortedNames(Orders.CATEGORIES).map(function (c) { return "<option" + (selected === c ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("");
  }
  function isWon(d) { return d.status !== "lost" && SI(d.stage) >= WON(); }
  function qOf(d) { return d && d.quote && !d.quote.archived ? d.quote : null; }
  function canArchive() { return !!(window.CRMCommissions && CRMCommissions.role() === "full"); }
  function companyPick(opts) {
    opts = opts || {};
    var list = withSelectedCompany(opts.vendors ? vendorsByName() : customersByName(), opts.selected);
    if (window.CRMCustomerPick) return CRMCustomerPick.field({ id: opts.id || "", attr: opts.attr || "", list: list, selected: opts.selected, vendors: !!opts.vendors, placeholder: opts.placeholder || (opts.vendors ? "Search vendors" : "Search customers") });
    return "<select " + (opts.id ? "id='" + opts.id + "' " : "") + (opts.attr || "") + "><option value=''>Choose…</option>" + list.map(function (c) { return "<option value='" + c.id + "'" + (String(opts.selected) === String(c.id) ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select>";
  }
  function vendorChoice(attr, list, v, target) {
    var html = "<select " + attr + "><option value=''>Choose…</option>" + (list || []).map(function (o) {
      return "<option value='" + o.id + "'" + (+v === o.id ? " selected" : "") + ">" + esc(o.name) + "</option>";
    }).join("") + "</select>";
    return "<div class='vendor-field'>" + html + "<button type='button' class='linkbtn' data-act='add-vendor' data-vendor-target='" + esc(target) + "'>Add New Vendor</button></div>";
  }
  var LINE_KEYS = { price_per_unit: 1, quantity: 1, vendor_price_per_unit: 1, vendor_quantity: 1, vendor_id: 1, description: 1 };
  function linesOf(d) { return CRMLines.linesOf(d); }
  function dealMath(d) { return CRMLines.dealTotals(linesOf(d), d && d.freight); }
  function val(d) { return dealMath(d).value; }
  function cost(d) { return dealMath(d).cost; }
  function margin(d) { return dealMath(d).marginPct; }
  function mgClass(m) { return m == null ? "" : m >= 0.25 ? "mg-good" : m >= 0.15 ? "mg-mid" : "mg-bad"; }
  function pct(m) { return m == null ? "" : Math.round(m * 100) + "%"; }
  function FL(k) {
    var labels = { price_per_unit: "Unit sell", quantity: "Quantity", vendor_price_per_unit: "Unit cost", vendor_quantity: "Quantity" };
    if (labels[k]) return labels[k];
    var f = DEAL_FIELDS.find(function (x) { return x.k === k; });
    return f ? f.l : k;
  }
  function me() { return S.team.find(function (t) { return t.id === +S.meId; }) || S.team[0] || { id: 0, name: "Rich" }; }
  function meName() { return me().name || "Rich"; }

  function userCustom(raw) {
    var user = {};
    var bag = raw && typeof raw === "object" ? raw : {};
    Object.keys(bag).forEach(function (k) { if (k.charAt(0) !== "_") user[k] = bag[k]; });
    return user;
  }
  function mapCompany(row) {
    var c = row.custom || {};
    return { id: row.id, name: row.name || "", kind: row.kind || "prospect", list: row.list || "potential", owner: row.owner || "", billing: row.billing_address || "", status: row.status_note || "", notes: row.notes || "", last: day(row.last_contact_at), custom: userCustom(c), setup: c._setup || {}, setup_started: c._setup_started || null, qb_id: c._qb_id || "", alert_amber: !!c._alert_amber, ready_for_qb: !!c._ready_qb, docs: c._docs || [], textOk: c._text_ok || {}, enrollments: c._enrollments || [], target_account_id: row.target_account_id || null, archived_at: row.archived_at || null, archived_by: row.archived_by || "" };
  }
  function companyBag(c) {
    var bag = {};
    Object.keys(c.custom || {}).forEach(function (k) { if (k.charAt(0) !== "_") bag[k] = c.custom[k]; });
    bag._setup = c.setup || {};
    bag._setup_started = c.setup_started || null;
    bag._qb_id = c.qb_id || null;
    bag._alert_amber = !!c.alert_amber;
    bag._ready_qb = !!c.ready_for_qb;
    bag._docs = c.docs || [];
    bag._text_ok = c.textOk || {};
    bag._enrollments = c.enrollments || [];
    return bag;
  }
  function blankQuote(d) {
    var ct = d && d.contact_id ? S.contacts.find(function (x) { return x.id === +d.contact_id && x.company_id === d.company_id; }) : null;
    if (!ct) ct = S.contacts.find(function (x) { return x.company_id === d.company_id; });
    return {
      id: null, db: false, number: "Q-" + TODAY.slice(0, 4) + "-" + String(d.id).padStart(4, "0"),
      company_id: d.company_id, ship_to_id: d.ship_to_id || null, contact_id: ct ? ct.id : null,
      rep: Q.defaultQuoteRep(d.sales_rep, meName()), date: TODAY, valid: 30, status: "draft",
      sent_date: d.quote_sent_date || null, po: d.customer_po_number || "", freight: d.freight, terms: Q.TERMS,
      lines: [{ desc: d.description && d.description !== "New quote" ? d.description : "", qty: d.quantity, unit: "each", vendor_id: d.vendor_id, cost: d.vendor_price_per_unit, price: d.price_per_unit, freight: d.freight, category: "", invoice_number: "", line_date: d.won_at || d.stage_changed_at || TODAY, product_id: null, sales_rep: Q.defaultQuoteRep(d.sales_rep, meName()) }]
    };
  }
  function mapDeal(row) {
    var c = row.custom || {};
    var d = {
      id: row.id, company_id: row.company_id, ship_to_id: row.ship_to_id, description: row.description || "",
      stage: row.stage || "working_on_quote", stage_changed_at: day(row.stage_changed_at) || TODAY, created_at: row.created_at || null,
      sales_rep: row.sales_rep || "", price_per_unit: row.price_per_unit, quantity: row.quantity,
      vendor_id: row.vendor_id, vendor_price_per_unit: row.vendor_price_per_unit, vendor_quantity: row.vendor_quantity,
      quote_sent_date: day(row.quote_sent_date), customer_po_number: row.customer_po_number || "", customer_po_url: row.customer_po_url || "",
      driven_po_url: row.driven_po_url || "", est_ship_date: day(row.est_ship_date), est_delivery_date: day(row.est_delivery_date),
      freight: row.freight, invoice_sent_date: day(row.invoice_sent_date), paid_date: day(row.paid_date), notes: row.notes || "",
      vendor_po_number: row.vendor_po_number || "", bill_url: row.bill_url || "",
      custom: userCustom(c), status: c._status || "open", won_at: c._won_at || null, lost_reason: c._lost_reason || "",
      order_lines: c._order_lines || [], quote: c._quote || null, contact_id: c._contact_id || null,
      on_quote: c._on_quote || null, mass: !!c._mass, brief: c._brief || "",
      vendor_invoice: c._vendor_invoice || row.vendor_po_number || "",
      vendor_invoice_url: c._vendor_invoice_url || row.bill_url || "",
      driven_invoice: c._driven_invoice || "",
      driven_invoice_url: c._driven_invoice_url || "",
      thank_you_sent: row.thank_you_sent === true,
      delivery_method: Ops.normalizeDelivery(row.delivery_method) || null,
      qb_docs: []
    };
    if (d.quote && d.quote.lines && d.quote.lines[0]) {
      var line = d.quote.lines[0];
      if (!line.desc && d.description && !/ \+ \d+ more$/.test(d.description)) line.desc = d.description;
      CRMLines.copyHeaderWhenSet(line, d);
      if (line.freight == null || line.freight === "") line.freight = d.freight;
      d.quote.freight = line.freight;
      d.quote.sent_date = d.quote_sent_date;
      d.quote.rep = Q.quoteRepOnLoad(d.sales_rep, d.quote.rep);
      d.quote.company_id = d.company_id;
      d.quote.ship_to_id = d.ship_to_id;
      d.quote.po = d.customer_po_number || d.quote.po || "";
    }
    return d;
  }
  function dealBag(d) {
    var bag = {};
    Object.keys(d.custom || {}).forEach(function (k) { if (k.charAt(0) !== "_") bag[k] = d.custom[k]; });
    bag._status = d.status || "open";
    bag._won_at = d.won_at || null;
    bag._lost_reason = d.lost_reason || "";
    bag._order_lines = d.order_lines || [];
    bag._quote = d.quote || null;
    bag._on_quote = d.on_quote || null;
    bag._mass = !!d.mass;
    if (d.contact_id) bag._contact_id = d.contact_id;
    if (d.brief) bag._brief = d.brief;
    bag._vendor_invoice = d.vendor_invoice || "";
    bag._vendor_invoice_url = d.vendor_invoice_url || "";
    bag._driven_invoice = d.driven_invoice || "";
    bag._driven_invoice_url = d.driven_invoice_url || "";
    return bag;
  }
  function mapTask(row) {
    return { id: row.id, deal_id: row.deal_id, company_id: row.company_id, rule_id: row.rule_id, assignee: row.assignee || "", title: row.title || "", due: day(row.due) || TODAY, done: !!row.done, dedupe_key: row.dedupe_key || "" };
  }
  function mapActivity(row) {
    return { id: row.id, deal_id: row.deal_id, company_id: row.company_id, kind: row.kind || "note", note: row.note || "", by: row.by_user || "", at: day(row.at) || TODAY, atRaw: row.at || "", source: row.source || "" };
  }

  async function loadAll() {
    var tables = ["crm_stages", "crm_team", "crm_automation_rules", "crm_companies", "crm_contacts", "crm_ship_tos", "crm_deals_safe", "crm_tasks", "crm_activity", "crm_custom_fields", "crm_sequence_steps"];
    var results = await Promise.all(tables.map(function (t) { return CRMDB.selectAll(t).then(function (r) { return { t: t, data: r.data, error: r.error }; }); }));
    var dealRes = results.find(function (r) { return r.t === "crm_deals_safe"; });
    if (dealRes && dealRes.error) {
      var plain = await CRMDB.selectAll("crm_deals");
      dealRes.error = plain.error;
      dealRes.data = plain.data;
      dealRes.t = "crm_deals_safe";
    }
    var bad = results.find(function (r) { return r.error && r.t !== "crm_sequence_steps"; });
    if (bad) {
      $("#view").innerHTML = "<p class='banner'>Could not load the CRM. " + esc(CRMDB.explain(bad.error)) + "</p>";
      setSaveState("Could not load " + bad.t, "bad");
      return false;
    }
    var by = {};
    results.forEach(function (r) { by[r.t] = r.error ? [] : (r.data || []); });
    var seqRes = results.find(function (r) { return r.t === "crm_sequence_steps"; });
    S.sequenceNote = "";
    if (seqRes && seqRes.error) S.sequenceNote = "Sequences did not load: " + CRMDB.explain(seqRes.error);
    else if (!by.crm_sequence_steps.length) S.sequenceNote = "No sequence steps came back. crm_sequence_steps is limited to signed-in @drivensol.com users, so the anon key cannot read the 7 seeded steps until you sign in.";
    S.stages = by.crm_stages.map(function (s) { return { id: s.id, key: s.key, name: s.name, position: s.position, team: s.team, req: s.required_fields || [], active: s.active !== false }; }).filter(function (s) { return s.active; }).sort(function (a, b) { return a.position - b.position; });
    ensureRejectedStage();
    S.team = by.crm_team.map(function (p) { return { id: p.id, name: p.name, email: p.email || "", team: p.team, via: p.alert_via || "both", active: p.active !== false }; }).sort(function (a, b) { return a.id - b.id; });
    S.rules = by.crm_automation_rules.map(function (r) { return { id: r.id, name: r.name, trigger: r.trigger, stage: r.stage, field: r.date_field, days: r.offset_days || [], list: r.company_list, notify: r.notify_team, via: r.via, msg: r.message, active: r.active !== false }; }).sort(function (a, b) { return a.id - b.id; });
    S.fields = by.crm_custom_fields.map(function (f) { return { id: f.id, entity: f.entity, key: f.key, label: f.label, type: f.type, options: f.options || [], position: f.position || 0, active: f.active !== false }; }).sort(function (a, b) { return a.position - b.position; });
    S.companies = by.crm_companies.map(mapCompany);
    by.crm_deals = by.crm_deals_safe || by.crm_deals || [];
    S.contacts = by.crm_contacts.map(function (x) { return { id: x.id, company_id: x.company_id, role: x.role || "", name: x.name || "", email: x.email || "", phone: x.phone || "" }; });
    S.shipTos = by.crm_ship_tos.map(function (s) { return { id: s.id, company_id: s.company_id, label: s.label || "Ship-to", address: s.address || "", is_default: !!s.is_default }; });
    S.deals = by.crm_deals.map(mapDeal);
    S.tasks = by.crm_tasks.map(mapTask);
    S.activity = by.crm_activity.map(mapActivity).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
    S.stepRows = by.crm_sequence_steps;
    var extras = await Promise.all([
      CRMDB.db.from("target_accounts").select("id,company,city,state,industry_tag,contact_name,contact_title,contact_email,contact_phone,owner").limit(200),
      CRMDB.db.from("driven_outreach").select("id,company,contact,email,status,notes,owner").limit(200),
      CRMDB.db.from("crm_products").select("id,qbo_item_id,sku,name,description,category,unit,default_price,active").order("name"),
      CRMDB.db.from("crm_qb_items").select("qb_item_id,name,unit_price,purchase_cost,active").order("name").limit(400),
      CRMDB.db.from("crm_messages").select("id,deal_id,company_id,channel,direction,to_address,subject,status,status_at,provider,provider_message_id,created_at").order("created_at", { ascending: false }).limit(300),
      loadQuoteTables().then(function () { return loadDealLines(); }).then(function () { return loadInvoiceDocs(); })
    ]);
    var targets = extras[0];
    S.targets = targets.error ? [] : (targets.data || []);
    S.targetsNote = targets.error ? ("Target accounts did not load: " + CRMDB.explain(targets.error)) : (!S.targets.length ? "Target accounts are hidden until you sign in." : "");
    var out = extras[1];
    S.outreach = out.error ? [] : (out.data || []);
    var prodProbe = extras[2];
    productsApi = !prodProbe.error;
    S.products = prodProbe.error ? [] : (prodProbe.data || []);
    S.productsNote = prodProbe.error ? "The product catalog is not in the database yet. Descriptions stay free text until the crm_products migration is applied. Nothing was imported." : "";
    var itemProbe = extras[3];
    S.qbItems = itemProbe.error ? [] : (itemProbe.data || []).filter(function (item) { return item.active !== false && item.name; });
    var msgProbe = extras[4];
    messagesApi = !msgProbe.error;
    S.messages = msgProbe.error ? [] : (msgProbe.data || []);
    S.messagesNote = msgProbe.error ? "Email and text status is off. crm_messages is not in the database yet, and this page still sends nothing." : "";
    if (!S.stages.length) {
      $("#view").innerHTML = "<p class='banner'>No pipeline stages came back from crm_stages.</p>";
      return false;
    }
    return true;
  }

  function crmCacheState() {
    return {
      stages: S.stages, team: S.team, rules: S.rules, fields: S.fields, companies: S.companies,
      contacts: S.contacts, shipTos: S.shipTos, deals: S.deals, tasks: S.tasks, activity: S.activity,
      stepRows: S.stepRows, targets: S.targets, outreach: S.outreach, products: S.products,
      qbItems: S.qbItems, messages: S.messages, sequenceNote: S.sequenceNote, targetsNote: S.targetsNote,
      quotesNote: S.quotesNote, linesNote: S.linesNote, productsNote: S.productsNote, messagesNote: S.messagesNote,
      quotesApi: quotesApi, linesApi: linesApi, productsApi: productsApi, messagesApi: messagesApi
    };
  }

  function restoreCrmCache(email) {
    if (!window.DrivenPageCache) return false;
    var cached = DrivenPageCache.get("crm", email);
    if (!cached || !cached.stages || !cached.stages.length) return false;
    S.stages = cached.stages;
    S.team = cached.team || [];
    S.rules = cached.rules || [];
    S.fields = cached.fields || [];
    S.companies = cached.companies || [];
    S.contacts = cached.contacts || [];
    S.shipTos = cached.shipTos || [];
    S.deals = cached.deals || [];
    S.tasks = cached.tasks || [];
    S.activity = cached.activity || [];
    S.stepRows = cached.stepRows || [];
    S.targets = cached.targets || [];
    S.outreach = cached.outreach || [];
    S.products = cached.products || [];
    S.qbItems = cached.qbItems || [];
    S.messages = cached.messages || [];
    S.sequenceNote = cached.sequenceNote || "";
    S.targetsNote = cached.targetsNote || "";
    S.quotesNote = cached.quotesNote || "";
    S.linesNote = cached.linesNote || "";
    S.productsNote = cached.productsNote || "";
    S.messagesNote = cached.messagesNote || "";
    quotesApi = !!cached.quotesApi;
    linesApi = !!cached.linesApi;
    productsApi = !!cached.productsApi;
    messagesApi = !!cached.messagesApi;
    return true;
  }

  function lineFromDb(l) {
    return {
      line_id: l.id, product_id: l.product_id || null, qb_item_id: l.qb_item_id || "", desc: l.description || "", qty: l.quantity, unit: l.unit || "",
      vendor_id: l.vendor_id, cost: l.vendor_price, price: l.sell_price, freight: l.freight, category: l.category || "",
      invoice_number: l.invoice_number || "", line_date: day(l.line_date), sales_rep: l.sales_rep || "",
      new_product: !!l.new_product, spec: l.spec || ""
    };
  }
  async function loadQuoteTables() {
    var headers = await CRMDB.db.from("crm_quotes").select("id,deal_id,company_id,ship_to_id,contact_id,number,rep,quote_date,valid_days,status,sent_date,customer_po,freight,terms,board_stage,created_at,archived_at");
    if (headers.error) { quotesApi = false; S.quotesNote = "The quote header is stored on the deal until the crm_quotes migration is applied. Price, quantity, vendor, freight, and description still save on the deal itself."; return; }
    quotesApi = true;
    S.quotesNote = "";
    (headers.data || []).forEach(function (h) {
      var d = dealById(h.deal_id);
      if (!d) return;
      if (h.archived_at) {
        if (d.quote) d.quote.archived = true;
        return;
      }
      var lines = d.quote && d.quote.lines && d.quote.lines.length ? d.quote.lines : [{ desc: d.description || "", qty: d.quantity, unit: "each", vendor_id: d.vendor_id, cost: d.vendor_price_per_unit, price: d.price_per_unit, freight: d.freight }];
      var jsonRep = d.quote && d.quote.rep;
      d.quote = {
        id: h.id, db: true, number: h.number, company_id: h.company_id, ship_to_id: h.ship_to_id, contact_id: h.contact_id,
        rep: Q.keepQuoteRep(h.rep, jsonRep), date: day(h.quote_date), valid: h.valid_days || 30, status: h.status || "draft", sent_date: day(h.sent_date),
        po: h.customer_po || "", freight: h.freight, terms: h.terms || Q.TERMS, lines: lines,
        board_stage: h.board_stage || "", created_at: h.created_at || null
      };
    });
  }
  async function loadDealLines() {
    var res = await CRMDB.db.from("crm_order_lines").select("*").order("position");
    if (res.error) res = await CRMDB.db.from("crm_deal_lines").select("*").order("position");
    if (res.error) res = await CRMDB.db.from("crm_deal_lines").select("id,deal_id,product_id,position,line_date,description,invoice_number,sales_rep,category,vendor_id,quantity,unit,sell_price,qb_invoice_id,qb_item_id,created_at,updated_at").order("position");
    if (res.error) { linesApi = false; S.linesNote = "Order lines are stored on each deal until the crm_deal_lines migration is applied. Revenue, cost, profit, and margin are calculated and are not stored."; return; }
    linesApi = true;
    S.linesNote = "";
    var byDeal = {};
    (res.data || []).forEach(function (l) { (byDeal[l.deal_id] = byDeal[l.deal_id] || []).push(lineFromDb(l)); });
    Object.keys(byDeal).forEach(function (id) {
      var d = dealById(id);
      if (!d) return;
      var prior = (d.quote && d.quote.lines) || [];
      if (!d.quote) d.quote = blankQuote(d);
      d.quote.lines = byDeal[id].map(function (line, i) {
        var backup = null;
        for (var p = 0; p < prior.length; p++) {
          if (prior[p].line_id && line.line_id && String(prior[p].line_id) === String(line.line_id)) backup = prior[p];
        }
        return CRMLines.mergeStored(line, backup || prior[i] || null);
      });
    });
  }
  async function loadInvoiceDocs() {
    var res = await CRMDB.db.from("crm_deal_invoice_docs").select("deal_id,doc_number").limit(4000);
    if (res.error) res = await CRMDB.db.from("crm_qb_invoices").select("deal_id,doc_number").not("deal_id", "is", null).limit(4000);
    if (res.error) return;
    var byDeal = {};
    (res.data || []).forEach(function (row) {
      if (!row || row.deal_id == null || !row.doc_number) return;
      var id = String(row.deal_id);
      (byDeal[id] = byDeal[id] || []).push(String(row.doc_number));
    });
    S.deals.forEach(function (d) { d.qb_docs = byDeal[String(d.id)] || []; });
  }

  function prefsKey() { return "driven-crm-prefs:" + S.meId; }
  function readLocal() { try { return JSON.parse(localStorage.getItem(prefsKey()) || "null"); } catch (e) { return null; } }
  function writeLocal() {
    localStorage.setItem(prefsKey(), JSON.stringify({ defaultFilter: defaultFilter, presets: presets, board: board }));
  }
  function applyPrefs(src) {
    defaultFilter = src && src.defaultFilter ? src.defaultFilter : null;
    presets = src && src.presets ? src.presets : [];
    board = src && src.board ? src.board : { zones: {}, stages: {} };
    board.zones = board.zones || {};
    board.stages = board.stages || {};
    F = defaultFilter ? clone(defaultFilter) : emptyFilter();
  }
  function fromRows(rows) {
    var src = { defaultFilter: null, presets: [], board: { zones: {}, stages: {} } };
    rows.forEach(function (r) {
      if (r.name === "__board") src.board = r.filter || src.board;
      else if (r.name === "default" || r.is_default) src.defaultFilter = r.filter;
      else src.presets.push({ name: r.name, filter: r.filter });
    });
    return src;
  }
  function localHasPrefs(local) {
    if (!local) return false;
    if (local.defaultFilter) return true;
    if (local.presets && local.presets.length) return true;
    var b = local.board || {};
    var zones = b.zones || {};
    var stages = b.stages || {};
    return Object.keys(zones).some(function (k) { return zones[k]; }) || Object.keys(stages).some(function (k) { return stages[k]; });
  }
  async function loadPrefs() {
    var local = readLocal();
    applyPrefs(local);
    if (!S.meId || !S.authLocked) { prefsMode = "local"; updatePrefsNote(); return; }
    var res = await CRMDB.db.from("crm_user_prefs").select("*").eq("team_member_id", S.meId).eq("view", "pipeline");
    if (res.error) {
      prefsMode = "local";
      updatePrefsNote();
      return;
    }
    prefsMode = "remote";
    if (res.data && res.data.length) applyPrefs(fromRows(res.data));
    else if (localHasPrefs(local)) { await persistPrefs(); return; }
    updatePrefsNote();
  }
  function updatePrefsNote() {
    var el = $("#prefsNote");
    if (!el) return;
    var who = meName();
    el.textContent = prefsMode === "remote"
      ? "Filters and collapsed columns save to Supabase for " + who + "."
      : "Filters and collapsed columns for " + who + " stay in this browser until the crm_user_prefs migration is applied and you are signed in.";
  }
  async function persistPrefs() {
    writeLocal();
    if (prefsMode === "local" || !S.meId) { updatePrefsNote(); return; }
    var rows = [];
    if (defaultFilter) rows.push({ team_member_id: S.meId, view: "pipeline", name: "default", filter: defaultFilter, is_default: true });
    rows.push({ team_member_id: S.meId, view: "pipeline", name: "__board", filter: { zones: board.zones || {}, stages: board.stages || {} }, is_default: false });
    presets.forEach(function (p) { rows.push({ team_member_id: S.meId, view: "pipeline", name: p.name, filter: p.filter, is_default: false }); });
    for (var i = 0; i < rows.length; i++) {
      var res = await CRMDB.db.from("crm_user_prefs").upsert(rows[i], { onConflict: "team_member_id,view,name" }).select().single();
      if (res.error) {
        prefsMode = "local";
        if (!prefsWarned) {
          prefsWarned = true;
          toast("Could not save preferences to Supabase: " + CRMDB.explain(res.error) + " Saved in this browser for " + meName() + ".", "bad");
          setSaveState("Preferences saved in this browser only", "bad");
        }
        updatePrefsNote();
        return;
      }
    }
    prefsMode = "remote";
    setSaveState("Saved preferences for " + meName(), "ok");
    updatePrefsNote();
  }

  function colCollapsed(stage) { return !!(board.zones[stage.team] || board.stages[stage.key]); }
  function dealMatches(d) {
    var c = co(d.company_id) || {};
    if (c.archived_at) return false;
    var q = (F.q || "").toLowerCase();
    if (F.rep && d.sales_rep !== F.rep) return false;
    if (F.stage && d.stage !== F.stage) return false;
    if (q && (dealTitle(d) + " " + (d.brief || "") + " " + (d.description || "") + " " + Q.quickBooksDescription(d, S.products) + " " + (c.name || "")).toLowerCase().indexOf(q) < 0) return false;
    if (F.shipFrom || F.shipTo) {
      if (!d.est_ship_date) return false;
      if (F.shipFrom && d.est_ship_date < F.shipFrom) return false;
      if (F.shipTo && d.est_ship_date > F.shipTo) return false;
    }
    return true;
  }

  function quoteModel(q) {
    var c = co(q.company_id) || {};
    var ship = S.shipTos.find(function (s) { return s.id === +q.ship_to_id; });
    var ct = S.contacts.find(function (x) { return x.id === +q.contact_id; });
    var rep = S.team.find(function (t) { return t.name === q.rep; }) || {};
    return {
      number: q.number, date: q.date, valid: q.valid, terms: q.terms, companyName: c.name || "",
      billing: c.billing || "", contactName: ct ? ct.name : "", contactEmail: ct ? ct.email : "", contactPhone: ct ? ct.phone : "",
      ship: ship ? ((ship.label ? ship.label + ": " : "") + ship.address) : (c.billing || ""),
      repName: q.rep || "", repEmail: rep.email || "",
      lines: CRMLines.customerLines(q.lines)
    };
  }
  function printQuote(q) {
    $("#printArea").innerHTML = Q.docHtml(quoteModel(q));
    var old = document.title;
    document.title = "Driven Solutions Quote " + (q.number || "");
    try { window.print(); } catch (e) { toast("Press Ctrl+P, or Cmd+P on a Mac, and choose Save as PDF."); }
    document.title = old;
  }
  function downloadQuote(q) {
    var res = Q.download(quoteModel(q));
    if (!res.ok) { toast(res.message, "bad"); setSaveState(res.message, "bad"); return; }
    toast("Downloaded " + (q.number || "quote") + ". Nothing was emailed.");
  }

  async function saveDealColumns(d, patch, what) {
    var saved = await CRMDB.update("crm_deals", d.id, patch, what || "deal");
    if (!saved) return false;
    Object.keys(patch).forEach(function (k) { if (k !== "custom") d[k] = patch[k]; });
    return true;
  }
  async function saveDealCustom(d) {
    return saveDealColumns(d, { custom: dealBag(d) }, "deal");
  }
  async function saveCompany(c, keys) {
    var row = {};
    keys.forEach(function (k) {
      if (k === "name") row.name = c.name;
      else if (k === "kind") row.kind = c.kind;
      else if (k === "list") row.list = c.list;
      else if (k === "owner") row.owner = c.owner || null;
      else if (k === "billing") row.billing_address = c.billing || null;
      else if (k === "status") row.status_note = c.status || null;
      else if (k === "notes") row.notes = c.notes || null;
      else if (k === "last") row.last_contact_at = c.last || null;
      else if (k === "target_account_id") row.target_account_id = c.target_account_id || null;
      else row.custom = companyBag(c);
    });
    var saved = await CRMDB.update("crm_companies", c.id, row, "company");
    return !!saved;
  }
  function touchLabel(kind, note) {
    if (kind === "email") return "email";
    if (kind === "call") return "call";
    if (kind === "meeting") return "meeting";
    if (kind === "quote") return "quote sent";
    if ((kind === "move" || kind === "stage") && /quote sent/i.test(String(note || ""))) return "quote sent";
    return "";
  }
  async function closeCheckinsAfterTouch(activity) {
    var label = touchLabel(activity && activity.kind, activity && activity.note);
    if (!label) return;
    var companyId = activity.company_id || ((dealById(activity.deal_id) || {}).company_id) || null;
    if (!companyId) return;
    var when = day(activity.at) || TODAY;
    var open = S.tasks.filter(function (task) {
      if (task.done || !task.rule_id) return false;
      var rule = S.rules.find(function (item) { return item.id === task.rule_id; });
      if (!rule || !(String(rule.trigger || "").indexOf("checkin_") === 0 || rule.trigger === "no_contact")) return false;
      var taskCompany = task.company_id || ((dealById(task.deal_id) || {}).company_id) || null;
      return taskCompany === companyId;
    });
    for (var i = 0; i < open.length; i++) {
      var note = "Closed automatically: " + label + " on " + when;
      var saved = await CRMDB.update("crm_tasks", open[i].id, { done: true, closed_at: new Date().toISOString(), closed_note: note }, "follow-up");
      if (saved) open[i].done = true;
    }
  }
  async function addActivity(row) {
    var saved = await CRMDB.insert("crm_activity", { deal_id: row.deal_id || null, company_id: row.company_id || null, kind: row.kind || "note", note: row.note || "", by_user: row.by || meName(), at: new Date().toISOString() }, row.kind === "draft" ? "draft" : "note");
    if (!saved) return null;
    var a = mapActivity(saved);
    S.activity.unshift(a);
    await closeCheckinsAfterTouch(a);
    return a;
  }
  async function addTask(row) {
    if (row.dedupe_key && S.tasks.some(function (t) { return t.dedupe_key === row.dedupe_key; })) return { duplicate: true };
    var saved = await CRMDB.insert("crm_tasks", { title: row.title, assignee: row.assignee || null, deal_id: row.deal_id || null, company_id: row.company_id || null, rule_id: row.rule_id || null, due: row.due || TODAY, done: !!row.done, dedupe_key: row.dedupe_key || null }, "follow-up", { ignoreUnique: true });
    if (!saved) return null;
    if (saved.duplicate) return saved;
    var task = mapTask(saved);
    S.tasks.push(task);
    return task;
  }
  async function queueDraft(person, subject, body, due, key, deal, company, ruleId) {
    var made = [];
    var via = person.via || "both";
    if (via !== "email") {
      var task = await addTask({ title: subject, assignee: person.name, deal_id: deal ? deal.id : null, company_id: company ? company.id : null, rule_id: ruleId || null, due: due, dedupe_key: key + ":" + person.name });
      if (task === null) return null;
      if (!task.duplicate) made.push(person.name + " (follow-up)");
    }
    if (via !== "task") {
      var dk = "draft:" + key + ":" + person.name;
      if (!S.tasks.some(function (t) { return t.dedupe_key === dk; })) {
        var act = await addActivity({ deal_id: deal ? deal.id : null, company_id: company ? company.id : null, kind: "draft", note: "Draft only. Nothing was sent.\nTo: " + person.name + " <" + (person.email || "") + ">\n\n" + subject + (body ? "\n\n" + body : ""), by: person.name });
        if (!act) return null;
        var marker = await addTask({ title: "Email draft (not sent): " + subject, assignee: person.name, deal_id: deal ? deal.id : null, company_id: company ? company.id : null, rule_id: ruleId || null, due: due, dedupe_key: dk });
        if (marker === null) return null;
        made.push(person.name + " (draft)");
      }
    }
    return made;
  }

  function fill(t, d, c) {
    var v = d && d.vendor_id ? co(d.vendor_id) : null;
    return String(t || "").replace("{description}", d ? d.description : "").replace("{company}", c ? c.name : "").replace("{vendor}", v ? v.name : "the vendor").replace("{missing}", c ? setupStatus(c).missing.join(", ") : "");
  }
  function recipients(rule, d, c) {
    if (rule.notify === "rep") {
      var n = (d && d.sales_rep) || (c && c.owner) || "Rich";
      var p = S.team.find(function (t) { return t.name === n; });
      return p ? [p] : [];
    }
    return S.team.filter(function (t) { return t.team === rule.notify && t.active !== false; });
  }
  async function fire(rule, d, c, due, key) {
    var msg = fill(rule.msg, d, c);
    var people = recipients(rule, d, c);
    var out = [];
    for (var i = 0; i < people.length; i++) {
      var made = await queueDraft(people[i], msg, "", due, key, d, c, rule.id);
      if (made === null) return null;
      out = out.concat(made);
    }
    return out;
  }
  function itemDone(c, it) {
    if (!it) return false;
    if (it.auto === "ship") return S.shipTos.some(function (s) { return s.company_id === c.id; });
    if (it.auto === "ap") return S.contacts.some(function (x) { return x.company_id === c.id && /payable|\bap\b|billing|accounting/i.test(x.role || ""); });
    return !!((c.setup || {})[it.key] || (it.doc && (c.docs || []).some(function (x) { return x.item === it.key; })));
  }
  function setupList(c) { return c && c.kind === "vendor" ? VENDOR_ITEMS : SETUP_ITEMS; }
  function setupStatus(c) {
    var items = setupList(c);
    var miss = items.filter(function (it) { return !itemDone(c, it); });
    return { done: items.length - miss.length, total: items.length, missing: miss.map(function (it) { return it.label; }) };
  }
  function syncReadyFlags(c) {
    if (!c || c.kind !== "vendor") { if (c) { c.alert_amber = false; c.ready_for_qb = false; } return; }
    var ready = ["vendor_form", "w9"].every(function (k) { return itemDone(c, { key: k, doc: 1 }); });
    c.ready_for_qb = ready && !c.qb_id;
    c.alert_amber = c.ready_for_qb;
  }
  async function runAutomations() {
    var rules = S.rules.filter(function (r) { return r.active; });
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.trigger === "date_reached" || r.trigger === "stale_stage") {
        for (var j = 0; j < S.deals.length; j++) {
          var d = S.deals[j];
          if (d.status === "lost" || d.stage !== r.stage) continue;
          var base = d[r.field];
          if (!base) continue;
          if (r.trigger === "date_reached") {
            var due = addDays(base, (r.days || [0])[0] || 0);
            if (due <= TODAY) { if (await fire(r, d, co(d.company_id), due, "r" + r.id + ":d" + d.id + ":" + base) === null) return; }
          } else {
            var age = between(base, TODAY);
            var hit = (r.days || []).filter(function (x) { return x <= age; });
            if (!hit.length) continue;
            var o = Math.max.apply(null, hit);
            if (await fire(r, d, co(d.company_id), addDays(base, o), "r" + r.id + ":d" + d.id + ":" + o + ":" + base) === null) return;
          }
        }
      }
      if (r.trigger === "no_contact") {
        for (var k = 0; k < S.companies.length; k++) {
          var c = S.companies[k];
          if (c.kind === "vendor" || c.list !== r.list || !c.last) continue;
          var n = (r.days || [14])[0];
          if (between(c.last, TODAY) >= n) { if (await fire(r, null, c, addDays(c.last, n), "r" + r.id + ":c" + c.id + ":" + c.last) === null) return; }
        }
      }
      if (r.trigger === "vendor_ready") {
        for (var v = 0; v < S.companies.length; v++) {
          var vend = S.companies[v];
          syncReadyFlags(vend);
          if (vend.kind === "vendor" && vend.alert_amber) { if (await fire(r, null, vend, TODAY, "r" + r.id + ":c" + vend.id) === null) return; }
        }
      }
    }
  }

  function lineCovers(d, key) {
    var lines = linesOf(d).filter(CRMLines.countsInTotal);
    if (key === "price_per_unit") return lines.some(function (l) { return CRMLines.num(l.price) != null; });
    if (key === "quantity" || key === "vendor_quantity") return lines.some(function (l) { return CRMLines.num(l.qty) != null; });
    if (key === "vendor_price_per_unit") return lines.some(function (l) { return CRMLines.num(l.cost) != null; });
    if (key === "vendor_id") return !!d.vendor_id || lines.some(function (l) { return !!l.vendor_id; });
    if (key === "description") return !!(d.description && d.description !== "New quote") || lines.some(function (l) { return !!(l.desc && String(l.desc).trim()); });
    return false;
  }
  function stageRequired(stage) {
    var req = ((stage && stage.req) || []).slice();
    if (!stage) return req;
    if (stage.key === "driven_po") req = req.filter(function (k) { return k !== "est_ship_date"; });
    if (stage.key === "shipped" && req.indexOf("est_ship_date") < 0) req.push("est_ship_date");
    return req;
  }
  function missingFor(d, toKey) {
    var to = SI(toKey), from = SI(d.stage);
    if (to <= from) return [];
    var need = [];
    S.stages.slice(0, to + 1).forEach(function (s) {
      stageRequired(s).forEach(function (k) {
        var filled = LINE_KEYS[k] ? lineCovers(d, k) : !empty(d[k]);
        if (!filled && need.indexOf(k) < 0) need.push(k);
      });
    });
    return need;
  }
  function inputFor(f, v, d, attr) {
    var a = attr + '="' + f.k + '"';
    if (f.t === "company" || f.t === "vendor") {
      var pick = companyPick({ vendors: f.t === "vendor", selected: v, attr: a, placeholder: f.t === "vendor" ? "Search vendors" : "Search customers" });
      if (f.t !== "vendor") return pick;
      var vendorTarget = attr === "data-g" ? "gate" : "deal";
      return "<div class='vendor-field'>" + pick + "<button type='button' class='linkbtn' data-act='add-vendor' data-vendor-target='" + vendorTarget + "'>Add New Vendor</button></div>";
    }
    if (f.t === "shipto") {
      var ships = sortedBy(S.shipTos.filter(function (s) { return s.company_id === +d.company_id; }), function (s) { return (s.label || "") + " " + (s.address || ""); });
      return "<select " + a + "><option value=''>" + (ships.length ? "Choose…" : "Add a ship-to on the company first") + "</option>" + ships.map(function (s) { return "<option value='" + s.id + "'" + (+v === s.id ? " selected" : "") + ">" + esc(s.label + ": " + s.address) + "</option>"; }).join("") + "</select>";
    }
    if (f.t === "rep") return "<select " + a + "><option value=''>Choose…</option>" + repChoices(v).map(function (r) { return "<option" + (v === r ? " selected" : "") + ">" + esc(r) + "</option>"; }).join("") + "</select>";
    if (f.t === "delivery") return Ops.selectHtml(v, a);
    if (f.t === "area") return "<textarea " + a + ">" + esc(v) + "</textarea>";
    if (f.t === "number") return "<input type='number' step='any' " + a + " value='" + esc(v) + "'>";
    if (f.t === "date") return "<input type='date' " + a + " value='" + esc(v) + "'>";
    return "<input type='text' " + a + " value='" + esc(v) + "'" + (f.k === "description" ? " placeholder='Short name, like stretch wrap'" : "") + ">";
  }
  function readInput(el, type) {
    if (el.type === "checkbox") return el.checked;
    if (type === "company" || type === "vendor" || type === "shipto" || NUM_KEYS[el.dataset.k] || NUM_KEYS[el.dataset.g]) return el.value === "" ? null : +el.value;
    if (type === "number") return el.value === "" ? null : +el.value;
    if (type === "delivery") return Ops.normalizeDelivery(el.value) || null;
    return el.value === "" ? (type === "date" ? null : "") : el.value;
  }
  function snapshotOrder(d, force) {
    if (!force && d.order_lines && d.order_lines.length) return;
    var q = qOf(d);
    var lines = q && q.lines && q.lines.length ? q.lines : [{ desc: d.description, qty: d.quantity, unit: "", vendor_id: d.vendor_id, cost: d.vendor_price_per_unit, price: d.price_per_unit }];
    d.order_lines = CRMLines.orderLines(lines).map(function (l) {
      return {
        date: d.won_at || TODAY, quote: q ? q.number : "", desc: l.desc,
        qty: l.qty == null || l.qty === "" ? null : +l.qty,
        unit: l.unit || "",
        vendor_id: l.vendor_id == null || l.vendor_id === "" ? null : l.vendor_id,
        cost: l.cost == null || l.cost === "" ? null : +l.cost,
        price: l.price == null || l.price === "" ? null : +l.price,
        po: d.customer_po_number || "",
        optional: CRMLines.isOptional(l),
        included: true
      };
    });
  }
  function optionControls(prefix, i, l, extraAttr) {
    var optional = CRMLines.isOptional(l);
    var h = "<label class='optline'><input type='checkbox' data-" + prefix + "='" + i + ":optional'" + (optional ? " checked" : "") + " aria-label='Optional'> Optional</label>";
    if (optional) {
      h += "<label class='optline'><input type='checkbox' data-" + prefix + "='" + i + ":included'" + (CRMLines.isIncluded(l) ? " checked" : "") + " aria-label='Included'> Included</label>";
    }
    return "<td class='opt'" + (extraAttr ? " " + extraAttr : "") + ">" + h + "</td>";
  }
  function lineRowClass(l) {
    return CRMLines.isOptional(l) && !CRMLines.isIncluded(l) ? " class='opt-out'" : "";
  }
  function sellWithFlag(l, fig, fmt) {
    if (fig.sell == null) return "—";
    var text = fmt(fig.sell);
    if (CRMLines.isOptional(l) && !CRMLines.isIncluded(l)) text += " <span class='log'>not in total</span>";
    return text;
  }
  function optionalAddonHtml(math, fmt) {
    if (!math || !math.optionalExcludedCount) return "";
    return "<p class='qopt'>Optional add-ons: " + fmt(math.optionalExcluded) + " not included</p>";
  }
  function optionChoiceNote(d) {
    var bits = ((d.quote && d.quote.lines) || []).filter(CRMLines.isOptional).map(function (l) {
      var name = String(l.desc || "Item").trim() || "Item";
      return name + (CRMLines.isIncluded(l) ? " included" : " not included");
    });
    return "Customer selected options" + (bits.length ? ". " + bits.join("; ") + "." : "");
  }
  function controlValue(el) {
    if (el && el.type === "checkbox") return el.checked ? "1" : "0";
    return el.value;
  }

  async function commitMove(d, toKey) {
    var prev = { stage: d.stage, stage_changed_at: d.stage_changed_at, won_at: d.won_at, status: d.status, order_lines: clone(d.order_lines || []), quote: d.quote ? clone(d.quote) : null };
    var from = d.stage;
    d.stage = toKey;
    d.stage_changed_at = TODAY;
    var wonNow = false;
    if (SI(toKey) >= WON() && !d.won_at) { d.won_at = TODAY; wonNow = true; }
    if (SI(toKey) < WON()) d.won_at = null;
    var q = qOf(d);
    if (q && toKey === "quote_sent" && q.status === "draft") { q.status = "sent"; q.sent_date = q.sent_date || TODAY; d.quote_sent_date = d.quote_sent_date || TODAY; }
    if (wonNow) { snapshotOrder(d); if (q) { q.status = "accepted"; if (d.customer_po_number) q.po = d.customer_po_number; } }
    var patch = { stage: d.stage, stage_changed_at: d.stage_changed_at + "T18:00:00.000Z", quote_sent_date: d.quote_sent_date || null, custom: dealBag(d) };
    var ok = await saveDealColumns(d, patch, "deal");
    if (!ok) { d.stage = prev.stage; d.stage_changed_at = prev.stage_changed_at; d.won_at = prev.won_at; d.status = prev.status; d.order_lines = prev.order_lines; d.quote = prev.quote; return false; }
    await addActivity({ deal_id: d.id, company_id: d.company_id, kind: "move", note: "Moved " + stageName(from) + " to " + stageName(toKey) + "." + (wonNow ? " Closed won." : ""), by: meName() });
    var tasks = S.tasks.filter(function (t) { return t.deal_id === d.id && !t.done; });
    for (var i = 0; i < tasks.length; i++) {
      var rule = S.rules.find(function (r) { return r.id === tasks[i].rule_id; });
      if (rule && (rule.trigger === "stale_stage" || rule.trigger === "date_reached")) {
        var up = await CRMDB.update("crm_tasks", tasks[i].id, { done: true }, "follow-up");
        if (up) tasks[i].done = true;
      }
    }
    var sent = [];
    var stageRules = S.rules.filter(function (r) { return r.active && r.trigger === "stage_enter" && r.stage === toKey; });
    for (var s = 0; s < stageRules.length; s++) {
      var made = await fire(stageRules[s], d, co(d.company_id), TODAY, "r" + stageRules[s].id + ":d" + d.id + ":" + Date.now());
      if (made) sent = sent.concat(made);
    }
    var c = co(d.company_id);
    if (c && c.kind !== "vendor") {
      c.last = TODAY;
      var keys = ["last"];
      if (wonNow && c.kind === "prospect") { c.kind = "customer"; c.list = "active"; keys.push("kind", "list"); }
      if (wonNow && !c.setup_started) { c.setup = c.setup || {}; c.setup_started = TODAY; keys.push("custom"); }
      await saveCompany(c, keys);
    }
    if (wonNow) toast("Closed won: " + d.description + " · " + money(val(d)), "won");
    toast(sent.length ? "Moved to " + stageName(toKey) + ". Queued for " + Array.from(new Set(sent)).join(", ") + ". Nothing was emailed." : "Moved to " + stageName(toKey) + ".");
    return true;
  }

  async function saveQuoteDoc(d) {
    if (quotesApi && d.quote) {
      var q = d.quote;
      var header = { deal_id: d.id, company_id: q.company_id || null, ship_to_id: q.ship_to_id || null, contact_id: q.contact_id || null, number: q.number || null, quote_date: q.date || null, valid_days: +q.valid || 30, status: q.status || "draft", terms: q.terms || null, sent_date: q.sent_date || null, customer_po: q.po || null, rep: q.rep || null, freight: q.freight == null || q.freight === "" ? null : q.freight, board_stage: q.board_stage || null, updated_at: new Date().toISOString() };
      var saved;
      if (q.id && q.db) saved = await CRMDB.update("crm_quotes", q.id, header, "quote");
      else saved = await CRMDB.insert("crm_quotes", header, "quote");
      if (!saved) { quotesApi = false; S.quotesNote = "crm_quotes is not writable yet. Line items are stored on the deal."; }
      else { q.id = saved.id; q.db = true; }
    }
    if (linesApi && d.quote) {
      var kept = [];
      for (var i = 0; i < d.quote.lines.length; i++) {
        var l = d.quote.lines[i];
        var moneyCols = CRMLines.lineMoneyColumns(l, d.vendor_id);
        var row = {
          deal_id: d.id, product_id: l.product_id || null, position: i, line_date: l.line_date || null,
          description: l.desc || "", invoice_number: l.invoice_number || null, sales_rep: l.sales_rep || d.quote.rep || null,
          category: l.category || null,
          qb_item_id: l.qb_item_id || null,
          quantity: l.qty == null || l.qty === "" ? null : l.qty, unit: l.unit || null,
          freight: l.freight == null || l.freight === "" ? null : l.freight,
          sell_price: l.price == null || l.price === "" ? null : l.price,
          new_product: !!(l.new_product || (!l.product_id && String(l.desc || "").trim() && !String(l.qb_item_id || "").trim())),
          spec: l.spec || null,
          updated_at: new Date().toISOString()
        };
        if (moneyCols.vendor_id != null && moneyCols.vendor_id !== "") row.vendor_id = moneyCols.vendor_id;
        if (moneyCols.vendor_price != null && moneyCols.vendor_price !== "") row.vendor_price = moneyCols.vendor_price;
        var ls = l.line_id ? await CRMDB.update("crm_deal_lines", l.line_id, row, "order line", { cols: "id" }) : await CRMDB.insert("crm_deal_lines", row, "order line", { cols: "id" });
        if (!ls) { linesApi = false; S.linesNote = "Order lines could not be saved to crm_deal_lines. They are stored on the deal instead."; break; }
        l.line_id = ls.id;
        kept.push(ls.id);
      }
      if (linesApi) {
        var existing = await CRMDB.db.from("crm_deal_lines").select("id").eq("deal_id", d.id);
        if (!existing.error) {
          for (var r = 0; r < (existing.data || []).length; r++) {
            if (kept.indexOf(existing.data[r].id) < 0) await CRMDB.remove("crm_deal_lines", existing.data[r].id, "order line");
          }
        }
      }
    }
    return saveDealCustom(d);
  }
  async function applyQuoteChange(d, prev, change) {
    var patch = Object.assign(Q.headerBackfill(d.quote, d), Q.dealPatch(d.quote, change));
    var keys = Object.keys(patch);
    if (keys.length) {
      var ok = await saveDealColumns(d, patch, "deal");
      if (!ok) { d.quote = prev; return false; }
    }
    var stored = await saveQuoteDoc(d);
    if (!stored) return false;
    return true;
  }
  async function pushLineToSource(line, host) {
    var src = dealById(line && line.source_deal_id);
    if (!src || src._syncing) return;
    src._syncing = true;
    try {
      var patch = {};
      /* The source opportunity keeps its brief description. The quote line
         keeps the QuickBooks description. */
      if (line.qty != null && line.qty !== "") { src.quantity = line.qty; src.vendor_quantity = line.qty; patch.quantity = line.qty; patch.vendor_quantity = line.qty; }
      if (line.price != null && line.price !== "") { src.price_per_unit = line.price; patch.price_per_unit = line.price; }
      if (line.cost != null && line.cost !== "") { src.vendor_price_per_unit = line.cost; patch.vendor_price_per_unit = line.cost; }
      if (line.vendor_id) { src.vendor_id = line.vendor_id; patch.vendor_id = line.vendor_id; }
      if (host && host.company_id && src.company_id !== host.company_id) { src.company_id = host.company_id; patch.company_id = host.company_id; }
      if (Object.keys(patch).length) {
        var saved = await saveDealColumns(src, patch, "deal");
        if (!saved) return;
      }
      if (src.quote && Q.applyDealOntoQuote(src)) await saveQuoteDoc(src);
    } finally { src._syncing = false; }
  }
  async function pushCompanyToSources(host) {
    if (!host || !host.quote || !host.mass) return;
    var lines = host.quote.lines || [];
    for (var i = 0; i < lines.length; i++) {
      var src = dealById(lines[i].source_deal_id);
      if (!src || src._syncing || src.company_id === host.company_id) continue;
      src._syncing = true;
      src.company_id = host.company_id;
      src.ship_to_id = host.ship_to_id || null;
      var saved = await saveDealColumns(src, { company_id: src.company_id, ship_to_id: src.ship_to_id }, "deal");
      if (saved && src.quote && Q.applyDealOntoQuote(src)) await saveQuoteDoc(src);
      src._syncing = false;
    }
  }
  async function refreshMassHost(d) {
    if (!d || !d.on_quote || d._syncing) return;
    var host = dealById(d.on_quote);
    if (!host || !host.quote || !host.quote.lines) return;
    var idx = -1;
    host.quote.lines.forEach(function (l, i) { if (+l.source_deal_id === +d.id) idx = i; });
    if (idx < 0) return;
    var fresh = Q.lineFromOpportunity(d);
    var line = host.quote.lines[idx];
    ["desc", "qty", "unit", "price", "cost", "vendor_id", "product_id", "qb_item_id", "sales_rep", "category"].forEach(function (k) { line[k] = fresh[k]; });
    host._syncing = true;
    try {
      host.description = Q.describe(host.quote) || host.description;
      var patch = { description: host.description };
      if (idx === 0) {
        host.quantity = line.qty;
        host.vendor_quantity = line.qty;
        host.price_per_unit = line.price;
        patch.quantity = line.qty == null || line.qty === "" ? null : line.qty;
        patch.vendor_quantity = patch.quantity;
        patch.price_per_unit = line.price == null || line.price === "" ? null : line.price;
        if (line.cost != null && line.cost !== "") { host.vendor_price_per_unit = line.cost; patch.vendor_price_per_unit = line.cost; }
        if (line.vendor_id) { host.vendor_id = line.vendor_id; patch.vendor_id = line.vendor_id; }
      }
      var saved = await saveDealColumns(host, patch, "deal");
      if (!saved) return;
      await saveQuoteDoc(host);
    } finally { host._syncing = false; }
  }
  async function expireOldQuotes() {
    ensureRejectedStage();
    S.expireNote = "";
    if (!window.CRMQuote || !Q.quoteExpired) return;
    var due = S.deals.filter(function (d) { return Q.quoteExpired(d, TODAY); });
    var stage = rejectedStage();
    if (!stage || stage.local || !stage.id) {
      if (due.length) S.expireNote = due.length + (due.length === 1 ? " quote has" : " quotes have") + " been in Quote sent more than 60 days. Expired / Rejected is on the board. Those deals move there after the stage is added in the database.";
      return;
    }
    var moved = 0;
    for (var i = 0; i < due.length; i++) {
      var d = due[i];
      var prevStage = d.stage;
      var prevAt = d.stage_changed_at;
      var prevStatus = d.quote ? d.quote.status : null;
      d.stage = stage.key;
      d.stage_changed_at = TODAY;
      if (d.quote && d.quote.status !== "accepted") d.quote.status = "declined";
      var ok = await saveDealColumns(d, { stage: d.stage, stage_changed_at: d.stage_changed_at + "T18:00:00.000Z", custom: dealBag(d) }, "deal");
      if (!ok) {
        d.stage = prevStage;
        d.stage_changed_at = prevAt;
        if (d.quote) d.quote.status = prevStatus;
        S.expireNote = "Could not move old quotes to Expired / Rejected. Nothing else was changed.";
        return;
      }
      if (d.quote) await saveQuoteDoc(d);
      await addActivity({ deal_id: d.id, company_id: d.company_id, kind: "move", note: "Moved Quote sent to " + stage.name + ". It was in Quote sent more than 60 days.", by: meName() });
      moved++;
    }
    if (moved) S.expireNote = moved + (moved === 1 ? " quote moved" : " quotes moved") + " to " + stage.name + " after more than 60 days in Quote sent.";
  }

  function sequences() {
    var rows = S.stepRows || [];
    var names = [];
    rows.forEach(function (r) { var n = r.sequence_name || "Cold outreach"; if (names.indexOf(n) < 0) names.push(n); });
    return names.map(function (name) {
      var mine = rows.filter(function (r) { return (r.sequence_name || "Cold outreach") === name; });
      var nums = [];
      mine.forEach(function (r) { if (nums.indexOf(r.step) < 0) nums.push(r.step); });
      nums.sort(function (a, b) { return a - b; });
      var steps = nums.map(function (num) {
        var vars = mine.filter(function (r) { return r.step === num; }).slice().sort(function (a, b) { return (a.variant ? 1 : 0) - (b.variant ? 1 : 0); });
        return { step: num, day: vars[0] ? vars[0].day_offset : 0, type: (vars[0] && vars[0].step_type) || "email", variants: vars };
      });
      var approve = mine.some(function (r) { return typeof r.requires_approval === "boolean"; }) ? mine.some(function (r) { return r.requires_approval; }) : localStorage.getItem("driven-crm-seq-approve:" + name) !== "0";
      return { name: name, active: mine.some(function (r) { return r.active; }), approve: approve, steps: steps };
    }).sort(function (a, b) { return cmpName(a.name, b.name); });
  }
  function allEnrollments() {
    var out = [];
    S.companies.forEach(function (c) { (c.enrollments || []).forEach(function (e) { out.push(Object.assign({ company_id: c.id }, e)); }); });
    return out;
  }
  function seqByName(name) { return sequences().find(function (s) { return s.name === name; }) || null; }
  function stepDue(en, sq) { var st = sq.steps[en.step]; return st ? addDays(en.start, +st.day || 0) : null; }
  function seqContact(en) { return S.contacts.find(function (x) { return x.id === +en.contact_id && x.email; }) || S.contacts.find(function (x) { return x.company_id === en.company_id && x.email; }) || null; }
  function fillSeq(t, en) {
    var c = co(en.company_id) || {};
    var ct = seqContact(en) || {};
    var d = en.deal_id ? dealById(en.deal_id) : null;
    var q = d ? qOf(d) : null;
    var rep = (d && d.sales_rep) || c.owner || "Rich";
    return String(t || "").split("{{first_name}}").join((ct.name || "there").split(" ")[0]).split("{{company}}").join(c.name || "").split("{{description}}").join(d ? d.description : "").split("{{quote_number}}").join(q ? q.number : "").split("{{rep}}").join(rep);
  }
  function pendingQueue() {
    return allEnrollments().filter(function (en) {
      if (en.status !== "active") return false;
      var sq = seqByName(en.sequence_name);
      if (!sq || !sq.active || en.step >= sq.steps.length) return false;
      return stepDue(en, sq) <= TODAY && sq.approve;
    });
  }

  var VIEW_CAT = { "open-quotes": "sales", today: "sales", training: "train", pipeline: "sales", "quote-board": "sales", companies: "sales", vendors: "sales", docs: "admin", tasks: "sales", "sales-marketing": "sales", routes: "ops", calendar: "ops", orders: "ops", reorder: "ops", automations: "admin", sequences: "sales", setup: "admin", calculator: "cs", commissions: "acct", "customer-portal": "cs" };

  function pinChrome() {
    var narrow = window.matchMedia && window.matchMedia("(max-width: 820px)").matches;
    var stick = document.getElementById("crmStick");
    var actions = document.getElementById("crmActions");
    if (!stick) return;
    var header = document.getElementById("driven-site-header");
    var headerH = header ? Math.ceil(header.getBoundingClientRect().height) : 0;
    var brand = Math.ceil(stick.getBoundingClientRect().height);
    var extra = !narrow && actions ? Math.ceil(actions.getBoundingClientRect().height) : 0;
    if (headerH > 0) document.documentElement.style.setProperty("--driven-header-h", headerH + "px");
    if (brand > 0) document.documentElement.style.setProperty("--crm-brand-h", brand + "px");
    if (brand + extra > 0) document.documentElement.style.setProperty("--crm-stick-h", (brand + extra) + "px");
  }
  function portalCtx() {
    return {
      companies: S.companies,
      contacts: S.contacts.map(function (x) { return { id: x.id, name: x.name, company_id: x.company_id }; })
    };
  }
  function printReorder(html) {
    var area = $("#printArea");
    if (!area) return;
    area.innerHTML = html;
    var old = document.title;
    document.title = "Driven reorder report";
    try { window.print(); } catch (e) { toast("Press Ctrl+P, or Cmd+P on a Mac, to print the reorder report."); }
    document.title = old;
  }
  function vReorder() {
    var view = $("#view");
    if (!view) return;
    if (!window.CRMPortal) {
      view.innerHTML = "<p class='banner'>Reorder report did not load. Reload the page.</p>";
      return;
    }
    CRMPortal.render(view, Object.assign({ print: printReorder }, portalCtx()));
  }

  function render(opts) {
    var keepScroll = !(opts && opts.resetScroll);
    var scrollY = keepScroll ? window.scrollY : 0;
    var drawerBody = document.querySelector("#drawer .dbody");
    var drawerY = drawerBody ? drawerBody.scrollTop : 0;
    pinChrome();
    document.documentElement.dataset.theme = S.theme;
    var themeBtn = $("#themeBtn");
    if (themeBtn) themeBtn.textContent = S.theme === "dark" ? "Light mode" : "Dark mode";
    document.querySelectorAll(".tab").forEach(function (b) { b.setAttribute("aria-current", b.dataset.view === S.view ? "page" : "false"); });
    var calcBtn = $("#calcBtn");
    if (calcBtn) calcBtn.setAttribute("aria-current", S.view === "calculator" ? "page" : "false");
    var open = S.tasks.filter(function (t) { return !t.done && t.due <= TODAY; }).length;
    var n = $("#taskCount"); if (n) { n.hidden = !open; n.textContent = open; }
    var todayN = window.CRMToday ? CRMToday.items({ tasks: S.tasks, activity: S.activity, today: TODAY, who: meName() }).length : 0;
    var tn = $("#todayCount"); if (tn) { tn.hidden = !todayN; tn.textContent = todayN; }
    var quoteN = window.CRMQuoteBoard ? CRMQuoteBoard.cards({ deals: S.deals, companies: S.companies }).length : 0;
    var qn = $("#quoteBoardCount"); if (qn) { qn.hidden = !quoteN; qn.textContent = quoteN; }
    var oq = $("#openQuotesCount"); if (oq) { oq.hidden = !quoteN; oq.textContent = quoteN; }
    var pq = pendingQueue().length;
    var sc = $("#seqCount"); if (sc) { sc.hidden = !pq; sc.textContent = pq; }
    var rc = $("#reorderCount");
    if (rc && window.CRMPortal && CRMPortal.belowMinCount) {
      var belowMin = CRMPortal.belowMinCount();
      rc.hidden = !belowMin;
      rc.textContent = belowMin;
    }
    if (window.CRMMessages) {
      var reader = S.entered ? (S.team.find(function (t) { return t.id === +S.meId; }) || null) : null;
      CRMMessages.sync({ home: !!reader && S.view === "pipeline", me: reader, team: S.team });
    }
    var view = $("#view");
    var cat = VIEW_CAT[S.view] || "sales";
    if (view) view.dataset.cat = cat;
    var theme = S.theme === "light" ? "light" : "dark";
    if (window.CRMCommissions) CRMCommissions.syncNav();
    var calcCat = S.calcCat || "";
    if (S.view === "calculator" && view && view.dataset.calcTheme === theme && view.dataset.calcCat === calcCat && view.querySelector("iframe.calc-frame")) return;
    var views = { "open-quotes": vOpenQuotes, today: vToday, pipeline: vPipeline, "quote-board": vQuoteBoard, companies: vCompanies, vendors: function () { if (window.CRMVendors) CRMVendors.render(); }, docs: vDocs, tasks: vTasks, "sales-marketing": function () { if (window.CRMSalesMarketing) CRMSalesMarketing.render(CRMDB.db); }, routes: function () { if (window.CRMRoutes) CRMRoutes.show(CRMDB.db, S.companies, S.shipTos); else $("#view").innerHTML = "<p class='banner'>Route planner did not load. Reload the page.</p>"; }, calendar: vCalendar, orders: vOrders, reorder: vReorder, automations: vAutomations, sequences: vSequences, setup: vSetup, calculator: vCalculator, training: vTraining, commissions: function () { if (window.CRMCommissions) CRMCommissions.render(); }, "customer-portal": customerPortalView };
    (views[S.view] || vOpenQuotes)();
    if (keepScroll) {
      var y = scrollY;
      var dy = drawerY;
      if (window.requestAnimationFrame) requestAnimationFrame(function () {
        window.scrollTo(0, y);
        var nextBody = document.querySelector("#drawer .dbody");
        if (nextBody) nextBody.scrollTop = dy;
        pinChrome();
      });
    } else {
      window.scrollTo(0, 0);
      if (window.requestAnimationFrame) requestAnimationFrame(pinChrome);
    }
  }

  var INTRO_VIDEO = "assets/video/Driven_CRM_Intro_v1.mp4";
  var INTRO_HIDE_KEY = "driven-crm-intro-hidden";
  function introHidden() { try { return localStorage.getItem(INTRO_HIDE_KEY) === "1"; } catch (e) { return false; } }
  function introVideo(label) {
    return "<video class='crm-intro-video' controls preload='metadata' playsinline aria-label='" + esc(label || "Driven CRM intro") + "'><source src='" + INTRO_VIDEO + "' type='video/mp4'></video>";
  }
  function introBlock(where) {
    if (where === "home" && introHidden()) {
      return "<div class='crm-intro-mini'><button class='ghost' data-act='intro-show'>Watch the CRM intro</button></div>";
    }
    var h = "<div class='crm-intro' id='crmIntro'><div class='crm-intro-head'><h2>Intro</h2>";
    if (where === "home") h += "<button class='linkbtn' data-act='intro-hide'>Hide intro</button>";
    h += "</div><p class='log'>Why the CRM matters, and how to use it every day. About a minute and a half.</p>" + introVideo() + "</div>";
    return h;
  }

  function vTraining() {
    var h = "<div class='grid2'><div class='sect'><h2>Training</h2><p class='lead'>Start with the intro, then take the guided tour. You can replay both any time.</p>" + introBlock("training");
    h += "<div class='mactions' style='justify-content:flex-start;margin-top:12px'><button class='cat-ctl train' type='button' data-act='tour'>Take the tour</button><a class='ghost' href='vendors.html' style='text-decoration:none'>Vendor portal training</a></div></div>";
    h += "<div class='sect'><h2>Every day</h2><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Sign in as yourself.</b> Check that Signed in as shows your name.</li>";
    h += "<li><b>Work your Follow-ups.</b> Overdue first, then Today. Tick each one when it is done.</li>";
    h += "<li><b>Search Companies first.</b> One record per company and contact. No duplicates.</li>";
    h += "<li><b>Log it the same day.</b> Use Log call, Log email, or Log touch the moment you finish. That is what counts as a daily touch. The CRM does not read your inbox.</li>";
    h += "<li><b>Send feedback.</b> The Send feedback button is at the top right. Use it any time something is broken, confusing, slow, or missing. One sentence is enough. Add a screenshot if it helps.</li>";
    h += "<li><b>Move deals on the Pipeline.</b> Drag the card, or use the stage bar in the deal. Fill what the next stage asks for.</li>";
    h += "<li><b>Customer PO?</b> Move the deal to Customer PO the same day. The order lands in Open orders.</li>";
    h += "</ol></div></div></div>";
    h += "<div class='sect' id='training-email' style='margin-top:28px'><h2>Email and daily touches</h2><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>The CRM does not read Gmail or Outlook.</b> There is no mailbox to connect on this page. Team Messages are notes inside the CRM. They are not customer email.</li>";
    h += "<li><b>Log the touch yourself.</b> Open the company, or use Log email at the top of the CRM, or Log emails on the morning huddle. That writes an email touch under your name for that day. It does not copy the message.</li>";
    h += "<li><b>Those emails count on the morning huddle.</b> An email logged on a contact, company, or deal, and mailbox intake that writes an email on the contact, adds to that rep's emails tally. Mail saved as Landon (received) counts as Landon. The same message counts once. The board is yesterday and the week through yesterday, so mail from today shows on the next huddle.</li>";
    h += "<li><b>Link it to the customer.</b> Log it from the company page, or from the deal, so the note is stored on that customer. A touch with no company is still counted, but it is not tied to a customer.</li>";
    h += "<li><b>Sign in with the Driven Google account on the team list.</b> Landon uses landon@drivensol.com. Annie uses orders@drivensol.com. If sign-in is rejected, the touch is not saved. Ask Rich to confirm that address is an active row on the team.</li>";
    h += "</ol></div></div>";
    h += "<div class='sect' style='margin-top:28px'><h2>How customers pay</h2><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Send the public page.</b> Customers pay an invoice at <a href='https://richolson7.github.io/driven-L10/pay.html'>pay.html</a>. No sign-in. The page asks for the invoice number and the amount only.</li>";
    h += "<li><b>Prefill the link.</b> Add the invoice and amount, like <span class='log'>pay.html?invoice=20539&amp;amount=1964.80</span>. The customer sees those values filled in. Copy customer link on that page copies the same kind of link.</li>";
    h += "<li><b>They finish on PayTrace.</b> Continue to secure payment opens the PayTrace hosted page. The PayTrace link inside pay.html is the source. Driven never sees the card number.</li>";
    h += "</ol><p class='log'>Customer questions: 612-802-3187 or orders@drivensol.com.</p></div></div>";
    h += "<div class='sect' id='training-vendor-order' style='margin-top:28px'><h2>Top vendors first</h2><p class='lead'>On the vendor portal, a category filter puts the vendors to call first. Staff only. Customers do not see this list.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Pick a category, or search for one.</b> The board and the vendor list keep this order, including when a search is combined with a category. Product lines use it for the vendors on that line.</li>";
    h += "<li><b>Stage first.</b> Buying from, then Approved, Vetting, Prospect, Dormant, and Do not use.</li>";
    h += "<li><b>Then the tie-breakers.</b> Preferred for a product in that category, then the scorecard (Utilize, then a higher average; no score after scored vendors), then higher volume when it is on file, then a more recent last order, then the name. If nobody is marked preferred, that step changes nothing.</li>";
    h += "<li><b>Setters do not see balances or supplier cost.</b> Those numbers are not on this list.</li>";
    h += "</ol><p style='margin:8px 0 0'><a class='ghost' href='vendors.html' style='text-decoration:none'>Open the vendor portal</a> <a class='ghost' href='docs/vendor-category-order.md' style='text-decoration:none'>Open the guide</a></p></div></div>";
    h += "<div class='sect' id='training-quote-products' style='margin-top:28px'><h2>Adding a product to a quote</h2><p class='lead'>The catalog on a quote lists two columns. The quote line still stores the rest.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Open the quote.</b> Use New quote, or Open quote on a deal, then look at Line items.</li>";
    h += "<li><b>The catalog shows QuickBooks SKU and Description.</b> Rows stay A to Z by QuickBooks SKU, including after a search. Cost, price, category, and vendor are not columns on this list.</li>";
    h += "<li><b>QuickBooks SKU</b> is the SKU stored on the product. When that field is blank, the column shows the QuickBooks product or service name.</li>";
    h += "<li><b>Search</b> matches the SKU, the QuickBooks product or service name, and the description.</li>";
    h += "<li><b>Click a row</b> to put that product on the line. Price, unit, category, and the QuickBooks item id still copy onto the line. Choose Type a description when the product is not in the catalog.</li>";
    h += "</ol></div></div>";
    h += "<div class='sect' id='training-quote-columns' style='margin-top:28px'><h2>Quote line columns</h2><p class='lead'>On a quote, the line-item columns can be widened, narrowed, and moved. The numbers on the line do not change.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Drag column edges to resize.</b> Each heading has a handle on its right edge. Quantity and unit stay wide enough to read. A long product name stays in its column. Hover the name to see the full text.</li>";
    h += "<li><b>Drag a heading</b> to move that column. Catalog, product, category, invoice, quantity, and unit can sit in the order you want.</li>";
    h += "<li><b>Reset columns</b> puts the widths and the order back. It does not change the quote.</li>";
    h += "<li><b>A wide quote scrolls sideways</b> inside the line items. The columns do not squeeze to fit the screen.</li>";
    h += "<li><b>Cost and margin stay with your role.</b> Resizing does not show a cost or a margin your role cannot see, and it does not change the price.</li>";
    h += "</ol></div></div>";
    h += "<div class='sect' style='margin-top:28px'><h2>Quotes</h2><div class='grid2'><div class='panel' style='padding:14px'><h3 class='cond' style='font-size:20px'>Optional line items on quotes</h3>";
    h += "<p>Tick Optional on a line the buyer can leave off. Included starts unchecked, so that line stays out of the total until you tick it. The quote total, margin, and deal value count required lines and included optional lines. Print and the PDF list the rest as optional add-ons with their prices. There is no customer page for the buyer to tick these. When they choose, tick Included. That saves the total and writes Customer selected options on the deal. A won deal copies only the included lines onto the order. Optional lines they left off stay on the quote.</p>";
    h += "<p style='margin:8px 0 0'><a class='ghost' href='docs/optional-line-items.html' style='text-decoration:none'>Open the guide</a></p></div></div></div>";
    if (window.CRMMessages) h += CRMMessages.trainingHtml();
    h += deletingTraining();
    h += "<div class='sect' style='margin-top:28px'><h2>Editing a contact</h2><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Open the company.</b> Search Companies and open the company that person belongs to.</li>";
    h += "<li><b>Click Edit.</b> Edit sits next to Remove. Role, name, email, and phone fill in.</li>";
    h += "<li><b>Save or cancel.</b> Save writes the contact. Cancel leaves it unchanged. Remove still deletes it.</li>";
    h += "</ol></div></div>";
    h += "<div class='sect' id='training-add-customer-from-deal' style='margin-top:28px'><h2>Find a customer or add one on a new deal</h2><p class='lead'>New deal stays open. You either pick a customer already in the CRM or add one in a popup.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Open New deal.</b> On the Pipeline, click New deal. The cursor starts in Find customer.</li>";
    h += "<li><b>Find customer.</b> Type part of the name. Arrow keys move through matches. Choose the customer. Contact, email, phone, billing address, and ship-to fill in from that company. The description and sales rep you already typed stay put.</li>";
    h += "<li><b>New Customer.</b> If they are not in the list, click New Customer. A popup asks for the company. Company name is required. City, state, and phone are optional. A primary contact name, email, and phone are optional. If you type a contact email or phone, add the contact's name.</li>";
    h += "<li><b>Save customer.</b> The popup closes. The new company is selected on this deal, with the contact filled in. Then click Create deal.</li>";
    h += "<li><b>Same name.</b> If a company with that name is already in the CRM, ignoring capitals, the popup asks you to use that customer. It does not add a second record. A vendor name is refused.</li>";
    h += "</ol></div></div>";
    h += "<div class='sect' id='training-add-vendor' style='margin-top:28px'><h2>Add a vendor while the quote stays open</h2><p class='lead'>On a deal or a quote, the vendor list is the vendors already in the CRM. Cost and margin stay with your role.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Select a vendor</b> on the deal or on a quote line when that vendor is already in the list.</li>";
    h += "<li><b>Add New Vendor</b> opens a popup. The quote or deal stays open, including prices you have typed and not saved yet.</li>";
    h += "<li><b>Vendor name is required.</b> Category, location, contact, and what they make are optional. The popup does not ask for cost, price, or margin.</li>";
    h += "<li><b>Save.</b> The vendor is added and selected on the line you started from. A vendor with the same name is selected instead of adding a second record. A customer with that name is refused.</li>";
    h += "</ol></div></div>";
    h += "<div class='sect' id='training-tab-enter' style='margin-top:28px'><h2>Tab and Enter in forms</h2><p class='lead'>The cursor stays in the field you are editing.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Save and close.</b> On a deal or a quote, click Save & Close at the bottom of the panel. It saves what you typed, then closes the panel. If the save fails, the panel stays open and shows the error. Fields also save when you leave them.</li>";
    h += "<li><b>Tab stays inside.</b> Tab and Shift+Tab move through the open panel or dialog and wrap at the ends. They do not land on the page behind it.</li>";
    h += "<li><b>New deal starts on Find customer.</b> That search box is focused when New deal opens. New Customer opens a popup and leaves the description and sales rep as you typed them.</li>";
    h += "</ol><p style='margin:8px 0 0'><a class='ghost' href='docs/tab-and-enter-in-forms.md' style='text-decoration:none'>Open the guide</a></p></div></div>";
    h += "<div class='sect' id='training-quotes' style='margin-top:28px'><h2>Search, archive, quotes, and the huddle</h2><p class='lead'>These steps match the buttons on the pipeline, the company drawer, and the morning huddle.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Find a customer.</b> Deal and quote customer fields, New deal, New quote, and Talk it in use a search box. Type part of the name. Arrow keys move through matches. Archived names are left out. Choosing a customer fills contact, email, phone, and address from that company.</li>";
    h += "<li><b>New Customer on New deal, New quote, or Mass quote.</b> New Customer opens a popup with the same company name, city, contact, and duplicate check. The deal or quote stays open, including what you already typed, and the new customer is selected.</li>";
    h += "<li><b>Archive a duplicate.</b> Owners and admins (commission role full) can archive a company or a quote. The confirm dialog names the record and any deals, quotes, contacts, or orders that stay linked. Nothing is deleted. Restore is under Companies, Archived. Setters do not see Archive.</li>";
    h += "<li><b>Paperwork.</b> Customer and vendor packet buttons are also on the company drawer. A signed link that fails when the download name is attached is requested again without that name. The files stay private.</li>";
    h += "<li><b>A quote and its deal share one set of facts.</b> Start a quote from an open deal and it copies the customer, product, quantity, and price. Edit either side and the other updates. The deal value is the total of the quote lines.</li>";
    h += "<li><b>Mass quote.</b> Pick two or more open opportunities for the same customer. Each opportunity is one product. Mass quote builds one quote with a line for each. The original opportunities stay on the board, and their dollars are counted on the combined quote.</li>";
    h += "<li><b>Expired / Rejected.</b> A deal that sits in Quote sent for more than 60 days is ready for Expired / Rejected. The column is on the pipeline before the database has that stage. Deals move there only after 20261116193000_quote_rejected_stage.sql is applied and the page is reloaded. Lost deals are left alone.</li>";
    h += "<li><b>Already signed in.</b> The CRM, vendor portal, and huddle skip the login card on the first paint when this browser already has a session. Saving a tab no longer jumps to the top. Switching tabs still does.</li>";
    h += "<li><b>Morning huddle.</b> The scoreboard is Customer service, Financial snapshot, Logistics, then Sales rep (Rich, Landon, Annie, Patrick, Team). Emails logged on a customer and mailbox intake count in that rep's emails column. The financial snapshot is hidden for setter logins. Patrick's week stays under his row. Check a task to mark it done, or add one for yourself.</li>";
    h += "<li><b>Scorecard graphs.</b> On the Level 10 hub, open Scorecard. Every Sales and Ops metric has a four-week graph above the numbers, including A/R days. The solid line is the weekly value. The purple dashed line is the target. Rich, Landon, Annie, Amber, Dan, and Josh sign in the same way they open the CRM. Use Google if that is how you sign in. Cash, net profit, gross margin, and labor stay with Rich, Dan, and Josh.</li>";
    h += "</ol><p style='margin:8px 0 0'><a class='ghost' href='docs/crm-updates.md' style='text-decoration:none'>Open the guide</a></p></div></div>";
    h += "<div class='sect' id='training-task-owner' style='margin-top:28px'><h2>Reassign a task on the L10</h2><p class='lead'>On the Level 10 hub, the Task Tracker and the To-Dos step both show who a task belongs to.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Click a name to reassign.</b> The name on the task is a menu. Choose Rich, Amber, Annie, Josh, Landon, Dan, or Unassigned. It saves immediately. No admin step.</li>";
    h += "<li><b>See one person's tasks.</b> Use the Owner filter at the top and pick All or a person.</li>";
    h += "<li><b>New tasks need an owner.</b> Pick a name, or Unassigned, before you add the task.</li>";
    h += "<li><b>Shared names stay whole.</b> A task owned by Amber/Annie stays that way until someone picks a different name. Patrick still shows on older tasks and is not offered for a new assignment.</li>";
    h += "</ol><p style='margin:8px 0 0'><a class='ghost' href='index.html' style='text-decoration:none'>Open the L10 hub</a></p></div></div>";
    h += "<div class='sect' id='training-move-to-lost' style='margin-top:28px'><h2>Move a quote line to a lost sale</h2><p class='lead'>One line can leave the quote without a new pipeline stage.</p><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Open the quote.</b> Each line has Move to Lost Sale, including a quote with only one line.</li>";
    h += "<li><b>Confirm.</b> That line leaves this quote. A new deal is created for the same company, rep, and contact, and its quote holds only that line.</li>";
    h += "<li><b>It is already lost.</b> The new deal uses the existing lost status. The lost reason is Removed from Q- and this quote number. Both deals get a note. The stage list does not change.</li>";
    h += "</ol></div></div>";
    var topics = window.CRMPortalOrders ? CRMPortalOrders.trainingTopics() : [];
    if (topics.length) {
      h += "<div class='sect' style='margin-top:28px'><h2>Portal and the tab bar</h2><div class='grid2'>";
      topics.forEach(function (topic) {
        h += "<div class='panel' style='padding:14px'><h3 class='cond' style='font-size:20px'>" + esc(topic.title) + "</h3><p>" + esc(topic.body) + "</p>";
        h += "<p style='margin:8px 0 0'><button class='ghost' type='button' data-act='go-view' data-view='" + esc(topic.view) + "'>" + esc(topic.link) + "</button></p></div>";
      });
      h += "</div></div>";
    }
    $("#view").innerHTML = h;
  }

  function deletingTraining() {
    var h = "<div class='sect' style='margin-top:28px'><h2>Deleting test quotes and deals</h2><div class='panel' style='padding:14px'><ol class='crm-steps'>";
    h += "<li><b>Delete a test deal.</b> Any signed-in teammate can do this. Open the deal and choose Delete deal. On the Pipeline, Show lost adds Delete on each lost row. That button does not open the deal. Clicking the rest of the row still does. The button tip says shipped, invoiced, paid, and QuickBooks-linked deals stay.</li>";
    h += "<li><b>Confirm it.</b> The prompt says the deal, quote, lines, follow-ups, and history are removed and cannot be undone. Cancel leaves it. Delete removes it. The company keeps a note with the description, value, and who deleted it. Deals have no archive column, so this is a real delete, not an archive.</li>";
    h += "<li><b>Delete a quote only.</b> In the quote editor, Delete quote removes that quote and its lines. The deal stays. The same teammate check applies.</li>";
    h += "<li><b>What stays.</b> A deal is kept when it is linked to QuickBooks, has an invoice, a payment, or an uninvoiced flag, or when it is in Shipped, Delivered, Invoice Sent, or Paid. Working on quote, Quote sent, lost, Customer PO, and Driven PO can be deleted when none of those apply.</li>";
    h += "</ol><p style='margin:8px 0 0'><button class='ghost' type='button' data-act='go-view' data-view='pipeline'>Open the pipeline</button></p></div></div>";
    return h;
  }

  var TOUR = [
    { title: "Welcome to the Driven CRM", body: "Watch this quick intro first, then click Next for a walk around the screen.", video: true },
    { title: "Pipeline is home", body: "Deals move left to right through Sales, Operations, and Accounting. Drag a card to the next stage. Cards are packed a little tighter so more of the board fits on screen.", sel: ".tab[data-view='pipeline']", view: "pipeline" },
    { title: "Team messages", body: "Notes to one teammate or to everyone stay in this history. Newest is at the bottom. Scroll up, or load earlier messages. Click an unread note to mark it read. Nothing here is deleted on a timer.", sel: "#teamMessages", view: "pipeline" },
    { title: "Delete a test deal", body: "Any signed-in teammate can delete a test deal. Open the deal and choose Delete deal, then confirm. On the Pipeline, Show lost adds Delete on each lost row. Shipped, invoiced, paid, and QuickBooks-linked deals stay. The company keeps a note of who deleted it.", sel: "#showLost", view: "pipeline" },
    { title: "Search and new quotes", body: "New deal, New quote, and Mass quote search for a customer. New Customer opens a popup and keeps what you already typed. Mass quote turns several open opportunities for one customer into one quote.", sel: "[data-act='new-quote-pick']", view: "pipeline" },
    { title: "Expired quotes", body: "A deal that sits in Quote sent for more than 60 days is listed for Expired / Rejected. The column is on the pipeline. Deals move there after that stage is in the database.", sel: "[data-rejected='1']", view: "pipeline" },
    { title: "Companies", body: "Every customer and contact. Search before you add anything, so there are no duplicates.", sel: ".tab[data-view='companies']" },
    { title: "Vendors", body: "Opens the vendor portal, with its own intro and training.", sel: "#driven-nav a[data-nav='vendors']" },
    { title: "Follow-ups", body: "Your to-do list. Work Overdue first, then Today.", sel: ".tab[data-view='tasks']" },
    { title: "Log it the same day", body: "Log call, Log email, and Log touch save your work under your name for the huddle.", sel: "[data-act='quick-log'][data-kind='call']" },
    { title: "Tools up top", body: "The packaging calculator is one click away. Route planner is the tab next to Sales and Marketing.", sel: "#calcBtn" },
    { title: "Send feedback", body: "The Send feedback button is at the top right. Use it any time something is broken, confusing, slow, or missing. One sentence is enough. Add a screenshot if it helps.", sel: "[data-act='feedback']" },
    { title: "Orders", body: "When a deal reaches Customer PO it lands in Open orders. Delivery dates live on the Order calendar.", sel: ".tab[data-view='orders']" },
    { title: "Scorecard graphs", body: "On the Level 10 hub, open Scorecard. Every Sales and Ops metric has a four-week graph above the numbers, including A/R days. The purple dashed line is the target. Sign in the same way you open the CRM. Use Google if that is how you sign in. Cash, net profit, gross margin, and labor stay with Rich, Dan, and Josh." },
    { title: "Training", body: "The intro and these steps live here, including Scorecard graphs. Replay this tour any time with Take the tour.", sel: ".tab[data-view='training']" }
  ];
  var tourStep = 0;
  function tourClearHl() { document.querySelectorAll(".tour-hl").forEach(function (el) { el.classList.remove("tour-hl"); }); }
  function tourShow() {
    var box = $("#tour");
    if (!box) return;
    var st = TOUR[tourStep];
    tourClearHl();
    if (st.view && S.view !== st.view) { S.view = st.view; render(); }
    var h = "<div class='log'>Step " + (tourStep + 1) + " of " + TOUR.length + "</div><h3>" + esc(st.title) + "</h3><p>" + esc(st.body) + "</p>";
    if (st.video) h += introVideo("Driven CRM intro, tour");
    h += "<div class='mactions' style='justify-content:flex-start;margin-top:10px'>";
    if (tourStep > 0) h += "<button class='ghost' data-act='tour-prev'>Back</button>";
    h += tourStep < TOUR.length - 1 ? "<button class='primary' data-act='tour-next'>Next</button>" : "<button class='primary' data-act='tour-end'>Done</button>";
    h += "<button class='linkbtn' data-act='tour-end'>Close</button></div>";
    box.innerHTML = h;
    box.hidden = false;
    if (st.sel) { var el = document.querySelector(st.sel); if (el) { el.classList.add("tour-hl"); if (el.scrollIntoView) el.scrollIntoView({ block: "nearest", inline: "nearest" }); } }
  }
  function tourEnd() {
    var box = $("#tour");
    tourClearHl();
    if (box) { box.querySelectorAll("video").forEach(function (v) { v.pause(); }); box.hidden = true; box.innerHTML = ""; }
  }

  function vCalculator() {
    var theme = S.theme === "light" ? "light" : "dark";
    var view = $("#view");
    if (!view) return;
    view.dataset.calcTheme = theme;
    view.dataset.calcCat = S.calcCat || "";
    var cat = S.calcCat ? "&cat=" + encodeURIComponent(S.calcCat) : "";
    var back = calcBackHref();
    view.innerHTML = "<div class='calc-banner'><a class='ghost' href='" + esc(back) + "' style='text-decoration:none'>← Back</a>Customer Service<span class='calc-banner-sub'>Packaging calculator and pallet builder</span><span class='calc-banner-sub'><a href='index.html'>Home</a> · <a href='crm.html'>CRM</a> · <a href='vendors.html'>Vendors</a> · <a href='huddle.html'>Huddle</a></span></div><iframe class='calc-frame' title='Packaging calculator and pallet builder' src='calculator.html?theme=" + theme + cat + "&back=" + encodeURIComponent(back) + "'></iframe>";
  }

  function vPipeline() {
    var match = dealMatches;
    var open = S.deals.filter(function (d) { return d.status !== "lost" && match(d); });
    var ym = TODAY.slice(0, 7);
    var pipe = open.filter(function (d) { return SI(d.stage) < WON() && d.stage !== rejectedStageKey() && !countedOnHost(d); }).reduce(function (a, d) { return a + val(d); }, 0);
    var wonM = S.deals.filter(function (d) { return d.won_at && String(d.won_at).slice(0, 7) === ym && d.status !== "lost" && match(d) && !countedOnHost(d); });
    var wonCount = S.deals.filter(function (d) { return d.won_at && match(d) && !countedOnHost(d); }).length;
    var lostCount = S.deals.filter(function (d) { return d.status === "lost" && match(d); }).length;
    var rate = wonCount + lostCount ? Math.round(wonCount / (wonCount + lostCount) * 100) + "%" : "—";
    var wonDeals = S.deals.filter(function (d) { return d.won_at && match(d) && !countedOnHost(d); });
    var wv = wonDeals.reduce(function (a, d) { return a + val(d); }, 0), wc = wonDeals.reduce(function (a, d) { return a + cost(d); }, 0);
    var quotesOut = open.filter(function (d) { return d.stage === "quote_sent"; }).length;
    var h = "<p class='log'><button class='linkbtn' type='button' data-act='go-view' data-view='training'>How to use the pipeline</button></p><div class='bar'><input type='search' id='q' placeholder='Company or deal' value='" + esc(F.q) + "'><select id='repf'><option value=''>All reps</option>" + salesRepNames().map(function (r) { return "<option" + (F.rep === r ? " selected" : "") + ">" + esc(r) + "</option>"; }).join("") + "</select>";
    h += "<select id='stagef'><option value=''>All stages</option>" + S.stages.map(function (s) { return "<option value='" + esc(s.key) + "'" + (F.stage === s.key ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") + "</select>";
    h += "<label class='date'>Ship from <input type='date' id='shipFrom' value='" + esc(F.shipFrom) + "'></label><label class='date'>Ship to <input type='date' id='shipTo' value='" + esc(F.shipTo) + "'></label>";
    h += "<label class='switch'><input type='checkbox' id='showLost'" + (F.showLost ? " checked" : "") + "> Show lost</label>";
    h += "<select id='presetPick'><option value=''>Presets</option>" + presets.map(function (p, i) { return "<option value='" + i + "'>" + esc(p.name) + "</option>"; }).join("") + "</select>";
    h += "<button class='ghost' data-act='filter-default'>Save as my default</button><button class='ghost' data-act='filter-preset'>Save preset</button><button class='ghost' data-act='filter-clear'>Clear</button>";
    h += "<div class='spacer'></div><button class='ghost' type='button' data-act='new-quote-pick' title='Start a quote. Pick an open deal to copy its customer, product, quantity, and price, and keep them linked.'>New quote</button><button class='ghost' type='button' data-act='mass-quote' title='Select several open opportunities for one customer and build one quote with a line for each.'>Mass quote</button><button class='primary' type='button' data-act='new-deal' title='Create a deal. Find a customer, or click New Customer. Tab stays in the form.'>New deal</button></div>";
    h += "<p class='log' id='prefsNote'></p>";
    if (F.shipFrom || F.shipTo) h += "<p class='log'>Ship dates hide deals with no estimated ship date.</p>";
    if (S.expireNote) h += "<p class='banner'>" + esc(S.expireNote) + "</p>";
    else if (rejectedStage() && rejectedStage().local) h += "<p class='banner'>Expired / Rejected is on the board. Deals can be saved there after that stage is added in the database.</p>";
    if (open.some(countedOnHost)) h += "<p class='log'>Opportunities on a combined quote stay on the board. Their dollars are counted on that quote, not twice.</p>";
    h += "<div class='stats'><div class='stat'><b>" + money(pipe) + "</b><span>Open pipeline, quoting and quoted</span></div><div class='stat won'><b>" + money(wonM.reduce(function (a, d) { return a + val(d); }, 0)) + "</b><span>Closed won this month (" + wonM.length + ")</span></div><div class='stat'><b>" + rate + "</b><span>Win rate (" + wonCount + " won, " + lostCount + " lost)</span></div><div class='stat'><b>" + (wv ? pct((wv - wc) / wv) : "—") + "</b><span>Margin on won deals</span></div><div class='stat'><b>" + quotesOut + "</b><span>Quotes waiting on the customer</span></div></div>";
    var cols = S.stages.map(function (s) { return colCollapsed(s) ? "92px" : "minmax(220px,1fr)"; }).join(" ");
    h += "<div class='board-scroll-top' id='boardScrollTop' aria-hidden='true'><div class='board-scroll-spacer'></div></div>";
    h += "<div class='boardwrap' id='boardWrap'><div class='zones' style='grid-template-columns:" + cols + "'>";
    var at = 1;
    var seen = [];
    S.stages.forEach(function (s) { if (seen.indexOf(s.team) < 0) seen.push(s.team); });
    seen.forEach(function (team) {
      var n = S.stages.filter(function (s) { return s.team === team; }).length;
      var start = at; at += n;
      var label = team === "sales" ? "Sales" : team === "operations" ? "Operations" : "Accounting";
      var sub = team === "sales" ? "Quote to customer PO" : team === "operations" ? "Driven PO to delivery" : "Invoice to paid";
      var collapsed = !!board.zones[team];
      h += "<button type='button' class='zone " + team + (collapsed ? " collapsed" : "") + "' style='grid-column:" + start + " / " + (start + n) + "' data-act='toggle-zone' data-zone='" + team + "' aria-expanded='" + (!collapsed) + "'>" + label + (collapsed ? " · show" : " · hide") + "<small>" + sub + "</small></button>";
    });
    S.stages.forEach(function (s, i) {
      var ds = open.filter(function (d) { return d.stage === s.key; }).slice().sort(cmpDeal);
      var tot = ds.filter(function (d) { return !countedOnHost(d); }).reduce(function (a, d) { return a + val(d); }, 0);
      var collapsed = colCollapsed(s);
      var stageTip = s.key === rejectedStageKey() ? " title='Quotes that stay in Quote sent more than 60 days move here. Use the stage filter to find them.'" : "";
      h += "<section class='col" + (collapsed ? " collapsed" : "") + "' data-stage='" + s.key + "'" + (s.key === rejectedStageKey() ? " data-rejected='1'" : "") + "><div class='colhead' data-act='toggle-col' data-stage='" + s.key + "' role='button' tabindex='0' aria-expanded='" + (!collapsed) + "'" + stageTip + "><h3>" + esc(s.name) + "<span class='ct'>" + ds.length + "</span></h3><div class='tot'>" + money(tot) + (i === WON() ? " · <span class='wonmark'>Closed won starts here</span>" : "") + "</div></div><div class='cards'>";
      h += ds.length ? ds.map(cardHtml).join("") : "<div class='empty'>Drag a deal here</div>";
      h += "</div></section>";
    });
    h += "</div></div>";
    if (F.showLost) {
      var lost = S.deals.filter(function (d) { return d.status === "lost" && match(d); }).slice().sort(cmpDeal);
      h += "<div class='sect' style='margin-top:18px'><h2>Lost deals</h2><div class='panel tablewrap'><table><thead><tr><th>Deal</th><th>Company</th><th>Value</th><th>Stage</th><th>Reason</th><th></th></tr></thead><tbody>" + (lost.length ? lost.map(lostDealRow).join("") : "<tr><td colspan='6' class='empty'>No lost deals.</td></tr>") + "</tbody></table></div></div>";
    }
    $("#view").innerHTML = h;
    updatePrefsNote();
    var qel = $("#q");
    qel.addEventListener("input", function (e) { F.q = e.target.value; var p = e.target.selectionStart; vPipeline(); var q2 = $("#q"); q2.focus(); if (p != null) q2.setSelectionRange(p, p); });
    $("#repf").addEventListener("change", function (e) { F.rep = e.target.value; vPipeline(); });
    $("#stagef").addEventListener("change", function (e) { F.stage = e.target.value; vPipeline(); });
    $("#shipFrom").addEventListener("change", function (e) { F.shipFrom = e.target.value; vPipeline(); });
    $("#shipTo").addEventListener("change", function (e) { F.shipTo = e.target.value; vPipeline(); });
    $("#showLost").addEventListener("change", function (e) { F.showLost = e.target.checked; vPipeline(); });
    $("#presetPick").addEventListener("change", function (e) {
      if (e.target.value === "") return;
      F = clone(presets[+e.target.value].filter);
      vPipeline();
    });
    wireDrag();
    wireBoardScroll();
  }
  function wireBoardScroll() {
    var top = $("#boardScrollTop");
    var board = $("#boardWrap");
    if (!top || !board) return;
    var spacer = top.querySelector(".board-scroll-spacer");
    function syncSize() {
      if (spacer) spacer.style.width = board.scrollWidth + "px";
      top.hidden = board.scrollWidth <= board.clientWidth + 2;
      top.scrollLeft = board.scrollLeft;
    }
    var lock = false;
    top.onscroll = function () {
      if (lock) return;
      lock = true;
      board.scrollLeft = top.scrollLeft;
      lock = false;
    };
    board.onscroll = function () {
      if (lock) return;
      lock = true;
      top.scrollLeft = board.scrollLeft;
      lock = false;
    };
    syncSize();
  }
  function lostDealRow(d) {
    return "<tr class='click' data-open-deal='" + d.id + "'><td>" + esc(dealTitle(d)) + "</td><td>" + esc((co(d.company_id) || {}).name || "") + "</td><td>" + money(val(d)) + "</td><td>" + esc(stageName(d.stage)) + "</td><td>" + esc(d.lost_reason) + "</td><td><button type='button' class='danger' data-act='delete-deal' data-id='" + d.id + "' title='Any signed-in teammate can delete a test deal. Confirm first. Shipped, invoiced, paid, and QuickBooks-linked deals stay. The company keeps a note of who deleted it.'>Delete</button></td></tr>";
  }
  function dealTitle(d) {
    return Q.opportunityLabel(d, S.products) || d.description || "Untitled deal";
  }
  function cardHtml(d) {
    var c = co(d.company_id) || {};
    var m = margin(d);
    var age = between(d.stage_changed_at || TODAY, TODAY);
    var due = "";
    if (d.stage === "driven_po" && d.est_ship_date) due = d.est_ship_date <= TODAY ? "Ships today" : "Ships " + shortDate(d.est_ship_date);
    if (d.stage === "shipped" && d.est_delivery_date) due = d.est_delivery_date <= TODAY ? "Delivers today" : "Delivers " + shortDate(d.est_delivery_date);
    if (d.stage === "quote_sent" && d.quote_sent_date) due = "Quoted " + between(d.quote_sent_date, TODAY) + "d ago";
    var host = countedOnHost(d) ? dealById(d.on_quote) : null;
    if (host) due = "On quote " + ((host.quote && host.quote.number) || "combined");
    var inv = Ops.invoiceCardLabel(d);
    return "<button class='card" + (isWon(d) ? " won" : "") + "' draggable='true' data-id='" + d.id + "' data-open-deal='" + d.id + "'><div class='co'>" + esc(c.name || "No company") + "</div><div class='desc' title='" + esc(Q.quickBooksDescription(d, S.products) || dealTitle(d)) + "'>" + esc(dealTitle(d)) + "</div>" + (inv ? "<div class='inv'>" + esc(inv) + "</div>" : "") + "<div class='row'><span class='money'>" + (val(d) ? money(val(d)) : "Needs pricing") + "</span><span class='" + mgClass(m) + "'>" + (m == null ? "" : pct(m) + " margin") + "</span></div><div class='foot'><span>" + esc(d.sales_rep || "No rep") + "</span><span class='" + (due ? "due" : "") + "'>" + (due || (age + "d in stage")) + "</span></div></button>";
  }
  function wireDrag() {
    var dragId = null;
    document.querySelectorAll(".card").forEach(function (c) {
      c.addEventListener("dragstart", function (e) { dragId = c.dataset.id; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", dragId); } catch (x) {} });
      c.addEventListener("dragend", function () { c.classList.remove("dragging"); });
    });
    document.querySelectorAll(".col").forEach(function (col) {
      col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("over"); });
      col.addEventListener("dragleave", function () { col.classList.remove("over"); });
      col.addEventListener("drop", function (e) { e.preventDefault(); col.classList.remove("over"); var id = dragId || e.dataTransfer.getData("text/plain"); if (id) moveDeal(+id, col.dataset.stage); });
    });
  }

  function openDeal(id, opts) {
    var d = dealById(id); if (!d) return;
    var c = co(d.company_id) || {};
    var m = margin(d);
    var si = SI(d.stage);
    var nextMiss = si < S.stages.length - 1 ? missingFor(d, S.stages[si + 1].key) : [];
    var h = "<div class='dhead'><div style='flex:1'><div class='sub'>" + esc(c.name || "No company") + "</div><h2>" + esc(dealTitle(d)) + "</h2><div class='sub'>" + (d.status === "lost" ? "<span class='chip lost'>Lost</span> " : isWon(d) ? "<span class='chip active'>Closed won " + esc(shortDate(d.won_at)) + "</span> " : "") + "In " + esc(stageName(d.stage)) + " for " + between(d.stage_changed_at || TODAY, TODAY) + " days</div></div><button class='ghost' data-act='close'>Close</button></div><div class='dbody'>";
    h += "<div class='path'>" + S.stages.map(function (s, i) { return "<button data-act='move' data-id='" + d.id + "' data-to='" + s.key + "' class='" + (i < si ? "done" : i === si ? "cur" : "") + "'>" + esc(s.name) + "</button>"; }).join("") + "</div>";
    h += "<div class='kv'><div><b>" + (val(d) ? money(val(d)) : "—") + "</b><span>Sale</span></div><div><b>" + (cost(d) ? money(cost(d)) : "—") + "</b><span>Cost with freight</span></div><div><b class='" + mgClass(m) + "'>" + (m == null ? "—" : pct(m)) + "</b><span>Margin</span></div></div>";
    h += productLinesHtml(d);
    if (window.CRMSupply) h += CRMSupply.dealBlock(d);
    h += invoiceBoxesHtml(d);
    var dq = qOf(d);
    h += dq
      ? "<div class='qbox'><div><b>Quote " + esc(dq.number) + "</b> · " + esc(dq.status || "") + " · " + linesOf(d).length + " line" + (linesOf(d).length > 1 ? "s" : "") + " · " + money(val(d)) + "<div class='log'>This quote uses the deal's customer, product, quantity, and price. Edit either one and the other updates. The value is the line totals.</div></div><span style='display:flex;gap:8px'><button class='ghost' data-act='q-print' data-id='" + d.id + "'>Print</button><button class='ghost' data-act='q-download' data-id='" + d.id + "'>Download customer quote</button><button class='ghost' data-act='open-quote' data-id='" + d.id + "'>Open quote</button></span></div>"
      : "<div class='qbox'><div>No quote document yet. Build quote copies this deal's customer, product, quantity, and price, and keeps them linked. The customer PDF leaves out cost and margin.</div><span style='display:flex;gap:8px'><button class='ghost' data-act='q-download' data-id='" + d.id + "'>Download customer quote</button><button class='primary' data-act='new-quote' data-deal='" + d.id + "' title='Create the quote from this deal and keep the shared fields linked.'>Build quote</button></span></div>";
    ["Quote", "Vendor", "Order", "Billing", "Notes"].forEach(function (g) {
      h += "<fieldset><legend>" + g + "</legend><div class='fields'>" + DEAL_FIELDS.filter(function (f) { return f.g === g; }).map(function (f) {
        var shown = f.k === "description" ? Q.briefFieldValue(d, S.products) : d[f.k];
        var needDelivery = f.k === "delivery_method" && !d.delivery_method;
        return "<div class='f" + (f.wide ? " wide" : "") + (nextMiss.indexOf(f.k) >= 0 || needDelivery ? " missing" : "") + "'><label>" + esc(f.l) + (nextMiss.indexOf(f.k) >= 0 ? " <span class='req'>needed next</span>" : "") + (needDelivery ? " <span class='req'>needed</span>" : "") + "</label>" + inputFor(f, shown, d, "data-k") + "</div>";
      }).join("") + "</div>";
      if (g === "Quote") {
        h += companyFactsHtml(d.company_id);
        var qbText = Q.quickBooksDescription(d, S.products);
        if (qbText) h += "<p class='log'><b>QuickBooks description</b><br>" + esc(qbText) + "</p>";
      }
      h += "</fieldset>";
    });
    var cf = S.fields.filter(function (f) { return f.entity === "deal" && f.active; });
    if (cf.length) h += "<fieldset><legend>Custom fields</legend><div class='fields'>" + cf.map(function (f) { return "<div class='f'><label>" + esc(f.label) + "</label>" + customInput(f, (d.custom || {})[f.key]) + "</div>"; }).join("") + "</div></fieldset>";
    var tasks = S.tasks.filter(function (t) { return t.deal_id === d.id; });
    h += "<fieldset><legend>Follow-ups and alerts</legend>" + (tasks.length ? "<ul class='mini'>" + tasks.map(function (t) { return "<li>" + (t.done ? "<s>" : "") + esc(t.title) + (t.done ? "</s>" : "") + " <span class='log'>· " + esc(t.assignee) + ", " + shortDate(t.due) + "</span></li>"; }).join("") + "</ul>" : "<p class='log'>No follow-ups yet.</p>") + "</fieldset>";
    h += notesHtml(d.company_id, d.id);
    var act = S.activity.filter(function (a) { return a.deal_id === d.id && a.kind !== "draft"; });
    h += "<fieldset><legend>History</legend><ul class='log'>" + (act.length ? act.map(function (a) { return "<li>" + shortDate(a.at) + " · " + esc(a.note) + "</li>"; }).join("") : "<li>Created.</li>") + "</ul>" + messageList(d.id, null) + "</fieldset></div>";
    h += "<div class='dfoot'><button class='primary save-close' data-act='deal-save-close' data-id='" + d.id + "' title='Save this deal and quote, then close the panel.'>Save & Close</button>" + (si < S.stages.length - 1 && d.status !== "lost" ? "<button class='ghost' data-act='move' data-id='" + d.id + "' data-to='" + S.stages[si + 1].key + "'>Move to " + esc(S.stages[si + 1].name) + "</button>" : "") + (d.status === "lost" ? "<button class='ghost' data-act='reopen' data-id='" + d.id + "'>Reopen deal</button>" : (!isWon(d) ? "<button class='danger' data-act='lose' data-id='" + d.id + "'>Mark lost</button>" : "")) + "<button class='danger' data-act='delete-deal' data-id='" + d.id + "' title='Any signed-in teammate can delete a test deal. Confirm first. Shipped, invoiced, paid, and QuickBooks-linked deals stay. The company keeps a note of who deleted it.'>Delete deal</button><div class='spacer'></div><button class='ghost' data-act='open-company' data-id='" + (d.company_id || "") + "'>Open company</button></div>";
    var drawerNow = $("#drawer");
    var sameDeal = drawerNow.classList.contains("open") && drawerNow.dataset.deal === String(d.id);
    openDrawer(h, true, sameDeal ? null : { scrollTop: true, pageTop: !!(opts && opts.pageTop) });
    $("#drawer").dataset.deal = d.id;
    $("#drawer").dataset.quote = "";
  }
  function invoiceLink(url) {
    var href = String(url || "").trim();
    if (!href) return "";
    if (!/^https?:\/\//i.test(href)) return "";
    return " <a href='" + esc(href) + "' target='_blank' rel='noopener'>Open</a>";
  }
  function invoiceBoxesHtml(d) {
    var drivenNo = d.driven_invoice || "";
    if (!drivenNo) drivenNo = Ops.invoiceNumbers(d)[0] || "";
    var vendorNo = d.vendor_invoice || d.vendor_po_number || "";
    var vendorUrl = d.vendor_invoice_url || d.bill_url || "";
    var h = "<fieldset><legend>Driven Invoice</legend><div class='fields'>";
    h += "<div class='f'><label>Invoice #</label><input data-inv='driven_invoice' data-deal='" + d.id + "' value='" + esc(drivenNo) + "' aria-label='Driven invoice number'></div>";
    h += "<div class='f'><label>File or link</label><input data-inv='driven_invoice_url' data-deal='" + d.id + "' value='" + esc(d.driven_invoice_url || "") + "' placeholder='Optional file link' aria-label='Driven invoice link'>" + invoiceLink(d.driven_invoice_url) + "</div>";
    h += "</div></fieldset>";
    h += "<fieldset><legend>Vendor Invoice</legend><div class='fields'>";
    h += "<div class='f'><label>Invoice #</label><input data-inv='vendor_invoice' data-deal='" + d.id + "' value='" + esc(vendorNo) + "' aria-label='Vendor invoice number'></div>";
    h += "<div class='f'><label>File or link</label><input data-inv='vendor_invoice_url' data-deal='" + d.id + "' value='" + esc(vendorUrl) + "' placeholder='Optional file link' aria-label='Vendor invoice link'>" + invoiceLink(vendorUrl) + "</div>";
    h += "</div></fieldset>";
    return h;
  }
  async function saveInvoiceField(el) {
    var d = dealById(+el.dataset.deal);
    if (!d) return;
    var key = el.dataset.inv;
    var value = String(el.value || "").trim();
    d[key] = value;
    if (key === "vendor_invoice_url") d.bill_url = value;
    var patch = { custom: dealBag(d) };
    if (key === "vendor_invoice_url") patch.bill_url = value || null;
    var ok = await saveDealColumns(d, patch, key.indexOf("driven") === 0 ? "Driven invoice" : "vendor invoice");
    if (!ok) return false;
    if ($("#drawer").dataset.deal === String(d.id)) openDeal(d.id);
    else if ($("#drawer").dataset.quote === String(d.id)) openQuote(d.id);
    return true;
  }
  async function saveQuoteDelivery(el) {
    var d = dealById(+el.dataset.delivery);
    if (!d) return;
    var value = Ops.normalizeDelivery(el.value) || null;
    d.delivery_method = value;
    var ok = await saveDealColumns(d, { delivery_method: value }, "delivery");
    if (!ok) return false;
    if ($("#drawer").dataset.quote === String(d.id)) openQuote(d.id);
    else if ($("#drawer").dataset.deal === String(d.id)) openDeal(d.id);
    return true;
  }
  function productLinesHtml(d) {
    var lines = linesOf(d);
    var math = dealMath(d);
    var vend = vendorsByName();
    var h = "<fieldset><legend>Products</legend>";
    h += "<p class='log'>Each color or product is its own line. Pick a catalog product, or type a name and a QuickBooks item id when it is not in the catalog. Line sell, cost, and margin are calculated. A blank unit cost stays blank and is not saved as $0. A typed unit cost is saved even when your role cannot see cost; it then shows as Saved (hidden). Freight is added once, and per-line freight counts only on lines in the total. Tick Optional on a line the buyer can leave off. Included starts unchecked. The deal total counts required lines and included optional lines. The customer quote does not include cost or margin. Move to Lost Sale takes that one line off the quote and creates a lost deal for the same company, rep, and contact. The new deal holds only that line. The lost reason names this quote. Both deals get a note. No new pipeline stage is added.</p>";
    if (S.productsNote && !S.products.length) h += "<p class='log'>" + esc(S.productsNote) + "</p>";
    h += "<div class='tablewrap'><table class='qlines'><thead><tr><th>Catalog</th><th>Product or QuickBooks item</th><th>QB item id</th><th>Qty</th><th>Unit</th><th>Vendor</th><th>Unit cost</th><th>Unit sell</th><th>Line sell</th><th>Line cost</th><th>Margin</th><th>Options</th><th></th></tr></thead><tbody>";
    h += lines.map(function (l, i) {
      var catalog = "<select data-dl='" + i + ":product_id'><option value=''>Not in the catalog</option>" + sortedBy(S.products.filter(function (p) { return p.active !== false; }), function (p) { return p.sku ? p.sku + " · " + p.name : p.name; }).map(function (p) {
        return "<option value='" + p.id + "'" + (+l.product_id === p.id ? " selected" : "") + ">" + esc(p.sku ? p.sku + " · " + p.name : p.name) + "</option>";
      }).join("") + "</select>";
      var fig = CRMLines.lineFigures(l);
      var marginText = fig.margin == null || CRMLines.num(l.price) == null ? "—" : (money(fig.margin) + (fig.marginPct == null ? "" : " · " + pct(fig.marginPct)));
      return "<tr" + lineRowClass(l) + "><td>" + catalog + "</td><td><input data-dl='" + i + ":desc' list='qbItemNames' value='" + esc(l.desc || "") + "' placeholder='Colored pallet, blue' aria-label='Product'></td><td><input data-dl='" + i + ":qb_item_id' value='" + esc(l.qb_item_id || "") + "' placeholder='Item id' aria-label='QuickBooks item id'></td><td class='n'><input type='number' step='any' data-dl='" + i + ":qty' value='" + esc(l.qty == null ? "" : l.qty) + "' aria-label='Quantity'></td><td class='s'><select data-dl='" + i + ":unit'>" + Q.UNITS.map(function (u) { return "<option" + ((l.unit || "each") === u ? " selected" : "") + ">" + u + "</option>"; }).join("") + "</select></td><td>" + vendorChoice("data-dl='" + i + ":vendor_id'", vend, l.vendor_id || d.vendor_id, "dl:" + i) + "</td><td class='n'><input type='number' step='any' data-dl='" + i + ":cost' value='" + esc(l.cost == null ? "" : l.cost) + "' placeholder='" + esc(CRMLines.costPlaceholder(l)) + "' aria-label='Unit cost'></td><td class='n'><input type='number' step='any' data-dl='" + i + ":price' value='" + esc(l.price == null ? "" : l.price) + "' aria-label='Unit sell'></td><td class='calc'>" + sellWithFlag(l, fig, money) + "</td><td class='calc'>" + (CRMLines.num(l.qty) == null || fig.cost == null ? "—" : money(fig.cost)) + "</td><td class='calc'>" + marginText + "</td>" + optionControls("dl", i, l) + "<td>" + (lines.length > 1 ? "<button class='linkbtn' data-act='q-del-line' data-id='" + d.id + "' data-i='" + i + "'>Remove</button> " : "") + "<button type='button' class='linkbtn' data-act='q-lose-line' data-id='" + d.id + "' data-i='" + i + "'>Move to Lost Sale</button></td></tr>";
    }).join("");
    h += "</tbody><tfoot><tr><td colspan='8'>Deal total" + (math.freight ? " · freight " + money(math.freight) : "") + "</td><td class='calc'>" + money(math.value) + "</td><td class='calc'>" + (math.cost == null ? "—" : money(math.cost)) + "</td><td class='calc'>" + (math.marginPct == null ? "—" : money(math.grossMargin) + " · " + pct(math.marginPct)) + "</td><td></td><td></td></tr></tfoot></table></div>";
    h += optionalAddonHtml(math, money);
    h += "<datalist id='qbItemNames'>" + sortedBy(S.qbItems || [], "name").map(function (item) { return "<option value='" + esc(item.name) + "'>"; }).join("") + "</datalist>";
    h += "<button class='ghost' data-act='q-add-line' data-id='" + d.id + "'>Add line</button> ";
    h += "<button class='ghost' data-act='q-download' data-id='" + d.id + "'>Download customer quote</button>";
    h += "</fieldset>";
    return h;
  }
  function customInput(f, v) {
    var a = "data-x='" + esc(f.key) + "'";
    if (f.type === "select") return "<select " + a + "><option value=''>Choose…</option>" + (f.options || []).map(function (o) { return "<option" + (v === o ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
    if (f.type === "checkbox") return "<input type='checkbox' " + a + (v ? " checked" : "") + " style='width:auto'>";
    return "<input type='" + (f.type === "number" ? "number" : f.type === "date" ? "date" : "text") + "' " + a + " value='" + esc(v == null ? "" : v) + "'>";
  }
  function messageList(dealId, companyId) {
    if (S.messagesNote && !S.messages.length) return "<p class='log'>" + esc(S.messagesNote) + "</p>";
    var rows = S.messages.filter(function (m) { return (dealId && m.deal_id === dealId) || (companyId && m.company_id === companyId); });
    if (!rows.length) return "<p class='log'>No provider status yet. This page does not send email or texts.</p>";
    return "<ul class='mini'>" + rows.map(function (m) {
      var when = m.status_at || m.created_at;
      return "<li><span class='chip'>" + esc(m.status) + "</span> " + esc(m.channel) + (m.provider ? " · " + esc(m.provider) : "") + "<br><span class='log'>" + esc(m.subject || m.to_address || "") + " · " + esc(when ? String(when).slice(0, 16).replace("T", " ") : "") + (m.provider_message_id ? " · " + esc(m.provider_message_id) : "") + "</span></li>";
    }).join("") + "</ul>";
  }
  function notesHtml(cid, did) {
    var ns = S.activity.filter(function (a) { return a.company_id === cid && (a.kind === "note" || a.kind === "call" || a.kind === "email" || a.kind === "touch" || a.kind === "meeting" || a.kind === "visit") && (did ? a.deal_id === did : true); });
    return "<fieldset><legend>Notes and activity</legend>" + (ns.length ? "<ul class='mini'>" + ns.map(function (n) { return "<li><b>" + esc(n.by || "") + "</b> · " + shortDate(n.at) + " · " + esc(n.kind) + "<br>" + esc(n.note) + "</li>"; }).join("") + "</ul>" : "<p class='log'>Nothing yet.</p>") +
      "<div class='f'><textarea id='noteText' data-note-co='" + cid + "' data-note-deal='" + (did || "") + "' placeholder='Quick note'></textarea></div><button class='primary' data-act='post-note'>Post note</button></fieldset>";
  }

  function vCompanies() {
    var q = coQ.toLowerCase();
    var list = sortedBy(S.companies.filter(function (c) {
      if (c.archived_at) return false;
      var kindOk = coFilter === "all" || (coFilter === "vendor" ? c.kind === "vendor" : c.list === coFilter && c.kind !== "vendor");
      var blob = (c.name + " " + c.billing + " " + ((c.custom && c.custom.phone) || "") + " " + S.contacts.filter(function (x) { return x.company_id === c.id; }).map(function (x) { return x.name + " " + x.email + " " + x.phone; }).join(" ")).toLowerCase();
      return kindOk && (!q || blob.indexOf(q) >= 0);
    }), "name");
    var h = "<div class='bar'><input type='search' id='q' placeholder='Search companies, contacts, addresses' value='" + esc(coQ) + "'><div class='filters'>" + [["all", "All"], ["active", "Active customers"], ["potential", "Potential customers"], ["vendor", "Vendors"]].map(function (x) { return "<button data-act='cof' data-v='" + x[0] + "' aria-pressed='" + (coFilter === x[0]) + "'>" + x[1] + "</button>"; }).join("") + "</div><div class='spacer'></div><button class='ghost' data-act='add-target'>Add from target list</button><button class='primary' data-act='new-company'>New company</button></div>";
    if (S.targetsNote) h += "<p class='banner'>" + esc(S.targetsNote) + "</p>";
    h += "<div class='panel tablewrap'><table class='stack-table'><thead><tr><th>Company</th><th>Type</th><th>Owner</th><th>Last contact</th><th>Open deals</th><th>Status</th></tr></thead><tbody>";
    h += list.length ? list.map(function (c) {
      var open = S.deals.filter(function (d) { return d.company_id === c.id && d.status !== "lost" && d.stage !== "paid"; });
      var age = c.last ? between(c.last, TODAY) : null;
      var late = age != null && ((c.list === "active" && age >= 14) || (c.list === "potential" && age >= 30));
      var portal = window.CRMPortal && CRMPortal.linked(c.id);
      var reach = reachFor(c.id, null, "");
      var phones = "";
      if (reach.phone || reach.email) phones = "<div class='co-reach'>" + (reach.who ? esc(reach.who) + " · " : "") + (window.CRMToday && CRMToday.telHref(reach.phone) ? "<a href='" + esc(CRMToday.telHref(reach.phone)) + "'>" + esc(reach.phone) + "</a>" : esc(reach.phone || "")) + (reach.email ? " · <a href='mailto:" + esc(reach.email) + "'>" + esc(reach.email) + "</a>" : "") + "</div>";
      return "<tr class='click' data-open-company='" + c.id + "'><td data-label='Company'><b>" + esc(c.name) + "</b>" + (portal ? " <span class='chip active'>Portal</span>" : "") + phones + "</td><td data-label='Type'><span class='chip " + (c.kind === "vendor" ? "vendor" : c.list === "active" ? "active" : "") + "'>" + (c.kind === "vendor" ? "Vendor" : c.list === "active" ? "Active" : "Potential") + "</span></td><td data-label='Owner'>" + esc(c.owner) + "</td><td data-label='Last contact' class='" + (late ? "late" : "") + "'>" + (age == null ? "—" : age === 0 ? "Today" : age + " days ago") + "</td><td data-label='Open deals'>" + (open.length ? open.length + " · " + money(open.reduce(function (a, d) { return a + val(d); }, 0)) : "—") + "</td><td data-label='Status'>" + esc(c.status) + (c.alert_amber ? " <span class='chip'>Alert Amber</span>" : "") + (c.ready_for_qb ? " <span class='chip active'>Ready for QuickBooks</span>" : "") + "</td></tr>";
    }).join("") : "<tr><td colspan='6' class='empty'>No companies yet.</td></tr>";
    h += "</tbody></table></div>";
    if (canArchive()) {
      var archived = sortedBy(S.companies.filter(function (c) { return c.archived_at; }), "name");
      h += "<div class='sect' style='margin-top:18px'><h2>Archived</h2><p class='log'>Hidden from lists, pickers, and reports. Restore puts the record and its linked deals back.</p><div class='panel'>" + (archived.length ? archived.map(function (c) { return "<div class='cf'><div><b>" + esc(c.name) + "</b> <span class='log'>" + (c.kind === "vendor" ? "Vendor" : "Customer") + (c.archived_by ? " · archived by " + esc(c.archived_by) : "") + "</span></div><button class='ghost' data-act='restore-company' data-id='" + c.id + "'>Restore " + esc(c.name) + "</button></div>"; }).join("") : "<div class='empty'>Nothing archived.</div>") + "</div></div>";
    }
    $("#view").innerHTML = h;
    $("#q").addEventListener("input", function (e) { coQ = e.target.value; var p = e.target.selectionStart; vCompanies(); var q2 = $("#q"); q2.focus(); if (p != null) q2.setSelectionRange(p, p); });
  }
  function openCompany(id) {
    var c = co(id); if (!c) return;
    syncReadyFlags(c);
    function f(k, l, t) {
      if (t === "kind") return "<div class='f'><label>" + l + "</label><select data-k='kind'>" + [["customer", "Customer"], ["prospect", "Prospect"], ["vendor", "Vendor"]].map(function (o) { return "<option value='" + o[0] + "'" + (c.kind === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>";
      if (t === "list") return "<div class='f'><label>" + l + "</label><select data-k='list'>" + [["active", "Active customers"], ["potential", "Potential customers"], ["none", "Not in a follow-up list"]].map(function (o) { return "<option value='" + o[0] + "'" + (c.list === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>";
      if (t === "rep") return "<div class='f'><label>" + l + "</label><select data-k='owner'><option value=''>None</option>" + reps().map(function (r) { return "<option" + (c.owner === r ? " selected" : "") + ">" + esc(r) + "</option>"; }).join("") + "</select></div>";
      if (t === "area") return "<div class='f wide'><label>" + l + "</label><textarea data-k='" + k + "'>" + esc(c[k]) + "</textarea></div>";
      if (t === "date") return "<div class='f'><label>" + l + "</label><input type='date' data-k='" + k + "' value='" + esc(c[k] || "") + "'></div>";
      return "<div class='f" + (k === "name" || k === "billing" || k === "status" ? " wide" : "") + "'><label>" + l + "</label><input data-k='" + k + "' value='" + esc(c[k] || "") + "'></div>";
    }
    var ships = sortedBy(S.shipTos.filter(function (s) { return s.company_id === c.id; }), function (s) { return (s.label || "") + " " + (s.address || ""); });
    var cons = sortedBy(S.contacts.filter(function (x) { return x.company_id === c.id; }), "name");
    var deals = S.deals.filter(function (d) { return d.company_id === c.id || d.vendor_id === c.id; }).slice().sort(cmpDeal);
    var portalHtml = window.CRMPortal ? CRMPortal.forCompany(c.id, portalCtx()) : "";
    var h = "<div class='dhead'><div style='flex:1'><div class='sub'>" + (c.kind === "vendor" ? "Vendor" : c.kind === "prospect" ? "Prospect" : "Customer") + "</div><h2>" + esc(c.name) + "</h2></div><button class='ghost' data-act='close'>Close</button></div><div class='dbody'>";
    if (portalHtml) h += portalHtml;
    h += "<fieldset><legend>Company</legend><div class='fields'>" + f("name", "Company name") + f("kind", "Type", "kind") + f("list", "Follow-up list", "list") + f("owner", "Owner", "rep") + f("last", "Last contact", "date") + f("billing", "Billing address") + f("status", "Live status") + f("notes", "Notes", "area") + "</div></fieldset>";
    var st = setupStatus(c);
    h += "<fieldset><legend>" + (c.kind === "vendor" ? "Vendor setup" : "Customer setup") + " <span class='log'>" + (c.setup_started ? st.done + " of " + st.total : "not started") + "</span></legend>";
    if (!c.setup_started) h += "<p class='log'><button class='linkbtn' data-act='start-setup' data-id='" + c.id + "'>Start setup</button></p>";
    h += "<div class='prog'><span style='width:" + (st.total ? Math.round(st.done / st.total * 100) : 0) + "%'></span></div><ul class='mini'>" + setupList(c).map(function (it) {
      var ok = itemDone(c, it);
      return "<li class='si'><label class='switch'><input type='checkbox'" + (it.auto ? " disabled" : " data-setup='" + it.key + "' data-id='" + c.id + "'") + (ok ? " checked" : "") + "> <span>" + esc(it.label) + "</span></label>" + (c.kind === "vendor" && it.key === "w9" && c.alert_amber ? " <span class='chip'>Alert Amber</span>" : "") + "</li>";
    }).join("") + "</ul>";
    h += (c.ready_for_qb ? "<span class='chip active'>Ready for QuickBooks</span> " : "") + (c.qb_id ? "<span class='chip active'>Marked in QuickBooks (" + esc(c.qb_id) + ")</span>" : "<button class='ghost' data-act='qb-mark' data-id='" + c.id + "'>Mark ready / set up in QuickBooks</button>");
    h += "<p class='log'>Checklist ticks save on this company. QuickBooks itself is not updated.</p></fieldset>";
    h += "<fieldset><legend>Ship-to addresses</legend><ul class='mini'>" + (ships.length ? ships.map(function (s) { return "<li><b>" + esc(s.label) + "</b> · " + esc(s.address) + " <button class='linkbtn' data-act='del-ship' data-id='" + s.id + "'>Remove</button></li>"; }).join("") : "<li class='log'>None yet.</li>") + "</ul><div class='addrow' style='grid-template-columns:1fr 2fr auto'><input id='nsLabel' placeholder='Label'><input id='nsAddr' placeholder='Full address'><button class='ghost' data-act='add-ship' data-id='" + c.id + "'>Add</button></div></fieldset>";
    var editing = S.contacts.find(function (x) { return x.id === editingContactId && x.company_id === c.id; }) || null;
    h += "<fieldset><legend>Contacts</legend><ul class='mini'>" + (cons.length ? cons.map(function (x) { return "<li><b>" + esc(x.name) + "</b> · " + esc(x.role) + "<br><span class='log'>" + esc(x.email) + (x.phone ? " · " + esc(x.phone) : "") + "</span> <label class='switch' style='display:inline-flex'><input type='checkbox' data-textok='" + x.id + "'" + (c.textOk[x.id] ? " checked" : "") + "> OK to text</label> <button class='linkbtn' data-act='edit-contact' data-id='" + x.id + "'>Edit</button> <button class='linkbtn' data-act='del-contact' data-id='" + x.id + "'>Remove</button></li>"; }).join("") : "<li class='log'>No contacts yet.</li>") + "</ul>";
    if (editing) {
      h += "<div class='addrow' style='grid-template-columns:repeat(4,1fr) auto auto'><input id='ncRole' placeholder='Role' value='" + esc(editing.role) + "'><input id='ncName' placeholder='Name' value='" + esc(editing.name) + "'><input id='ncEmail' placeholder='Email' value='" + esc(editing.email) + "'><input id='ncPhone' placeholder='Phone' value='" + esc(editing.phone) + "'><button class='primary' data-act='save-contact' data-id='" + editing.id + "'>Save</button><button class='ghost' data-act='cancel-edit-contact' data-id='" + c.id + "'>Cancel</button></div></fieldset>";
    } else {
      h += "<div class='addrow'><input id='ncRole' placeholder='Role'><input id='ncName' placeholder='Name'><input id='ncEmail' placeholder='Email'><input id='ncPhone' placeholder='Phone'><button class='ghost' data-act='add-contact' data-id='" + c.id + "'>Add</button></div></fieldset>";
    }
    if (c.kind !== "vendor") {
      var sqs = sequences();
      var ens = c.enrollments || [];
      h += "<fieldset><legend>Sequences</legend><ul class='mini'>" + (ens.length ? ens.map(function (e) { return "<li>" + esc(e.sequence_name) + " · " + esc(e.status) + "</li>"; }).join("") : "<li class='log'>Not in a sequence.</li>") + "</ul><div style='display:flex;gap:8px'><select id='enSeq'>" + sqs.map(function (s) { return "<option>" + esc(s.name) + "</option>"; }).join("") + "</select><button class='ghost' data-act='seq-enroll' data-id='" + c.id + "'>Start sequence</button></div></fieldset>";
    }
    h += "<fieldset><legend>Deals</legend><ul class='mini'>" + (deals.length ? deals.map(function (d) { return "<li><button class='linkbtn' data-open-deal='" + d.id + "'>" + esc(dealTitle(d)) + "</button> · " + esc(d.status === "lost" ? "Lost" : stageName(d.stage)) + "</li>"; }).join("") : "<li class='log'>No deals yet.</li>") + "</ul></fieldset>";
    var touches = S.outreach.filter(function (o) { return (o.company || "").toLowerCase() === c.name.toLowerCase(); }).slice(0, 8);
    if (touches.length) h += "<fieldset><legend>Outreach log</legend><p class='log'>Read only. This page does not send outreach.</p><ul class='mini'>" + touches.map(function (o) { return "<li>" + esc(o.contact || "") + " · " + esc(o.status || "") + "<br><span class='log'>" + esc(o.notes || "") + "</span></li>"; }).join("") + "</ul></fieldset>";
    h += "<fieldset><legend>Email and text status</legend>" + messageList(null, c.id) + "</fieldset>";
    h += notesHtml(c.id, null);
    h += packetSection(c.kind === "vendor" ? "vendor" : "customer", c.kind === "vendor" ? "Vendor paperwork" : "Customer paperwork", c.kind === "vendor" ? PACKET.vtemplate : PACKET.template);
    h += "</div><div class='dfoot'>" + (c.kind !== "vendor" ? "<button class='primary' data-act='quick-log' data-kind='call' data-id='" + c.id + "'>Log call</button><button class='ghost' data-act='quick-log' data-kind='email' data-id='" + c.id + "'>Log email</button><button class='ghost' data-act='quick-log' data-kind='touch' data-id='" + c.id + "'>Log touch</button><button class='ghost' data-act='new-quote' data-company='" + c.id + "'>New quote</button><button class='ghost' data-act='new-deal' data-company='" + c.id + "'>New deal</button>" : "") + (canArchive() && !c.archived_at ? "<button class='danger' data-act='archive-company' data-id='" + c.id + "'>Archive " + esc(c.name) + "</button>" : "") + "</div>";
    openDrawer(h, !!portalHtml);
    $("#drawer").dataset.company = c.id;
  }

  var packetBusy = false;
  function packetSection(kind, title, names) {
    if (!window.CRMForms) return "<div class='sect'><h2>" + esc(title) + "</h2><p class='banner'>Reload the page to download setup packet files.</p></div>";
    return CRMForms.section({ kind: kind, title: title, names: names });
  }
  function setPacketStatus(kind, text, bad) {
    var el = document.getElementById("packet-status-" + (kind === "vendor" ? "vendor" : "customer"));
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("bad", !!bad);
  }
  function clickSave(href, name) {
    var a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  async function openPacketUrl(url, name) {
    var saved = false;
    try {
      var res = await fetch(url);
      if (res.ok) {
        var blob = await res.blob();
        var objectUrl = URL.createObjectURL(blob);
        clickSave(objectUrl, name);
        setTimeout(function () { URL.revokeObjectURL(objectUrl); }, 60000);
        saved = true;
      }
    } catch (e) { /* the signed link still carries the file name */ }
    if (!saved) clickSave(url, name);
  }
  async function downloadPacket(kind, onlyNames) {
    if (packetBusy) return;
    if (!window.CRMForms || !window.CRMDB || !CRMDB.db || !CRMDB.db.storage) {
      toast("Setup packet downloads did not load. Reload the page.", "bad");
      return;
    }
    var folder = kind === "vendor" ? "vendor" : "customer";
    var names = folder === "vendor" ? PACKET.vtemplate : PACKET.template;
    var list = onlyNames && onlyNames.length && onlyNames[0] && onlyNames[0].path ? onlyNames : CRMForms.files(folder, onlyNames && onlyNames.length ? onlyNames : names);
    packetBusy = true;
    setPacketStatus(folder, list.length === 1 ? "Preparing " + list[0].name + "…" : "Preparing " + list.length + " files…", false);
    try {
      var result = await CRMForms.download(list, {
        getSession: function () { return CRMDB.db.auth.getSession(); },
        storage: CRMDB.db.storage,
        openUrl: openPacketUrl
      });
      setPacketStatus(folder, result.message, !result.ok);
      toast(result.message, result.ok ? "" : "bad");
    } catch (err) {
      var text = "Could not download the setup packet. " + ((err && err.message) || "Try again.");
      setPacketStatus(folder, text, true);
      toast(text, "bad");
    } finally {
      packetBusy = false;
    }
  }

  function vDocs() {
    var rows = sortedBy(S.companies.filter(function (c) { return !c.archived_at && c.kind !== "vendor" && (c.kind === "customer" || c.setup_started); }).map(function (c) { return { c: c, st: setupStatus(c) }; }), function (r) { return r.c.name; });
    var h = "<div class='grid2'><div class='sect'><h2>Customer setup</h2><p class='lead'>Checklist state saves on the company. Alerts become follow-ups or drafts. Nothing is emailed.</p><div class='panel tablewrap'><table><thead><tr><th>Customer</th><th>Progress</th><th>Still missing</th></tr></thead><tbody>" + (rows.length ? rows.map(function (r) { return "<tr class='click' data-open-company='" + r.c.id + "'><td><b>" + esc(r.c.name) + "</b></td><td>" + r.st.done + " of " + r.st.total + "</td><td>" + (r.st.missing.length ? esc(r.st.missing.join(", ")) : "<span class='mg-good'>Complete</span>") + "</td></tr>"; }).join("") : "<tr><td colspan='3' class='empty'>No customers in setup.</td></tr>") + "</tbody></table></div></div>";
    h += packetSection("customer", "Setup packet", PACKET.template) + "</div>";
    var vrows = sortedBy(S.companies.filter(function (c) { return !c.archived_at && c.kind === "vendor"; }).map(function (c) { syncReadyFlags(c); return { c: c, st: setupStatus(c) }; }), function (r) { return r.c.name; });
    h += "<div class='grid2' style='margin-top:28px'><div class='sect'><h2>Vendor setup</h2><p class='lead'>When the vendor form and W-9 are both checked, the company is flagged Alert Amber and Ready for QuickBooks.</p><div class='panel tablewrap'><table><thead><tr><th>Vendor</th><th>Progress</th><th>Flags</th></tr></thead><tbody>" + (vrows.length ? vrows.map(function (r) { return "<tr class='click' data-open-company='" + r.c.id + "'><td><b>" + esc(r.c.name) + "</b></td><td>" + r.st.done + " of " + r.st.total + "</td><td>" + (r.c.alert_amber ? "<span class='chip'>Alert Amber</span> " : "") + (r.c.ready_for_qb ? "<span class='chip active'>Ready for QuickBooks</span>" : "") + (r.c.qb_id ? "<span class='chip active'>Marked</span>" : "") + "</td></tr>"; }).join("") : "<tr><td colspan='3' class='empty'>No vendors yet.</td></tr>") + "</tbody></table></div></div>";
    h += packetSection("vendor", "Vendor packet", PACKET.vtemplate) + "</div>";
    $("#view").innerHTML = h;
  }

  function reachFor(companyId, dealId, plannedNote) {
    var company = companyId ? co(companyId) : null;
    var parsed = window.CRMToday ? CRMToday.parsePlanned(plannedNote || "") : { contact: "", phone: "", email: "", town: "" };
    var cons = S.contacts.filter(function (x) { return x.company_id === companyId; });
    var deal = dealId ? dealById(dealId) : null;
    var contact = null;
    if (deal && deal.contact_id) contact = cons.find(function (x) { return x.id === +deal.contact_id; }) || null;
    if (!contact && parsed.contact) {
      var want = parsed.contact.split("(")[0].split(",")[0].trim().toLowerCase();
      if (want) contact = cons.find(function (x) { return String(x.name || "").toLowerCase().indexOf(want) >= 0 || want.indexOf(String(x.name || "").toLowerCase()) >= 0; }) || null;
    }
    if (!contact) contact = cons.find(function (x) { return x.phone; }) || cons[0] || null;
    return {
      company: company,
      phone: parsed.phone || (contact && contact.phone) || (company && company.custom && company.custom.phone) || "",
      email: parsed.email || (contact && contact.email) || "",
      who: parsed.contact || (contact && contact.name) || "",
      town: parsed.town || ""
    };
  }
  function phoneLinks(phone, email) {
    var tel = window.CRMToday ? CRMToday.telHref(phone) : "";
    var h = "";
    if (tel) h += "<a class='today-call' href='" + esc(tel) + "'>Call " + esc(phone) + "</a>";
    else h += "<span class='today-mail'>No phone on file</span>";
    if (email) h += "<a class='today-mail' href='mailto:" + esc(email) + "'>Email " + esc(email) + "</a>";
    return h;
  }
  function vToday() {
    if (!window.CRMToday) { $("#view").innerHTML = "<p class='banner'>Today did not load. Reload the page.</p>"; return; }
    if (todayWho == null) todayWho = meName();
    var people = teamByName();
    var rows = CRMToday.items({ tasks: S.tasks, activity: S.activity, today: TODAY, who: todayWho });
    var hits = CRMToday.searchCompanies(S.companies, S.contacts, todayQ);
    var canClear = !!todayWho && todayWho === meName();
    if (!canClear) todayPick = {};
    pruneTodayPick(rows);
    var picked = todayPickedRows(rows).length;
    var h = "<div class='bar'><input class='today-search' type='search' id='todayQ' placeholder='Find a company and its phone' value='" + esc(todayQ) + "' autocomplete='off' enterkeyhint='search'><select id='todayWho'><option value=''" + (todayWho === "" ? " selected" : "") + ">Everyone</option>" + people.map(function (p) { return "<option" + (todayWho === p.name ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></div>";
    h += clearBar("today", canClear, picked, !todayWho ? "Pick yourself in Who before clearing." : (canClear ? "Tick items to clear them." : "You can clear only your own Today list."));
    h += "<p class='log'>Today's calls are first. Earlier ones sit under This week, Last week, and Older. Call opens the phone. An outcome is saved on the company the same way Log call is, and the follow-up closes or moves to the next weekday.</p>";
    if (todayQ.trim()) {
      h += "<div class='tgroup'><h2>Companies</h2>";
      h += hits.length ? hits.map(function (hit) {
        var lines = hit.phones.length ? hit.phones.map(function (p) {
          return "<div class='today-reach'>" + (p.name && p.name !== hit.name ? "<span class='today-who'>" + esc(p.name) + "</span>" : "") + phoneLinks(p.phone, p.email) + "</div>";
        }).join("") : "<p class='log'>No phone on file.</p>";
        return "<article class='today-hit'><h2>" + esc(hit.name) + "</h2>" + lines + "<button class='linkbtn' type='button' data-open-company='" + hit.id + "'>Open company</button></article>";
      }).join("") : "<p class='empty'>No company matches that search.</p>";
      h += "</div>";
    }
    var openBands = {};
    document.querySelectorAll("details.today-fold[open]").forEach(function (el) { openBands[el.dataset.band] = true; });
    var packed = CRMToday.groups(rows, TODAY);
    function todayCard(row) {
      var reach = reachFor(row.companyId, row.dealId, row.note);
      var name = reach.company ? reach.company.name : "No company";
      var when = row.due === TODAY ? "Today" : shortDate(row.due);
      var kicker = (row.overdue ? "Overdue" : "Due today") + " · " + when + " · " + (row.type === "call" ? "Planned call" : "Follow-up");
      var actions = CRMToday.outcomes().map(function (spec) {
        return "<button type='button' class='ghost' data-act='today-out' data-out='" + spec.key + "' data-item='" + row.type + "' data-id='" + row.id + "'>" + esc(spec.label) + "</button>";
      }).join("");
      var extra = "";
      if (row.type === "call" && row.note) extra = "<details class='today-note'><summary>Call notes</summary><p class='log'>" + esc(row.note) + "</p></details>";
      var pick = canClear ? "<label class='pick'><input type='checkbox' data-pick='today' data-type='" + row.type + "' data-id='" + row.id + "'" + (todayPick[row.type + ":" + row.id] ? " checked" : "") + "> Select</label>" : "";
      return "<article class='today-card " + (row.overdue ? "late" : "due") + "'>" + pick + "<div class='today-kicker'>" + esc(kicker) + "</div><h2>" + esc(name) + "</h2>" + (reach.who ? "<p class='today-who'>" + esc(reach.who) + (reach.town ? " · " + esc(reach.town) : "") + "</p>" : "") + "<p class='today-title'>" + esc(row.title) + "</p><div class='today-reach'>" + phoneLinks(reach.phone, reach.email) + "</div><div class='today-actions'>" + actions + "</div>" + extra + (row.companyId ? "<p style='margin:10px 0 0'><button class='linkbtn' type='button' data-open-company='" + row.companyId + "'>Open company</button></p>" : "") + (row.dealId ? "<button class='linkbtn' type='button' data-open-deal='" + row.dealId + "'>Open deal</button>" : "") + "</article>";
    }
    if (packed.today.length) h += "<div class='clear-group'><h2>Today <span class='log'>" + packed.today.length + "</span></h2>" + groupPickButtons("today", "today", canClear) + "</div>" + packed.today.map(todayCard).join("");
    else h += "<p class='empty'>Nothing due today.</p>";
    packed.overdue.forEach(function (band) {
      h += "<details class='today-fold'" + (openBands[band.key] ? " open" : "") + " data-band='" + band.key + "'><summary>" + esc(band.label) + " <span class='log'>" + band.rows.length + "</span></summary>" + groupPickButtons("today", band.key, canClear) + band.rows.map(todayCard).join("") + "</details>";
    });
    $("#view").innerHTML = h;
    $("#todayQ").addEventListener("input", function (e) {
      todayQ = e.target.value;
      var p = e.target.selectionStart;
      vToday();
      var box = $("#todayQ");
      if (!box) return;
      box.focus();
      if (p != null) box.setSelectionRange(p, p);
    });
    $("#todayWho").addEventListener("change", function (e) { todayWho = e.target.value; todayPick = {}; vToday(); });
    bindPicks("today");
  }

  function vTasks() {
    if (taskWho == null) taskWho = meName();
    var mine = S.tasks.filter(function (t) { return !taskWho || t.assignee === taskWho; });
    var groups = [["Overdue", function (t) { return !t.done && t.due < TODAY; }], ["Today", function (t) { return !t.done && t.due === TODAY; }], ["Coming up", function (t) { return !t.done && t.due > TODAY; }], ["Done", function (t) { return t.done; }]];
    var canClearFollowups = !!taskWho && taskWho === meName();
    if (!canClearFollowups) followPick = {};
    pruneFollowPick();
    var followPicked = followupClearRows().filter(function (task) { return followPick[String(task.id)]; }).length;
    var h = "<div class='bar'><button type='button' class='" + (taskWho === meName() ? "primary" : "ghost") + "' data-act='my-followups'>My follow-ups</button><select id='pf'><option value=''>Everyone</option>" + teamByName().map(function (p) { return "<option" + (taskWho === p.name ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select><span class='log'>Auto items are follow-ups or drafts. Nothing is emailed or texted.</span></div>";
    h += clearBar("followups", canClearFollowups, followPicked, !taskWho ? "Pick yourself before clearing." : (canClearFollowups ? "Tick items to clear them." : "You can clear only your own follow-ups."));
    h += "<div class='grid2'><div>";
    groups.forEach(function (g) {
      var ts = mine.filter(g[1]).sort(function (a, b) { return a.due < b.due ? -1 : 1; });
      if (g[0] === "Done" && !ts.length) return;
      var shown = ts.slice(0, g[0] === "Done" ? 12 : 99);
      h += "<div class='tgroup'><div class='clear-group'><h2>" + g[0] + " <span class='log'>" + ts.length + "</span></h2>" + (g[0] === "Done" ? "" : groupPickButtons("followups", g[0], canClearFollowups)) + "</div><div class='panel'>" + (shown.length ? shown.map(function (t) {
        var pick = canClearFollowups && !t.done ? "<label class='pick'><input type='checkbox' data-pick='followups' data-id='" + t.id + "'" + (followPick[String(t.id)] ? " checked" : "") + "> Select</label>" : "";
        return "<div class='task" + (t.done ? " done" : "") + "'><input type='checkbox' data-act='toggle-task' data-id='" + t.id + "'" + (t.done ? " checked" : "") + " aria-label='Done'>" + pick + "<div class='tt'><div>" + esc(t.title) + (t.rule_id || (t.dedupe_key || "").indexOf("draft:") === 0 ? "<span class='auto'>Auto</span>" : "") + "</div><div class='tm'>" + esc(t.assignee) + " · due " + (t.due === TODAY ? "today" : shortDate(t.due)) + (t.deal_id ? " · <button class='linkbtn' data-open-deal='" + t.deal_id + "'>Open deal</button>" : "") + "</div></div></div>";
      }).join("") : "<div class='empty'>Nothing here.</div>") + "</div></div>";
    });
    h += "</div><div class='sect'><h2>Add a follow-up</h2><div class='panel' style='padding:14px'><div class='fields'><div class='f wide'><label>Follow-up</label><input id='ntTitle'></div><div class='f'><label>Who</label><select id='ntWho'>" + teamByName().map(function (p) { return "<option>" + esc(p.name) + "</option>"; }).join("") + "</select></div><div class='f'><label>Due</label><input type='date' id='ntDue' value='" + TODAY + "'></div></div><div class='mactions'><button class='primary' data-act='add-task'>Add follow-up</button></div></div></div></div>";
    $("#view").innerHTML = h;
    $("#pf").addEventListener("change", function (e) { taskWho = e.target.value; followPick = {}; vTasks(); });
    bindPicks("followups");
  }

  function vCalendar() {
    var base = calMonth ? new Date(calMonth + "-01T00:00:00") : new Date(T.getFullYear(), T.getMonth(), 1);
    var y = base.getFullYear(), m = base.getMonth();
    var first = new Date(y, m, 1);
    var start = new Date(first); start.setDate(1 - first.getDay());
    var evs = {};
    S.deals.filter(function (d) { return d.status !== "lost" && SI(d.stage) >= WON() && dealMatches(d); }).forEach(function (d) {
      if (d.est_ship_date) (evs[d.est_ship_date] = evs[d.est_ship_date] || []).push({ d: d, t: "Ships", c: "" });
      if (d.est_delivery_date) (evs[d.est_delivery_date] = evs[d.est_delivery_date] || []).push({ d: d, t: "Delivers", c: "del" });
    });
    var h = "<div class='bar'><button class='ghost' data-act='month' data-n='-1'>Previous</button><h2 class='cond' style='font-size:24px;min-width:190px;text-align:center'>" + first.toLocaleDateString("en-US", { month: "long", year: "numeric" }) + "</h2><button class='ghost' data-act='month' data-n='1'>Next</button><button class='ghost' data-act='month' data-n='0'>This month</button><div class='spacer'></div><span class='log'>Ship and delivery dates from deals. Nothing is sent to Google Calendar.</span></div>";
    h += "<div class='tablewrap'><div class='cal'>" + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (x) { return "<div class='dow'>" + x + "</div>"; }).join("");
    for (var i = 0; i < 42; i++) {
      var x = new Date(start); x.setDate(start.getDate() + i); var k = iso(x);
      h += "<div class='day" + (x.getMonth() !== m ? " out" : "") + (k === TODAY ? " today" : "") + "'><div class='num'>" + x.getDate() + "</div>" + (evs[k] || []).slice().sort(function (a, b) { return cmpDeal(a.d, b.d); }).map(function (e) { return "<button class='ev " + e.c + "' data-open-deal='" + e.d.id + "'>" + e.t + ": " + esc(dealTitle(e.d)) + "</button>"; }).join("") + "</div>";
    }
    h += "</div></div>";
    $("#view").innerHTML = h;
  }

  function viewLines(d) {
    if (d.quote && d.quote.lines && d.quote.lines.length) return d.quote.lines;
    return [{ desc: d.description || "", qty: d.quantity, unit: "", vendor_id: d.vendor_id, cost: d.vendor_price_per_unit, price: d.price_per_unit, freight: d.freight, category: "", invoice_number: "", line_date: d.won_at || d.stage_changed_at || "", sales_rep: d.sales_rep || "", product_id: null }];
  }
  function orderRows() {
    var vendors = vendorsByName();
    var customers = customersByName();
    var rows = [];
    S.deals.forEach(function (d) {
      if (d.status === "lost") return;
      if ((co(d.company_id) || {}).archived_at) return;
      var open = SI(d.stage) >= WON() && !d.paid_date;
      var paid = !!d.paid_date && SI(d.stage) >= WON();
      if (orderF.scope === "open" && !open) return;
      if (orderF.scope === "paid" && !paid) return;
      viewLines(d).forEach(function (l, i) {
        if (!CRMLines.countsInTotal(l)) return;
        var customer = co(d.company_id);
        var vendor = co(l.vendor_id);
        var freightShown = Orders.shownFreight(l.freight, d.quote && d.quote.freight, d.freight);
        var calc = Orders.calc({ qty: l.qty, price: l.price, cost: l.cost, freight: freightShown });
        var linkedBill = window.CRMSupply && CRMSupply.billNumber ? CRMSupply.billNumber(d.id) : "";
        var vendorInv = Orders.vendorInvoiceValue(d.vendor_invoice, linkedBill);
        rows.push({
          dealId: d.id, index: i, line: l, calc: calc,
          lineDate: l.line_date || d.won_at || d.stage_changed_at || "",
          customerId: d.company_id, customer: customer ? customer.name : "",
          description: l.desc || "", invoice: l.invoice_number || "",
          rep: l.sales_rep || (d.quote && d.quote.rep) || d.sales_rep || "",
          category: l.category || "", vendorId: l.vendor_id || "", vendor: vendor ? vendor.name : "",
          qty: l.qty, unit: l.unit || "", vendorPrice: l.cost, freight: freightShown, sellPrice: l.price,
          stage: stageName(d.stage), po: d.customer_po_number || "",
          drivenPo: d.driven_po_url || "",
          vendorInvoice: vendorInv.value, vendorInvoiceLocked: vendorInv.locked,
          estShip: d.est_ship_date || "", estDelivery: d.est_delivery_date || "",
          invoiceSent: d.invoice_sent_date || "", paid: d.paid_date || ""
        });
      });
    });
    var q = (orderF.q || "").toLowerCase();
    rows = rows.filter(function (r) {
      if (orderF.customer && String(r.customerId) !== String(orderF.customer)) return false;
      if (orderF.rep && r.rep !== orderF.rep) return false;
      if (orderF.category && r.category !== orderF.category) return false;
      if (orderF.vendor && String(r.vendorId) !== String(orderF.vendor)) return false;
      if (q && (r.customer + " " + r.description + " " + r.invoice + " " + r.vendor + " " + r.drivenPo + " " + r.vendorInvoice).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var dir = orderF.dir;
    var key = orderF.sort;
    rows.sort(function (a, b) {
      var av = a[key], bv = b[key];
      if (av == null || av === "") return 1;
      if (bv == null || bv === "") return -1;
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return cmpName(av, bv) * dir;
    });
    return { rows: rows, customers: customers, vendors: vendors };
  }
  function vOrders() {
    var place = null;
    var view = $("#view");
    if (view && window.CRMFormFocus && view.querySelector(".olog")) {
      place = CRMFormFocus.capture(view, document.activeElement);
    }
    var pack = orderRows();
    var rows = pack.rows;
    var tot = Orders.totals(rows);
    function th(label, key) {
      var mark = orderF.sort === key ? (orderF.dir > 0 ? " ↑" : " ↓") : "";
      return "<th data-sort='" + key + "'>" + esc(label) + mark + "</th>";
    }
    function sel(list, val, attr, label) {
      return "<select " + attr + "><option value=''>Choose…</option>" + list.map(function (o) {
        var id = o.id != null ? o.id : o;
        var name = o.name || o;
        return "<option value='" + esc(id) + "'" + (String(val) === String(id) ? " selected" : "") + ">" + esc(label ? label(o) : name) + "</option>";
      }).join("") + "</select>";
    }
    var h = "<div class='bar'><input type='search' id='oq' placeholder='Customer, product, invoice' value='" + esc(orderF.q) + "'>";
    h += "<select id='ocust'><option value=''>All customers</option>" + pack.customers.map(function (c) { return "<option value='" + c.id + "'" + (String(orderF.customer) === String(c.id) ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select>";
    h += "<select id='orep'><option value=''>All reps</option>" + repOptions().map(function (r) { return "<option" + (orderF.rep === r ? " selected" : "") + ">" + esc(r) + "</option>"; }).join("") + "</select>";
    h += "<select id='ocat'><option value=''>All categories</option>" + categoryOptions(orderF.category) + "</select>";
    h += "<select id='ovend'><option value=''>All vendors</option>" + pack.vendors.map(function (c) { return "<option value='" + c.id + "'" + (String(orderF.vendor) === String(c.id) ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select>";
    h += "<select id='oscope'><option value='open'" + (orderF.scope === "open" ? " selected" : "") + ">Open (not paid)</option><option value='paid'" + (orderF.scope === "paid" ? " selected" : "") + ">Paid</option><option value='all'" + (orderF.scope === "all" ? " selected" : "") + ">All lines</option></select>";
    h += "<button class='ghost' data-act='orders-csv'>Export CSV</button></div>";
    if (S.linesNote) h += "<p class='banner'>" + esc(S.linesNote) + "</p>";
    h += "<p class='log'>Same columns as the KPI Order Log, one row per product line. The green columns are calculated. Vendor is a company picklist. Sales rep adds House from the sheet; House is not a team row. A blank line freight shows the freight saved on the quote or the deal, and that number is not copied onto the line. QuickBooks sync is off, so reaching Customer PO does not create an Estimate. The Google Sheet is not connected.</p>";
    h += "<div class='panel tablewrap orders-scroll'><table class='olog'><thead><tr>";
    h += th("Line Created Date", "lineDate") + th("Customer", "customer") + th("Product Description", "description") + th("Invoice #", "invoice") + th("Sales Rep", "rep") + th("Category", "category") + th("Vendor", "vendor") + th("Qty Ordered", "qty") + th("Unit", "unit") + th("Vendor Price (ea)", "vendorPrice") + th("Freight Cost ($)", "freight") + th("Sell Price (ea)", "sellPrice");
    h += "<th>Order Revenue ($)</th><th>Vendor Cost ($)</th><th>Overall Cost ($)</th><th>Gross Profit ($)</th><th>Margin %</th>";
    h += th("Stage", "stage") + th("Customer PO", "po") + th("Driven PO", "drivenPo") + th("Vendor Invoice", "vendorInvoice") + th("Est. ship", "estShip") + th("Est. delivery", "estDelivery") + th("Invoice sent", "invoiceSent") + th("Paid", "paid") + "<th>Thank-you sent</th><th>Invoice payment</th><th>Bill</th><th></th></tr></thead><tbody>";
    if (!rows.length) h += "<tr><td colspan='28' class='empty'>No lines in this view. An order line shows up when a deal reaches Customer PO, or choose All lines.</td></tr>";
    rows.forEach(function (r) {
      var id = "data-ol='" + r.dealId + ":" + r.index;
      h += "<tr>";
      h += "<td><input type='date' " + id + ":line_date' value='" + esc(r.lineDate || "") + "' aria-label='Line created date'></td>";
      h += "<td>" + sel(pack.customers, r.customerId, "data-od='" + r.dealId + ":company_id'", function (c) { return c.name; }) + "</td>";
      h += "<td><input " + id + ":desc' value='" + esc(r.description) + "' aria-label='Product description'></td>";
      h += "<td><input " + id + ":invoice_number' value='" + esc(r.invoice) + "' aria-label='Invoice number'></td>";
      h += "<td><select " + id + ":sales_rep'>" + repChoices(r.rep).map(function (n) { return "<option" + (r.rep === n ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") + "</select></td>";
      h += "<td><select " + id + ":category'><option value=''>Choose…</option>" + categoryOptions(r.category) + "</select></td>";
      h += "<td>" + sel(pack.vendors, r.vendorId, id + ":vendor_id'", function (c) { return c.name; }) + "</td>";
      h += "<td><input type='number' step='any' " + id + ":qty' value='" + esc(r.qty == null ? "" : r.qty) + "' aria-label='Qty ordered'></td>";
      h += "<td><input " + id + ":unit' value='" + esc(r.unit) + "' aria-label='Unit'></td>";
      h += "<td><input type='number' step='any' " + id + ":cost' value='" + esc(r.vendorPrice == null ? "" : r.vendorPrice) + "' aria-label='Vendor price'></td>";
      h += "<td><input type='number' step='any' " + id + ":freight' value='" + esc(r.freight == null ? "" : r.freight) + "' aria-label='Freight'></td>";
      h += "<td><input type='number' step='any' " + id + ":price' value='" + esc(r.sellPrice == null ? "" : r.sellPrice) + "' aria-label='Sell price'></td>";
      h += "<td class='calc'>" + Orders.money(r.calc.revenue) + "</td><td class='calc'>" + Orders.money(r.calc.vendorCost) + "</td><td class='calc'>" + Orders.money(r.calc.overall) + "</td><td class='calc'>" + Orders.money(r.calc.profit) + "</td><td class='calc'>" + Orders.pct(r.calc.margin) + "</td>";
      h += "<td>" + esc(r.stage) + "</td>";
      h += "<td><input data-od='" + r.dealId + ":customer_po_number' value='" + esc(r.po) + "' aria-label='Customer PO'></td>";
      h += "<td><input data-od='" + r.dealId + ":driven_po_url' value='" + esc(r.drivenPo) + "' aria-label='Driven PO'></td>";
      h += r.vendorInvoiceLocked
        ? "<td>" + esc(r.vendorInvoice) + "</td>"
        : "<td><input data-od='" + r.dealId + ":vendor_invoice' value='" + esc(r.vendorInvoice) + "' aria-label='Vendor invoice'></td>";
      h += "<td><input type='date' data-od='" + r.dealId + ":est_ship_date' value='" + esc(r.estShip) + "' aria-label='Est ship'></td>";
      h += "<td><input type='date' data-od='" + r.dealId + ":est_delivery_date' value='" + esc(r.estDelivery) + "' aria-label='Est delivery'></td>";
      h += "<td><input type='date' data-od='" + r.dealId + ":invoice_sent_date' value='" + esc(r.invoiceSent) + "' aria-label='Invoice sent'></td>";
      h += "<td><input type='date' data-od='" + r.dealId + ":paid_date' value='" + esc(r.paid) + "' aria-label='Paid'></td>";
      h += "<td><input type='checkbox' data-od='" + r.dealId + ":thank_you_sent' aria-label='Thank-you sent'" + ((dealById(r.dealId) || {}).thank_you_sent ? " checked" : "") + "></td>";
      h += "<td>" + (window.CRMSupply ? CRMSupply.chip(r.dealId) : "") + "</td>";
      h += "<td>" + ((dealById(r.dealId) || {}).bill_url ? "<a href='" + esc((dealById(r.dealId) || {}).bill_url) + "' target='_blank' rel='noopener'>Bill</a>" : "<input data-od='" + r.dealId + ":bill_url' placeholder='Bill link' aria-label='Bill link'>") + "</td>";
      h += "<td><button class='linkbtn' data-open-deal='" + r.dealId + "'>Deal</button></td></tr>";
    });
    h += "</tbody><tfoot><tr><td colspan='12'>Totals</td><td class='calc'>" + Orders.money(tot.revenue) + "</td><td class='calc'>" + Orders.money(tot.vendorCost) + "</td><td class='calc'>" + Orders.money(tot.overall) + "</td><td class='calc'>" + Orders.money(tot.profit) + "</td><td class='calc'>" + Orders.pct(tot.margin) + "</td><td colspan='11'>" + rows.length + " lines</td></tr></tfoot></table></div>";
    $("#view").innerHTML = h;
    var oq = $("#oq");
    oq.addEventListener("input", function (e) { orderF.q = e.target.value; var p = e.target.selectionStart; vOrders(); var n = $("#oq"); n.focus(); if (p != null) n.setSelectionRange(p, p); });
    $("#ocust").addEventListener("change", function (e) { orderF.customer = e.target.value; vOrders(); });
    $("#orep").addEventListener("change", function (e) { orderF.rep = e.target.value; vOrders(); });
    $("#ocat").addEventListener("change", function (e) { orderF.category = e.target.value; vOrders(); });
    $("#ovend").addEventListener("change", function (e) { orderF.vendor = e.target.value; vOrders(); });
    $("#oscope").addEventListener("change", function (e) { orderF.scope = e.target.value; vOrders(); });
    document.querySelectorAll(".olog th[data-sort]").forEach(function (thEl) {
      thEl.addEventListener("click", function () {
        var key = thEl.dataset.sort;
        orderF.dir = orderF.sort === key ? -orderF.dir : 1;
        orderF.sort = key;
        vOrders();
      });
    });
    if (place) CRMFormFocus.restore($("#view"), place);
  }

  function whenText(r) {
    var tm = { sales: "Sales", operations: "Operations", accounting: "Accounting", rep: "the deal’s sales rep" };
    if (r.trigger === "stage_enter") return "When a deal moves into " + stageName(r.stage) + ", queue a follow-up or draft for " + (tm[r.notify] || r.notify) + ".";
    if (r.trigger === "date_reached") return "On the " + FL(r.field).toLowerCase() + " while the deal sits in " + stageName(r.stage) + ", alert " + (tm[r.notify] || r.notify) + ".";
    if (r.trigger === "stale_stage") return "If a deal is still in " + stageName(r.stage) + ", remind " + (tm[r.notify] || r.notify) + ".";
    if (r.trigger === "new_customer") return "When a company becomes a customer, start setup and alert " + (tm[r.notify] || r.notify) + ".";
    if (r.trigger === "new_vendor") return "When a vendor is added, alert " + (tm[r.notify] || r.notify) + ".";
    if (r.trigger === "vendor_ready") return "When a vendor form and W-9 are back, alert " + (tm[r.notify] || r.notify) + ".";
    if (r.trigger === "setup_stale") return "If setup is still open, remind " + (tm[r.notify] || r.notify) + ".";
    return "If a company on the " + (r.list || "") + " list has no contact, remind " + (tm[r.notify] || r.notify) + ".";
  }
  function vAutomations() {
    var h = "<div class='grid2'><div class='sect'><h2>Automations</h2><p class='lead'>Moving a deal queues a follow-up, a draft, or both. Nothing is emailed or texted from this page.</p><div class='panel'>";
    h += S.rules.map(function (r) {
      return "<div class='rule'><div><h3>" + esc(r.name) + "</h3><div class='when'>" + esc(whenText(r)) + "</div></div><label class='switch'><input type='checkbox' data-act='rule-on' data-id='" + r.id + "'" + (r.active ? " checked" : "") + "> On</label><div class='full'><input type='text' data-rule-msg='" + r.id + "' value='" + esc(r.msg) + "'></div>" + ((r.trigger === "stale_stage" || r.trigger === "no_contact" || r.trigger === "setup_stale") ? "<div class='full'><label class='log'>Days: <input class='days' data-rule-days='" + r.id + "' value='" + esc((r.days || []).join(", ")) + "'></label></div>" : "") + "</div>";
    }).join("");
    var pending = PENDING_RULES.filter(function (p) { return !S.rules.some(function (r) { return r.name === p.name; }); });
    if (pending.length) h += pending.map(function (p) { return "<div class='rule'><div><h3>" + esc(p.name) + "</h3><div class='when'>" + esc(whenText(p)) + " In the migration, not in the database yet.</div></div></div>"; }).join("");
    h += "</div></div><div><div class='sect'><h2>Who gets alerts, and how</h2><div class='panel'>" + teamByName().map(function (p) {
      return "<div class='cf'><div><b>" + esc(p.name) + "</b> <span class='log'>" + esc(p.team) + " · " + esc(p.email) + "</span></div><select data-act='via' data-id='" + p.id + "'><option value='task'" + (p.via === "task" ? " selected" : "") + ">Follow-up list</option><option value='email'" + (p.via === "email" ? " selected" : "") + ">Draft only</option><option value='both'" + (p.via === "both" ? " selected" : "") + ">Follow-up and draft</option></select></div>";
    }).join("") + "</div><p class='log'>Draft only means a draft row, not a sent email.</p></div>";
    var drafts = S.activity.filter(function (a) { return a.kind === "draft"; }).slice(0, 40);
    h += "<div class='sect' style='margin-top:16px'><h2>Drafts</h2><p class='lead'>Queued here instead of being sent.</p><div class='panel'><ul class='outbox'>" + (drafts.length ? drafts.map(function (o) { return "<li>" + esc(o.note) + "<div class='tm'>" + shortDate(o.at) + "</div></li>"; }).join("") : "<li class='log'>None yet.</li>") + "</ul></div></div></div></div>";
    $("#view").innerHTML = h;
  }

  function vSequences() {
    var sqs = sequences();
    var pend = pendingQueue();
    var h = "<div class='grid2'><div><div class='sect'><h2>Waiting for your OK <span class='log'>" + pend.length + "</span></h2><p class='lead'>Queue draft writes a follow-up and a draft. It does not email or text anyone.</p>";
    if (S.sequenceNote) h += "<p class='banner'>" + esc(S.sequenceNote) + "</p>";
    h += "<div class='panel'>" + (pend.length ? pend.map(function (en) {
      var sq = seqByName(en.sequence_name);
      var st = sq.steps[en.step];
      var variant = (st.variants || [])[0] || {};
      var ct = seqContact(en);
      var c = co(en.company_id) || {};
      return "<div class='emailcard'><div class='log'>" + esc(sq.name) + ", step " + (en.step + 1) + " of " + sq.steps.length + "</div><div><b>To:</b> " + (ct ? esc(ct.name) + " &lt;" + esc(ct.email) + "&gt;" : "<span class='late'>No contact email yet</span>") + " at " + esc(c.name) + "</div><div><b>Subject:</b> " + esc(fillSeq(variant.subject, en)) + "</div><pre>" + esc(fillSeq(variant.body, en)) + "</pre><button class='primary' data-act='seq-send' data-id='" + esc(en.id) + "'>Queue draft</button> <button class='ghost' data-act='seq-skip' data-id='" + esc(en.id) + "'>Skip</button> <button class='linkbtn' data-act='seq-stop' data-id='" + esc(en.id) + "'>Stop</button></div>";
    }).join("") : "<div class='empty'>Nothing waiting. Start a sequence from a company, or sign in if the steps did not load.</div>") + "</div></div></div>";
    h += "<div class='sect'><h2>Sequences</h2><p class='lead'>Seeded copy from crm_sequence_steps. Variants on the same step are alternate wording. Placeholders: {{first_name}}, {{company}}, {{description}}, {{quote_number}}, {{rep}}.</p><div class='panel'>" + (sqs.length ? sqs.map(function (sq) {
      return "<details class='seq'" + (openSeq[sq.name] ? " open" : "") + "><summary><b>" + esc(sq.name) + "</b> <span class='log'>" + sq.steps.length + " steps" + (sq.approve ? ", approve each" : "") + (sq.active ? "" : ", off") + "</span></summary>" + sq.steps.map(function (st) {
        return "<div class='step'><b>Step " + st.step + "</b> <span class='log'>Day</span> <input type='number' data-step-day='" + st.variants.map(function (v) { return v.id; }).join(",") + "' value='" + esc(st.day) + "' style='width:80px'>" + st.variants.map(function (v) {
          return "<div class='log'>" + esc(v.variant || "Default") + "</div><input data-step-subject='" + v.id + "' value='" + esc(v.subject || "") + "'><textarea data-step-body='" + v.id + "'>" + esc(v.body || "") + "</textarea>";
        }).join("") + "</div>";
      }).join("") + "</details>";
    }).join("") : "<div class='empty'>No steps loaded.</div>") + "</div></div></div>";
    $("#view").innerHTML = h;
  }

  function vSetup() {
    var tn = { sales: "Sales", operations: "Operations", accounting: "Accounting" };
    var h = "<div class='grid2'><div class='sect'><h2>Pipeline stages</h2><p class='lead'>Rename a stage or edit the required field keys. A deal cannot move forward until those fields are filled.</p><div class='panel'>" + S.stages.map(function (s, i) {
      return "<div class='setup-stage'><span class='log'>" + (i + 1) + "</span><input data-stage-name='" + s.key + "' value='" + esc(s.name) + "'><span class='chip'>" + (tn[s.team] || s.team) + "</span><div style='grid-column:2/-1'><input data-stage-req='" + s.key + "' value='" + esc((s.req || []).join(", ")) + "' placeholder='Required field keys, comma separated'></div></div>";
    }).join("") + "</div></div>";
    h += "<div><div class='sect'><h2>Custom fields</h2><div class='panel'>" + (S.fields.length ? S.fields.map(function (f) { return "<div class='cf'><div><b>" + esc(f.label) + "</b> <span class='log'>" + esc(f.entity) + " · " + esc(f.type) + "</span></div><button class='linkbtn' data-act='del-field' data-id='" + f.id + "'>Remove</button></div>"; }).join("") : "<div class='empty'>No custom fields.</div>") + "<div class='cfadd'><input id='cfLabel' placeholder='Field name'><select id='cfEntity'><option value='deal'>Deals</option><option value='company'>Companies</option></select><select id='cfType'><option value='text'>Text</option><option value='number'>Number</option><option value='date'>Date</option><option value='select'>Dropdown</option><option value='checkbox'>Checkbox</option></select><button class='ghost' data-act='add-field'>Add</button><input id='cfOpts' placeholder='Dropdown choices, comma separated' style='grid-column:1/-1'></div></div></div>";
    h += "<div class='sect' style='margin-top:16px'><h2>Product catalog</h2><p class='lead'>QuickBooks Item names and part numbers. Import is off until crm_products exists. The QuickBooks read is a separate function and is not connected.</p>";
    if (S.productsNote) h += "<p class='banner'>" + esc(S.productsNote) + "</p>";
    h += "<div class='panel'>" + (S.products.length ? sortedBy(S.products, "name").map(function (p) { return "<div class='cf'><div><b>" + esc(p.name) + "</b> <span class='log'>" + esc(p.sku || "no SKU") + (p.default_price != null ? " · " + Orders.money(p.default_price) : "") + "</span></div></div>"; }).join("") : "<div class='empty'>No products yet.</div>") + "<div class='cfadd'><input type='file' id='prodCsv' accept='.csv,text/csv'><button class='ghost' data-act='import-products'>Import item CSV</button></div><p class='log'>Accepts a QuickBooks item export. Headers it understands: Product/Service Name, SKU, Sales Description, Sales Price, and an item id. This does not write to QuickBooks.</p></div></div>";
    h += "<div class='sect' style='margin-top:16px'><h2>Team</h2><div class='panel'>" + teamByName().map(function (p) {
      return "<div class='cf'><div><b>" + esc(p.name) + "</b> <span class='log'>" + esc(p.email) + " · " + esc(p.team) + (p.active ? "" : " · inactive") + "</span></div></div>";
    }).join("") + "</div><p class='log'>Alert delivery is on the Automations tab. Data saves to Supabase per record. There is no reset-to-sample button.</p></div></div></div>";
    $("#view").innerHTML = h;
  }

  function findQuoteDeal(id) { return dealById(id); }
  /* QuickBooks SKU is crm_products.sku, the Item Sku field.
     When Sku is blank, the Product/Service name is the identifier QuickBooks stored. */
  function quoteProductSku(p) {
    var sku = p && p.sku != null ? String(p.sku).trim() : "";
    if (sku) return sku;
    return p && p.name != null ? String(p.name).trim() : "";
  }
  function quoteProductDesc(p) {
    var desc = p && p.description != null ? String(p.description).trim() : "";
    if (desc) return desc;
    return p && p.name != null ? String(p.name).trim() : "";
  }
  function quoteCatalogMatch(p, query) {
    if (!p || p.active === false) return false;
    var q = String(query || "").trim().toLowerCase();
    if (!q) return true;
    return [quoteProductSku(p), quoteProductDesc(p), p.sku, p.name, p.description].map(function (v) {
      return v == null ? "" : String(v);
    }).join("\n").toLowerCase().indexOf(q) >= 0;
  }
  function quoteCatalogRows(dealId, index, query, productId) {
    var rows = sortedBy(S.products.filter(function (p) { return quoteCatalogMatch(p, query); }), quoteProductSku);
    if (!rows.length) return "<tr><td colspan='2' class='empty'>" + (S.products.some(function (p) { return p.active !== false; }) ? "No products match." : "No products yet.") + "</td></tr>";
    return rows.map(function (p) {
      var on = productId != null && productId !== "" && String(productId) === String(p.id);
      return "<tr class='click" + (on ? " on" : "") + "' data-act='q-pick-product' data-id='" + dealId + "' data-i='" + index + "' data-product='" + p.id + "'><td>" + esc(quoteProductSku(p)) + "</td><td>" + esc(String(quoteProductDesc(p)).replace(/\s+/g, " ")) + "</td></tr>";
    }).join("");
  }
  function vOpenQuotes() {
    if (!window.CRMQuoteBoard) {
      $("#view").innerHTML = "<p class='banner'>Open quotes did not load. Reload the page.</p>";
      return;
    }
    CRMQuoteBoard.showHome({ deals: S.deals, companies: S.companies, tasks: S.tasks });
  }
  function vQuoteBoard() {
    if (!window.CRMQuoteBoard) {
      $("#view").innerHTML = "<p class='banner'>Quote Board did not load. Reload the page.</p>";
      return;
    }
    CRMQuoteBoard.show({ deals: S.deals, companies: S.companies });
    document.querySelectorAll("[data-qb-stage]").forEach(function (sel) {
      sel.addEventListener("change", function () { setQuoteBoardStage(+sel.dataset.qbStage, sel.value); });
    });
  }
  function unlistedLinesHtml(d) {
    var lines = d.quote && d.quote.lines ? d.quote.lines : [];
    var rows = lines.map(function (line, i) { return { line: line, i: i }; }).filter(function (row) {
      return window.CRMQuoteBoard && CRMQuoteBoard.lineUnlisted(row.line);
    });
    if (!rows.length) return "";
    var h = "<div class='qb-unlisted-box'><p class='qb-unlisted'>Not in product list / not in QuickBooks yet</p>";
    rows.forEach(function (row) {
      var ready = CRMQuoteBoard.canAddToList(row.line);
      h += "<div class='cf'><div><b>" + esc(row.line.desc || "New product") + "</b>";
      h += "<input data-ql='" + row.i + ":spec' value='" + esc(row.line.spec || "") + "' placeholder='Spec' aria-label='New product spec'>";
      h += ready
        ? " <button type='button' class='primary' data-act='q-add-product' data-id='" + d.id + "' data-i='" + row.i + "'>Add to product list</button>"
        : " <span class='log'>Add the vendor, spec, and cost, then add it to the product list.</span>";
      h += "</div></div>";
    });
    return h + "</div>";
  }
  function quoteCatalogPicker(d, index, line) {
    return "<div class='qpick'><input type='search' data-qpick-q='" + index + "' data-qpick-deal='" + d.id + "' placeholder='SKU or description' aria-label='Search QuickBooks SKU or description' autocomplete='off'>" +
      "<button type='button' class='linkbtn' data-act='q-pick-clear' data-id='" + d.id + "' data-i='" + index + "'>Type a description</button>" +
      "<div class='qpick-list'><table><thead><tr><th>QuickBooks SKU</th><th>Description</th></tr></thead><tbody data-qpick-body='" + index + "'>" +
      quoteCatalogRows(d.id, index, "", line.product_id) + "</tbody></table></div></div>";
  }
  function openQuote(dealId) {
    var d = dealById(dealId); if (!d) return;
    if (!d.quote) d.quote = blankQuote(d);
    var q = d.quote;
    var c = co(q.company_id) || {};
    var ships = sortedBy(S.shipTos.filter(function (s) { return s.company_id === +q.company_id; }), function (s) { return (s.label || "") + " " + (s.address || ""); });
    var cons = sortedBy(S.contacts.filter(function (x) { return x.company_id === +q.company_id; }), "name");
    var vend = vendorsByName();
    function sel(attr, list, v, lab) {
      return "<select " + attr + "><option value=''>Choose…</option>" + list.map(function (o) { return "<option value='" + o.id + "'" + (+v === o.id ? " selected" : "") + ">" + esc(lab(o)) + "</option>"; }).join("") + "</select>";
    }
    var h = "<div class='dhead'><div style='flex:1'><div class='sub'>" + esc(c.name || "No customer") + "</div><h2>Quote " + esc(q.number || "") + "</h2><div class='sub'><span class='chip'>" + esc(q.status || "draft") + "</span></div></div><button class='ghost' data-act='close'>Close</button></div><div class='dbody'>";
    if (S.quotesNote) h += "<p class='banner'>" + esc(S.quotesNote) + "</p>";
    h += "<p class='log'>Customer, product, quantity, price, and value stay in sync with the linked deal. The first line is the deal's product, quantity, and price. The value is the total of every line. A line that came from another opportunity updates that opportunity too. Print and Download leave out vendor cost and margin. Nothing is emailed.</p>";
    h += "<fieldset><legend>Customer</legend><div class='fields'>" +
      "<div class='f'><label>Customer</label>" + companyPick({ selected: q.company_id, attr: "data-q='company_id'", placeholder: "Search customers" }) + "</div>" +
      "<div class='f'><label>Attention</label>" + sel("data-q='contact_id'", cons, q.contact_id, function (o) { return o.name; }) + "</div>" +
      "<div class='f'><label>Ship-to</label>" + sel("data-q='ship_to_id'", ships, q.ship_to_id, function (o) { return o.label + ": " + o.address; }) + "</div>" +
      "<div class='f'><label>Sales rep</label><select data-q='rep'>" + repChoices(q.rep).map(function (r) { return "<option" + (q.rep === r ? " selected" : "") + ">" + esc(r) + "</option>"; }).join("") + "</select></div>" +
      "<div class='f'><label>Quote date</label><input type='date' data-q='date' value='" + esc(q.date || "") + "'></div>" +
      "<div class='f'><label>Quote sent date</label><input type='date' data-q='sent_date' value='" + esc(q.sent_date || "") + "'></div>" +
      "<div class='f'><label>Valid for (days)</label><input type='number' data-q='valid' value='" + esc(q.valid || 30) + "'></div>" +
      "<div class='f'><label>Freight</label><input type='number' step='any' data-q='freight' value='" + esc(q.freight == null ? "" : q.freight) + "'></div>" +
      "<div class='f'><label>Customer PO #</label><input data-q='po' value='" + esc(q.po || "") + "'></div>" +
      "<div class='f" + (!d.delivery_method ? " missing" : "") + "'><label>Delivery" + (!d.delivery_method ? " <span class='req'>needed</span>" : "") + "</label>" + Ops.selectHtml(d.delivery_method, "data-delivery='" + d.id + "'") + "</div></div></fieldset>";
    h += "<fieldset><legend>Line items</legend>";
    if (S.productsNote) h += "<p class='log'>" + esc(S.productsNote) + "</p>";
    var math = dealMath(d);
    var colLayout = window.CRMQuoteCols ? CRMQuoteCols.read(localStorage, S.meId) : null;
    function quoteCell(key, i, l, catalog, fig) {
      var min = colLayout ? CRMQuoteCols.byKey(key).min : 0;
      var open = "<td data-col='" + key + "' style='min-width:" + min + "px'";
      if (key === "catalog") return open + ">" + catalog + "</td>";
      if (key === "product") return open + "><input data-ql='" + i + ":desc' value='" + esc(l.desc || "") + "' title='" + esc(l.desc || "") + "' aria-label='Product'></td>";
      if (key === "category") return open + "><select data-ql='" + i + ":category'><option value=''>Choose…</option>" + categoryOptions(l.category) + "</select></td>";
      if (key === "invoice") return open + "><input data-ql='" + i + ":invoice_number' value='" + esc(l.invoice_number || "") + "' aria-label='Invoice number'></td>";
      if (key === "qty") return open + " class='n'><input type='number' step='any' data-ql='" + i + ":qty' value='" + esc(l.qty == null ? "" : l.qty) + "' aria-label='Quantity'></td>";
      if (key === "unit") return open + " class='s'><select data-ql='" + i + ":unit'>" + Q.UNITS.map(function (u) { return "<option" + (l.unit === u ? " selected" : "") + ">" + esc(u) + "</option>"; }).join("") + "</select></td>";
      if (key === "vendor") return open + ">" + vendorChoice("data-ql='" + i + ":vendor_id'", vend, l.vendor_id, "ql:" + i) + "</td>";
      if (key === "cost") return open + " class='n'><input type='number' step='any' data-ql='" + i + ":cost' value='" + esc(l.cost == null ? "" : l.cost) + "' placeholder='" + esc(CRMLines.costPlaceholder(l)) + "' aria-label='Vendor cost'></td>";
      if (key === "sell") return open + " class='n'><input type='number' step='any' data-ql='" + i + ":price' value='" + esc(l.price == null ? "" : l.price) + "' aria-label='Sell price'></td>";
      if (key === "lineSell") return open + " class='calc'>" + sellWithFlag(l, fig, Orders.money) + "</td>";
      if (key === "margin") return open + " class='calc'>" + (fig.marginPct == null ? "—" : pct(fig.marginPct)) + "</td>";
      if (key === "options") return optionControls("ql", i, l, "data-col='options' style='min-width:" + min + "px'");
      return open + ">" + (q.lines.length > 1 ? "<button class='linkbtn' data-act='q-del-line' data-id='" + d.id + "' data-i='" + i + "'>Remove</button> " : "") + "<button type='button' class='linkbtn' data-act='q-lose-line' data-id='" + d.id + "' data-i='" + i + "'>Move to Lost Sale</button></td>";
    }
    function quoteFoot(key, index) {
      var min = colLayout ? CRMQuoteCols.byKey(key).min : 0;
      var text = "";
      if (index === 0) text = "Quote total" + (math.freight ? " · freight " + Orders.money(math.freight) : "");
      if (key === "lineSell") {
        var sellText = Orders.money(math.value);
        text = index === 0 ? text + " " + sellText : sellText;
      } else if (key === "margin") {
        var marginText = math.marginPct == null ? "—" : pct(math.marginPct);
        text = index === 0 ? text + " " + marginText : marginText;
      }
      var cls = (key === "lineSell" || key === "margin") ? " class='calc'" : "";
      return "<td data-col='" + key + "'" + cls + " style='min-width:" + min + "px'>" + text + "</td>";
    }
    if (!colLayout) {
      h += "<p class='banner'>Quote columns did not load. Reload the page.</p>";
    } else {
      h += "<p class='log qcol-tip'>Drag column edges to resize. Drag a heading to move that column. Reset columns puts them back.</p>";
      h += "<div class='tablewrap qline-scroll'><table class='qlines qlines-quote' style='width:" + CRMQuoteCols.tableWidth(colLayout) + "px'>" + CRMQuoteCols.colgroupHtml(colLayout) + "<thead>" + CRMQuoteCols.headerHtml(colLayout) + "</thead><tbody>" +
        q.lines.map(function (l, i) {
          var catalog = quoteCatalogPicker(d, i, l);
          var fig = CRMLines.lineFigures(l);
          return "<tr" + lineRowClass(l) + ">" + colLayout.order.map(function (key) { return quoteCell(key, i, l, catalog, fig); }).join("") + "</tr>";
        }).join("") + "</tbody><tfoot><tr>" + colLayout.order.map(function (key, index) { return quoteFoot(key, index); }).join("") + "</tr></tfoot></table></div>";
    }
    h += unlistedLinesHtml(d);
    h += optionalAddonHtml(math, Orders.money) + "<button class='ghost' data-act='q-add-line' data-id='" + d.id + "'>Add line</button> <button class='ghost' data-act='q-add-new-product' data-id='" + d.id + "'>Add new product</button> <button class='ghost' data-act='usual-order' data-id='" + d.id + "'>Use usual order</button> <button class='ghost' type='button' data-act='q-reset-cols' data-id='" + d.id + "'>Reset columns</button><p class='log'>Tick Optional on a line the buyer can leave off. Included starts unchecked, so that line stays out of the total until you tick Included. Required lines and included optional lines make the quote total, margin, and deal value. Print and the PDF list the other optional lines with their prices. There is no customer page for the buyer to tick these; record their choice with Included. A typed unit cost is saved even when your role cannot see cost; it then shows as Saved (hidden). Move to Lost Sale takes that one line off this quote and creates a lost deal for the same company, rep, and contact. The new deal holds only that line. The lost reason is Removed from this quote number. Both deals get a note. No new pipeline stage is added. The first line still fills the deal's unit price, quantity, and vendor so older screens keep a product on the deal. Vendor cost and margin stay off the customer PDF. The catalog lists QuickBooks SKU and Description. Search matches the SKU, the product or service name, and the description. Click a row to fill this line. Type a description when it is not in the catalog. Tab and Enter stay in this form. The cursor, what you typed, and the scroll position come back after each save.</p></fieldset>";
    h += invoiceBoxesHtml(d);
    h += "<fieldset><legend>Terms on the quote</legend><div class='f'><textarea data-q='terms'>" + esc(q.terms || "") + "</textarea></div></fieldset></div>";
    h += "<div class='dfoot'><button class='primary save-close' data-act='q-save' data-id='" + d.id + "' title='Save this quote, including the field you are still typing in, then close the panel.'>Save & Close</button><button class='ghost' data-act='q-download' data-id='" + d.id + "'>Download PDF</button><button class='ghost' data-act='q-print' data-id='" + d.id + "'>Print</button><button class='ghost' data-open-deal='" + d.id + "'>Open deal</button>" + (canArchive() ? "<button class='danger' data-act='archive-quote' data-id='" + d.id + "'>Archive quote " + esc(q.number || "") + "</button>" : "") + "<button class='danger' data-act='delete-quote' data-id='" + d.id + "' title='Any signed-in teammate can delete a test quote. Confirm first. The deal stays. Shipped, invoiced, paid, and QuickBooks-linked deals keep their quote.'>Delete quote</button></div>";
    openDrawer(h, true, { quoteWide: true });
    $("#drawer").dataset.quote = d.id;
    $("#drawer").dataset.deal = "";
    var qTable = $("#drawer").querySelector("table.qlines-quote");
    if (qTable && window.CRMQuoteCols) CRMQuoteCols.bind(qTable, { storage: localStorage, userId: S.meId });
  }

  function openDrawer(html, wide, opts) {
    var dr = $("#drawer");
    var forceTop = !!(opts && opts.scrollTop);
    var place = !forceTop && window.CRMFormFocus && dr.classList.contains("open") ? CRMFormFocus.capture(dr, document.activeElement) : null;
    dr.classList.toggle("wide", !!wide);
    dr.classList.toggle("quote-wide", !!(opts && opts.quoteWide));
    dr.innerHTML = html;
    dr.classList.add("open");
    dr.setAttribute("aria-hidden", "false");
    $("#scrim").classList.add("open");
    if (window.CRMCustomerPick) CRMCustomerPick.bind(dr);
    if (place) CRMFormFocus.restore(dr, place);
    else if (forceTop) {
      var body = dr.querySelector(".dbody");
      if (body) body.scrollTop = 0;
      if (opts.pageTop) window.scrollTo(0, 0);
      if (window.requestAnimationFrame) requestAnimationFrame(function () {
        var next = dr.querySelector(".dbody");
        if (next) next.scrollTop = 0;
        if (opts.pageTop) window.scrollTo(0, 0);
      });
    }
  }
  function closeDrawer() {
    var dr = $("#drawer");
    dr.classList.remove("open");
    dr.setAttribute("aria-hidden", "true");
    dr.dataset.deal = "";
    dr.dataset.company = "";
    dr.dataset.quote = "";
    $("#scrim").classList.remove("open");
  }
  function openModal(html) { $("#mbox").innerHTML = html; $("#modal").classList.add("open"); if (window.CRMCustomerPick) CRMCustomerPick.bind($("#mbox")); }
  function closeModal() { closePop(); $("#modal").classList.remove("open"); }
  function openPop(html) {
    var pop = $("#pop");
    var box = $("#popbox");
    if (!pop || !box) return;
    box.innerHTML = html;
    pop.classList.add("open");
    if (window.CRMCustomerPick) CRMCustomerPick.bind(box);
  }
  function closePop() {
    var pop = $("#pop");
    if (pop) pop.classList.remove("open");
    var box = $("#popbox");
    if (box) box.innerHTML = "";
  }

  async function moveDeal(id, toKey) {
    var d = dealById(id);
    if (!d || d.stage === toKey) return;
    var dest = S.stages.find(function (s) { return s.key === toKey; });
    if (dest && dest.local) { toast("Expired / Rejected is on the board. Deals can be saved there after the stage is added in the database."); return; }
    if (d.status === "lost") { toast("Reopen this deal before moving it."); return; }
    var miss = missingFor(d, toKey);
    if (miss.length) { openGate(d, toKey, miss); return; }
    if (await commitMove(d, toKey)) { render(); if ($("#drawer").dataset.deal === String(d.id)) openDeal(d.id); }
  }
  function openGate(d, toKey, miss) {
    var pre = { quote_sent_date: TODAY, invoice_sent_date: TODAY, paid_date: TODAY };
    openModal("<h2>Before it moves to " + esc(stageName(toKey)) + "</h2><p>These fields have to be filled first.</p><div class='fields' id='gate'>" + miss.map(function (k) {
      var f = DEAL_FIELDS.find(function (x) { return x.k === k; }) || { k: k, l: k, t: "text" };
      var v = empty(d[k]) && pre[k] ? pre[k] : d[k];
      return "<div class='f'><label>" + esc(f.l || k) + "</label>" + inputFor(f, v, d, "data-g") + "</div>";
    }).join("") + "</div><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='primary' data-act='gate-save' data-id='" + d.id + "' data-to='" + toKey + "'>Save and move</button></div>");
  }

  function applyQuoteEdit(d, change) {
    var buyerChoice = false;
    if (change.part === "line") {
      var bits = change.raw.split(":");
      var idx = +bits[0];
      var key = bits[1];
      var line = d.quote.lines[idx];
      if (!line) return null;
      if (key === "optional") {
        line.optional = change.value === "1" || change.value === true;
        line.included = line.optional ? false : true;
      } else if (key === "included") {
        buyerChoice = true;
        line.included = change.value === "1" || change.value === true;
        if (line.included) line.optional = true;
      } else if (key === "cost" || key === "vendor_id") {
        var nextMoney = change.value === "" ? null : +change.value;
        line[key] = CRMLines.keepIfSet(nextMoney, line[key]);
      } else if (key === "qty" || key === "price" || key === "freight" || key === "product_id") line[key] = change.value === "" ? null : +change.value;
      else line[key] = change.value;
      if (key === "product_id" && line.product_id) {
        var prod = S.products.find(function (p) { return p.id === line.product_id; });
        if (prod) {
          line.desc = prod.description || prod.name;
          if (prod.description) line.qb_desc = prod.description;
          if (prod.unit) line.unit = prod.unit;
          if (prod.default_price != null) line.price = prod.default_price;
          if (prod.category) line.category = prod.category;
          if (prod.qbo_item_id) line.qb_item_id = prod.qbo_item_id;
          line.new_product = false;
        }
      } else if (key === "product_id") {
        line.new_product = !!(String(line.desc || "").trim());
      }
      if (key === "desc") {
        var named = (S.qbItems || []).find(function (item) { return item.name === line.desc; });
        if (named) {
          line.qb_item_id = named.qb_item_id;
          line.product_id = null;
          if (line.price == null && named.unit_price != null) line.price = named.unit_price;
          if (line.cost == null && named.purchase_cost != null) line.cost = named.purchase_cost;
          line.new_product = false;
        } else if (!line.product_id && String(line.desc || "").trim()) {
          line.new_product = true;
        }
      }
      if (key !== "vendor_id" && !line.vendor_id && d.vendor_id) line.vendor_id = d.vendor_id;
      if (key === "freight" && idx === 0) d.quote.freight = line.freight;
      if (key === "sales_rep") d.quote.rep = line.sales_rep || "";
      if ((key === "optional" || key === "included") && isWon(d)) snapshotOrder(d, true);
      change = { part: "line", index: idx, key: key, value: line[key] };
    } else {
      var k = change.key;
      var v = change.value;
      if (k === "company_id" || k === "ship_to_id" || k === "contact_id" || k === "valid") v = v === "" ? null : +v;
      if (k === "freight") v = v === "" ? null : +v;
      d.quote[k] = v;
      if (k === "freight" && d.quote.lines[0]) d.quote.lines[0].freight = v;
      if (k === "rep" && d.quote.lines[0]) d.quote.lines[0].sales_rep = v || "";
      if (k === "company_id") {
        var ship = S.shipTos.find(function (s) { return s.company_id === v; });
        var ct = S.contacts.find(function (x) { return x.company_id === v; });
        d.quote.ship_to_id = ship ? ship.id : null;
        d.quote.contact_id = ct ? ct.id : null;
      }
      change = { part: "head", key: k, value: d.quote[k] };
    }
    return { change: change, buyerChoice: buyerChoice };
  }
  var drawerSaveChain = Promise.resolve();
  var drawerSaveFailed = false;
  var saveCloseBusy = false;
  function drawerShowingDeal(id) {
    var dr = $("#drawer");
    return !!(dr && dr.classList.contains("open") && dr.dataset.deal === String(id));
  }
  function trackDrawerSave(work) {
    var run = Promise.resolve().then(work).then(function (ok) {
      if (ok === false) drawerSaveFailed = true;
      return ok;
    }, function () {
      drawerSaveFailed = true;
      return false;
    });
    drawerSaveChain = drawerSaveChain.then(function () { return run; }, function () { return run; });
    return run;
  }
  function readQuoteEditor(d) {
    var dr = $("#drawer");
    if (!dr || dr.dataset.quote !== String(d.id) || !d.quote) return false;
    var heads = dr.querySelectorAll("[data-q]");
    for (var h = 0; h < heads.length; h++) {
      applyQuoteEdit(d, { part: "head", key: heads[h].dataset.q, value: controlValue(heads[h]) });
    }
    var lines = dr.querySelectorAll("[data-ql]");
    for (var i = 0; i < lines.length; i++) {
      applyQuoteEdit(d, { part: "line", raw: lines[i].dataset.ql, value: controlValue(lines[i]) });
    }
    var invoices = dr.querySelectorAll("[data-inv]");
    for (var n = 0; n < invoices.length; n++) {
      var key = invoices[n].dataset.inv;
      var value = String(invoices[n].value || "").trim();
      d[key] = value;
      if (key === "vendor_invoice_url") d.bill_url = value;
    }
    var delivery = dr.querySelector("[data-delivery]");
    if (delivery) d.delivery_method = Ops.normalizeDelivery(delivery.value) || null;
    return true;
  }
  function quoteDealPatch(d) {
    var patch = Object.assign({}, Q.headerBackfill(d.quote, d));
    patch.company_id = d.quote.company_id || null;
    patch.ship_to_id = d.quote.ship_to_id || null;
    patch.sales_rep = d.quote.rep || "";
    patch.quote_sent_date = d.quote.sent_date || null;
    patch.freight = d.quote.freight == null || d.quote.freight === "" ? null : d.quote.freight;
    patch.customer_po_number = d.quote.po || "";
    patch.delivery_method = d.delivery_method || null;
    var line = d.quote.lines && d.quote.lines[0];
    if (line) {
      if (line.price != null && line.price !== "") patch.price_per_unit = line.price;
      if (line.qty != null && line.qty !== "") {
        patch.quantity = line.qty;
        patch.vendor_quantity = line.qty;
      }
      if (line.vendor_id != null && line.vendor_id !== "") patch.vendor_id = line.vendor_id;
      if (line.cost != null && line.cost !== "") patch.vendor_price_per_unit = line.cost;
    }
    patch.custom = dealBag(d);
    if (d.vendor_invoice_url) patch.bill_url = d.vendor_invoice_url;
    return patch;
  }
  function controlEdited(el) {
    if (!el || el === document.body) return false;
    if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
    if (el.tagName === "SELECT") {
      var now = el.options[el.selectedIndex] ? el.options[el.selectedIndex].value : "";
      var was = "";
      for (var i = 0; i < el.options.length; i++) if (el.options[i].defaultSelected) was = el.options[i].value;
      return now !== was;
    }
    if (el.defaultValue == null) return false;
    return String(el.value) !== String(el.defaultValue);
  }
  function commitFocusedDrawerField() {
    var el = document.activeElement;
    var dr = $("#drawer");
    if (!el || !dr || !dr.contains(el) || !controlEdited(el)) return;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  async function waitForDrawerSaves() {
    var seen = drawerSaveChain;
    await seen;
    while (seen !== drawerSaveChain) {
      seen = drawerSaveChain;
      await seen;
    }
    var failed = drawerSaveFailed;
    drawerSaveFailed = false;
    return !failed;
  }
  async function saveAndCloseDrawer() {
    if (saveCloseBusy) return;
    saveCloseBusy = true;
    commitFocusedDrawerField();
    var ok = await waitForDrawerSaves();
    saveCloseBusy = false;
    if (!ok) {
      toast("The save did not finish. The panel is still open.", "bad");
      return;
    }
    closeDrawer();
    render();
  }
  async function saveOpenQuote() { return saveAndCloseDrawer(); }
  async function saveOpenDeal() { return saveAndCloseDrawer(); }
  async function onQuoteField(d, change) {
    var prev = clone(d.quote);
    var prevOrders = clone(d.order_lines || []);
    var applied = applyQuoteEdit(d, change);
    if (!applied) return;
    change = applied.change;
    var buyerChoice = applied.buyerChoice;
    var ok = await applyQuoteChange(d, prev, change);
    if (!ok) d.order_lines = prevOrders;
    if (ok && buyerChoice) await addActivity({ deal_id: d.id, company_id: d.company_id, kind: "note", note: optionChoiceNote(d), by: meName() });
    if (change.part === "head" && change.key === "company_id" && ok) {
      var extra = await saveDealColumns(d, { ship_to_id: d.quote.ship_to_id || null }, "deal");
      if (extra) d.ship_to_id = d.quote.ship_to_id || null;
      await pushCompanyToSources(d);
    }
    if (ok && !d._syncing && change.part === "line") {
      var edited = d.quote.lines[change.index];
      if (edited && edited.source_deal_id) await pushLineToSource(edited, d);
    }
    if (ok && !d._syncing) await refreshMassHost(d);
    render();
    paintLines(d);
    return !!ok;
  }
  /* Saving a quote line replaces the drawer markup. That used to drop the
     scroll position and the field being edited, so the quote jumped to the
     top. Remember both, then put them back on the new markup. */
  function quoteEditorPlace() {
    var dr = $("#drawer");
    if (!dr || !window.CRMFormFocus) return null;
    return CRMFormFocus.capture(dr, document.activeElement);
  }
  function restoreQuoteEditorPlace(place) {
    var dr = $("#drawer");
    if (!place || !dr || !window.CRMFormFocus) return;
    CRMFormFocus.restore(dr, place);
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () {
        var body = dr.querySelector(".dbody");
        if (body) {
          body.scrollTop = place.top || 0;
          body.scrollLeft = place.left || 0;
        }
        var wraps = dr.querySelectorAll(".tablewrap");
        var tables = place.tables || [];
        for (var i = 0; i < tables.length; i++) if (wraps[i]) wraps[i].scrollLeft = tables[i];
      });
    }
  }
  function paintLines(d) {
    var dr = $("#drawer");
    if (!dr.classList.contains("open")) return;
    var place = quoteEditorPlace();
    if (dr.dataset.quote === String(d.id)) openQuote(d.id);
    else if (dr.dataset.deal === String(d.id)) openDeal(d.id);
    else return;
    restoreQuoteEditorPlace(place);
  }
  function quoteForPdf(d) {
    if (d.quote && d.quote.lines && d.quote.lines.length) return d.quote;
    return blankQuote(d);
  }

  document.addEventListener("pointerdown", function (e) {
    var save = e.target.closest("[data-act='q-save'], [data-act='deal-save-close']");
    if (!save) return;
    /* Keep the field focused so Save & Close can commit it through the normal change handler. */
    e.preventDefault();
    saveAndCloseDrawer();
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-act]");
    var od = e.target.closest("[data-open-deal]");
    var oc = e.target.closest("[data-open-company]");
    if (a && a.tagName === "INPUT" && a.type === "checkbox" && a.dataset.act !== "toggle-task") return;
    if (a) { handle(a, e); return; }
    if (e.target.closest("a[href]")) return;
    if (od) { openDeal(+od.dataset.openDeal); return; }
    if (oc) { openCompany(+oc.dataset.openCompany); return; }
    var tab = e.target.closest(".tab");
    if (tab) {
      var sectionTabs = $("#sectionTabs");
      if (sectionTabs) sectionTabs.classList.remove("tabs-open");
      if (tab.tagName === "A" && tab.getAttribute("href")) return;
      if (tab.dataset.view === "calculator") rememberCalcReturn(S.view);
      S.view = tab.dataset.view;
      if (S.view === "calculator") S.calcCat = tab.dataset.calc || "";
      if (window.history && history.replaceState) {
        var url = new URL(location.href);
        url.searchParams.delete("view");
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
      closeDrawer();
      render({ resetScroll: true });
    }
  });

  function openFeedback() {
    openModal("<h2>Send feedback</h2><p class='log'>This goes to Rich. One sentence is enough.</p><div class='f'><textarea id='fbText' style='min-height:180px' placeholder='What is broken, confusing, slow, or missing?'>" + esc(S.feedback) + "</textarea></div><p class='log' id='fbStatus' role='status'></p><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='primary' data-act='fb-save'>Send feedback</button></div>");
  }
  function feedbackStatus(text, bad) {
    var el = $("#fbStatus");
    if (el) { el.textContent = text; el.style.color = bad ? "var(--bad)" : ""; }
    toast(text, bad ? "bad" : "ok");
  }
  async function sendFeedback() {
    var box = $("#fbText");
    var message = box ? String(box.value || "").trim() : "";
    if (!message) { feedbackStatus("Write the feedback before sending.", true); return; }
    if (message.length > 4000) { feedbackStatus("Feedback must be 4000 characters or fewer.", true); return; }
    var email = String(S.authEmail || "").trim().toLowerCase();
    if (!email || !window.CRMDB) { feedbackStatus("Feedback did not send. Sign in and try again.", true); return; }
    S.feedback = message;
    var res = await CRMDB.db.from("cc_feedback").insert({
      section_key: "crm",
      page_url: location.href,
      user_name: meName(),
      user_email: email,
      message: message,
      status: "new"
    });
    if (res.error) {
      feedbackStatus("Feedback did not send. " + CRMDB.explain(res.error), true);
      return;
    }
    S.feedback = "";
    try { localStorage.removeItem("driven-crm-feedback"); } catch (e) {}
    if (box) box.value = "";
    closeModal();
    toast("Feedback sent.", "ok");
  }
  function handle(a, e) {
    var act = a.dataset.act;
    var id = a.dataset.id;
    if (act && act.indexOf("vnd-") === 0 && window.CRMVendors) { CRMVendors.handle(a); return; }
    if (act && act.indexOf("com-") === 0 && window.CRMCommissions) { CRMCommissions.handle(a); return; }
    if (act && act.indexOf("sup-") === 0 && window.CRMSupply) { CRMSupply.handle(a); return; }
    if (act === "tm-read" && window.CRMMessages) { CRMMessages.mark(id); return; }
    if (act === "close") { closeDrawer(); return; }
    if (act === "tour") { tourStep = 0; tourShow(); return; }
    if (act === "tour-next") { if (tourStep < TOUR.length - 1) tourStep += 1; tourShow(); return; }
    if (act === "tour-prev") { if (tourStep > 0) tourStep -= 1; tourShow(); return; }
    if (act === "tour-end") { tourEnd(); return; }
    if (act === "intro-hide") { try { localStorage.setItem(INTRO_HIDE_KEY, "1"); } catch (err) {} render(); return; }
    if (act === "intro-show") { try { localStorage.removeItem(INTRO_HIDE_KEY); } catch (err) {} render(); var iv = document.querySelector("#crmIntro video"); if (iv && iv.play) iv.play().catch(function () {}); return; }
    if (act === "mclose") { closeModal(); return; }
    if (act === "theme") { S.theme = S.theme === "dark" ? "light" : "dark"; localStorage.setItem("driven-crm-theme", S.theme); render(); return; }
    if (act === "open-calc") {
      rememberCalcReturn(S.view);
      S.view = "calculator";
      if (window.history && history.replaceState) {
        var calcUrl = new URL(location.href);
        calcUrl.searchParams.set("view", "calculator");
        history.replaceState(null, "", calcUrl.pathname + calcUrl.search + calcUrl.hash);
      }
      closeDrawer();
      render({ resetScroll: true });
      return;
    }
    if (act === "toggle-col") { toggleCol(a.dataset.stage); return; }
    if (act === "toggle-zone") { toggleZone(a.dataset.zone); return; }
    if (act === "filter-default") { defaultFilter = clone(F); persistPrefs(); toast("Default filter saved for " + meName() + "."); return; }
    if (act === "filter-clear") { F = emptyFilter(); render(); return; }
    if (act === "filter-preset") {
      openModal("<h2>Save preset</h2><div class='f'><label>Name</label><input id='presetName' placeholder='Ship this week'></div><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='primary' data-act='preset-ok'>Save</button></div>");
      return;
    }
    if (act === "preset-ok") {
      var name = ($("#presetName").value || "").trim();
      if (!name || name === "default" || name === "__board") { toast("Give the preset a different name."); return; }
      presets = presets.filter(function (p) { return p.name !== name; });
      presets.push({ name: name, filter: clone(F) });
      if (presets.length > 12) presets = presets.slice(-12);
      closeModal();
      persistPrefs();
      render();
      return;
    }
    if (act === "move") { moveDeal(+id, a.dataset.to); return; }
    if (act === "gate-save") { gateSave(+id, a.dataset.to); return; }
    if (act === "new-deal") { newDealModal(a.dataset.company || ""); return; }
    if (act === "nd-ok") { createDealFromModal(); return; }
    if (act === "nd-new-ok") { saveNewCustomerFromDeal(); return; }
    if (act === "nd-new-show") { openNewCustomerPop(); return; }
    if (act === "pop-close") { closePop(); return; }
    if (act === "add-vendor") { openNewVendorPop(a.dataset.vendorTarget || "deal"); return; }
    if (act === "av-ok") { saveNewVendor(); return; }
    if (act === "mq-ok") { startMassQuote(); return; }
    if (act === "nd-new-cancel") { closePop(); return; }
    if (act === "nd-use") { selectDealCustomer(+a.dataset.id, ""); return; }
    if (act === "new-company") { openModal("<h2>New company</h2><div class='fields'><div class='f wide'><label>Company name</label><input id='ncoName'></div><div class='f'><label>Type</label><select id='ncoKind'><option value='prospect'>Prospect</option><option value='customer'>Customer</option><option value='vendor'>Vendor</option></select></div><div class='f'><label>Owner</label><select id='ncoOwner'>" + reps().map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + "</select></div></div><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='primary' data-act='nco-ok'>Add company</button></div>"); return; }
    if (act === "nco-ok") { createCompanyFromModal(); return; }
    if (act === "new-quote") { ensureQuote(a.dataset.deal ? +a.dataset.deal : null, a.dataset.company ? +a.dataset.company : null); return; }
    if (act === "new-quote-pick") { newQuoteModal(); return; }
    if (act === "mass-quote") { massQuoteModal(); return; }
    if (act === "nq-ok") { startQuoteFromModal(); return; }
    if (act === "q-pick-product" || act === "q-pick-clear") {
      var picked = dealById(+id);
      if (!picked || !picked.quote) return;
      onQuoteField(picked, { part: "line", raw: a.dataset.i + ":product_id", value: act === "q-pick-clear" ? "" : a.dataset.product });
      return;
    }
    if (act === "open-quote") { openQuote(+id); return; }
    if (act === "q-save") { saveAndCloseDrawer(); return; }
    if (act === "deal-save-close") { saveAndCloseDrawer(); return; }
    if (act === "q-print") { var pd = dealById(+id); if (pd) printQuote(quoteForPdf(pd)); return; }
    if (act === "q-download") { var dd = dealById(+id); if (dd) downloadQuote(quoteForPdf(dd)); return; }
    if (act === "packet-dl") { downloadPacket(a.dataset.kind, a.dataset.path ? [{ kind: a.dataset.kind, name: a.dataset.name || "", path: a.dataset.path }] : (a.dataset.name ? [a.dataset.name] : [])); return; }
    if (act === "archive-company") { confirmArchiveCompany(+id); return; }
    if (act === "archive-company-go") { archiveCompany(+id); return; }
    if (act === "restore-company") { confirmRestoreCompany(+id); return; }
    if (act === "restore-company-go") { restoreCompany(+id); return; }
    if (act === "archive-quote") { confirmArchiveQuote(+id); return; }
    if (act === "archive-quote-go") { archiveQuote(+id); return; }
    if (act === "packet-all") { downloadPacket(a.dataset.kind, null); return; }
    if (act === "orders-csv") { exportOrders(); return; }
    if (act === "go-view") {
      var nextView = a.dataset.view;
      if (nextView === "customer-portal" && window.CRMPortalOrders) { CRMPortalOrders.show("all"); return; }
      if (nextView && VIEW_CAT[nextView]) {
        S.view = nextView;
        closeDrawer();
        render({ resetScroll: true });
      }
      return;
    }
    if (act === "open-portal-orders") {
      closeDrawer();
      if (window.CRMPortalOrders) CRMPortalOrders.show(a.dataset.company || "all");
      return;
    }
    if (act === "open-reorder") {
      closeDrawer();
      S.view = "reorder";
      if (window.history && history.replaceState) {
        var reorderUrl = new URL(location.href);
        reorderUrl.searchParams.delete("view");
        history.replaceState(null, "", reorderUrl.pathname + reorderUrl.search + reorderUrl.hash);
      }
      render({ resetScroll: true });
      return;
    }
    if (act === "usual-order") { useUsual(+id); return; }
    if (act === "import-products") { importProducts(); return; }
    if (act === "q-add-line") { addQuoteLine(+id); return; }
    if (act === "q-add-new-product") { addNewProductLine(+id); return; }
    if (act === "q-add-product") { addLineToProductList(+id, +a.dataset.i); return; }
    if (act === "q-reset-cols") {
      if (window.CRMQuoteCols) CRMQuoteCols.clear(localStorage, S.meId);
      if (dealById(+id)) openQuote(+id);
      return;
    }
    if (act === "q-del-line") { delQuoteLine(+id, +a.dataset.i); return; }
    if (act === "q-lose-line") { askMoveLineToLost(+id, +a.dataset.i); return; }
    if (act === "q-lose-line-ok") { moveLineToLost(+id, +a.dataset.i); return; }
    if (act === "lose") { openModal("<h2>Mark this deal lost?</h2><div class='f'><label>Why?</label><input id='lostWhy'></div><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='danger' data-act='lose-ok' data-id='" + id + "'>Mark lost</button></div>"); return; }
    if (act === "lose-ok") { markLost(+id); return; }
    if (act === "reopen") { reopenDeal(+id); return; }
    if (act === "delete-deal") { askDeleteDeal(+id); return; }
    if (act === "delete-deal-ok") { deleteDeal(+id); return; }
    if (act === "delete-quote") { askDeleteQuote(+id); return; }
    if (act === "delete-quote-ok") { deleteQuoteOnly(+id); return; }
    if (act === "toggle-task") { toggleTask(+id, a.checked); return; }
    if (act === "my-followups") { if (taskWho !== meName()) followPick = {}; taskWho = meName(); vTasks(); return; }
    if (act === "tools") {
      var toolsOn = document.body.classList.toggle("tools-open");
      a.setAttribute("aria-expanded", toolsOn ? "true" : "false");
      return;
    }
    if (act === "more-tabs") {
      var sectionTabs = $("#sectionTabs");
      if (!sectionTabs) return;
      var open = sectionTabs.classList.toggle("tabs-open");
      a.setAttribute("aria-expanded", open ? "true" : "false");
      return;
    }
    if (act === "today-out") { logToday(a.dataset.out, a.dataset.item, +id); return; }
    if (act === "today-clear") { confirmClearToday(false); return; }
    if (act === "today-clear-selected") { confirmClearToday(true); return; }
    if (act === "today-clear-ok") { clearTodayList(false); return; }
    if (act === "today-clear-selected-ok") { clearTodayList(true); return; }
    if (act === "followups-clear") { confirmClearFollowups(false); return; }
    if (act === "followups-clear-selected") { confirmClearFollowups(true); return; }
    if (act === "followups-clear-ok") { clearFollowupsList(false); return; }
    if (act === "followups-clear-selected-ok") { clearFollowupsList(true); return; }
    if (act === "pick-all" || act === "pick-none") { setPicks(a.dataset.scope, a.dataset.group || "", act === "pick-all"); return; }
    if (act === "add-task") { addTaskFromForm(); return; }
    if (act === "add-ship") { addShip(+id); return; }
    if (act === "del-ship") { delShip(+id); return; }
    if (act === "add-contact") { addContact(+id); return; }
    if (act === "edit-contact") { startEditContact(+id); return; }
    if (act === "save-contact") { saveContact(+id); return; }
    if (act === "cancel-edit-contact") { cancelEditContact(+id); return; }
    if (act === "del-contact") { delContact(+id); return; }
    if (act === "log-contact") { quickLog("touch", +id); return; }
    if (act === "quick-log") { quickLog(a.dataset.kind || "touch", id ? +id : null); return; }
    if (act === "start-setup") { startSetup(+id); return; }
    if (act === "qb-mark") { markQb(+id); return; }
    if (act === "cof") { coFilter = a.dataset.v; vCompanies(); return; }
    if (act === "open-company") { if (id) openCompany(+id); return; }
    if (act === "month") { shiftMonth(+a.dataset.n); return; }
    if (act === "post-note") { postNote(); return; }
    if (act === "del-field") { deleteField(+id); return; }
    if (act === "add-field") { addField(); return; }
    if (act === "seq-enroll") { enrollCompany(+id); return; }
    if (act === "seq-send") { seqAction(id, "send"); return; }
    if (act === "seq-skip") { seqAction(id, "skip"); return; }
    if (act === "seq-stop") { seqAction(id, "stop"); return; }
    if (act === "signout") { signOut(); return; }
    if (act === "feedback") { openFeedback(); return; }
    if (act === "fb-save") { sendFeedback(); return; }
    if (act === "add-target") { openTargetPicker(); return; }
    if (act === "target-add") { addTarget(+id); return; }
    if (act === "voice") { openModal("<h2>Talk it in</h2><p>The test page's AI filler is not connected. Save the note onto the company instead.</p><div class='f'><label>Company</label>" + companyPick({ id: "vCo", placeholder: "Search customers" }) + "</div><div class='f'><textarea id='vText' style='min-height:120px'></textarea></div><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='primary' data-act='voice-note'>Save as note</button></div>"); return; }
    if (act === "voice-note") { saveVoiceNote(); return; }
  }

  async function toggleCol(key) {
    var stage = S.stages.find(function (s) { return s.key === key; });
    if (!stage) return;
    if (board.zones[stage.team] || board.stages[key]) {
      if (board.zones[stage.team]) {
        S.stages.filter(function (s) { return s.team === stage.team; }).forEach(function (s) { board.stages[s.key] = s.key !== key; });
        board.zones[stage.team] = false;
      } else board.stages[key] = false;
    } else board.stages[key] = true;
    await persistPrefs();
    if (S.view === "pipeline") vPipeline();
  }
  async function toggleZone(team) {
    board.zones[team] = !board.zones[team];
    if (!board.zones[team]) S.stages.filter(function (s) { return s.team === team; }).forEach(function (s) { board.stages[s.key] = false; });
    await persistPrefs();
    if (S.view === "pipeline") vPipeline();
  }
  async function gateSave(id, toKey) {
    var d = dealById(id);
    var patch = {};
    document.querySelectorAll("#gate [data-g]").forEach(function (el) {
      var f = DEAL_FIELDS.find(function (x) { return x.k === el.dataset.g; });
      var v = readInput(el, f ? f.t : "text");
      d[f.k] = v;
      patch[f.k] = DATE_KEYS[f.k] ? (v || null) : v;
    });
    var miss = missingFor(d, toKey);
    if (miss.length) { toast("Still missing: " + miss.map(FL).join(", ")); openGate(d, toKey, miss); return; }
    var ok = await saveDealColumns(d, patch, "deal");
    if (!ok) return;
    closeModal();
    if (await commitMove(d, toKey)) { render(); openDeal(d.id); }
  }
  function companyFactsHtml(companyId) {
    var c = co(+companyId);
    if (!c) return "";
    var phone = c.custom && c.custom.phone ? String(c.custom.phone) : "";
    var cons = S.contacts.filter(function (x) { return x.company_id === +companyId; });
    var ships = S.shipTos.filter(function (s) { return s.company_id === +companyId; });
    var bits = [];
    if (c.billing) bits.push("<b>Billing</b> " + esc(c.billing));
    if (phone) bits.push("<b>Phone</b> " + esc(phone));
    if (c.owner) bits.push("<b>Owner</b> " + esc(c.owner));
    if (cons.length) bits.push("<b>Contacts</b> " + cons.map(function (x) {
      return esc(x.name || "") + (x.email ? " · " + esc(x.email) : "") + (x.phone ? " · " + esc(x.phone) : "");
    }).join("; "));
    if (ships.length) bits.push("<b>Ship-to</b> " + ships.map(function (s) {
      return esc((s.label ? s.label + ": " : "") + (s.address || ""));
    }).join("; "));
    if (!bits.length) return "<p class='log'>No billing address, phone, contact, or ship-to is saved on this customer yet.</p>";
    return "<p class='log'>" + bits.join("<br>") + "</p>";
  }
  function sameCompanyName(a, b) {
    return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  }
  function dealContactOptions(companyId, selected) {
    var cons = S.contacts.filter(function (x) { return x.company_id === +companyId; });
    return "<option value=''>Choose…</option>" + cons.map(function (x) {
      var label = x.name || "";
      if (x.email) label += " · " + x.email;
      if (x.phone) label += " · " + x.phone;
      return "<option value='" + x.id + "'" + (+selected === x.id ? " selected" : "") + ">" + esc(label) + "</option>";
    }).join("");
  }
  function fillDealContacts(companyId, contactId) {
    var sel = $("#ndCt");
    if (!sel) return;
    sel.innerHTML = dealContactOptions(companyId, contactId);
    if (contactId) sel.value = String(contactId);
  }
  function applyCompanyToNewDeal(companyId, contactId) {
    var id = companyId && companyId !== "__new__" ? companyId : "";
    var cons = S.contacts.filter(function (x) { return x.company_id === +id; });
    var chosen = contactId || (cons[0] ? cons[0].id : "");
    fillDealContacts(id, chosen);
    var c = id ? co(+id) : null;
    var rep = $("#ndRep");
    if (rep && !rep.value && c && c.owner && reps().indexOf(c.owner) >= 0) rep.value = c.owner;
    var facts = $("#ndFacts");
    if (facts) facts.innerHTML = id ? companyFactsHtml(id) : "";
  }
  function setPickerValue(id, companyId) {
    var hidden = document.getElementById(id);
    if (!hidden) return false;
    var pick = hidden.closest && hidden.closest("[data-pick]");
    if (!pick) return false;
    var company = co(companyId);
    hidden.value = companyId ? String(companyId) : "";
    var q = pick.querySelector(".pick-q");
    if (q && company) q.value = company.name || "";
    hidden.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  function selectDealCustomer(companyId, contactId) {
    var hidden = document.getElementById("ndCo");
    if (hidden) {
      var pick = hidden.closest && hidden.closest("[data-pick]");
      if (pick) {
        var company = co(companyId);
        hidden.value = companyId ? String(companyId) : "";
        var q = pick.querySelector(".pick-q");
        if (q) q.value = company ? (company.name || "") : "";
      } else if (hidden.tagName === "SELECT") {
        hidden.value = companyId ? String(companyId) : "";
      }
    }
    applyCompanyToNewDeal(companyId, contactId || "");
    ["nqCo", "mqCo"].forEach(function (id) { setPickerValue(id, companyId); });
    closePop();
  }
  function showCustomerDuplicate(matches) {
    var box = $("#ndDup");
    if (!box) return;
    box.hidden = false;
    box.innerHTML = "<p class='log'>" + esc(matches[0].name) + " is already in the CRM. Use that customer instead of adding another.</p>" + matches.map(function (c) {
      return "<button type='button' class='ghost' data-act='nd-use' data-id='" + c.id + "'>Use " + esc(c.name) + "</button>";
    }).join(" ");
  }
  function openNewCustomerPop() {
    openPop("<h2>New customer</h2><p>The deal or quote stays open. Saving selects this customer and fills in the contact.</p><div class='fields'>" +
      "<div class='f wide'><label>Company name</label><input id='nnName' autocomplete='off'></div>" +
      "<div class='f'><label>City</label><input id='nnCity' autocomplete='off'></div>" +
      "<div class='f'><label>State</label><input id='nnState' autocomplete='off'></div>" +
      "<div class='f'><label>Phone</label><input id='nnPhone' autocomplete='off'></div>" +
      "<div class='f wide'><label>Primary contact</label><input id='nnCName' placeholder='Name' autocomplete='off'></div>" +
      "<div class='f'><label>Contact email</label><input id='nnCEmail' autocomplete='off'></div>" +
      "<div class='f'><label>Contact phone</label><input id='nnCPhone' autocomplete='off'></div>" +
      "</div><div id='ndDup' hidden></div><div class='mactions'><button type='button' class='ghost' data-act='pop-close'>Cancel</button><button type='button' class='primary' data-act='nd-new-ok'>Save customer</button></div>");
    var name = $("#nnName");
    if (name) name.focus();
  }
  function newDealModal(pre) {
    openModal("<h2>New deal</h2><div class='fields'><div class='f wide'><label>Find customer</label><div class='find-row'>" + companyPick({ id: "ndCo", selected: pre, placeholder: "Find customer" }) + "<button type='button' class='ghost' data-act='nd-new-show'>New Customer</button></div></div><div class='f wide' id='ndFacts'></div><div class='f wide'><label>Contact</label><select id='ndCt'>" + dealContactOptions(pre, "") + "</select></div><div class='f wide'><label>Brief description</label><input id='ndDesc' placeholder='Short name, like stretch wrap'></div><div class='f'><label>Sales rep</label><select id='ndRep'>" + salesRepNames().map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + "</select></div></div><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='primary' data-act='nd-ok'>Create deal</button></div>");
    var coSel = $("#ndCo");
    if (!coSel) return;
    if (coSel.focus) coSel.focus();
    var pick = coSel.closest && coSel.closest("[data-pick]");
    var find = pick && pick.querySelector(".pick-q");
    if (find && find.focus) find.focus();
    coSel.addEventListener("change", function () { applyCompanyToNewDeal(coSel.value, ""); });
    if (pre) applyCompanyToNewDeal(pre, "");
  }
  var ndNewBusy = false;
  async function saveNewCustomerFromDeal() {
    if (ndNewBusy) return;
    var nameEl = $("#nnName");
    var n = nameEl ? nameEl.value.trim() : "";
    if (!n) { toast("Add a company name."); if (nameEl) nameEl.focus(); return; }
    var cName = ($("#nnCName") && $("#nnCName").value || "").trim();
    var cEmail = ($("#nnCEmail") && $("#nnCEmail").value || "").trim();
    var cPhone = ($("#nnCPhone") && $("#nnCPhone").value || "").trim();
    if ((cEmail || cPhone) && !cName) { toast("Add the contact's name, or clear the contact email and phone."); return; }
    var dupes = S.companies.filter(function (c) { return sameCompanyName(c.name, n); });
    var pickable = dupes.filter(function (c) { return c.kind !== "vendor"; });
    if (pickable.length) { showCustomerDuplicate(pickable); return; }
    if (dupes.length) { toast(n + " is already a vendor. Use a different company name."); return; }
    var city = ($("#nnCity") && $("#nnCity").value || "").trim();
    var state = ($("#nnState") && $("#nnState").value || "").trim();
    var phone = ($("#nnPhone") && $("#nnPhone").value || "").trim();
    var place = [city, state].filter(Boolean).join(", ");
    var owner = $("#ndRep") ? $("#ndRep").value : meName();
    var row = { name: n, kind: "customer", list: "active", owner: owner || null, custom: phone ? { phone: phone } : {} };
    if (place) row.billing_address = place;
    ndNewBusy = true;
    try {
      var saved = await CRMDB.insert("crm_companies", row, "company");
      if (!saved) return;
      var c = mapCompany(saved);
      S.companies.push(c);
      var contactId = null;
      if (cName) {
        var ct = await CRMDB.insert("crm_contacts", { company_id: c.id, role: null, name: cName, email: cEmail || null, phone: cPhone || null }, "contact");
        if (ct) {
          S.contacts.push({ id: ct.id, company_id: c.id, role: ct.role || "", name: ct.name, email: ct.email || "", phone: ct.phone || "" });
          contactId = ct.id;
        }
      }
      selectDealCustomer(c.id, contactId);
      toast("Customer added.");
    } finally {
      ndNewBusy = false;
    }
  }
  async function createDealFromModal() {
    var raw = $("#ndCo").value;
    if (raw === "__new__") { toast("Save the new customer, or pick one."); return; }
    var cid = +raw;
    var desc = $("#ndDesc").value.trim();
    if (!cid || !desc) { toast("Pick a customer and add a description."); return; }
    var contactId = $("#ndCt") && $("#ndCt").value ? +$("#ndCt").value : null;
    var ship = S.shipTos.find(function (s) { return s.company_id === cid; });
    var custom = { _status: "open", _won_at: null, _lost_reason: "", _order_lines: [], _quote: null, _brief: desc };
    if (contactId) custom._contact_id = contactId;
    var row = { company_id: cid, ship_to_id: ship ? ship.id : null, description: desc, stage: "working_on_quote", sales_rep: $("#ndRep").value, custom: custom };
    var saved = await CRMDB.insert("crm_deals", row, "deal");
    if (!saved) return;
    var d = mapDeal(saved);
    S.deals.push(d);
    await addActivity({ deal_id: d.id, company_id: cid, kind: "move", note: "Created in " + stageName(d.stage) + ".", by: meName() });
    closeModal();
    S.view = "pipeline";
    render({ resetScroll: true });
    openDeal(d.id, { pageTop: true });
    toast("Deal created.");
  }
  var vendorAddTarget = "deal";
  var vendorAddBusy = false;
  function openNewVendorPop(target) {
    vendorAddTarget = target || "deal";
    openPop("<h2>Add New Vendor</h2><p>The quote stays open, including what you already typed. Cost and margin are not part of this form.</p><div class='fields'>" +
      "<div class='f wide'><label>Vendor name</label><input id='avName' autocomplete='off'></div>" +
      "<div class='f'><label>Category</label><input id='avCat' autocomplete='off'></div>" +
      "<div class='f'><label>Location</label><input id='avLoc' autocomplete='off'></div>" +
      "<div class='f wide'><label>Contact</label><input id='avContact' placeholder='Name, email, or phone' autocomplete='off'></div>" +
      "<div class='f wide'><label>What they make</label><textarea id='avSpecs'></textarea></div>" +
      "</div><div class='mactions'><button type='button' class='ghost' data-act='pop-close'>Cancel</button><button type='button' class='primary' data-act='av-ok'>Save vendor</button></div>");
    var name = $("#avName");
    if (name) name.focus();
  }
  function readLineControl(line, key, el) {
    var value = el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value;
    if (key === "optional") {
      line.optional = value === "1";
      if (!line.optional) line.included = true;
      return;
    }
    if (key === "included") {
      line.included = value === "1";
      if (line.included) line.optional = true;
      return;
    }
    if (key === "cost" || key === "vendor_id") {
      line[key] = CRMLines.keepIfSet(value === "" ? null : +value, line[key]);
      return;
    }
    if (key === "qty" || key === "price" || key === "freight" || key === "product_id") {
      line[key] = value === "" ? null : +value;
      return;
    }
    line[key] = value;
  }
  function absorbOpenLineFields(d) {
    var dr = $("#drawer");
    if (!dr || !d || !d.quote) return;
    var nodes = dr.querySelectorAll("[data-ql], [data-dl]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var raw = el.dataset.ql || el.dataset.dl;
      if (!raw) continue;
      var bits = raw.split(":");
      var line = d.quote.lines[+bits[0]];
      if (!line) continue;
      readLineControl(line, bits.slice(1).join(":"), el);
    }
  }
  function addVendorOption(select, company) {
    if (!select) return;
    var id = String(company.id);
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value === id) return;
    }
    var opt = document.createElement("option");
    opt.value = id;
    opt.textContent = company.name || "";
    select.appendChild(opt);
  }
  function rememberVendorPick(company) {
    var picks = document.querySelectorAll("[data-pick][data-vendors='1']");
    for (var i = 0; i < picks.length; i++) {
      var node = picks[i].querySelector(".pick-data");
      if (!node) continue;
      var list = [];
      try { list = JSON.parse(node.textContent || "[]"); } catch (e) { list = []; }
      if (list.some(function (c) { return String(c.id) === String(company.id); })) continue;
      list.push({ id: company.id, name: company.name || "" });
      list.sort(function (a, b) { return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base", numeric: true }); });
      node.textContent = JSON.stringify(list);
    }
  }
  function showVendorChoice(company) {
    var id = String(company.id);
    var name = company.name || "";
    document.querySelectorAll("#drawer select[data-ql$=':vendor_id'], #drawer select[data-dl$=':vendor_id']").forEach(function (sel) {
      addVendorOption(sel, company);
    });
    rememberVendorPick(company);
    var target = vendorAddTarget || "deal";
    if (target === "deal" || target === "gate") {
      var scope = target === "gate" ? ($("#gate") || $("#mbox")) : $("#drawer");
      var hidden = scope && scope.querySelector("input[data-k='vendor_id'], input[data-g='vendor_id']");
      if (!hidden) return;
      hidden.value = id;
      var q = hidden.closest && hidden.closest("[data-pick]") && hidden.closest("[data-pick]").querySelector(".pick-q");
      if (q) q.value = name;
      return;
    }
    var parts = target.split(":");
    var attr = parts[0] === "ql" ? "data-ql" : "data-dl";
    var sel = document.querySelector("#drawer select[" + attr + "='" + parts[1] + ":vendor_id']");
    addVendorOption(sel, company);
    if (sel) sel.value = id;
    if (parts[1] === "0") {
      var header = document.querySelector("#drawer input[data-k='vendor_id']");
      if (header) {
        header.value = id;
        var headerPick = header.closest && header.closest("[data-pick]");
        var headerName = headerPick && headerPick.querySelector(".pick-q");
        if (headerName) headerName.value = name;
      }
    }
  }
  async function selectNewVendor(company) {
    var target = vendorAddTarget || "deal";
    if (target === "gate") {
      showVendorChoice(company);
      closePop();
      toast(company.name + " selected.");
      return;
    }
    var dr = $("#drawer");
    var dealId = dr && (dr.dataset.quote || dr.dataset.deal);
    var d = dealId ? dealById(+dealId) : null;
    if (!d) {
      closePop();
      toast(company.name + " added.");
      return;
    }
    if (target === "deal") {
      showVendorChoice(company);
      var dealOk = await saveDealColumns(d, { vendor_id: company.id }, "deal");
      if (!dealOk) return;
      closePop();
      toast(company.name + " selected. The quote stayed as you left it.");
      return;
    }
    if (!d.quote) d.quote = blankQuote(d);
    absorbOpenLineFields(d);
    var index = +target.split(":")[1];
    var line = d.quote.lines[index];
    if (!line) { closePop(); toast("That line is not on the quote."); return; }
    line.vendor_id = company.id;
    var prev = clone(d.quote);
    var saved = await applyQuoteChange(d, prev, { part: "line", index: index, key: "vendor_id", value: company.id });
    if (!saved) return;
    showVendorChoice(company);
    closePop();
    toast(company.name + " selected. The quote stayed as you left it.");
  }
  async function saveNewVendor() {
    if (vendorAddBusy) return;
    var nameEl = $("#avName");
    var name = nameEl ? nameEl.value.trim() : "";
    if (!name) { toast("Add a vendor name."); if (nameEl) nameEl.focus(); return; }
    var dupes = S.companies.filter(function (c) { return sameCompanyName(c.name, name); });
    var vendorCo = dupes.filter(function (c) { return c.kind === "vendor"; })[0];
    if (!vendorCo && dupes.length) { toast(name + " is already a customer. Use a different vendor name."); return; }
    vendorAddBusy = true;
    try {
      var company = vendorCo;
      if (!company) {
        var savedCo = await CRMDB.insert("crm_companies", { name: name, kind: "vendor", list: "none", owner: null, custom: {} }, "vendor");
        if (!savedCo) return;
        company = mapCompany(savedCo);
        S.companies.push(company);
      }
      var pattern = name.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
      var existing = await CRMDB.db.from("crm_vendors").select("id,supplier,company_id").ilike("supplier", pattern).limit(5);
      var profile = !existing.error && (existing.data || []).find(function (r) { return sameCompanyName(r.supplier, name); });
      if (!profile) {
        var profileRow = {
          supplier: name,
          company_id: company.id,
          category: ($("#avCat") && $("#avCat").value.trim()) || null,
          location: ($("#avLoc") && $("#avLoc").value.trim()) || null,
          contact: ($("#avContact") && $("#avContact").value.trim()) || null,
          products_specs: ($("#avSpecs") && $("#avSpecs").value.trim()) || null,
          stage: "prospect",
          active: false,
          status: "Prospect"
        };
        var inserted = await CRMDB.insert("crm_vendors", profileRow, "vendor");
        if (!inserted) toast("The vendor can be selected on this quote. The supplier profile was not saved. A signed-in teammate is allowed to add one; if this keeps happening, Rich needs to check the crm_vendors permission.");
      } else if (!profile.company_id) {
        await CRMDB.update("crm_vendors", profile.id, { company_id: company.id, updated_at: new Date().toISOString() }, "vendor");
      }
      await selectNewVendor(company);
    } finally {
      vendorAddBusy = false;
    }
  }
  function openOpps(companyId) {
    return S.deals.filter(function (d) {
      return d.company_id === +companyId && d.status !== "lost" && !d.mass && SI(d.stage) < WON() && d.stage !== rejectedStageKey();
    }).slice().sort(cmpDeal);
  }
  function newQuoteModal() {
    openModal("<h2>New quote</h2><p>Start from an open deal to copy its customer, product, quantity, and price. The quote stays linked to that deal. Edit either one and the other updates. The value is the quote line totals. Find a customer, or add one in a popup. The quote stays open.</p><div class='fields'><div class='f wide'><label>Find customer</label><div class='find-row'>" + companyPick({ id: "nqCo", placeholder: "Find customer" }) + "<button type='button' class='ghost' data-act='nd-new-show'>New Customer</button></div></div><div class='f wide'><label>Start from an open deal</label><select id='nqDeal'><option value=''>New deal for this customer</option></select></div></div><div class='mactions'><button class='ghost' type='button' data-act='mclose'>Cancel</button><button class='primary' type='button' data-act='nq-ok'>Start quote</button></div>");
    fillQuoteDeals();
  }
  function fillQuoteDeals() {
    var sel = $("#nqDeal");
    if (!sel) return;
    var cid = +($("#nqCo") && $("#nqCo").value);
    var current = sel.value;
    var deals = cid ? openOpps(cid) : [];
    sel.innerHTML = "<option value=''>New deal for this customer</option>" + deals.map(function (d) {
      var note = countedOnHost(d) ? " (on a combined quote)" : "";
      return "<option value='" + d.id + "'" + (String(current) === String(d.id) ? " selected" : "") + ">" + esc(dealTitle(d) + note) + "</option>";
    }).join("");
  }
  function massQuoteModal() {
    openModal("<h2>Mass quote</h2><p>Pick one customer, then two or more open opportunities. Each opportunity is a different product. This builds one quote with a line per opportunity and keeps each line tied to that opportunity.</p><div class='fields'><div class='f wide'><label>Find customer</label><div class='find-row'>" + companyPick({ id: "mqCo", placeholder: "Find customer" }) + "<button type='button' class='ghost' data-act='nd-new-show'>New Customer</button></div></div></div><div id='mqList'><p class='log'>Choose the customer first. Only that customer's open opportunities are listed.</p></div><div class='mactions'><button class='ghost' type='button' data-act='mclose'>Cancel</button><button class='primary' type='button' data-act='mq-ok'>Build one quote</button></div>");
  }
  function paintMassList() {
    var box = $("#mqList");
    if (!box) return;
    var cid = +($("#mqCo") && $("#mqCo").value);
    if (!cid) { box.innerHTML = "<p class='log'>Choose the customer first. Only that customer's open opportunities are listed.</p>"; return; }
    var deals = openOpps(cid);
    box.innerHTML = deals.length ? "<p class='log'>Check every product that belongs on this quote.</p>" + deals.map(function (d) {
      var bits = [];
      if (d.quantity != null && d.quantity !== "") bits.push(d.quantity + " ×");
      if (d.price_per_unit != null && d.price_per_unit !== "") bits.push(money(d.price_per_unit));
      bits.push(money(val(d)));
      return "<label class='switch' style='display:flex;align-items:flex-start;margin:6px 0'><input type='checkbox' name='mqDeal' value='" + d.id + "'> <span>" + esc(dealTitle(d)) + " · " + esc(bits.join(" ")) + (countedOnHost(d) ? " · already on a combined quote" : "") + "</span></label>";
    }).join("") : "<p class='log'>No open opportunities for this customer.</p>";
  }
  async function startQuoteFromModal() {
    var cid = +($("#nqCo") && $("#nqCo").value);
    if (!cid) { toast("Pick a customer, or add one."); return; }
    var dealId = $("#nqDeal") && $("#nqDeal").value ? +$("#nqDeal").value : null;
    if (dealId) {
      var linked = dealById(dealId);
      if (!linked || linked.company_id !== cid) { toast("That deal is for a different customer."); return; }
      closeModal();
      await ensureQuote(dealId, cid);
      return;
    }
    closeModal();
    await ensureQuote(null, cid);
  }
  async function startMassQuote() {
    var cid = +($("#mqCo") && $("#mqCo").value);
    if (!cid) { toast("Pick a customer, or add one."); return; }
    var ids = [];
    document.querySelectorAll("#mqList input[name='mqDeal']:checked").forEach(function (el) { ids.push(+el.value); });
    var deals = ids.map(dealById).filter(function (d) { return d && d.company_id === cid && d.status !== "lost" && !d.mass; });
    if (deals.length < 2) { toast("Pick at least two opportunities for this customer."); return; }
    var lines = deals.map(function (d) { return Q.lineFromOpportunity(d); });
    var ship = S.shipTos.find(function (s) { return s.company_id === cid; });
    var first = lines[0];
    var desc = Q.describe({ lines: lines }) || "Combined quote";
    var saved = await CRMDB.insert("crm_deals", {
      company_id: cid,
      ship_to_id: ship ? ship.id : null,
      description: desc,
      stage: "working_on_quote",
      sales_rep: deals[0].sales_rep || meName(),
      quantity: first.qty == null || first.qty === "" ? null : first.qty,
      price_per_unit: first.price == null || first.price === "" ? null : first.price,
      vendor_id: first.vendor_id || null,
      vendor_price_per_unit: first.cost == null || first.cost === "" ? null : first.cost,
      vendor_quantity: first.qty == null || first.qty === "" ? null : first.qty,
      custom: { _status: "open", _won_at: null, _lost_reason: "", _order_lines: [], _quote: null, _mass: true }
    }, "deal");
    if (!saved) return;
    var d = mapDeal(saved);
    d.mass = true;
    d.quote = blankQuote(d);
    d.quote.lines = lines;
    d.quote.company_id = cid;
    d.description = desc;
    S.deals.push(d);
    var header = {
      description: desc,
      quantity: first.qty == null || first.qty === "" ? null : first.qty,
      vendor_quantity: first.qty == null || first.qty === "" ? null : first.qty,
      price_per_unit: first.price == null || first.price === "" ? null : first.price
    };
    if (first.cost != null && first.cost !== "") header.vendor_price_per_unit = first.cost;
    if (first.vendor_id) header.vendor_id = first.vendor_id;
    var wrote = await saveDealColumns(d, header, "deal");
    if (!wrote) return;
    var stored = await saveQuoteDoc(d);
    if (!stored) return;
    for (var i = 0; i < deals.length; i++) {
      deals[i].on_quote = d.id;
      var linkedOk = await saveDealCustom(deals[i]);
      if (!linkedOk) { toast("The quote was created, but a link back to an opportunity did not save."); break; }
    }
    await addActivity({ deal_id: d.id, company_id: cid, kind: "note", note: "Combined " + deals.length + " opportunities into one quote.", by: meName() });
    closeModal();
    S.view = "pipeline";
    render({ resetScroll: true });
    openQuote(d.id);
    toast("One quote with " + lines.length + " lines. Each line stays tied to its opportunity.");
  }
  async function createCompanyFromModal() {
    var n = $("#ncoName").value.trim();
    if (!n) { toast("Add a company name."); return; }
    var k = $("#ncoKind").value;
    var saved = await CRMDB.insert("crm_companies", { name: n, kind: k, list: k === "vendor" ? "none" : k === "customer" ? "active" : "potential", owner: k === "vendor" ? null : $("#ncoOwner").value, custom: {} }, "company");
    if (!saved) return;
    var c = mapCompany(saved);
    S.companies.push(c);
    closeModal();
    if (k === "vendor") await startSetup(c.id);
    render();
    openCompany(c.id);
    toast("Company added.");
  }
  async function ensureQuote(dealId, companyId) {
    var d = dealId ? dealById(dealId) : null;
    if (!d) {
      var ship = S.shipTos.find(function (s) { return s.company_id === companyId; });
      var saved = await CRMDB.insert("crm_deals", { company_id: companyId, ship_to_id: ship ? ship.id : null, description: "New quote", stage: "working_on_quote", sales_rep: meName(), custom: { _status: "open", _order_lines: [], _quote: null } }, "deal");
      if (!saved) return;
      d = mapDeal(saved);
      S.deals.push(d);
    }
    if (!d.quote) {
      d.quote = blankQuote(d);
      var ok = await saveQuoteDoc(d);
      if (!ok) { d.quote = null; return; }
    }
    render();
    openQuote(d.id);
  }
  async function addQuoteLine(dealId) {
    var d = dealById(dealId); if (!d) return;
    if (!d.quote) d.quote = blankQuote(d);
    var prev = clone(d.quote);
    d.quote.lines.push({ desc: "", qty: null, unit: "each", vendor_id: d.vendor_id || null, cost: null, price: null, freight: null, category: "", invoice_number: "", line_date: TODAY, product_id: null, qb_item_id: "", sales_rep: d.quote.rep || d.sales_rep || "", new_product: false, spec: "" });
    var ok = await applyQuoteChange(d, prev, { part: "line", index: 0, key: "add" });
    if (ok) paintLines(d);
  }
  async function addNewProductLine(dealId) {
    var d = dealById(dealId); if (!d) return;
    if (!d.quote) d.quote = blankQuote(d);
    var prev = clone(d.quote);
    d.quote.lines.push({ desc: "", qty: null, unit: "each", vendor_id: d.vendor_id || null, cost: null, price: null, freight: null, category: "", invoice_number: "", line_date: TODAY, product_id: null, qb_item_id: "", sales_rep: d.quote.rep || d.sales_rep || "", new_product: true, spec: "" });
    var ok = await applyQuoteChange(d, prev, { part: "line", index: 0, key: "add" });
    if (ok) {
      paintLines(d);
      openQuote(d.id);
    }
  }
  async function setQuoteBoardStage(dealId, stage) {
    var d = dealById(dealId);
    if (!d) return;
    if (!d.quote) d.quote = blankQuote(d);
    d.quote.board_stage = stage;
    if (stage === "sent" && d.stage !== "quote_sent") {
      await moveDeal(d.id, "quote_sent");
      if (d.stage !== "quote_sent") return;
    } else if ((stage === "requested" || stage === "working" || stage === "vendor_price") && d.stage === "quote_sent") {
      await moveDeal(d.id, "working_on_quote");
      if (d.stage !== "working_on_quote") return;
    }
    var ok = await saveQuoteDoc(d);
    if (!ok) { toast("Quote Board stage was not saved.", "bad"); return; }
    render();
  }
  async function addLineToProductList(dealId, index) {
    var d = dealById(dealId);
    if (!d || !d.quote || !d.quote.lines[index]) return;
    var line = d.quote.lines[index];
    if (!window.CRMQuoteBoard || !CRMQuoteBoard.canAddToList(line)) {
      toast("Add the vendor, spec, and cost before adding this to the product list.");
      return;
    }
    var saved = await CRMDB.insert("crm_products", {
      name: String(line.desc).trim(),
      description: String(line.spec || line.desc).trim(),
      unit: line.unit || "each",
      category: line.category || null,
      default_price: line.price == null || line.price === "" ? null : line.price,
      active: true
    }, "product");
    if (!saved) { toast("Could not add that product to the list.", "bad"); return; }
    S.products.push(saved);
    var prev = clone(d.quote);
    line.product_id = saved.id;
    line.new_product = false;
    var ok = await applyQuoteChange(d, prev, { part: "line", index: index, key: "product_id" });
    if (!ok) return;
    toast("Added to the product list. QuickBooks was not changed.");
    render();
    openQuote(d.id);
  }
  async function delQuoteLine(dealId, index) {
    var d = dealById(dealId); if (!d || !d.quote) return;
    var prev = clone(d.quote);
    var line = d.quote.lines[index];
    d.quote.lines.splice(index, 1);
    if (linesApi && line && line.line_id) {
      var gone = await CRMDB.remove("crm_deal_lines", line.line_id, "order line");
      if (!gone) { d.quote = prev; return; }
    }
    var ok = await applyQuoteChange(d, prev, { part: "line", index: 0, key: "remove" });
    if (ok && line && line.source_deal_id) {
      var src = dealById(line.source_deal_id);
      if (src && +src.on_quote === +d.id) {
        src.on_quote = null;
        await saveDealCustom(src);
      }
    }
    if (ok) paintLines(d);
  }
  function relatedCounts(company) {
    var cid = company.id;
    return {
      deals: S.deals.filter(function (d) { return d.company_id === cid; }).length,
      quotes: S.deals.filter(function (d) { return d.company_id === cid && d.quote && !d.quote.archived; }).length,
      contacts: S.contacts.filter(function (x) { return x.company_id === cid; }).length,
      orders: S.deals.filter(function (d) { return d.company_id === cid && SI(d.stage) >= WON(); }).length,
      vendorDeals: S.deals.filter(function (d) { return d.vendor_id === cid; }).length
    };
  }
  function confirmArchiveCompany(id) {
    if (!canArchive()) { toast("Only an owner or admin can archive records."); return; }
    var c = co(id); if (!c || !window.CRMRecordArchive) return;
    openModal(CRMRecordArchive.companyDialog(c, relatedCounts(c)));
  }
  function confirmRestoreCompany(id) {
    if (!canArchive()) { toast("Only an owner or admin can restore records."); return; }
    var c = co(id); if (!c || !window.CRMRecordArchive) return;
    openModal(CRMRecordArchive.restoreDialog(c));
  }
  function confirmArchiveQuote(dealId) {
    if (!canArchive()) { toast("Only an owner or admin can archive records."); return; }
    var d = dealById(dealId); if (!d || !d.quote || !window.CRMRecordArchive) return;
    openModal(CRMRecordArchive.quoteDialog({ dealId: d.id, number: d.quote.number || "draft", company: (co(d.company_id) || {}).name || "" }));
  }
  async function setArchive(table, id, archived) {
    var patch = archived
      ? { archived_at: new Date().toISOString(), archived_by: meName() }
      : { archived_at: null, archived_by: null };
    return CRMDB.update(table, id, patch, archived ? "archive" : "restore");
  }
  async function archiveCompany(id) {
    if (!canArchive()) return;
    var c = co(id); if (!c) return;
    closeModal();
    var saved = await setArchive("crm_companies", id, true);
    if (!saved) { toast("Could not archive " + c.name + ". Apply 20261112150000_crm_archive_columns.sql if the archive columns are not in the database yet.", "bad"); return; }
    c.archived_at = saved.archived_at || new Date().toISOString();
    c.archived_by = saved.archived_by || meName();
    render();
    closeDrawer();
    toast(c.name + " is archived. Its deals, quotes, contacts, and orders are still linked.");
  }
  async function restoreCompany(id) {
    if (!canArchive()) return;
    var c = co(id); if (!c) return;
    closeModal();
    var saved = await setArchive("crm_companies", id, false);
    if (!saved) { toast("Could not restore " + c.name + ".", "bad"); return; }
    c.archived_at = null;
    c.archived_by = "";
    render();
    toast(c.name + " is back on the lists.");
  }
  async function archiveQuote(dealId) {
    if (!canArchive()) return;
    var d = dealById(dealId); if (!d || !d.quote) return;
    var label = d.quote.number || "draft";
    closeModal();
    if (d.quote.id && quotesApi) {
      var saved = await setArchive("crm_quotes", d.quote.id, true);
      if (!saved) { toast("Could not archive quote " + label + ". Apply 20261112150000_crm_archive_columns.sql if the archive columns are not in the database yet.", "bad"); return; }
    }
    d.quote.archived = true;
    await saveDealCustom(d);
    render();
    closeDrawer();
    toast("Quote " + label + " is archived. The deal and its lines stay.");
  }
  function askMoveLineToLost(id, index) {
    var d = dealById(id);
    if (!d || !window.CRMLostLine) return;
    var plan = CRMLostLine.plan(d, index);
    if (plan.error) { toast(plan.error); return; }
    openModal("<h2>Move this line to a lost sale?</h2><p>" + esc(plan.confirm) + "</p><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='danger' data-act='q-lose-line-ok' data-id='" + id + "' data-i='" + index + "'>Move to Lost Sale</button></div>");
  }
  async function moveLineToLost(id, index) {
    var d = dealById(id);
    if (!d || !window.CRMLostLine) return;
    var plan = CRMLostLine.plan(d, index);
    if (plan.error) { toast(plan.error); return; }
    closeModal();
    var custom = { _status: "lost", _won_at: null, _lost_reason: plan.reason, _order_lines: [], _quote: null };
    if (plan.contact_id) custom._contact_id = plan.contact_id;
    var row = { company_id: plan.company_id, ship_to_id: plan.ship_to_id, description: plan.description, stage: plan.stage, sales_rep: plan.rep, custom: custom };
    var moved = plan.moved;
    if (moved.price != null && moved.price !== "") row.price_per_unit = moved.price;
    if (moved.qty != null && moved.qty !== "") { row.quantity = moved.qty; row.vendor_quantity = moved.qty; }
    if (moved.vendor_id != null && moved.vendor_id !== "") row.vendor_id = moved.vendor_id;
    if (moved.cost != null && moved.cost !== "") row.vendor_price_per_unit = moved.cost;
    if (moved.freight != null && moved.freight !== "") row.freight = moved.freight;
    var saved = await CRMDB.insert("crm_deals", row, "deal");
    if (!saved) return;
    var created = mapDeal(saved);
    created.quote = {
      id: null, db: false, number: "Q-" + TODAY.slice(0, 4) + "-" + String(created.id).padStart(4, "0"),
      company_id: plan.company_id, ship_to_id: plan.ship_to_id, contact_id: plan.contact_id,
      rep: plan.rep, date: TODAY, valid: 30, status: "draft", sent_date: null, po: "",
      freight: moved.freight, terms: Q.TERMS, lines: [moved]
    };
    S.deals.push(created);
    var quoted = await saveQuoteDoc(created);
    if (!quoted) {
      S.deals = S.deals.filter(function (x) { return x.id !== created.id; });
      await CRMDB.remove("crm_deals", created.id, "deal");
      toast("The line stayed on this quote. The lost sale was not created.", "bad");
      return;
    }
    var prev = clone(d.quote);
    d.quote.lines = plan.kept.slice();
    var removed = await applyQuoteChange(d, prev, { part: "line", index: 0, key: "remove" });
    if (!removed) {
      toast("The lost sale was created, but the line is still on this quote.", "bad");
      render();
      openDeal(created.id);
      return;
    }
    await addActivity({ deal_id: d.id, company_id: d.company_id, kind: "note", note: CRMLostLine.noteForSource(plan, created.quote.number), by: meName() });
    await addActivity({ deal_id: created.id, company_id: created.company_id, kind: "note", note: CRMLostLine.createdNote(plan.sourceNumber, plan.reason), by: meName() });
    render();
    openDeal(created.id);
    toast("Moved to a lost sale.");
  }
  async function markLost(id) {
    var d = dealById(id);
    d.status = "lost";
    d.lost_reason = $("#lostWhy") ? $("#lostWhy").value : "";
    var ok = await saveDealCustom(d);
    if (!ok) { d.status = "open"; return; }
    closeModal();
    await addActivity({ deal_id: id, company_id: d.company_id, kind: "move", note: "Marked lost" + (d.lost_reason ? ": " + d.lost_reason : "") + ".", by: meName() });
    render();
    openDeal(id);
    toast("Marked lost.");
  }
  async function reopenDeal(id) {
    var d = dealById(id);
    d.status = "open";
    d.lost_reason = "";
    var ok = await saveDealCustom(d);
    if (!ok) return;
    render();
    openDeal(id);
  }
  var deleting = false;
  function askDeleteDeal(id) {
    var d = dealById(id);
    if (!d) return;
    openModal("<h2>Delete this deal?</h2><p>Delete this deal and its quote permanently? This also removes its tasks, activity, quote and lines. This can't be undone.</p><p>Any signed-in teammate can delete a test deal. The company keeps a note of who deleted it.</p><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='danger' data-act='delete-deal-ok' data-id='" + d.id + "'>Delete</button></div>");
  }
  function askDeleteQuote(id) {
    var d = dealById(id);
    if (!d) return;
    openModal("<h2>Delete this quote?</h2><p>Delete this quote permanently? The deal stays. This removes the quote and its lines. This can't be undone.</p><p>Any signed-in teammate can delete a test quote. The deal stays on the board.</p><div class='mactions'><button class='ghost' data-act='mclose'>Cancel</button><button class='danger' data-act='delete-quote-ok' data-id='" + d.id + "'>Delete</button></div>");
  }
  function missingGuards(error) {
    if (!error) return false;
    var code = String(error.code || "");
    var msg = String(error.message || error.details || "");
    if (code === "PGRST202" || code === "42883") return true;
    return /crm_deal_delete_guards/i.test(msg) && /schema cache|does not exist|could not find/i.test(msg);
  }
  async function commissionRole() {
    var email = (S.authEmail || "").trim();
    if (!email) return { role: "", error: "Sign in before deleting." };
    var acc = await CRMDB.db.from("crm_commission_access").select("email,role,active").ilike("email", email.replace(/[%_]/g, ""));
    if (acc.error) return { role: "", error: "Could not check who can see invoices. " + CRMDB.explain(acc.error) };
    var mine = (acc.data || []).filter(function (a) {
      return String(a.email || "").toLowerCase() === email.toLowerCase() && a.active !== false;
    })[0];
    return { role: mine ? mine.role : "" };
  }
  async function rowsFor(table, column, id) {
    var res = await CRMDB.db.from(table).select("id").eq(column, id).limit(1);
    if (res.error) return { error: res.error };
    return { n: (res.data || []).length };
  }
  async function guardCounts(id) {
    var res = await CRMDB.db.rpc("crm_deal_delete_guards", { p_deal_id: id });
    if (res.error) {
      if (missingGuards(res.error)) return { missing: true };
      return { error: res.error };
    }
    var row = res.data || {};
    return { invoiceCount: +row.invoice_count || 0, flagCount: +row.flag_count || 0 };
  }
  async function deleteBlock(d) {
    if (!window.CRMDelete) return "Delete checks did not load. Reload the page.";
    var fresh = await CRMDB.db.from("crm_deals").select("id,stage,qbo_doc_id,qbo_doc_type,qbo_customer_id,qbo_synced_at").eq("id", d.id).limit(1);
    if (fresh.error) return "Could not re-check this deal. " + CRMDB.explain(fresh.error);
    var row = (fresh.data || [])[0];
    if (!row) return "This deal is already gone.";
    var invoiceCount;
    var flagCount;
    var guards = await guardCounts(d.id);
    if (guards.missing) {
      var role = await commissionRole();
      if (role.error) return role.error + " Nothing was deleted.";
      if (role.role !== "full") return "This was not deleted. QuickBooks invoices and uninvoiced flags are only visible to a full commission user, so this account cannot confirm the deal is safe to remove.";
      var invoices = await rowsFor("crm_qb_invoices", "deal_id", d.id);
      if (invoices.error) return "Could not check QuickBooks invoices. " + CRMDB.explain(invoices.error) + " Nothing was deleted.";
      var flags = await rowsFor("crm_uninvoiced_flags", "deal_id", d.id);
      if (flags.error) return "Could not check uninvoiced flags. " + CRMDB.explain(flags.error) + " Nothing was deleted.";
      invoiceCount = invoices.n;
      flagCount = flags.n;
    } else if (guards.error) {
      return "Could not check QuickBooks invoices and uninvoiced flags. " + CRMDB.explain(guards.error) + " Nothing was deleted.";
    } else {
      invoiceCount = guards.invoiceCount;
      flagCount = guards.flagCount;
    }
    var payments = await rowsFor("crm_order_payments", "deal_id", d.id);
    if (payments.error) return "Could not check payments. " + CRMDB.explain(payments.error) + " Nothing was deleted.";
    var lines = await CRMDB.db.from("crm_deal_lines").select("id,qb_invoice_id").eq("deal_id", d.id);
    if (lines.error) return "Could not check product lines. " + CRMDB.explain(lines.error) + " Nothing was deleted.";
    var lineInvoices = (lines.data || []).filter(function (l) { return l.qb_invoice_id != null && String(l.qb_invoice_id).trim() !== ""; }).length;
    var why = CRMDelete.reasons({
      stage: row.stage,
      stageName: stageName(row.stage),
      stages: S.stages,
      qbo: row,
      invoiceCount: invoiceCount,
      paymentCount: payments.n,
      flagCount: flagCount,
      lineInvoiceCount: lineInvoices
    });
    if (why.length) return "This was not deleted. " + why.join(" ");
    return { ok: true, stage: row.stage };
  }
  function forgetDeal(id) {
    S.deals = S.deals.filter(function (x) { return x.id !== id; });
    S.tasks = S.tasks.filter(function (x) { return x.deal_id !== id; });
    S.activity = S.activity.filter(function (x) { return x.deal_id !== id; });
    S.messages = (S.messages || []).filter(function (x) { return x.deal_id !== id; });
  }
  async function deleteDeal(id) {
    if (deleting) return;
    var d = dealById(id);
    if (!d) return;
    deleting = true;
    closeModal();
    try {
      var block = await deleteBlock(d);
      if (!block || block.ok !== true) { toast(typeof block === "string" ? block : "This was not deleted.", "bad"); return; }
      var desc = d.description || "Untitled deal";
      var worth = money(val(d));
      var companyId = d.company_id;
      var who = meName();
      var q = CRMDB.db.from("crm_deals").delete().eq("id", d.id);
      if (block.stage) q = q.eq("stage", block.stage);
      var res = await q.select("id");
      if (res.error) { toast("Could not delete this deal. " + CRMDB.explain(res.error), "bad"); return; }
      if (!res.data || !res.data.length) { toast("This deal was not deleted. Its stage changed, or the database kept the row.", "bad"); return; }
      forgetDeal(d.id);
      closeDrawer();
      await addActivity({ company_id: companyId || null, deal_id: null, kind: "note", note: "Deleted deal: " + desc + " (" + worth + ") by " + who, by: who });
      render();
      toast("Deleted.");
    } finally {
      deleting = false;
    }
  }
  async function deleteQuoteOnly(id) {
    if (deleting) return;
    var d = dealById(id);
    if (!d) return;
    deleting = true;
    closeModal();
    try {
      var block = await deleteBlock(d);
      if (!block || block.ok !== true) { toast(typeof block === "string" ? block : "This was not deleted.", "bad"); return; }
      var quote = d.quote;
      var label = (quote && quote.number) || d.description || "Quote";
      var worth = money(val(d));
      var who = meName();
      if (quotesApi) {
        var headers = await CRMDB.db.from("crm_quotes").select("id").eq("deal_id", d.id);
        if (headers.error) { toast("Could not check the quote. " + CRMDB.explain(headers.error) + " Nothing was deleted.", "bad"); return; }
        for (var i = 0; i < (headers.data || []).length; i++) {
          var gone = await CRMDB.db.from("crm_quotes").delete().eq("id", headers.data[i].id).eq("deal_id", d.id).select("id");
          if (gone.error || !gone.data || !gone.data.length) {
            toast("Could not delete the quote. " + (gone.error ? CRMDB.explain(gone.error) : "No quote row was removed.") + " The deal was kept.", "bad");
            return;
          }
        }
      }
      if (linesApi) {
        var lines = await CRMDB.db.from("crm_deal_lines").select("id").eq("deal_id", d.id);
        if (lines.error) { toast("Could not check product lines. " + CRMDB.explain(lines.error) + " The deal was kept.", "bad"); return; }
        for (var n = 0; n < (lines.data || []).length; n++) {
          var lineGone = await CRMDB.remove("crm_deal_lines", lines.data[n].id, "order line");
          if (!lineGone) return;
        }
      }
      var prevQuote = d.quote;
      d.quote = null;
      var saved = await saveDealCustom(d);
      if (!saved) { d.quote = prevQuote; return; }
      await addActivity({ deal_id: d.id, company_id: d.company_id, kind: "note", note: "Deleted quote: " + label + " (" + worth + ") by " + who + ". The deal was kept.", by: who });
      render();
      openDeal(d.id);
      toast("Deleted.");
    } finally {
      deleting = false;
    }
  }
  async function logToday(key, item, id) {
    if (todayBusy || !window.CRMToday) return;
    var spec = CRMToday.outcome(key);
    if (!spec || !id) return;
    todayBusy = true;
    try {
      if (item === "task") {
        var task = S.tasks.find(function (row) { return row.id === id; });
        if (!task || task.done) return;
        var company = task.company_id ? co(task.company_id) : null;
        if (company) {
          company.last = TODAY;
          if (!await saveCompany(company, ["last"])) return;
        }
        var act = await addActivity({ company_id: task.company_id || null, deal_id: task.deal_id || null, kind: spec.kind, note: spec.note, by: meName() });
        if (!act) return;
        if (spec.close) {
          var closed = await CRMDB.update("crm_tasks", task.id, { done: true, closed_at: new Date().toISOString(), closed_note: spec.note }, "follow-up");
          if (!closed) return;
          task.done = true;
          toast(spec.label + ". Follow-up closed.");
        } else {
          var next = CRMToday.nextBusinessDay(TODAY);
          var moved = await CRMDB.update("crm_tasks", task.id, { due: next }, "follow-up");
          if (!moved) return;
          task.due = day(moved.due) || next;
          toast(spec.label + ". Next call " + shortDate(task.due) + ".");
        }
      } else if (item === "call") {
        var planned = S.activity.find(function (row) { return row.id === id && row.kind === "call_planned"; });
        if (!planned) return;
        var plannedCo = planned.company_id ? co(planned.company_id) : null;
        if (plannedCo) {
          plannedCo.last = TODAY;
          if (!await saveCompany(plannedCo, ["last"])) return;
        }
        if (spec.close) {
          var savedCall = await CRMDB.update("crm_activity", planned.id, { kind: spec.kind, note: spec.note + (planned.note ? " | " + planned.note : ""), at: new Date().toISOString(), by_user: meName() }, spec.kind === "call" ? "call" : "note");
          if (!savedCall) return;
          var mapped = mapActivity(savedCall);
          var at = S.activity.findIndex(function (row) { return row.id === planned.id; });
          if (at >= 0) S.activity[at] = mapped;
          toast(spec.label + ". Planned call closed.");
        } else {
          var dial = await addActivity({ company_id: planned.company_id || null, deal_id: planned.deal_id || null, kind: spec.kind, note: spec.note, by: meName() });
          if (!dial) return;
          var nextDay = CRMToday.nextBusinessDay(TODAY);
          var shifted = await CRMDB.update("crm_activity", planned.id, { at: nextDay + "T18:00:00.000Z" }, "call");
          if (!shifted) return;
          var again = mapActivity(shifted);
          var idx = S.activity.findIndex(function (row) { return row.id === planned.id; });
          if (idx >= 0) S.activity[idx] = again;
          toast(spec.label + ". Next call " + shortDate(nextDay) + ".");
        }
      } else return;
      render();
    } finally {
      todayBusy = false;
    }
  }
  function clearWhoLabel(who) {
    return who + (String(who || "").slice(-1).toLowerCase() === "s" ? "'" : "'s");
  }
  function todayClearRows() {
    if (!window.CRMToday || !todayWho || todayWho !== meName()) return [];
    return CRMToday.items({ tasks: S.tasks, activity: S.activity, today: TODAY, who: todayWho });
  }
  function followupClearRows() {
    if (!taskWho || taskWho !== meName()) return [];
    return S.tasks.filter(function (task) { return !task.done && task.assignee === taskWho; });
  }
  function todayKey(row) { return row.type + ":" + row.id; }
  function todayPickedRows(rows) {
    return (rows || todayClearRows()).filter(function (row) { return todayPick[todayKey(row)]; });
  }
  function pruneTodayPick(rows) {
    var keep = {};
    (rows || []).forEach(function (row) {
      var key = todayKey(row);
      if (todayPick[key]) keep[key] = true;
    });
    todayPick = keep;
  }
  function pruneFollowPick() {
    var keep = {};
    followupClearRows().forEach(function (task) {
      if (followPick[String(task.id)]) keep[String(task.id)] = true;
    });
    followPick = keep;
  }
  function clearBar(scope, canClear, picked, hint) {
    var clearAct = scope === "today" ? "today-clear" : "followups-clear";
    var selectedAct = scope === "today" ? "today-clear-selected" : "followups-clear-selected";
    return "<div class='clear-bar'><p class='clear-hint'>" + esc(hint) + "</p><button type='button' class='ghost' data-act='pick-all' data-scope='" + scope + "'" + (canClear ? "" : " disabled") + ">Select all</button><button type='button' class='ghost' data-act='pick-none' data-scope='" + scope + "'" + (canClear ? "" : " disabled") + ">Select none</button><button type='button' class='primary' data-act='" + selectedAct + "'" + (canClear && picked ? "" : " disabled") + ">Clear selected (" + picked + ")</button><button type='button' class='ghost' data-act='" + clearAct + "'" + (canClear ? "" : " disabled") + ">Clear all</button></div>";
  }
  function groupPickButtons(scope, group, canClear) {
    if (!canClear) return "";
    return "<span class='group-pick'><button type='button' class='ghost' data-act='pick-all' data-scope='" + scope + "' data-group='" + esc(group) + "'>Select all</button><button type='button' class='ghost' data-act='pick-none' data-scope='" + scope + "' data-group='" + esc(group) + "'>Select none</button></span>";
  }
  function bindPicks(scope) {
    document.querySelectorAll("[data-pick='" + scope + "']").forEach(function (box) {
      box.addEventListener("change", function () {
        if (scope === "today") todayPick[box.dataset.type + ":" + box.dataset.id] = box.checked;
        else followPick[String(box.dataset.id)] = box.checked;
        if (scope === "today") vToday();
        else vTasks();
      });
    });
  }
  function setPicks(scope, group, on) {
    if (scope === "today") {
      if (!todayWho || todayWho !== meName() || !window.CRMToday) return;
      var rows = CRMToday.items({ tasks: S.tasks, activity: S.activity, today: TODAY, who: todayWho });
      var packed = CRMToday.groups(rows, TODAY);
      var chosen = rows;
      if (group === "today") chosen = packed.today;
      else if (group) {
        var band = packed.overdue.find(function (item) { return item.key === group; });
        chosen = band ? band.rows : [];
      }
      chosen.forEach(function (row) { todayPick[todayKey(row)] = on; });
      if (!on && !group) todayPick = {};
      vToday();
      return;
    }
    if (!taskWho || taskWho !== meName()) return;
    var tasks = followupClearRows().slice().sort(function (a, b) { return a.due < b.due ? -1 : 1; });
    function shown(match) { return tasks.filter(match).slice(0, 99); }
    if (group === "Overdue") tasks = shown(function (task) { return task.due < TODAY; });
    else if (group === "Today") tasks = shown(function (task) { return task.due === TODAY; });
    else if (group === "Coming up") tasks = shown(function (task) { return task.due > TODAY; });
    else tasks = shown(function (task) { return task.due < TODAY; }).concat(shown(function (task) { return task.due === TODAY; }), shown(function (task) { return task.due > TODAY; }));
    tasks.forEach(function (task) { followPick[String(task.id)] = on; });
    if (!on && !group) followPick = {};
    vTasks();
  }
  function confirmClearList(spec) {
    if (!spec.who) { toast(spec.pick); return; }
    if (spec.who !== meName()) { toast(spec.own); return; }
    if (!spec.rows.length) { toast(spec.empty); return; }
    openModal("<h2>" + esc(spec.title) + "</h2><p>" + spec.body + "</p><div class='mactions'><button class='ghost' type='button' data-act='mclose'>Cancel</button><button class='danger' type='button' data-act='" + spec.ok + "'>" + esc(spec.title) + "</button></div>");
  }
  function confirmClearToday(selectedOnly) {
    var rows = selectedOnly ? todayPickedRows() : todayClearRows();
    confirmClearList({
      who: todayWho,
      rows: rows,
      pick: "Pick a person before clearing a Today list.",
      own: "You can clear only your own Today list.",
      empty: selectedOnly ? "Select at least one item to clear." : "Nothing on this Today list to clear.",
      title: selectedOnly ? "Clear selected" : "Clear all",
      ok: selectedOnly ? "today-clear-selected-ok" : "today-clear-ok",
      body: "Close " + (selectedOnly ? rows.length + " selected" : "all " + rows.length) + " items on " + esc(clearWhoLabel(todayWho || "")) + " Today list? This can't be undone from here."
    });
  }
  function confirmClearFollowups(selectedOnly) {
    var rows = selectedOnly ? followupClearRows().filter(function (task) { return followPick[String(task.id)]; }) : followupClearRows();
    var later = rows.filter(function (task) { return task.due > TODAY; }).length;
    confirmClearList({
      who: taskWho,
      rows: rows,
      pick: "Pick a person before clearing follow-ups.",
      own: "You can clear only your own follow-ups.",
      empty: selectedOnly ? "Select at least one follow-up to clear." : "Nothing on this Follow-ups list to clear.",
      title: selectedOnly ? "Clear selected" : "Clear all",
      ok: selectedOnly ? "followups-clear-selected-ok" : "followups-clear-ok",
      body: "Close " + (selectedOnly ? rows.length + " selected" : "all " + rows.length) + " open follow-ups on " + esc(clearWhoLabel(taskWho || "")) + " Follow-ups list? " + later + (later === 1 ? " is" : " are") + " not yet due. This can't be undone from here."
    });
  }
  async function closeFollowUpRow(task, note) {
    if (!task || task.done) return true;
    var saved = await CRMDB.update("crm_tasks", task.id, { done: true, closed_at: new Date().toISOString(), closed_note: note }, "follow-up");
    if (!saved) return false;
    task.done = true;
    return true;
  }
  async function closePlannedCall(planned) {
    if (!planned || planned.kind !== "call_planned") return true;
    var note = planned.note || "";
    if (note.indexOf("Cleared from Today list") !== 0) note = "Cleared from Today list" + (note ? " | " + note : "");
    var savedCall = await CRMDB.update("crm_activity", planned.id, { kind: "call_cleared", note: note }, "planned call");
    if (!savedCall) return false;
    var mapped = mapActivity(savedCall);
    var at = S.activity.findIndex(function (item) { return item.id === planned.id; });
    if (at >= 0) S.activity[at] = mapped;
    else planned.kind = "call_cleared";
    return true;
  }
  async function clearListedRows(rows, closeOne) {
    var closed = 0;
    for (var i = 0; i < rows.length; i++) {
      var ok = await closeOne(rows[i]);
      if (!ok) return { closed: closed, failed: true, left: rows.length - closed };
      closed += 1;
    }
    return { closed: closed, failed: false, left: 0 };
  }
  function reportClear(result) {
    closeModal();
    render();
    if (result.failed) toast("Cleared " + result.closed + " items, then stopped. " + result.left + (result.left === 1 ? " is" : " are") + " still on the list.", "bad");
    else toast("Cleared " + result.closed + " items.");
  }
  async function clearTodayList(selectedOnly) {
    if (todayBusy || !window.CRMToday) return;
    var rows = selectedOnly ? todayPickedRows() : todayClearRows();
    if (!rows.length) { closeModal(); return; }
    todayBusy = true;
    try {
      var result = await clearListedRows(rows, async function (row) {
        if (row.type === "task") {
          return closeFollowUpRow(S.tasks.find(function (item) { return item.id === row.id; }), "Cleared from Today list");
        }
        if (row.type === "call") {
          return closePlannedCall(S.activity.find(function (item) { return item.id === row.id && item.kind === "call_planned"; }));
        }
        return true;
      });
      todayPick = {};
      reportClear(result);
    } finally {
      todayBusy = false;
    }
  }
  async function clearFollowupsList(selectedOnly) {
    if (todayBusy) return;
    var rows = selectedOnly ? followupClearRows().filter(function (task) { return followPick[String(task.id)]; }) : followupClearRows();
    if (!rows.length) { closeModal(); return; }
    todayBusy = true;
    try {
      var result = await clearListedRows(rows, function (task) {
        return closeFollowUpRow(task, "Cleared from Follow-ups list");
      });
      followPick = {};
      reportClear(result);
    } finally {
      todayBusy = false;
    }
  }
  async function toggleTask(id, done) {
    var t = S.tasks.find(function (x) { return x.id === id; });
    var saved = await CRMDB.update("crm_tasks", id, { done: !!done }, "follow-up");
    if (!saved) { render(); return; }
    t.done = !!done;
    render();
  }
  async function addTaskFromForm() {
    var title = $("#ntTitle").value.trim();
    if (!title) { toast("Write the follow-up first."); return; }
    var task = await addTask({ title: title, assignee: $("#ntWho").value, due: $("#ntDue").value || TODAY });
    if (!task || task.duplicate) return;
    render();
    toast("Follow-up added.");
  }
  async function addShip(companyId) {
    var label = $("#nsLabel").value.trim();
    var address = $("#nsAddr").value.trim();
    if (!address) { toast("Add the address."); return; }
    var saved = await CRMDB.insert("crm_ship_tos", { company_id: companyId, label: label || "Ship-to", address: address, is_default: false }, "ship-to");
    if (!saved) return;
    S.shipTos.push({ id: saved.id, company_id: companyId, label: saved.label || label || "Ship-to", address: saved.address, is_default: false });
    openCompany(companyId);
  }
  async function delShip(id) {
    var s = S.shipTos.find(function (x) { return x.id === id; });
    var gone = await CRMDB.remove("crm_ship_tos", id, "ship-to");
    if (!gone) return;
    S.shipTos = S.shipTos.filter(function (x) { return x.id !== id; });
    if (s) openCompany(s.company_id);
  }
  async function addContact(companyId) {
    var name = $("#ncName").value.trim();
    if (!name) { toast("Add a name."); return; }
    var saved = await CRMDB.insert("crm_contacts", { company_id: companyId, role: $("#ncRole").value.trim() || null, name: name, email: $("#ncEmail").value.trim() || null, phone: $("#ncPhone").value.trim() || null }, "contact");
    if (!saved) return;
    S.contacts.push({ id: saved.id, company_id: companyId, role: saved.role || "", name: saved.name, email: saved.email || "", phone: saved.phone || "" });
    editingContactId = null;
    openCompany(companyId);
  }
  function startEditContact(id) {
    var x = S.contacts.find(function (y) { return y.id === id; });
    if (!x) { toast("That contact is not loaded. Reload the CRM and try again.", "bad"); return; }
    editingContactId = id;
    openCompany(x.company_id);
  }
  function cancelEditContact(companyId) {
    editingContactId = null;
    openCompany(companyId);
  }
  async function saveContact(id) {
    var x = S.contacts.find(function (y) { return y.id === id; });
    if (!x) { toast("That contact is not loaded.", "bad"); return; }
    var name = $("#ncName").value.trim();
    if (!name) { toast("Add a name."); return; }
    var patch = { role: $("#ncRole").value.trim() || null, name: name, email: $("#ncEmail").value.trim() || null, phone: $("#ncPhone").value.trim() || null };
    var saved = await CRMDB.update("crm_contacts", id, patch, "contact");
    if (!saved) return;
    x.role = saved.role || "";
    x.name = saved.name;
    x.email = saved.email || "";
    x.phone = saved.phone || "";
    editingContactId = null;
    openCompany(x.company_id);
  }
  async function delContact(id) {
    var x = S.contacts.find(function (y) { return y.id === id; });
    var gone = await CRMDB.remove("crm_contacts", id, "contact");
    if (!gone) return;
    if (editingContactId === id) editingContactId = null;
    S.contacts = S.contacts.filter(function (y) { return y.id !== id; });
    if (x) openCompany(x.company_id);
  }
  async function quickLog(kind, companyId) {
    var labels = { call: "Call", email: "Email", touch: "Touch" };
    var label = labels[kind] || "Touch";
    var used = labels[kind] ? kind : "touch";
    if (companyId) {
      var c = co(companyId);
      if (!c) return;
      c.last = TODAY;
      var ok = await saveCompany(c, ["last"]);
      if (!ok) return;
    }
    var act = await addActivity({ company_id: companyId || null, kind: used, note: label + " logged for the morning huddle.", by: meName() });
    if (!act) return;
    toast(label + " logged for " + meName() + ". Nothing was emailed or texted.");
    if (companyId) { render(); openCompany(companyId); }
  }
  async function logContact(id) { return quickLog("touch", id); }
  async function startSetup(id) {
    var c = co(id);
    c.setup = c.setup || {};
    if (!c.setup_started) c.setup_started = TODAY;
    var ok = await saveCompany(c, ["custom"]);
    if (!ok) return;
    var trigger = c.kind === "vendor" ? "new_vendor" : "new_customer";
    var rules = S.rules.filter(function (r) { return r.active && r.trigger === trigger; });
    if (rules.length) { for (var i = 0; i < rules.length; i++) await fire(rules[i], null, c, TODAY, "r" + rules[i].id + ":c" + c.id); }
    else {
      var who = S.team.find(function (p) { return p.team === (c.kind === "vendor" ? "accounting" : "operations") && p.active !== false; }) || me();
      await addTask({ title: (c.kind === "vendor" ? "Start vendor setup for " : "Start customer setup for ") + c.name, assignee: who.name, company_id: c.id, due: TODAY, dedupe_key: trigger + ":" + c.id });
    }
    render();
    openCompany(id);
    toast("Setup started. Nothing was emailed.");
  }
  async function markQb(id) {
    var c = co(id);
    syncReadyFlags(c);
    if (c.kind === "vendor" && !itemDone(c, { key: "vendor_form", doc: 1 })) { toast("Check the vendor form and W-9 first."); return; }
    c.qb_id = (c.kind === "vendor" ? "QBV-" : "QB-") + c.id;
    c.setup = c.setup || {};
    c.setup.qb = true;
    syncReadyFlags(c);
    var ok = await saveCompany(c, ["custom"]);
    if (!ok) { c.qb_id = ""; return; }
    var amber = S.team.find(function (p) { return p.team === "accounting"; });
    if (amber) await queueDraft(amber, c.name + " marked ready for QuickBooks in the CRM. QuickBooks was not changed.", "", TODAY, "qb:" + c.id, null, c, null);
    render();
    openCompany(id);
    toast("Marked in the CRM. QuickBooks was not changed.");
  }
  function shiftMonth(n) {
    if (!n) calMonth = null;
    else {
      var b = calMonth ? new Date(calMonth + "-01T00:00:00") : new Date(T.getFullYear(), T.getMonth(), 1);
      b.setMonth(b.getMonth() + n);
      calMonth = b.getFullYear() + "-" + String(b.getMonth() + 1).padStart(2, "0");
    }
    vCalendar();
  }
  async function postNote() {
    var ta = $("#noteText");
    var text = ta.value.trim();
    if (!text) { toast("Write the note first."); return; }
    var cid = +ta.dataset.noteCo;
    var did = +ta.dataset.noteDeal || null;
    var act = await addActivity({ company_id: cid, deal_id: did, kind: "note", note: text, by: meName() });
    if (!act) return;
    if (did) openDeal(did); else openCompany(cid);
    toast("Note posted.");
  }
  async function deleteField(id) {
    var gone = await CRMDB.remove("crm_custom_fields", id, "custom field");
    if (!gone) return;
    S.fields = S.fields.filter(function (f) { return f.id !== id; });
    vSetup();
  }
  async function addField() {
    var label = $("#cfLabel").value.trim();
    if (!label) { toast("Name the field."); return; }
    var type = $("#cfType").value;
    var key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || ("f_" + Date.now());
    var saved = await CRMDB.insert("crm_custom_fields", { entity: $("#cfEntity").value, key: key, label: label, type: type, options: type === "select" ? $("#cfOpts").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : [], position: S.fields.length + 1, active: true }, "custom field");
    if (!saved) return;
    S.fields.push({ id: saved.id, entity: saved.entity, key: saved.key, label: saved.label, type: saved.type, options: saved.options || [], position: saved.position || 0, active: true });
    vSetup();
  }
  async function enrollCompany(companyId) {
    var c = co(companyId);
    var name = $("#enSeq").value;
    if (!name) { toast("No sequence is loaded. Sign in if the steps are hidden."); return; }
    if ((c.enrollments || []).some(function (e) { return e.sequence_name === name && e.status === "active"; })) { toast("Already in that sequence."); return; }
    var ct = S.contacts.find(function (x) { return x.company_id === companyId && x.email; });
    c.enrollments = c.enrollments || [];
    c.enrollments.push({ id: "en-" + Date.now(), sequence_name: name, contact_id: ct ? ct.id : null, start: TODAY, step: 0, status: "active", sent: [] });
    var ok = await saveCompany(c, ["custom"]);
    if (!ok) { c.enrollments.pop(); return; }
    render();
    openCompany(companyId);
    toast("Sequence started. Due steps wait for Queue draft. Nothing is sent.");
  }
  function findEnrollment(id) {
    var found = null;
    S.companies.forEach(function (c) { (c.enrollments || []).forEach(function (e) { if (String(e.id) === String(id)) found = { e: e, c: c }; }); });
    return found;
  }
  async function seqAction(id, how) {
    var found = findEnrollment(id);
    if (!found) return;
    var en = found.e, c = found.c;
    var sq = seqByName(en.sequence_name);
    if (how === "stop") { en.status = "stopped"; en.reason = "Stopped"; }
    else if (how === "skip") { en.step += 1; if (sq && en.step >= sq.steps.length) { en.status = "done"; en.reason = "Finished"; } }
    else if (how === "send") {
      if (!sq) return;
      var st = sq.steps[en.step];
      var variant = (st.variants || [])[0] || {};
      var ct = seqContact(en);
      var subject = fillSeq(variant.subject, en);
      var body = fillSeq(variant.body, en);
      var rep = S.team.find(function (p) { return p.name === ((co(c.id) || {}).owner || meName()); }) || me();
      var made = await queueDraft(rep, "Sequence draft (not sent): " + subject, (ct ? "To " + ct.email + "\n\n" : "") + body, TODAY, "seq:" + en.id + ":" + st.step, null, c, null);
      if (made === null) return;
      en.sent = en.sent || [];
      en.sent.push({ step: st.step, at: TODAY });
      en.step += 1;
      if (en.step >= sq.steps.length) { en.status = "done"; en.reason = "Finished"; }
      toast("Draft queued for " + rep.name + ". Nothing was sent.");
    }
    var ok = await saveCompany(c, ["custom"]);
    if (!ok) return;
    render();
  }
  function setGateMsg(text, kind) {
    var el = $("#gateMsg");
    if (!el) return;
    el.textContent = text || "";
    el.className = "gate-msg" + (kind === "bad" ? " bad" : "");
  }
  function showGate(message) {
    sessionGen += 1;
    admitEmail = "";
    S.entered = false;
    S.meId = null;
    S.authEmail = "";
    S.authLocked = false;
    ["stages", "team", "rules", "fields", "companies", "contacts", "shipTos", "deals", "tasks", "activity", "stepRows", "targets", "outreach", "products", "messages"].forEach(function (k) { S[k] = []; });
    var view = $("#view");
    if (view) view.innerHTML = "";
    var shell = $("#shell");
    var gate = $("#authGate");
    if (shell) shell.hidden = true;
    if (gate) gate.hidden = false;
    document.documentElement.dataset.crmGate = "signed-out";
    document.documentElement.classList.remove("crm-has-session");
    if ($("#drawer")) closeDrawer();
    if ($("#modal")) closeModal();
    if (message != null) setGateMsg(message);
    setSaveState("", "");
    if (window.CRMMessages) CRMMessages.stop();
  }
  async function rejectSession(message) {
    gateHold = true;
    admitEmail = "";
    try { await CRMDB.db.auth.signOut(); } catch (e) { /* still hide the CRM */ }
    showGate(message);
    gateHold = false;
  }
  async function signOut() {
    gateHold = true;
    admitEmail = "";
    try { await CRMDB.db.auth.signOut(); } catch (e) { /* still hide the CRM */ }
    if (window.DrivenPageCache) DrivenPageCache.clear();
    showGate("Signed out.");
    gateHold = false;
  }
  async function enterCrm(session) {
    if (window.CRMAuth && CRMAuth.isRecovery()) return;
    var email = String((session && session.user && session.user.email) || "").trim();
    if (!email) { await rejectSession("That sign-in had no email. Try again."); return; }
    var key = email.toLowerCase();
    if (S.entered && S.authEmail.toLowerCase() === key) return;
    if (admitEmail === key) return;
    admitEmail = key;
    var gen = ++sessionGen;
    var painted = restoreCrmCache(key);
    if (painted) {
      S.authEmail = email;
      S.authLocked = true;
      var cachedPerson = S.team.find(function (t) { return String(t.email || "").toLowerCase() === key && t.active !== false; });
      if (cachedPerson) S.meId = cachedPerson.id;
      var gate0 = $("#authGate");
      var shell0 = $("#shell");
      if (gate0) gate0.hidden = true;
      if (shell0) shell0.hidden = false;
      document.documentElement.classList.add("crm-has-session");
      document.documentElement.dataset.crmGate = "signed-in";
      paintWho();
      var asked0 = new URLSearchParams(location.search).get("view");
      if (asked0 && VIEW_CAT[asked0]) S.view = asked0;
      render();
      setSaveState("Showing the last CRM while it refreshes…", "");
    } else {
      setGateMsg("Checking " + email + "…");
    }
    async function lookupTeam() {
      var pattern = email.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
      return CRMDB.db.from("crm_team").select("id,name,email,team,alert_via,active").ilike("email", pattern).eq("active", true).limit(2);
    }
    var res = await lookupTeam();
    if (res.error || !(res.data || []).length) res = await lookupTeam();
    if (gen !== sessionGen) return;
    var mine = !res.error && (res.data || []).find(function (t) { return String(t.email || "").toLowerCase() === key && t.active !== false; });
    if (res.error || !mine) {
      var why = res.error
        ? ("Could not confirm " + email + " on the team. " + CRMDB.explain(res.error))
        : (email + " is not an active Driven team address. No CRM data was loaded.");
      if (window.DrivenPageCache) DrivenPageCache.clear(email);
      await rejectSession(why);
      return;
    }
    S.authEmail = email;
    S.authLocked = true;
    S.meId = mine.id;
    if (!painted) setSaveState("Loading…", "");
    var ok = await loadAll();
    if (gen !== sessionGen) return;
    if (ok) {
      var person = S.team.find(function (t) { return String(t.email || "").toLowerCase() === key && t.active !== false; });
      if (!person) {
        await rejectSession(email + " is not an active Driven team address. No CRM data was loaded.");
        return;
      }
      S.meId = person.id;
    } else {
      ["rules", "fields", "companies", "contacts", "shipTos", "deals", "tasks", "activity", "stepRows", "targets", "outreach", "products", "messages"].forEach(function (k) { S[k] = []; });
      S.team = [{ id: mine.id, name: mine.name, email: email, team: mine.team, via: mine.alert_via || "both", active: true }];
      S.meId = mine.id;
    }
    S.entered = true;
    S.authLocked = true;
    var gate = $("#authGate");
    var shell = $("#shell");
    if (gate) gate.hidden = true;
    if (shell) shell.hidden = false;
    document.documentElement.classList.add("crm-has-session");
    document.documentElement.dataset.crmGate = "signed-in";
    paintWho();
    if (!ok) return;
    await loadPrefs();
    if (gen !== sessionGen) return;
    var asked = new URLSearchParams(location.search).get("view");
    if (asked === "vendors") { location.replace("vendors.html"); return; }
    if (asked === "calculator" && new URLSearchParams(location.search).get("from") === "vendors") {
      S.calcReturn = "vendors";
      try { sessionStorage.setItem("driven-calc-return", "vendors.html"); } catch (e) {}
    }
    if (asked && VIEW_CAT[asked]) S.view = asked;
    render();
    if (window.DrivenPageCache) DrivenPageCache.set("crm", crmCacheState(), email);
    var signedIn = S.team.find(function (t) { return t.id === +S.meId; });
    setSaveState("Signed in as " + (signedIn ? signedIn.name : email) + " · " + email, "ok");
    Promise.all([
      expireOldQuotes(),
      runAutomations(),
      window.CRMVendors ? CRMVendors.load() : null,
      window.CRMCommissions ? CRMCommissions.load() : null,
      window.CRMSupply ? CRMSupply.load() : null,
      window.CRMPortal ? CRMPortal.load() : null,
      window.CRMPortalOrders ? CRMPortalOrders.load() : null,
      window.CRMMessages ? CRMMessages.start(CRMDB.db, toast) : null
    ]).then(function () {
      if (gen !== sessionGen) return;
      render();
      if (window.DrivenPageCache) DrivenPageCache.set("crm", crmCacheState(), email);
    }).catch(function () {});
  }
  function openTargetPicker() {
    if (!S.targets.length) { toast(S.targetsNote || "No target accounts are visible."); return; }
    var linked = {};
    S.companies.forEach(function (c) { if (c.target_account_id) linked[c.target_account_id] = 1; });
    var rows = sortedBy(S.targets.filter(function (t) { return !linked[t.id]; }), "company").slice(0, 40);
    openModal("<h2>Add a prospect</h2><p>Copies the target account into a CRM company. It does not send outreach.</p><div class='panel' style='max-height:360px;overflow:auto'>" + rows.map(function (t) {
      return "<div class='cf'><div><b>" + esc(t.company) + "</b> <span class='log'>" + esc([t.city, t.state].filter(Boolean).join(", ")) + "</span></div><button class='ghost' data-act='target-add' data-id='" + t.id + "'>Add</button></div>";
    }).join("") + "</div><div class='mactions'><button class='ghost' data-act='mclose'>Close</button></div>");
  }
  async function addTarget(id) {
    var t = S.targets.find(function (x) { return x.id === id; });
    if (!t) return;
    var saved = await CRMDB.insert("crm_companies", { name: t.company, kind: "prospect", list: "potential", owner: t.owner || null, billing_address: [t.city, t.state].filter(Boolean).join(", ") || null, target_account_id: t.id, custom: {} }, "company");
    if (!saved) return;
    var c = mapCompany(saved);
    S.companies.push(c);
    if (t.contact_name) {
      var ct = await CRMDB.insert("crm_contacts", { company_id: c.id, name: t.contact_name, role: t.contact_title || null, email: t.contact_email || null, phone: t.contact_phone || null }, "contact");
      if (ct) S.contacts.push({ id: ct.id, company_id: c.id, role: ct.role || "", name: ct.name, email: ct.email || "", phone: ct.phone || "" });
    }
    closeModal();
    render();
    openCompany(c.id);
  }
  async function saveVoiceNote() {
    var cid = +$("#vCo").value;
    var text = $("#vText").value.trim();
    if (!cid || !text) { toast("Pick the company and write a note."); return; }
    var c = co(cid);
    c.last = TODAY;
    var ok = await saveCompany(c, ["last"]);
    if (!ok) return;
    var act = await addActivity({ company_id: cid, kind: "call", note: text, by: meName() });
    if (!act) return;
    closeModal();
    render();
    openCompany(cid);
  }

  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.dataset || el.dataset.qpickQ == null || el.dataset.qpickQ === "") return;
    var body = document.querySelector("[data-qpick-body='" + el.dataset.qpickQ + "']");
    if (!body) return;
    var pickedDeal = dealById(+el.dataset.qpickDeal);
    var line = pickedDeal && pickedDeal.quote && pickedDeal.quote.lines[+el.dataset.qpickQ];
    body.innerHTML = quoteCatalogRows(el.dataset.qpickDeal, el.dataset.qpickQ, el.value, line ? line.product_id : null);
  });

  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el.id === "nqCo") { fillQuoteDeals(); return; }
    if (el.id === "mqCo") { paintMassList(); return; }
    if (el.dataset && el.dataset.vnd && window.CRMVendors) { CRMVendors.onChange(el); return; }
    if (el.dataset && el.dataset.com && window.CRMCommissions) { CRMCommissions.onChange(el); return; }
    if (el.dataset.act === "rule-on") { saveRule(+el.dataset.id, { active: el.checked }); return; }
    if (el.dataset.act === "via") { saveVia(+el.dataset.id, el.value); return; }
    if (el.dataset.ruleMsg) { saveRule(+el.dataset.ruleMsg, { message: el.value }); return; }
    if (el.dataset.ruleDays) {
      var days = el.value.split(",").map(function (s) { return parseInt(s, 10); }).filter(function (n) { return n >= 0; });
      if (days.length) saveRule(+el.dataset.ruleDays, { offset_days: days });
      return;
    }
    if (el.dataset.stageName) { saveStage(el.dataset.stageName, { name: el.value || el.dataset.stageName }); return; }
    if (el.dataset.stageReq) {
      var req = el.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      saveStage(el.dataset.stageReq, { required_fields: req });
      return;
    }
    if (el.dataset.stepSubject || el.dataset.stepBody || el.dataset.stepDay) { saveStepEl(el); return; }
    if (el.dataset.textok) { saveTextOk(+el.dataset.textok, el.checked); return; }
    if (el.dataset.setup) { saveSetup(+el.dataset.id, el.dataset.setup, el.checked); return; }
    if (el.dataset.ol) { saveOrderCell(el.dataset.ol, el.value); return; }
    if (el.dataset.od) { saveOrderDeal(el.dataset.od, el.type === "checkbox" ? el.checked : el.value); return; }
    if (el.dataset.inv) { trackDrawerSave(function () { return saveInvoiceField(el); }); return; }
    if (el.dataset.delivery) { trackDrawerSave(function () { return saveQuoteDelivery(el); }); return; }
    var dr = el.closest("#drawer");
    if (dr && dr.dataset.quote && (el.dataset.q || el.dataset.ql)) {
      var d = dealById(+dr.dataset.quote);
      if (!d || !d.quote) return;
      if (el.dataset.ql) trackDrawerSave(function () { return onQuoteField(d, { part: "line", raw: el.dataset.ql, value: controlValue(el) }); });
      else trackDrawerSave(function () { return onQuoteField(d, { part: "head", key: el.dataset.q, value: controlValue(el) }); });
      return;
    }
    if (dr && dr.dataset.deal && el.dataset.dl) {
      var dealLine = dealById(+dr.dataset.deal);
      if (!dealLine) return;
      if (!dealLine.quote) dealLine.quote = blankQuote(dealLine);
      trackDrawerSave(function () { return onQuoteField(dealLine, { part: "line", raw: el.dataset.dl, value: controlValue(el) }); });
      return;
    }
    if (dr && dr.dataset.deal && (el.dataset.k || el.dataset.x)) { trackDrawerSave(function () { return saveDealField(dealById(+dr.dataset.deal), el); }); return; }
    if (dr && dr.dataset.company && (el.dataset.k || el.dataset.x)) { saveCompanyField(co(+dr.dataset.company), el); return; }
  });

  async function saveRule(id, patch) {
    var saved = await CRMDB.update("crm_automation_rules", id, patch, "automation");
    if (!saved) return;
    var r = S.rules.find(function (x) { return x.id === id; });
    if (!r) return;
    if ("active" in patch) r.active = patch.active;
    if ("message" in patch) r.msg = patch.message;
    if ("offset_days" in patch) r.days = patch.offset_days;
    toast("Automation saved.");
  }
  async function saveVia(id, via) {
    var saved = await CRMDB.update("crm_team", id, { alert_via: via }, "teammate");
    if (!saved) return;
    var p = S.team.find(function (t) { return t.id === id; });
    if (p) p.via = via;
  }
  async function saveStage(key, patch) {
    var s = S.stages.find(function (x) { return x.key === key; });
    if (!s) return;
    if (!s.id) { toast("Expired / Rejected is on the board. The name is saved for everyone after the stage is added in the database."); return; }
    var saved = await CRMDB.update("crm_stages", s.id, patch, "stage");
    if (!saved) return;
    if (patch.name) s.name = patch.name;
    if (patch.required_fields) s.req = patch.required_fields;
    toast("Stage saved.");
  }
  async function saveStepEl(el) {
    if (el.dataset.stepDay) {
      var ids = el.dataset.stepDay.split(",").filter(Boolean);
      var dayN = +el.value || 0;
      for (var i = 0; i < ids.length; i++) {
        var saved = await CRMDB.update("crm_sequence_steps", +ids[i], { day_offset: dayN }, "sequence step");
        if (!saved) return;
        var row = S.stepRows.find(function (r) { return r.id === +ids[i]; });
        if (row) row.day_offset = dayN;
      }
      return;
    }
    var id = +(el.dataset.stepSubject || el.dataset.stepBody);
    var patch = el.dataset.stepSubject ? { subject: el.value } : { body: el.value };
    var saved2 = await CRMDB.update("crm_sequence_steps", id, patch, "sequence step");
    if (!saved2) return;
    var row2 = S.stepRows.find(function (r) { return r.id === id; });
    if (row2) Object.assign(row2, patch);
  }
  async function saveTextOk(contactId, on) {
    var x = S.contacts.find(function (c) { return c.id === contactId; });
    if (!x) return;
    var c = co(x.company_id);
    c.textOk = c.textOk || {};
    c.textOk[contactId] = !!on;
    var ok = await saveCompany(c, ["custom"]);
    if (!ok) delete c.textOk[contactId];
  }
  async function saveSetup(companyId, key, on) {
    var c = co(companyId);
    c.setup = c.setup || {};
    c.setup[key] = !!on;
    if (on && !c.setup_started) c.setup_started = TODAY;
    syncReadyFlags(c);
    var ok = await saveCompany(c, ["custom"]);
    if (!ok) return;
    if (c.alert_amber) {
      var rules = S.rules.filter(function (r) { return r.active && r.trigger === "vendor_ready"; });
      if (rules.length) await fire(rules[0], null, c, TODAY, "r" + rules[0].id + ":c" + c.id);
      else {
        var amber = S.team.find(function (p) { return p.name === "Amber"; }) || S.team.find(function (p) { return p.team === "accounting"; });
        if (amber) await queueDraft(amber, c.name + " is ready for QuickBooks. Verify bank info by phone. Nothing was emailed.", "", TODAY, "vendor-ready:" + c.id, null, c, null);
      }
    }
    render();
    openCompany(c.id);
    if (!setupStatus(c).missing.length) toast(c.name + " setup is complete.", "won");
  }
  async function saveDealField(d, el) {
    if (!d) return;
    if (el.dataset.x) {
      d.custom = d.custom || {};
      d.custom[el.dataset.x] = el.type === "checkbox" ? el.checked : el.value;
      var customOk = await saveDealCustom(d);
      return !!customOk;
    }
    var f = DEAL_FIELDS.find(function (x) { return x.k === el.dataset.k; });
    if (!f) return;
    var v = readInput(el, f.t);
    var prev = d[f.k];
    var prevBrief = d.brief;
    if (f.k === "vendor_id" && (v == null || v === "") && !empty(prev)) {
      render();
      if (drawerShowingDeal(d.id)) openDeal(d.id);
      return;
    }
    d[f.k] = v;
    var patch = {};
    patch[f.k] = DATE_KEYS[f.k] || f.k === "delivery_method" ? (v || null) : v;
    if (f.k === "description") {
      var typed = v == null ? "" : String(v).trim();
      var keepLine = d.quote && d.quote.lines && d.quote.lines[0];
      var previous = prev == null ? "" : String(prev).trim();
      if (keepLine && previous && previous !== typed) {
        if (!keepLine.qb_desc) keepLine.qb_desc = previous;
        if (!keepLine.desc) keepLine.desc = previous;
      }
      d.brief = typed;
      d.description = typed;
      patch.description = typed;
    }
    if (f.k === "company_id") {
      var ship = S.shipTos.find(function (s) { return s.company_id === v; });
      d.ship_to_id = ship ? ship.id : null;
      patch.ship_to_id = d.ship_to_id;
      var company = co(v);
      if (company && company.owner && !d.sales_rep && repOptions().indexOf(company.owner) >= 0) {
        d.sales_rep = company.owner;
        patch.sales_rep = company.owner;
      }
      var contact = S.contacts.find(function (x) { return x.company_id === v; });
      d.contact_id = contact ? contact.id : null;
    }
    var ok = await saveDealColumns(d, patch, "deal");
    if (!ok) { d[f.k] = prev; if (f.k === "description") d.brief = prevBrief; }
    else {
      if (f.k === "description" || f.k === "company_id") await saveDealCustom(d);
    }
    if (ok && !d._syncing) {
      if (d.quote && Q.applyDealOntoQuote(d)) await saveQuoteDoc(d);
      if (f.k === "company_id" || f.k === "ship_to_id") await pushCompanyToSources(d);
      var line0 = d.quote && d.quote.lines && d.quote.lines[0];
      if (line0 && line0.source_deal_id && (f.k === "description" || f.k === "quantity" || f.k === "price_per_unit" || f.k === "vendor_id" || f.k === "vendor_price_per_unit")) await pushLineToSource(line0, d);
      await refreshMassHost(d);
    }
    render();
    if (drawerShowingDeal(d.id)) openDeal(d.id);
    return !!ok;
  }
  async function saveCompanyField(c, el) {
    if (!c) return;
    if (el.dataset.x) {
      c.custom = c.custom || {};
      c.custom[el.dataset.x] = el.type === "checkbox" ? el.checked : el.value;
      var okx = await saveCompany(c, ["custom"]);
      if (okx) openCompany(c.id);
      return;
    }
    var k = el.dataset.k;
    var prev = c[k];
    c[k] = el.value === "" && k === "last" ? null : el.value;
    if (k === "kind" && el.value === "vendor") c.list = "none";
    var keys = [k === "billing" ? "billing" : k === "status" ? "status" : k === "last" ? "last" : k];
    if (k === "kind") keys.push("list");
    var ok = await saveCompany(c, keys);
    if (!ok) c[k] = prev;
    else if (k === "kind" && el.value === "customer" && !c.setup_started) await startSetup(c.id);
    render();
    openCompany(c.id);
  }

  function paintWho() {
    var sel = $("#who");
    var label = $("#whoLabel");
    var person = S.team.find(function (t) { return t.id === +S.meId; });
    var name = person ? person.name : "teammate";
    if (label) label.textContent = "Signed in as " + name;
    if (sel) {
      sel.innerHTML = "<option value='" + (person ? person.id : "") + "' selected>" + esc(name + (S.authEmail ? " · " + S.authEmail : "")) + "</option>";
      sel.disabled = true;
    }
    var btn = $("#authBtn");
    if (btn) { btn.textContent = "Sign out"; btn.dataset.act = "signout"; }
  }

  function tabbables(root) {
    if (!root || !root.querySelectorAll) return [];
    var nodes = root.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled])");
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.closest && (el.closest("[hidden]") || el.closest(".pick-list"))) continue;
      out.push(el);
    }
    return out;
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if ($("#pop") && $("#pop").classList.contains("open")) closePop();
      else if ($("#modal").classList.contains("open")) closeModal();
      else closeDrawer();
      return;
    }
    if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey || !window.CRMFormFocus) return;
    var popOpen = $("#pop") && $("#pop").classList.contains("open");
    var modalOpen = $("#modal") && $("#modal").classList.contains("open");
    var drawer = $("#drawer");
    var drawerOpen = !!(drawer && drawer.classList.contains("open"));
    if (!popOpen && !modalOpen && !drawerOpen) return;
    var root = popOpen ? $("#popbox") : modalOpen ? $("#mbox") : drawer;
    var items = tabbables(root);
    if (!items.length) { e.preventDefault(); return; }
    var next = CRMFormFocus.focusStep(items.length, items.indexOf(document.activeElement), e.shiftKey);
    e.preventDefault();
    items[next].focus();
  });
  $("#modal").addEventListener("click", function (e) { if (e.target.id === "modal") closeModal(); });
  var popEl = $("#pop");
  if (popEl) popEl.addEventListener("click", function (e) { if (e.target.id === "pop") closePop(); });
  $("#who").addEventListener("change", function () { paintWho(); });

  async function saveOrderCell(spec, value) {
    var parts = spec.split(":");
    var d = dealById(+parts[0]);
    if (!d) return;
    if (!d.quote) d.quote = blankQuote(d);
    var index = +parts[1];
    var field = parts.slice(2).join(":");
    if (!d.quote.lines[index]) return;
    await onQuoteField(d, { part: "line", raw: index + ":" + field, value: value });
  }
  async function saveOrderDeal(spec, value) {
    var parts = spec.split(":");
    var d = dealById(+parts[0]);
    if (!d) return;
    var field = parts.slice(1).join(":");
    if (field === "vendor_invoice") {
      d.vendor_invoice = value || "";
      var bag = dealBag(d);
      if (window.CRMCommissions && CRMCommissions.role() !== "full" && bag._quote && typeof bag._quote === "object") {
        var quoteCopy = {};
        Object.keys(bag._quote).forEach(function (k) { if (k !== "freight") quoteCopy[k] = bag._quote[k]; });
        bag._quote = quoteCopy;
      }
      var savedInvoice = await CRMDB.update("crm_deals", d.id, { custom: bag }, "vendor invoice");
      if (!savedInvoice) return;
      render();
      return;
    }
    var v = value === "" ? null : value;
    if (field === "company_id") v = value === "" ? null : +value;
    if (field === "thank_you_sent") v = value === true;
    var prev = d[field];
    d[field] = field === "customer_po_number" ? (value || "") : v;
    var patch = {};
    patch[field] = field === "customer_po_number" ? (value || "") : v;
    var ok = await saveDealColumns(d, patch, "deal");
    if (!ok) { d[field] = prev; render(); return; }
    if (field === "company_id" && d.quote) d.quote.company_id = v;
    if (d.quote && field === "company_id") await saveQuoteDoc(d);
    render();
  }
  function exportOrders() {
    var rows = orderRows().rows;
    var blob = new Blob([Orders.csv(rows)], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Driven-Open-Orders.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("Exported " + rows.length + " lines. The Google Sheet was not changed.");
  }
  async function useUsual(dealId) {
    var d = dealById(dealId);
    if (!d || !d.quote) return;
    var others = S.deals.filter(function (x) {
      return x.id !== d.id && x.company_id === d.company_id && x.quote && x.quote.lines && x.quote.lines.length && SI(x.stage) >= WON();
    });
    others.sort(function (a, b) { return String(b.won_at || b.stage_changed_at || "").localeCompare(String(a.won_at || a.stage_changed_at || "")); });
    if (!others.length) { toast("No earlier order for this customer yet."); return; }
    var prev = clone(d.quote);
    d.quote.lines = others[0].quote.lines.map(function (l) {
      var copy = clone(l);
      delete copy.line_id;
      copy.invoice_number = "";
      copy.line_date = TODAY;
      return copy;
    });
    var ok = await applyQuoteChange(d, prev, { part: "line", index: 0, key: "product_id" });
    if (!ok) return;
    toast("Usual order copied. Nothing was emailed.");
    render();
    openQuote(d.id);
  }
  async function importProducts() {
    var input = $("#prodCsv");
    var file = input && input.files && input.files[0];
    if (!file) { toast("Choose a CSV first."); return; }
    var text = await file.text();
    var rows = Orders.parseProductCsv(text);
    if (!rows.length) { toast("No product rows found in that file."); return; }
    if (!productsApi) {
      toast("Could not import. The product catalog is not in the database yet. Nothing was written.", "bad");
      setSaveState("Product import did not run. crm_products is not there yet.", "bad");
      return;
    }
    for (var i = 0; i < rows.length; i++) {
      var cat = Orders.CATEGORIES.indexOf(rows[i].category) >= 0 ? rows[i].category : null;
      var saved = await CRMDB.insert("crm_products", {
        name: rows[i].name, sku: rows[i].sku || null, description: rows[i].description || null,
        default_price: rows[i].default_price, qbo_item_id: rows[i].qbo_item_id || null,
        category: cat, unit: rows[i].unit || null, active: true
      }, "product");
      if (!saved) return;
      S.products.push(saved);
    }
    vSetup();
    toast("Imported " + rows.length + " products. QuickBooks was not changed.");
  }

  function customerPortalView() {
    var view = document.getElementById("view");
    if (window.CRMCustomerPortal) {
      CRMCustomerPortal.render();
      return;
    }
    if (view) view.innerHTML = "<p class='banner'>Customer Portal did not load. Reload the page.</p>";
  }

  window.CRMHooks = {
    esc: esc,
    toast: toast,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    openModal: openModal,
    closeModal: closeModal,
    meName: meName,
    email: function () { return S.authEmail || ""; },
    companies: function () { return S.companies; },
    render: render,
    setView: function (view, extra) {
      if (extra && extra.calcCat != null) S.calcCat = extra.calcCat;
      if (view === "calculator") rememberCalcReturn(S.view);
      S.view = view;
      closeDrawer();
      render({ resetScroll: true });
    }
  };

  function boot() {
    S.theme = localStorage.getItem("driven-crm-theme") || "dark";
    document.documentElement.dataset.theme = S.theme;
    document.documentElement.dataset.crmGate = "signed-out";
    S.feedback = localStorage.getItem("driven-crm-feedback") || "";
    if (!window.CRMAuth) {
      setGateMsg("The sign-in script did not load. Reload the page.", "bad");
      return;
    }
    window.addEventListener("resize", pinChrome);
    CRMAuth.bind({
      place: "CRM",
      isHeld: function () { return gateHold; },
      onSession: function (session) { enterCrm(session); },
      onSignedOut: function () {
        if (S.entered) showGate("Signed out.");
      },
      onRecovery: function () {
        if ($("#shell")) $("#shell").hidden = true;
        if ($("#authGate")) $("#authGate").hidden = false;
        document.documentElement.dataset.crmGate = "signed-out";
      }
    });
  }
  boot();
})();
