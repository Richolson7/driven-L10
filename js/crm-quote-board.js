/* Quote Board: every open quote, with age flags and unlisted products. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMQuoteBoard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var STAGES = [
    { key: "requested", label: "Requested" },
    { key: "working", label: "Working on quote" },
    { key: "vendor_price", label: "Waiting on vendor price" },
    { key: "sent", label: "Sent" },
    { key: "follow_up", label: "Follow-up" }
  ];
  var FLAG_TEXT = "Not in product list / not in QuickBooks yet";

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function chicagoParts(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) return null;
    var parts = {};
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date).forEach(function (part) { parts[part.type] = part.value; });
    return { stamp: Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) };
  }

  function businessHours(startIso, endIso) {
    var start = chicagoParts(startIso);
    var end = chicagoParts(endIso || new Date().toISOString());
    if (!start || !end || end.stamp < start.stamp) return 0;
    var hours = 0;
    var cursor = start.stamp;
    while (cursor < end.stamp) {
      var next = Math.min(cursor + 3600000, end.stamp);
      var day = new Date(cursor).getUTCDay();
      if (day !== 0 && day !== 6) hours += (next - cursor) / 3600000;
      cursor = next;
    }
    return Math.round(hours * 10) / 10;
  }

  function ageFlag(hours) {
    var n = +hours || 0;
    if (n >= 48) return { key: "d2", label: "2d" };
    if (n >= 24) return { key: "d1", label: "1d" };
    if (n >= 4) return { key: "h4", label: "4h" };
    return { key: "ok", label: "" };
  }

  function formatHours(hours) {
    var n = +hours || 0;
    if (n < 1) return Math.round(n * 60) + " min";
    return (Math.round(n * 10) / 10) + " business hours";
  }

  function isOpenQuote(deal) {
    if (!deal || deal.status === "lost") return false;
    if (deal.quote && deal.quote.archived) return false;
    return deal.stage === "working_on_quote" || deal.stage === "quote_sent";
  }

  function boardStage(deal) {
    var saved = deal && deal.quote && deal.quote.board_stage;
    if (saved && STAGES.some(function (stage) { return stage.key === saved; })) return saved;
    if (deal && deal.stage === "quote_sent") return "sent";
    return "working";
  }

  function ownerOf(deal) {
    var quoteRep = deal && deal.quote && deal.quote.rep;
    if (quoteRep && String(quoteRep).trim()) return String(quoteRep).trim();
    if (deal && deal.sales_rep && String(deal.sales_rep).trim()) return String(deal.sales_rep).trim();
    return "Unassigned";
  }

  function lineUnlisted(line) {
    if (!line) return false;
    if (line.product_id) return false;
    if (line.new_product) return true;
    return !!(String(line.desc || "").trim() && !String(line.qb_item_id || "").trim());
  }

  function canAddToList(line) {
    if (!lineUnlisted(line)) return false;
    var name = String(line.desc || "").trim();
    var spec = String(line.spec || line.desc || "").trim();
    var vendor = line.vendor_id != null && line.vendor_id !== "";
    var cost = line.cost != null && line.cost !== "";
    return !!(name && spec && vendor && cost);
  }

  function productsOf(deal) {
    var lines = deal && deal.quote && deal.quote.lines ? deal.quote.lines : [];
    var names = lines.map(function (line) { return String(line.desc || "").trim(); }).filter(Boolean);
    if (!names.length && deal && deal.description && deal.description !== "New quote") names = [deal.description];
    return names;
  }

  function vendorsOf(deal, companies) {
    var ids = [];
    function add(id) {
      if (id == null || id === "") return;
      if (ids.indexOf(+id) < 0) ids.push(+id);
    }
    add(deal && deal.vendor_id);
    ((deal && deal.quote && deal.quote.lines) || []).forEach(function (line) { add(line.vendor_id); });
    return ids.map(function (id) {
      var row = (companies || []).find(function (company) { return company.id === id; });
      return row ? row.name : "";
    }).filter(Boolean);
  }

  function ageStart(deal) {
    if (deal && deal.quote && deal.quote.created_at) return deal.quote.created_at;
    if (deal && deal.created_at) return deal.created_at;
    if (deal && deal.quote && deal.quote.date) return deal.quote.date + "T08:00:00-06:00";
    return deal && deal.stage_changed_at ? deal.stage_changed_at + "T08:00:00-06:00" : null;
  }

  function cards(input, nowIso) {
    var companies = (input && input.companies) || [];
    return ((input && input.deals) || []).filter(isOpenQuote).map(function (deal) {
      var hours = businessHours(ageStart(deal), nowIso);
      var company = companies.find(function (row) { return row.id === deal.company_id; });
      var lines = (deal.quote && deal.quote.lines) || [];
      return {
        id: deal.id,
        customer: company ? company.name : "No customer",
        products: productsOf(deal),
        owner: ownerOf(deal),
        stage: boardStage(deal),
        hours: hours,
        flag: ageFlag(hours),
        vendors: vendorsOf(deal, companies),
        unlisted: lines.filter(lineUnlisted),
        number: deal.quote && deal.quote.number ? deal.quote.number : ""
      };
    }).sort(function (a, b) { return b.hours - a.hours; });
  }

  function cardHtml(card) {
    var products = card.products.length ? card.products.map(esc).join(", ") : "No product yet";
    var vendors = card.vendors.length ? card.vendors.map(esc).join(", ") : "No vendor yet";
    var flag = card.flag.label ? "<span class='qb-flag qb-" + card.flag.key + "'>" + esc(card.flag.label) + "</span>" : "";
    var unlisted = card.unlisted.length
      ? "<p class='qb-unlisted'>" + esc(FLAG_TEXT) + ": " + card.unlisted.map(function (line) { return esc(line.desc || "New product"); }).join(", ") + "</p>"
      : "";
    var stageOptions = STAGES.map(function (stage) {
      return "<option value='" + stage.key + "'" + (stage.key === card.stage ? " selected" : "") + ">" + esc(stage.label) + "</option>";
    }).join("");
    return "<article class='qb-card qb-" + card.flag.key + "' data-deal='" + card.id + "'>" +
      "<button type='button' class='qb-open' data-act='open-quote' data-id='" + card.id + "'><b>" + esc(card.customer) + "</b>" +
      (card.number ? " <span class='log'>" + esc(card.number) + "</span>" : "") + "</button>" +
      "<p>" + products + "</p>" +
      "<p class='log'>Owner " + esc(card.owner) + " · " + vendors + "</p>" +
      "<p class='qb-age'>" + esc(formatHours(card.hours)) + " " + flag + "</p>" +
      unlisted +
      "<label class='log'>Stage <select data-qb-stage='" + card.id + "'>" + stageOptions + "</select></label>" +
      "</article>";
  }

  function boardHtml(input, nowIso) {
    var rows = cards(input, nowIso);
    var html = "<div class='sect' id='quoteBoard'><h2>Quote Board</h2>";
    html += "<p class='lead'>Every open quote. Age is weekday hours in America/Chicago. Flags turn at 4 business hours, 1 business day, and 2 business days.</p>";
    html += "<div class='qb-board'>";
    STAGES.forEach(function (stage) {
      var mine = rows.filter(function (card) { return card.stage === stage.key; });
      html += "<section class='qb-col' data-stage='" + stage.key + "'><h3>" + esc(stage.label) + " <span class='ct'>" + mine.length + "</span></h3>";
      html += mine.length ? mine.map(cardHtml).join("") : "<p class='empty'>None</p>";
      html += "</section>";
    });
    html += "</div></div>";
    return html;
  }

  function stageLabel(key) {
    var stage = STAGES.filter(function (item) { return item.key === key; })[0];
    return stage ? stage.label : key;
  }

  function quoteDate(deal) {
    if (deal && deal.quote && deal.quote.date) return String(deal.quote.date).slice(0, 10);
    if (deal && deal.quote && deal.quote.created_at) return String(deal.quote.created_at).slice(0, 10);
    if (deal && deal.created_at) return String(deal.created_at).slice(0, 10);
    return "";
  }

  function nextFollowUp(deal, tasks) {
    var dates = (tasks || []).filter(function (task) {
      if (!task || task.done) return false;
      if (task.deal_id && deal && +task.deal_id === +deal.id) return true;
      return !!(task.company_id && deal && +task.company_id === +deal.company_id);
    }).map(function (task) { return String(task.due || "").slice(0, 10); }).filter(Boolean).sort();
    return dates[0] || "";
  }

  function homeRows(input, nowIso) {
    var deals = ((input && input.deals) || []).filter(isOpenQuote);
    return cards(input, nowIso).map(function (card) {
      var deal = deals.filter(function (row) { return row.id === card.id; })[0];
      return {
        id: card.id,
        customer: card.customer,
        products: card.products,
        owner: card.owner,
        stage: stageLabel(card.stage),
        quoteDate: quoteDate(deal),
        hours: card.hours,
        flag: card.flag,
        followUp: nextFollowUp(deal, input && input.tasks),
        unlisted: card.unlisted
      };
    });
  }

  function homeHtml(input, nowIso) {
    var rows = homeRows(input, nowIso);
    var html = "<div class='sect' id='openQuotesToday'><h2>Open Quotes Today</h2>";
    html += "<p class='lead'>Every open quote. Oldest first. Age flags turn at 4 business hours, 1 business day, and 2 business days.</p>";
    if (!rows.length) return html + "<p class='empty'>No open quotes</p></div>";
    html += "<div class='tablewrap'><table class='oq-table'><thead><tr><th>Customer</th><th>Product / description</th><th>Owner</th><th>Stage</th><th>Quote date</th><th>Age</th><th>Next follow-up</th></tr></thead><tbody>";
    rows.forEach(function (row) {
      var products = row.products.length ? row.products.map(esc).join(", ") : "No product yet";
      var flag = row.flag.label ? " <span class='qb-flag qb-" + row.flag.key + "'>" + esc(row.flag.label) + "</span>" : "";
      var unlisted = row.unlisted.length
        ? "<div class='qb-unlisted'>" + esc(FLAG_TEXT) + ": " + row.unlisted.map(function (line) { return esc(line.desc || "New product"); }).join(", ") + "</div>"
        : "";
      var today = String(nowIso || new Date().toISOString()).slice(0, 10);
      var overdue = row.flag.key === "d1" || row.flag.key === "d2" || (row.followUp && row.followUp < today) ? " oq-overdue" : "";
      html += "<tr class='click" + overdue + "' data-act='open-quote' data-id='" + row.id + "'>";
      html += "<td>" + esc(row.customer) + "</td>";
      html += "<td>" + products + unlisted + "</td>";
      html += "<td>" + esc(row.owner) + "</td>";
      html += "<td>" + esc(row.stage) + "</td>";
      html += "<td>" + esc(row.quoteDate || "No date") + "</td>";
      html += "<td>" + esc(formatHours(row.hours)) + flag + "</td>";
      html += "<td>" + esc(row.followUp || "None") + "</td>";
      html += "</tr>";
    });
    return html + "</tbody></table></div></div>";
  }

  function show(input, nowIso) {
    var view = document.querySelector("#view");
    if (!view) return;
    view.innerHTML = boardHtml(input, nowIso);
  }

  function showHome(input, nowIso) {
    var view = document.querySelector("#view");
    if (!view) return;
    view.innerHTML = homeHtml(input, nowIso);
  }

  return {
    STAGES: STAGES,
    FLAG_TEXT: FLAG_TEXT,
    businessHours: businessHours,
    ageFlag: ageFlag,
    isOpenQuote: isOpenQuote,
    boardStage: boardStage,
    ownerOf: ownerOf,
    lineUnlisted: lineUnlisted,
    canAddToList: canAddToList,
    cards: cards,
    boardHtml: boardHtml,
    homeRows: homeRows,
    homeHtml: homeHtml,
    show: show,
    showHome: showHome
  };
});
