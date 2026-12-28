const REG_COORD = {
  "Kota Yogyakarta": { lat: -7.7956, lon: 110.3695 },
  "Sleman": { lat: -7.7167, lon: 110.3556 },
  "Bantul": { lat: -7.8886, lon: 110.3289 },
  "Kulon Progo": { lat: -7.8261, lon: 110.1631 },
  "Gunungkidul": { lat: -7.9667, lon: 110.6 }
};

const BROWSER_UA = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const CONSENT_COOKIE = "CONSENT=YES+cb.20240101-00-p0.en+FX+123; SOCS=CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiA_LyaBg";

const jsonRes = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8"
    }
  });

function guessRegion(lat, lon) {
  if (!lat || !lon) return "";
  let best = "", min = Infinity;
  for (const [name, c] of Object.entries(REG_COORD)) {
    const d = (lat - c.lat) ** 2 + (lon - c.lon) ** 2;
    if (d < min) { min = d; best = name; }
  }
  return best;
}

function normName(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normPhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = "62" + d.slice(1);
  return d;
}

function isMobilePhone(p) {
  return /^628\d{7,12}$/.test(normPhone(p));
}

function extractPhones(text) {
  const out = new Set();
  const patterns = [
    /(?:\+62|62|0)\s*8[1-9][0-9\s\-]{6,12}/g,
    /(?:\+62|62|0)\s*\(?[2-7][0-9]{1,3}\)?[\s\-]?[0-9]{5,10}/g,
    /tel:\+?[0-9\-\s()]{8,18}/gi,
    /"formattedPhoneNumber"\s*:\s*"([^"]+)"/gi,
    /"internationalPhoneNumber"\s*:\s*"([^"]+)"/gi,
    /"phone"\s*:\s*"([^"]+)"/gi
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text)) !== null) {
      const raw = (m[1] || m[0]).replace(/^tel:/i, "").trim();
      const d = normPhone(raw);
      if (/^62(?:8[1-9]\d{6,11}|[2-7]\d{6,10})$/.test(d)) out.add(d);
    }
  }
  return [...out];
}

function extractWhatsApps(text) {
  const out = new Set();
  const patterns = [
    /wa\.me\/(?:phone=)?(62\d{7,13})/gi,
    /api\.whatsapp\.com\/send\?phone=(62\d{7,13})/gi
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text)) !== null) {
      const d = normPhone(m[1] || m[0]);
      if (/^628\d{7,12}$/.test(d)) out.add(d);
    }
  }
  return [...out];
}

function extractWebsite(html, finalUrl) {
  const bad = /(?:google\.|gstatic\.|googleusercontent\.|ggpht\.|maps\.app\.goo\.gl|goo\.gl\/maps|schema\.org|youtube\.|w3\.org|instagram\.com|facebook\.com|wa\.me|api\.whatsapp\.com|twitter\.com|x\.com|tiktok\.com)/i;
  const found = new Set();
  const patterns = [
    /"website"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/gi,
    /href="(https?:\/\/[^"]+)"/gi
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(html)) !== null) {
      let u = (m[1] || m[0]).replace(/\\\//g, "/").replace(/\\u0026/g, "&").trim();
      if (!/^https?:\/\//i.test(u)) continue;
      if (bad.test(u)) continue;
      if (/\.(jpg|jpeg|png|gif|webp|svg|css|js|woff2?)(?:$|\?)/i.test(u)) continue;
      try {
        const h = new URL(u).hostname;
        if (h.includes("google") || h === new URL(finalUrl).hostname) continue;
      } catch { continue; }
      found.add(u.slice(0, 200));
    }
  }
  return [...found][0] || "";
}

