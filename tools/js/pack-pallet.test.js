var assert = require("assert");
global.PalletLoad = require("./pallet-load.js");
global.PackagingMath = require("./packaging-math.js");
var P = require("./pack-pallet.js");

assert.ok(P.mckeeLb(32, 0.156, 40) > 100);
assert.strictEqual(P.suggestUnits(1.2), 24);

var plan = P.plan({
  productL: 6, productW: 4, productH: 3, productWt: 1.2,
  unitsPerCase: 12, fragile: false, palletKind: "gma-stringer",
  palletL: 48, palletW: 40, maxHeight: 60, maxWeight: 2000, shipMethod: "hand"
});
assert.ok(plan.insideL > 6);
assert.ok(plan.load && plan.load.totalCases > 0);
assert.ok(plan.board.ect >= 32);
assert.ok(plan.film.filmLb > 0);
assert.ok(plan.sustainability.plasticReductionPct > 0);
assert.ok(plan.sustainability.corrugatedLb > 0);

console.log("pack pallet tests passed");
