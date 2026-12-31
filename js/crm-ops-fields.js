/* Pipeline invoice labels and quote delivery choices.
   Invoice numbers come from the deal, its lines, and linked QuickBooks docs.
   Delivery is stored on crm_deals.delivery_method. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMOpsFields = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var DELIVERY = [
    { value: "own_truck", label: "In-House Delivery" },
    { value: "carrier", label: "3rd Party Ship" },
    { value: "vendor_ship", label: "Vendor Ship" }
  ];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function cleanInvoice(value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) return "";
    if (/^tbd$/i.test(text)) return "";
    return text.replace(/^inv(?:oice)?\s*#?\s*/i, "");
  }

  function addInvoice(list, value) {
    var text = cleanInvoice(value);
    if (!text) return;
    if (list.indexOf(text) < 0) list.push(text);
  }

  function invoiceNumbers(deal) {
    var nums = [];
    if (!deal) return nums;
    addInvoice(nums, deal.driven_invoice);
    var lines = (deal.quote && deal.quote.lines) || deal.lines || [];
    lines.forEach(function (line) { addInvoice(nums, line && line.invoice_number); });
    (deal.qb_docs || []).forEach(function (doc) { addInvoice(nums, doc); });
    return nums;
  }

  function invoiceCardLabel(deal) {
    var nums = invoiceNumbers(deal);
    if (!nums.length) return "";
    return "INV #" + nums.join(", ");
  }

  function normalizeDelivery(value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) return "";
    var found = DELIVERY.find(function (row) {
      return row.value === text || row.label.toLowerCase() === text.toLowerCase();
    });
    return found ? found.value : "";
  }

  function deliveryLabel(value) {
    var key = normalizeDelivery(value);
    var found = DELIVERY.find(function (row) { return row.value === key; });
    return found ? found.label : "Not set";
  }

  function isInHouse(value) {
    return normalizeDelivery(value) === "own_truck";
  }

  function isUnset(value) {
    return !normalizeDelivery(value);
  }

  function selectHtml(value, attr) {
    var current = normalizeDelivery(value);
    var html = "<select " + attr + " aria-label='Delivery'>";
    html += "<option value=''" + (!current ? " selected" : "") + ">Not set</option>";
    DELIVERY.forEach(function (row) {
      html += "<option value='" + row.value + "'" + (current === row.value ? " selected" : "") + ">" + esc(row.label) + "</option>";
    });
    return html + "</select>";
  }

  return {
    DELIVERY: DELIVERY,
    invoiceNumbers: invoiceNumbers,
    invoiceCardLabel: invoiceCardLabel,
    normalizeDelivery: normalizeDelivery,
    deliveryLabel: deliveryLabel,
    isInHouse: isInHouse,
    isUnset: isUnset,
    selectHtml: selectHtml
  };
});
