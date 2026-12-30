var assert = require("assert");
var E = require("./epr-fees.js");

assert.strictEqual(E.publishedRate("OR", "corrugated").rate, 0.02);
assert.strictEqual(E.publishedRate("OR", "stretch").rate, 0.12);
assert.strictEqual(E.publishedRate("CO", "bags").rate, 0.62);
assert.strictEqual(E.publishedRate("WA", "film").rate, 0.025);
assert.strictEqual(E.publishedRate("CA", "corrugated").rate, 0.03);
assert.ok(Math.abs(E.publishedRate("CA", "bags", true).rate - 0.53) < 1e-9);
assert.strictEqual(E.publishedRate("ME", "corrugated"), null);

var out = E.estimate({ states: ["OR", "ME"], pounds: { corrugated: 1000, stretch: 100 } });
assert.ok(out.lines.some(function (line) { return line.unpublished && line.state.id === "ME"; }));
assert.ok(Math.abs(out.total - (1000 * 0.02 + 100 * 0.12)) < 1e-9);

var edited = E.estimate({ states: ["OR"], pounds: { corrugated: 100 }, overrides: { "OR:corrugated": "0.10" } });
assert.ok(Math.abs(edited.total - 10) < 1e-9);

console.log("epr fee tests passed");
