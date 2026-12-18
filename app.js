// Travelur app script (loaded by index.html)
{
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => (n == null || isNaN(n) ? "—" : "$" + Math.round(n).toLocaleString("en-US"));
const dur = (m) => (m == null ? "—" : `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`);
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const mdy = (s) => { const [y, m, d] = s.split("-"); return `${m}/${d}/${y}`; };
const nights = (a, b) => Math.max(1, Math.round((parseYmd(b) - parseYmd(a)) / 864e5));
const toMin = (t) => { const m = /(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
const niceTime = (t) => { const m = toMin(t); if (m == null) return ""; const h = Math.floor(m / 60), mm = pad(m % 60); return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`; };
const leaves = (f) => (f?.legs?.[0]?.fromTime || "").slice(11);
const AIRPORT_PLACES = { RDU: "Raleigh-Durham International Airport", PGV: "Pitt-Greenville Airport", CLT: "Charlotte Douglas International Airport", ORF: "Norfolk International Airport" };
const airportPlace = (code) => AIRPORT_PLACES[code] || `${code} airport`;
const niceDate = (s) => parseYmd(s).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

// ---------- city -> airport helper ----------
const CITIES = [
  ["Atlanta, GA","ATL"],["Austin, TX","AUS"],["Baltimore, MD","BWI"],["Boston, MA","BOS"],["Charleston, SC","CHS"],["Charlotte, NC","CLT"],["Chicago, IL","ORD,MDW"],["Cincinnati, OH","CVG"],["Cleveland, OH","CLE"],["Dallas, TX","DFW,DAL"],["Denver, CO","DEN"],["Detroit, MI","DTW"],["Fort Lauderdale, FL","FLL"],["Fort Myers, FL","RSW"],["Honolulu, HI","HNL"],["Houston, TX","IAH,HOU"],["Indianapolis, IN","IND"],["Jacksonville, FL","JAX"],["Kansas City, MO","MCI"],["Key West, FL","EYW"],["Las Vegas, NV","LAS"],["Los Angeles, CA","LAX"],["Louisville, KY","SDF"],["Memphis, TN","MEM"],["Miami, FL","MIA"],["Milwaukee, WI","MKE"],["Minneapolis, MN","MSP"],["Myrtle Beach, SC","MYR"],["Nashville, TN","BNA"],["New Orleans, LA","MSY"],["New York, NY","JFK,LGA,EWR"],["Newark, NJ","EWR"],["Orlando, FL","MCO"],["Philadelphia, PA","PHL"],["Phoenix, AZ","PHX"],["Pittsburgh, PA","PIT"],["Portland, ME","PWM"],["Portland, OR","PDX"],["Providence, RI","PVD"],["Richmond, VA","RIC"],["Salt Lake City, UT","SLC"],["San Antonio, TX","SAT"],["San Diego, CA","SAN"],["San Francisco, CA","SFO"],["San Juan, PR","SJU"],["Savannah, GA","SAV"],["Seattle, WA","SEA"],["St. Louis, MO","STL"],["Tampa, FL","TPA"],["Washington, DC","DCA,IAD"],["West Palm Beach, FL","PBI"],["Asheville, NC","AVL"],["Wilmington, NC","ILM"],["Charleston, WV","CRW"],["Norfolk, VA","ORF"],["Sarasota, FL","SRQ"],["Albuquerque, NM","ABQ"],["Anchorage, AK","ANC"],["Burlington, VT","BTV"],["Buffalo, NY","BUF"]
];
$("#cityList").innerHTML = CITIES.map(([c]) => `<option value="${esc(c)}">`).join("");
const codeFor = (txt) => {
  const t = (txt || "").trim().toLowerCase();
  if (/^[a-z]{3}(,[a-z]{3})*$/.test(t)) return t.toUpperCase();
  const hit = CITIES.find(([c]) => c.toLowerCase() === t) || CITIES.find(([c]) => c.toLowerCase().startsWith(t.split(",")[0]) && t.length > 2);
  return hit ? hit[1] : "";
};
const cityFor = (code) => (CITIES.find(([, c]) => c.split(",").includes(code)) || [code])[0];

// ---------- links ----------
const AIRLINES = { JetBlue: "https://www.jetblue.com", Delta: "https://www.delta.com", American: "https://www.aa.com", United: "https://www.united.com", Southwest: "https://www.southwest.com", Alaska: "https://www.alaskaair.com", Spirit: "https://www.spirit.com", Frontier: "https://www.flyfrontier.com", Allegiant: "https://www.allegiantair.com", Breeze: "https://www.flybreeze.com", "Sun Country": "https://www.suncountry.com", Avelo: "https://www.aveloair.com", Hawaiian: "https://www.hawaiianairlines.com" };
const airlineUrl = (name) => { const k = Object.keys(AIRLINES).find((a) => (name || "").includes(a)); return k ? AIRLINES[k] : null; };
const first = (codes) => codes.split(",")[0];
const L = {
  gFlights: (f, t, o, r) => `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${f} to ${first(t)} on ${o}${r ? " through " + r : " one way"} 2 adults nonstop`)}`,
  xFlights: (f, t, o, r) => `https://www.expedia.com/Flights-Search?trip=${r ? "roundtrip" : "oneway"}&leg1=${encodeURIComponent(`from:${f},to:${first(t)},departure:${mdy(o)}TANYT`)}${r ? `&leg2=${encodeURIComponent(`from:${first(t)},to:${f},departure:${mdy(r)}TANYT`)}` : ""}&passengers=adults:2&options=cabinclass:economy`,
  gHotels: (q, i, o) => `https://www.google.com/travel/search?q=${encodeURIComponent("hotels in " + q)}&checkin=${i}&checkout=${o}`,
  xHotels: (q, i, o) => `https://www.expedia.com/Hotel-Search?destination=${encodeURIComponent(q)}&startDate=${i}&endDate=${o}&adults=2`,
  kCars: (q, i, o) => `https://www.kayak.com/cars/${encodeURIComponent(q.split(",")[0].trim())}/${i}/${o}`,
  xCars: (q, i, o) => `https://www.expedia.com/carsearch?locn=${encodeURIComponent(q)}&date1=${encodeURIComponent(mdy(i))}&date2=${encodeURIComponent(mdy(o))}`,
  amtrak: () => "https://www.amtrak.com/home.html",
  gMaps: (a, b) => `https://www.google.com/maps/dir/${encodeURIComponent(a)}/${encodeURIComponent(b)}`,
};
const ext = (href, label, cls = "btn ghost small") => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

// ---------- household data ----------
const DEFAULT_NAMES = { travelur: "Travelur", farescout: "FareScout", stayfinder: "StayFinder", roadplanner: "RoadPlanner", accessally: "AccessAlly", creditkeeper: "CreditKeeper", pricewatch: "PriceWatch", tripvault: "TripVault" };
const NAME_ROLES = { travelur: "The whole app", farescout: "Flights", stayfinder: "Hotels", roadplanner: "Driving & rental cars", accessally: "Discounts & accessibility", creditkeeper: "Travel credits", pricewatch: "Price changes", tripvault: "Bookings & confirmations" };
const DEFAULTS = { settings: { homeAirport: "RDU", homeCity: "Greenville, NC", park: "auto", psfBefore: "10:00", earliest: "08:00", lotDaily: 10, ecoDaily: 14.5, psfPrice: 150, minStars: 3, likes: "Mexican, Peruvian, Thai, Vietnamese, Indian, Mediterranean", favs: "Chipotle, Tropical Smoothie, Cava, Alpaca", diet: "No gluten, no dairy, little or no meat", v: 2, mpg: 31, gas: 3.0, carDaily: 60, driveStop: 8, names: { ...DEFAULT_NAMES } }, trips: [], credits: [], points: [], checklist: {} };
let D = structuredClone(DEFAULTS);
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const merge = (x) => { const d = structuredClone(DEFAULTS); if (!x) return d; Object.assign(d, x); d.settings = { ...DEFAULTS.settings, ...(x.settings || {}) }; d.settings.names = { ...DEFAULT_NAMES, ...((x.settings || {}).names || {}) }; d.trips ||= []; d.credits ||= []; d.points ||= []; d.checklist ||= {};
  // One-time update: we live in Greenville and fly from RDU.
  if (!(x.settings || {}).v) { if (!x.settings?.homeCity || /^raleigh/i.test(x.settings.homeCity)) d.settings.homeCity = "Greenville, NC"; d.settings.v = 2; }
  return d; };

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const pass = ls.get("travelur-pass"); if (pass) headers["x-travelur-pass"] = pass;
  let r;
  try { r = await fetch(path, { ...opts, headers }); } catch { throw new Error("Can't reach the internet right now."); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.error === "passcode") throw new Error("Enter your household passcode in Settings.");
  if (!r.ok) { const e = new Error(j.error || "Something went wrong."); e.quota = j.quota; throw e; }
  return j;
}
let saveT;
function save() {
  ls.set("travelur-data", D);
  clearTimeout(saveT);
  saveT = setTimeout(() => api("/api/data", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(D) }).catch(() => toast("Saved on this phone. Will sync when online.")), 400);
}
async function load() {
  D = merge(ls.get("travelur-data"));
  try { const remote = await api("/api/data"); if (remote && remote.savedAt && (!D.savedAt || remote.savedAt >= D.savedAt)) { D = merge(remote); ls.set("travelur-data", D); } } catch {}
  applyNames();
}
function applyNames() { document.querySelectorAll("[data-name]").forEach((el) => (el.textContent = D.settings.names[el.dataset.name] || DEFAULT_NAMES[el.dataset.name])); }

function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.remove("hide"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.add("hide"), 3200); }
// Redraw part of the page without jumping: keep the scroll spot and the focused button.
function keepPlace(box, draw) {
  const y = window.scrollY, a = document.activeElement;
  let sel = null;
  if (a && box.contains(a)) {
    if (a.id) sel = "#" + CSS.escape(a.id);
    else for (const k of ["data-h", "data-f", "data-eat"]) if (a.hasAttribute(k)) { sel = `[${k}="${CSS.escape(a.getAttribute(k))}"]`; break; }
  }
  draw();
  const back = () => { if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); };
  back(); requestAnimationFrame(back);
  const el = sel && box.querySelector(sel);
  if (el) el.focus({ preventScroll: true });
}
const loading = (t) => `<div class="msg" role="status"><span class="spin" style="border-top-color:var(--sun);vertical-align:middle"></span> &nbsp;${esc(t)}</div>`;
const errBox = (e, extra = "") => `<div class="msg err" role="alert"><b>${esc(e.message)}</b>${extra}</div>`;

