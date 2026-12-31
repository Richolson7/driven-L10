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

var printed = M.priceBreakout({ weightLb: 0.1, lengthFt: 2, areaSqIn: 200, impressions: 4 }, "each", 0.20, 1000);
assert.ok(Math.abs(printed.perImpression - 0.05) < 1e-9);
assert.ok(Math.abs(printed.perM - 200) < 1e-9);
var fromImp = M.priceBreakout({ impressions: 4 }, "impression", 0.05, 1000);
assert.ok(Math.abs(fromImp.perEach - 0.20) < 1e-9);
assert.ok(Math.abs(fromImp.perM - 200) < 1e-9);

var len = M.convertLength(12, "in");
assert.ok(Math.abs(len.mm - 304.8) < 1e-9);
assert.ok(Math.abs(len.cm - 30.48) < 1e-9);
assert.ok(Math.abs(len.ft - 1) < 1e-9);
assert.ok(Math.abs(len.yd - 12 / 36) < 1e-9);
assert.ok(Math.abs(M.convertLength(1, "m").in - 39.37007874015748) < 1e-6);

var wt = M.convertWeight(1, "lb");
assert.ok(Math.abs(wt.oz - 16) < 1e-9);
assert.ok(Math.abs(wt.kg - 0.45359237) < 1e-8);
assert.ok(Math.abs(M.convertWeight(1000, "g").lb - 2.2046226218487757) < 1e-9);

var roll = M.rollFromDiameter({ odIn: 10, coreIn: 3, gauge: 1, gaugeUnit: "mil", widthIn: 12, densityGcc: 0.92 });
var expectFt = ((Math.PI / 4) * (100 - 9) / 0.001) / 12;
assert.ok(Math.abs(roll.feet - expectFt) < 1e-6);
assert.ok(roll.weightLb > 0);
var back = M.rollOdFromFeet({ feet: roll.feet, coreIn: 3, gauge: 1, gaugeUnit: "mil" });
assert.ok(Math.abs(back.odIn - 10) < 1e-6);

var counts = M.casePalletCounts({ unitsPerCase: 24, casesPerPallet: 40 });
assert.strictEqual(counts.unitsPerPallet, 960);
assert.ok(Math.abs(counts.palletsPerThousand - 1000 / 960) < 1e-9);
var priced = M.casePalletPrice({ unitsPerCase: 24, casesPerPallet: 40, price: 120, unit: "thousand" });
assert.ok(Math.abs(priced.perCase - 2.88) < 1e-9);
assert.ok(Math.abs(priced.perPallet - 115.2) < 1e-9);
var fromCase = M.casePalletPrice({ unitsPerCase: 24, casesPerPallet: 40, price: 2.88, unit: "case" });
assert.ok(Math.abs(fromCase.perThousand - 120) < 1e-9);

assert.ok(Math.abs(M.parseInch("1 1/2") - 1.5) < 1e-9);
assert.ok(Math.abs(M.parseInch("3/8") - 0.375) < 1e-9);
assert.strictEqual(M.inchToFraction(1.5, 16).fraction, "1 1/2");
assert.strictEqual(M.inchToFraction(0.375, 16).fraction, "3/8");

console.log("packaging-math tests passed");
