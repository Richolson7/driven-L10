(function () {
  if (!document.querySelector('link[rel="icon"]')) {
    var icon = document.createElement("link");
    icon.rel = "icon";
    icon.href = "../icons/icon-crm-180.png";
    document.head.appendChild(icon);
  }
  var embed = new URLSearchParams(location.search).get("embed") === "1";
  if (embed) document.body.classList.add("embed");
  var page = (location.pathname.split("/").pop() || "index.html");
  var items = [
    ["index.html", "Tools"],
    ["bag-calculator.html", "Bag calculator"],
    ["box-calculator.html", "Box calculator"],
    ["unit-converter.html", "MSI & unit converter"],
    ["pallet-builder.html", "Pallet builder"],
    ["pallet-calculator.html", "Pallet calculator"],
    ["truck-load-builder.html", "Truck load builder"],
    ["delivery-zone.html", "Delivery zone"],
    ["send-drawing.html", "Send a drawing"]
  ];
  var nav = document.querySelector(".site-header nav");
  if (nav) {
    nav.innerHTML = items.map(function (item) {
      var href = item[0] + (embed ? "?embed=1" : "");
      var current = page === item[0] ? ' aria-current="page"' : "";
      return '<a href="' + href + '" data-embed-keep' + current + ">" + item[1] + "</a>";
    }).join("");
  }
  document.querySelectorAll("[data-embed-keep]").forEach(function (a) {
    if (!embed) return;
    var href = a.getAttribute("href") || "";
    if (/^https?:\/\//i.test(href)) return;
    var url = new URL(href, location.href);
    url.searchParams.set("embed", "1");
    a.setAttribute("href", url.pathname.split("/").pop() + url.search);
  });
})();