// ---------- routing ----------
const VIEWS = ["home", "compare", "flights", "hotels", "eats", "help", "trips", "settings"];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  document.querySelectorAll("[data-view]").forEach((el) => el.classList.toggle("hide", el.id !== "v-" + v));
  $("#backBtn").classList.toggle("hide", v === "home");
  if (v === "trips") renderTrips();
  if (v === "settings") fillSettings();
  if (v === "help") renderChecklist();
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
$("#backBtn").onclick = () => (location.hash = "home");

// default dates
const t0 = new Date(); const a = new Date(t0); a.setDate(a.getDate() + 21); const b = new Date(t0); b.setDate(b.getDate() + 25);
for (const [o, r] of [["#cOut", "#cRet"], ["#fOut", "#fRet"], ["#hIn", "#hOut"]]) { $(o).value = ymd(a); $(r).value = ymd(b); $(o).min = ymd(t0); $(r).min = ymd(t0); }
// ---------- destination -> nearby airports ----------
let apList = [], apTimer, apSeq = 0;
const cityCode = (txt) => { const t = (txt || "").trim().toLowerCase(); const hit = CITIES.find(([c]) => c.toLowerCase() === t); return hit ? hit[1] : ""; };
function renderApChips() {
  const box = $("#cApChips"), on = $("#cCode").value.toUpperCase().split(",").map((x) => x.trim()).filter(Boolean);
  box.innerHTML = apList.map((a) => `<button type="button" class="chip" data-ap="${esc(a.code)}" aria-pressed="${on.includes(a.code)}"><span>${on.includes(a.code) ? "✓" : "+"}</span><span><b>${esc(a.code)}</b> ${esc(a.city)}<br><small>about ${a.miles} mi away${a.large ? " · big airport, more flights" : ""}</small></span></button>`).join("");
  box.querySelectorAll("[data-ap]").forEach((b) => (b.onclick = () => {
    let cur = $("#cCode").value.toUpperCase().split(",").map((x) => x.trim()).filter(Boolean);
    if (!cur.includes(b.dataset.ap) && cur.length >= 3) { toast("Up to 3 airports. Uncheck one first."); return; }
    cur = cur.includes(b.dataset.ap) ? cur.filter((c) => c !== b.dataset.ap) : [...cur, b.dataset.ap];
    $("#cCode").value = cur.join(","); renderApChips();
  }));
  if (apList.length) $("#cApHint").textContent = "Checked airports are all searched, and the cheapest flight wins. Tap to add or remove, or type any airport code in the box (like PHL,EWR). Up to 3.";
}
async function lookupAirports(dest) {
  const seq = ++apSeq;
  $("#cApHint").textContent = `Finding airports near ${dest}…`;
  try {
    const d = await api(`/api/airports?q=${encodeURIComponent(dest)}`);
    if (seq !== apSeq) return;
    apList = d.results || [];
    $("#cCode").value = apList.filter((a) => a.pick).map((a) => a.code).join(",");
    renderApChips();
  } catch (err) {
    if (seq !== apSeq) return;
    apList = []; renderApChips();
    $("#cApHint").textContent = `Couldn't find "${dest}" on the map. Check the spelling, or type the airport code (like BOS).`;
  }
}
$("#cDest").addEventListener("input", (e) => {
  const v = e.target.value.trim();
  clearTimeout(apTimer); apSeq++;
  apList = []; $("#cApChips").innerHTML = "";
  $("#cCode").value = cityCode(v);
  if (/,\s*[a-z]{2}$/i.test(v)) apTimer = setTimeout(() => lookupAirports(v), 600);
  else $("#cApHint").textContent = v ? "Add the state, like \"Quakertown, PA\"." : "Type the city and state above and Travelur picks the closest, cheapest airports.";
});
$("#cDest").addEventListener("change", (e) => { const v = e.target.value.trim(); if (v.length > 2 && !apList.length) { clearTimeout(apTimer); lookupAirports(v); } });
$("#cCode").addEventListener("input", renderApChips);

// ---------- flights ----------
function flightCard(f, from, to, out, ret) {
  const legs = f.legs.map((l) => `${esc(l.from)} ${esc((l.fromTime || "").slice(11))} → ${esc(l.to)} ${esc((l.toTime || "").slice(11))}`).join(" · ");
  const air = f.airlines.join(" + ");
  const site = airlineUrl(air);
  const lay = f.layovers[0] ? ` · change in ${esc(f.layovers[0].id)} (${dur(f.layovers[0].minutes)})` : "";
  const basic = f.legs.some((l) => l.extensions.some((x) => /basic economy/i.test(x)));
  const early = toMin(leaves(f)) != null && toMin(leaves(f)) < toMin(D.settings.earliest);
  return `<article class="card">
    <div class="row"><div><b style="font-size:19px">${esc(air)}</b> &nbsp;<span class="tag ${f.stops ? "" : "ns"}">${f.stops ? "1 stop" : "Nonstop"}</span>${early ? ` <span class="tag est">Leaves before ${esc(niceTime(D.settings.earliest))}</span>` : ""}</div><div class="price">${money(f.price)}</div></div>
    <div class="sub">${legs}</div>
    <div class="sub">${dur(f.minutes)} outbound${lay}${basic ? ' · <span class="soon">May be basic economy: check seat selection</span>' : ""}</div>
    <div class="links">${ext(L.gFlights(from, to, out, ret), "Book on Google Flights", "btn small")}${ext(L.xFlights(from, to, out, ret), "Check Expedia")}${site ? ext(site, `${air.split(" +")[0]} site`) : ""}</div>
  </article>`;
}
$("#fOne").onchange = (e) => ($("#fRet").disabled = e.target.checked);
$("#fForm").onsubmit = async (e) => {
  e.preventDefault();
  const from = codeFor($("#fFrom").value) || $("#fFrom").value.toUpperCase();
  const to = codeFor($("#fTo").value);
  const out = $("#fOut").value, ret = $("#fOne").checked ? "" : $("#fRet").value;
  const box = $("#fOutBox");
  if (!to) { box.innerHTML = errBox(new Error("I don't know that city's airport yet. Type the 3-letter airport code, like BOS.")); return; }
  box.innerHTML = loading(`Searching every airline from ${from} to ${to}…`);
  $("#fGo").disabled = true;
  try {
    const d = await api(`/api/flights?from=${from}&to=${to}&out=${out}${ret ? "&ret=" + ret : ""}`);
    const ins = d.insights ? `<p class="sub">Google says prices right now are <b>${esc(d.insights.level || "typical")}</b>${d.insights.range ? ` (usual range ${money(d.insights.range[0])}–${money(d.insights.range[1])})` : ""}.</p>` : "";
    box.innerHTML = d.results.length
      ? `${ins}<p class="sub">Round-trip totals as shown on Google Flights. Times are local.${d._cached ? " Saved from a search in the last 12 hours." : ""}</p><div class="results">${d.results.slice(0, 15).map((f) => flightCard(f, from, to, out, ret)).join("")}</div>`
      : `<div class="msg">No nonstop or 1-stop flights found for those dates. Try nearby dates.</div><div class="links">${ext(L.gFlights(from, to, out, ret), "Open Google Flights", "btn small")}</div>`;
  } catch (err) {
    box.innerHTML = errBox(err, `<div class="links">${ext(L.gFlights(from, to, out, ret), "Search Google Flights", "btn small")}${ext(L.xFlights(from, to, out, ret), "Search Expedia")}</div>`);
  } finally { $("#fGo").disabled = false; }
};

