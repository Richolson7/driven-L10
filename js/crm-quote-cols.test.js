/* Quote line columns: widths, resize, reorder, reset, and the training note.
   The browser half loads the real quote editor against a stub database.
   Nothing is written to Supabase.
   Run: node js/crm-quote-cols.test.js */
var assert = require("assert");
var fs = require("fs");
var http = require("http");
var path = require("path");
var child = require("child_process");

var Cols = require("./crm-quote-cols.js");
var root = path.join(__dirname, "..");
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
var html = fs.readFileSync(path.join(root, "crm.html"), "utf8");

assert.strictEqual(Cols.keys().length, 13);
assert.ok(Cols.keys().indexOf("cost") >= 0);
assert.ok(Cols.keys().indexOf("margin") >= 0);
assert.ok(Cols.keys().indexOf("qty") >= 0);
assert.ok(Cols.keys().indexOf("unit") >= 0);
assert.strictEqual(Cols.storageKey(1), "driven-crm-quote-cols:1");
assert.strictEqual(Cols.storageKey(""), "driven-crm-quote-cols:local");
assert.strictEqual(Cols.clampWidth("qty", 20), Cols.byKey("qty").min);
assert.strictEqual(Cols.clampWidth("qty", 9000), 640);
assert.strictEqual(Cols.clampWidth("qty", 140), 140);

var stripped = Cols.normalize({ order: ["unit", "qty"], widths: { qty: 10, unit: 200, cost: 1 } });
assert.strictEqual(stripped.order[0], "unit");
assert.strictEqual(stripped.order[1], "qty");
assert.strictEqual(stripped.order.length, 13);
assert.ok(stripped.order.indexOf("cost") >= 0);
assert.ok(stripped.order.indexOf("margin") >= 0);
assert.strictEqual(stripped.widths.qty, Cols.byKey("qty").min);
assert.strictEqual(stripped.widths.unit, 200);
assert.strictEqual(stripped.widths.cost, Cols.byKey("cost").min);

var moved = Cols.reorder(Cols.normalize(null), "unit", "catalog");
assert.strictEqual(moved.order[0], "unit");
assert.strictEqual(moved.order[1], "catalog");
assert.strictEqual(moved.order.length, 13);

function memStore() {
  var data = {};
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem: function (k, v) { data[k] = String(v); },
    removeItem: function (k) { delete data[k]; },
    data: data
  };
}
var store = memStore();
var saved = Cols.write(store, 7, { order: ["product", "qty"], widths: { qty: 150 } });
assert.strictEqual(saved.order[0], "product");
assert.strictEqual(Cols.read(store, 7).widths.qty, 150);
assert.strictEqual(Cols.read(store, 8).widths.qty, Cols.byKey("qty").width);
assert.ok(!store.data["driven-crm-quote-cols:8"]);
Cols.write(store, 7, { order: ["qty"], widths: { nope: 10, qty: "nope" } });
assert.strictEqual(Cols.read(store, 7).widths.qty, Cols.byKey("qty").width);
store.setItem(Cols.storageKey(7), "{");
assert.strictEqual(Cols.read(store, 7).order[0], "catalog");
Cols.clear(store, 7);
assert.strictEqual(store.getItem(Cols.storageKey(7)), null);
var head = Cols.headerHtml(Cols.normalize(null));
assert.ok(head.indexOf("Unit cost") >= 0);
assert.ok(head.indexOf(">Margin<") >= 0);
assert.ok(head.indexOf("data-col-resize='qty'") >= 0);
assert.ok(head.indexOf("data-col-drag='unit'") >= 0);
assert.ok(Cols.colgroupHtml(Cols.normalize(null)).indexOf("data-col='cost'") >= 0);
assert.ok(fs.readFileSync(path.join(__dirname, "crm-quote-cols.js"), "utf8").indexOf("supabase") < 0);

