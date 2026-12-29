// Mi Cartera: guarda la app para abrir rápido. Los datos siempre se piden en vivo a Google.
const CACHE = 'mi-cartera-1.11.0'; // cambia junto con version.json y VERSION_APP en index.html
const ARCHIVOS = ['./', 'index.html', 'motor.js', 'plantilla.js', 'google.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Primero la red (para que las mejoras lleguen solas); si no hay internet, la copia guardada.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/version.json')) return; // siempre directo a la red: dice si hay versión nueva
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

// ===== Avisos en el celular (sin servidor): Android despierta la app de vez en cuando y revisa tu hoja. =====
const DATOS = 'mi-cartera-datos';
async function leerDato(k) { const r = await (await caches.open(DATOS)).match('/__' + k); return r ? r.json() : null; }
async function guardarDato(k, v) { await (await caches.open(DATOS)).put('/__' + k, new Response(JSON.stringify(v))); }
function diaHabil1(d) { // ¿es uno de los 3 primeros días hábiles del mes?
  let n = 0; for (let x = 1; x <= d.getDate(); x++) { const y = new Date(d.getFullYear(), d.getMonth(), x).getDay(); if (y !== 0 && y !== 6) n++; }
  const hoy = d.getDay(); return hoy !== 0 && hoy !== 6 && n <= 3;
}
async function revisarYAvisar() {
  const cfg = await leerDato('avisos'); const c = await leerDato('conexion');
  if (!cfg || !cfg.activos || !c || !c.u || !c.k) return;
  const r = await fetch(c.u + '?k=' + encodeURIComponent(c.k) + '&a=leer&r=' + encodeURIComponent(JSON.stringify(['Cartera!A2:R21'])), { cache: 'no-store' });
  const j = await r.json(); if (!j.ok) return;
  const filas = (j.valores[0] || []).filter(f => f[0]);
  const compra = filas.filter(f => f[17] === 'REVISAR_APORTE').map(f => String(f[0]).split(':').pop());
  const venta = filas.filter(f => f[17] === 'REVISAR_RECORTE').map(f => String(f[0]).split(':').pop());
  const avisos = [];
  if (compra.length || venta.length) avisos.push({ t: '📊 Mi Cartera: un ETF se salió de su meta', b: (compra.length ? 'Por debajo: ' + compra.join(', ') + '. ' : '') + (venta.length ? 'Por encima: ' + venta.join(', ') + '. ' : '') + 'Abre la app para ver qué hacer.', k: 'meta|' + compra.join(',') + '|' + venta.join(',') });
  const d = new Date(); if (diaHabil1(d)) avisos.push({ t: '💰 Mi Cartera: es hora de tu aporte del mes', b: 'Abre Plan y te digo cuánto comprar de cada ETF.', k: 'aporte|' + d.getFullYear() + '-' + d.getMonth() });
  const ya = (await leerDato('avisados')) || {};
  for (const a of avisos) { if (ya[a.k]) continue; ya[a.k] = Date.now(); await self.registration.showNotification(a.t, { body: a.b, icon: 'icon-192.png', badge: 'icon-192.png', tag: a.k }); }
  await guardarDato('avisados', ya);
}
self.addEventListener('periodicsync', e => { if (e.tag === 'mi-cartera-revisar') e.waitUntil(revisarYAvisar().catch(() => {})); });
self.addEventListener('message', e => { if (e.data === 'probarAviso') e.waitUntil(revisarYAvisar().catch(() => {})); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { const w = ws.find(x => 'focus' in x); return w ? w.focus() : clients.openWindow('./#plan'); }));
});
