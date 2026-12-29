/* Turn scorecard canvases into images so print keeps the charts. */
(function (root) {
  function chartsIn(scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll("canvas"));
  }

  function prepare(scope) {
    chartsIn(scope).forEach(function (canvas) {
      if (canvas.dataset.printReady === "1") return;
      try {
        var chart = root.Chart && root.Chart.getChart ? root.Chart.getChart(canvas) : null;
        if (chart) {
          chart.options.animation = false;
          chart.resize();
          chart.update("none");
        }
        if (!canvas.width || !canvas.height) return;
        var img = document.createElement("img");
        img.className = "chart-print-img";
        img.alt = canvas.getAttribute("aria-label") || "Scorecard chart";
        img.src = canvas.toDataURL("image/png");
        canvas.insertAdjacentElement("afterend", img);
        canvas.classList.add("chart-print-source");
        canvas.dataset.printReady = "1";
      } catch (err) {}
    });
  }

  function clear(scope) {
    var rootEl = scope || document;
    Array.prototype.forEach.call(rootEl.querySelectorAll(".chart-print-img"), function (img) {
      img.remove();
    });
    chartsIn(rootEl).forEach(function (canvas) {
      canvas.classList.remove("chart-print-source");
      delete canvas.dataset.printReady;
    });
  }

  root.L10Print = { prepare: prepare, clear: clear };
})(typeof window !== "undefined" ? window : this);
