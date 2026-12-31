/* Quote Save button: visible on a new quote, and it stores the field still being typed.
   Stub database only. Nothing is written to Supabase.
   Run: node js/crm-quote-save.test.js */
var assert = require("assert");
var fs = require("fs");
var http = require("http");
var path = require("path");
var child = require("child_process");

var root = path.join(__dirname, "..");
var html = fs.readFileSync(path.join(root, "crm.html"), "utf8");
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf("data-act='q-save'") >= 0);
assert.ok(app.indexOf("data-act='deal-save-close'") >= 0);
assert.ok(app.indexOf(">Save & Close</button>") >= 0);
assert.ok(app.indexOf("saveOpenQuote") >= 0);

var PORT = 8794;
var DEBUG = 9354;
var OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

var lines = [];
for (var i = 0; i < 6; i++) {
  lines.push({
    desc: "Stub line " + (i + 1),
    qty: 4 + i,
    unit: "each",
    price: 11 + i,
    cost: 6,
    vendor_id: 11,
    category: "Tape",
    invoice_number: "",
    product_id: null
  });
}
var fixture = {
  companies: [
    { id: 10, name: "Acme Packaging", kind: "customer", list: "active", owner: "Amber", billing_address: "Test City", custom: {} },
    { id: 11, name: "Northstar Film", kind: "vendor", list: "none", owner: null, billing_address: null, custom: {} }
  ],
  team: [
    { id: 1, name: "Amber", email: "amber@drivensol.com", team: "sales", alert_via: "both", active: true }
  ],
  stages: [{ id: 1, key: "working_on_quote", name: "Working on quote", position: 1, team: "sales", required_fields: [], active: true }],
  deals: [{
    id: 77, company_id: 10, description: "Stub quote", stage: "working_on_quote",
    sales_rep: "Amber", quantity: 4, price_per_unit: 11, vendor_id: 11, vendor_price_per_unit: 6,
    freight: 0, custom: { _status: "open", _quote: { number: "Q-STUB-0077", status: "draft", company_id: 10, rep: "Amber", date: "2026-12-29", valid: 30, freight: 0, lines: lines } }
  }, {
    id: 78, company_id: 10, description: "Stub deal without quote", stage: "working_on_quote",
    sales_rep: "Amber", quantity: 2, price_per_unit: 9, vendor_id: 11, vendor_price_per_unit: 5,
    freight: 0, customer_po_number: "PO-KEEP", custom: { _status: "open" }
  }],
  products: []
};

