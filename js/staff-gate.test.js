var assert = require("assert");
var fs = require("fs");
var path = require("path");
global.window = global;
require("./staff-gate.js");
var G = global.StaffGate;

var rows = [
  { name: "Rich", email: "rich@drivensol.com", active: true },
  { name: "Annie", email: "orders@drivensol.com", active: true },
  { name: "Amber", email: "amber@drivensol.com", active: true },
  { name: "Landon", email: "landon@drivensol.com", active: true },
  { name: "Josh", email: "josh@drivensol.com", active: true },
  { name: "Dan", email: "drdanyoung79@gmail.com", active: true },
  { name: "Patrick", email: "logistics@drivensol.com", active: false },
  { name: "House", email: null, active: true }
];

assert.strictEqual(G.match(" Rich@DrivenSol.com ", rows).name, "Rich");
assert.strictEqual(G.match("orders@drivensol.com", rows).name, "Annie");
assert.strictEqual(G.match("josh@drivensol.com", rows).name, "Josh");
assert.strictEqual(G.match("drdanyoung79@gmail.com", rows).name, "Dan");
assert.strictEqual(G.match("logistics@drivensol.com", rows), null);
assert.strictEqual(G.match("gmiller@rivervalleyconverting.com", rows), null);
assert.strictEqual(G.match("", rows), null);
assert.strictEqual(G.escapeLike("a_b%c"), "a\\_b\\%c");

var root = path.join(__dirname, "..");
var index = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.ok(index.indexOf("js/staff-gate.js") >= 0);
assert.ok(index.indexOf("enterBoard") >= 0);
assert.ok(index.indexOf('classList.contains("l10-in")') >= 0);
assert.ok(index.indexOf("function startLive") >= 0);
assert.strictEqual(index.indexOf("\nloadData();\n"), -1);

var weekly = fs.readFileSync(path.join(root, "weekly.html"), "utf8");
assert.ok(weekly.indexOf("js/staff-gate.js") >= 0);
assert.ok(weekly.indexOf("id=\"authGate\"") >= 0);
assert.strictEqual(weekly.indexOf("\nloadCurrent();\n"), -1);

var calc = fs.readFileSync(path.join(root, "calculator.html"), "utf8");
assert.ok(calc.indexOf("js/staff-gate.js") >= 0);
assert.ok(calc.indexOf("id=\"authGate\"") >= 0);

var vendors = fs.readFileSync(path.join(__dirname, "vendors-shell.js"), "utf8");
assert.ok(vendors.indexOf("StaffGate.match") >= 0);

var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert.ok(sw.indexOf("driven-shell-v11") >= 0);
assert.ok(sw.indexOf("isShell") >= 0);
assert.ok(sw.indexOf("application/json") >= 0);

console.log("staff-gate tests ok");
