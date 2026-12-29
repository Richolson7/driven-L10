/* Team goals: pure logic for the goal sheet, weekly check-in and Rich's board.
   Dates are America/Chicago calendar days, YYYY-MM-DD.
   This file does not talk to the database. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TeamGoals = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var STALE_DAYS = 8;
  var CYCLE_DAYS = 90;
  var OWNER_EMAIL = "rich@drivensol.com";
  var STATUS = {
    not_started: { label: "Not checked in", tone: "gray" },
    on_track: { label: "On track", tone: "green" },
    at_risk: { label: "At risk", tone: "amber" },
    off_track: { label: "Off track", tone: "red" },
    done: { label: "Done", tone: "blue" }
  };

  function pad(n) { return String(n).padStart(2, "0"); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function chicagoYmd(value) {
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "";
    var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
    var m = {};
    parts.forEach(function (p) { m[p.type] = p.value; });
    return m.year + "-" + m.month + "-" + m.day;
  }
  function addDays(ymd, n) {
    var date = new Date(ymd + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + n);
    return date.getUTCFullYear() + "-" + pad(date.getUTCMonth() + 1) + "-" + pad(date.getUTCDate());
  }
  function daysBetween(fromYmd, toYmd) {
    return Math.round((new Date(toYmd + "T00:00:00Z") - new Date(fromYmd + "T00:00:00Z")) / 86400000);
  }
  function prettyDate(ymd) {
    if (!ymd) return "";
    var d = new Date(ymd.slice(0, 10) + "T12:00:00Z");
    return d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  }
  var ROLES = { rich: "Owner", landon: "Sales", dan: "Fractional CFO", amber: "Accounting / HR", annie: "CSR / Admin", josh: "Finance / Customer replies" };
  function roleLabel(member) {
    var first = String((member && member.name) || "").trim().split(/\s+/)[0].toLowerCase();
    return ROLES[first] || (member && member.team) || "";
  }
  function isOwner(email) { return String(email || "").trim().toLowerCase() === OWNER_EMAIL; }

  function statusMeta(status) { return STATUS[status] || STATUS.not_started; }

  /* The card color is the worst status among the person's active goals. */
  function cardTone(goals) {
    var active = (goals || []).filter(function (g) { return !g.archived; });
    if (!active.length) return "none";
    var rank = { red: 4, amber: 3, gray: 2, green: 1, blue: 0 };
    var worst = "blue";
    active.forEach(function (g) {
      var tone = statusMeta(g.status).tone;
      if (rank[tone] > rank[worst]) worst = tone;
    });
    return worst;
  }

  /* Days since the last check-in. Before the first check-in, days since the goals were set. */
  function daysQuiet(profile, goals, today) {
    var active = (goals || []).filter(function (g) { return !g.archived; });
    if (!active.length) return null;
    var last = profile && profile.last_checkin_at ? chicagoYmd(profile.last_checkin_at) : "";
    if (!last) {
      var starts = active.map(function (g) { return g.cycle_start || chicagoYmd(g.created_at); }).filter(Boolean).sort();
      last = starts[0] || "";
    }
    return last ? daysBetween(last, today) : null;
  }
  function isStale(profile, goals, today) {
    var quiet = daysQuiet(profile, goals, today);
    return quiet != null && quiet >= STALE_DAYS;
  }
  function needsRich(profile) {
    return !!(profile && String(profile.need_from_rich || "").trim() && !(profile.need_handled_at && profile.need_updated_at && profile.need_handled_at >= profile.need_updated_at));
  }

  /* Rich's board: one card per active team member, ones that need him first. */
  function buildCards(team, profiles, goals, today) {
    var cards = (team || []).filter(function (t) { return t.active !== false && t.email; }).map(function (t) {
      var profile = (profiles || []).find(function (p) { return p.member_id === t.id; }) || null;
      var own = (goals || []).filter(function (g) { return g.member_id === t.id && !g.archived; })
        .sort(function (a, b) { return a.slot - b.slot; });
      var tone = cardTone(own);
      var stale = isStale(profile, own, today);
      var need = needsRich(profile);
      var weight = tone === "none" ? 3 : 0;
      if (tone === "red") weight = 0;
      else if (stale) weight = 0.5;
      else if (tone === "amber") weight = 1;
      else if (need) weight = 1.5;
      else if (tone === "gray") weight = 2;
      else if (tone === "green" || tone === "blue") weight = 4;
      return {
        member: t,
        profile: profile,
        goals: own,
        tone: tone,
        stale: stale,
        quietDays: daysQuiet(profile, own, today),
        needsRich: need,
        need: need ? String(profile.need_from_rich).trim() : "",
        lastCheckin: profile && profile.last_checkin_at ? chicagoYmd(profile.last_checkin_at) : "",
        cycleEnd: profile && profile.cycle_end || "",
        weight: weight
      };
    });
    cards.sort(function (a, b) { return a.weight - b.weight || String(a.member.name).localeCompare(String(b.member.name)); });
    return cards;
  }
  function summarize(cards) {
    var s = { red: 0, amber: 0, green: 0, none: 0, stale: 0, needs: 0, people: cards.length };
    cards.forEach(function (c) {
      if (c.tone === "red") s.red++;
      else if (c.tone === "amber") s.amber++;
      else if (c.tone === "none") s.none++;
      else s.green++;
      if (c.stale) s.stale++;
      if (c.needsRich) s.needs++;
    });
    return s;
  }

  /* Team view rows from goals_team_view(): titles and status only, grouped by person. */
  function groupTeamView(rows) {
    var order = [];
    var by = {};
    (rows || []).forEach(function (r) {
      if (!by[r.member_id]) { by[r.member_id] = { id: r.member_id, name: r.member_name, last: r.last_checkin_at ? chicagoYmd(r.last_checkin_at) : "", goals: [] }; order.push(r.member_id); }
      if (r.title) by[r.member_id].goals.push({ slot: r.slot, title: r.title, status: r.status });
    });
    return order.map(function (id) { return by[id]; });
  }

  /* Goal sheet check. Goal 1 is required. Blank slots 2 and 3 are skipped. */
  function readSetup(slots, today) {
    var problems = [];
    var goals = [];
    slots.forEach(function (s, i) {
      var title = String(s.title || "").trim();
      var any = title || String(s.why || "").trim() || String(s.measure || "").trim() || String(s.target_date || "").trim() || String(s.raving_line || "").trim();
      if (!title && !any) {
        if (i === 0) problems.push("Goal 1 needs a title.");
        return;
      }
      if (!title) { problems.push("Goal " + (i + 1) + " needs a title, or clear the other boxes."); return; }
      if (!String(s.measure || "").trim()) problems.push("Goal " + (i + 1) + ": how will you know you hit it? A number or a yes/no.");
      if (!s.target_date) problems.push("Goal " + (i + 1) + ": pick a date.");
      else if (today && s.target_date < today) problems.push("Goal " + (i + 1) + ": that date has already passed.");
      goals.push({
        slot: i + 1,
        kind: s.kind === "personal" ? "personal" : "work",
        title: title.slice(0, 160),
        why: String(s.why || "").trim().slice(0, 600),
        measure: String(s.measure || "").trim().slice(0, 300),
        target_date: s.target_date || null,
        raving_line: String(s.raving_line || "").trim().slice(0, 300)
      });
    });
    return { goals: goals, problems: problems };
  }

  return {
    STALE_DAYS: STALE_DAYS, CYCLE_DAYS: CYCLE_DAYS, STATUS: STATUS,
    esc: esc, chicagoYmd: chicagoYmd, addDays: addDays, daysBetween: daysBetween, prettyDate: prettyDate,
    isOwner: isOwner, roleLabel: roleLabel, statusMeta: statusMeta, cardTone: cardTone, daysQuiet: daysQuiet, isStale: isStale,
    needsRich: needsRich, buildCards: buildCards, summarize: summarize, groupTeamView: groupTeamView, readSetup: readSetup
  };
});
