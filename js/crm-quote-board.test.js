var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Board = require("./crm-quote-board.js");

assert.strictEqual(Board.businessHours("2026-12-28T15:00:00Z", "2026-12-28T18:00:00Z"), 3);
assert.strictEqual(Board.ageFlag(3.9).key, "ok");
assert.strictEqual(Board.ageFlag(4).label, "4h");
assert.strictEqual(Board.ageFlag(24).label, "1d");
assert.strictEqual(Board.ageFlag(48).label, "2d");

assert.strictEqual(Board.isOpenQuote({ stage: "working_on_quote", status: "open" }), true);
assert.strictEqual(Board.isOpenQuote({ stage: "quote_sent", status: "open", quote: { archived: true } }), false);
assert.strictEqual(Board.isOpenQuote({ stage: "customer_po", status: "open" }), false);
assert.strictEqual(Board.boardStage({ stage: "quote_sent" }), "sent");
assert.strictEqual(Board.boardStage({ stage: "working_on_quote", quote: { board_stage: "vendor_price" } }), "vendor_price");
assert.strictEqual(Board.ownerOf({ sales_rep: "House", quote: { rep: "Annie" } }), "Annie");

assert.strictEqual(Board.lineUnlisted({ desc: "red splicing tape", product_id: null }), true);
assert.strictEqual(Board.lineUnlisted({ desc: "Stretch wrap", product_id: 9 }), false);
assert.strictEqual(Board.canAddToList({ desc: "red splicing tape", spec: "2 in red", vendor_id: 4, cost: 1.25 }), true);
assert.strictEqual(Board.canAddToList({ desc: "red splicing tape", vendor_id: 4, cost: 1.25 }), true);
assert.strictEqual(Board.canAddToList({ desc: "red splicing tape", vendor_id: 4 }), false);

var html = Board.boardHtml({
  companies: [{ id: 1, name: "Kempf Paper" }, { id: 8, name: "Tape Vendor" }],
  deals: [{
    id: 71,
    company_id: 1,
    stage: "working_on_quote",
    status: "open",
    sales_rep: "Annie",
    created_at: "2026-12-29T15:00:00Z",
    quote: {
      number: "Q-2026-0071",
      rep: "Annie",
      board_stage: "requested",
      created_at: "2026-12-29T15:00:00Z",
      lines: [{ desc: "red splicing tape", new_product: true, vendor_id: 8, cost: null }]
    }
  }]
}, "2026-12-29T20:00:00Z");

assert.ok(html.indexOf("Kempf Paper") >= 0);
assert.ok(html.indexOf("red splicing tape") >= 0);
assert.ok(html.indexOf("Annie") >= 0);
assert.ok(html.indexOf("Tape Vendor") >= 0);
assert.ok(html.indexOf("Requested") >= 0);
assert.ok(html.indexOf(Board.FLAG_TEXT) >= 0);
assert.ok(html.indexOf("4h") >= 0);

var home = Board.homeHtml({
  companies: [{ id: 1, name: "Kempf Paper" }],
  tasks: [{ deal_id: 71, company_id: 1, due: "2026-12-30", done: false }],
  deals: [
    {
      id: 71, company_id: 1, stage: "working_on_quote", status: "open", sales_rep: "Annie",
      created_at: "2026-12-20T15:00:00Z",
      quote: { date: "2026-12-20", rep: "Annie", board_stage: "working", created_at: "2026-12-20T15:00:00Z", lines: [{ desc: "red splicing tape", new_product: true }] }
    },
    {
      id: 72, company_id: 1, stage: "quote_sent", status: "open", sales_rep: "Landon",
      created_at: "2026-12-29T18:00:00Z",
      quote: { date: "2026-12-29", rep: "Landon", board_stage: "sent", created_at: "2026-12-29T18:00:00Z", lines: [{ desc: "Stretch wrap", product_id: 4 }] }
    }
  ]
}, "2026-12-29T20:00:00Z");
assert.ok(home.indexOf("Open Quotes Today") >= 0);
assert.ok(home.indexOf("Kempf Paper") >= 0);
assert.ok(home.indexOf("red splicing tape") >= 0);
assert.ok(home.indexOf(Board.FLAG_TEXT) >= 0);
assert.ok(home.indexOf("2026-12-30") >= 0);
assert.ok(home.indexOf("oq-overdue") >= 0);
assert.ok(home.indexOf("data-act='open-quote'") >= 0);
assert.ok(home.indexOf("Annie") < home.indexOf("Landon"));
assert.strictEqual(Board.homeHtml({ deals: [], companies: [], tasks: [] }).indexOf("No open quotes") >= 0, true);
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf('view: "open-quotes"') >= 0);
var crmHome = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
assert.ok(crmHome.indexOf('data-view="open-quotes"') >= 0);

var crm = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
var pipelineAt = crm.indexOf('data-view="pipeline"');
var boardAt = crm.indexOf('data-view="quote-board"');
var companiesAt = crm.indexOf('data-view="companies"');
assert.ok(boardAt > pipelineAt && boardAt < companiesAt, "Quote Board should sit next to Pipeline");
assert.ok(crm.indexOf("js/crm-quote-board.js") >= 0);
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf("Add new product") >= 0);
assert.ok(app.indexOf("Add to product list") >= 0);
assert.ok(app.indexOf(Board.FLAG_TEXT) >= 0);

console.log("crm-quote-board tests passed");
