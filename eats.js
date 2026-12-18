// Travelur: places to eat (search, filters, go-to spots). Loaded by app.js.
{
const TV = window.TV;
const { $, esc, ext, api, loading, errBox, keepPlace } = TV;
// ---------- places to eat ----------
let eatFilter = "All";
async function loadEats(dest, box) {
  const S = TV.D.settings;
  box.innerHTML = loading(`Finding places to eat near ${dest}…`);
  try {
    const d = await api(`/api/eats?q=${encodeURIComponent(dest)}&likes=${encodeURIComponent(S.likes)}&favs=${encodeURIComponent(S.favs)}`);
    const C = TV.C; if (C && C.input.dest === dest && box.id === "cEats") C.eats = d;
    eatFilter = "All"; showEats(d, box, dest);
  } catch (err) { box.innerHTML = errBox(err); }
}
function showEats(d, box, dest) {
  const S = TV.D.settings;
  const likes = S.likes.toLowerCase();
  const score = (p) => (p.vegan ? 2 : 0) + (p.glutenFree ? 2 : 0) + (p.cuisine && likes.includes(p.cuisine.toLowerCase()) ? 1.5 : 0) + (p.fav ? 1 : 0) + (p.rating || 3.5) / 5;
  const places = d.places.slice().sort((a, b) => score(b) - score(a));
  const liked = S.likes.split(",").map((x) => x.trim()).filter(Boolean);
  const cuisines = [...new Set([...liked.map((x) => (places.find((p) => p.cuisine && p.cuisine.toLowerCase() === x.toLowerCase()) || {}).cuisine || x), ...places.map((p) => p.cuisine).filter(Boolean)])];
  const filters = ["All", "Vegan options", "Gluten-free noted", ...cuisines];
  const sameC = (p) => p.cuisine && p.cuisine.toLowerCase() === eatFilter.toLowerCase();
  const shown = places.filter((p) => eatFilter === "All" || (eatFilter === "Vegan options" ? p.vegan : eatFilter === "Gluten-free noted" ? p.glutenFree : sameC(p))).slice(0, 12);
  const isCuisine = !["All", "Vegan options", "Gluten-free noted"].includes(eatFilter);
  d.tried ||= {};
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
    </article>`).join("")}</div>` : isCuisine && !d.tried[eatFilter.toLowerCase()] ? loading(`Looking for ${eatFilter} places near ${dest}…`) : `<p class="sub">${isCuisine ? `No ${esc(eatFilter)} restaurants found within 25 miles of ${esc(dest)}.` : "Nothing matches that filter."}</p>`}`;
  // A liked cuisine with no spots yet: search just that cuisine (once), then show it.
  if (isCuisine && !shown.length && !d.tried[eatFilter.toLowerCase()]) {
    const want = eatFilter;
    d.tried[want.toLowerCase()] = true;
    api(`/api/eats?q=${encodeURIComponent(dest)}&only=${encodeURIComponent(want)}`).then((x) => {
      const seen = new Set(d.places.map((p) => (p.placeId || p.name || "").toLowerCase()));
      for (const p of x.places || []) if (!seen.has((p.placeId || p.name || "").toLowerCase())) d.places.push(p);
    }).catch(() => {}).finally(() => { if (eatFilter === want && box.isConnected) keepPlace(box, () => showEats(d, box, dest)); });
  }
  box.querySelectorAll("[data-eat]").forEach((b) => (b.onclick = () => { eatFilter = b.dataset.eat; keepPlace(box, () => showEats(d, box, dest)); }));
}
$("#eForm").onsubmit = (e) => { e.preventDefault(); const q = $("#eQ").value.trim(); if (q) loadEats(q, $("#eOutBox")); };
window.loadEats = loadEats;
window.showEats = showEats;
}