function pageHtml() {
  var style = html.match(/<style>[\s\S]*<\/style>/)[0];
  var stub = "(function(){" +
    "var companies=" + JSON.stringify(fixture.companies) + ";" +
    "var team=" + JSON.stringify(fixture.team) + ";" +
    "var stages=" + JSON.stringify(fixture.stages) + ";" +
    "var deals=" + JSON.stringify(fixture.deals) + ";" +
    "var missing={data:null,error:{message:'relation does not exist',code:'42P01'}};" +
    "function rows(table){" +
    "if(table==='crm_companies')return {data:companies,error:null};" +
    "if(table==='crm_team')return {data:team,error:null};" +
    "if(table==='crm_stages')return {data:stages,error:null};" +
    "if(table==='crm_deals_safe'||table==='crm_deals')return {data:deals,error:null};" +
    "if(table==='crm_products'||table==='crm_contacts'||table==='crm_ship_tos'||table==='crm_tasks'||table==='crm_activity'||table==='crm_custom_fields'||table==='crm_automation_rules')return {data:[],error:null};" +
    "return missing;}" +
    "function query(table){var self={select:function(){return self;},insert:function(row){return self;},update:function(row){return self;},upsert:function(row){return self;},delete:function(){return self;},eq:function(){return self;},ilike:function(){return self;},order:function(){return self;},limit:function(){return self;},maybeSingle:function(){return Promise.resolve(rows(table));},single:function(){return Promise.resolve(rows(table));},then:function(ok,err){return Promise.resolve(rows(table)).then(ok,err);}};return self;}" +
    "window.__updates=[];window.__errors=[];" +
    "window.CRMDB={db:{from:function(t){return query(t);},auth:{signOut:function(){return Promise.resolve({});},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}};}}}," +
    "insert:function(table,row){window.__updates.push({op:'insert',table:table,row:row});return Promise.resolve(Object.assign({id:900+window.__updates.length},row));}," +
    "update:function(table,id,row){window.__updates.push({op:'update',table:table,id:id,row:row});if(window.__failSave)return Promise.resolve(null);return Promise.resolve(Object.assign({id:id},row));}," +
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

function saveBoxExpr(act) {
  return "(function(){var btn=document.querySelector(\"#drawer .dfoot [data-act='" + act + "']\"); if(!btn) return null; var r=btn.getBoundingClientRect(); var top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return {text:(btn.textContent||'').trim(), disabled:!!btn.disabled, top:Math.round(r.top), bottom:Math.round(r.bottom), left:Math.round(r.left), right:Math.round(r.right), vh:window.innerHeight, vw:window.innerWidth, inView:r.top>=0 && r.bottom<=window.innerHeight+1 && r.left>=0 && r.right<=window.innerWidth+1 && r.height>8, hit:!!(top && (top===btn || btn.contains(top)))};})()";
}

(async function () {
  var server = await serve(pageHtml());
  var userDir = fs.mkdtempSync("/tmp/quote-save-test-");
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
  async function mouseClick(selector) {
    var box = await evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + "); if(!el) return null; var r=el.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2};})()");
    if (!box) throw new Error("missing click target " + selector);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
  }
  async function typeInto(selector, text) {
    await mouseClick(selector);
    await evaluate("(function(){var el=document.querySelector(" + JSON.stringify(selector) + "); el.focus(); el.select && el.select(); return true;})()");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Backspace", windowsVirtualKeyCode: 8 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Backspace", windowsVirtualKeyCode: 8 });
    if (text) await send("Input.insertText", { text: text });
  }
  async function closePanels() {
    await evaluate("(function(){var close=document.querySelector(\"#drawer [data-act='close']\"); if(close) close.click(); var cancel=document.querySelector(\"[data-act='mclose']\"); if(cancel) cancel.click(); return true;})()");
    await sleep(80);
  }

  try {
    await waitFor("(document.body.innerText || '').indexOf('Signed in as Amber ·') >= 0", 60);
    await evaluate("var tab=document.querySelector(\"[data-view='pipeline']\"); if(tab) tab.click();");
    var ready = await waitFor("!!document.querySelector(\"[data-act='new-quote-pick']\")", 60);
    if (!ready) throw new Error("pipeline missing " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.body.innerText||'').slice(0,400)})")));

    var sizes = [[1366, 768], [1280, 720], [1920, 1080], [911, 512]];
    for (var s = 0; s < sizes.length; s++) {
      var w = sizes[s][0], h = sizes[s][1];
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await closePanels();
      await evaluate("document.querySelector(\"[data-act='new-quote-pick']\").click()");
      if (!await waitFor("!!document.querySelector(\"[data-act='nq-ok']\")", 20)) throw new Error("new quote modal missing");
      await evaluate("(function(){var hidden=document.querySelector('#nqCo'); hidden.value='10'; hidden.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
      await evaluate("document.querySelector(\"[data-act='nq-ok']\").click()");
      if (!await waitFor("!!document.querySelector(\"#drawer .dfoot [data-act='q-save']\")", 30)) {
        throw new Error("Save missing after new quote " + w + "x" + h + " " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.getElementById('drawer').innerText||'').slice(0,300), updates:window.__updates})")));
      }
      await sleep(150);
      var box = await evaluate(saveBoxExpr("q-save"));
      assert.ok(box, "Save button missing at " + w + "x" + h);
      assert.strictEqual(box.text, "Save & Close");
      assert.strictEqual(box.disabled, false);
      assert.strictEqual(box.inView, true, "Save not in view at " + w + "x" + h + " " + JSON.stringify(box));
      assert.strictEqual(box.hit, true, "Save covered at " + w + "x" + h + " " + JSON.stringify(box));
      var lineCount = await evaluate("document.querySelectorAll(\"[data-ql$=':desc']\").length");
      assert.ok(lineCount >= 1, "new quote has no line");
      if (w === 1366) await shot(path.join(OUT, "quote-save-button.png"));
    }

    await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await closePanels();
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='open-quote']\")", 20)) throw new Error("deal drawer missing");
    await sleep(350);
    var dealSave = await evaluate(saveBoxExpr("deal-save-close"));
    assert.ok(dealSave, "deal drawer is missing Save & Close");
    assert.strictEqual(dealSave.text, "Save & Close");
    assert.strictEqual(dealSave.inView, true, "deal Save & Close not in view " + JSON.stringify(dealSave));
    assert.strictEqual(dealSave.hit, true, "deal Save & Close covered " + JSON.stringify(dealSave));
    var openCompany = await evaluate("(function(){var btn=[].find.call(document.querySelectorAll('#drawer .dfoot button'), function(b){return (b.textContent||'').trim()==='Open company';}); if(!btn) return null; var r=btn.getBoundingClientRect(); return {left:Math.round(r.left), right:Math.round(r.right), vw:window.innerWidth, inView:r.right<=window.innerWidth+1 && r.left>=0};})()");
    assert.ok(openCompany && openCompany.inView, "deal footer overflowed " + JSON.stringify(openCompany));
    await shot(path.join(OUT, "quote-save-close-deal.png"));
    var closeHit = await evaluate("(function(){var btn=document.querySelector(\"#drawer [data-act='close']\"); var r=btn.getBoundingClientRect(); var hit=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return !!(hit && (hit===btn || btn.contains(hit)));})()");
    assert.strictEqual(closeHit, true, "Close is hidden under the header");
    var beforeNoEdit = await evaluate("window.__updates.length");
    await mouseClick("[data-act='deal-save-close']");
    assert.ok(await waitFor("!document.getElementById('drawer').classList.contains('open')", 20), "no-edit deal save did not close");
    assert.strictEqual(await evaluate("window.__updates.length"), beforeNoEdit, "no-edit deal save wrote a change " + JSON.stringify(await evaluate("window.__updates.slice(" + beforeNoEdit + ")")));
    await evaluate("document.querySelector(\"[data-open-deal='78']\").click()");
    if (!await waitFor("document.getElementById('drawer').dataset.deal==='78'", 20)) throw new Error("deal without quote missing");
    var beforeBlank = await evaluate("window.__updates.length");
    await mouseClick("[data-act='deal-save-close']");
    assert.ok(await waitFor("!document.getElementById('drawer').classList.contains('open')", 20), "deal without quote did not close");
    var blankWrites = await evaluate("window.__updates.slice(" + beforeBlank + ")");
    assert.strictEqual(blankWrites.length, 0, "deal without quote was written " + JSON.stringify(blankWrites));
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='open-quote']\")", 20)) throw new Error("deal drawer missing after no-edit save");
    await evaluate("document.querySelector(\"[data-act='open-quote']\").click()");
    if (!await waitFor("document.querySelectorAll(\"[data-ql$=':desc']\").length===6", 20)) throw new Error("six line quote missing");
    var multi = await evaluate(saveBoxExpr("q-save"));
    assert.strictEqual(multi.text, "Save & Close");
    assert.strictEqual(multi.inView, true, "Save not in view with several lines " + JSON.stringify(multi));
    assert.strictEqual(multi.hit, true, "Save covered with several lines " + JSON.stringify(multi));

    await typeInto("[data-q='po']", "PO-STUB-44");
    await mouseClick("[data-act='q-save']");
    var saved = await waitFor("window.__updates.some(function(u){return u.op==='update' && u.row && (u.row.customer_po_number==='PO-STUB-44' || (u.row.custom && u.row.custom._quote && u.row.custom._quote.po==='PO-STUB-44'));})", 30);
    assert.ok(saved, "Save did not store the PO still being typed " + JSON.stringify(await evaluate("window.__updates")));
    var closed = await waitFor("!document.getElementById('drawer').classList.contains('open')", 20);
    assert.ok(closed, "quote stayed open after a successful save");

    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='open-quote']\")", 20)) throw new Error("deal drawer missing before failed save");
    await evaluate("document.querySelector(\"[data-act='open-quote']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='q-save']\")", 20)) throw new Error("quote missing before failed save");
    await evaluate("window.__failSave = true");
    await typeInto("[data-q='po']", "PO-FAIL");
    await mouseClick("[data-act='q-save']");
    await sleep(300);
    assert.strictEqual(await evaluate("document.getElementById('drawer').classList.contains('open') && document.getElementById('drawer').dataset.quote==='77'"), true, "failed save closed the quote");
    var errText = await evaluate("(document.getElementById('toasts')||{}).innerText||''");
    assert.ok(/did not save|still open/i.test(errText), "failed save did not show an error: " + errText);
    await evaluate("window.__failSave = false");
    await mouseClick("[data-act='q-save']");
    var retried = await waitFor("window.__updates.some(function(u){return u.op==='update' && u.row && (u.row.customer_po_number==='PO-FAIL' || (u.row.custom && u.row.custom._quote && u.row.custom._quote.po==='PO-FAIL'));})", 30);
    assert.ok(retried, "second Save & Close did not retry the failed field " + JSON.stringify(await evaluate("window.__updates.slice(-3)")));
    assert.ok(await waitFor("!document.getElementById('drawer').classList.contains('open')", 20), "retry did not close the quote");
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='deal-save-close']\")", 20)) throw new Error("deal missing before deal save");
    await typeInto("[data-dl='0:desc']", "Stub saved line");
    await mouseClick("[data-act='deal-save-close']");
    var dealSaved = await waitFor("window.__updates.some(function(u){return u.op==='update' && u.row && u.row.custom && u.row.custom._quote && u.row.custom._quote.lines && u.row.custom._quote.lines[0] && u.row.custom._quote.lines[0].desc==='Stub saved line';})", 30);
    assert.ok(dealSaved, "deal Save & Close did not store the line " + JSON.stringify(await evaluate("window.__updates.slice(-4)")));
    assert.ok(await waitFor("!document.getElementById('drawer').classList.contains('open')", 20), "deal stayed open after save");
    await sleep(250);
    assert.strictEqual(await evaluate("document.getElementById('drawer').classList.contains('open')"), false, "a finished save reopened the deal");
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-k='customer_po_number']\")", 20)) throw new Error("deal missing before clear");
    await sleep(350);
    await typeInto("[data-k='customer_po_number']", "PO-CLEAR");
    await mouseClick("[data-act='deal-save-close']");
    if (!await waitFor("!document.getElementById('drawer').classList.contains('open')", 30)) throw new Error("deal did not close after setting PO");
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-k='customer_po_number']\")", 20)) throw new Error("deal missing before clear");
    await sleep(350);
    await typeInto("[data-k='customer_po_number']", "");
    await mouseClick("[data-act='deal-save-close']");
    var cleared = await waitFor("window.__updates.some(function(u){return u.op==='update' && u.row && u.row.customer_po_number==='';})", 30);
    assert.ok(cleared, "clearing Customer PO did not save " + JSON.stringify(await evaluate("window.__updates.slice(-3)")));
    assert.ok(await waitFor("!document.getElementById('drawer').classList.contains('open')", 20), "deal stayed open after clearing a field");
    await evaluate("document.querySelector(\"[data-act='new-deal']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='nd-ok'], #ndCo, [data-act='new-deal']\") && document.getElementById('modal').classList.contains('open')", 20)) throw new Error("new deal modal missing");
    await evaluate("(function(){var hidden=document.querySelector('#ndCo'); if(hidden){hidden.value='10'; hidden.dispatchEvent(new Event('change',{bubbles:true}));} var desc=document.querySelector('#ndDesc'); if(desc) desc.value='Stub new deal'; return true;})()");
    await evaluate("document.querySelector(\"[data-act='nd-ok']\").click()");
    if (!await waitFor("document.getElementById('drawer').classList.contains('open') && document.getElementById('drawer').dataset.deal", 30)) throw new Error("new deal panel did not open after Save & Close");
    await evaluate("document.querySelector(\"[data-act='close']\").click()");
    await evaluate("document.querySelector(\"[data-act='new-quote-pick']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='nq-ok']\")", 20)) throw new Error("new quote modal missing after Save & Close");
    await evaluate("(function(){var hidden=document.querySelector('#nqCo'); hidden.value='10'; hidden.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    await evaluate("document.querySelector(\"[data-act='nq-ok']\").click()");
    if (!await waitFor("document.getElementById('drawer').classList.contains('open') && document.getElementById('drawer').dataset.quote", 30)) throw new Error("new quote panel did not open after Save & Close");
    await evaluate("document.querySelector(\"[data-act='close']\").click()");
    await evaluate("document.querySelector(\"[data-open-deal='77']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='q-save'], [data-act='open-quote']\")", 20)) throw new Error("deal missing for screenshot");
    await evaluate("document.querySelector(\"[data-act='open-quote']\").click()");
    if (!await waitFor("!!document.querySelector(\"[data-act='q-save']\")", 20)) throw new Error("quote missing for screenshot");
    await shot(path.join(OUT, "quote-save-button.png"));
    console.log("quote save checks passed");
  } finally {
    chrome.kill();
    server.close();
  }
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
