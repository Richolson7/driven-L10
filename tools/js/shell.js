(function () {
  var embed = new URLSearchParams(location.search).get("embed") === "1";
  if (embed) document.body.classList.add("embed");
  document.querySelectorAll("[data-embed-keep]").forEach(function (a) {
    if (!embed) return;
    var url = new URL(a.getAttribute("href"), location.href);
    url.searchParams.set("embed", "1");
    a.setAttribute("href", url.pathname.split("/").pop() + url.search);
  });
})();
