// Travelur API: one function, several routes under /api/*
// Secrets: SERPAPI_KEY (required), APP_PASSCODE (optional household passcode)
import { getStore } from "@netlify/blobs";
import { nearbyAirports, milesBetween } from "../lib/airports.mjs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const HOUR = 3600_000;
const UA = "Travelur/1.0 (personal trip planner)";

async function cached(key, ttlMs, fn) {
  const store = getStore("cache");
  try {
    const hit = await store.getWithMetadata(key, { type: "json" });
    if (hit && hit.metadata && hit.metadata.exp > Date.now()) return { ...hit.data, _cached: true };
  } catch {}
  const data = await fn();
  const ttl = typeof ttlMs === "function" ? ttlMs(data) : ttlMs;
  try { await store.setJSON(key, data, { metadata: { exp: Date.now() + ttl } }); } catch {}
  return data;
}

async function searchesLeft(key) {
  const r = await fetch(`https://serpapi.com/account.json?api_key=${encodeURIComponent(key)}`);
  if (!r.ok) return null;
  const a = await r.json();
  return typeof a.total_searches_left === "number" ? a.total_searches_left : a.plan_searches_left ?? null;
}

async function serp(params) {
  const key = Netlify.env.get("SERPAPI_KEY");
  if (!key) throw Object.assign(new Error("Search key is missing on the server."), { code: 500 });
  const left = await searchesLeft(key).catch(() => null);
  if (left !== null && left <= 10) {
    throw Object.assign(new Error("Live searches are used up for this month. Use the booking buttons instead."), { code: 429, quota: true });
  }
  const qs = new URLSearchParams({ ...params, api_key: key, hl: "en", gl: "us", currency: "USD" });
  const r = await fetch(`https://serpapi.com/search.json?${qs}`);
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) {
    throw Object.assign(new Error(data.error || `Search failed (${r.status})`), { code: 502 });
  }
  return data;
}

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const isCode = (s) => /^[A-Z]{3}(,[A-Z]{3})*$/.test(s || "");

function slimFlight(f) {
  return {
    price: f.price ?? null,
    minutes: f.total_duration ?? null,
    stops: Math.max(0, (f.flights?.length || 1) - 1),
    airlines: [...new Set((f.flights || []).map((s) => s.airline))],
    logo: f.airline_logo || f.flights?.[0]?.airline_logo || null,
    legs: (f.flights || []).map((s) => ({
      airline: s.airline,
      number: s.flight_number,
      from: s.departure_airport?.id,
      fromTime: s.departure_airport?.time,
      to: s.arrival_airport?.id,
      toTime: s.arrival_airport?.time,
      minutes: s.duration,
      legroom: s.legroom || null,
      plane: s.airplane || null,
      extensions: s.extensions || [],
    })),
    layovers: (f.layovers || []).map((l) => ({ id: l.id, name: l.name, minutes: l.duration })),
    extensions: f.extensions || [],
  };
}

// Google Flights sometimes answers "no results" for a valid search. Treat that as empty, not as an error.
async function flightSearch(params) {
  try { return await serp(params); }
  catch (e) { if (/returned any results/i.test(e.message)) return null; throw e; }
}
const flightList = (d) => [...(d?.best_flights || []), ...(d?.other_flights || [])].map(slimFlight).filter((f) => f.price != null && f.stops <= 1);

