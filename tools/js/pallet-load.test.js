var assert = require("assert");
var P = require("./pallet-load.js");

var ratings = P.defaultRatings("gma-stringer");
assert.strictEqual(ratings.staticLb, 4600);
assert.strictEqual(ratings.dynamicLb, 2500);
assert.strictEqual(ratings.rackingLb, 1500);

var result = P.build({
  palletL: 48, palletW: 40, palletH: 5.5, palletWeightLb: 40,
  caseL: 12, caseW: 10, caseH: 8, caseWeightLb: 5,
  maxHeight: 60, maxWeightLb: 2000, overhangIn: 0,
  allowRotate: true, allowSide: false,
  staticLb: 4600, dynamicLb: 2500, rackingLb: 1500
});
assert.ok(result);
assert.ok(result.pattern.count >= 12);
assert.ok(result.layers >= 1);
assert.strictEqual(result.totalCases, result.pattern.count * result.layers);
assert.ok(result.grossWeightLb > 40);
assert.ok(P.svgTop(result).indexOf("<svg") === 0);
assert.ok(P.svgSide(result).indexOf("<svg") === 0);

var heavy = P.build({
  palletL: 48, palletW: 40, palletH: 5.5, palletWeightLb: 40,
  caseL: 12, caseW: 10, caseH: 8, caseWeightLb: 80,
  maxHeight: 60, maxWeightLb: 4000, overhangIn: 0,
  allowRotate: true, allowSide: false,
  staticLb: 4600, dynamicLb: 2500, rackingLb: 1500
});
assert.ok(heavy.ratings.warnings.length > 0);

var none = P.build({
  palletL: 48, palletW: 40, palletH: 5.5, palletWeightLb: 40,
  caseL: 60, caseW: 50, caseH: 8, caseWeightLb: 5,
  maxHeight: 60, maxWeightLb: 2000, overhangIn: 0,
  allowRotate: true, allowSide: false,
  staticLb: 4600, dynamicLb: 2500, rackingLb: 1500
});
assert.strictEqual(none.totalCases, 0);
assert.ok(none.ratings.warnings.length > 0);
assert.strictEqual(none.ratings.dynamicPass, false);

var floorStatic = P.build({
  palletL: 48, palletW: 40, palletH: 5.5, palletWeightLb: 40,
  caseL: 12, caseW: 10, caseH: 8, caseWeightLb: 5,
  maxHeight: 60, maxWeightLb: 2000, overhangIn: 0,
  allowRotate: true, allowSide: false,
  staticLb: 500, dynamicLb: 2500, rackingLb: 1500
});
assert.ok(floorStatic.ratings.warnings.some(function (w) { return /static/.test(w); }));

console.log("pallet-load tests passed");
