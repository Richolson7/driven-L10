var assert = require("assert");
var S = require("./switch-save.js");

var one = S.side({ usageK: 120, upm: 10, rate: 20, employees: 2, cost: 0.5, wastePct: 10, parts: 100, repairLabor: 50 });
assert.ok(Math.abs(one.hours - (120000 / 10 / 60)) < 1e-9);
assert.ok(Math.abs(one.labor - 20 * one.hours * 2) < 1e-9);
assert.ok(Math.abs(one.material - 120000 * 0.5 * 1.1) < 1e-9);
assert.strictEqual(one.repair, 150);

var out = S.calc({
  current: { usageK: 120, upm: 10, rate: 20, employees: 2, cost: 0.5, wastePct: 10, parts: 100, repairLabor: 50 },
  proposed: { usageK: 120, upm: 20, rate: 20, employees: 1, cost: 0.4, wastePct: 5, parts: 80, repairLabor: 20 },
  equipCost: 10000, proposedMachines: 1,
  palletsPerYear: 100, filmLbCurrent: 2, filmPriceCurrent: 1, filmLbProposed: 1, filmPriceProposed: 1,
  freightPerPallet: 10, cubeChangePct: 10, eprRate: 0.12
});
assert.ok(out.annualSavings > 0);
assert.ok(out.paybackMonths > 0);
assert.ok(Math.abs(out.threeYearSavings - out.annualSavings * 3) < 1e-9);
assert.ok(Math.abs(out.filmSavings - 100) < 1e-9);
assert.ok(Math.abs(out.freightSavings - 100) < 1e-9);
assert.ok(Math.abs(out.eprSavings - 12) < 1e-9);

var none = S.calc({
  current: { usageK: 10, upm: 10, rate: 10, employees: 1, cost: 1, wastePct: 0, parts: 0, repairLabor: 0 },
  proposed: { usageK: 10, upm: 10, rate: 10, employees: 1, cost: 1, wastePct: 0, parts: 0, repairLabor: 0 },
  equipCost: 5000, proposedMachines: 1
});
assert.strictEqual(none.paybackMonths, null);

console.log("switch and save tests passed");