async function flights(url) {
  const from = (url.searchParams.get("from") || "RDU").toUpperCase();
  const to = (url.searchParams.get("to") || "").toUpperCase();
  const out = url.searchParams.get("out");
  const ret = url.searchParams.get("ret");
  if (!isCode(from) || !isCode(to)) return json({ error: "Pick a destination airport (3-letter code like BOS)." }, 400);
  if (!isDate(out) || (ret && !isDate(ret))) return json({ error: "Pick your travel dates." }, 400);
  const key = `flights2:${from}:${to}:${out}:${ret || "oneway"}`;
  // Keep good results 12 hours; remember an empty answer only 1 hour so we can try again soon.
  const data = await cached(key, (d) => (d.results.length ? 12 * HOUR : HOUR), async () => {
    const base = { engine: "google_flights", departure_id: from, arrival_id: to, outbound_date: out, type: ret ? "1" : "2", adults: "2", travel_class: "1" };
    if (ret) base.return_date = ret;
    // 1) nonstop or 1 stop, all airports at once
    let d = await flightSearch({ ...base, stops: "2" });
    let all = flightList(d);
    // 2) no stop filter (we still drop 2+ stops ourselves)
    if (!all.length) { d = await flightSearch(base); all = flightList(d); }
    // 3) each airport on its own
    if (!all.length && to.includes(",")) {
      const each = await Promise.all(to.split(",").map((code) => flightSearch({ ...base, arrival_id: code }).catch(() => null)));
      all = each.flatMap(flightList);
      d = each.find(Boolean) || d;
    }
    all.sort((a, b) => a.stops - b.stops || a.price - b.price);
    return {
      results: all,
      insights: d?.price_insights
        ? { lowest: d.price_insights.lowest_price, level: d.price_insights.price_level, range: d.price_insights.typical_price_range }
        : null,
      googleUrl: d?.search_metadata?.google_flights_url || null,
      fetchedAt: Date.now(),
    };
  });
  return json(data);
}

async function hotels(url) {
  const sp = url.searchParams;
  const q = (sp.get("q") || "").trim().slice(0, 120);
  const inD = sp.get("in");
  const outD = sp.get("out");
  if (!q) return json({ error: "Type where you're staying." }, 400);
  if (!isDate(inD) || !isDate(outD)) return json({ error: "Pick check-in and check-out dates." }, 400);
  const minStars = Math.min(5, Math.max(0, parseInt(sp.get("stars") || "0", 10) || 0));
  const near = (sp.get("near") || "").trim().slice(0, 120); // the town, when q also has a hotel name
  const nightsN = Math.max(1, Math.round((Date.parse(outD) - Date.parse(inD)) / 864e5));
  // Optional search filters from the Find Hotels screen.
  const pick = (k, re) => { const v = (sp.get(k) || "").trim(); return re.test(v) ? v : ""; };
  const f = {
    sort: pick("sort", /^(3|8|13)$/) || "3",
    min: pick("min", /^\d{1,5}$/),
    max: pick("max", /^\d{1,5}$/),
    rating: pick("rating", /^(7|8|9)$/),
    cls: pick("cls", /^[2-5](,[2-5])*$/),
    free: sp.get("free") === "1" ? "1" : "",
    rentals: sp.get("rentals") === "1" ? "1" : "",
    page: (sp.get("page") || "").slice(0, 500),
  };
  const key = `hotels4:${q.toLowerCase()}:${near.toLowerCase()}:${inD}:${outD}:${minStars}:${Object.values(f).join("|")}`;
  const data = await cached(key, 12 * HOUR, async () => {
    // Star classes to ask Google for: the ones picked on screen, else the Settings minimum.
    const cls = f.cls ? f.cls : minStars ? [3, 4, 5].filter((n) => n >= minStars).join(",") : "";
    const params = { engine: "google_hotels", q, check_in_date: inD, check_out_date: outD, adults: "2", sort_by: f.sort };
    if (cls) params.hotel_class = cls;
    if (f.min) params.min_price = f.min;
    if (f.max) params.max_price = f.max;
    if (f.rating) params.rating = f.rating;
    if (f.free) params.free_cancellation = "true";
    if (f.rentals) params.vacation_rentals = "true";
    if (f.page) params.next_page_token = f.page;
    const d = await serp(params);
    const results = (d.properties || [])
      .map((p) => ({
        name: p.name,
        type: p.type || null,
        // Prices come from Google with taxes and fees already in them when Google lists them.
        // Travelur never adds tax itself, so tax can't be counted twice.
        ...hotelPrice(p, nightsN),
        rating: p.overall_rating ?? null,
        reviews: p.reviews ?? null,
        stars: p.extracted_hotel_class ?? null,
        link: p.link || null,
        img: p.images?.[0]?.thumbnail || null,
        deal: p.deal || null,
        freeCancel: !!(p.free_cancellation || (p.prices || []).some((x) => x.free_cancellation)),
        sources: (p.prices || []).slice(0, 3).map((x) => ({ name: x.source, nightly: x.rate_per_night?.extracted_lowest ?? null })).filter((x) => x.name),
        lat: p.gps_coordinates?.latitude ?? null,
        lon: p.gps_coordinates?.longitude ?? null,
        amenities: p.amenities || [],
        accessible: (p.amenities || []).some((a) => /accessib|wheelchair/i.test(a)),
      }))
      .filter((p) => p.nightly != null || p.total != null)
      .filter((p) => !minStars || !isBudget(p, minStars));
    if (f.sort === "3") results.sort((a, b) => (a.total ?? a.nightly * 99) - (b.total ?? b.nightly * 99));
    const here = await geocodeCached(near || q).catch(() => null);
    if (here) for (const h of results) if (h.lat != null) h.miles = Math.round(milesBetween(here, { lat: h.lat, lon: h.lon }) * 10) / 10;
    return { results, next: d.serpapi_pagination?.next_page_token || null, googleUrl: d.search_metadata?.google_hotels_url || null, fetchedAt: Date.now() };
  });
  return json(data);
}

