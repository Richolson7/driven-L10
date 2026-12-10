var assert = require("assert");
var Deleg = require("./project-delegation.js");

var TODAY = "2026-12-10";
var PEOPLE = ["President", "Ops Manager", "Sales Lead"];

assert.strictEqual(Deleg.isPastDue("2026-12-09", TODAY), true);
assert.strictEqual(Deleg.isPastDue("2026-12-10", TODAY), false);
assert.strictEqual(Deleg.isPastDue("2026-12-11", TODAY), false);
assert.strictEqual(Deleg.isPastDue("", TODAY), false);
assert.strictEqual(Deleg.isPastDue(null, TODAY), false);
assert.strictEqual(Deleg.daysPast("2026-12-08", TODAY), 2);
assert.strictEqual(Deleg.daysPast("2026-12-10", TODAY), 0);
assert.strictEqual(Deleg.prettyDate("2026-12-10"), "Dec 10, 2026");

var blank = Deleg.newRow("   ", "Annie", "2026-12-01", "2026-12-20");
assert.strictEqual(blank.row, undefined);
assert.strictEqual(blank.error, "project");
var badDate = Deleg.newRow("Pack line", "Annie", "12/01/2026", "");
assert.strictEqual(badDate.error, "delegatedOn");
var built = Deleg.newRow("  Pack line  ", " Annie ", "", "2026-12-09");
assert.deepStrictEqual(built.row, {
  project: "Pack line",
  delegated_to: "Annie",
  delegated_on: null,
  due: "2026-12-09"
});

var mapped = Deleg.rowFromRecord({
  id: "4",
  project: "Yard move",
  delegated_to: "Landon",
  delegated_on: "2026-12-01",
  due: "2026-12-09"
});
assert.strictEqual(mapped.id, 4);
assert.strictEqual(mapped.due, "2026-12-09");

var empty = Deleg.bodyHtml([], TODAY, null, PEOPLE);
assert.ok(empty.indexOf("Nothing here.") > 0);
assert.ok(empty.indexOf("deleg-overdue") < 0);

var html = Deleg.bodyHtml([
  mapped,
  { id: 5, project: "<script>", delegated_to: "Amber <img>", delegated_on: "2026-12-10", due: TODAY }
], TODAY, null, PEOPLE);
assert.ok(html.indexOf("deleg-overdue") > 0);
assert.ok(html.indexOf("1d overdue") > 0);
assert.ok(html.indexOf("Yard move") > 0);
assert.ok(html.indexOf("&lt;script&gt;") > 0);
assert.ok(html.indexOf("Amber &lt;img&gt;") > 0);
assert.strictEqual(html.indexOf("<script>"), -1);
assert.strictEqual(html.indexOf("<img"), -1);
assert.ok(html.indexOf("Dec 10, 2026") > 0);
assert.ok(html.indexOf("class='deleg-overdue'") < html.indexOf("data-id='5'"));
assert.strictEqual((html.split("deleg-overdue").length - 1), 1);

var editing = Deleg.rowHtml(mapped, TODAY, { editing: true, people: PEOPLE });
assert.ok(editing.indexOf("type='date'") > 0);
assert.ok(editing.indexOf("deleg-edit-who") > 0);
assert.ok(editing.indexOf("Landon") > 0);
assert.ok(editing.indexOf("President") > 0);
assert.ok(editing.indexOf(">Other</option>") > 0);
assert.ok(editing.indexOf("saveDelegation(4)") > 0);

var options = Deleg.peopleOptions(PEOPLE, "Sales Lead", false);
assert.ok(options.indexOf("selected>Sales Lead") > 0 || options.indexOf("selected>Sales Lead</option>") > 0);
assert.ok(options.indexOf(">Other</option>") > 0);

console.log("project-delegation tests passed");
