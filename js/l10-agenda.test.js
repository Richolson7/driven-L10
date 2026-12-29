var assert = require("assert");
var fs = require("fs");
var path = require("path");
var hub = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

var agenda = hub.match(/const AGENDA = \[([\s\S]*?)\];/);
assert.ok(agenda, "AGENDA is missing");
var labels = [];
agenda[1].replace(/label:'([^']+)'/g, function (_, label) { labels.push(label); return _; });
assert.deepStrictEqual(labels, [
  "Wins",
  "Customer Feedback",
  "Scorecard",
  "Rocks & Sprints",
  "Headlines",
  "To-Dos",
  "IDS",
  "Conclude: Recap & Rate the Meeting"
]);
assert.ok(hub.indexOf("Wins & Gung Ho") < 0);
assert.ok(hub.indexOf("{key:'tools'") < 0);
assert.ok(hub.indexOf("{key:'handoff'") < 0);
assert.ok(hub.indexOf("Handoffs & Tools (Josh)") >= 0);
assert.ok(hub.indexOf("meeting-charts-Sales") >= 0);
assert.ok(hub.indexOf("savePersonRating") >= 0);
assert.ok(hub.indexOf("PRIVATE_FINANCE_EMAILS") >= 0);
assert.ok(hub.indexOf('data-panel="service"') < 0);
assert.ok(hub.indexOf('id="panel-service"') < 0);
assert.ok(hub.indexOf("Customer Feedback") >= 0);
assert.ok(hub.indexOf("cash_on_hand") >= 0);
console.log("l10-agenda tests passed");
