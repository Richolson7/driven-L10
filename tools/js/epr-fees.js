/* Published packaging EPR rates only. Users can edit a rate. Not tax or legal advice. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.EprFees = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var states = [
    {
      id: "OR", name: "Oregon", status: "Fees published", feeStart: "Program fees began July 1, 2025. This tool uses the 2027 schedule.",
      published: true, schedule: "2027 Oregon Producer Fees Schedule", publishedOn: "October 1, 2026",
      source: "https://circularactionalliance.org/wp-content/uploads/2026/11/OR-2027FeeSchedule_1126.pdf",
      note: "Final fee rates for program year 2027, after the reserve drawdown shown on the schedule."
    },
    {
      id: "CO", name: "Colorado", status: "Dues published", feeStart: "2027 program-year dues. CAA says producers receive 50% in January and 50% in July.",
      published: true, schedule: "2027 Colorado Producer Dues Schedule", publishedOn: "October 1, 2026",
      source: "https://circularactionalliance.org/wp-content/uploads/2026/11/CO-2027DuesSchedule_1126.pdf",
      note: "Final dues for program year 2027."
    },
    {
      id: "CA", name: "California", status: "Preliminary fees published", feeStart: "2027 program-year fees. CAA says the rates stay preliminary until the program plan is approved.",
      published: true, schedule: "2027 California Producer Fees Schedule", publishedOn: "October 1, 2026",
      source: "https://circularactionalliance.org/wp-content/uploads/2026/11/CA-2027FeeSchedule_1126-1.pdf",
      note: "Preliminary and non-binding until regulatory approval. Plastic rows also list published reuse and PPMF fees per pound of plastic."
    },
    {
      id: "WA", name: "Washington", status: "Early fees published", feeStart: "2027 early fees, published October 1, 2026. These are startup fees, not the later full program rates.",
      published: true, schedule: "2027 Washington Early Fees Schedule", publishedOn: "October 1, 2026",
      source: "https://circularactionalliance.org/wp-content/uploads/2026/11/WA-2027EarlyFeeSchedule_100126.pdf",
      note: "Eight simplified categories. Early fees fund program development, startup, and regulatory costs."
    },
    { id: "ME", name: "Maine", status: "Not yet published", feeStart: "No producer fee schedule published.", published: false },
    { id: "MN", name: "Minnesota", status: "Not yet published", feeStart: "No producer fee schedule published.", published: false },
    { id: "MD", name: "Maryland", status: "Not yet published", feeStart: "No producer fee schedule published. Producer registration has started.", published: false }
  ];

  var materials = [
    { id: "stretch", label: "Stretch film, pallet wrap" },
    { id: "film", label: "Shrink film and other PE film" },
    { id: "bags", label: "Poly bags, LDPE/LLDPE" },
    { id: "rigid", label: "Rigid plastic" },
    { id: "corrugated", label: "Corrugated boxes" },
    { id: "paperboard", label: "Paperboard / chipboard" },
    { id: "laminate", label: "Plastic laminate film" }
  ];

  // Rates are dollars per pound, copied from the cited schedules.
  var rates = {
    OR: {
      stretch: { rate: 0.12, category: "HDPE (#2)/LDPE (#4) (Pallet Wrap) non-consumer, final fee" },
      film: { rate: 0.12, category: "HDPE (#2)/LDPE (#4) Flexible and Film Items, final fee" },
      bags: { rate: 0.12, category: "HDPE (#2)/LDPE (#4) Flexible and Film Items, final fee" },
      rigid: { rate: 0.44, category: "Other/Mixed Rigid Plastic, final fee" },
      corrugated: { rate: 0.02, category: "Corrugated Cardboard, final fee" },
      paperboard: { rate: 0.05, category: "Paperboard, final fee" },
      laminate: { rate: 0.56, category: "Plastic Laminates and Other Flexible Plastic Packaging, final fee" }
    },
    CO: {
      stretch: { rate: 0.62, category: "HDPE (#2)/LDPE (#4) Flexible and Film Items, final dues" },
      film: { rate: 0.62, category: "HDPE (#2)/LDPE (#4) Flexible and Film Items, final dues" },
      bags: { rate: 0.62, category: "HDPE (#2)/LDPE (#4) Flexible and Film Items, final dues" },
      rigid: { rate: 0.77, category: "Other/Mixed Rigid Plastic, final dues" },
      corrugated: { rate: 0.10, category: "Corrugated Cardboard, final dues" },
      paperboard: { rate: 0.09, category: "Paperboard, final dues" },
      laminate: { rate: 0.78, category: "Plastic Laminates and Other Flexible Plastic Packaging, final dues" }
    },
    CA: {
      stretch: { rate: 0.25, plasticAdd: 0.29, category: "25_P15P LDPE clear non-bag film, base fee $0.25; plus published reuse $0.03 and PPMF $0.26 per lb plastic" },
      film: { rate: 0.25, plasticAdd: 0.29, category: "25_P15P LDPE clear non-bag film, base fee $0.25; plus published reuse $0.03 and PPMF $0.26 per lb plastic" },
      bags: { rate: 0.24, plasticAdd: 0.29, category: "25_P16P LDPE other flexible and film, base fee $0.24; plus published reuse $0.03 and PPMF $0.26 per lb plastic" },
      rigid: { rate: 0.26, plasticAdd: 0.29, category: "25_P35P Other/mixed plastics rigid, base fee $0.26; plus published reuse $0.03 and PPMF $0.26 per lb plastic" },
      corrugated: { rate: 0.03, category: "25_PF9N Paper/fiber cardboard without plastic component, base fee" },
      paperboard: { rate: 0.02, category: "25_PF10N Paperboard without plastic component, base fee" },
      laminate: { rate: 0.24, plasticAdd: 0.29, category: "25_P33P multi-material laminate other forms, base fee $0.24; plus published reuse $0.03 and PPMF $0.26 per lb plastic" }
    },
    WA: {
      stretch: { rate: 0.025, category: "Flexible Plastic early fee" },
      film: { rate: 0.025, category: "Flexible Plastic early fee" },
      bags: { rate: 0.025, category: "Flexible Plastic early fee" },
      rigid: { rate: 0.011, category: "Rigid Plastic early fee" },
      corrugated: { rate: 0.005, category: "Paper/Fiber early fee" },
      paperboard: { rate: 0.005, category: "Paper/Fiber early fee" },
      laminate: { rate: 0.025, category: "Flexible Plastic early fee" }
    }
  };

  function publishedRate(stateId, materialId, includeCaPlastic) {
    var row = rates[stateId] && rates[stateId][materialId];
    if (!row) return null;
    var rate = row.rate + (includeCaPlastic && row.plasticAdd ? row.plasticAdd : 0);
    return { rate: rate, category: row.category, plasticAdd: row.plasticAdd || 0 };
  }

  function estimate(input) {
    var pounds = input.pounds || {};
    var overrides = input.overrides || {};
    var selected = input.states || [];
    var lines = [];
    var total = 0;
    selected.forEach(function (stateId) {
      var state = states.find(function (s) { return s.id === stateId; });
      if (!state) return;
      if (!state.published) {
        lines.push({ state: state, unpublished: true, fee: null });
        return;
      }
      materials.forEach(function (mat) {
        var lb = Number(pounds[mat.id]) || 0;
        if (!lb) return;
        var key = stateId + ":" + mat.id;
        var published = publishedRate(stateId, mat.id, input.includeCaPlastic !== false);
        var rate = overrides[key] != null && overrides[key] !== "" ? Number(overrides[key]) : published.rate;
        var fee = lb * rate;
        total += fee;
        lines.push({ state: state, material: mat, lb: lb, rate: rate, published: published, fee: fee, edited: overrides[key] != null && overrides[key] !== "" });
      });
    });
    return { lines: lines, total: total };
  }

  return { states: states, materials: materials, rates: rates, publishedRate: publishedRate, estimate: estimate };
});
