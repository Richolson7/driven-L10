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
  "Scorecard",
  "Print",
  "Command Center",
  "The Ground Up System v7"
]);
assert.ok(nav.indexOf("https://richolson7.github.io/commandcentralDSTB/") >= 0);
var Nav = require("./driven-nav.js");
assert.strictEqual(Nav.canSeeCommandCenter("rich@drivensol.com"), true);
assert.strictEqual(Nav.canSeeCommandCenter("drdanyoung79@gmail.com"), true);
assert.strictEqual(Nav.canSeeCommandCenter("josh@drivensol.com"), true);
assert.strictEqual(Nav.canSeeCommandCenter("Rich@DrivenSol.com"), true);
assert.strictEqual(Nav.canSeeCommandCenter("amber@drivensol.com"), false);
assert.strictEqual(Nav.canSeeCommandCenter("orders@drivensol.com"), false);
assert.strictEqual(Nav.canSeeCommandCenter("landon@drivensol.com"), false);
assert.strictEqual(Nav.canSeeCommandCenter(""), false);
assert.ok(Nav.linkHtml("print").indexOf("Command Center") < 0);
assert.strictEqual(Nav.canSeeGroundUp("rich@drivensol.com"), true);
assert.strictEqual(Nav.canSeeGroundUp("Rich@DrivenSol.com"), true);
assert.strictEqual(Nav.canSeeGroundUp("drdanyoung79@gmail.com"), false);
assert.strictEqual(Nav.canSeeGroundUp("josh@drivensol.com"), false);
assert.strictEqual(Nav.canSeeGroundUp("amber@drivensol.com"), false);
assert.ok(Nav.linkHtml("print").indexOf("The Ground Up System v7") < 0);
assert.ok(nav.indexOf("https://lifeos-v7-iota.vercel.app") >= 0);
assert.ok(nav.indexOf('target="_blank"') >= 0);
assert.ok(nav.indexOf('label: "Ops"') < 0);
assert.ok(nav.indexOf('href: "index.html#ops"') < 0);
assert.ok(nav.indexOf("driven-site-header") >= 0);
assert.ok(nav.indexOf("assets/logo-navbar-neon-39ff14.png") >= 0);
assert.ok(nav.indexOf("https://drivensol.com") >= 0);
assert.strictEqual(Nav.site, "https://drivensol.com");
assert.ok(Nav.headerHtml().indexOf('href="https://drivensol.com"') >= 0);

var pages = ["index.html", "crm.html", "huddle.html", "vendors.html", "weekly.html", "print-scorecard.html"];
pages.forEach(function (file) {
  var html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  assert.ok(html.indexOf("css/driven-shell.css") >= 0, file + " missing shared stylesheet");
  assert.ok(html.indexOf("js/driven-nav.js") >= 0, file + " missing shared nav");
  assert.ok(html.indexOf('id="driven-site-header"') >= 0, file + " missing shared header");
  assert.ok(html.indexOf('id="driven-nav"') >= 0, file + " missing nav mount");
  assert.ok(html.indexOf("assets/logo-navbar-neon-39ff14.png") >= 0, file + " missing Driven logo");
  assert.ok(html.indexOf('class="driven-logo" href="https://drivensol.com"') >= 0, file + " logo does not open drivensol.com");
  var headerAt = html.indexOf('id="driven-site-header"');
  var bodyAt = html.indexOf("<body");
  assert.ok(headerAt > bodyAt, file + " header is not at the top of the page");
});

var hub = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
assert.ok(nav.indexOf('href: "vendors.html"') >= 0);
assert.ok(nav.indexOf("Vendor Portal") >= 0);
assert.ok(nav.indexOf('href: "print-scorecard.html"') >= 0);
assert.ok(hub.indexOf('href="index.html#sales"') < 0);
assert.ok(hub.indexOf('href="index.html#marketing"') < 0);
assert.ok(nav.indexOf("crm.html?view=sales-marketing") >= 0);
assert.ok(hub.indexOf("https://chatgpt.com") >= 0);
assert.ok(hub.indexOf('href="https://grok.com/product/bot"') >= 0);
assert.ok(hub.indexOf("Grok Bot") >= 0);
assert.ok(hub.indexOf("ChatGPT ↗</a>\n  <a class=\"link-chip\" href=\"https://grok.com/product/bot\"") >= 0);
var printPage = fs.readFileSync(path.join(__dirname, "..", "print-scorecard.html"), "utf8");
assert.ok(printPage.indexOf("print-color-adjust:exact") >= 0);
assert.ok(printPage.indexOf("size:landscape") >= 0);
assert.ok(printPage.indexOf("print-btn") >= 0);
assert.ok(printPage.indexOf(".driven-site-header") >= 0);
assert.ok(fs.readFileSync(path.join(__dirname, "l10-print-scorecard.js"), "utf8").indexOf(">Print</button>") >= 0);
assert.ok(hub.indexOf("Customer Service") >= 0); // participant role remains
assert.ok(hub.indexOf('data-panel="service"') < 0);

var crm = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
assert.ok(crm.indexOf('<nav class="app-switch"') < 0);
assert.ok(crm.indexOf('href="vendors.html" data-cat="sales">Vendors') < 0);

var css = fs.readFileSync(path.join(__dirname, "..", "css", "driven-shell.css"), "utf8");
assert.ok(css.indexOf("#39FF14") >= 0);
assert.ok(css.indexOf("#1A1A1A") >= 0);
assert.ok(css.indexOf("position:sticky") >= 0);
assert.ok(css.indexOf(".driven-site-header{display:none!important}") >= 0);
assert.ok(fs.existsSync(path.join(__dirname, "..", "assets", "logo-navbar-neon-39ff14.png")));

console.log("driven-nav tests passed");
