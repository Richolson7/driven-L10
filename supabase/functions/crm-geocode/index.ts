// Street geocode for the signed-in CRM route planner.
// The Census geocoder has no browser CORS headers, so this function calls it.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST an address." }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  let address = "";
  try {
    const body = await req.json();
    address = String(body && body.address || "").trim();
  } catch (_err) {
    address = "";
  }
  if (address.length < 8 || address.length > 240) {
    return new Response(JSON.stringify({ error: "Address is missing." }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  const censusUrl = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=" + encodeURIComponent(address);
  const censusRes = await fetch(censusUrl);
  if (censusRes.ok) {
    const data = await censusRes.json();
    const match = data && data.result && data.result.addressMatches && data.result.addressMatches[0];
    if (match && match.coordinates) {
      return new Response(JSON.stringify({
        lat: Number(match.coordinates.y),
        lng: Number(match.coordinates.x),
        label: match.matchedAddress || address,
        approximate: false,
      }), { headers: { ...cors, "Content-Type": "application/json" } });
    }
  }
  const osmUrl = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=" + encodeURIComponent(address);
  const osmRes = await fetch(osmUrl, { headers: { Accept: "application/json", "User-Agent": "DrivenCRM-route-planner/1.0" } });
  if (osmRes.ok) {
    const rows = await osmRes.json();
    if (rows && rows[0]) {
      return new Response(JSON.stringify({
        lat: Number(rows[0].lat),
        lng: Number(rows[0].lon),
        label: rows[0].display_name || address,
        approximate: false,
      }), { headers: { ...cors, "Content-Type": "application/json" } });
    }
  }
  return new Response(JSON.stringify({ error: "No map point." }), {
    status: 404,
    headers: { ...cors, "Content-Type": "application/json" },
  });
});
