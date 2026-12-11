// Dizi Takip – service worker
const SHELL = "dizi-shell-v7";
const IMG_MAX = 300; // görsel önbelleğindeki en fazla dosya sayısı
const IMG = "dizi-img-v1";
const SHELL_FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192-v2.png", "./icon-512-v2.png", "./icon-maskable-v2.png", "./apple-touch-icon-v2.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== IMG).map(k => caches.delete(k))))
    .then(() => { lastTrim = 0; return trimImages(); }).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // TVmaze görselleri: önce önbellek (çevrimdışı da görünsün)
  if (url.hostname.endsWith("tvmaze.com") && url.hostname.startsWith("static")) {
    e.respondWith(caches.open(IMG).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === "opaque") e.waitUntil(c.put(e.request, res.clone()).then(trimImages));
      return res;
    }));
    return;
  }
  // Uygulama dosyaları: önce ağ, olmazsa önbellek
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(e.request).then(res => {
      // Yalnızca başarılı cevaplar önbelleğe yazılır (404 vb. çevrimdışı kopyayı bozmasın)
      if (res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html"))));
  }
});

// Görsel önbelleği sınırsız büyümesin: sınır aşılınca en eski kayıtlar silinir.
// Sık çağrılmasın diye en fazla 30 saniyede bir çalışır.
let lastTrim = 0;
async function trimImages() {
  if (Date.now() - lastTrim < 30000) return;
  lastTrim = Date.now();
  const c = await caches.open(IMG); const keys = await c.keys();
  const extra = keys.length - IMG_MAX;
  for (let i = 0; i < extra; i++) await c.delete(keys[i]);
}

/* ---------- IndexedDB ---------- */
let _db = null;
function idb() {
  if (_db) return Promise.resolve(_db);
  return new Promise((res, rej) => {
    const r = indexedDB.open("dizitakip", 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains("shows")) d.createObjectStore("shows", { keyPath: "id" }); if (!d.objectStoreNames.contains("meta")) d.createObjectStore("meta"); };
    r.onsuccess = () => { _db = r.result; _db.onversionchange = () => { _db.close(); _db = null; }; res(_db); };
    r.onerror = () => rej(r.error);
  });
}
function req(store, mode, fn) {
  return idb().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode); const q = fn(t.objectStore(store));
    t.oncomplete = () => res(q ? q.result : undefined); t.onerror = () => rej(t.error);
  }));
}

/* ---------- bildirim kontrolü ---------- */
function localDay(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

async function refreshNext(show) {
  try {
    const r = await fetch(`https://api.tvmaze.com/shows/${show.id}?embed[]=nextepisode`);
    if (!r.ok) return show;
    const j = await r.json();
    const n = j._embedded && j._embedded.nextepisode;
    if (n) {
      if (n.season == null || n.number == null) return show;
      const ep = { id: n.id, s: n.season, e: n.number, name: n.name || "", airdate: n.airdate || "", airstamp: n.airstamp || "", runtime: n.runtime || null, image: n.image ? n.image.medium : "", summary: "" };
      return await mergeEpisode(show.id, ep); // silinmişse null
    }
  } catch (e) {}
  return show;
}

// Ağ isteği sürerken sayfada yapılan değişiklikler (izlendi işaretleri, silme) kaybolmasın diye
// kaydın güncel hâli aynı yazma işleminin içinde yeniden okunur; yalnızca bölüm tarihi birleştirilir.
async function mergeEpisode(id, ep) {
  const d = await idb();
  return new Promise((res, rej) => {
    const t = d.transaction("shows", "readwrite"); const st = t.objectStore("shows"); let cur = null;
    const g = st.get(id);
    g.onsuccess = () => {
      cur = g.result;
      if (!cur) return; // dizi bu arada silinmiş: geri ekleme
      cur.episodes = cur.episodes || [];
      const i = cur.episodes.findIndex(x => x.id === ep.id);
      if (i >= 0) cur.episodes[i] = { ...cur.episodes[i], airdate: ep.airdate, airstamp: ep.airstamp };
      else cur.episodes.push(ep);
      st.put(cur);
    };
    t.oncomplete = () => res(cur); t.onerror = () => rej(t.error);
  });
}

async function checkAndNotify() {
  const shows = (await req("shows", "readonly", s => s.getAll())) || [];
  const notified = new Set((await req("meta", "readonly", s => s.get("notified"))) || []);
  const today = localDay(new Date());
  const tomorrowD = new Date(); tomorrowD.setDate(tomorrowD.getDate() + 1);
  const tomorrow = localDay(tomorrowD);
  const out = [];
  for (let show of shows) {
    if (show.status === "Ended" || show.dropped) continue;
    show = await refreshNext(show);
    if (!show) continue;
    for (const ep of show.episodes || []) {
      const day = ep.airstamp ? localDay(new Date(ep.airstamp)) : ep.airdate;
      if (!day) continue;
      const key = show.id + ":" + ep.id + ":" + day;
      if (day === today && !notified.has(key)) {
        const time = ep.airstamp ? new Date(ep.airstamp).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
        out.push({ key, title: ep.e === 1 ? `${show.name}: ${ep.s}. sezon bugün başlıyor!` : `${show.name}: bugün yeni bölüm`, body: `${ep.s}. Sezon ${ep.e}. Bölüm${ep.name ? " – " + ep.name : ""}${time ? " · " + time : ""}`, icon: show.image || "icon-192-v2.png", tag: key });
      }
      if (ep.e === 1 && day === tomorrow && !notified.has(key + ":pre")) {
        out.push({ key: key + ":pre", title: `${show.name}: ${ep.s}. sezon yarın başlıyor`, body: "Hazır ol 🍿", icon: show.image || "icon-192-v2.png", tag: key + ":pre" });
      }
    }
  }
  for (const n of out) {
    await self.registration.showNotification(n.title, { body: n.body, icon: n.icon, badge: "icon-192-v2.png", tag: n.tag, data: { url: "./" } });
    notified.add(n.key);
  }
  const keep = [...notified].slice(-500);
  await req("meta", "readwrite", s => s.put(keep, "notified"));
}

self.addEventListener("periodicsync", e => { if (e.tag === "dizi-check") e.waitUntil(checkAndNotify()); });
self.addEventListener("message", e => { if (e.data === "check-now") e.waitUntil(checkAndNotify()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./");
  }));
});
