/* Marketing numbers for the L10 scorecard and the print page.
   Missing ranking checks stay "No data yet". No rank is invented. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.L10ScorecardMarketing = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var INBOUND = { website: 1, inbound: 1, google: 1, web: 1, "web site": 1 };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function shown(value) {
    return value == null || value === "" ? "No data yet" : String(value);
  }

  function mondayOf(iso) {
    var day = String(iso || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
    var date = new Date(day + "T00:00:00Z");
    var shift = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - shift);
    return date.toISOString().slice(0, 10);
  }

  function categoryNeedles(category) {
    var names = [category.name, category.crm_category].concat(category.aliases || []);
    return names.map(function (name) { return String(name || "").toLowerCase(); }).filter(function (name) {
      return name.length >= 4;
    });
  }

  function categoryFor(keyword, categories) {
    var text = String(keyword || "").toLowerCase();
    var best = null;
    var bestLen = 0;
    (categories || []).forEach(function (category) {
      categoryNeedles(category).forEach(function (needle) {
        if (text.indexOf(needle) >= 0 && needle.length > bestLen) {
          best = category;
          bestLen = needle.length;
        }
      });
    });
    return best;
  }

  function googleRows(rows) {
    return (rows || []).filter(function (row) {
      return String(row.engine || "google").toLowerCase() === "google";
    });
  }

  function latestWeek(rows) {
    var weeks = googleRows(rows).map(function (row) { return String(row.week_of || "").slice(0, 10); }).filter(Boolean).sort();
    return weeks.length ? weeks[weeks.length - 1] : "";
  }

  function previousWeek(rows, week) {
    var weeks = googleRows(rows).map(function (row) { return String(row.week_of || "").slice(0, 10); }).filter(function (item) {
      return item && item < week;
    }).sort();
    return weeks.length ? weeks[weeks.length - 1] : "";
  }

  function positionOf(row) {
    if (!row || row.organic_pos == null || row.organic_pos === "") return null;
    var n = +row.organic_pos;
    return isFinite(n) ? n : null;
  }

  function rankGroups(rows, categories, connected) {
    if (!connected) return { connected: false, groups: [] };
    var google = googleRows(rows);
    var week = latestWeek(google);
    var prior = previousWeek(google, week);
    var groups = (categories || []).map(function (category) {
      return { name: category.name, keywords: [], average: null };
    });
    var other = { name: "Not tied to a product category", keywords: [], average: null };
    var seen = {};
    google.forEach(function (row) {
      if (week && String(row.week_of || "").slice(0, 10) !== week) return;
      var key = row.keyword || "";
      if (!key || seen[key]) return;
      seen[key] = true;
      var current = positionOf(row);
      var before = null;
      if (prior) {
        var old = google.filter(function (item) {
          return item.keyword === key && String(item.week_of || "").slice(0, 10) === prior;
        })[0];
        before = positionOf(old);
      }
      var trend = "No data yet";
      if (current != null && before != null) {
        if (current < before) trend = "Up";
        else if (current > before) trend = "Down";
        else trend = "Flat";
      }
      var item = {
        keyword: key,
        position: current,
        positionText: current == null ? "No data yet" : String(current),
        trend: trend
      };
      var category = categoryFor(key, categories);
      var group = category ? groups.filter(function (entry) { return entry.name === category.name; })[0] : other;
      if (group) group.keywords.push(item);
    });
    groups.forEach(function (group) {
      var nums = group.keywords.map(function (item) { return item.position; }).filter(function (n) { return n != null; });
      group.average = nums.length ? Math.round((nums.reduce(function (sum, n) { return sum + n; }, 0) / nums.length) * 10) / 10 : null;
      if (!group.keywords.length) group.empty = true;
    });
    var otherNums = other.keywords.map(function (item) { return item.position; }).filter(function (n) { return n != null; });
    other.average = otherNums.length ? Math.round((otherNums.reduce(function (sum, n) { return sum + n; }, 0) / otherNums.length) * 10) / 10 : null;
    if (other.keywords.length) groups.push(other);
    return { connected: true, week: week, groups: groups };
  }

  function top10Count(rows, connected) {
    if (!connected) return null;
    var google = googleRows(rows);
    if (!google.length) return null;
    var week = latestWeek(google);
    var seen = {};
    var count = 0;
    google.forEach(function (row) {
      if (week && String(row.week_of || "").slice(0, 10) !== week) return;
      if (seen[row.keyword]) return;
      seen[row.keyword] = true;
      var pos = positionOf(row);
      if (pos != null && pos >= 1 && pos <= 10) count += 1;
    });
    return count;
  }

  function contentCount(calendar, type, weekStart, connected) {
    if (!connected) return null;
    var end = weekStart;
    if (weekStart) {
      var date = new Date(weekStart + "T00:00:00Z");
      date.setUTCDate(date.getUTCDate() + 6);
      end = date.toISOString().slice(0, 10);
    }
    return (calendar || []).filter(function (row) {
      var kind = String(row.content_type || "").toLowerCase();
      var status = String(row.status || "").toLowerCase();
      var day = String(row.due_date || "").slice(0, 10);
      var posted = status === "posted" || status === "published" || status === "done";
      return posted && kind.indexOf(type) >= 0 && (!weekStart || (day >= weekStart && day <= end));
    }).length;
  }

  function build(input) {
    input = input || {};
    var today = input.today || new Date().toISOString().slice(0, 10);
    var weekStart = mondayOf(today);
    var reviews = (input.reviews || []).slice().sort(function (a, b) {
      return String(b.checked_on || b.week_of || "").localeCompare(String(a.checked_on || a.week_of || ""));
    })[0];
    var walks = null;
    if (input.weeksConnected) {
      var walkRows = input.weeks || [];
      if (walkRows.length) {
        walks = walkRows.reduce(function (sum, row) {
          return sum + ["walks_linkedin", "walks_website", "walks_email", "walks_google_ai", "walks_fb_ig", "walks_marketplace"].reduce(function (inner, key) {
            return inner + (+row[key] || 0);
          }, 0);
        }, 0);
      }
    }
    var inbound = null;
    if (input.companiesConnected) {
      var tagged = (input.companies || []).some(function (row) {
        return INBOUND[String(row.lead_source || "").trim().toLowerCase()];
      });
      inbound = tagged ? (input.companies || []).filter(function (row) {
        return INBOUND[String(row.lead_source || "").trim().toLowerCase()] && mondayOf(row.created_at) === weekStart;
      }).length : null;
    }
    return {
      reviews: input.reviewsConnected && reviews ? reviews.review_count : null,
      reviewRating: input.reviewsConnected && reviews ? reviews.rating : null,
      blogs: contentCount(input.calendar, "blog", weekStart, input.calendarConnected),
      posts: contentCount(input.calendar, "post", weekStart, input.calendarConnected),
      reels: contentCount(input.calendar, "reel", weekStart, input.calendarConnected),
      walks: walks,
      inbound: inbound,
      top10: top10Count(input.rankings, input.rankingsConnected),
      ranks: rankGroups(input.rankings, input.categories, input.rankingsConnected && input.categoriesConnected)
    };
  }

  function rankHtml(model) {
    var ranks = model.ranks || {};
    var html = '<div class="kpi-section"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Google top-10 by product category</div></div>';
    if (!ranks.connected) return html + "<p class=\"sec-sub\">No data yet</p></div>";
    html += '<p class="sec-sub">Google engine only. A keyword with no saved position stays No data yet. Trend needs a prior week.</p>';
    (ranks.groups || []).forEach(function (group) {
      html += '<div class="mkt-h">' + esc(group.name) + " · average " + esc(shown(group.average)) + "</div>";
      if (!group.keywords.length) {
        html += "<p class=\"sec-sub\">No data yet</p>";
        return;
      }
      html += '<table class="kpi-table"><thead><tr><th>Keyword</th><th>Current position</th><th>Trend</th></tr></thead><tbody>';
      group.keywords.forEach(function (item) {
        html += "<tr><td>" + esc(item.keyword) + "</td><td>" + esc(item.positionText) + "</td><td>" + esc(item.trend) + "</td></tr>";
      });
      html += "</tbody></table>";
    });
    return html + "</div>";
  }

  function summaryHtml(model) {
    var rows = [
      ["Google reviews", model.reviews == null ? null : (model.reviews + (model.reviewRating == null ? "" : " at " + model.reviewRating + " stars")), "25 by Mar 31, 2027 · Amber"],
      ["Blogs published this week", model.blogs == null ? null : (model.blogs + " vs plan 1/mo"), "1 a month"],
      ["Social posts published this week", model.posts == null ? null : (model.posts + " vs plan 3/wk"), "3 a week"],
      ["Reels published this week", model.reels == null ? null : (model.reels + " vs plan 1/wk"), "1 a week"],
      ["Marketing line walks", model.walks, "26 by Mar 31 · Rich"],
      ["New website / inbound leads this week", model.inbound, "From the CRM"],
      ["Google top-10 keywords", model.top10, "Google engine only"]
    ];
    var html = '<div class="kpi-section"><div class="kpi-sec-hdr"><div class="kpi-sec-name">Marketing</div></div>';
    html += '<table class="kpi-table"><thead><tr><th>Metric</th><th>This week</th><th>Target</th></tr></thead><tbody>';
    rows.forEach(function (row) {
      html += "<tr><td>" + esc(row[0]) + "</td><td>" + esc(shown(row[1])) + "</td><td>" + esc(row[2]) + "</td></tr>";
    });
    html += "</tbody></table></div>";
    html += rankHtml(model);
    return html;
  }

  async function load(db) {
    var out = {
      today: new Date().toISOString().slice(0, 10),
      reviews: [], calendar: [], weeks: [], companies: [], rankings: [], categories: [],
      reviewsConnected: false, calendarConnected: false, weeksConnected: false,
      companiesConnected: false, rankingsConnected: false, categoriesConnected: false
    };
    if (!db) return build(out);
    var results = await Promise.all([
      db.from("mkt_gbp_reviews").select("week_of, checked_on, rating, review_count").order("checked_on", { ascending: false }),
      db.from("mkt_content_calendar").select("due_date, content_type, status"),
      db.from("mkt_weekly_scorecard").select("week_of, walks_linkedin, walks_website, walks_email, walks_google_ai, walks_fb_ig, walks_marketplace"),
      db.from("crm_companies").select("lead_source, created_at"),
      db.from("mkt_google_rankings").select("keyword, engine, organic_pos, week_of"),
      db.from("crm_product_categories").select("name, crm_category, aliases, sort, active").eq("active", true).order("sort")
    ]);
    function take(index, key, flag) {
      if (!results[index].error) {
        out[key] = results[index].data || [];
        out[flag] = true;
      }
    }
    take(0, "reviews", "reviewsConnected");
    take(1, "calendar", "calendarConnected");
    take(2, "weeks", "weeksConnected");
    take(3, "companies", "companiesConnected");
    take(4, "rankings", "rankingsConnected");
    take(5, "categories", "categoriesConnected");
    return build(out);
  }

  return {
    build: build,
    rankGroups: rankGroups,
    categoryFor: categoryFor,
    summaryHtml: summaryHtml,
    load: load
  };
});
