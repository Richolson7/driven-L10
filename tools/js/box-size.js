(function () {
  var M = window.PackagingMath;
  function $(id) { return document.getElementById(id); }
  function n(id) { return M.num($(id).value); }
  function inputs() {
    return { pL: $("pL").value, pW: $("pW").value, pH: $("pH").value, clear: $("clear").value, wt: $("wt").value, glue: $("glue").value, stack: $("stack").value };
  }
  function fill(saved) {
    if (!saved) return;
    Object.keys(saved).forEach(function (k) { if ($(k)) $(k).value = saved[k]; });
  }
  var last = null;
  function render() {
    var bad = ["pL", "pW", "pH", "clear", "wt", "glue"].some(function (id) { return n(id) < 0; }) || n("pL") <= 0 || n("pW") <= 0 || n("pH") <= 0;
    if (bad) {
      $("boxOut").innerHTML = "<span>Result</span><span class='warn'>Enter product sizes greater than zero. Clearance, weight, and glue flap cannot be negative.</span>";
      $("boxFormula").textContent = "";
      $("ectOut").textContent = "";
      return;
    }
    var sized = M.boxFromProduct({
      productL: n("pL"), productW: n("pW"), productD: n("pH"),
      clearanceIn: n("clear"), glueIn: n("glue"), weightLb: n("wt"), stacking: $("stack").value
    });
    last = sized;
    var dims = [
      { name: "L", v: sized.insideL },
      { name: "W", v: sized.insideW },
      { name: "D", v: sized.insideD }
    ].sort(function (a, b) { return b.v - a.v; });
    $("boxOut").innerHTML = "<span>Inside L × W × D</span><span>" + sized.insideL.toFixed(2) + " × " + sized.insideW.toFixed(2) + " × " + sized.insideD.toFixed(2) + " in</span>"
      + "<span>Written order</span><span>" + dims[0].v.toFixed(2) + " × " + dims[1].v.toFixed(2) + " × " + dims[2].v.toFixed(2) + " in</span>"
      + "<span>RSC blank</span><span>" + sized.blank.blankL.toFixed(2) + " × " + sized.blank.blankW.toFixed(2) + " in</span>"
      + "<span>Board</span><span>" + sized.blank.sqFt.toFixed(3) + " sq ft</span>"
      + "<span>Board MSI</span><span>" + sized.blank.msi.toFixed(3) + " MSI</span>"
      + "<span>Board sq m</span><span>" + sized.blank.sqM.toFixed(3) + "</span>";
    var f = M.formulas();
    $("boxFormula").textContent = f.boxClear + " " + f.boxOrder + " " + f.rscBlank + " MSI = square inches ÷ 1,000. Square feet = square inches ÷ 144.";
    $("ectOut").innerHTML = "<strong>" + sized.ect.ect + "</strong> · " + sized.ect.board + ". " + sized.ect.note;
  }
  async function gated(intent, after) {
    $("boxStatus").textContent = "";
    try {
      await DrivenLead.requireLead({ intent: intent, tool: "box-calculator", inputs: inputs(), title: intent === "quote" ? "Request a quote" : "Email required" });
      after();
    } catch (e) {
      if (e && e.message !== "cancelled") $("boxStatus").textContent = "Could not finish that request.";
    }
  }
  fill(DrivenLead.loadBuild("box-calculator"));
  document.querySelectorAll("input,select").forEach(function (el) { el.addEventListener("input", render); el.addEventListener("change", render); });
  $("saveBtn").onclick = function () { gated("save", function () { DrivenLead.saveBuild("box-calculator", inputs()); $("boxStatus").textContent = "Build saved on this device."; }); };
  $("pdfBtn").onclick = function () {
    gated("pdf", function () {
      DrivenPdf.download("driven-box-size.pdf", "Box size sheet", [
        $("boxOut").innerText.replace(/\n/g, " · "),
        $("ectOut").innerText,
        $("boxFormula").textContent
      ]);
      $("boxStatus").textContent = "Sheet downloaded.";
    });
  };
  $("quoteBtn").onclick = function () { gated("quote", function () { $("boxStatus").textContent = "Quote request sent. Driven will follow up."; }); };
  render();
})();
