/* Switch & Save ROI. Public estimate. No Driven cost or margin. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SwitchSave = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }

  function side(input) {
    var usage = num(input.usageK);
    var upm = num(input.upm);
    var hours = upm > 0 ? usage * 1000 / upm / 60 : 0;
    var labor = num(input.rate) * hours * num(input.employees);
    var material = usage * 1000 * num(input.cost) * (1 + num(input.wastePct) / 100);
    var repair = num(input.parts) + num(input.repairLabor);
    return { hours: hours, labor: labor, material: material, repair: repair, total: labor + material + repair };
  }

  function calc(input) {
    var current = side(input.current || {});
    var proposed = side(input.proposed || {});
    var processSavings = current.total - proposed.total;
    var pallets = num(input.palletsPerYear);
    var filmCurrent = pallets * num(input.filmLbCurrent) * num(input.filmPriceCurrent);
    var filmProposed = pallets * num(input.filmLbProposed) * num(input.filmPriceProposed);
    var filmSavings = filmCurrent - filmProposed;
    var cube = num(input.cubeChangePct) / 100;
    var freightSavings = pallets * num(input.freightPerPallet) * cube;
    var eprRate = num(input.eprRate);
    var eprCurrent = pallets * num(input.filmLbCurrent) * eprRate;
    var eprProposed = pallets * num(input.filmLbProposed) * eprRate;
    var eprSavings = eprCurrent - eprProposed;
    var annual = processSavings + filmSavings + freightSavings + eprSavings;
    var invest = num(input.equipCost) * num(input.proposedMachines);
    var payback = annual > 0 ? invest / (annual / 12) : null;
    var roi = invest > 0 ? annual / invest * 100 : null;
    return {
      current: current,
      proposed: proposed,
      processSavings: processSavings,
      filmSavings: filmSavings,
      freightSavings: freightSavings,
      eprSavings: eprSavings,
      annualSavings: annual,
      investment: invest,
      paybackMonths: payback,
      roiPct: roi,
      threeYearSavings: annual * 3,
      threeYearNet: annual * 3 - invest
    };
  }

  return { side: side, calc: calc };
});
