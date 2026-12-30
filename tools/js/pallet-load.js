/* Public pallet load builder. Layout, layers, weight, and schematics
   follow the staff calculator. No lumber cost, sell price, or vendor data. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PalletLoad = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var EPS = 1e-6;
  var TRAILER = { lengthIn: 636, widthIn: 102, heightIn: 110 };

  function num(value) {
    var n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function orientations(input) {
    var e = num(input.caseL);
    var r = num(input.caseW);
    var a = num(input.caseH);
    var list = input.allowSide
      ? [
          { x: e, y: r, z: a },
          { x: r, y: e, z: a },
          { x: e, y: a, z: r },
          { x: a, y: e, z: r },
          { x: r, y: a, z: e },
          { x: a, y: r, z: e }
        ]
      : input.allowRotate
        ? [{ x: e, y: r, z: a }, { x: r, y: e, z: a }]
        : [{ x: e, y: r, z: a }];
    var seen = {};
    return list.filter(function (c) {
      if (c.x <= EPS || c.y <= EPS || c.z <= EPS) return false;
      var key = c.x + "|" + c.y + "|" + c.z;
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function fitCount(deckL, deckW, boxL, boxW) {
    if (boxL <= EPS || boxW <= EPS || deckL < boxL - EPS || deckW < boxW - EPS) {
      return { nx: 0, ny: 0 };
    }
    return { nx: Math.floor((deckL + EPS) / boxL), ny: Math.floor((deckW + EPS) / boxW) };
  }

  function grid(x0, y0, nx, ny, boxL, boxW) {
    var out = [];
    for (var i = 0; i < nx; i++) {
      for (var j = 0; j < ny; j++) {
        out.push({ x: x0 + i * boxL, y: y0 + j * boxW, l: boxL, w: boxW });
      }
    }
    return out;
  }

  function center(placements, deckL, deckW) {
    if (!placements.length) return placements;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    placements.forEach(function (p) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + p.l);
      maxY = Math.max(maxY, p.y + p.w);
    });
    var dx = (deckL - (maxX - minX)) / 2 - minX;
    var dy = (deckW - (maxY - minY)) / 2 - minY;
    return placements.map(function (p) {
      return { x: p.x + dx, y: p.y + dy, l: p.l, w: p.w };
    });
  }

  function footprint(placements) {
    return placements.reduce(function (sum, p) { return sum + p.l * p.w; }, 0);
  }

  function pattern(kind, placements, vertical) {
    return { kind: kind, placements: placements, count: placements.length, vertical: vertical, footprintSqIn: footprint(placements) };
  }

  function pinwheelCells(boxL, boxW) {
    if (Math.abs(boxL - boxW) < EPS) return [];
    return [
      { x: 0, y: 0, l: boxL, w: boxW },
      { x: boxL, y: 0, l: boxW, w: boxL },
      { x: boxW, y: boxL, l: boxL, w: boxW },
      { x: 0, y: boxW, l: boxW, w: boxL }
    ];
  }

  function candidatePatterns(deckL, deckW, orients) {
    var out = [];
    orients.forEach(function (o) {
      var fit = fitCount(deckL, deckW, o.x, o.y);
      out.push(pattern("column", grid(0, 0, fit.nx, fit.ny, o.x, o.y), o.z));
      var cell = o.x + o.y;
      var pin = fitCount(deckL, deckW, cell, cell);
      var cells = pinwheelCells(o.x, o.y);
      if (cells.length && pin.nx && pin.ny) {
        var placed = [];
        for (var m = 0; m < pin.nx; m++) {
          for (var p = 0; p < pin.ny; p++) {
            cells.forEach(function (d) {
              placed.push({ x: m * cell + d.x, y: p * cell + d.y, l: d.l, w: d.w });
            });
          }
        }
        out.push(pattern("pinwheel", placed, o.z));
      }
    });
    orients.forEach(function (a) {
      orients.forEach(function (b) {
        if (Math.abs(a.z - b.z) > EPS) return;
        var cols = Math.floor((deckL + EPS) / a.x);
        for (var c = 1; c < cols; c++) {
          var left = c * a.x;
          var fitA = fitCount(left, deckW, a.x, a.y);
          var fitB = fitCount(deckL - left, deckW, b.x, b.y);
          if (!fitA.nx || !fitA.ny || !fitB.nx || !fitB.ny || fitA.nx !== c) continue;
          var mixed = grid(0, 0, fitA.nx, fitA.ny, a.x, a.y).concat(grid(left, 0, fitB.nx, fitB.ny, b.x, b.y));
          out.push(pattern(a.x === b.x && a.y === b.y ? "column" : "mixed", mixed, a.z));
        }
        var rows = Math.floor((deckW + EPS) / a.y);
        for (var r = 1; r < rows; r++) {
          var top = r * a.y;
          var fitC = fitCount(deckL, top, a.x, a.y);
          var fitD = fitCount(deckL, deckW - top, b.x, b.y);
          if (!fitC.nx || !fitC.ny || !fitD.nx || !fitD.ny || fitC.ny !== r) continue;
          var mixed2 = grid(0, 0, fitC.nx, fitC.ny, a.x, a.y).concat(grid(0, top, fitD.nx, fitD.ny, b.x, b.y));
          out.push(pattern(a.x === b.x && a.y === b.y ? "column" : "mixed", mixed2, a.z));
        }
      });
    });
    return out.filter(function (p) { return p.count > 0; });
  }

  function layerLimit(count, vertical, input) {
    var usableH = num(input.maxHeight) - num(input.palletH);
    var byHeight = vertical > EPS ? Math.floor((usableH + EPS) / vertical) : 0;
    var netRoom = num(input.maxWeightLb) - num(input.palletWeightLb);
    var layerWt = count * num(input.caseWeightLb);
    var byWeight = num(input.caseWeightLb) <= EPS ? Infinity : Math.floor((netRoom + EPS) / layerWt);
    var layers = Math.max(0, Math.min(byHeight, byWeight));
    var limitedBy = "height and weight";
    if (byHeight <= byWeight) limitedBy = "height";
    else limitedBy = "weight";
    if (!Number.isFinite(byWeight)) limitedBy = "height";
    return { layers: layers, limitedBy: limitedBy };
  }

  function samePattern(a, b) {
    if (a.count !== b.count) return false;
    var key = function (p) {
      return p.placements.map(function (o) { return o.l + "x" + o.w; }).sort().join(",");
    };
    return key(a) === key(b);
  }

  function trailerFit(palletL, palletW, loadH) {
    var best = { along: palletL, across: palletW, single: 0 };
    [{ along: palletL, across: palletW }, { along: palletW, across: palletL }].forEach(function (s) {
      var n = Math.floor((TRAILER.lengthIn + EPS) / s.along) * Math.floor((TRAILER.widthIn + EPS) / s.across);
      if (n > best.single) best = { along: s.along, across: s.across, single: n };
    });
    var canDouble = loadH > 0 && loadH * 2 <= TRAILER.heightIn + EPS;
    return {
      trailerL: TRAILER.lengthIn,
      trailerW: TRAILER.widthIn,
      trailerH: TRAILER.heightIn,
      single: best.single,
      stacked: canDouble ? best.single * 2 : best.single,
      canDouble: canDouble
    };
  }

  function defaultRatings(kind) {
    if (kind === "block") {
      return { kind: "block", weightLb: 55, heightIn: 5.5, staticLb: 6000, dynamicLb: 3000, rackingLb: 2800, note: "Typical new 48×40 wood block pallet. Ratings are industry-typical, not a test certificate." };
    }
    if (kind === "plastic") {
      return { kind: "plastic", weightLb: 48, heightIn: 6, staticLb: 8000, dynamicLb: 3000, rackingLb: 2200, note: "Typical reusable 48×40 plastic pallet. Ratings are industry-typical, not a test certificate." };
    }
    return { kind: "gma-stringer", weightLb: 40, heightIn: 5.5, staticLb: 4600, dynamicLb: 2500, rackingLb: 1500, note: "Typical new GMA 48×40 stringer pallet. Ratings are industry-typical, not a test certificate." };
  }

  function loadCheck(input) {
    var net = Math.max(0, num(input.caseCount) * num(input.caseWeightLb));
    var gross = net + Math.max(0, num(input.palletWeightLb));
    var stacked = gross + (input.doubleStack ? gross : 0);
    var warnings = [];
    var dynamicPass = gross <= num(input.dynamicLb) + EPS;
    var rackingPass = gross <= num(input.rackingLb) + EPS;
    var staticPass = gross <= num(input.staticLb) + EPS && (!input.doubleStack || stacked <= num(input.staticLb) + EPS);
    if (!dynamicPass) warnings.push("Gross load " + gross.toFixed(0) + " lb is over the dynamic capacity " + num(input.dynamicLb).toFixed(0) + " lb (forklift or pallet jack).");
    if (!rackingPass) warnings.push("Gross load " + gross.toFixed(0) + " lb is over the racking capacity " + num(input.rackingLb).toFixed(0) + " lb (edge-racked).");
    if (gross > num(input.staticLb) + EPS) warnings.push("Gross load " + gross.toFixed(0) + " lb is over the static capacity " + num(input.staticLb).toFixed(0) + " lb (floor stack).");
    if (input.doubleStack && stacked > num(input.staticLb) + EPS) warnings.push("Double stack puts " + stacked.toFixed(0) + " lb on the bottom pallet, over the static capacity " + num(input.staticLb).toFixed(0) + " lb.");
    if (gross > num(input.maxWeightLb) + EPS) warnings.push("Gross load " + gross.toFixed(0) + " lb is over the max load weight you entered.");
    return {
      netLb: net,
      grossLb: gross,
      stackedLoadLb: stacked,
      dynamicPass: dynamicPass,
      rackingPass: rackingPass,
      staticPass: staticPass,
      warnings: warnings
    };
  }

  function build(input) {
    var palletL = num(input.palletL) || 48;
    var palletW = num(input.palletW) || 40;
    var palletH = num(input.palletH) || 5.5;
    var overhang = num(input.overhangIn);
    var usableL = palletL + 2 * overhang;
    var usableW = palletW + 2 * overhang;
    if (palletL <= 0 || palletW <= 0 || num(input.caseL) <= 0 || num(input.caseW) <= 0 || num(input.caseH) <= 0 || usableL <= EPS || usableW <= EPS) {
      return null;
    }
    var orients = orientations(input);
    var patterns = candidatePatterns(usableL, usableW, orients).map(function (p) {
      return {
        kind: p.kind,
        vertical: p.vertical,
        count: p.count,
        footprintSqIn: p.footprintSqIn,
        placements: center(p.placements, usableL, usableW).map(function (box) {
          return { x: box.x - overhang, y: box.y - overhang, l: box.l, w: box.w };
        })
      };
    });
    var best = null;
    patterns.forEach(function (p) {
      var lim = layerLimit(p.count, p.vertical, {
        maxHeight: num(input.maxHeight),
        palletH: palletH,
        maxWeightLb: num(input.maxWeightLb),
        palletWeightLb: num(input.palletWeightLb),
        caseWeightLb: num(input.caseWeightLb)
      });
      var total = lim.layers * p.count;
      if (!best || total > best.total || (total === best.total && p.footprintSqIn > best.pattern.footprintSqIn)) {
        best = { pattern: p, layers: lim.layers, total: total, limitedBy: lim.limitedBy };
      }
    });
    if (!best || best.total <= 0) {
      return {
        pattern: pattern("column", [], num(input.caseH)),
        alternate: null,
        interlock: false,
        layers: 0,
        totalCases: 0,
        stackHeight: 0,
        overallHeight: palletH,
        grossWeightLb: num(input.palletWeightLb),
        cubePct: 0,
        deckPct: 0,
        usableL: usableL,
        usableW: usableW,
        palletL: palletL,
        palletW: palletW,
        palletH: palletH,
        truck: trailerFit(palletL, palletW, palletH),
        limitedBy: "no pattern fits",
        ratings: {
          netLb: 0,
          grossLb: num(input.palletWeightLb),
          stackedLoadLb: num(input.palletWeightLb),
          dynamicPass: false,
          rackingPass: false,
          staticPass: false,
          warnings: ["No case pattern fits this pallet and box. Check the sizes, or allow rotate or side placement."]
        }
      };
    }
    var alt = patterns.find(function (p) {
      return p !== best.pattern && p.count === best.pattern.count && Math.abs(p.vertical - best.pattern.vertical) < EPS && !samePattern(p, best.pattern);
    }) || null;
    var interlock = !!alt && best.pattern.kind !== "pinwheel";
    var stackHeight = best.layers * best.pattern.vertical;
    var overall = palletH + stackHeight;
    var cube = palletL * palletW * stackHeight;
    var ratings = loadCheck({
      caseCount: best.total,
      caseWeightLb: num(input.caseWeightLb),
      palletWeightLb: num(input.palletWeightLb),
      staticLb: num(input.staticLb),
      dynamicLb: num(input.dynamicLb),
      rackingLb: num(input.rackingLb),
      maxWeightLb: num(input.maxWeightLb),
      doubleStack: false
    });
    if (overall > num(input.maxHeight) + EPS) {
      ratings.warnings.push("Overall height " + overall.toFixed(2) + " in is over the max load height.");
    }
    return {
      pattern: best.pattern,
      alternate: interlock ? alt : null,
      interlock: interlock,
      layers: best.layers,
      totalCases: best.total,
      stackHeight: stackHeight,
      overallHeight: overall,
      grossWeightLb: num(input.palletWeightLb) + best.total * num(input.caseWeightLb),
      cubePct: cube > 0 ? best.total * num(input.caseL) * num(input.caseW) * num(input.caseH) * 100 / cube : 0,
      deckPct: palletL * palletW > 0 ? best.pattern.footprintSqIn * 100 / (palletL * palletW) : 0,
      usableL: usableL,
      usableW: usableW,
      palletL: palletL,
      palletW: palletW,
      palletH: palletH,
      truck: trailerFit(palletL, palletW, overall),
      limitedBy: best.limitedBy,
      ratings: ratings
    };
  }

  function svgTop(result) {
    var pad = 8;
    var w = result.palletL + pad * 2;
    var h = result.palletW + pad * 2 + 10;
    var boxes = result.pattern.placements.map(function (p, i) {
      var x = pad + p.x;
      var y = pad + (result.palletW - p.y - p.w);
      return '<rect x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + p.l.toFixed(2) + '" height="' + p.w.toFixed(2) + '" fill="' + (i % 2 ? "#1f6b32" : "#174d28") + '" stroke="#39FF14" stroke-width="0.4"/>'
        + (p.l >= 4 && p.w >= 3 ? '<text x="' + (x + 0.6).toFixed(2) + '" y="' + (y + p.w / 2).toFixed(2) + '" font-size="2.2" fill="#F4F4F2">' + (i + 1) + "</text>" : "");
    }).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w.toFixed(2) + " " + h.toFixed(2) + '" role="img" aria-label="Top view of the pallet layer">'
      + '<rect width="100%" height="100%" fill="#111"/>'
      + '<rect x="' + pad + '" y="' + pad + '" width="' + result.palletL + '" height="' + result.palletW + '" fill="none" stroke="#F4F4F2" stroke-width="0.5"/>'
      + boxes
      + '<text x="' + pad + '" y="' + (h - 2) + '" font-size="2.2" fill="#39FF14">TOP  ' + result.pattern.kind + "  " + result.pattern.count + " per layer</text>"
      + "</svg>";
  }

  function svgSide(result) {
    var pad = 8;
    var shown = Math.min(result.layers, 12);
    var w = result.palletL + pad * 2 + 18;
    var h = result.overallHeight + pad * 2 + 10;
    var layers = "";
    for (var i = 0; i < shown; i++) {
      var y = pad + (result.overallHeight - result.palletH - (i + 1) * result.pattern.vertical);
      layers += '<rect x="' + pad + '" y="' + y.toFixed(2) + '" width="' + result.palletL + '" height="' + result.pattern.vertical.toFixed(2) + '" fill="#174d28" stroke="#39FF14" stroke-width="0.35"/>';
    }
    var palletY = pad + (result.overallHeight - result.palletH);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w.toFixed(2) + " " + h.toFixed(2) + '" role="img" aria-label="Side view of the pallet load">'
      + '<rect width="100%" height="100%" fill="#111"/>'
      + layers
      + '<rect x="' + pad + '" y="' + palletY.toFixed(2) + '" width="' + result.palletL + '" height="' + result.palletH + '" fill="#3a2a12" stroke="#F4F4F2" stroke-width="0.4"/>'
      + '<text x="' + pad + '" y="' + (h - 2) + '" font-size="2.2" fill="#39FF14">SIDE  ' + shown + " of " + result.layers + " layers  " + result.overallHeight.toFixed(1) + " in overall</text>"
      + "</svg>";
  }

  return {
    build: build,
    loadCheck: loadCheck,
    defaultRatings: defaultRatings,
    svgTop: svgTop,
    svgSide: svgSide
  };
});
