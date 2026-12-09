/* Focus restore and Tab wrapping after a field save rebuilds the panel. */
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var F = require("./crm-form-focus.js");

function el(extra) {
  var node = {
    dataset: {},
    value: "",
    type: "text",
    focused: false,
    focus: function () { node.focused = true; },
    setSelectionRange: function (a, b) { node.selectionStart = a; node.selectionEnd = b; }
  };
  Object.keys(extra || {}).forEach(function (k) { node[k] = extra[k]; });
  return node;
}

function rootWith(list, body, wraps) {
  return {
    contains: function (node) { return list.indexOf(node) >= 0; },
    querySelector: function (sel) {
      if (sel === ".dbody") return body || null;
      for (var i = 0; i < list.length; i++) if (list[i].sel === sel) return list[i];
      return null;
    },
    querySelectorAll: function (sel) {
      if (sel === ".tablewrap") return wraps || [];
      return [];
    }
  };
}

assert.strictEqual(F.fieldKey({ dataset: { ol: "16:0:freight" } }), "ol:16:0:freight");
assert.strictEqual(F.fieldKey({ dataset: { od: "16:driven_po_url" } }), "od:16:driven_po_url");
assert.strictEqual(F.selectorFor("ol:16:0:desc"), "[data-ol='16:0:desc']");
assert.strictEqual(F.selectorFor("od:16:vendor_invoice"), "[data-od='16:vendor_invoice']");
assert.strictEqual(F.fieldKey({ dataset: { ql: "1:desc" } }), "ql:1:desc");
assert.strictEqual(F.fieldKey({ dataset: { dl: "0:cost" } }), "dl:0:cost");
assert.strictEqual(F.fieldKey({ dataset: { q: "rep" } }), "q:rep");
assert.strictEqual(F.fieldKey({ dataset: { k: "sales_rep" } }), "k:sales_rep");
assert.strictEqual(F.fieldKey({ dataset: { x: "phone" } }), "x:phone");
assert.strictEqual(F.fieldKey({ dataset: {}, id: "ndCo" }), "id:ndCo");
assert.strictEqual(F.fieldKey(null), "");
assert.strictEqual(F.NEW_DEAL_FOCUS, "id:ndCo");
assert.strictEqual(F.selectorFor("id:ndCo"), "#ndCo");
assert.strictEqual(F.selectorFor("q:rep"), "[data-q='rep']");
assert.strictEqual(F.selectorFor("ql:2:sales_rep"), "[data-ql='2:sales_rep']");

var body = { scrollTop: 180, scrollLeft: 12 };
var wrap = { scrollLeft: 640, scrollTop: 88 };
var typed = el({
  dataset: { q: "po" },
  value: "PO-441 typed",
  selectionStart: 3,
  selectionEnd: 6,
  sel: "[data-q='po']"
});
var place = F.capture(rootWith([typed], body, [wrap]), typed);
assert.strictEqual(place.focus.key, "q:po");
assert.strictEqual(place.focus.value, "PO-441 typed");
assert.strictEqual(place.focus.start, 3);
assert.strictEqual(place.focus.end, 6);
assert.strictEqual(place.top, 180);
assert.strictEqual(place.tables[0], 640);
assert.strictEqual(place.tableTops[0], 88);

var rebuilt = el({ dataset: { q: "po" }, value: "PO-441", sel: "[data-q='po']" });
var body2 = { scrollTop: 0, scrollLeft: 0 };
var wrap2 = { scrollLeft: 0 };
var restored = F.restore(rootWith([rebuilt], body2, [wrap2]), place);
assert.strictEqual(restored.focused, true);
assert.strictEqual(rebuilt.focused, true);
assert.strictEqual(rebuilt.value, "PO-441 typed");
assert.strictEqual(rebuilt.selectionStart, 3);
assert.strictEqual(rebuilt.selectionEnd, 6);
assert.strictEqual(body2.scrollTop, 180);
assert.strictEqual(wrap2.scrollLeft, 640);
assert.strictEqual(wrap2.scrollTop, 88);

var box = el({ dataset: {}, type: "checkbox", checked: true, id: "opt", sel: "#opt" });
var checked = F.capture(rootWith([box], null, []), box);
var box2 = el({ dataset: {}, type: "checkbox", checked: false, id: "opt", sel: "#opt" });
F.restore(rootWith([box2], null, []), checked);
assert.strictEqual(box2.checked, true);

assert.strictEqual(F.focusStep(4, 0, false), 1);
assert.strictEqual(F.focusStep(4, 3, false), 0);
assert.strictEqual(F.focusStep(4, 0, true), 3);
assert.strictEqual(F.focusStep(4, 2, true), 1);
assert.strictEqual(F.focusStep(3, -1, false), 0);
assert.strictEqual(F.focusStep(3, -1, true), 2);
assert.strictEqual(F.focusStep(0, 0, false), 0);

var outside = F.capture(rootWith([], body, []), typed);
assert.strictEqual(outside.focus, null);

var app = fs.readFileSync(path.join(__dirname, "crm-app.js"), "utf8");
var html = fs.readFileSync(path.join(__dirname, "../crm.html"), "utf8");
var doc = fs.readFileSync(path.join(__dirname, "../docs/tab-and-enter-in-forms.md"), "utf8");
assert.ok(html.indexOf("js/crm-form-focus.js") >= 0);
assert.ok(app.indexOf("CRMFormFocus.capture") >= 0);
assert.ok(app.indexOf("CRMFormFocus.restore") >= 0);
assert.ok(app.indexOf("CRMFormFocus.focusStep") >= 0);
assert.ok(app.indexOf("if (coSel.focus) coSel.focus();") >= 0);
assert.ok(app.indexOf("Tab and Enter in forms") >= 0);
assert.ok(doc.indexOf("Tab and Enter") >= 0);
assert.ok(doc.indexOf("Customer") >= 0);

console.log("crm-form-focus tests ok");
