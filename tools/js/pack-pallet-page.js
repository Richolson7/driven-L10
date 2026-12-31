(function () {
  function $(id) { return document.getElementById(id); }
  function n(id) { return Number($(id).value) || 0; }
  function render() {
    var plan = PackPallet.plan({
      productL: n("productL"), productW: n("productW"), productH: n("productH"), productWt: n("productWt"),
      fragile: $("fragile").value === "yes",
      unitsPerCase: n("units"), suggestUnits: $("suggest").checked,
      palletKind: $("palletKind").value, palletL: 48, palletW: 40,
      maxHeight: n("maxHeight"), maxWeight: n("maxWeight"), shipMethod: $("shipMethod").value
    });
    window.__packPlan = plan;
    try { localStorage.setItem("driven-pack-pallet", JSON.stringify({
      corrugatedLb: plan.sustainability.corrugatedLb,
      filmLb: plan.sustainability.filmLb,
      cases: plan.load ? plan.load.totalCases : 0
    })); } catch (e) {}
    $("caseOut").innerHTML = "<span>Units per case</span><span>" + plan.unitsPerCase + (plan.suggested ? " suggested" : "") + "</span>"
      + "<span>Inside L × W × D</span><span>" + plan.insideL.toFixed(2) + " × " + plan.insideW.toFixed(2) + " × " + plan.insideD.toFixed(2) + " in</span>"
      + "<span>Case weight</span><span>" + plan.caseWeightLb.toFixed(2) + " lb</span>"
      + "<span>Board</span><span>" + plan.board.label + "</span>"
      + "<span>Estimated compression</span><span>" + plan.bctLb.toFixed(0) + " lb</span>"
      + "<span>Stacking load with safety factor</span><span>" + plan.requiredLb.toFixed(0) + " lb</span>";
    $("caseNote").textContent = "RSC case, right-sized to the product with " + plan.clearanceIn + " in clearance. McKee-style estimate: compression lb = 5.87 × ECT × square root of (caliper × box perimeter). Safety factor " + plan.safety.combined.toFixed(2) + " covers humidity " + plan.safety.humidity + " and storage time " + plan.safety.time + ". Estimate only, not a certified box test.";
    var load = plan.load;
    if (!load || !load.pattern.count) {
      $("patternOut").innerHTML = "<span>Result</span><span class='warn'>No case pattern fits this pallet.</span>";
      $("topView").innerHTML = "";
      $("sideView").innerHTML = "";
      return;
    }
    $("patternOut").innerHTML = "<span>Best pattern</span><span>" + load.pattern.kind + (load.interlock ? ", can interlock" : "") + "</span>"
      + "<span>Column cases per layer</span><span>" + plan.columnCount + "</span>"
      + "<span>Best cases per layer</span><span>" + load.pattern.count + "</span>"
      + "<span>Layers</span><span>" + load.layers + "</span>"
      + "<span>Total cases</span><span>" + load.totalCases + "</span>"
      + "<span>Deck utilization</span><span>" + load.deckPct.toFixed(1) + "%</span>"
      + "<span>Cube utilization</span><span>" + load.cubePct.toFixed(1) + "%</span>"
      + "<span>Overhang check</span><span>No overhang. Cases stay on the 48 × 40 deck.</span>"
      + "<span>Gross weight</span><span>" + load.grossWeightLb.toFixed(0) + " lb</span>";
    $("patternWarn").innerHTML = (load.ratings.warnings || []).map(function (w) { return "<p class='warn'>" + w + "</p>"; }).join("");
    $("topView").innerHTML = PalletLoad.svgTop(load);
    $("sideView").innerHTML = PalletLoad.svgSide(load);
    var s = plan.securement;
    $("secureOut").innerHTML = "<span>Stretch film</span><span>" + plan.film.gauge + " gauge, " + plan.film.method + "</span>"
      + "<span>Estimated wraps</span><span>" + plan.film.wraps + "</span>"
      + "<span>Film per pallet</span><span>" + plan.film.filmLb.toFixed(2) + " lb</span>"
      + "<span>Corner boards</span><span>" + (s.cornerBoards ? "Yes, four corners" : "No") + "</span>"
      + "<span>Top sheet</span><span>" + (s.topSheet ? "Yes" : "Optional") + "</span>"
      + "<span>Slip sheet</span><span>" + (s.slipSheet ? "Yes" : "Not for this pallet type") + "</span>"
      + "<span>Strapping</span><span>" + (s.strap ? "Yes, load is heavy or fragile" : "Not needed for this estimate") + "</span>";
    var g = plan.sustainability;
    $("greenOut").innerHTML = "<span>Corrugated per pallet</span><span>" + g.corrugatedLb.toFixed(1) + " lb</span>"
      + "<span>Film per pallet</span><span>" + g.filmLb.toFixed(2) + " lb</span>"
      + "<span>Cube utilization</span><span>" + g.cubePct.toFixed(1) + "%</span>"
      + "<span>Lighter film option</span><span>" + plan.film.lightGauge + " gauge high-performance pre-stretch, " + g.lightFilmLb.toFixed(2) + " lb</span>"
      + "<span>Plastic reduction vs this wrap</span><span>" + g.plasticReductionPct.toFixed(0) + "%</span>"
      + "<span>Right-sized box vs 1 in larger</span><span>" + g.corrugatedLb.toFixed(1) + " lb vs " + g.oversizedCorrugatedLb.toFixed(1) + " lb corrugated</span>";
    $("greenNote").textContent = "California SB 54 sets packaging goals that include making covered single-use packaging recyclable or compostable and cutting plastic packaging 25% by 2032. This panel only compares material weight. It is not legal advice. Ask Driven about PCR film and recyclable board. Corrugated weight assumes about 0.11 lb per sq ft for single wall and 0.18 lb per sq ft for double wall.";
  }
  document.querySelectorAll("input,select").forEach(function (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  render();
})();
