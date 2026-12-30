/* CRM route planner. Picks companies, plots them, and saves a route.
   Map tiles are OpenStreetMap. Drive order uses OSRM when it answers. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMRoutes = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var START = { label: "River Falls, WI", lat: 44.8614, lng: -92.6238 };
  var ZONE_MILES = 35;
  /* Same defaults as the CRM truck trip cost model: box 284 x 98 x 89 in, 12,000 lb payload. */
  var COST = {
    truckL: 284, truckW: 98, truckH: 89, payload: 12000,
    lease: 6.64, ins: 6.74, dot: 0, permits: 0.0625, admin: 15, trips: 1,
    fuelGal: 6.5, mpg: 8, driverRate: 20, maintMi: 0.1, tireMi: 0.1, tolls: 0, misc: 0
  };
  var ORDINALS = { first: "1st", second: "2nd", third: "3rd", fourth: "4th", fifth: "5th", sixth: "6th", seventh: "7th", eighth: "8th", ninth: "9th", tenth: "10th" };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function usableAddress(value) {
    var text = String(value || "").replace(/\s*\(from directory listings\)\s*/i, "").trim();
    if (text.length < 8) return "";
    if (/^(mn|wi|ia|mi)$/i.test(text)) return "";
    return text;
  }

  function cleanAddress(value) {
    var text = usableAddress(value);
    if (!text) return "";
    text = text.replace(/https?:\/\/\S+/gi, " ");
    text = text.replace(/\([^)]*\)/g, " ");
    text = text.replace(/\b(united states|u\.s\.a\.|usa)\b/gi, " ");
    text = text.replace(/\s+/g, " ").replace(/\s+,/g, ",").replace(/,+/g, ",").replace(/\s+-\s*$/g, "").replace(/^[,\s-]+|[,\s-]+$/g, "").trim();
    return usableAddress(text) || text;
  }

  function ordinalAddress(value) {
    return String(value || "").replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\b(?=\s+(?:street|st|avenue|ave|road|rd|drive|dr|blvd|lane|ln|way|court|ct)\b)/gi, function (word) {
      return ORDINALS[word.toLowerCase()] || word;
    });
  }

  function cityFallback(value) {
    var text = cleanAddress(value);
    if (!text) return "";
    var parts = text.split(",").map(function (part) { return part.trim(); }).filter(Boolean);
    if (parts.length < 2) return "";
    if (/\bP\.?\s*O\.?\s*Box\b/i.test(parts[0]) || /^\d/.test(parts[0]) || /^[NSEW]\d/i.test(parts[0])) return parts.slice(1).join(", ");
    return "";
  }

  function geocodeQueries(value) {
    var cleaned = cleanAddress(value);
    var queries = [];
    function add(query) {
      query = String(query || "").trim();
      if (query && queries.indexOf(query) < 0) queries.push(query);
    }
    add(cleaned);
    add(ordinalAddress(cleaned));
    add(cityFallback(cleaned));
    return queries;
  }

  function companyAddress(company, shipTos) {
    var ships = (shipTos || []).filter(function (row) { return String(row.company_id) === String(company.id); });
    var preferred = ships.filter(function (row) { return row.is_default; })[0] || ships[0];
    return usableAddress(preferred && preferred.address) || usableAddress(company.billing_address || company.billing);
  }

  function haversineMiles(a, b) {
    var toRad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toRad;
    var dLng = (b.lng - a.lng) * toRad;
    var lat1 = a.lat * toRad;
    var lat2 = b.lat * toRad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function zoneFor(miles) {
    if (miles == null || !isFinite(miles)) return "";
    return miles <= ZONE_MILES ? "own_truck" : "carrier";
  }

  function zoneLabel(zone) {
    if (zone === "own_truck") return "Own truck, within 35 miles";
    if (zone === "carrier") return "Outside carrier, over 35 miles";
    return "Distance not checked yet";
  }

  function nearestOrder(stops, start) {
    var left = stops.slice();
    var ordered = [];
    var here = start || START;
    while (left.length) {
      var best = 0;
      var bestMiles = Infinity;
      for (var i = 0; i < left.length; i++) {
        var miles = haversineMiles(here, left[i]);
        if (miles < bestMiles) { bestMiles = miles; best = i; }
      }
      here = left[best];
      ordered.push(left.splice(best, 1)[0]);
    }
    return ordered;
  }

  function routeMiles(stops, start) {
    var total = 0;
    var here = start || START;
    stops.forEach(function (stop) {
      total += haversineMiles(here, stop);
      here = stop;
    });
    if (stops.length) total += haversineMiles(here, start || START);
    return Math.round(total * 10) / 10;
  }

  function tripCost(miles, minutes) {
    var rtMiles = Math.max(Number(miles) || 0, 0);
    var hrs = Math.max(Number(minutes) || 0, 0) / 60;
    var fuelPerMi = COST.fuelGal / Math.max(COST.mpg, 1e-9);
    var maintTire = COST.maintMi + COST.tireMi;
    var fixedDaily = COST.lease + COST.ins + COST.dot + COST.permits + COST.admin;
    var fixedPerTrip = fixedDaily / Math.max(COST.trips, 1e-9);
    var fuelCost = rtMiles * fuelPerMi;
    var driverTrip = COST.driverRate * hrs;
    var maintCost = rtMiles * maintTire;
    var tripTotal = fuelCost + driverTrip + maintCost + COST.tolls + COST.misc + fixedPerTrip;
    return {
      miles: rtMiles,
      hours: Math.round(hrs * 100) / 100,
      fuelCost: fuelCost,
      driverTrip: driverTrip,
      maintCost: maintCost,
      fixedPerTrip: fixedPerTrip,
      tripTotal: tripTotal,
      costPerMi: rtMiles > 0 ? tripTotal / rtMiles : 0
    };
  }

  function money(value) {
    return "$" + (Math.round((Number(value) || 0) * 100) / 100).toFixed(2);
  }

  function summaryText(route) {
    var lines = [
      route.name || "Route",
      "Start: " + (route.start_label || START.label),
      "Stops: " + (route.stops || []).length,
      "Drive: " + (route.total_miles == null ? "not calculated" : route.total_miles + " miles") +
        (route.total_minutes == null ? "" : ", " + route.total_minutes + " min")
    ];
    (route.stops || []).forEach(function (stop, index) {
      lines.push((index + 1) + ". " + stop.company_name + " — " + stop.address + " — " + zoneLabel(stop.zone));
    });
    return lines.join("\n");
  }

  var state = {
    db: null,
    companies: [],
    shipTos: [],
    stops: [],
    saved: [],
    routeId: null,
    name: "",
    note: "",
    pickId: "",
    search: "",
    pickedAddress: "",
    totalMiles: null,
    totalMinutes: null,
    cost: null,
    map: null,
    mapEl: null,
    layer: null
  };

  function $(sel) { return document.querySelector(sel); }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function nominatim(address) {
    try {
      var url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=" + encodeURIComponent(address);
      var res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      var rows = await res.json();
      if (!rows || !rows.length) return null;
      return { lat: +rows[0].lat, lng: +rows[0].lon, label: rows[0].display_name || address };
    } catch (err) {
      return null;
    }
  }

  async function staffGeocode(address) {
    if (!state.db || !state.db.functions || !state.db.functions.invoke) return null;
    try {
      var res = await state.db.functions.invoke("crm-geocode", { body: { address: address } });
      var data = res && res.data;
      if (!data || data.lat == null || data.lng == null) return null;
      return { lat: +data.lat, lng: +data.lng, label: data.label || address, approximate: !!data.approximate };
    } catch (err) {
      return null;
    }
  }

  async function geocode(address) {
    var queries = geocodeQueries(address);
    var streetQueries = queries.filter(function (query) { return query !== cityFallback(address); });
    for (var i = 0; i < streetQueries.length; i++) {
      if (i) await wait(1100);
      var hit = await nominatim(streetQueries[i]);
      if (hit) return hit;
    }
    for (var c = 0; c < streetQueries.length; c++) {
      var staffHit = await staffGeocode(streetQueries[c]);
      if (staffHit) return staffHit;
    }
    var city = cityFallback(address);
    if (city) {
      await wait(1100);
      var cityHit = await nominatim(city);
      if (cityHit) {
        cityHit.approximate = true;
        return cityHit;
      }
    }
    return null;
  }

  async function osrmRoute(stops) {
    var points = [START].concat(stops).concat([START]);
    var coords = points.map(function (point) { return point.lng + "," + point.lat; }).join(";");
    var url = "https://router.project-osrm.org/route/v1/driving/" + coords + "?overview=full&geometries=geojson";
    var res = await fetch(url);
    if (!res.ok) throw new Error("Routing failed");
    var data = await res.json();
    if (!data || data.code !== "Ok" || !data.routes || !data.routes[0]) throw new Error("Routing failed");
    return {
      miles: Math.round((data.routes[0].distance / 1609.344) * 10) / 10,
      minutes: Math.round(data.routes[0].duration / 60),
      geometry: data.routes[0].geometry
    };
  }

  async function osrmTrip(stops) {
    var points = [START].concat(stops);
    var coords = points.map(function (point) { return point.lng + "," + point.lat; }).join(";");
    var url = "https://router.project-osrm.org/trip/v1/driving/" + coords + "?source=first&roundtrip=true&overview=full&geometries=geojson";
    var res = await fetch(url);
    if (!res.ok) throw new Error("Routing failed");
    var data = await res.json();
    if (!data || data.code !== "Ok" || !data.trips || !data.trips[0]) throw new Error("Routing failed");
    var order = (data.waypoints || []).slice().sort(function (a, b) { return a.waypoint_index - b.waypoint_index; });
    var ordered = [];
    order.forEach(function (waypoint, index) {
      if (index === 0) return;
      var stop = stops[waypoint.waypoint_index - 1];
      if (stop) ordered.push(stop);
    });
    return {
      stops: ordered.length === stops.length ? ordered : stops,
      miles: Math.round((data.trips[0].distance / 1609.344) * 10) / 10,
      minutes: Math.round(data.trips[0].duration / 60),
      geometry: data.trips[0].geometry
    };
  }

  async function driveFromStart(stop) {
    var url = "https://router.project-osrm.org/route/v1/driving/" + START.lng + "," + START.lat + ";" + stop.lng + "," + stop.lat + "?overview=false";
    var res = await fetch(url);
    if (!res.ok) return haversineMiles(START, stop);
    var data = await res.json();
    if (!data || !data.routes || !data.routes[0]) return haversineMiles(START, stop);
    return Math.round((data.routes[0].distance / 1609.344) * 10) / 10;
  }

  function ensureMap() {
    var el = $("#routeMap");
    if (!el || !window.L) return;
    if (state.map && state.mapEl === el) {
      state.map.invalidateSize();
      return;
    }
    if (state.map) {
      try { state.map.remove(); } catch (err) { /* the old map node was replaced */ }
      state.map = null;
      state.layer = null;
    }
    state.mapEl = el;
    state.map = window.L.map(el).setView([START.lat, START.lng], 9);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap"
    }).addTo(state.map);
    state.layer = window.L.layerGroup().addTo(state.map);
  }

  function draw(geometry) {
    ensureMap();
    if (!state.layer) return;
    state.layer.clearLayers();
    window.L.marker([START.lat, START.lng]).addTo(state.layer).bindPopup("Start: River Falls, WI");
    state.stops.forEach(function (stop, index) {
      if (stop.lat == null) return;
      window.L.marker([stop.lat, stop.lng]).addTo(state.layer).bindPopup((index + 1) + ". " + stop.company_name);
    });
    if (geometry) window.L.geoJSON(geometry, { style: { color: "#1f8a12", weight: 4 } }).addTo(state.layer);
    var bounds = [[START.lat, START.lng]];
    state.stops.forEach(function (stop) { if (stop.lat != null) bounds.push([stop.lat, stop.lng]); });
    if (bounds.length > 1 && state.map) state.map.fitBounds(bounds, { padding: [24, 24] });
  }

  function stopRows() {
    if (!state.stops.length) return "<p class='log'>Pick a customer or prospect with an address.</p>";
    return "<ol class='route-stops'>" + state.stops.map(function (stop, index) {
      return "<li><b>" + esc(stop.company_name) + "</b><div class='log'>" + esc(stop.address) + "</div>" +
        "<div class='" + (stop.zone === "carrier" ? "route-carrier" : "route-truck") + "'>" + esc(zoneLabel(stop.zone)) +
        (stop.miles_from_start == null ? "" : " · " + esc(stop.miles_from_start) + " mi from River Falls") + "</div>" +
        "<button type='button' class='linkbtn' data-route-remove='" + index + "'>Remove</button></li>";
    }).join("") + "</ol>";
  }

  function savedRows() {
    if (!state.saved.length) return "<p class='log'>No saved routes yet.</p>";
    return state.saved.map(function (route) {
      return "<button type='button' class='ghost' data-route-open='" + route.id + "'>" + esc(route.name) + "</button> ";
    }).join("");
  }

  function captureForm() {
    var pick = $("#routePick");
    var search = $("#routeSearch");
    var name = $("#routeName");
    if (pick) state.pickId = pick.value;
    if (search) state.search = search.value;
    if (name && name.value) state.name = name.value;
  }

  function pickedCompany() {
    return state.companies.filter(function (row) { return String(row.id) === String(state.pickId); })[0] || null;
  }

  function costHtml() {
    if (!state.cost) return "<p class='log' id='routeCost'>Add a stop to calculate trip cost for the box truck.</p>";
    var cost = state.cost;
    return "<div id='routeCost'><p><b>" + esc(money(cost.tripTotal)) + "</b> trip cost · " + esc(money(cost.costPerMi)) + " per mile</p>" +
      "<p class='log'>Fuel " + esc(money(cost.fuelCost)) + " · Driver " + esc(money(cost.driverTrip)) + " (" + esc(cost.hours) + " hr at $" + COST.driverRate + "/hr) · Maintenance and tires " + esc(money(cost.maintCost)) + " · Fixed cost " + esc(money(cost.fixedPerTrip)) + ".</p>" +
      "<p class='log'>Box truck " + COST.truckL + " × " + COST.truckW + " × " + COST.truckH + " in, " + COST.payload.toLocaleString("en-US") + " lb payload. Fuel $" + COST.fuelGal.toFixed(2) + "/gal, " + COST.mpg + " mpg. Miles include the return to River Falls.</p></div>";
  }

  function render() {
    var view = $("#view");
    if (!view) return;
    captureForm();
    var choices = state.companies.map(function (company) {
      var address = companyAddress(company, state.shipTos);
      if (!address) return "";
      var kind = company.kind === "prospect" || company.list === "potential" ? "Prospect" : "Customer";
      var selected = String(company.id) === String(state.pickId) ? " selected" : "";
      return "<option value='" + company.id + "'" + selected + ">" + esc(company.name) + " · " + kind + "</option>";
    }).join("");
    var picked = pickedCompany();
    var pickedAddress = picked ? companyAddress(picked, state.shipTos) : "";
    state.pickedAddress = pickedAddress;
    view.innerHTML = "<div class='sect' id='routePlanner'><h2>Route planner</h2>" +
      "<p class='lead'>Pick customers and prospects from the CRM. The route starts in River Falls, WI. Stops within 35 driving miles are own-truck. Farther stops are outside-carrier. Trip cost uses the box truck model.</p>" +
      "<div class='bar'><input id='routeSearch' placeholder='Find a company' value='" + esc(state.search) + "'><select id='routePick'><option value=''>Choose a company</option>" + choices + "</select>" +
      "<button type='button' class='primary' id='routeAdd'>Add stop</button>" +
      "<button type='button' class='ghost' id='routeOptimize'>Optimize from River Falls</button></div>" +
      "<p class='log' id='routeAddress'>" + esc(pickedAddress ? ("Address: " + pickedAddress) : "Choose a company to use its CRM address.") + "</p>" +
      "<p class='log' id='routeNote'>" + esc(state.note) + "</p>" +
      "<div class='route-layout'><div><div id='routeMap' class='route-map' aria-label='Route map'></div></div>" +
      "<div><h3>Stops</h3>" + stopRows() +
      "<p><b>" + esc(state.totalMiles == null ? "—" : state.totalMiles) + "</b> miles · <b>" + esc(state.totalMinutes == null ? "—" : state.totalMinutes) + "</b> min drive, including the return to River Falls.</p>" +
      costHtml() +
      "<div class='fields'><div class='f wide'><label>Route name</label><input id='routeName' value='" + esc(state.name) + "'></div></div>" +
      "<p><button type='button' class='primary' id='routeSave'>Save route</button> <button type='button' class='ghost' id='routePrint'>Print</button> <button type='button' class='ghost' id='routeShare'>Copy route</button></p>" +
      "<h3>Saved routes</h3><div id='routeSaved'>" + savedRows() + "</div></div></div></div>";
    bind();
    draw(state.geometry);
  }

  function bind() {
    var search = $("#routeSearch");
    var pick = $("#routePick");
    function filterChoices() {
      var q = search.value.trim().toLowerCase();
      state.search = search.value;
      Array.prototype.forEach.call(pick.options, function (option) {
        if (!option.value) return;
        option.hidden = q && option.textContent.toLowerCase().indexOf(q) < 0;
      });
    }
    if (search && pick) {
      search.addEventListener("input", filterChoices);
      filterChoices();
      pick.addEventListener("change", function () {
        state.pickId = pick.value;
        var company = pickedCompany();
        var address = company ? companyAddress(company, state.shipTos) : "";
        state.pickedAddress = address;
        var line = $("#routeAddress");
        if (line) line.textContent = address ? ("Address: " + address) : (company ? company.name + " has no usable address." : "Choose a company to use its CRM address.");
      });
    }
    var add = $("#routeAdd");
    if (add) add.addEventListener("click", addStop);
    var optimize = $("#routeOptimize");
    if (optimize) optimize.addEventListener("click", optimizeRoute);
    var save = $("#routeSave");
    if (save) save.addEventListener("click", saveRoute);
    var printBtn = $("#routePrint");
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
    var share = $("#routeShare");
    if (share) share.addEventListener("click", shareRoute);
    document.querySelectorAll("[data-route-remove]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.stops.splice(+button.getAttribute("data-route-remove"), 1);
        state.geometry = null;
        refreshTotals().then(render);
      });
    });
    document.querySelectorAll("[data-route-open]").forEach(function (button) {
      button.addEventListener("click", function () { openRoute(+button.getAttribute("data-route-open")); });
    });
  }

  async function refreshTotals() {
    if (!state.stops.length) {
      state.totalMiles = null;
      state.totalMinutes = null;
      state.cost = null;
      state.geometry = null;
      return;
    }
    try {
      var route = await osrmRoute(state.stops);
      state.totalMiles = route.miles;
      state.totalMinutes = route.minutes;
      state.geometry = route.geometry;
    } catch (err) {
      state.totalMiles = routeMiles(state.stops, START);
      state.totalMinutes = Math.round(state.totalMiles / 40 * 60);
      state.geometry = null;
      state.note = state.note || "Road routing did not answer, so miles are straight-line.";
    }
    state.cost = tripCost(state.totalMiles, state.totalMinutes);
  }

  async function addStop() {
    captureForm();
    var company = pickedCompany();
    if (!company) { state.note = "Choose a company first."; render(); return; }
    var address = companyAddress(company, state.shipTos);
    if (!address) { state.note = company.name + " has no usable address."; render(); return; }
    state.note = "Looking up " + company.name + "…";
    render();
    try {
      var point = await geocode(address);
      if (!point) { state.note = "No map point for " + address + "."; render(); return; }
      var miles = await driveFromStart(point);
      state.stops.push({
        company_id: company.id,
        company_name: company.name,
        address: address,
        lat: point.lat,
        lng: point.lng,
        miles_from_start: miles,
        zone: zoneFor(miles)
      });
      state.pickId = "";
      state.note = point.approximate ? (company.name + " was placed at the city because the street address did not match.") : "";
      await refreshTotals();
    } catch (err) {
      state.note = "Could not place that address on the map.";
    }
    render();
  }

  async function optimizeRoute() {
    if (state.stops.length < 1) { state.note = "Add a stop first."; render(); return; }
    state.note = "Optimizing the stop order…";
    render();
    try {
      var trip = await osrmTrip(state.stops);
      state.stops = trip.stops;
      state.totalMiles = trip.miles;
      state.totalMinutes = trip.minutes;
      state.geometry = trip.geometry;
      state.note = "";
    } catch (err) {
      state.stops = nearestOrder(state.stops, START);
      state.totalMiles = routeMiles(state.stops, START);
      state.totalMinutes = Math.round(state.totalMiles / 40 * 60);
      state.geometry = null;
      state.note = "Road routing did not answer, so the order uses straight-line miles.";
    }
    state.cost = tripCost(state.totalMiles, state.totalMinutes);
    render();
  }

  async function saveRoute() {
    var nameEl = $("#routeName");
    var name = nameEl ? nameEl.value.trim() : "";
    if (!name) { state.note = "Name the route before saving."; render(); return; }
    if (!state.stops.length) { state.note = "Add a stop before saving."; render(); return; }
    if (!state.db) { state.note = "Sign in to save a route."; render(); return; }
    var row = {
      name: name,
      route_date: new Date().toISOString().slice(0, 10),
      start_label: START.label,
      start_lat: START.lat,
      start_lng: START.lng,
      total_miles: state.totalMiles == null ? null : state.totalMiles,
      total_minutes: state.totalMinutes == null ? null : state.totalMinutes,
      updated_at: new Date().toISOString()
    };
    var saved;
    if (state.routeId) saved = await state.db.from("crm_routes").update(row).eq("id", state.routeId).select("id").single();
    else saved = await state.db.from("crm_routes").insert(row).select("id").single();
    if (saved.error) { state.note = "Could not save the route. " + (saved.error.message || ""); render(); return; }
    state.routeId = saved.data.id;
    await state.db.from("crm_route_stops").delete().eq("route_id", state.routeId);
    var stops = state.stops.map(function (stop, index) {
      return {
        route_id: state.routeId,
        position: index + 1,
        company_id: stop.company_id,
        company_name: stop.company_name,
        address: stop.address,
        lat: stop.lat,
        lng: stop.lng,
        miles_from_start: stop.miles_from_start,
        zone: stop.zone || null
      };
    });
    var stopSave = await state.db.from("crm_route_stops").insert(stops);
    if (stopSave.error) { state.note = "The route saved, but the stops did not. " + (stopSave.error.message || ""); render(); return; }
    state.name = name;
    state.note = "Route saved.";
    await loadSaved();
    render();
  }

  async function openRoute(id) {
    var route = await state.db.from("crm_routes").select("*").eq("id", id).maybeSingle();
    var stops = await state.db.from("crm_route_stops").select("*").eq("route_id", id).order("position");
    if (route.error || !route.data) { state.note = "That route did not load."; render(); return; }
    state.routeId = route.data.id;
    state.name = route.data.name;
    state.totalMiles = route.data.total_miles;
    state.totalMinutes = route.data.total_minutes;
    state.stops = stops.data || [];
    state.geometry = null;
    state.note = "";
    state.cost = state.totalMiles == null ? null : tripCost(state.totalMiles, state.totalMinutes);
    render();
  }

  async function shareRoute() {
    var text = summaryText({
      name: ($("#routeName") && $("#routeName").value) || state.name || "Route",
      start_label: START.label,
      total_miles: state.totalMiles,
      total_minutes: state.totalMinutes,
      stops: state.stops
    });
    var link = location.origin + location.pathname + "?view=routes" + (state.routeId ? "&route=" + state.routeId : "");
    try {
      await navigator.clipboard.writeText(text + "\n" + link);
      state.note = "Route copied.";
    } catch (err) {
      state.note = text;
    }
    render();
  }

  async function loadSaved() {
    if (!state.db) return;
    var res = await state.db.from("crm_routes").select("id,name,route_date").order("updated_at", { ascending: false }).limit(30);
    state.saved = res.error ? [] : (res.data || []);
  }

  async function show(db, companies, shipTos) {
    state.db = db;
    state.companies = companies || [];
    state.shipTos = shipTos || [];
    render();
    await loadSaved();
    var asked = new URLSearchParams(location.search).get("route");
    render();
    if (asked) await openRoute(+asked);
  }

  return {
    START: START,
    ZONE_MILES: ZONE_MILES,
    usableAddress: usableAddress,
    cleanAddress: cleanAddress,
    geocodeQueries: geocodeQueries,
    companyAddress: companyAddress,
    tripCost: tripCost,
    haversineMiles: haversineMiles,
    zoneFor: zoneFor,
    nearestOrder: nearestOrder,
    routeMiles: routeMiles,
    summaryText: summaryText,
    show: show
  };
});
