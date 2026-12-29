var assert = require("assert");
var Routes = require("./crm-routes.js");

assert.strictEqual(Routes.usableAddress("MN"), "");
assert.ok(Routes.usableAddress("3101 Louisiana Ave N, New Hope, MN 55427"));
assert.strictEqual(Routes.zoneFor(35), "own_truck");
assert.strictEqual(Routes.zoneFor(35.1), "carrier");

var start = Routes.START;
var near = { lat: 44.87, lng: -92.62, company_name: "Near" };
var far = { lat: 45.4, lng: -92.6, company_name: "Far" };
var ordered = Routes.nearestOrder([far, near], start);
assert.strictEqual(ordered[0].company_name, "Near");
assert.ok(Routes.haversineMiles(start, near) < 35);
assert.ok(Routes.summaryText({ name: "Tuesday", stops: [{ company_name: "Near", address: "River Falls", zone: "own_truck" }] }).indexOf("Own truck") >= 0);

var fs = require("fs");
var path = require("path");
var crm = fs.readFileSync(path.join(__dirname, "..", "crm.html"), "utf8");
assert.ok(crm.indexOf("js/crm-routes.js") >= 0);
assert.ok(crm.indexOf("leaflet") >= 0);
assert.ok(crm.indexOf('data-view="routes"') >= 0);
var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf("Send feedback button is at the top right") >= 0);
assert.ok(app.indexOf("One sentence is enough") >= 0);
assert.ok(crm.indexOf("claude.ai/artifact") < 0);
var sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261229230000_crm_routes.sql"), "utf8");
assert.ok(sql.indexOf("crm_route_stops") >= 0);
assert.ok(sql.indexOf("private.is_crm_team()") >= 0);

console.log("crm-routes tests passed");
