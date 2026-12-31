var assert = require("assert");
var Tasks = require("./huddle-tasks.js");

var TODAY = "2026-10-29";

assert.deepStrictEqual(Tasks.splitOwners("Annie, Landon"), ["Annie", "Landon"]);
assert.deepStrictEqual(Tasks.splitOwners("Rich + Annie"), ["Rich", "Annie"]);
assert.deepStrictEqual(Tasks.splitOwners("  rich   +   annie "), ["rich", "annie"]);
assert.deepStrictEqual(Tasks.splitOwners("Rich and Annie"), ["Rich", "Annie"]);
assert.deepStrictEqual(Tasks.splitOwners("Brady/Rich/Jessica"), ["Brady", "Rich", "Jessica"]);
assert.deepStrictEqual(Tasks.peopleInOwner("Annie, Landon"), ["Annie", "Landon"]);
assert.deepStrictEqual(Tasks.peopleInOwner("Rich + Annie"), ["Annie", "Rich"]);
assert.deepStrictEqual(Tasks.peopleInOwner("RICH, ANNIE, LANDON, AMBER"), ["Annie", "Rich", "Landon", "Amber"]);
assert.deepStrictEqual(Tasks.peopleInOwner("Annie, Annie"), ["Annie"]);
assert.deepStrictEqual(Tasks.peopleInOwner("Rich Olson"), ["Rich"]);
assert.deepStrictEqual(Tasks.peopleInOwner("Customer Service"), []);
assert.deepStrictEqual(Tasks.peopleInOwner("Dan"), ["Dan"]);
assert.deepStrictEqual(Tasks.peopleInOwner(""), []);
assert.deepStrictEqual(Tasks.peopleInOwner(null), []);

var rows = [
  { text: "Shared quote follow-up", owner: "Patrick, Annie, Landon", due: "2026-10-20", done: false },
  { text: "Review the price sheet", owner: "Rich + Annie", due: "2026-10-29", done: false },
  { text: "Call the yard", owner: "Patrick", due: "2026-10-28", done: false },
  { text: "Send the packing list", owner: "Amber", due: "2026-11-05", done: false },
  { text: "Later rock", owner: "Landon", due: "2026-11-06", done: false },
  { text: "No date yet", owner: "Rich", due: null, done: false },
  { text: "Already filed", owner: "Patrick", due: "2026-10-01", done: true },
  { text: "Finished today", owner: "Amber", due: "2026-10-29", done: true },
  { text: "Whole team check", owner: "Rich, Annie, Landon, Patrick, Amber", due: "2026-10-31", done: false },
  { text: "Not on this huddle", owner: "Dan", due: "2026-10-01", done: false },
  { text: "Service desk", owner: "Customer Service", due: "2026-10-29", done: false },
  { text: "Older Patrick item", owner: "patrick", due: "2026-10-15", done: false }
];

var summary = Tasks.summarize(rows, TODAY);
assert.deepStrictEqual(summary.map(function (row) { return row.name; }), Tasks.PEOPLE);

function person(name) {
  return summary.find(function (row) { return row.name === name; });
}

var annie = person("Annie");
assert.strictEqual(annie.counts.open, 3);
assert.strictEqual(annie.counts.overdue, 1);
assert.strictEqual(annie.counts.dueToday, 1);
assert.strictEqual(annie.counts.comingDue, 1);
assert.strictEqual(annie.counts.done, 0);
assert.deepStrictEqual(annie.callouts.map(function (item) { return item.kind + ":" + item.text; }), [
  "overdue:Shared quote follow-up",
  "today:Review the price sheet"
]);

var rich = person("Rich");
assert.strictEqual(rich.counts.open, 3);
assert.strictEqual(rich.counts.overdue, 0);
assert.strictEqual(rich.counts.dueToday, 1);
assert.strictEqual(rich.counts.comingDue, 1);
assert.strictEqual(rich.counts.done, 0);
assert.deepStrictEqual(rich.callouts.map(function (item) { return item.text; }), ["Review the price sheet"]);

var landon = person("Landon");
assert.strictEqual(landon.counts.open, 3);
assert.strictEqual(landon.counts.overdue, 1);
assert.strictEqual(landon.counts.dueToday, 0);
assert.strictEqual(landon.counts.comingDue, 1);
assert.strictEqual(landon.counts.done, 0);

var amber = person("Amber");
assert.strictEqual(amber.counts.open, 2);
assert.strictEqual(amber.counts.overdue, 0);
assert.strictEqual(amber.counts.dueToday, 0);
assert.strictEqual(amber.counts.comingDue, 2);
assert.strictEqual(amber.counts.done, 1);
assert.strictEqual(amber.callouts.length, 0);

summary.forEach(function (row) {
  var counts = row.counts;
  assert.ok(counts.open >= counts.overdue + counts.dueToday + counts.comingDue);
});

