/* Quote rep and deal rep stay aligned for commission. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
global.window = global;
require("./crm-quote.js");
var Q = global.CRMQuote;

assert.strictEqual(Q.quoteRepOnLoad("House", "Rich"), "Rich");
assert.strictEqual(Q.quoteRepOnLoad("House", "Landon"), "Landon");
assert.strictEqual(Q.quoteRepOnLoad("House", ""), "House");
assert.strictEqual(Q.quoteRepOnLoad("House", null), "House");
assert.strictEqual(Q.quoteRepOnLoad("", "Rich"), "Rich");

assert.strictEqual(Q.keepQuoteRep("House", "Rich"), "Rich");
assert.strictEqual(Q.keepQuoteRep("Landon", "Rich"), "Landon");
assert.strictEqual(Q.keepQuoteRep("", "Rich"), "Rich");
assert.strictEqual(Q.keepQuoteRep("House", "House"), "House");

assert.strictEqual(Q.defaultQuoteRep("", "Landon"), "Landon");
assert.strictEqual(Q.defaultQuoteRep("Annie", "Landon"), "Annie");
assert.strictEqual(Q.defaultQuoteRep("  ", "Rich"), "Rich");
assert.strictEqual(Q.defaultQuoteRep(null, "Rich"), "Rich");

var head = Q.dealPatch({ lines: [{ sales_rep: "House" }, { sales_rep: "House" }] }, { part: "head", key: "rep", value: "Rich" });
assert.strictEqual(head.sales_rep, "Rich");

var line0 = Q.dealPatch({ lines: [{ sales_rep: "Rich" }] }, { part: "line", index: 0, key: "sales_rep", value: "Landon" });
assert.strictEqual(line0.sales_rep, "Landon");

var line2 = Q.dealPatch({ lines: [{}, {}, { sales_rep: "Rich" }] }, { part: "line", index: 2, key: "sales_rep", value: "Landon" });
assert.strictEqual(line2.sales_rep, "Landon");

var other = Q.dealPatch({ lines: [{ price: 1 }, { price: 2 }] }, { part: "line", index: 2, key: "price", value: 9 });
assert.strictEqual(other.sales_rep, undefined);
assert.strictEqual(other.price_per_unit, undefined);

var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.strictEqual(app.indexOf("(co(companyId) || {}).owner || meName()"), -1);
assert.ok(app.indexOf("sales_rep: meName()") >= 0);
assert.ok(app.indexOf("Q.defaultQuoteRep") >= 0);
assert.ok(app.indexOf("Q.quoteRepOnLoad") >= 0);
assert.ok(app.indexOf("Q.keepQuoteRep") >= 0);
assert.ok(app.indexOf('if (key === "sales_rep") d.quote.rep = line.sales_rep || "";') >= 0);
assert.ok(app.indexOf('["House", "Brady"]') < 0);
assert.ok(app.indexOf('n !== "Brady"') >= 0);
assert.ok(app.indexOf("function repChoices") >= 0);
assert.ok(app.indexOf("House and Brady") < 0);

console.log("crm-rep tests ok");
