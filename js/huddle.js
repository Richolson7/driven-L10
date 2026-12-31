/* Morning huddle screen. Numbers come from HuddleScore.
   After a team sign-in, a touch can be logged, goals can be saved,
   and open tasks can be checked off or added.
   This file sends no email or text. */
(function () {
  "use strict";
  var Score = window.HuddleScore;
  var Card = window.HuddleScorecard;
  var Tasks = window.HuddleTasks;
  var board = document.getElementById("board");
  var statusEl = document.getElementById("status");
  if (!Score || !Card || !Tasks || !window.HuddleCalendar || !window.CRMDB || !board) {
    if (board) board.textContent = "The huddle scripts did not load. Reload the page.";
    return;
  }

  var METRIC_LABEL = {
    touches: "Touches",
    calls: "Calls",
    emails: "Emails",
    line_walks: "Line walks",
    quotes_sent: "Quotes sent",
    sales_landed: "Sales landed",
    wins: "Wins"
  };
  /* Cash, net profit, gross margin, and labor. Rich, Dan, and Josh only.
     Amber is not on this list. */
  var PRIVATE_FINANCE_EMAILS = {
    "rich@drivensol.com": true,
    "drdanyoung79@gmail.com": true,
    "josh@drivensol.com": true
  };
  var me = null;
  var taskWrite = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function setStatus(text, bad) {
    if (!statusEl) return;
    statusEl.textContent = text || "";
    statusEl.className = bad ? "bad" : "";
  }
  function money(n) {
    return "$" + Math.round(+n || 0).toLocaleString("en-US");
  }
  function pretty(ymd) {
    var date = new Date(ymd + "T00:00:00Z");
    return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  }
  function showPair(metric, cell) {
    cell = cell || { actual: 0, goal: null, tone: "" };
    var actual = metric === "sales_landed" ? money(cell.actual) : String(cell.actual);
    var goal = cell.goal == null ? "—" : (metric === "sales_landed" ? money(cell.goal) : String(cell.goal));
    var cls = cell.tone ? " " + cell.tone : "";
    return "<td class='pair" + cls + "'><b>" + esc(actual) + "</b><span> / " + esc(goal) + "</span></td>";
  }
  function rowHtml(row) {
    var cells = "";
    Score.METRICS.forEach(function (metric) {
      cells += showPair(metric, row.cells[metric].yesterday);
      cells += showPair(metric, row.cells[metric].week);
    });
    return "<tr><th>" + esc(row.name) + "</th>" + cells + "</tr>";
  }

  var shell = document.getElementById("shell");
  var gate = document.getElementById("authGate");
  var signOutBtn = document.getElementById("signOut");
  var held = false;
  var captureTimer = null;

  function clearCapture() {
    if (captureTimer) { clearTimeout(captureTimer); captureTimer = null; }
  }
  function armCapture() {
    clearCapture();
    if (!me) return;
    var wait = Card.plan(new Date()).waitMs;
    if (wait == null || wait <= 0 || wait > 16 * 60 * 60 * 1000) return;
    captureTimer = setTimeout(function () {
      captureTimer = null;
      if (!me || !Card.plan(new Date()).capture) return;
      load();
    }, wait);
  }
  function missingSnapshot(error) {
    if (!error) return false;
    var msg = CRMDB.explain(error);
    var code = error.code || "";
    return code === "PGRST205" || code === "42P01" || /huddle_snapshots/i.test(msg) || /schema cache/i.test(msg) || /does not exist/i.test(msg);
  }
  function seesPrivateFinance(person) {
    var email = String(person && person.email || "").trim().toLowerCase();
    return !!PRIVATE_FINANCE_EMAILS[email];
  }
  function payloadOf(row) {
    if (!row) return null;
    var payload = row.payload;
    if (typeof payload === "string") {
      try { payload = JSON.parse(payload); } catch (e) { return null; }
    }
    if (!payload || typeof payload !== "object") return null;
    return payload;
  }
  async function readSnapshot(day) {
    var res = await CRMDB.db.from("huddle_snapshots").select("huddle_day,payload,captured_for").eq("huddle_day", day).maybeSingle();
    return { error: res.error || null, payload: payloadOf(res.data) };
  }
  async function operatingWeeks() {
    try {
      var res = await CRMDB.db.rpc("l10_scorecard_weeks");
      if (res.error || !res.data || typeof res.data !== "object" || Array.isArray(res.data)) {
        return { data: {}, error: res.error || null };
      }
      return { data: Card.withoutPrivate(res.data), error: null };
    } catch (e) {
      return { data: {}, error: e };
    }
  }
  async function privateWeeks() {
    try {
      var dash = await CRMDB.db.from("dashboard_data").select("week_data").eq("id", "driven_cmd").maybeSingle();
      if (dash.error || !dash.data) return null;
      return dash.data.week_data || {};
    } catch (e) {
      return null;
    }
  }
  function liveScorecard(result, deals, wonKeys, weekData) {
    return Card.build({
      today: result.today,
      yesterday: result.yesterday,
      weekStart: result.weekStart,
      weekEnd: result.weekEnd,
      weekDays: result.weekDays,
      lastWeek: result.lastWeek,
      deals: deals,
      wonStageKeys: wonKeys,
      team: result.team && result.team.cells,
      weekData: Card.withoutPrivate(weekData || {}),
      weekOf: (weekData && weekData.slot_weeks && weekData.slot_weeks.w4) || ""
    });
  }
  async function resolveScorecard(result, deals, wonKeys) {
    var showPrivate = seesPrivateFinance(me);
    var decision = Card.plan(new Date());
    var read = await readSnapshot(decision.displayDay);
    var missing = missingSnapshot(read.error);
    var note = "";
    var snapshot = null;
    var live = false;
    if (read.payload && !missing) snapshot = read.payload;
    else if (read.error && !missing) note = "The saved snapshot did not load. " + CRMDB.explain(read.error) + " ";
    if (!snapshot) {
      var weeks = await operatingWeeks();
      if (weeks.error && !missing) note += "Weekly scorecard numbers did not load. ";
      snapshot = liveScorecard(result, deals, wonKeys, weeks.data);
      live = true;
      if (missing) {
        note += "The 10:00 AM snapshot table is not in the database yet, so this scoreboard uses live operating numbers. It is not frozen.";
        if (!showPrivate) note += " Cash, net profit, gross margin, and labor are not on this board.";
      } else {
        note += "No 10:00 AM snapshot is saved for this huddle, so these tiles use live operating numbers.";
      }
      if (!missing && !read.error && decision.capture && result.today === decision.displayDay) {
        var saved = await CRMDB.db.from("huddle_snapshots").insert({
          huddle_day: decision.displayDay,
          captured_for: Card.huddleStart(decision.displayDay).toISOString(),
          payload: snapshot
        }).select("huddle_day,payload,captured_for").single();
        if (!saved.error) {
          var stored = payloadOf(saved.data);
          if (stored) { snapshot = stored; live = false; note = ""; }
        } else if (saved.error.code === "23505") {
          var again = await readSnapshot(decision.displayDay);
          if (again.payload) { snapshot = again.payload; live = false; note = ""; }
        }
      }
    }
    if (!showPrivate) snapshot = Card.hidePrivate(snapshot);
    else {
      var priv = await privateWeeks();
      if (priv) snapshot = Card.overlayPrivate(snapshot, priv);
      else snapshot = Card.hidePrivate(snapshot);
    }
    if (snapshot) {
      snapshot.loads = Card.countLoads({
        yesterday: snapshot.yesterday || result.yesterday,
        weekStart: snapshot.weekStart || result.weekStart,
        weekEnd: snapshot.weekEnd || result.weekEnd,
        weekDays: snapshot.weekDays || result.weekDays,
        deals: deals,
        wonStageKeys: wonKeys
      });
    }
    return {
      snapshot: snapshot,
      huddleDay: decision.displayDay,
      note: note.replace(/\s+/g, " ").trim(),
      showPrivateFinance: showPrivate,
      live: live
    };
  }

  function showGate() {
    document.documentElement.classList.remove("crm-has-session");
    me = null;
    clearCapture();
    if (shell) shell.hidden = true;
    if (gate) gate.hidden = false;
    if (signOutBtn) signOutBtn.hidden = true;
    if (board) board.innerHTML = "";
    setStatus("");
  }
  function showShell() {
    document.documentElement.classList.add("crm-has-session");
    if (gate) gate.hidden = true;
    if (shell) shell.hidden = false;
    if (signOutBtn) signOutBtn.hidden = false;
  }

  var DISPLAY_METRICS = ["calls", "emails", "touches", "line_walks", "quotes_sent", "sales_landed", "wins"];
  function sameName(a, b) {
    return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  }
  function salesRowHtml(row) {
    var cells = "";
    DISPLAY_METRICS.forEach(function (metric) {
      var pair = row.cells && row.cells[metric];
      var blank = { actual: 0, goal: null, tone: "" };
      cells += showPair(metric, pair && pair.yesterday ? pair.yesterday : blank);
      cells += showPair(metric, pair && pair.week ? pair.week : blank);
    });
    var cls = sameName(row.name, "Team") ? " class='team'" : "";
    return "<tr" + cls + "><th>" + esc(row.name) + "</th>" + cells + "</tr>";
  }
  function renderBoard(result, goals, notes, taskSummary, taskNote, patrick, scorecard, followups, today) {
    var head = DISPLAY_METRICS.map(function (metric) {
      return "<th>" + esc(METRIC_LABEL[metric]) + "<small>Yesterday</small></th><th>" + esc(METRIC_LABEL[metric]) + "<small>Week</small></th>";
    }).join("");
    var columns = 1 + DISPLAY_METRICS.length * 2;
    var weekLabel = result.lastWeek ? "Last week" : "Week to date";
    var sales = "<h3 id='sales-rep'><span class='letter'>D</span>Sales rep</h3>";
    sales += "<p class='range'>Yesterday " + esc(pretty(result.yesterday)) + " · " + esc(weekLabel) + " " + esc(pretty(result.weekStart)) + " – " + esc(pretty(result.weekEnd)) + " (" + result.weekDays + " weekday" + (result.weekDays === 1 ? "" : "s") + ")</p>";
    sales += "<div class='scroll'><table><thead><tr><th>Rep</th>" + head + "</tr></thead><tbody>";
    sales += result.reps.map(function (row) {
      return salesRowHtml(row);
    }).join("");
    sales += salesRowHtml(result.team);
    sales += "</tbody></table></div>";
    sales += "<div class='logbar'><span>Log for " + esc(me.name) + "</span>";
    sales += "<button type='button' data-kind='call'>Log calls</button>";
    sales += "<button type='button' data-kind='email'>Log emails</button>";
    sales += "<button type='button' data-kind='touch'>Log touches</button>";
    sales += "<button type='button' data-kind='line_walk'>Log line walks</button>";
    sales += "<button type='button' data-kind='quote'>Log quotes</button></div>";
    sales += "<p class='fine'>" + esc(notes.join(" ")) + "</p>";
    sales += "<details><summary>Edit goals</summary><form id='goalForm'>";
    (goals || []).filter(function (g) { return g.active !== false; }).forEach(function (g) {
      var who = g.scope === "team" ? "Team" : g.rep;
      sales += "<label>" + esc(who + " · " + (METRIC_LABEL[g.metric] || g.metric) + " / " + g.period) + "<input data-goal-id='" + g.id + "' type='number' min='0' step='1' value='" + esc(g.target) + "'></label>";
    });
    sales += "<button type='submit'>Save goals</button></form></details>";
    var html = "<div id='huddleCalendarHost'></div>";
    html += Card.sectionHtml(scorecard || { snapshot: null, huddleDay: result.today, note: "", showPrivateFinance: seesPrivateFinance(me), live: true });
    html = html.replace("<div id='huddleSalesSlot'></div>", sales);
    html += Tasks.followupHtml(followups || [], today || "", { tasks: window.__huddleTasks || [], deals: window.__huddleDeals || [] });
    html += Tasks.sectionHtml(taskSummary, taskNote, {
      interactive: true,
      owner: Tasks.rosterName(me && me.name)
    });
    board.innerHTML = html;
    board.querySelectorAll(".logbar button").forEach(function (btn) {
      btn.addEventListener("click", function () { logKind(btn.getAttribute("data-kind")); });
    });
    var form = document.getElementById("goalForm");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); saveGoals(); });
    board.querySelectorAll("input[data-task-id]").forEach(function (box) {
      box.addEventListener("change", function () { onTaskCheck(box); });
    });
    var taskForm = document.getElementById("huddleTaskForm");
    if (taskForm) taskForm.addEventListener("submit", function (e) {
      e.preventDefault();
      onAddTask(taskForm);
    });
    if (window.HuddleCalendar && CRMDB.db) {
      HuddleCalendar.mount(CRMDB.db, me, today || Score.chicagoToday(new Date()));
    }
  }

  function taskMessage(kind) {
    if (kind === "owner") return "Your name is not on the huddle roster, so the task was not added.";
    if (kind === "due") return "The due date has to be a calendar day.";
    return "Type a task first.";
  }
  async function onTaskCheck(box) {
    if (!box.checked) return;
    if (taskWrite) { box.checked = false; return; }
    var id = String(box.getAttribute("data-task-id") || "");
    if (!/^[0-9]+$/.test(id)) {
      box.checked = false;
      setStatus("That task could not be updated.", true);
      return;
    }
    taskWrite = true;
    box.disabled = true;
    setStatus("Marking that task done…");
    try {
      var res = await CRMDB.db.from("driven_tasks").update({
        done: true,
        updated_at: new Date().toISOString()
      }).eq("id", id).select("id,done").single();
      if (res.error || !res.data || res.data.done !== true) {
        box.checked = false;
        box.disabled = false;
        setStatus("Could not mark that task done. " + CRMDB.explain(res.error), true);
        return;
      }
      await load();
      if (document.getElementById("taskAccountability")) setStatus("Task marked done.");
    } catch (e) {
      box.checked = false;
      box.disabled = false;
      setStatus("Could not mark that task done. " + (e && e.message ? e.message : "Try again."), true);
    } finally {
      taskWrite = false;
    }
  }
  async function onAddTask(form) {
    if (taskWrite) return;
    var textInput = form.querySelector("[name=text]");
    var dueInput = form.querySelector("[name=due]");
    var text = textInput ? textInput.value : "";
    var due = dueInput ? dueInput.value : "";
    var built = Tasks.newTaskRow(me && me.name, text, due);
    if (!built.row) { setStatus(taskMessage(built.error), true); return; }
    taskWrite = true;
    var submit = form.querySelector("button[type=submit]");
    if (submit) submit.disabled = true;
    if (textInput) textInput.disabled = true;
    if (dueInput) dueInput.disabled = true;
    setStatus("Adding that task…");
    try {
      var res = await CRMDB.db.from("driven_tasks").insert(built.row).select("id,owner,done").single();
      if (res.error || !res.data || res.data.owner !== built.row.owner) {
        if (submit) submit.disabled = false;
        if (textInput) textInput.disabled = false;
        if (dueInput) dueInput.disabled = false;
        setStatus("Could not add that task. " + CRMDB.explain(res.error), true);
        return;
      }
      await load();
      if (document.getElementById("huddleTaskForm")) setStatus("Task added for " + built.row.owner + ".");
    } catch (e) {
      if (submit) submit.disabled = false;
      if (textInput) textInput.disabled = false;
      if (dueInput) dueInput.disabled = false;
      setStatus("Could not add that task. " + (e && e.message ? e.message : "Try again."), true);
    } finally {
      taskWrite = false;
    }
  }

  async function logKind(kind) {
    var label = kind === "call" ? "Call" : kind === "email" ? "Email" : kind === "quote" ? "Quote" : kind === "line_walk" ? "Line walk" : "Touch";
    setStatus("Saving " + label.toLowerCase() + "…");
    var res = await CRMDB.db.from("crm_activity").insert({
      kind: kind,
      note: label + " logged from the morning huddle.",
      by_user: me.name,
      at: new Date().toISOString()
    }).select("id").single();
    if (res.error || !res.data) {
      setStatus("Could not log that " + label.toLowerCase() + ". " + CRMDB.explain(res.error), true);
      return;
    }
    setStatus(label + " logged for " + me.name + " today. It counts on the next huddle, because this board is yesterday. Nothing was emailed or texted.");
    await load();
  }

  async function saveGoals() {
    var inputs = board.querySelectorAll("[data-goal-id]");
    for (var i = 0; i < inputs.length; i++) {
      var target = +inputs[i].value;
      if (isNaN(target) || target < 0) { setStatus("Goals have to be zero or more.", true); return; }
      var res = await CRMDB.db.from("huddle_goals").update({ target: target, updated_at: new Date().toISOString() }).eq("id", +inputs[i].getAttribute("data-goal-id")).select("id").single();
      if (res.error || !res.data) { setStatus("Could not save a goal. " + CRMDB.explain(res.error), true); return; }
    }
    setStatus("Goals saved.");
    await load();
  }

  async function loadActivitySince(sinceIso) {
    var page = 1000;
    var cols = "kind,by_user,at,external_id";
    var first = await CRMDB.db.from("crm_activity").select(cols, { count: "exact" }).gte("at", sinceIso).order("id", { ascending: true }).range(0, page - 1);
    if (first.error) return { data: [], error: first.error };
    var all = first.data || [];
    var total = typeof first.count === "number" ? first.count : all.length;
    if (all.length < page || total <= page) return { data: all, error: null };
    var jobs = [];
    for (var from = page; from < total && from < 20000; from += page) {
      jobs.push(CRMDB.db.from("crm_activity").select(cols).gte("at", sinceIso).order("id", { ascending: true }).range(from, from + page - 1));
    }
    var pages = await Promise.all(jobs);
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].error) return { data: all, error: pages[i].error };
      all = all.concat(pages[i].data || []);
    }
    return { data: all, error: null };
  }

  function paintHuddleCache(email) {
    if (!window.DrivenPageCache) return false;
    var cached = DrivenPageCache.get("huddle", email);
    if (!cached || !cached.result || !cached.me) return false;
    me = cached.me;
    showShell();
    window.__huddleTasks = cached.tasks || [];
    window.__huddleDeals = cached.deals || [];
    renderBoard(cached.result, cached.goals || [], cached.notes || [], cached.taskSummary, cached.taskNote, cached.patrick, cached.scorecard, cached.followups || [], cached.today || "");
    setStatus("Showing the last huddle while it refreshes…");
    return true;
  }

  async function load() {
    if (window.CRMAuth && CRMAuth.isRecovery()) { showGate(); return; }
    var cachedEmail = window.DrivenPageCache ? DrivenPageCache.sessionEmail() : "";
    if (cachedEmail) paintHuddleCache(cachedEmail);
    else setStatus("Checking sign-in…");
    var session = window.DrivenPageCache && DrivenPageCache.readSession();
    if (!session) {
      var sessionRes = await CRMDB.db.auth.getSession();
      session = sessionRes.data && sessionRes.data.session;
    }
    var email = session && session.user && session.user.email;
    if (!email) { showGate(); return; }
    var pattern = email.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
    var teamRes = await CRMDB.db.from("crm_team").select("id,name,email,team,active").ilike("email", pattern).eq("active", true).limit(2);
    var person = !teamRes.error && (teamRes.data || []).find(function (row) {
      return String(row.email || "").toLowerCase() === email.toLowerCase() && row.active !== false;
    });
    if (teamRes.error || !person) {
      var why = teamRes.error
        ? ("Could not confirm " + email + " on the team. " + CRMDB.explain(teamRes.error))
        : (email + " is not an active Driven team address. No CRM data was loaded.");
      held = true;
      if (window.CRMAuth) CRMAuth.hold(true);
      try { await CRMDB.db.auth.signOut(); } catch (e) { /* still hide the numbers */ }
      if (window.DrivenPageCache) DrivenPageCache.clear(email);
      showGate();
      if (window.CRMAuth) CRMAuth.setMessage(why, "bad");
      held = false;
      if (window.CRMAuth) CRMAuth.hold(false);
      return;
    }
    me = person;
    showShell();
    if (!cachedEmail) setStatus("Loading yesterday…");
    var since = new Date();
    since.setDate(since.getDate() - 21);
    var today = Score.chicagoToday(new Date());
    var patrickWeekStart = Score.weekStartMonday(today);
    var results = await Promise.all([
      CRMDB.db.from("huddle_goals").select("id,company,scope,rep,metric,period,target,active").eq("company", "driven").eq("active", true),
      loadActivitySince(since.toISOString()),
      CRMDB.db.from("crm_quotes").select("id,deal_id,rep,sent_date").not("sent_date", "is", null).limit(2000),
      CRMDB.db.from("crm_deals").select("id,sales_rep,stage,stage_changed_at,price_per_unit,quantity,quote_sent_date,est_ship_date,est_delivery_date,delivery_method,custom").limit(2000),
      CRMDB.db.from("crm_stages").select("key,position,active").eq("active", true).order("position"),
      CRMDB.db.from("driven_outreach_tally").select("day,owner,dials,emails").gte("day", since.toISOString().slice(0, 10)).limit(500),
      CRMDB.db.from("driven_tasks").select("id,text,owner,due,done").limit(2000),
      CRMDB.db.from("crm_tasks").select("id,title,assignee,due,done").eq("done", false).limit(2000),
      CRMDB.db.from("dashboard_data").select("truck_checks").eq("id", "driven_cmd").maybeSingle(),
      CRMDB.db.from("vmi_shipments").select("ship_date").gte("ship_date", patrickWeekStart).lte("ship_date", today).limit(2000)
    ]);
    var goalsRes = results[0];
    if (goalsRes.error) {
      board.innerHTML = "<p class='lead'>The huddle goals are not in the database yet. Apply 20261027130000_huddle_goals.sql, then reload. Nothing was loaded from deals or activity.</p>";
      setStatus(CRMDB.explain(goalsRes.error), true);
      armCapture();
      return;
    }
    results = results.slice(1);
    var activity = results[0].data || [];
    var quotes = results[1].error ? [] : (results[1].data || []);
    var deals = results[2].error ? [] : (results[2].data || []);
    var stages = results[3].error ? [] : (results[3].data || []);
    var tally = results[4].error ? [] : (results[4].data || []);
    var notes = [];
    if (results[0].error) notes.push("Activity did not load: " + CRMDB.explain(results[0].error));
    if (quotes.length >= 2000 || deals.length >= 2000) notes.push("A list hit 2,000 rows, so older quotes or deals may be missing from this board.");
    notes.push("Emails logged on a customer, a deal, or by mailbox intake count for that rep. A name like Landon (received) counts as Landon. The same message counts once. This board is yesterday and the week through yesterday.");
    if (results[1].error) notes.push("Quote headers did not load, so quote sent dates on deals are used. " + CRMDB.explain(results[1].error));
    if (results[2].error) notes.push("Deals did not load: " + CRMDB.explain(results[2].error));
    if (results[4].error) notes.push("The outreach tally did not load.");
    else if (!tally.length) notes.push("driven_outreach_tally has no rows in this window, so dials and emails there are not added.");
    else notes.push("Outreach tally dials are added to calls, and its emails are added to emails and touches.");
    var followups = results[6].error ? [] : (results[6].data || []);
    var truckChecks = results[7].error ? [] : ((results[7].data && results[7].data.truck_checks) || []);
    var shipments = results[8].error ? [] : (results[8].data || []);
    if (results[6].error) notes.push("CRM follow-ups did not load. " + CRMDB.explain(results[6].error));
    var wonKeys = stages.filter(function (s) {
      var cut = stages.find(function (x) { return x.key === "customer_po"; });
      return cut && s.position >= cut.position;
    }).map(function (s) { return s.key; });
    if (!wonKeys.length) wonKeys = ["customer_po", "driven_po", "shipped", "delivered", "invoice_sent", "paid"];
    var taskRows = [];
    var taskNote = "";
    if (results[5].error) taskNote = "Tasks did not load. " + CRMDB.explain(results[5].error);
    else {
      taskRows = results[5].data || [];
      if (taskRows.length >= 2000) taskNote = "The task list hit 2,000 rows, so some tasks may be missing from these counts.";
    }
    window.__huddleTasks = taskRows;
    window.__huddleDeals = deals;
    var taskSummary = results[5].error ? null : Tasks.attachOpenQuotes(Tasks.summarize(taskRows, today), deals);
    var result = Score.score({
      today: today,
      goals: goalsRes.data || [],
      activity: activity,
      quotes: quotes,
      deals: deals,
      wonStageKeys: wonKeys,
      tally: tally
    });
    if (result.unmatched) notes.push(result.unmatched + " touch" + (result.unmatched === 1 ? "" : "es") + " had a name that is not on the sales roster, so they are not in the rep rows.");
    notes.push("Green is at or above the goal. Red is below. A dash means that column has no goal.");
    var patrick = Card.patrickWeek({
      today: today,
      goals: goalsRes.data || [],
      activity: activity,
      tally: tally,
      truckChecks: truckChecks,
      shipments: shipments
    });
    var scorecard = await resolveScorecard(result, deals, wonKeys);
    renderBoard(result, goalsRes.data || [], notes, taskSummary, taskNote, patrick, scorecard, followups, today);
    armCapture();
    setStatus("Signed in as " + me.name + " · " + email);
    if (window.DrivenPageCache) {
      DrivenPageCache.set("huddle", {
        me: me,
        goals: goalsRes.data || [],
        notes: notes,
        result: result,
        taskSummary: taskSummary,
        taskNote: taskNote,
        patrick: patrick,
        scorecard: scorecard,
        followups: followups,
        today: today,
        tasks: taskRows,
        deals: deals
      }, email);
    }
  }

  document.getElementById("reload").addEventListener("click", function () { load(); });
  if (signOutBtn) signOutBtn.addEventListener("click", async function () {
    held = true;
    if (window.CRMAuth) CRMAuth.hold(true);
    try { await CRMDB.db.auth.signOut(); } catch (e) { /* still show the gate */ }
    if (window.DrivenPageCache) DrivenPageCache.clear();
    showGate();
    if (window.CRMAuth) CRMAuth.setMessage("Signed out.");
    held = false;
    if (window.CRMAuth) CRMAuth.hold(false);
  });
  if (!window.CRMAuth) {
    showGate();
    board.innerHTML = "<p class='lead'>The sign-in script did not load. Reload the page.</p>";
    return;
  }
  CRMAuth.bind({
    place: "huddle",
    isHeld: function () { return held; },
    onSession: function () { load(); },
    onSignedOut: function () { if (!held) showGate(); },
    onRecovery: function () { showGate(); }
  });
})();
