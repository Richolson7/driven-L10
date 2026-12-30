var assert = require("assert");
var fs = require("fs");
var path = require("path");

var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
assert.ok(app.indexOf('from("cc_feedback").insert') >= 0);
assert.ok(app.indexOf("Feedback sent.") >= 0);
assert.ok(app.indexOf("Feedback did not send.") >= 0);
assert.ok(app.indexOf("Notes saved in this browser.") < 0);
assert.ok(app.indexOf('localStorage.removeItem("driven-crm-feedback")') >= 0);
assert.ok(app.indexOf('from("cc_feedback").insert') >= 0);
assert.ok(app.indexOf('from("cc_feedback").insert({\n      section_key: "crm"') >= 0);

var sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20261230170000_cc_feedback_crm_team_insert.sql"), "utf8");
assert.ok(sql.indexOf("private.is_crm_team()") >= 0);
assert.ok(sql.indexOf("cc_private.is_allowlisted()") >= 0);
assert.ok(sql.indexOf("for select") < 0);

console.log("crm-feedback tests passed");
