/* Sign-in shell for the vendor portal. Same Supabase session as the CRM. */
(function () {
  "use strict";
  if (!window.CRMDB || !CRMDB.db) return;

  var email = "";
  var name = "";
  var companies = [];
  var theme = "dark";

  function $(id) { return document.getElementById(id); }
  function toast(msg, kind) {
    var box = $("toasts");
    if (!box) return;
    var t = document.createElement("div");
    t.className = "toast" + (kind ? " " + kind : "");
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, kind === "bad" ? 7000 : 3600);
  }
  function applyTheme(next) {
    theme = next === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    var btn = $("themeBtn");
    if (btn) btn.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    try { localStorage.setItem("driven-crm-theme", theme); } catch (e) {}
  }
  function closeDrawer() {
    var d = $("drawer");
    if (!d) return;
    d.classList.remove("open");
    d.setAttribute("aria-hidden", "true");
    var s = $("scrim");
    if (s) s.classList.remove("open");
  }
  function openDrawer(html, wide) {
    var d = $("drawer");
    d.innerHTML = html;
    d.classList.toggle("wide", !!wide);
    d.classList.add("open");
    d.setAttribute("aria-hidden", "false");
    $("scrim").classList.add("open");
  }
  function closeModal() { $("modal").classList.remove("open"); }
  function openModal(html) { $("mbox").innerHTML = html; $("modal").classList.add("open"); }

  window.CRMHooks = {
    toast: toast,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    openModal: openModal,
    closeModal: closeModal,
    meName: function () { return name || ""; },
    email: function () { return email || ""; },
    companies: function () { return companies; },
    render: function () { if (window.CRMVendors) CRMVendors.render(); },
    setView: function (view) {
      if (view === "calculator") {
        try { sessionStorage.setItem("driven-calc-return", "vendors.html"); } catch (e) {}
        location.href = "crm.html?view=calculator&from=vendors";
        return;
      }
      else location.href = "crm.html" + (view ? "?view=" + encodeURIComponent(view) : "");
    }
  };

  CRMDB.onError(function (text) { toast(text, "bad"); });

  async function loadCompanies() {
    var cols = "id,name,kind,custom,owner,last_contact_at,notes";
    var res = await CRMDB.db.from("crm_companies").select(cols + ",archived_at").order("name");
    if (res.error) res = await CRMDB.db.from("crm_companies").select(cols).order("name");
    companies = res.error ? [] : (res.data || []).filter(function (c) { return !c.archived_at; });
    companies.sort(function (a, b) { return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base", numeric: true }); });
  }
  async function loadMe(session) {
    email = (session.user && session.user.email) || "";
    name = "";
    var team = await CRMDB.db.from("crm_team").select("name,email,active").eq("active", true);
    var rows = team.error ? [] : (team.data || []);
    var mine = window.StaffGate ? StaffGate.match(email, rows) : rows.filter(function (r) { return String(r.email || "").toLowerCase() === email.toLowerCase(); })[0];
    if (!mine) return false;
    name = mine.name || email.split("@")[0] || "Teammate";
    var label = $("whoLabel");
    if (label) label.textContent = "Signed in as " + name;
    return true;
  }
  function paintVendorCache(session) {
    if (!window.DrivenPageCache || !window.CRMVendors || !CRMVendors.restore) return false;
    var addr = String((session && session.user && session.user.email) || "").trim();
    var cached = DrivenPageCache.get("vendors", addr);
    if (!cached || !cached.vendors) return false;
    email = addr;
    name = cached.name || "";
    companies = cached.companies || [];
    CRMVendors.restore(cached.vendors);
    var label = $("whoLabel");
    if (label && name) label.textContent = "Signed in as " + name;
    document.documentElement.classList.add("crm-has-session");
    $("authGate").hidden = true;
    $("shell").hidden = false;
    CRMVendors.render();
    return true;
  }
  async function enter(session) {
    if (!session) return;
    paintVendorCache(session);
    var allowed = await loadMe(session);
    if (!allowed) {
      if (window.CRMAuth) CRMAuth.hold(true);
      try { await CRMDB.db.auth.signOut(); } catch (e) {}
      if (window.DrivenPageCache) DrivenPageCache.clear(email);
      document.documentElement.classList.remove("crm-has-session");
      $("shell").hidden = true;
      $("authGate").hidden = false;
      if (window.CRMAuth) {
        CRMAuth.setMessage((email || "That address") + " is not an active Driven team address.", "bad");
        CRMAuth.hold(false);
      }
      return;
    }
    await Promise.all([
      window.CRMCommissions ? CRMCommissions.load() : null,
      loadCompanies(),
      window.CRMSupply ? CRMSupply.load() : null,
      window.CRMVendors ? CRMVendors.load() : null
    ]);
    document.documentElement.classList.add("crm-has-session");
    $("authGate").hidden = true;
    $("shell").hidden = false;
    if (window.CRMVendors) CRMVendors.render();
    if (window.DrivenPageCache && window.CRMVendors && CRMVendors.snapshot) {
      DrivenPageCache.set("vendors", { name: name, companies: companies, vendors: CRMVendors.snapshot() }, email);
    }
    var seen = "";
    try { seen = localStorage.getItem("driven-vendors-tour-seen") || ""; } catch (e) {}
    if (!seen && window.CRMVendors && CRMVendors.tour) CRMVendors.tour();
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-act]");
    if (a && a.dataset.act === "mclose") { closeModal(); return; }
    if (a && a.dataset.act === "close") { closeDrawer(); return; }
    if (e.target.id === "scrim") closeDrawer();
    if (e.target.id === "modal") closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if ($("modal").classList.contains("open")) closeModal();
    else closeDrawer();
  });

  function boot() {
    try { theme = localStorage.getItem("driven-crm-theme") || "dark"; } catch (e) { theme = "dark"; }
    applyTheme(theme);
    var themeBtn = $("themeBtn");
    if (themeBtn) themeBtn.addEventListener("click", function () { applyTheme(theme === "dark" ? "light" : "dark"); });
    var tourBtn = $("tourBtn");
    if (tourBtn) tourBtn.addEventListener("click", function () { if (window.CRMVendors && CRMVendors.tour) CRMVendors.tour(); });
    var out = $("signOutBtn");
    if (out) out.addEventListener("click", function () {
      if (window.DrivenPageCache) DrivenPageCache.clear();
      CRMDB.db.auth.signOut();
    });
    if (!window.CRMAuth) {
      var msg = $("gateMsg");
      if (msg) msg.textContent = "The sign-in script did not load. Reload the page.";
      return;
    }
    CRMAuth.bind({
      place: "vendor portal",
      onSession: function (session) { enter(session); },
      onSignedOut: function () {
        document.documentElement.classList.remove("crm-has-session");
        $("shell").hidden = true;
        $("authGate").hidden = false;
        closeDrawer();
        closeModal();
      },
      onRecovery: function () {
        document.documentElement.classList.remove("crm-has-session");
        $("shell").hidden = true;
        $("authGate").hidden = false;
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
