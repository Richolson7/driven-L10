/* Pipeline cards show the QuickBooks invoice number, and quotes have a Delivery dropdown.
   Stub database only. Nothing is written to Supabase.
   Run: node js/crm-pipeline-invoice.test.js */
var assert = require("assert");
var fs = require("fs");
var http = require("http");
var path = require("path");
var child = require("child_process");

var root = path.join(__dirname, "..");
var html = fs.readFileSync(path.join(root, "crm.html"), "utf8");
var PORT = 8796;
var DEBUG = 9356;
var OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

var fixture = {
  companies: [
    { id: 10, name: "Acme Packaging", kind: "customer", list: "active", owner: "Amber", billing_address: "Test City", custom: {} },
    { id: 11, name: "Northstar Film", kind: "vendor", list: "none", owner: null, billing_address: null, custom: {} }
  ],
  team: [
    { id: 1, name: "Amber", email: "amber@drivensol.com", team: "sales", alert_via: "both", active: true }
  ],
  stages: [
    { id: 1, key: "working_on_quote", name: "Working on quote", position: 1, team: "sales", required_fields: [], active: true },
    { id: 2, key: "quote_sent", name: "Quote sent", position: 2, team: "sales", required_fields: [], active: true },
    { id: 3, key: "invoice_sent", name: "Invoice sent", position: 3, team: "accounting", required_fields: [], active: true }
  ],
  deals: [
    {
      id: 31, company_id: 10, description: "Stretch wrap reorder", stage: "invoice_sent",
      sales_rep: "Amber", quantity: 12, price_per_unit: 40, vendor_id: 11, vendor_price_per_unit: 22,
      freight: 0, delivery_method: null,
      custom: { _status: "open", _driven_invoice: "", _quote: { number: "Q-2026-0031", status: "sent", company_id: 10, rep: "Amber", date: "2026-12-20", valid: 30, freight: 0, lines: [{ desc: "Stretch wrap", qty: 12, unit: "each", vendor_id: 11, cost: 22, price: 40, freight: 0, invoice_number: "20533" }] } }
    },
    {
      id: 74, company_id: 10, description: "New quote", stage: "working_on_quote",
      sales_rep: "Amber", quantity: 4, price_per_unit: 11, vendor_id: 11, vendor_price_per_unit: 6,
      freight: 0, delivery_method: null,
      custom: { _status: "open", _quote: { number: "Q-2026-0074", status: "draft", company_id: 10, rep: "Amber", date: "2026-12-29", valid: 30, freight: 0, lines: [{ desc: "Tape", qty: 4, unit: "each", vendor_id: 11, cost: 6, price: 11, freight: 0, invoice_number: "" }] } }
    }
  ],
  lines: [
    { id: 501, deal_id: 31, position: 0, description: "Stretch wrap", invoice_number: "20533", quantity: 12, unit: "each", vendor_id: 11, vendor_price: 22, sell_price: 40, freight: 0 }
  ],
  products: []
};

