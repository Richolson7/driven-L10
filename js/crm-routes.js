/* CRM route planner. Picks companies, plots them, and saves a route.
   Map tiles are OpenStreetMap. Drive order uses OSRM when it answers. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CRMRoutes = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var START = { label: "River Falls, WI", lat: 44.8614, lng: -92.6238 };
  var ZONE_MILES = 35;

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
    map: null,
    layer: null
  };

  function $(sel) { return document.querySelector(sel); }

  async function geocode(address) {
    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(address);
    var res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("Address lookup failed");
    var rows = await res.json();
    if (!rows || !rows.length) return null;
    return { lat: +rows[0].lat, lng: +rows[0].lon };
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
    if (state.map) {
      state.map.invalidateSize();
      return;
    }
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

  function render() {
    var view = $("#view");
    if (!view) return;
    var choices = state.companies.map(function (company) {
      var address = companyAddress(company, state.shipTos);
      if (!address) return "";
      var kind = company.kind === "prospect" || company.list === "potential" ? "Prospect" : "Customer";
      return "<option value='" + company.id + "'>" + esc(company.name) + " · " + kind + "</option>";
    }).join("");
    view.innerHTML = "<div class='sect' id='routePlanner'><h2>Route planner</h2>" +
      "<p class='lead'>Pick customers and prospects from the CRM. The route starts in River Falls, WI. Stops within 35 driving miles are own-truck. Farther stops are outside-carrier.</p>" +
      "<div class='bar'><input id='routeSearch' placeholder='Find a company'><select id='routePick'><option value=''>Choose a company</option>" + choices + "</select>" +
      "<button type='button' class='primary' id='routeAdd'>Add stop</button>" +
      "<button type='button' class='ghost' id='routeOptimize'>Optimize from River Falls</button></div>" +
      "<p class='log' id='routeNote'>" + esc(state.note) + "</p>" +
      "<div class='route-layout'><div><div id='routeMap' class='route-map' aria-label='Route map'></div></div>" +
      "<div><h3>Stops</h3>" + stopRows() +
      "<p><b>" + esc(state.totalMiles == null ? "—" : state.totalMiles) + "</b> miles · <b>" + esc(state.totalMinutes == null ? "—" : state.totalMinutes) + "</b> min drive, including the return to River Falls.</p>" +
      "<div class='fields'><div class='f wide'><label>Route name</label><input id='routeName' value='" + esc(state.name) + "'></div></div>" +
      "<p><button type='button' class='primary' id='routeSave'>Save route</button> <button type='button' class='ghost' id='routePrint'>Print</button> <button type='button' class='ghost' id='routeShare'>Copy route</button></p>" +
      "<h3>Saved routes</h3><div id='routeSaved'>" + savedRows() + "</div></div></div></div>";
    bind();
    draw(state.geometry);
  }

  function bind() {
    var search = $("#routeSearch");
    var pick = $("#routePick");
    if (search && pick) {
      search.addEventListener("input", function () {
        var q = search.value.trim().toLowerCase();
        Array.prototype.forEach.call(pick.options, function (option) {
          if (!option.value) return;
          option.hidden = q && option.textContent.toLowerCase().indexOf(q) < 0;
        });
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
        render();
      });
    });
    document.querySelectorAll("[data-route-open]").forEach(function (button) {
      button.addEventListener("click", function () { openRoute(+button.getAttribute("data-route-open")); });
    });
  }

  async function addStop() {
    var pick = $("#routePick");
    var id = pick && pick.value;
    var company = state.companies.filter(function (row) { return String(row.id) === String(id); })[0];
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
      state.note = "";
      state.geometry = null;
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
    await loadSaved();
    var asked = new URLSearchParams(location.search).get("route");
    render();
    if (asked) await openRoute(+asked);
  }

  return {
    START: START,
    ZONE_MILES: ZONE_MILES,
    usableAddress: usableAddress,
    companyAddress: companyAddress,
    haversineMiles: haversineMiles,
    zoneFor: zoneFor,
    nearestOrder: nearestOrder,
    routeMiles: routeMiles,
    summaryText: summaryText,
    show: show
  };
});