assert.ok(html.indexOf("js/crm-quote-cols.js") >= 0);
assert.ok(html.indexOf("quote-wide") >= 0);
assert.ok(html.indexOf("qline-scroll") >= 0);
assert.ok(app.indexOf("Drag column edges to resize") >= 0);
assert.ok(app.indexOf("id='training-quote-columns'") >= 0);
assert.ok(app.indexOf("q-reset-cols") >= 0);
assert.ok(app.indexOf("aria-label='Vendor cost'") >= 0);
assert.ok(app.indexOf("aria-label='Quantity'") >= 0);
assert.ok(app.indexOf("Saved (hidden)") >= 0);
assert.ok(app.indexOf("Move to Lost Sale") >= 0);
assert.ok(app.indexOf("quoteWide: true") >= 0);

var PORT = 8773;
var DEBUG = 9343;
var OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });
var JS = __dirname;

var units = ["pallet", "bundle", "lb", "each", "case", "roll", "box", "pallet", "bundle", "each", "case", "roll"];
var cats = ["Stretch Wrap / Film", "Gaylords / Totes", "Corner Boards", "Pallets", "Tape", "Poly Bags / Tubing", "Shrink Products", "Flexibles", "Ridgid", "MRO", "Freight", "Other"];
var names = [
  "Heavy-duty blue stretch wrap, 80 gauge, 18 inch machine film for high-speed pallet wrappers",
  "Gaylord box, used, 48x40x36 triple wall",
  "Corner board, 2 inch white laminated",
  "48x40 GMA pallet, heat treated",
  "Acrylic carton sealing tape, 2 inch, 110 yards",
  "Clear poly bag, 12 by 18, 2 mil",
  "Shrink film, centerfold, 24 inch",
  "Stand-up pouch, matte black, 8 ounce",
  "Rigid clamshell, 6 cavity, PET",
  "Nitrile gloves, large, industrial",
  "LTL freight to Eau Claire",
  "Misc packing slip envelopes"
];
var lines = [];
for (var i = 0; i < 12; i++) {
  var line = {
    desc: names[i], qty: i === 0 ? 12500 : (i === 1 ? 100000 : (i === 2 ? 8.75 : 24 + i)),
    unit: units[i], price: 14.5 + i, vendor_id: 11,
    category: cats[i], invoice_number: "INV-2053" + i, product_id: null
  };
  if (i === 2) { line.cost = null; line.cost_set = true; }
  else line.cost = 9.25;
  lines.push(line);
}
var fixture = {
  companies: [
    { id: 10, name: "Acme Packaging", kind: "customer", list: "active", owner: "Rich", billing_address: "Eau Claire, WI", custom: {} },
    { id: 11, name: "Northstar Film", kind: "vendor", list: "none", owner: null, billing_address: null, custom: {} }
  ],
  team: [{ id: 1, name: "Rich", email: "rich@drivensol.com", team: "sales", alert_via: "both", active: true }],
  stages: [{ id: 1, key: "working_on_quote", name: "Working on quote", position: 1, team: "sales", required_fields: [], active: true }],
  deals: [{
    id: 77, company_id: 10, description: "Plant wrap program", stage: "working_on_quote",
    sales_rep: "Rich", quantity: 12500, price_per_unit: 14.5, vendor_id: 11, vendor_price_per_unit: 9.25,
    freight: 125.5, custom: { _status: "open", _quote: { number: "Q-2026-0077", status: "draft", company_id: 10, rep: "Rich", date: "2026-12-14", valid: 30, freight: 125.5, lines: lines } }
  }],
  products: [
    { id: 1, sku: "SW-80-18", name: "Machine film", description: names[0], category: cats[0], unit: "pallet", default_price: 14.5, active: true },
    { id: 2, sku: "GY-4840", name: "Gaylord", description: names[1], category: cats[1], unit: "each", default_price: 18, active: true }
  ]
};

