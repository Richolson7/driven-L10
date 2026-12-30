var assert = require("assert");
var T = require("./truck-load.js");

assert.strictEqual(T.TRUCK.lengthIn, 284);
assert.strictEqual(T.TRUCK.widthIn, 98);
assert.strictEqual(T.TRUCK.heightIn, 89);
assert.strictEqual(T.TRUCK.payloadLb, 12000);

var fit = T.bestFit(284, 98, 48, 40);
assert.ok(fit.count >= 10);

var cap = T.capacityFor({ l: 48, w: 40, h: 50, stackable: true }, T.TRUCK);
assert.strictEqual(cap.stack, 1);
assert.ok(cap.floorFit >= 10);
assert.strictEqual(cap.stackedFit, cap.floorFit);

var stacked = T.capacityFor({ l: 48, w: 40, h: 40, stackable: true }, T.TRUCK);
assert.strictEqual(stacked.stack, 2);

var noStack = T.capacityFor({ l: 48, w: 40, h: 40, stackable: false }, T.TRUCK);
assert.strictEqual(noStack.stack, 1);

var load = T.build([{ type: "GMA", l: 48, w: 40, h: 50, qty: 8, wt: 800, stackable: true }]);
assert.strictEqual(load.totalPallets, 8);
assert.ok(load.floorUtil > 0 && load.floorUtil <= 1);
assert.ok(load.askedWt === 6400);
assert.ok(load.warnings.length === 0);

var heavy = T.build([{ type: "GMA", l: 48, w: 40, h: 50, qty: 10, wt: 1500, stackable: false }]);
assert.ok(heavy.warnings.some(function (w) { return /payload/.test(w); }));

var tall = T.build([{ type: "Tall", l: 48, w: 40, h: 96, qty: 1, wt: 500, stackable: false }]);
assert.ok(tall.warnings.some(function (w) { return /height/.test(w); }));

console.log("truck-load tests passed");
