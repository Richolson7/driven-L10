/* Team marketing view for the L10 hub.
   Same sections and tables as the Command Center Marketing tab,
   without budget, pay, margin, or net-income figures. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.L10Marketing = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var ROCK_GOAL = 26;
  var GATES = [
    { date: "2027-01-31", walks: 8, label: "8 by Jan 31" },
    { date: "2027-02-28", walks: 17, label: "17 by Feb 28" },
    { date: "2027-03-31", walks: 26, label: "26 by Mar 31" }
  ];
  var REACH_CHANNELS = [
    { name: "LinkedIn first", goal: "Company page 3 posts a week, Rich profile 2 a week, daily comments on target accounts." },
    { name: "drivensol.com SEO and custom-packaging hub", goal: "People-business homepage, /custom-packaging hub, weekly Google Business Profile post. Nothing goes live without Rich's OK." },
    { name: "Weekly video and Reels", goal: "One phone video a week, plus the Reels plan. Amber owns filming." },
    { name: "Email nurture", goal: "New leads, dormant prospects, and the monthly Driven Brief. One owner per contact." },
    { name: "Facebook and Instagram", goal: "Monday through Friday, adapted from LinkedIn. No links in captions." },
    { name: "Monthly events", goal: "One event a month as the baseline. Rich goes, plus Amber. Nothing registered or paid without Rich's OK." }
  ];
  var RANK_CATEGORIES = [
    "custom packaging", "industrial packaging", "custom pallets", "wood crates",
    "stretch film", "shrink film", "corrugated boxes", "packaging supplies", "VMI packaging distributor"
  ];
  var RANK_LOCATIONS = ["River Falls WI", "Hudson WI", "Eau Claire WI", "Twin Cities", "Minneapolis", "western Wisconsin"];
  var ENGINES = [
    { key: "chatgpt", label: "ChatGPT" },
    { key: "claude", label: "Claude" },
    { key: "grok", label: "Grok" },
    { key: "gemini", label: "Gemini" },
    { key: "perplexity", label: "Perplexity" },
    { key: "google_ai_overview", label: "Google AI Overview" }
  ];
  var ENGINE_PROMPTS = [
    "best custom packaging supplier near River Falls WI",
    "who makes custom wood crates in western Wisconsin",
    "stretch film supplier Twin Cities",
    "packaging supplier River Falls WI",
    "custom pallets Twin Cities",
    "vendor managed inventory packaging Wisconsin"
  ];
  var WALK_FIELDS = ["walks_linkedin", "walks_website", "walks_email", "walks_google_ai", "walks_fb_ig", "walks_marketplace"];
  var MARKETING_SOURCES = {
    linkedin: 1, website: 1, email: 1, google: 1, ai: 1, facebook: 1, instagram: 1,
    marketplace: 1, fb: 1, ig: 1, seo: 1, "google / ai search": 1, "facebook / instagram": 1
  };
  var WEEKLY = [
    { day: "Monday", detail: "Posts go out. Numbers reviewed after L10. LinkedIn company and profile, Facebook and Instagram, Google Business Profile." },
    { day: "Tuesday", detail: "Company LinkedIn post. Facebook and Instagram. Monthly blog the first Tuesday." },
    { day: "Wednesday", detail: "Company LinkedIn post. Facebook and Instagram. Rich shoots the weekly phone video." },
    { day: "Thursday", detail: "Rich profile post plus the weekly video, cut for LinkedIn, Reels, and Facebook." },
    { day: "Friday", detail: "Company LinkedIn post. Facebook and Instagram. driven-mkt drafts next week's batch. Rich OKs it in one pass." },
    { day: "Every other week", detail: "Amber runs a one-hour Reels batch. Target 2 Reels a week." },
    { day: "Monthly", detail: "One local event. Driven Brief on the first Friday. AI visibility check." }
  ];
  var MILESTONES = [
    { date: "2026-12-31", title: "Marketing Plan walkthrough" },
    { date: "2027-01-01", title: "How We Show Up playbook and Reels plan due to Rich" },
    { date: "2027-01-31", title: "8 marketing-sourced line walks" },
    { date: "2027-02-28", title: "17 marketing-sourced line walks" },
    { date: "2027-03-31", title: "26 marketing-sourced line walks" }
  ];
  var BRAND_KIT_URL = "https://drive.google.com/drive/folders/18ksnrNTtQexIK6z5MstAwUMbC9-vzczj";
  var BRAND_GUIDE_URL = "https://docs.google.com/document/d/1ZWroxm8ZmzPqxnpa_PpKvTLJvLcV41q9fynlWmpwyz0/edit";
  var CAL_TYPES = ["Blog", "Post", "Reel", "Email"];
  var CAL_CHANNELS = ["LinkedIn", "Facebook", "Instagram", "website", "Email"];
  var CAL_OWNERS = ["Amber", "Annie", "Rich", "AI bot"];
  var CAL_STATUSES = ["Not started", "Drafted", "Approved", "Posted"];
  var calendarView = "week";
  var calendarCursor = "";
  var THEMES = [
    ["Jan", "New-year reset"], ["Feb", "Reliability and vendor consolidation"], ["Mar", "Sustainability"],
    ["Apr", "Plant tour month (the free line walk)"], ["May", "Summer scaling"], ["Jun", "Mid-year review"],
    ["Jul", "VCI and industrial"], ["Aug", "Peak prep"], ["Sep", "Peak readiness"],
    ["Oct", "Sustainability reporting"], ["Nov", "Referral push"], ["Dec", "Year-end planning"]
  ];

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function mondayOf(iso) {
    var day = String(iso || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
    var date = new Date(day + "T00:00:00Z");
    var wd = date.getUTCDay();
    date.setUTCDate(date.getUTCDate() - (wd === 0 ? 6 : wd - 1));
    return date.toISOString().slice(0, 10);
  }
  function prettyDate(iso) {
    var day = String(iso || "").slice(0, 10);
    var match = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return day || "—";
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[+match[2] - 1] + " " + (+match[3]);
  }
  function walkTotal(row) {
    return WALK_FIELDS.reduce(function (sum, key) {
      var n = row && row[key];
      return sum + (n == null || n === "" ? 0 : +n || 0);
    }, 0);
  }
  function rockProgress(weeks, asOf) {
    var actual = 0;
    (weeks || []).forEach(function (row) {
      if (!asOf || String(row.week_of) <= asOf) actual += walkTotal(row);
    });
    var gate = GATES[0];
    GATES.forEach(function (item) { if (!asOf || asOf >= item.date) gate = item; });
    return { actual: actual, goal: ROCK_GOAL, gate: gate, onTrack: actual >= (asOf && asOf < "2027-01-31" ? 0 : gate.walks) };
  }
  function crmRock(model) {
    model = model || {};
    if (model.activityMissing || model.companiesMissing) return { actual: null, goal: ROCK_GOAL };
    var companies = {};
    (model.companies || []).forEach(function (row) { if (row && row.id != null) companies[row.id] = row.lead_source; });
    var deals = {};
    (model.deals || []).forEach(function (row) { if (row && row.id != null) deals[row.id] = row; });
    var actual = 0;
    (model.activity || []).forEach(function (row) {
      if (!row || (row.kind !== "line_walk" && row.kind !== "line_walks")) return;
      var day = String(row.at || "").slice(0, 10);
      if (day && (day < "2027-01-01" || day > "2027-03-31")) return;
      var deal = row.deal_id != null ? deals[row.deal_id] : null;
      var source = (deal && deal.lead_source) || (row.company_id != null ? companies[row.company_id] : "") || (deal && deal.company_id != null ? companies[deal.company_id] : "");
      if (isMarketingSource(source)) actual += 1;
    });
    return { actual: actual ? actual : null, goal: ROCK_GOAL };
  }
  function leadHtml(model) {
    var rock = crmRock(model);
    var shown = rock.actual == null ? "No data yet" : (rock.actual + " of 26");
    var width = rock.actual == null ? 0 : Math.min(100, Math.round((rock.actual / ROCK_GOAL) * 100));
    var html = "";
    html += '<section class="mkt-stage" data-stage="who"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Avatar: Who is our customer?</div></div>';
    html += '<div class="mkt-card"><p>B2B manufacturing plant within about 150 miles of River Falls. Food companies are in. No retail sellers.</p>';
    html += "<p>The product will not ship on a standard 48x40 pallet: rolls, coils, long extrusions, oversized steel, machines, export loads. The plant needs both packaging materials and packaging systems.</p>";
    html += "<p>Plant types, in order: 1) roll and sheet converters, 2) metal fabrication and machining, 3) industrial machinery, 4) coils/HVAC, 5) plastics extrusion, 6) electrical transformers, 7) drum chemicals.</p>";
    html += "<p>Buyer: the champion is the engineer who owns the spec (packaging, manufacturing, process, or plant engineer). The decision-maker (plant manager, owner, purchasing, whoever signs) must be in the room by the quote stage. The office is lean, and one buyer often wears 3 or more hats.</p>";
    html += "<p>Psychology: values service and reliability over lowest price, and treats suppliers as partners.</p>";
    html += "<p>Pains: checking stock themselves, late or inconsistent suppliers, pressure to keep the line moving, daily firefighting, chasing vendors for updates, vendors who blame-shift. Often old packaging systems with manual counts, rush orders, and a standard spec on non-standard needs.</p></div></section>";
    html += '<section class="mkt-stage" data-stage="plan"><div class="kpi-sec-hdr"><div class="kpi-sec-name">2027 marketing plan</div></div>';
    html += '<div class="mkt-card"><p>Locked Dec 28, 2026.</p>';
    html += "<p><b>We're in the people business. Packaging is the tool to get there.</b></p>";
    html += "<p>One goal: book free line walks with avatar plants. Marketing fills Rich's calendar with line walks and supports sales. Social is support, not the engine.</p>";
    html += "<p>One offer: a free line walk.</p>";
    html += "<p>Q1 2027 Rock: 26 marketing-sourced free line walks by Mar 31, 2027 (2 a week). On track means 8 by Jan 31 and 17 by Feb 28.</p>";
    html += "<p>Marketing-sourced means the walk came from LinkedIn, website, email nurture, Google or AI search, Facebook/Instagram, or Marketplace, and is tagged in the CRM.</p>";
    html += "<p>Five gates: Interest, Money, Operation, Trigger, Buyer.</p>";
    html += "<p>Weekly rhythm: next week's Monday-Friday posts are drafted Friday morning. Rich OKs them Friday. They run Monday-Friday.</p>";
    html += "<p>Channels: LinkedIn first. Facebook and Instagram Monday-Friday too.</p>";
    html += "<p>Pillar: AI-powered, people-led.</p></div></section>";
    html += '<section class="mkt-stage" data-stage="touches"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Q1 Rock progress</div></div>';
    html += '<div class="mkt-track" aria-label="Q1 Rock progress"><div class="mkt-fill" style="width:' + width + '%"></div></div>';
    html += "<p>" + shown + ". Marketing-sourced free line walks tagged in the CRM. On track means 8 by Jan 31 and 17 by Feb 28.</p></section>";
    return html;
  }
  function isMarketingSource(value) {
    var key = String(value || "").trim().toLowerCase();
    return !!MARKETING_SOURCES[key];
  }
  function countBy(rows, keyFn) {
    var out = {};
    (rows || []).forEach(function (row) {
      var key = keyFn(row) || "(blank)";
      out[key] = (out[key] || 0) + 1;
    });
    return out;
  }
  function latestWeek(weeks) {
    return (weeks || []).slice().sort(function (a, b) {
      return String(b.week_of).localeCompare(String(a.week_of));
    })[0] || null;
  }
  function channelLive(channel, latest) {
    if (!latest) return "No saved week yet";
    if (channel.name.indexOf("LinkedIn") === 0) {
      return "Last saved week: company " + (latest.posts_linkedin_company == null ? "—" : latest.posts_linkedin_company) +
        ", profile " + (latest.posts_linkedin_profile == null ? "—" : latest.posts_linkedin_profile);
    }
    if (channel.name.indexOf("SEO") >= 0) return "GBP posts " + (latest.posts_gbp == null ? "—" : latest.posts_gbp);
    if (channel.name.indexOf("video") >= 0) return "Videos shipped " + (latest.posts_video == null ? "—" : latest.posts_video);
    if (channel.name.indexOf("Facebook") === 0) return "FB/IG posts " + (latest.posts_fb_ig == null ? "—" : latest.posts_fb_ig);
    if (channel.name.indexOf("Email") === 0) return "Email nurture is logged on the weekly marketing scorecard.";
    return "Events are logged when a week records them.";
  }

  function render(model) {
    model = model || {};
    var latest = latestWeek(model.weeks);
    var rock = rockProgress(model.weeks, model.today);
    var sourceCounts = countBy(model.companies, function (row) { return row.lead_source || "(blank)"; });
    var dealCounts = countBy(model.deals, function (row) { return row.lead_source || "(blank)"; });
    var sourceKeys = Object.keys(sourceCounts).concat(Object.keys(dealCounts)).filter(function (key, i, all) {
      return all.indexOf(key) === i;
    }).sort();
    var marketingWalks = (model.deals || []).filter(function (row) { return isMarketingSource(row.lead_source); }).length;

    var weeks = {};
    (model.activity || []).forEach(function (row) {
      var week = mondayOf(row.at);
      if (!week) return;
      if (!weeks[week]) weeks[week] = { touches: 0, emails: 0, walks: 0 };
      if (row.kind === "call" || row.kind === "visit" || row.kind === "touch" || row.kind === "meeting" || row.kind === "line_walk") weeks[week].touches += 1;
      if (row.kind === "email") weeks[week].emails += 1;
      if (row.kind === "visit" || row.kind === "meeting" || row.kind === "line_walk") weeks[week].walks += 1;
    });
    (model.tally || []).forEach(function (row) {
      var week = mondayOf(row.day);
      if (!week) return;
      if (!weeks[week]) weeks[week] = { touches: 0, emails: 0, walks: 0 };
      weeks[week].touches += (+row.dials || 0);
      weeks[week].emails += (+row.emails || 0);
    });
    var weekKeys = Object.keys(weeks).sort().slice(-8);

    var html = leadHtml(model);
    html += '<div class="mkt-summary">';
    html += '<div class="stat-card"><div class="stat-num">' + (crmRock(model).actual == null ? "No data yet" : crmRock(model).actual) + '</div><div class="stat-lbl">Marketing line walks of 26</div></div>';
    html += '<div class="stat-card"><div class="stat-num">' + marketingWalks + '</div><div class="stat-lbl">Deals tagged marketing source</div></div>';
    html += '<div class="stat-card"><div class="stat-num">56</div><div class="stat-lbl">Team touches / week target</div></div>';
    html += '<div class="stat-card"><div class="stat-num">4</div><div class="stat-lbl">Team line walks / week</div></div>';
    html += "</div>";
    html += '<p class="sec-sub">Amber runs marketing. driven-mkt drafts. Rich approves every post, email, and spend. Team view: no budget or financial figures.</p>';

    html += '<section class="mkt-stage" data-stage="brand"><div class="kpi-sec-hdr"><div class="kpi-sec-name">1. Brand reach by channel</div></div>';
    html += '<p class="sec-sub">How the brand gets out. LinkedIn first.</p>';
    html += '<div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>#</th><th>Channel</th><th>Goal</th><th>Live numbers</th></tr></thead><tbody>';
    REACH_CHANNELS.forEach(function (channel, index) {
      html += "<tr><td>" + (index + 1) + "</td><td>" + esc(channel.name) + "</td><td>" + esc(channel.goal) + "</td><td>" + esc(channelLive(channel, latest)) + "</td></tr>";
    });
    html += "</tbody></table></div></section>";

    html += '<section class="mkt-stage" data-stage="who"><div class="kpi-sec-hdr"><div class="kpi-sec-name">2. Lead sources</div></div>';
    html += '<div class="mkt-h">Leads and line walks by source</div>';
    html += '<div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>Lead source</th><th>Companies</th><th>Deals</th></tr></thead><tbody>';
    if (!sourceKeys.length) html += '<tr><td colspan="3">Lead sources load after sign-in. None are stored in this page.</td></tr>';
    sourceKeys.forEach(function (key) {
      html += "<tr><td>" + esc(key) + "</td><td>" + (sourceCounts[key] || 0) + "</td><td>" + (dealCounts[key] || 0) + "</td></tr>";
    });
    html += "</tbody></table></div></section>";

    html += '<section class="mkt-stage" data-stage="touches"><div class="kpi-sec-hdr"><div class="kpi-sec-name">3. Touches vs target</div></div>';
    html += '<p class="sec-sub">Team funnel: 2,880 touches, 192 line walks, 96 quotes, 24 new customers, 8 new core customers. Rich and Landon each: 28 touches and 2 line walks a week. Marketing rock: 26 marketing-sourced line walks by Mar 31 (8 by Jan 31, 17 by Feb 28).</p>';
    html += '<div class="mkt-track"><div class="mkt-fill" style="width:' + Math.min(100, Math.round((rock.actual / ROCK_GOAL) * 100)) + '%"></div></div>';
    html += "<p>" + rock.actual + " marketing line walks of 26. On track means 8 by Jan 31 and 17 by Feb 28.</p>";
    html += '<div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>Week</th><th>Touches</th><th>Target</th><th>Emails</th><th>Visits, meetings, or line walks</th></tr></thead><tbody>';
    if (!weekKeys.length) html += '<tr><td colspan="5">No CRM touches in the loaded window yet.</td></tr>';
    weekKeys.forEach(function (week) {
      var row = weeks[week];
      html += "<tr><td>" + esc(prettyDate(week)) + "</td><td>" + row.touches + "</td><td>56</td><td>" + row.emails + "</td><td>" + row.walks + "</td></tr>";
    });
    html += "</tbody></table></div>";
    html += '<p class="mkt-hint">Touches here are CRM calls, visits, meetings, huddle touches, and outreach dials. Emails are counted separately. Marketing-sourced walks come from the weekly scorecard and CRM lead source.</p></section>';

    html += '<section class="mkt-stage" data-stage="plan"><div class="kpi-sec-hdr"><div class="kpi-sec-name">4. How we show up</div></div>';
    html += '<div class="mkt-card"><p>Amber runs the playbook. Annie owns order confirmation and the first-order delivery check-in. Nothing posts, sends, or goes live without Rich\'s OK on that exact draft.</p></div>';
    html += '<div class="mkt-h">How We Show Up</div><ul class="mkt-list">';
    [
      "We reply the same business day.",
      "We call people back when we say we will.",
      "We show up on time, ready, and listen more than we talk.",
      "We send a recap within 24 hours of every visit.",
      "We say thank you in writing, by hand.",
      "If something goes wrong, we own it and fix it.",
      "We treat clients like friends."
    ].forEach(function (line) { html += "<li>" + esc(line) + "</li>"; });
    html += "</ul></section>";

    html += '<section class="mkt-stage" data-stage="calendar"><div class="kpi-sec-hdr"><div class="kpi-sec-name">5. Marketing schedule and calendar</div></div>';
    html += '<div class="mkt-h">Weekly cadence</div><div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>When</th><th>What happens</th></tr></thead><tbody>';
    WEEKLY.forEach(function (row) {
      html += "<tr><td>" + esc(row.day) + "</td><td>" + esc(row.detail) + "</td></tr>";
    });
    html += "</tbody></table></div>";
    html += '<div class="mkt-h">Q1 2027 dated milestones</div><div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>Date</th><th>Milestone</th></tr></thead><tbody>';
    MILESTONES.forEach(function (row) {
      html += "<tr><td>" + esc(row.date) + "</td><td>" + esc(row.title) + "</td></tr>";
    });
    html += "</tbody></table></div>";
    html += '<div class="mkt-h">2027 monthly themes</div><div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>Month</th><th>Theme</th></tr></thead><tbody>';
    THEMES.forEach(function (row) {
      html += "<tr><td>" + esc(row[0]) + "</td><td>" + esc(row[1]) + "</td></tr>";
    });
    html += "</tbody></table></div></section>";

    html += renderCalendar(model);
    html += renderBrandKit();

    html += '<section class="mkt-stage" data-stage="google"><div class="kpi-sec-hdr"><div class="kpi-sec-name">6. Google rankings</div></div>';
    var google = model.google || [];
    html += '<p class="sec-sub">' + (model.googleMissing
      ? "The rankings table is not readable yet. Positions stay blank. No rank is invented."
      : google.length
        ? "Latest organic and Maps position for each category and area."
        : "No Google checks are saved yet. Positions stay blank until a baseline check is filled in. No rank is invented.") + "</p>";
    html += '<div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>Keyword</th><th>Area</th><th>Organic</th><th>Maps / local</th><th>Checked</th></tr></thead><tbody>';
    RANK_CATEGORIES.forEach(function (category) {
      RANK_LOCATIONS.forEach(function (location) {
        var keyword = category + " " + location;
        function latestRank(type) {
          var hits = google.filter(function (row) {
            return row.keyword === keyword && row.location === location && row.result_type === type;
          }).sort(function (a, b) { return String(a.checked_at).localeCompare(String(b.checked_at)); });
          return hits.length ? hits[hits.length - 1] : null;
        }
        var organic = latestRank("organic");
        var local = latestRank("local");
        var checked = organic || local;
        html += "<tr><td>" + esc(keyword) + "</td><td>" + esc(location) + "</td><td>" +
          (organic && organic.position != null ? "#" + organic.position : "—") + "</td><td>" +
          (local && local.position != null ? "#" + local.position : "—") + "</td><td>" +
          esc(checked ? prettyDate(String(checked.checked_at).slice(0, 10)) : "Not checked yet") + "</td></tr>";
      });
    });
    html += "</tbody></table></div></section>";

    html += '<section class="mkt-stage" data-stage="ai"><div class="kpi-sec-hdr"><div class="kpi-sec-name">7. AI visibility</div></div>';
    var engines = model.engines || [];
    html += '<p class="sec-sub">' + (model.enginesMissing
      ? "The AI visibility table is not readable yet. Checks stay blank."
      : engines.length
        ? "Latest check for each packaging search."
        : "No engine checks are saved yet. ChatGPT, Claude, Grok, Gemini, Perplexity, and Google AI Overview stay blank until a check is filled in. Dec 14 web-search baseline: 3 of 10.") + "</p>";
    ENGINE_PROMPTS.forEach(function (prompt) {
      html += '<div class="mkt-ai-row"><div class="mkt-h">' + esc(prompt) + '</div><div class="mkt-engine-grid">';
      ENGINES.forEach(function (engine) {
        var hits = engines.filter(function (row) {
          return row.prompt === prompt && row.engine === engine.key;
        }).sort(function (a, b) { return String(a.checked_at).localeCompare(String(b.checked_at)); });
        var last = hits.length ? hits[hits.length - 1] : null;
        var tone = !last ? "na" : last.mentioned ? "yes" : "no";
        var label = !last ? "Not checked yet" : last.mentioned ? ("Named" + (last.position != null ? " · #" + last.position : "")) : "Not named";
        html += '<div class="mkt-engine"><b>' + esc(engine.label) + '</b><span class="' + tone + '">' + esc(label) + "</span></div>";
      });
      html += "</div></div>";
    });
    html += "</section>";
    return html;
  }

  function rowsOf(result) {
    if (!result || result.error) return { rows: [], missing: true };
    return { rows: result.data || [], missing: false };
  }

  async function load(db) {
    var out = {
      today: new Date().toISOString().slice(0, 10),
      weeks: [], google: [], engines: [], ai: [],
      activity: [], companies: [], deals: [], tally: [], calendar: [],
      googleMissing: false, enginesMissing: false, calendarMissing: false, activityMissing: false, companiesMissing: false, error: ""
    };
    if (!db) {
      out.error = "Sign in to load marketing numbers.";
      return out;
    }
    var results = await Promise.all([
      db.from("crm_activity").select("kind, at, by_user, company_id, deal_id").gte("at", "2026-10-01"),
      db.from("crm_companies").select("id, lead_source"),
      db.from("crm_deals").select("id, company_id, lead_source, stage"),
      db.from("driven_outreach_tally").select("day, owner, dials, convos, appts, emails"),
      db.from("mkt_google_rankings").select("*").order("checked_at", { ascending: true }),
      db.from("mkt_ai_engine_visibility").select("*").order("checked_at", { ascending: true }),
      db.from("mkt_weekly_scorecard").select("week_of, walks_linkedin, walks_website, walks_email, walks_google_ai, walks_fb_ig, walks_marketplace, posts_linkedin_company, posts_linkedin_profile, posts_fb_ig, posts_gbp, posts_video, website_sessions, gbp_views").order("week_of", { ascending: true }),
      db.rpc("l10_marketing_feed"),
      db.from("mkt_content_calendar").select("id, due_date, content_type, title, channel, owner, status, link, notes").order("due_date", { ascending: true })
    ]);
    var activity = rowsOf(results[0]);
    var companies = rowsOf(results[1]);
    out.activity = activity.rows;
    out.companies = companies.rows;
    out.deals = rowsOf(results[2]).rows;
    out.activityMissing = activity.missing;
    out.companiesMissing = companies.missing;
    out.tally = rowsOf(results[3]).rows;
    var google = rowsOf(results[4]);
    var engines = rowsOf(results[5]);
    var weeks = rowsOf(results[6]);
    var feed = results[7] && !results[7].error ? results[7].data : null;
    out.google = google.missing && feed ? (feed.google || []) : google.rows;
    out.engines = engines.missing && feed ? (feed.engines || []) : engines.rows;
    out.weeks = weeks.missing && feed ? (feed.weeks || []) : weeks.rows;
    out.googleMissing = google.missing && !(feed && feed.google);
    out.enginesMissing = engines.missing && !(feed && feed.engines);
    var calendar = rowsOf(results[8]);
    out.calendar = calendar.rows;
    out.calendarMissing = calendar.missing;
    return out;
  }

  function addDays(iso, days) {
    var date = new Date(String(iso).slice(0, 10) + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }
  function monthStart(iso) {
    return String(iso).slice(0, 8) + "01";
  }
  function monthEnd(iso) {
    var date = new Date(monthStart(iso) + "T00:00:00Z");
    date.setUTCMonth(date.getUTCMonth() + 1);
    date.setUTCDate(0);
    return date.toISOString().slice(0, 10);
  }
  function isOverdue(row, today) {
    return row && row.status !== "Posted" && String(row.due_date).slice(0, 10) < today;
  }
  function calendarWindow(model) {
    var today = model.today || new Date().toISOString().slice(0, 10);
    var rows = model.calendar || [];
    if (!calendarCursor) {
      var inView = rows.some(function (row) {
        var due = String(row.due_date).slice(0, 10);
        return due >= mondayOf(today) && due <= addDays(mondayOf(today), 6);
      });
      calendarCursor = inView || !rows.length ? today : String(rows[0].due_date).slice(0, 10);
    }
    var start = calendarView === "month" ? monthStart(calendarCursor) : mondayOf(calendarCursor);
    var end = calendarView === "month" ? monthEnd(calendarCursor) : addDays(start, 6);
    return { today: today, start: start, end: end, rows: rows.filter(function (row) {
      var due = String(row.due_date).slice(0, 10);
      return due >= start && due <= end;
    }) };
  }
  function optionList(values, selected) {
    return values.map(function (value) {
      return '<option' + (value === selected ? " selected" : "") + ">" + esc(value) + "</option>";
    }).join("");
  }
  function renderCalendar(model) {
    var win = calendarWindow(model);
    var html = '<section class="mkt-stage" data-stage="calendar"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Content calendar</div></div>';
    html += '<p class="sec-sub">What must be done and when. Seeded from the 2027 marketing plan cadence: monthly blog the first Tuesday, 3 social posts a week, and 1 Reel a week. Overdue items stay red until they are posted.</p>';
    if (model.calendarMissing) html += '<p class="sec-sub">The content calendar is not readable yet. Sign in with a team account.</p>';
    html += '<div class="mkt-cal-tools">';
    html += '<button type="button" class="tbtn" data-cal="prev">Previous</button>';
    html += '<button type="button" class="tbtn' + (calendarView === "week" ? " green" : "") + '" data-cal="week">Week</button>';
    html += '<button type="button" class="tbtn' + (calendarView === "month" ? " green" : "") + '" data-cal="month">Month</button>';
    html += '<button type="button" class="tbtn" data-cal="next">Next</button>';
    html += "<span>" + esc(prettyDate(win.start)) + " – " + esc(prettyDate(win.end)) + "</span></div>";
    html += '<div class="mkt-table-wrap"><table class="kpi-table"><thead><tr><th>Due</th><th>Type</th><th>Title / topic</th><th>Channel</th><th>Owner</th><th>Status</th><th>Link</th><th></th></tr></thead><tbody>';
    if (!win.rows.length) html += '<tr><td colspan="8">No content is due in this ' + calendarView + ".</td></tr>";
    win.rows.forEach(function (row) {
      var overdue = isOverdue(row, win.today);
      html += '<tr class="' + (overdue ? "mkt-overdue" : "") + '" data-cal-id="' + esc(row.id) + '">';
      html += '<td><input class="tinp" type="date" data-field="due_date" value="' + esc(String(row.due_date).slice(0, 10)) + '"></td>';
      html += '<td><select class="tsel" data-field="content_type">' + optionList(CAL_TYPES, row.content_type) + "</select></td>";
      html += '<td><input class="tinp" data-field="title" value="' + esc(row.title) + '"></td>';
      html += '<td><select class="tsel" data-field="channel">' + optionList(CAL_CHANNELS, row.channel) + "</select></td>";
      html += '<td><select class="tsel" data-field="owner">' + optionList(CAL_OWNERS, row.owner) + "</select></td>";
      html += '<td><select class="tsel" data-field="status">' + optionList(CAL_STATUSES, row.status) + "</select></td>";
      html += '<td><input class="tinp" data-field="link" value="' + esc(row.link || "") + '" placeholder="https://"></td>';
      html += '<td><button type="button" class="tbtn green" data-cal="save">Save</button></td></tr>';
    });
    html += "</tbody></table></div>";
    html += '<div class="mkt-h">Add a calendar item</div><form class="add-row" id="mkt-cal-add">';
    html += '<input class="tinp" name="due_date" type="date" required>';
    html += '<select class="tsel" name="content_type">' + optionList(CAL_TYPES, "Post") + "</select>";
    html += '<input class="tinp" name="title" placeholder="Title or topic" required>';
    html += '<select class="tsel" name="channel">' + optionList(CAL_CHANNELS, "LinkedIn") + "</select>";
    html += '<select class="tsel" name="owner">' + optionList(CAL_OWNERS, "Amber") + "</select>";
    html += '<select class="tsel" name="status">' + optionList(CAL_STATUSES, "Not started") + "</select>";
    html += '<input class="tinp" name="link" placeholder="Link">';
    html += '<button class="tbtn green" type="submit">Add</button></form></section>';
    return html;
  }
  function renderBrandKit() {
    var html = '<section class="mkt-stage" data-stage="brand"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Brand kit</div></div>';
    html += '<div class="mkt-swatches">';
    html += '<div class="mkt-swatch"><i style="background:#39FF14"></i><b>Neon green</b><div>#39FF14</div></div>';
    html += '<div class="mkt-swatch"><i style="background:#1A1A1A"></i><b>Near-black</b><div>#1A1A1A</div></div>';
    html += '<div class="mkt-swatch"><i style="background:#000000"></i><b>Black</b><div>#000000</div></div>';
    html += '<div class="mkt-swatch"><i style="background:#6B6B6B"></i><b>Gray</b><div>#6B6B6B</div></div>';
    html += '<div class="mkt-swatch"><i style="background:#D9D9D9"></i><b>Light gray</b><div>#D9D9D9</div></div>';
    html += '<div class="mkt-swatch"><i style="background:#FFFFFF;border-color:#6B6B6B"></i><b>White</b><div>#FFFFFF</div></div>';
    html += "</div>";
    html += '<p style="font-family:\'Barlow Condensed\',sans-serif;font-weight:800;font-size:28px;margin:0 0 6px">Barlow Condensed ExtraBold headlines</p>';
    html += '<p style="font-family:Montserrat,sans-serif;font-weight:400;margin:0 0 14px">Montserrat Regular body. Use this for sentences under the headline.</p>';
    html += '<a class="mkt-brand-btn" href="' + esc(BRAND_KIT_URL) + '" target="_blank" rel="noopener">Open Driven Brand Kit</a> ';
    html += '<a class="mkt-brand-btn" href="' + esc(BRAND_GUIDE_URL) + '" target="_blank" rel="noopener">Open Brand Guide</a>';
    html += "</section>";
    return html;
  }
  function rowFrom(el) {
    var row = {};
    el.querySelectorAll("[data-field]").forEach(function (field) {
      row[field.getAttribute("data-field")] = field.value.trim();
    });
    if (!row.link) row.link = null;
    return row;
  }
  function bind(root, db, model, reload) {
    if (!root) return;
    root.querySelectorAll("[data-cal]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var action = btn.getAttribute("data-cal");
        if (action === "week" || action === "month") calendarView = action;
        else if (action === "prev" || action === "next") {
          var step = calendarView === "month" ? 32 : 7;
          calendarCursor = addDays(calendarCursor || model.today, action === "next" ? step : -step);
          if (calendarView === "month") calendarCursor = monthStart(calendarCursor);
        } else if (action === "save") {
          var tr = btn.closest("tr");
          var id = tr && tr.getAttribute("data-cal-id");
          if (!db || !id) return;
          var saved = await db.from("mkt_content_calendar").update(rowFrom(tr)).eq("id", id);
          if (saved.error) { alert(saved.error.message); return; }
        } else return;
        if (typeof reload === "function") reload();
      });
    });
    var form = root.querySelector("#mkt-cal-add");
    if (form) form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!db) return;
      var data = new FormData(form);
      var row = {
        due_date: data.get("due_date"),
        content_type: data.get("content_type"),
        title: String(data.get("title") || "").trim(),
        channel: data.get("channel"),
        owner: data.get("owner"),
        status: data.get("status"),
        link: String(data.get("link") || "").trim() || null
      };
      var inserted = await db.from("mkt_content_calendar").insert(row);
      if (inserted.error) { alert(inserted.error.message); return; }
      if (typeof reload === "function") reload();
    });
  }

  return {
    ROCK_GOAL: ROCK_GOAL,
    GATES: GATES,
    REACH_CHANNELS: REACH_CHANNELS,
    MILESTONES: MILESTONES,
    render: render,
    load: load,
    bind: bind,
    BRAND_KIT_URL: BRAND_KIT_URL,
    BRAND_GUIDE_URL: BRAND_GUIDE_URL,
    isOverdue: isOverdue,
    rockProgress: rockProgress,
    crmRock: crmRock,
    isMarketingSource: isMarketingSource,
    mondayOf: mondayOf
  };
});
