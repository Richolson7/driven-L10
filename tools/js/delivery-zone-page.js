(function () {
  var Z = window.DeliveryZone;
  var map = L.map("map").setView([Z.START.lat, Z.START.lng], 9);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);
  L.circle([Z.START.lat, Z.START.lng], {
    radius: Z.ZONE_MILES * 1609.344,
    color: "#39FF14",
    fillColor: "#39FF14",
    fillOpacity: 0.12,
    weight: 2
  }).addTo(map);
  L.marker([Z.START.lat, Z.START.lng]).addTo(map).bindPopup("Driven Solutions · River Falls, WI");
  var pin = null;
  var cache = {};
  try { cache = JSON.parse(sessionStorage.getItem("driven-zone-cache") || "{}"); } catch (e) { cache = {}; }

  function show(lat, lng, label) {
    var result = Z.checkPoint(lat, lng);
    document.getElementById("zoneResult").innerHTML = "<strong>" + result.message + "</strong> · about " + result.miles.toFixed(1) + " miles from River Falls.";
    if (pin) map.removeLayer(pin);
    pin = L.marker([lat, lng]).addTo(map).bindPopup(label || "Checked location").openPopup();
    map.setView([lat, lng], 9);
  }

  async function geocode(q) {
    if (cache[q]) return cache[q];
    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=" + encodeURIComponent(q);
    if (/^\d{5}(-\d{4})?$/.test(q)) {
      url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&postalcode=" + encodeURIComponent(q.slice(0, 5));
    }
    var res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("lookup");
    var data = await res.json();
    if (!data || !data[0]) throw new Error("none");
    var hit = { lat: +data[0].lat, lng: +data[0].lon, label: data[0].display_name };
    cache[q] = hit;
    try { sessionStorage.setItem("driven-zone-cache", JSON.stringify(cache)); } catch (e) {}
    return hit;
  }

  document.getElementById("checkBtn").onclick = async function () {
    var q = document.getElementById("query").value.trim();
    var status = document.getElementById("zoneStatus");
    document.getElementById("zoneResult").textContent = "";
    if (!q) { status.textContent = "Enter an address or ZIP."; return; }
    status.textContent = "Checking…";
    try {
      var hit = await geocode(q);
      status.textContent = "";
      show(hit.lat, hit.lng, hit.label);
    } catch (e) {
      status.textContent = "Could not find that address or ZIP. Try a nearby town or a 5-digit ZIP.";
    }
  };
})();
