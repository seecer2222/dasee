/* DaSE offline + fast start (0.2.4).
   Opens at once from the copy saved on the phone, and checks for a newer version in the background.
   A new version is used from the next opening. Google sign-in, Drive and the AI go straight to the network. */
const V = 'dase-0.2.39';
const SHELL = ['./', 'index.html', 'meet.html', 'meet.tw.css', 'games/bubbles.html', 'games/tiles.html', 'games/values.html', 'games/shim.js', 'glow.js', 'know.js', 'acts.js', 'map.js', 'bring.js', 'creator.js', 'here.js', 'play.js', 'heart.js', 'body.js', 'past.js', 'journal.js', 'ball.js', 'mixer.js', 'mp3.js', 'activities.json', 'pulse.js', 'shell.js', 'sound.js', 'lead.js', 'learn.js', 'keep.js', 'trace.js', 'games/door.js', 'games/three.min.js', 'ds.js', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = (u.pathname.match(/(?:games\/)?[\w-]+\.html$/) || [''])[0];
  const key = e.request.mode === 'navigate' ? (page || 'index.html') : e.request;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r && r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match('index.html')) || Response.error();
  }));
});
