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


const SOURCE_PAGE_SIZE = 5;
let visibleEpisodeCount = SOURCE_PAGE_SIZE;
const expandedSourceEpisodes = new Set();

function sourceCategory(topic) {
  const t = String(topic || "").trim();
  if (/gum|oral health|periodontal|dental/i.test(t)) return "Gum & oral health";
  if (/loneliness|social connect|social isolat/i.test(t)) return "Loneliness & social connection";
  if (/\bAI\b|artificial intelligence|chatbot/i.test(t)) return "AI & mental healthcare";
  if (/rabies/i.test(t)) return "Rabies prevention";
  if (/peptide/i.test(t)) return "Peptides";
  if (/flu|influenza/i.test(t)) return "Influenza & vaccines";
  if (/measles/i.test(t)) return "Measles";
  if (/mushroom/i.test(t)) return "Medicinal mushrooms";
  return t || "Other references";
}

function sourceEpisodeId(group) {
  const raw = `${group.date}-${group.episode}`;
  const slug = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 86);
  let hash = 0;
  for (let i = 0; i < raw.length; i++) hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  return `sources-${slug}-${(hash >>> 0).toString(36)}`;
}

function sourceDateLabel(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return value || "Episode date unavailable";
  return new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function sourceValidUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch (_) { return ""; }
}

function sourceGroups(rows) {
  const map = new Map();
  rows.forEach((source, index) => {
    const episode = String(source.episode || "Additional references").trim();
    const date = String(source.date || "").trim();
    const key = `${date}|${episode}`;
    if (!map.has(key)) map.set(key, { episode, date, firstIndex: index, sources: [] });
    map.get(key).sources.push(source);
  });
  return [...map.values()].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return a.firstIndex - b.firstIndex;
  });
}

function sourceMatch(source, searchText, topic) {
  if (topic && sourceCategory(source.topic) !== topic) return false;
  if (!searchText) return true;
  return [source.episode, source.date, source.topic, source.title, source.claim, source.publisher, source.url, sourceCategory(source.topic)]
    .join(" ").toLocaleLowerCase().includes(searchText);
}

function renderSources() {
  const query = $("sourceSearch").value.trim().toLocaleLowerCase();
  const topic = $("sourceTopic").value;
  const filtering = Boolean(query || topic);
  const matching = sourceItems.filter(item => sourceMatch(item, query, topic));
  const groups = sourceGroups(matching);
  const visible = filtering ? groups : groups.slice(0, visibleEpisodeCount);
  const count = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  $("sourceResults").textContent = `${count(matching.length, "source")} across ${count(groups.length, "episode")}${filtering ? " matching your filters" : ""}.`;
  $("sourcesList").innerHTML = visible.length ? visible.map(group => {
    const id = sourceEpisodeId(group);
    const byTopic = new Map();
    group.sources.forEach(source => {
      const category = sourceCategory(source.topic);
      if (!byTopic.has(category)) byTopic.set(category, []);
      byTopic.get(category).push(source);
    });
    const isOpen = filtering || expandedSourceEpisodes.has(id);
    return `<details class="source-episode-group" id="${escapeAttr(id)}"${isOpen ? " open" : ""}>
      <summary class="source-episode-summary">
        <span class="source-episode-main"><span class="source-episode-date">${escapeHTML(sourceDateLabel(group.date))}</span><span class="source-episode-title">${escapeHTML(group.episode)}</span></span>
        <span class="source-episode-count">${count(group.sources.length, "source")}</span>
        <span class="source-chevron" aria-hidden="true"></span>
      </summary>
      <div class="source-episode-body">
        <div class="source-episode-actions"><button type="button" class="source-share-button" data-share-id="${escapeAttr(id)}" aria-label="Copy a link to sources for ${escapeAttr(group.episode)}">↗ Copy episode link</button></div>
        ${[...byTopic.entries()].map(([category, entries]) => `<section class="source-topic-group">
          <h4 class="source-topic-heading">${escapeHTML(category)}</h4>
          ${entries.map(source => {
            const url = sourceValidUrl(source.url);
            return `<article class="source-reference">
              <h5>${url ? `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.title || "Source reference")} <span aria-hidden="true">↗</span></a>` : escapeHTML(source.title || "Source reference")}</h5>
              ${source.claim ? `<p class="source-claim">${escapeHTML(source.claim)}</p>` : ""}
              ${source.publisher ? `<p class="source-publisher">${escapeHTML(source.publisher)}</p>` : ""}
            </article>`;
          }).join("")}
        </section>`).join("")}
      </div>
    </details>`;
  }).join("") : '<p class="empty-sources">No sources match those filters. Try a different topic or search term.</p>';
  const remaining = groups.length - visible.length;
  $("sourceMore").hidden = filtering || remaining <= 0;
  $("sourceMore").textContent = remaining > 0 ? `Load older episodes (${remaining} remaining)` : "Load older episodes";
}

