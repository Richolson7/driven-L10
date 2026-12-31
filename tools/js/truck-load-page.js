(function () {
  var T = window.TruckLoad;
  var rowsEl = document.getElementById("rows");
  var rows = [{ type: "GMA 48×40", l: 48, w: 40, h: 50, qty: 6, wt: 800, stackable: false }];
  function inputs() { return { rows: rows }; }
  function renderRows() {
    rowsEl.innerHTML = rows.map(function (row, i) {
      return '<div class="card" style="margin-bottom:10px"><div class="row">'
        + '<label>Type<input data-i="' + i + '" data-f="type" value="' + String(row.type || "").replace(/"/g, "") + '"></label>'
        + '<label>Length in<input data-i="' + i + '" data-f="l" type="number" step="any" value="' + row.l + '"></label>'
        + '<label>Width in<input data-i="' + i + '" data-f="w" type="number" step="any" value="' + row.w + '"></label>'
        + '<label>Height in<input data-i="' + i + '" data-f="h" type="number" step="any" value="' + row.h + '"></label>'
        + '<label>Qty<input data-i="' + i + '" data-f="qty" type="number" step="1" value="' + row.qty + '"></label>'
        + '<label>Weight lb each<input data-i="' + i + '" data-f="wt" type="number" step="any" value="' + row.wt + '"></label>'
        + '</div><label style="flex-direction:row;align-items:center;gap:8px"><input data-i="' + i + '" data-f="stackable" type="checkbox" ' + (row.stackable ? "checked" : "") + ' style="width:auto;min-height:0"> Stackable</label>'
        + (rows.length > 1 ? '<button type="button" class="ghost" data-del="' + i + '">Remove</button>' : "")
        + "</div>";
    }).join("");
    rowsEl.querySelectorAll("[data-f]").forEach(function (el) {
      el.addEventListener("input", onField);
      el.addEventListener("change", onField);
    });
    rowsEl.querySelectorAll("[data-del]").forEach(function (btn) {
      btn.onclick = function () { rows.splice(+btn.dataset.del, 1); renderRows(); render(); };
    });
  }
  function onField(ev) {
    var el = ev.target;
    var i = +el.dataset.i;
    var f = el.dataset.f;
    rows[i][f] = el.type === "checkbox" ? el.checked : (f === "type" ? el.value : el.value);
    render();
  }
  function render() {
    var result = T.build(rows.map(function (r) {
      return { type: r.type, l: +r.l, w: +r.w, h: +r.h, qty: +r.qty, wt: +r.wt, stackable: !!r.stackable };
    }));
    document.getElementById("truckOut").innerHTML =
      "<span>Pallets loaded</span><span>" + result.totalPallets + " of " + result.askedPallets + "</span>"
      + "<span>Weight vs payload</span><span>" + result.askedWt.toFixed(0) + " / 12,000 lb (" + (result.wtUtil * 100).toFixed(1) + "%)</span>"
      + "<span>Floor used</span><span>" + (result.floorUtil * 100).toFixed(1) + "%</span>"
      + "<span>Cube used</span><span>" + (result.cubeUtil * 100).toFixed(1) + "%</span>"
      + "<span>Load</span><span class='" + (result.fits ? "ok" : "warn") + "'>" + (result.fits ? "fits" : "check warnings") + "</span>";
    document.getElementById("capOut").innerHTML = result.rows.map(function (r, i) {
      return "<p>Row " + (i + 1) + ": " + r.cap.floorFit + " fit floor-loaded, " + r.cap.stackedFit + " fit stacked (" + r.cap.stack + " high). Best footprint " + r.cap.bestL + " × " + r.cap.bestW + " in.</p>";
    }).join("");
    document.getElementById("warns").innerHTML = result.warnings.map(function (w) { return "<p class='warn'>" + w + "</p>"; }).join("");
    document.getElementById("topView").innerHTML = T.svgTop(result);
    document.getElementById("sideView").innerHTML = T.svgSide(result);
    window.__truckResult = result;
  }
  async function gated(intent, after) {
    document.getElementById("truckStatus").textContent = "";
    try {
      await DrivenLead.requireLead({ intent: intent, tool: "truck-load-builder", inputs: inputs(), title: intent === "quote" ? "Request a quote" : "Email required" });
      after();
    } catch (e) {
      if (e && e.message !== "cancelled") document.getElementById("truckStatus").textContent = "Could not finish that request.";
    }
  }
  var saved = DrivenLead.loadBuild("truck-load-builder");
  if (saved && saved.rows && saved.rows.length) rows = saved.rows;
  document.getElementById("addRow").onclick = function () {
    rows.push({ type: "Custom", l: 48, w: 40, h: 48, qty: 1, wt: 500, stackable: false });
    renderRows();
    render();
  };
  document.getElementById("saveBtn").onclick = function () { gated("save", function () { DrivenLead.saveBuild("truck-load-builder", inputs()); document.getElementById("truckStatus").textContent = "Build saved on this device."; }); };
  document.getElementById("pdfBtn").onclick = function () {
    gated("pdf", function () {
      var r = window.__truckResult;
      DrivenPdf.download("driven-truck-load.pdf", "Truck load sheet", [
        "Truck 284 x 98 x 89 in, payload 12,000 lb",
        document.getElementById("truckOut").innerText.replace(/\n/g, " · "),
        document.getElementById("capOut").innerText,
        (r && r.warnings.join(" ")) || "No warnings."
      ]);
      document.getElementById("truckStatus").textContent = "Sheet downloaded.";
    });
  };
  document.getElementById("quoteBtn").onclick = function () { gated("quote", function () { document.getElementById("truckStatus").textContent = "Quote request sent. Driven will follow up."; }); };
  renderRows();
  render();
})();