// Pick one consistent price: with-tax total if Google has it, else with-tax nightly x nights, else the plain price.
function hotelPrice(p, n) {
  const tn = p.rate_per_night?.extracted_after_taxes_fees, tt = p.total_rate?.extracted_after_taxes_fees;
  if (tt != null) return { total: tt, nightly: tn ?? Math.round(tt / n), taxIncluded: true, beforeTax: p.total_rate?.extracted_before_taxes_fees ?? null };
  if (tn != null) return { total: tn * n, nightly: tn, taxIncluded: true, beforeTax: p.rate_per_night?.extracted_before_taxes_fees != null ? p.rate_per_night.extracted_before_taxes_fees * n : null };
  return { total: p.total_rate?.extracted_lowest ?? null, nightly: p.rate_per_night?.extracted_lowest ?? null, taxIncluded: false, beforeTax: null };
}
// Motels and budget chains we never want, even if Google rates them 3 stars.
const BUDGET = /\b(motel|econo ?lodge|super ?8|days inn|red roof|rodeway|knights inn|americas? best value|budget|travelodge|howard johnson|scottish inn|quality inn|suburban (extended|studios)|extended stay america|intown suites|ok inn|woodspring|studio 6|crossland|home ?towne studios)\b/i;
const isBudget = (h, minStars) => BUDGET.test(h.name || "") || /motel/i.test(h.type || "") || (h.stars != null && h.stars < minStars);

async function geocode(place) {
  const r = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(place)}`,
    { headers: { "user-agent": UA } }
  );
  const a = await r.json();
  if (!a[0]) throw Object.assign(new Error(`Couldn't find "${place}" on the map.`), { code: 404 });
  return { lat: +a[0].lat, lon: +a[0].lon, name: a[0].display_name };
}

const geocodeCached = (place) => cached(`geo:${place.toLowerCase()}`, 24 * 180 * HOUR, () => geocode(place));

// ---------- places to eat ----------
const CUISINES = [
  ["Mexican", /mexic|taqu|burrito|tex-mex|latin/i],
  ["Peruvian", /peru/i],
  ["Thai", /thai/i],
  ["Vietnamese", /vietnam|pho\b|banh/i],
  ["Indian", /india|nepal|tandoor/i],
  ["Mediterranean", /mediterr|greek|leban|middle east|falafel|turkish|persian|israeli/i],
];
const cuisineOf = (txt) => (CUISINES.find(([, re]) => re.test(txt)) || [null])[0];