// ---------- hotel rewards points ----------
const PROGRAMS = {
  hilton: { name: "Hilton Honors", short: "Hilton", site: "https://www.hilton.com/en/", cpp: 0.5, re: /\b(hilton|hampton|homewood|home2|doubletree|embassy suites|tru by hilton|tapestry|curio|canopy|motto|spark by hilton|conrad|waldorf|livsmart|signia|graduate)\b/i },
  marriott: { name: "Marriott Bonvoy", short: "Marriott", site: "https://www.marriott.com/", cpp: 0.8, re: /\b(marriott|courtyard|fairfield|springhill|residence inn|towneplace|four points|sheraton|westin|aloft|element|ac hotel|moxy|renaissance|le m[eé]ridien|delta hotels|gaylord|ritz|st\.? regis|autograph collection|tribute portfolio)\b/i },
  ihg: { name: "IHG One Rewards", short: "IHG", site: "https://www.ihg.com/", cpp: 0.5, re: /\b(holiday inn|candlewood|staybridge|crowne plaza|avid hotel|hotel indigo|kimpton|intercontinental|voco|atwell|garner|even hotel)\b/i },
  hyatt: { name: "World of Hyatt", short: "Hyatt", site: "https://www.hyatt.com/", cpp: 1.5, re: /\b(hyatt|andaz|caption by hyatt)\b/i },
};
const fmtPts = (n) => Math.round(+n || 0).toLocaleString("en-US");
const progOf = (name) => Object.keys(PROGRAMS).find((k) => PROGRAMS[k].re.test(name || "")) || null;
const progName = (p) => (PROGRAMS[p.prog] ? PROGRAMS[p.prog].name : p.other || "Other rewards");
const myPts = (k) => D.points.filter((p) => p.prog === k).reduce((s, p) => s + (+p.pts || 0), 0);
function rewardTag(h) {
  const k = progOf(h.name); if (!k) return "";
  const p = PROGRAMS[k], have = myPts(k);
  return have ? `<span class="tag you">Use your ${p.short} points (${fmtPts(have)})</span>` : `<span class="tag">${esc(p.name)} hotel</span>`;
}

// ---------- hotels ----------
// Extra search tools, added into the Find Hotels form.
document.head.insertAdjacentHTML("beforeend", `<style>
.hfil summary{font-weight:700;cursor:pointer;min-height:44px;display:flex;align-items:center}
.starck{display:flex;flex-wrap:wrap;gap:8px}
.starck label{display:flex;align-items:center;gap:6px;border:2px solid var(--line);border-radius:99px;padding:6px 12px;margin:0;font-weight:400;min-height:44px;cursor:pointer}
.starck input{width:20px;height:20px;min-height:0;accent-color:var(--sun)}
.hcard{display:grid;grid-template-columns:88px minmax(0,1fr);gap:12px}
.hcard img,.hcard .noimg{width:88px;height:88px;object-fit:cover;border-radius:12px;background:var(--line)}
.hbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-top:14px}
.hbar input{max-width:260px}
</style>`);
document.querySelector('a.tile[href="#trips"] span') && (document.querySelector('a.tile[href="#trips"] span').textContent = "Saved trips, credits, Hilton / Marriott / IHG points");
$("#v-hotels .lead").textContent = "Search a town, a specific hotel, or a brand. Use Filters to narrow it down. Prices are for 2 adults. Always confirm an accessible room when you book.";
$("#hQ").closest("div").insertAdjacentHTML("afterend", `<div style="grid-column:1/-1"><label for="hName">Hotel name or brand (optional)</label><input id="hName" placeholder="Hampton, Marriott, Holiday Inn…" autocomplete="off"></div>`);
$("#hGo").closest("p").insertAdjacentHTML("beforebegin", `<details class="hfil" style="margin-top:8px"><summary>Filters</summary>
  <div class="grid two" style="margin-top:8px">
    <div><label for="hSort">Sort by</label><select id="hSort"><option value="3">Lowest price</option><option value="8">Highest rated</option><option value="13">Most reviewed</option></select></div>
    <div><label for="hDist">Distance from the town</label><select id="hDist"><option value="">Any distance</option><option value="2">Within 2 miles</option><option value="5">Within 5 miles</option><option value="10">Within 10 miles</option><option value="25">Within 25 miles</option></select></div>
    <div><label for="hMin">Min price per night ($)</label><input id="hMin" type="number" min="0" inputmode="numeric" placeholder="No minimum"></div>
    <div><label for="hMax">Max price per night ($)</label><input id="hMax" type="number" min="0" inputmode="numeric" placeholder="No maximum"></div>
    <div><label for="hRating">Guest rating</label><select id="hRating"><option value="">Any rating</option><option value="7">3.5 and up</option><option value="8">4.0 and up</option><option value="9">4.5 and up</option></select></div>
    <div><label>Hotel stars <span class="sub">(blank = your Settings)</span></label><div class="starck" id="hStars"><label><input type="checkbox" value="2">2★</label><label><input type="checkbox" value="3">3★</label><label><input type="checkbox" value="4">4★</label><label><input type="checkbox" value="5">5★</label></div></div>
  </div>
  <label class="check"><input type="checkbox" id="hFree"> Free cancellation only</label>
  <label class="check"><input type="checkbox" id="hRent"> Include vacation rentals</label>
</details>`);
const hTotal = (h, n) => h.total ?? (h.nightly != null ? h.nightly * n : null);
function hotelCard(h, town, i, o) {
  const n = nights(i, o);
  const tags = [rewardTag(h), h.accessible ? '<span class="tag ns">Lists accessible features</span>' : "", h.freeCancel ? '<span class="tag ns">Free cancellation</span>' : "", h.deal ? `<span class="tag est">${esc(h.deal)}</span>` : "", h.type && /rental/i.test(h.type) ? '<span class="tag">Vacation rental</span>' : ""].filter(Boolean).join(" ");
  const srcs = h.sources && h.sources.length ? `<div class="sub">Seen on: ${h.sources.map((x) => `${esc(x.name)}${x.nightly != null ? " " + money(x.nightly) : ""}`).join(" · ")}</div>` : "";
  const named = `${h.name} ${town}`;
  return `<article class="card hcard">
    ${h.img ? `<img src="${esc(h.img)}" alt="" loading="lazy">` : '<div class="noimg"></div>'}
    <div>
      <div class="row"><b style="font-size:18px">${esc(h.name)}</b><span class="price">${money(hTotal(h, n))}</span></div>
      <div class="sub">${money(h.nightly)} a night${h.stars ? ` · ${esc(h.stars)}★` : ""}${h.rating ? ` · rated ${esc(h.rating)} (${esc(h.reviews || 0)} reviews)` : ""}${h.miles != null ? ` · ${h.miles} mi from ${esc(town)}` : ""}</div>
      <div class="sub">${h.taxIncluded ? "Includes taxes &amp; fees" : '<span class="soon">Taxes may be extra</span>'}</div>
      ${tags ? `<div style="margin-top:6px">${tags}</div>` : ""}${srcs}
      <div class="links">${h.link ? ext(h.link, "Hotel site", "btn small") : ""}${ext(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(named)}`, "Map")}${ext(L.gHotels(named, i, o), "Google")}${ext(L.xHotels(named, i, o), "Expedia")}</div>
    </div>
  </article>`;
}
async function getHotels(q, i, o, f = {}) {
  const qs = new URLSearchParams({ q, in: i, out: o, stars: String(+D.settings.minStars || 0) });
  for (const [k, v] of Object.entries(f)) if (v) qs.set(k, v);
  return api(`/api/hotels?${qs}`);
}
let H = null; // the current Find Hotels search
const hotelFilters = () => ({ sort: $("#hSort").value, min: $("#hMin").value, max: $("#hMax").value, rating: $("#hRating").value, cls: [...document.querySelectorAll("#hStars input:checked")].map((x) => x.value).join(","), free: $("#hFree").checked ? "1" : "", rentals: $("#hRent").checked ? "1" : "" });
function renderHotels() { keepPlace($("#hOutBox"), drawHotels); }
function drawHotels() {
  const box = $("#hOutBox"), { town, i, o, results, next } = H, n = nights(i, o);
  const maxD = +$("#hDist").value || 0, narrowVal = $("#hNarrow")?.value || "", narrow = narrowVal.trim().toLowerCase();
  let list = results.slice();
  if (maxD) list = list.filter((h) => h.miles == null || h.miles <= maxD);
  if (narrow) list = list.filter((h) => h.name.toLowerCase().includes(narrow));
  if ($("#hAcc").checked) list.sort((x, y) => y.accessible - x.accessible);
  box.innerHTML = `
    <div class="hbar"><span class="sub"><b>${list.length}</b> of ${results.length} hotels · ${n} night${n > 1 ? "s" : ""}${D.settings.minStars && !H.f.cls ? ` · ${D.settings.minStars} stars and up, no motels` : ""}</span>
    <input id="hNarrow" placeholder="Narrow by name…" value="${esc(narrowVal)}" aria-label="Narrow these hotels by name"></div>
    ${list.length ? `<div class="results">${list.map((h) => hotelCard(h, town, i, o)).join("")}</div>` : `<div class="msg">No hotels match. Try a wider distance or fewer filters.</div>`}
    <div class="links" style="margin-top:16px">${next ? '<button class="btn" id="hMore" type="button">Show more hotels (uses 1 search)</button>' : '<span class="sub">That\'s everything Google returned for this search.</span>'}
    ${ext(L.gHotels(H.q, i, o), "Browse on Google Hotels")}${ext(L.xHotels(H.q, i, o), "Browse on Expedia")}</div>
    <p class="hint">Can't find a hotel? Type its name in "Hotel name or brand" (like Hampton) and search again, or add it yourself in Plan a Trip with "Add one we found."</p>`;
  const nb = $("#hNarrow");
  nb.oninput = () => { const pos = nb.selectionStart; renderHotels(); const el = $("#hNarrow"); el.focus(); el.setSelectionRange(pos, pos); };
  const more = $("#hMore");
  if (more) more.onclick = async () => {
    more.disabled = true; more.textContent = "Loading more…";
    try { const d = await getHotels(H.q, i, o, { ...H.f, near: town, page: H.next }); const seen = new Set(H.results.map((x) => x.name)); H.results.push(...d.results.filter((x) => !seen.has(x.name))); H.next = d.next; renderHotels(); }
    catch (err) { more.disabled = false; more.textContent = "Show more hotels"; toast(err.message); }
  };
}
$("#hDist").onchange = () => H && renderHotels();
$("#hAcc").onchange = () => H && renderHotels();
async function hotelSearch() {
  const town = $("#hQ").value.trim(), name = $("#hName").value.trim(), i = $("#hIn").value, o = $("#hOut").value;
  const q = name ? `${name} ${town}` : town, f = hotelFilters(), box = $("#hOutBox");
  if (!town) { box.innerHTML = errBox(new Error("Type the town or area.")); return; }
  if (o <= i) { box.innerHTML = errBox(new Error("Check-out needs to be after check-in.")); return; }
  box.innerHTML = loading(`Finding hotels${name ? ` matching “${name}”` : ""} in ${town}…`);
  $("#hGo").disabled = true;
  try { const d = await getHotels(q, i, o, { ...f, near: town }); H = { town, q, i, o, f, results: d.results, next: d.next }; renderHotels(); }
  catch (err) { box.innerHTML = errBox(err, `<div class="links">${ext(L.gHotels(q, i, o), "Google Hotels", "btn small")}${ext(L.xHotels(q, i, o), "Expedia")}</div>`); }
  finally { $("#hGo").disabled = false; }
}
$("#hForm").onsubmit = (e) => { e.preventDefault(); hotelSearch(); };

