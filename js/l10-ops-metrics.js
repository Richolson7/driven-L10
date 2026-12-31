/* Ops scorecard numbers from CRM quote history, orders, vendor scores, and Google reviews. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.L10OpsMetrics = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var QUOTE_START = ["Created in Working On Quote.", "Moved Quote Sent to Working On Quote.", "quote_sent -> working_on_quote"];
  var QUOTE_SENT = ["Moved Working On Quote to Quote Sent.", "working_on_quote -> quote_sent"];
  var ORDER_STAGES = ["customer_po", "driven_po", "shipped", "delivered", "invoice_sent", "paid"];
  var DONE_STAGES = ["delivered", "invoice_sent", "paid"];
  var WEEKS = ["w1", "w2", "w3", "w4"];

  function chicagoDay(iso) {
    if (!iso) return "";
    var text = String(iso);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    var date = new Date(text);
    if (isNaN(date.getTime())) return text.slice(0, 10);
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  }
  function addDays(ymd, days) {
    var date = new Date(ymd + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }
  function weekEnd(start) { return addDays(start, 6); }
  function inWeek(day, start) {
    return !!day && !!start && day >= start && day <= weekEnd(start);
  }
  function chicagoParts(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) return null;
    var parts = {};
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date).forEach(function (part) { parts[part.type] = part.value; });
    return { stamp: Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) };
  }
  function weekdayHours(startIso, endIso) {
    var start = chicagoParts(startIso);
    var end = chicagoParts(endIso);
    if (!start || !end || end.stamp < start.stamp) return null;
    var hours = 0;
    var cursor = start.stamp;
    while (cursor < end.stamp) {
      var next = Math.min(cursor + 3600000, end.stamp);
      var day = new Date(cursor).getUTCDay();
      if (day !== 0 && day !== 6) hours += (next - cursor) / 3600000;
      cursor = next;
    }
    return Math.round(hours * 100) / 100;
  }
  function avg(values) {
    if (!values.length) return null;
    return Math.round((values.reduce(function (sum, n) { return sum + n; }, 0) / values.length) * 10) / 10;
  }
  function pct(n, d) {
    if (!d) return null;
    return Math.round((n / d) * 1000) / 10;
  }
  function promised(deal) {
    return deal.est_delivery_date || deal.est_ship_date || "";
  }
  function quotePairs(activity) {
    var starts = {};
    var sends = {};
    (activity || []).forEach(function (row) {
      if (!row.deal_id) return;
      if (QUOTE_START.indexOf(row.note) >= 0) {
        if (!starts[row.deal_id] || row.at < starts[row.deal_id].at) starts[row.deal_id] = row;
      }
      if (QUOTE_SENT.indexOf(row.note) >= 0) {
        if (!sends[row.deal_id] || row.at < sends[row.deal_id].at) sends[row.deal_id] = row;
      }
    });
    var out = [];
    Object.keys(sends).forEach(function (id) {
      var sent = sends[id];
      var start = starts[id];
      if (!start || start.at > sent.at) return;
      var hours = weekdayHours(start.at, sent.at);
      if (hours == null) return;
      out.push({ hours: hours, day: chicagoDay(sent.at) });
    });
    return out;
  }
  function latestScores(rows) {
    var latest = {};
    (rows || []).forEach(function (row) {
      var prev = latest[row.vendor_id];
      if (!prev || String(row.rated_at) > String(prev.rated_at)) latest[row.vendor_id] = row;
    });
    return Object.keys(latest).map(function (id) { return latest[id]; });
  }
  function vendorPerformance(feed) {
    var scores = latestScores(feed.vendor_scores);
    if (scores.length) {
      var points = [];
      scores.forEach(function (row) {
        [row.values_fit, row.delivery_speed, row.communication].forEach(function (n) {
          if (n != null && n !== "") points.push(+n);
        });
      });
      if (points.length) {
        return {
          value: Math.round((avg(points) / 5) * 1000) / 10,
          reason: "Average of the latest vendor scorecard ratings, scaled to 100."
        };
      }
    }
    var pos = feed.vendor_pos || {};
    if (+pos.received_count > 0 && +pos.promised_count > 0) {
      return {
        value: pct(+pos.on_time_count || 0, +pos.received_count),
        reason: "Vendor purchase orders received on or before the promised date."
      };
    }
    return {
      value: null,
      reason: "No vendor scorecard ratings are saved, and purchase orders have no promised or received dates."
    };
  }
  function fulfillment(feed, weekStart) {
    var orders = (feed.vmi_orders || []).length ? null : (feed.deals || []).filter(function (deal) {
      return ORDER_STAGES.indexOf(deal.stage) >= 0;
    });
    if (orders) {
      var scoped = weekStart ? orders.filter(function (deal) {
        return inWeek(chicagoDay(deal.delivered_on || deal.stage_changed_at), weekStart);
      }) : orders;
      var total = weekStart ? scoped.length : orders.length;
      var good = (weekStart ? scoped : orders).filter(function (deal) {
        var due = promised(deal);
        return DONE_STAGES.indexOf(deal.stage) >= 0 && deal.delivered_on && due && deal.delivered_on <= due;
      }).length;
      if (!total) return { value: null, reason: "No CRM orders fall in this week." };
      return { value: pct(good, total), reason: good + " of " + total + " CRM orders shipped complete and on time." };
    }
    var vmi = feed.vmi_orders || [];
    var ships = feed.vmi_shipments || [];
    if (!vmi.length) return { value: null, reason: "No VMI orders or CRM orders are available." };
    var shippedIds = {};
    ships.forEach(function (row) { if (row.order_id) shippedIds[row.order_id] = row; });
    var done = vmi.filter(function (row) { return row.status === "shipped" || row.ship_date || shippedIds[row.id]; }).length;
    return { value: pct(done, vmi.length), reason: done + " of " + vmi.length + " VMI orders have a shipment." };
  }
  function onTime(feed, weekStart) {
    var deals = (feed.deals || []).filter(function (deal) {
      return deal.delivered_on && promised(deal) && (!weekStart || inWeek(deal.delivered_on, weekStart));
    });
    if (!deals.length) return { value: null, reason: "No delivered orders have both a promised date and a delivered date" + (weekStart ? " in this week." : ".") };
    var good = deals.filter(function (deal) { return deal.delivered_on <= promised(deal); }).length;
    return { value: pct(good, deals.length), reason: good + " of " + deals.length + " delivered orders arrived on or before the promised date." };
  }
  function thankYous(feed) {
    var orders = (feed.deals || []).filter(function (deal) {
      return deal.stage === "shipped" || deal.stage === "delivered" || deal.stage === "invoice_sent" || deal.stage === "paid";
    });
    var logged = orders.filter(function (deal) { return deal.thank_you_sent === true; });
    if (!orders.length) {
      return {
        value: null,
        orders: 0,
        reason: "No shipped orders are on file, so the thank-you rate is pending."
      };
    }
    if (!logged.length && !(feed.deals || []).some(function (deal) { return deal.thank_you_sent === true || deal.thank_you_sent === false; })) {
      return {
        value: null,
        orders: orders.length,
        reason: "Handwritten thank-yous are not logged on orders yet. Amber owns this. Target is 100% of orders."
      };
    }
    return {
      value: pct(logged.length, orders.length),
      orders: orders.length,
      reason: logged.length + " of " + orders.length + " shipped orders have a handwritten thank-you logged."
    };
  }
  function reviews(feed) {
    var rows = (feed.reviews || []).slice().sort(function (a, b) { return String(a.checked_on).localeCompare(String(b.checked_on)); });
    if (!rows.length) return { count: null, rating: null, added: null, reason: "No Google review snapshot is saved." };
    var last = rows[rows.length - 1];
    var prev = rows.length > 1 ? rows[rows.length - 2] : null;
    var added = prev ? Math.max(0, (+last.review_count || 0) - (+prev.review_count || 0)) : 0;
    return {
      count: +last.review_count,
      rating: last.rating == null ? null : +last.rating,
      added: added,
      checked: last.checked_on,
      reason: "Google review count from the latest Business Profile snapshot."
    };
  }
  function build(feed, slots) {
    var pairs = quotePairs(feed.activity);
    var weeks = {};
    WEEKS.forEach(function (week) {
      var start = slots && slots[week];
      var quoteVals = pairs.filter(function (row) { return inWeek(row.day, start); }).map(function (row) { return row.hours; });
      weeks[week] = {
        quote_time: avg(quoteVals),
        quote_reason: quoteVals.length ? quoteVals.length + " quotes sent this week." : "No quote was sent this week.",
        fulfillment: fulfillment(feed, start),
        on_time: onTime(feed, start)
      };
    });
    return {
      weeks: weeks,
      quote_time: avg(pairs.map(function (row) { return row.hours; })),
      quote_count: pairs.length,
      fulfillment: fulfillment(feed, null),
      on_time: onTime(feed, null),
      vendor: vendorPerformance(feed),
      reviews: reviews(feed),
      thank_yous: thankYous(feed)
    };
  }
  function apply(data, model) {
    var next = data || {};
    WEEKS.forEach(function (week) {
      var row = model.weeks[week] || {};
      if (row.quote_time != null) next["quote_time_" + week] = row.quote_time;
      else delete next["quote_time_" + week];
      if (row.fulfillment && row.fulfillment.value != null) next["fulfillment_time_" + week] = row.fulfillment.value;
      else delete next["fulfillment_time_" + week];
      if (row.on_time && row.on_time.value != null) next["on_time_delivery_" + week] = row.on_time.value;
      else delete next["on_time_delivery_" + week];
      if (model.vendor && model.vendor.value != null) next["vendor_performance_" + week] = model.vendor.value;
      else delete next["vendor_performance_" + week];
    });
    next.ops_notes = {
      quote_time: model.quote_count ? model.quote_count + " quotes, average " + model.quote_time + " business hours." : "No quote has both a Working On Quote start and a Quote Sent time.",
      fulfillment_time: model.fulfillment.reason,
      vendor_performance: model.vendor.reason,
      on_time_delivery: model.on_time.reason
    };
    next.owner_metrics = {
      annie_quote_time: model.quote_count ? model.quote_time : null,
      annie_reason: model.quote_count ? model.quote_count + " quotes, average weekday hours from Working On Quote to Quote Sent." : "No quote has both a Working On Quote start and a Quote Sent time.",
      reviews: model.reviews,
      thank_yous: model.thank_yous,
      vendor: model.vendor
    };
    return next;
  }
  async function load(db) {
    if (!db) return null;
    var res = await db.rpc("l10_ops_feed");
    if (res.error || !res.data) return null;
    return res.data;
  }

  return {
    weekdayHours: weekdayHours,
    build: build,
    apply: apply,
    load: load
  };
});