function extractSocialEmails(text) {
  const res = {};
  const ig = text.match(/instagram\.com\/([A-Za-z0-9_.]{2,30})/i);
  if (ig && !["p", "reel", "explore", "maps"].includes(ig[1].toLowerCase())) res.ig = ig[1];
  const fb = text.match(/facebook\.com\/(?!sharer|share|maps|dialog)([A-Za-z0-9_.\-/]{2,50})/i);
  if (fb) res.fb = fb[1].replace(/\/$/, "");
  const em = text.match(/mailto:([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i)
    || text.match(/"email"\s*:\s*"([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})"/i)
    || text.match(/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/);
  if (em) res.em = em[1];
  return res;
}

async function fetchText(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 9000);
  try {
    const r = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "User-Agent": opts.ua || BROWSER_UA,
        "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "id-ID,id;q=0.9,en;q=0.8",
        "Cookie": CONSENT_COOKIE,
        ...(opts.headers || {})
      }
    });
    const text = await r.text();
    return { ok: r.ok, status: r.status, url: r.url || url, text };
  } catch (e) {
    return { ok: false, status: 0, url, text: "", error: e.message || "fetch error" };
  } finally {
    clearTimeout(timer);
  }
}

async function overpassQuery(ql) {
  const mirrors = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];
  for (const u of mirrors) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const r = await fetch(u, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
          // Overpass menolak (406) permintaan tanpa identitas aplikasi
          "User-Agent": "LeadDiJogja/1.0 (+https://leadsjogja-mirota.pages.dev)"
        },
        body: "data=" + encodeURIComponent(ql),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (r.ok) return await r.json();
    } catch (e) {
      clearTimeout(timer);
    }
  }
  return null;
}

async function enrichFromOverpass(lat, lon, name) {
  if (!lat || !lon) return {};
  const ql = `[out:json][timeout:15];(nwr(around:180,${lat},${lon})["name"];);out tags center;`;
  const j = await overpassQuery(ql);
  if (!j || !j.elements) return {};
  const target = normName(name);
  let best = null, bestScore = 0;
  for (const el of j.elements) {
    const t = el.tags || {};
    const n = normName(t.name);
    if (!n) continue;
    let score = 10;
    if (target && n === target) score = 100;
    else if (target && (n.includes(target) || target.includes(n))) score = 70;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best) return {};
  return {
    p: best.phone || best["contact:phone"] || best.mobile || best["contact:mobile"] || "",
    wc: best["contact:whatsapp"] || best.whatsapp || "",
    web: best.website || best["contact:website"] || "",
    em: best.email || best["contact:email"] || "",
    ig: String(best.instagram || best["contact:instagram"] || "").replace(/^@/, ""),
    fb: best.facebook || best["contact:facebook"] || "",
    t: (best.amenity || best.shop || best.tourism || "").replace(/_/g, " "),
    addr: best["addr:street"] || best["addr:suburb"] || best["addr:city"] || ""
  };
}

