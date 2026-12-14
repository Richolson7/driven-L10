var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Owners = require("./l10-task-owners.js");

var tasks = [
  { owner: "Amber/Annie" },
  { owner: "Patrick" },
  { owner: "Customer Service" },
  { owner: "Rich + Annie" },
  { owner: "" }
];

assert.deepStrictEqual(Owners.ROSTER, ["Rich", "Amber", "Annie", "Josh", "Landon", "Dan"]);
assert.strictEqual(Owners.displayName(""), "Unassigned");
assert.strictEqual(Owners.displayName("  Amber/Annie  "), "Amber/Annie");
assert.strictEqual(Owners.storedOwner("Unassigned"), "");
assert.strictEqual(Owners.storedOwner("Josh"), "Josh");

var onPatrick = Owners.assignChoices("Patrick", tasks);
assert.strictEqual(onPatrick[0], "Unassigned");
assert.deepStrictEqual(onPatrick.slice(1, 7), Owners.ROSTER);
assert.ok(onPatrick.indexOf("Amber/Annie") >= 0);
assert.ok(onPatrick.indexOf("Patrick") === onPatrick.length - 1);
assert.ok(onPatrick.indexOf("Customer Service") >= 0);

var onAmber = Owners.assignChoices("Amber", tasks);
assert.ok(onAmber.indexOf("Patrick") < 0);
assert.ok(onAmber.indexOf("Amber/Annie") >= 0);

var fresh = Owners.newTaskChoices(tasks);
assert.ok(fresh.indexOf("Patrick") < 0);
assert.ok(fresh.indexOf("Amber/Annie") >= 0);
assert.ok(fresh.indexOf("Rich + Annie") >= 0);
assert.ok(fresh.indexOf("Unassigned") === 0);
Owners.ROSTER.forEach(function (name) { assert.ok(fresh.indexOf(name) >= 0, name); });

var filters = Owners.filterChoices(tasks);
assert.strictEqual(filters[0], "All");
assert.deepStrictEqual(filters.slice(1, 7), Owners.ROSTER);
assert.ok(filters.indexOf("Amber/Annie") >= 0);
assert.ok(filters.indexOf("Patrick") >= 0);
assert.strictEqual(filters[filters.length - 1], "Unassigned");

assert.strictEqual(Owners.matches({ owner: "Josh" }, "All"), true);
assert.strictEqual(Owners.matches({ owner: "Josh" }, "Josh"), true);
assert.strictEqual(Owners.matches({ owner: "Amber/Annie" }, "Amber"), false);
assert.strictEqual(Owners.matches({ owner: "Amber/Annie" }, "Amber/Annie"), true);
assert.strictEqual(Owners.matches({ owner: "" }, "Unassigned"), true);
assert.strictEqual(Owners.matches({ owner: "Dan" }, "Unassigned"), false);

var root = path.join(__dirname, "..");
var hub = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.ok(hub.indexOf('src="js/l10-task-owners.js"') >= 0);
assert.ok(hub.indexOf("Click a name to reassign") >= 0);
assert.ok(hub.indexOf("setTaskOwner") >= 0);
assert.ok(hub.indexOf('id="owner-filter-sel"') >= 0);
assert.ok(hub.indexOf('id="todo-owner-filter"') >= 0);
assert.ok(hub.indexOf("Pick an owner") >= 0);

var training = fs.readFileSync(path.join(root, "js", "crm-app.js"), "utf8");
assert.ok(training.indexOf("id='training-task-owner'") >= 0);
assert.ok(training.indexOf("Click a name to reassign") >= 0);
assert.ok(training.indexOf("Amber/Annie") >= 0);
var guide = fs.readFileSync(path.join(root, "docs", "crm-updates.md"), "utf8");
assert.ok(guide.indexOf("## Reassign a task on the L10") >= 0);
assert.ok(guide.indexOf("Click a name to reassign") >= 0);
