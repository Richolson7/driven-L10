/* Clear my list on Today: confirm, close only the selected person's due items,
   and leave planned calls uncounted. Stub database only. Nothing is written to Supabase.
   Run: node js/crm-today-clear.test.js */
var assert = require("assert");
var fs = require("fs");
var http = require("http");
var path = require("path");
var child = require("child_process");

var root = path.join(__dirname, "..");
var html = fs.readFileSync(path.join(root, "crm.html"), "utf8");
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf("Clear selected") >= 0);
assert.ok(app.indexOf("Tick items to clear them") >= 0);
assert.ok(app.indexOf("call_cleared") >= 0);
assert.ok(app.indexOf("Cleared from Today list") >= 0);
assert.ok(app.indexOf("This can't be undone from here.") >= 0);
assert.ok(app.indexOf("saveCompany") >= 0);
assert.ok(app.indexOf("kind: \"call_cleared\"") >= 0);

global.window = global;
require("./crm-today.js");
require("./huddle-score.js");
var T = global.CRMToday;
var Score = global.HuddleScore;

var today = "2026-12-31";
var listed = T.items({
  today: today,
  who: "Amber",
  tasks: [
    { id: 1, assignee: "Amber", due: "2026-12-31", done: false, title: "Call back" },
    { id: 2, assignee: "Amber", due: "2026-12-20", done: false, title: "Overdue" },
    { id: 3, assignee: "Amber", due: "2027-01-05", done: false, title: "Future" },
    { id: 4, assignee: "Rich", due: "2026-12-31", done: false, title: "Rich" },
    { id: 5, assignee: "Amber", due: "2026-12-31", done: true, title: "Done" }
  ],
  activity: [
    { id: 10, kind: "call_planned", by: "Amber", atRaw: "2026-12-31T18:00:00.000Z", company_id: 10, note: "PLANNED_CALL | Phone: 555-0100" },
    { id: 11, kind: "call_planned", by: "Amber", atRaw: "2027-01-08T18:00:00.000Z", company_id: 10, note: "future call" },
    { id: 12, kind: "call_cleared", by: "Amber", atRaw: "2026-12-30T18:00:00.000Z", company_id: 10, note: "Cleared from Today list" },
    { id: 13, kind: "call_planned", by: "Rich", atRaw: "2026-12-31T18:00:00.000Z", company_id: 10, note: "Rich call" }
  ]
});
assert.deepStrictEqual(listed.map(function (row) { return row.type + ":" + row.id; }).sort(), ["call:10", "task:1", "task:2"]);

var scored = Score.score({
  today: "2026-12-31",
  goals: [
    { scope: "rep", rep: "Rich", metric: "touches", period: "day", target: 25, active: true },
    { scope: "rep", rep: "Rich", metric: "calls", period: "day", target: 15, active: true }
  ],
  activity: [
    { kind: "call_cleared", by_user: "Rich", at: "2026-12-30T18:00:00Z" },
    { kind: "call_planned", by_user: "Rich", at: "2026-12-30T18:00:00Z" }
  ],
  quotes: [],
  deals: [],
  tally: []
});
assert.strictEqual(scored.reps[0].cells.calls.yesterday.actual, 0);
assert.strictEqual(scored.reps[0].cells.touches.yesterday.actual, 0);

var PORT = 8796;
var DEBUG = 9356;
var OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

function ymd(offset) {
  var d = new Date();
  d.setDate(d.getDate() + offset);
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}