function pageHtml() {
  var style = html.match(/<style>[\s\S]*<\/style>/)[0];
  var font = html.match(/<link href="https:\/\/fonts\.googleapis\.com[^"]+"/)[0] + " rel='stylesheet'>";
  var stub = "(function(){" +
    "var companies=" + JSON.stringify(fixture.companies) + ";" +
    "var team=" + JSON.stringify(fixture.team) + ";" +
    "var stages=" + JSON.stringify(fixture.stages) + ";" +
    "var deals=" + JSON.stringify(fixture.deals) + ";" +
    "var products=" + JSON.stringify(fixture.products) + ";" +
    "var missing={data:null,error:{message:'relation does not exist',code:'42P01'}};" +
    "function rows(table){" +
    "if(table==='crm_companies')return {data:companies,error:null};" +
    "if(table==='crm_team')return {data:team,error:null};" +
    "if(table==='crm_stages')return {data:stages,error:null};" +
    "if(table==='crm_deals_safe'||table==='crm_deals')return {data:deals,error:null};" +
    "if(table==='crm_products')return {data:products,error:null};" +
    "if(table==='crm_contacts'||table==='crm_ship_tos'||table==='crm_tasks'||table==='crm_activity'||table==='crm_custom_fields'||table==='crm_automation_rules')return {data:[],error:null};" +
    "return missing;}" +
    "function query(table){var self={select:function(){return self;},insert:function(row){return self;},update:function(row){return self;},upsert:function(row){return self;},delete:function(){return self;},eq:function(){return self;},ilike:function(){return self;},order:function(){return self;},limit:function(){return self;},maybeSingle:function(){return Promise.resolve(rows(table));},single:function(){return Promise.resolve(rows(table));},then:function(ok,err){return Promise.resolve(rows(table)).then(ok,err);}};return self;}" +
    "window.__updates=[];window.__errors=[];" +
    "window.CRMDB={db:{from:function(t){return query(t);},auth:{signOut:function(){return Promise.resolve({});},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}};}}}," +
    "insert:function(table,row){window.__updates.push({op:'insert',table:table,row:row});return Promise.resolve(Object.assign({id:900},row));}," +
    "update:function(table,id,row){window.__updates.push({op:'update',table:table,id:id,row:row});return Promise.resolve(Object.assign({id:id},row));}," +
    "remove:function(){return Promise.resolve({id:1});},selectAll:function(table){return Promise.resolve(rows(table));}," +
    "explain:function(e){return (e&&e.message)||'Unknown error';},onError:function(){},onOk:function(){}};" +
    "window.CRMAuth={bind:function(opts){setTimeout(function(){opts.onSession({user:{email:'rich@drivensol.com'}});},0);},isRecovery:function(){return false;}};" +
    "window.addEventListener('error',function(e){window.__errors.push(String(e.message));});" +
    "})();";
  return "<!DOCTYPE html><html lang='en' data-theme='dark'><head><meta charset='utf-8'><title>Quote columns</title>" +
    font + style + "</head><body>" +
    "<div id='authGate' hidden><p id='gateMsg'></p></div><div id='shell'>" +
    "<header class='top' id='crmTop'><div class='top-stick' id='crmStick'><div class='top-brand'><h1>Driven CRM</h1>" +
    "<label id='whoLabel' for='who'>Signed in as</label><select id='who'></select>" +
    "<button id='authBtn' type='button'>Sign out</button><span id='saveState'></span></div>" +
    "<nav class='tabs'><button class='tab' data-view='pipeline' type='button'>Pipeline</button>" +
    "<button class='tab' data-view='training' type='button'>Training</button></nav></div></header>" +
    "<div id='crmActions'></div><button id='themeBtn' type='button'>Light mode</button><main id='view'></main></div>" +
    "<div class='scrim' id='scrim'></div><aside class='drawer' id='drawer' aria-hidden='true'></aside>" +
    "<div class='modal' id='modal'><div class='mbox' id='mbox'></div></div><div id='toasts'></div><div id='tour' hidden></div><div id='printArea'></div>" +
    "<script>" + stub + "</script>" +
    "<script src='crm-lines.js'></script><script src='crm-quote.js'></script><script src='crm-form-focus.js'></script>" +
    "<script src='crm-orders.js'></script><script src='crm-ops-fields.js'></script><script src='crm-quote-cols.js'></script><script src='crm-quote-board.js'></script><script src='crm-app.js'></script></body></html>";
}

