(function () {
  var E = window.EprFees;
  var stateBox = document.getElementById("stateList");
  var poundsBox = document.getElementById("poundFields");
  stateBox.innerHTML = E.states.map(function (s) {
    return '<label class="check"><input type="checkbox" data-state="' + s.id + '"' + (s.id === "OR" ? " checked" : "") + "> " + s.name + " · " + s.status + " · " + s.feeStart + "</label>";
  }).join("");
  poundsBox.innerHTML = E.materials.map(function (m) {
    var sample = m.id === "corrugated" ? "10000" : m.id === "stretch" ? "2000" : "0";
    return '<label>' + m.label + ' lb<input data-lb="' + m.id + '" type="number" step="any" value="' + sample + '"></label>';
  }).join("");

  function selected() {
    return [].map.call(document.querySelectorAll("[data-state]:checked"), function (el) { return el.getAttribute("data-state"); });
  }
  function pounds() {
    var out = {};
    document.querySelectorAll("[data-lb]").forEach(function (el) { out[el.getAttribute("data-lb")] = el.value; });
    return out;
  }
  function overrides() {
    var out = {};
    document.querySelectorAll("[data-rate]").forEach(function (el) { out[el.getAttribute("data-rate")] = el.value; });
    return out;
  }
  function render() {
    var result = E.estimate({
      states: selected(),
      pounds: pounds(),
      overrides: overrides(),
      includeCaPlastic: document.getElementById("caPlastic").checked
    });
    var html = "";
    result.lines.forEach(function (line) {
      if (line.unpublished) {
        html += "<p><strong>" + line.state.name + ":</strong> not yet published. No fee is calculated.</p>";
        return;
      }
      html += "<p><strong>" + line.state.name + " · " + line.material.label + "</strong><br>"
        + line.lb + " lb × <input data-rate='" + line.state.id + ":" + line.material.id + "' type='number' step='any' value='" + line.rate + "' style='width:7rem;display:inline-block'> $/lb"
        + " = $" + line.fee.toFixed(2)
        + "<br><span class='formula'>" + line.published.category + ". " + line.state.schedule + ", published " + line.state.publishedOn + ". <a href='" + line.state.source + "'>Source PDF</a>. " + line.state.note + "</span></p>";
    });
    html += "<p><strong>Estimated total $" + result.total.toFixed(2) + "</strong></p>";
    document.getElementById("feeOut").innerHTML = html || "<p>Select a state and enter pounds.</p>";
    document.querySelectorAll("[data-rate]").forEach(function (el) {
      el.addEventListener("change", render);
    });
    var lighter = {};
    var p = pounds();
    Object.keys(p).forEach(function (k) { lighter[k] = p[k]; });
    lighter.stretch = (Number(p.stretch) || 0) * 0.75;
    lighter.film = (Number(p.film) || 0) * 0.75;
    lighter.bags = (Number(p.bags) || 0) * 0.75;
    var alt = E.estimate({ states: selected(), pounds: lighter, includeCaPlastic: document.getElementById("caPlastic").checked });
    var chosen = null;
    result.lines.forEach(function (line) {
      if (chosen || line.unpublished || !line.material) return;
      if (line.material.id === "stretch" || line.material.id === "film") chosen = line;
    });
    if (!chosen) {
      result.lines.forEach(function (line) {
        if (!chosen && !line.unpublished && line.rate != null) chosen = line;
      });
    }
    if (chosen) {
      try {
        localStorage.setItem("driven-epr-rate", JSON.stringify({
          rate: chosen.rate,
          label: chosen.state.name + " " + chosen.material.label
        }));
      } catch (e) {}
    }
    document.getElementById("saveOut").innerHTML = "<span>Current estimate</span><span>$" + result.total.toFixed(2) + "</span>"
      + "<span>After 25% less film and bags</span><span>$" + alt.total.toFixed(2) + "</span>"
      + "<span>Estimated difference</span><span>$" + (result.total - alt.total).toFixed(2) + "</span>";
  }
  document.getElementById("pullPallet").onclick = function () {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem("driven-pack-pallet") || "null"); } catch (e) { saved = null; }
    var status = document.getElementById("feeStatus");
    if (!saved) { status.textContent = "Run Pack my pallet first, then come back."; return; }
    var count = Number(document.getElementById("palletCount").value) || 0;
    document.querySelector('[data-lb="corrugated"]').value = (saved.corrugatedLb * count).toFixed(1);
    document.querySelector('[data-lb="stretch"]').value = (saved.filmLb * count).toFixed(1);
    status.textContent = "Loaded " + count + " pallets from the last Pack my pallet result.";
    render();
  };
  document.querySelectorAll("input").forEach(function (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  render();
})();
