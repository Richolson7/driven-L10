/* Headless check: Find customer and New Customer on the New deal form.
   Loads the real crm-app.js against a stub database. Nothing is written to Supabase.
   Run: node js/crm-new-customer.test.js */
var assert = require("assert");
var http = require("http");
var fs = require("fs");
var path = require("path");
var child = require("child_process");

var ROOT = path.join(__dirname);
var HARNESS = path.join(ROOT, "crm-new-customer.harness.html");
var PORT = 8765;
var chrome = process.env.CHROME || "google-chrome";

function serve() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var file = path.join(ROOT, decodeURIComponent((req.url || "/").split("?")[0].replace(/^\//, "")));
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end("no"); return; }
      fs.readFile(file, function (err, buf) {
        if (err) { res.writeHead(404); res.end("missing"); return; }
        res.writeHead(200, { "Content-Type": file.endsWith(".js") ? "text/javascript" : "text/html" });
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
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(data)) return Promise.resolve(data.toString());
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

async function waitFor(evalFn, tries) {
  for (var i = 0; i < tries; i++) {
    var out = await evalFn();
    if (out) return out;
    await sleep(100);
  }
  return null;
}

(async function () {
  var server = await serve();
  var userDir = fs.mkdtempSync("/tmp/crm-new-customer-");
  var proc = child.spawn(chrome, [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--remote-debugging-port=9334", "--remote-allow-origins=*", "--user-data-dir=" + userDir,
    "about:blank"
  ], { stdio: "ignore" });
  var version;
  for (var i = 0; i < 40; i++) {
    try { version = await getJson("http://127.0.0.1:9334/json/version"); break; } catch (e) { await sleep(100); }
  }
  if (!version) throw new Error("Chrome did not open a debugging port");
  var browser = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise(function (resolve) { browser.addEventListener("open", resolve); });
  var target = await cdpSend(browser, 1, "Target.createTarget", { url: "http://127.0.0.1:" + PORT + "/crm-new-customer.harness.html" });
  var list = await getJson("http://127.0.0.1:9334/json/list");
  var page = list.find(function (t) { return t.id === target.targetId; });
  var ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(function (resolve) { ws.addEventListener("open", resolve); });
  var seq = 1;
  function send(method, params) { return cdpSend(ws, ++seq, method, params); }
  await send("Runtime.enable");
  await send("Page.enable");

  async function evaluate(expression) {
    var res = await send("Runtime.evaluate", { expression: expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result && res.result.value;
  }

  await waitFor(function () {
    return evaluate("document.documentElement.dataset.crmGate === 'signed-in' && ((document.getElementById('saveState')||{}).textContent || '').indexOf('Signed in as') >= 0");
  }, 50);
  await evaluate("var tab=document.querySelector(\"[data-view='pipeline']\"); if(tab) tab.click();");
  var ready = await waitFor(function () {
    return evaluate("!!document.querySelector(\"[data-act='new-deal']\")");
  }, 50);
  assert.ok(ready, "New deal button did not appear. " + JSON.stringify(await evaluate("({errors: window.__errors, gate: document.documentElement.dataset.crmGate, view: (document.getElementById('view')||{}).textContent || ''})")));

  await evaluate("document.querySelector(\"[data-act='new-deal']\").dataset.pipelineMark = 'stay'; document.querySelector(\"[data-act='new-deal']\").click();");
  var opened = await waitFor(function () {
    return evaluate("!!document.querySelector('#mbox .pick-q') && !!document.querySelector(\"[data-act='nd-new-show']\")");
  }, 20);
  assert.ok(opened, "New deal form did not open");

  var tabbed = await evaluate("(function () {\n" +
    "  var find = document.querySelector('#mbox .pick-q');\n" +
    "  var modal = document.getElementById('mbox');\n" +
    "  var started = document.activeElement === find;\n" +
    "  var nodes = modal.querySelectorAll(\"a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled])\");\n" +
    "  var items = [];\n" +
    "  for (var i = 0; i < nodes.length; i++) {\n" +
    "    if (nodes[i].closest('[hidden]') || nodes[i].closest('.pick-list')) continue;\n" +
    "    items.push(nodes[i]);\n" +
    "  }\n" +
    "  find.focus();\n" +
    "  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));\n" +
    "  var after = document.activeElement;\n" +
    "  var last = items[items.length - 1];\n" +
    "  last.focus();\n" +
    "  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));\n" +
    "  return { started: started, inside: !!(after && modal.contains(after) && after !== find), wrapped: document.activeElement === items[0] };\n" +
    "})()");
  assert.strictEqual(tabbed.started, true, "New deal did not focus Find customer. " + JSON.stringify(tabbed));
  assert.strictEqual(tabbed.inside, true, "Tab left the New deal dialog. " + JSON.stringify(tabbed));
  assert.strictEqual(tabbed.wrapped, true, "Tab did not wrap inside the dialog. " + JSON.stringify(tabbed));

  var picked = await evaluate("(function () {\n" +
    "  var q = document.querySelector('#mbox .pick-q');\n" +
    "  q.value = 'acm';\n" +
    "  q.dispatchEvent(new Event('input', { bubbles: true }));\n" +
    "  var opt = document.querySelector('#mbox .pick-opt');\n" +
    "  if (!opt) return { missing: true };\n" +
    "  opt.click();\n" +
    "  return {\n" +
    "    name: q.value,\n" +
    "    id: document.getElementById('ndCo').value,\n" +
    "    contact: document.getElementById('ndCt').selectedOptions[0].textContent,\n" +
    "    facts: document.getElementById('ndFacts').textContent\n" +
    "  };\n" +
    "})()");
  assert.strictEqual(picked.missing, undefined, "Find customer did not list a match");
  assert.strictEqual(picked.name, "Acme Packaging");
  assert.strictEqual(picked.id, "10");
  assert.ok(picked.contact.indexOf("Pat Acme") >= 0, picked.contact);
  assert.ok(picked.contact.indexOf("pat@acme.test") >= 0, picked.contact);
  assert.ok(picked.facts.indexOf("Austin, TX") >= 0, picked.facts);

  var typed = await evaluate("(function () {\n" +
    "  var desc = document.getElementById('ndDesc');\n" +
    "  var rep = document.getElementById('ndRep');\n" +
    "  desc.value = 'Stretch wrap for the new plant';\n" +
    "  desc.dataset.keep = 'yes';\n" +
    "  window.__desc = desc;\n" +
    "  rep.value = 'Annie';\n" +
    "  document.querySelector(\"[data-act='nd-new-show']\").click();\n" +
    "  var name = document.getElementById('nnName');\n" +
    "  name.focus();\n" +
    "  var text = 'Northwind Trading';\n" +
    "  var focusOk = true;\n" +
    "  for (var i = 0; i < text.length; i++) {\n" +
    "    name.value += text.charAt(i);\n" +
    "    name.dispatchEvent(new Event('input', { bubbles: true }));\n" +
    "    if (document.activeElement !== name || name.value !== text.slice(0, i + 1)) focusOk = false;\n" +
    "  }\n" +
    "  document.getElementById('nnCity').value = 'Eau Claire';\n" +
    "  document.getElementById('nnState').value = 'WI';\n" +
    "  document.getElementById('nnPhone').value = '715-555-0199';\n" +
    "  document.getElementById('nnCName').value = 'Jordan Lee';\n" +
    "  document.getElementById('nnCEmail').value = 'jordan@northwind.test';\n" +
    "  document.getElementById('nnCPhone').value = '715-555-0101';\n" +
    "  return { focusOk: focusOk, name: name.value, popOpen: document.getElementById('pop').classList.contains('open'), descSame: document.getElementById('ndDesc') === window.__desc, dealOpen: document.getElementById('modal').classList.contains('open') };\n" +
    "})()");
  assert.strictEqual(typed.focusOk, true, "company name input lost focus or value while typing");
  assert.strictEqual(typed.popOpen, true);
  assert.strictEqual(typed.dealOpen, true);
  assert.strictEqual(typed.descSame, true);
  assert.strictEqual(typed.name, "Northwind Trading");

  await evaluate("document.querySelector(\"[data-act='nd-new-ok']\").click();");
  var saved = await waitFor(function () {
    return evaluate("(function () {\n" +
      "  var co = document.getElementById('ndCo');\n" +
      "  if (!co || co.value === '10' || !co.value) return null;\n" +
      "  return {\n" +
      "    companyId: co.value,\n" +
      "    companyName: document.querySelector('#mbox .pick-q').value,\n" +
      "    contactId: document.getElementById('ndCt').value,\n" +
      "    contactName: document.getElementById('ndCt').selectedOptions[0].textContent,\n" +
      "    desc: document.getElementById('ndDesc').value,\n" +
      "    descKept: document.getElementById('ndDesc') === window.__desc && document.getElementById('ndDesc').dataset.keep === 'yes',\n" +
      "    rep: document.getElementById('ndRep').value,\n" +
      "    popOpen: document.getElementById('pop').classList.contains('open'),\n" +
      "    pipelineKept: document.querySelector(\"[data-act='new-deal']\").dataset.pipelineMark === 'stay',\n" +
      "    inserts: window.__inserts\n" +
      "  };\n" +
      "})()");
  }, 30);
  assert.ok(saved, "customer was not selected after save. inserts=" + JSON.stringify(await evaluate("window.__inserts")));
  assert.strictEqual(saved.desc, "Stretch wrap for the new plant");
  assert.strictEqual(saved.descKept, true, "deal description input was replaced");
  assert.strictEqual(saved.rep, "Annie");
  assert.strictEqual(saved.popOpen, false);
  assert.strictEqual(saved.companyName, "Northwind Trading");
  assert.ok(saved.contactName.indexOf("Jordan Lee") >= 0, saved.contactName);
  assert.strictEqual(saved.pipelineKept, true, "the page re-rendered while the mini-form was in use");
  var companyInsert = saved.inserts.filter(function (x) { return x.table === "crm_companies"; });
  var contactInsert = saved.inserts.filter(function (x) { return x.table === "crm_contacts"; });
  assert.strictEqual(companyInsert.length, 1);
  assert.strictEqual(contactInsert.length, 1);
  assert.strictEqual(companyInsert[0].row.name, "Northwind Trading");
  assert.strictEqual(companyInsert[0].row.kind, "customer");
  assert.strictEqual(companyInsert[0].row.list, "active");
  assert.strictEqual(companyInsert[0].row.owner, "Annie");
  assert.strictEqual(companyInsert[0].row.billing_address, "Eau Claire, WI");
  assert.deepStrictEqual(companyInsert[0].row.custom, { phone: "715-555-0199" });
  assert.strictEqual(contactInsert[0].row.name, "Jordan Lee");
  assert.strictEqual(contactInsert[0].row.email, "jordan@northwind.test");
  assert.strictEqual(contactInsert[0].row.phone, "715-555-0101");
  assert.strictEqual(contactInsert[0].row.company_id, companyInsert[0].id);
  assert.strictEqual(saved.companyId, String(companyInsert[0].id));
  assert.strictEqual(saved.contactId, String(contactInsert[0].id));

  var beforeDup = saved.inserts.length;
  await evaluate("(function () {\n" +
    "  document.querySelector(\"[data-act='nd-new-show']\").click();\n" +
    "  document.getElementById('nnName').value = '  acme packaging ';\n" +
    "  document.querySelector(\"[data-act='nd-new-ok']\").click();\n" +
    "})()");
  var dup = await waitFor(function () {
    return evaluate("!!document.querySelector(\"[data-act='nd-use']\")");
  }, 20);
  assert.ok(dup, "duplicate company was not offered");
  var dupState = await evaluate("(function () {\n" +
    "  return {\n" +
    "    text: document.getElementById('ndDup').textContent,\n" +
    "    inserts: window.__inserts.length,\n" +
    "    desc: document.getElementById('ndDesc').value,\n" +
    "    descKept: document.getElementById('ndDesc') === window.__desc\n" +
    "  };\n" +
    "})()");
  assert.strictEqual(dupState.inserts, beforeDup, "a duplicate company was inserted");
  assert.ok(dupState.text.indexOf("Acme Packaging") >= 0);
  assert.ok(dupState.text.indexOf("already in the CRM") >= 0);
  assert.strictEqual(dupState.desc, "Stretch wrap for the new plant");
  assert.strictEqual(dupState.descKept, true);
  await evaluate("document.querySelector(\"[data-act='nd-use']\").click();");
  var used = await evaluate("(function () {\n" +
    "  var co = document.getElementById('ndCo');\n" +
    "  return { id: co.value, name: document.querySelector('#mbox .pick-q').value, popOpen: document.getElementById('pop').classList.contains('open'), desc: document.getElementById('ndDesc').value, rep: document.getElementById('ndRep').value };\n" +
    "})()");
  assert.strictEqual(used.id, "10");
  assert.strictEqual(used.name, "Acme Packaging");
  assert.strictEqual(used.popOpen, false);
  assert.strictEqual(used.desc, "Stretch wrap for the new plant");
  assert.strictEqual(used.rep, "Annie");

  await evaluate("(function () {\n" +
    "  document.querySelector(\"[data-act='nd-new-show']\").click();\n" +
    "  document.getElementById('nnName').value = 'wrap co';\n" +
    "  document.getElementById('nnCName').value = '';\n" +
    "  document.getElementById('nnCEmail').value = '';\n" +
    "  document.getElementById('nnCPhone').value = '';\n" +
    "  document.querySelector(\"[data-act='nd-new-ok']\").click();\n" +
    "})()");
  await sleep(200);
  var vendorName = await evaluate("(function () {\n" +
    "  return { inserts: window.__inserts.length, toast: document.getElementById('toasts').textContent, still: document.getElementById('ndCo').value, popOpen: document.getElementById('pop').classList.contains('open') };\n" +
    "})()");
  assert.strictEqual(vendorName.inserts, beforeDup);
  assert.ok(vendorName.toast.indexOf("already a vendor") >= 0, vendorName.toast);
  assert.strictEqual(vendorName.still, "10");
  assert.strictEqual(vendorName.popOpen, true);
  await evaluate("document.querySelector(\"[data-act='pop-close']\").click();");

  await evaluate("document.querySelector(\".tab[data-view='training']\").click();");
  var training = await waitFor(function () {
    return evaluate("(function () { var el = document.getElementById('training-add-customer-from-deal'); return el ? el.textContent : ''; })()");
  }, 20);
  assert.ok(training && training.indexOf("Find a customer or add one on a new deal") >= 0, training);
  assert.ok(training.indexOf("New Customer") >= 0);
  assert.ok(training.indexOf("Find customer") >= 0);
  var vendorHelp = await evaluate("(function () { var el = document.getElementById('training-add-vendor'); return el ? el.textContent : ''; })()");
  assert.ok(vendorHelp.indexOf("Add New Vendor") >= 0, vendorHelp);
  var emailHelp = await evaluate("(function () { var el = document.getElementById('training-email'); return el ? el.textContent : ''; })()");
  assert.ok(emailHelp.indexOf("emails tally") >= 0, emailHelp);
  assert.ok(await evaluate("!!document.getElementById('training-tab-enter') && document.getElementById('training-tab-enter').textContent.indexOf('Customer') >= 0"));
  assert.ok(await evaluate("!!document.getElementById('training-move-to-lost') && document.getElementById('training-move-to-lost').textContent.indexOf('Move to Lost Sale') >= 0"));

  await evaluate("document.querySelector(\".tab[data-view='pipeline']\").click();");
  var back = await waitFor(function () {
    return evaluate("!!document.querySelector(\"[data-act='new-deal']\")");
  }, 20);
  assert.ok(back, "Pipeline did not show New deal");
  await evaluate("document.querySelector(\"[data-act='new-deal']\").click();");
  var reopened = await waitFor(function () {
    return evaluate("!!document.getElementById('ndDesc')");
  }, 20);
  assert.ok(reopened, "New deal did not reopen");
  await evaluate("(function () {\n" +
    "  var co = document.getElementById('ndCo');\n" +
    "  co.value = " + JSON.stringify(String(companyInsert[0].id)) + ";\n" +
    "  co.dispatchEvent(new Event('change', { bubbles: true }));\n" +
    "  document.getElementById('ndCt').value = " + JSON.stringify(String(contactInsert[0].id)) + ";\n" +
    "  document.getElementById('ndDesc').value = 'Stretch wrap for the new plant';\n" +
    "  document.getElementById('ndRep').value = 'Annie';\n" +
    "  document.querySelector(\"[data-act='nd-ok']\").click();\n" +
    "})()");
  var created = await waitFor(function () {
    return evaluate("(function () {\n" +
      "  var deal = window.__inserts.filter(function (x) { return x.table === 'crm_deals'; })[0];\n" +
      "  if (!deal) return null;\n" +
      "  return { row: deal.row, drawer: (document.getElementById('drawer') || {}).textContent || '' };\n" +
      "})()");
  }, 30);
  assert.ok(created, "deal was not created");
  assert.strictEqual(created.row.company_id, companyInsert[0].id);
  assert.strictEqual(created.row.description, "Stretch wrap for the new plant");
  assert.strictEqual(created.row.sales_rep, "Annie");
  assert.strictEqual(created.row.custom._contact_id, contactInsert[0].id);
  assert.ok(created.drawer.indexOf("Stretch wrap for the new plant") >= 0);
  assert.ok(created.drawer.indexOf("Northwind Trading") >= 0);
  assert.ok(created.drawer.indexOf("Add New Vendor") >= 0, created.drawer);

  var price = await evaluate("(function () {\n" +
    "  var input = document.querySelector(\"[data-dl='0:price']\");\n" +
    "  input.value = '12.5';\n" +
    "  input.dataset.keep = 'yes';\n" +
    "  window.__price = input;\n" +
    "  document.querySelector(\"[data-act='add-vendor'][data-vendor-target='dl:0']\").click();\n" +
    "  return { pop: document.getElementById('pop').classList.contains('open'), text: document.getElementById('popbox').textContent, cost: !!document.querySelector('#popbox [id*=cost], #popbox [placeholder*=cost]') };\n" +
    "})()");
  assert.strictEqual(price.pop, true, "Add New Vendor did not open");
  assert.ok(price.text.indexOf("Add New Vendor") >= 0, price.text);
  assert.strictEqual(price.cost, false, "vendor popup asked for cost");
  await evaluate("(function () {\n" +
    "  document.getElementById('avName').value = 'North Mill';\n" +
    "  document.getElementById('avCat').value = 'Film';\n" +
    "  document.getElementById('avContact').value = 'Mia North';\n" +
    "  document.querySelector(\"[data-act='av-ok']\").click();\n" +
    "})()");
  var addedVendor = await waitFor(function () {
    return evaluate("(function () {\n" +
      "  var sel = document.querySelector(\"[data-dl='0:vendor_id']\");\n" +
      "  var price = document.querySelector(\"[data-dl='0:price']\");\n" +
      "  if (!sel || !sel.value || document.getElementById('pop').classList.contains('open')) return null;\n" +
      "  var company = window.__inserts.filter(function (x) { return x.table === 'crm_companies' && x.row.kind === 'vendor'; });\n" +
      "  var profile = window.__inserts.filter(function (x) { return x.table === 'crm_vendors'; });\n" +
      "  return { vendorId: sel.value, price: price.value, same: price === window.__price, keep: price.dataset.keep, company: company, profile: profile, drawer: document.getElementById('drawer').classList.contains('open') };\n" +
      "})()");
  }, 30);
  assert.ok(addedVendor, "vendor was not selected. inserts=" + JSON.stringify(await evaluate("window.__inserts")));
  assert.strictEqual(addedVendor.drawer, true);
  assert.strictEqual(addedVendor.price, "12.5");
  assert.strictEqual(addedVendor.same, true, "the quote price field was replaced");
  assert.strictEqual(addedVendor.keep, "yes");
  assert.strictEqual(addedVendor.company.length, 1);
  assert.strictEqual(addedVendor.company[0].row.name, "North Mill");
  assert.strictEqual(addedVendor.company[0].row.kind, "vendor");
  assert.strictEqual(addedVendor.profile.length, 1);
  assert.strictEqual(addedVendor.profile[0].row.supplier, "North Mill");
  assert.strictEqual(addedVendor.profile[0].row.company_id, addedVendor.company[0].id);
  assert.strictEqual(addedVendor.profile[0].row.category, "Film");
  assert.strictEqual(addedVendor.profile[0].row.contact, "Mia North");
  assert.strictEqual(addedVendor.profile[0].row.last_price, undefined);
  assert.strictEqual(addedVendor.profile[0].row.terms, undefined);
  assert.strictEqual(addedVendor.vendorId, String(addedVendor.company[0].id));

  ws.close();
  browser.close();
  proc.kill();
  server.close();
  try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) { /* Chrome may still be releasing the profile. */ }
  console.log("crm-new-customer.test.js: find customer fills the deal, new customer popup keeps typed fields, vendor popup selects without closing the quote");
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
