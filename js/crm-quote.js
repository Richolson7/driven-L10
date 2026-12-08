/* Customer-facing quote layout, PDF download, and quote → deal field map.
   Landon: edit the printed quote here. Do not add vendor cost or margin
   to docHtml or download. Those stay on the deal and in the editor only.
   Nothing in this file sends email. */
(function () {
  "use strict";

  var TERMS = "Pricing valid for 30 days from the quote date. Lead time and ship date are confirmed when we receive your PO. Terms: Net 30. A 1.5% late fee applies to invoices more than 14 days past the Net 30 due date. ACH preferred; please include our invoice number on every payment.";
  var UNITS = ["each", "case", "roll", "pallet", "box", "bundle", "lb"];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(v) {
    var n = +v;
    if (v == null || v === "" || isNaN(n)) return "";
    return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  }
  function qtyText(v) {
    var n = +v;
    if (v == null || v === "" || isNaN(n)) return "";
    return n.toLocaleString("en-US");
  }
  function lineTotal(l) {
    if (l.price == null || l.price === "" || l.qty == null || l.qty === "") return 0;
    return (+l.qty || 0) * (+l.price || 0);
  }
  function counts(l) {
    if (!l || !l.optional) return true;
    return l.included === true || l.included === 1 || l.included === "1" || l.included === "true";
  }
  function lineSum(lines) {
    return (lines || []).reduce(function (a, l) { return a + lineTotal(l); }, 0);
  }
  /* Quote total is required lines plus optional lines the buyer included. */
  function total(lines) {
    return lineSum((lines || []).filter(counts));
  }
  function splitLines(lines) {
    var included = [];
    var excluded = [];
    (lines || []).forEach(function (l) { (counts(l) ? included : excluded).push(l); });
    return { included: included, excluded: excluded, total: lineSum(included), optionalExcluded: lineSum(excluded) };
  }
  function itemName(l) {
    var name = (l && l.desc) || "";
    if (!l || !l.optional) return name;
    return name + (counts(l) ? " (Optional, included)" : " (Optional)");
  }
  function describe(quote) {
    var lines = (quote && quote.lines) || [];
    var desc = (lines[0] && lines[0].desc) || "";
    if (lines.length > 1 && desc) return desc + " + " + (lines.length - 1) + " more";
    return desc;
  }
  function addDays(s, n) {
    var x = new Date(String(s).slice(0, 10) + "T00:00:00");
    x.setDate(x.getDate() + n);
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  }
  function longDate(s) {
    if (!s) return "";
    return new Date(String(s).slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }

  /* Which crm_deals columns this one quote edit should write.
     Line 0 still fills the deal's unit price, quantity, and vendor so a
     single-product deal keeps those columns. The deal total is the sum of
     every line (see CRMLines), not line 0 alone. */
  function dealPatch(quote, change) {
    var patch = {};
    if (!change) return patch;
    if (change.part === "head") {
      if (change.key === "company_id") patch.company_id = change.value;
      else if (change.key === "ship_to_id") patch.ship_to_id = change.value;
      else if (change.key === "rep") patch.sales_rep = change.value || "";
      else if (change.key === "sent_date") patch.quote_sent_date = change.value || null;
      else if (change.key === "freight") patch.freight = change.value;
      else if (change.key === "po") patch.customer_po_number = change.value || "";
      return patch;
    }
    /* Line text is the QuickBooks sales description. It stays on the line.
       It does not replace the brief description stored on the deal. */
    if (change.index === 0 && change.key === "price") patch.price_per_unit = change.value;
    if (change.index === 0 && change.key === "qty") {
      patch.quantity = change.value;
      patch.vendor_quantity = change.value;
    }
    /* A blank cost or vendor is left off the patch. Saving another field,
       or an input that never loaded, must not null the deal columns. */
    if (change.index === 0 && change.key === "vendor_id" && change.value != null && change.value !== "") patch.vendor_id = change.value;
    if (change.index === 0 && change.key === "cost" && change.value != null && change.value !== "") patch.vendor_price_per_unit = change.value;
    if (change.index === 0 && change.key === "freight") patch.freight = change.value;
    /* Any line's rep updates the deal. Commission reads the deal rep first. */
    if (change.key === "rep" || change.key === "sales_rep") patch.sales_rep = change.value || "";
    if (change.index === 0 && change.key === "product_id") {
      patch.price_per_unit = quote.lines[0].price;
    }
    return patch;
  }

  function hasValue(v) { return v != null && v !== ""; }
  function summaryDesc(text) { return / \+ \d+ more$/.test(String(text || "")); }
  function daysBetween(a, b) {
    var ms = new Date(String(b).slice(0, 10) + "T00:00:00") - new Date(String(a).slice(0, 10) + "T00:00:00");
    return Math.round(ms / 864e5);
  }

  /* Copy the deal's shared fields onto its quote. Line 0 is the deal's
     product, quantity, and price. A blank deal field does not erase a
     line value. A "name + 2 more" summary is not a product name. */
  function applyDealOntoQuote(deal) {
    var q = deal && deal.quote;
    if (!q) return false;
    var changed = false;
    function set(obj, key, value) {
      if (obj[key] !== value) { obj[key] = value; changed = true; }
    }
    set(q, "company_id", deal.company_id || null);
    set(q, "ship_to_id", deal.ship_to_id || null);
    set(q, "rep", deal.sales_rep || "");
    set(q, "sent_date", deal.quote_sent_date || null);
    set(q, "po", deal.customer_po_number || "");
    if ((q.freight == null ? null : q.freight) !== (deal.freight == null ? null : deal.freight)) {
      q.freight = deal.freight;
      changed = true;
    }
    var line = q.lines && q.lines[0];
    if (!line) return changed;
    var desc = deal.description || "";
    /* A catalog line keeps its QuickBooks description. A brief name on the
       deal fills a line that is not tied to a catalog item. */
    var lineLocked = !!(line.product_id || (line.qb_item_id && String(line.qb_item_id).trim()) || (line.qb_desc && String(line.qb_desc).trim()));
    if (!lineLocked && desc && desc !== "New quote" && !summaryDesc(desc) && line.desc !== desc) {
      line.desc = desc;
      changed = true;
    }
    if (hasValue(deal.quantity) && line.qty !== deal.quantity) { line.qty = deal.quantity; changed = true; }
    if (hasValue(deal.price_per_unit) && line.price !== deal.price_per_unit) { line.price = deal.price_per_unit; changed = true; }
    if (hasValue(deal.vendor_id) && line.vendor_id !== deal.vendor_id) { line.vendor_id = deal.vendor_id; changed = true; }
    if (hasValue(deal.vendor_price_per_unit) && line.cost !== deal.vendor_price_per_unit) { line.cost = deal.vendor_price_per_unit; changed = true; }
    if (hasValue(deal.freight) && line.freight !== deal.freight) { line.freight = deal.freight; changed = true; }
    if (hasValue(deal.sales_rep) && line.sales_rep !== deal.sales_rep) { line.sales_rep = deal.sales_rep; changed = true; }
    return changed;
  }

  /* One opportunity becomes one quote line. The line keeps source_deal_id
     so later edits can find the opportunity it came from. */
  function textOf(value) { return value == null ? "" : String(value).trim(); }
  function catalogProduct(line, products) {
    var list = products || [];
    var i;
    for (i = 0; i < list.length; i++) {
      var row = list[i];
      if (!row || !line) continue;
      if (line.product_id != null && line.product_id !== "" && String(row.id) === String(line.product_id)) return row;
    }
    for (i = 0; i < list.length; i++) {
      var item = list[i];
      if (line && line.qb_item_id && item && item.qbo_item_id && String(item.qbo_item_id) === String(line.qb_item_id)) return item;
    }
    return null;
  }
  function productBySalesText(text, products) {
    var want = textOf(text);
    if (!want) return null;
    var list = products || [];
    for (var i = 0; i < list.length; i++) {
      if (textOf(list[i] && list[i].description) === want) return list[i];
    }
    return null;
  }
  /* Short name for pipeline cards. The QuickBooks sales description stays
     on the line and is not this label. */
  function opportunityLabel(deal, products) {
    var brief = textOf(deal && deal.brief);
    if (brief) return brief;
    var desc = textOf(deal && deal.description);
    var more = desc.match(/^(.*) \+ (\d+) more$/);
    var line = deal && deal.quote && deal.quote.lines && deal.quote.lines[0];
    var product = catalogProduct(line, products) || productBySalesText(more ? more[1] : desc, products) || productBySalesText(line && line.desc, products);
    var sales = textOf(product && product.description);
    var name = textOf(product && product.name);
    if (name && sales && sales !== name) {
      if (more && more[1] === sales) return name + " + " + more[2] + " more";
      if (desc === sales || textOf(line && line.desc) === sales) return name;
    }
    return desc;
  }
  function quickBooksDescription(deal, products) {
    var label = opportunityLabel(deal, products);
    var line = deal && deal.quote && deal.quote.lines && deal.quote.lines[0];
    var desc = textOf(deal && deal.description);
    var product = catalogProduct(line, products) || productBySalesText(desc, products) || productBySalesText(line && line.desc, products);
    var sales = textOf(product && product.description) || textOf(line && line.qb_desc);
    var lineDesc = textOf(line && line.desc);
    var longText = sales || (lineDesc.length > 60 ? lineDesc : "");
    if (!longText || longText === label) return "";
    return longText;
  }
  function briefFieldValue(deal, products) {
    var brief = textOf(deal && deal.brief);
    if (brief) return brief;
    var desc = textOf(deal && deal.description);
    var qb = quickBooksDescription(deal, products);
    if (qb && (desc === qb || desc.indexOf(qb) === 0)) return "";
    return desc;
  }
  function lineFromOpportunity(deal) {
    var d = deal || {};
    var existing = d.quote && d.quote.lines && d.quote.lines[0] ? d.quote.lines[0] : {};
    var desc = existing.desc || "";
    if (!desc || desc === "New quote" || summaryDesc(desc)) {
      desc = d.description && d.description !== "New quote" && !summaryDesc(d.description) ? d.description : (existing.desc || "");
    }
    function pick(primary, fallback) { return hasValue(primary) ? primary : fallback; }
    return {
      desc: desc,
      qty: pick(existing.qty, d.quantity),
      unit: existing.unit || "each",
      vendor_id: pick(existing.vendor_id, d.vendor_id) || null,
      cost: pick(existing.cost, d.vendor_price_per_unit),
      price: pick(existing.price, d.price_per_unit),
      freight: null,
      category: existing.category || "",
      invoice_number: "",
      line_date: d.quote_sent_date || d.stage_changed_at || null,
      product_id: existing.product_id || null,
      qb_item_id: existing.qb_item_id || "",
      sales_rep: d.sales_rep || "",
      source_deal_id: d.id
    };
  }

  /* A quote still in Quote sent moves after this many days in that stage. */
  var QUOTE_SENT_LIMIT = 60;
  function quoteAgeBase(deal) {
    if (!deal) return null;
    return deal.stage_changed_at || deal.quote_sent_date || null;
  }
  function quoteExpired(deal, today) {
    if (!deal || deal.status === "lost" || deal.stage !== "quote_sent") return false;
    var base = quoteAgeBase(deal);
    if (!base || !today) return false;
    return daysBetween(base, today) > QUOTE_SENT_LIMIT;
  }

  /* When the deal header is blank and line 0 still has a cost or vendor,
     copy those onto the header. Never replace a header value with a blank. */
  /* Keep a rep already stored on the quote. A blank quote can show the deal's rep. */
  function quoteRepOnLoad(dealRep, quoteRep) {
    if (quoteRep != null && String(quoteRep).trim() !== "") return String(quoteRep);
    return dealRep || "";
  }
  /* Two quote sources. A House value does not replace a real name. */
  function keepQuoteRep(primary, backup) {
    var a = primary != null ? String(primary).trim() : "";
    var b = backup != null ? String(backup).trim() : "";
    if (a && a.toLowerCase() !== "house") return a;
    if (b && b.toLowerCase() !== "house") return b;
    return a || b || "";
  }
  /* A new quote uses the deal's rep when that deal already has one.
     Otherwise it uses the signed-in person. The company owner is not a fallback. */
  function defaultQuoteRep(dealRep, signedIn) {
    if (dealRep != null && String(dealRep).trim() !== "") return String(dealRep);
    return signedIn || "";
  }

  function headerBackfill(quote, deal) {
    var patch = {};
    var line = quote && quote.lines && quote.lines[0];
    if (!line || !deal) return patch;
    var headerCost = deal.vendor_price_per_unit;
    var headerVendor = deal.vendor_id;
    if ((headerCost == null || headerCost === "") && line.cost != null && line.cost !== "") patch.vendor_price_per_unit = line.cost;
    if ((headerVendor == null || headerVendor === "") && line.vendor_id != null && line.vendor_id !== "") patch.vendor_id = line.vendor_id;
    return patch;
  }

  function itemRow(l, cls) {
    return "<tr" + (cls ? " class='" + cls + "'" : "") + "><td>" + esc(itemName(l)) + "</td><td class='r'>" + esc(qtyText(l.qty)) + "</td><td>" + esc(l.unit || "") + "</td><td class='r'>" + esc(money(l.price)) + "</td><td class='r'>" + esc(money(lineTotal(l))) + "</td></tr>";
  }
  function docHtml(m) {
    var parts = splitLines(m.lines);
    var rows = parts.included.map(function (l) { return itemRow(l, ""); }).join("");
    var opt = "";
    if (parts.excluded.length) {
      opt = "<tr class='qd-opthead'><td colspan='5'>Optional add-ons</td></tr>" +
        parts.excluded.map(function (l) { return itemRow(l, "qd-opt"); }).join("") +
        "<tr class='qd-optnote'><td colspan='4'>Optional add-ons: " + esc(money(parts.optionalExcluded)) + " not included</td><td class='r'>" + esc(money(parts.optionalExcluded)) + "</td></tr>";
    }
    var valid = m.date ? longDate(addDays(m.date, +m.valid || 30)) : "";
    var choose = parts.excluded.length ? "<p class=\"qd-terms\">Optional items are listed with their price and are not in the total. Tell your Driven contact which optional items you want.</p>" : "";
    return '<div class="qdoc"><div class="qd-head"><div class="qd-brand"><div><div class="qd-name">Driven Solutions</div><div class="qd-web">265 Mound View Rd, Ste 2, River Falls, WI 54022<br>612-394-2973 · www.drivensol.com</div></div></div><div><div class="qd-title">Quote</div><table class="qd-meta"><tr><td>Quote #</td><td>' + esc(m.number || "") + "</td></tr><tr><td>Date</td><td>" + esc(longDate(m.date)) + "</td></tr><tr><td>Valid until</td><td>" + esc(valid) + "</td></tr></table></div></div>" +
      '<div class="qd-body"><div class="qd-parties"><div><h4>Prepared for</h4><b>' + esc(m.companyName || "") + "</b>" + (m.contactName ? "<br>Attn: " + esc(m.contactName) : "") + (m.contactEmail ? "<br>" + esc(m.contactEmail) : "") + (m.contactPhone ? "<br>" + esc(m.contactPhone) : "") + "</div><div><h4>Ship to</h4>" + esc(m.ship || m.billing || "") + "</div><div><h4>Your Driven contact</h4><b>" + esc(m.repName || "") + "</b>" + (m.repEmail ? "<br>" + esc(m.repEmail) : "") + "</div></div>" +
      '<table class="qd-items"><thead><tr><th>Item</th><th class="r">Qty</th><th>Unit</th><th class="r">Unit price</th><th class="r">Total</th></tr></thead><tbody>' + rows +
      '<tr class="qd-total"><td colspan="3"></td><td class="r">Total</td><td class="r">' + esc(money(parts.total)) + "</td></tr>" + opt + "</tbody></table>" +
      choose +
      '<div class="qd-terms">' + esc(m.terms || TERMS).replace(/\n/g, "<br>") + "</div><p class=\"qd-terms\">To order, email your PO to orders@drivensol.com and include quote number " + esc(m.number || "") + ".</p>" +
      '<div class="qd-accept"><div>Accepted by</div><div>PO #</div><div>Date</div></div></div></div>';
  }

  function download(m) {
    var lib = window.jspdf;
    if (!lib || !lib.jsPDF) return { ok: false, message: "Could not build the PDF. The PDF library did not load. Use Print and choose Save as PDF." };
    var doc = new lib.jsPDF({ unit: "pt", format: "letter" });
    var pageW = doc.internal.pageSize.getWidth();
    var pageH = doc.internal.pageSize.getHeight();
    var y = 0;
    function need(h) {
      if (y + h <= pageH - 48) return;
      doc.addPage();
      y = 48;
    }
    doc.setFillColor(58, 58, 60);
    doc.rect(0, 0, pageW, 96, "F");
    doc.setTextColor(135, 252, 96);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("Driven Solutions", 40, 42);
    doc.setFontSize(26);
    doc.text("Quote", pageW - 40, 42, { align: "right" });
    doc.setTextColor(220, 220, 220);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("265 Mound View Rd, Ste 2, River Falls, WI 54022", 40, 62);
    doc.text("612-394-2973  ·  www.drivensol.com", 40, 76);
    doc.text("Quote # " + (m.number || ""), pageW - 40, 64, { align: "right" });
    doc.text(m.date ? longDate(m.date) : "", pageW - 40, 78, { align: "right" });
    y = 122;
    doc.setTextColor(43, 43, 45);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Prepared for", 40, y);
    doc.text("Ship to", 230, y);
    doc.text("Your Driven contact", 420, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    var left = doc.splitTextToSize([m.companyName || "", m.contactName ? "Attn: " + m.contactName : "", m.contactEmail || "", m.contactPhone || ""].filter(Boolean).join("\n"), 170);
    var mid = doc.splitTextToSize(m.ship || m.billing || "", 170);
    var right = doc.splitTextToSize([m.repName || "", m.repEmail || ""].filter(Boolean).join("\n"), 150);
    doc.text(left, 40, y + 16);
    doc.text(mid, 230, y + 16);
    doc.text(right, 420, y + 16);
    y += 16 + Math.max(left.length, mid.length, right.length, 1) * 13 + 18;
    if (m.date) {
      doc.setFontSize(10);
      doc.text("Valid until " + longDate(addDays(m.date, +m.valid || 30)), 40, y);
      y += 18;
    }
    need(28);
    doc.setFillColor(58, 58, 60);
    doc.rect(40, y, pageW - 80, 20, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Item", 48, y + 13);
    doc.text("Qty", 330, y + 13, { align: "right" });
    doc.text("Unit", 380, y + 13);
    doc.text("Unit price", 470, y + 13, { align: "right" });
    doc.text("Total", pageW - 48, y + 13, { align: "right" });
    y += 32;
    doc.setTextColor(43, 43, 45);
    doc.setFont("helvetica", "normal");
    var parts = splitLines(m.lines);
    function paintLine(l) {
      var wrapped = doc.splitTextToSize(itemName(l) || "Item", 250);
      need(wrapped.length * 13 + 8);
      doc.text(wrapped, 48, y);
      doc.text(qtyText(l.qty), 330, y, { align: "right" });
      doc.text(l.unit || "", 380, y);
      doc.text(money(l.price), 470, y, { align: "right" });
      doc.text(money(lineTotal(l)), pageW - 48, y, { align: "right" });
      y += wrapped.length * 13 + 8;
    }
    parts.included.forEach(paintLine);
    need(28);
    doc.setFont("helvetica", "bold");
    doc.text("Total", 470, y, { align: "right" });
    doc.text(money(parts.total), pageW - 48, y, { align: "right" });
    y += 22;
    if (parts.excluded.length) {
      need(36);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("Optional add-ons", 48, y);
      y += 16;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      parts.excluded.forEach(paintLine);
      need(28);
      doc.setFont("helvetica", "bold");
      var addon = doc.splitTextToSize("Optional add-ons: " + money(parts.optionalExcluded) + " not included", pageW - 80);
      doc.text(addon, 48, y);
      y += addon.length * 13 + 8;
      doc.setFont("helvetica", "normal");
      var choose = doc.splitTextToSize("Optional items are listed with their price and are not in the total. Tell your Driven contact which optional items you want.", pageW - 80);
      need(choose.length * 12 + 8);
      doc.text(choose, 48, y);
      y += choose.length * 12 + 10;
    }
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    var terms = doc.splitTextToSize(m.terms || TERMS, pageW - 80);
    need(terms.length * 12 + 24);
    doc.text(terms, 40, y);
    y += terms.length * 12 + 14;
    var order = doc.splitTextToSize("To order, email your PO to orders@drivensol.com and include quote number " + (m.number || "") + ".", pageW - 80);
    need(order.length * 12);
    doc.text(order, 40, y);
    var safe = String(m.number || "quote").replace(/[^\w.-]+/g, "-");
    doc.save("Driven-Solutions-Quote-" + safe + ".pdf");
    return { ok: true };
  }

  window.CRMQuote = {
    TERMS: TERMS,
    UNITS: UNITS,
    total: total,
    splitLines: splitLines,
    describe: describe,
    dealPatch: dealPatch,
    quoteRepOnLoad: quoteRepOnLoad,
    keepQuoteRep: keepQuoteRep,
    defaultQuoteRep: defaultQuoteRep,
    headerBackfill: headerBackfill,
    applyDealOntoQuote: applyDealOntoQuote,
    lineFromOpportunity: lineFromOpportunity,
    opportunityLabel: opportunityLabel,
    quickBooksDescription: quickBooksDescription,
    briefFieldValue: briefFieldValue,
    quoteExpired: quoteExpired,
    quoteAgeBase: quoteAgeBase,
    QUOTE_SENT_LIMIT: QUOTE_SENT_LIMIT,
    docHtml: docHtml,
    download: download
  };
})();
