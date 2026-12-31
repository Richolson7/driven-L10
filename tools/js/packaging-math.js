/* Public packaging math. Same unit conversions as the staff calculator.
   No costs, margins, or vendor data. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PackagingMath = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var LB_PER_G = 1 / 453.59237;
  var CC_PER_CU_IN = 16.387064;
  var LB_PER_CU_IN_PER_GCC = CC_PER_CU_IN * LB_PER_G;

  function num(value) {
    var n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function round(value, digits) {
    if (!Number.isFinite(value)) return null;
    var p = Math.pow(10, digits == null ? 4 : digits);
    return Math.round(value * p) / p;
  }

  function lbPerCuIn(densityGcc) {
    return num(densityGcc) * LB_PER_CU_IN_PER_GCC;
  }

  function milFrom(value, unit) {
    var n = num(value);
    if (unit === "micron") return n / 25.4;
    if (unit === "gauge") return n / 100;
    if (unit === "inch") return n * 1000;
    return n;
  }

  function areaFromSqIn(sqIn) {
    var area = Math.max(0, num(sqIn));
    return {
      sqIn: area,
      msi: area / 1000,
      sqFt: area / 144,
      msf: area / 144 / 1000,
      sqM: area * 0.00064516
    };
  }

  function areaToSqIn(value, unit) {
    var n = Math.max(0, num(value));
    if (unit === "msi") return n * 1000;
    if (unit === "sqft") return n * 144;
    if (unit === "msf") return n * 144000;
    if (unit === "sqm") return n / 0.00064516;
    return n;
  }

  function filmYield(opts) {
    var mil = milFrom(opts.gauge, opts.gaugeUnit || "mil");
    var density = num(opts.densityGcc) || 0.92;
    var thicknessIn = mil / 1000;
    var lbPerSqIn = thicknessIn * lbPerCuIn(density);
    var sqInPerLb = lbPerSqIn > 0 ? 1 / lbPerSqIn : null;
    return {
      mil: mil,
      densityGcc: density,
      lbPerSqIn: lbPerSqIn,
      sqInPerLb: sqInPerLb,
      msiPerLb: sqInPerLb == null ? null : sqInPerLb / 1000,
      sqFtPerLb: sqInPerLb == null ? null : sqInPerLb / 144,
      sqMPerLb: sqInPerLb == null ? null : sqInPerLb * 0.00064516,
      lbPerMsi: sqInPerLb ? 1000 / sqInPerLb : null
    };
  }

  function pieceFromPrice(piece, priceUnit, price) {
    var p = num(price);
    if (!Number.isFinite(p)) return null;
    var area = piece.areaSqIn == null ? null : piece.areaSqIn / 1000;
    var msf = piece.areaSqIn == null ? null : piece.areaSqIn / 144 / 1000;
    if (priceUnit === "each") return p;
    if (priceUnit === "lb") return piece.weightLb ? p * piece.weightLb : null;
    if (priceUnit === "m") return p / 1000;
    if (priceUnit === "ft") return piece.lengthFt ? p * piece.lengthFt : null;
    if (priceUnit === "mft") return piece.lengthFt ? p * piece.lengthFt / 1000 : null;
    if (priceUnit === "msi") return area ? p * area : null;
    if (priceUnit === "msf") return msf ? p * msf : null;
    if (priceUnit === "sqft") return piece.areaSqIn ? p * (piece.areaSqIn / 144) : null;
    if (priceUnit === "sqm") return piece.areaSqIn ? p * (piece.areaSqIn * 0.00064516) : null;
    if (priceUnit === "impression") return piece.impressions ? p * piece.impressions : null;
    return null;
  }

  function priceBreakout(piece, priceUnit, price, qty) {
    var each = pieceFromPrice(piece, priceUnit, price);
    var msi = piece.areaSqIn == null ? null : piece.areaSqIn / 1000;
    var msf = piece.areaSqIn == null ? null : piece.areaSqIn / 144 / 1000;
    var count = num(qty);
    return {
      perEach: each,
      perLb: each != null && piece.weightLb ? each / piece.weightLb : null,
      perM: each == null ? null : each * 1000,
      perFt: each != null && piece.lengthFt ? each / piece.lengthFt : null,
      perMft: each != null && piece.lengthFt ? (each / piece.lengthFt) * 1000 : null,
      perMsi: each != null && msi ? each / msi : null,
      perMsf: each != null && msf ? each / msf : null,
      perSqFt: each != null && piece.areaSqIn ? each / (piece.areaSqIn / 144) : null,
      perSqM: each != null && piece.areaSqIn ? each / (piece.areaSqIn * 0.00064516) : null,
      perImpression: each != null && piece.impressions ? each / piece.impressions : null,
      extended: each == null ? null : each * count
    };
  }

  var LENGTH_IN = { in: 1, mm: 1 / 25.4, cm: 1 / 2.54, ft: 12, m: 39.37007874015748, yd: 36 };
  var WEIGHT_LB = { lb: 1, oz: 1 / 16, kg: 2.2046226218487757, g: 0.0022046226218487757 };

  function convertLength(value, unit) {
    var inches = num(value) * (LENGTH_IN[unit] || 0);
    return {
      in: inches,
      mm: inches * 25.4,
      cm: inches * 2.54,
      ft: inches / 12,
      m: inches / 39.37007874015748,
      yd: inches / 36
    };
  }

  function parseInch(text) {
    var raw = String(text == null ? "" : text).trim();
    if (!raw) return null;
    var mixed = raw.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixed) {
      var whole = Number(mixed[1]);
      var den = Number(mixed[3]);
      if (!den) return null;
      var sign = whole < 0 ? -1 : 1;
      return whole + sign * (Number(mixed[2]) / den);
    }
    var frac = raw.match(/^(-?\d+)\s*\/\s*(\d+)$/);
    if (frac) {
      var d = Number(frac[2]);
      if (!d) return null;
      return Number(frac[1]) / d;
    }
    var n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  function inchToFraction(value, denom) {
    var inches = num(value);
    var d = Math.max(1, Math.round(num(denom) || 16));
    var sign = inches < 0 ? -1 : 1;
    var abs = Math.abs(inches);
    var whole = Math.floor(abs + 1e-9);
    var numer = Math.round((abs - whole) * d);
    if (numer === d) { whole += 1; numer = 0; }
    var g = gcd(numer, d);
    var text;
    if (!numer) text = (sign < 0 && whole ? "-" : "") + whole;
    else if (!whole) text = (sign < 0 ? "-" : "") + (numer / g) + "/" + (d / g);
    else text = (sign < 0 ? "-" : "") + whole + " " + (numer / g) + "/" + (d / g);
    return { inches: inches, fraction: text, denominator: d };
  }

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = b; b = a % b; a = t; }
    return a || 1;
  }

  function convertWeight(value, unit) {
    var lb = num(value) * (WEIGHT_LB[unit] || 0);
    return {
      lb: lb,
      oz: lb * 16,
      kg: lb / 2.2046226218487757,
      g: lb / 0.0022046226218487757
    };
  }

  function rollFromDiameter(input) {
    var od = num(input.odIn);
    var core = num(input.coreIn);
    var mil = milFrom(input.gauge, input.gaugeUnit || "mil");
    var thick = mil / 1000;
    var width = num(input.widthIn);
    var density = num(input.densityGcc) || 0.92;
    if (!(od > core) || !(thick > 0)) return null;
    var lengthIn = (Math.PI / 4) * (od * od - core * core) / thick;
    var feet = lengthIn / 12;
    var weightLb = width > 0 ? width * lengthIn * thick * lbPerCuIn(density) : null;
    return { odIn: od, coreIn: core, mil: mil, widthIn: width, feet: feet, weightLb: weightLb, densityGcc: density };
  }

  function rollOdFromFeet(input) {
    var feet = num(input.feet);
    var core = num(input.coreIn);
    var mil = milFrom(input.gauge, input.gaugeUnit || "mil");
    var thick = mil / 1000;
    if (!(feet > 0) || !(thick > 0) || core < 0) return null;
    var lengthIn = feet * 12;
    var od = Math.sqrt(core * core + (4 / Math.PI) * lengthIn * thick);
    return { feet: feet, coreIn: core, mil: mil, odIn: od };
  }

  function casePalletCounts(input) {
    var unitsPerCase = num(input.unitsPerCase);
    var casesPerPallet = num(input.casesPerPallet);
    var unitsPerPallet = unitsPerCase * casesPerPallet;
    return {
      unitsPerCase: unitsPerCase,
      casesPerPallet: casesPerPallet,
      unitsPerPallet: unitsPerPallet,
      casesPerThousand: unitsPerCase > 0 ? 1000 / unitsPerCase : null,
      palletsPerThousand: unitsPerPallet > 0 ? 1000 / unitsPerPallet : null
    };
  }

  function casePalletPrice(input) {
    var counts = casePalletCounts(input);
    var price = num(input.price);
    var perThousand = null;
    if (input.unit === "case" && counts.unitsPerCase > 0) perThousand = price * 1000 / counts.unitsPerCase;
    else if (input.unit === "pallet" && counts.unitsPerPallet > 0) perThousand = price * 1000 / counts.unitsPerPallet;
    else if (input.unit === "thousand") perThousand = price;
    return {
      perThousand: perThousand,
      perCase: perThousand != null && counts.unitsPerCase > 0 ? perThousand * counts.unitsPerCase / 1000 : null,
      perPallet: perThousand != null && counts.unitsPerPallet > 0 ? perThousand * counts.unitsPerPallet / 1000 : null,
      counts: counts
    };
  }

  function bagMetrics(input) {
    var gusset = Math.max(0, num(input.gussetIn));
    var area = 2 * (num(input.widthIn) + gusset) * num(input.lengthIn);
    var weight = area * (num(input.mil) / 1000) * lbPerCuIn(input.densityGcc || 0.92);
    return {
      eachLabel: "bag",
      weightLb: weight,
      lengthFt: num(input.lengthIn) / 12,
      areaSqIn: area,
      bagsPerLb: weight > 0 ? 1 / weight : null
    };
  }

  function filmRollMetrics(input) {
    var layers = Math.max(1, num(input.layers) || 1);
    var area = num(input.widthIn) * num(input.lengthFt) * 12 * layers;
    var film = area * (num(input.mil) / 1000) * lbPerCuIn(input.densityGcc || 0.92);
    var core = Math.max(0, num(input.coreLb));
    return {
      eachLabel: "roll",
      weightLb: film + core,
      filmLb: film,
      lengthFt: num(input.lengthFt),
      areaSqIn: area
    };
  }

  function rscBlank(input) {
    var lengthIn = num(input.lengthIn);
    var widthIn = num(input.widthIn);
    var depthIn = num(input.depthIn);
    var glueIn = input.glueIn == null ? 1.5 : num(input.glueIn);
    var blankL = 2 * (lengthIn + widthIn) + glueIn;
    var blankW = widthIn + depthIn;
    var areaSqIn = blankL * blankW;
    var area = areaFromSqIn(areaSqIn);
    return {
      lengthIn: lengthIn,
      widthIn: widthIn,
      depthIn: depthIn,
      glueIn: glueIn,
      blankL: blankL,
      blankW: blankW,
      areaSqIn: areaSqIn,
      sqFt: area.sqFt,
      msi: area.msi,
      msf: area.msf,
      sqM: area.sqM
    };
  }

  function boxFromProduct(input) {
    var clear = Math.max(0, num(input.clearanceIn));
    var insideL = num(input.productL) + 2 * clear;
    var insideW = num(input.productW) + 2 * clear;
    var insideD = num(input.productD) + 2 * clear;
    var blank = rscBlank({
      lengthIn: insideL,
      widthIn: insideW,
      depthIn: insideD,
      glueIn: input.glueIn
    });
    return {
      clearanceIn: clear,
      insideL: insideL,
      insideW: insideW,
      insideD: insideD,
      order: "L × W × D, longest inside opening first, then width, then depth",
      blank: blank,
      ect: ectGuidance(num(input.weightLb), input.stacking)
    };
  }

  function ectGuidance(weightLb, stacking) {
    var w = Math.max(0, num(weightLb));
    var stacked = stacking !== "none";
    if (w <= 20 && !stacked) {
      return {
        ect: "32 ECT",
        board: "Single wall, about 125–150 lb burst equivalent",
        note: "Light product, one high, typical parcel or local delivery. Confirm with a sample pack."
      };
    }
    if (w <= 40) {
      return {
        ect: stacked ? "44 ECT" : "32 ECT",
        board: "Single wall C-flute is the usual start",
        note: stacked
          ? "Stacked loads need more edge crush, so start at 44 ECT."
          : "Up to about 40 lb, 32 ECT single wall is a common starting point."
      };
    }
    if (w <= 65) {
      return {
        ect: "44 ECT",
        board: "Single wall, often 200 lb class",
        note: "Heavier contents or stacking. Ask Driven to confirm flute and board with a sample."
      };
    }
    if (w <= 80) {
      return {
        ect: "48 ECT",
        board: "Strong single wall",
        note: "Near the top of typical single-wall use. Check stacking and handling."
      };
    }
    return {
      ect: "51 ECT or double wall",
      board: "Double wall when the load, stack, or freight is hard on the box",
      note: "Over about 80 lb, start with double wall or a 51 ECT board and test the pack."
    };
  }

  function bagFit(productL, productW, productH, allowanceIn) {
    var t = num(productL);
    var e = num(productW);
    var r = num(productH);
    var o = Math.max(0, num(allowanceIn));
    return [
      { name: "Flat, product lies flat", widthIn: e + o, lengthIn: t + o, gussetIn: 0, note: "Width is the product width plus allowance. Length is the product length plus allowance for the lip and seal." },
      { name: "Flat, height folded into the width", widthIn: e + r + o, lengthIn: t + o, gussetIn: 0, note: "No gusset. The product height is added to the bag width so the bag can open around it." },
      { name: "Side gusset", widthIn: e + o, lengthIn: t + o, gussetIn: r, note: "Gusset equals the product height. Width and length each pick up the allowance." }
    ];
  }

  function formulas() {
    return {
      msi: "MSI is thousand square inches. Square inches ÷ 1,000 = MSI.",
      sqFt: "Square feet = square inches ÷ 144.",
      msf: "MSF is thousand square feet. Square feet ÷ 1,000 = MSF. One MSF = 144 MSI.",
      sqM: "Square meters = square inches × 0.00064516.",
      perM: "M means 1,000 pieces. Price per M = price each × 1,000.",
      perFt: "Price per foot = price each ÷ length in feet.",
      mft: "MFT is 1,000 feet. Price per MFT = price per foot × 1,000.",
      perLb: "Price per lb = price each ÷ weight in pounds.",
      perThousand: "M means per thousand, or 1,000 pieces. Price per thousand (M) = price each × 1,000.",
      perImpression: "Price per impression = price each ÷ impressions per piece. Impressions are the repeats, or colors times passes, printed on one piece.",
      length: "1 inch = 25.4 mm = 2.54 cm. 1 foot = 12 inches. 1 yard = 36 inches. 1 meter = 39.37007874 inches.",
      fraction: "A fraction inch is the decimal inch rounded to the nearest 1/16, 1/32, or 1/64. 1.5 inches = 1 1/2 inches.",
      weight: "1 pound = 16 ounces = 0.45359237 kilograms = 453.59237 grams.",
      rollFeet: "Linear feet on a roll = π × (outside diameter² − core diameter²) ÷ (4 × film thickness), then ÷ 12. Film thickness in inches = mil ÷ 1,000. This assumes a tight wind with no air gap.",
      rollWeight: "Roll weight = width × length × thickness × density. Width and length in inches, thickness = mil ÷ 1,000, density in g/cc × 0.036127 lb per cubic inch.",
      rollOd: "Outside diameter = square root of (core diameter² + 4 × feet × 12 × thickness ÷ π).",
      caseCount: "Units per pallet = units per case × cases per pallet. Pallets per thousand units = 1,000 ÷ units per pallet.",
      casePrice: "Price per case = price per thousand × units per case ÷ 1,000. Price per pallet = price per case × cases per pallet.",
      filmYield: "Square inches per lb = 1 ÷ (mil ÷ 1,000 × density in g/cc × 0.036127). One mil is 0.001 inch. Gauge here means hundredths of a mil, so 80 gauge = 0.80 mil. Micron converts as mil = micron ÷ 25.4.",
      bagArea: "Bag film area = 2 × (width + gusset) × length. Two walls.",
      boxClear: "Each inside dimension = product size + two clearances, one on each side.",
      boxOrder: "Write box size as L × W × D. Length is the longer opening, width is the shorter opening, depth is the height.",
      rscBlank: "RSC blank length = 2 × (L + W) + glue flap. Blank width = D + W. Board area = blank length × blank width."
    };
  }

  return {
    num: num,
    round: round,
    milFrom: milFrom,
    areaFromSqIn: areaFromSqIn,
    areaToSqIn: areaToSqIn,
    filmYield: filmYield,
    priceBreakout: priceBreakout,
    bagMetrics: bagMetrics,
    bagFit: bagFit,
    filmRollMetrics: filmRollMetrics,
    rscBlank: rscBlank,
    boxFromProduct: boxFromProduct,
    ectGuidance: ectGuidance,
    formulas: formulas,
    lbPerCuIn: lbPerCuIn,
    convertLength: convertLength,
    parseInch: parseInch,
    inchToFraction: inchToFraction,
    convertWeight: convertWeight,
    rollFromDiameter: rollFromDiameter,
    rollOdFromFeet: rollOdFromFeet,
    casePalletCounts: casePalletCounts,
    casePalletPrice: casePalletPrice
  };
});
