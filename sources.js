const CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWSUYKVK8VuwcgrHcE_2kTLsfOIQ0toCTEEnb8ufQzYtKQCXialZxYntrdO5MnrICLR6OlW5aYr8N1/pub?gid=0&single=true&output=csv';
export function parseCSV(csv) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') { if (quoted && csv[i+1] === '"') { field += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && c === ',') { row.push(field); field = ''; }
    else if (!quoted && (c === '\n' || c === '\r')) { if (c === '\r' && csv[i+1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (quoted) throw new Error('Invalid CSV');
  if (field || row.length) { row.push(field); rows.push(row); }
  const headers = (rows.shift() || []).map(s => s.replace(/^\uFEFF/, '').trim().toLowerCase());
  const keys = ['episode','date','topic','title','claim','publisher','url'];
  if (!keys.every(k => headers.includes(k))) throw new Error('Missing source columns');
  return rows.map(row => Object.fromEntries(keys.map(k => [k, (row[headers.indexOf(k)] || '').trim()]))).filter(s => s.title).map(s => ({...s, url: /^https?:\/\//i.test(s.url) ? s.url : ''})).sort((a,b) => (Date.parse(b.date)||0)-(Date.parse(a.date)||0));
}
export async function onRequestGet() {
  try {
    const r = await fetch(CSV_URL, {cf:{cacheTtl:300,cacheEverything:true}});
    if (!r.ok) throw new Error('Feed unavailable');
    return Response.json(parseCSV(await r.text()), {headers:{'Cache-Control':'public, max-age=300, s-maxage=300'}});
  } catch { return Response.json({error:'Source library temporarily unavailable'}, {status:502,headers:{'Cache-Control':'no-store'}}); }
}
