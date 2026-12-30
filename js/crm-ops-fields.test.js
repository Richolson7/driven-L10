var assert = require("assert");
var Fields = require("./crm-ops-fields.js");

assert.strictEqual(Fields.invoiceCardLabel({}), "");
assert.strictEqual(Fields.invoiceCardLabel({ driven_invoice: "TBD" }), "");
assert.strictEqual(Fields.invoiceCardLabel({
  driven_invoice: "",
  quote: { lines: [{ invoice_number: "20533" }] }
}), "INV #20533");
assert.strictEqual(Fields.invoiceCardLabel({
  driven_invoice: "INV #20558",
  quote: { lines: [{ invoice_number: "20558" }, { invoice_number: "20559" }] },
  qb_docs: ["20558"]
}), "INV #20558, 20559");
assert.deepStrictEqual(Fields.invoiceNumbers({
  quote: { lines: [{ invoice_number: "" }, { invoice_number: "20540" }] },
  qb_docs: ["20532"]
}), ["20540", "20532"]);

assert.strictEqual(Fields.normalizeDelivery(""), "");
assert.strictEqual(Fields.normalizeDelivery(null), "");
assert.strictEqual(Fields.normalizeDelivery("own_truck"), "own_truck");
assert.strictEqual(Fields.normalizeDelivery("In-House Delivery"), "own_truck");
assert.strictEqual(Fields.normalizeDelivery("3rd Party Ship"), "carrier");
assert.strictEqual(Fields.normalizeDelivery("Vendor Ship"), "vendor_ship");
assert.strictEqual(Fields.deliveryLabel(""), "Not set");
assert.strictEqual(Fields.isInHouse("own_truck"), true);
assert.strictEqual(Fields.isInHouse("carrier"), false);
assert.strictEqual(Fields.isUnset(""), true);
assert.strictEqual(Fields.isUnset("vendor_ship"), false);

var html = Fields.selectHtml("", "data-delivery='12'");
assert.ok(html.indexOf("Not set") >= 0);
assert.ok(html.indexOf("In-House Delivery") >= 0);
assert.ok(html.indexOf("3rd Party Ship") >= 0);
assert.ok(html.indexOf("Vendor Ship") >= 0);
assert.ok(html.indexOf("data-delivery='12'") >= 0);
assert.ok(Fields.selectHtml("carrier", "data-k='delivery_method'").indexOf("value='carrier' selected") >= 0);

console.log("crm-ops-fields tests passed");