async function overpassFavorites(here, favs) {
  if (!favs.length) return [];
  const words = favs.map((f) => f.replace(/[^a-z0-9 ']/gi, "").trim()).filter(Boolean);
  if (!words.length) return [];
  const re = `^(${words.join("|")})`;
  const q = `[out:json][timeout:20];nwr(around:32000,${here.lat},${here.lon})["amenity"~"restaurant|fast_food|cafe"]["name"~"${re}",i];out center 40;`;
  const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "user-agent": UA, "content-type": "application/x-www-form-urlencoded" } });
  if (!r.ok) return [];
  const d = await r.json().catch(() => ({}));
  return (d.elements || []).map((e) => {
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags || {};
    const addr = [t["addr:housenumber"], t["addr:street"], t["addr:city"]].filter(Boolean).join(" ");
    return { name: t.name, address: addr || null, lat, lon, miles: Math.round(milesBetween(here, { lat, lon }) * 10) / 10, fav: true };
  }).sort((a, b) => a.miles - b.miles);
}

function slimPlace(p, here) {
  const text = JSON.stringify([p.title, p.type, p.types, p.description, p.extensions, p.service_options]).toLowerCase();
  const lat = p.gps_coordinates?.latitude, lon = p.gps_coordinates?.longitude;
  return {
    name: p.title, type: p.type || null, cuisine: cuisineOf(`${p.title} ${p.type} ${(p.types || []).join(" ")}`),
    rating: p.rating ?? null, reviews: p.reviews ?? null, price: p.price || null, address: p.address || null,
    website: p.website || null, placeId: p.place_id || null, lat, lon,
    miles: lat != null ? Math.round(milesBetween(here, { lat, lon }) * 10) / 10 : null,
    vegan: /vegan|vegetarian|plant.based/.test(text), glutenFree: /gluten/.test(text),
  };
}