// ---------- trip compare ----------
let C = null; // current comparison
const TAG = { live: '<span class="tag live">Live</span>', est: '<span class="tag est">Estimated</span>', you: '<span class="tag you">You entered</span>', tap: '<span class="tag est">Tap to check</span>' };

async function runCompare(input, entered = {}) {
  const S = D.settings;
  const [fl, ho, dr, ap] = await Promise.allSettled([
    api(`/api/flights?from=${S.homeAirport}&to=${input.code}&out=${input.out}&ret=${input.ret}`),
    getHotels(input.dest, input.out, input.ret),
    api(`/api/drive?from=${encodeURIComponent(S.homeCity)}&to=${encodeURIComponent(input.dest)}`),
    api(`/api/drive?from=${encodeURIComponent(S.homeCity)}&to=${encodeURIComponent(airportPlace(S.homeAirport))}`),
  ]);
  const res = { input, entered: { train: null, car: null, tolls: 0, ...entered }, at: Date.now(), sel: { f: 0, h: 0 }, flightOpts: [], hotelOpts: [] };
  if (fl.status === "fulfilled") {
    const all = fl.value.results, eMin = toMin(S.earliest);
    const early = (f) => eMin != null && toMin(leaves(f)) != null && toMin(leaves(f)) < eMin;
    const byBest = (x, y) => x.stops - y.stops || x.price - y.price;
    const later = all.filter((f) => !early(f)).sort(byBest);
    const opts = later.slice(0, 3);
    const cheapestEarly = all.filter(early).sort((x, y) => x.price - y.price)[0];
    if (cheapestEarly && (!opts.length || cheapestEarly.price < opts[0].price)) opts.push(cheapestEarly);
    res.flightOpts = opts;
    res.earlyOnly = !later.length && !!opts.length;
    res.flightUrl = fl.value.googleUrl || null;
  } else res.flightErr = fl.reason.message;
  if (ho.status === "fulfilled") {
    const tot = (h) => h.total ?? (h.nightly != null ? h.nightly * nights(input.out, input.ret) : 9e9);
    const list = ho.value.results.slice().sort((x, y) => tot(x) - tot(y));
    const opts = list.slice(0, 3);
    const acc = list.find((h) => h.accessible);
    if (acc && !opts.includes(acc)) opts.push(acc);
    res.hotelOpts = opts;
    res.hotelAll = list;
  } else res.hotelErr = ho.reason.message;
  // A hotel the person found on their own (kept with the saved trip).
  const ch = res.entered.customHotel;
  if (ch && ch.name && ch.total > 0) { res.hotelOpts.push({ name: ch.name, total: +ch.total, nightly: Math.round(ch.total / nights(input.out, input.ret)), custom: true }); res.sel.h = res.hotelOpts.length - 1; }
  // A stay paid with points: pick that hotel again.
  const ps = res.entered.pointsStay;
  if (ps && ps.hotel) { let hi = res.hotelOpts.findIndex((h) => h.name === ps.hotel); if (hi < 0) { const h = (res.hotelAll || []).find((x) => x.name === ps.hotel); if (h) { res.hotelOpts.push(h); hi = res.hotelOpts.length - 1; } } if (hi >= 0) res.sel.h = hi; }
  if (dr.status === "fulfilled") res.drive = dr.value; else res.driveErr = dr.reason.message;
  res.toAirport = ap.status === "fulfilled" ? ap.value : null;
  return res;
}
// Use the flight and hotel the person picked (first ones by default).
function applySel(r) {
  r.sel ||= { f: 0, h: 0 };
  r.flight = (r.flightOpts || [])[r.sel.f] || null;
  r.hotel = (r.hotelOpts || [])[r.sel.h] || null;
}
const landingOf = (f) => (f ? (f.legs.filter((l) => !f.legs.some((m) => m.from === l.to && m !== l))[0] || f.legs[f.legs.length - 1] || {}).to : null);

function compute(r) {
  applySel(r);
  const S = D.settings, i = r.input, n = nights(i.out, i.ret);
  const hotelTotal = r.hotel ? r.hotel.total ?? r.hotel.nightly * n : null;
  const carEst = n * S.carDaily;
  const car = r.entered.car != null && r.entered.car !== "" ? { v: +r.entered.car, k: "you" } : { v: carEst, k: "est" };
  const ps = r.entered.pointsStay && r.hotel && r.entered.pointsStay.hotel === r.hotel.name ? r.entered.pointsStay : null;
  const hotel = ps ? { v: +ps.cash || 0, k: "you", pts: ps } : { v: hotelTotal, k: r.hotel?.custom ? "you" : hotelTotal != null ? "live" : "tap" };
  const fly = r.flight ? { v: r.flight.price, k: "live" } : { v: null, k: "tap" };
  // Getting to the airport: gas both ways + parking (or a park, sleep & fly night).
  const apMiles = r.toAirport ? r.toAirport.miles : 100, apMin = r.toAirport ? r.toAirport.minutes : 100;
  const apGas = ((apMiles * 2) / S.mpg) * S.gas, days = n + 1;
  const dep = r.flight ? toMin(leaves(r.flight)) : null, cut = toMin(S.psfBefore);
  const earlyDep = dep != null && cut != null && dep < cut;
  let mode = S.park || "auto";
  if (mode === "auto") mode = earlyDep ? "psf" : (+S.lotDaily <= +S.ecoDaily ? "lot" : "rdu");
  const parkCost = mode === "psf" ? +S.psfPrice || 0 : mode === "lot" ? (+S.lotDaily || 0) * days : (+S.ecoDaily || 0) * days;
  const airport = { v: apGas + parkCost, k: "est", mode, parkCost, apGas, apMiles, apMin, days, earlyDep, dep };
  let gas = null, stop = { v: 0, k: "est" }, oneWayH = null;
  if (r.drive) {
    gas = { v: ((r.drive.miles * 2) / S.mpg) * S.gas, k: "est" };
    oneWayH = r.drive.minutes / 60;
    if (oneWayH > S.driveStop && r.hotel) stop = { v: 2 * (r.hotel.nightly ?? hotelTotal / n), k: "est" };
  }
  const tolls = { v: +r.entered.tolls || 0, k: r.entered.tolls ? "you" : "est" };
  const train = r.entered.train != null && r.entered.train !== "" ? { v: +r.entered.train, k: "you" } : { v: null, k: "tap" };
  const sum = (arr) => (arr.some((x) => x.v == null) ? null : arr.reduce((s, x) => s + x.v, 0));
  const opts = {
    fly: { total: sum([fly, airport, hotel, car]), fly, airport, hotel, car },
    drive: { total: r.drive ? sum([gas, tolls, hotel, stop]) : null, gas, tolls, hotel, stop, oneWayH },
    train: { total: sum([train, hotel, car]), train, hotel, car },
  };
  const ok = Object.entries(opts).filter(([, o]) => o.total != null).sort((x, y) => x[1].total - y[1].total);
  return { opts, best: ok[0]?.[0] || null, n };
}

function li(label, item, detail = "", input = "") {
  return `<div class="li"><span>${esc(label)} ${TAG[item.k]}</span><span class="v">${item.v == null ? "—" : money(item.v)}</span>${detail ? `<span class="d">${detail}</span>` : ""}${input}</div>`;
}

