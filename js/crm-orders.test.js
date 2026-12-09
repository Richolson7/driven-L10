/* Open Orders display helpers. Freight shown here is not written back. */
var assert = require("assert");
var Orders = require("./crm-orders.js");

assert.strictEqual(Orders.shownFreight(148.21, 10, 20), 148.21);
assert.strictEqual(Orders.shownFreight(null, 148.21, 217.72), 148.21);
assert.strictEqual(Orders.shownFreight("", 217.72, null), 217.72);
assert.strictEqual(Orders.shownFreight(null, null, 217.72), 217.72);
assert.strictEqual(Orders.shownFreight(null, null, null), null);
assert.strictEqual(Orders.shownFreight(null, 0, 217.72), 0);
assert.strictEqual(Orders.shownFreight("", "", 0), 0);

var linked = Orders.vendorInvoiceValue("typed", "B-100");
assert.strictEqual(linked.locked, true);
assert.strictEqual(linked.value, "B-100");
var typed = Orders.vendorInvoiceValue("V-44", "");
assert.strictEqual(typed.locked, false);
assert.strictEqual(typed.value, "V-44");
var blank = Orders.vendorInvoiceValue("", null);
assert.strictEqual(blank.locked, false);
assert.strictEqual(blank.value, "");

var csv = Orders.csv([{
  lineDate: "2026-12-07", customer: "SV Labs", description: "Film", invoice: "100",
  rep: "Annie", category: "Film", vendor: "Acme", qty: 2, unit: "roll",
  vendorPrice: 3, freight: 148.21, sellPrice: 9,
  calc: Orders.calc({ qty: 2, price: 9, cost: 3, freight: 148.21 }),
  stage: "Customer PO", po: "PO1", drivenPo: "DS-2375", vendorInvoice: "V-9",
  estShip: "", estDelivery: "", invoiceSent: "", paid: ""
}]);
assert.ok(csv.indexOf("Driven PO") > -1);
assert.ok(csv.indexOf("Vendor Invoice") > -1);
assert.ok(csv.indexOf("DS-2375") > -1);
assert.ok(csv.indexOf("V-9") > -1);
assert.ok(csv.indexOf("Vendor PO") < 0);

console.log("crm-orders tests ok");
