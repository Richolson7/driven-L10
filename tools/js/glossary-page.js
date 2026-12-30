(function () {
  var G = window.DrivenGlossary;
  var list = document.getElementById("glossList");
  var input = document.getElementById("glossSearch");
  var status = document.getElementById("glossStatus");
  function render() {
    var rows = G.search(input.value);
    status.textContent = rows.length + (rows.length === 1 ? " term" : " terms");
    var html = "";
    var letter = "";
    rows.forEach(function (item) {
      var next = item.term.charAt(0).toUpperCase();
      if (next !== letter) {
        letter = next;
        html += '<p class="gloss-letter">' + letter + "</p>";
      }
      html += '<article class="gloss-item" id="' + item.term.toLowerCase().replace(/[^a-z0-9]+/g, "-") + '"><h2>' + item.term + "</h2><p>" + item.def + "</p></article>";
    });
    list.innerHTML = html || "<p>No terms match that search.</p>";
  }
  input.addEventListener("input", render);
  render();
})();