function flightPick(f, idx, r) {
  const S = D.settings, i = r.input, on = r.sel.f === idx;
  const land = landingOf(f), info = (i.airports || []).find((x) => x.code === land);
  const lastLeg = f.legs[f.legs.length - 1] || {};
  const early = toMin(leaves(f)) != null && toMin(leaves(f)) < toMin(S.earliest);
  const stop = f.stops ? `1 stop in ${esc(f.layovers[0]?.id || "another city")}${f.layovers[0] ? ` (${dur(f.layovers[0].minutes)} wait)` : ""}` : "Nonstop";
  return `<button type="button" class="pick" data-f="${idx}" aria-pressed="${on}">
    <span class="row"><b>${esc(f.airlines.join(" + "))}</b><b>${money(f.price)}</b></span>
    <span class="sub">${stop}${early ? ` · <span class="soon">leaves before ${esc(niceTime(S.earliest))}</span>` : ""}</span>
    <span class="sub">Leaves ${esc(S.homeAirport)} ${esc(niceTime(leaves(f)))} → lands ${esc(land || "")} ${esc(niceTime((lastLeg.toTime || "").slice(11)))}${info ? ` (${esc(info.city)}, about ${info.miles} mi from ${esc(i.dest)})` : ""}</span>
    <span class="sub">${money(f.price / 2)} each · ${on ? "✓ Using this flight" : "Tap to use this flight"}</span>
  </button>`;
}

