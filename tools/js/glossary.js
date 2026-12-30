/* Plain-English packaging glossary. Shared by the glossary page and tool tips. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.DrivenGlossary = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var terms = [
    { term: "Anti-fog", aliases: ["anti fog"], def: "A film additive that keeps water from beading, so you can still see the product." },
    { term: "Anti-static", aliases: ["antistatic"], def: "A film or bag that reduces static cling, used around electronics and dusty products." },
    { term: "Barrier film", aliases: [], def: "Film built to slow oxygen, moisture, or aroma. Often uses EVOH or nylon layers." },
    { term: "Block pallet", aliases: [], def: "A pallet with blocks instead of long stringers, so a forklift can enter from all four sides." },
    { term: "Blown film", aliases: [], def: "Film made by blowing a plastic bubble. Often tougher and a bit hazier than cast film." },
    { term: "BOPP", aliases: [], def: "Biaxially oriented polypropylene. A clear, stiff film often used for bags, labels, and overwrap." },
    { term: "Bottom seal", aliases: [], def: "A bag sealed across the bottom, with the sides folded or sealed separately." },
    { term: "Burst / Mullen", aliases: ["burst", "mullen"], def: "A board test that measures how much pressure it takes to rupture the sheet. Different from ECT." },
    { term: "Cast film", aliases: [], def: "Film made by casting melted plastic onto a chilled roll. Often clearer and quieter than blown film." },
    { term: "Chipboard", aliases: [], def: "A thin paperboard, lighter than corrugated, used for cartons, pads, and backing." },
    { term: "Coextrusion", aliases: ["coex", "co-extrusion"], def: "Making one film from several plastic layers at once, so each layer can do a different job." },
    { term: "Corrugated", aliases: ["corrugated box"], def: "Board with a fluted middle layer glued between liners. The usual material for shipping boxes." },
    { term: "Density", aliases: [], def: "How heavy the plastic is for its volume, in grams per cubic centimeter. It changes film weight and yield." },
    { term: "Downgauge", aliases: ["down gauge", "downgauging"], def: "Using a thinner film that still holds the load, so each pallet or bag uses less plastic." },
    { term: "Die-cut", aliases: ["die cut"], def: "A box or pad cut with a shaped die, used when a plain slotted box does not fit the product." },
    { term: "Double wall", aliases: [], def: "Corrugated board with two fluted layers. Stronger than single wall for heavier or stacked loads." },
    { term: "ECT", aliases: [], def: "Edge crush test. How much stacking force the board can take on its edge. A common box-strength rating." },
    { term: "EPR", aliases: ["extended producer responsibility"], def: "Extended producer responsibility. A state program that makes producers help pay for recycling the packaging they sell." },
    { term: "PRO", aliases: ["producer responsibility organization"], def: "Producer responsibility organization. The group, such as Circular Action Alliance, that runs a state EPR program and bills producers." },
    { term: "SB 54", aliases: [], def: "California’s packaging law. It sets recycling and plastic-reduction goals for packaging sold in California, including 2032 targets. This is a plain summary, not legal advice." },
    { term: "Corner board", aliases: ["corner boards"], def: "A stiff angle piece on the vertical edges of a pallet load, used under stretch film or straps." },
    { term: "Slip sheet", aliases: ["slip sheets"], def: "A thin sheet used instead of, or under, a pallet so a load can be pushed or pulled." },
    { term: "Top sheet", aliases: [], def: "A sheet laid over the top of a pallet load to keep dust and water off before wrapping." },
    { term: "McKee", aliases: [], def: "A published formula that estimates box compression strength from ECT, board thickness, and box size. It is an estimate, not a lab test." },
    { term: "Edge protector", aliases: ["edge protectors"], def: "An angle board or plastic piece that protects carton or pallet edges from straps and bumps." },
    { term: "EVOH", aliases: [], def: "A plastic layer used in barrier film to slow oxygen. It is often sandwiched between other resins." },
    { term: "FDA / food-contact", aliases: ["fda", "food-contact", "food contact"], def: "Material made and documented so it can touch food. Ask for the food-contact statement for the exact item." },
    { term: "Flat bag", aliases: [], def: "A poly bag with no side fold. Width is the layflat opening, and length is the bag length." },
    { term: "Flute", aliases: ["flute types"], def: "The wavy layer inside corrugated board. Common flutes are A, B, C, E, and F, from thicker to thinner." },
    { term: "Flute A", aliases: [], def: "A thicker flute, about 1/4 inch. Good cushioning, less common for small retail boxes." },
    { term: "Flute B", aliases: [], def: "A medium-thin flute. Common for die-cut boxes and canned goods." },
    { term: "Flute C", aliases: [], def: "The usual shipping-box flute. A balance of stacking strength and cushioning." },
    { term: "Flute E", aliases: [], def: "A thin flute used for small cartons and nicer print surfaces." },
    { term: "Flute F", aliases: [], def: "A very thin flute, close to folding carton, used for small retail boxes." },
    { term: "Gauge", aliases: [], def: "A film thickness unit. In this trade, 100 gauge equals 1 mil. 80 gauge is 0.80 mil." },
    { term: "GMA 48x40", aliases: ["gma", "48x40", "48×40"], def: "The common grocery pallet, 48 inches by 40 inches. Many warehouses plan around this size." },
    { term: "Gusset", aliases: ["gusseted"], def: "A fold in the side or bottom of a bag that lets it open wider around a bulky product." },
    { term: "Hand film", aliases: ["hand wrap", "hand stretch"], def: "Stretch film on a small roll that a person wraps by hand around a pallet." },
    { term: "Hang hole", aliases: [], def: "A hole punched in a bag or header so the package can hang on a retail peg." },
    { term: "HDPE", aliases: [], def: "High-density polyethylene. A stiffer, crinkly plastic used for some bags, bottles, and liners." },
    { term: "Header", aliases: [], def: "A sealed top panel on a bag, often printed, with a hang hole for retail display." },
    { term: "Heat-treated / ISPM 15", aliases: ["heat-treated", "heat treated", "ispm 15", "ispm"], def: "Wood packaging heated to a set standard so it can ship internationally. Look for the ISPM 15 mark." },
    { term: "Hot melt tape", aliases: ["hot melt"], def: "Carton tape with a hot-melt adhesive. It grabs quickly and holds well on dusty or recycled boxes." },
    { term: "Impression", aliases: ["impressions"], def: "One printed repeat on a bag, label, or film. Price per impression is the piece price divided by the repeats on that piece." },
    { term: "Labels", aliases: [], def: "Printed stickers for product ID, barcodes, shipping, or branding." },
    { term: "Laminated film", aliases: ["laminated", "lamination"], def: "Two or more films bonded together, often for strength, barrier, or a print layer." },
    { term: "LDPE", aliases: [], def: "Low-density polyethylene. A soft, clear plastic used for many bags and films." },
    { term: "Lead time", aliases: [], def: "How long it takes from order to shipment. Custom print and special sizes usually take longer than stock." },
    { term: "LLDPE", aliases: [], def: "Linear low-density polyethylene. A tough, stretchy plastic used for stretch film and many bags." },
    { term: "Machine film", aliases: ["machine wrap", "machine stretch"], def: "Stretch film on a large roll made for a pallet wrapping machine." },
    { term: "Micro-perf", aliases: ["micro perf", "microperf"], def: "Tiny perforations that let air out or make a tear line, while the bag still holds the product." },
    { term: "Micron", aliases: [], def: "A metric thickness unit. About 25.4 microns equals 1 mil." },
    { term: "Mil", aliases: [], def: "Film thickness. One mil is one thousandth of an inch. 2 mil is thicker than 1 mil." },
    { term: "MOQ", aliases: [], def: "Minimum order quantity. The smallest amount a supplier will make or sell on that item." },
    { term: "MSI", aliases: [], def: "Thousand square inches. Used to price and compare film and board area. 1,000 square inches = 1 MSI." },
    { term: "MSF", aliases: [], def: "Thousand square feet. Used for board and some films. 1 MSF = 144 MSI." },
    { term: "Natural rubber tape", aliases: ["natural rubber"], def: "Carton tape with a natural rubber adhesive. It sticks well and is often chosen for cold or rough handling." },
    { term: "Nylon", aliases: [], def: "A tough plastic used in barrier bags and films, often with other layers, for puncture resistance and oxygen barrier." },
    { term: "On a roll", aliases: ["bags on a roll", "poly bags on a roll"], def: "Bags wound on a roll, often with a perforation between bags, for faster packing." },
    { term: "Pantone", aliases: [], def: "A standard ink color system. A Pantone number tells the printer which color to match." },
    { term: "PCR", aliases: ["recycled content", "post-consumer"], def: "Post-consumer recycled content. Plastic that was used, collected, and made into new resin." },
    { term: "Perf", aliases: ["perforation", "perforated"], def: "A line of small cuts so a bag or sheet can tear off cleanly." },
    { term: "PET", aliases: [], def: "Polyethylene terephthalate. A clear, stiff plastic used for some films, trays, and strapping." },
    { term: "PET strap", aliases: ["polyester strap"], def: "Polyester strapping. Stronger than poly strap and often used on heavier pallet loads." },
    { term: "Plate / cylinder cost", aliases: ["plate", "cylinder", "plate cost", "cylinder cost"], def: "The one-time cost of the printing plate or cylinder for a custom print job. It is separate from the price of the bags or film." },
    { term: "Poly bag", aliases: ["poly bags"], def: "A plastic bag, usually polyethylene, used to pack, protect, or bundle a product." },
    { term: "Poly strap", aliases: ["polypropylene strap"], def: "Polypropylene strapping. A common light-to-medium strap for cartons and lighter pallets." },
    { term: "Pre-stretch", aliases: ["prestretch"], def: "Stretching film before it goes on the load, so less film holds the pallet. Machines often pre-stretch." },
    { term: "Printed vs stock", aliases: [], def: "Stock is plain, ready-made packaging. Printed is made with your artwork, usually with a plate or cylinder and a minimum order." },
    { term: "Payback", aliases: [], def: "How many months of savings it takes to cover the equipment cost. This calculator shows payback only when annual savings are above zero." },
    { term: "ROI", aliases: ["return on investment"], def: "Return on investment. Here it is annual savings divided by the equipment cost, shown as a percent." },
    { term: "Reclosable", aliases: ["zipper", "ziplock"], def: "A bag with a zipper or press seal so it can be opened and closed again." },
    { term: "RSC", aliases: [], def: "Regular slotted container. The common shipping box with flaps that meet in the middle." },
    { term: "Sheeting", aliases: ["slit", "slitting"], def: "Cutting film to a width, or cutting roll film into flat sheets." },
    { term: "Shrink bag", aliases: ["shrink bags"], def: "A bag that shrinks tight around the product when heated." },
    { term: "Shrink film", aliases: [], def: "Film that shrinks when heated, used to bundle products or make a tight pack." },
    { term: "Side seal", aliases: [], def: "A bag sealed along the sides, with the bottom formed by a fold." },
    { term: "Single wall", aliases: [], def: "Corrugated board with one fluted layer. The usual choice for lighter shipping boxes." },
    { term: "Star seal", aliases: [], def: "A bag bottom sealed in a star pattern so the bag stands and carries weight more evenly. Common on can liners." },
    { term: "Steel strap", aliases: ["steel strapping"], def: "Steel banding for heavy or sharp loads. It needs the right tools and edge protection." },
    { term: "Stretch film", aliases: ["stretch wrap"], def: "Stretchy film wrapped around a pallet to hold the load together." },
    { term: "Stringer pallet", aliases: ["stringer"], def: "A pallet with long boards, called stringers, between the deck boards. A forklift usually enters from two sides, or four if the stringers are notched." },
    { term: "Carton sealing tape", aliases: ["carton sealing"], def: "Tape that closes box flaps. Common adhesives are hot melt, acrylic, and natural rubber." },
    { term: "Acrylic tape", aliases: ["acrylic"], def: "Carton tape with an acrylic adhesive. It is clear, quiet, and holds well in storage." },
    { term: "Tear notch", aliases: [], def: "A small cut at the bag edge that starts a tear, so the bag opens without scissors." },
    { term: "UV inhibitor", aliases: [], def: "An additive that helps film resist sunlight, used when packaging sits outdoors." },
    { term: "Vacuum bag", aliases: ["vacuum bags"], def: "A barrier bag that is sealed after air is pulled out, used for food and other products that need a tight pack." },
    { term: "Vented", aliases: ["vent hole"], def: "A bag or film with holes or micro-perfs so air can escape during packing or cooling." },
    { term: "VMI", aliases: ["vendor managed inventory"], def: "Vendor managed inventory. Driven tracks your packaging stock and replenishes it before you run low." },
    { term: "Void fill", aliases: [], def: "Material that fills empty space in a box so the product does not shift. Examples are paper, air pillows, and foam." },
    { term: "Wicketed bags", aliases: ["wicket", "wicketed"], def: "Bags stacked on wire wickets so a packer can open one bag at a time. Common on bakery and produce lines." }
  ];

  function sorted() {
    return terms.slice().sort(function (a, b) { return a.term.localeCompare(b.term); });
  }

  function search(query) {
    var q = String(query || "").trim().toLowerCase();
    var list = sorted();
    if (!q) return list;
    return list.filter(function (item) {
      var hay = (item.term + " " + (item.aliases || []).join(" ") + " " + item.def).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function find(name) {
    var q = String(name || "").trim().toLowerCase();
    return terms.find(function (item) {
      if (item.term.toLowerCase() === q) return true;
      return (item.aliases || []).some(function (alias) { return alias.toLowerCase() === q; });
    }) || null;
  }

  function matchers() {
    var out = [];
    terms.forEach(function (item) {
      out.push({ key: item.term, term: item.term });
      (item.aliases || []).forEach(function (alias) { out.push({ key: alias, term: item.term }); });
    });
    out.sort(function (a, b) { return b.key.length - a.key.length; });
    return out;
  }

  return { terms: terms, sorted: sorted, search: search, find: find, matchers: matchers };
});
