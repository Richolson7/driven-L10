(function () {
  var P = window.PalletLoad;
  function $(id) { return document.getElementById(id); }
  function n(id) { return Number($(id).value) || 0; }
  var last = null;
  function inputs() {
    return {
      kind: $("kind").value, palL: $("palL").value, palW: $("palW").value, palH: $("palH").value, palWt: $("palWt").value,
      caseL: $("caseL").value, caseW: $("caseW").value, caseH: $("caseH").value, caseWt: $("caseWt").value,
      maxH: $("maxH").value, maxWt: $("maxWt").value, over: $("over").value,
      staticLb: $("staticLb").value, dynamicLb: $("dynamicLb").value, rackingLb: $("rackingLb").value,
      rotate: $("rotate").checked, side: $("side").checked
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
  function applyKind() {
    var d = P.defaultRatings($("kind").value);
    $("palH").value = d.heightIn;
    $("palWt").value = d.weightLb;
    $("staticLb").value = d.staticLb;
    $("dynamicLb").value = d.dynamicLb;
    $("rackingLb").value = d.rackingLb;
    $("ratingNote").textContent = d.note;
  }
  function render() {
    last = P.build({
      palletL: n("palL"), palletW: n("palW"), palletH: n("palH"), palletWeightLb: n("palWt"),
      caseL: n("caseL"), caseW: n("caseW"), caseH: n("caseH"), caseWeightLb: n("caseWt"),
      maxHeight: n("maxH"), maxWeightLb: n("maxWt"), overhangIn: n("over"),
      allowRotate: $("rotate").checked, allowSide: $("side").checked,
      staticLb: n("staticLb"), dynamicLb: n("dynamicLb"), rackingLb: n("rackingLb")
    });
    if (!last) {
      $("palOut").innerHTML = "<span>Result</span><span>Enter pallet and box sizes.</span>";
      return;
    }
    var r = last.ratings || { warnings: ["No case pattern fits this pallet and box."], dynamicPass: false, rackingPass: false, staticPass: false, grossLb: last.grossWeightLb, netLb: 0 };
    $("palOut").innerHTML = "<span>Per layer</span><span>" + last.pattern.count + "</span>"
      + "<span>Layers</span><span>" + last.layers + "</span>"
      + "<span>Total units</span><span>" + last.totalCases + "</span>"
      + "<span>Gross weight</span><span>" + last.grossWeightLb.toFixed(0) + " lb</span>"
      + "<span>Overall height</span><span>" + last.overallHeight.toFixed(2) + " in</span>"
      + "<span>Limited by</span><span>" + last.limitedBy + "</span>"
      + "<span>Pattern</span><span>" + last.pattern.kind + (last.interlock ? ", interlock" : "") + "</span>"
      + "<span>Dynamic</span><span class='" + (r.dynamicPass ? "ok" : "warn") + "'>" + (r.dynamicPass ? "pass" : "fail") + "</span>"
      + "<span>Racking</span><span class='" + (r.rackingPass ? "ok" : "warn") + "'>" + (r.rackingPass ? "pass" : "fail") + "</span>"
      + "<span>Static</span><span class='" + (r.staticPass ? "ok" : "warn") + "'>" + (r.staticPass ? "pass" : "fail") + "</span>";
    $("warns").innerHTML = (r.warnings || []).map(function (w) { return "<p class='warn'>" + w + "</p>"; }).join("");
    $("topView").innerHTML = last.pattern.count ? P.svgTop(last) : "<p class='warn'>No pattern fits this pallet and box.</p>";
    $("sideView").innerHTML = last.pattern.count ? P.svgSide(last) : "";
  }
  async function gated(intent, after) {
    $("palStatus").textContent = "";
    try {
      await DrivenLead.requireLead({ intent: intent, tool: "pallet-builder", inputs: inputs(), title: intent === "quote" ? "Request a quote" : "Email required" });
      after();
    } catch (e) {
      if (e && e.message !== "cancelled") $("palStatus").textContent = "Could not finish that request.";
    }
  }
  fill(DrivenLead.loadBuild("pallet-builder"));
  $("kind").addEventListener("change", function () { applyKind(); render(); });
  document.querySelectorAll("input,select").forEach(function (el) {
    if (el.id === "kind") return;
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  $("saveBtn").onclick = function () { gated("save", function () { DrivenLead.saveBuild("pallet-builder", inputs()); $("palStatus").textContent = "Build saved on this device."; }); };
  $("pdfBtn").onclick = function () {
    gated("pdf", function () {
      DrivenPdf.download("driven-pallet-build.pdf", "Pallet build sheet", [
        $("palOut").innerText.replace(/\n/g, " · "),
        ($("warns").innerText || "No overload warnings."),
        "Pallet " + $("palL").value + " x " + $("palW").value + " in. Box " + $("caseL").value + " x " + $("caseW").value + " x " + $("caseH").value + " in."
      ]);
      $("palStatus").textContent = "Build sheet downloaded.";
    });
  };
  $("quoteBtn").onclick = function () { gated("quote", function () { $("palStatus").textContent = "Quote request sent. Driven will follow up."; }); };
  $("ratingNote").textContent = P.defaultRatings($("kind").value).note;
  render();
})();
