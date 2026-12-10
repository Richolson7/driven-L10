/* Project Delegation rows for the L10 Task Tracker.
   Dates are calendar days, YYYY-MM-DD, compared the same way as task due dates.
   This file does not talk to the database. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ProjectDelegation = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ymd(value) {
    if (value == null || value === "") return "";
    var match = String(value).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : "";
  }
  function isPastDue(due, today) {
    var day = ymd(due);
    var now = ymd(today);
    return !!(day && now && day < now);
  }
  function daysPast(due, today) {
    if (!isPastDue(due, today)) return 0;
    var start = Date.parse(ymd(due) + "T00:00:00Z");
    var end = Date.parse(ymd(today) + "T00:00:00Z");
    return Math.round((end - start) / 86400000);
  }
  function prettyDate(value) {
    var day = ymd(value);
    if (!day) return "";
    var date = new Date(day + "T00:00:00Z");
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  }
  function initials(name) {
    return String(name || "?").split(" ").map(function (word) { return word[0] || ""; }).join("").slice(0, 2).toUpperCase();
  }
  function safeId(id) {
    if (typeof id === "number" && id >= 0 && Math.floor(id) === id) return String(id);
    var text = String(id == null ? "" : id).trim();
    return /^[0-9]+$/.test(text) ? text : "";
  }
  function normalizeId(id) {
    var text = safeId(id);
    return text ? Number(text) : null;
  }
  function rowFromRecord(row) {
    var source = row || {};
    return {
      id: normalizeId(source.id),
      project: source.project == null ? "" : String(source.project),
      delegated_to: source.delegated_to == null ? "" : String(source.delegated_to),
      delegated_on: ymd(source.delegated_on),
      due: ymd(source.due)
    };
  }
  function newRow(project, delegatedTo, delegatedOn, due) {
    var body = String(project == null ? "" : project).trim();
    if (!body) return { error: "project" };
    var on = String(delegatedOn == null ? "" : delegatedOn).trim();
    var dueText = String(due == null ? "" : due).trim();
    if (on && !ymd(on)) return { error: "delegatedOn" };
    if (dueText && !ymd(dueText)) return { error: "due" };
    return {
      row: {
        project: body,
        delegated_to: String(delegatedTo == null ? "" : delegatedTo).trim(),
        delegated_on: on ? ymd(on) : null,
        due: dueText ? ymd(dueText) : null
      }
    };
  }
  function peopleOptions(people, selected, allowBlank) {
    var names = [];
    (people || []).forEach(function (person) {
      var name = String(person == null ? "" : person).trim();
      if (name && names.indexOf(name) < 0) names.push(name);
    });
    if (names.indexOf("Other") < 0) names.push("Other");
    var current = selected == null ? "" : String(selected);
    if (current && current !== "Other" && names.indexOf(current) < 0) names.unshift(current);
    var html = "";
    if (allowBlank || current === "") {
      html += "<option value=''" + (current === "" ? " selected" : "") + ">—</option>";
    }
    names.forEach(function (name) {
      html += "<option" + (name === current ? " selected" : "") + ">" + esc(name) + "</option>";
    });
    return html;
  }
  function rowHtml(row, today, options) {
    var id = safeId(row && row.id);
    if (!id) return "";
    var editing = !!(options && options.editing);
    var people = (options && options.people) || [];
    var past = isPastDue(row.due, today);
    var cls = past ? " class='deleg-overdue'" : "";
    if (editing) {
      return "<tr" + cls + " data-id='" + id + "'>" +
        "<td><input class='tinp deleg-edit-project' value='" + esc(row.project) + "' onkeydown=\"if(event.key==='Escape')cancelEditDelegation()\"></td>" +
        "<td><select class='tsel deleg-edit-who'>" + peopleOptions(people, row.delegated_to, true) + "</select></td>" +
        "<td><input class='tinp deleg-edit-on' type='date' aria-label='Date delegated' value='" + esc(row.delegated_on) + "'></td>" +
        "<td><input class='tinp deleg-edit-due' type='date' aria-label='Due date' value='" + esc(row.due) + "'></td>" +
        "<td class='deleg-actions'><button type='button' class='attach-btn' title='Save' onclick='saveDelegation(" + id + ")'>✔️</button><button type='button' class='trow-del' title='Cancel' onclick='cancelEditDelegation()'>✕</button></td>" +
        "</tr>";
    }
    var who = row.delegated_to
      ? "<span class='chip owner'><span class='av'>" + esc(initials(row.delegated_to)) + "</span>" + esc(row.delegated_to) + "</span>"
      : "<span class='chip owner'>Unassigned</span>";
    var on = row.delegated_on ? esc(prettyDate(row.delegated_on)) : "—";
    var due = row.due ? esc(prettyDate(row.due)) : "—";
    if (past) due += " <span class='chip overdue'>" + daysPast(row.due, today) + "d overdue</span>";
    return "<tr" + cls + " data-id='" + id + "'>" +
      "<td><div class='deleg-project' title='Edit' onclick='startEditDelegation(" + id + ")'>" + esc(row.project) + "</div></td>" +
      "<td>" + who + "</td>" +
      "<td>" + on + "</td>" +
      "<td>" + due + "</td>" +
      "<td class='deleg-actions'><button type='button' class='attach-btn' title='Edit' onclick='startEditDelegation(" + id + ")'>✏️</button><button type='button' class='trow-del' title='Remove' onclick='deleteDelegation(" + id + ")'>✕</button></td>" +
      "</tr>";
  }
  function bodyHtml(rows, today, editingId, people) {
    var list = rows || [];
    if (!list.length) return "<tr><td colspan='5' class='deleg-empty'>Nothing here.</td></tr>";
    var editing = editingId == null ? "" : String(editingId);
    return list.map(function (row) {
      return rowHtml(row, today, { editing: editing !== "" && String(row.id) === editing, people: people });
    }).join("");
  }

  return {
    ymd: ymd,
    isPastDue: isPastDue,
    daysPast: daysPast,
    prettyDate: prettyDate,
    rowFromRecord: rowFromRecord,
    newRow: newRow,
    peopleOptions: peopleOptions,
    rowHtml: rowHtml,
    bodyHtml: bodyHtml
  };
});
