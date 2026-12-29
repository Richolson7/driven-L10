var assert = require("assert");
var G = require("./goals-logic.js");

var TODAY = "2026-12-14";
assert.strictEqual(G.chicagoYmd("2026-12-14T03:00:00Z"), "2026-12-13");
assert.strictEqual(G.chicagoYmd("2026-12-14T15:00:00Z"), "2026-12-14");
assert.strictEqual(G.addDays("2026-12-14", 90), "2027-03-14");
assert.strictEqual(G.daysBetween("2026-12-06", "2026-12-14"), 8);
assert.strictEqual(G.esc("<b>\"x\"</b>"), "&lt;b&gt;&quot;x&quot;&lt;/b&gt;");
assert.strictEqual(G.isOwner("Rich@Drivensol.com "), true);
assert.strictEqual(G.isOwner("amber@drivensol.com"), false);

assert.strictEqual(G.cardTone([]), "none");
assert.strictEqual(G.cardTone([{ status: "on_track" }, { status: "at_risk" }]), "amber");
assert.strictEqual(G.cardTone([{ status: "on_track" }, { status: "off_track" }, { status: "at_risk" }]), "red");
assert.strictEqual(G.cardTone([{ status: "on_track" }, { status: "done" }]), "green");
assert.strictEqual(G.cardTone([{ status: "on_track", archived: true }]), "none");

var goalsA = [{ member_id: 1, slot: 1, status: "on_track", cycle_start: "2026-12-01" }];
assert.strictEqual(G.daysQuiet({ last_checkin_at: "2026-12-08T15:00:00Z" }, goalsA, TODAY), 6);
assert.strictEqual(G.isStale({ last_checkin_at: "2026-12-08T15:00:00Z" }, goalsA, TODAY), false);
assert.strictEqual(G.isStale({ last_checkin_at: "2026-12-06T15:00:00Z" }, goalsA, TODAY), true, "8 days is stale");
assert.strictEqual(G.isStale({ last_checkin_at: null }, goalsA, TODAY), true, "never checked in since the goals were set");
assert.strictEqual(G.isStale({ last_checkin_at: null }, [{ cycle_start: "2026-12-12" }], TODAY), false);
assert.strictEqual(G.isStale({ last_checkin_at: null }, [], TODAY), false, "no goals, no stale flag");

assert.strictEqual(G.needsRich({ need_from_rich: "" }), false);
assert.strictEqual(G.needsRich({ need_from_rich: "A call" }), true);
assert.strictEqual(G.needsRich({ need_from_rich: "A call", need_updated_at: "2026-12-08T10:00:00Z", need_handled_at: "2026-12-09T10:00:00Z" }), false);
assert.strictEqual(G.needsRich({ need_from_rich: "New ask", need_updated_at: "2026-12-10T10:00:00Z", need_handled_at: "2026-12-09T10:00:00Z" }), true);

var team = [
  { id: 1, name: "Landon", email: "l@x.com", active: true },
  { id: 2, name: "Rich", email: "r@x.com", active: true },
  { id: 3, name: "Annie", email: "a@x.com", active: true },
  { id: 4, name: "Patrick", email: "p@x.com", active: false },
  { id: 6, name: "House", email: null, active: true }
];
var profiles = [
  { member_id: 1, last_checkin_at: "2026-12-12T15:00:00Z", need_from_rich: "Intro to a buyer" },
  { member_id: 2, last_checkin_at: "2026-12-12T15:00:00Z", need_from_rich: "" },
  { member_id: 3, last_checkin_at: null, need_from_rich: "" }
];
var goals = [
  { member_id: 1, slot: 2, status: "on_track", cycle_start: "2026-12-01", title: "b" },
  { member_id: 1, slot: 1, status: "at_risk", cycle_start: "2026-12-01", title: "a" },
  { member_id: 2, slot: 1, status: "on_track", cycle_start: "2026-12-01", title: "c" }
];
var cards = G.buildCards(team, profiles, goals, TODAY);
assert.deepStrictEqual(cards.map(function (c) { return c.member.name; }), ["Landon", "Annie", "Rich"], "inactive and no-email rows are left out; at risk first, then not set up, then on track");
assert.deepStrictEqual(cards[0].goals.map(function (g) { return g.slot; }), [1, 2]);
assert.strictEqual(cards[0].tone, "amber");
assert.strictEqual(cards[0].needsRich, true);
assert.strictEqual(cards[1].tone, "none");
assert.strictEqual(cards[1].stale, false);
var staleCards = G.buildCards(team, [{ member_id: 1, last_checkin_at: "2026-12-12T15:00:00Z" }, { member_id: 2, last_checkin_at: "2026-11-30T15:00:00Z" }], goals, TODAY);
assert.strictEqual(staleCards[0].member.name, "Rich", "a stale person floats up");
assert.strictEqual(staleCards[0].stale, true);
assert.deepStrictEqual(G.summarize(cards), { red: 0, amber: 1, green: 1, none: 1, stale: 0, needs: 1, people: 3 });

var tv = G.groupTeamView([
  { member_id: 1, member_name: "Amber", slot: 1, title: "T1", status: "on_track", last_checkin_at: "2026-12-12T15:00:00Z" },
  { member_id: 1, member_name: "Amber", slot: 2, title: "T2", status: "at_risk", last_checkin_at: "2026-12-12T15:00:00Z" },
  { member_id: 3, member_name: "Annie", slot: null, title: null, status: null, last_checkin_at: null }
]);
assert.strictEqual(tv.length, 2);
assert.strictEqual(tv[0].goals.length, 2);
assert.strictEqual(tv[1].goals.length, 0);

var ok = G.readSetup([
  { kind: "work", title: " Goal A ", why: "w", measure: "5 by Mar 1", target_date: "2027-03-01", raving_line: "r" },
  { title: "", why: "", measure: "", target_date: "", raving_line: "" },
  { kind: "personal", title: "Goal C", measure: "yes/no", target_date: "2027-02-01" }
], TODAY);
assert.deepStrictEqual(ok.problems, []);
assert.deepStrictEqual(ok.goals.map(function (g) { return g.slot + g.kind + g.title; }), ["1workGoal A", "3personalGoal C"]);
var bad = G.readSetup([{ title: "" }, { why: "orphan text" }, { title: "X", measure: "", target_date: "2026-01-01" }], TODAY);
assert.strictEqual(bad.problems.length, 4);
assert.strictEqual(G.roleLabel({ name: "Annie", team: "operations" }), "CSR / Admin");
assert.strictEqual(G.roleLabel({ name: "Newperson", team: "sales" }), "sales");
console.log("goals-logic ok");
