// Travelur API: one function, several routes under /api/*
// Secrets: SERPAPI_KEY (required), APP_PASSCODE (optional household passcode)
import { getStore } from "@netlify/blobs";
import { nearbyAirports } from "../lib/airports.mjs";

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
  try { await store.setJSON(key, data, { metadata: { exp: Date.now() + ttlMs } }); } catch {}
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

async function flights(url) {
  const from = (url.searchParams.get("from") || "RDU").toUpperCase();
  const to = (url.searchParams.get("to") || "").toUpperCase();
  const out = url.searchParams.get("out");
  const ret = url.searchParams.get("ret");
  if (!isCode(from) || !isCode(to)) return json({ error: "Pick a destination airport (3-letter code like BOS)." }, 400);
  if (!isDate(out) || (ret && !isDate(ret))) return json({ error: "Pick your travel dates." }, 400);
  const key = `flights:${from}:${to}:${out}:${ret || "oneway"}`;
  const data = await cached(key, 12 * HOUR, async () => {
    const params = {
      engine: "google_flights",
      departure_id: from,
      arrival_id: to,
      outbound_date: out,
      type: ret ? "1" : "2",
      adults: "2",
      travel_class: "1",
      stops: "2", // nonstop or 1 stop at most
    };
    if (ret) params.return_date = ret;
    const d = await serp(params);
    const all = [...(d.best_flights || []), ...(d.other_flights || [])].map(slimFlight).filter((f) => f.price != null && f.stops <= 1);
    all.sort((a, b) => a.stops - b.stops || a.price - b.price);
    return {
      results: all,
      insights: d.price_insights
        ? { lowest: d.price_insights.lowest_price, level: d.price_insights.price_level, range: d.price_insights.typical_price_range }
        : null,
      googleUrl: d.search_metadata?.google_flights_url || null,
      fetchedAt: Date.now(),
    };
  });
  return json(data);
}

async function hotels(url) {
  const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
  const inD = url.searchParams.get("in");
  const outD = url.searchParams.get("out");
  if (!q) return json({ error: "Type where you're staying." }, 400);
  if (!isDate(inD) || !isDate(outD)) return json({ error: "Pick check-in and check-out dates." }, 400);
  const key = `hotels:${q.toLowerCase()}:${inD}:${outD}`;
  const data = await cached(key, 12 * HOUR, async () => {
    const d = await serp({
      engine: "google_hotels",
      q,
      check_in_date: inD,
      check_out_date: outD,
      adults: "2",
      sort_by: "3", // lowest price
    });
    const results = (d.properties || [])
      .map((p) => ({
        name: p.name,
        type: p.type || null,
        nightly: p.rate_per_night?.extracted_lowest ?? null,
        total: p.total_rate?.extracted_lowest ?? null,
        rating: p.overall_rating ?? null,
        reviews: p.reviews ?? null,
        stars: p.extracted_hotel_class ?? null,
        link: p.link || null,
        amenities: p.amenities || [],
        accessible: (p.amenities || []).some((a) => /accessib|wheelchair/i.test(a)),
      }))
      .filter((p) => p.nightly != null || p.total != null);
    results.sort((a, b) => (a.total ?? a.nightly * 99) - (b.total ?? b.nightly * 99));
    return { results, googleUrl: d.search_metadata?.google_hotels_url || null, fetchedAt: Date.now() };
  });
  return json(data);
}

async function geocode(place) {
  const r = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(place)}`,
    { headers: { "user-agent": UA } }
  );
  const a = await r.json();
  if (!a[0]) throw Object.assign(new Error(`Couldn't find "${place}" on the map.`), { code: 404 });
  return { lat: +a[0].lat, lon: +a[0].lon, name: a[0].display_name };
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
    if (route === "data") return await household(req);
    if (route === "usage") return await usage();
    return json({ error: "Not found" }, 404);
  } catch (e) {
    return json({ error: e.message || "Something went wrong.", quota: !!e.quota }, e.code || 500);
  }
};

export const config = { path: "/api/*" };
