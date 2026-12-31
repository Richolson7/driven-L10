(function () {
  var page = location.pathname.split("/").pop() || "index.html";
  if (page === "glossary.html" || page === "index.html" || page === "questionnaire.html") return;
  var main = document.querySelector("main");
  if (!main) return;

  var notes = {
    "bag-calculator.html": "a 12 × 15 in flat bag at 2 mil, holding a 10 × 6 × 3 in product.",
    "box-calculator.html": "a 10 × 6 × 3 in product that weighs 8 lb and will be stacked.",
    "unit-converter.html": "1,440 square inches, 80 gauge film, and a price of $1.50 per lb.",
    "pallet-builder.html": "12 × 10 × 8 in boxes on a 48 × 40 pallet, up to 60 in and 2,000 lb.",
    "pallet-calculator.html": "the same 12 × 10 × 8 in cases on a 48 × 40 pallet.",
    "truck-load-builder.html": "six 48 × 40 pallets, 50 in high and 800 lb each.",
    "delivery-zone.html": "ZIP 54022, River Falls, WI.",
    "send-drawing.html": "a note that says what the drawing is for. Clear it before you send your own file.",
    "pack-my-pallet.html": "a 6 × 4 × 3 in product at 1.2 lb, 12 units per case, on a 48 × 40 pallet.",
    "epr-fee-estimator.html": "Oregon selected, with 10,000 lb of corrugated and 2,000 lb of stretch film.",
    "switch-and-save.html": "a current line at 8 units a minute and a proposed line at 14 units a minute."
  };

  if (page === "delivery-zone.html") {
    var query = document.getElementById("query");
    if (query && !query.value) query.value = "54022";
  }
  if (page === "send-drawing.html") {
    var notesEl = document.querySelector("#drawForm textarea[name='notes']");
    if (notesEl && !notesEl.value) notesEl.value = "Example: custom bag drawing for a 12 × 15 in printed bag.";
  }

  var fields = function () {
    return [].slice.call(main.querySelectorAll("input, select, textarea")).filter(function (el) {
      return el.type !== "hidden" && el.name !== "website" && !el.closest(".hp");
    });
  };

  var defaults = fields().map(function (el) {
    return { el: el, value: el.value, checked: el.checked };
  });

  var bar = document.createElement("div");
  bar.className = "example-bar";
  bar.innerHTML = "<p><strong>Example</strong> This page starts with " + (notes[page] || "sample numbers") + " Change the numbers, or clear them and enter your own.</p>"
    + '<button type="button" class="ghost" id="clearExample">Clear</button>'
    + '<a href="glossary.html" data-embed-keep>Packaging glossary</a>';
  var lede = main.querySelector(".lede");
  if (lede && lede.nextSibling) main.insertBefore(bar, lede.nextSibling);
  else main.insertBefore(bar, main.firstChild);

  function isExample() {
    return defaults.every(function (item) {
      if (!item.el.isConnected) return true;
      if (item.el.type === "checkbox") return item.el.checked === item.checked;
      return item.el.value === item.value;
    });
  }
  function refresh() {
    bar.hidden = !isExample();
  }
  bar.querySelector("#clearExample").onclick = function () {
    fields().forEach(function (el) {
      if (el.type === "checkbox") el.checked = false;
      else if (el.type === "file") el.value = "";
      else el.value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    refresh();
  };
  main.addEventListener("input", refresh);
  main.addEventListener("change", refresh);
  refresh();
})();
