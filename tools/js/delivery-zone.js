/* Public 35-mile radius from River Falls, WI. Same start point as the CRM
   route planner. Straight-line radius, not a paid map key. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.DeliveryZone = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var START = { label: "River Falls, WI", lat: 44.8614, lng: -92.6238 };
  var ZONE_MILES = 35;

  function haversineMiles(a, b) {
    var toRad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toRad;
    var dLng = (b.lng - a.lng) * toRad;
    var lat1 = a.lat * toRad;
    var lat2 = b.lat * toRad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function checkPoint(lat, lng) {
    var miles = haversineMiles(START, { lat: Number(lat), lng: Number(lng) });
    var inside = miles <= ZONE_MILES + 1e-9;
    return {
      miles: miles,
      inside: inside,
      message: inside ? "inside our truck zone" : "outside the zone, contact us for delivery options"
    };
  }

  return { START: START, ZONE_MILES: ZONE_MILES, haversineMiles: haversineMiles, checkPoint: checkPoint };
});
