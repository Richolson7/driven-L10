/* Move one quote line onto its own lost deal.
   This file does not talk to the database and does not add a pipeline stage. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CRMLostLine = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  var STAGE = "working_on_quote";

  function copyLine(line) {
    var out = {};
    var src = line || {};
    Object.keys(src).forEach(function (k) {
      if (k !== "line_id") out[k] = src[k];
    });
    return out;
  }

  function quoteNumber(quote) {
    var n = quote && quote.number != null ? String(quote.number).trim() : "";
    if (!n) return "";
    return n.indexOf("Q-") === 0 ? n : "Q-" + n;
  }

  function lostReason(quote) {
    return "Removed from " + (quoteNumber(quote) || "Q-unknown");
  }

  function named(value) {
    var text = value == null ? "" : String(value).trim();
    if (!text || text.toLowerCase() === "house") return "";
    return text;
  }

  /* Prefer the quote's rep, then the line, then the deal. Skip House when a real name is on the quote or the line. */
  function sameRep(source, line) {
    var quoteRep = source && source.quote ? source.quote.rep : "";
    var lineRep = line ? line.sales_rep : "";
    var dealRep = source ? source.sales_rep : "";
    return named(quoteRep) || named(lineRep) || named(dealRep) || (quoteRep || lineRep || dealRep || "");
  }

  function sourceNote(lineDesc, newNumber, reason) {
    var what = lineDesc ? String(lineDesc) : "a line";
    return "Moved " + what + " to lost sale " + (newNumber || "a new quote") + ". " + reason + ".";
  }

  function createdNote(sourceNumber, reason) {
    return "Lost sale. " + reason + ". Taken off " + (sourceNumber || "the original quote") + ".";
  }

  function plan(source, index) {
    var quote = source && source.quote;
    var lines = quote && quote.lines;
    if (!lines || index < 0 || index >= lines.length || !lines[index]) return { error: "That line is not on this quote." };
    var moved = copyLine(lines[index]);
    var reason = lostReason(quote);
    var rep = sameRep(source, moved);
    if (!moved.sales_rep) moved.sales_rep = rep;
    var kept = lines.slice(0, index).concat(lines.slice(index + 1));
    var number = quoteNumber(quote);
    var desc = moved.desc || "";
    return {
      error: "",
      stage: STAGE,
      status: "lost",
      reason: reason,
      rep: rep,
      company_id: source.company_id,
      ship_to_id: source.ship_to_id || null,
      contact_id: (quote && quote.contact_id) || source.contact_id || null,
      description: desc || "Lost sale",
      sourceNumber: number,
      moved: moved,
      kept: kept,
      confirm: "This removes " + (desc || "this line") + " from " + (number || "this quote") + ". A new lost deal is created for the same company, rep, and contact, with only this line. Lost reason: " + reason + ". Both deals get a note. No new pipeline stage is added.",
      sourceNote: sourceNote(desc, "", reason),
      createdNote: createdNote(number, reason)
    };
  }

  function noteForSource(planResult, newNumber) {
    return sourceNote(planResult && planResult.moved ? planResult.moved.desc : "", newNumber, planResult ? planResult.reason : "");
  }

  return {
    STAGE: STAGE,
    quoteNumber: quoteNumber,
    lostReason: lostReason,
    sameRep: sameRep,
    plan: plan,
    sourceNote: sourceNote,
    createdNote: createdNote,
    noteForSource: noteForSource
  };
});
