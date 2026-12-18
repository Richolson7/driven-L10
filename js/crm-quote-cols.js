/* Quote line-item column widths and order.
   Saved in this browser for the signed-in person. This file does not
   read or write the database, and it does not hide cost or margin. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CRMQuoteCols = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  var COLUMNS = [
    { key: "catalog", label: "Catalog", width: 188, min: 160 },
    { key: "product", label: "Product", width: 188, min: 140 },
    { key: "category", label: "Category", width: 188, min: 150 },
    { key: "invoice", label: "Invoice #", width: 136, min: 112 },
    { key: "qty", label: "Qty", width: 128, min: 112 },
    { key: "unit", label: "Unit", width: 120, min: 108 },
    { key: "vendor", label: "Vendor", width: 150, min: 120 },
    { key: "cost", label: "Unit cost", width: 112, min: 100 },
    { key: "sell", label: "Unit sell", width: 112, min: 100 },
    { key: "lineSell", label: "Line sell", width: 116, min: 96 },
    { key: "margin", label: "Margin", width: 84, min: 72 },
    { key: "options", label: "Options", width: 128, min: 112 },
    { key: "actions", label: "", width: 168, min: 148 }
  ];
  var MAX_WIDTH = 640;

  function keys() {
    return COLUMNS.map(function (c) { return c.key; });
  }
  function byKey(key) {
    for (var i = 0; i < COLUMNS.length; i++) if (COLUMNS[i].key === key) return COLUMNS[i];
    return null;
  }
  function storageKey(userId) {
    var id = userId == null || userId === "" ? "local" : String(userId);
    return "driven-crm-quote-cols:" + id;
  }
  function clampWidth(key, width) {
    var col = byKey(key);
    var n = Math.round(+width);
    if (!col || !isFinite(n)) return col ? col.width : 80;
    if (n < col.min) return col.min;
    if (n > MAX_WIDTH) return MAX_WIDTH;
    return n;
  }
  function normalize(saved) {
    var order = [];
    var widths = {};
    var rawOrder = saved && saved.order;
    var rawWidths = saved && saved.widths;
    if (Array.isArray(rawOrder)) {
      rawOrder.forEach(function (key) {
        if (byKey(key) && order.indexOf(key) < 0) order.push(key);
      });
    }
    keys().forEach(function (key) {
      if (order.indexOf(key) < 0) order.push(key);
    });
    order.forEach(function (key) {
      var given = rawWidths && rawWidths[key];
      widths[key] = given == null || given === "" ? byKey(key).width : clampWidth(key, given);
    });
    return { order: order, widths: widths };
  }
  function read(storage, userId) {
    var raw = null;
    try { raw = JSON.parse(storage.getItem(storageKey(userId)) || "null"); } catch (e) { raw = null; }
    return normalize(raw);
  }
  function write(storage, userId, layout) {
    var next = normalize(layout);
    storage.setItem(storageKey(userId), JSON.stringify({ order: next.order, widths: next.widths }));
    return next;
  }
  function clear(storage, userId) {
    storage.removeItem(storageKey(userId));
    return normalize(null);
  }
  function tableWidth(layout) {
    var sum = 0;
    layout.order.forEach(function (key) { sum += layout.widths[key] || 0; });
    return sum;
  }
  function reorder(layout, fromKey, toKey) {
    var next = normalize(layout);
    var from = next.order.indexOf(fromKey);
    var to = next.order.indexOf(toKey);
    if (from < 0 || to < 0 || from === to) return next;
    var key = next.order.splice(from, 1)[0];
    next.order.splice(to, 0, key);
    return next;
  }
  function colgroupHtml(layout) {
    return "<colgroup>" + layout.order.map(function (key) {
      return "<col data-col='" + key + "' style='width:" + layout.widths[key] + "px'>";
    }).join("") + "</colgroup>";
  }
  function headerHtml(layout) {
    return "<tr>" + layout.order.map(function (key) {
      var col = byKey(key);
      var shown = col.label || "⋮⋮";
      var aria = col.label || "actions";
      return "<th data-col='" + key + "' scope='col' style='min-width:" + col.min + "px'>" +
        "<span class='qcol-label' draggable='true' data-col-drag='" + key + "' title='Drag to move this column'>" + shown + "</span>" +
        "<span class='qcol-resize' data-col-resize='" + key + "' role='separator' aria-orientation='vertical' aria-label='Resize " + aria + "' title='Drag to resize'></span>" +
        "</th>";
    }).join("") + "</tr>";
  }
  function syncTableWidth(table) {
    var cols = table.querySelectorAll("col[data-col]");
    var sum = 0;
    for (var i = 0; i < cols.length; i++) sum += parseInt(cols[i].style.width, 10) || 0;
    if (sum) table.style.width = sum + "px";
  }
  function applyOrder(table, order) {
    var group = table.querySelector("colgroup");
    if (group) {
      var cols = {};
      Array.prototype.forEach.call(group.children, function (col) {
        if (col.dataset && col.dataset.col) cols[col.dataset.col] = col;
      });
      order.forEach(function (key) { if (cols[key]) group.appendChild(cols[key]); });
    }
    Array.prototype.forEach.call(table.querySelectorAll("tr"), function (row) {
      var map = {};
      Array.prototype.forEach.call(row.children, function (cell) {
        if (cell.dataset && cell.dataset.col) map[cell.dataset.col] = cell;
      });
      order.forEach(function (key) { if (map[key]) row.appendChild(map[key]); });
    });
  }
  function bind(table, opts) {
    if (!table || table.dataset.qcolsBound === "1") return;
    table.dataset.qcolsBound = "1";
    opts = opts || {};
    var storage = opts.storage;
    var userId = opts.userId;
    var dragKey = "";

    table.addEventListener("pointerdown", function (e) {
      var handle = e.target.closest ? e.target.closest("[data-col-resize]") : null;
      if (!handle || !table.contains(handle)) return;
      e.preventDefault();
      e.stopPropagation();
      var key = handle.getAttribute("data-col-resize");
      var col = table.querySelector("col[data-col='" + key + "']");
      var startX = e.clientX;
      var startW = col ? parseInt(col.style.width, 10) : byKey(key).width;
      handle.classList.add("on");
      if (document.body) document.body.classList.add("qcol-resizing");
      function move(ev) {
        var w = clampWidth(key, startW + (ev.clientX - startX));
        if (col) col.style.width = w + "px";
        var th = table.querySelector("th[data-col='" + key + "']");
        if (th) th.style.width = w + "px";
        syncTableWidth(table);
      }
      function up() {
        handle.classList.remove("on");
        if (document.body) document.body.classList.remove("qcol-resizing");
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        var w = col ? parseInt(col.style.width, 10) : startW;
        var layout = read(storage, userId);
        layout.widths[key] = clampWidth(key, w);
        write(storage, userId, layout);
      }
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });

    table.addEventListener("dragstart", function (e) {
      if (e.target.closest && e.target.closest("[data-col-resize]")) {
        e.preventDefault();
        return;
      }
      var label = e.target.closest ? e.target.closest("[data-col-drag]") : null;
      if (!label || !table.contains(label)) return;
      dragKey = label.getAttribute("data-col-drag") || "";
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", dragKey); } catch (err) {}
      }
      var th = label.closest("th");
      if (th) th.classList.add("qcol-dragging");
    });
    table.addEventListener("dragover", function (e) {
      var th = e.target.closest ? e.target.closest("th[data-col]") : null;
      if (!th || !dragKey || th.getAttribute("data-col") === dragKey) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      th.classList.add("qcol-drop");
    });
    table.addEventListener("dragleave", function (e) {
      var th = e.target.closest ? e.target.closest("th[data-col]") : null;
      if (th) th.classList.remove("qcol-drop");
    });
    table.addEventListener("drop", function (e) {
      var th = e.target.closest ? e.target.closest("th[data-col]") : null;
      table.querySelectorAll(".qcol-drop,.qcol-dragging").forEach(function (el) {
        el.classList.remove("qcol-drop");
        el.classList.remove("qcol-dragging");
      });
      if (!th || !dragKey) return;
      e.preventDefault();
      var to = th.getAttribute("data-col");
      var from = dragKey;
      dragKey = "";
      if (!to || to === from) return;
      var layout = reorder(read(storage, userId), from, to);
      write(storage, userId, layout);
      applyOrder(table, layout.order);
    });
    table.addEventListener("dragend", function () {
      dragKey = "";
      table.querySelectorAll(".qcol-drop,.qcol-dragging").forEach(function (el) {
        el.classList.remove("qcol-drop");
        el.classList.remove("qcol-dragging");
      });
    });
    table.addEventListener("input", function (e) {
      var el = e.target;
      if (!el || !el.dataset || !el.dataset.ql || el.dataset.ql.slice(-5) !== ":desc") return;
      el.title = el.value;
    });
  }

  return {
    COLUMNS: COLUMNS,
    keys: keys,
    byKey: byKey,
    storageKey: storageKey,
    clampWidth: clampWidth,
    normalize: normalize,
    read: read,
    write: write,
    clear: clear,
    tableWidth: tableWidth,
    reorder: reorder,
    colgroupHtml: colgroupHtml,
    headerHtml: headerHtml,
    syncTableWidth: syncTableWidth,
    applyOrder: applyOrder,
    bind: bind
  };
});
