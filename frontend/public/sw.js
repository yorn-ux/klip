// Klip service worker. It exists so phones offer "Install app".
// It never stores pages, deals or account data: everything comes live from
// the network. If the phone is offline, it shows a short message instead.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const OFFLINE = `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Klip</title>
<body style="font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">
<div><h1 style="margin:0 0 8px">You're offline</h1>
<p style="margin:0 0 20px;color:#475569">Klip needs internet to show your deals safely.</p>
<button onclick="location.reload()" style="background:#1e293b;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-size:16px">Try again</button></div></body>`;

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(
    fetch(e.request).catch(
      () => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    ),
  );
});
