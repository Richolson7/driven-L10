/* Who may open the Driven staff pages.
   The allowlist is an active crm_team row. This file does not talk to the database.
   Patrick Kastens (logistics@drivensol.com) is inactive and is not a match. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.StaffGate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function match(email, rows) {
    var key = String(email || "").trim().toLowerCase();
    if (!key) return null;
    var found = (rows || []).find(function (row) {
      if (!row || row.active === false) return false;
      return String(row.email || "").trim().toLowerCase() === key;
    });
    return found || null;
  }
  function escapeLike(email) {
    return String(email || "").replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
  }
  return { match: match, escapeLike: escapeLike };
});
