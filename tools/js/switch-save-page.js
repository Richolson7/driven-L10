(function () {
  function $(id) { return document.getElementById(id); }
  function n(id) { return Number($(id).value) || 0; }
  function money(v) {
    return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function side(prefix) {
    return {
      employees: n(prefix + "Emp"), machines: n(prefix + "Mach"), upm: n(prefix + "Upm"),
      usageK: n(prefix + "Use"), rate: n(prefix + "Rate"), cost: n(prefix + "Cost"),
      wastePct: n(prefix + "Waste"), parts: n(prefix + "Parts"), repairLabor: n(prefix + "Rep")
    };
  }
  function render() {
    var out = SwitchSave.calc({
      current: side("c"), proposed: side("p"),
      equipCost: n("equip"), proposedMachines: n("pMach"),
      palletsPerYear: n("pallets"),
      filmLbCurrent: n("filmLbC"), filmLbProposed: n("filmLbP"),
      filmPriceCurrent: n("filmPC"), filmPriceProposed: n("filmPP"),
      freightPerPallet: n("freight"), cubeChangePct: n("cube"), eprRate: n("epr")
    });
    $("roiOut").innerHTML = "<span>Current annual cost</span><span>" + money(out.current.total) + "</span>"
      + "<span>Proposed annual cost</span><span>" + money(out.proposed.total) + "</span>"
      + "<span>Process savings</span><span>" + money(out.processSavings) + "</span>"
      + "<span>Film savings</span><span>" + money(out.filmSavings) + "</span>"
      + "<span>Freight savings</span><span>" + money(out.freightSavings) + "</span>"
      + "<span>EPR savings</span><span>" + money(out.eprSavings) + "</span>"
      + "<span>Annual savings</span><span>" + money(out.annualSavings) + "</span>"
      + "<span>Equipment investment</span><span>" + money(out.investment) + "</span>"
      + "<span>Payback</span><span>" + (out.paybackMonths == null ? "No payback. Savings are not above zero." : out.paybackMonths.toFixed(1) + " months") + "</span>"
      + "<span>ROI</span><span>" + (out.roiPct == null ? "—" : out.roiPct.toFixed(1) + "%") + "</span>"
      + "<span>3-year savings</span><span>" + money(out.threeYearSavings) + "</span>"
      + "<span>3-year net after equipment</span><span>" + money(out.threeYearNet) + "</span>";
  }
  $("pullEpr").onclick = function () {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem("driven-epr-rate") || "null"); } catch (e) { saved = null; }
    if (!saved || saved.rate == null) {
      $("eprStatus").textContent = "Open the EPR estimator first, then come back.";
      return;
    }
    $("epr").value = saved.rate;
    $("eprStatus").textContent = "Using " + saved.label + " at $" + Number(saved.rate).toFixed(3) + "/lb.";
    render();
  };
  document.querySelectorAll("input").forEach(function (el) {
    el.addEventListener("input", render);
  });
  render();
})();
