const $ = (id) => document.getElementById(id);
$("year").textContent = new Date().getFullYear();

$("menuToggle").addEventListener("click", () => {
  const nav = $("mainNav");
  const open = nav.classList.toggle("open");
  $("menuToggle").setAttribute("aria-expanded", String(open));
});
document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => $("mainNav").classList.remove("open")));

function cleanText(value="") {
  const doc = new DOMParser().parseFromString(value, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}
function dateLabel(value) {
  if (!value) return "LATEST EPISODE";
  const d = new Date(value);
  return isNaN(d) ? "LATEST EPISODE" : d.toLocaleDateString(undefined,{year:"numeric",month:"long",day:"numeric"}).toUpperCase();
}
async function loadEpisodes() {
  try {
    const response = await fetch("/api/episodes");
    if (!response.ok) throw new Error("Episode feed unavailable");
    const episodes = await response.json();
    $("episodeStatus").textContent = episodes.length ? "" : "No episodes were found in the feed yet.";
    $("episodesGrid").innerHTML = episodes.slice(0, 9).map(ep => `
      <article class="episode-card">
        <div class="episode-date">${dateLabel(ep.date)}</div>
        <h3>${escapeHTML(ep.title)}</h3>
        <p>${escapeHTML(ep.description).slice(0,230)}${ep.description.length>230?"…":""}</p>
        ${ep.audio ? `<audio controls preload="none" src="${escapeAttr(ep.audio)}">Your browser does not support audio playback.</audio>` : ""}
        ${ep.url ? `<a href="${escapeAttr(ep.url)}" target="_blank" rel="noopener">Episode details</a>` : ""}
      </article>`).join("");
  } catch (e) {
    $("episodeStatus").textContent = "Episodes will appear here once the RSS connection is published. You can listen to the show using the platform links above.";
  }
}
function escapeHTML(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function escapeAttr(s=""){return escapeHTML(s);}
let sourceItems=[];
async function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else {
      field += c;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const headers = rows.shift().map(h =>
    h.replace(/^\uFEFF/, "").trim().toLowerCase()
  );

  return rows
    .filter(row => row.some(cell => cell.trim()))
    .map(row => Object.fromEntries(
      headers.map((header, i) => [header, row[i] || ""])
    ));
}

async function loadSources() {
  try {
    const r = await fetch("https://docs.google.com/spreadsheets/d/e/2PACX-1vSWSUYKVK8VuwcgrHcE_2kTLsfOIQ0toCTEEnb8ufQzYtKQCXialZxYntrdO5MnrICLR6OlW5aYr8N1/pub?gid=0&single=true&output=csv", {
      cache: "no-store"
    });

    if (!r.ok) throw new Error("Sources unavailable");

    sourceItems = await parseCSV(await r.text());
    console.log("Source data:", sourceItems, "Is array:", Array.isArray(sourceItems));
    renderSources();
  } catch (e) {
    console.error("Error loading sources:", e);
    $("sourcesList").innerHTML = '<p class="empty-sources">The source library is temporarily unavailable. Check back soon.</p>';
  }
}
function renderSources(){
  const q=$("sourceSearch").value.toLowerCase();
  const filtered=sourceItems.filter(s=>[s.episode,s.topic,s.claim,s.title,s.publisher].join(" ").toLowerCase().includes(q));
  if(!filtered.length){$("sourcesList").innerHTML='<p class="empty-sources">No sources match that search yet. Try another topic or episode title.</p>';return;}
  $("sourcesList").innerHTML=filtered.map(s=>`<article class="source-card">
    <div class="source-episode">${escapeHTML(s.episode||"HEALTH ME OUT REFERENCE")}${s.date?" · "+escapeHTML(s.date):""}</div>
    <h3>${escapeHTML(s.title)}</h3>
    <p>${escapeHTML(s.claim||s.topic||"Supporting reference for a discussion on the show.")}</p>
    <p>${escapeHTML(s.publisher||"")}</p>
    ${s.url?`<a href="${escapeAttr(s.url)}" target="_blank" rel="noopener">Read source</a>`:""}
  </article>`).join("");
}
$("sourceSearch").addEventListener("input",renderSources);
loadEpisodes(); loadSources();