var html = Tasks.sectionHtml(summary, "Tasks did not load. <script>");
assert.ok(html.indexOf("<h2>What we need to do</h2>") > 0);
assert.ok(html.indexOf("<h2>Tasks</h2>") < 0);
assert.ok(html.indexOf("<h3>Annie</h3>") < html.indexOf("<h3>Rich</h3>"));
assert.ok(html.indexOf("<h3>Rich</h3>") < html.indexOf("<h3>Landon</h3>"));
assert.ok(html.indexOf("<h3>Landon</h3>") < html.indexOf("<h3>Amber</h3>"));
assert.ok(html.indexOf("<h3>Amber</h3>") < html.indexOf("<h3>Josh</h3>"));
assert.ok(html.indexOf("<h3>Josh</h3>") < html.indexOf("<h3>Dan</h3>"));
assert.ok(html.indexOf("open ·") > 0);
assert.ok(html.indexOf("overdue") > 0);
assert.ok(html.indexOf(" done") > 0);
assert.ok(html.indexOf(" open quotes") > 0);
assert.ok(html.indexOf("done · ") < html.indexOf("open quotes") || html.indexOf(" done · ") > 0);
assert.ok(html.indexOf("Shared quote follow-up") > 0);
assert.ok(html.indexOf("Review the price sheet") > 0);
assert.ok(html.indexOf("Show all") > 0);
assert.ok(html.indexOf("<details class='task-all'>") > 0);
assert.strictEqual(html.indexOf("<details class='task-all' open"), -1);
assert.ok(html.indexOf("&lt;script&gt;") > 0);
assert.strictEqual(html.indexOf("<button"), -1);
assert.strictEqual(html.indexOf("<input"), -1);
assert.strictEqual(html.indexOf("checkbox"), -1);
assert.ok(html.indexOf("Not on this huddle") > 0);
assert.ok(html.indexOf("Service desk") < 0);
assert.ok(html.indexOf("<h3>Patrick</h3>") < 0);

var blank = Tasks.summarize([], TODAY);
blank.forEach(function (row) {
  assert.deepStrictEqual(row.counts, { open: 0, overdue: 0, dueToday: 0, comingDue: 0, done: 0, openQuotes: 0 });
  assert.strictEqual(row.callouts.length, 0);
  assert.strictEqual(row.open.length, 0);
});

assert.strictEqual(Tasks.addDays("2026-10-29", 7), "2026-11-05");
assert.strictEqual(Tasks.sectionHtml(null, "").indexOf("task-grid"), -1);
assert.strictEqual(Tasks.sectionHtml(null, "").indexOf("<input"), -1);

assert.strictEqual(Tasks.rosterName("Amber"), "Amber");
assert.strictEqual(Tasks.rosterName(" amber "), "Amber");
assert.strictEqual(Tasks.rosterName("Rich Olson"), "Rich");
assert.strictEqual(Tasks.rosterName("Patrick, Annie"), "Annie");
assert.strictEqual(Tasks.rosterName("Dan"), "Dan");
assert.strictEqual(Tasks.rosterName(""), "");
assert.strictEqual(Tasks.rosterName(null), "");

var added = Tasks.newTaskRow("amber", "  Call the yard  ", "");
assert.deepStrictEqual(added.row, {
  text: "Call the yard",
  owner: "Amber",
  category: "General",
  priority: "Medium",
  due: null,
  done: false,
  attachments: []
});
assert.strictEqual(Tasks.newTaskRow("Amber", "Send it", "2026-11-16").row.due, "2026-11-16");
assert.strictEqual(Tasks.newTaskRow("Rich Olson", "File it", null).row.owner, "Rich");
assert.strictEqual(Tasks.newTaskRow("Dan", "Nope", "").row.owner, "Dan");
assert.strictEqual(Tasks.newTaskRow("Customer Service", "Nope", "").error, "owner");
assert.strictEqual(Tasks.newTaskRow("Amber", "  ", "2026-11-16").error, "text");
assert.strictEqual(Tasks.newTaskRow("Amber", "X", "11/16/2026").error, "due");
assert.strictEqual(Object.prototype.hasOwnProperty.call(added.row, "updated_at"), false);
assert.strictEqual(Object.prototype.hasOwnProperty.call(added.row, "id"), false);

var tagged = rows.map(function (row, i) {
  var copy = {};
  Object.keys(row).forEach(function (key) { copy[key] = row[key]; });
  copy.id = i + 1;
  return copy;
});
var taggedSummary = Tasks.summarize(tagged, TODAY);
var readonlyTagged = Tasks.sectionHtml(taggedSummary, "");
assert.strictEqual(readonlyTagged.indexOf("data-task-id"), -1);
assert.ok(readonlyTagged.indexOf("Show all") > 0);
assert.strictEqual(readonlyTagged.indexOf("<input"), -1);
assert.ok(readonlyTagged.indexOf("Send the packing list") > 0);
assert.ok(readonlyTagged.indexOf("No date yet") > 0);