async function eats(url) {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
  if (q.length < 3) return json({ error: "Type a city and state." }, 400);
  const likes = (url.searchParams.get("likes") || "").slice(0, 200);
  const favs = (url.searchParams.get("favs") || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8);
  // One cuisine on its own, when the combined search didn't turn up any (for example "Indian").
  const only = (url.searchParams.get("only") || "").replace(/[^a-z \-']/gi, "").trim().slice(0, 40);
  if (only) {
    const data = await cached(`eats2:${q.toLowerCase()}:${only.toLowerCase()}`, 24 * 30 * HOUR, async () => {
      const here = await geocodeCached(q);
      const d = await serp({ engine: "google_maps", type: "search", q: `${only} restaurant`, ll: `@${here.lat},${here.lon},12z` }).catch(() => null);
      // Keep only places Google lists as that kind of restaurant (by type, not by name, so "Indian Valley Inn" stays out).
      const known = CUISINES.find(([n]) => n.toLowerCase() === only.toLowerCase());
      const re = known ? known[1] : new RegExp(only, "i");
      const places = (d?.local_results || [])
        .filter((p) => re.test(`${p.type || ""} ${(p.types || []).join(" ")}`))
        .map((p) => { const s = slimPlace(p, here); s.cuisine = known ? known[0] : only; return s; })
        .filter((s) => s.name && (s.miles == null || s.miles <= 25));
      return { place: here.name, places, favorites: [], fetchedAt: Date.now() };
    });
    return json(data);
  }
  const key = `eats:${q.toLowerCase()}:${likes.toLowerCase()}:${favs.join("|").toLowerCase()}`;
  const data = await cached(key, 24 * 30 * HOUR, async () => {
    const here = await geocodeCached(q);
    const ll = `@${here.lat},${here.lon},13z`;
    const [diet, cuis, fav] = await Promise.all([
      serp({ engine: "google_maps", type: "search", q: "vegan friendly gluten free restaurant", ll }).catch(() => null),
      likes ? serp({ engine: "google_maps", type: "search", q: `${likes.split(",").map((x) => x.trim()).filter(Boolean).join(" or ")} restaurant`, ll }).catch(() => null) : null,
      overpassFavorites(here, favs).catch(() => []),
    ]);
    const seen = new Set(), places = [];
    for (const p of [...(diet?.local_results || []), ...(cuis?.local_results || [])]) {
      const s = slimPlace(p, here);
      const k = (s.placeId || s.name || "").toLowerCase();
      if (!s.name || seen.has(k) || (s.miles != null && s.miles > 25)) continue;
      seen.add(k); places.push(s);
    }
    const favRe = favs.length ? new RegExp(`^(${favs.map((f) => f.replace(/[^a-z0-9 ']/gi, "")).join("|")})`, "i") : null;
    for (const p of places) p.fav = !!(favRe && favRe.test(p.name));
    return { place: here.name, places, favorites: fav, fetchedAt: Date.now() };
  });
  return json(data);
}

async function drive(url) {
  const from = (url.searchParams.get("from") || "Raleigh, NC").trim().slice(0, 120);
  const to = (url.searchParams.get("to") || "").trim().slice(0, 120);
  if (!to) return json({ error: "Type a destination." }, 400);
  const key = `drive:${from.toLowerCase()}:${to.toLowerCase()}`;
  const data = await cached(key, 24 * 30 * HOUR, async () => {
    const a = await geocode(from);
    const b = await geocode(to);
    const r = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`,
      { headers: { "user-agent": UA } }
    );
    const d = await r.json();
    const route = d.routes?.[0];
    if (!route) throw Object.assign(new Error("No driving route found."), { code: 404 });
    return { miles: route.distance / 1609.344, minutes: route.duration / 60, to: b.name, fetchedAt: Date.now() };
  });
  return json(data);
}

async function airports(url) {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
  if (q.length < 3) return json({ error: "Type a city and state." }, 400);
  const data = await cached(`airports:${q.toLowerCase()}`, 24 * 90 * HOUR, async () => {
    const g = await geocode(q);
    return { place: g.name, results: nearbyAirports(g), fetchedAt: Date.now() };
  });
  return json(data);
}

async function household(req) {
  const store = getStore({ name: "household", consistency: "strong" });
  if (req.method === "GET") {
    const d = await store.get("data", { type: "json" });
    return json(d || {});
  }
  if (req.method === "PUT") {
    const body = await req.text();
    if (body.length > 500_000) return json({ error: "Too much data." }, 413);
    let parsed;
    try { parsed = JSON.parse(body); } catch { return json({ error: "Bad data." }, 400); }
    parsed.savedAt = Date.now();
    await store.setJSON("data", parsed);
    return json({ ok: true, savedAt: parsed.savedAt });
  }
  return json({ error: "Method not allowed" }, 405);
}

async function usage() {
  const key = Netlify.env.get("SERPAPI_KEY");
  if (!key) return json({ left: null });
  const left = await searchesLeft(key).catch(() => null);
  return json({ left });
}

export default async (req) => {
  const url = new URL(req.url);
  const pass = Netlify.env.get("APP_PASSCODE");
  if (pass && req.headers.get("x-travelur-pass") !== pass) {
    return json({ error: "passcode", message: "Enter your household passcode in Settings." }, 401);
  }
  const route = url.pathname.replace(/^\/api\//, "").replace(/\/$/, "");
  try {
    if (route === "flights") return await flights(url);
    if (route === "hotels") return await hotels(url);
    if (route === "drive") return await drive(url);
    if (route === "airports") return await airports(url);
    if (route === "eats") return await eats(url);
    if (route === "data") return await household(req);
    if (route === "usage") return await usage();
    return json({ error: "Not found" }, 404);
  } catch (e) {
    return json({ error: e.message || "Something went wrong.", quota: !!e.quota }, e.code || 500);
  }
};

export const config = { path: "/api/*" };
