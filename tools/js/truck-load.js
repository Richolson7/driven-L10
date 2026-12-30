/* Public truck load builder. Fit rules come from the staff Cost & trip
   pallet mix loader: best orientation, stack count from inside height,
   floor / cube / payload utilization. No trip cost, lease, or fuel. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TruckLoad = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var TRUCK = {
    lengthIn: 284,
    widthIn: 98,
    heightIn: 89,
    payloadLb: 12000,
    gvwrLb: 26000,
    emptyLb: 17900
  };

  function num(value) {
    var n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function floor(n) {
    return Math.floor(n + 1e-9);
  }

  function bestFit(truckL, truckW, palletL, palletW) {
    var a = palletL > 0 && palletW > 0 ? floor(truckL / palletL) * floor(truckW / palletW) : 0;
    var b = palletL > 0 && palletW > 0 ? floor(truckL / palletW) * floor(truckW / palletL) : 0;
    if (b > a) return { count: b, along: palletW, across: palletL, rotated: true, nx: floor(truckL / palletW), ny: floor(truckW / palletL) };
    return { count: a, along: palletL, across: palletW, rotated: false, nx: floor(truckL / palletL), ny: floor(truckW / palletW) };
  }

  function capacityFor(row, truck) {
    var fit = bestFit(truck.lengthIn, truck.widthIn, num(row.l), num(row.w));
    var stack = num(row.h) > 0 ? floor(truck.heightIn / num(row.h)) : 0;
    if (!row.stackable) stack = Math.min(stack, 1);
    return {
      floorFit: fit.count,
      stackedFit: fit.count * Math.max(stack, 0),
      stack: stack,
      bestL: fit.along,
      bestW: fit.across,
      nx: fit.nx,
      ny: fit.ny,
      rotated: fit.rotated
    };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.l - 1e-6 && a.x + a.l > b.x + 1e-6 && a.y < b.y + b.w - 1e-6 && a.y + a.w > b.y + 1e-6;
  }

  function findSlot(occupied, truck, along, across) {
    var step = 2;
    for (var y = 0; y + across <= truck.widthIn + 1e-6; y += step) {
      for (var x = 0; x + along <= truck.lengthIn + 1e-6; x += step) {
        var cand = { x: x, y: y, l: along, w: across };
        if (!occupied.some(function (p) { return overlaps(cand, p); })) return cand;
      }
    }
    if (Math.abs(along - across) > 1e-6) return findSlot(occupied, truck, across, along);
    return null;
  }

  function placeRow(row, truck, occupied) {
    var cap = capacityFor(row, truck);
    var qty = Math.max(0, Math.round(num(row.qty)));
    var h = num(row.h);
    var overheight = h > truck.heightIn + 1e-6;
    var stack = overheight ? 0 : cap.stack;
    var placements = [];
    var loaded = 0;
    while (loaded < qty && stack > 0) {
      var slot = findSlot(occupied, truck, cap.bestL, cap.bestW);
      if (!slot) break;
      var thisStack = Math.min(stack, qty - loaded);
      var placed = { x: slot.x, y: slot.y, l: slot.l, w: slot.w, h: h, stack: thisStack, type: row.type || "Pallet" };
      occupied.push(placed);
      placements.push(placed);
      loaded += thisStack;
    }
    return {
      cap: cap,
      qty: qty,
      loaded: loaded,
      leftover: Math.max(0, qty - loaded),
      overheight: overheight,
      placements: placements,
      floorUsed: placements.reduce(function (s, p) { return s + p.l * p.w; }, 0),
      cube: num(row.l) * num(row.w) * h * loaded,
      weight: loaded * num(row.wt),
      askedWeight: qty * num(row.wt)
    };
  }

  function build(rows, truck) {
    truck = truck || TRUCK;
    var floorCap = truck.lengthIn * truck.widthIn;
    var cubeCap = truck.lengthIn * truck.widthIn * truck.heightIn;
    var occupied = [];
    var details = (rows || []).map(function (row) { return placeRow(row, truck, occupied); });
    var usedFloor = details.reduce(function (s, r) { return s + r.floorUsed; }, 0);
    var usedCube = details.reduce(function (s, r) { return s + r.cube; }, 0);
    var totalWt = details.reduce(function (s, r) { return s + r.weight; }, 0);
    var askedWt = details.reduce(function (s, r) { return s + r.askedWeight; }, 0);
    var totalPallets = details.reduce(function (s, r) { return s + r.loaded; }, 0);
    var askedPallets = details.reduce(function (s, r) { return s + r.qty; }, 0);
    var warnings = [];
    if (askedWt > truck.payloadLb + 1e-6) warnings.push("Load weight " + askedWt.toFixed(0) + " lb is over the 12,000 lb payload.");
    details.forEach(function (r, idx) {
      if (r.overheight) warnings.push("Row " + (idx + 1) + " is taller than the 89 in inside height.");
      if (r.leftover) warnings.push("Row " + (idx + 1) + ": " + r.leftover + " pallet" + (r.leftover === 1 ? "" : "s") + " do not fit in this truck.");
    });
    if (usedFloor > floorCap + 1e-6) warnings.push("Floor space is over the truck floor.");
    var floorUtil = floorCap > 0 ? usedFloor / floorCap : 0;
    var cubeUtil = cubeCap > 0 ? usedCube / cubeCap : 0;
    var wtUtil = truck.payloadLb > 0 ? askedWt / truck.payloadLb : 0;
    return {
      truck: truck,
      rows: details,
      floorCap: floorCap,
      cubeCap: cubeCap,
      usedFloor: usedFloor,
      usedCube: usedCube,
      floorUtil: floorUtil,
      cubeUtil: cubeUtil,
      totalWt: totalWt,
      askedWt: askedWt,
      wtUtil: wtUtil,
      totalPallets: totalPallets,
      askedPallets: askedPallets,
      fits: warnings.length === 0 && askedPallets > 0,
      warnings: warnings
    };
  }

  function svgTop(result) {
    var t = result.truck;
    var pad = 8;
    var w = t.lengthIn + pad * 2;
    var h = t.widthIn + pad * 2 + 12;
    var boxes = [];
    result.rows.forEach(function (row, ri) {
      row.placements.forEach(function (p) {
        boxes.push('<rect x="' + (pad + p.x).toFixed(2) + '" y="' + (pad + p.y).toFixed(2) + '" width="' + p.l.toFixed(2) + '" height="' + p.w.toFixed(2) + '" fill="' + (ri % 2 ? "#1f6b32" : "#174d28") + '" stroke="#39FF14" stroke-width="0.6"/>');
      });
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Top view of the truck floor">'
      + '<rect width="100%" height="100%" fill="#111"/>'
      + '<rect x="' + pad + '" y="' + pad + '" width="' + t.lengthIn + '" height="' + t.widthIn + '" fill="none" stroke="#F4F4F2" stroke-width="1"/>'
      + boxes.join("")
      + '<text x="' + pad + '" y="' + (h - 2) + '" font-size="8" fill="#39FF14">TOP  ' + t.lengthIn + " × " + t.widthIn + " in floor</text></svg>";
  }

  function svgSide(result) {
    var t = result.truck;
    var pad = 8;
    var w = t.lengthIn + pad * 2;
    var h = t.heightIn + pad * 2 + 12;
    var boxes = [];
    result.rows.forEach(function (row, ri) {
      row.placements.forEach(function (p) {
        var stackH = p.stack * p.h;
        boxes.push('<rect x="' + (pad + p.x).toFixed(2) + '" y="' + (pad + t.heightIn - stackH).toFixed(2) + '" width="' + p.l.toFixed(2) + '" height="' + stackH.toFixed(2) + '" fill="' + (ri % 2 ? "#1f6b32" : "#174d28") + '" stroke="#39FF14" stroke-width="0.6"/>');
      });
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Side view of the truck load">'
      + '<rect width="100%" height="100%" fill="#111"/>'
      + '<rect x="' + pad + '" y="' + pad + '" width="' + t.lengthIn + '" height="' + t.heightIn + '" fill="none" stroke="#F4F4F2" stroke-width="1"/>'
      + boxes.join("")
      + '<text x="' + pad + '" y="' + (h - 2) + '" font-size="8" fill="#39FF14">SIDE  ' + t.heightIn + " in inside height</text></svg>";
  }

  return {
    TRUCK: TRUCK,
    bestFit: bestFit,
    capacityFor: capacityFor,
    build: build,
    svgTop: svgTop,
    svgSide: svgSide
  };
});
