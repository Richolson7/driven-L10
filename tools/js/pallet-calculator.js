(function () {
  var P = window.PalletLoad;
  function $(id) { return document.getElementById(id); }
  function n(id) { return Number($(id).value) || 0; }
  function inputs() {
    return {
      palL: $("palL").value, palW: $("palW").value, palH: $("palH").value, palWt: $("palWt").value,
      caseL: $("caseL").value, caseW: $("caseW").value, caseH: $("caseH").value, caseWt: $("caseWt").value,
      maxH: $("maxH").value, maxWt: $("maxWt").value, rotate: $("rotate").checked
    };
  }
  function fill(saved) {
    if (!saved) return;
    Object.keys(saved).forEach(function (k) {
      if (!$(k)) return;
      if ($(k).type === "checkbox") $(k).checked = !!saved[k];
      else $(k).value = saved[k];
    });
  }
  function render() {
    var result = P.build({
      palletL: n("palL"), palletW: n("palW"), palletH: n("palH"), palletWeightLb: n("palWt"),
      caseL: n("caseL"), caseW: n("caseW"), caseH: n("caseH"), caseWeightLb: n("caseWt"),
      maxHeight: n("maxH"), maxWeightLb: n("maxWt"), overhangIn: 0,
      allowRotate: $("rotate").checked, allowSide: false,
      staticLb: 1e9, dynamicLb: 1e9, rackingLb: 1e9
    });
    if (!result) {
      $("palOut").innerHTML = "<span>Result</span><span>Enter pallet and case sizes.</span>";
      return;
    }
    $("palOut").innerHTML = "<span>Cases per layer</span><span>" + result.pattern.count + "</span>"
      + "<span>Layers</span><span>" + result.layers + "</span>"
      + "<span>Total units</span><span>" + result.totalCases + "</span>"
      + "<span>Total weight</span><span>" + result.grossWeightLb.toFixed(0) + " lb</span>"
      + "<span>Overall height</span><span>" + result.overallHeight.toFixed(2) + " in</span>"
      + "<span>Limited by</span><span>" + result.limitedBy + "</span>";
  }
  async function gated(intent, after) {
    $("calcStatus").textContent = "";
    try {
      await DrivenLead.requireLead({ intent: intent, tool: "pallet-calculator", inputs: inputs(), title: intent === "quote" ? "Request a quote" : "Email required" });
      after();
    } catch (e) {
      if (e && e.message !== "cancelled") $("calcStatus").textContent = "Could not finish that request.";
    }
  }
  fill(DrivenLead.loadBuild("pallet-calculator"));
  document.querySelectorAll("input").forEach(function (el) { el.addEventListener("input", render); el.addEventListener("change", render); });
  $("saveBtn").onclick = function () { gated("save", function () { DrivenLead.saveBuild("pallet-calculator", inputs()); $("calcStatus").textContent = "Build saved on this device."; }); };
  $("pdfBtn").onclick = function () {
    gated("pdf", function () {
      DrivenPdf.download("driven-pallet-calculator.pdf", "Pallet load calculation", [$("palOut").innerText.replace(/\n/g, " · ")]);
      $("calcStatus").textContent = "Sheet downloaded.";
    });
  };
  $("quoteBtn").onclick = function () { gated("quote", function () { $("calcStatus").textContent = "Quote request sent. Driven will follow up."; }); };
  render();
})();
