/* Pack my pallet planner. Estimates only. No costs or vendor data. */
(function (root, factory) {
  var api = factory(root.PalletLoad, root.PackagingMath);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PackPallet = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (PalletLoad, MathLib) {
  "use strict";

  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }

  var BOARDS = [
    { flute: "B", ect: 32, caliperIn: 0.125, label: "32 ECT B-flute" },
    { flute: "C", ect: 32, caliperIn: 0.156, label: "32 ECT C-flute" },
    { flute: "C", ect: 44, caliperIn: 0.156, label: "44 ECT C-flute" },
    { flute: "C", ect: 48, caliperIn: 0.170, label: "48 ECT C-flute" },
    { flute: "BC", ect: 48, caliperIn: 0.280, label: "48 ECT double wall" },
    { flute: "BC", ect: 51, caliperIn: 0.280, label: "51 ECT double wall" }
  ];

  function arrange(units) {
    var best = { nx: units, ny: 1, nz: 1 };
    for (var nx = 1; nx <= units; nx++) {
      if (units % nx) continue;
      var rest = units / nx;
      for (var ny = 1; ny <= rest; ny++) {
        if (rest % ny) continue;
        var nz = rest / ny;
        var span = Math.max(nx, ny, nz) - Math.min(nx, ny, nz);
        var bestSpan = Math.max(best.nx, best.ny, best.nz) - Math.min(best.nx, best.ny, best.nz);
        if (span < bestSpan) best = { nx: nx, ny: ny, nz: nz };
      }
    }
    return best;
  }

  function suggestUnits(productWt) {
    var options = [24, 12, 8, 6, 4, 2, 1];
    for (var i = 0; i < options.length; i++) {
      if (options[i] * productWt <= 40) return options[i];
    }
    return 1;
  }

  function mckeeLb(ect, caliperIn, perimeterIn) {
    return 5.87 * ect * Math.sqrt(caliperIn * perimeterIn);
  }

  function plan(input) {
    var productL = num(input.productL);
    var productW = num(input.productW);
    var productH = num(input.productH);
    var productWt = num(input.productWt);
    var fragile = !!input.fragile;
    var units = input.suggestUnits ? suggestUnits(productWt) : Math.max(1, Math.round(num(input.unitsPerCase) || 1));
    var clear = fragile ? 0.5 : 0.25;
    var grid = arrange(units);
    var insideL = grid.nx * productL + 2 * clear;
    var insideW = grid.ny * productW + 2 * clear;
    var insideD = grid.nz * productH + 2 * clear;
    var caseWt = units * productWt;
    var blank = MathLib && MathLib.rscBlank
      ? MathLib.rscBlank({ lengthIn: insideL, widthIn: insideW, depthIn: insideD, glueIn: 1.5 })
      : null;
    var ratings = PalletLoad.defaultRatings(input.palletKind || "gma-stringer");
    var palletL = num(input.palletL) || 48;
    var palletW = num(input.palletW) || 40;
    var load = PalletLoad.build({
      palletL: palletL,
      palletW: palletW,
      palletH: ratings.heightIn,
      palletWeightLb: ratings.weightLb,
      caseL: insideL,
      caseW: insideW,
      caseH: insideD,
      caseWeightLb: caseWt,
      maxHeight: num(input.maxHeight) || 60,
      maxWeightLb: num(input.maxWeight) || 2000,
      overhangIn: 0,
      allowRotate: true,
      allowSide: false,
      staticLb: ratings.staticLb,
      dynamicLb: ratings.dynamicLb,
      rackingLb: ratings.rackingLb
    });
    var layers = load ? load.layers : 0;
    var stackLoad = Math.max(0, layers - 1) * caseWt;
    var humidity = 1.4;
    var time = 1.5;
    var safety = humidity * time;
    var required = stackLoad * safety * (fragile ? 1.25 : 1);
    var perimeter = 2 * (insideL + insideW);
    var board = BOARDS[BOARDS.length - 1];
    var bct = 0;
    for (var i = 0; i < BOARDS.length; i++) {
      var strength = mckeeLb(BOARDS[i].ect, BOARDS[i].caliperIn, perimeter);
      if (strength >= required || i === BOARDS.length - 1) {
        board = BOARDS[i];
        bct = strength;
        break;
      }
    }
    var columnCount = Math.floor(palletL / insideL) * Math.floor(palletW / insideW);
    var rotated = Math.floor(palletL / insideW) * Math.floor(palletW / insideL);
    columnCount = Math.max(columnCount, rotated);
    var gross = load ? load.grossWeightLb : ratings.weightLb;
    var height = load ? load.overallHeight : ratings.heightIn;
    var machine = input.shipMethod === "ltl" || input.shipMethod === "machine";
    var gauge = machine ? 80 : 80;
    var wraps = Math.max(8, Math.ceil(height / 6) + 4);
    var perimeterFt = 2 * (palletL + palletW) / 12;
    var filmFt = wraps * perimeterFt;
    var prestretch = machine ? 2.0 : 0;
    var boughtFt = machine ? filmFt / (1 + prestretch) : filmFt;
    var filmWidthIn = 20;
    var filmLb = boughtFt * 12 * filmWidthIn * (gauge / 100 / 1000) * 0.92 * 0.036127;
    var lightGauge = 47;
    var lightBought = filmFt / 3;
    var lightFilmLb = lightBought * 12 * filmWidthIn * (lightGauge / 100 / 1000) * 0.92 * 0.036127;
    var blankSqFt = blank ? blank.sqFt : 0;
    var cases = load ? load.totalCases : 0;
    var boardLbPerSqFt = board.flute === "BC" ? 0.18 : 0.11;
    var corrugatedLb = blankSqFt * cases * boardLbPerSqFt;
    var oversizedSqFt = blank ? MathLib.rscBlank({
      lengthIn: insideL + 1, widthIn: insideW + 1, depthIn: insideD + 1, glueIn: 1.5
    }).sqFt : blankSqFt;
    var oversizedLb = oversizedSqFt * cases * boardLbPerSqFt;
    var plasticCut = filmLb > 0 ? (filmLb - lightFilmLb) / filmLb * 100 : 0;
    return {
      unitsPerCase: units,
      suggested: !!input.suggestUnits,
      clearanceIn: clear,
      insideL: insideL,
      insideW: insideW,
      insideD: insideD,
      caseWeightLb: caseWt,
      blank: blank,
      board: board,
      bctLb: bct,
      requiredLb: required,
      stackLoadLb: stackLoad,
      safety: { humidity: humidity, time: time, combined: safety },
      load: load,
      columnCount: columnCount,
      film: {
        method: machine ? "machine with pre-stretch" : "hand wrap",
        gauge: gauge,
        wraps: wraps,
        filmLb: filmLb,
        lightGauge: lightGauge,
        lightFilmLb: lightFilmLb
      },
      securement: {
        cornerBoards: true,
        topSheet: input.shipMethod !== "parcel",
        slipSheet: input.palletKind === "slip",
        strap: gross >= 1500 || fragile
      },
      sustainability: {
        corrugatedLb: corrugatedLb,
        filmLb: filmLb,
        cubePct: load ? load.cubePct : 0,
        oversizedCorrugatedLb: oversizedLb,
        lightFilmLb: lightFilmLb,
        plasticReductionPct: plasticCut
      },
      grossLb: gross
    };
  }

  return { plan: plan, mckeeLb: mckeeLb, suggestUnits: suggestUnits };
});
