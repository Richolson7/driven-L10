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
      wt: $("wt").value, len: $("len").value, areaEach: $("areaEach").value,
      bagW: $("bagW").value, bagL: $("bagL").value, bagG: $("bagG").value, bagMil: $("bagMil").value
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
    var piece = { weightLb: M.num($("wt").value), lengthFt: M.num($("len").value), areaSqIn: M.num($("areaEach").value) };
    var p = M.priceBreakout(piece, $("priceUnit").value, $("price").value, $("qty").value);
    $("priceOut").innerHTML = "<span>Each</span><span>" + money(p.perEach) + "</span>"
      + "<span>Per lb</span><span>" + money(p.perLb) + "</span>"
      + "<span>Per M</span><span>" + money(p.perM) + "</span>"
      + "<span>Per foot</span><span>" + money(p.perFt) + "</span>"
      + "<span>Per MFT</span><span>" + money(p.perMft) + "</span>"
      + "<span>Per MSI</span><span>" + money(p.perMsi) + "</span>"
      + "<span>Per MSF</span><span>" + money(p.perMsf) + "</span>"
      + "<span>Extended</span><span>" + money(p.extended) + "</span>";
    $("priceFormulas").textContent = f.perM + " " + f.perFt + " " + f.mft + " " + f.perLb;
    var bag = M.bagMetrics({ widthIn: $("bagW").value, lengthIn: $("bagL").value, gussetIn: $("bagG").value, mil: $("bagMil").value, densityGcc: 0.92 });
    $("bagOut").innerHTML = "<span>Film area</span><span>" + n3(bag.areaSqIn, 1) + " in²</span>"
      + "<span>Weight</span><span>" + n3(bag.weightLb, 4) + " lb</span>"
      + "<span>Bags per lb</span><span>" + n3(bag.bagsPerLb, 2) + "</span>";
    $("bagFormula").textContent = f.bagArea + " Weight = area × (mil/1000) × density × 0.036127 lb per cubic inch per g/cc.";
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
      $("bagOut").innerText.replace(/\n/g, " · ")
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