var fixture = {
  companies: [
    { id: 10, name: "Acme Packaging", kind: "customer", list: "active", owner: "Amber", billing_address: "Test City", custom: {} },
    { id: 11, name: "Northstar Film", kind: "customer", list: "active", owner: "Amber", billing_address: "Test City", custom: {} }
  ],
  team: [
    { id: 1, name: "Amber", email: "amber@drivensol.com", team: "sales", alert_via: "both", active: true },
    { id: 2, name: "Rich", email: "rich@drivensol.com", team: "sales", alert_via: "both", active: true }
  ],
  stages: [{ id: 1, key: "working_on_quote", name: "Working on quote", position: 1, team: "sales", required_fields: [], active: true }],
  deals: [],
  tasks: [
    { id: 1, company_id: 10, assignee: "Amber", title: "Stub follow-up today", due: ymd(0), done: false },
    { id: 2, company_id: 11, assignee: "Amber", title: "Stub follow-up overdue", due: ymd(-3), done: false },
    { id: 3, company_id: 10, assignee: "Amber", title: "Stub follow-up later", due: ymd(4), done: false },
    { id: 4, company_id: 10, assignee: "Rich", title: "Stub follow-up for Rich", due: ymd(0), done: false }
  ],
  activity: [
    { id: 20, company_id: 10, kind: "call_planned", note: "PLANNED_CALL | Phone: 555-0100", by_user: "Amber", at: ymd(0) + "T18:00:00.000Z" },
    { id: 21, company_id: 11, kind: "call_planned", note: "PLANNED_CALL | Contact: Pat", by_user: "Amber", at: ymd(5) + "T18:00:00.000Z" },
    { id: 22, company_id: 10, kind: "call_planned", note: "PLANNED_CALL | Phone: 555-0199", by_user: "Rich", at: ymd(0) + "T18:00:00.000Z" }
  ]
};

