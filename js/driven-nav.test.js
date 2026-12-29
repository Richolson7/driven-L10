var assert = require("assert");
var fs = require("fs");
var path = require("path");
var nav = fs.readFileSync(path.join(__dirname, "driven-nav.js"), "utf8");
var labels = [];
nav.replace(/label: "([^"]+)"/g, function (_, label) { labels.push(label); return _; });
assert.deepStrictEqual(labels, [
  "Task Tracker",
  "Level 10",
  "Morning Huddle",
  "CRM",
  "Vendor Portal",
  "Ops",
  "Scorecard",
  "Print"
]);

["index.html", "crm.html", "huddle.html", "vendors.html", "weekly.html"].forEach(function (file) {
  var html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  assert.ok(html.indexOf("css/driven-shell.css") >= 0, file + " missing shared stylesheet");
  assert.ok(html.indexOf("js/driven-nav.js") >= 0, file + " missing shared nav");
  assert.ok(html.indexOf('id="driven-nav"') >= 0, file + " missing nav mount");
});

var hub = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.ok(hub.indexOf('href="vendors.html"') < 0 || hub.indexOf("driven-nav") >= 0);
assert.ok(hub.indexOf('href="vendors.html"') >= 0);
assert.ok(hub.indexOf("Vendor Portal") >= 0);
assert.ok(hub.indexOf('href="print-scorecard.html"') >= 0);
assert.ok(hub.indexOf('href="index.html#sales"') < 0);
assert.ok(hub.indexOf('href="index.html#marketing"') < 0);
assert.ok(hub.indexOf("crm.html?view=sales-marketing") >= 0);
var printPage = fs.readFileSync(path.join(__dirname, "..", "print-scorecard.html"), "utf8");
assert.ok(printPage.indexOf("print-color-adjust:exact") >= 0);
assert.ok(printPage.indexOf("size:landscape") >= 0);
assert.ok(printPage.indexOf("print-btn") >= 0);
assert.ok(fs.readFileSync(path.join(__dirname, "l10-print-scorecard.js"), "utf8").indexOf(">Print</button>") >= 0);
assert.ok(hub.indexOf("Customer Service") >= 0); // participant role remains
assert.ok(hub.indexOf('data-panel="service"') < 0);

var crm = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
assert.ok(crm.indexOf('<nav class="app-switch"') < 0);
assert.ok(crm.indexOf('href="vendors.html" data-cat="sales">Vendors') < 0);

console.log("driven-nav tests passed");
