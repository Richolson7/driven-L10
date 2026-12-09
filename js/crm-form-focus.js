/* Keep the cursor in a CRM form after a field save rebuilds the panel.
   This file does not talk to the database. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CRMFormFocus = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  var NEW_DEAL_FOCUS = "id:ndCo";

  function fieldKey(el) {
    if (!el) return "";
    var d = el.dataset || {};
    if (d.ql) return "ql:" + d.ql;
    if (d.dl) return "dl:" + d.dl;
    if (d.ol) return "ol:" + d.ol;
    if (d.od) return "od:" + d.od;
    if (d.q) return "q:" + d.q;
    if (d.k) return "k:" + d.k;
    if (d.x) return "x:" + d.x;
    if (d.g) return "g:" + d.g;
    if (el.id) return "id:" + el.id;
    return "";
  }

  function selectorFor(key) {
    if (!key) return "";
    var cut = key.indexOf(":");
    if (cut < 0) return "";
    var kind = key.slice(0, cut);
    var rest = key.slice(cut + 1).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    if (kind === "id") return "#" + rest.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1");
    if (kind === "ql") return "[data-ql='" + rest + "']";
    if (kind === "dl") return "[data-dl='" + rest + "']";
    if (kind === "ol") return "[data-ol='" + rest + "']";
    if (kind === "od") return "[data-od='" + rest + "']";
    if (kind === "q") return "[data-q='" + rest + "']";
    if (kind === "k") return "[data-k='" + rest + "']";
    if (kind === "x") return "[data-x='" + rest + "']";
    if (kind === "g") return "[data-g='" + rest + "']";
    return "";
  }

  function readSelection(el) {
    try {
      if (typeof el.selectionStart === "number") return { start: el.selectionStart, end: el.selectionEnd };
    } catch (err) {}
    return null;
  }

  function capture(root, active) {
    var focus = null;
    if (active && root && active !== root && typeof root.contains === "function" && root.contains(active)) {
      var key = fieldKey(active);
      if (key) {
        focus = { key: key };
        if (active.type === "checkbox" || active.type === "radio") focus.checked = !!active.checked;
        else if ("value" in active) focus.value = active.value;
        var sel = readSelection(active);
        if (sel) {
          focus.start = sel.start;
          focus.end = sel.end;
        }
      }
    }
    var body = root && root.querySelector ? root.querySelector(".dbody") : null;
    var wraps = root && root.querySelectorAll ? root.querySelectorAll(".tablewrap") : [];
    var tables = [];
    var tableTops = [];
    for (var i = 0; i < wraps.length; i++) {
      tables.push(wraps[i].scrollLeft || 0);
      tableTops.push(wraps[i].scrollTop || 0);
    }
    return {
      top: body ? body.scrollTop || 0 : (root && root.scrollTop) || 0,
      left: body ? body.scrollLeft || 0 : (root && root.scrollLeft) || 0,
      tables: tables,
      tableTops: tableTops,
      focus: focus
    };
  }

  function writeValue(el, focus) {
    if (!el || !focus) return;
    if (el.type === "checkbox" || el.type === "radio") el.checked = !!focus.checked;
    else if (focus.value != null && "value" in el) el.value = focus.value;
  }

  function writeSelection(el, focus) {
    if (!el || !focus || typeof focus.start !== "number" || !el.setSelectionRange) return;
    try { el.setSelectionRange(focus.start, focus.end); } catch (err) {}
  }

  function restore(root, place) {
    if (!root || !place) return { focused: false };
    var body = root.querySelector ? root.querySelector(".dbody") : null;
    function applyScroll() {
      if (body) {
        body.scrollTop = place.top || 0;
        body.scrollLeft = place.left || 0;
      } else if ("scrollTop" in root) {
        root.scrollTop = place.top || 0;
        root.scrollLeft = place.left || 0;
      }
      if (root.querySelectorAll && place.tables) {
        var wraps = root.querySelectorAll(".tablewrap");
        for (var i = 0; i < place.tables.length; i++) {
          if (wraps[i]) wraps[i].scrollLeft = place.tables[i];
        }
      }
      if (root.querySelectorAll && place.tableTops) {
        var topWraps = root.querySelectorAll(".tablewrap");
        for (var t = 0; t < place.tableTops.length; t++) {
          if (topWraps[t]) topWraps[t].scrollTop = place.tableTops[t];
        }
      }
    }
    applyScroll();
    var el = null;
    if (place.focus && place.focus.key && root.querySelector) {
      var sel = selectorFor(place.focus.key);
      el = sel ? root.querySelector(sel) : null;
      if (el) {
        writeValue(el, place.focus);
        if (el.focus) {
          try { el.focus({ preventScroll: true }); }
          catch (err) { try { el.focus(); } catch (err2) {} }
        }
        writeSelection(el, place.focus);
      }
    }
    applyScroll();
    return { focused: !!el };
  }

  /* Next tab stop inside a dialog. -1 means focus is outside the list. */
  function focusStep(count, index, shift) {
    if (!count) return 0;
    if (index < 0) return shift ? count - 1 : 0;
    var next = index + (shift ? -1 : 1);
    if (next >= count) return 0;
    if (next < 0) return count - 1;
    return next;
  }

  return {
    NEW_DEAL_FOCUS: NEW_DEAL_FOCUS,
    fieldKey: fieldKey,
    selectorFor: selectorFor,
    capture: capture,
    restore: restore,
    focusStep: focusStep
  };
});
