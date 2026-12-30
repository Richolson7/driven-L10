var assert = require("assert");
var M = require("./packaging-math.js");

var area = M.areaFromSqIn(144000);
assert.strictEqual(area.msi, 144);
assert.strictEqual(area.sqFt, 1000);
assert.strictEqual(area.msf, 1);
assert.ok(Math.abs(M.areaToSqIn(1, "msi") - 1000) < 1e-9);
assert.ok(Math.abs(M.areaToSqIn(1, "sqft") - 144) < 1e-9);

assert.ok(Math.abs(M.milFrom(80, "gauge") - 0.8) < 1e-9);
assert.ok(Math.abs(M.milFrom(25.4, "micron") - 1) < 1e-9);

var y = M.filmYield({ gauge: 1, gaugeUnit: "mil", densityGcc: 0.92 });
assert.ok(y.sqInPerLb > 25000 && y.sqInPerLb < 35000);

var bag = M.bagMetrics({ widthIn: 12, lengthIn: 15, gussetIn: 0, mil: 2, densityGcc: 0.92 });
assert.strictEqual(bag.areaSqIn, 360);
assert.ok(bag.weightLb > 0);

var box = M.boxFromProduct({ productL: 10, productW: 6, productD: 3, clearanceIn: 0.25, glueIn: 1.5, weightLb: 8, stacking: "stack" });
assert.strictEqual(box.insideL, 10.5);
assert.strictEqual(box.insideW, 6.5);
assert.strictEqual(box.insideD, 3.5);
assert.ok(box.blank.sqFt > 0);
assert.ok(box.blank.msi > 0);
assert.ok(box.ect.ect);

var price = M.priceBreakout({ weightLb: 0.1, lengthFt: 2, areaSqIn: 200 }, "lb", 1.5, 1000);
assert.ok(Math.abs(price.perEach - 0.15) < 1e-9);
assert.ok(Math.abs(price.perM - 150) < 1e-9);

console.log("packaging-math tests passed");
