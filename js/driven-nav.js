/* Shared top header for every Driven staff page. */
(function (root) {
  var ITEMS = [
    { id: "tasks", label: "Task Tracker", href: "index.html#tasks", panel: "tasks" },
    { id: "meeting", label: "Level 10", href: "index.html#meeting", panel: "meeting" },
    { id: "huddle", label: "Morning Huddle", href: "huddle.html" },
    { id: "crm", label: "CRM", href: "crm.html?view=sales-marketing" },
    { id: "vendors", label: "Vendor Portal", href: "vendors.html" },
    { id: "scorecard", label: "Scorecard", href: "index.html#l10", panel: "l10" },
    { id: "print", label: "Print", href: "print-scorecard.html" },
    { id: "command", label: "Command Center", href: "https://richolson7.github.io/commandcentralDSTB/", commandCenter: true },
    { id: "ground", label: "The Ground Up System v7", href: "https://lifeos-v7-iota.vercel.app", groundUp: true, newTab: true }
  ];
  var COMMAND_CENTER_EMAILS = {
    "rich@drivensol.com": true,
    "drdanyoung79@gmail.com": true,
    "josh@drivensol.com": true
  };
  var commandCenterEmail = "";
  var LOGO = "assets/logo-navbar-neon-39ff14.png";
  var SITE = "https://drivensol.com";

  function canSeeCommandCenter(email) {
    return !!COMMAND_CENTER_EMAILS[String(email || "").trim().toLowerCase()];
  }

  function canSeeGroundUp(email) {
    return String(email || "").trim().toLowerCase() === "rich@drivensol.com";
  }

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
    if (hash === "l10" || hash === "scorecard" || hash === "ops") return "scorecard";
    if (hash === "meeting" || hash === "tasks") return hash;
    if (root.currentPanel === "l10" || root.currentPanel === "ops") return "scorecard";
    if (root.currentPanel) return root.currentPanel;
    return "tasks";
  }

  function linkHtml(current) {
    return ITEMS.filter(function (item) {
      if (item.commandCenter && !canSeeCommandCenter(commandCenterEmail)) return false;
      if (item.groundUp && !canSeeGroundUp(commandCenterEmail)) return false;
      return true;
    }).map(function (item) {
      var currentAttr = item.id === current ? ' aria-current="page"' : "";
      var tabAttr = item.newTab ? ' target="_blank" rel="noopener noreferrer"' : "";
      return '<a href="' + item.href + '" data-nav="' + item.id + '"' + currentAttr + tabAttr + ">" + item.label + "</a>";
    }).join("");
  }

  function headerHtml() {
    return '<a class="driven-logo" href="' + SITE + '" aria-label="Driven Solutions website">' +
      '<img src="' + LOGO + '" alt="Driven Solutions" width="92" height="69">' +
      "</a>" +
      '<nav class="driven-nav" id="driven-nav" aria-label="Driven"></nav>';
  }

  function measure() {
    var header = document.getElementById("driven-site-header");
    if (!header) return;
    var height = Math.ceil(header.getBoundingClientRect().height);
    if (height > 0) document.documentElement.style.setProperty("--driven-header-h", height + "px");
  }

  function ensureHeader() {
    var header = document.getElementById("driven-site-header");
    if (!header) {
      header = document.createElement("header");
      header.className = "driven-site-header";
      header.id = "driven-site-header";
      document.body.insertBefore(header, document.body.firstChild);
    } else if (header.parentNode === document.body && document.body.firstChild !== header) {
      document.body.insertBefore(header, document.body.firstChild);
    }
    if (!header.querySelector(".driven-logo") || !header.querySelector("#driven-nav")) {
      header.innerHTML = headerHtml();
    }
    Array.prototype.forEach.call(document.querySelectorAll(".driven-nav"), function (mount) {
      if (!header.contains(mount)) mount.remove();
    });
    return header;
  }

  function pointLogo(header) {
    var logo = header && header.querySelector(".driven-logo");
    if (!logo) return;
    logo.setAttribute("href", SITE);
    logo.setAttribute("aria-label", "Driven Solutions website");
  }

  function render() {
    var header = ensureHeader();
    pointLogo(header);
    var mount = header.querySelector("#driven-nav");
    if (mount) mount.innerHTML = linkHtml(currentId());
    measure();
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

  function readSessionEmail() {
    var db = root.CRMDB && root.CRMDB.db;
    if (!db || !db.auth || !db.auth.getSession) return Promise.resolve("");
    return db.auth.getSession().then(function (res) {
      var session = res && res.data && res.data.session;
      return String((session && session.user && session.user.email) || "").trim();
    }).catch(function () { return ""; });
  }

  function applySessionEmail(email) {
    commandCenterEmail = String(email || "").trim();
    render();
  }

  var PREFETCH = {
    huddle: [
      "huddle.html",
      "js/crm-session-boot.js",
      "js/crm-db.js",
      "js/crm-auth.js",
      "js/driven-page-cache.js",
      "js/huddle-score.js",
      "js/huddle-scorecard.js",
      "js/huddle-tasks.js",
      "js/huddle-calendar.js",
      "js/huddle.js"
    ],
    crm: [
      "crm.html?view=sales-marketing",
      "js/crm-session-boot.js",
      "js/crm-db.js",
      "js/crm-auth.js",
      "js/driven-page-cache.js",
      "js/crm-app.js",
      "js/crm-quote.js",
      "js/crm-today.js"
    ],
    vendors: [
      "vendors.html",
      "js/crm-session-boot.js",
      "js/crm-db.js",
      "js/crm-auth.js",
      "js/driven-page-cache.js",
      "js/staff-gate.js",
      "js/crm-vendors.js",
      "js/vendors-shell.js"
    ]
  };
  var prefetched = {};

  function prefetchHref(href) {
    if (!href || prefetched[href]) return;
    prefetched[href] = true;
    try {
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.href = href;
      document.head.appendChild(link);
    } catch (e) {}
    try { fetch(href, { credentials: "same-origin" }).catch(function () {}); } catch (e2) {}
  }

  function prefetchPage(id) {
    (PREFETCH[id] || []).forEach(prefetchHref);
  }

  function prefetchOthers() {
    var current = currentId();
    ["huddle", "crm", "vendors"].forEach(function (id) {
      if (id !== current) prefetchPage(id);
    });
  }

  function onPrefetchHint(event) {
    var link = event.target.closest && event.target.closest(".driven-nav a");
    if (!link) return;
    prefetchPage(link.getAttribute("data-nav"));
  }

  function boot() {
    render();
    document.addEventListener("click", onClick);
    document.addEventListener("mouseover", onPrefetchHint);
    document.addEventListener("touchstart", onPrefetchHint, { passive: true });
    root.addEventListener("hashchange", render);
    root.addEventListener("resize", measure);
    readSessionEmail().then(applySessionEmail);
    var db = root.CRMDB && root.CRMDB.db;
    if (db && db.auth && db.auth.onAuthStateChange) {
      db.auth.onAuthStateChange(function (_event, session) {
        applySessionEmail(session && session.user && session.user.email);
      });
    }
    if (typeof root.requestIdleCallback === "function") root.requestIdleCallback(prefetchOthers, { timeout: 1500 });
    else setTimeout(prefetchOthers, 800);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
  }

  var api = {
    items: ITEMS,
    logo: LOGO,
    site: SITE,
    render: render,
    currentId: currentId,
    linkHtml: linkHtml,
    headerHtml: headerHtml,
    canSeeCommandCenter: canSeeCommandCenter,
    canSeeGroundUp: canSeeGroundUp,
    commandCenterEmails: COMMAND_CENTER_EMAILS
  };
  root.DrivenNav = api;
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
})(typeof window !== "undefined" ? window : this);
