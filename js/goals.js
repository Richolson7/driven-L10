/* Team Goals screen. Each person sees their own goals and check-in.
   Everyone sees the team view (work-goal titles and status). Rich also gets the board.
   Row level security in 20261213090000_team_goals.sql is the real lock; hiding a tab is not. */
(function () {
  "use strict";
  var G = window.TeamGoals;
  if (!G || !window.CRMDB || !CRMDB.db) return;
  var db = CRMDB.db;
  var esc = G.esc;
  var view = document.getElementById("view");
  var tabsEl = document.getElementById("tabs");
  var statusEl = document.getElementById("status");
  var me = null;
  var owner = false;
  var tab = "mine";
  var mine = { goals: [], profile: null };
  var editing = false;
  var cache = { team: [], profiles: [], goals: [] };

  function $(id) { return document.getElementById(id); }
  function today() { return G.chicagoYmd(new Date()); }
  function setStatus(text, kind) {
    statusEl.textContent = text || "";
    statusEl.className = kind || "";
  }
  function showGate() {
    $("authGate").hidden = false;
    $("shell").hidden = true;
    $("signOut").hidden = true;
    document.documentElement.classList.remove("crm-has-session");
  }
  function showShell() {
    $("authGate").hidden = true;
    $("shell").hidden = false;
    $("signOut").hidden = false;
  }
  function dateNice(ymd) { return ymd ? G.prettyDate(ymd) : ""; }

  /* ---------- tabs ---------- */
  function drawTabs() {
    var items = [["mine", "My goals"], ["team", "Team"]];
    if (owner) items.unshift(["board", "Rich's board"]);
    tabsEl.innerHTML = items.map(function (it) {
      return "<button type='button' role='tab' data-tab='" + it[0] + "' aria-selected='" + (tab === it[0]) + "'>" + esc(it[1]) + "</button>";
    }).join("");
  }
  tabsEl.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-tab]");
    if (!b) return;
    tab = b.getAttribute("data-tab");
    editing = false;
    render();
  });

  function render() {
    drawTabs();
    setStatus("");
    if (tab === "board") return renderBoard();
    if (tab === "team") return renderTeam();
    return renderMine();
  }

  /* ---------- my goals ---------- */
  async function loadMine() {
    var res = await Promise.all([
      db.from("team_goals").select("*").eq("member_id", me.id).eq("archived", false).order("slot"),
      db.from("team_goal_profiles").select("*").eq("member_id", me.id).maybeSingle()
    ]);
    if (res[0].error) { setStatus("Your goals did not load. " + CRMDB.explain(res[0].error), "bad"); return false; }
    mine.goals = res[0].data || [];
    mine.profile = res[1].error ? null : res[1].data;
    return true;
  }

  async function renderMine() {
    view.innerHTML = "<p class='lead'>Loading your goals…</p>";
    if (!(await loadMine())) { view.innerHTML = ""; return; }
    if (!mine.goals.length || editing) return renderSheet();
    renderCheckin();
  }

  function slotBlock(i, g) {
    g = g || {};
    var req = i === 0 ? " required" : "";
    return "<fieldset data-slot='" + i + "'><legend>Goal " + (i + 1) + (i === 0 ? "" : " (optional)") + "</legend>" +
      "<div class='row2'><div><label>Is this work or personal?</label><select name='kind'><option value='work'" + (g.kind !== "personal" ? " selected" : "") + ">Work</option><option value='personal'" + (g.kind === "personal" ? " selected" : "") + ">Personal (only you and Rich see it)</option></select></div>" +
      "<div><label>By when?</label><input type='date' name='target_date' value='" + esc(g.target_date || "") + "'" + "></div></div>" +
      "<label>What I want <small>(one sentence, in the next 90 days)</small></label><input name='title' maxlength='160' value='" + esc(g.title || "") + "'" + req + ">" +
      "<label>Why it matters to me <small>(this is the part that keeps you going)</small></label><textarea name='why' maxlength='600'>" + esc(g.why || "") + "</textarea>" +
      "<label>How I will know I hit it <small>(a number or a yes/no)</small></label><input name='measure' maxlength='300' value='" + esc(g.measure || "") + "'>" +
      "<label>Raving Fans: which customer outcome does this help? <small>(optional for personal goals)</small></label><input name='raving_line' maxlength='300' value='" + esc(g.raving_line || "") + "'>" +
      "</fieldset>";
  }

  function renderSheet() {
    var byslot = {};
    mine.goals.forEach(function (g) { byslot[g.slot] = g; });
    var need = mine.profile ? mine.profile.need_from_rich || "" : "";
    view.innerHTML =
      "<h2>My 90-day goals</h2>" +
      "<p class='lead'>Ten minutes, once every 90 days. Pick one to three things you want. Work, personal, or both. These are yours; Rich is here to help you get them.</p>" +
      "<form class='sheet' id='sheet'>" +
      slotBlock(0, byslot[1]) + slotBlock(1, byslot[2]) + slotBlock(2, byslot[3]) +
      "<fieldset><legend>What I need from Rich</legend><label>One thing that would help me most right now <small>(optional)</small></label><textarea name='need' maxlength='600'>" + esc(need) + "</textarea></fieldset>" +
      "<button class='primary' type='submit'>Save my goals</button>" +
      (editing ? " <button type='button' id='cancelEdit'>Cancel</button>" : "") +
      "</form>";
    $("sheet").addEventListener("submit", saveSheet);
    var c = $("cancelEdit");
    if (c) c.addEventListener("click", function () { editing = false; renderMine(); });
  }

  async function saveSheet(e) {
    e.preventDefault();
    var form = e.target;
    var slots = Array.prototype.map.call(form.querySelectorAll("fieldset[data-slot]"), function (fs) {
      function v(n) { return fs.querySelector("[name=" + n + "]").value; }
      return { kind: v("kind"), title: v("title"), why: v("why"), measure: v("measure"), target_date: v("target_date"), raving_line: v("raving_line") };
    });
    var read = G.readSetup(slots, today());
    if (read.problems.length) { setStatus(read.problems.join(" "), "bad"); return; }
    var btn = form.querySelector("button.primary");
    btn.disabled = true;
    setStatus("Saving…");
    var existing = {};
    mine.goals.forEach(function (g) { existing[g.slot] = g; });
    var keep = {};
    var errors = [];
    for (var i = 0; i < read.goals.length; i++) {
      var g = read.goals[i];
      keep[g.slot] = true;
      var res;
      if (existing[g.slot]) {
        res = await db.from("team_goals").update({
          kind: g.kind, title: g.title, why: g.why, measure: g.measure, target_date: g.target_date,
          raving_line: g.raving_line, updated_at: new Date().toISOString()
        }).eq("id", existing[g.slot].id).select("id").single();
      } else {
        res = await db.from("team_goals").insert({
          member_id: me.id, slot: g.slot, kind: g.kind, title: g.title, why: g.why, measure: g.measure,
          target_date: g.target_date, raving_line: g.raving_line, cycle_start: today()
        }).select("id").single();
      }
      if (res.error) errors.push("Goal " + g.slot + ": " + CRMDB.explain(res.error));
    }
    for (var s = 1; s <= 3; s++) {
      if (existing[s] && !keep[s]) {
        var arch = await db.from("team_goals").update({ archived: true, updated_at: new Date().toISOString() }).eq("id", existing[s].id).select("id").single();
        if (arch.error) errors.push("Could not clear goal " + s + ": " + CRMDB.explain(arch.error));
      }
    }
    var need = form.querySelector("[name=need]").value.trim().slice(0, 600);
    var prevNeed = (mine.profile && mine.profile.need_from_rich) || "";
    var profileRow = {
      member_id: me.id,
      cycle_start: (mine.profile && mine.profile.cycle_start) || today(),
      cycle_end: (mine.profile && mine.profile.cycle_end) || G.addDays(today(), G.CYCLE_DAYS),
      need_from_rich: need,
      updated_at: new Date().toISOString()
    };
    if (need !== prevNeed) { profileRow.need_updated_at = need ? new Date().toISOString() : null; profileRow.need_handled_at = null; }
    var pr = await db.from("team_goal_profiles").upsert(profileRow, { onConflict: "member_id" }).select("member_id").single();
    if (pr.error) errors.push("Profile: " + CRMDB.explain(pr.error));
    btn.disabled = false;
    if (errors.length) { setStatus(errors.join(" "), "bad"); return; }
    editing = false;
    await renderMine();
    setStatus("Saved. Next: your 2-minute check-in each week.", "ok");
  }

  function renderCheckin() {
    var p = mine.profile || {};
    var days = G.daysQuiet(p, mine.goals, today());
    var last = p.last_checkin_at ? G.chicagoYmd(p.last_checkin_at) : "";
    var html = "<h2>My check-in</h2>" +
      "<p class='lead'>" + (last ? "Last check-in: " + esc(dateNice(last)) + ". " : "No check-in yet. ") +
      (days != null && days >= G.STALE_DAYS ? "<b style='color:var(--amber)'>It has been " + days + " days. Do it now, it takes two minutes.</b>" : "Two minutes: how is each goal, and what is your next step?") +
      (p.cycle_end ? " This 90 days ends " + esc(dateNice(p.cycle_end)) + "." : "") + "</p><form id='checkin'>";
    mine.goals.forEach(function (g) {
      var cur = g.status === "on_track" || g.status === "at_risk" || g.status === "off_track" ? g.status : "";
      html += "<div class='cg' data-goal='" + g.id + "'><div class='t'>" + esc(g.title) + (g.kind === "personal" ? "<span class='tag'>Personal</span>" : "") + "</div>" +
        "<div class='fine'>" + (g.measure ? esc(g.measure) : "") + (g.target_date ? " · by " + esc(dateNice(g.target_date)) : "") + "</div>" +
        "<div class='pick'>" +
        ["on_track:On track:green", "at_risk:At risk:amber", "off_track:Off track:red"].map(function (o) {
          var f = o.split(":");
          return "<label><input type='radio' name='st" + g.id + "' value='" + f[0] + "'" + (cur === f[0] ? " checked" : "") + "><span class='" + f[2] + "'>" + f[1] + "</span></label>";
        }).join("") + "</div>" +
        "<label>This week's next step</label><input name='ns' maxlength='300' value='" + esc(g.next_step || "") + "' placeholder='One action you will take this week'></div>";
    });
    html += "<div class='cg'><label>What I need from Rich <small>(leave blank if nothing)</small></label><textarea name='need' maxlength='600'>" + esc(p.need_from_rich || "") + "</textarea></div>" +
      "<button class='primary' type='submit'>Send my check-in</button></form>" +
      "<p class='fine' style='margin-top:18px'><button type='button' id='editGoals'>Edit my goals</button> <button type='button' id='newCycle'>Start my next 90 days</button></p>";
    view.innerHTML = html;
    $("checkin").addEventListener("submit", saveCheckin);
    $("editGoals").addEventListener("click", function () { editing = true; renderMine(); });
    $("newCycle").addEventListener("click", startNewCycle);
  }

  async function saveCheckin(e) {
    e.preventDefault();
    var form = e.target;
    var boxes = form.querySelectorAll(".cg[data-goal]");
    var picks = [];
    for (var i = 0; i < boxes.length; i++) {
      var id = +boxes[i].getAttribute("data-goal");
      var chosen = boxes[i].querySelector("input[type=radio]:checked");
      if (!chosen) { setStatus("Pick on track, at risk or off track for each goal.", "bad"); return; }
      picks.push({ id: id, status: chosen.value, next: boxes[i].querySelector("[name=ns]").value.trim() });
    }
    var btn = form.querySelector("button.primary");
    btn.disabled = true;
    setStatus("Sending…");
    var errors = [];
    for (var k = 0; k < picks.length; k++) {
      var r = await db.rpc("goals_check_in", { p_goal_id: picks[k].id, p_status: picks[k].status, p_next_step: picks[k].next, p_note: "" });
      if (r.error) errors.push(CRMDB.explain(r.error));
    }
    var need = form.querySelector("[name=need]").value.trim().slice(0, 600);
    var prev = (mine.profile && mine.profile.need_from_rich) || "";
    if (need !== prev) {
      var up = await db.from("team_goal_profiles").update({
        need_from_rich: need, need_updated_at: need ? new Date().toISOString() : null, need_handled_at: null, updated_at: new Date().toISOString()
      }).eq("member_id", me.id).select("member_id").single();
      if (up.error) errors.push(CRMDB.explain(up.error));
    }
    btn.disabled = false;
    if (errors.length) { setStatus("Something did not save. " + errors[0], "bad"); return; }
    await renderMine();
    setStatus("Thank you. Checked in " + dateNice(today()) + ". Rich sees it on his board.", "ok");
  }

  async function startNewCycle() {
    if (!window.confirm("Start your next 90 days? Your current goals are archived and you write a fresh sheet.")) return;
    setStatus("Archiving…");
    for (var i = 0; i < mine.goals.length; i++) {
      var r = await db.from("team_goals").update({ archived: true, updated_at: new Date().toISOString() }).eq("id", mine.goals[i].id).select("id").single();
      if (r.error) { setStatus("Could not archive a goal. " + CRMDB.explain(r.error), "bad"); return; }
    }
    await db.from("team_goal_profiles").update({ cycle_start: null, cycle_end: null, updated_at: new Date().toISOString() }).eq("member_id", me.id);
    editing = false;
    await renderMine();
  }

  /* ---------- team view ---------- */
  async function renderTeam() {
    view.innerHTML = "<p class='lead'>Loading the team…</p>";
    var res = await db.rpc("goals_team_view");
    if (res.error) { view.innerHTML = ""; setStatus("The team view did not load. " + CRMDB.explain(res.error), "bad"); return; }
    var people = G.groupTeamView(res.data);
    var html = "<h2>The team</h2><p class='lead'>Work goals and where they stand. Personal goals, reasons and asks stay private to each person and Rich.</p>";
    people.forEach(function (p) {
      html += "<div class='tv'><h3>" + esc(p.name) + "</h3>";
      if (!p.goals.length) html += "<div class='fine'>Not set up yet</div>";
      else html += "<ul>" + p.goals.map(function (g) {
        var m = G.statusMeta(g.status);
        return "<li><span class='dot " + m.tone + "'></span>" + esc(g.title) + " <span class='pill " + m.tone + "'>" + esc(m.label) + "</span></li>";
      }).join("") + "</ul>";
      html += "</div>";
    });
    html += "<div class='cheer'><b>Gift of the Goose:</b> pick one teammate above and cheer them on this week. Say it out loud at Monday's L10.</div>";
    view.innerHTML = html;
  }

  /* ---------- Rich's board ---------- */
  async function renderBoard() {
    view.innerHTML = "<p class='lead'>Loading the board…</p>";
    var res = await Promise.all([
      db.from("crm_team").select("id,name,email,team,active").eq("active", true),
      db.from("team_goal_profiles").select("*"),
      db.from("team_goals").select("*").eq("archived", false)
    ]);
    for (var i = 0; i < res.length; i++) {
      if (res[i].error) { view.innerHTML = ""; setStatus("The board did not load. " + CRMDB.explain(res[i].error), "bad"); return; }
    }
    cache.team = res[0].data || []; cache.profiles = res[1].data || []; cache.goals = res[2].data || [];
    var cards = G.buildCards(cache.team, cache.profiles, cache.goals, today());
    var s = G.summarize(cards);
    var html = "<h2>Board</h2><p class='lead'>Red and flagged cards first. Nobody to chase: people check in themselves, and a flag means 8 or more days without one.</p>" +
      "<div class='chips'>" +
      "<span class='chip red'><b>" + s.red + "</b>off track</span><span class='chip amber'><b>" + s.amber + "</b>at risk</span><span class='chip green'><b>" + s.green + "</b>on track</span>" +
      "<span class='chip gray'><b>" + s.none + "</b>not set up</span><span class='chip red'><b>" + s.stale + "</b>no check-in 8+ days</span><span class='chip amber'><b>" + s.needs + "</b>need you</span></div><div class='cards'>";
    cards.forEach(function (c) { html += cardHtml(c); });
    html += "</div>";
    view.innerHTML = html;
    Array.prototype.forEach.call(view.querySelectorAll("button[data-handled]"), function (b) {
      b.addEventListener("click", async function () {
        b.disabled = true;
        var r = await db.rpc("goals_mark_need_handled", { p_member_id: +b.getAttribute("data-handled") });
        if (r.error) { b.disabled = false; setStatus("Could not mark that handled. " + CRMDB.explain(r.error), "bad"); return; }
        renderBoard();
      });
    });
  }

  function cardHtml(c) {
    var tone = c.tone;
    var h = "<div class='card " + tone + "'><h3><span>" + esc(c.member.name) + "</span><span class='role'>" + esc(G.roleLabel(c.member)) + "</span></h3>";
    if (tone === "none") h += "<span class='flag setup'>Not set up yet</span>";
    if (c.stale) h += "<span class='flag stale'>No check-in " + c.quietDays + " days</span>";
    c.goals.forEach(function (g) {
      var m = G.statusMeta(g.status);
      h += "<div class='goal'><div class='t'><span class='dot " + m.tone + "'></span>" + esc(g.title) +
        (g.kind === "personal" ? "<span class='tag'>Personal</span>" : "") + " <span class='pill " + m.tone + "'>" + esc(m.label) + "</span></div>" +
        "<div class='m'>" + esc(g.measure || "") + (g.target_date ? " · by " + esc(dateNice(g.target_date)) : "") + "</div>" +
        (g.why ? "<div class='m'>Why: " + esc(g.why) + "</div>" : "") +
        (g.raving_line ? "<div class='m'>Raving Fans: " + esc(g.raving_line) + "</div>" : "") +
        (g.next_step ? "<div class='ns'>Next: " + esc(g.next_step) + "</div>" : "") + "</div>";
    });
    if (c.needsRich) h += "<div class='need'><b>Needs from Rich</b>" + esc(c.need) + "<br><button type='button' data-handled='" + c.member.id + "'>Handled</button></div>";
    h += "<div class='last'>" + (c.lastCheckin ? "Last check-in " + esc(dateNice(c.lastCheckin)) : (c.goals.length ? "No check-in yet" : "")) + (c.cycleEnd ? " · 90 days ends " + esc(dateNice(c.cycleEnd)) : "") + "</div></div>";
    return h;
  }

  /* ---------- boot ---------- */
  async function load() {
    if (window.CRMAuth && CRMAuth.isRecovery()) { showGate(); return; }
    setStatus("Checking sign-in…");
    var sessionRes = await db.auth.getSession();
    var session = sessionRes.data && sessionRes.data.session;
    var email = session && session.user && session.user.email;
    if (!email) { setStatus(""); showGate(); return; }
    var pattern = email.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
    var teamRes = await db.from("crm_team").select("id,name,email,team,active").ilike("email", pattern).eq("active", true).limit(2);
    var person = !teamRes.error && (teamRes.data || []).find(function (row) {
      return String(row.email || "").toLowerCase() === email.toLowerCase() && row.active !== false;
    });
    if (teamRes.error || !person) {
      var why = teamRes.error ? ("Could not confirm " + email + " on the team. " + CRMDB.explain(teamRes.error)) : (email + " is not an active Driven team address. Nothing was loaded.");
      if (window.CRMAuth) CRMAuth.hold(true);
      try { await db.auth.signOut(); } catch (e) { /* still hide the goals */ }
      showGate();
      if (window.CRMAuth) { CRMAuth.setMessage(why, "bad"); CRMAuth.hold(false); }
      return;
    }
    me = person;
    owner = G.isOwner(email);
    if (owner && tab === "mine") tab = "board";
    showShell();
    render();
  }

  $("reload").addEventListener("click", function () { render(); });
  $("signOut").addEventListener("click", async function () {
    await db.auth.signOut();
    me = null; view.innerHTML = ""; tabsEl.innerHTML = "";
    showGate();
  });
  if (window.CRMAuth) {
    CRMAuth.bind({
      place: "Team Goals",
      onSession: function () { return load(); },
      onSignedOut: function () { me = null; view.innerHTML = ""; showGate(); }
    });
  }
  load();
})();
