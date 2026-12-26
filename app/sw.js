// Keeps a full copy of the app on the phone. Change VERSION whenever any app file changes.
const VERSION = 'v42';
const CACHE = `stall-khata-${VERSION}`;
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'js/app.js', 'js/store.js', 'js/voice.js', 'js/offline-voice.js', 'js/ai-worker.js', 'js/mic-worklet.js', 'js/parser.js', 'js/learn.js', 'js/numbers.js', 'js/sound.js', 'js/goods.js', 'js/expected.js', 'js/report.js',
  'js/calc.js', 'js/export.js', 'js/xlsx.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

/** Saves all files, or none of them, unless they are here already. */
const keepCopy = () => caches.open(CACHE).then(async (c) => await c.match('index.html') || c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))));
self.addEventListener('install', (e) => {
  e.waitUntil(keepCopy().then(() => self.skipWaiting())); // the page itself waits for a quiet moment to reload
});
// Asked each time the app opens: the copy is gone when the app was removed while another window had it open.
self.addEventListener('message', (e) => { if (e.data === 'keep-copy') e.waitUntil(keepCopy().catch(() => {})); });
self.addEventListener('activate', (e) => {
  const ready = caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('stall-khata-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim());
  e.waitUntil(ready);
  ready.then(moveOldPages); // not part of the wait: a page can only load once this has finished, so waiting for it would stop both for good
});
/** Pages from before version 35 could stay on the old version for as long as a sale was waiting. They do not answer, so they are loaded again; the sale comes back. */
async function moveOldPages() {
  const pages = await self.clients.matchAll({ type: 'window' });
  await Promise.all(pages.map(async (page) => {
    const answered = await new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => done(true);
      page.postMessage('new-version', [port2]);
      setTimeout(() => done(false), 1500);
    });
    if (!answered) await page.navigate(page.url).catch(() => {}); // gone by now, or already reloading
  }));
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // The offline voice AI is large and optional, so it has a cache of its own that the app fills when asked.
  const from = (name) => caches.has(name).then((yes) => (yes ? caches.match(e.request, { cacheName: name, ignoreSearch: true }) : undefined));
  e.respondWith(from(CACHE).then((hit) => hit ?? from('stall-voice-1')).then((hit) => hit ?? fetch(e.request)));
});
