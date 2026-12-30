/* Morning Huddle calendar for today and tomorrow.
   Manual rows live in huddle_calendar. CRM ship and delivery dates are read-only.
   This panel does not show prices, costs, or other financial fields. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.HuddleCalendar = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var KINDS = [
    { id: "here", row: "people", label: "Here" },
    { id: "out", row: "people", label: "Out" },
    { id: "visit", row: "visits", label: "Visit" },
    { id: "incoming", row: "visits", label: "Coming in" },
    { id: "delivery", row: "moves", label: "Delivery" },
    { id: "pickup", row: "moves", label: "Pickup" }
  ];
  var PEOPLE = ["Rich", "Dan", "Josh", "Amber", "Annie", "Landon"];
  var ROWS = [
    { id: "people", label: "Who's here / who's out" },
    { id: "visits", label: "Customer visits" },
    { id: "moves", label: "Deliveries and pickups" }
  ];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function addDays(ymd, n) {
    var date = new Date(ymd + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + n);
    var month = String(date.getUTCMonth() + 1).padStart(2, "0");
    var day = String(date.getUTCDate()).padStart(2, "0");
    return date.getUTCFullYear() + "-" + month + "-" + day;
  }

  function pretty(ymd) {
    var date = new Date(ymd + "T00:00:00Z");
    return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  }

  function kindMeta(kind) {
    return KINDS.filter(function (row) { return row.id === kind; })[0] || null;
  }

  function companyName(companies, id) {
    var found = (companies || []).filter(function (row) { return String(row.id) === String(id); })[0];
    return found ? found.name : "";
  }

  function crmItems(deals, companies, day) {
    var items = [];
    (deals || []).forEach(function (deal) {
      var name = companyName(companies, deal.company_id) || "Customer";
      if (deal.est_ship_date === day) {
        items.push({
          id: "crm-ship-" + deal.id,
          day: day,
          kind: "pickup",
          title: name,
          time: "",
          note: "CRM ship date",
          person: "",
          readonly: true
        });
      }
      if (deal.est_delivery_date === day) {
        items.push({
          id: "crm-delivery-" + deal.id,
          day: day,
          kind: "delivery",
          title: name,
          time: "",
          note: "CRM delivery date",
          person: "",
          readonly: true
        });
      }
    });
    return items;
  }

  function itemsFor(day, kindRow, manual, crm) {
    return (manual || []).concat(crm || []).filter(function (item) {
      var meta = kindMeta(item.kind);
      return item.day === day && meta && meta.row === kindRow;
    });
  }

  function itemHtml(item) {
    var meta = kindMeta(item.kind);
    var bits = [];
    if (item.time) bits.push(item.time);
    if (item.person) bits.push(item.person);
    if (item.note) bits.push(item.note);
    return "<li><span class='hc-kind'>" + esc(meta ? meta.label : item.kind) + "</span> " +
      "<b>" + esc(item.title) + "</b>" +
      (bits.length ? "<span class='hc-meta'>" + esc(bits.join(" · ")) + "</span>" : "") +
      (item.readonly ? "<span class='hc-crm'>CRM</span>" : "<button type='button' class='hc-del' data-hc-del='" + esc(item.id) + "'>Remove</button>") +
      "</li>";
  }

  function dayHtml(label, day, manual, crm) {
    var html = "<section class='hc-day'><h3>" + esc(label) + " <span>" + esc(pretty(day)) + "</span></h3>";
    ROWS.forEach(function (row) {
      var items = itemsFor(day, row.id, manual, crm);
      html += "<div class='hc-row'><h4>" + esc(row.label) + "</h4>";
      if (!items.length) html += "<p class='hc-empty'>None listed</p>";
      else html += "<ul>" + items.map(itemHtml).join("") + "</ul>";
      html += "</div>";
    });
    return html + "</section>";
  }

  function formHtml(today, tomorrow, companies) {
    var kindOpts = KINDS.map(function (kind) {
      return "<option value='" + kind.id + "'>" + esc(kind.label) + "</option>";
    }).join("");
    var people = PEOPLE.map(function (name) { return "<option value='" + esc(name) + "'>" + esc(name) + "</option>"; }).join("");
    var companyOpts = "<option value=''>No company</option>" + (companies || []).map(function (company) {
      return "<option value='" + esc(company.id) + "'>" + esc(company.name) + "</option>";
    }).join("");
    return "<form id='hcForm' class='hc-form'>" +
      "<label>Day<select name='day'><option value='" + esc(today) + "'>Today</option><option value='" + esc(tomorrow) + "'>Tomorrow</option></select></label>" +
      "<label>Kind<select name='kind'>" + kindOpts + "</select></label>" +
      "<label>Person<select name='person'><option value=''>Anyone</option>" + people + "</select></label>" +
      "<label>Company<select name='company_id'>" + companyOpts + "</select></label>" +
      "<label>Title<input name='title' maxlength='120' required placeholder='Who, where, or what'></label>" +
      "<label>Time<input name='time' maxlength='40' placeholder='7:20 AM'></label>" +
      "<label class='hc-note'>Note<input name='note' maxlength='180' placeholder='Optional'></label>" +
      "<button type='submit'>+ add</button>" +
      "<p class='hc-status' id='hcStatus' role='status'></p>" +
      "</form>";
  }

  function panelHtml(model) {
    model = model || {};
    var today = model.today;
    var tomorrow = model.tomorrow || addDays(today, 1);
    return "<section class='huddle-cal' id='huddleCalendar' aria-label='Today and tomorrow'>" +
      "<div class='hc-head'><h2>Today and tomorrow</h2><p>Who is in, customer visits, and deliveries. CRM ship and delivery dates are read-only.</p></div>" +
      "<div class='hc-days'>" + dayHtml("Today", today, model.manual, model.crm) + dayHtml("Tomorrow", tomorrow, model.manual, model.crm) + "</div>" +
      formHtml(today, tomorrow, model.companies) +
      "</section>";
  }

  var state = { db: null, me: null, today: "", companies: [], manual: [], crm: [] };

  function host() {
    return document.getElementById("huddleCalendarHost");
  }

  function paint() {
    var el = host();
    if (!el) return;
    el.innerHTML = panelHtml({
      today: state.today,
      tomorrow: addDays(state.today, 1),
      manual: state.manual,
      crm: state.crm,
      companies: state.companies
    });
    bind();
  }

  function setStatus(text, bad) {
    var el = document.getElementById("hcStatus");
    if (!el) return;
    el.textContent = text || "";
    el.className = bad ? "hc-status bad" : "hc-status";
  }

  async function reload() {
    if (!state.db || !state.today) return;
    var tomorrow = addDays(state.today, 1);
    var results = await Promise.all([
      state.db.from("huddle_calendar").select("id,day,kind,person,company_id,title,time,note,created_by").in("day", [state.today, tomorrow]).order("time"),
      state.db.from("crm_companies").select("id,name").order("name").limit(1000),
      state.db.from("crm_deals").select("id,company_id,est_ship_date,est_delivery_date").or("est_ship_date.eq." + state.today + ",est_ship_date.eq." + tomorrow + ",est_delivery_date.eq." + state.today + ",est_delivery_date.eq." + tomorrow).limit(500)
    ]);
    if (results[0].error) {
      state.manual = [];
      paint();
      setStatus("Calendar did not load. " + (results[0].error.message || ""), true);
      return;
    }
    state.manual = results[0].data || [];
    state.companies = results[1].error ? [] : (results[1].data || []);
    var deals = results[2].error ? [] : (results[2].data || []);
    state.crm = crmItems(deals, state.companies, state.today).concat(crmItems(deals, state.companies, tomorrow));
    paint();
  }

  function bind() {
    var form = document.getElementById("hcForm");
    if (form) form.addEventListener("submit", function (event) {
      event.preventDefault();
      save(form);
    });
    document.querySelectorAll("[data-hc-del]").forEach(function (button) {
      button.addEventListener("click", function () { remove(+button.getAttribute("data-hc-del")); });
    });
  }

  async function save(form) {
    var title = String(form.title.value || "").trim();
    if (!title) { setStatus("Add a title.", true); return; }
    var companyId = form.company_id.value ? +form.company_id.value : null;
    var row = {
      day: form.day.value,
      kind: form.kind.value,
      person: form.person.value || null,
      company_id: companyId,
      title: title,
      time: String(form.time.value || "").trim() || null,
      note: String(form.note.value || "").trim() || null,
      created_by: state.me && state.me.email ? String(state.me.email).toLowerCase() : null
    };
    var saved = await state.db.from("huddle_calendar").insert(row).select("id").single();
    if (saved.error) { setStatus("Could not add that. " + (saved.error.message || ""), true); return; }
    await reload();
  }

  async function remove(id) {
    if (!id) return;
    var gone = await state.db.from("huddle_calendar").delete().eq("id", id).select("id");
    if (gone.error || !(gone.data || []).length) {
      setStatus("Could not remove that.", true);
      return;
    }
    await reload();
  }

  async function mount(db, me, today) {
    state.db = db;
    state.me = me;
    state.today = today;
    var el = host();
    if (el) el.innerHTML = "<section class='huddle-cal'><p>Loading today and tomorrow…</p></section>";
    await reload();
  }

  return {
    KINDS: KINDS,
    addDays: addDays,
    crmItems: crmItems,
    panelHtml: panelHtml,
    mount: mount
  };
});
