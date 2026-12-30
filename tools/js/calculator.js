(function () {
  var M = window.PackagingMath;
  function $(id) { return document.getElementById(id); }
  function money(n) { return n == null || !Number.isFinite(n) ? "—" : "$" + n.toFixed(4); }
  function n3(n, d) { return n == null || !Number.isFinite(n) ? "—" : n.toFixed(d == null ? 3 : d); }
  function inputs() {
    return {
      areaVal: $("areaVal").value, areaUnit: $("areaUnit").value,
      filmGauge: $("filmGauge").value, filmUnit: $("filmUnit").value, filmDens: $("filmDens").value,
      price: $("price").value, priceUnit: $("priceUnit").value, qty: $("qty").value,
      wt: $("wt").value, len: $("len").value, areaEach: $("areaEach").value, impressions: $("impressions").value,
      bagW: $("bagW").value, bagL: $("bagL").value, bagG: $("bagG").value, bagMil: $("bagMil").value,
      lenVal: $("lenVal").value, lenUnit: $("lenUnit").value,
      wtVal: $("wtVal").value, wtUnit: $("wtUnit").value,
      rollOd: $("rollOd").value, rollCore: $("rollCore").value, rollW: $("rollW").value,
      rollGauge: $("rollGauge").value, rollUnit: $("rollUnit").value, rollDens: $("rollDens").value, rollFeet: $("rollFeet").value,
      upc: $("upc").value, cpp: $("cpp").value, casePrice: $("casePrice").value, casePriceUnit: $("casePriceUnit").value,
      fracIn: $("fracIn").value, fracDen: $("fracDen").value
    };
  }
  function fill(saved) {
    if (!saved) return;
    Object.keys(saved).forEach(function (k) { if ($(k)) $(k).value = saved[k]; });
  }
  function render() {
    var f = M.formulas();
    var sqIn = M.areaToSqIn($("areaVal").value, $("areaUnit").value);
    var area = M.areaFromSqIn(sqIn);
    $("areaOut").innerHTML = "<span>Square inches</span><span>" + n3(area.sqIn, 2) + "</span>"
      + "<span>MSI</span><span>" + n3(area.msi, 3) + "</span>"
      + "<span>Square feet</span><span>" + n3(area.sqFt, 3) + "</span>"
      + "<span>MSF</span><span>" + n3(area.msf, 4) + "</span>"
      + "<span>Square meters</span><span>" + n3(area.sqM, 4) + "</span>";
    $("areaFormulas").textContent = f.msi + " " + f.sqFt + " " + f.msf + " " + f.sqM;
    var y = M.filmYield({ gauge: $("filmGauge").value, gaugeUnit: $("filmUnit").value, densityGcc: $("filmDens").value });
    $("filmOut").innerHTML = "<span>Mil</span><span>" + n3(y.mil, 3) + "</span>"
      + "<span>Sq in per lb</span><span>" + n3(y.sqInPerLb, 1) + "</span>"
      + "<span>MSI per lb</span><span>" + n3(y.msiPerLb, 3) + "</span>"
      + "<span>Sq ft per lb</span><span>" + n3(y.sqFtPerLb, 2) + "</span>"
      + "<span>Lb per MSI</span><span>" + n3(y.lbPerMsi, 3) + "</span>";
    $("filmFormula").textContent = f.filmYield;
    var piece = {
      weightLb: M.num($("wt").value), lengthFt: M.num($("len").value), areaSqIn: M.num($("areaEach").value),
      impressions: M.num($("impressions").value)
    };
    var p = M.priceBreakout(piece, $("priceUnit").value, $("price").value, $("qty").value);
    $("priceOut").innerHTML = "<span>Each</span><span>" + money(p.perEach) + "</span>"
      + "<span>Per lb</span><span>" + money(p.perLb) + "</span>"
      + "<span>Per thousand (M)</span><span>" + money(p.perM) + "</span>"
      + "<span>Per impression</span><span>" + money(p.perImpression) + "</span>"
      + "<span>Per foot</span><span>" + money(p.perFt) + "</span>"
      + "<span>Per MFT</span><span>" + money(p.perMft) + "</span>"
      + "<span>Per MSI</span><span>" + money(p.perMsi) + "</span>"
      + "<span>Per MSF</span><span>" + money(p.perMsf) + "</span>"
      + "<span>Extended</span><span>" + money(p.extended) + "</span>";
    $("priceFormulas").textContent = f.perThousand + " " + f.perImpression + " " + f.perFt + " " + f.mft + " " + f.perLb;
    var bag = M.bagMetrics({ widthIn: $("bagW").value, lengthIn: $("bagL").value, gussetIn: $("bagG").value, mil: $("bagMil").value, densityGcc: 0.92 });
    $("bagOut").innerHTML = "<span>Film area</span><span>" + n3(bag.areaSqIn, 1) + " in²</span>"
      + "<span>Weight</span><span>" + n3(bag.weightLb, 4) + " lb</span>"
      + "<span>Bags per lb</span><span>" + n3(bag.bagsPerLb, 2) + "</span>";
    $("bagFormula").textContent = f.bagArea + " Weight = area × (mil/1000) × density × 0.036127 lb per cubic inch per g/cc.";
    var len = M.convertLength($("lenVal").value, $("lenUnit").value);
    $("lenOut").innerHTML = "<span>Inches</span><span>" + n3(len.in, 4) + "</span>"
      + "<span>Millimeters</span><span>" + n3(len.mm, 3) + "</span>"
      + "<span>Centimeters</span><span>" + n3(len.cm, 3) + "</span>"
      + "<span>Feet</span><span>" + n3(len.ft, 4) + "</span>"
      + "<span>Meters</span><span>" + n3(len.m, 4) + "</span>"
      + "<span>Yards</span><span>" + n3(len.yd, 4) + "</span>";
    $("lenFormula").textContent = f.length;
    var wt = M.convertWeight($("wtVal").value, $("wtUnit").value);
    $("wtOut").innerHTML = "<span>Pounds</span><span>" + n3(wt.lb, 4) + "</span>"
      + "<span>Ounces</span><span>" + n3(wt.oz, 3) + "</span>"
      + "<span>Kilograms</span><span>" + n3(wt.kg, 4) + "</span>"
      + "<span>Grams</span><span>" + n3(wt.g, 2) + "</span>";
    $("wtFormula").textContent = f.weight;
    var parsed = M.parseInch($("fracIn").value);
    var frac = parsed == null ? null : M.inchToFraction(parsed, $("fracDen").value);
    $("fracOut").innerHTML = frac
      ? "<span>Decimal inches</span><span>" + n3(frac.inches, 4) + "</span><span>Fraction inches</span><span>" + frac.fraction + "</span>"
      : "<span>Result</span><span class='warn'>Enter a decimal such as 1.5, or a fraction such as 1 1/2.</span>";
    $("fracFormula").textContent = f.fraction;
    var roll = M.rollFromDiameter({
      odIn: $("rollOd").value, coreIn: $("rollCore").value, gauge: $("rollGauge").value,
      gaugeUnit: $("rollUnit").value, widthIn: $("rollW").value, densityGcc: $("rollDens").value
    });
    $("rollOut").innerHTML = roll
      ? "<span>Linear feet</span><span>" + n3(roll.feet, 1) + " ft</span><span>Roll weight</span><span>" + n3(roll.weightLb, 2) + " lb</span><span>Mil</span><span>" + n3(roll.mil, 3) + "</span>"
      : "<span>Result</span><span class='warn'>Outside diameter must be larger than the core, and gauge must be greater than zero.</span>";
    $("rollFormula").textContent = f.rollFeet + " " + f.rollWeight;
    var back = M.rollOdFromFeet({ feet: $("rollFeet").value, coreIn: $("rollCore").value, gauge: $("rollGauge").value, gaugeUnit: $("rollUnit").value });
    $("rollBackOut").innerHTML = back
      ? "<span>Outside diameter</span><span>" + n3(back.odIn, 3) + " in</span>"
      : "<span>Result</span><span class='warn'>Enter feet, core, and gauge greater than zero.</span>";
    $("rollBackFormula").textContent = f.rollOd;
    var counts = M.casePalletCounts({ unitsPerCase: $("upc").value, casesPerPallet: $("cpp").value });
    $("caseOut").innerHTML = "<span>Units per pallet</span><span>" + n3(counts.unitsPerPallet, 0) + "</span>"
      + "<span>Cases per thousand</span><span>" + n3(counts.casesPerThousand, 3) + "</span>"
      + "<span>Pallets per thousand</span><span>" + n3(counts.palletsPerThousand, 3) + "</span>";
    $("caseFormula").textContent = f.caseCount;
    var priced = M.casePalletPrice({
      unitsPerCase: $("upc").value, casesPerPallet: $("cpp").value,
      price: $("casePrice").value, unit: $("casePriceUnit").value
    });
    $("casePriceOut").innerHTML = "<span>Per thousand (M)</span><span>" + money(priced.perThousand) + "</span>"
      + "<span>Per case</span><span>" + money(priced.perCase) + "</span>"
      + "<span>Per pallet</span><span>" + money(priced.perPallet) + "</span>";
    $("casePriceFormula").textContent = f.casePrice;
  }
  function sheetLines() {
    var data = inputs();
    return [
      "Area: " + data.areaVal + " " + data.areaUnit,
      $("areaOut").innerText.replace(/\n/g, " · "),
      "Film yield at " + data.filmGauge + " " + data.filmUnit,
      $("filmOut").innerText.replace(/\n/g, " · "),
      "Price " + data.price + " " + data.priceUnit,
      $("priceOut").innerText.replace(/\n/g, " · "),
      "Bag " + data.bagW + " x " + data.bagL + " in, " + data.bagMil + " mil",
      $("bagOut").innerText.replace(/\n/g, " · "),
      "Length " + data.lenVal + " " + data.lenUnit,
      $("lenOut").innerText.replace(/\n/g, " · "),
      "Weight " + data.wtVal + " " + data.wtUnit,
      $("wtOut").innerText.replace(/\n/g, " · "),
      "Roll OD " + data.rollOd + " in, core " + data.rollCore + " in",
      $("rollOut").innerText.replace(/\n/g, " · "),
      $("rollBackOut").innerText.replace(/\n/g, " · "),
      "Case " + data.upc + " units, " + data.cpp + " cases per pallet",
      $("caseOut").innerText.replace(/\n/g, " · "),
      $("casePriceOut").innerText.replace(/\n/g, " · ")
    ];
  }
  async function gated(intent, after) {
    $("calcStatus").textContent = "";
    try {
      await DrivenLead.requireLead({ intent: intent, tool: "unit-converter", inputs: inputs(), title: intent === "quote" ? "Request a quote" : "Email required" });
      after();
    } catch (e) {
      if (e && e.message !== "cancelled") $("calcStatus").textContent = "Could not finish that request.";
    }
  }
  fill(DrivenLead.loadBuild("unit-converter"));
  document.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", render); el.addEventListener("change", render); });
  $("saveBtn").onclick = function () {
    gated("save", function () {
      DrivenLead.saveBuild("unit-converter", inputs());
      $("calcStatus").textContent = "Build saved on this device. Driven has the email and the inputs.";
    });
  };
  $("pdfBtn").onclick = function () {
    gated("pdf", function () {
      DrivenPdf.download("driven-packaging-calculator.pdf", "Packaging calculator sheet", sheetLines());
      $("calcStatus").textContent = "Sheet downloaded.";
    });
  };
  $("quoteBtn").onclick = function () {
    gated("quote", function () { $("calcStatus").textContent = "Quote request sent. Driven will follow up."; });
  };
  render();
})();
