(function () {
  var M = window.PackagingMath;
  function $(id) { return document.getElementById(id); }
  function inputs() {
    return {
      bagW: $("bagW").value, bagL: $("bagL").value, bagG: $("bagG").value,
      gauge: $("gauge").value, gaugeUnit: $("gaugeUnit").value, resin: $("resin").value,
      fitL: $("fitL").value, fitW: $("fitW").value, fitH: $("fitH").value, allow: $("allow").value
    };
  }
  function fill(saved) {
    if (!saved) return;
    Object.keys(saved).forEach(function (k) { if ($(k)) $(k).value = saved[k]; });
  }
  function render() {
    var mil = M.milFrom($("gauge").value, $("gaugeUnit").value);
    var bag = M.bagMetrics({
      widthIn: $("bagW").value, lengthIn: $("bagL").value, gussetIn: $("bagG").value,
      mil: mil, densityGcc: $("resin").value
    });
    var area = M.areaFromSqIn(bag.areaSqIn);
    $("bagOut").innerHTML = "<span>Mil</span><span>" + mil.toFixed(3) + "</span>"
      + "<span>Film area</span><span>" + bag.areaSqIn.toFixed(1) + " in² · " + area.msi.toFixed(3) + " MSI</span>"
      + "<span>Weight per bag</span><span>" + bag.weightLb.toFixed(4) + " lb</span>"
      + "<span>Bags per lb</span><span>" + (bag.bagsPerLb == null ? "—" : bag.bagsPerLb.toFixed(2)) + "</span>"
      + "<span>Film weight per 1,000 bags</span><span>" + (bag.weightLb * 1000).toFixed(2) + " lb</span>"
      + "<span>Film per M</span><span>" + area.msi.toFixed(3) + " MSI</span>";
    var f = M.formulas();
    $("bagFormula").textContent = f.bagArea + " " + f.filmYield + " Weight per 1,000 bags = weight per bag × 1,000. Gauge here means hundredths of a mil.";
    $("fitOut").innerHTML = M.bagFit($("fitL").value, $("fitW").value, $("fitH").value, $("allow").value).map(function (opt) {
      return "<p><strong>" + opt.name + ".</strong> " + opt.widthIn.toFixed(2) + " × " + opt.lengthIn.toFixed(2) + " in"
        + (opt.gussetIn ? ", gusset " + opt.gussetIn.toFixed(2) : "") + ". " + opt.note + "</p>";
    }).join("");
  }
  async function gated(intent, after) {
    $("bagStatus").textContent = "";
    try {
      await DrivenLead.requireLead({ intent: intent, tool: "bag-calculator", inputs: inputs(), title: intent === "quote" ? "Request a quote" : "Email required" });
      after();
    } catch (e) {
      if (e && e.message !== "cancelled") $("bagStatus").textContent = "Could not finish that request.";
    }
  }
  fill(DrivenLead.loadBuild("bag-calculator"));
  document.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", render); el.addEventListener("change", render); });
  $("saveBtn").onclick = function () { gated("save", function () { DrivenLead.saveBuild("bag-calculator", inputs()); $("bagStatus").textContent = "Build saved on this device."; }); };
  $("pdfBtn").onclick = function () {
    gated("pdf", function () {
      DrivenPdf.download("driven-bag-calculator.pdf", "Bag calculator sheet", [
        $("bagOut").innerText.replace(/\n/g, " · "),
        $("fitOut").innerText,
        $("bagFormula").textContent
      ]);
      $("bagStatus").textContent = "Sheet downloaded.";
    });
  };
  $("quoteBtn").onclick = function () { gated("quote", function () { $("bagStatus").textContent = "Quote request sent. Driven will follow up."; }); };
  render();
})();
