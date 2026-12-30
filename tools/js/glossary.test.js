var assert = require("assert");
var G = require("./glossary.js");

assert.ok(G.find("MSI"));
assert.ok(G.find("mil"));
assert.ok(G.find("gusset"));
assert.ok(G.find("ECT"));
assert.ok(G.find("impression"));
assert.ok(G.find("Wicketed bags"));
assert.ok(G.find("wicketed"));
assert.ok(G.find("PCR"));
assert.ok(G.find("EVOH"));
assert.ok(G.search("perf").length >= 2);
assert.ok(G.sorted()[0].term.localeCompare(G.sorted()[1].term) <= 0);
assert.ok(G.terms.every(function (item) { return item.def.length < 180; }));

console.log("glossary tests passed");
