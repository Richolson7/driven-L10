/* Owner choices for L10 tasks.
   This file does not talk to the database.
   Patrick has left: show that name on an old task, and do not offer it for a new assignment.
   Combined names such as Amber/Annie stay as one choice. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.L10TaskOwners = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var ROSTER = ["Rich", "Amber", "Annie", "Josh", "Landon", "Dan"];
  var RETIRED = ["Patrick"];

  function trim(value) {
    return String(value == null ? "" : value).trim();
  }
  function same(a, b) {
    return trim(a).toLowerCase() === trim(b).toLowerCase();
  }
  function isRetired(name) {
    return RETIRED.some(function (person) { return same(person, name); });
  }
  function uniquePush(list, value) {
    if (!value) return;
    if (list.some(function (item) { return item === value; })) return;
    list.push(value);
  }
  function ownerText(task) {
    return trim(task && task.owner);
  }

  function displayName(owner) {
    var name = trim(owner);
    return name || "Unassigned";
  }

  function storedOwner(choice) {
    var value = trim(choice);
    if (!value || same(value, "Unassigned")) return "";
    return value;
  }

  function extraOwners(tasks) {
    var extras = [];
    (tasks || []).forEach(function (task) {
      var name = ownerText(task);
      if (!name || isRetired(name)) return;
      if (ROSTER.some(function (person) { return person === name; })) return;
      uniquePush(extras, name);
    });
    extras.sort(function (a, b) { return a.localeCompare(b); });
    return extras;
  }

  function assignChoices(current, tasks) {
    var choices = ["Unassigned"].concat(ROSTER).concat(extraOwners(tasks));
    var currentName = trim(current);
    if (currentName && !choices.some(function (item) { return item === currentName; })) {
      choices.push(currentName);
    }
    return choices;
  }

  function newTaskChoices(tasks) {
    return ["Unassigned"].concat(ROSTER).concat(extraOwners(tasks));
  }

  function filterChoices(tasks) {
    var choices = ["All"].concat(ROSTER);
    extraOwners(tasks).forEach(function (name) { uniquePush(choices, name); });
    (tasks || []).forEach(function (task) {
      var name = ownerText(task);
      if (isRetired(name)) uniquePush(choices, name);
    });
    uniquePush(choices, "Unassigned");
    return choices;
  }

  function matches(task, filter) {
    var who = trim(filter) || "All";
    if (who === "All") return true;
    var name = ownerText(task);
    if (who === "Unassigned") return !name;
    return name === who;
  }

  return {
    ROSTER: ROSTER,
    displayName: displayName,
    storedOwner: storedOwner,
    assignChoices: assignChoices,
    newTaskChoices: newTaskChoices,
    filterChoices: filterChoices,
    matches: matches
  };
});
