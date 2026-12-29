var assert = require("assert");
var Ops = require("./l10-ops-metrics.js");

assert.strictEqual(Ops.weekdayHours("2026-12-28T15:00:00Z", "2026-12-28T18:00:00Z"), 3);

var model = Ops.build({
  activity: [
    { deal_id: 1, note: "Created in Working On Quote.", at: "2026-12-22T15:00:00Z" },
    { deal_id: 1, note: "working_on_quote -> quote_sent", at: "2026-12-22T18:00:00Z" }
  ],
  deals: [
    { id: 2, stage: "delivered", delivered_on: "2026-12-22", est_delivery_date: "2026-12-23", stage_changed_at: "2026-12-22T18:00:00Z" },
    { id: 3, stage: "customer_po", delivered_on: null, est_delivery_date: "2026-12-24", stage_changed_at: "2026-12-22T18:00:00Z" }
  ],
  vendor_scores: [],
  vendor_pos: { po_count: 4, promised_count: 0, received_count: 0, on_time_count: 0 },
  reviews: [{ checked_on: "2026-12-29", rating: 5, review_count: 3 }],
  vmi_orders: [],
  vmi_shipments: []
}, { w1: "2026-11-30", w2: "2026-12-07", w3: "2026-12-14", w4: "2026-12-21" });

assert.strictEqual(model.weeks.w4.quote_time, 3);
assert.strictEqual(model.fulfillment.value, 50);
assert.strictEqual(model.on_time.value, 100);
assert.strictEqual(model.vendor.value, null);
assert.ok(model.vendor.reason.indexOf("No vendor scorecard") >= 0);
assert.strictEqual(model.reviews.count, 3);
assert.strictEqual(model.thank_yous.value, null);
assert.ok(model.thank_yous.reason.indexOf("not logged") >= 0);
assert.strictEqual(model.reviews.rating, 5);

var data = Ops.apply({}, model);
assert.strictEqual(data.quote_time_w4, 3);
assert.strictEqual(data.owner_metrics.reviews.count, 3);
assert.ok(!Object.prototype.hasOwnProperty.call(data, "vendor_performance_w4"));

console.log("l10-ops-metrics tests passed");
