/* CRM Bids tab.
   Reads and writes public.crm_bids. The table, check constraint, updated_at
   trigger, and crm_team_all policy already exist. This file does not change
   the schema and does not delete rows.
   Due dates display in America/Chicago. Date-only bids hide the clock time. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMBids = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STATUSES = ["New", "Reviewing", "Pricing", "Ready for Rich", "Submitted", "Won", "Lost", "No-go", "Expired"];
  var CLOSED = { Submitted: 1, Won: 1, Lost: 1, "No-go": 1, Expired: 1 };
  var GO_CHOICES = ["", "Go", "No-go", "Hold"];

  var B = {
    rows: [],
    note: "",
    loaded: false,
    q: "",
    scope: "open",
    status: "",
    owner: "",
    editing: null
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function hooks() { return window.CRMHooks || null; }
  function toast(msg, kind) {
    if (hooks() && CRMHooks.toast) CRMHooks.toast(msg, kind);
  }
  function isClosed(status) { return !!CLOSED[status]; }
  function isOpen(row) { return row && !isClosed(row.status); }

  function chicagoParts(value) {
    if (value == null || value === "") return null;
    var text = String(value).trim();
    var date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(text + "T12:00:00Z") : new Date(text);
    if (isNaN(date.getTime())) return null;
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    function get(type) {
      var hit = parts.find(function (p) { return p.type === type; });
      return hit ? hit.value : "";
    }
    return {
      ymd: get("year") + "-" + get("month") + "-" + get("day"),
      hour: get("hour") === "24" ? "00" : get("hour"),
      minute: get("minute")
    };
  }
  function chicagoDay(value) {
    var parts = chicagoParts(value);
    return parts ? parts.ymd : "";
  }
  function todayChicago(now) {
    return chicagoDay(now || new Date());
  }
  function daysBetween(fromYmd, toYmd) {
    if (!fromYmd || !toYmd) return null;
    var a = Date.parse(fromYmd + "T00:00:00Z");
    var b = Date.parse(toYmd + "T00:00:00Z");
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 864e5);
  }
  function chicagoLocalToIso(ymd, hm) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "")) return null;
    var time = hm && /^\d{2}:\d{2}$/.test(hm) ? hm : "12:00";
    var utc = Date.parse(ymd + "T" + time + ":00Z");
    if (isNaN(utc)) return null;
    for (var i = 0; i < 4; i++) {
      var parts = chicagoParts(new Date(utc).toISOString());
      if (!parts) return null;
      var shown = Date.parse(parts.ymd + "T" + parts.hour + ":" + parts.minute + ":00Z");
      var wanted = Date.parse(ymd + "T" + time + ":00Z");
      var delta = wanted - shown;
      if (!delta) break;
      utc += delta;
    }
    return new Date(utc).toISOString();
  }

  function dueLabel(row) {
    if (!row || !row.due_at) return "—";
    var parts = chicagoParts(row.due_at);
    if (!parts) return "—";
    var date = new Date(parts.ymd + "T12:00:00Z");
    var day = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    if (!row.due_time_stated) return day;
    var hour = +parts.hour;
    var suffix = hour >= 12 ? "PM" : "AM";
    var h12 = hour % 12;
    if (!h12) h12 = 12;
    return day + ", " + h12 + ":" + parts.minute + " " + suffix + " CT";
  }
  function daysLeft(row, now) {
    if (!row || !row.due_at) return null;
    return daysBetween(todayChicago(now), chicagoDay(row.due_at));
  }
  function overdue(row, now) {
    if (!row || !row.due_at || isClosed(row.status)) return false;
    var stamp = now ? new Date(now).getTime() : Date.now();
    if (row.due_time_stated) return new Date(row.due_at).getTime() < stamp;
    return chicagoDay(row.due_at) < todayChicago(now);
  }
  function daysLeftLabel(row, now) {
    var n = daysLeft(row, now);
    if (n == null) return "—";
    if (overdue(row, now) || n < 0) return "Overdue";
    if (n === 0) return "Today";
    return String(n);
  }
  function urgency(row, now) {
    if (!row) return "";
    if (isClosed(row.status)) return "closed";
    if (!row.due_at) return "";
    var n = daysLeft(row, now);
    if (overdue(row, now) || (n != null && n <= 3)) return "soon";
    if (n != null && n <= 7) return "week";
    return "";
  }
  function money(v) {
    if (v == null || v === "") return "—";
    var n = +v;
    if (!isFinite(n)) return "—";
    return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  }
  function safeLink(url) {
    var text = String(url || "").trim();
    if (!/^https?:\/\//i.test(text)) return "";
    return text;
  }
  function ownersFrom(rows, team) {
    var names = [];
    function add(name) {
      var n = String(name || "").trim();
      if (n && names.indexOf(n) < 0) names.push(n);
    }
    (team || []).forEach(function (p) {
      if (p && p.active !== false) add(p.name);
    });
    (rows || []).forEach(function (r) { add(r.owner); });
    names.sort(function (a, b) { return a.localeCompare(b, undefined, { sensitivity: "base" }); });
    return names;
  }
  function matches(row, filter) {
    filter = filter || {};
    var scope = filter.scope || "open";
    if (scope === "open" && isClosed(row.status) && filter.status !== row.status) return false;
    if (scope === "closed" && !isClosed(row.status)) return false;
    if (filter.status && row.status !== filter.status) return false;
    if (filter.owner === "__none__") {
      if (row.owner) return false;
    } else if (filter.owner && row.owner !== filter.owner) return false;
    var q = String(filter.q || "").trim().toLowerCase();
    if (q) {
      var blob = ((row.title || "") + " " + (row.issuer || "") + " " + (row.solicitation_no || "")).toLowerCase();
      if (blob.indexOf(q) < 0) return false;
    }
    return true;
  }
  function sortByDue(list) {
    return (list || []).slice().sort(function (a, b) {
      if (!a.due_at && !b.due_at) return (a.id || 0) - (b.id || 0);
      if (!a.due_at) return 1;
      if (!b.due_at) return -1;
      if (a.due_at < b.due_at) return -1;
      if (a.due_at > b.due_at) return 1;
      return (a.id || 0) - (b.id || 0);
    });
  }
  function shown(rows, filter) {
    return sortByDue((rows || []).filter(function (row) { return matches(row, filter); }));
  }
  function summary(rows, now) {
    var all = rows || [];
    var open = all.filter(isOpen);
    var byStatus = {};
    STATUSES.forEach(function (s) { byStatus[s] = 0; });
    all.forEach(function (r) {
      if (byStatus[r.status] == null) byStatus[r.status] = 0;
      byStatus[r.status] += 1;
    });
    var next = sortByDue(open.filter(function (r) { return r.due_at; }))[0] || null;
    return { open: open.length, byStatus: byStatus, next: next, nextLabel: next ? dueLabel(next) : "—" };
  }
  function blankToNull(v) {
    var s = v == null ? "" : String(v).trim();
    return s ? s : null;
  }
  function parsePrice(v) {
    if (v == null || String(v).trim() === "") return null;
    var n = Number(String(v).replace(/[$,]/g, ""));
    return isFinite(n) ? Math.round(n * 100) / 100 : null;
  }

  function teamList() {
    if (hooks() && CRMHooks.team) return CRMHooks.team() || [];
    return [];
  }
  function companyList() {
    if (hooks() && CRMHooks.companies) return CRMHooks.companies() || [];
    return [];
  }
  function meName() {
    if (hooks() && CRMHooks.meName) return CRMHooks.meName() || "";
    return "";
  }

  async function load() {
    B.note = "";
    if (!window.CRMDB) {
      B.rows = [];
      B.note = "Bids did not load. Reload the page.";
      B.loaded = true;
      return;
    }
    var res = await CRMDB.selectAll("crm_bids");
    if (res.error) {
      B.rows = [];
      B.note = "Bids did not load: " + CRMDB.explain(res.error);
      B.loaded = true;
      return;
    }
    B.rows = res.data || [];
    B.loaded = true;
  }

  function rowById(id) {
    return B.rows.find(function (r) { return +r.id === +id; }) || null;
  }

  function ownerOptions(selected) {
    var names = ownersFrom(B.rows, teamList());
    var html = "<option value=''>Unassigned</option>";
    names.forEach(function (n) {
      html += "<option" + (selected === n ? " selected" : "") + ">" + esc(n) + "</option>";
    });
    if (selected && names.indexOf(selected) < 0) html += "<option selected>" + esc(selected) + "</option>";
    return html;
  }
  function statusOptions(selected) {
    return STATUSES.map(function (s) {
      return "<option" + (selected === s ? " selected" : "") + ">" + esc(s) + "</option>";
    }).join("");
  }
  function goOptions(selected) {
    var html = GO_CHOICES.map(function (s) {
      return "<option value='" + esc(s) + "'" + ((selected || "") === s ? " selected" : "") + ">" + (s || "—") + "</option>";
    }).join("");
    if (selected && GO_CHOICES.indexOf(selected) < 0) html += "<option selected>" + esc(selected) + "</option>";
    return html;
  }
  function companyOptions(selected) {
    var list = companyList().filter(function (c) { return c && !c.archived_at && c.kind !== "vendor"; });
    list.sort(function (a, b) { return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" }); });
    var html = "<option value=''>None</option>";
    list.forEach(function (c) {
      html += "<option value='" + c.id + "'" + (String(selected) === String(c.id) ? " selected" : "") + ">" + esc(c.name) + "</option>";
    });
    return html;
  }

  function titleCell(row) {
    var href = safeLink(row.link);
    var title = esc(row.title || "Untitled bid");
    if (!href) return "<b>" + title + "</b>";
    return "<a href='" + esc(href) + "' target='_blank' rel='noopener noreferrer'><b>" + title + "</b></a>";
  }

  function render() {
    var view = document.getElementById("view");
    if (!view) return;
    if (!B.loaded) {
      view.innerHTML = "<p class='banner'>Loading bids…</p>";
      load().then(function () { if (hooks() && CRMHooks.render) CRMHooks.render(); else render(); });
      return;
    }
    var now = new Date();
    var filter = { q: B.q, scope: B.scope, status: B.status, owner: B.owner };
    var rows = shown(B.rows, filter);
    var sum = summary(B.rows, now);
    var owners = ownersFrom(B.rows, teamList());
    var h = "<div class='sect'><h2>Bids</h2><p class='lead'>Open bids are due first. Submitted, won, lost, no-go, and expired bids stay in Closed. Nothing is deleted from this page.</p>";
    if (B.note) h += "<p class='banner'>" + esc(B.note) + "</p>";
    h += "<div class='stats bid-stats'>";
    h += "<div class='stat'><b>" + sum.open + "</b><span>Open bids</span></div>";
    STATUSES.forEach(function (s) {
      h += "<div class='stat'><b>" + sum.byStatus[s] + "</b><span>" + esc(s) + "</span></div>";
    });
    h += "<div class='stat'><b>" + esc(sum.next ? (sum.next.title || "Next due") : "—") + "</b><span>Next due · " + esc(sum.nextLabel) + "</span></div>";
    h += "</div>";
    h += "<div class='bar'>";
    h += "<input type='search' id='bidQ' placeholder='Title, issuer, solicitation #' value='" + esc(B.q) + "'>";
    h += "<div class='filters'>" + [["open", "Open"], ["closed", "Closed"], ["all", "All"]].map(function (x) {
      return "<button type='button' data-act='bid-scope' data-v='" + x[0] + "' aria-pressed='" + (B.scope === x[0]) + "'>" + x[1] + "</button>";
    }).join("") + "</div>";
    h += "<select id='bidStatus'><option value=''>All statuses</option>" + statusOptions(B.status) + "</select>";
    h += "<select id='bidOwner'><option value=''>All owners</option><option value='__none__'" + (B.owner === "__none__" ? " selected" : "") + ">Unassigned</option>" + owners.map(function (n) {
      return "<option" + (B.owner === n ? " selected" : "") + ">" + esc(n) + "</option>";
    }).join("") + "</select>";
    h += "<div class='spacer'></div><button class='primary' type='button' data-act='bid-new'>Add bid</button></div>";
    h += "<div class='panel tablewrap'><table class='stack-table bid-table'><thead><tr>";
    h += "<th>Due</th><th>Days left</th><th>Title</th><th>Issuer</th><th>Solicitation #</th><th>Owner</th><th>Status</th><th>Go/No-Go</th><th>Our price</th><th>Next step</th>";
    h += "</tr></thead><tbody>";
    if (!rows.length) {
      h += "<tr><td colspan='10' class='empty'>" + (B.rows.length ? "No bids match these filters." : "No bids yet. Add a private RFQ, or wait for a found solicitation to land here.") + "</td></tr>";
    } else {
      rows.forEach(function (row) {
        var tone = urgency(row, now);
        var next = esc(row.next_step || "—") + (row.next_step_date ? " · " + esc(chicagoDay(row.next_step_date) ? new Date(chicagoDay(row.next_step_date) + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : row.next_step_date) : "");
        h += "<tr class='click bid-" + (tone || "ok") + "' data-open-bid='" + row.id + "'>";
        h += "<td data-label='Due'>" + esc(dueLabel(row)) + "</td>";
        h += "<td data-label='Days left' class='" + (tone === "soon" ? "late" : "") + "'>" + esc(daysLeftLabel(row, now)) + "</td>";
        h += "<td data-label='Title'>" + titleCell(row) + "</td>";
        h += "<td data-label='Issuer'>" + esc(row.issuer || "—") + "</td>";
        h += "<td data-label='Solicitation #'>" + esc(row.solicitation_no || "—") + "</td>";
        h += "<td data-label='Owner'>" + esc(row.owner || "—") + "</td>";
        h += "<td data-label='Status'><span class='chip" + (isClosed(row.status) ? "" : " active") + "'>" + esc(row.status || "") + "</span></td>";
        h += "<td data-label='Go/No-Go'>" + esc(row.go_no_go || "—") + "</td>";
        h += "<td data-label='Our price'>" + esc(money(row.our_price)) + "</td>";
        h += "<td data-label='Next step'>" + next + "</td>";
        h += "</tr>";
      });
    }
    h += "</tbody></table></div></div>";
    view.innerHTML = h;
    bindView();
  }

  function bindView() {
    var q = document.getElementById("bidQ");
    if (q) q.addEventListener("input", function (e) {
      B.q = e.target.value;
      var p = e.target.selectionStart;
      render();
      var n = document.getElementById("bidQ");
      if (n) { n.focus(); if (p != null) n.setSelectionRange(p, p); }
    });
    var st = document.getElementById("bidStatus");
    if (st) st.addEventListener("change", function () {
      B.status = st.value;
      if (B.status && isClosed(B.status) && B.scope === "open") B.scope = "closed";
      if (B.status && !isClosed(B.status) && B.scope === "closed") B.scope = "open";
      render();
    });
    var ow = document.getElementById("bidOwner");
    if (ow) ow.addEventListener("change", function () { B.owner = ow.value; render(); });
  }

  function fact(label, value) {
    return "<div class='f'><label>" + esc(label) + "</label><div>" + (value || "—") + "</div></div>";
  }

  function openBid(id) {
    var row = rowById(id);
    if (!row) return;
    B.editing = row.id;
    var href = safeLink(row.link);
    var h = "<div class='dhead'><div style='flex:1'><div class='sub'>" + esc(row.issuer || "Bid") + (row.solicitation_no ? " · " + esc(row.solicitation_no) : "") + "</div><h2>" + esc(row.title) + "</h2></div><button class='ghost' data-act='close'>Close</button></div>";
    h += "<div class='dbody'><fieldset><legend>Solicitation</legend><div class='fields'>";
    h += fact("Due", esc(dueLabel(row)));
    h += fact("Days left", esc(daysLeftLabel(row)));
    h += fact("Issuer", esc(row.issuer || ""));
    h += fact("Solicitation #", esc(row.solicitation_no || ""));
    h += fact("Source", esc(row.source || ""));
    h += fact("Found", esc(row.found_on || ""));
    h += "<div class='f wide'><label>Link</label><div>" + (href ? "<a href='" + esc(href) + "' target='_blank' rel='noopener noreferrer'>" + esc(href) + "</a>" : "—") + "</div></div>";
    h += "<div class='f wide'><label>Scope</label><div>" + esc(row.scope || "—") + "</div></div>";
    h += "<div class='f wide'><label>Requirements</label><div>" + esc(row.requirements || "—") + "</div></div>";
    h += fact("Delivery", esc(row.delivery_location || ""));
    h += "</div></fieldset>";
    h += "<fieldset><legend>Our bid</legend><div class='fields'>";
    h += "<div class='f'><label for='bidEditOwner'>Owner</label><select id='bidEditOwner'>" + ownerOptions(row.owner || "") + "</select></div>";
    h += "<div class='f'><label for='bidEditStatus'>Status</label><select id='bidEditStatus'>" + statusOptions(row.status) + "</select></div>";
    h += "<div class='f'><label for='bidEditPrice'>Our price</label><input id='bidEditPrice' type='number' step='0.01' inputmode='decimal' value='" + esc(row.our_price == null ? "" : row.our_price) + "'></div>";
    h += "<div class='f'><label for='bidEditGo'>Go/No-Go</label><select id='bidEditGo'>" + goOptions(row.go_no_go || "") + "</select></div>";
    h += "<div class='f wide'><label for='bidEditNext'>Next step</label><input id='bidEditNext' value='" + esc(row.next_step || "") + "'></div>";
    h += "<div class='f'><label for='bidEditNextDate'>Next step date</label><input id='bidEditNextDate' type='date' value='" + esc(row.next_step_date || "") + "'></div>";
    h += "<div class='f wide'><label for='bidEditNotes'>Notes</label><textarea id='bidEditNotes'>" + esc(row.notes || "") + "</textarea></div>";
    h += "</div></fieldset></div>";
    h += "<div class='dfoot'><button class='primary' type='button' data-act='bid-save' data-id='" + row.id + "'>Save bid</button><button class='ghost' type='button' data-act='close'>Close</button></div>";
    if (hooks() && CRMHooks.openDrawer) CRMHooks.openDrawer(h);
  }

  function addForm() {
    var today = todayChicago();
    var h = "<h2>Add a private RFQ</h2><p>Title is required. This saves a bid in the CRM. Nothing is emailed.</p><div class='fields'>";
    h += "<div class='f wide'><label for='bidNewTitle'>Title <span class='req'>required</span></label><input id='bidNewTitle'></div>";
    h += "<div class='f'><label for='bidNewIssuer'>Issuer</label><input id='bidNewIssuer'></div>";
    h += "<div class='f'><label for='bidNewSol'>Solicitation #</label><input id='bidNewSol'></div>";
    h += "<div class='f'><label for='bidNewSource'>Source</label><input id='bidNewSource' value='Private RFQ'></div>";
    h += "<div class='f'><label for='bidNewLink'>Link</label><input id='bidNewLink' placeholder='https://'></div>";
    h += "<div class='f'><label for='bidNewDue'>Due date</label><input id='bidNewDue' type='date'></div>";
    h += "<div class='f'><label for='bidNewTime'>Due time (Central)</label><input id='bidNewTime' type='time'></div>";
    h += "<div class='f'><label for='bidNewOwner'>Owner</label><select id='bidNewOwner'>" + ownerOptions(meName()) + "</select></div>";
    h += "<div class='f'><label for='bidNewStatus'>Status</label><select id='bidNewStatus'>" + statusOptions("New") + "</select></div>";
    h += "<div class='f'><label for='bidNewGo'>Go/No-Go</label><select id='bidNewGo'>" + goOptions("") + "</select></div>";
    h += "<div class='f'><label for='bidNewCompany'>Company</label><select id='bidNewCompany'>" + companyOptions("") + "</select></div>";
    h += "<div class='f wide'><label for='bidNewScope'>Scope</label><textarea id='bidNewScope'></textarea></div>";
    h += "<div class='f wide'><label for='bidNewReq'>Requirements</label><textarea id='bidNewReq'></textarea></div>";
    h += "<div class='f wide'><label for='bidNewDeliv'>Delivery location</label><input id='bidNewDeliv'></div>";
    h += "<div class='f wide'><label for='bidNewNotes'>Notes</label><textarea id='bidNewNotes'></textarea></div>";
    h += "</div><input type='hidden' id='bidNewFound' value='" + esc(today) + "'>";
    h += "<div class='mactions'><button class='ghost' type='button' data-act='mclose'>Cancel</button><button class='primary' type='button' data-act='bid-add'>Save bid</button></div>";
    if (hooks() && CRMHooks.openModal) CRMHooks.openModal(h);
    var title = document.getElementById("bidNewTitle");
    if (title) title.focus();
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  async function saveEdit(id) {
    var row = rowById(id);
    if (!row || !window.CRMDB) return;
    var status = val("bidEditStatus");
    if (STATUSES.indexOf(status) < 0) { toast("Pick a bid status.", "bad"); return; }
    var patch = {
      owner: blankToNull(val("bidEditOwner")),
      status: status,
      our_price: parsePrice(val("bidEditPrice")),
      next_step: blankToNull(val("bidEditNext")),
      next_step_date: blankToNull(val("bidEditNextDate")),
      go_no_go: blankToNull(val("bidEditGo")),
      notes: blankToNull(val("bidEditNotes"))
    };
    var saved = await CRMDB.update("crm_bids", +id, patch, "bid");
    if (!saved) return;
    Object.keys(patch).forEach(function (k) { row[k] = saved[k]; });
    if (saved.updated_at) row.updated_at = saved.updated_at;
    render();
    openBid(id);
  }

  async function addBid() {
    if (!window.CRMDB) return;
    var title = val("bidNewTitle").trim();
    if (!title) { toast("Title is required.", "bad"); return; }
    var dueDate = val("bidNewDue");
    var dueTime = val("bidNewTime");
    var dueAt = dueDate ? chicagoLocalToIso(dueDate, dueTime || "") : null;
    var company = val("bidNewCompany");
    var row = {
      title: title,
      issuer: blankToNull(val("bidNewIssuer")),
      solicitation_no: blankToNull(val("bidNewSol")),
      source: blankToNull(val("bidNewSource")) || "Private RFQ",
      link: blankToNull(val("bidNewLink")),
      found_on: blankToNull(val("bidNewFound")) || todayChicago(),
      due_at: dueAt,
      due_time_stated: !!(dueDate && dueTime),
      scope: blankToNull(val("bidNewScope")),
      requirements: blankToNull(val("bidNewReq")),
      delivery_location: blankToNull(val("bidNewDeliv")),
      go_no_go: blankToNull(val("bidNewGo")),
      owner: blankToNull(val("bidNewOwner")),
      status: STATUSES.indexOf(val("bidNewStatus")) >= 0 ? val("bidNewStatus") : "New",
      company_id: company ? +company : null,
      notes: blankToNull(val("bidNewNotes"))
    };
    var saved = await CRMDB.insert("crm_bids", row, "bid");
    if (!saved) return;
    B.rows.push(saved);
    if (hooks() && CRMHooks.closeModal) CRMHooks.closeModal();
    B.scope = isClosed(saved.status) ? "all" : "open";
    render();
    openBid(saved.id);
  }

  async function handle(a) {
    var act = a.dataset.act;
    if (act === "bid-scope") {
      B.scope = a.dataset.v || "open";
      render();
      return;
    }
    if (act === "bid-new") { addForm(); return; }
    if (act === "bid-save") { await saveEdit(a.dataset.id); return; }
    if (act === "bid-add") { await addBid(); return; }
  }

  function urgentCount(now) {
    return B.rows.filter(function (r) { return urgency(r, now) === "soon"; }).length;
  }

  return {
    STATUSES: STATUSES,
    CLOSED: CLOSED,
    isClosed: isClosed,
    isOpen: isOpen,
    chicagoDay: chicagoDay,
    chicagoParts: chicagoParts,
    chicagoLocalToIso: chicagoLocalToIso,
    dueLabel: dueLabel,
    daysLeft: daysLeft,
    daysLeftLabel: daysLeftLabel,
    overdue: overdue,
    urgency: urgency,
    matches: matches,
    shown: shown,
    sortByDue: sortByDue,
    summary: summary,
    money: money,
    safeLink: safeLink,
    ownersFrom: ownersFrom,
    load: load,
    render: render,
    open: openBid,
    handle: handle,
    urgentCount: urgentCount,
    state: B
  };
});
