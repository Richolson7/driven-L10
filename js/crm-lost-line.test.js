/* Move one quote line onto a lost deal. No new pipeline stage. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var L = require("./crm-lost-line.js");

var blue = { desc: "Blue film", qty: 10, price: 4, cost: 2, sales_rep: "Landon", line_id: 31, optional: true, included: false };
var red = { desc: "Red film", qty: 4, price: 5, sales_rep: "Rich", line_id: 32 };
var lines = [blue, red];
var source = {
  company_id: 15,
  ship_to_id: 4,
  contact_id: 8,
  sales_rep: "House",
  quote: { number: "Q-2026-0014", rep: "Rich", contact_id: 8, lines: lines }
};

var plan = L.plan(source, 0);
assert.strictEqual(lines.length, 2);
assert.strictEqual(lines[0].line_id, 31);
assert.strictEqual(plan.error, "");
assert.strictEqual(plan.status, "lost");
assert.strictEqual(plan.stage, "working_on_quote");
assert.strictEqual(L.STAGE, "working_on_quote");
assert.strictEqual(plan.reason, "Removed from Q-2026-0014");
assert.strictEqual(plan.company_id, 15);
assert.strictEqual(plan.ship_to_id, 4);
assert.strictEqual(plan.contact_id, 8);
assert.strictEqual(plan.rep, "Rich");
assert.strictEqual(plan.description, "Blue film");
assert.strictEqual(plan.kept.length, 1);
assert.strictEqual(plan.kept[0], red);
assert.strictEqual(plan.moved.desc, "Blue film");
assert.strictEqual(plan.moved.qty, 10);
assert.strictEqual(plan.moved.optional, true);
assert.strictEqual(plan.moved.line_id, undefined);
assert.ok(plan.confirm.indexOf("Removed from Q-2026-0014") >= 0);
assert.ok(plan.confirm.indexOf("No new pipeline stage") >= 0);
assert.ok(plan.sourceNote.indexOf("Removed from Q-2026-0014") >= 0);
assert.ok(L.createdNote(plan.sourceNumber, plan.reason).indexOf("Removed from Q-2026-0014") >= 0);
var sourceNote = L.noteForSource(plan, "Q-2026-0099");
assert.ok(sourceNote.indexOf("Q-2026-0099") >= 0);
assert.ok(sourceNote.indexOf("Blue film") >= 0);
assert.ok(sourceNote.indexOf(plan.reason) >= 0);

var only = L.plan({
  company_id: 2,
  sales_rep: "Landon",
  quote: { number: "44", rep: "House", contact_id: 3, lines: [{ desc: "Corner boards", sales_rep: "Landon", line_id: 9 }] }
}, 0);
assert.strictEqual(only.kept.length, 0);
assert.strictEqual(only.reason, "Removed from Q-44");
assert.strictEqual(only.rep, "Landon");
assert.strictEqual(only.contact_id, 3);
assert.strictEqual(only.moved.line_id, undefined);

assert.strictEqual(L.sameRep({ sales_rep: "House", quote: { rep: "House" } }, { sales_rep: "Landon" }), "Landon");
assert.ok(L.plan(source, 3).error);
assert.ok(L.plan({ quote: { lines: [] } }, 0).error);

var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf("Move to Lost Sale") >= 0);
assert.ok(app.indexOf("q-lose-line") >= 0);
assert.ok(app.indexOf("_status: \"lost\"") >= 0 || app.indexOf("_status: 'lost'") >= 0);
assert.ok(app.indexOf("Move a quote line to a lost sale") >= 0);
assert.ok(app.indexOf("CRMLostLine.plan") >= 0);
assert.ok(app.indexOf("CRMLostLine.createdNote") >= 0);
assert.ok(app.indexOf("CRMLostLine.noteForSource") >= 0);

console.log("crm-lost-line tests ok");
