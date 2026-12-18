// Travelur: hotel rewards points tracker (Our Trips & Credits). Loaded by app.js.
{
const TV = window.TV;
const { $, esc, money, niceDate, daysUntil, ext, save, toast, progName, PROGRAMS, fmtPts } = TV;
$("#creditDetails").insertAdjacentHTML("afterend", `<h2 style="font-size:24px;margin-top:30px">Hotel rewards points</h2>
  <p class="sub">Hilton, Marriott, IHG and more. Hotels where these points work get a tag in every hotel search, and Plan a Trip lets you pay with them.</p>
  <div id="ptList" class="list"></div>
  <details class="box" style="margin-top:12px" id="ptDetails"><summary id="ptSummary">+ Add rewards points</summary>
    <form id="ptForm" class="grid two" style="margin-top:10px"><input type="hidden" id="ptId">
      <div><label for="ptProg">Program</label><select id="ptProg">${Object.entries(PROGRAMS).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join("")}<option value="other">Other</option></select></div>
      <div id="ptOtherWrap" class="hide"><label for="ptOther">Program name</label><input id="ptOther" placeholder="Choice Privileges, Wyndham…"></div>
      <div><label for="ptPts">Points balance</label><input id="ptPts" type="number" min="0" inputmode="numeric" required></div>
      <div><label for="ptWho">In whose name</label><input id="ptWho" placeholder="Her / Brian"></div>
      <div><label for="ptMember">Member number (optional)</label><input id="ptMember" placeholder="Last 4 digits is enough" autocomplete="off"></div>
      <div><label for="ptExp">Points expire (optional)</label><input id="ptExp" type="date"></div>
      <div style="grid-column:1/-1"><label for="ptNote">Notes</label><input id="ptNote" placeholder="Status level, free night certificates…"></div>
      <div style="grid-column:1/-1" class="acts"><button class="btn">Save points</button><button class="btn ghost hide" type="button" id="ptCancel">Cancel edit</button></div>
    </form>
  </details>`);
$("#ptProg").onchange = (e) => $("#ptOtherWrap").classList.toggle("hide", e.target.value !== "other");
function renderPoints() {
  const list = TV.D.points.slice().sort((x, y) => progName(x).localeCompare(progName(y)));
  $("#ptList").innerHTML = list.length ? list.map((p) => {
    const P = PROGRAMS[p.prog], d = p.exp ? daysUntil(p.exp) : null;
    const when = p.exp ? (d < 0 ? `<span class="past">Expired ${niceDate(p.exp)}</span>` : d <= 60 ? `<span class="soon">Expire ${niceDate(p.exp)} (${d} days)</span>` : `Expire ${niceDate(p.exp)}`) : "";
    const bits = [p.who ? esc(p.who) : "", p.member ? `Member …${esc(String(p.member).slice(-4))}` : "", when, p.note ? esc(p.note) : ""].filter(Boolean).join(" · ");
    return `<div class="card credit"><div><b style="font-size:19px">${esc(progName(p))}</b><div class="sub">${bits || "Tap “Update balance” to add details"}</div>${P ? `<div class="sub">Worth roughly ${money((+p.pts || 0) * P.cpp / 100)} toward a stay (a common estimate, about ${P.cpp}¢ a point)</div>` : ""}</div><div class="amt">${fmtPts(p.pts)}<span class="sub" style="font-size:14px"> pts</span></div>
      <div class="acts" style="grid-column:1/-1"><button class="btn ghost small" data-pedit="${esc(p.id)}">Update balance</button>${P ? ext(P.site, "Open " + P.short) : ""}<button class="btn ghost small" data-pdel="${esc(p.id)}">Remove</button></div></div>`;
  }).join("") : `<p class="sub">No points yet. Add your Hilton, Marriott and IHG balances.</p>`;
  $("#ptList").querySelectorAll("[data-pdel]").forEach((b) => (b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again to remove"; return; } TV.D.points = TV.D.points.filter((x) => x.id !== b.dataset.pdel); save(); renderPoints(); }));
  $("#ptList").querySelectorAll("[data-pedit]").forEach((b) => (b.onclick = () => { const p = TV.D.points.find((x) => x.id === b.dataset.pedit); if (!p) return; $("#ptId").value = p.id; $("#ptProg").value = p.prog; $("#ptOther").value = p.other || ""; $("#ptOtherWrap").classList.toggle("hide", p.prog !== "other"); $("#ptPts").value = p.pts; $("#ptWho").value = p.who || ""; $("#ptMember").value = p.member || ""; $("#ptExp").value = p.exp || ""; $("#ptNote").value = p.note || ""; $("#ptDetails").open = true; $("#ptCancel").classList.remove("hide"); $("#ptSummary").textContent = "Update points"; $("#ptPts").focus(); }));
}
function resetPointsForm() { $("#ptForm").reset(); $("#ptId").value = ""; $("#ptOtherWrap").classList.add("hide"); $("#ptCancel").classList.add("hide"); $("#ptSummary").textContent = "+ Add rewards points"; }
$("#ptCancel").onclick = resetPointsForm;
$("#ptForm").onsubmit = (e) => {
  e.preventDefault();
  const p = { id: $("#ptId").value || "p" + Date.now(), prog: $("#ptProg").value, other: $("#ptOther").value.trim(), pts: +$("#ptPts").value || 0, who: $("#ptWho").value.trim(), member: $("#ptMember").value.trim().slice(-4), exp: $("#ptExp").value, note: $("#ptNote").value.trim(), at: Date.now() };
  const i = TV.D.points.findIndex((x) => x.id === p.id);
  if (i >= 0) TV.D.points[i] = p; else TV.D.points.push(p);
  save(); resetPointsForm(); $("#ptDetails").open = false; renderPoints(); toast(`${progName(p)} points saved.`);
};
window.renderPoints = renderPoints;
if (location.hash === "#trips") renderPoints();
}