function serve(doc) {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var url = decodeURIComponent((req.url || "/").split("?")[0]);
      if (url === "/" || url === "/harness.html") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(doc);
        return;
      }
      var file = path.join(JS, url.replace(/^\//, ""));
      if (!file.startsWith(JS)) { res.writeHead(403); res.end("no"); return; }
      fs.readFile(file, function (err, buf) {
        if (err) { res.writeHead(404); res.end("missing"); return; }
        res.writeHead(200, { "Content-Type": "text/javascript" });
        res.end(buf);
      });
    });
    server.listen(PORT, "127.0.0.1", function () { resolve(server); });
  });
}
function getJson(url) {
  return new Promise(function (resolve, reject) {
    http.get(url, function (res) {
      var body = "";
      res.on("data", function (c) { body += c; });
      res.on("end", function () { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    }).on("error", reject);
  });
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function messageText(data) {
  if (typeof data === "string") return Promise.resolve(data);
  if (Buffer.isBuffer(data)) return Promise.resolve(data.toString());
  if (data && typeof data.text === "function") return data.text();
  return Promise.resolve(String(data));
}
function cdpSend(ws, id, method, params) {
  return new Promise(function (resolve, reject) {
    function onMessage(ev) {
      messageText(ev.data).then(function (text) {
        var msg = JSON.parse(text);
        if (msg.id !== id) return;
        ws.removeEventListener("message", onMessage);
        if (msg.error) reject(new Error(method + ": " + JSON.stringify(msg.error)));
        else resolve(msg.result || {});
      }).catch(reject);
    }
    ws.addEventListener("message", onMessage);
    ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
  });
}

(async function () {
  var server = await serve(pageHtml());
  var userDir = fs.mkdtempSync("/tmp/quote-cols-test-");
  var chrome = child.spawn("google-chrome", [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--remote-debugging-port=" + DEBUG, "--remote-allow-origins=*", "--user-data-dir=" + userDir,
    "about:blank"
  ], { stdio: "ignore" });
  var version;
  for (var n = 0; n < 50; n++) {
    try { version = await getJson("http://127.0.0.1:" + DEBUG + "/json/version"); break; } catch (e) { await sleep(100); }
  }
  if (!version) throw new Error("Chrome did not start");
  var browser = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise(function (resolve) { browser.addEventListener("open", resolve); });
  var created = await cdpSend(browser, 1, "Target.createTarget", { url: "http://127.0.0.1:" + PORT + "/harness.html" });
  var list = await getJson("http://127.0.0.1:" + DEBUG + "/json/list");
  var info = list.find(function (t) { return t.id === created.targetId; });
  var ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise(function (resolve) { ws.addEventListener("open", resolve); });
  var seq = 1;
  function send(method, params) { return cdpSend(ws, ++seq, method, params); }
  await send("Runtime.enable");
  await send("Page.enable");
  async function evaluate(expression) {
    var res = await send("Runtime.evaluate", { expression: expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails.exception || res.exceptionDetails));
    return res.result && res.result.value;
  }
  async function waitFor(expr, tries) {
    for (var t = 0; t < tries; t++) {
      var out = await evaluate(expr);
      if (out) return out;
      await sleep(100);
    }
    return null;
  }
  async function shot(file) {
    await evaluate("(function(){var head=document.querySelector('table.qlines-quote thead'); var body=document.querySelector('#drawer .dbody'); if(body&&head){body.scrollTop=Math.max(0, head.getBoundingClientRect().top-body.getBoundingClientRect().top+body.scrollTop-8);} return true;})()");
    await sleep(150);
    var clip = await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); var head=document.querySelector('table.qlines-quote thead'); var wr=wrap.getBoundingClientRect(); var hr=head.getBoundingClientRect(); var x=Math.max(0, wr.left); var y=Math.max(0, hr.top); return {x:x,y:y,width:Math.max(40, Math.min(wr.width, window.innerWidth-x-4)),height:Math.max(140, Math.min(280, window.innerHeight-y-8)),scale:1};})()");
    var png = await send("Page.captureScreenshot", { format: "png", clip: clip });
    fs.writeFileSync(file, Buffer.from(png.data, "base64"));
  }
  async function openQuote() {
    await waitFor("document.documentElement.dataset.crmGate === 'signed-in' && ((document.getElementById('saveState')||{}).textContent || '').indexOf('Signed in as') >= 0", 60);
    await evaluate("var tab=document.querySelector(\"[data-view='pipeline']\"); if(tab) tab.click();");
    var ready = await waitFor("!!document.querySelector(\"[data-open-deal='77']\")", 60);
    if (!ready) throw new Error("deal missing " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.body.innerText||'').slice(0,400)})")));
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='open-quote']\")", 30)) throw new Error("deal drawer missing");
    await evaluate("document.querySelector(\"[data-act='open-quote']\").click()");
    if (!await waitFor("!!document.querySelector('table.qlines-quote')", 30)) throw new Error("quote table missing " + JSON.stringify(await evaluate("window.__errors")));
    await evaluate("document.fonts && document.fonts.ready");
  }
  function fitsExpr(selector) {
    return "(function(){var el=document.querySelector(" + JSON.stringify(selector) + "); if(!el) return null; var cs=getComputedStyle(el); var c=document.createElement('canvas').getContext('2d'); c.font=cs.font; var text=el.value||''; if(el.options&&el.selectedIndex>=0) text=el.options[el.selectedIndex].text; var tw=c.measureText(text).width; var extra=el.type==='number'?18:(el.tagName==='SELECT'?20:0); var pad=parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight); return {text:text, textW:Math.round(tw), room:Math.round(el.clientWidth-pad-extra), client:el.clientWidth, title:el.title||''};})()";
  }

  try {
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await openQuote();
    var rows = await evaluate("document.querySelectorAll('table.qlines-quote > tbody > tr').length");
    assert.strictEqual(rows, 12, "expected 12 quote lines");
    var tip = await evaluate("(document.querySelector('.qcol-tip')||{}).textContent||''");
    assert.ok(tip.indexOf("Drag column edges to resize") >= 0, tip);
    var headers = await evaluate("Array.prototype.map.call(document.querySelectorAll('table.qlines-quote > thead > tr > th'), function(th){return th.getAttribute('data-col');})");
    assert.deepStrictEqual(headers, Cols.keys());
    assert.ok(headers.indexOf("cost") >= 0 && headers.indexOf("margin") >= 0);
    var hidden = await evaluate("(function(){var el=document.querySelectorAll(\"[aria-label='Vendor cost']\")[2]; var box=el.getBoundingClientRect(); return {placeholder:el.placeholder, value:el.value, w:box.width};})()");
    assert.strictEqual(hidden.placeholder, "Saved (hidden)");
    assert.strictEqual(hidden.value, "");
    assert.ok(hidden.w >= Cols.byKey("cost").min - 16, JSON.stringify(hidden));

    var qtyFit = await evaluate(fitsExpr("[data-ql='0:qty']"));
    var unitFit = await evaluate(fitsExpr("[data-ql='0:unit']"));
    var catFit = await evaluate(fitsExpr("[data-ql='0:category']"));
    var invFit = await evaluate(fitsExpr("[data-ql='0:invoice_number']"));
    var prod = await evaluate(fitsExpr("[data-ql='0:desc']"));
    assert.strictEqual(qtyFit.text, "12500");
    assert.ok(qtyFit.room >= qtyFit.textW, "qty clipped " + JSON.stringify(qtyFit));
    assert.strictEqual(unitFit.text, "pallet");
    assert.ok(unitFit.room >= unitFit.textW, "unit clipped " + JSON.stringify(unitFit));
    assert.strictEqual(catFit.text, "Stretch Wrap / Film");
    assert.ok(catFit.room >= catFit.textW, "category clipped " + JSON.stringify(catFit));
    assert.strictEqual(invFit.text, "INV-20530");
    assert.ok(invFit.room >= invFit.textW, "invoice clipped " + JSON.stringify(invFit));
    assert.strictEqual(prod.title, names[0]);
    assert.ok(prod.client >= 140, "product column crushed " + JSON.stringify(prod));
    var onScreen = await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); var unit=document.querySelector(\"[data-col='unit']\"); var table=document.querySelector('table.qlines-quote'); var drawer=document.getElementById('drawer'); var wr=wrap.getBoundingClientRect(); var ur=unit.getBoundingClientRect(); return {unitRight:Math.round(ur.right), wrapRight:Math.round(wr.right), scroll:wrap.scrollWidth>wrap.clientWidth+8, wrapClient:wrap.clientWidth, wrapScroll:wrap.scrollWidth, table:Math.round(table.getBoundingClientRect().width), drawer:Math.round(drawer.getBoundingClientRect().width)};})()");
    assert.ok(onScreen.unitRight <= onScreen.wrapRight + 2, "unit not visible at 1280 " + JSON.stringify(onScreen));
    assert.strictEqual(onScreen.scroll, true, "table should scroll when wider than the drawer " + JSON.stringify(onScreen));
    await shot(path.join(OUT, "quote-cols-after-desktop.png"));

    await send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
    await sleep(200);
    var tablet = await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); var unit=document.querySelector(\"[data-col='unit']\"); return {unitRight:unit.getBoundingClientRect().right, wrapRight:wrap.getBoundingClientRect().right, qty:document.querySelector(\"[data-ql='0:qty']\").clientWidth};})()");
    assert.ok(tablet.unitRight <= tablet.wrapRight + 2, "unit not visible at 1024 " + JSON.stringify(tablet));
    assert.ok(tablet.qty >= 100, JSON.stringify(tablet));

    await send("Emulation.setDeviceMetricsOverride", { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false });
    await sleep(200);
    var phone = await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); return {scroll:wrap.scrollWidth>wrap.clientWidth+8, client:wrap.clientWidth, scrollW:wrap.scrollWidth};})()");
    assert.strictEqual(phone.scroll, true, "tablet should scroll the line items " + JSON.stringify(phone));
    await shot(path.join(OUT, "quote-cols-after-tablet.png"));
    await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); var qty=document.querySelector('td[data-col=qty]'); wrap.scrollLeft=Math.max(0, qty.offsetLeft-12); return wrap.scrollLeft;})()");
    await sleep(100);
    var qtyAfterScroll = await evaluate(fitsExpr("[data-ql='0:qty']"));
    var unitAfterScroll = await evaluate(fitsExpr("[data-ql='0:unit']"));
    assert.ok(qtyAfterScroll.room >= qtyAfterScroll.textW, "qty clipped on tablet " + JSON.stringify(qtyAfterScroll));
    assert.ok(unitAfterScroll.room >= unitAfterScroll.textW, "unit clipped on tablet " + JSON.stringify(unitAfterScroll));
    var visible = await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); var qty=document.querySelector('td[data-col=qty]'); var wr=wrap.getBoundingClientRect(); var qr=qty.getBoundingClientRect(); return qr.left>=wr.left-2 && qr.right<=wr.right+2;})()");
    assert.strictEqual(visible, true, "qty not in the tablet scrollport");
    await shot(path.join(OUT, "quote-cols-after-tablet-qty.png"));

    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await evaluate("(function(){var wrap=document.querySelector('.qline-scroll'); wrap.scrollLeft=0; return true;})()");
    var beforeW = await evaluate("parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10)");
    var resized = await evaluate("(function(){var handle=document.querySelector(\"[data-col-resize='qty']\"); var rect=handle.getBoundingClientRect(); var start=rect.left+4; handle.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:start,clientY:rect.top+6,pointerId:1})); window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:start+70,clientY:rect.top+6,pointerId:1})); window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:start+70,clientY:rect.top+6,pointerId:1})); return parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10);})()");
    assert.ok(resized >= beforeW + 60, "resize did not stick " + beforeW + " -> " + resized);
    var stored = await evaluate("JSON.parse(localStorage.getItem('driven-crm-quote-cols:1')).widths.qty");
    assert.strictEqual(stored, resized);

    await evaluate("(function(){var el=document.querySelector(\"[data-ql='0:qty']\"); el.focus(); el.value='42'; el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    var edited = await waitFor("(function(){var el=document.querySelector(\"[data-ql='0:qty']\"); return el&&el.value==='42';})()", 40);
    assert.ok(edited, "qty edit did not save " + JSON.stringify(await evaluate("({value:(document.querySelector(\"[data-ql='0:qty']\")||{}).value, errors:window.__errors, updates:window.__updates})")));
    var keptWidth = await evaluate("parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10)");
    assert.strictEqual(keptWidth, resized, "save rebuilt the table without the saved width");
    var savedQty = await evaluate("window.__updates.some(function(u){return u.op==='update' && u.row && u.row.quantity===42;})");
    assert.strictEqual(savedQty, true, "quantity was not in the save");
    assert.strictEqual(await evaluate("document.querySelectorAll(\"[aria-label='Vendor cost']\").length"), 12);
    assert.strictEqual(await evaluate("document.querySelectorAll(\"[aria-label='Vendor cost']\")[2].placeholder"), "Saved (hidden)");
    await evaluate("(function(){var el=document.querySelector(\"[data-ql='0:unit']\"); el.value='case'; el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    var unitSaved = await waitFor("(function(){var el=document.querySelector(\"[data-ql='0:unit']\"); return el&&el.value==='case';})()", 40);
    assert.ok(unitSaved, "unit edit did not save");

    var order = await evaluate("(function(){var label=document.querySelector(\"[data-col-drag='unit']\"); var target=document.querySelector(\"th[data-col='catalog']\"); var dt=new DataTransfer(); label.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt})); target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); return document.querySelector('table.qlines-quote > thead > tr > th').getAttribute('data-col');})()");
    assert.strictEqual(order, "unit", "column did not move");
    assert.strictEqual(await evaluate("document.querySelector(\"[data-ql='0:qty']\").value"), "42", "reorder cleared the quantity");
    assert.strictEqual(await evaluate("JSON.parse(localStorage.getItem('driven-crm-quote-cols:1')).order[0]"), "unit");

    await evaluate("document.querySelector(\"[data-act='q-reset-cols']\").click()");
    await waitFor("document.querySelector('table.qlines-quote thead th').getAttribute('data-col')==='catalog'", 20);
    assert.strictEqual(await evaluate("document.querySelector('table.qlines-quote thead th').getAttribute('data-col')"), "catalog");
    assert.strictEqual(await evaluate("parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10)"), Cols.byKey("qty").width);
    assert.strictEqual(await evaluate("localStorage.getItem('driven-crm-quote-cols:1')"), null);
    assert.strictEqual(await evaluate("document.querySelector(\"[data-ql='0:qty']\").value"), "42", "reset changed the quantity");
    assert.strictEqual(await evaluate("document.querySelector(\"[data-ql='0:unit']\").value"), "case", "reset changed the unit");

    await evaluate("(function(){function drag(dx){var handle=document.querySelector(\"[data-col-resize='qty']\"); var rect=handle.getBoundingClientRect(); var start=rect.left+4; handle.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:start,clientY:rect.top+6,pointerId:1})); window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:start+dx,clientY:rect.top+6,pointerId:1})); window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:start+dx,clientY:rect.top+6,pointerId:1}));} drag(50); drag(-800); return true;})()");
    assert.strictEqual(await evaluate("parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10)"), Cols.byKey("qty").min);
    await evaluate("(function(){var handle=document.querySelector(\"[data-col-resize='qty']\"); var rect=handle.getBoundingClientRect(); var start=rect.left+4; handle.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:start,clientY:rect.top+6,pointerId:1})); window.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,clientX:start+40,clientY:rect.top+6,pointerId:1})); window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,clientX:start+40,clientY:rect.top+6,pointerId:1})); return true;})()");
    var persistWidth = await evaluate("parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10)");
    assert.ok(persistWidth >= Cols.byKey("qty").min + 30, "second resize failed " + persistWidth);
    await evaluate("(function(){var label=document.querySelector(\"[data-col-drag='unit']\"); var target=document.querySelector(\"th[data-col='catalog']\"); var dt=new DataTransfer(); label.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt})); target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); return true;})()");

    await evaluate("location.reload()");
    await openQuote();
    assert.strictEqual(await evaluate("document.querySelector('table.qlines-quote thead th').getAttribute('data-col')"), "unit");
    assert.strictEqual(await evaluate("parseInt(document.querySelector(\"col[data-col='qty']\").style.width,10)"), persistWidth);
    assert.ok(await evaluate("!!document.querySelector(\"[aria-label='Vendor cost']\") && !!document.querySelector(\"th[data-col='margin']\")"));
    assert.strictEqual(await evaluate("document.querySelector(\"[data-ql='0:qty']\").value"), "12500");

    await evaluate("document.querySelector(\".tab[data-view='training']\").click()");
    var training = await waitFor("(function(){var el=document.getElementById('training-quote-columns'); return el?el.textContent:'';})()", 20);
    assert.ok(training.indexOf("Drag column edges to resize") >= 0, training);
    assert.ok(training.indexOf("Reset columns") >= 0, training);
    console.log("quote column checks passed");
  } finally {
    chrome.kill();
    server.close();
  }
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
