/* Shared top nav for every Driven staff page. */
(function (root) {
  var ITEMS = [
    { id: "tasks", label: "Task Tracker", href: "index.html#tasks", panel: "tasks" },
    { id: "meeting", label: "Level 10", href: "index.html#meeting", panel: "meeting" },
    { id: "huddle", label: "Morning Huddle", href: "huddle.html" },
    { id: "crm", label: "CRM", href: "crm.html?view=sales-marketing" },
    { id: "vendors", label: "Vendor Portal", href: "vendors.html" },
    { id: "ops", label: "Ops", href: "index.html#ops", panel: "ops" },
    { id: "scorecard", label: "Scorecard", href: "index.html#l10", panel: "l10" },
    { id: "print", label: "Print", href: "print-scorecard.html" }
  ];

  function pageName() {
    var path = (location.pathname || "").split("/").pop() || "index.html";
    return path;
  }

  function currentId() {
    var page = pageName();
    if (page === "crm.html") return "crm";
    if (page === "vendors.html") return "vendors";
    if (page === "huddle.html") return "huddle";
    if (page === "print-scorecard.html") return "print";
    var hash = (location.hash || "").replace(/^#/, "");
    if (hash === "l10" || hash === "scorecard") return "scorecard";
    if (hash === "meeting" || hash === "ops" || hash === "tasks") return hash;
    if (root.currentPanel === "l10") return "scorecard";
    if (root.currentPanel) return root.currentPanel;
    return "tasks";
  }

  function linkHtml(current) {
    return ITEMS.map(function (item) {
      var currentAttr = item.id === current ? ' aria-current="page"' : "";
      return '<a href="' + item.href + '" data-nav="' + item.id + '"' + currentAttr + ">" + item.label + "</a>";
    }).join("");
  }

  function render() {
    var mounts = document.querySelectorAll(".driven-nav");
    if (!mounts.length) return;
    var html = linkHtml(currentId());
    mounts.forEach(function (mount) { mount.innerHTML = html; });
  }

  function onClick(event) {
    var link = event.target.closest && event.target.closest(".driven-nav a");
    if (!link) return;
    var id = link.getAttribute("data-nav");
    var item = ITEMS.filter(function (row) { return row.id === id; })[0];
    if (!item || !item.panel) return;
    if (pageName() !== "index.html" && pageName() !== "") return;
    if (typeof root.showPanel !== "function") return;
    event.preventDefault();
    root.showPanel(item.panel);
    render();
  }

  function boot() {
    render();
    document.addEventListener("click", onClick);
    root.addEventListener("hashchange", render);
  }

  root.DrivenNav = { items: ITEMS, render: render, currentId: currentId, linkHtml: linkHtml };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(typeof window !== "undefined" ? window : this);