async function nominatimReverse(lat, lon) {
  if (!lat || !lon) return {};
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=id`;
  const r = await fetchText(url, { timeout: 8000, ua: "LeadDiJogja/1.0 (contact: panji)" });
  if (!r.ok) return {};
  try {
    const j = JSON.parse(r.text);
    const a = j.address || {};
    const loc = a.village || a.suburb || a.town || a.city_district || a.county || "";
    const city = a.city || a.county || a.state || "";
    let reg = "";
    for (const k of Object.keys(REG_COORD)) {
      if (city.toLowerCase().includes(k.toLowerCase()) || loc.toLowerCase().includes(k.toLowerCase())) {
        reg = k; break;
      }
    }
    if (!reg) reg = guessRegion(lat, lon);
    return { l: loc || (j.display_name || "").split(",")[0] || "", r: reg };
  } catch {
    return {};
  }
}
// Hanya link Google Maps yang boleh dibuka server
function isMapsUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && /^(maps\.app\.goo\.gl|goo\.gl|share\.google|((www|maps)\.)?google\.(com|co\.id))$/.test(x.hostname);
  } catch { return false; }
}

async function resolveCoords(input) {
  const raw = String(input || "").trim();
  const parse = (s) => {
    const m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
      || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
      || s.match(/(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})/);
    return m ? { lat: parseFloat(m[1]), lon: parseFloat(m[2]) } : null;
  };
  let c = parse(raw);
  if (c) return { ok: true, ...c };
  const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
  if (!urlMatch) return { ok: false, error: "Tidak ada koordinat/link" };
  if (!isMapsUrl(urlMatch[0])) return { ok: false, error: "Hanya link Google Maps" };
  const page = await fetchText(urlMatch[0], { timeout: 9000 });
  c = parse(page.url || "") || parse(page.text || "");
  if (c) return { ok: true, ...c };
  return { ok: false, error: "Koordinat tidak ditemukan di link" };
}
// Wilayah dari teks alamat
function regionFromText(a) {
  const t = String(a || "").toLowerCase().replace(/gunung kidul/g, "gunungkidul");
  return ["Sleman", "Bantul", "Kulon Progo", "Gunungkidul"].find(k => t.includes(k.toLowerCase()))
    || (/kota yogyakarta|yogyakarta city/.test(t) ? "Kota Yogyakarta" : "");
}

// Cari koordinat dari nama; hanya dipakai bila hasilnya tepat satu (hindari salah cabang)
async function nominatimSearch(name) {
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=2&bounded=1&viewbox=110.0,-7.5,110.85,-8.21&q=" + encodeURIComponent(name);
  const r = await fetchText(url, { timeout: 8000, ua: "LeadDiJogja/1.0 (contact: panji)" });
  try {
    const j = JSON.parse(r.text);
    return j.length === 1 ? { lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon) } : null;
  } catch { return null; }
}

async function resolveMaps(input) {
  const rawInput = String(input || "").trim();
  if (!rawInput) return { ok: false, error: "Link kosong" };

  const lines = rawInput.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const urlMatch = rawInput.match(/https?:\/\/[^\s]+/i);
  if (!urlMatch) return { ok: false, error: "Masukkan link Google Maps yang valid" };

  const shareName = (lines[0] && !/^https?:\/\//i.test(lines[0])) ? lines[0] : "";
  const shareAddr = (lines[1] && !/^https?:\/\//i.test(lines[1])) ? lines[1] : "";

  const firstUrl = urlMatch[0];
  if (!isMapsUrl(firstUrl)) return { ok: false, error: "Hanya link Google Maps" };
  let finalUrl = firstUrl;
  let html = "";

  const page = await fetchText(firstUrl, { timeout: 10000 });
  if (page.url) finalUrl = page.url;
  // Google memblokir server (halaman "sorry"): alamat aslinya ada di parameter continue
  try {
    const u = new URL(finalUrl);
    if (u.pathname.startsWith("/sorry")) finalUrl = u.searchParams.get("continue") || firstUrl;
  } catch {}
  if (page.ok && page.text) html = page.text;

  let name = shareName;
  const pm = finalUrl.match(/\/maps\/place\/([^/@]+)/i);
  if (pm) {
    try { name = decodeURIComponent(pm[1].replace(/\+/g, " ")).trim(); } catch {}
  }
  const qm = finalUrl.match(/[?&](?:q|query)=([^&]+)/i);
  if (!name && qm) {
    try { name = decodeURIComponent(qm[1].replace(/\+/g, " ")).trim(); } catch {}
  }

  // Link dari HP sering berisi "Nama, Jalan, Kecamatan, ..." di parameter q
  let addr = "";
  const parts = name.split(",").map(x => x.trim()).filter(Boolean);
  if (parts.length > 1) { name = parts[0]; addr = parts.slice(1).filter(x => !/regency|kabupaten|^kota |yogyakarta|indonesia/i.test(x)).join(", "); }

  let lat = null, lon = null;
  let cm = finalUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (!cm) cm = finalUrl.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (!cm) cm = finalUrl.match(/[?&](?:ll|center)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (cm) { lat = parseFloat(cm[1]); lon = parseFloat(cm[2]); }

  if ((!lat || !lon) && html) {
    const hm = html.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || html.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (hm) { lat = parseFloat(hm[1]); lon = parseFloat(hm[2]); }
  }

  if ((!lat || !lon) && name) {
    const hit = await nominatimSearch(name);
    if (hit) { lat = hit.lat; lon = hit.lon; }
  }

  const textPool = html + "\n" + finalUrl;
  const phones = extractPhones(textPool);
  const was = extractWhatsApps(textPool);
  const website = extractWebsite(html, finalUrl);
  const social = extractSocialEmails(textPool);

  let p = "", wc = "", wp = "";
  const mobile = phones.find(isMobilePhone);
  const landline = phones.find(x => !isMobilePhone(x));
  if (landline) p = "+" + landline;
  if (mobile) {
    if (!p) p = "+" + mobile;
    wc = "+" + mobile;
  }
  if (was.length) wc = "+" + was[0];

  let ig = social.ig || "";
  let fb = social.fb || "";
  let em = social.em || "";
  let type = "";
  let l = shareAddr || addr;
  let web = website;

  if (web) {
    const wres = await fetchText(web, { timeout: 9000 });
    if (wres.ok && wres.text) {
      const wPhones = extractPhones(wres.text);
      const wWas = extractWhatsApps(wres.text);
      const wSocial = extractSocialEmails(wres.text);
      if (wWas.length) wc = "+" + wWas[0];
      if (wPhones.length) {
        const wMob = wPhones.find(isMobilePhone);
        const wLand = wPhones.find(x => !isMobilePhone(x));
        if (!p && (wLand || wMob)) p = "+" + (wLand || wMob);
        if (!wc && wMob) wc = "+" + wMob;
      }
      if (!ig && wSocial.ig) ig = wSocial.ig;
      if (!fb && wSocial.fb) fb = wSocial.fb;
      if (!em && wSocial.em) em = wSocial.em;
    }
  }

  const [ov, rev] = await Promise.all([
    (lat && lon) ? enrichFromOverpass(lat, lon, name) : Promise.resolve({}),
    (lat && lon && !l) ? nominatimReverse(lat, lon) : Promise.resolve({})
  ]);

  if (!p && ov.p) p = "+" + normPhone(ov.p);
  if (!wc && ov.wc) wc = "+" + normPhone(ov.wc);
  if (!web && ov.web) web = ov.web;
  if (!ig && ov.ig) ig = ov.ig;
  if (!fb && ov.fb) fb = ov.fb;
  if (!em && ov.em) em = ov.em;
  if (!type && ov.t) type = ov.t;
  if (!l && (ov.addr || rev.l)) l = ov.addr || rev.l;

  if (!wc && p && isMobilePhone(p)) wc = p;

  return {
    ok: true,
    n: name || "",
    t: type || "",
    l: l || (lat ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : ""),
    r: regionFromText(shareAddr || parts.slice(1).join(", ")) || rev.r || guessRegion(lat, lon) || "",
    p, wc, wp,
    web: web || "",
    ig, fb, em,
    lat, lon,
    url: firstUrl
  };
}

async function proxyOverpass(request) {
  const q = await request.text();
  const data = await overpassQuery(q);
  if (!data) {
    return jsonRes({ error: "Semua mirror Overpass gagal/timeout. Coba radius lebih kecil atau kurangi jenis usaha." }, 502);
  }
  return jsonRes(data);
}

export async function onRequest(context) {
  const { request, env } = context;
  const urlObj = new URL(request.url);

  if (urlObj.searchParams.get("osm") === "1") {
    return proxyOverpass(request);
  }

  if (urlObj.searchParams.has("resolve_coords")) {
    const res = await resolveCoords(urlObj.searchParams.get("resolve_coords"));
    return jsonRes(res, res.ok ? 200 : 400);
  }
  
  if (urlObj.searchParams.has("resolve_maps")) {
    const res = await resolveMaps(urlObj.searchParams.get("resolve_maps"));
    return jsonRes(res, res.ok ? 200 : 400);
  }

  const targetUrl = env.SHEET_URL;
  const key = env.SHEET_KEY;
  if (!targetUrl || !key) {
    return jsonRes({ error: "SHEET_URL / SHEET_KEY belum diisi" }, 500);
  }

  const target = new URL(targetUrl);
  target.searchParams.set("key", key);

  const init = { method: request.method, headers: {} };
  if (request.method !== "GET" && request.method !== "HEAD") {
    const raw = await request.text();
    try {
      const obj = JSON.parse(raw);
      obj.key = key;
      init.body = JSON.stringify(obj);
    } catch {
      init.body = raw;
    }
    init.headers["Content-Type"] = "application/json";
  }

  const response = await fetch(target.toString(), init);
  const text = await response.text();
  return new Response(text, {
    status: response.status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}
