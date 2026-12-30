/* Last successful page data for Morning Huddle, CRM, and Vendor Portal.
   Tab switches paint this immediately, then the page refreshes in the background.
   Rows stay in this browser, keyed by the signed-in email. Sign-out clears them.
   This file does not talk to the database and does not change who can see a row. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.DrivenPageCache = api;
})(typeof window !== "undefined" ? window : this, function (root) {
  var TOKEN_KEY = "sb-igaylyhkssahczubiztb-auth-token";
  var PREFIX = "driven-page-cache:";
  var MAX_AGE_MS = 12 * 60 * 60 * 1000;
  var memory = {};

  function readSession() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(TOKEN_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var session = data && (data.currentSession || data);
      if (!session || !session.access_token) return null;
      if (session.expires_at && session.expires_at * 1000 < Date.now()) return null;
      return session;
    } catch (e) {
      return null;
    }
  }

  function sessionEmail() {
    var session = readSession();
    return String((session && session.user && session.user.email) || "").trim().toLowerCase();
  }

  function storageKey(page, email) {
    return PREFIX + String(page || "") + ":" + String(email || "").trim().toLowerCase();
  }

  function readRaw(key) {
    if (Object.prototype.hasOwnProperty.call(memory, key)) return memory[key];
    try {
      var raw = root.sessionStorage && root.sessionStorage.getItem(key);
      if (!raw && root.localStorage) raw = root.localStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      memory[key] = parsed;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeRaw(key, value) {
    memory[key] = value;
    var raw;
    try { raw = JSON.stringify(value); } catch (e) { return false; }
    try {
      if (root.sessionStorage) root.sessionStorage.setItem(key, raw);
    } catch (e) {
      try { if (root.sessionStorage) root.sessionStorage.removeItem(key); } catch (e2) {}
    }
    try {
      if (root.localStorage) root.localStorage.setItem(key, raw);
      return true;
    } catch (e) {
      return false;
    }
  }

  function get(page, email) {
    email = String(email || sessionEmail() || "").trim().toLowerCase();
    if (!page || !email) return null;
    var row = readRaw(storageKey(page, email));
    if (!row || row.email !== email || !row.payload) return null;
    if (row.savedAt && Date.now() - row.savedAt > MAX_AGE_MS) return null;
    return row.payload;
  }

  function set(page, payload, email) {
    email = String(email || sessionEmail() || "").trim().toLowerCase();
    if (!page || !email || payload == null) return false;
    return writeRaw(storageKey(page, email), {
      email: email,
      savedAt: Date.now(),
      payload: payload
    });
  }

  function clear(email) {
    email = String(email || "").trim().toLowerCase();
    var stores = [];
    if (root.sessionStorage) stores.push(root.sessionStorage);
    if (root.localStorage) stores.push(root.localStorage);
    stores.forEach(function (store) {
      var keys = [];
      try {
        for (var i = 0; i < store.length; i++) keys.push(store.key(i));
      } catch (e) { return; }
      keys.forEach(function (key) {
        if (!key || key.indexOf(PREFIX) !== 0) return;
        if (email && key.slice(-(email.length + 1)) !== ":" + email) return;
        try { store.removeItem(key); } catch (e2) {}
      });
    });
    Object.keys(memory).forEach(function (key) {
      if (key.indexOf(PREFIX) !== 0) return;
      if (email && key.slice(-(email.length + 1)) !== ":" + email) return;
      delete memory[key];
    });
  }

  return {
    tokenKey: TOKEN_KEY,
    readSession: readSession,
    sessionEmail: sessionEmail,
    get: get,
    set: set,
    clear: clear
  };
});