var live = Tasks.sectionHtml(taggedSummary, "Tasks did not load. <script>", { interactive: true, owner: "Amber" });
assert.ok(live.indexOf("id='huddleTaskForm'") > 0);
assert.ok(live.indexOf("Add a task for Amber<input") > 0);
assert.ok(live.indexOf("name='text'") > 0);
assert.ok(live.indexOf("type='date'") > 0);
assert.ok(live.indexOf("required") > 0);
assert.strictEqual(live.indexOf("type='date' required"), -1);
assert.strictEqual(live.indexOf("name='owner'"), -1);
assert.strictEqual(live.indexOf("<select"), -1);
assert.ok(live.indexOf(">Add task</button>") > 0);
assert.ok(live.indexOf("checked") < 0);
assert.ok(live.indexOf("&lt;script&gt;") > 0);
assert.ok(live.indexOf("Already filed") < 0);
assert.ok(live.indexOf("Finished today") < 0);
assert.ok(live.indexOf("Not on this huddle") > 0);

function card(html, name) {
  var start = html.indexOf("<h3>" + name + "</h3>");
  var end = html.indexOf("</article>", start);
  return html.slice(start, end);
}
var amberCard = card(live, "Amber");
assert.ok(amberCard.indexOf("overdue-count") > 0);
assert.strictEqual(amberCard.indexOf("overdue-count bad"), -1);
assert.ok(amberCard.indexOf("Show all") > 0);
assert.ok(amberCard.indexOf("Send the packing list") > 0);
assert.ok(amberCard.indexOf("overdue-list") < 0);
var annieCard = card(live, "Annie");
assert.ok(annieCard.indexOf("overdue-count bad") > 0);
assert.ok(annieCard.indexOf("Shared quote follow-up") > 0);
assert.ok(annieCard.indexOf("overdue-list") < annieCard.indexOf("Show all"));
assert.ok(annieCard.indexOf("Review the price sheet") > annieCard.indexOf("Show all"));
var richCard = card(live, "Rich");
assert.ok(richCard.indexOf("Review the price sheet") > richCard.indexOf("Show all"));
assert.ok(richCard.indexOf("type='checkbox'") > 0);

var noOwner = Tasks.sectionHtml(summary, "", { interactive: true, owner: "" });
assert.ok(noOwner.indexOf(">Add a task<input") > 0);
assert.strictEqual(noOwner.indexOf("Add a task for"), -1);

var nasty = Tasks.summarize([{ id: 5, text: "<script>", owner: "Amber", due: null, done: false }], TODAY);
var nastyHtml = Tasks.sectionHtml(nasty, "", { interactive: true, owner: "Amber <img>" });
assert.ok(nastyHtml.indexOf("&lt;script&gt;") > 0);
assert.ok(nastyHtml.indexOf("Amber &lt;img&gt;") > 0);
assert.strictEqual(nastyHtml.indexOf("<script>"), -1);
assert.strictEqual(nastyHtml.indexOf("<img"), -1);
assert.ok(nastyHtml.indexOf("data-task-id='5'") > 0);
assert.strictEqual(Tasks.sectionHtml(null, "", { interactive: true, owner: "Amber" }).indexOf("task-grid"), -1);
assert.ok(Tasks.sectionHtml(null, "", { interactive: true, owner: "Amber" }).indexOf("id='huddleTaskForm'") > 0);

var followHtml = Tasks.followupHtml([
  { id: 1, title: "Call Acme", assignee: "Annie", due: "2026-11-01", done: false },
  { id: 2, title: "Email today", assignee: "Annie", due: "2026-11-04", done: false },
  { id: 3, title: "Done already", assignee: "Annie", due: "2026-11-01", done: true }
], "2026-11-04");
assert.ok(followHtml.indexOf("Follow-ups &amp; Tasks") >= 0);
assert.ok(followHtml.indexOf("Annie</a>: 2 follow-ups, 0 overdue tasks, 0 quotes working") >= 0);
assert.ok(followHtml.indexOf("Call Acme") < 0);
assert.ok(followHtml.indexOf("Email today") < 0);
assert.ok(followHtml.indexOf("Done already") < 0);

var quoted = Tasks.attachOpenQuotes(Tasks.summarize([], TODAY), [
  { sales_rep: "Annie", stage: "working_on_quote" },
  { sales_rep: "Annie", stage: "quote_sent" },
  { sales_rep: "Annie", stage: "customer_po" },
  { sales_rep: "Landon", stage: "quote_sent" }
]);
var annieQuotes = quoted.filter(function (row) { return row.name === "Annie"; })[0];
assert.strictEqual(annieQuotes.counts.openQuotes, 2);
var quoteHtml = Tasks.sectionHtml(quoted, "");
assert.ok(quoteHtml.indexOf("0 open · ") >= 0);
assert.ok(quoteHtml.indexOf("0 overdue") >= 0);
assert.ok(quoteHtml.indexOf("0 done · 2 open quotes") >= 0);
assert.ok(quoteHtml.indexOf("1 open quotes") >= 0);

console.log("huddle-tasks tests passed");