function pageHtml() {
  var style = html.match(/<style>[\s\S]*<\/style>/)[0];
  var stub = "(function(){" +
    "var companies=" + JSON.stringify(fixture.companies) + ";" +
    "var team=" + JSON.stringify(fixture.team) + ";" +
    "var stages=" + JSON.stringify(fixture.stages) + ";" +
    "var deals=" + JSON.stringify(fixture.deals) + ";" +
    "var tasks=" + JSON.stringify(fixture.tasks) + ";" +
    "var activity=" + JSON.stringify(fixture.activity) + ";" +
    "var missing={data:null,error:{message:'relation does not exist',code:'42P01'}};" +
    "function rows(table){" +
    "if(table==='crm_companies')return {data:companies,error:null};" +
    "if(table==='crm_team')return {data:team,error:null};" +
    "if(table==='crm_stages')return {data:stages,error:null};" +
    "if(table==='crm_deals_safe'||table==='crm_deals')return {data:deals,error:null};" +
    "if(table==='crm_tasks')return {data:tasks,error:null};" +
    "if(table==='crm_activity')return {data:activity,error:null};" +
    "if(table==='crm_products'||table==='crm_contacts'||table==='crm_ship_tos'||table==='crm_custom_fields'||table==='crm_automation_rules')return {data:[],error:null};" +
    "return missing;}" +
    "function query(table){var self={select:function(){return self;},insert:function(row){return self;},update:function(row){return self;},upsert:function(row){return self;},delete:function(){return self;},eq:function(){return self;},ilike:function(){return self;},order:function(){return self;},limit:function(){return self;},not:function(){return self;},maybeSingle:function(){return Promise.resolve(rows(table));},single:function(){return Promise.resolve(rows(table));},then:function(ok,err){return Promise.resolve(rows(table)).then(ok,err);}};return self;}" +
    "window.__updates=[];window.__errors=[];window.__failId=null;" +
    "window.CRMDB={db:{from:function(t){return query(t);},auth:{signOut:function(){return Promise.resolve({});},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}};}}}," +
    "insert:function(table,row){window.__updates.push({op:'insert',table:table,row:row});return Promise.resolve(Object.assign({id:900+window.__updates.length},row));}," +
    "update:function(table,id,row){if(window.__failId===id){window.__updates.push({op:'fail',table:table,id:id,row:row});return Promise.resolve(null);}window.__updates.push({op:'update',table:table,id:id,row:row});var src=(table==='crm_tasks'?tasks:activity).find(function(item){return item.id===id;})||{id:id};return Promise.resolve(Object.assign({},src,row,{id:id}));}," +
    "remove:function(){return Promise.resolve({id:1});},selectAll:function(table){return Promise.resolve(rows(table));}," +
    "explain:function(e){return (e&&e.message)||'Unknown error';},onError:function(){},onOk:function(){}};" +
    "window.CRMAuth={bind:function(opts){setTimeout(function(){opts.onSession({user:{email:'amber@drivensol.com'}});},0);},isRecovery:function(){return false;}};" +
    "window.addEventListener('error',function(e){window.__errors.push(String(e.message));});" +
    "window.addEventListener('unhandledrejection',function(e){window.__errors.push(String(e.reason&&e.reason.message||e.reason));});" +
    "})();";
  return "<!DOCTYPE html><html lang='en' data-theme='dark'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'>" +
    "<link rel='stylesheet' href='/css/driven-shell.css'>" + style + "</head><body>" +
    "<header class='driven-site-header' id='driven-site-header'><a class='driven-logo' href='#'>Driven</a><nav class='driven-nav' id='driven-nav'></nav></header>" +
    "<div id='authGate' hidden><p id='gateMsg'></p></div><div id='shell'>" +
    "<header class='top' id='crmTop'><div class='top-stick' id='crmStick'><div class='top-brand'><h1>Driven CRM</h1>" +
    "<label id='whoLabel' for='who'>Signed in as</label><select id='who'></select>" +
    "<button id='authBtn' type='button'>Sign out</button><span id='saveState'></span></div>" +
    "<nav class='tabs' id='sectionTabs'><button class='tab' data-view='today' type='button'>Today</button><button class='tab' data-view='tasks' type='button'>Follow-ups</button></nav></div></header>" +
    "<div id='crmActions'></div><main id='view'></main>" +
    "<div class='scrim' id='scrim' data-act='close'></div><aside class='drawer' id='drawer' aria-hidden='true'></aside>" +
    "<div class='modal' id='modal'><div class='mbox' id='mbox'></div></div>" +
    "<div class='modal' id='pop'><div class='mbox' id='popbox'></div></div>" +
    "<div id='toasts'></div><div id='tour' hidden></div></div><div id='printArea'></div>" +
    "<script>" + stub + "</script>" +
    "<script src='/js/crm-lines.js'></script><script src='/js/crm-quote.js'></script><script src='/js/crm-form-focus.js'></script>" +
    "<script src='/js/crm-orders.js'></script><script src='/js/crm-ops-fields.js'></script><script src='/js/crm-quote-cols.js'></script><script src='/js/crm-customer-pick.js'></script>" +
    "<script src='/js/crm-quote-board.js'></script><script src='/js/crm-today.js'></script><script src='/js/crm-app.js'></script></body></html>";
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
  var userDir = fs.mkdtempSync("/tmp/today-clear-test-");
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
  var created = await cdpSend(browser, 1, "Target.createTarget", { url: "http://127.0.0.1:" + PORT + "/harness.html?view=today" });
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
    var signed = await waitFor("(document.body.innerText || '').indexOf('Signed in as Amber') >= 0", 80);
    if (!signed) throw new Error("CRM did not finish loading " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.body.innerText||'').slice(0,500), save:(document.getElementById('saveState')||{}).textContent})")));
    var ready = await waitFor("!!document.querySelector(\"[data-act='today-clear-selected']\")", 40);
    if (!ready) throw new Error("Today did not load " + JSON.stringify(await evaluate("({errors:window.__errors, text:(document.body.innerText||'').slice(0,500), view:(document.getElementById('view')||{}).innerHTML})")));
    var button = await evaluate("(function(){var btn=document.querySelector(\"[data-act='today-clear-selected']\"); return {text:(btn.textContent||'').trim(), disabled:!!btn.disabled, who:document.querySelector('#todayWho').value, cards:document.querySelectorAll('.today-card').length, picks:document.querySelectorAll(\"[data-pick='today']\").length, hint:(document.querySelector('.clear-hint')||{}).textContent};})()");
    assert.strictEqual(button.text, "Clear selected (0)");
    assert.strictEqual(button.disabled, true);
    assert.strictEqual(button.who, "Amber");
    assert.strictEqual(button.cards, 3);
    assert.strictEqual(button.picks, 3);
    assert.strictEqual(button.hint, "Tick items to clear them.");

    await evaluate("document.querySelector(\"[data-pick='today'][data-id='1']\").click()");
    await waitFor("document.querySelector(\"[data-act='today-clear-selected']\").textContent.indexOf('(1)')>=0", 20);
    await evaluate("document.querySelector(\"[data-pick='today'][data-type='call'][data-id='20']\").click()");
    var selected = await waitFor("document.querySelector(\"[data-act='today-clear-selected']\") && !document.querySelector(\"[data-act='today-clear-selected']\").disabled && document.querySelector(\"[data-act='today-clear-selected']\").textContent.indexOf('(2)')>=0", 20);
    assert.ok(selected, "Clear selected should count the ticked Today items");
    await evaluate("document.querySelector('#todayQ').value='Acme'; document.querySelector('#todayQ').dispatchEvent(new Event('input',{bubbles:true}));");
    var kept = await waitFor("document.querySelectorAll(\"[data-pick='today']:checked\").length===2", 20);
    assert.ok(kept, "Today selection should survive a search re-render");
    await evaluate("document.querySelector('#todayQ').value=''; document.querySelector('#todayQ').dispatchEvent(new Event('input',{bubbles:true}));");
    await waitFor("document.querySelectorAll(\"[data-pick='today']:checked\").length===2", 20);
    await shot(path.join(OUT, "today-select.png"));

    await evaluate("document.querySelector(\"[data-act='today-clear-selected']\").click()");
    var dialog = await waitFor("(function(){var box=document.querySelector('#modal.open #mbox'); if(!box) return null; return box.innerText;})()", 20);
    assert.ok(dialog && dialog.indexOf("Close 2 selected items on Amber's Today list? This can't be undone from here.") >= 0, "confirm text " + dialog);
    await evaluate("document.querySelector(\"[data-act='mclose']\").click()");
    await sleep(80);
    await evaluate("window.__updates=[]");
    await evaluate("document.querySelector(\"[data-act='today-clear-selected']\").click()");
    await waitFor("!!document.querySelector(\"[data-act='today-clear-selected-ok']\")", 20);
    await evaluate("document.querySelector(\"[data-act='today-clear-selected-ok']\").click()");
    var partial = await waitFor("document.querySelectorAll('.today-card').length===1 && (document.getElementById('toasts').innerText||'').indexOf('Cleared 2')>=0", 40);
    assert.ok(partial, "selected Today items should clear " + JSON.stringify(await evaluate("({toasts:document.getElementById('toasts').innerText, updates:window.__updates, cards:document.querySelectorAll('.today-card').length})")));
    var partialUpdates = await evaluate("window.__updates");
    assert.ok(partialUpdates.some(function (u) { return u.id === 1 && u.row.closed_note === "Cleared from Today list"; }));
    assert.ok(partialUpdates.some(function (u) { return u.id === 20 && u.row.kind === "call_cleared"; }));
    assert.ok(!partialUpdates.some(function (u) { return u.id === 2; }), "unticked overdue follow-up stays");
    var resetPick = await evaluate("document.querySelector(\"[data-act='today-clear-selected']\").textContent");
    assert.ok(String(resetPick).indexOf("(0)") >= 0, "selection resets after clearing");

    await evaluate("window.__updates=[]");
    await evaluate("document.querySelector(\"[data-act='today-clear']\").click()");
    var allDialog = await waitFor("(function(){var box=document.querySelector('#modal.open #mbox'); if(!box) return null; return box.innerText;})()", 20);
    assert.ok(allDialog && allDialog.indexOf("Close all 1 items on Amber's Today list? This can't be undone from here.") >= 0, "clear all confirm " + allDialog);
    await shot(path.join(OUT, "today-clear-confirm.png"));

    await evaluate("document.querySelector(\"[data-act='mclose']\").click()");
    await sleep(80);
    var afterCancel = await evaluate("window.__updates.length");
    assert.strictEqual(afterCancel, 0);

    await evaluate("(function(){var sel=document.querySelector('#todayWho'); sel.value=''; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    var everyone = await waitFor("document.querySelector(\"[data-act='today-clear']\") && document.querySelector(\"[data-act='today-clear']\").disabled && document.querySelector(\"[data-act='today-clear-selected']\").disabled", 20);
    assert.ok(everyone, "Everyone should disable clearing");

    await evaluate("(function(){var sel=document.querySelector('#todayWho'); sel.value='Rich'; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    var other = await waitFor("document.querySelector('#todayWho').value==='Rich' && document.querySelector(\"[data-act='today-clear']\").disabled", 20);
    assert.ok(other, "another person's list should disable clearing");

    await evaluate("(function(){var sel=document.querySelector('#todayWho'); sel.value='Amber'; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    await waitFor("document.querySelector('#todayWho').value==='Amber' && !document.querySelector(\"[data-act='today-clear']\").disabled", 20);
    await evaluate("window.__failId=2");
    await evaluate("document.querySelector(\"[data-act='today-clear']\").click()");
    await waitFor("!!document.querySelector(\"[data-act='today-clear-ok']\")", 20);
    await evaluate("document.querySelector(\"[data-act='today-clear-ok']\").click()");
    var stopped = await waitFor("(document.getElementById('toasts').innerText||'').indexOf('then stopped')>=0", 40);
    assert.ok(stopped, "failure should stop and report " + JSON.stringify(await evaluate("({toasts:document.getElementById('toasts').innerText, updates:window.__updates, errors:window.__errors})")));
    var failed = await evaluate("window.__updates");
    assert.ok(failed.some(function (u) { return u.op === "fail" && u.id === 2; }));
    assert.ok(!failed.some(function (u) { return u.op === "update"; }), "a failed save should leave the remaining item open");
    var stillOpen = await evaluate("document.querySelectorAll('.today-card').length");
    assert.ok(stillOpen >= 1, "remaining items stay on the list");

    await evaluate("window.__failId=null; window.__updates=[]");
    await evaluate("document.querySelector(\"[data-act='today-clear']\").click()");
    await waitFor("!!document.querySelector(\"[data-act='today-clear-ok']\")", 20);
    await evaluate("document.querySelector(\"[data-act='today-clear-ok']\").click()");
    var cleared = await waitFor("(document.getElementById('toasts').innerText||'').indexOf('Cleared')>=0 && document.querySelectorAll('.today-card').length===0", 40);
    assert.ok(cleared, "list should clear " + JSON.stringify(await evaluate("({toasts:document.getElementById('toasts').innerText, updates:window.__updates, text:(document.getElementById('view').innerText||'').slice(0,400)})")));
    var updates = await evaluate("window.__updates");
    assert.ok(updates.every(function (u) { return u.op === "update"; }));
    assert.ok(updates.some(function (u) { return u.table === "crm_tasks" && u.row.done === true && u.row.closed_note === "Cleared from Today list" && u.row.closed_at; }));
    assert.ok(!updates.some(function (u) { return u.table === "crm_companies" || u.table === "crm_activity" || (u.row && (u.row.kind === "call" || u.row.kind === "meeting" || u.row.kind === "visit")); }));
    assert.ok(!updates.some(function (u) { return u.id === 3 || u.id === 4 || u.id === 21 || u.id === 22; }), "future and other people's rows stay");

    await evaluate("(function(){var box=document.getElementById('toasts'); if(box) box.innerHTML=''; document.querySelector(\"[data-view='tasks']\").click(); return true;})()");
    var followReady = await waitFor("!!document.querySelector(\"[data-act='followups-clear-selected']\")", 20);
    if (!followReady) throw new Error("Follow-ups did not load " + JSON.stringify(await evaluate("(document.getElementById('view')||{}).innerText")));
    var followBtn = await evaluate("(function(){var btn=document.querySelector(\"[data-act='followups-clear-selected']\"); return {text:(btn.textContent||'').trim(), disabled:!!btn.disabled, open:document.querySelectorAll('.task:not(.done)').length, picks:document.querySelectorAll(\"[data-pick='followups']\").length, done:document.querySelectorAll(\"[data-act='toggle-task']\").length};})()");
    assert.strictEqual(followBtn.text, "Clear selected (0)");
    assert.strictEqual(followBtn.disabled, true);
    assert.strictEqual(followBtn.open, 1);
    assert.strictEqual(followBtn.picks, 1);
    assert.ok(followBtn.done >= 1, "done checkbox stays on the row");
    await evaluate("document.querySelector(\"[data-pick='followups'][data-id='3']\").click()");
    await waitFor("document.querySelector(\"[data-act='followups-clear-selected']\") && !document.querySelector(\"[data-act='followups-clear-selected']\").disabled", 20);
    await shot(path.join(OUT, "followups-select.png"));
    await evaluate("document.querySelector(\"[data-act='followups-clear-selected']\").click()");
    var followDialog = await waitFor("(function(){var box=document.querySelector('#modal.open #mbox'); if(!box) return null; return box.innerText;})()", 20);
    assert.ok(followDialog && followDialog.indexOf("Close 1 selected open follow-ups on Amber's Follow-ups list? 1 is not yet due. This can't be undone from here.") >= 0, "follow-up confirm " + followDialog);
    await shot(path.join(OUT, "followups-clear-confirm.png"));
    await evaluate("(function(){var sel=document.querySelector('#pf'); sel.value=''; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    await evaluate("document.querySelector(\"[data-act='mclose']\").click()");
    var followEveryone = await waitFor("document.querySelector(\"[data-act='followups-clear']\") && document.querySelector(\"[data-act='followups-clear']\").disabled", 20);
    assert.ok(followEveryone, "Everyone should disable clearing follow-ups");
    await evaluate("(function(){var sel=document.querySelector('#pf'); sel.value='Amber'; sel.dispatchEvent(new Event('change',{bubbles:true})); return true;})()");
    await waitFor("!document.querySelector(\"[data-act='followups-clear']\").disabled", 20);
    var followReset = await evaluate("document.querySelector(\"[data-act='followups-clear-selected']\").textContent");
    assert.ok(String(followReset).indexOf("(0)") >= 0, "changing Who resets follow-up selection");
    await evaluate("document.querySelector(\"[data-pick='followups'][data-id='3']\").click()");
    await waitFor("!document.querySelector(\"[data-act='followups-clear-selected']\").disabled", 20);
    await evaluate("window.__updates=[]");
    await evaluate("document.querySelector(\"[data-act='followups-clear-selected']\").click()");
    await waitFor("!!document.querySelector(\"[data-act='followups-clear-selected-ok']\")", 20);
    await evaluate("document.querySelector(\"[data-act='followups-clear-selected-ok']\").click()");
    var followCleared = await waitFor("(document.getElementById('toasts').innerText||'').indexOf('Cleared 1')>=0", 30);
    assert.ok(followCleared, "follow-ups should clear " + JSON.stringify(await evaluate("({toasts:document.getElementById('toasts').innerText, updates:window.__updates})")));
    var followUpdates = await evaluate("window.__updates");
    assert.strictEqual(followUpdates.length, 1);
    assert.strictEqual(followUpdates[0].id, 3);
    assert.strictEqual(followUpdates[0].row.closed_note, "Cleared from Follow-ups list");
    assert.strictEqual(followUpdates[0].row.done, true);
    console.log("today clear checks passed");
  } finally {
    chrome.kill();
    server.close();
  }
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