function hotelPick(h, idx, r) {
  const i = r.input, on = r.sel.h === idx, n = nights(i.out, i.ret);
  const total = h.total ?? h.nightly * n;
  return `<div class="pickwrap"><button type="button" class="pick" data-h="${idx}" aria-pressed="${on}">
    <span class="row"><b>${esc(h.name)}</b><b>${money(total)}</b></span>
    <span class="sub">${money(h.nightly)} a night × ${n}${h.miles != null ? ` · ${h.miles} mi from ${esc(i.dest)}` : ""}${h.rating ? ` · rated ${esc(h.rating)}` : ""}</span>
    <span class="sub">${h.custom ? "The price you entered" : h.taxIncluded ? `Includes taxes &amp; fees${h.beforeTax != null && h.beforeTax < total ? ` (${money(total - h.beforeTax)} of it)` : ""}` : '<span class="soon">Taxes may be extra</span>'}</span>
    <span class="sub">${rewardTag(h)} ${h.accessible ? '<span class="tag ns">Lists accessible features</span> ' : ""}${on ? (r.entered.pointsStay && r.entered.pointsStay.hotel === h.name ? `✓ Using this hotel, paid with ${fmtPts(r.entered.pointsStay.pts)} points` : "✓ Using this hotel") : "Tap to use this hotel"}</span>
  </button><span class="links" style="margin-top:6px">${ext(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.name + " " + i.dest)}`, "Map")}${h.link ? ext(h.link, "Hotel site") : ""}</span></div>`;
}

function renderCompare() { keepPlace($("#cOutBox"), drawCompare); }
function drawCompare() {
  const r = C, i = r.input, S = D.settings, { opts, best, n } = compute(r);
  const N = S.names;
  const fly = opts.fly, drv = opts.drive, trn = opts.train;
  const land = landingOf(r.flight) || first(i.code);
  const ap = fly.airport, apName = S.homeAirport;
  const parkTxt = ap.mode === "psf"
    ? `Park, sleep &amp; fly: one hotel night near ${esc(apName)} with parking and the shuttle (${money(ap.parkCost)})${ap.earlyDep ? ` because the flight leaves before ${esc(niceTime(S.psfBefore))}` : ""}`
    : ap.mode === "lot" ? `Hotel lot + free shuttle: ${ap.days} days × ${money(S.lotDaily)} (${money(ap.parkCost)})` : `${esc(apName)} Economy lot: ${ap.days} days × ${money(S.ecoDaily)} (${money(ap.parkCost)})`;
  const aDetail = `Gas ${money(ap.apGas)} for ${Math.round(ap.apMiles * 2)} miles round trip from ${esc(S.homeCity)}${r.toAirport ? "" : " (rough guess)"} · ${parkTxt}`;
  const hLine = r.hotel && fly.hotel.pts ? `${esc(r.hotel.name)} · paid with ${fmtPts(fly.hotel.pts.pts)} ${esc(PROGRAMS[fly.hotel.pts.prog]?.short || "")} points${+fly.hotel.pts.cash ? ` + ${money(fly.hotel.pts.cash)} cash` : ""} (instead of ${money(r.hotel.total ?? r.hotel.nightly * n)}) · <button type="button" class="linkbtn" data-stay>change</button>` : r.hotel ? `${esc(r.hotel.name)} · ${money(r.hotel.nightly)}/night × ${n}${r.hotel.custom ? " · you entered it" : r.hotel.taxIncluded ? " · with taxes" : " · taxes may be extra"} · <button type="button" class="linkbtn" data-stay>change hotel</button>` : esc(r.hotelErr || "No hotel prices found.");
  const carIn = (id) => `<input id="${id}" type="number" inputmode="decimal" min="0" placeholder="Got a quote? Type the total" value="${r.entered.car ?? ""}" aria-label="Rental car quote total">`;
  const carBtn = (where) => `<div class="links">${ext(`https://www.kayak.com/cars/${encodeURIComponent(where)}/${i.out}/${i.ret}?sort=price_a`, "Compare car prices (cheapest first)", "btn small")}</div>`;
  const card = (key, title, o, body, time, note, links) => `<section class="opt ${best === key ? "best" : ""}" aria-label="${esc(title)}">
      <h3>${esc(title)} ${best === key ? '<span class="badge">Cheapest</span>' : ""}</h3>
      ${body}
      <div class="total"><span class="sub">Total for both of you<br>${time}</span><b>${o.total == null ? "—" : money(o.total)}</b></div>
      ${links}
      <div class="note">${note}</div>
    </section>`;
  const why = {
    fly: !r.flight ? "No flight prices found" : null,
    drive: !r.drive ? "Couldn't map the drive" : null,
    train: trn.train.v == null ? "Type the Amtrak fare below to compare" : null,
  };
  const label = { fly: "Fly", drive: "Drive", train: "Train" };
  const sumRows = ["fly", "drive", "train"].map((k) => `<div class="srow ${best === k ? "best" : ""}"><span>${label[k]}${best === k ? ' <span class="badge">Cheapest</span>' : ""}</span><b>${opts[k].total != null ? money(opts[k].total) : `<span class="sub">${why[k] || "Missing a price"}</span>`}</b></div>`).join("");
  const moreLeft = (r.hotelAll || []).filter((h) => !r.hotelOpts.includes(h)).length;
  const pk = r.hotel ? progOf(r.hotel.name) : null, pHave = pk ? myPts(pk) : 0, pOn = !!fly.hotel.pts;
  const cashNow = r.hotel ? r.hotel.total ?? r.hotel.nightly * n : 0;
  const ptEst = pk && cashNow ? Math.round(cashNow / (PROGRAMS[pk].cpp / 100) / 1000) * 1000 : "";
  const ptsPanel = pk && (pHave || pOn) ? `<div class="note" style="margin-top:12px"><b>Pay for ${esc(r.hotel.name)} with ${esc(PROGRAMS[pk].short)} points?</b> You have ${fmtPts(pHave)} ${esc(PROGRAMS[pk].name)} points.${pOn ? ` <b>Using ${fmtPts(fly.hotel.pts.pts)} points now.</b>` : ""}
      <div class="links"><button class="btn small" type="button" id="ptUse">${r.ptOpen ? "Close" : pOn ? "Change points" : "Use points for this stay"}</button>${pOn ? '<button class="btn ghost small" type="button" id="ptOff">Pay cash instead</button>' : ""}${ext(PROGRAMS[pk].site, `Check the points price on ${PROGRAMS[pk].short}`)}</div>
      ${r.ptOpen ? `<form id="ptStay" class="grid two" style="margin-top:10px"><div><label for="psPts">Points needed for the whole stay</label><input id="psPts" type="number" min="1" inputmode="numeric" required value="${esc(fly.hotel.pts?.pts ?? ptEst)}">${fly.hotel.pts ? "" : `<p class="hint">Filled in with an estimate from the ${money(cashNow)} cash price. Check the real number on ${esc(PROGRAMS[pk].short)} and change it if needed.</p>`}</div><div><label for="psCash">Cash still due ($, if any)</label><input id="psCash" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" value="${esc(fly.hotel.pts?.cash ?? "")}"></div><div style="grid-column:1/-1"><button class="btn">Use points</button></div></form>` : ""}
    </div>` : "";
  const flightBox = r.flightOpts.length
    ? `<div class="picks">${r.flightOpts.map((f, idx) => flightPick(f, idx, r)).join("")}</div><p class="hint">Prices are round trip for both of you, there and back. You'll choose the return flight time when you book.${r.earlyOnly ? ` Only flights before ${esc(niceTime(S.earliest))} were found.` : ""}</p>`
    : `<div class="msg">No flight prices came back for ${esc(i.code.split(",").join(", "))} on these dates${r.flightErr ? ` (${esc(r.flightErr)})` : ""}. Tap <b>Check Google Flights</b> to look yourself, or try other airports.</div>`;

  $("#cOutBox").innerHTML = `
    <div class="row" style="margin-top:22px"><h2 style="font-size:26px;margin:0">${esc(i.dest)}</h2><span class="sub">${niceDate(i.out)} – ${niceDate(i.ret)} · ${n} night${n > 1 ? "s" : ""}</span></div>
    <div class="summary">
      <p class="lead2">${best ? `Cheapest way: <b>${{ fly: "Flying", drive: "Driving", train: "The train" }[best]}</b>, ${money(opts[best].total)} for both of you` : "We couldn't total any option yet."}</p>
      ${sumRows}
    </div>
    <div class="opts">
      ${card("fly", "Fly", fly,
        `<h4>Flight (${esc(N.farescout)})</h4>${flightBox}` +
        li(`Getting to ${S.homeAirport} & parking`, fly.airport, aDetail) + li(`Hotel (${N.stayfinder})`, fly.hotel, hLine) +
        li(`Rental car (${N.roadplanner})`, fly.car, `${fly.car.k === "est" ? `Estimate: ${n} days × ${money(S.carDaily)}. ` : ""}Pick up at ${esc(land)}.`, carIn("inCarF") + carBtn(land)),
        r.flight ? `about ${dur(r.flight.minutes + 150 + (ap.mode === "psf" ? 15 : ap.apMin))} door to door${ap.mode === "psf" ? " (from the airport hotel)" : ""}` : "",
        `${N.accessally}: book regular economy, then call the airline to request wheelchair assistance and seats together near the front.`,
        `<div class="links">${ext(r.flightUrl || L.gFlights(S.homeAirport, i.code, i.out, i.ret), "Check Google Flights", "btn small")}${ext(L.xFlights(S.homeAirport, i.code, i.out, i.ret), "Expedia")}</div>`)}
      ${card("drive", "Drive", drv,
        (r.drive ? li(`Gas, round trip (${N.roadplanner})`, drv.gas, `${Math.round(r.drive.miles * 2).toLocaleString()} miles ÷ ${S.mpg} mpg × $${(+S.gas).toFixed(2)}/gal`) : li("Gas", { v: null, k: "tap" }, esc(r.driveErr || "Couldn't map the drive."))) +
        li("Tolls, round trip", drv.tolls, "", `<input id="inTolls" type="number" inputmode="decimal" min="0" placeholder="Tolls (optional)" value="${r.entered.tolls || ""}" aria-label="Tolls">`) +
        li(`Hotel (${N.stayfinder})`, drv.hotel, hLine) +
        (drv.stop.v ? li("Overnight stop each way", drv.stop, `The drive is over ${S.driveStop} hours, so one hotel night on the way there and one on the way back`) : ""),
        r.drive ? `${dur(r.drive.minutes)} driving each way` : "",
        "Door to door in our own car. Plan accessible rest stops about every 2 hours.",
        r.drive ? `<div class="links">${ext(L.gMaps(S.homeCity, i.dest), "Directions", "btn small")}</div>` : "")}
      ${card("train", "Train", trn,
        li("Amtrak for 2 (with discounts)", trn.train, "Pick <b>Passenger with Disability</b> for her and <b>Companion</b> for you: 10% off each.", `<input id="inTrain" type="number" inputmode="decimal" min="0" placeholder="Type the Amtrak total" value="${r.entered.train ?? ""}" aria-label="Amtrak fare total">`) +
        li(`Hotel (${N.stayfinder})`, trn.hotel, hLine) + li(`Rental car (${N.roadplanner})`, trn.car, trn.car.k === "est" ? `Estimate: ${n} days × ${money(S.carDaily)}` : "", carIn("inCarT") + carBtn(i.dest)),
        "Check times on Amtrak",
        "Amtrak has accessible seating on every train. Request station wheelchair help when you book.",
        `<div class="links">${ext(L.amtrak(), "Check Amtrak fares", "btn small")}</div>`)}
    </div>
    <section class="box" id="stay" style="margin-top:18px"><h3>Where to stay (${esc(N.stayfinder)})</h3>
      ${r.hotelOpts.length ? `<p class="sub">Cheapest first${S.minStars ? `, ${S.minStars} stars and up, no motels` : ""}. Tap one to use it in the totals above.</p><div class="picks">${r.hotelOpts.map((h, idx) => hotelPick(h, idx, r)).join("")}</div><p class="hint">Call the hotel to confirm an accessible room before you book.</p>` : `<div class="msg">${esc(r.hotelErr || "No hotel prices found.")}</div>`}
      ${ptsPanel}
      <div class="links">${moreLeft ? `<button class="btn small" type="button" id="stMore">Show ${Math.min(10, moreLeft)} more hotels here</button>` : ""}<button class="btn ghost small" type="button" id="stAdd">${r.addOpen ? "Close" : "Add one we found"}</button><button class="btn ghost small" type="button" id="stSearch">Search more hotels (filters)</button></div>
      ${r.addOpen ? `<form id="stForm" class="grid two" style="margin-top:12px"><div><label for="stName">Hotel name</label><input id="stName" required placeholder="Hampton Inn Quakertown" value="${esc(r.entered.customHotel?.name || "")}"></div><div><label for="stTotal">Total for the whole stay, with taxes ($)</label><input id="stTotal" type="number" min="1" step="0.01" inputmode="decimal" required value="${esc(r.entered.customHotel?.total ?? "")}"></div><div style="grid-column:1/-1" class="acts"><button class="btn">Use this hotel</button>${r.entered.customHotel ? '<button class="btn ghost" type="button" id="stClear">Remove it</button>' : ""}</div></form>` : ""}
      <div class="links">${ext(L.gHotels(i.dest, i.out, i.ret), "More on Google Hotels")}${ext(L.xHotels(i.dest, i.out, i.ret), "Expedia hotels")}</div>
    </section>
    <section class="box" style="margin-top:18px"><h3>Places to eat</h3><div id="cEats"><p class="sub">Spots near ${esc(i.dest)} that fit your food needs, plus your go-to places.</p><p class="links"><button class="btn small" type="button" id="cEatsGo">Show places to eat</button></p></div></section>
    <p class="hint">Live = today's prices. Estimated = Travelur's math. You entered = your numbers. Prices change, so confirm before booking.</p>
    <p class="links"><button class="btn" id="saveTrip" type="button">${r.tripId ? "Update saved trip" : "Save this trip"}</button></p>`;

  const bind = (id, key) => { const el = $("#" + id); if (!el) return; el.onchange = () => { r.entered[key] = el.value === "" ? null : el.value; renderCompare(); }; };
  bind("inCarF", "car"); bind("inCarT", "car"); bind("inTolls", "tolls"); bind("inTrain", "train");
  $("#cOutBox").querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { r.sel.f = +b.dataset.f; renderCompare(); }));
  $("#cOutBox").querySelectorAll("[data-h]").forEach((b) => (b.onclick = () => { r.sel.h = +b.dataset.h; renderCompare(); toast("Hotel updated in every total."); }));
  $("#cOutBox").querySelectorAll("[data-stay]").forEach((b) => (b.onclick = () => $("#stay").scrollIntoView({ behavior: "smooth" })));
  $("#cEatsGo").onclick = () => loadEats(i.dest, $("#cEats"));
  const stMore = $("#stMore");
  if (stMore) stMore.onclick = () => { const add = r.hotelAll.filter((h) => !r.hotelOpts.includes(h)).slice(0, 10); const ci = r.hotelOpts.findIndex((h) => h.custom); if (ci >= 0) { const [c] = r.hotelOpts.splice(ci, 1); r.hotelOpts.push(...add, c); if (r.sel.h === ci) r.sel.h = r.hotelOpts.length - 1; else if (r.sel.h > ci) r.sel.h--; } else r.hotelOpts.push(...add); renderCompare(); };
  $("#stAdd").onclick = () => { r.addOpen = !r.addOpen; renderCompare(); const f = $("#stForm"); if (f) { f.scrollIntoView({ block: "nearest", behavior: "smooth" }); $("#stName").focus({ preventScroll: true }); } };
  $("#stSearch").onclick = () => { $("#hQ").value = i.dest; $("#hName").value = ""; $("#hIn").value = i.out; $("#hOut").value = i.ret; location.hash = "hotels"; hotelSearch(); };
  const stForm = $("#stForm");
  if (stForm) stForm.onsubmit = (e) => { e.preventDefault(); const name = $("#stName").value.trim(), total = +$("#stTotal").value; r.entered.customHotel = { name, total }; r.hotelOpts = r.hotelOpts.filter((h) => !h.custom); r.hotelOpts.push({ name, total, nightly: Math.round(total / n), custom: true }); r.sel.h = r.hotelOpts.length - 1; r.addOpen = false; renderCompare(); toast(`Using ${name} in every total.`); };
  const ptUse = $("#ptUse");
  if (ptUse) ptUse.onclick = () => { r.ptOpen = !r.ptOpen; renderCompare(); if (r.ptOpen) $("#psPts").focus({ preventScroll: true }); };
  const ptOff = $("#ptOff");
  if (ptOff) ptOff.onclick = () => { delete r.entered.pointsStay; r.ptOpen = false; renderCompare(); toast("Back to paying cash."); };
  const ptStay = $("#ptStay");
  if (ptStay) ptStay.onsubmit = (e) => { e.preventDefault(); const pts = +$("#psPts").value, have = myPts(pk); r.entered.pointsStay = { hotel: r.hotel.name, prog: pk, pts, cash: +$("#psCash").value || 0 }; r.ptOpen = false; renderCompare(); toast(pts > have ? `Heads up: that's more than the ${fmtPts(have)} points you have.` : `Using ${fmtPts(pts)} ${PROGRAMS[pk].short} points.`); };
  const stClear = $("#stClear");
  if (stClear) stClear.onclick = () => { delete r.entered.customHotel; const ci = r.hotelOpts.findIndex((h) => h.custom); if (ci >= 0) r.hotelOpts.splice(ci, 1); r.sel.h = 0; r.addOpen = false; renderCompare(); };
  if (r.eats) showEats(r.eats, $("#cEats"), i.dest);
  $("#saveTrip").onclick = () => saveTrip(r);
}

