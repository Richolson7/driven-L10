var assert = require("assert");

function memoryStorage() {
  var data = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem: function (key, value) { data[key] = String(value); },
    removeItem: function (key) { delete data[key]; },
    key: function (i) { return Object.keys(data)[i] || null; },
    get length() { return Object.keys(data).length; }
  };
}

global.localStorage = memoryStorage();
global.sessionStorage = memoryStorage();
global.window = global;

var Cache = require("./driven-page-cache.js");

var token = {
  access_token: "tok",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { email: "Rich@DrivenSol.com" }
};
localStorage.setItem(Cache.tokenKey, JSON.stringify(token));

assert.strictEqual(Cache.sessionEmail(), "rich@drivensol.com");
assert.strictEqual(Cache.get("huddle"), null);

assert.strictEqual(Cache.set("huddle", { board: "yesterday" }), true);
assert.deepStrictEqual(Cache.get("huddle"), { board: "yesterday" });
assert.strictEqual(Cache.get("crm"), null);

Cache.set("crm", { view: "sales-marketing" }, "amber@drivensol.com");
assert.strictEqual(Cache.get("crm"), null);
assert.deepStrictEqual(Cache.get("crm", "amber@drivensol.com"), { view: "sales-marketing" });

Cache.clear("rich@drivensol.com");
assert.strictEqual(Cache.get("huddle"), null);
assert.deepStrictEqual(Cache.get("crm", "amber@drivensol.com"), { view: "sales-marketing" });

localStorage.setItem(Cache.tokenKey, JSON.stringify({
  access_token: "tok",
  expires_at: Math.floor(Date.now() / 1000) - 10,
  user: { email: "rich@drivensol.com" }
}));
assert.strictEqual(Cache.sessionEmail(), "");
assert.strictEqual(Cache.readSession(), null);

console.log("driven-page-cache tests passed");