function openLinkedSourceEpisode() {
  const targetId = decodeURIComponent(window.location.hash.slice(1));
  if (!targetId.startsWith("sources-") || !sourceItems.length) return;
  const groups = sourceGroups(sourceItems);
  const index = groups.findIndex(group => sourceEpisodeId(group) === targetId);
  if (index < 0) return;
  if ($("sourceSearch").value || $("sourceTopic").value) {
    $("sourceSearch").value = "";
    $("sourceTopic").value = "";
  }
  visibleEpisodeCount = Math.max(visibleEpisodeCount, index + 1);
  expandedSourceEpisodes.add(targetId);
  renderSources();
  requestAnimationFrame(() => {
    const target = $(targetId);
    if (target) target.scrollIntoView({ block: "start", behavior: "smooth" });
  });
}

async function loadSources() {
  try {
    const response = await fetch("https://docs.google.com/spreadsheets/d/e/2PACX-1vSWSUYKVK8VuwcgrHcE_2kTLsfOIQ0toCTEEnb8ufQzYtKQCXialZxYntrdO5MnrICLR6OlW5aYr8N1/pub?gid=0&single=true&output=csv", { cache: "no-store" });
    if (!response.ok) throw new Error("Sources unavailable");
    sourceItems = await parseCSV(await response.text());
    const topics = [...new Set(sourceItems.map(item => sourceCategory(item.topic)))].sort((a,b) => a.localeCompare(b));
    $("sourceTopic").innerHTML = `<option value="">All topics</option>` + topics.map(topic => `<option value="${escapeAttr(topic)}">${escapeHTML(topic)}</option>`).join("");
    renderSources();
    renderHelpResources();
    openLinkedSourceEpisode();
  } catch (error) {
    console.error("Error loading sources:", error);
    $("sourceResults").textContent = "";
    $("sourcesList").innerHTML = '<p class="empty-sources">The source library is temporarily unavailable. Check back soon.</p>';
    $("sourceMore").hidden = true;
    if ($("helpStatus")) $("helpStatus").textContent = "The resource directory is temporarily unavailable. Please try again later.";
  }
}

async function copyEpisodeSourceLink(button) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = button.dataset.shareId;
  const link = url.href;
  try {
    if (!navigator.clipboard || !window.isSecureContext) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(link);
    button.textContent = "✓ Link copied";
  } catch (_) {
    window.prompt("Copy this episode's source link:", link);
  }
}

$("sourceSearch").addEventListener("input", () => { visibleEpisodeCount = SOURCE_PAGE_SIZE; renderSources(); });
$("sourceTopic").addEventListener("change", () => { visibleEpisodeCount = SOURCE_PAGE_SIZE; renderSources(); });
$("sourceMore").addEventListener("click", () => { visibleEpisodeCount += SOURCE_PAGE_SIZE; renderSources(); });
$("sourcesList").addEventListener("click", event => {
  const summary = event.target.closest(".source-episode-summary");
  if (summary) {
    const details = summary.closest("details.source-episode-group");
    if (details) {
      if (!details.open) expandedSourceEpisodes.add(details.id);
      else expandedSourceEpisodes.delete(details.id);
    }
    return;
  }
  const shareButton = event.target.closest("[data-share-id]");
  if (shareButton) copyEpisodeSourceLink(shareButton);
});
window.addEventListener("hashchange", openLinkedSourceEpisode);
// Episode cards load above the sources section and can shift its position.
const initialSourcesHash = ["#sources", "#resources"].includes(window.location.hash);
const initialSectionHash = window.location.hash;
let initialScrollInterrupted = false;
if (initialSourcesHash) {
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    window.addEventListener(event, () => { initialScrollInterrupted = true; }, { once: true, passive: true });
  }
}
const episodesReady = loadEpisodes();
loadSources();
if (initialSourcesHash) {
  Promise.all([episodesReady, document.fonts ? document.fonts.ready : Promise.resolve()]).then(() => {
    requestAnimationFrame(() => {
      if (!initialScrollInterrupted && window.location.hash === initialSectionHash) {
        $(initialSectionHash.slice(1)).scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  });
}

function renderHelpResources() {
  if (!$("helpList")) return;
  const seen = new Set();
  const items = sourceItems.filter(item => {
    const url = sourceValidUrl(item.url);
    if (sourceCategory(item.topic).toLowerCase() !== "community resources & assistance" || !url || seen.has(url)) return false;
    seen.add(url); return true;
  });
  $("helpStatus").textContent = items.length ? "" : "No assistance resources are listed yet.";
  $("helpList").innerHTML = items.map(item => `<article class="episode-card"><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.claim)}</p><p>${escapeHTML(item.publisher)}</p><a href="${escapeAttr(sourceValidUrl(item.url))}" target="_blank" rel="noopener noreferrer">Visit resource ↗</a></article>`).join("");
}