$("#cmpForm").onsubmit = async (e) => {
  e.preventDefault();
  const dest = $("#cDest").value.trim(), code = ($("#cCode").value || codeFor(dest)).toUpperCase().replace(/\s/g, "");
  const out = $("#cOut").value, ret = $("#cRet").value;
  if (!/^[A-Z]{3}(,[A-Z]{3})*$/.test(code)) { $("#cOutBox").innerHTML = errBox(new Error(apSeq && !apList.length && $("#cApHint").textContent.startsWith("Finding") ? "Still finding airports. Try again in a second." : "Pick at least one airport to fly into, or type its 3-letter code (like BOS).")); return; }
  if (ret <= out) { $("#cOutBox").innerHTML = errBox(new Error("The come-home date needs to be after the leave date.")); return; }
  $("#cOutBox").innerHTML = loading("Checking flights, hotels and the drive…");
  $("#cGo").disabled = true;
  const airports = apList.filter((x) => code.split(",").includes(x.code)).map(({ code, city, miles }) => ({ code, city, miles }));
  try { C = await runCompare({ dest, code, out, ret, airports }); renderCompare(); }
  catch (err) { $("#cOutBox").innerHTML = errBox(err); }
  finally { $("#cGo").disabled = false; }
};

// ---------- places to eat ----------
let eatFilter = "All";
async function loadEats(dest, box) {
  const S = D.settings;
  box.innerHTML = loading(`Finding places to eat near ${dest}…`);
  try {
    const d = await api(`/api/eats?q=${encodeURIComponent(dest)}&likes=${encodeURIComponent(S.likes)}&favs=${encodeURIComponent(S.favs)}`);
    if (C && C.input.dest === dest && box.id === "cEats") C.eats = d;
    eatFilter = "All"; showEats(d, box, dest);
  } catch (err) { box.innerHTML = errBox(err); }
}
function showEats(d, box, dest) {
  const S = D.settings;
  const likes = S.likes.toLowerCase();
  const score = (p) => (p.vegan ? 2 : 0) + (p.glutenFree ? 2 : 0) + (p.cuisine && likes.includes(p.cuisine.toLowerCase()) ? 1.5 : 0) + (p.fav ? 1 : 0) + (p.rating || 3.5) / 5;
  const places = d.places.slice().sort((a, b) => score(b) - score(a));
  const cuisines = [...new Set(places.map((p) => p.cuisine).filter(Boolean))];
  const filters = ["All", "Vegan options", "Gluten-free noted", ...cuisines];
  const shown = places.filter((p) => eatFilter === "All" || (eatFilter === "Vegan options" ? p.vegan : eatFilter === "Gluten-free noted" ? p.glutenFree : p.cuisine === eatFilter)).slice(0, 12);
  const mapUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name + " " + (p.address || dest))}${p.placeId ? `&query_place_id=${encodeURIComponent(p.placeId)}` : ""}`;
  const favs = d.favorites.filter((f) => f.miles <= 20);
  box.innerHTML = `
    <p class="sub">Food needs: <b>${esc(S.diet)}</b>. Tags come from Google listings, so always tell the staff when you order. <a href="#settings">Change food settings</a></p>
    <h4>Your go-to spots nearby</h4>
    ${favs.length ? `<div class="list">${favs.slice(0, 6).map((f) => `<div class="card row"><span><b>${esc(f.name)}</b><br><span class="sub">${f.miles} mi away${f.address ? ` · ${esc(f.address)}` : ""}</span></span>${ext(mapUrl(f), "Directions")}</div>`).join("")}</div>` : `<p class="sub">None of your go-to spots (${esc(S.favs)}) within 20 miles.</p>`}
    <h4 style="margin-top:16px">Good fits</h4>
    <div class="chips" role="group" aria-label="Filter places">${filters.map((f) => `<button type="button" class="chip" data-eat="${esc(f)}" aria-pressed="${eatFilter === f}">${esc(f)}</button>`).join("")}</div>
    ${shown.length ? `<div class="list">${shown.map((p) => `<article class="card">
      <div class="row"><b style="font-size:18px">${esc(p.name)}</b>${p.rating ? `<span>★ ${esc(p.rating)}${p.reviews ? ` <span class="sub">(${esc(p.reviews)})</span>` : ""}</span>` : ""}</div>
      <div class="sub">${esc(p.type || p.cuisine || "Restaurant")}${p.price ? ` · ${esc(p.price)}` : ""}${p.miles != null ? ` · ${p.miles} mi away` : ""}</div>
      <div style="margin-top:6px">${p.fav ? '<span class="tag you">Go-to spot</span> ' : ""}${p.vegan ? '<span class="tag ns">Vegan options</span> ' : ""}${p.glutenFree ? '<span class="tag ns">Gluten-free noted</span>' : ""}</div>
      <div class="links">${ext(mapUrl(p), "Directions", "btn small")}${p.website ? ext(p.website, "Menu / website") : ""}</div>
    </article>`).join("")}</div>` : `<p class="sub">Nothing matches that filter.</p>`}`;
  box.querySelectorAll("[data-eat]").forEach((b) => (b.onclick = () => { eatFilter = b.dataset.eat; keepPlace(box, () => showEats(d, box, dest)); }));
}
$("#eForm").onsubmit = (e) => { e.preventDefault(); const q = $("#eQ").value.trim(); if (q) loadEats(q, $("#eOutBox")); };

function saveTrip(r) {
  const c = compute(r);
  const snap = { fly: c.opts.fly.total, drive: c.opts.drive.total, train: c.opts.train.total, best: c.best, at: Date.now() };
  if (r.tripId) {
    const t = D.trips.find((x) => x.id === r.tripId);
    if (t) { t.entered = r.entered; t.history.push(snap); }
  } else {
    r.tripId = "t" + Date.now();
    D.trips.unshift({ id: r.tripId, input: r.input, entered: r.entered, history: [snap], vault: "" });
  }
  save(); toast("Trip saved to Our Trips."); renderCompare();
}

// ---------- trips & credits ----------
function daysUntil(s) { return Math.round((parseYmd(s) - parseYmd(ymd(new Date()))) / 864e5); }
function renderCredits() {
  const list = D.credits.slice().sort((x, y) => (x.exp || "9999").localeCompare(y.exp || "9999"));
  const total = list.reduce((s, c) => s + (+c.amt || 0), 0);
  $("#creditList").innerHTML = list.length
    ? `<p class="sub">Total available: <b>${money(total)}</b></p>` + list.map((c) => {
        const d = c.exp ? daysUntil(c.exp) : null;
        const when = c.exp ? (d < 0 ? `<span class="past">Expired ${niceDate(c.exp)}</span>` : d <= 60 ? `<span class="soon">Expires ${niceDate(c.exp)} (${d} days)</span>` : `Expires ${niceDate(c.exp)}`) : "No expiration entered";
        return `<div class="card credit"><div><b style="font-size:19px">${esc(c.where)}</b>${c.who ? ` · ${esc(c.who)}` : ""}<div class="sub">${when}${c.note ? ` · ${esc(c.note)}` : ""}</div></div><div class="amt">${money(+c.amt)}</div>
          <div class="acts" style="grid-column:1/-1"><button class="btn ghost small" data-edit="${esc(c.id)}">Edit</button><button class="btn ghost small" data-del="${esc(c.id)}">Used it / remove</button></div></div>`;
      }).join("")
    : `<p class="sub">No credits yet. Add your Expedia and JetBlue credits so you never lose them.</p>`;
  $("#creditList").querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { const c = D.credits.find((x) => x.id === b.dataset.del); if (!c) return; D.credits = D.credits.filter((x) => x !== c); save(); renderCredits(); toast(`Removed ${c.where} credit.`); }));
  $("#creditList").querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { const c = D.credits.find((x) => x.id === b.dataset.edit); if (!c) return; $("#crId").value = c.id; $("#crWhere").value = c.where; $("#crAmt").value = c.amt; $("#crExp").value = c.exp || ""; $("#crWho").value = c.who || ""; $("#crNote").value = c.note || ""; $("#creditDetails").open = true; $("#crCancel").classList.remove("hide"); $("#creditSummary").textContent = "Edit credit"; $("#crAmt").focus(); }));
}
function resetCreditForm() { $("#crForm").reset(); $("#crId").value = ""; $("#crCancel").classList.add("hide"); $("#creditSummary").textContent = "+ Add a credit"; }
$("#crCancel").onclick = resetCreditForm;
$("#crForm").onsubmit = (e) => {
  e.preventDefault();
  const c = { id: $("#crId").value || "c" + Date.now(), where: $("#crWhere").value, amt: $("#crAmt").value, exp: $("#crExp").value, who: $("#crWho").value.trim(), note: $("#crNote").value.trim() };
  const i = D.credits.findIndex((x) => x.id === c.id);
  if (i >= 0) D.credits[i] = c; else D.credits.push(c);
  save(); resetCreditForm(); $("#creditDetails").open = false; renderCredits(); toast("Credit saved.");
};


function renderTrips() {
  renderCredits(); if (window.renderPoints) window.renderPoints();
  const N = D.settings.names;
  $("#tripList").innerHTML = D.trips.length ? D.trips.map((t) => {
    const h = t.history, last = h[h.length - 1], prev = h.length > 1 ? h[h.length - 2] : null;
    const diff = (k) => { if (!prev || prev[k] == null || last[k] == null) return ""; const d = last[k] - prev[k]; return d === 0 ? " (no change)" : ` <span class="${d < 0 ? "tag ns" : "soon"}">${d < 0 ? "▼" : "▲"} ${money(Math.abs(d))}</span>`; };
    return `<article class="card">
      <div class="row"><b style="font-size:20px">${esc(t.input.dest)}</b><span class="sub">${niceDate(t.input.out)} – ${niceDate(t.input.ret)}</span></div>
      <div class="sub">Fly ${money(last.fly)}${diff("fly")} · Drive ${money(last.drive)}${diff("drive")} · Train ${money(last.train)}${diff("train")}</div>
      <div class="sub">Last checked ${new Date(last.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
      <div class="acts"><button class="btn small" data-re="${esc(t.id)}">${esc(N.pricewatch)}: recheck prices</button><button class="btn ghost small" data-open="${esc(t.id)}">Open</button><button class="btn ghost small" data-rm="${esc(t.id)}">Delete</button></div>
      <details style="margin-top:8px"><summary>${esc(N.tripvault)}: confirmations &amp; notes</summary><textarea data-vault="${esc(t.id)}" placeholder="Flight confirmation, hotel booking number, car rental number, Amtrak reservation, seat numbers…">${esc(t.vault || "")}</textarea></details>
    </article>`;
  }).join("") : `<p class="sub">No saved trips yet.</p>`;
  const tl = $("#tripList");
  tl.querySelectorAll("[data-vault]").forEach((el) => (el.onchange = () => { const t = D.trips.find((x) => x.id === el.dataset.vault); if (t) { t.vault = el.value; save(); toast("Notes saved."); } }));
  tl.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { if (b.dataset.sure) { D.trips = D.trips.filter((x) => x.id !== b.dataset.rm); save(); renderTrips(); } else { b.dataset.sure = 1; b.textContent = "Tap again to delete"; } }));
  const openTrip = async (id, recheck) => {
    const t = D.trips.find((x) => x.id === id); if (!t) return;
    location.hash = "compare";
    $("#cDest").value = t.input.dest; $("#cCode").value = t.input.code; apList = (t.input.airports || []).map((x) => ({ ...x, large: false })); renderApChips(); $("#cOut").value = t.input.out; $("#cRet").value = t.input.ret;
    $("#cOutBox").innerHTML = loading("Rechecking prices…");
    try { C = await runCompare(t.input, t.entered); C.tripId = t.id; renderCompare(); if (recheck) saveTrip(C); }
    catch (err) { $("#cOutBox").innerHTML = errBox(err); }
  };
  tl.querySelectorAll("[data-re]").forEach((b) => (b.onclick = () => openTrip(b.dataset.re, true)));
  tl.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => openTrip(b.dataset.open, false)));
}

// ---------- help checklist ----------
const FLY_STEPS = ["Book regular economy (not basic) so we can pick seats together.", "Call the airline's accessibility desk right after booking. Use the script below.", "Request wheelchair assistance at departure, connections and arrival.", "Request adjoining seats near the front (rows 2–5 if possible).", "Call again 24–48 hours before the flight to confirm both requests.", "Get to the airport early and tell the check-in agent about the wheelchair request.", "At the gate, ask to preboard."];
function renderChecklist() {
  $("#flyList").innerHTML = FLY_STEPS.map((s, i) => `<li><label><input type="checkbox" data-step="${i}" ${D.checklist[i] ? "checked" : ""}><span>${esc(s)}</span></label></li>`).join("");
  $("#flyList").querySelectorAll("input").forEach((el) => (el.onchange = () => { D.checklist[el.dataset.step] = el.checked; save(); }));
}
$("#flyReset").onclick = () => { D.checklist = {}; save(); renderChecklist(); };
$("#copyScript").onclick = async () => { try { await navigator.clipboard.writeText($("#script").innerText); toast("Script copied."); } catch { toast("Press and hold the script to copy it."); } };

// ---------- settings ----------
function fillSettings() {
  const S = D.settings;
  $("#sAir").value = S.homeAirport; $("#sCity").value = S.homeCity; $("#sPark").value = S.park; $("#sPsfBefore").value = S.psfBefore; $("#sEarly").value = S.earliest; $("#sLot").value = S.lotDaily; $("#sEco").value = S.ecoDaily; $("#sPsf").value = S.psfPrice; $("#sLikes").value = S.likes; $("#sStars").value = String(S.minStars ?? 3); $("#sFavs").value = S.favs; $("#sDiet").value = S.diet; $("#psfBeforeWrap").classList.toggle("hide", S.park !== "auto"); $("#sMpg").value = S.mpg; $("#sGas").value = S.gas; $("#sCar").value = S.carDaily; $("#sDrive").value = S.driveStop; $("#sPass").value = ls.get("travelur-pass") || "";
  $("#nameFields").innerHTML = Object.keys(DEFAULT_NAMES).map((k) => `<div><label for="nm-${k}">${esc(NAME_ROLES[k])}</label><input id="nm-${k}" data-nm="${k}" value="${esc(S.names[k])}"></div>`).join("");
  $("#quota").textContent = "Checking live searches left this month…";
  api("/api/usage").then((u) => ($("#quota").textContent = u.left == null ? "" : `Live searches left this month: ${u.left} of 250. Repeat searches within 12 hours are free.`)).catch(() => ($("#quota").textContent = ""));
}
$("#sForm").onsubmit = (e) => {
  e.preventDefault();
  const S = D.settings;
  S.homeAirport = ($("#sAir").value || "RDU").toUpperCase(); S.homeCity = $("#sCity").value.trim() || "Greenville, NC";
  S.park = $("#sPark").value || "auto"; S.psfBefore = $("#sPsfBefore").value || "10:00"; S.earliest = $("#sEarly").value || "08:00";
  S.lotDaily = $("#sLot").value === "" ? 10 : +$("#sLot").value; S.ecoDaily = $("#sEco").value === "" ? 14.5 : +$("#sEco").value; S.psfPrice = $("#sPsf").value === "" ? 150 : +$("#sPsf").value;
  S.minStars = +$("#sStars").value; S.likes = $("#sLikes").value.trim() || DEFAULTS.settings.likes; S.favs = $("#sFavs").value.trim(); S.diet = $("#sDiet").value.trim() || DEFAULTS.settings.diet;
  S.mpg = +$("#sMpg").value || 31; S.gas = +$("#sGas").value || 3; S.carDaily = +$("#sCar").value || 60; S.driveStop = +$("#sDrive").value || 8;
  document.querySelectorAll("[data-nm]").forEach((el) => (S.names[el.dataset.nm] = el.value.trim() || DEFAULT_NAMES[el.dataset.nm]));
  ls.set("travelur-pass", $("#sPass").value || null);
  save(); applyNames(); $("#fFrom").value = S.homeAirport; toast("Settings saved.");
};

$("#sPark").onchange = (e) => $("#psfBeforeWrap").classList.toggle("hide", e.target.value !== "auto");

// Shared helpers for points.js (the rewards points tracker).
window.TV = { get D() { return D; }, $, esc, money, niceDate, daysUntil, ext, save, toast, progName, PROGRAMS, fmtPts };
document.body.appendChild(Object.assign(document.createElement("script"), { src: "points.js" }));

// ---------- start ----------
(async () => {
  await load();
  $("#fFrom").value = D.settings.homeAirport;
  const soonFn = (c) => c.exp && daysUntil(c.exp) >= 0 && daysUntil(c.exp) <= 60;
  const soon = D.credits.filter(soonFn), soonP = D.points.filter(soonFn);
  const parts = [soon.length ? `${soon.length} travel credit${soon.length > 1 ? "s" : ""}` : "", soonP.length ? `${soonP.length} rewards points balance${soonP.length > 1 ? "s" : ""}` : ""].filter(Boolean);
  $("#homeNote").innerHTML = parts.length ? `<b class="soon">Heads up:</b> ${parts.join(" and ")} expire${soon.length + soonP.length > 1 ? "" : "s"} within 60 days. <a href="#trips">See them</a>.` : `Home base: ${esc(D.settings.homeCity)} · ${esc(D.settings.homeAirport)}`;
  route();
})();
}
