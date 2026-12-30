var assert = require("assert");
var fs = require("fs");
var path = require("path");
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
var supply = fs.readFileSync(path.join(__dirname, "crm-supply.js"), "utf8");
var html = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
var sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261229230000_ship_date_on_shipped.sql"), "utf8");

assert.ok(app.indexOf('stage.key === "driven_po"') >= 0);
assert.ok(app.indexOf('k !== "est_ship_date"') >= 0);
assert.ok(app.indexOf('stage.key === "shipped"') >= 0);
assert.ok(app.indexOf('req.push("est_ship_date")') >= 0);
assert.ok(sql.indexOf("array['driven_po_url']") >= 0);
assert.ok(sql.indexOf("array['est_ship_date', 'est_delivery_date']") >= 0);
assert.ok(sql.indexOf("_vendor_invoice") >= 0);

assert.ok(app.indexOf("Driven Invoice") >= 0);
assert.ok(app.indexOf("Vendor Invoice") >= 0);
assert.ok(app.indexOf("invoiceBoxesHtml") >= 0);
assert.ok(app.indexOf('l: "Vendor INV #"') >= 0);
assert.ok(app.indexOf('l: "Driven INV #"') >= 0);
assert.ok(app.indexOf('l: "Vendor PO #"') < 0);
assert.ok(app.indexOf('l: "Customer PO link"') < 0);
assert.ok(app.indexOf('k: "vendor_po_number"') >= 0);
assert.ok(app.indexOf('k: "customer_po_url"') >= 0);
assert.ok(app.indexOf("invoiceCardLabel") >= 0);
assert.ok(app.indexOf("class='inv'") >= 0);
assert.ok(html.indexOf(".card .inv") >= 0);
assert.ok(html.indexOf("js/crm-ops-fields.js") >= 0);
assert.ok(app.indexOf("data-delivery=") >= 0);
assert.ok(app.indexOf("In-House Delivery") < 0);
assert.ok(supply.indexOf("<legend>Vendor POs</legend>") < 0);
assert.ok(supply.indexOf("Saved vendor PO") >= 0);
assert.ok(supply.indexOf("vendor_po_number") >= 0);
assert.ok(supply.indexOf("invoiceNumber") < 0);

assert.ok(app.indexOf("boardScrollTop") >= 0);
assert.ok(app.indexOf("wireBoardScroll") >= 0);
assert.ok(html.indexOf(".board-scroll-top") >= 0);
var topAt = app.indexOf("boardScrollTop");
var wrapAt = app.indexOf("id='boardWrap'");
assert.ok(topAt >= 0 && wrapAt > topAt);

console.log("crm-invoice-pipeline tests passed");
