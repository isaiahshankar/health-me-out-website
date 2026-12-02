const FEED_URL = "https://feeds.captivate.fm/health-me-out/";

function tagValue(xml, tag) {
  const safe = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp("<" + safe + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + safe + "\\s*>", "i"));
  return match ? match[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1").trim() : "";
}
function stripHTML(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim();
}
export async function onRequestGet() {
  try {
    const response = await fetch(FEED_URL, { headers: { "User-Agent": "HealthMeOutWebsite/1.0" } });
    if (!response.ok) return Response.json({ error: "Podcast feed could not be loaded" }, { status: 502 });
    const xml = await response.text();
    const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)].slice(0, 30).map(match => {
      const item = match[1];
      const enclosure = item.match(/<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*>/i);
      const description = tagValue(item, "description") || tagValue(item, "itunes:summary") || tagValue(item, "content:encoded");
      return {
        title: stripHTML(tagValue(item, "title")) || "Health Me Out episode",
        date: stripHTML(tagValue(item, "pubDate")),
        description: stripHTML(description),
        audio: enclosure ? enclosure[1] : "",
        url: stripHTML(tagValue(item, "link"))
      };
    });
    return Response.json(items, {
      headers: { "Cache-Control": "public, max-age=900, s-maxage=900" }
    });
  } catch (error) {
    return Response.json({ error: "Unable to retrieve podcast feed" }, { status: 502 });
  }
}