function pageHtml() {
  var style = html.match(/<style>[\s\S]*<\/style>/)[0];
  var stub = "(function(){" +
    "var companies=" + JSON.stringify(fixture.companies) + ";" +
    "var team=" + JSON.stringify(fixture.team) + ";" +
    "var stages=" + JSON.stringify(fixture.stages) + ";" +
    "var deals=" + JSON.stringify(fixture.deals) + ";" +
    "var lines=" + JSON.stringify(fixture.lines) + ";" +
    "var missing={data:null,error:{message:'relation does not exist',code:'42P01'}};" +
    "function rows(table){" +
    "if(table==='crm_companies')return {data:companies,error:null};" +
    "if(table==='crm_team')return {data:team,error:null};" +
    "if(table==='crm_stages')return {data:stages,error:null};" +
    "if(table==='crm_deals_safe'||table==='crm_deals')return {data:deals,error:null};" +
    "if(table==='crm_deal_lines'||table==='crm_order_lines')return {data:lines,error:null};" +
    "if(table==='crm_deal_invoice_docs')return {data:[{deal_id:31,doc_number:'20533'}],error:null};" +
    "if(table==='crm_products'||table==='crm_contacts'||table==='crm_ship_tos'||table==='crm_tasks'||table==='crm_activity'||table==='crm_custom_fields'||table==='crm_automation_rules'||table==='crm_quotes')return {data:[],error:null};" +
    "return missing;}" +
    "function query(table){var self={select:function(){return self;},insert:function(row){return self;},update:function(row){return self;},upsert:function(row){return self;},delete:function(){return self;},eq:function(){return self;},ilike:function(){return self;},not:function(){return self;},order:function(){return self;},limit:function(){return self;},maybeSingle:function(){return Promise.resolve(rows(table));},single:function(){return Promise.resolve(rows(table));},then:function(ok,err){return Promise.resolve(rows(table)).then(ok,err);}};return self;}" +
    "window.__updates=[];window.__errors=[];" +
    "window.CRMDB={db:{from:function(t){return query(t);},auth:{signOut:function(){return Promise.resolve({});},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}};}}}," +
    "insert:function(table,row){window.__updates.push({op:'insert',table:table,row:row});return Promise.resolve(Object.assign({id:900+window.__updates.length},row));}," +
    "update:function(table,id,row){window.__updates.push({op:'update',table:table,id:id,row:row});return Promise.resolve(Object.assign({id:id},row));}," +
    "remove:function(){return Promise.resolve({id:1});},selectAll:function(table){return Promise.resolve(rows(table));}," +
    "explain:function(e){return (e&&e.message)||'Unknown error';},onError:function(){},onOk:function(){}};" +
    "window.CRMAuth={bind:function(opts){setTimeout(function(){opts.onSession({user:{email:'amber@drivensol.com'}});},0);},isRecovery:function(){return false;}};" +
    "window.addEventListener('error',function(e){window.__errors.push(String(e.message));});" +
    "})();";
  return "<!DOCTYPE html><html lang='en' data-theme='dark'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'>" +
    "<link rel='stylesheet' href='/css/driven-shell.css'>" + style + "</head><body>" +
    "<header class='driven-site-header' id='driven-site-header'><a class='driven-logo' href='#'>Driven</a><nav class='driven-nav' id='driven-nav'></nav></header>" +
    "<div id='authGate' hidden><p id='gateMsg'></p></div><div id='shell'>" +
    "<header class='top' id='crmTop'><div class='top-stick' id='crmStick'><div class='top-brand'><h1>Driven CRM</h1>" +
    "<label id='whoLabel' for='who'>Signed in as</label><select id='who'></select>" +
    "<button id='authBtn' type='button'>Sign out</button><span id='saveState'></span></div>" +
    "<nav class='tabs' id='sectionTabs'><button class='tab' data-view='pipeline' type='button'>Pipeline</button></nav></div></header>" +
    "<div id='crmActions'></div><main id='view'></main>" +
    "<div class='scrim' id='scrim' data-act='close'></div><aside class='drawer' id='drawer' aria-hidden='true'></aside>" +
    "<div class='modal' id='modal'><div class='mbox' id='mbox'></div></div>" +
    "<div class='modal' id='pop'><div class='mbox' id='popbox'></div></div>" +
    "<div id='toasts'></div><div id='tour' hidden></div></div><div id='printArea'></div>" +
    "<script>" + stub + "</script>" +
    "<script src='/js/crm-lines.js'></script><script src='/js/crm-quote.js'></script><script src='/js/crm-form-focus.js'></script>" +
    "<script src='/js/crm-orders.js'></script><script src='/js/crm-ops-fields.js'></script><script src='/js/crm-quote-cols.js'></script><script src='/js/crm-customer-pick.js'></script>" +
    "<script src='/js/crm-quote-board.js'></script><script src='/js/crm-app.js'></script></body></html>";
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
      var file = path.join(root, url.replace(/^\//, ""));
      if (!file.startsWith(root)) { res.writeHead(403); res.end("no"); return; }
      fs.readFile(file, function (err, buf) {
        if (err) { res.writeHead(404); res.end("missing"); return; }
        res.writeHead(200, { "Content-Type": file.endsWith(".css") ? "text/css" : "text/javascript" });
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
  var userDir = fs.mkdtempSync("/tmp/pipeline-invoice-test-");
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
    var png = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(file, Buffer.from(png.data, "base64"));
  }

  try {
    await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await waitFor("(document.body.innerText || '').indexOf('Signed in as Amber ·') >= 0", 60);
    await evaluate("var tab=document.querySelector(\"[data-view='pipeline']\"); if(tab) tab.click();");
    var ready = await waitFor("!!document.querySelector(\"[data-open-deal='31']\")", 60);
    if (!ready) throw new Error("pipeline missing " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.body.innerText||'').slice(0,500)})")));
    var card = await evaluate("(function(){var el=document.querySelector(\"[data-open-deal='31']\"); return el ? el.innerText : '';})()");
    assert.ok(card.indexOf("INV #20533") >= 0, "pipeline card missing invoice " + card);
    var blank = await evaluate("(function(){var el=document.querySelector(\"[data-open-deal='74']\"); return el ? el.innerText : '';})()");
    assert.ok(blank.indexOf("INV #") < 0, "blank quote should not show an invoice " + blank);
    await shot(path.join(OUT, "pipeline_invoice_card.png"));

    await evaluate("document.querySelector(\"[data-open-deal='74']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='open-quote']\")", 20)) throw new Error("deal drawer missing");
    await evaluate("document.querySelector(\"[data-act='open-quote']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-delivery='74']\")", 30)) {
      throw new Error("delivery dropdown missing " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.getElementById('drawer').innerText||'').slice(0,400)})")));
    }
    var options = await evaluate("Array.prototype.map.call(document.querySelector(\"[data-delivery='74']\").options, function(o){return o.text;})");
    assert.deepStrictEqual(options, ["Not set", "In-House Delivery", "3rd Party Ship", "Vendor Ship"]);
    var needed = await evaluate("(document.getElementById('drawer').innerText || '').indexOf('needed') >= 0");
    assert.ok(needed, "unset delivery should be marked needed");
    await evaluate("(function(){var el=document.querySelector(\"[data-delivery='74']\"); el.scrollIntoView({block:'center'}); return true;})()");
    await sleep(80);
    await shot(path.join(OUT, "quote_delivery_dropdown.png"));
    console.log("crm-pipeline-invoice tests passed");
  } finally {
    chrome.kill();
    server.close();
  }
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
