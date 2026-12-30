var assert = require("assert");
var Z = require("./delivery-zone.js");

var home = Z.checkPoint(Z.START.lat, Z.START.lng);
assert.ok(home.inside);
assert.strictEqual(home.message, "inside our truck zone");
assert.ok(home.miles < 0.1);

var hudson = Z.checkPoint(44.9747, -92.7569);
assert.ok(hudson.miles < 35);
assert.ok(hudson.inside);

var madison = Z.checkPoint(43.0731, -89.4012);
assert.ok(madison.miles > 35);
assert.strictEqual(madison.message, "outside the zone, contact us for delivery options");

console.log("delivery-zone tests passed");
